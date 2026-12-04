import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useApp, get, patch, post } from '../state/AppContext';
import { Button, Card, ColorField, EmptyState, ErrorNote, Field, SectionHead, Spinner, Tabs } from '../components/ui';
import { Icon } from '../components/Icons';
import { downloadAsset } from '../lib/api';
import type { Asset, UINode } from '../lib/types';

interface UITree {
  name: string;
  rootType: string;
  children: UINode[];
}

const emptyTree: UITree = { name: 'RoForgeGui', rootType: 'ScreenGui', children: [] };

const CLASSES = ['Frame', 'TextLabel', 'TextButton', 'ImageLabel', 'ImageButton', 'ScrollingFrame', 'CanvasGroup'];

function udim(value: unknown, axis: 0 | 1): string {
  if (typeof value === 'number') return `${value}px`;
  if (typeof value === 'string') {
    const nums = value.split(',').map((n) => Number(n.trim()) || 0);
    if (nums.length === 4) {
      const scale = nums[axis];
      const offset = nums[axis + 2];
      return `calc(${scale * 100}% + ${offset}px)`;
    }
    if (nums.length === 2) return `calc(${nums[0] * 100}% + ${nums[1]}px)`;
  }
  return 'auto';
}

function anchor(value: unknown): string {
  if (typeof value !== 'string') return '0 0';
  const nums = value.split(',').map((n) => Number(n.trim()) || 0);
  return nums.length === 2 ? `${nums[0]} ${nums[1]}` : '0 0';
}

function color(value: unknown, fallback = 'transparent'): string {
  if (typeof value === 'string' && value.startsWith('#')) return value;
  if (Array.isArray(value) && value.length === 3) {
    return `rgb(${value.map((n) => Math.round(Number(n) * 255)).join(',')})`;
  }
  return fallback;
}

function nodeStyle(node: UINode): CSSProperties {
  const p = node.props || {};
  const style: CSSProperties = {
    position: 'absolute',
    left: p.Position !== undefined ? udim(p.Position, 0) : undefined,
    top: p.Position !== undefined ? udim(p.Position, 1) : undefined,
    width: p.Size !== undefined ? udim(p.Size, 0) : undefined,
    height: p.Size !== undefined ? udim(p.Size, 1) : undefined,
    transform: `translate(${anchor(p.AnchorPoint).split(' ').map((v) => `-${Number(v) * 100}%`).join(', ')})`,
    transformOrigin: 'center',
    rotate: p.Rotation ? `${Number(p.Rotation)}deg` : undefined,
    zIndex: p.ZIndex ? Number(p.ZIndex) : undefined,
    background: color(p.BackgroundColor3),
    opacity: p.BackgroundTransparency !== undefined ? 1 - Number(p.BackgroundTransparency) : undefined,
    borderRadius: p.CornerRadius ? `${Number(p.CornerRadius)}px` : undefined,
    border: p.Thickness ? `${Number(p.Thickness)}px solid ${color(p.Color, '#3b82f6')}` : undefined,
    color: color(p.TextColor3, '#eaf1ff'),
    fontSize: p.TextSize ? `${Math.max(Number(p.TextSize) * 0.62, 8)}px` : undefined,
    display: p.Visible === false || p.Visible === 'false' ? 'none' : undefined,
    overflow: p.ClipsDescendants ? 'hidden' : undefined,
    padding: p.PaddingLeft ? `${Number(p.PaddingLeft) * 0.6}px` : undefined,
    boxShadow: p.CornerRadius ? '0 12px 32px rgba(4, 10, 26, 0.45)' : undefined,
  };
  if (node.type === 'TextLabel' || node.type === 'TextButton') {
    style.display = 'flex';
    style.alignItems = 'center';
    style.justifyContent = p.TextXAlignment === 'Left' ? 'flex-start' : 'center';
    style.textAlign = (p.TextXAlignment as CSSProperties['textAlign']) || 'center';
    style.fontWeight = p.Font === 'GothamBold' || p.Font === 'GothamBlack' ? 700 : 500;
    style.lineHeight = 1.25;
  }
  if (node.type === 'ImageLabel' || node.type === 'ImageButton') {
    style.backgroundImage = typeof p.Image === 'string' && p.Image ? `url(${p.Image})` : undefined;
    style.backgroundSize = 'cover';
    style.backgroundPosition = 'center';
  }
  if (p.FillDirection === 'Vertical' || p.CellSize) {
    style.display = 'flex';
    style.flexDirection = 'column';
    style.gap = p.CellPadding ? `${Number(p.CellPadding)}px` : '6px';
    style.padding = `${Number(p.PaddingTop || 8) * 0.6}px`;
  }
  return style;
}

