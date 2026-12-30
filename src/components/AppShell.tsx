import React from 'react';
import {
  BookOpen,
  CalendarCheck,
  Compass,
  Grid,
  MessageSquare,
  Moon,
  Sun,
  Target,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { APP_IDENTITY, TDAH_MODE_META } from '../lib/domain';
import type { AppView } from '../lib/types';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'hoje', label: 'Hoje', icon: Target },
  { id: 'rotina', label: 'Rotina', icon: CalendarCheck },
  { id: 'mentor', label: 'Mentor', icon: MessageSquare },
  { id: 'dimensoes', label: 'Dimensões', icon: Grid },
  { id: 'revisoes', label: 'Revisões', icon: Compass },
];

const PAGE_TITLES: Record<AppView, string> = {
  hoje: 'Centro de comando',
  rotina: 'Rotina diária',
  mentor: 'Mentor estratégico',
  dimensoes: 'Dez dimensões',
  revisoes: 'Revisões e evolução',
  memoria: 'Memória e perfil',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { activeView, setActiveView, theme, toggleTheme, profile, syncing, toast } = useApp();
  const mode = profile?.tdahMode || 'normal';

  return (
    <div className="min-h-dvh surface-canvas flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[240px] lg:shrink-0 lg:flex-col lg:justify-between border-r border-hairline surface-canvas p-6 sticky top-0 h-dvh">
        <div className="space-y-10">
          <button
            type="button"
            onClick={() => setActiveView('hoje')}
            className="text-left cursor-pointer group"
          >
            <span className="text-base font-semibold tracking-tight text-ink whitespace-nowrap block">
              {APP_IDENTITY.name}
            </span>
          </button>

          <nav className="space-y-1" aria-label="Navegação principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`w-full h-11 px-3 rounded-lg flex items-center gap-3 text-sm transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'surface-subtle text-ink font-semibold'
                      : 'text-secondary-ink hover:text-ink hover:bg-black/5 dark:hover:bg-white/5 font-normal'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-accent-ink' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="pt-4 mt-4 border-t border-hairline">
              <button
                type="button"
                onClick={() => setActiveView('memoria')}
                className={`w-full h-11 px-3 rounded-lg flex items-center gap-3 text-sm transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'memoria'
                    ? 'surface-subtle text-ink font-semibold'
                    : 'text-secondary-ink hover:text-ink hover:bg-black/5 dark:hover:bg-white/5 font-normal'
                }`}
              >
                <BookOpen className={`w-4 h-4 shrink-0 ${activeView === 'memoria' ? 'text-accent-ink' : ''}`} />
                <span>Memória e perfil</span>
              </button>
            </div>
          </nav>
        </div>

        <div className="space-y-4 pt-6 border-t border-hairline">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink truncate">
                {profile?.displayName || 'Construtor'}
              </p>
              <p className="text-xs text-muted-ink truncate">
                {TDAH_MODE_META[mode].label}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
              className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-secondary-ink hover:text-ink surface-subtle transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (compact on mobile to respect 15% sticky height cap) */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 lg:px-10 border-b border-hairline surface-canvas/95 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden text-sm font-semibold tracking-tight text-ink whitespace-nowrap">
              {APP_IDENTITY.name}
            </span>
            <span className="hidden lg:inline text-sm font-medium text-ink whitespace-nowrap">
              {PAGE_TITLES[activeView]}
            </span>
            {syncing && (
              <span className="text-xs text-muted-ink whitespace-nowrap">
                · Salvando
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
              className="lg:hidden min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-secondary-ink hover:text-ink cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('memoria')}
              aria-label="Abrir memória e perfil"
              className={`lg:hidden min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center cursor-pointer ${
                activeView === 'memoria' ? 'text-accent-ink' : 'text-secondary-ink hover:text-ink'
              }`}
            >
              <BookOpen className="w-4 h-4" />
            </button>
            {activeView !== 'mentor' && (
              <button
                type="button"
                onClick={() => setActiveView('mentor')}
                className="hidden sm:inline-flex btn-accent h-9 px-4 rounded-lg text-xs font-semibold items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Abrir mentor</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 pb-24 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5 tabs, compact height) */}
      <nav
        aria-label="Navegação móvel"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-hairline surface-canvas/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-15">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-accent-ink font-semibold' : 'text-muted-ink'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] leading-none whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Discrete Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-3 rounded-lg text-xs font-medium border shadow-sm transition-opacity ${
            toast.tone === 'error'
              ? 'bg-red-950 text-red-100 border-red-800'
              : 'surface-card text-ink'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
