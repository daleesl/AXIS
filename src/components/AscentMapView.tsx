import { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Grid,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  LocateFixed,
  SkipForward,
} from 'lucide-react';
import { FUJI_MAP_VIEWBOX, FUJI_STATIONS, FUJI_TRAIL_SVG_PATH } from '../domain/ascent';
import type {
  AscentSnapshot,
  CompactWidgetStyle,
  ThemeMode,
  TimerPhase,
  TimerStatus,
} from '../types';
import { DotMatrixCardWidget, VinylPillWidget, type MusicPlayerProps } from './MusicControls';

interface AscentMapViewProps {
  theme: ThemeMode;
  phase: TimerPhase;
  status: TimerStatus;
  minutes: string;
  seconds: string;
  ascent: AscentSnapshot;
  totalSummits: number;
  widgetStyle: CompactWidgetStyle;
  musicProps: MusicPlayerProps;
  onStartPause: () => void;
  onSkip: () => void;
  onToggleWidgetStyle: () => void;
  onOpenPiP: () => void;
}

const SEGMENT_COUNT = 20;

export function AscentMapView({
  theme,
  phase,
  status,
  minutes,
  seconds,
  ascent,
  totalSummits,
  widgetStyle,
  musicProps,
  onStartPause,
  onSkip,
  onToggleWidgetStyle,
  onOpenPiP,
}: AscentMapViewProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const trailRef = useRef<SVGPathElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [trailLength, setTrailLength] = useState(1450);
  const [markerPoint, setMarkerPoint] = useState({
    x: FUJI_STATIONS[0].x,
    y: FUJI_STATIONS[0].y,
  });

  // measure actual svg path length so the active marker stays locked to the trail
  useEffect(() => {
    const pathEl = trailRef.current;
    if (!pathEl || typeof pathEl.getTotalLength !== 'function') return;
    try {
      const length = pathEl.getTotalLength();
      if (length > 0) {
        setTrailLength(length);
        const pt = pathEl.getPointAtLength(length * Math.min(1, Math.max(0, ascent.progress)));
        setMarkerPoint({ x: pt.x, y: pt.y });
      }
    } catch {
      // jsdom does not implement svg geometry APIs
    }
  }, [ascent.progress]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // fullscreen may be blocked in embedded previews
    }
  };

  const dashOffset = trailLength * (1 - Math.min(1, Math.max(0, ascent.progress)));
  const filledSegments = Math.round(Math.min(1, Math.max(0, ascent.progress)) * SEGMENT_COUNT);
  const phaseLabel =
    phase === 'focus' ? 'LOCKED IN' : phase === 'shortBreak' ? 'BREAK' : 'LONG BREAK';
  const mapSrc = theme === 'dark' ? '/maps/fuji-dark.png' : '/maps/fuji-light.png';

  return (
    <main
      ref={containerRef}
      className="relative h-screen w-full overflow-hidden bg-[var(--bg)]"
    >
      <div
        className="h-full w-full transition-transform duration-500 ease-out"
        style={{ transform: `scale(${zoom})`, transformOrigin: '58% 48%' }}
      >
        <svg
          viewBox={`0 0 ${FUJI_MAP_VIEWBOX.width} ${FUJI_MAP_VIEWBOX.height}`}
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
          role="img"
          aria-label="Monochrome aerial Mount Fuji ascent route map"
        >
          <image
            href={mapSrc}
            x={0}
            y={0}
            width={FUJI_MAP_VIEWBOX.width}
            height={FUJI_MAP_VIEWBOX.height}
          />

          <path
            d={FUJI_TRAIL_SVG_PATH}
            fill="none"
            stroke="var(--trail-halo)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.55"
          />

          <path
            ref={trailRef}
            d={FUJI_TRAIL_SVG_PATH}
            fill="none"
            stroke="var(--trail-guide)"
            strokeWidth="2.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d={FUJI_TRAIL_SVG_PATH}
            fill="none"
            stroke="var(--trail-color)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={trailLength}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />

          {FUJI_STATIONS.map((station) => {
            const reached = ascent.progress + 0.001 >= station.progress;
            const labelX = station.x + station.labelOffsetX;
            const labelY = station.y + station.labelOffsetY;
            return (
              <g key={station.id}>
                <circle
                  cx={station.x}
                  cy={station.y}
                  r={reached ? 4.8 : 3.8}
                  fill={reached ? 'var(--trail-color)' : 'var(--bg)'}
                  stroke="var(--trail-color)"
                  strokeWidth="2"
                />
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={station.labelAlign}
                  fill="var(--trail-halo)"
                  stroke="var(--trail-halo)"
                  strokeWidth="5"
                  strokeLinejoin="round"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="12"
                  fontWeight="600"
                  letterSpacing="1.4"
                >
                  {station.shortName}
                </text>
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={station.labelAlign}
                  fill="var(--ink)"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="12"
                  fontWeight="600"
                  letterSpacing="1.4"
                >
                  {station.shortName}
                </text>
                <text
                  x={labelX}
                  y={labelY + 14}
                  textAnchor={station.labelAlign}
                  fill="var(--trail-halo)"
                  stroke="var(--trail-halo)"
                  strokeWidth="4"
                  strokeLinejoin="round"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10"
                  fontWeight="500"
                  letterSpacing="1.2"
                >
                  {station.elevationMeters} M
                </text>
                <text
                  x={labelX}
                  y={labelY + 14}
                  textAnchor={station.labelAlign}
                  fill="var(--ink-muted)"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10"
                  fontWeight="500"
                  letterSpacing="1.2"
                >
                  {station.elevationMeters} M
                </text>
              </g>
            );
          })}

          <g transform={`translate(${markerPoint.x}, ${markerPoint.y})`}>
            <circle
              r="11"
              fill="none"
              stroke="var(--trail-color)"
              strokeWidth="2"
              className="climber-pulse"
            />
            <circle r="7.5" fill="var(--trail-halo)" />
            <circle r="4.8" fill="var(--trail-color)" />
          </g>
        </svg>
      </div>

      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'var(--map-scrim)' }}
        aria-hidden="true"
      />

      <section
        aria-label="Ascent telemetry HUD"
        className="absolute left-5 top-20 z-10 max-w-sm sm:left-8 sm:top-24"
      >
        <div className="text-[11px] font-semibold tracking-[0.26em] text-[var(--ink)]">
          {phaseLabel}
        </div>
        <div className="font-dot mt-1 text-[clamp(3.25rem,7vw,5.25rem)] font-bold leading-none text-[var(--ink)]">
          {minutes}:{seconds}
        </div>

        <div className="mt-3 grid w-64 grid-cols-20 gap-[2px]">
          {Array.from({ length: SEGMENT_COUNT }).map((_, index) => (
            <span
              key={index}
              className={[
                'block h-1.5',
                index < filledSegments ? 'bg-[var(--ink)]' : 'bg-[var(--line-strong)] opacity-45',
              ].join(' ')}
            />
          ))}
        </div>

        <div className="mt-3 flex items-baseline gap-2.5 text-[11px] font-semibold tracking-[0.16em] text-[var(--ink)]">
          <span>ALTITUDE</span>
          <span className="font-dot text-lg leading-none">
            {ascent.altitudeMeters.toLocaleString()}
          </span>
          <span>M</span>
        </div>
        <div className="mt-1 text-[11px] font-medium tracking-[0.14em] text-[var(--ink-muted)]">
          {ascent.statusLabel}
        </div>
        <div className="mt-0.5 text-[10px] tracking-[0.14em] text-[var(--ink-subtle)]">
          {totalSummits} SUMMIT{totalSummits === 1 ? '' : 'S'} LOGGED · {ascent.completedSessions}/
          {ascent.sessionsPerSummit} LEG
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onStartPause}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-[var(--invert-bg)] px-4 text-[11px] font-semibold tracking-[0.14em] text-[var(--invert-ink)]"
          >
            {status === 'running' ? (
              <>
                <Pause className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
                <span>PAUSE</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
                <span>{status === 'paused' ? 'RESUME' : 'START'}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Skip to next phase"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface-overlay)] text-[var(--ink)] backdrop-blur-sm"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      <div className="absolute right-4 top-20 z-10 flex flex-col gap-1.5 sm:right-6 sm:top-24">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
          aria-label="Zoom in map"
          className="flex h-8 w-8 items-center justify-center border border-[var(--line-strong)] bg-[var(--surface-overlay)] text-[var(--ink)] backdrop-blur-sm hover:bg-[var(--surface-elevated)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
          aria-label="Zoom out map"
          className="flex h-8 w-8 items-center justify-center border border-[var(--line-strong)] bg-[var(--surface-overlay)] text-[var(--ink)] backdrop-blur-sm hover:bg-[var(--surface-elevated)]"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          aria-label="Recenter map"
          className="flex h-8 w-8 items-center justify-center border border-[var(--line-strong)] bg-[var(--surface-overlay)] text-[var(--ink)] backdrop-blur-sm hover:bg-[var(--surface-elevated)]"
        >
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? 'Exit fullscreen map' : 'Enter fullscreen map'}
          className="flex h-8 w-8 items-center justify-center border border-[var(--line-strong)] bg-[var(--surface-overlay)] text-[var(--ink)] backdrop-blur-sm hover:bg-[var(--surface-elevated)]"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="absolute bottom-4 right-4 z-10 flex flex-col items-end gap-2 sm:bottom-6 sm:right-6">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleWidgetStyle}
            aria-label="Switch music widget style"
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface-overlay)] px-2.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink)] backdrop-blur-sm"
          >
            {widgetStyle === 'vinyl' ? (
              <>
                <Grid className="h-3 w-3" aria-hidden="true" />
                <span>CARD</span>
              </>
            ) : (
              <>
                <Disc3 className="h-3 w-3" aria-hidden="true" />
                <span>VINYL</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenPiP}
            aria-label="Pop out floating widget"
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface-overlay)] px-2.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--ink)] backdrop-blur-sm"
          >
            <PictureInPicture2 className="h-3 w-3" aria-hidden="true" />
            <span>POP OUT</span>
          </button>
        </div>

        {widgetStyle === 'vinyl' ? (
          <VinylPillWidget {...musicProps} />
        ) : (
          <DotMatrixCardWidget {...musicProps} />
        )}
      </div>
    </main>
  );
}
