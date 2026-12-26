import {
  Heart,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { TrackItem } from '../types';

function formatShortTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface MusicPlayerProps {
  track: TrackItem;
  isPlaying: boolean;
  isLiked: boolean;
  repeat: boolean;
  shuffle: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleLike: () => void;
  onToggleRepeat: () => void;
  onToggleShuffle: () => void;
  onSeek: (seconds: number) => void;
  onOpenDrawer?: () => void;
}

export function InlineMusicBar({
  track,
  isPlaying,
  isLiked,
  repeat,
  shuffle,
  currentTime,
  duration,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleLike,
  onToggleRepeat,
  onToggleShuffle,
  onSeek,
  onOpenDrawer,
}: MusicPlayerProps) {
  const hasFiniteDuration = Number.isFinite(duration) && duration > 0;
  const max = hasFiniteDuration ? duration : 100;
  const value = hasFiniteDuration ? Math.min(duration, currentTime) : isPlaying ? 36 : 0;

  return (
    <div className="mx-auto w-full max-w-md px-2">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenDrawer}
          className="truncate text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
        >
          {track.title}
        </button>
        <button
          type="button"
          onClick={onToggleLike}
          aria-label={isLiked ? 'Remove track from favorites' : 'Favorite track'}
          aria-pressed={isLiked}
          className="text-[var(--ink)] transition-opacity hover:opacity-70"
        >
          <Heart className="h-3.5 w-3.5" fill={isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>

      <input
        type="range"
        min={0}
        max={max}
        step={0.1}
        value={value}
        onChange={(e) => onSeek(Number(e.target.value))}
        disabled={!hasFiniteDuration}
        aria-label="Audio progress"
        className="axis-range w-full disabled:cursor-default disabled:opacity-60"
      />

      <div className="mt-1 flex items-center justify-between text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-muted)]">
        <span>{formatShortTime(currentTime)}</span>
        <span>{hasFiniteDuration ? formatShortTime(duration) : 'LIVE LOOP'}</span>
      </div>

      <div className="mt-3 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={onToggleRepeat}
          aria-label="Toggle repeat"
          aria-pressed={repeat}
          className={[
            'transition-opacity hover:opacity-100',
            repeat ? 'text-[var(--ink)] opacity-100' : 'text-[var(--ink-muted)] opacity-60',
          ].join(' ')}
        >
          <Repeat className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous track"
          className="text-[var(--ink)] transition-opacity hover:opacity-65"
        >
          <SkipBack className="h-4 w-4" fill="currentColor" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause music' : 'Play music'}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--invert-bg)] text-[var(--invert-ink)] transition-transform hover:scale-[1.03] active:scale-95"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" fill="currentColor" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next track"
          className="text-[var(--ink)] transition-opacity hover:opacity-65"
        >
          <SkipForward className="h-4 w-4" fill="currentColor" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onToggleShuffle}
          aria-label="Toggle shuffle"
          aria-pressed={shuffle}
          className={[
            'transition-opacity hover:opacity-100',
            shuffle ? 'text-[var(--ink)] opacity-100' : 'text-[var(--ink-muted)] opacity-60',
          ].join(' ')}
        >
          <Shuffle className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function VinylPillWidget({
  track,
  isPlaying,
  isLiked,
  currentTime,
  duration,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleLike,
  onSeek,
  onOpenDrawer,
}: MusicPlayerProps) {
  const hasFiniteDuration = Number.isFinite(duration) && duration > 0;
  return (
    <div className="flex w-[288px] items-center gap-3.5 rounded-2xl border-[1.5px] border-[var(--ink)] bg-[var(--surface-elevated)] p-3 shadow-[var(--pill-shadow)]">
      <button
        type="button"
        onClick={onOpenDrawer}
        aria-label="Open audio library"
        className="relative h-14 w-14 shrink-0 rounded-full focus-visible:outline-offset-4"
      >
        <svg
          viewBox="0 0 64 64"
          className={['h-full w-full vinyl-spin', isPlaying ? '' : 'vinyl-paused'].join(' ')}
          aria-hidden="true"
        >
          <circle cx="32" cy="32" r="30" fill="var(--ink)" />
          <circle cx="32" cy="32" r="24" fill="none" stroke="var(--bg)" strokeOpacity="0.16" strokeWidth="1" />
          <circle cx="32" cy="32" r="19" fill="none" stroke="var(--bg)" strokeOpacity="0.16" strokeWidth="1" />
          <circle cx="32" cy="32" r="10.5" fill="var(--bg)" />
          <circle cx="32" cy="32" r="2.4" fill="var(--ink)" />
          <line x1="32" y1="7" x2="32" y2="12" stroke="var(--bg)" strokeOpacity="0.45" strokeWidth="1.2" />
        </svg>
      </button>

      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-semibold tracking-[0.04em] text-[var(--ink)]">
          {track.title}
        </div>
        <div className="truncate text-[10px] tracking-[0.08em] text-[var(--ink-muted)]">
          {track.artist}
        </div>
        <input
          type="range"
          min={0}
          max={hasFiniteDuration ? duration : 100}
          step={0.1}
          value={hasFiniteDuration ? Math.min(duration, currentTime) : isPlaying ? 40 : 0}
          onChange={(e) => onSeek(Number(e.target.value))}
          disabled={!hasFiniteDuration}
          aria-label="Widget track progress"
          className="axis-range mt-2 w-full disabled:opacity-55"
        />
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="text-[var(--ink)] hover:opacity-70"
            >
              <SkipBack className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause music' : 'Play music'}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--invert-bg)] text-[var(--invert-ink)]"
            >
              {isPlaying ? (
                <Pause className="h-3 w-3" fill="currentColor" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-3 w-3" fill="currentColor" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="text-[var(--ink)] hover:opacity-70"
            >
              <SkipForward className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={onToggleLike}
            aria-label={isLiked ? 'Remove favorite' : 'Favorite track'}
            aria-pressed={isLiked}
            className="text-[var(--ink)] hover:opacity-70"
          >
            <Heart className="h-3.5 w-3.5" fill={isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function DotMatrixCardWidget({
  track,
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onOpenDrawer,
}: MusicPlayerProps) {
  const hasFiniteDuration = Number.isFinite(duration) && duration > 0;
  return (
    <div className="w-[216px] rounded-2xl border-[1.5px] border-[var(--ink)] bg-[var(--surface-elevated)] p-3 shadow-[var(--pill-shadow)]">
      <button
        type="button"
        onClick={onOpenDrawer}
        aria-label="Open audio library"
        className="dot-grille mb-3 block h-28 w-full rounded-xl border-[1.5px] border-[var(--ink)] bg-[var(--bg)] transition-opacity hover:opacity-85"
      />
      <div className="truncate text-xs font-semibold tracking-[0.04em] text-[var(--ink)]">
        {track.title}
      </div>
      <div className="truncate text-[10px] tracking-[0.08em] text-[var(--ink-muted)]">
        {track.artist}
      </div>
      <input
        type="range"
        min={0}
        max={hasFiniteDuration ? duration : 100}
        step={0.1}
        value={hasFiniteDuration ? Math.min(duration, currentTime) : isPlaying ? 35 : 0}
        onChange={(e) => onSeek(Number(e.target.value))}
        disabled={!hasFiniteDuration}
        aria-label="Card track progress"
        className="axis-range mt-2.5 w-full disabled:opacity-55"
      />
      <div className="mt-1 flex justify-between text-[10px] font-semibold text-[var(--ink-muted)]">
        <span>{formatShortTime(currentTime)}</span>
        <span>{hasFiniteDuration ? formatShortTime(duration) : 'LOOP'}</span>
      </div>
      <div className="mt-2.5 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous track"
          className="text-[var(--ink)] hover:opacity-70"
        >
          <SkipBack className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause music' : 'Play music'}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--invert-bg)] text-[var(--invert-ink)]"
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next track"
          className="text-[var(--ink)] hover:opacity-70"
        >
          <SkipForward className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
