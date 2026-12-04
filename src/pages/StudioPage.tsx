import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp, get, post } from '../state/AppContext';
import { Button, Card, ErrorNote, Field, OkNote, SectionHead, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';
import { timeAgo } from '../lib/media';
import type { StudioStatus } from '../lib/types';

interface Pairing {
  code: string;
  token: string;
  expiresAt: string;
  serverUrl: string;
  wsUrl: string;
}

interface BridgeFile {
  name: string;
  size: number;
}

interface CallRecord {
  id: string;
  name: string;
  args: string;
  ok: boolean;
  output: string;
  at: string;
}

const STEPS = [
  { id: 1, title: 'Install RoForge Bridge', blurb: 'A small local companion app that talks to Studio for us.' },
  { id: 2, title: 'Enable Studio as MCP server', blurb: 'Roblox Studio exposes its own local MCP server.' },
  { id: 3, title: 'Pair the bridge', blurb: 'One-time code, no API keys pasted into chat.' },
  { id: 4, title: 'Verify the connection', blurb: 'We only show Connected after a real round trip.' },
];

function os(): 'macOS' | 'Windows' {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('mac') ? 'macOS' : 'Windows';
}

export default function StudioPage() {
  const { studio, refreshStudio, toast } = useApp();
  const [step, setStep] = useState(1);
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [bridgeFiles, setBridgeFiles] = useState<BridgeFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [toolName, setToolName] = useState('');
  const [toolArgs, setToolArgs] = useState('{}');
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const platform = useMemo(os, []);

  const loadStatus = useCallback(async () => {
    try {
      const data = await get<{ status: StudioStatus; bridge: { files: BridgeFile[] } }>('/studio/status');
      setBridgeFiles(data.bridge?.files || []);
      await refreshStudio();
    } catch (err) {
      setError((err as Error).message);
    }
  }, [refreshStudio]);

  useEffect(() => {
    void loadStatus();
    const timer = window.setInterval(() => void loadStatus(), 12000);
    return () => window.clearInterval(timer);
  }, [loadStatus]);

  useEffect(() => {
    if (studio?.connected) setStep(4);
  }, [studio?.connected]);

  const createPairing = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await post<Pairing>('/studio/pairing');
      setPairing(data);
      setStep(3);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const runTest = async () => {
    setBusy(true);
    setTestResult(null);
    try {
      const data = await post<{ ok: boolean; error?: string }>('/studio/test');
      setTestResult({
        ok: Boolean(data.ok),
        message: data.ok
          ? 'Studio answered the probe. RoForge AI can now inspect and edit your open place.'
          : data.error || 'Studio did not answer.',
      });
      await loadStatus();
    } catch (err) {
      setTestResult({ ok: false, message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm('Disconnect RoForge from Roblox Studio?')) return;
    try {
      await post('/studio/disconnect');
      setTestResult(null);
      setStep(3);
      await loadStatus();
      toast('Studio disconnected.', 'ok');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const callTool = async () => {
    if (!toolName.trim()) return;
    let args: unknown = {};
    try {
      args = toolArgs.trim() ? JSON.parse(toolArgs) : {};
    } catch {
      setError('Arguments must be valid JSON.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ result: unknown; error?: string }>('/studio/call', { name: toolName.trim(), args });
      setCalls((prev) => [
        {
          id: `${Date.now()}`,
          name: toolName.trim(),
          args: JSON.stringify(args),
          ok: !data.error,
          output: data.error ? data.error : JSON.stringify(data.result, null, 2).slice(0, 4000),
          at: new Date().toISOString(),
        },
        ...prev.slice(0, 11),
      ]);
    } catch (err) {
      setCalls((prev) => [
        { id: `${Date.now()}`, name: toolName.trim(), args: JSON.stringify(args), ok: false, output: (err as Error).message, at: new Date().toISOString() },
        ...prev.slice(0, 11),
      ]);
    } finally {
      setBusy(false);
    }
  };

  const bridgeDownload = `/api/studio/bridge/roforge-bridge.mjs`;
  const bridgeGuide = `/api/studio/bridge/README.md`;

  return (
    <div className="stack">
      <SectionHead
        title="Roblox Studio"
        sub="Connect RoForge AI to your open Studio place through Studio's official MCP server and the local RoForge Bridge."
        action={
          <span className={`pill ${studio?.connected ? 'ok' : 'warn'}`}>
            <Icon name={studio?.connected ? 'check' : 'plug'} size={12} /> {studio?.connected ? 'Connected' : 'Not connected'}
          </span>
        }
      />

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="studio-steps">
        {STEPS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`studio-step ${step === item.id ? 'active' : ''} ${studio?.connected && item.id <= 4 ? 'done' : ''}`}
            onClick={() => setStep(item.id)}
          >
            <span className="studio-step-index">{item.id}</span>
            <span className="stack" style={{ gap: 2, textAlign: 'left' }}>
              <strong className="small">{item.title}</strong>
              <span className="tiny muted">{item.blurb}</span>
            </span>
          </button>
        ))}
      </div>

      {step === 1 && (
        <Card>
          <h3>1 · Run the RoForge Bridge</h3>
          <p className="small muted">
            A hosted website cannot spawn a local process from the browser, so RoForge ships a companion script. It runs
            on your machine, connects to Studio's MCP server over stdio, and opens an authenticated outbound WebSocket to
            RoForge. Nothing is exposed on the public internet.
          </p>
          <div className="code-block small">
            <pre>{`# download and run (Node 20+)
curl -O ${window.location.origin}/api/studio/bridge/roforge-bridge.mjs
node roforge-bridge.mjs`}</pre>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            <a className="btn ghost sm" href={bridgeDownload} download>
              <Icon name="download" size={14} /> roforge-bridge.mjs
            </a>
            <a className="btn ghost sm" href={bridgeGuide} download>
              <Icon name="download" size={14} /> README.md
            </a>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <strong className="small">Platform notes — {platform}</strong>
            <ul className="tiny muted list">
              <li>
                {platform === 'macOS'
                  ? 'Studio stores its MCP endpoint under ~/Library/Application Support/Roblox/… and is started by Studio itself.'
                  : 'Studio stores its MCP endpoint under %LOCALAPPDATA%\\Roblox\\… and is started by Studio itself.'}
              </li>
              <li>Run the bridge with <code className="mono">--mcp-command</code> if Studio prints a custom launch command.</li>
              <li>The bridge prints a short pairing code. Paste it in step 3.</li>
            </ul>
          </div>
          {bridgeFiles.length > 0 && (
            <p className="tiny muted">Bundled files: {bridgeFiles.map((f) => `${f.name} (${Math.round(f.size / 1024)} KB)`).join(' · ')}</p>
          )}
          <Button variant="primary" icon="chevronRight" onClick={() => setStep(2)}>
            Next: enable MCP in Studio
          </Button>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <h3>2 · Enable Studio as an MCP server</h3>
          <ol className="list small muted">
            <li>Open Roblox Studio and load the place you want RoForge to work on.</li>
            <li>Open the Assistant panel.</li>
            <li>Click the three-dot menu in the Assistant header.</li>
            <li>Choose <strong>Manage MCP Servers</strong>.</li>
            <li>Enable <strong>Enable Studio as MCP server</strong>.</li>
            <li>Leave Studio open — the MCP server only lives while the place is open.</li>
          </ol>
          <OkNote>
            The Studio MCP server is local to your machine. RoForge never receives your Roblox credentials; the bridge
            only relays the tool calls you approve.
          </OkNote>
          <Button variant="primary" icon="chevronRight" onClick={() => setStep(3)}>
            Next: pair the bridge
          </Button>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <h3>3 · Pair the bridge</h3>
          <p className="small muted">
            Generate a one-time pairing code, then paste it into the bridge terminal. The code expires in 10 minutes and
            is bound to your RoForge account.
          </p>
          {pairing ? (
            <div className="stack" style={{ gap: 12 }}>
              <div className="pairing-code mono">{pairing.code}</div>
              <div className="stack" style={{ gap: 4 }}>
                <span className="tiny muted">Server</span>
                <code className="mono small">{pairing.serverUrl}</code>
                <span className="tiny muted">WebSocket</span>
                <code className="mono small">{pairing.wsUrl}</code>
                <span className="tiny muted">Expires {timeAgo(pairing.expiresAt)}</span>
              </div>
              <div className="code-block small">
                <pre>{`node roforge-bridge.mjs --server ${pairing.serverUrl}`}</pre>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                <Button
                  size="sm"
                  variant="ghost"
                  icon="copy"
                  onClick={() => navigator.clipboard?.writeText(pairing.code).then(() => toast('Code copied.', 'ok'))}
                >
                  Copy code
                </Button>
                <Button size="sm" variant="ghost" icon="refresh" onClick={createPairing}>
                  New code
                </Button>
                <Button size="sm" variant="primary" icon="chevronRight" onClick={() => setStep(4)}>
                  I have paired it
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="primary" icon="bolt" onClick={createPairing} loading={busy}>
              Generate pairing code
            </Button>
          )}
        </Card>
      )}

      {step === 4 && (
        <Card>
          <h3>4 · Connection status</h3>
          {!studio ? (
            <Spinner label="Checking bridge…" />
          ) : studio.connected ? (
            <div className="stack" style={{ gap: 10 }}>
              <div className="row wrap" style={{ gap: 10 }}>
                <span className="pill ok">
                  <Icon name="check" size={12} /> Connected to Roblox Studio
                </span>
                <span className="tiny muted">Last contact {timeAgo(studio.lastMessageAt || studio.connectedAt || '')}</span>
              </div>
              <div className="kv-grid">
                <div>
                  <span className="tiny muted">Studio instance</span>
                  <strong className="small">{studio.studioName || 'Roblox Studio'}</strong>
                </div>
                <div>
                  <span className="tiny muted">Project</span>
                  <strong className="small">{studio.projectName || 'Unknown place'}</strong>
                </div>
                <div>
                  <span className="tiny muted">Place ID</span>
                  <strong className="small mono">{studio.placeId || '—'}</strong>
                </div>
                <div>
                  <span className="tiny muted">Exposed tools</span>
                  <strong className="small">{studio.tools?.length ?? 0}</strong>
                </div>
              </div>
              {testResult && (testResult.ok ? <OkNote>{testResult.message}</OkNote> : <ErrorNote>{testResult.message}</ErrorNote>)}
              <div className="row wrap" style={{ gap: 8 }}>
                <Button size="sm" variant="primary" icon="bolt" onClick={runTest} loading={busy}>
                  Test connection
                </Button>
                <Button size="sm" variant="ghost" icon="refresh" onClick={loadStatus}>
                  Reconnect / refresh
                </Button>
                <Button size="sm" variant="danger" icon="logout" onClick={disconnect}>
                  Disconnect
                </Button>
              </div>
              {studio.tools && studio.tools.length > 0 && (
                <div className="stack" style={{ gap: 6 }}>
                  <strong className="small">Available Studio tools</strong>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {studio.tools.map((tool) => (
                      <button key={tool.name} type="button" className="chip" onClick={() => { setToolName(tool.name); setToolArgs('{}'); }}>
                        {tool.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              <ErrorNote>
                No bridge is connected. Start <code className="mono">roforge-bridge.mjs</code> and pair it with a code —
                RoForge will not show Connected until the bridge authenticates and Studio answers.
              </ErrorNote>
              <Button size="sm" variant="ghost" icon="refresh" onClick={loadStatus}>
                Check again
              </Button>
            </div>
          )}
        </Card>
      )}

      <Card>
        <h3>Direct tool console</h3>
        <p className="small muted">
          Inspect what the bridge exposes, or run a single Studio tool call by hand. Destructive tools still ask for
          approval inside the chat before they run.
        </p>
        <div className="stack" style={{ gap: 10 }}>
          <Field label="Tool name">
            <input className="input mono" value={toolName} onChange={(e) => setToolName(e.target.value)} placeholder="get_script_contents" />
          </Field>
          <Field label="Arguments (JSON)">
            <textarea className="input mono" rows={4} value={toolArgs} onChange={(e) => setToolArgs(e.target.value)} />
          </Field>
          <Button variant="primary" icon="play" onClick={callTool} loading={busy} disabled={!studio?.connected}>
            Run tool
          </Button>
          {!studio?.connected && <p className="tiny muted">Connect Studio to enable the console.</p>}
          {calls.length > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              {calls.map((call) => (
                <div key={call.id} className="call-row">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <strong className="small mono">{call.name}</strong>
                    <span className={`pill tiny ${call.ok ? 'ok' : 'warn'}`}>{call.ok ? 'success' : 'error'}</span>
                  </div>
                  <span className="tiny muted">{call.args}</span>
                  <pre className="call-output tiny">{call.output}</pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
