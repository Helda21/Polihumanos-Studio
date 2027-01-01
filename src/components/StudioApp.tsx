import { useEffect } from 'react';
import { Bell, Bot, Camera, Clapperboard, ExternalLink, FileVideo, LayoutDashboard, LibraryBig, Mic2, Moon, Plus, Search, Settings2, Sparkles, Sun, WandSparkles } from 'lucide-react';
import { CANONICAL_STUDIO_ORIGIN } from '../lib/mediaStorage';
import { useStudioStore } from '../store/useStudioStore';
import { DashboardView } from './DashboardView';
import { DirectorView } from './DirectorView';
import { EditorView } from './EditorView';
import { LibraryView } from './LibraryView';
import { VoiceStudio } from './VoiceStudio';
import { ProductionStudio } from './ProductionStudio';
import { AudioTransport } from './AudioTransport';
import { RecordingStudio } from './RecordingStudio';
import { AIVideoStudio } from './AIVideoStudio';
import { DirectorPlanningPanel } from './DirectorPlanningPanel';

const navItems = [
  { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
  { id: 'editor' as const, label: 'Editor audiovisual', icon: FileVideo },
  { id: 'recording' as const, label: 'Recording Studio', icon: Camera },
  { id: 'voice' as const, label: 'Voice Studio', icon: Mic2 },
  { id: 'director' as const, label: 'Director IA', icon: WandSparkles },
  { id: 'ai-video' as const, label: 'AI Video Studio', icon: Sparkles },
  { id: 'production' as const, label: 'Production Studio', icon: Clapperboard },
  { id: 'library' as const, label: 'Biblioteca', icon: LibraryBig },
];

export function StudioApp() {
  const { currentView, theme, setView, setTheme, isPlaying, projects, currentProjectId, setCurrentTime, togglePlayback, notice, clearNotice, showNotice, hydrateMedia } = useStudioStore();
  const currentProject = projects.find((project) => project.id === currentProjectId) ?? projects[0];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    void hydrateMedia();
  }, [hydrateMedia]);

  useEffect(() => {
    if (!isPlaying || !currentProject) return undefined;
    let previousTimestamp = performance.now();
    let frame = 0;
    const tick = (timestamp: number) => {
      const elapsed = Math.min(.25, Math.max(0, (timestamp - previousTimestamp) / 1000));
      previousTimestamp = timestamp;
      const playbackState = useStudioStore.getState();
      if (!playbackState.isPlaying || playbackState.currentProjectId !== currentProject.id) return;
      const next = playbackState.currentTime + elapsed;
      if (next >= currentProject.duration) {
        setCurrentTime(0);
        togglePlayback();
      } else {
        setCurrentTime(next);
        frame = window.requestAnimationFrame(tick);
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [currentProject?.duration, currentProject?.id, isPlaying, setCurrentTime, togglePlayback]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(clearNotice, 3600);
    return () => window.clearTimeout(timeout);
  }, [notice, clearNotice]);

  return (
    <div className="studio-app">
      <aside className="app-sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><span>PH</span><i /></div>
          <div>
            <div className="brand-name">POLIHUMANOS</div>
            <div className="brand-product">STUDIO <span>v0.4.3.2</span></div>
          </div>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="main-nav" aria-label="Navegación principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button className={`nav-item ${currentView === item.id ? 'active' : ''}`} key={item.id} onClick={() => setView(item.id)}>
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.id === 'director' && <span className="nav-badge">IA</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-section-label sidebar-section-spaced">Producción</div>
        <div className="production-card">
          <div className="production-icon"><Bot size={16} /></div>
          <div>
            <div className="production-title">Director IA</div>
            <div className="production-copy">Convierte un guion en escenas.</div>
          </div>
          <button aria-label="Abrir Director IA" onClick={() => setView('director')}><Plus size={15} /></button>
        </div>

        <div className="sidebar-spacer" />
        <div className="sidebar-footer">
          <div className="storage-row"><span><span className="status-dot" /> Almacenamiento local</span><span>42%</span></div>
          <div className="storage-track"><span style={{ width: '42%' }} /></div>
          <button className="nav-item footer-nav" onClick={() => setView('library')}><Settings2 size={17} /><span>Preferencias</span></button>
          <div className="user-chip"><div className="avatar">DA</div><div><strong>David Arias</strong><span>Productor editorial</span></div><span className="online-dot" /></div>
        </div>
      </aside>

      <main className="app-main">
        <header className="global-header">
          <div className="header-context">
            <span className="header-kicker">POLIHUMANOS STUDIO</span>
            <span className="header-divider" />
            <span className="header-context-copy">Inteligencia artificial al servicio del conocimiento ciudadano.</span>
          </div>
          <div className="header-actions">
            <div className="global-search"><Search size={15} /><input aria-label="Buscar" placeholder="Buscar proyectos, escenas..." /><kbd>⌘ K</kbd></div>
            <button className="icon-button" aria-label="Notificaciones" onClick={() => showNotice('No hay notificaciones nuevas.') }><Bell size={17} /><span className="notification-dot" /></button>
            <button className="icon-button" aria-label="Cambiar tema" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
            <div className="mini-avatar">DA</div>
          </div>
        </header>

        <OriginStorageNotice />

        <div className="view-container">
          {currentView === 'dashboard' && <DashboardView />}
          {currentView === 'editor' && <EditorView />}
          {currentView === 'recording' && <RecordingStudio />}
          {currentView === 'voice' && <VoiceStudio />}
          {currentView === 'director' && <><DirectorPlanningPanel /><DirectorView /></>}
          {currentView === 'ai-video' && <AIVideoStudio />}
          {currentView === 'production' && <ProductionStudio />}
          {currentView === 'library' && <LibraryView />}
        </div>
      </main>

      <AudioTransport />

      {notice && <div className="toast"><span className="toast-check">✓</span>{notice}</div>}
    </div>
  );
}

function OriginStorageNotice() {
  if (typeof window === 'undefined' || window.location.origin === CANONICAL_STUDIO_ORIGIN) return null;
  const canonicalUrl = `${CANONICAL_STUDIO_ORIGIN}${window.location.pathname}${window.location.search}`;
  return <div className="origin-storage-notice" role="status"><div><strong>Origen local distinto al canónico</strong><span>{window.location.origin} y {CANONICAL_STUDIO_ORIGIN} tienen almacenamiento separado. Exporta/importa el paquete del proyecto para transferir datos sin perderlos.</span></div><a href={canonicalUrl}>Abrir dirección canónica <ExternalLink size={13} /></a></div>;
}
