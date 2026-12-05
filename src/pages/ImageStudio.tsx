import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp, get, patch, del, post, withProject } from '../state/AppContext';
import { Button, Card, Chip, EmptyState, ErrorNote, Field, KindBadge, SectionHead, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';
import { fileUrl, triggerDownload, uploadFile } from '../lib/api';
import { timeAgo } from '../lib/media';
import type { Asset, ImagePreset } from '../lib/types';

const PRESETS: ImagePreset[] = [
  {
    id: 'thumbnail',
    label: 'Game thumbnail',
    width: 1920,
    height: 1080,
    ratio: '16:9',
    aspect: '16:9',
    composition: 'Hero subject on the right third, title space on the left, layered depth, rim light.',
    guidance: 'Compose as a Roblox store thumbnail, not a square crop.',
  },
  {
    id: 'icon',
    label: 'Game icon',
    width: 512,
    height: 512,
    ratio: '1:1',
    aspect: '1:1',
    composition: 'One centred hero object, thick readable shapes, no small text.',
    guidance: 'Must stay readable when displayed at 150px.',
  },
  {
    id: 'gamepass',
    label: 'Gamepass icon',
    width: 150,
    height: 150,
    ratio: '1:1',
    aspect: '1:1',
    composition: 'Single product hero, extreme contrast, no fine detail.',
    guidance: 'Designed for a 150×150 slot; avoid thin strokes and small lettering.',
  },
  {
    id: 'custom',
    label: 'Custom canvas',
    width: 1024,
    height: 1024,
    ratio: '1:1',
    aspect: '1:1',
    composition: 'Freeform composition.',
    guidance: 'Follow the requested framing.',
  },
];

const STYLES = ['vibrant 3D', 'cinematic', 'stylized cartoon', 'dark futuristic', 'iconic flat', 'hand-painted'];

type ToolId = 'thumbnail' | 'icon' | 'gamepass' | 'texture';

const TOOL_COPY: Record<ToolId, { title: string; sub: string; preset: string; placeholder: string }> = {
  thumbnail: {
    title: 'Thumbnail Generator',
    sub: 'Compose Roblox store art at 1920×1080 with real generation and per-format composition.',
    preset: 'thumbnail',
    placeholder: 'A blocky hero standing on a floating island, pets glowing around them, stormy blue sky, bold title space on the left',
  },
  icon: {
    title: 'Game Icon Generator',
    sub: 'Square 512×512 icons built to read at a glance in the Roblox game grid.',
    preset: 'icon',
    placeholder: 'A single glowing blue crystal sword centred on dark navy, thick readable silhouette',
  },
  gamepass: {
    title: 'Gamepass Generator',
    sub: '150×150 gamepass art where the product is unmistakable at small size.',
    preset: 'gamepass',
    placeholder: 'A golden speed boost potion, extreme contrast, no small text',
  },
  texture: {
    title: 'Texture Generator',
    sub: 'Tileable Roblox surface textures for parts and meshes.',
    preset: 'custom',
    placeholder: 'Seamless brushed sci-fi metal panel texture, blue-grey, subtle scratches, tileable',
  },
};

async function convertImage(fileId: string, format: 'png' | 'jpg', title: string) {
  const res = await fetch(fileUrl(fileId), { credentials: 'include' });
  if (!res.ok) throw new Error('The image could not be downloaded.');
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  if (format === 'jpg') {
    ctx.fillStyle = '#050a18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0);
  const out = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), format === 'jpg' ? 'image/jpeg' : 'image/png', 0.94),
  );
  if (!out) throw new Error('The image could not be converted.');
  const safe = title.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-+|-+$/g, '') || 'roforge-image';
  triggerDownload(out, `${safe}.${format}`);
}

