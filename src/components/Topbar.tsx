import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icons';
import { useApp } from '../state/AppContext';
import { navForPath } from '../lib/nav';
import { timeAgo } from '../lib/media';

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const nav = navForPath(pathname);
  const {
    user,
    projects,
    activeProjectId,
    setActiveProject,
    notifications,
    unreadCount,
    markNotificationsSeen,
    togglePanel,
    panelOpen,
    updatePreferences,
    studio,
  } = useApp();
  const [query, setQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProjects, setShowProjects] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const projectRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) setShowNotifs(false);
      if (projectRef.current && !projectRef.current.contains(event.target as Node)) setShowProjects(false);
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    setShowNotifs(false);
    setShowProjects(false);
  }, [pathname]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  return (
    <header className="topbar">
      <button
        type="button"
        className="btn ghost sm icon mobile-nav-btn"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
      >
        <Icon name="menu" size={18} />
      </button>

      <div className="topbar-title">
        <h1>{nav.label}</h1>
        <p>{nav.blurb}</p>
      </div>

      <div className="topbar-actions">
        <form
          className="search-box"
          onSubmit={(event) => {
            event.preventDefault();
            if (!query.trim()) return;
            navigate(`/assets?q=${encodeURIComponent(query.trim())}`);
            setQuery('');
          }}
        >
          <Icon name="search" size={15} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search assets…"
            aria-label="Search assets"
          />
        </form>

        <div className="project-switch" ref={projectRef}>
          <button
            type="button"
            className="btn sm"
            onClick={() => setShowProjects((v) => !v)}
            aria-expanded={showProjects}
          >
            <span className="dot" style={{ background: activeProject?.color || '#60a5fa' }} />
            <span className="truncate" style={{ maxWidth: 150 }}>
              {activeProject ? activeProject.name : 'No project'}
            </span>
            <Icon name="chevronDown" size={14} />
          </button>
          {showProjects && (
            <div className="popover" style={{ minWidth: 260 }}>
              <div className="popover-head">Active project</div>
              {projects.length === 0 && <p className="small muted">Create a project to group your work.</p>}
              {projects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  className={`menu-item ${project.id === activeProjectId ? 'active' : ''}`}
                  onClick={() => {
                    setActiveProject(project.id);
                    setShowProjects(false);
                  }}
                >
                  <span className="dot" style={{ background: project.color }} />
                  <span className="truncate" style={{ flex: 1, textAlign: 'left' }}>
                    {project.name}
                  </span>
                  {project.id === activeProjectId && <Icon name="check" size={14} />}
                </button>
              ))}
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  setShowProjects(false);
                  navigate('/projects');
                }}
              >
                <Icon name="projects" size={15} /> Manage projects
              </button>
            </div>
          )}
        </div>

        <div style={{ position: 'relative' }} ref={notifRef}>
          <button
            type="button"
            className="btn ghost sm icon"
            onClick={() => {
              setShowNotifs((v) => !v);
              if (!showNotifs && unreadCount > 0) void markNotificationsSeen();
            }}
            aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`}
          >
            <Icon name="bell" size={17} />
            {unreadCount > 0 && <span className="badge-dot">{unreadCount}</span>}
          </button>
          {showNotifs && (
            <div className="popover">
              <div className="popover-head">
                <span>Notifications</span>
                <span className="tiny">{notifications.length}</span>
              </div>
              {notifications.length === 0 && <p className="small muted">Nothing yet — generations will show up here.</p>}
              {notifications.slice(0, 8).map((n) => (
                <div key={n.id} className={`notif ${n.unread ? 'unread' : ''}`}>
                  <Icon name={n.kind === 'studio' ? 'plug' : n.kind === 'error' ? 'alert' : 'sparkles'} size={15} />
                  <div style={{ minWidth: 0 }}>
                    <strong>{n.title}</strong>
                    <div className="truncate">{n.body}</div>
                    <div className="tiny muted">{timeAgo(n.createdAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          className={`btn ghost sm icon ${panelOpen ? 'active' : ''}`}
          onClick={togglePanel}
          aria-label={panelOpen ? 'Hide properties panel' : 'Show properties panel'}
          title={panelOpen ? 'Hide properties panel' : 'Show properties panel'}
        >
          <Icon name="panel" size={17} />
        </button>

        <button
          type="button"
          className="btn ghost sm icon"
          onClick={() =>
            void updatePreferences({ theme: user?.preferences?.theme === 'light' ? 'dark' : 'light' })
          }
          aria-label="Toggle theme"
          title={`Switch to ${user?.preferences?.theme === 'light' ? 'dark' : 'light'} mode`}
        >
          <Icon name={user?.preferences?.theme === 'light' ? 'moon' : 'sun'} size={17} />
        </button>

        <button
          type="button"
          className="btn ghost sm icon"
          onClick={() => navigate('/studio')}
          title={studio?.connected ? `Connected to ${studio.studioName || 'Roblox Studio'}` : 'Connect Roblox Studio'}
          aria-label="Roblox Studio status"
        >
          <span className={`dot ${studio?.connected ? 'ok' : ''}`} />
        </button>
      </div>
    </header>
  );
}
