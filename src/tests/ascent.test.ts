import { describe, expect, it } from 'vitest';
import {
  FUJI_STATIONS,
  FUJI_TRAIL_SVG_PATH,
  FUJI_TRAIL_WAYPOINTS,
  computeAscentSnapshot,
  createInitialAscentState,
  recordCompletedFocus,
  resetCurrentClimb,
} from '../domain/ascent';

describe('ascent domain', () => {
  it('defines five real Mount Fuji checkpoints from Kawaguchiko to Summit', () => {
    expect(FUJI_STATIONS).toHaveLength(5);
    expect(FUJI_STATIONS[0].elevationMeters).toBe(830);
    expect(FUJI_STATIONS[4].elevationMeters).toBe(3776);
    expect(FUJI_STATIONS[0].progress).toBe(0);
    expect(FUJI_STATIONS[4].progress).toBe(1);
  });

  it('interpolates altitude smoothly during an active focus session', () => {
    const start = computeAscentSnapshot({
      completedFocusInCycle: 0,
      sessionsPerSummit: 4,
      phaseProgress: 0,
      phase: 'focus',
    });
    expect(start.altitudeMeters).toBe(830);
    expect(start.currentStation.id).toBe('kawaguchiko');
    expect(start.progress).toBe(0);

    const midLegOne = computeAscentSnapshot({
      completedFocusInCycle: 0,
      sessionsPerSummit: 4,
      phaseProgress: 0.5,
      phase: 'focus',
    });
    expect(midLegOne.progress).toBeCloseTo(0.125, 3);
    expect(midLegOne.altitudeMeters).toBeGreaterThan(830);
    expect(midLegOne.altitudeMeters).toBeLessThan(2305);
  });

  it('shows resting camp label during breaks', () => {
    const resting = computeAscentSnapshot({
      completedFocusInCycle: 1,
      sessionsPerSummit: 4,
      phaseProgress: 0.4,
      phase: 'shortBreak',
    });
    expect(resting.progress).toBeCloseTo(0.25, 3);
    expect(resting.currentStation.shortName).toBe('5TH STATION');
    expect(resting.statusLabel).toBe('RESTING AT 5TH STATION');
  });

  it('supports customizable sessions per summit and increments total summits', () => {
    let state = createInitialAscentState();
    state = recordCompletedFocus(state, 2);
    expect(state.completedFocusInCycle).toBe(1);
    expect(state.totalSummits).toBe(0);
    expect(state.totalFocusSessions).toBe(1);

    state = recordCompletedFocus(state, 2);
    expect(state.completedFocusInCycle).toBe(2);
    expect(state.totalSummits).toBe(1);
    expect(state.totalFocusSessions).toBe(2);

    const summitSnapshot = computeAscentSnapshot({
      completedFocusInCycle: state.completedFocusInCycle,
      sessionsPerSummit: 2,
      phaseProgress: 0,
      phase: 'longBreak',
    });
    expect(summitSnapshot.isSummit).toBe(true);
    expect(summitSnapshot.altitudeMeters).toBe(3776);
    expect(summitSnapshot.progress).toBe(1);
  });

  it('resets current climb cycle without erasing lifetime summits', () => {
    const climbed = { completedFocusInCycle: 4, totalSummits: 3, totalFocusSessions: 12 };
    expect(resetCurrentClimb(climbed)).toEqual({
      completedFocusInCycle: 0,
      totalSummits: 3,
      totalFocusSessions: 12,
    });
  });

  it('builds a smooth trail path anchored on every station waypoint', () => {
    expect(FUJI_TRAIL_SVG_PATH.startsWith('M 301 382')).toBe(true);
    expect(FUJI_TRAIL_SVG_PATH.endsWith('1078 152')).toBe(true);

    for (const station of FUJI_STATIONS) {
      const onTrail = FUJI_TRAIL_WAYPOINTS.some(
        ([x, y]) => x === station.x && y === station.y,
      );
      expect(onTrail).toBe(true);
    }
  });
});
