import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { del, get, patch, post } from '../lib/api';
import type {
  AppNotification,
  Preferences,
  Project,
  ProviderStatus,
  StudioStatus,
  User,
} from '../lib/types';

export interface RightPanelState {
  title: string;
  content: ReactNode;
}

export interface Toast {
  id: string;
  message: string;
  kind: 'info' | 'ok' | 'error';
}

interface AppContextValue {
  ready: boolean;
  user: User | null;
  providers: ProviderStatus | null;
  projects: Project[];
  activeProject: Project | null;
  activeProjectId: string | null;
  studio: StudioStatus | null;
  notifications: AppNotification[];
  unreadCount: number;
  sidebarCollapsed: boolean;
  panelOpen: boolean;
  toasts: Toast[];
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updatePreferences: (next: Partial<Preferences>) => Promise<void>;
  updateProfile: (next: { name?: string; avatarColor?: string }) => Promise<void>;
  setActiveProject: (projectId: string | null) => void;
  refreshProjects: () => Promise<Project[]>;
  refreshStudio: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationsSeen: () => Promise<void>;
  toggleSidebar: () => void;
  togglePanel: () => void;
  setPanel: (panel: RightPanelState | null) => void;
  panel: RightPanelState | null;
  toast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: string) => void;
  bumpAssets: () => void;
  assetVersion: number;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_PREFS: Preferences = {
  theme: 'dark',
  sidebarCollapsed: false,
  propertiesOpen: true,
  reduceMotion: false,
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [studio, setStudio] = useState<StudioStatus | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [panel, setPanel] = useState<RightPanelState | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [assetVersion, setAssetVersion] = useState(0);
  const socketRef = useRef<WebSocket | null>(null);

  const toast = useCallback((message: string, kind: Toast['kind'] = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const bumpAssets = useCallback(() => setAssetVersion((v) => v + 1), []);

  const refreshProjects = useCallback(async () => {
    const data = await get<{ projects: Project[] }>('/projects');
    setProjects(data.projects);
    setActiveProjectId((current) => {
      if (current && data.projects.some((p) => p.id === current)) return current;
      return data.projects[0]?.id ?? null;
    });
    return data.projects;
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await get<{ notifications: AppNotification[] }>('/notifications');
      setNotifications(data.notifications);
    } catch {
      /* non critical */
    }
  }, []);

  const refreshStudio = useCallback(async () => {
    try {
      const data = await get<{ status: StudioStatus }>('/studio/status');
      setStudio(data.status);
    } catch {
      setStudio(null);
    }
  }, []);

  const applyUser = useCallback((next: User | null) => {
    setUser(next);
    const prefs = { ...DEFAULT_PREFS, ...(next?.preferences || {}) };
    document.documentElement.dataset.theme = prefs.theme;
    document.documentElement.dataset.reduceMotion = prefs.reduceMotion ? 'true' : 'false';
    setPanelOpen(prefs.propertiesOpen);
  }, []);

  const boot = useCallback(async () => {
    try {
      const me = await get<{ user: User | null }>('/auth/me');
      applyUser(me.user);
      if (me.user) {
        await Promise.all([
          refreshProjects().catch(() => []),
          get<{ providers: ProviderStatus }>('/providers')
            .then((r) => setProviders(r.providers))
            .catch(() => null),
          refreshStudio(),
          refreshNotifications(),
        ]);
      }
    } catch {
      applyUser(null);
    } finally {
      setReady(true);
    }
  }, [applyUser, refreshNotifications, refreshProjects, refreshStudio]);

  useEffect(() => {
    void boot();
  }, [boot]);

  // Live Studio + notification channel.
  useEffect(() => {
    if (!user) return;
    let closed = false;
    let socket: WebSocket | null = null;
    try {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      socket = new WebSocket(`${proto}://${window.location.host}/ws`);
      socketRef.current = socket;
      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'studio_status' && msg.status) setStudio(msg.status as StudioStatus);
          if (msg.type === 'notification' && msg.notification) {
            setNotifications((prev) => [msg.notification as AppNotification, ...prev].slice(0, 40));
          }
        } catch {
          /* ignore */
        }
      };
      socket.onclose = () => {
        if (!closed) socketRef.current = null;
      };
    } catch {
      /* websocket unsupported — polling below still works */
    }
    const interval = window.setInterval(() => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'studio_status_request' }));
      }
    }, 20000);
    return () => {
      closed = true;
      window.clearInterval(interval);
      socket?.close();
      socketRef.current = null;
    };
  }, [user]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await post<{ user: User }>('/auth/login', { email, password });
      applyUser(data.user);
      await Promise.all([
        refreshProjects().catch(() => []),
        get<{ providers: ProviderStatus }>('/providers').then((r) => setProviders(r.providers)).catch(() => null),
        refreshStudio(),
        refreshNotifications(),
      ]);
    },
    [applyUser, refreshNotifications, refreshProjects, refreshStudio],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const data = await post<{ user: User }>('/auth/register', { name, email, password });
      applyUser(data.user);
      await Promise.all([refreshProjects().catch(() => []), refreshStudio(), refreshNotifications()]);
      get<{ providers: ProviderStatus }>('/providers').then((r) => setProviders(r.providers)).catch(() => null);
    },
    [applyUser, refreshNotifications, refreshProjects, refreshStudio],
  );

  const logout = useCallback(async () => {
    await post('/auth/logout').catch(() => null);
    socketRef.current?.close();
    applyUser(null);
    setProjects([]);
    setActiveProjectId(null);
    setNotifications([]);
    setPanel(null);
  }, [applyUser]);

  const updatePreferences = useCallback(
    async (next: Partial<Preferences>) => {
      if (!user) return;
      const merged = { ...DEFAULT_PREFS, ...(user.preferences || {}), ...next };
      applyUser({ ...user, preferences: merged });
      try {
        const data = await patch<{ user: User }>('/auth/profile', { preferences: merged });
        applyUser(data.user);
      } catch {
        toast('Your preference could not be saved to the server.', 'error');
      }
    },
    [applyUser, toast, user],
  );

  const updateProfile = useCallback(
    async (next: { name?: string; avatarColor?: string }) => {
      const data = await patch<{ user: User }>('/auth/profile', next);
      applyUser(data.user);
      toast('Profile updated.', 'ok');
    },
    [applyUser, toast],
  );

  const markNotificationsSeen = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    await post('/notifications/seen').catch(() => null);
  }, []);

  const toggleSidebar = useCallback(() => {
    const collapsed = !(user?.preferences?.sidebarCollapsed ?? false);
    void updatePreferences({ sidebarCollapsed: collapsed });
  }, [updatePreferences, user]);

  const togglePanel = useCallback(() => {
    const open = !panelOpen;
    setPanelOpen(open);
    if (user) void updatePreferences({ propertiesOpen: open });
  }, [panelOpen, updatePreferences, user]);

  const setActiveProject = useCallback((projectId: string | null) => {
    setActiveProjectId(projectId);
    if (projectId) {
      try {
        localStorage.setItem('roforge.activeProject', projectId);
      } catch {
        /* storage unavailable */
      }
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    try {
      const stored = localStorage.getItem('roforge.activeProject');
      if (stored && projects.some((p) => p.id === stored)) setActiveProjectId(stored);
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, projects.length]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );

  const unreadCount = useMemo(() => notifications.filter((n) => n.unread).length, [notifications]);

  const value: AppContextValue = {
    ready,
    user,
    providers,
    projects,
    activeProject,
    activeProjectId,
    studio,
    notifications,
    unreadCount,
    sidebarCollapsed: user?.preferences?.sidebarCollapsed ?? false,
    panelOpen,
    toasts,
    login,
    register,
    logout,
    updatePreferences,
    updateProfile,
    setActiveProject,
    refreshProjects,
    refreshStudio,
    refreshNotifications,
    markNotificationsSeen,
    toggleSidebar,
    togglePanel,
    setPanel,
    panel,
    toast,
    dismissToast,
    bumpAssets,
    assetVersion,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

/** Small helper for endpoints that need a project scope. */
export function withProject(path: string, projectId: string | null): string {
  if (!projectId) return path;
  return `${path}${path.includes('?') ? '&' : '?'}projectId=${encodeURIComponent(projectId)}`;
}

export { del, get, patch, post };