function renderNode(node: UINode, path: string, selected: string | null, onSelect: (path: string, node: UINode) => void): ReactNode {
  const content =
    node.type === 'TextLabel' || node.type === 'TextButton'
      ? String(node.props?.Text ?? '')
      : (node.props?.Text as string) || null;
  return (
    <div
      key={path}
      style={nodeStyle(node)}
      className={`ui-node ${selected === path ? 'selected' : ''} ${node.type === 'TextButton' ? 'is-button' : ''}`}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(path, node);
      }}
      title={`${node.name} (${node.type})`}
    >
      {content}
      {node.children.map((child, index) => renderNode(child, `${path}/${index}`, selected, onSelect))}
    </div>
  );
}

function findNode(nodes: UINode[], path: string): UINode | null {
  const parts = path.split('/').slice(1).map(Number);
  let list = nodes;
  let node: UINode | null = null;
  for (const index of parts) {
    node = list[index] || null;
    if (!node) return null;
    list = node.children;
  }
  return node;
}

function updateNode(nodes: UINode[], path: string, patchProps: Record<string, unknown>): UINode[] {
  const parts = path.split('/').slice(1).map(Number);
  const clone = structuredClone(nodes);
  let list = clone;
  let node: UINode | null = null;
  for (const index of parts) {
    node = list[index] || null;
    if (!node) return clone;
    list = node.children;
  }
  if (node) node.props = { ...node.props, ...patchProps };
  return clone;
}

function hierarchy(nodes: UINode[], depth = 0): { path: string; node: UINode; depth: number }[] {
  const out: { path: string; node: UINode; depth: number }[] = [];
  nodes.forEach((node, index) => {
    const path = `/${index}`;
    out.push({ path, node, depth });
    for (const child of hierarchy(node.children, depth + 1)) {
      out.push({ path: `${path}${child.path}`, node: child.node, depth: child.depth });
    }
  });
  return out;
}

