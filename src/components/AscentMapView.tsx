import { useEffect, useRef, useState } from 'react';
import {
  LocateFixed,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import { FUJI_MAP_VIEWBOX, FUJI_STATIONS, FUJI_TRAIL_SVG_PATH } from '../domain/ascent';
import type {
  AscentSnapshot,
  ThemeMode,
  TimerPhase,
  TimerStatus,
} from '../types';
import { VinylPillWidget, type MusicPlayerProps } from './MusicControls';

interface AscentMapViewProps {
  theme: ThemeMode;
  phase: TimerPhase;
  status: TimerStatus;
  isFullscreen: boolean;
  navRevealed: boolean;
  minutes: string;
  seconds: string;
  ascent: AscentSnapshot;
  musicProps: MusicPlayerProps;
  onStartPause: () => void;
  onSkip: () => void;
  onResetTrail: () => void;
}

const DEFAULT_ZOOM = 1;
const MIN_ZOOM = 1;
const MAX_ZOOM = 1.8;

export function AscentMapView({
  theme,
  phase,
  status,
  isFullscreen,
  navRevealed,
  minutes,
  seconds,
  ascent,
  musicProps,
  onStartPause,
  onSkip,
  onResetTrail,
}: AscentMapViewProps) {
  const trailRef = useRef<SVGPathElement | null>(null);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [trailLength, setTrailLength] = useState(1800);
  const [activeArcLength, setActiveArcLength] = useState(0);
  const [markerPoint, setMarkerPoint] = useState({
    x: FUJI_STATIONS[0].x,
    y: FUJI_STATIONS[0].y,
  });

  // measure exact station arc-lengths along the svg path so progress & radiant orb land dead-center on stations
  useEffect(() => {
    const pathEl = trailRef.current;
    if (!pathEl || typeof pathEl.getTotalLength !== 'function') return;
    try {
      const length = pathEl.getTotalLength();
      if (length <= 0) return;
      setTrailLength(length);

      const samples = 600;
      const stationLengths = FUJI_STATIONS.map((station, idx) => {
        if (idx === 0) return 0;
        if (idx === FUJI_STATIONS.length - 1) return length;
        let bestLen = 0;
        let bestDist = Infinity;
        for (let s = 0; s <= samples; s += 1) {
          const l = (length * s) / samples;
          const pt = pathEl.getPointAtLength(l);
          const d = Math.hypot(pt.x - station.x, pt.y - station.y);
          if (d < bestDist) {
            bestDist = d;
            bestLen = l;
          }
        }
        return bestLen;
      });

      const clamped = Math.min(1, Math.max(0, ascent.progress));
      let arcLen = stationLengths[stationLengths.length - 1];
      for (let i = 0; i < FUJI_STATIONS.length - 1; i += 1) {
        const start = FUJI_STATIONS[i];
        const end = FUJI_STATIONS[i + 1];
        if (clamped >= start.progress && clamped <= end.progress) {
          const span = end.progress - start.progress;
          const t = span === 0 ? 0 : (clamped - start.progress) / span;
          arcLen = stationLengths[i] + (stationLengths[i + 1] - stationLengths[i]) * t;
          break;
        }
      }

      setActiveArcLength(arcLen);
      const pt = pathEl.getPointAtLength(arcLen);
      setMarkerPoint({ x: pt.x, y: pt.y });
    } catch {
      // jsdom does not implement svg geometry APIs
    }
  }, [ascent.progress]);

  const dashOffset = Math.max(0, trailLength - activeArcLength);
  const progressPct = Math.round(Math.min(1, Math.max(0, ascent.progress)) * 100);
  const canResetTrail = ascent.progress > 0 || phase !== 'focus' || status !== 'idle';
  const phaseLabel =
    phase === 'focus' ? 'LOCKED IN' : phase === 'shortBreak' ? 'BREAK' : 'LONG BREAK';
  const mapSrc = theme === 'dark' ? '/maps/fuji-dark.png' : '/maps/fuji-light.png';

  return (
    <main
      className={`relative ${isFullscreen ? 'h-screen' : 'h-[calc(100vh-61px)]'} w-full overflow-hidden bg-[var(--bg)]`}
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
          <defs>
            <filter
              id="river-halo"
              filterUnits="userSpaceOnUse"
              x="120"
              y="100"
              width="1020"
              height="640"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation="2.6" result="soft" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="0.9" result="tight" />
              <feMerge>
                <feMergeNode in="soft" />
                <feMergeNode in="tight" />
              </feMerge>
            </filter>
            <filter
              id="river-shimmer"
              filterUnits="userSpaceOnUse"
              x="120"
              y="100"
              width="1020"
              height="640"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.18"
                numOctaves="2"
                seed="7"
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="1.9"
                xChannelSelector="R"
                yChannelSelector="G"
                result="rippled"
              />
              <feGaussianBlur in="rippled" stdDeviation="0.45" result="softened" />
              <feMerge>
                <feMergeNode in="softened" />
                <feMergeNode in="rippled" />
              </feMerge>
            </filter>
            <filter
              id="smudge-blur"
              x="-150%"
              y="-150%"
              width="400%"
              height="400%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.12"
                numOctaves="2"
                seed="11"
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="2.8"
                xChannelSelector="R"
                yChannelSelector="G"
                result="warped"
              />
              <feGaussianBlur in="warped" stdDeviation="2.6" />
            </filter>
            <filter
              id="smudge-core-blur"
              x="-180%"
              y="-180%"
              width="460%"
              height="460%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation="1.8" />
            </filter>
            <filter
              id="station-smudge-blur"
              x="-180%"
              y="-180%"
              width="460%"
              height="460%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation="1.2" />
            </filter>
            <radialGradient id="smudge-outer" cx="50%" cy="50%" r="50%">
              {theme === 'dark' ? (
                <>
                  <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.85" />
                  <stop offset="32%" stopColor="#fbbf24" stopOpacity="0.5" />
                  <stop offset="65%" stopColor="#d97706" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#b45309" stopOpacity="0" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.88" />
                  <stop offset="34%" stopColor="#f59e0b" stopOpacity="0.56" />
                  <stop offset="66%" stopColor="#b45309" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#92400e" stopOpacity="0" />
                </>
              )}
            </radialGradient>
            <radialGradient id="smudge-core" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fffef5" stopOpacity="0.95" />
              <stop offset="42%" stopColor="#fde68a" stopOpacity="0.62" />
              <stop offset="78%" stopColor="#f59e0b" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="station-smudge" cx="50%" cy="50%" r="50%">
              {theme === 'dark' ? (
                <>
                  <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.85" />
                  <stop offset="45%" stopColor="#fbbf24" stopOpacity="0.36" />
                  <stop offset="100%" stopColor="#d97706" stopOpacity="0" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.88" />
                  <stop offset="48%" stopColor="#d97706" stopOpacity="0.44" />
                  <stop offset="100%" stopColor="#92400e" stopOpacity="0" />
                </>
              )}
            </radialGradient>
            <radialGradient id="station-unreached-smudge" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--ink-muted)" stopOpacity="0.75" />
              <stop offset="55%" stopColor="var(--ink-muted)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--ink-muted)" stopOpacity="0" />
            </radialGradient>
          </defs>

          <image
            href={mapSrc}
            x={0}
            y={0}
            width={FUJI_MAP_VIEWBOX.width}
            height={FUJI_MAP_VIEWBOX.height}
          />

          <path
            ref={trailRef}
            d={FUJI_TRAIL_SVG_PATH}
            fill="none"
            stroke="var(--trail-guide)"
            strokeWidth="0.75"
            strokeDasharray="2 5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={theme === 'dark' ? 0.24 : 0.28}
          />

          <path
            d={FUJI_TRAIL_SVG_PATH}
            fill="none"
            stroke="var(--trail-glow-outer)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={theme === 'dark' ? 0.5 : 0.36}
            filter="url(#river-halo)"
            strokeDasharray={trailLength}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />

          {theme === 'light' && (
            <path
              d={FUJI_TRAIL_SVG_PATH}
              fill="none"
              stroke="var(--trail-contrast)"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.55"
              strokeDasharray={trailLength}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          )}

          <g filter="url(#river-shimmer)">
            <path
              d={FUJI_TRAIL_SVG_PATH}
              fill="none"
              stroke="var(--trail-color)"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={theme === 'dark' ? 0.94 : 0.9}
              strokeDasharray={trailLength}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />

            <path
              d={FUJI_TRAIL_SVG_PATH}
              fill="none"
              stroke="var(--trail-core)"
              strokeWidth="0.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={theme === 'dark' ? 0.92 : 0.88}
              strokeDasharray={trailLength}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </g>

          {FUJI_STATIONS.map((station) => {
            const reached = ascent.progress + 0.001 >= station.progress;
            const labelX = station.x + station.labelOffsetX;
            const labelY = station.y + station.labelOffsetY;
            const leaderEndX = labelX + (station.labelAlign === 'end' ? 5 : -5);
            const leaderEndY = labelY - 3;
            return (
              <g key={station.id}>
                <line
                  x1={station.x}
                  y1={station.y}
                  x2={leaderEndX}
                  y2={leaderEndY}
                  stroke="var(--ink)"
                  strokeWidth="0.7"
                  opacity={reached ? 0.48 : 0.26}
                />
                {reached ? (
                  <ellipse
                    cx={station.x}
                    cy={station.y}
                    rx="4.5"
                    ry="3.9"
                    fill="url(#station-smudge)"
                    filter="url(#station-smudge-blur)"
                  />
                ) : (
                  <circle
                    cx={station.x}
                    cy={station.y}
                    r="2.2"
                    fill="url(#station-unreached-smudge)"
                    opacity="0.55"
                  />
                )}
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={station.labelAlign}
                  fill="var(--trail-halo)"
                  stroke="var(--trail-halo)"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="11"
                  fontWeight="500"
                  letterSpacing="1.8"
                  opacity={reached ? 0.96 : 0.72}
                >
                  {station.shortName}
                </text>
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={station.labelAlign}
                  fill="var(--ink)"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="11"
                  fontWeight="500"
                  letterSpacing="1.8"
                  opacity={reached ? 0.96 : 0.72}
                >
                  {station.shortName}
                </text>
                <text
                  x={labelX}
                  y={labelY + 13}
                  textAnchor={station.labelAlign}
                  fill="var(--trail-halo)"
                  stroke="var(--trail-halo)"
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="9.5"
                  fontWeight="500"
                  letterSpacing="1.3"
                  opacity={reached ? 0.85 : 0.62}
                >
                  {station.elevationMeters} M
                </text>
                <text
                  x={labelX}
                  y={labelY + 13}
                  textAnchor={station.labelAlign}
                  fill="var(--ink-muted)"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="9.5"
                  fontWeight="500"
                  letterSpacing="1.3"
                  opacity={reached ? 0.85 : 0.62}
                >
                  {station.elevationMeters} M
                </text>
              </g>
            );
          })}

          <g transform={`translate(${markerPoint.x}, ${markerPoint.y})`}>
            <g className="beacon-breathe">
              <ellipse
                cx="0"
                cy="0"
                rx="11.5"
                ry="9.5"
                transform="rotate(-14)"
                fill="url(#smudge-outer)"
                filter="url(#smudge-blur)"
              />
              <ellipse
                cx="0"
                cy="0"
                rx="4.8"
                ry="4"
                transform="rotate(18)"
                fill="url(#smudge-core)"
                filter="url(#smudge-core-blur)"
              />
            </g>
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
        className={`absolute left-5 top-5 z-10 max-w-xs transition-transform duration-150 ease-out motion-reduce:transition-none sm:left-7 sm:top-6 ${navRevealed ? 'translate-y-[104px] sm:translate-y-[61px]' : 'translate-y-0'}`}
      >
        <div className="text-[10px] font-semibold tracking-[0.22em] text-[var(--ink-muted)]">
          {phaseLabel} · {ascent.completedSessions}/{ascent.sessionsPerSummit}
        </div>
        <div className="font-dot mt-0.5 text-[clamp(2.4rem,4.8vw,3.5rem)] font-bold leading-none text-[var(--ink)]">
          {minutes}:{seconds}
        </div>

        <div className="mt-2.5 h-[2px] w-44 overflow-hidden rounded-full bg-[var(--line-strong)]">
          <div
            className="h-full bg-[var(--trail-color)] transition-[width] duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-2 text-[10px] font-medium tracking-[0.14em] text-[var(--ink-muted)]">
          {ascent.altitudeMeters.toLocaleString()} M · {ascent.statusLabel}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onStartPause}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--invert-bg)] px-3.5 text-[10px] font-semibold tracking-[0.14em] text-[var(--invert-ink)]"
          >
            {status === 'running' ? (
              <>
                <Pause className="h-3 w-3" fill="currentColor" aria-hidden="true" />
                <span>PAUSE</span>
              </>
            ) : (
              <>
                <Play className="h-3 w-3" fill="currentColor" aria-hidden="true" />
                <span>{status === 'paused' ? 'RESUME' : 'START'}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Skip to next phase"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface-overlay)] text-[var(--ink)] backdrop-blur-sm"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onResetTrail}
            disabled={!canResetTrail}
            aria-label="Reset trail"
            title="Reset trail"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface-overlay)] text-[var(--ink)] backdrop-blur-sm transition-colors hover:bg-[var(--surface-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      <div
        className={`absolute right-4 top-5 z-10 flex flex-col items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--surface-overlay)] p-1 backdrop-blur-md transition-transform duration-150 ease-out motion-reduce:transition-none sm:right-6 sm:top-6 ${navRevealed ? 'translate-y-[104px] sm:translate-y-[61px]' : 'translate-y-0'}`}
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + 0.15).toFixed(2))))}
          aria-label="Zoom in map"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - 0.15).toFixed(2))))}
          aria-label="Zoom out map"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)]"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(DEFAULT_ZOOM)}
          aria-label="Recenter map"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)]"
        >
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="absolute bottom-4 right-4 z-10 sm:bottom-6 sm:right-6">
        <VinylPillWidget {...musicProps} />
      </div>
    </main>
  );
}
