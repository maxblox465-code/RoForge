import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, get, patch, post, withProject } from '../state/AppContext';
import { Viewer3D } from '../components/Viewer3D';
import { Button, Card, Chip, ColorField, EmptyState, ErrorNote, Field, SectionHead, Spinner, Toggle } from '../components/ui';
import { Icon } from '../components/Icons';
import { downloadAsset, uploadFile } from '../lib/api';
import type { Asset, ModelPart, ModelSpec } from '../lib/types';

const CATEGORIES = [
  { id: 'weapon', label: 'Weapons' },
  { id: 'character', label: 'Characters' },
  { id: 'pet', label: 'Pets' },
  { id: 'environment', label: 'Environment' },
  { id: 'vehicle', label: 'Vehicles' },
  { id: 'prop', label: 'Props & tools' },
];

const EXPORTS = [
  { format: 'glb', label: 'GLB' },
  { format: 'obj', label: 'OBJ' },
  { format: 'luau', label: 'Luau builder' },
  { format: 'json', label: 'Spec JSON' },
];

const emptySpec: ModelSpec = { name: 'Untitled model', parts: [] };

export default function ModelStudio({ tool }: { tool: 'model' | 'weapon' | 'map' | 'character' | 'pet' }) {
  const { activeProjectId, assetVersion, bumpAssets, toast, setPanel } = useApp();
  const [prompt, setPrompt] = useState('');
  const [category, setCategory] = useState(tool === 'weapon' ? 'weapon' : tool === 'pet' ? 'pet' : tool === 'character' ? 'character' : tool === 'map' ? 'environment' : 'weapon');
  const [color, setColor] = useState('#5b8cff');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [spec, setSpec] = useState<ModelSpec>(emptySpec);
  const [selected, setSelected] = useState<string | null>(null);
  const [grid, setGrid] = useState(true);
  const [axes, setAxes] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [templates, setTemplates] = useState<{ id: string; name: string; description: string; category: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [reference, setReference] = useState<{ fileId: string; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const title = tool === 'weapon' ? 'Weapon Generator' : tool === 'map' ? 'Map & Environment Generator' : tool === 'character' ? 'Character Generator' : tool === 'pet' ? 'Pet Generator' : '3D Model Generator';

  useEffect(() => {
    get<{ templates: { id: string; name: string; description: string; category: string }[] }>('/templates?category=model')
      .then((data) => setTemplates(data.templates.filter((t) => t.category === 'model')))
      .catch(() => setTemplates([]));
  }, []);

  useEffect(() => {
    if (!assetVersion) return;
  }, [assetVersion]);

  const loadSpec = useCallback(async (assetId: string) => {
    const data = await get<{ asset: Asset }>(`/assets/${assetId}`);
    setAsset(data.asset);
    setSpec(data.asset.spec || emptySpec);
    setSelected(data.asset.spec?.parts?.[0]?.name || null);
  }, []);

  const generate = async (opts?: { templateId?: string }) => {
    if (!opts?.templateId && !prompt.trim() && !reference) {
      setError('Describe the model you want, or pick a template.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let referenceNote = '';
      if (reference) {
        const analysis = await post<{ analysis: string }>('/analyze', {
          fileId: reference.fileId,
          prompt: 'Describe this reference model for a 3D blockout: silhouette, main volumes, proportions, colours and distinguishing details.',
        });
        referenceNote = `Reference model description: ${analysis.analysis}`;
      }
      const data = await post<{ asset: Asset }>('/generate/model', {
        prompt: [prompt.trim(), referenceNote].filter(Boolean).join('\n'),
        category,
        color,
        templateId: opts?.templateId || null,
        projectId: activeProjectId,
        tool,
      });
      setAsset(data.asset);
      setSpec(data.asset.spec || emptySpec);
      setSelected(data.asset.spec?.parts?.[0]?.name || null);
      bumpAssets();
      toast('Model built — orbit the preview, tweak parts, then export.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'Model generation failed.');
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
      setSpec(data.asset.spec || spec);
      setInstruction('');
      bumpAssets();
      toast('Model updated.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'The edit failed.');
    } finally {
      setBusy(false);
    }
  };

  const saveSpec = async () => {
    if (!asset) return;
    setSaving(true);
    try {
      await patch(`/assets/${asset.id}`, { spec });
      bumpAssets();
      toast('Part changes saved.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'Could not save the model.');
    } finally {
      setSaving(false);
    }
  };

  const updatePart = (name: string, patchPart: Partial<ModelPart>) => {
    setSpec((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.name === name ? { ...p, ...patchPart } : p)) }));
  };

  const part = useMemo(() => spec.parts.find((p) => p.name === selected) || null, [spec, selected]);

  useEffect(() => {
    setPanel({
      title: 'Model properties',
      content: (
        <div className="stack" style={{ gap: 12 }}>
          <div className="kv">
            <span>Parts</span>
            <strong>{spec.parts.length}</strong>
          </div>
          <div className="kv">
            <span>Project</span>
            <strong>{activeProjectId ? 'Active project' : 'None'}</strong>
          </div>
          {asset ? (
            <>
              <div className="kv">
                <span>Name</span>
                <strong className="truncate">{asset.title}</strong>
              </div>
              <div className="kv">
                <span>Source</span>
                <strong>{asset.provider}</strong>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                <span className="field-label">Hierarchy</span>
                <ul className="hierarchy">
                  {spec.parts.map((p) => (
                    <li key={p.name}>
                      <button type="button" className={selected === p.name ? 'active' : ''} onClick={() => setSelected(p.name)}>
                        <span className="dot" style={{ background: p.color }} />
                        <span className="truncate">{p.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                <span className="field-label">Export</span>
                <div className="row wrap" style={{ gap: 4 }}>
                  {EXPORTS.map((item) => (
                    <Button key={item.format} size="sm" variant="ghost" icon="download" onClick={() => downloadAsset(asset.id, item.format).catch((e) => toast(e.message, 'error'))}>
                      {item.label}
                    </Button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="small muted">Generate a model to inspect parts and export Roblox-ready files.</p>
          )}
        </div>
      ),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, asset, selected, activeProjectId]);

  return (
    <div className="stack">
      <SectionHead title={title} sub="Describe a model in plain language, orbit the real geometry, then export GLB, OBJ or a Luau builder script." />

      <div className="studio-grid wide-left">
        <Card title="Brief">
          <div className="stack" style={{ gap: 14 }}>
            <Field label="What should RoForge build?">
              <textarea
                className="input"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={tool === 'weapon' ? 'A futuristic rifle with a glowing blue energy core, angled stock and magazine' : 'A blocky pet dragon with folded wings and a spiked tail'}
              />
            </Field>

            <div>
              <span className="field-label">Category</span>
              <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                {CATEGORIES.map((item) => (
                  <button key={item.id} type="button" className={`chip ${category === item.id ? 'active' : ''}`} onClick={() => setCategory(item.id)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="row" style={{ gap: 12 }}>
              <Field label="Primary colour">
                <ColorField value={color} onChange={setColor} />
              </Field>
              <Field label="Reference image" hint="Optional — analysed and used as shape context.">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const uploaded = await uploadFile(file, file.name, file.type || 'application/octet-stream');
                      setReference({ fileId: uploaded.fileId, name: uploaded.name });
                    } catch (err) {
                      setError((err as Error).message);
                    }
                  }}
                />
                <div className="row" style={{ gap: 6 }}>
                  <Button size="sm" variant="ghost" icon="upload" onClick={() => fileRef.current?.click()}>
                    {reference ? 'Replace' : 'Upload'}
                  </Button>
                  {reference && (
                    <button type="button" className="chip active" onClick={() => setReference(null)}>
                      {reference.name.slice(0, 16)} <Icon name="close" size={10} />
                    </button>
                  )}
                </div>
              </Field>
            </div>

            <div>
              <span className="field-label">Start from a template</span>
              <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                {templates.slice(0, 10).map((template) => (
                  <button key={template.id} type="button" className="chip" onClick={() => generate({ templateId: template.id })} title={template.description}>
                    {template.name}
                  </button>
                ))}
                {templates.length === 0 && <span className="tiny muted">No templates in this category.</span>}
              </div>
            </div>

            {error && <ErrorNote>{error}</ErrorNote>}

            <Button variant="primary" icon="sparkles" onClick={() => generate()} loading={busy} block>
              Generate model
            </Button>
          </div>
        </Card>

        <Card
          title="3D preview"
          action={
            <div className="row" style={{ gap: 8 }}>
              <Toggle checked={grid} onChange={setGrid} label="Grid" />
              <Toggle checked={axes} onChange={setAxes} label="Axes" />
            </div>
          }
        >
          {busy && !asset ? (
            <Spinner label="Building geometry…" />
          ) : spec.parts.length === 0 ? (
            <EmptyState icon="cube" title="Nothing in the scene" body="Generate a model or load a template to start editing real geometry." />
          ) : (
            <Viewer3D spec={spec} showGrid={grid} showAxes={axes} />
          )}

          {asset && (
            <div className="stack" style={{ gap: 10, marginTop: 12 }}>
              <div className="row wrap" style={{ gap: 6 }}>
                <span className="chip">{spec.parts.length} parts</span>
                <span className="chip">{asset.title}</span>
                <span className="chip">Saved to {asset.projectId ? 'project' : 'library'}</span>
              </div>
              <Field label="Edit with AI">
                <textarea
                  className="input"
                  rows={2}
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  placeholder="Make the barrel longer and add a scope on top"
                />
              </Field>
              <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
                <Button size="sm" variant="ghost" icon="refresh" onClick={() => generate()} loading={busy}>
                  Regenerate
                </Button>
                <Button size="sm" variant="primary" icon="wand" onClick={applyEdit} loading={busy} disabled={!instruction.trim()}>
                  Apply edit
                </Button>
              </div>
            </div>
          )}
        </Card>

        {asset && part && (
          <Card title="Part editor" action={<Button size="sm" variant="ghost" icon="save" onClick={saveSpec} loading={saving}>Save</Button>}>
            <div className="stack" style={{ gap: 12 }}>
              <Field label="Part">
                <select className="input" value={selected || ''} onChange={(e) => setSelected(e.target.value)}>
                  {spec.parts.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Colour">
                <ColorField value={part.color} onChange={(value) => updatePart(part.name, { color: value })} />
              </Field>
              <Field label="Material">
                <select className="input" value={part.material} onChange={(e) => updatePart(part.name, { material: e.target.value })}>
                  {['SmoothPlastic', 'Metal', 'Neon', 'Wood', 'Concrete', 'Glass', 'Fabric'].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </Field>
              {(['size', 'position', 'rotation'] as const).map((key) => (
                <div key={key}>
                  <span className="field-label">{key}</span>
                  <div className="triple">
                    {[0, 1, 2].map((axis) => (
                      <input
                        key={axis}
                        className="input mono"
                        type="number"
                        step="0.25"
                        value={part[key][axis]}
                        onChange={(e) => {
                          const next = [...part[key]] as [number, number, number];
                          next[axis] = Number(e.target.value);
                          updatePart(part.name, { [key]: next } as Partial<ModelPart>);
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
