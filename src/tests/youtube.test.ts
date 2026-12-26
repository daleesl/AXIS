import { describe, expect, it } from 'vitest';
import { mapYouTubeErrorCode, parseYouTubeUrl } from '../domain/youtube';

describe('youtube domain', () => {
  it('strips RD auto-mix radio playlists while keeping videoId and startSeconds', () => {
    const result = parseYouTubeUrl(
      'https://www.youtube.com/watch?v=hS41EWTXtkE&list=RDhS41EWTXtkE&start_radio=1&t=3522s',
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.videoId).toBe('hS41EWTXtkE');
      expect(result.value.startSeconds).toBe(3522);
      expect(result.value.playlistId).toBeNull();
      expect(result.value.strippedRadioMix).toBe(true);
    }
  });

  it('supports youtu.be short links with compound time params and embed URLs', () => {
    const short = parseYouTubeUrl('https://youtu.be/hS41EWTXtkE?t=1m30s');
    expect(short.ok).toBe(true);
    if (short.ok) {
      expect(short.value.videoId).toBe('hS41EWTXtkE');
      expect(short.value.startSeconds).toBe(90);
    }

    const embed = parseYouTubeUrl('https://www.youtube.com/embed/hS41EWTXtkE?start=45');
    expect(embed.ok).toBe(true);
    if (embed.ok) {
      expect(embed.value.startSeconds).toBe(45);
    }
  });

  it('keeps standard non-radio playlists', () => {
    const result = parseYouTubeUrl(
      'https://www.youtube.com/watch?v=hS41EWTXtkE&list=PL1234567890abcdef',
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.playlistId).toBe('PL1234567890abcdef');
      expect(result.value.strippedRadioMix).toBe(false);
    }
  });

  it('rejects non-YouTube URLs and malformed links cleanly', () => {
    expect(parseYouTubeUrl('').ok).toBe(false);
    expect(parseYouTubeUrl('not a url').ok).toBe(false);
    expect(parseYouTubeUrl('https://vimeo.com/123456').ok).toBe(false);
    expect(parseYouTubeUrl('https://www.youtube.com/watch?v=short').ok).toBe(false);
  });

  it('maps every YouTube error code and timeout to clear guidance', () => {
    expect(mapYouTubeErrorCode(2)).toMatch(/invalid/i);
    expect(mapYouTubeErrorCode(5)).toMatch(/playback/i);
    expect(mapYouTubeErrorCode(100)).toMatch(/unavailable|removed/i);
    expect(mapYouTubeErrorCode(101)).toMatch(/embed/i);
    expect(mapYouTubeErrorCode(150)).toMatch(/embed/i);
    expect(mapYouTubeErrorCode('timeout')).toMatch(/timed out/i);
  });
});
