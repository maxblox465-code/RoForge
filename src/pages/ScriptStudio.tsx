import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, get, patch, post, withProject } from '../state/AppContext';
import { Button, Card, EmptyState, ErrorNote, Field, SectionHead, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';
import { downloadAsset } from '../lib/api';
import { copyToClipboard, timeAgo } from '../lib/media';
import type { Asset } from '../lib/types';

const SNIPPETS = [
  {
    label: 'ServerScript skeleton',
    code: `--!strict\n-- ServerScript — place in ServerScriptService\nlocal Players = game:GetService("Players")\n\nPlayers.PlayerAdded:Connect(function(player: Player)\n    print(player.Name .. " joined")\nend)\n`,
  },
  {
    label: 'RemoteEvent pair',
    code: `--!strict\n-- ServerScriptService/RemoteSetup.server.lua\nlocal ReplicatedStorage = game:GetService("ReplicatedStorage")\n\nlocal remote = ReplicatedStorage:FindFirstChild("DoAction")\nif not remote then\n    remote = Instance.new("RemoteEvent")\n    remote.Name = "DoAction"\n    remote.Parent = ReplicatedStorage\nend\n\nremote.OnServerEvent:Connect(function(player: Player, payload)\n    print(player.Name, payload)\nend)\n`,
  },
  {
    label: 'DataStore profile',
    code: `--!strict\nlocal DataStoreService = game:GetService("DataStoreService")\nlocal Players = game:GetService("Players")\nlocal store = DataStoreService:GetDataStore("PlayerData_v1")\n\nlocal function load(player: Player)\n    local ok, result = pcall(function()\n        return store:GetAsync(tostring(player.UserId))\n    end)\n    return ok and result or { coins = 0, level = 1 }\nend\n\nPlayers.PlayerAdded:Connect(function(player)\n    local data = load(player)\n    local folder = Instance.new("Folder")\n    folder.Name = "Data"\n    folder.Parent = player\n    local coins = Instance.new("IntValue")\n    coins.Name = "Coins"\n    coins.Value = data.coins\n    coins.Parent = folder\nend)\n`,
  },
];

export default function ScriptStudio() {
  const { activeProjectId, assetVersion, bumpAssets, toast } = useApp();
  const [scripts, setScripts] = useState<Asset[] | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [code, setCode] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [instruction, setInstruction] = useState('');
  const [prompt, setPrompt] = useState('');
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [caret, setCaret] = useState({ line: 1, col: 1 });
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const loadList = useCallback(async () => {
    try {
      const data = await get<{ assets: Asset[] }>(withProject('/assets?kind=script&limit=40', activeProjectId));
      setScripts(data.assets);
    } catch {
      setScripts([]);
    }
  }, [activeProjectId]);

  useEffect(() => {
    void loadList();
  }, [loadList, assetVersion]);

  const openScript = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const data = await get<{ asset: Asset & { meta?: { code?: string } } }>(`/assets/${id}`);
      const full = data.asset;
      setAsset(full);
      setCode(String(full.meta?.code || ''));
      setDirty(false);
      setNotes('');
    } catch (err) {
      setError((err as Error).message || 'Could not open that script.');
    } finally {
      setBusy(false);
    }
  };

  const generate = async () => {
    if (!prompt.trim()) {
      setError('Describe the script you need.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ asset: Asset; notes?: string }>('/generate/script', {
        prompt: prompt.trim(),
        projectId: activeProjectId,
      });
      setAsset(data.asset);
      setCode(String(data.asset.meta?.code || ''));
      setDirty(false);
      setNotes(data.notes || '');
      bumpAssets();
      void loadList();
      toast('Script generated.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'Script generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!asset) return;
    setSaving(true);
    try {
      await patch(`/assets/${asset.id}`, { code });
      setDirty(false);
      bumpAssets();
      toast('Script saved.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'Could not save the script.');
    } finally {
      setSaving(false);
    }
  };

  const askAI = async () => {
    if (!asset || !instruction.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ asset: Asset; notes?: string }>(`/generate/assets/${asset.id}/edit`, {
        instruction: instruction.trim(),
      });
      setAsset({ ...asset, ...data.asset });
      setCode(String(data.asset.meta?.code || code));
      setDirty(false);
      setNotes(data.notes || '');
      setInstruction('');
      bumpAssets();
      void loadList();
      toast('AI revision applied.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'The AI revision failed.');
    } finally {
      setBusy(false);
    }
  };

  const doReplace = (all: boolean) => {
    if (!find) return;
    const next = all ? code.split(find).join(replace) : code.replace(find, replace);
    if (next !== code) {
      setCode(next);
      setDirty(true);
    }
  };

  const lines = useMemo(() => code.split('\n'), [code]);

  const updateCaret = () => {
    const el = textareaRef.current;
    if (!el) return;
    const upto = el.value.slice(0, el.selectionStart);
    const line = upto.split('\n').length;
    const col = upto.length - upto.lastIndexOf('\n');
    setCaret({ line, col });
  };

  return (
    <div className="stack">
      <SectionHead
        title="Script Studio"
        sub="Luau editor with AI generation, surgical bug fixing, manual edits and downloadable scripts."
        action={
          <div className="row" style={{ gap: 6 }}>
            {asset && (
              <>
                <Button size="sm" variant="ghost" icon="save" onClick={save} loading={saving} disabled={!dirty}>
                  Save
                </Button>
                <Button size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset.id).catch((e) => toast(e.message, 'error'))}>
                  Download
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="studio-grid wide-left">
        <Card title="Scripts">
          <div className="stack" style={{ gap: 12 }}>
            <Field label="Generate a script">
              <textarea
                className="input"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Server-authoritative coin collection with DataStore saving and a leaderstats display"
              />
            </Field>
            <Button variant="primary" icon="sparkles" onClick={generate} loading={busy} block>
              Generate script
            </Button>

            <div>
              <span className="field-label">Snippets</span>
              <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                {SNIPPETS.map((snippet) => (
                  <button
                    key={snippet.label}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setCode(snippet.code);
                      setAsset(null);
                      setDirty(true);
                    }}
                  >
                    {snippet.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="field-label">Saved scripts</span>
              {scripts === null ? (
                <Spinner label="Loading…" />
              ) : scripts.length === 0 ? (
                <p className="tiny muted">No scripts in this project yet.</p>
              ) : (
                <ul className="list">
                  {scripts.map((item) => (
                    <li key={item.id}>
                      <button type="button" className={`list-row ${asset?.id === item.id ? 'active' : ''}`} onClick={() => openScript(item.id)}>
                        <Icon name="code" size={13} />
                        <span className="truncate">{item.title}</span>
                        <span className="tiny muted">{timeAgo(item.createdAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>

        <Card
          title={asset ? asset.title : 'Untitled script'}
          action={
            <div className="row" style={{ gap: 8 }}>
              <span className="tiny muted mono">
                Ln {caret.line}, Col {caret.col} · {lines.length} lines
              </span>
              <Button size="sm" variant="ghost" icon="copy" onClick={() => copyToClipboard(code).then(() => toast('Copied.', 'ok')).catch(() => toast('Copy failed.', 'error'))}>
                Copy
              </Button>
            </div>
          }
        >
          <div className="stack" style={{ gap: 10 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <input className="input grow" placeholder="Find" value={find} onChange={(e) => setFind(e.target.value)} />
              <input className="input grow" placeholder="Replace" value={replace} onChange={(e) => setReplace(e.target.value)} />
              <Button size="sm" variant="ghost" onClick={() => doReplace(false)} disabled={!find}>
                Replace
              </Button>
              <Button size="sm" variant="ghost" onClick={() => doReplace(true)} disabled={!find}>
                All
              </Button>
            </div>

            <div className="code-editor">
              <div className="gutter mono tiny" aria-hidden>
                {lines.map((_, index) => (
                  <span key={index}>{index + 1}</span>
                ))}
              </div>
              <textarea
                ref={textareaRef}
                className="code-area mono"
                value={code}
                spellCheck={false}
                onChange={(e) => {
                  setCode(e.target.value);
                  setDirty(true);
                }}
                onKeyUp={updateCaret}
                onClick={updateCaret}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const next = `${code.slice(0, start)}    ${code.slice(el.selectionEnd)}`;
                    setCode(next);
                    setDirty(true);
                    requestAnimationFrame(() => {
                      el.selectionStart = el.selectionEnd = start + 4;
                    });
                  }
                }}
                placeholder="-- Your Luau code appears here"
              />
            </div>

            {error && <ErrorNote>{error}</ErrorNote>}

            <Field label="Ask RoForge AI to fix or change this script" hint="It reads the whole script and only changes what is needed.">
              <textarea
                className="input"
                rows={2}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="The zombie never damages the player — find the actual bug and fix it"
              />
            </Field>
            <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
              <Button size="sm" variant="primary" icon="wand" onClick={askAI} loading={busy} disabled={!instruction.trim()}>
                Apply AI revision
              </Button>
            </div>

            {notes && (
              <div className="notice ok">
                <strong>What changed</strong>
                <pre className="mono small" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{notes}</pre>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
