import { beforeEach, describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
  validateAudioFile,
} from '../services/storage';

describe('storage service', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns default bone-white light state when storage is empty', () => {
    const state = loadPersistedState();
    expect(state.settings.theme).toBe('light');
    expect(state.settings.autoRevealOnBreak).toBe(true);
    expect(state.settings.timer.shortBreakMinutes).toBe(5);
    expect(state.settings.timer.longBreakMinutes).toBe(15);
  });

  it('round-trips valid persisted state cleanly', () => {
    const state = createDefaultPersistedState();
    state.settings.theme = 'dark';
    state.settings.timer.focusMinutes = 50;
    state.ascent.totalSummits = 3;
    state.intention = 'SHIP AXIS';

    savePersistedState(state);
    const loaded = loadPersistedState();
    expect(loaded.settings.theme).toBe('dark');
    expect(loaded.settings.timer.focusMinutes).toBe(50);
    expect(loaded.ascent.totalSummits).toBe(3);
    expect(loaded.intention).toBe('SHIP AXIS');
  });

  it('recovers safely from corrupt JSON and invalid field ranges', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not valid json!!!');
    expect(loadPersistedState().settings.theme).toBe('light');

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        settings: {
          theme: 'purple',
          timer: { focusMinutes: 9999, shortBreakMinutes: -5, sessionsPerSummit: 7 },
        },
        ascent: { totalSummits: -2 },
        kanban: 'broken',
      }),
    );
    const recovered = loadPersistedState();
    expect(recovered.settings.theme).toBe('light');
    expect(recovered.settings.timer.focusMinutes).toBe(180);
    expect(recovered.settings.timer.shortBreakMinutes).toBe(1);
    expect(recovered.settings.timer.sessionsPerSummit).toBe(4);
    expect(recovered.ascent.totalSummits).toBe(0);
    expect(recovered.kanban.tasksById).toEqual({});
  });

  it('validates uploaded audio files and rejects unsupported or oversized files', () => {
    const valid = new File(['audio'], 'focus.mp3', { type: 'audio/mpeg' });
    expect(validateAudioFile(valid).ok).toBe(true);

    const validByExt = new File(['audio'], 'loop.m4a', { type: '' });
    expect(validateAudioFile(validByExt).ok).toBe(true);

    const invalid = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    expect(validateAudioFile(invalid).ok).toBe(false);

    const oversized = { name: 'huge.wav', type: 'audio/wav', size: 160 * 1024 * 1024 } as File;
    expect(validateAudioFile(oversized).ok).toBe(false);
  });
});
