import { mapYouTubeErrorCode } from '../domain/youtube';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement | string,
    options: {
      height: string | number;
      width: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState?: {
    PLAYING: number;
    PAUSED: number;
    ENDED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const API_SCRIPT_SRC = 'https://www.youtube.com/iframe_api';
const API_LOAD_TIMEOUT_MS = 10_000;

let apiLoadPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error(mapYouTubeErrorCode('timeout')));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (apiLoadPromise) return apiLoadPromise;

  apiLoadPromise = new Promise<YTGlobal>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      apiLoadPromise = null;
      reject(new Error(mapYouTubeErrorCode('timeout')));
    }, API_LOAD_TIMEOUT_MS);

    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousReady === 'function') previousReady();
      if (settled || !window.YT?.Player) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(window.YT);
    };

    const existing = document.querySelector(`script[src="${API_SCRIPT_SRC}"]`);
    if (!existing) {
      const script = document.createElement('script');
      script.src = API_SCRIPT_SRC;
      script.async = true;
      script.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        apiLoadPromise = null;
        reject(new Error(mapYouTubeErrorCode('timeout')));
      };
      document.head.appendChild(script);
    }
  });

  return apiLoadPromise;
}

export interface YouTubePlayerCallbacks {
  onReady?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
}

export class YouTubePlayerController {
  private player: YTPlayerInstance | null = null;
  private isDisposed = false;

  async mount(
    container: HTMLElement,
    videoId: string,
    startSeconds: number,
    playlistId: string | null,
    callbacks: YouTubePlayerCallbacks,
  ): Promise<void> {
    this.destroy();
    this.isDisposed = false;

    try {
      const YT = await loadYouTubeIframeApi();
      if (this.isDisposed) return;

      const playerVars: Record<string, string | number> = {
        autoplay: 0,
        rel: 0,
        modestbranding: 1,
        start: Math.max(0, Math.floor(startSeconds)),
      };
      if (playlistId) {
        playerVars.listType = 'playlist';
        playerVars.list = playlistId;
      }

      this.player = new YT.Player(container, {
        height: '100%',
        width: '100%',
        videoId,
        playerVars,
        events: {
          onReady: () => callbacks.onReady?.(),
          onStateChange: (event) => {
            if (event.data === 1) callbacks.onPlayingChange?.(true);
            else if (event.data === 2) callbacks.onPlayingChange?.(false);
            else if (event.data === 0) {
              callbacks.onPlayingChange?.(false);
              callbacks.onEnded?.();
            }
          },
          onError: (event) => {
            callbacks.onPlayingChange?.(false);
            callbacks.onError?.(mapYouTubeErrorCode(event.data));
          },
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : mapYouTubeErrorCode('timeout');
      callbacks.onError?.(message);
    }
  }

  play(): void {
    try {
      this.player?.playVideo();
    } catch {
      // player may still be initializing
    }
  }

  pause(): void {
    try {
      this.player?.pauseVideo();
    } catch {
      // player may still be initializing
    }
  }

  seekTo(seconds: number): void {
    try {
      this.player?.seekTo(Math.max(0, seconds), true);
    } catch {
      // ignore if iframe unavailable
    }
  }

  setVolume(volumeUnit: number): void {
    try {
      this.player?.setVolume(Math.round(Math.min(1, Math.max(0, volumeUnit)) * 100));
    } catch {
      // ignore if iframe unavailable
    }
  }

  getTiming(): { current: number; duration: number } {
    try {
      return {
        current: this.player?.getCurrentTime() ?? 0,
        duration: this.player?.getDuration() ?? 0,
      };
    } catch {
      return { current: 0, duration: 0 };
    }
  }

  destroy(): void {
    this.isDisposed = true;
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // iframe may already be unmounted
      }
      this.player = null;
    }
  }
}
