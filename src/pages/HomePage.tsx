import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, get, withProject } from '../state/AppContext';
import { Button, Card, EmptyState, KindBadge, ProviderNotice, SectionHead, Spinner } from '../components/ui';
import { Icon } from '../components/Icons';
import type { Asset } from '../lib/types';
import { timeAgo } from '../lib/media';
import { NAV_ITEMS } from '../lib/nav';

const QUICK_TOOLS = ['chat', 'thumbnail', 'model', 'ui', 'script', 'animation', 'texture', 'pet'];

export default function HomePage() {
  const navigate = useNavigate();
  const { user, activeProject, projects, activeProjectId, assetVersion, studio } = useApp();
  const [prompt, setPrompt] = useState('');
  const [assets, setAssets] = useState<Asset[] | null>(null);

  useEffect(() => {
    let alive = true;
    setAssets(null);
    get<{ assets: Asset[] }>(withProject('/assets?limit=8', activeProjectId))
      .then((data) => {
        if (alive) setAssets(data.assets);
      })
      .catch(() => {
        if (alive) setAssets([]);
      });
    return () => {
      alive = false;
    };
  }, [activeProjectId, assetVersion]);

  const totalAssets = projects.reduce((sum, p) => sum + (p.stats?.assets ?? 0), 0);

  return (
    <div className="stack">
      <ProviderNotice />

      <section className="hero">
        <div className="row between" style={{ gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <p className="tiny" style={{ letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--accent-bright)' }}>
              {activeProject ? activeProject.name : 'RoForge workspace'}
            </p>
            <h1>What are we building today, {user?.name?.split(' ')[0]}?</h1>
            <p>
              Describe a game system, a weapon, a shop UI, an animation or a thumbnail. RoForge AI picks the right skills,
              generates real files and keeps everything in your project.
            </p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Button icon="chat" onClick={() => navigate('/chat')}>
              Open AI chat
            </Button>
            <Button variant="primary" icon="plug" onClick={() => navigate('/studio')}>
              {studio?.connected ? 'Studio connected' : 'Connect Studio'}
            </Button>
          </div>
        </div>

        <form
          className="row"
          style={{ gap: 8, marginTop: 18 }}
          onSubmit={(event) => {
            event.preventDefault();
            if (!prompt.trim()) return;
            navigate(`/chat?prompt=${encodeURIComponent(prompt.trim())}`);
          }}
        >
          <input
            className="input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Build a simulator with rebirths, pets and a shop UI"
            aria-label="Describe what you want to build"
          />
          <Button type="submit" variant="primary" icon="arrowRight">
            Start
          </Button>
        </form>

        <div className="hero-grid">
          {['Create a futuristic rifle', 'Make a pet dragon model', 'Design a simulator shop UI', 'Fix my zombie AI script'].map(
            (example) => (
              <button
                key={example}
                type="button"
                className="chip"
                onClick={() => navigate(`/chat?prompt=${encodeURIComponent(example)}`)}
              >
                <Icon name="sparkles" size={12} /> {example}
              </button>
            ),
          )}
        </div>
      </section>

      <div className="grid cols-4">
        <Card>
          <div className="stat-value">{projects.length}</div>
          <div className="stat-label">Projects</div>
        </Card>
        <Card>
          <div className="stat-value">{totalAssets}</div>
          <div className="stat-label">Generated assets</div>
        </Card>
        <Card>
          <div className="stat-value">{activeProject?.stats?.conversations ?? 0}</div>
          <div className="stat-label">Conversations here</div>
        </Card>
        <Card>
          <div className="row" style={{ gap: 8 }}>
            <span className={`dot ${studio?.connected ? 'ok' : ''}`} />
            <div>
              <div className="stat-value" style={{ fontSize: 18 }}>
                {studio?.connected ? 'Connected' : 'Offline'}
              </div>
              <div className="stat-label">Roblox Studio</div>
            </div>
          </div>
        </Card>
      </div>

      <div>
        <SectionHead title="Tools" sub="Every tool writes to the same project and asset library." />
        <div className="grid cols-4">
          {QUICK_TOOLS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id);
            if (!item) return null;
            return (
              <button key={id} type="button" className="tool-card" onClick={() => navigate(item.path)}>
                <span className="tool-icon">
                  <Icon name={item.icon} size={19} />
                </span>
                <strong>{item.label}</strong>
                <span className="tiny muted">{item.blurb}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="split-2">
        <Card
          title="Recent work"
          action={
            <Button size="sm" variant="ghost" icon="arrowRight" onClick={() => navigate('/assets')}>
              Library
            </Button>
          }
        >
          {assets === null ? (
            <Spinner label="Loading assets…" />
          ) : assets.length === 0 ? (
            <EmptyState
              icon="sparkles"
              title="Nothing generated yet"
              body="Ask RoForge AI for a model, a UI, a script or a thumbnail and it will appear here."
              action={
                <Button variant="primary" icon="chat" onClick={() => navigate('/chat')}>
                  Start a conversation
                </Button>
              }
            />
          ) : (
            <div className="grid cols-2">
              {assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  className="recent-asset"
                  onClick={() => navigate(`/assets?asset=${asset.id}`)}
                >
                  {asset.kind === 'image' || asset.kind === 'texture' ? (
                    <img src={`/api/files/${asset.fileId}`} alt="" loading="lazy" />
                  ) : (
                    <span className="recent-asset-fallback">
                      <Icon
                        name={asset.kind === 'model' ? 'cube' : asset.kind === 'ui' ? 'ui' : asset.kind === 'animation' ? 'animation' : 'code'}
                        size={20}
                      />
                    </span>
                  )}
                  <span className="recent-asset-body">
                    <strong className="truncate">{asset.title}</strong>
                    <span className="row between tiny muted">
                      <span>{asset.tool}</span>
                      <span>{timeAgo(asset.createdAt)}</span>
                    </span>
                  </span>
                  <KindBadge kind={asset.kind} />
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card title="Projects" action={<Button size="sm" variant="ghost" icon="plus" onClick={() => navigate('/projects')}>New</Button>}>
          {projects.length === 0 ? (
            <EmptyState
              icon="projects"
              title="No projects yet"
              body="Projects keep chats, models, scripts and assets grouped per Roblox game."
              action={
                <Button variant="primary" icon="plus" onClick={() => navigate('/projects')}>
                  Create a project
                </Button>
              }
            />
          ) : (
            <ul className="project-list">
              {projects.slice(0, 5).map((project) => (
                <li key={project.id}>
                  <button type="button" onClick={() => navigate('/projects')}>
                    <span className="project-swatch" style={{ background: project.color }} />
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <strong className="truncate">{project.name}</strong>
                      <span className="tiny muted truncate">{project.description || 'No description'}</span>
                    </span>
                    <span className="tiny muted">{project.stats?.assets ?? 0} assets</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
