import { createInitialAscentState } from '../domain/ascent';
import { createInitialKanbanState } from '../domain/kanban';
import {
  DEFAULT_TIMER_SETTINGS,
  clampMinutes,
  createInitialTimerState,
  getPhaseDurationMs,
} from '../domain/timer';
import type {
  AmbientChannel,
  AppSettings,
  KanbanColumn,
  KanbanSubtask,
  KanbanTask,
  PersistedState,
  TimerPhase,
  TimerSettings,
  TrackItem,
} from '../types';

export const STORAGE_KEY = 'axis.state.v1';
const AUDIO_DB_NAME = 'axis-audio-db';
const AUDIO_STORE_NAME = 'tracks';
const MAX_AUDIO_BYTES = 150 * 1024 * 1024;
const ALLOWED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.flac', '.webm', '.aac'];
const VALID_SUMMIT_SESSIONS = new Set([2, 4, 6, 8]);
const VALID_PHASES = new Set<TimerPhase>(['focus', 'shortBreak', 'longBreak']);
const VALID_COLUMNS = new Set<KanbanColumn>(['todo', 'doing', 'done']);

export const DEFAULT_AMBIENT_VOLUMES: Record<AmbientChannel, number> = {
  rain: 0,
  wind: 0,
  vinyl: 0,
  brownNoise: 0,
};
export const DEFAULT_MASTER_VOLUME = 0.8;
export const DEFAULT_MUSIC_VOLUME = 0.7;

export function createDefaultPersistedState(): PersistedState {
  const settings: AppSettings = {
    theme: 'light',
    mapStyle: 'color',
    autoRevealOnBreak: true,
    timer: { ...DEFAULT_TIMER_SETTINGS },
    ambientVolumes: { ...DEFAULT_AMBIENT_VOLUMES },
    masterVolume: DEFAULT_MASTER_VOLUME,
    musicVolume: DEFAULT_MUSIC_VOLUME,
    isMuted: false,
    lastYouTubeUrl: '',
  };
  return {
    version: 1,
    settings,
    intention: '',
    timer: createInitialTimerState(settings.timer),
    ascent: createInitialAscentState(),
    kanban: createInitialKanbanState(),
  };
}

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function sanitizeTimerSettings(raw: unknown): TimerSettings {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const sessionsRaw = Number(obj.sessionsPerSummit);
  return {
    focusMinutes: clampMinutes(
      typeof obj.focusMinutes === 'number' ? obj.focusMinutes : DEFAULT_TIMER_SETTINGS.focusMinutes,
      1,
      180,
    ),
    shortBreakMinutes: clampMinutes(
      typeof obj.shortBreakMinutes === 'number'
        ? obj.shortBreakMinutes
        : DEFAULT_TIMER_SETTINGS.shortBreakMinutes,
      1,
      60,
    ),
    longBreakMinutes: clampMinutes(
      typeof obj.longBreakMinutes === 'number'
        ? obj.longBreakMinutes
        : DEFAULT_TIMER_SETTINGS.longBreakMinutes,
      1,
      60,
    ),
    sessionsPerSummit: (VALID_SUMMIT_SESSIONS.has(sessionsRaw)
      ? sessionsRaw
      : DEFAULT_TIMER_SETTINGS.sessionsPerSummit) as 2 | 4 | 6 | 8,
  };
}

