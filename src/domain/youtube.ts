import type { YouTubeParseResult } from '../types';

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function parseStartSeconds(raw: string | null): number {
  if (!raw) return 0;
  const trimmed = raw.trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);

  let total = 0;
  const hours = trimmed.match(/(\d+)h/);
  const minutes = trimmed.match(/(\d+)m/);
  const seconds = trimmed.match(/(\d+)s/);
  if (hours) total += Number(hours[1]) * 3600;
  if (minutes) total += Number(minutes[1]) * 60;
  if (seconds) total += Number(seconds[1]);
  return Number.isFinite(total) ? total : 0;
}

export function parseYouTubeUrl(input: string): YouTubeParseResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a YouTube video link first.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return { ok: false, error: 'That link does not look like a valid URL.' };
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const isYouTubeHost =
    host === 'youtu.be' || host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com';

  if (!isYouTubeHost) {
    return { ok: false, error: 'Only YouTube links are supported here.' };
  }

  let videoId = '';
  if (host === 'youtu.be') {
    videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
  } else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) {
    videoId = parsed.pathname.split('/').filter(Boolean)[1] ?? '';
  } else {
    videoId = parsed.searchParams.get('v') ?? '';
  }

  if (!VIDEO_ID_PATTERN.test(videoId)) {
    return { ok: false, error: 'Could not find a valid 11-character YouTube video ID.' };
  }

  const rawList = parsed.searchParams.get('list');
  // strip RD* auto-mix radio playlists because iframe embeds reject them
  const strippedRadioMix = Boolean(rawList && rawList.startsWith('RD'));
  const playlistId = rawList && !strippedRadioMix ? rawList : null;

  const startSeconds = parseStartSeconds(
    parsed.searchParams.get('t') ?? parsed.searchParams.get('start'),
  );

  const canonicalUrl = startSeconds > 0
    ? `https://www.youtube.com/watch?v=${videoId}&t=${startSeconds}s`
    : `https://www.youtube.com/watch?v=${videoId}`;

  return {
    ok: true,
    value: {
      videoId,
      startSeconds,
      playlistId,
      strippedRadioMix,
      canonicalUrl,
    },
  };
}

export function mapYouTubeErrorCode(code: number | 'timeout'): string {
  if (code === 'timeout') {
    return 'YouTube player timed out loading. Check your connection or play ambient/local tracks instead.';
  }
  switch (code) {
    case 2:
      return 'Invalid YouTube video ID. Check the link and try again.';
    case 5:
      return 'YouTube HTML5 playback error occurred. Try reloading or use a local audio file.';
    case 100:
      return 'This video is unavailable, private, or removed.';
    case 101:
    case 150:
      return 'The video owner disabled external embeds. Try another link or drop a local MP3.';
    default:
      return 'YouTube could not play this video. Ambient and local audio remain active.';
  }
}
