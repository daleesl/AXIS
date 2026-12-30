import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import { getSubtaskProgress } from '../domain/kanban';
import { clampMinutes } from '../domain/timer';
import type { KanbanTask, TimerPhase, TimerSettings, TimerStatus } from '../types';
import { InlineMusicBar, type MusicPlayerProps } from './MusicControls';
import { OdometerClock } from './OdometerClock';

const FOCUS_PRESETS = [25, 45, 50, 60];
const SHORT_BREAK_PRESETS = [5, 10];
const LONG_BREAK_PRESETS = [15, 30];

interface LockInViewProps {
  phase: TimerPhase;
  status: TimerStatus;
  isFullscreen: boolean;
  timerSettings: TimerSettings;
  minutes: string;
  seconds: string;
  intention: string;
  activeTask: KanbanTask | null;
  musicProps: MusicPlayerProps;
  onStartPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSelectPhase: (phase: TimerPhase) => void;
  onUpdateTimerSettings: (patch: Partial<TimerSettings>) => void;
  onIntentionChange: (value: string) => void;
  onCompleteActiveTask: () => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onOpenBoard: () => void;
}

export function LockInView({
  phase,
  status,
  isFullscreen,
  timerSettings,
  minutes,
  seconds,
  intention,
  activeTask,
  musicProps,
  onStartPause,
  onReset,
  onSkip,
  onSelectPhase,
  onUpdateTimerSettings,
  onIntentionChange,
  onCompleteActiveTask,
  onToggleSubtask,
  onOpenBoard,
}: LockInViewProps) {
  const [timerSettingsOpen, setTimerSettingsOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const pillContainerRef = useRef<HTMLDivElement | null>(null);
  const activeProgress = activeTask ? getSubtaskProgress(activeTask) : null;
  const hasSubtasks = Boolean(activeProgress && activeProgress.total > 0);

  useEffect(() => {
    setChecklistOpen(false);
  }, [activeTask?.id, hasSubtasks]);

  useEffect(() => {
    if (!checklistOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setChecklistOpen(false);
    };
    const onMouseDown = (event: MouseEvent) => {
      if (pillContainerRef.current && !pillContainerRef.current.contains(event.target as Node)) {
        setChecklistOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [checklistOpen]);

  useEffect(() => {
    if (!timerSettingsOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTimerSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [timerSettingsOpen]);

  const phaseTabs: Array<{ id: TimerPhase; label: string }> = [
    { id: 'focus', label: `LOCKED IN · ${timerSettings.focusMinutes}M` },
    { id: 'shortBreak', label: `SHORT · ${timerSettings.shortBreakMinutes}M` },
    { id: 'longBreak', label: `LONG · ${timerSettings.longBreakMinutes}M` },
  ];

  return (
    <>
      <main
        className={`axis-grid-bg flex ${isFullscreen ? 'min-h-screen' : 'flex-1'} flex-col justify-center bg-[var(--bg)]`}
      >
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
          <div className="mb-6 flex flex-wrap items-center justify-center gap-1.5">
            {phaseTabs.map((tab) => {
              const active = phase === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectPhase(tab.id)}
                  className={[
                    'rounded-full border px-3.5 py-1 text-[11px] font-semibold tracking-[0.14em] transition-colors',
                    active
                      ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setTimerSettingsOpen(true)}
              aria-label="Edit timer durations"
              title="Timer settings"
              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

        <div ref={pillContainerRef} className="relative mb-6 w-full max-w-lg">
          <div className="flex w-full items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2">
            <Target className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
            {activeTask ? (
              <>
                <button
                  type="button"
                  onClick={onOpenBoard}
                  className="min-w-0 flex-1 truncate text-left text-xs font-medium tracking-[0.06em] text-[var(--ink)] hover:underline"
                >
                  {activeTask.title}
                </button>
                {hasSubtasks && activeProgress && (
                  <button
                    type="button"
                    onClick={() => setChecklistOpen((open) => !open)}
                    aria-label="Toggle active task checklist"
                    aria-expanded={checklistOpen}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line-strong)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
                  >
                    <span className="font-dot leading-none">
                      {activeProgress.done}/{activeProgress.total}
                    </span>
                    <ChevronDown
                      className={`h-3 w-3 transition-transform ${checklistOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
                <span className="font-dot shrink-0 text-xs text-[var(--ink-muted)]">
                  {activeTask.pomodoros}P
                </span>
                <button
                  type="button"
                  onClick={onCompleteActiveTask}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--invert-bg)] px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] text-[var(--invert-ink)]"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>DONE</span>
                </button>
              </>
            ) : (
              <input
                type="text"
                value={intention}
                onChange={(e) => onIntentionChange(e.target.value)}
                placeholder="Current intention (or Lock In a card from Board)"
                aria-label="Current intention"
                className="w-full bg-transparent text-xs tracking-[0.04em] text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none"
              />
            )}
          </div>

          {checklistOpen && activeTask && hasSubtasks && (
            <div className="absolute left-0 right-0 top-full z-20 mt-2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-elevated)] p-2.5 shadow-xl">
              <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto">
                {activeTask.subtasks.map((sub) => (
                  <li key={sub.id}>
                    <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1 text-xs transition-colors hover:bg-[var(--surface)]">
                      <input
                        type="checkbox"
                        checked={sub.done}
                        onChange={() => onToggleSubtask(activeTask.id, sub.id)}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-pointer accent-[var(--ink)]"
                      />
                      <span
                        className={[
                          'break-words',
                          sub.done ? 'text-[var(--ink-subtle)] line-through' : 'text-[var(--ink)]',
                        ].join(' ')}
                      >
                        {sub.title}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="text-center">
          <OdometerClock
            minutes={minutes}
            seconds={seconds}
            className="text-[clamp(4.25rem,17vw,10.5rem)] font-extrabold text-[var(--ink)]"
          />
        </div>

        <div className="mt-8 flex items-center gap-3">
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset current phase"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onStartPause}
            className="inline-flex h-12 min-w-[168px] items-center justify-center gap-2.5 rounded-full bg-[var(--invert-bg)] px-7 text-xs font-semibold tracking-[0.18em] text-[var(--invert-ink)] transition-transform hover:scale-[1.015] active:scale-[0.985]"
          >
            {status === 'running' ? (
              <>
                <Pause className="h-4 w-4" fill="currentColor" aria-hidden="true" />
                <span>PAUSE</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" />
                <span>{status === 'paused' ? 'RESUME' : 'START'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onSkip}
            aria-label="Complete and skip to next phase"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)]"
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-10 w-full">
          <InlineMusicBar {...musicProps} />
        </div>
      </div>
      </main>

      {timerSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/45"
            onClick={() => setTimerSettingsOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Timer settings"
            className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--line-strong)] bg-[var(--bg)] p-5 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between border-b border-[var(--line)] pb-3">
              <h2 className="font-display-clock text-sm font-extrabold tracking-[0.18em] text-[var(--ink)]">
                TIMER SETTINGS
              </h2>
              <button
                type="button"
                onClick={() => setTimerSettingsOpen(false)}
                aria-label="Close timer settings"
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
                    {timerSettings.focusMinutes}M
                  </span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="focus-minutes"
                    type="number"
                    min={1}
                    max={180}
                    value={timerSettings.focusMinutes}
                    onChange={(e) =>
                      onUpdateTimerSettings({
                        focusMinutes: clampMinutes(Number(e.target.value), 1, 180),
                      })
                    }
                    className="h-9 w-20 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)]"
                  />
                  <div className="flex flex-1 gap-1.5">
                    {FOCUS_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onUpdateTimerSettings({ focusMinutes: preset })}
                        className={[
                          'flex-1 rounded-lg border text-[11px] font-semibold',
                          timerSettings.focusMinutes === preset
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
                      value={timerSettings.shortBreakMinutes}
                      onChange={(e) =>
                        onUpdateTimerSettings({
                          shortBreakMinutes: clampMinutes(Number(e.target.value), 1, 60),
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)]"
                    />
                    {SHORT_BREAK_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onUpdateTimerSettings({ shortBreakMinutes: preset })}
                        className={[
                          'shrink-0 rounded-lg border px-2 text-[10px] font-semibold tracking-[0.06em]',
                          timerSettings.shortBreakMinutes === preset
                            ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                            : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]',
                        ].join(' ')}
                      >
                        {preset}M
                      </button>
                    ))}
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
                      value={timerSettings.longBreakMinutes}
                      onChange={(e) =>
                        onUpdateTimerSettings({
                          longBreakMinutes: clampMinutes(Number(e.target.value), 1, 60),
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)]"
                    />
                    {LONG_BREAK_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onUpdateTimerSettings({ longBreakMinutes: preset })}
                        className={[
                          'shrink-0 rounded-lg border px-2 text-[10px] font-semibold tracking-[0.06em]',
                          timerSettings.longBreakMinutes === preset
                            ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                            : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]',
                        ].join(' ')}
                      >
                        {preset}M
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-[var(--line)] pt-4">
                <button
                  type="button"
                  onClick={() => setTimerSettingsOpen(false)}
                  className="rounded-full bg-[var(--invert-bg)] px-5 py-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--invert-ink)]"
                >
                  DONE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
