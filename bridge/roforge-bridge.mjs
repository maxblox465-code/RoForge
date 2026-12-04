#!/usr/bin/env node
/**
 * RoForge Bridge
 * --------------
 * A local companion for RoForge. A hosted website cannot start a process on
 * your machine, so this script runs locally, talks to Roblox Studio's MCP
 * server, and keeps one authenticated outbound WebSocket open to RoForge.
 * Nothing is exposed on your network: no listening port, no inbound socket.
 *
 * Requirements: Node.js 22 or newer (global WebSocket).
 *
 * Usage
 *   node roforge-bridge.mjs --server https://your-roforge-url --code ABCD-1234
 *   node roforge-bridge.mjs --server https://your-roforge-url --token <token> \
 *     --mcp-command "roblox-studio-mcp"           # stdio transport
 *   node roforge-bridge.mjs --server https://your-roforge-url --token <token> \
 *     --mcp-url http://127.0.0.1:44755/mcp        # HTTP transport
 *
 * Pairing: generate a code in RoForge → Roblox Studio → step 3, then paste it
 * here. The code is exchanged for a long-lived bridge token which is stored in
 * ~/.roforge/bridge.json so you only pair once.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const VERSION = '1.0.0';
const CONFIG_DIR = path.join(os.homedir(), '.roforge');
const CONFIG_FILE = path.join(CONFIG_DIR, 'bridge.json');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveConfig(config) {
  try {
    fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), { mode: 0o600 });
  } catch (err) {
    log(`Could not save ${CONFIG_FILE}: ${err.message}`);
  }
}

function log(message) {
  console.log(`[roforge-bridge] ${message}`);
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer.trim()); }));
}

/* ------------------------------------------------------------------ *
 * MCP transports
 * ------------------------------------------------------------------ */

class StdioMcp {
  constructor(command) {
    this.command = command;
    this.nextId = 1;
    this.pending = new Map();
    this.buffer = '';
    this.child = spawn(command, { shell: true, stdio: ['pipe', 'pipe', 'pipe'] });
    this.child.stdout.setEncoding('utf8');
    this.child.stdout.on('data', (chunk) => this.onData(chunk));
    this.child.stderr.setEncoding('utf8');
    this.child.stderr.on('data', (chunk) => {
      const text = String(chunk).trim();
      if (text) log(`studio: ${text}`);
    });
    this.child.on('exit', (code) => {
      log(`Studio MCP process exited (${code ?? 'signal'}).`);
      for (const item of this.pending.values()) item.reject(new Error('Studio MCP process exited.'));
      this.pending.clear();
    });
  }

  onData(chunk) {
    this.buffer += chunk;
    let index = this.buffer.indexOf('\n');
    while (index >= 0) {
      const line = this.buffer.slice(0, index).trim();
      this.buffer = this.buffer.slice(index + 1);
      index = this.buffer.indexOf('\n');
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        continue; // Studio may log human-readable text on stdout.
      }
      const item = msg.id != null ? this.pending.get(msg.id) : null;
      if (item) {
        this.pending.delete(msg.id);
        if (msg.error) item.reject(new Error(msg.error.message || 'MCP error'));
        else item.resolve(msg.result);
      }
    }
  }

  request(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`MCP request ${method} timed out.`));
        }
      }, 60000).unref?.();
    });
  }

  notify(method, params = {}) {
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  }

  close() {
    try {
      this.child.kill();
    } catch {
      /* ignore */
    }
  }
}

class HttpMcp {
  constructor(url) {
    this.url = url;
    this.nextId = 1;
    this.sessionId = null;
  }

  async post(payload) {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...(this.sessionId ? { 'Mcp-Session-Id': this.sessionId } : {}),
      },
      body: JSON.stringify(payload),
    });
    const session = res.headers.get('mcp-session-id');
    if (session) this.sessionId = session;
    if (!res.ok) throw new Error(`MCP HTTP ${res.status}`);
    const text = await res.text();
    if (!text.trim()) return {};
    // Streamable HTTP may answer with SSE frames.
    if (text.startsWith('event:') || text.includes('\ndata:')) {
      const line = text.split('\n').find((l) => l.startsWith('data:'));
      return line ? JSON.parse(line.slice(5).trim()) : {};
    }
    return JSON.parse(text);
  }

  async request(method, params = {}) {
    const payload = { jsonrpc: '2.0', id: this.nextId, method, params };
    this.nextId += 1;
    const msg = await this.post(payload);
    if (msg.error) throw new Error(msg.error.message || 'MCP error');
    return msg.result;
  }

  notify(method, params = {}) {
    void this.post({ jsonrpc: '2.0', method, params }).catch(() => null);
  }

  close() {}
}

