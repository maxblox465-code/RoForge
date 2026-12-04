import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Icon, Logo } from './Icons';
import { useApp } from '../state/AppContext';
import { NAV_GROUPS, NAV_ITEMS } from '../lib/nav';

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, sidebarCollapsed, toggleSidebar, studio, unreadCount, logout } = useApp();
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const navigate = useNavigate();

  return (
    <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`} aria-label="Tool navigation">
      <div className="brand-row">
        <button
          type="button"
          className="brand-button"
          onClick={() => navigate('/')}
          title="RoForge home"
          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
        >
          <Logo size={34} withWordmark={!sidebarCollapsed} />
        </button>
        <button
          type="button"
          className="btn ghost sm icon collapse-btn"
          onClick={toggleSidebar}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <Icon name={sidebarCollapsed ? 'chevronRight' : 'chevronLeft'} size={15} />
        </button>
      </div>

      <div className="sidebar-scroll">
        {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.filter((item) => item.group === group);
          if (!items.length) return null;
          return (
            <div key={group}>
              {!sidebarCollapsed && <div className="nav-group-label">{group}</div>}
              {items.map((item) => (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  title={item.label}
                  onClick={onNavigate}
                  onMouseEnter={() => setHoverLabel(item.id)}
                  onMouseLeave={() => setHoverLabel(null)}
                >
                  <Icon name={item.icon} size={18} />
                  {!sidebarCollapsed && <span className="nav-label">{item.label}</span>}
                  {!sidebarCollapsed && item.id === 'studio' && (
                    <span className="nav-badge" title={studio?.connected ? 'Connected' : 'Not connected'}>
                      <span className={`dot ${studio?.connected ? 'ok' : ''}`} />
                    </span>
                  )}
                  {!sidebarCollapsed && item.id === 'chat' && unreadCount > 0 && (
                    <span className="nav-badge">{unreadCount}</span>
                  )}
                </NavLink>
              ))}
            </div>
          );
        })}
      </div>

      {hoverLabel && sidebarCollapsed && (
        <div className="sidebar-tooltip" role="tooltip">
          {NAV_ITEMS.find((i) => i.id === hoverLabel)?.label}
        </div>
      )}

      <div className="sidebar-footer">
        <div className="row" style={{ gap: 9 }}>
          <span className="avatar" style={{ background: user?.avatarColor || '#60a5fa' }}>
            {(user?.name || 'R').slice(0, 2).toUpperCase()}
          </span>
          {!sidebarCollapsed && (
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="truncate" style={{ fontSize: 12.5, fontWeight: 600 }}>
                {user?.name}
              </div>
              <div className="truncate tiny muted">{user?.email}</div>
            </div>
          )}
          {!sidebarCollapsed && (
            <button
              type="button"
              className="btn ghost sm icon"
              title="Sign out"
              aria-label="Sign out"
              onClick={() => void logout()}
            >
              <Icon name="logout" size={15} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
