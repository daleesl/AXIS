import type { AscentSnapshot, AscentState, FujiStation, TimerPhase } from '../types';

export const FUJI_MAP_VIEWBOX = { width: 1344, height: 756 } as const;

export const FUJI_STATIONS: readonly FujiStation[] = [
  {
    id: 'kawaguchiko',
    name: 'Lake Kawaguchiko',
    shortName: 'KAWAGUCHIKO',
    elevationMeters: 830,
    progress: 0,
    x: 284,
    y: 378,
    labelOffsetX: -14,
    labelOffsetY: -18,
    labelAlign: 'end',
  },
  {
    id: 'station-5',
    name: '5th Station',
    shortName: '5TH STATION',
    elevationMeters: 2305,
    progress: 0.25,
    x: 468,
    y: 676,
    labelOffsetX: 0,
    labelOffsetY: -22,
    labelAlign: 'middle',
  },
  {
    id: 'station-7',
    name: '7th Station',
    shortName: '7TH STATION',
    elevationMeters: 2700,
    progress: 0.5,
    x: 760,
    y: 470,
    labelOffsetX: -16,
    labelOffsetY: -14,
    labelAlign: 'end',
  },
  {
    id: 'station-8',
    name: '8th Station',
    shortName: '8TH STATION',
    elevationMeters: 3100,
    progress: 0.75,
    x: 890,
    y: 342,
    labelOffsetX: 18,
    labelOffsetY: 12,
    labelAlign: 'start',
  },
  {
    id: 'summit',
    name: 'Summit Kengamine',
    shortName: 'SUMMIT',
    elevationMeters: 3776,
    progress: 1,
    x: 1058,
    y: 128,
    labelOffsetX: 16,
    labelOffsetY: -12,
    labelAlign: 'start',
  },
];

// follows the carved route in both 1:1 aligned 1344x756 fuji maps
export const FUJI_TRAIL_SVG_PATH = [
  'M 284 378',
  'C 316 402, 336 424, 304 452',
  'C 272 480, 214 522, 198 564',
  'C 182 606, 224 648, 282 666',
  'C 340 682, 412 684, 468 676',
  'C 530 666, 586 632, 646 574',
  'C 692 530, 728 498, 760 470',
  'C 800 434, 846 404, 868 370',
  'C 878 354, 882 350, 890 342',
  'C 922 296, 956 238, 994 190',
  'C 1018 160, 1038 142, 1058 128',
].join(' ');

export function createInitialAscentState(): AscentState {
  return {
    completedFocusInCycle: 0,
    totalSummits: 0,
    totalFocusSessions: 0,
  };
}

export function recordCompletedFocus(state: AscentState, sessionsPerSummit: number): AscentState {
  const nextCompleted = Math.min(sessionsPerSummit, state.completedFocusInCycle + 1);
  const reachedSummit = nextCompleted >= sessionsPerSummit;
  return {
    completedFocusInCycle: nextCompleted,
    totalSummits: state.totalSummits + (reachedSummit ? 1 : 0),
    totalFocusSessions: state.totalFocusSessions + 1,
  };
}

export function resetCurrentClimb(state: AscentState): AscentState {
  return {
    ...state,
    completedFocusInCycle: 0,
  };
}

function interpolateAltitude(progress: number): number {
  const clamped = Math.min(1, Math.max(0, progress));
  for (let i = 0; i < FUJI_STATIONS.length - 1; i += 1) {
    const start = FUJI_STATIONS[i];
    const end = FUJI_STATIONS[i + 1];
    if (clamped >= start.progress && clamped <= end.progress) {
      const span = end.progress - start.progress;
      const t = span === 0 ? 0 : (clamped - start.progress) / span;
      return Math.round(start.elevationMeters + (end.elevationMeters - start.elevationMeters) * t);
    }
  }
  return FUJI_STATIONS[FUJI_STATIONS.length - 1].elevationMeters;
}

export function computeAscentSnapshot(input: {
  completedFocusInCycle: number;
  sessionsPerSummit: number;
  phaseProgress: number;
  phase: TimerPhase;
}): AscentSnapshot {
  const sessions = Math.max(1, input.sessionsPerSummit);
  const clampedCompleted = Math.min(sessions, Math.max(0, input.completedFocusInCycle));
  const activeStep = input.phase === 'focus' ? Math.min(1, Math.max(0, input.phaseProgress)) : 0;
  const progress = Math.min(1, Math.max(0, (clampedCompleted + activeStep) / sessions));

  let currentIndex = 0;
  for (let i = 0; i < FUJI_STATIONS.length; i += 1) {
    if (progress + 0.0001 >= FUJI_STATIONS[i].progress) {
      currentIndex = i;
    }
  }

  const currentStation = FUJI_STATIONS[currentIndex];
  const nextStation = currentIndex < FUJI_STATIONS.length - 1 ? FUJI_STATIONS[currentIndex + 1] : null;
  const isSummit = progress >= 0.9999;

  let statusLabel = `APPROACHING ${nextStation ? nextStation.shortName : 'SUMMIT'}`;
  if (isSummit && input.phase !== 'focus') {
    statusLabel = 'SUMMIT REACHED · 3,776 M';
  } else if (input.phase !== 'focus') {
    statusLabel = `RESTING AT ${currentStation.shortName}`;
  } else if (progress === 0) {
    statusLabel = 'READY AT KAWAGUCHIKO';
  }

  return {
    progress,
    altitudeMeters: interpolateAltitude(progress),
    currentStation,
    nextStation,
    statusLabel,
    completedSessions: clampedCompleted,
    sessionsPerSummit: sessions,
    isSummit,
  };
}
