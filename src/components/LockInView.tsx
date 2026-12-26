import { Check, Pause, Play, RotateCcw, SkipForward, Target } from 'lucide-react';
import type { AscentSnapshot, KanbanTask, TimerPhase, TimerSettings, TimerStatus } from '../types';
import { InlineMusicBar, type MusicPlayerProps } from './MusicControls';
import { OdometerClock } from './OdometerClock';

interface LockInViewProps {
  phase: TimerPhase;
  status: TimerStatus;
  timerSettings: TimerSettings;
  minutes: string;
  seconds: string;
  phaseProgress: number;
  intention: string;
  activeTask: KanbanTask | null;
  ascent: AscentSnapshot;
  musicProps: MusicPlayerProps;
  onStartPause: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSelectPhase: (phase: TimerPhase) => void;
  onIntentionChange: (value: string) => void;
  onCompleteActiveTask: () => void;
  onOpenBoard: () => void;
}

export function LockInView({
  phase,
  status,
  timerSettings,
  minutes,
  seconds,
  phaseProgress,
  intention,
  activeTask,
  ascent,
  musicProps,
  onStartPause,
  onReset,
  onSkip,
  onSelectPhase,
  onIntentionChange,
  onCompleteActiveTask,
  onOpenBoard,
}: LockInViewProps) {
  const phaseLabel =
    phase === 'focus'
      ? `LOCKED IN ${timerSettings.focusMinutes}M`
      : phase === 'shortBreak'
        ? `SHORT ${timerSettings.shortBreakMinutes}M`
        : `LONG ${timerSettings.longBreakMinutes}M`;

  const phaseTabs: Array<{ id: TimerPhase; label: string }> = [
    { id: 'focus', label: `LOCKED IN · ${timerSettings.focusMinutes}M` },
    { id: 'shortBreak', label: `SHORT · ${timerSettings.shortBreakMinutes}M` },
    { id: 'longBreak', label: `LONG · ${timerSettings.longBreakMinutes}M` },
  ];

  return (
    <main className="axis-grid-bg flex min-h-[calc(100vh-61px)] flex-col justify-center bg-[var(--bg)]">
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
        </div>

        <div className="mb-6 flex w-full max-w-lg items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2">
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

        <div className="text-center">
          <OdometerClock
            minutes={minutes}
            seconds={seconds}
            className="text-[clamp(4.25rem,17vw,10.5rem)] font-extrabold text-[var(--ink)]"
          />
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-medium tracking-[0.14em] text-[var(--ink-muted)]">
            <span>{phaseLabel}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>{Math.round(phaseProgress * 100)}% BLOCK</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="w-full sm:w-auto">{ascent.statusLabel}</span>
          </div>
        </div>

        <div className="mt-7 flex items-center gap-3">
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
  );
}
