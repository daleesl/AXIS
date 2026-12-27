import { useCallback, useEffect, useRef } from 'react';
import {
  Headphones,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Settings,
  Timer,
} from 'lucide-react';
import type { ViewMode } from '../types';

interface TopBarProps {
  view: ViewMode;
  isAudioPlaying: boolean;
  isFullscreen: boolean;
  isRevealed: boolean;
  openTasksCount: number;
  onViewChange: (view: ViewMode) => void;
  onToggleFullscreen: () => void;
  onRevealChange: (revealed: boolean) => void;
  onOpenAudio: () => void;
  onOpenSettings: () => void;
  onOpenPiP: () => void;
}

export function TopBar({
  view,
  isAudioPlaying,
  isFullscreen,
  isRevealed,
  openTasksCount,
  onViewChange,
  onToggleFullscreen,
  onRevealChange,
  onOpenAudio,
  onOpenSettings,
  onOpenPiP,
}: TopBarProps) {
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const reveal = useCallback(() => {
    clearHideTimer();
    onRevealChange(true);
  }, [clearHideTimer, onRevealChange]);

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      onRevealChange(false);
    }, 100);
  }, [clearHideTimer, onRevealChange]);

  useEffect(() => {
    clearHideTimer();
    onRevealChange(false);
    if (!isFullscreen) return undefined;

    const onMouseMove = (event: MouseEvent) => {
      if (event.clientY <= 24) {
        reveal();
      }
    };
    window.addEventListener('mousemove', onMouseMove);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      clearHideTimer();
    };
  }, [isFullscreen, clearHideTimer, reveal, onRevealChange]);

  const isCollapsed = isFullscreen && !isRevealed;

  const navItems: Array<{ id: ViewMode; label: string; icon: typeof Timer }> = [
    { id: 'lock-in', label: 'LOCK-IN', icon: Timer },
    { id: 'ascent', label: 'ASCENT', icon: MapIcon },
    { id: 'board', label: 'BOARD', icon: LayoutGrid },
  ];

  const headerClassName = isFullscreen
    ? [
        'fixed inset-x-0 top-0 z-40 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--bg)]/95 px-4 py-3 backdrop-blur-md transition-transform duration-150 ease-out motion-reduce:transition-none sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:px-6',
        isRevealed ? 'translate-y-0 shadow-lg' : '-translate-y-full pointer-events-none',
      ].join(' ')
    : 'relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--bg)] px-4 py-3 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:px-6';

  return (
    <>
      {isCollapsed && (
        <div
          data-testid="fullscreen-nav-trigger"
          onMouseEnter={reveal}
          className="fixed inset-x-0 top-0 z-40 h-6"
          aria-hidden="true"
        />
      )}
      <header
        data-collapsed={isCollapsed ? 'true' : 'false'}
        onMouseEnter={isFullscreen ? reveal : undefined}
        onMouseLeave={isFullscreen ? scheduleHide : undefined}
        onFocus={isFullscreen ? reveal : undefined}
        onBlur={
          isFullscreen
            ? (e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  scheduleHide();
                }
              }
            : undefined
        }
        className={headerClassName}
      >
      <div className="flex items-center gap-3 sm:justify-self-start">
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
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="6.8" strokeWidth="1.75" />
            <line x1="17.2" y1="2.4" x2="6.8" y2="21.6" strokeWidth="1.75" />
            <circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none" />
            <circle cx="17.2" cy="2.4" r="1.35" fill="currentColor" stroke="none" />
          </svg>
          <span className="font-display-clock text-sm font-extrabold tracking-[0.22em]">AXIS</span>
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

      <div className="flex items-center gap-1.5 sm:justify-self-end">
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
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className={[
            'inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors',
            isFullscreen
              ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
              : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--line-strong)]',
          ].join(' ')}
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          title="General settings"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] transition-colors hover:border-[var(--line-strong)]"
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      </header>
    </>
  );
}
