import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, get, patch, del, post, withProject } from '../state/AppContext';
import { Button, Card, Chip, EmptyState, ErrorNote, Field, KindBadge, Modal, SectionHead, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';
import { downloadAsset, fileUrl } from '../lib/api';
import { timeAgo } from '../lib/media';
import type { Asset } from '../lib/types';

interface Folder {
  id: string;
  name: string;
}

const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'model', label: 'Models' },
  { id: 'ui', label: 'UI' },
  { id: 'script', label: 'Scripts' },
  { id: 'animation', label: 'Animations' },
  { id: 'texture', label: 'Textures' },
];

const EXPORTS: Record<string, { format: string; label: string }[]> = {
  model: [
    { format: 'glb', label: 'GLB' },
    { format: 'obj', label: 'OBJ' },
    { format: 'luau', label: 'Luau builder' },
    { format: 'json', label: 'JSON' },
  ],
  ui: [
    { format: 'luau', label: 'Luau ScreenGui' },
    { format: 'json', label: 'Tree JSON' },
  ],
  animation: [
    { format: 'rbxmx', label: 'KeyframeSequence' },
    { format: 'luau', label: 'Luau script' },
    { format: 'json', label: 'JSON' },
  ],
  script: [],
  image: [],
  texture: [],
};

export default function AssetLibrary() {
  const { activeProjectId, assetVersion, bumpAssets, toast } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<Asset[] | null>(null);
  const [kind, setKind] = useState('all');
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [folderId, setFolderId] = useState<string>('');
  const [preview, setPreview] = useState<Asset | null>(null);
  const [renaming, setRenaming] = useState<Asset | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (kind !== 'all') params.set('kind', kind);
      if (query.trim()) params.set('q', query.trim());
      if (favoritesOnly) params.set('favorite', 'true');
      if (folderId) params.set('folderId', folderId);
      const data = await get<{ assets: Asset[] }>(withProject(`/assets?${params.toString()}`, activeProjectId));
      setItems(data.assets);
    } catch (err) {
      setError((err as Error).message || 'Could not load assets.');
      setItems([]);
    }
  }, [activeProjectId, kind, query, favoritesOnly, folderId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), query ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [load, assetVersion, query]);

  useEffect(() => {
    get<{ folders: Folder[] }>(withProject('/folders', activeProjectId))
      .then((data) => setFolders(data.folders))
      .catch(() => setFolders([]));
  }, [activeProjectId, assetVersion]);

  const toggleFavorite = async (asset: Asset) => {
    try {
      await patch(`/assets/${asset.id}`, { favorite: !asset.favorite });
      setItems((prev) => (prev ? prev.map((a) => (a.id === asset.id ? { ...a, favorite: !a.favorite } : a)) : prev));
      if (preview?.id === asset.id) setPreview({ ...preview, favorite: !asset.favorite });
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const remove = async (asset: Asset) => {
    if (!window.confirm(`Delete "${asset.title}"? This cannot be undone.`)) return;
    try {
      await del(`/assets/${asset.id}`);
      setItems((prev) => (prev ? prev.filter((a) => a.id !== asset.id) : prev));
      setPreview(null);
      bumpAssets();
      toast('Asset deleted.', 'ok');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const rename = async () => {
    if (!renaming || !title.trim()) return;
    try {
      await patch(`/assets/${renaming.id}`, { title: title.trim() });
      setItems((prev) => (prev ? prev.map((a) => (a.id === renaming.id ? { ...a, title: title.trim() } : a)) : prev));
      setRenaming(null);
      bumpAssets();
      toast('Renamed.', 'ok');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const moveToFolder = async (asset: Asset, target: string) => {
    try {
      await patch(`/assets/${asset.id}`, { folderId: target || null });
      bumpAssets();
      void load();
      toast('Moved.', 'ok');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const createFolder = async () => {
    const name = window.prompt('Folder name');
    if (!name?.trim()) return;
    try {
      await post('/folders', { name: name.trim(), projectId: activeProjectId });
      const data = await get<{ folders: Folder[] }>(withProject('/folders', activeProjectId));
      setFolders(data.folders);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const openInTool = (asset: Asset) => {
    const map: Record<string, string> = {
      image: '/thumbnails',
      model: '/models',
      ui: '/ui-designer',
      script: '/script-studio',
      animation: '/animations',
      texture: '/textures',
    };
    navigate(`${map[asset.kind] || '/'}?asset=${asset.id}`);
  };

  const grouped = useMemo(() => items || [], [items]);

  return (
    <div className="stack">
      <SectionHead
        title="Asset Library"
        sub="Everything RoForge generated for this project, with search, favourites, folders and real file exports."
        action={
          <div className="row" style={{ gap: 6 }}>
            <Button size="sm" variant="ghost" icon="folder" onClick={createFolder}>
              New folder
            </Button>
          </div>
        }
      />

      <Card>
        <div className="stack" style={{ gap: 12 }}>
          <div className="row wrap" style={{ gap: 8 }}>
            <div className="input-with-icon grow">
              <Icon name="search" size={14} />
              <input className="input" placeholder="Search assets by name or prompt" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <Button size="sm" variant={favoritesOnly ? 'primary' : 'ghost'} icon="star" onClick={() => setFavoritesOnly((v) => !v)}>
              Favourites
            </Button>
            <select className="input" value={folderId} onChange={(e) => setFolderId(e.target.value)}>
              <option value="">All folders</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            {KINDS.map((item) => (
              <button key={item.id} type="button" className={`chip ${kind === item.id ? 'active' : ''}`} onClick={() => setKind(item.id)}>
                {item.label}
              </button>
            ))}
          </div>

          {error && <ErrorNote>{error}</ErrorNote>}

          {items === null ? (
            <Spinner label="Loading assets…" />
          ) : grouped.length === 0 ? (
            <EmptyState icon="library" title="Nothing here yet" body="Generate a thumbnail, model, UI, script or animation and it will be saved to this library automatically." />
          ) : (
            <div className="asset-grid">
              {grouped.map((asset) => (
                <div key={asset.id} className="asset-card">
                  <button type="button" className="asset-thumb" onClick={() => setPreview(asset)}>
                    {asset.kind === 'image' || asset.kind === 'texture' ? (
                      <img src={fileUrl(asset.fileId)} alt={asset.title} loading="lazy" />
                    ) : (
                      <div className={`asset-glyph ${asset.kind}`}>
                        <Icon name={asset.kind === 'model' ? 'cube' : asset.kind === 'ui' ? 'ui' : asset.kind === 'script' ? 'code' : 'animation'} size={26} />
                      </div>
                    )}
                  </button>
                  <div className="asset-body">
                    <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
                      <span className="truncate small">{asset.title}</span>
                      <button type="button" className={`icon-btn tiny ${asset.favorite ? 'active' : ''}`} onClick={() => toggleFavorite(asset)} aria-label="Toggle favourite">
                        <Icon name="star" size={13} />
                      </button>
                    </div>
                    <div className="row wrap" style={{ gap: 6 }}>
                      <KindBadge kind={asset.kind} />
                      <span className="tiny muted">{timeAgo(asset.createdAt)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {preview && (
        <Modal title={preview.title} onClose={() => setPreview(null)}>
          <div className="stack" style={{ gap: 12 }}>
            {preview.kind === 'image' || preview.kind === 'texture' ? (
              <img className="preview-image" src={fileUrl(preview.fileId)} alt={preview.title} />
            ) : (
              <div className={`asset-glyph large ${preview.kind}`}>
                <Icon name={preview.kind === 'model' ? 'cube' : preview.kind === 'ui' ? 'ui' : preview.kind === 'script' ? 'code' : 'animation'} size={48} />
              </div>
            )}
            <p className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{preview.prompt}</p>
            <div className="row wrap" style={{ gap: 6 }}>
              <Button size="sm" icon="download" onClick={() => downloadAsset(preview.id).catch((e) => toast(e.message, 'error'))}>
                Original file
              </Button>
              {(EXPORTS[preview.kind] || []).map((option) => (
                <Button
                  key={option.format}
                  size="sm"
                  variant="ghost"
                  icon="download"
                  onClick={() => downloadAsset(preview.id, option.format).catch((e) => toast(e.message, 'error'))}
                >
                  {option.label}
                </Button>
              ))}
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              <Button size="sm" variant="ghost" icon="edit" onClick={() => { setRenaming(preview); setTitle(preview.title); }}>
                Rename
              </Button>
              <Button size="sm" variant="ghost" icon="external" onClick={() => openInTool(preview)}>
                Open in tool
              </Button>
              <select className="input" value={preview.folderId || ''} onChange={(e) => moveToFolder(preview, e.target.value)}>
                <option value="">No folder</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
              <Button size="sm" variant="danger" icon="trash" onClick={() => remove(preview)}>
                Delete
              </Button>
            </div>
            <div className="tiny muted">
              Created {timeAgo(preview.createdAt)} · provider {preview.provider} · tool {preview.tool}
            </div>
          </div>
        </Modal>
      )}

      {renaming && (
        <Modal title="Rename asset" onClose={() => setRenaming(null)}>
          <div className="stack" style={{ gap: 12 }}>
            <Field label="Title">
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="ghost" onClick={() => setRenaming(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={rename}>
                Save
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
