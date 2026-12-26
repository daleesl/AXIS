import {
  Headphones,
  LayoutGrid,
  Map as MapIcon,
  Moon,
  PictureInPicture2,
  SlidersHorizontal,
  Sun,
  Timer,
} from 'lucide-react';
import type { ThemeMode, ViewMode } from '../types';

interface TopBarProps {
  view: ViewMode;
  theme: ThemeMode;
  dndEnabled: boolean;
  isAudioPlaying: boolean;
  openTasksCount: number;
  overlayMode?: boolean;
  onViewChange: (view: ViewMode) => void;
  onToggleDnd: () => void;
  onToggleTheme: () => void;
  onOpenAudio: () => void;
  onOpenSettings: () => void;
  onOpenPiP: () => void;
}

export function TopBar({
  view,
  theme,
  dndEnabled,
  isAudioPlaying,
  openTasksCount,
  overlayMode = false,
  onViewChange,
  onToggleDnd,
  onToggleTheme,
  onOpenAudio,
  onOpenSettings,
  onOpenPiP,
}: TopBarProps) {
  const navItems: Array<{ id: ViewMode; label: string; icon: typeof Timer }> = [
    { id: 'lock-in', label: 'LOCK-IN', icon: Timer },
    { id: 'ascent', label: 'ASCENT', icon: MapIcon },
    { id: 'board', label: 'BOARD', icon: LayoutGrid },
  ];

  return (
    <header
      className={[
        'flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6',
        overlayMode
          ? 'absolute inset-x-0 top-0 z-20 border-b border-[var(--line)] bg-[var(--surface-overlay)] backdrop-blur-md'
          : 'relative z-20 border-b border-[var(--line)] bg-[var(--bg)]',
      ].join(' ')}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onViewChange('lock-in')}
          className="flex items-center gap-2.5 text-left text-[var(--ink)] transition-opacity hover:opacity-75"
          aria-label="AXIS Home"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            aria-hidden="true"
          >
            <path d="M12 3L21 20H3L12 3Z" />
            <line x1="12" y1="3" x2="12" y2="20" strokeWidth="1.4" />
          </svg>
          <span className="font-display-clock text-sm font-extrabold tracking-[0.22em]">AXIS</span>
        </button>

        <button
          type="button"
          onClick={onToggleDnd}
          aria-pressed={dndEnabled}
          className={[
            'hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium tracking-[0.04em] transition-colors sm:inline-flex',
            dndEnabled
              ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
              : 'border-[var(--line-strong)] bg-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]',
          ].join(' ')}
        >
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Do Not Disturb</span>
          <span className="opacity-70">{dndEnabled ? 'On' : 'Off'}</span>
        </button>
      </div>

      <nav
        aria-label="Workspace views"
        className="order-3 flex w-full items-center justify-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 sm:order-none sm:w-auto"
      >
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onViewChange(id)}
              aria-current={active ? 'page' : undefined}
              className={[
                'flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold tracking-[0.12em] transition-colors sm:flex-none',
                active
                  ? 'bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
              {id === 'board' && openTasksCount > 0 && (
                <span className="font-dot text-xs leading-none opacity-80">{openTasksCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenAudio}
          aria-label="Open audio mixer"
          className={[
            'inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors',
            isAudioPlaying
              ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
              : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--line-strong)]',
          ].join(' ')}
        >
          <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenPiP}
          aria-label="Open floating mini-window"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] transition-colors hover:border-[var(--line-strong)]"
        >
          <PictureInPicture2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] transition-colors hover:border-[var(--line-strong)]"
        >
          {theme === 'light' ? (
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] transition-colors hover:border-[var(--line-strong)]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
