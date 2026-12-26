import { X } from 'lucide-react';
import { clampMinutes } from '../domain/timer';
import type { AppSettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onResetClimb: () => void;
}

const FOCUS_PRESETS = [25, 45, 50, 60];
const SUMMIT_OPTIONS: Array<2 | 4 | 6 | 8> = [2, 4, 6, 8];

export function SettingsModal({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onResetClimb,
}: SettingsModalProps) {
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
        aria-label="Session settings"
        className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--line-strong)] bg-[var(--bg)] p-5 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between border-b border-[var(--line)] pb-3">
          <h2 className="font-display-clock text-sm font-extrabold tracking-[0.18em] text-[var(--ink)]">
            SETTINGS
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
            <label
              htmlFor="focus-minutes"
              className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]"
            >
              <span>LOCKED-IN (MIN)</span>
              <span className="font-dot text-sm text-[var(--ink)]">
                {settings.timer.focusMinutes}M
              </span>
            </label>
            <div className="flex gap-2">
              <input
                id="focus-minutes"
                type="number"
                min={1}
                max={180}
                value={settings.timer.focusMinutes}
                onChange={(e) =>
                  updateTimer({ focusMinutes: clampMinutes(Number(e.target.value), 1, 180) })
                }
                className="h-9 w-20 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)]"
              />
              <div className="flex flex-1 gap-1.5">
                {FOCUS_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateTimer({ focusMinutes: preset })}
                    className={[
                      'flex-1 rounded-lg border text-[11px] font-semibold',
                      settings.timer.focusMinutes === preset
                        ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]',
                    ].join(' ')}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="short-break-minutes"
                className="mb-2 block text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]"
              >
                SHORT BREAK (MIN)
              </label>
              <div className="flex gap-1.5">
                <input
                  id="short-break-minutes"
                  type="number"
                  min={1}
                  max={60}
                  value={settings.timer.shortBreakMinutes}
                  onChange={(e) =>
                    updateTimer({ shortBreakMinutes: clampMinutes(Number(e.target.value), 1, 60) })
                  }
                  className="h-9 w-full rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)]"
                />
                <button
                  type="button"
                  onClick={() => updateTimer({ shortBreakMinutes: 5 })}
                  className={[
                    'shrink-0 rounded-lg border px-2.5 text-[10px] font-semibold tracking-[0.08em]',
                    settings.timer.shortBreakMinutes === 5
                      ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]',
                  ].join(' ')}
                >
                  5M
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="long-break-minutes"
                className="mb-2 block text-[11px] font-semibold tracking-[0.14em] text-[var(--ink-muted)]"
              >
                LONG BREAK (MIN)
              </label>
              <div className="flex gap-1.5">
                <input
                  id="long-break-minutes"
                  type="number"
                  min={1}
                  max={60}
                  value={settings.timer.longBreakMinutes}
                  onChange={(e) =>
                    updateTimer({ longBreakMinutes: clampMinutes(Number(e.target.value), 1, 60) })
                  }
                  className="h-9 w-full rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)]"
                />
                <button
                  type="button"
                  onClick={() => updateTimer({ longBreakMinutes: 15 })}
                  className={[
                    'shrink-0 rounded-lg border px-2.5 text-[10px] font-semibold tracking-[0.08em]',
                    settings.timer.longBreakMinutes === 15
                      ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]',
                  ].join(' ')}
                >
                  15M
                </button>
              </div>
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

            <div className="flex items-center justify-between text-xs text-[var(--ink)]">
              <span>Compact music widget</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, widgetStyle: 'vinyl' })}
                  className={[
                    'rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em]',
                    settings.widgetStyle === 'vinyl'
                      ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                      : 'border-[var(--line)] text-[var(--ink-muted)]',
                  ].join(' ')}
                >
                  VINYL
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, widgetStyle: 'dotMatrix' })}
                  className={[
                    'rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em]',
                    settings.widgetStyle === 'dotMatrix'
                      ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                      : 'border-[var(--line)] text-[var(--ink-muted)]',
                  ].join(' ')}
                >
                  CARD
                </button>
              </div>
            </div>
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
