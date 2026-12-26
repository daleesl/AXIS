import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMER_SETTINGS,
  advanceTimerPhase,
  clampMinutes,
  createInitialTimerState,
  formatClockParts,
  getPhaseDurationMs,
  pauseTimer,
  resetTimerPhase,
  startTimer,
  switchTimerPhase,
  tickTimer,
} from '../domain/timer';

describe('timer domain', () => {
  it('creates initial focus state with default 25m / 5m / 15m presets', () => {
    expect(DEFAULT_TIMER_SETTINGS.focusMinutes).toBe(25);
    expect(DEFAULT_TIMER_SETTINGS.shortBreakMinutes).toBe(5);
    expect(DEFAULT_TIMER_SETTINGS.longBreakMinutes).toBe(15);
    expect(DEFAULT_TIMER_SETTINGS.sessionsPerSummit).toBe(4);

    const state = createInitialTimerState(DEFAULT_TIMER_SETTINGS);
    expect(state.phase).toBe('focus');
    expect(state.status).toBe('idle');
    expect(state.remainingMs).toBe(25 * 60 * 1000);
    expect(state.endsAt).toBeNull();
  });

  it('clamps custom durations to valid bounds', () => {
    expect(clampMinutes(0, 1, 180)).toBe(1);
    expect(clampMinutes(999, 1, 180)).toBe(180);
    expect(clampMinutes(45.7, 1, 180)).toBe(46);
    expect(clampMinutes(Number.NaN, 1, 60)).toBe(1);
  });

  it('tracks wall-clock time accurately across a 60s background tab jump', () => {
    const startNow = 1_700_000_000_000;
    const idle = createInitialTimerState(DEFAULT_TIMER_SETTINGS);
    const running = startTimer(idle, startNow);

    expect(running.status).toBe('running');
    expect(running.endsAt).toBe(startNow + 25 * 60 * 1000);

    const afterJump = tickTimer(running, startNow + 60_500);
    expect(afterJump.state.remainingMs).toBe(25 * 60 * 1000 - 60_500);
    expect(afterJump.completed).toBe(false);

    const afterEnd = tickTimer(afterJump.state, startNow + 25 * 60 * 1000 + 200);
    expect(afterEnd.state.remainingMs).toBe(0);
    expect(afterEnd.completed).toBe(true);
  });

  it('preserves remaining time on pause and resumes with a fresh endsAt', () => {
    const t0 = 10_000;
    const running = startTimer(createInitialTimerState(DEFAULT_TIMER_SETTINGS), t0);
    const paused = pauseTimer(running, t0 + 120_000);

    expect(paused.status).toBe('paused');
    expect(paused.endsAt).toBeNull();
    expect(paused.remainingMs).toBe(23 * 60 * 1000);

    const resumed = startTimer(paused, t0 + 500_000);
    expect(resumed.endsAt).toBe(t0 + 500_000 + 23 * 60 * 1000);
  });

  it('transitions Focus -> Short Break -> Long Break at end of cycle and back to Focus', () => {
    const settings = { ...DEFAULT_TIMER_SETTINGS, sessionsPerSummit: 4 as const };
    let state = createInitialTimerState(settings);

    for (let session = 1; session <= 3; session += 1) {
      const afterFocus = advanceTimerPhase(state, settings);
      expect(afterFocus.phase).toBe('shortBreak');
      expect(afterFocus.completedFocusInCycle).toBe(session);
      expect(afterFocus.durationMs).toBe(getPhaseDurationMs('shortBreak', settings));

      state = advanceTimerPhase(afterFocus, settings);
      expect(state.phase).toBe('focus');
    }

    const afterFourth = advanceTimerPhase(state, settings);
    expect(afterFourth.phase).toBe('longBreak');
    expect(afterFourth.completedFocusInCycle).toBe(4);
    expect(afterFourth.durationMs).toBe(15 * 60 * 1000);

    const nextCycle = advanceTimerPhase(afterFourth, settings);
    expect(nextCycle.phase).toBe('focus');
    expect(nextCycle.completedFocusInCycle).toBe(0);
  });

  it('switches phases explicitly and resets cleanly', () => {
    const settings = { ...DEFAULT_TIMER_SETTINGS, focusMinutes: 45 };
    const state = switchTimerPhase(createInitialTimerState(settings), 'longBreak', settings);
    expect(state.phase).toBe('longBreak');
    expect(state.durationMs).toBe(15 * 60 * 1000);

    const running = startTimer(state, 5000);
    const reset = resetTimerPhase(running, settings);
    expect(reset.status).toBe('idle');
    expect(reset.remainingMs).toBe(15 * 60 * 1000);
  });

  it('formats zero-padded clock digits rounded up for active countdowns', () => {
    expect(formatClockParts(0)).toEqual({ minutes: '00', seconds: '00', totalSeconds: 0 });
    expect(formatClockParts(59_100)).toEqual({ minutes: '01', seconds: '00', totalSeconds: 60 });
    expect(formatClockParts(9 * 60 * 1000 + 5_000)).toEqual({
      minutes: '09',
      seconds: '05',
      totalSeconds: 545,
    });
  });
});