/* ------------------------------------------------------------------ *
 * Main
 * ------------------------------------------------------------------ */

const args = parseArgs(process.argv.slice(2));
const stored = loadConfig();
const serverUrl = String(args.server || stored.serverUrl || 'http://localhost:8080').replace(/\/$/, '');
const mcpCommand = args['mcp-command'] || stored.mcpCommand || '';
const mcpUrl = args['mcp-url'] || stored.mcpUrl || '';
const platform = process.platform === 'darwin' ? 'macOS' : process.platform === 'win32' ? 'Windows' : process.platform;

async function claimCode(code) {
  const res = await fetch(`${serverUrl}/api/studio/bridge/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Pairing failed (${res.status})`);
  return data.token;
}

async function main() {
  log(`RoForge Bridge ${VERSION} on ${platform}`);
  let token = args.token || stored.token || '';
  const code = args.code || (token ? '' : await ask('Pairing code from RoForge: '));
  if (code) {
    log('Claiming pairing code…');
    token = await claimCode(String(code));
    saveConfig({ ...stored, serverUrl, token, mcpCommand, mcpUrl });
    log('Paired. Token stored in ~/.roforge/bridge.json');
  }
  if (!token) {
    log('No bridge token. Generate a pairing code in RoForge and run again with --code.');
    process.exit(1);
  }

  if (!mcpCommand && !mcpUrl) {
    log('No MCP transport configured.');
    log('Pass --mcp-command "<command Studio prints>" (stdio) or --mcp-url <http://127.0.0.1:port/mcp>.');
    log('Enable it first in Studio: Assistant → ⋯ → Manage MCP Servers → Enable Studio as MCP server.');
    process.exit(1);
  }

  const mcp = mcpUrl ? new HttpMcp(mcpUrl) : new StdioMcp(mcpCommand);
  let tools = [];
  let info = { studioName: 'Roblox Studio', projectName: '', placeId: '', platform, mcp: mcpUrl || mcpCommand };

  try {
    const init = await mcp.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: { tools: {} },
      clientInfo: { name: 'roforge-bridge', version: VERSION },
    });
    mcp.notify('notifications/initialized', {});
    info = {
      ...info,
      studioName: init?.serverInfo?.name || 'Roblox Studio',
      projectName: init?.serverInfo?.title || init?.serverInfo?.name || 'Open place',
    };
    const listed = await mcp.request('tools/list', {});
    tools = Array.isArray(listed?.tools)
      ? listed.tools.map((tool) => ({ name: tool.name, description: tool.description || '', inputSchema: tool.inputSchema }))
      : [];
    log(`Studio MCP answered: ${tools.length} tool(s) available.`);
  } catch (err) {
    log(`Could not reach Studio's MCP server: ${err.message}`);
    log('The bridge will still connect, but RoForge will show it as unverified.');
  }

  const wsUrl = `${serverUrl.replace(/^http/, 'ws')}/bridge?token=${encodeURIComponent(token)}`;
  let socket;
  let closed = false;

  const connect = () => {
    socket = new WebSocket(wsUrl);
    socket.addEventListener('open', () => {
      log('Connected to RoForge.');
      socket.send(JSON.stringify({ type: 'hello', info, verified: tools.length > 0 }));
      socket.send(JSON.stringify({ type: 'tools', tools }));
    });

    socket.addEventListener('message', async (event) => {
      let msg;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (msg.type === 'ping') {
        socket.send(JSON.stringify({ type: 'pong' }));
        return;
      }
      if (msg.type === 'tool_call') {
        log(`tool → ${msg.name}`);
        try {
          const result = await mcp.request('tools/call', { name: msg.name, arguments: msg.arguments || {} });
          socket.send(JSON.stringify({ type: 'tool_result', requestId: msg.requestId, result }));
        } catch (err) {
          socket.send(JSON.stringify({ type: 'tool_result', requestId: msg.requestId, error: err.message }));
        }
        return;
      }
      if (msg.type === 'studio_disconnect') {
        log('RoForge asked the bridge to disconnect.');
        closed = true;
        socket.close();
        mcp.close();
        process.exit(0);
      }
    });

    socket.addEventListener('close', () => {
      if (closed) return;
      log('RoForge connection closed — retrying in 5s.');
      setTimeout(connect, 5000);
    });

    socket.addEventListener('error', () => {
      log('WebSocket error; RoForge may be restarting.');
    });
  };

  connect();

  const shutdown = () => {
    closed = true;
    try {
      socket?.close();
    } catch {
      /* ignore */
    }
    mcp.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  log(`Fatal: ${err.message}`);
  process.exit(1);
});
