import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './state/AppContext';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { RightPanel } from './components/RightPanel';
import { Toasts } from './components/ui';
import { Logo } from './components/Icons';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import ChatPage from './pages/ChatPage';
import ImageStudio from './pages/ImageStudio';
import ModelStudio from './pages/ModelStudio';
import UIDesigner from './pages/UIDesigner';
import ScriptStudio from './pages/ScriptStudio';
import AnimationStudio from './pages/AnimationStudio';
import AssetLibrary from './pages/AssetLibrary';
import TemplatesPage from './pages/TemplatesPage';
import StudioPage from './pages/StudioPage';
import ProjectsPage from './pages/ProjectsPage';
import SettingsPage from './pages/SettingsPage';

function useNarrow(query = '(max-width: 1180px)') {
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return narrow;
}

export default function App() {
  const { ready, user, sidebarCollapsed, panelOpen, panel } = useApp();
  const narrow = useNarrow();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  if (!ready) {
    return (
      <div className="boot-screen">
        <Logo size={52} withWordmark />
        <span className="spinner" aria-hidden="true" />
        <p className="small muted">Preparing your workspace…</p>
      </div>
    );
  }

  if (!user) return <AuthPage />;

  const showPanel = panelOpen && (!narrow || Boolean(panel));

  return (
    <>
      <div
        className={`app-shell ${sidebarCollapsed ? 'collapsed' : ''} ${showPanel ? 'with-panel' : ''}`}
      >
        <Sidebar />
        <div className="main-column">
          <Topbar onOpenMobileNav={() => {}} />
          <main className="page-scroll">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/thumbnail" element={<ImageStudio tool="thumbnail" />} />
              <Route path="/icon" element={<ImageStudio tool="icon" />} />
              <Route path="/gamepass" element={<ImageStudio tool="gamepass" />} />
              <Route path="/texture" element={<ImageStudio tool="texture" />} />
              <Route path="/model" element={<ModelStudio tool="model" />} />
              <Route path="/weapon" element={<ModelStudio tool="weapon" />} />
              <Route path="/map" element={<ModelStudio tool="map" />} />
              <Route path="/character" element={<ModelStudio tool="character" />} />
              <Route path="/pet" element={<ModelStudio tool="pet" />} />
              <Route path="/ui" element={<UIDesigner />} />
              <Route path="/script" element={<ScriptStudio />} />
              <Route path="/animation" element={<AnimationStudio />} />
              <Route path="/assets" element={<AssetLibrary />} />
              <Route path="/templates" element={<TemplatesPage />} />
              <Route path="/studio" element={<StudioPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
        {showPanel && <RightPanel />}
      </div>
      <Toasts />
    </>
  );
}
