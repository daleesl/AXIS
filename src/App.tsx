import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AscentMapView } from './components/AscentMapView';
import { AudioDrawer } from './components/AudioDrawer';
import { KanbanView } from './components/KanbanView';
import { LockInView } from './components/LockInView';
import { PiPWidget } from './components/PiPWidget';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { computeAscentSnapshot, recordCompletedFocus, resetCurrentClimb } from './domain/ascent';
import {
  addTask,
  deleteTask,
  getActiveTask,
  incrementActiveTaskPomodoro,
  lockInTask,
  moveTask,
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
  }, [state.settings.theme]);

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

  useEffect(() => {
    savePersistedState(state);
  }, [state]);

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
    const nextKanban = wasFocus ? incrementActiveTaskPomodoro(prev.kanban) : prev.kanban;

    ambientRef.current?.playPhaseChime();
    if (wasFocus && prev.settings.autoRevealOnBreak) {
      setView('ascent');
    }
    return {
      ...prev,
      timer: { ...nextTimer, completedFocusInCycle: nextAscent.completedFocusInCycle },
      ascent: nextAscent,
      kanban: nextKanban,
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
        setTrackTime(timing.current);
        setTrackDuration(timing.duration);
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
  const activeTask = getActiveTask(state.kanban);
  const openTasksCount = Object.values(state.kanban.tasksById).filter((t) => t.column !== 'done').length;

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
    setState((prev) => ({
      ...prev,
      ascent: resetCurrentClimb(prev.ascent),
      timer: createInitialTimerState(prev.settings.timer),
    }));
    showToast('Trail reset to Kawaguchiko.');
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

  const handleDeleteLocalTrack = useCallback(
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

  const handleAddTask = useCallback((title: string, note: string) => {
    setState((prev) => ({
      ...prev,
      kanban: addTask(prev.kanban, { title, note }),
    }));
  }, []);

  const handleMoveTask = useCallback((taskId: string, column: KanbanColumn) => {
    setState((prev) => ({
      ...prev,
      kanban: moveTask(prev.kanban, taskId, column),
    }));
  }, []);

  const handleDeleteTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      kanban: deleteTask(prev.kanban, taskId),
    }));
  }, []);

  const handleLockInTask = useCallback((taskId: string) => {
    setState((prev) => ({
      ...prev,
      kanban: lockInTask(prev.kanban, taskId),
    }));
    setView('lock-in');
  }, []);

  const handleCompleteActiveTask = useCallback(() => {
    if (!activeTask) return;
    setState((prev) => ({
      ...prev,
      kanban: {
        ...moveTask(prev.kanban, activeTask.id, 'done'),
        activeTaskId: null,
      },
    }));
  }, [activeTask]);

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
      if (typing) return;

      if (event.code === 'Space') {
        event.preventDefault();
        handleToggleTimer();
      } else if (event.key === '1') {
        setView('lock-in');
      } else if (event.key === '2') {
        setView('ascent');
      } else if (event.key === '3') {
        setView('board');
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
  }, [handleToggleTimer]);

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
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <TopBar
        view={view}
        isAudioPlaying={isMusicPlaying || anyAmbientActive}
        isFullscreen={isFullscreen}
        isRevealed={isFullscreenNavOpen}
        onRevealChange={setIsFullscreenNavOpen}
        openTasksCount={openTasksCount}
        onViewChange={setView}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onOpenAudio={() => setAudioOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenPiP={() => void handleOpenPiP()}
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
          activeTask={activeTask}
          musicProps={musicProps}
          onStartPause={handleToggleTimer}
          onReset={handleResetTimer}
          onSkip={handleSkipPhase}
          onSelectPhase={handleSelectPhase}
          onUpdateTimerSettings={handleUpdateTimerSettings}
          onIntentionChange={(intention) => setState((prev) => ({ ...prev, intention }))}
          onCompleteActiveTask={handleCompleteActiveTask}
          onOpenBoard={() => setView('board')}
        />
      )}

      {view === 'ascent' && (
        <AscentMapView
          theme={state.settings.theme}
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
          onMoveTask={handleMoveTask}
          onDeleteTask={handleDeleteTask}
          onLockInTask={handleLockInTask}
        />
      )}

      <AudioDrawer
        open={audioOpen}
        tracks={allTracks}
        activeTrackId={activeTrackId}
        ambientVolumes={state.settings.ambientVolumes}
        uploadError={uploadError}
        youtubeUrl={state.settings.lastYouTubeUrl}
        youtubeNotice={youtubeNotice}
        youtubeError={youtubeError}
        youtubeActive={youtubeActive}
        youtubeContainerRef={youtubeContainerRef}
        onClose={() => setAudioOpen(false)}
        onAmbientChange={handleAmbientChange}
        onSelectTrack={(id) => void playSelectedTrack(id)}
        onUploadFile={(file) => void handleUploadFile(file)}
        onDeleteLocalTrack={(id) => void handleDeleteLocalTrack(id)}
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
            intention={activeTask ? activeTask.title : state.intention}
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
