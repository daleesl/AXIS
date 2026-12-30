export type ThemeMode = 'light' | 'dark';

export type MapStyle = 'color' | 'monochrome';

export type ViewMode = 'lock-in' | 'ascent' | 'board';

export type TimerPhase = 'focus' | 'shortBreak' | 'longBreak';

export type TimerStatus = 'idle' | 'running' | 'paused';

export type KanbanColumn = 'todo' | 'doing' | 'done';

export type AmbientChannel = 'rain' | 'wind' | 'vinyl' | 'brownNoise';

export interface TimerSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsPerSummit: 2 | 4 | 6 | 8;
}

export interface TimerState {
  phase: TimerPhase;
  status: TimerStatus;
  durationMs: number;
  remainingMs: number;
  endsAt: number | null;
  completedFocusInCycle: number;
}

export interface FujiStation {
  id: string;
  name: string;
  shortName: string;
  elevationMeters: number;
  progress: number;
  x: number;
  y: number;
  labelOffsetX: number;
  labelOffsetY: number;
  labelAlign: 'start' | 'middle' | 'end';
}

export interface AscentState {
  completedFocusInCycle: number;
  totalSummits: number;
  totalFocusSessions: number;
}

export interface AscentSnapshot {
  progress: number;
  altitudeMeters: number;
  currentStation: FujiStation;
  nextStation: FujiStation | null;
  statusLabel: string;
  completedSessions: number;
  sessionsPerSummit: number;
  isSummit: boolean;
}

export interface KanbanSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface KanbanTask {
  id: string;
  title: string;
  note: string;
  column: KanbanColumn;
  pomodoros: number;
  subtasks: KanbanSubtask[];
  createdAt: number;
  order: number;
}

export interface KanbanState {
  tasksById: Record<string, KanbanTask>;
  activeTaskId: string | null;
}

export interface AppSettings {
  theme: ThemeMode;
  mapStyle: MapStyle;
  autoRevealOnBreak: boolean;
  timer: TimerSettings;
  ambientVolumes: Record<AmbientChannel, number>;
  masterVolume: number;
  musicVolume: number;
  isMuted: boolean;
  lastYouTubeUrl: string;
}

export interface PersistedState {
  version: 1;
  settings: AppSettings;
  intention: string;
  timer: TimerState;
  ascent: AscentState;
  kanban: KanbanState;
}

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  source: 'builtin' | 'local';
  durationSeconds?: number;
  liked?: boolean;
}

export interface ParsedYouTubeLink {
  videoId: string;
  startSeconds: number;
  playlistId: string | null;
  strippedRadioMix: boolean;
  canonicalUrl: string;
}

export type YouTubeParseResult =
  | { ok: true; value: ParsedYouTubeLink }
  | { ok: false; error: string };
