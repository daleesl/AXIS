import type { AscentSnapshot, AscentState, FujiStation, TimerPhase } from '../types';

export const FUJI_MAP_VIEWBOX = { width: 1344, height: 756 } as const;
// trims upper sky to center route on windowed 16:9 screens
export const FUJI_WINDOWED_VIEWBOX = { x: 0, y: 78, width: 1344, height: 678 } as const;

export const FUJI_STATIONS: readonly FujiStation[] = [
  {
    id: 'kawaguchiko',
    name: 'Lake Kawaguchiko',
    shortName: 'KAWAGUCHIKO',
    elevationMeters: 830,
    progress: 0,
    x: 301,
    y: 382,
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
    x: 506,
    y: 681,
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
    x: 765,
    y: 517,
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
    x: 888,
    y: 355,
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

// follows the carved route across both 1344x756 fuji maps
export const FUJI_TRAIL_WAYPOINTS: readonly (readonly [number, number])[] = [
  [301, 382], [297, 393], [302, 401], [318, 408], [334, 417], [336, 422],
  [324, 430], [325, 436], [338, 442], [346, 448], [341, 454], [324, 461],
  [319, 471], [308, 480], [284, 487], [260, 496], [248, 504], [244, 515],
  [238, 524], [222, 529], [200, 536], [187, 544], [181, 554], [180, 563],
  [169, 572], [175, 581], [188, 594], [195, 606], [197, 619], [208, 629],
  [229, 640], [250, 652], [258, 661], [262, 674], [270, 684], [286, 689],
  [316, 689], [352, 686], [386, 686], [406, 691], [425, 701], [441, 707],
  [449, 711], [462, 702], [484, 696], [498, 691], [506, 681], [524, 673],
  [546, 668], [564, 672], [576, 663], [582, 654], [598, 648], [614, 638],
  [634, 627], [653, 619], [661, 608], [664, 596], [668, 588], [680, 583],
  [687, 573], [690, 563], [708, 556], [728, 548], [746, 538], [758, 529],
  [765, 517], [779, 506], [786, 492], [800, 479], [819, 469], [824, 454],
  [827, 440], [842, 424], [852, 409], [862, 396], [874, 380], [877, 368],
  [888, 355], [906, 337], [928, 315], [952, 290], [978, 261], [1006, 228],
  [1034, 194], [1058, 166], [1078, 152],
];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function buildSmoothSvgPath(
  points: readonly (readonly [number, number])[],
  tension = 0.45,
): string {
  if (points.length === 0) return '';
  const parts = [`M ${points[0][0]} ${points[0][1]}`];
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = round1(p1[0] + ((p2[0] - p0[0]) * tension) / 3);
    const c1y = round1(p1[1] + ((p2[1] - p0[1]) * tension) / 3);
    const c2x = round1(p2[0] - ((p3[0] - p1[0]) * tension) / 3);
    const c2y = round1(p2[1] - ((p3[1] - p1[1]) * tension) / 3);
    parts.push(`C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`);
  }
  return parts.join(' ');
}

export const FUJI_TRAIL_SVG_PATH = buildSmoothSvgPath(FUJI_TRAIL_WAYPOINTS);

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
