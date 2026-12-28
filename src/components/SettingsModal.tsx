import { useEffect } from 'react';
import { Contrast, Moon, Palette, Sun, X } from 'lucide-react';
import type { AppSettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onResetClimb: () => void;
}

const SUMMIT_OPTIONS: Array<2 | 4 | 6 | 8> = [2, 4, 6, 8];

export function SettingsModal({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onResetClimb,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const updateTimer = (patch: Partial<AppSettings['timer']>) => {
    onUpdateSettings({
      ...settings,
      timer: { ...settings.timer, ...patch },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="General settings"
        className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--line-strong)] bg-[var(--bg)] p-5 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between border-b border-[var(--line)] pb-3">
          <h2 className="font-display-clock text-sm font-extrabold tracking-[0.18em] text-[var(--ink)]">
            GENERAL SETTINGS
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]">
              APPEARANCE
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={settings.theme === 'light'}
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={[
                  'inline-flex h-10 items-center justify-center gap-2 rounded-lg border text-[11px] font-semibold tracking-[0.14em] transition-colors',
                  settings.theme === 'light'
                    ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--line-strong)]',
                ].join(' ')}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>LIGHT</span>
              </button>
              <button
                type="button"
                aria-pressed={settings.theme === 'dark'}
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={[
                  'inline-flex h-10 items-center justify-center gap-2 rounded-lg border text-[11px] font-semibold tracking-[0.14em] transition-colors',
                  settings.theme === 'dark'
                    ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--line-strong)]',
                ].join(' ')}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>DARK</span>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]">
              MAP STYLE
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={settings.mapStyle === 'color'}
                onClick={() => onUpdateSettings({ ...settings, mapStyle: 'color' })}
                className={[
                  'inline-flex h-10 items-center justify-center gap-2 rounded-lg border text-[11px] font-semibold tracking-[0.14em] transition-colors',
                  settings.mapStyle === 'color'
                    ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--line-strong)]',
                ].join(' ')}
              >
                <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ALPINE COLOR</span>
              </button>
              <button
                type="button"
                aria-pressed={settings.mapStyle === 'monochrome'}
                onClick={() => onUpdateSettings({ ...settings, mapStyle: 'monochrome' })}
                className={[
                  'inline-flex h-10 items-center justify-center gap-2 rounded-lg border text-[11px] font-semibold tracking-[0.14em] transition-colors',
                  settings.mapStyle === 'monochrome'
                    ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--line-strong)]',
                ].join(' ')}
              >
                <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
                <span>MONOCHROME</span>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]">
              SESSIONS PER SUMMIT
            </div>
            <div className="grid grid-cols-4 gap-2">
              {SUMMIT_OPTIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => updateTimer({ sessionsPerSummit: count })}
                  className={[
                    'h-9 rounded-lg border font-dot text-base font-bold',
                    settings.timer.sessionsPerSummit === count
                      ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]',
                  ].join(' ')}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-[var(--line)] pt-4">
            <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--ink)]">
              <span>Auto-reveal Fuji map on Break</span>
              <input
                type="checkbox"
                checked={settings.autoRevealOnBreak}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoRevealOnBreak: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--ink)]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--line)] pt-4">
            <button
              type="button"
              onClick={onResetClimb}
              className="text-[11px] font-semibold tracking-[0.1em] text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
            >
              RESET CURRENT CLIMB
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[var(--invert-bg)] px-5 py-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--invert-ink)]"
            >
              DONE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
