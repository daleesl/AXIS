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
    expect(state.settings.mapStyle).toBe('color');
    expect(state.settings.autoRevealOnBreak).toBe(true);
    expect(state.settings.timer.shortBreakMinutes).toBe(5);
    expect(state.settings.timer.longBreakMinutes).toBe(15);
    expect(state.settings.masterVolume).toBe(0.8);
    expect(state.settings.musicVolume).toBe(0.7);
    expect(state.settings.isMuted).toBe(false);
  });

  it('round-trips valid persisted state cleanly', () => {
    const state = createDefaultPersistedState();
    state.settings.theme = 'dark';
    state.settings.mapStyle = 'monochrome';
    state.settings.timer.focusMinutes = 50;
    state.settings.masterVolume = 0.45;
    state.settings.musicVolume = 0.6;
    state.settings.isMuted = true;
    state.ascent.totalSummits = 3;
    state.intention = 'SHIP AXIS';

    savePersistedState(state);
    const loaded = loadPersistedState();
    expect(loaded.settings.theme).toBe('dark');
    expect(loaded.settings.mapStyle).toBe('monochrome');
    expect(loaded.settings.timer.focusMinutes).toBe(50);
    expect(loaded.settings.masterVolume).toBe(0.45);
    expect(loaded.settings.musicVolume).toBe(0.6);
    expect(loaded.settings.isMuted).toBe(true);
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
          mapStyle: 'neon',
          masterVolume: 5,
          musicVolume: -3,
          isMuted: 'yes',
          timer: { focusMinutes: 9999, shortBreakMinutes: -5, sessionsPerSummit: 7 },
        },
        ascent: { totalSummits: -2 },
        kanban: 'broken',
      }),
    );
    const recovered = loadPersistedState();
    expect(recovered.settings.theme).toBe('light');
    expect(recovered.settings.mapStyle).toBe('color');
    expect(recovered.settings.masterVolume).toBe(1);
    expect(recovered.settings.musicVolume).toBe(0);
    expect(recovered.settings.isMuted).toBe(false);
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

  it('round-trips tasks with subtasks cleanly', () => {
    const state = createDefaultPersistedState();
    state.kanban.tasksById['t-1'] = {
      id: 't-1',
      title: 'Tingi',
      note: '',
      column: 'doing',
      subtasks: [
        { id: 's-1', title: 'Receipt scanner', done: true },
        { id: 's-2', title: 'Debt tab', done: false },
      ],
      createdAt: 100,
      order: 0,
      archivedAt: 1700000000000,
    };

    savePersistedState(state);
    const loaded = loadPersistedState();
    expect(loaded.kanban.tasksById['t-1'].subtasks).toEqual([
      { id: 's-1', title: 'Receipt scanner', done: true },
      { id: 's-2', title: 'Debt tab', done: false },
    ]);
    expect(loaded.kanban.tasksById['t-1'].archivedAt).toBe(1700000000000);
  });

  it('defaults legacy tasks without subtasks to [] and sanitizes malformed subtask entries', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        kanban: {
          tasksById: {
            legacy: {
              id: 'legacy',
              title: 'Legacy task',
              note: '',
              column: 'todo',
              pomodoros: 3,
              createdAt: 10,
              order: 0,
            },
            corrupt: {
              id: 'corrupt',
              title: 'Corrupt subtasks',
              note: '',
              column: 'doing',
              pomodoros: 0,
              subtasks: 'not-an-array',
              archivedAt: 'bad',
              createdAt: 20,
              order: 0,
            },
            mixed: {
              id: 'mixed',
              title: 'Mixed entries',
              note: '',
              column: 'todo',
              pomodoros: 0,
              subtasks: [
                null,
                { id: 'bad-title', title: '   ', done: false },
                { id: 'non-string', title: 123, done: true },
                { id: 'ok-1', title: '  Keep me  ', done: 'yes' },
                { title: 'Missing id', done: true },
              ],
              archivedAt: Number.NaN,
              createdAt: 30,
              order: 1,
            },
          },
          activeTaskId: 'legacy',
        },
      }),
    );

    const loaded = loadPersistedState();
    expect(loaded.kanban.tasksById.legacy.subtasks).toEqual([]);
    expect(loaded.kanban.tasksById.legacy.archivedAt).toBeNull();
    expect('pomodoros' in loaded.kanban.tasksById.legacy).toBe(false);
    expect('activeTaskId' in loaded.kanban).toBe(false);
    expect(loaded.kanban.tasksById.corrupt.subtasks).toEqual([]);
    expect(loaded.kanban.tasksById.corrupt.archivedAt).toBeNull();
    expect(loaded.kanban.tasksById.mixed.archivedAt).toBeNull();
    expect(loaded.kanban.tasksById.mixed.subtasks).toHaveLength(2);
    expect(loaded.kanban.tasksById.mixed.subtasks[0]).toEqual({
      id: 'ok-1',
      title: 'Keep me',
      done: false,
    });
    expect(loaded.kanban.tasksById.mixed.subtasks[1].title).toBe('Missing id');
    expect(loaded.kanban.tasksById.mixed.subtasks[1].done).toBe(true);
    expect(typeof loaded.kanban.tasksById.mixed.subtasks[1].id).toBe('string');
    expect(loaded.kanban.tasksById.mixed.subtasks[1].id.length).toBeGreaterThan(0);
  });
});
