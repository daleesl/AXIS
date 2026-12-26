import type { TimerPhase, TimerSettings, TimerState } from '../types';

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsPerSummit: 4,
};

export function clampMinutes(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function getPhaseDurationMs(phase: TimerPhase, settings: TimerSettings): number {
  if (phase === 'shortBreak') return clampMinutes(settings.shortBreakMinutes, 1, 60) * 60_000;
  if (phase === 'longBreak') return clampMinutes(settings.longBreakMinutes, 1, 60) * 60_000;
  return clampMinutes(settings.focusMinutes, 1, 180) * 60_000;
}

export function createInitialTimerState(settings: TimerSettings = DEFAULT_TIMER_SETTINGS): TimerState {
  const durationMs = getPhaseDurationMs('focus', settings);
  return {
    phase: 'focus',
    status: 'idle',
    durationMs,
    remainingMs: durationMs,
    endsAt: null,
    completedFocusInCycle: 0,
  };
}

export function startTimer(state: TimerState, nowMs: number): TimerState {
  if (state.status === 'running') return state;
  const remaining = Math.max(0, state.remainingMs);
  return {
    ...state,
    status: 'running',
    remainingMs: remaining,
    endsAt: nowMs + remaining,
  };
}

export function pauseTimer(state: TimerState, nowMs: number): TimerState {
  if (state.status !== 'running' || state.endsAt === null) return state;
  return {
    ...state,
    status: 'paused',
    remainingMs: Math.max(0, state.endsAt - nowMs),
    endsAt: null,
  };
}

// compute remaining from wall-clock endsAt so sleeping tabs cannot drift
export function tickTimer(
  state: TimerState,
  nowMs: number,
): { state: TimerState; completed: boolean } {
  if (state.status !== 'running' || state.endsAt === null) {
    return { state, completed: false };
  }
  const remainingMs = Math.max(0, state.endsAt - nowMs);
  if (remainingMs === 0) {
    return {
      state: { ...state, status: 'idle', remainingMs: 0, endsAt: null },
      completed: true,
    };
  }
  return { state: { ...state, remainingMs }, completed: false };
}

export function advanceTimerPhase(state: TimerState, settings: TimerSettings): TimerState {
  if (state.phase === 'focus') {
    const completedFocusInCycle = state.completedFocusInCycle + 1;
    const nextPhase: TimerPhase =
      completedFocusInCycle >= settings.sessionsPerSummit ? 'longBreak' : 'shortBreak';
    const durationMs = getPhaseDurationMs(nextPhase, settings);
    return {
      phase: nextPhase,
      status: 'idle',
      durationMs,
      remainingMs: durationMs,
      endsAt: null,
      completedFocusInCycle,
    };
  }

  const nextCompleted = state.phase === 'longBreak' ? 0 : state.completedFocusInCycle;
  const durationMs = getPhaseDurationMs('focus', settings);
  return {
    phase: 'focus',
    status: 'idle',
    durationMs,
    remainingMs: durationMs,
    endsAt: null,
    completedFocusInCycle: nextCompleted,
  };
}

export function switchTimerPhase(
  state: TimerState,
  phase: TimerPhase,
  settings: TimerSettings,
): TimerState {
  const durationMs = getPhaseDurationMs(phase, settings);
  return {
    ...state,
    phase,
    status: 'idle',
    durationMs,
    remainingMs: durationMs,
    endsAt: null,
  };
}

export function resetTimerPhase(state: TimerState, settings: TimerSettings): TimerState {
  const durationMs = getPhaseDurationMs(state.phase, settings);
  return {
    ...state,
    status: 'idle',
    durationMs,
    remainingMs: durationMs,
    endsAt: null,
  };
}

export function formatClockParts(remainingMs: number): {
  minutes: string;
  seconds: string;
  totalSeconds: number;
} {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return {
    minutes: String(mins).padStart(2, '0'),
    seconds: String(secs).padStart(2, '0'),
    totalSeconds,
  };
}
