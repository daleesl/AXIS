import type { AscentSnapshot, AscentState, FujiStation, TimerPhase } from '../types';

export const FUJI_MAP_VIEWBOX = { width: 1344, height: 756 } as const;

export const FUJI_STATIONS: readonly FujiStation[] = [
  {
    id: 'kawaguchiko',
    name: 'Lake Kawaguchiko',
    shortName: 'KAWAGUCHIKO',
    elevationMeters: 830,
    progress: 0,
    x: 302,
    y: 376,
    labelOffsetX: 20,
    labelOffsetY: -18,
    labelAlign: 'start',
  },
  {
    id: 'station-5',
    name: '5th Station',
    shortName: '5TH STATION',
    elevationMeters: 2305,
    progress: 0.25,
    x: 508,
    y: 682,
    labelOffsetX: -18,
    labelOffsetY: -22,
    labelAlign: 'end',
  },
  {
    id: 'station-7',
    name: '7th Station',
    shortName: '7TH STATION',
    elevationMeters: 2700,
    progress: 0.5,
    x: 758,
    y: 514,
    labelOffsetX: -22,
    labelOffsetY: -20,
    labelAlign: 'end',
  },
  {
    id: 'station-8',
    name: '8th Station',
    shortName: '8TH STATION',
    elevationMeters: 3100,
    progress: 0.75,
    x: 896,
    y: 348,
    labelOffsetX: -22,
    labelOffsetY: -18,
    labelAlign: 'end',
  },
  {
    id: 'summit',
    name: 'Summit Kengamine',
    shortName: 'SUMMIT',
    elevationMeters: 3776,
    progress: 1,
    x: 1078,
    y: 152,
    labelOffsetX: 22,
    labelOffsetY: -16,
    labelAlign: 'start',
  },
];

// follows the winding valley stream, ravine, and ridge route in both 1:1 aligned 1344x756 fuji maps
export const FUJI_TRAIL_SVG_PATH = [
  'M 302 376',
  'C 296 388, 294 396, 306 404',
  'C 320 412, 338 416, 332 426',
  'C 326 434, 322 436, 334 442',
  'C 344 448, 342 456, 324 468',
  'C 302 482, 270 494, 242 508',
  'C 220 518, 206 530, 190 546',
  'C 176 560, 172 572, 180 588',
  'C 190 606, 202 628, 222 648',
  'C 246 672, 274 686, 320 690',
  'C 372 694, 440 690, 508 682',
  'C 554 676, 594 662, 622 636',
  'C 644 616, 656 600, 672 578',
  'C 688 558, 712 552, 732 534',
  'C 744 524, 750 520, 758 514',
  'C 780 500, 804 492, 816 474',
  'C 828 456, 814 440, 828 422',
  'C 842 404, 864 388, 876 370',
  'C 884 358, 888 354, 896 348',
  'C 914 334, 932 322, 940 302',
  'C 948 284, 968 276, 982 256',
  'C 994 238, 1004 226, 1022 210',
  'C 1040 194, 1054 174, 1078 152',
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
