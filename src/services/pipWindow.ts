import type { ThemeMode } from '../types';

interface DocumentPiP {
  requestWindow: (options: { width: number; height: number }) => Promise<Window>;
}

export type OpenPiPResult =
  | { ok: true; pipWindow: Window; container: HTMLElement }
  | { ok: false; reason: string };

export function isDocumentPiPSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'documentPictureInPicture' in window;
}

export async function openDocumentPiP(theme: ThemeMode): Promise<OpenPiPResult> {
  if (!isDocumentPiPSupported()) {
    return {
      ok: false,
      reason: 'Floating mini-window requires Chrome or Edge (Document PiP API). Use the in-app widget instead.',
    };
  }

  try {
    const pipApi = (window as unknown as { documentPictureInPicture: DocumentPiP })
      .documentPictureInPicture;
    const pipWindow = await pipApi.requestWindow({ width: 370, height: 196 });
    const pipDoc = pipWindow.document;
    pipDoc.documentElement.setAttribute('data-theme', theme);
    pipDoc.title = 'AXIS — Mini Focus';

    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = Array.from(sheet.cssRules)
          .map((rule) => rule.cssText)
          .join('\n');
        const style = pipDoc.createElement('style');
        style.textContent = rules;
        pipDoc.head.appendChild(style);
      } catch {
        if (sheet.href) {
          const link = pipDoc.createElement('link');
          link.rel = 'stylesheet';
          link.href = sheet.href;
          pipDoc.head.appendChild(link);
        }
      }
    }

    pipDoc.body.style.margin = '0';
    pipDoc.body.style.padding = '12px';
    pipDoc.body.style.background = theme === 'dark' ? '#0b0b0b' : '#ecebe6';
    pipDoc.body.style.color = theme === 'dark' ? '#f4f4f0' : '#0d0d0d';

    const container = pipDoc.createElement('div');
    pipDoc.body.appendChild(container);
    return { ok: true, pipWindow, container };
  } catch {
    return {
      ok: false,
      reason: 'Could not open floating mini-window. Check browser pop-up permissions.',
    };
  }
}

export function updateMediaSession(input: {
  title: string;
  artist: string;
  playing: boolean;
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
}): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    if (typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: input.title,
        artist: input.artist,
        album: 'AXIS',
      });
    }
    navigator.mediaSession.playbackState = input.playing ? 'playing' : 'paused';
    navigator.mediaSession.setActionHandler('play', input.onPlay);
    navigator.mediaSession.setActionHandler('pause', input.onPause);
    navigator.mediaSession.setActionHandler('previoustrack', input.onPrev);
    navigator.mediaSession.setActionHandler('nexttrack', input.onNext);
  } catch {
    // browsers vary in supported media session handlers
  }
}
