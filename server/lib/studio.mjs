import { db, id, now, save, token } from './store.mjs';

/**
 * RoForge Studio relay.
 *
 * A browser cannot start a local MCP process, so the RoForge Bridge (a small
 * Node companion the user runs locally) pairs with this server using a
 * one-time code, keeps an authenticated WebSocket open, and relays JSON-RPC
 * tool calls to Roblox Studio's MCP server. This module owns pairing, the
 * sockets and the tool-call request/response matching. Nothing here pretends a
 * connection exists: status is derived from a live socket plus a completed
 * connection test.
 */

const bridges = new Map(); // userId -> { ws, info, connectedAt, lastMessageAt, tools }
const liveClients = new Map(); // userId -> Set<ws>
const pending = new Map(); // requestId -> { resolve, reject, timer, userId }

const TOOL_TIMEOUT_MS = 120000;

export function pairingCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${out.slice(0, 4)}-${out.slice(4)}`;
}

export function createPairing(userId) {
  const record = {
    id: id('pair'),
    userId,
    code: pairingCode(),
    token: token(24),
    createdAt: now(),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    claimedAt: null,
  };
  db().pairings = (db().pairings || []).filter((p) => new Date(p.expiresAt).getTime() > Date.now());
  db().pairings.push(record);
  save();
  return record;
}

export function claimPairing(code) {
  const normalized = String(code || '').trim().toUpperCase();
  const record = (db().pairings || []).find(
    (p) => p.code === normalized && !p.claimedAt && new Date(p.expiresAt).getTime() > Date.now(),
  );
  if (!record) return null;
  record.claimedAt = now();
  save();
  return record;
}

export function bridgeAuth(bridgeToken) {
  const record = (db().pairings || []).find((p) => p.token === bridgeToken && p.claimedAt);
  if (!record) return null;
  return record;
}

export function attachBridge(userId, ws) {
  const previous = bridges.get(userId);
  if (previous && previous.ws !== ws) {
    try {
      previous.ws.close(4000, 'replaced');
    } catch { /* ignore */ }
  }
  const entry = {
    ws,
    info: { studioName: '', projectName: '', placeId: '', platform: '', mcp: '' },
    connectedAt: now(),
    lastMessageAt: null,
    tools: [],
    verified: false,
  };
  bridges.set(userId, entry);
  return entry;
}

export function detachBridge(userId, ws) {
  const entry = bridges.get(userId);
  if (entry && entry.ws === ws) {
    bridges.delete(userId);
    for (const [requestId, item] of pending.entries()) {
      if (item.userId === userId) {
        item.reject(new Error('Studio connection closed before the tool returned.'));
        clearTimeout(item.timer);
        pending.delete(requestId);
      }
    }
    notifyClients(userId, { type: 'studio_status', status: publicStatus(userId) });
  }
}

export function updateBridge(userId, patch) {
  const entry = bridges.get(userId);
  if (!entry) return;
  if (patch.info) entry.info = { ...entry.info, ...patch.info };
  if (Array.isArray(patch.tools)) entry.tools = patch.tools;
  if (patch.verified) entry.verified = true;
  entry.lastMessageAt = now();
}

export function isConnected(userId) {
  const entry = bridges.get(userId);
  return Boolean(entry && entry.ws.readyState === 1);
}

export function publicStatus(userId) {
  const entry = bridges.get(userId);
  if (!entry || entry.ws.readyState !== 1) {
    return {
      connected: false,
      verified: false,
      studioName: '',
      projectName: '',
      placeId: '',
      platform: '',
      mcp: '',
      tools: [],
      connectedAt: null,
      lastMessageAt: null,
    };
  }
  return {
    connected: true,
    verified: Boolean(entry.verified),
    studioName: entry.info.studioName || 'Roblox Studio',
    projectName: entry.info.projectName || '',
    placeId: entry.info.placeId || '',
    platform: entry.info.platform || '',
    mcp: entry.info.mcp || '',
    tools: entry.tools.map((t) => ({ name: t.name, description: t.description || '' })),
    connectedAt: entry.connectedAt,
    lastMessageAt: entry.lastMessageAt,
  };
}

export function addLiveClient(userId, ws) {
  if (!liveClients.has(userId)) liveClients.set(userId, new Set());
  liveClients.get(userId).add(ws);
  ws.on('close', () => {
    const set = liveClients.get(userId);
    if (set) {
      set.delete(ws);
      if (!set.size) liveClients.delete(userId);
    }
  });
}

export function notifyClients(userId, payload) {
  const set = liveClients.get(userId);
  if (!set) return;
  const text = JSON.stringify(payload);
  for (const ws of set) {
    if (ws.readyState === 1) ws.send(text);
  }
}

export function callTool(userId, name, args = {}) {
  const entry = bridges.get(userId);
  if (!entry || entry.ws.readyState !== 1) {
    return Promise.reject(new Error('RoForge Bridge is not connected, so the Studio tool could not run.'));
  }
  const requestId = id('tool');
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      reject(new Error(`Studio tool "${name}" timed out after ${Math.round(TOOL_TIMEOUT_MS / 1000)}s.`));
    }, TOOL_TIMEOUT_MS);
    pending.set(requestId, { resolve, reject, timer, userId });
    entry.ws.send(JSON.stringify({ type: 'tool_call', requestId, name, arguments: args }));
    entry.lastMessageAt = now();
  });
}

export function resolveToolResult(userId, requestId, result, error) {
  const item = pending.get(requestId);
  if (!item || item.userId !== userId) return;
  pending.delete(requestId);
  clearTimeout(item.timer);
  if (error) item.reject(new Error(String(error)));
  else item.resolve(result);
}

export function studioToolsForModel(userId) {
  const entry = bridges.get(userId);
  if (!entry || entry.ws.readyState !== 1) return [];
  return entry.tools
    .filter((t) => t && typeof t.name === 'string')
    .slice(0, 64)
    .map((t) => ({
      type: 'function',
      function: {
        name: t.name.slice(0, 64),
        description: (t.description || 'Roblox Studio tool').slice(0, 900),
        parameters: t.inputSchema && typeof t.inputSchema === 'object'
          ? t.inputSchema
          : { type: 'object', properties: {}, additionalProperties: true },
      },
    }));
}

const DESTRUCTIVE = ['delete', 'destroy', 'remove', 'wipe', 'purge', 'reset'];

export function requiresApproval(name) {
  const lower = String(name || '').toLowerCase();
  return DESTRUCTIVE.some((word) => lower.includes(word));
}