export default function ImageStudio({ tool }: { tool: ToolId }) {
  const { activeProjectId, assetVersion, bumpAssets, toast, setPanel } = useApp();
  const copy = TOOL_COPY[tool];
  const [prompt, setPrompt] = useState('');
  const [preset, setPreset] = useState(copy.preset);
  const [style, setStyle] = useState(STYLES[0]);
  const [count, setCount] = useState(1);
  const [format, setFormat] = useState<'png' | 'jpg'>('png');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Asset[]>([]);
  const [history, setHistory] = useState<Asset[] | null>(null);
  const [references, setReferences] = useState<{ fileId: string; url: string; name: string }[]>([]);
  const [refBusy, setRefBusy] = useState(false);
  const [refAnalysis, setRefAnalysis] = useState<string | null>(null);
  const [refine, setRefine] = useState<{ asset: Asset; instruction: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const presetDef = PRESETS.find((p) => p.id === preset) || PRESETS[0];

  const loadHistory = useCallback(async () => {
    try {
      const data = await get<{ assets: Asset[] }>(withProject(`/assets?kind=image&tool=${tool}&limit=12`, activeProjectId));
      setHistory(data.assets);
    } catch {
      setHistory([]);
    }
  }, [activeProjectId, tool]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, assetVersion]);

  useEffect(() => {
    setPanel({
      title: 'Image settings',
      content: (
        <div className="stack" style={{ gap: 12 }}>
          <div className="kv">
            <span>Output</span>
            <strong>{presetDef.label}</strong>
          </div>
          <div className="kv">
            <span>Canvas</span>
            <strong>
              {presetDef.width} × {presetDef.height}
            </strong>
          </div>
          <div className="kv">
            <span>Ratio</span>
            <strong>{presetDef.ratio}</strong>
          </div>
          <div className="kv">
            <span>File</span>
            <strong>{format.toUpperCase()}</strong>
          </div>
          <p className="small muted">{presetDef.composition}</p>
          <p className="small muted">{presetDef.guidance}</p>
          {refAnalysis && (
            <div className="stack" style={{ gap: 6 }}>
              <strong className="small">Reference analysis</strong>
              <p className="tiny muted" style={{ whiteSpace: 'pre-wrap' }}>
                {refAnalysis}
              </p>
            </div>
          )}
        </div>
      ),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, format, refAnalysis]);

  const addReference = async (files: FileList | null) => {
    if (!files?.length) return;
    setRefBusy(true);
    try {
      for (const file of Array.from(files).slice(0, 3)) {
        const uploaded = await uploadFile(file, file.name, file.type || 'image/png');
        setReferences((prev) => [...prev, { fileId: uploaded.fileId, url: fileUrl(uploaded.fileId), name: uploaded.name }]);
      }
    } catch (err) {
      setError((err as Error).message || 'The reference image could not be uploaded.');
    } finally {
      setRefBusy(false);
    }
  };

  const analyzeReferences = async () => {
    if (!references.length) return;
    setRefBusy(true);
    setError(null);
    try {
      const analyses: string[] = [];
      for (const reference of references) {
        const data = await post<{ analysis: string }>('/analyze', {
          fileId: reference.fileId,
          prompt:
            'Describe this reference for an image generation prompt: composition, focal subject, colour palette with hex values, lighting and art style.',
        });
        analyses.push(data.analysis);
      }
      const joined = analyses.join('\n\n');
      setRefAnalysis(joined);
      toast('Reference analysed — the description is added to your prompt.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'The reference could not be analysed.');
    } finally {
      setRefBusy(false);
    }
  };

  const generate = async () => {
    const base = prompt.trim();
    if (!base && !refAnalysis) {
      setError('Describe the image you want to generate.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const fullPrompt = [base, refAnalysis ? `Match this reference: ${refAnalysis}` : ''].filter(Boolean).join('\n');
      const data = await post<{ assets: Asset[] }>('/generate/image', {
        prompt: fullPrompt,
        preset,
        style,
        count,
        tool,
        format,
        projectId: activeProjectId,
      });
      setResults(data.assets);
      bumpAssets();
      toast(`${data.assets.length} image${data.assets.length === 1 ? '' : 's'} generated.`, 'ok');
    } catch (err) {
      setError((err as Error).message || 'Image generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const applyRefine = async () => {
    if (!refine?.instruction.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const data = await post<{ asset: Asset }>(`/generate/assets/${refine.asset.id}/edit`, {
        instruction: refine.instruction.trim(),
      });
      setResults((prev) => [data.asset, ...prev]);
      setRefine(null);
      bumpAssets();
      toast('Revised image created.', 'ok');
    } catch (err) {
      setError((err as Error).message || 'The revision failed.');
    } finally {
      setBusy(false);
    }
  };

  const toggleFavorite = async (asset: Asset) => {
    try {
      await patch(`/assets/${asset.id}`, { favorite: !asset.favorite });
      setResults((prev) => prev.map((a) => (a.id === asset.id ? { ...a, favorite: !a.favorite } : a)));
      setHistory((prev) => (prev || []).map((a) => (a.id === asset.id ? { ...a, favorite: !a.favorite } : a)));
    } catch {
      toast('Could not update the favorite.', 'error');
    }
  };

  const remove = async (asset: Asset) => {
    try {
      await del(`/assets/${asset.id}`);
      setResults((prev) => prev.filter((a) => a.id !== asset.id));
      setHistory((prev) => (prev || []).filter((a) => a.id !== asset.id));
      bumpAssets();
    } catch {
      toast('Delete failed.', 'error');
    }
  };

  const gallery = results.length ? results : [];

  return (
    <div className="stack">
      <SectionHead title={copy.title} sub={copy.sub} />

      <div className="studio-grid">
        <Card title="Brief">
          <div className="stack" style={{ gap: 14 }}>
            <Field label="Describe the image" hint="Be specific about subject, lighting, palette and text space.">
              <textarea
                className="input"
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={copy.placeholder}
              />
            </Field>

            <div>
              <span className="field-label">Output type</span>
              <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                {PRESETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`chip ${preset === item.id ? 'active' : ''}`}
                    onClick={() => setPreset(item.id)}
                  >
                    {item.label}
                    <span className="tiny muted">
                      {item.width}×{item.height}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="field-label">Visual style</span>
              <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                {STYLES.map((item) => (
                  <button key={item} type="button" className={`chip ${style === item ? 'active' : ''}`} onClick={() => setStyle(item)}>
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="row" style={{ gap: 12 }}>
              <Field label="Variations">
                <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Download format">
                <select className="input" value={format} onChange={(e) => setFormat(e.target.value as 'png' | 'jpg')}>
                  <option value="png">PNG</option>
                  <option value="jpg">JPG</option>
                </select>
              </Field>
            </div>

            <div>
              <span className="field-label">Reference images</span>
              <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                {references.map((reference) => (
                  <span key={reference.fileId} className="ref-thumb">
                    <img src={reference.url} alt={reference.name} />
                    <button type="button" onClick={() => setReferences((prev) => prev.filter((r) => r.fileId !== reference.fileId))}>
                      <Icon name="close" size={11} />
                    </button>
                  </span>
                ))}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) => {
                    void addReference(e.target.files);
                    e.target.value = '';
                  }}
                />
                <Button size="sm" variant="ghost" icon="upload" onClick={() => fileRef.current?.click()} disabled={refBusy}>
                  Add
                </Button>
                {references.length > 0 && (
                  <Button size="sm" variant="ghost" icon="eye" onClick={analyzeReferences} disabled={refBusy || busy}>
                    Analyse reference
                  </Button>
                )}
              </div>
            </div>

            <div className="preview-frame" style={{ aspectRatio: `${presetDef.width} / ${presetDef.height}` }}>
              <div className="preview-safe">
                <span>
                  {presetDef.width} × {presetDef.height}
                </span>
                <span>{presetDef.composition}</span>
              </div>
            </div>

            {error && <ErrorNote>{error}</ErrorNote>}

            <Button variant="primary" icon="sparkles" onClick={generate} loading={busy} block>
              Generate {presetDef.label.toLowerCase()}
            </Button>
          </div>
        </Card>

        <Card
          title="Results"
          action={
            results.length > 0 ? (
              <span className="tiny muted">{results.length} generated</span>
            ) : null
          }
        >
          {busy && !gallery.length ? (
            <Spinner label="Generating…" />
          ) : gallery.length === 0 ? (
            <EmptyState
              icon="image"
              title="No images yet"
              body="Write a brief and generate. Each result can be refined, downloaded in your chosen format, favorited or deleted."
            />
          ) : (
            <div className={`image-grid preset-${preset}`}>
              {gallery.map((asset) => (
                <figure key={asset.id} className="image-card">
                  <img src={fileUrl(asset.fileId)} alt={asset.title} />
                  <figcaption>
                    <div className="row between" style={{ gap: 6 }}>
                      <strong className="truncate small">{asset.title}</strong>
                      <KindBadge kind={asset.kind} />
                    </div>
                    <span className="tiny muted">
                      {String(asset.meta?.preset || presetDef.label)} · {timeAgo(asset.createdAt)}
                    </span>
                    <div className="row wrap" style={{ gap: 4 }}>
                      <Button size="sm" variant="ghost" icon="download" onClick={() => convertImage(asset.fileId, format, asset.title).catch((e) => toast(e.message, 'error'))}>
                        {format.toUpperCase()}
                      </Button>
                      <Button size="sm" variant="ghost" icon="wand" onClick={() => setRefine({ asset, instruction: '' })}>
                        Refine
                      </Button>
                      <Button size="sm" variant="ghost" icon="star" onClick={() => toggleFavorite(asset)}>
                        {asset.favorite ? 'Saved' : 'Favourite'}
                      </Button>
                      <Button size="sm" variant="ghost" icon="trash" onClick={() => remove(asset)}>
                        Delete
                      </Button>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}

          {refine && (
            <div className="refine-box">
              <strong className="small">Revise “{refine.asset.title}”</strong>
              <textarea
                className="input"
                rows={3}
                value={refine.instruction}
                onChange={(e) => setRefine({ ...refine, instruction: e.target.value })}
                placeholder="Make the background darker and move the hero to the left third"
              />
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <Button size="sm" variant="ghost" onClick={() => setRefine(null)}>
                  Cancel
                </Button>
                <Button size="sm" variant="primary" icon="wand" onClick={applyRefine} loading={busy}>
                  Create revision
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card title="Recent images in this project">
        {history === null ? (
          <Spinner label="Loading…" />
        ) : history.length === 0 ? (
          <p className="small muted">Nothing generated with this tool yet.</p>
        ) : (
          <div className="thumb-row">
            {history.map((asset) => (
              <button
                key={asset.id}
                type="button"
                className="thumb"
                onClick={() => setResults((prev) => [asset, ...prev.filter((a) => a.id !== asset.id)])}
                title={asset.title}
              >
                <img src={fileUrl(asset.fileId)} alt={asset.title} loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