export default function UIDesigner() {
  const { activeProjectId, bumpAssets, toast } = useApp();
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [tree, setTree] = useState<UITree>(emptyTree);
  const [selected, setSelected] = useState<string | null>(null);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [instruction, setInstruction] = useState('');
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'preview' | 'script'>('preview');
  const [script, setScript] = useState('');
  const scriptLoaded = useRef(false);

  const selectedNode = useMemo(() => (selected ? findNode(tree.children, selected) : null), [tree, selected]);
  const flat = useMemo(() => hierarchy(tree.children), [tree]);

  const generate = async () => {
    if (!prompt.trim()) {
      setError('Describe the interface you want.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ asset: Asset }>('/generate/ui', { prompt: prompt.trim(), projectId: activeProjectId });
      setAsset(data.asset);
      setTree((data.asset.tree as unknown as UITree) || emptyTree);
      setSelected('/0');
      scriptLoaded.current = false;
      bumpAssets();
      toast('Interface generated with Luau export.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'UI generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const applyEdit = async () => {
    if (!asset || !instruction.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ asset: Asset }>(`/generate/assets/${asset.id}/edit`, { instruction: instruction.trim() });
      setAsset(data.asset);
      setTree((data.asset.tree as unknown as UITree) || tree);
      setInstruction('');
      scriptLoaded.current = false;
      bumpAssets();
      toast('Interface updated.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'The edit failed.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!asset) return;
    setSaving(true);
    try {
      await patch(`/assets/${asset.id}`, { tree });
      bumpAssets();
      toast('UI saved.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'Could not save the UI.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (tab !== 'script' || !asset || scriptLoaded.current) return;
    scriptLoaded.current = true;
    get<{ asset: Asset }>(`/assets/${asset.id}`)
      .then(() => fetch(`/api/assets/${asset.id}/export?format=luau`, { credentials: 'include' }))
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('Script export failed.'))))
      .then(setScript)
      .catch((err) => setError(err.message));
  }, [tab, asset]);

  const props = selectedNode?.props || {};

  return (
    <div className="stack">
      <SectionHead
        title="UI Designer"
        sub="Generate full Roblox ScreenGuis, edit them visually, and export a Studio-ready Luau builder script."
        action={asset ? <Button size="sm" variant="ghost" icon="save" onClick={save} loading={saving}>Save</Button> : null}
      />

      <div className="studio-grid wide-left">
        <Card title="Brief">
          <div className="stack" style={{ gap: 12 }}>
            <Field label="Describe the interface">
              <textarea
                className="input"
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="A simulator shop with a header, three pet cards showing price and buy buttons, and a close button"
              />
            </Field>
            {error && <ErrorNote>{error}</ErrorNote>}
            <Button variant="primary" icon="sparkles" onClick={generate} loading={busy} block>
              Generate interface
            </Button>

            {asset && (
              <>
                <Field label="Refine with AI">
                  <textarea
                    className="input"
                    rows={2}
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    placeholder="Make the cards wider and add a coin icon to the price row"
                  />
                </Field>
                <Button variant="ghost" icon="wand" onClick={applyEdit} loading={busy} disabled={!instruction.trim()} block>
                  Apply refinement
                </Button>
                <div className="row wrap" style={{ gap: 6 }}>
                  <Button size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset.id, 'luau').catch((e) => toast(e.message, 'error'))}>
                    Luau script
                  </Button>
                  <Button size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset.id, 'json').catch((e) => toast(e.message, 'error'))}>
                    Tree JSON
                  </Button>
                </div>
              </>
            )}
          </div>
        </Card>

        <Card
          title="Canvas"
          action={
            <div className="row" style={{ gap: 8 }}>
              <Tabs
                tabs={[
                  { id: 'preview', label: 'Preview' },
                  { id: 'script', label: 'Luau' },
                ]}
                value={tab}
                onChange={(id) => setTab(id as 'preview' | 'script')}
              />
              {tab === 'preview' && (
                <Tabs
                  tabs={[
                    { id: 'desktop', label: 'Desktop' },
                    { id: 'mobile', label: 'Mobile' },
                  ]}
                  value={device}
                  onChange={(id) => setDevice(id as 'desktop' | 'mobile')}
                />
              )}
            </div>
          }
        >
          {busy && !asset ? (
            <Spinner label="Designing interface…" />
          ) : tree.children.length === 0 ? (
            <EmptyState icon="ui" title="No interface yet" body="Describe a HUD, shop, inventory or admin panel and RoForge will build the tree plus the Luau that recreates it." />
          ) : tab === 'script' ? (
            <pre className="code-view mono small">{script || 'Loading script…'}</pre>
          ) : (
            <div className={`ui-canvas ${device}`} onClick={() => setSelected(null)}>
              <div className="ui-canvas-inner" style={{ background: '#060d1e' }}>
                {tree.children.map((child, index) => renderNode(child, `/${index}`, selected, (path) => setSelected(path)))}
              </div>
              <span className="ui-canvas-label tiny">{device === 'desktop' ? '1280 × 720' : '390 × 720 mobile'}</span>
            </div>
          )}
        </Card>

        {asset && (
          <Card title="Hierarchy & properties">
            <div className="stack" style={{ gap: 12 }}>
              <ul className="hierarchy">
                {flat.map((item) => (
                  <li key={item.path}>
                    <button
                      type="button"
                      className={selected === item.path ? 'active' : ''}
                      style={{ paddingLeft: 8 + item.depth * 12 }}
                      onClick={() => setSelected(item.path)}
                    >
                      <Icon name={item.node.type === 'TextButton' ? 'ui' : 'iconSquare'} size={12} />
                      <span className="truncate">{item.node.name}</span>
                      <span className="tiny muted">{item.node.type}</span>
                    </button>
                  </li>
                ))}
              </ul>

              {selectedNode && selected ? (
                <div className="stack" style={{ gap: 10 }}>
                  <Field label="Name">
                    <input
                      className="input"
                      value={selectedNode.name}
                      onChange={(e) => {
                        const next = structuredClone(tree.children);
                        const node = findNode(next, selected);
                        if (node) node.name = e.target.value;
                        setTree({ ...tree, children: next });
                      }}
                    />
                  </Field>
                  <Field label="Class">
                    <select
                      className="input"
                      value={selectedNode.type}
                      onChange={(e) => {
                        const next = structuredClone(tree.children);
                        const node = findNode(next, selected);
                        if (node) node.type = e.target.value;
                        setTree({ ...tree, children: next });
                      }}
                    >
                      {CLASSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid-2">
                    <Field label="Size (x,y scale,offset)">
                      <input
                        className="input mono"
                        value={String(props.Size ?? '')}
                        onChange={(e) => setTree({ ...tree, children: updateNode(tree.children, selected, { Size: e.target.value }) })}
                      />
                    </Field>
                    <Field label="Position">
                      <input
                        className="input mono"
                        value={String(props.Position ?? '')}
                        onChange={(e) => setTree({ ...tree, children: updateNode(tree.children, selected, { Position: e.target.value }) })}
                      />
                    </Field>
                  </div>
                  {(selectedNode.type === 'TextLabel' || selectedNode.type === 'TextButton') && (
                    <Field label="Text">
                      <input
                        className="input"
                        value={String(props.Text ?? '')}
                        onChange={(e) => setTree({ ...tree, children: updateNode(tree.children, selected, { Text: e.target.value }) })}
                      />
                    </Field>
                  )}
                  <Field label="Background colour">
                    <ColorField
                      value={color(props.BackgroundColor3, '#0b1220')}
                      onChange={(value) => setTree({ ...tree, children: updateNode(tree.children, selected, { BackgroundColor3: value }) })}
                    />
                  </Field>
                  <div className="grid-2">
                    <Field label="Corner radius">
                      <input
                        className="input"
                        type="number"
                        value={Number(props.CornerRadius ?? 0)}
                        onChange={(e) => setTree({ ...tree, children: updateNode(tree.children, selected, { CornerRadius: Number(e.target.value) }) })}
                      />
                    </Field>
                    <Field label="Stroke thickness">
                      <input
                        className="input"
                        type="number"
                        value={Number(props.Thickness ?? 0)}
                        onChange={(e) => setTree({ ...tree, children: updateNode(tree.children, selected, { Thickness: Number(e.target.value) }) })}
                      />
                    </Field>
                  </div>
                  <div className="grid-2">
                    <Field label="Text size">
                      <input
                        className="input"
                        type="number"
                        value={Number(props.TextSize ?? 14)}
                        onChange={(e) => setTree({ ...tree, children: updateNode(tree.children, selected, { TextSize: Number(e.target.value) }) })}
                      />
                    </Field>
                    <Field label="Text colour">
                      <ColorField
                        value={color(props.TextColor3, '#eaf1ff')}
                        onChange={(value) => setTree({ ...tree, children: updateNode(tree.children, selected, { TextColor3: value }) })}
                      />
                    </Field>
                  </div>
                  <Button size="sm" variant="ghost" icon="save" onClick={save} loading={saving} block>
                    Save property changes
                  </Button>
                </div>
              ) : (
                <p className="small muted">Select an element on the canvas or in the hierarchy to edit its Roblox properties.</p>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
