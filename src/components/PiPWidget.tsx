import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { TimerPhase, TrackItem } from '../types';

interface PiPWidgetProps {
  phase: TimerPhase;
  minutes: string;
  seconds: string;
  timerRunning: boolean;
  intention: string;
  altitudeMeters: number;
  track: TrackItem;
  isMusicPlaying: boolean;
  onToggleTimer: () => void;
  onToggleMusic: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
}

export function PiPWidget({
  phase,
  minutes,
  seconds,
  timerRunning,
  intention,
  altitudeMeters,
  track,
  isMusicPlaying,
  onToggleTimer,
  onToggleMusic,
  onPrevTrack,
  onNextTrack,
}: PiPWidgetProps) {
  const phaseLabel =
    phase === 'focus' ? 'LOCKED IN' : phase === 'shortBreak' ? 'SHORT BREAK' : 'LONG BREAK';

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-3 text-[var(--ink)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold tracking-[0.16em] text-[var(--ink-muted)]">
            {phaseLabel} · {altitudeMeters.toLocaleString()} M
          </div>
          <div className="font-display-clock text-3xl font-extrabold leading-tight">
            {minutes}:{seconds}
          </div>
          {intention && (
            <div className="max-w-[200px] truncate text-[10px] text-[var(--ink-muted)]">
              {intention}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleTimer}
          aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--invert-bg)] text-[var(--invert-ink)]"
        >
          {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] font-semibold">{track.title}</div>
          <div className="truncate text-[10px] text-[var(--ink-muted)]">{track.artist}</div>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onPrevTrack} aria-label="Previous track" className="p-1">
            <SkipBack className="h-3.5 w-3.5" fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={isMusicPlaying ? 'Pause music' : 'Play music'}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--ink)]"
          >
            {isMusicPlaying ? (
              <Pause className="h-3 w-3" fill="currentColor" />
            ) : (
              <Play className="ml-0.5 h-3 w-3" fill="currentColor" />
            )}
          </button>
          <button type="button" onClick={onNextTrack} aria-label="Next track" className="p-1">
            <SkipForward className="h-3.5 w-3.5" fill="currentColor" />
          </button>
        </div>
      </div>
    </div>
  );
}