function sanitizeSubtasks(raw: unknown): KanbanSubtask[] {
  if (!Array.isArray(raw)) return [];
  const result: KanbanSubtask[] = [];
  raw.forEach((entry, idx) => {
    if (typeof entry !== 'object' || entry === null) return;
    const candidate = entry as Record<string, unknown>;
    if (typeof candidate.title !== 'string') return;
    const title = candidate.title.trim();
    if (!title) return;
    const id =
      typeof candidate.id === 'string' && candidate.id.trim()
        ? candidate.id
        : `sub-legacy-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    result.push({ id, title, done: candidate.done === true });
  });
  return result;
}

function sanitizeKanbanTasks(raw: unknown): Record<string, KanbanTask> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const result: Record<string, KanbanTask> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue;
    const candidate = value as Record<string, unknown>;
    if (typeof candidate.title !== 'string' || !candidate.title.trim()) continue;
    const column = VALID_COLUMNS.has(candidate.column as KanbanColumn)
      ? (candidate.column as KanbanColumn)
      : 'todo';
    result[key] = {
      id: typeof candidate.id === 'string' ? candidate.id : key,
      title: candidate.title,
      note: typeof candidate.note === 'string' ? candidate.note : '',
      column,
      pomodoros:
        typeof candidate.pomodoros === 'number' && candidate.pomodoros >= 0
          ? Math.floor(candidate.pomodoros)
          : 0,
      subtasks: sanitizeSubtasks(candidate.subtasks),
      createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : Date.now(),
      order: typeof candidate.order === 'number' ? candidate.order : 0,
    };
  }
  return result;
}

export function loadPersistedState(): PersistedState {
  const defaults = createDefaultPersistedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed !== 'object' || parsed === null) return defaults;

    const rawSettings =
      typeof parsed.settings === 'object' && parsed.settings !== null
        ? (parsed.settings as Record<string, unknown>)
        : {};
    const timerSettings = sanitizeTimerSettings(rawSettings.timer);
    const rawAmbient =
      typeof rawSettings.ambientVolumes === 'object' && rawSettings.ambientVolumes !== null
        ? (rawSettings.ambientVolumes as Record<string, unknown>)
        : {};

    const settings: AppSettings = {
      theme: rawSettings.theme === 'dark' ? 'dark' : 'light',
      mapStyle: rawSettings.mapStyle === 'monochrome' ? 'monochrome' : 'color',
      autoRevealOnBreak:
        typeof rawSettings.autoRevealOnBreak === 'boolean' ? rawSettings.autoRevealOnBreak : true,
      timer: timerSettings,
      ambientVolumes: {
        rain: clampUnit(rawAmbient.rain, 0),
        wind: clampUnit(rawAmbient.wind, 0),
        vinyl: clampUnit(rawAmbient.vinyl, 0),
        brownNoise: clampUnit(rawAmbient.brownNoise, 0),
      },
      masterVolume: clampUnit(rawSettings.masterVolume, DEFAULT_MASTER_VOLUME),
      musicVolume: clampUnit(rawSettings.musicVolume, DEFAULT_MUSIC_VOLUME),
      isMuted: typeof rawSettings.isMuted === 'boolean' ? rawSettings.isMuted : false,
      lastYouTubeUrl: typeof rawSettings.lastYouTubeUrl === 'string' ? rawSettings.lastYouTubeUrl : '',
    };

    const rawAscent =
      typeof parsed.ascent === 'object' && parsed.ascent !== null
        ? (parsed.ascent as Record<string, unknown>)
        : {};
    const totalSummits =
      typeof rawAscent.totalSummits === 'number' && rawAscent.totalSummits >= 0
        ? Math.floor(rawAscent.totalSummits)
        : 0;
    const totalFocusSessions =
      typeof rawAscent.totalFocusSessions === 'number' && rawAscent.totalFocusSessions >= 0
        ? Math.floor(rawAscent.totalFocusSessions)
        : 0;
    const completedFocusInCycle =
      typeof rawAscent.completedFocusInCycle === 'number' && rawAscent.completedFocusInCycle >= 0
        ? Math.min(timerSettings.sessionsPerSummit, Math.floor(rawAscent.completedFocusInCycle))
        : 0;

    const rawKanban =
      typeof parsed.kanban === 'object' && parsed.kanban !== null
        ? (parsed.kanban as Record<string, unknown>)
        : {};
    const tasksById = sanitizeKanbanTasks(rawKanban.tasksById);
    const activeTaskId =
      typeof rawKanban.activeTaskId === 'string' && tasksById[rawKanban.activeTaskId]
        ? rawKanban.activeTaskId
        : null;

    const rawTimer =
      typeof parsed.timer === 'object' && parsed.timer !== null
        ? (parsed.timer as Record<string, unknown>)
        : {};
    const phase: TimerPhase = VALID_PHASES.has(rawTimer.phase as TimerPhase)
      ? (rawTimer.phase as TimerPhase)
      : 'focus';
    const durationMs = getPhaseDurationMs(phase, timerSettings);
    const remainingMs =
      typeof rawTimer.remainingMs === 'number' && Number.isFinite(rawTimer.remainingMs)
        ? Math.min(durationMs, Math.max(0, rawTimer.remainingMs))
        : durationMs;

    return {
      version: 1,
      settings,
      intention: typeof parsed.intention === 'string' ? parsed.intention : '',
      timer: {
        phase,
        status: rawTimer.status === 'running' || rawTimer.status === 'paused' ? rawTimer.status : 'idle',
        durationMs,
        remainingMs,
        endsAt: typeof rawTimer.endsAt === 'number' ? rawTimer.endsAt : null,
        completedFocusInCycle,
      },
      ascent: {
        completedFocusInCycle,
        totalSummits,
        totalFocusSessions,
      },
      kanban: { tasksById, activeTaskId },
    };
  } catch {
    return defaults;
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage may be unavailable or full in private browsing
  }
}

export function validateAudioFile(file: File): { ok: true } | { ok: false; error: string } {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAudioMime = file.type.startsWith('audio/');

  if (!hasAudioMime && !hasAllowedExtension) {
    return { ok: false, error: 'Upload an audio file (.mp3, .wav, .m4a, .ogg, .flac).' };
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return { ok: false, error: 'Audio file must be 150 MB or smaller.' };
  }
  return { ok: true };
}

interface StoredLocalTrack {
  id: string;
  title: string;
  artist: string;
  blob: Blob;
  addedAt: number;
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(AUDIO_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open local audio storage.'));
  });
}

export async function saveLocalTrack(file: File): Promise<TrackItem> {
  const db = await openAudioDb();
  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Local Track';
  const record: StoredLocalTrack = {
    id,
    title: cleanTitle,
    artist: 'LOCAL FILE',
    blob: file,
    addedAt: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    tx.objectStore(AUDIO_STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save track locally.'));
  });
  db.close();

  return { id, title: record.title, artist: record.artist, source: 'local' };
}

export async function listLocalTracks(): Promise<TrackItem[]> {
  try {
    const db = await openAudioDb();
    const rows = await new Promise<StoredLocalTrack[]>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const request = tx.objectStore(AUDIO_STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result as StoredLocalTrack[]) ?? []);
      request.onerror = () => reject(request.error ?? new Error('Failed to read local tracks.'));
    });
    db.close();
    return rows
      .sort((a, b) => a.addedAt - b.addedAt)
      .map((row) => ({ id: row.id, title: row.title, artist: row.artist, source: 'local' as const }));
  } catch {
    return [];
  }
}

export async function getLocalTrackBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openAudioDb();
    const row = await new Promise<StoredLocalTrack | undefined>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const request = tx.objectStore(AUDIO_STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result as StoredLocalTrack | undefined);
      request.onerror = () => reject(request.error ?? new Error('Failed to load audio blob.'));
    });
    db.close();
    return row?.blob ?? null;
  } catch {
    return null;
  }
}

export async function removeLocalTrack(id: string): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    tx.objectStore(AUDIO_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete local track.'));
  });
  db.close();
}
