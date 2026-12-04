import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icons';
import { useApp, get, withProject } from '../state/AppContext';
import { Button, Chip, KindBadge } from './ui';
import type { Asset } from '../lib/types';
import { timeAgo } from '../lib/media';
import { downloadAsset } from '../lib/api';

export function RightPanel() {
  const { panel, setPanel, panelOpen, activeProject, providers, studio, activeProjectId, assetVersion, bumpAssets } = useApp();
  const navigate = useNavigate();
  const [recent, setRecent] = useState<Asset[]>([]);

  useEffect(() => {
    if (!panelOpen || panel) return;
    let alive = true;
    get<{ assets: Asset[] }>(withProject('/assets?limit=5', activeProjectId))
      .then((data) => {
        if (alive) setRecent(data.assets.slice(0, 5));
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [panelOpen, panel, activeProjectId, assetVersion]);

  if (!panelOpen) return null;

  return (
    <aside className="right-panel" aria-label="Properties panel">
      <header className="row between" style={{ marginBottom: 12 }}>
        <h3 className="card-title" style={{ margin: 0 }}>
          {panel?.title ?? 'Workspace'}
        </h3>
        {panel ? (
          <Button variant="ghost" size="sm" icon="close" onClick={() => setPanel(null)} aria-label="Close panel content" />
        ) : (
          <Icon name="panel" size={16} />
        )}
      </header>

      <div className="panel-scroll">
        {panel ? (
          panel.content
        ) : (
          <>
            <section className="panel-block">
              <div className="panel-label">Project</div>
              {activeProject ? (
                <>
                  <div className="row" style={{ gap: 10 }}>
                    <span
                      className="project-swatch"
                      style={{ background: activeProject.color }}
                      aria-hidden="true"
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="truncate" style={{ fontWeight: 600 }}>
                        {activeProject.name}
                      </div>
                      <div className="tiny muted truncate">{activeProject.description || 'No description'}</div>
                    </div>
                  </div>
                  {activeProject.stats && (
                    <div className="mini-stats">
                      <div>
                        <span>{activeProject.stats.assets}</span>
                        <em>assets</em>
                      </div>
                      <div>
                        <span>{activeProject.stats.models}</span>
                        <em>models</em>
                      </div>
                      <div>
                        <span>{activeProject.stats.scripts}</span>
                        <em>scripts</em>
                      </div>
                      <div>
                        <span>{activeProject.stats.conversations}</span>
                        <em>chats</em>
                      </div>
                    </div>
                  )}
                  <Button size="sm" block icon="projects" onClick={() => navigate('/projects')}>
                    Project settings
                  </Button>
                </>
              ) : (
                <Button size="sm" block icon="plus" onClick={() => navigate('/projects')}>
                  Create a project
                </Button>
              )}
            </section>

            <section className="panel-block">
              <div className="panel-label">Providers</div>
              <div className="status-line">
                <span className={`dot ${providers?.chat.configured ? 'ok' : 'warn'}`} />
                <span>Chat · {providers?.chat.model ?? 'unknown'}</span>
              </div>
              <div className="status-line">
                <span className={`dot ${providers?.image.configured ? 'ok' : 'warn'}`} />
                <span>Image · {providers?.image.model ?? 'unknown'}</span>
              </div>
              <div className="status-line">
                <span className={`dot ${providers?.chat.visionModel ? 'ok' : 'warn'}`} />
                <span>Vision · {providers?.chat.visionModel ?? 'not set'}</span>
              </div>
              <Button size="sm" variant="ghost" block icon="settings" onClick={() => navigate('/settings')}>
                Provider settings
              </Button>
            </section>

            <section className="panel-block">
              <div className="panel-label">Roblox Studio</div>
              <div className="status-line">
                <span className={`dot ${studio?.connected ? 'ok' : ''}`} />
                <span>{studio?.connected ? studio.studioName || 'Studio connected' : 'Not connected'}</span>
              </div>
              {studio?.connected && (
                <p className="tiny muted">
                  {studio.projectName || 'Untitled place'}
                  {studio.placeId ? ` · Place ${studio.placeId}` : ''}
                  {studio.lastMessageAt ? ` · ${timeAgo(studio.lastMessageAt)}` : ''}
                </p>
              )}
              <Button size="sm" variant="ghost" block icon="plug" onClick={() => navigate('/studio')}>
                {studio?.connected ? 'Manage connection' : 'Connect Studio'}
              </Button>
            </section>

            <section className="panel-block">
              <div className="panel-label">Recent generation</div>
              {recent.length === 0 ? (
                <p className="tiny muted">Nothing generated in this project yet.</p>
              ) : (
                <ul className="recent-list">
                  {recent.map((asset) => (
                    <li key={asset.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/assets?asset=${asset.id}`)}
                        title={asset.title}
                      >
                        <Icon name="sparkles" size={14} />
                        <span className="truncate">{asset.title}</span>
                        <KindBadge kind={asset.kind} />
                      </button>
                      <button
                        type="button"
                        className="mini-download"
                        title="Download"
                        aria-label={`Download ${asset.title}`}
                        onClick={async () => {
                          await downloadAsset(asset.id, 'original', asset.title);
                          bumpAssets();
                        }}
                      >
                        <Icon name="download" size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <Button size="sm" variant="ghost" block icon="library" onClick={() => navigate('/assets')}>
                Open asset library
              </Button>
            </section>

            <section className="panel-block">
              <div className="panel-label">Shortcuts</div>
              <div className="pill-row">
                <Chip onClick={() => navigate('/chat')}>New chat</Chip>
                <Chip onClick={() => navigate('/templates')}>Templates</Chip>
                <Chip onClick={() => navigate('/model')}>3D model</Chip>
                <Chip onClick={() => navigate('/ui')}>UI designer</Chip>
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
