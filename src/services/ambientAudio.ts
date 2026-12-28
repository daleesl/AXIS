import type { AmbientChannel, TrackItem } from '../types';

export const BUILTIN_TRACKS: readonly TrackItem[] = [
  {
    id: 'builtin-deep-lock',
    title: 'DEEP LOCK 01 // 118 BPM',
    artist: 'AXIS SYNTH ENGINE',
    source: 'builtin',
    durationSeconds: 0,
  },
  {
    id: 'builtin-kawaguchiko-drone',
    title: 'KAWAGUCHIKO DRONE 02',
    artist: 'AXIS SYNTH ENGINE',
    source: 'builtin',
    durationSeconds: 0,
  },
];

interface AmbientNodes {
  gain: GainNode;
  stop: () => void;
}

function createNoiseBuffer(ctx: AudioContext, seconds: number, mode: 'white' | 'brown' | 'vinyl'): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  if (mode === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.2;
    }
    return buffer;
  }

  if (mode === 'vinyl') {
    for (let i = 0; i < length; i += 1) {
      const crackle = Math.random() > 0.9975 ? (Math.random() * 2 - 1) * 0.95 : 0;
      const dust = (Math.random() * 2 - 1) * 0.025;
      data[i] = crackle + dust;
    }
    return buffer;
  }

  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 0.8;
  private channels = new Map<AmbientChannel, AmbientNodes>();
  private loopTimer: number | null = null;
  private activeLoopId: string | null = null;
  private loopGain: GainNode | null = null;
  private loopStep = 0;
  private loopVolume = 0.45;
  private loopStoppers: Array<() => void> = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.min(1, Math.max(0, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  private buildChannel(ctx: AudioContext, channel: AmbientChannel): AmbientNodes {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.getOutputNode(ctx));

    if (channel === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 4, 'white');
      src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1450;
      band.Q.value = 0.55;
      const highShelf = ctx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 3800;
      highShelf.gain.value = -6;
      src.connect(band);
      band.connect(highShelf);
      highShelf.connect(gain);
      src.start();
      return { gain, stop: () => src.stop() };
    }

    if (channel === 'wind') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 5, 'brown');
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 380;
      filter.Q.value = 2.4;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.11;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 190;
      lfo.connect(lfoDepth);
      lfoDepth.connect(filter.frequency);
      src.connect(filter);
      filter.connect(gain);
      src.start();
      lfo.start();
      return {
        gain,
        stop: () => {
          src.stop();
          lfo.stop();
        },
      };
    }

    if (channel === 'vinyl') {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 4, 'vinyl');
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 900;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      return { gain, stop: () => src.stop() };
    }

    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 5, 'brown');
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 290;
    src.connect(filter);
    filter.connect(gain);
    src.start();
    return { gain, stop: () => src.stop() };
  }

  setChannelVolume(channel: AmbientChannel, volume: number): void {
    const safeVol = Math.min(1, Math.max(0, volume));
    if (safeVol === 0 && !this.channels.has(channel)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    let node = this.channels.get(channel);
    if (!node) {
      node = this.buildChannel(ctx, channel);
      this.channels.set(channel, node);
    }
    const scaled = channel === 'vinyl' ? safeVol * 0.45 : safeVol * 0.55;
    node.gain.gain.setTargetAtTime(scaled, ctx.currentTime, 0.08);
  }

  startBuiltinLoop(trackId: string): boolean {
    this.stopBuiltinLoop();
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const gain = ctx.createGain();
    gain.gain.value = this.loopVolume;
    gain.connect(this.getOutputNode(ctx));
    this.loopGain = gain;
    this.activeLoopId = trackId;
    this.loopStep = 0;

    if (trackId === 'builtin-kawaguchiko-drone') {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const droneGain = ctx.createGain();
      oscA.type = 'sine';
      oscA.frequency.value = 65.41;
      oscB.type = 'triangle';
      oscB.frequency.value = 98.0;
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      droneGain.gain.value = 0.28;
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(droneGain);
      droneGain.connect(gain);
      oscA.start();
      oscB.start();
      this.loopStoppers.push(() => {
        oscA.stop();
        oscB.stop();
      });
      return true;
    }

    // 118 bpm warm minimal deep-focus pulse (sub kick + muted bass + soft hat)
    const scheduleBeat = () => {
      if (!this.ctx || !this.loopGain) return;
      const now = this.ctx.currentTime;
      const step = this.loopStep % 8;

      if (step % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(118, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        kGain.gain.setValueAtTime(0.32, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        kick.connect(kGain);
        kGain.connect(this.loopGain);
        kick.start(now);
        kick.stop(now + 0.3);
      }

      if (step === 0 || step === 3 || step === 6) {
        const bass = this.ctx.createOscillator();
        const bFilter = this.ctx.createBiquadFilter();
        const bGain = this.ctx.createGain();
        const notes = [55.0, 65.41, 49.0];
        bass.type = 'sawtooth';
        bass.frequency.value = notes[step % notes.length];
        bFilter.type = 'lowpass';
        bFilter.frequency.value = 220;
        bGain.gain.setValueAtTime(0.11, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        bass.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(this.loopGain);
        bass.start(now);
        bass.stop(now + 0.38);
      }

      this.loopStep += 1;
    };

    scheduleBeat();
    this.loopTimer = window.setInterval(scheduleBeat, 254);
    return true;
  }

  stopBuiltinLoop(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    for (const stop of this.loopStoppers) {
      try {
        stop();
      } catch {
        // oscillator may already be stopped
      }
    }
    this.loopStoppers = [];
    if (this.loopGain) {
      this.loopGain.disconnect();
      this.loopGain = null;
    }
    this.activeLoopId = null;
  }

  setLoopVolume(volume: number): void {
    this.loopVolume = Math.min(1, Math.max(0, volume));
    if (this.loopGain && this.ctx) {
      this.loopGain.gain.setTargetAtTime(this.loopVolume, this.ctx.currentTime, 0.05);
    }
  }

  getActiveLoopId(): string | null {
    return this.activeLoopId;
  }

  playPhaseChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [392.0, 523.25];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = now + idx * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(start);
      osc.stop(start + 0.95);
    });
  }

  dispose(): void {
    this.stopBuiltinLoop();
    for (const node of this.channels.values()) {
      try {
        node.stop();
        node.gain.disconnect();
      } catch {
        // ignore double dispose
      }
    }
    this.channels.clear();
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore double dispose
      }
      this.masterGain = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
