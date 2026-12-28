import { memo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { CloudDrizzle, Disc, Music, Trash2, Upload, Volume2, VolumeX, Wind, X, Youtube } from 'lucide-react';
import type { AmbientChannel, TrackItem } from '../types';

interface AudioDrawerProps {
  open: boolean;
  tracks: TrackItem[];
  activeTrackId: string;
  ambientVolumes: Record<AmbientChannel, number>;
  masterVolume: number;
  musicVolume: number;
  isMuted: boolean;
  uploadError: string | null;
  youtubeUrl: string;
  youtubeNotice: string | null;
  youtubeError: string | null;
  youtubeActive: boolean;
  youtubeContainerRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onMasterVolumeChange: (value: number) => void;
  onMusicVolumeChange: (value: number) => void;
  onToggleMute: () => void;
  onAmbientChange: (channel: AmbientChannel, value: number) => void;
  onSelectTrack: (trackId: string) => void;
  onUploadFile: (file: File) => void;
  onDeleteLocalTrack: (trackId: string) => void;
  onLoadYouTube: (url: string) => void;
  onClearYouTube: () => void;
}

const AMBIENT_META: Array<{ id: AmbientChannel; label: string; icon: typeof CloudDrizzle }> = [
  { id: 'rain', label: 'RAIN', icon: CloudDrizzle },
  { id: 'wind', label: 'MOUNTAIN WIND', icon: Wind },
  { id: 'vinyl', label: 'VINYL CRACKLE', icon: Disc },
  { id: 'brownNoise', label: 'BROWN NOISE', icon: Volume2 },
];

export const AudioDrawer = memo(function AudioDrawer({
  open,
  tracks,
  activeTrackId,
  ambientVolumes,
  masterVolume,
  musicVolume,
  isMuted,
  uploadError,
  youtubeUrl,
  youtubeNotice,
  youtubeError,
  youtubeActive,
  youtubeContainerRef,
  onClose,
  onMasterVolumeChange,
  onMusicVolumeChange,
  onToggleMute,
  onAmbientChange,
  onSelectTrack,
  onUploadFile,
  onDeleteLocalTrack,
  onLoadYouTube,
  onClearYouTube,
}: AudioDrawerProps) {
  const [ytInput, setYtInput] = useState(youtubeUrl);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleYouTubeSubmit = (e: FormEvent) => {
    e.preventDefault();
    onLoadYouTube(ytInput);
  };

  return (
    <div
      className={[
        'fixed inset-0 z-40 transition-opacity duration-200',
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
      ].join(' ')}
      aria-hidden={!open}
    >
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label="Audio mixer and library"
        className={[
          'absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-[var(--line-strong)] bg-[var(--bg)] shadow-2xl transition-transform duration-300',
          open ? 'translate-x-0' : 'translate-x-full',
        ].join(' ')}
      >
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <h2 className="font-display-clock text-sm font-extrabold tracking-[0.18em] text-[var(--ink)]">
            AUDIO &amp; AMBIENCE
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audio drawer"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold tracking-[0.16em] text-[var(--ink-muted)]">
                MASTER &amp; MUSIC
              </h3>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute audio in drawer' : 'Mute audio in drawer'}
                className={[
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] transition-colors',
                  isMuted
                    ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                    : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]',
                ].join(' ')}
              >
                {isMuted ? (
                  <VolumeX className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{isMuted ? 'UNMUTE' : 'MUTE'}</span>
              </button>
            </div>
            <div className="space-y-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-2 font-medium tracking-[0.1em] text-[var(--ink)]">
                    <Volume2 className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                    MASTER OUTPUT
                  </span>
                  <span className="font-dot text-sm text-[var(--ink)]">
                    {isMuted ? 'MUTE' : `${Math.round(masterVolume * 100)}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : masterVolume}
                  onChange={(e) => onMasterVolumeChange(Number(e.target.value))}
                  aria-label="Drawer master volume"
                  className="axis-range w-full"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-2 font-medium tracking-[0.1em] text-[var(--ink)]">
                    <Music className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                    MUSIC / STREAM
                  </span>
                  <span className="font-dot text-sm text-[var(--ink)]">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={musicVolume}
                  onChange={(e) => onMusicVolumeChange(Number(e.target.value))}
                  aria-label="Drawer music and stream volume"
                  className="axis-range w-full"
                />
              </div>
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-[11px] font-semibold tracking-[0.16em] text-[var(--ink-muted)]">
              AMBIENT MIXER
            </h3>
            <div className="space-y-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
              {AMBIENT_META.map(({ id, label, icon: Icon }) => {
                const value = ambientVolumes[id];
                return (
                  <div key={id}>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-2 font-medium tracking-[0.1em] text-[var(--ink)]">
                        <Icon className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                        {label}
                      </span>
                      <span className="font-dot text-sm text-[var(--ink)]">
                        {Math.round(value * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={value}
                      onChange={(e) => onAmbientChange(id, Number(e.target.value))}
                      aria-label={`${label} volume`}
                      className="axis-range w-full"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-[11px] font-semibold tracking-[0.16em] text-[var(--ink-muted)]">
              TRACKS &amp; LOCAL FILES
            </h3>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) onUploadFile(file);
              }}
              className={[
                'mb-3 rounded-xl border border-dashed p-3.5 text-center transition-colors',
                dragActive
                  ? 'border-[var(--ink)] bg-[var(--surface-elevated)]'
                  : 'border-[var(--line-strong)] bg-[var(--surface)]',
              ].join(' ')}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadFile(file);
                  e.target.value = '';
                }}
                className="hidden"
                aria-label="Upload local audio file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--ink)] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-[var(--ink)] hover:bg-[var(--invert-bg)] hover:text-[var(--invert-ink)]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ADD MP3 / WAV</span>
              </button>
              <p className="mt-1.5 text-[10px] text-[var(--ink-subtle)]">
                Saved locally in browser IndexedDB (max 150 MB).
              </p>
              {uploadError && (
                <p role="alert" className="mt-2 text-[11px] font-medium text-[var(--ink)] underline">
                  {uploadError}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              {tracks.map((track) => {
                const selected = track.id === activeTrackId && !youtubeActive;
                return (
                  <div
                    key={track.id}
                    className={[
                      'flex items-center justify-between gap-2 rounded-lg border px-3 py-2',
                      selected
                        ? 'border-[var(--invert-bg)] bg-[var(--invert-bg)] text-[var(--invert-ink)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]',
                    ].join(' ')}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTrack(track.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-xs font-medium">{track.title}</div>
                      <div className="truncate text-[10px] opacity-70">{track.artist}</div>
                    </button>
                    {track.source === 'local' && (
                      <button
                        type="button"
                        onClick={() => onDeleteLocalTrack(track.id)}
                        aria-label={`Remove ${track.title}`}
                        className="p-1 opacity-75 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-[var(--ink-muted)]">
                <Youtube className="h-3.5 w-3.5" aria-hidden="true" />
                YOUTUBE STREAM
              </h3>
              {youtubeActive && (
                <button
                  type="button"
                  onClick={onClearYouTube}
                  className="text-[10px] font-semibold tracking-[0.1em] text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
                >
                  STOP STREAM
                </button>
              )}
            </div>

            <form onSubmit={handleYouTubeSubmit} className="flex gap-2">
              <input
                type="text"
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                aria-label="YouTube URL"
                className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:outline-none"
              />
              <button
                type="submit"
                className="h-9 shrink-0 rounded-lg bg-[var(--invert-bg)] px-3.5 text-[11px] font-semibold tracking-[0.1em] text-[var(--invert-ink)]"
              >
                LOAD
              </button>
            </form>

            {youtubeNotice && (
              <p className="mt-2 text-[11px] text-[var(--ink-muted)]">{youtubeNotice}</p>
            )}
            {youtubeError && (
              <p
                role="alert"
                className="mt-2 rounded-lg border border-[var(--ink)] bg-[var(--surface)] px-3 py-2 text-[11px] text-[var(--ink)]"
              >
                {youtubeError}
              </p>
            )}

            <div
              className={[
                'yt-mono-frame mt-3 aspect-video w-full overflow-hidden rounded-lg border border-[var(--line)] bg-black',
                youtubeActive ? 'block' : 'hidden',
              ].join(' ')}
            >
              <div ref={youtubeContainerRef} className="h-full w-full" />
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
});
