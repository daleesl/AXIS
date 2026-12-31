import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AscentMapView } from './components/AscentMapView';
import { AudioDrawer } from './components/AudioDrawer';
import { ConfirmDialog } from './components/ConfirmDialog';
import { KanbanView } from './components/KanbanView';
import { LockInView } from './components/LockInView';
import { PiPWidget } from './components/PiPWidget';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { computeAscentSnapshot, recordCompletedFocus, resetCurrentClimb } from './domain/ascent';
import {
  addSubtask,
  addTask,
  archiveDoneTasks,
  archiveTask,
  clearArchivedTasks,
  deleteSubtask,
  deleteTask,
  getArchivedTasks,
  moveTask,
  restoreTask,
  toggleSubtask,
  updateSubtask,
  updateTask,
} from './domain/kanban';
import {
  advanceTimerPhase,
  createInitialTimerState,
  formatClockParts,
  getPhaseDurationMs,
  pauseTimer,
  resetTimerPhase,
  startTimer,
  switchTimerPhase,
  tickTimer,
} from './domain/timer';
import { parseYouTubeUrl } from './domain/youtube';
import { AmbientAudioEngine, BUILTIN_TRACKS } from './services/ambientAudio';
import { openDocumentPiP, updateMediaSession } from './services/pipWindow';
import {
  getLocalTrackBlob,
  listLocalTracks,
  loadPersistedState,
  removeLocalTrack,
  saveLocalTrack,
  savePersistedState,
  validateAudioFile,
} from './services/storage';
import { YouTubePlayerController } from './services/youtubePlayer';
import type {
  AmbientChannel,
  AppSettings,
  KanbanColumn,
  PersistedState,
  TimerPhase,
  TimerSettings,
  TrackItem,
  ViewMode,
} from './types';

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());
  const [view, setView] = useState<ViewMode>('lock-in');
  const [audioOpen, setAudioOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const pendingConfirmRef = useRef(pendingConfirm);
  pendingConfirmRef.current = pendingConfirm;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFullscreenNavOpen, setIsFullscreenNavOpen] = useState(false);

  const [localTracks, setLocalTracks] = useState<TrackItem[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string>(BUILTIN_TRACKS[0].id);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [repeat, setRepeat] = useState(true);
  const [shuffle, setShuffle] = useState(false);
  const [trackTime, setTrackTime] = useState(0);
  const [trackDuration, setTrackDuration] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [youtubeActive, setYoutubeActive] = useState(false);
  const [youtubeNotice, setYoutubeNotice] = useState<string | null>(null);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);

  const ambientRef = useRef<AmbientAudioEngine | null>(null);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const youtubeRef = useRef<YouTubePlayerController | null>(null);
  const youtubeContainerRef = useRef<HTMLDivElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);

  if (!ambientRef.current) {
    ambientRef.current = new AmbientAudioEngine();
  }
  if (!youtubeRef.current) {
    youtubeRef.current = new YouTubePlayerController();
  }

  const allTracks = useMemo(() => [...BUILTIN_TRACKS, ...localTracks], [localTracks]);
  const activeTrack = useMemo<TrackItem>(() => {
    if (youtubeActive) {
      return {
        id: 'youtube-stream',
        title: 'YOUTUBE FOCUS STREAM',
        artist: 'EMBEDDED IFRAME',
        source: 'builtin',
      };
    }
    return allTracks.find((t) => t.id === activeTrackId) ?? BUILTIN_TRACKS[0];
  }, [allTracks, activeTrackId, youtubeActive]);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    document.documentElement.setAttribute('data-map-style', state.settings.mapStyle);
    const img = new Image();
    img.src =
      state.settings.mapStyle === 'color'
        ? state.settings.theme === 'dark'
          ? '/maps/fuji-color-dark.webp'
          : '/maps/fuji-color-light.webp'
        : state.settings.theme === 'dark'
          ? '/maps/fuji-dark.png'
          : '/maps/fuji-light.png';
  }, [state.settings.theme, state.settings.mapStyle]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // fullscreen may be blocked in embedded previews
    }
  }, []);

  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const pausedOrIdleRemainingMs =
    state.timer.status === 'running' ? null : state.timer.remainingMs;

  // skip per-tick writes while running and debounce rapid slider drags
  useEffect(() => {
    const id = window.setTimeout(() => {
      savePersistedState(latestStateRef.current);
    }, 150);
    return () => window.clearTimeout(id);
  }, [
    state.settings,
    state.intention,
    state.ascent,
    state.kanban,
    state.timer.phase,
    state.timer.status,
    state.timer.durationMs,
    state.timer.endsAt,
    state.timer.completedFocusInCycle,
    pausedOrIdleRemainingMs,
  ]);

  useEffect(() => {
    const flush = () => savePersistedState(latestStateRef.current);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void listLocalTracks().then((items) => {
      if (active) setLocalTracks(items);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    htmlAudioRef.current = audio;

    const onTime = () => setTrackTime(audio.currentTime);
    const onDuration = () => setTrackDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onEnded = () => {
      setIsMusicPlaying(false);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('durationchange', onDuration);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('durationchange', onDuration);
      audio.removeEventListener('ended', onEnded);
      audio.pause();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      ambientRef.current?.dispose();
      youtubeRef.current?.destroy();
      pipWindowRef.current?.close();
    };
  }, []);

  const effectiveMasterVolume = state.settings.isMuted ? 0 : state.settings.masterVolume;
  const effectiveMusicVolume = effectiveMasterVolume * state.settings.musicVolume;
  const effectiveMusicVolumeRef = useRef(effectiveMusicVolume);
  effectiveMusicVolumeRef.current = effectiveMusicVolume;

  useEffect(() => {
    ambientRef.current?.setMasterVolume(effectiveMasterVolume);
    ambientRef.current?.setLoopVolume(state.settings.musicVolume * 0.65);
    if (htmlAudioRef.current) {
      htmlAudioRef.current.volume = effectiveMusicVolume;
    }
    youtubeRef.current?.setVolume(effectiveMusicVolume);
  }, [effectiveMasterVolume, effectiveMusicVolume, state.settings.musicVolume]);

  useEffect(() => {
    if (!htmlAudioRef.current) return;
    htmlAudioRef.current.loop = repeat;
  }, [repeat]);

  const handlePhaseCompleted = useCallback((prev: PersistedState): PersistedState => {
    const wasFocus = prev.timer.phase === 'focus';
    const nextTimer = advanceTimerPhase(prev.timer, prev.settings.timer);
    const nextAscent = wasFocus
      ? recordCompletedFocus(prev.ascent, prev.settings.timer.sessionsPerSummit)
      : prev.timer.phase === 'longBreak'
        ? resetCurrentClimb(prev.ascent)
        : prev.ascent;

    ambientRef.current?.playPhaseChime();
    if (wasFocus && prev.settings.autoRevealOnBreak) {
      setView('ascent');
    }
    return {
      ...prev,
      timer: { ...nextTimer, completedFocusInCycle: nextAscent.completedFocusInCycle },
      ascent: nextAscent,
    };
  }, []);

  useEffect(() => {
    if (state.timer.status !== 'running') return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setState((prev) => {
        const result = tickTimer(prev.timer, now);
        if (result.completed) {
          return handlePhaseCompleted(prev);
        }
        if (
          Math.ceil(result.state.remainingMs / 1000) ===
          Math.ceil(prev.timer.remainingMs / 1000)
        ) {
          return prev;
        }
        return { ...prev, timer: result.state };
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [state.timer.status, handlePhaseCompleted]);

  useEffect(() => {
    if (!youtubeActive || !isMusicPlaying) return;
    const id = window.setInterval(() => {
      const timing = youtubeRef.current?.getTiming();
      if (timing) {
        setTrackTime((prev) =>
          Math.floor(prev) === Math.floor(timing.current) ? prev : timing.current,
        );
        setTrackDuration((prev) =>
          Math.floor(prev) === Math.floor(timing.duration) ? prev : timing.duration,
        );
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [youtubeActive, isMusicPlaying]);

  const clock = formatClockParts(state.timer.remainingMs);
  const phaseProgress =
    state.timer.durationMs > 0
      ? Math.min(1, Math.max(0, 1 - state.timer.remainingMs / state.timer.durationMs))
      : 0;
  const ascentSnapshot = computeAscentSnapshot({
    completedFocusInCycle: state.ascent.completedFocusInCycle,
    sessionsPerSummit: state.settings.timer.sessionsPerSummit,
    phaseProgress,
    phase: state.timer.phase,
  });
  const openTasksCount = Object.values(state.kanban.tasksById).filter(
    (t) => t.archivedAt === null && t.column !== 'done',
  ).length;

  useEffect(() => {
    document.title =
      state.timer.status === 'running'
        ? `${clock.minutes}:${clock.seconds} · AXIS`
        : 'AXIS — Deep Focus & Ascent';
  }, [clock.minutes, clock.seconds, state.timer.status]);

  const handleToggleTimer = useCallback(() => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      timer:
        prev.timer.status === 'running' ? pauseTimer(prev.timer, now) : startTimer(prev.timer, now),
    }));
  }, []);

  const handleResetTimer = useCallback(() => {
    setState((prev) => ({ ...prev, timer: resetTimerPhase(prev.timer, prev.settings.timer) }));
  }, []);

  const handleResetClimb = useCallback(() => {
    setPendingConfirm({
      title: 'RESET CLIMB',
      message:
        'Reset your current Mt. Fuji trail and timer back to Kawaguchiko? Completed lifetime summits will be kept.',
      confirmLabel: 'RESET',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          ascent: resetCurrentClimb(prev.ascent),
          timer: createInitialTimerState(prev.settings.timer),
        }));
        showToast('Trail reset to Kawaguchiko.');
      },
    });
  }, [showToast]);

  const handleSkipPhase = useCallback(() => {
    setState((prev) => handlePhaseCompleted(prev));
  }, [handlePhaseCompleted]);

  const handleSelectPhase = useCallback((phase: TimerPhase) => {
    setState((prev) => ({
      ...prev,
      timer: switchTimerPhase(prev.timer, phase, prev.settings.timer),
    }));
  }, []);

  const stopStandardAudio = useCallback(() => {
    ambientRef.current?.stopBuiltinLoop();
    htmlAudioRef.current?.pause();
  }, []);

  const playSelectedTrack = useCallback(
    async (trackId: string) => {
      setYoutubeActive(false);
      youtubeRef.current?.pause();
      stopStandardAudio();

      const track = allTracks.find((t) => t.id === trackId) ?? BUILTIN_TRACKS[0];
      setActiveTrackId(track.id);
      setTrackTime(0);
      setTrackDuration(0);

      if (track.source === 'builtin') {
        const started = ambientRef.current?.startBuiltinLoop(track.id) ?? false;
        setIsMusicPlaying(started);
        return;
      }

      const blob = await getLocalTrackBlob(track.id);
      if (!blob || !htmlAudioRef.current) {
        showToast('Could not read local audio file.');
        setIsMusicPlaying(false);
        return;
      }
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      htmlAudioRef.current.src = url;
      try {
        await htmlAudioRef.current.play();
        setIsMusicPlaying(true);
      } catch {
        setIsMusicPlaying(false);
      }
    },
    [allTracks, showToast, stopStandardAudio],
  );

  const handleToggleMusic = useCallback(() => {
    if (youtubeActive) {
      if (isMusicPlaying) {
        youtubeRef.current?.pause();
        setIsMusicPlaying(false);
      } else {
        youtubeRef.current?.play();
        setIsMusicPlaying(true);
      }
      return;
    }

    if (isMusicPlaying) {
      stopStandardAudio();
      setIsMusicPlaying(false);
      return;
    }

    const track = allTracks.find((t) => t.id === activeTrackId) ?? BUILTIN_TRACKS[0];
    if (track.source === 'local' && htmlAudioRef.current?.src) {
      void htmlAudioRef.current.play().then(() => setIsMusicPlaying(true)).catch(() => {});
      return;
    }
    void playSelectedTrack(track.id);
  }, [activeTrackId, allTracks, isMusicPlaying, playSelectedTrack, stopStandardAudio, youtubeActive]);

  const handleStepTrack = useCallback(
    (direction: -1 | 1) => {
      if (allTracks.length === 0) return;
      if (shuffle && allTracks.length > 1) {
        const nextIdx = Math.floor(Math.random() * allTracks.length);
        void playSelectedTrack(allTracks[nextIdx].id);
        return;
      }
      const currentIdx = Math.max(0, allTracks.findIndex((t) => t.id === activeTrackId));
      const nextIdx = (currentIdx + direction + allTracks.length) % allTracks.length;
      void playSelectedTrack(allTracks[nextIdx].id);
    },
    [activeTrackId, allTracks, playSelectedTrack, shuffle],
  );

  const handleSeek = useCallback(
    (seconds: number) => {
      setTrackTime(seconds);
      if (youtubeActive) {
        youtubeRef.current?.seekTo(seconds);
      } else if (htmlAudioRef.current) {
        htmlAudioRef.current.currentTime = seconds;
      }
    },
    [youtubeActive],
  );

  const handleMasterVolumeChange = useCallback((value: number) => {
    const clamped = Math.min(1, Math.max(0, value));
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        masterVolume: clamped,
        isMuted: clamped === 0 ? true : false,
      },
    }));
  }, []);

  const handleMusicVolumeChange = useCallback((value: number) => {
    const clamped = Math.min(1, Math.max(0, value));
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        musicVolume: clamped,
      },
    }));
  }, []);

  const handleToggleMute = useCallback(() => {
    setState((prev) => {
      const nextMuted = !prev.settings.isMuted;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          isMuted: nextMuted,
          masterVolume: !nextMuted && prev.settings.masterVolume === 0 ? 0.8 : prev.settings.masterVolume,
        },
      };
    });
  }, []);

  const handleAmbientChange = useCallback((channel: AmbientChannel, value: number) => {
    ambientRef.current?.setChannelVolume(channel, value);
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ambientVolumes: { ...prev.settings.ambientVolumes, [channel]: value },
      },
    }));
  }, []);

  const handleUploadFile = useCallback(async (file: File) => {
    const validation = validateAudioFile(file);
    if (!validation.ok) {
      setUploadError(validation.error);
      return;
    }
    setUploadError(null);
    try {
      const item = await saveLocalTrack(file);
      setLocalTracks((prev) => [...prev, item]);
      await playSelectedTrack(item.id);
    } catch {
      setUploadError('Failed to save audio file locally.');
    }
  }, [playSelectedTrack]);

  const performDeleteLocalTrack = useCallback(
    async (trackId: string) => {
      try {
        await removeLocalTrack(trackId);
        setLocalTracks((prev) => prev.filter((t) => t.id !== trackId));
        if (activeTrackId === trackId) {
          stopStandardAudio();
          setIsMusicPlaying(false);
          setActiveTrackId(BUILTIN_TRACKS[0].id);
        }
      } catch {
        showToast('Could not remove local track.');
      }
    },
    [activeTrackId, showToast, stopStandardAudio],
  );

  const handleDeleteLocalTrack = useCallback(
    (trackId: string) => {
      const track = localTracks.find((t) => t.id === trackId);
      if (!track) return;
      setPendingConfirm({
        title: 'REMOVE TRACK',
        message: `Permanently remove "${track.title}" from local audio storage?`,
        confirmLabel: 'REMOVE',
        onConfirm: () => {
          void performDeleteLocalTrack(trackId);
        },
      });
    },
    [localTracks, performDeleteLocalTrack],
  );

  const handleLoadYouTube = useCallback(
    (rawUrl: string) => {
      const parsed = parseYouTubeUrl(rawUrl);
      if (!parsed.ok) {
        setYoutubeError(parsed.error);
        setYoutubeNotice(null);
        return;
      }
      setYoutubeError(null);
      setYoutubeNotice(
        parsed.value.strippedRadioMix
          ? `Loaded video at ${parsed.value.startSeconds}s (auto-mix radio param stripped for embed stability).`
          : `Ready at ${parsed.value.startSeconds}s. Press play inside the frame if browser autoplay blocks audio.`,
      );
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, lastYouTubeUrl: rawUrl },
      }));
      stopStandardAudio();
      setYoutubeActive(true);
      setIsMusicPlaying(false);

      window.setTimeout(() => {
        if (!youtubeContainerRef.current) return;
        void youtubeRef.current?.mount(
          youtubeContainerRef.current,
          parsed.value.videoId,
          parsed.value.startSeconds,
          parsed.value.playlistId,
          {
            onReady: () => {
              youtubeRef.current?.setVolume(effectiveMusicVolumeRef.current);
            },
            onPlayingChange: setIsMusicPlaying,
            onError: (msg) => setYoutubeError(msg),
          },
        );
      }, 0);
    },
    [stopStandardAudio],
  );

  const handleClearYouTube = useCallback(() => {
    youtubeRef.current?.destroy();
    setYoutubeActive(false);
    setYoutubeNotice(null);
    setYoutubeError(null);
    setIsMusicPlaying(false);
  }, []);

  const handleOpenPiP = useCallback(async () => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.focus();
      return;
    }
    const result = await openDocumentPiP(state.settings.theme);
    if (!result.ok) {
      showToast(result.reason);
      return;
    }
    pipWindowRef.current = result.pipWindow;
    setPipContainer(result.container);
    result.pipWindow.addEventListener('pagehide', () => {
      pipWindowRef.current = null;
      setPipContainer(null);
    });
  }, [showToast, state.settings.theme]);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setState((prev) => {
      const nextDuration = getPhaseDurationMs(prev.timer.phase, next.timer);
      const keepRemaining = prev.timer.status !== 'idle' && nextDuration === prev.timer.durationMs;
      return {
        ...prev,
        settings: next,
        timer: keepRemaining
          ? prev.timer
          : {
              ...prev.timer,
              status: 'idle',
              durationMs: nextDuration,
              remainingMs: nextDuration,
              endsAt: null,
            },
      };
    });
  }, []);

  const handleUpdateTimerSettings = useCallback((patch: Partial<TimerSettings>) => {
    setState((prev) => {
      const nextTimerSettings = { ...prev.settings.timer, ...patch };
      const nextDuration = getPhaseDurationMs(prev.timer.phase, nextTimerSettings);
      const keepRemaining = prev.timer.status !== 'idle' && nextDuration === prev.timer.durationMs;
      return {
        ...prev,
        settings: { ...prev.settings, timer: nextTimerSettings },
        timer: keepRemaining
          ? prev.timer
          : {
              ...prev.timer,
              status: 'idle',
              durationMs: nextDuration,
              remainingMs: nextDuration,
              endsAt: null,
            },
      };
    });
  }, []);

  const handleAddTask = useCallback((title: string, note: string, subtasks: string[] = []) => {
    setState((prev) => ({
      ...prev,
      kanban: addTask(prev.kanban, { title, note, subtasks }),
    }));
  }, []);

  const handleAddSubtask = useCallback((taskId: string, title: string) => {
    setState((prev) => ({
      ...prev,
      kanban: addSubtask(prev.kanban, taskId, title),
    }));
  }, []);

  const handleToggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setState((prev) => ({
      ...prev,
      kanban: toggleSubtask(prev.kanban, taskId, subtaskId),
    }));
  }, []);

  const handleUpdateTask = useCallback(
    (
      taskId: string,
      patch: {
        title: string;
        note: string;
        subtasks: Array<{ id?: string; title: string; done?: boolean }>;
      },
    ) => {
      setState((prev) => ({
        ...prev,
        kanban: updateTask(prev.kanban, taskId, patch),
      }));
    },
    [],
  );

  const handleUpdateSubtask = useCallback((taskId: string, subtaskId: string, title: string) => {
    setState((prev) => ({
      ...prev,
      kanban: updateSubtask(prev.kanban, taskId, subtaskId, title),
    }));
  }, []);

  const handleDeleteSubtask = useCallback((taskId: string, subtaskId: string) => {
    const task = latestStateRef.current.kanban.tasksById[taskId];
    const subtask = task?.subtasks.find((s) => s.id === subtaskId);
    if (!task || !subtask) return;
    setPendingConfirm({
      title: 'DELETE STEP',
      message: `Delete "${subtask.title}" from "${task.title}"? This cannot be undone.`,
      confirmLabel: 'DELETE',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          kanban: deleteSubtask(prev.kanban, taskId, subtaskId),
        }));
      },
    });
  }, []);

  const handleMoveTask = useCallback((taskId: string, column: KanbanColumn) => {
    setState((prev) => ({
      ...prev,
      kanban: moveTask(prev.kanban, taskId, column),
    }));
  }, []);

  const handleDeleteTask = useCallback((taskId: string) => {
    const task = latestStateRef.current.kanban.tasksById[taskId];
    if (!task) return;
    const stepCount = task.subtasks.length;
    const detail =
      stepCount === 0
        ? `Delete "${task.title}"? This cannot be undone.`
        : `Delete "${task.title}" and its ${stepCount} checklist ${stepCount === 1 ? 'step' : 'steps'}? This cannot be undone.`;
    setPendingConfirm({
      title: 'DELETE TASK',
      message: detail,
      confirmLabel: 'DELETE',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          kanban: deleteTask(prev.kanban, taskId),
        }));
      },
    });
  }, []);

  const handleArchiveTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      kanban: archiveTask(prev.kanban, taskId),
    }));
  }, []);

  const handleArchiveDoneTasks = useCallback(() => {
    setState((prev) => ({
      ...prev,
      kanban: archiveDoneTasks(prev.kanban),
    }));
  }, []);

  const handleRestoreTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      kanban: restoreTask(prev.kanban, taskId),
    }));
  }, []);

  const handleClearArchive = useCallback(() => {
    const count = getArchivedTasks(latestStateRef.current.kanban).length;
    if (count === 0) return;
    setPendingConfirm({
      title: 'CLEAR ARCHIVE',
      message: `Permanently delete all ${count} archived ${count === 1 ? 'task' : 'tasks'}? This cannot be undone.`,
      confirmLabel: 'CLEAR ALL',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          kanban: clearArchivedTasks(prev.kanban),
        }));
      },
    });
  }, []);

  useEffect(() => {
    updateMediaSession({
      title: activeTrack.title,
      artist: activeTrack.artist,
      playing: isMusicPlaying,
      onPlay: handleToggleMusic,
      onPause: handleToggleMusic,
      onPrev: () => handleStepTrack(-1),
      onNext: () => handleStepTrack(1),
    });
  }, [activeTrack, handleStepTrack, handleToggleMusic, isMusicPlaying]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (typing || pendingConfirmRef.current) return;

      if (event.code === 'Space') {
        event.preventDefault();
        handleToggleTimer();
      } else if (event.key === '1') {
        setView('lock-in');
      } else if (event.key === '2') {
        setView('ascent');
      } else if (event.key === '3') {
        setView('board');
      } else if (event.key.toLowerCase() === 'm') {
        handleToggleMute();
      } else if (event.key.toLowerCase() === 't') {
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            theme: prev.settings.theme === 'light' ? 'dark' : 'light',
          },
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleMute, handleToggleTimer]);

  const handleOpenAudio = useCallback(() => setAudioOpen(true), []);
  const handleCloseAudio = useCallback(() => setAudioOpen(false), []);
  const handleOpenSettings = useCallback(() => setSettingsOpen(true), []);
  const handleToggleFullscreenClick = useCallback(() => {
    void handleToggleFullscreen();
  }, [handleToggleFullscreen]);
  const handleOpenPiPClick = useCallback(() => {
    void handleOpenPiP();
  }, [handleOpenPiP]);
  const handleSelectTrack = useCallback(
    (id: string) => {
      void playSelectedTrack(id);
    },
    [playSelectedTrack],
  );
  const handleUploadAudio = useCallback(
    (file: File) => {
      void handleUploadFile(file);
    },
    [handleUploadFile],
  );
  const handleDeleteTrack = useCallback(
    (id: string) => {
      void handleDeleteLocalTrack(id);
    },
    [handleDeleteLocalTrack],
  );

  const anyAmbientActive = Object.values(state.settings.ambientVolumes).some((v) => v > 0);
  const fullscreenNavVisible = isFullscreen && isFullscreenNavOpen;
  const musicProps = {
    track: activeTrack,
    isPlaying: isMusicPlaying,
    isLiked: likedIds.has(activeTrack.id),
    repeat,
    shuffle,
    currentTime: trackTime,
    duration: trackDuration,
    onTogglePlay: handleToggleMusic,
    onPrev: () => handleStepTrack(-1),
    onNext: () => handleStepTrack(1),
    onToggleLike: () =>
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (next.has(activeTrack.id)) next.delete(activeTrack.id);
        else next.add(activeTrack.id);
        return next;
      }),
    onToggleRepeat: () => setRepeat((r) => !r),
    onToggleShuffle: () => setShuffle((s) => !s),
    onSeek: handleSeek,
    onOpenDrawer: () => setAudioOpen(true),
  };

  return (
    <div
      className={`relative flex flex-col bg-[var(--bg)] text-[var(--ink)] ${
        view === 'ascent' && !isFullscreen ? 'h-screen overflow-hidden' : 'min-h-screen'
      }`}
    >
      <TopBar
        view={view}
        isAudioPlaying={isMusicPlaying || anyAmbientActive}
        masterVolume={state.settings.masterVolume}
        musicVolume={state.settings.musicVolume}
        isMuted={state.settings.isMuted}
        isFullscreen={isFullscreen}
        isRevealed={isFullscreenNavOpen}
        onRevealChange={setIsFullscreenNavOpen}
        openTasksCount={openTasksCount}
        onViewChange={setView}
        onMasterVolumeChange={handleMasterVolumeChange}
        onMusicVolumeChange={handleMusicVolumeChange}
        onToggleMute={handleToggleMute}
        onToggleFullscreen={handleToggleFullscreenClick}
        onOpenAudio={handleOpenAudio}
        onOpenSettings={handleOpenSettings}
        onOpenPiP={handleOpenPiPClick}
      />

      {view === 'lock-in' && (
        <LockInView
          phase={state.timer.phase}
          status={state.timer.status}
          isFullscreen={isFullscreen}
          timerSettings={state.settings.timer}
          minutes={clock.minutes}
          seconds={clock.seconds}
          intention={state.intention}
          musicProps={musicProps}
          onStartPause={handleToggleTimer}
          onReset={handleResetTimer}
          onSkip={handleSkipPhase}
          onSelectPhase={handleSelectPhase}
          onUpdateTimerSettings={handleUpdateTimerSettings}
          onIntentionChange={(intention) => setState((prev) => ({ ...prev, intention }))}
        />
      )}

      {view === 'ascent' && (
        <AscentMapView
          theme={state.settings.theme}
          mapStyle={state.settings.mapStyle}
          phase={state.timer.phase}
          status={state.timer.status}
          isFullscreen={isFullscreen}
          navRevealed={fullscreenNavVisible}
          minutes={clock.minutes}
          seconds={clock.seconds}
          ascent={ascentSnapshot}
          musicProps={musicProps}
          onStartPause={handleToggleTimer}
          onSkip={handleSkipPhase}
          onResetTrail={handleResetClimb}
        />
      )}

      {view === 'board' && (
        <KanbanView
          kanban={state.kanban}
          isFullscreen={isFullscreen}
          navRevealed={fullscreenNavVisible}
          onAddTask={handleAddTask}
          onUpdateTask={handleUpdateTask}
          onAddSubtask={handleAddSubtask}
          onUpdateSubtask={handleUpdateSubtask}
          onToggleSubtask={handleToggleSubtask}
          onDeleteSubtask={handleDeleteSubtask}
          onMoveTask={handleMoveTask}
          onDeleteTask={handleDeleteTask}
          onArchiveTask={handleArchiveTask}
          onArchiveDoneTasks={handleArchiveDoneTasks}
          onRestoreTask={handleRestoreTask}
          onClearArchive={handleClearArchive}
        />
      )}

      <AudioDrawer
        open={audioOpen}
        tracks={allTracks}
        activeTrackId={activeTrackId}
        ambientVolumes={state.settings.ambientVolumes}
        masterVolume={state.settings.masterVolume}
        musicVolume={state.settings.musicVolume}
        isMuted={state.settings.isMuted}
        uploadError={uploadError}
        youtubeUrl={state.settings.lastYouTubeUrl}
        youtubeNotice={youtubeNotice}
        youtubeError={youtubeError}
        youtubeActive={youtubeActive}
        youtubeContainerRef={youtubeContainerRef}
        onClose={handleCloseAudio}
        onMasterVolumeChange={handleMasterVolumeChange}
        onMusicVolumeChange={handleMusicVolumeChange}
        onToggleMute={handleToggleMute}
        onAmbientChange={handleAmbientChange}
        onSelectTrack={handleSelectTrack}
        onUploadFile={handleUploadAudio}
        onDeleteLocalTrack={handleDeleteTrack}
        onLoadYouTube={handleLoadYouTube}
        onClearYouTube={handleClearYouTube}
      />

      <SettingsModal
        open={settingsOpen}
        settings={state.settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onResetClimb={handleResetClimb}
      />

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        message={pendingConfirm?.message ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'CONFIRM'}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          const action = pendingConfirm?.onConfirm;
          setPendingConfirm(null);
          action?.();
        }}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 max-w-md -translate-x-1/2 rounded-full border border-[var(--ink)] bg-[var(--invert-bg)] px-4 py-2 text-center text-[11px] font-medium tracking-[0.04em] text-[var(--invert-ink)] shadow-lg"
        >
          {toast}
        </div>
      )}

      {pipContainer &&
        createPortal(
          <PiPWidget
            phase={state.timer.phase}
            minutes={clock.minutes}
            seconds={clock.seconds}
            timerRunning={state.timer.status === 'running'}
            intention={state.intention}
            altitudeMeters={ascentSnapshot.altitudeMeters}
            track={activeTrack}
            isMusicPlaying={isMusicPlaying}
            onToggleTimer={handleToggleTimer}
            onToggleMusic={handleToggleMusic}
            onPrevTrack={() => handleStepTrack(-1)}
            onNextTrack={() => handleStepTrack(1)}
          />,
          pipContainer,
        )}
    </div>
  );
}
