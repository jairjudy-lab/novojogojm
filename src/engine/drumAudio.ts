import type {DrumPieceId, MusicStyle, SoundPresetId} from '../types/domain';

interface SoundPresetProfile {
  kickPitch: number;
  kickDecay: number;
  snareTone: number;
  snareSnap: number;
  tomPitchScale: number;
  cymbalBrightness: number;
  cymbalDecayScale: number;
  roomDrive: number;
}

const PRESET_PROFILES: Record<SoundPresetId, SoundPresetProfile> = {
  'rock-studio': {
    kickPitch: 125,
    kickDecay: 0.38,
    snareTone: 185,
    snareSnap: 0.24,
    tomPitchScale: 1.0,
    cymbalBrightness: 4600,
    cymbalDecayScale: 1.0,
    roomDrive: 0.14,
  },
  'vintage-60s': {
    kickPitch: 110,
    kickDecay: 0.44,
    snareTone: 165,
    snareSnap: 0.28,
    tomPitchScale: 0.92,
    cymbalBrightness: 3400,
    cymbalDecayScale: 0.92,
    roomDrive: 0.08,
  },
  'metal-arena': {
    kickPitch: 155,
    kickDecay: 0.28,
    snareTone: 215,
    snareSnap: 0.21,
    tomPitchScale: 1.08,
    cymbalBrightness: 5600,
    cymbalDecayScale: 1.12,
    roomDrive: 0.24,
  },
  'jazz-bossa': {
    kickPitch: 132,
    kickDecay: 0.25,
    snareTone: 205,
    snareSnap: 0.18,
    tomPitchScale: 1.18,
    cymbalBrightness: 4100,
    cymbalDecayScale: 1.25,
    roomDrive: 0.04,
  },
};

class DrumAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private customBuffers: Partial<Record<DrumPieceId, AudioBuffer>> = {};
  private preset: SoundPresetId = 'rock-studio';
  private masterVolume = 0.85;
  private pieceVolumes: Partial<Record<DrumPieceId, number>> = {};

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx({latencyHint: 'interactive'});
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.0);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return ctx.state === 'running';
  }

  public getCurrentTime(): number {
    const ctx = this.ensureContext();
    return ctx ? ctx.currentTime : performance.now() / 1000;
  }

  public isAvailable(): boolean {
    return typeof window !== 'undefined' && Boolean(window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext);
  }

  public setPreset(preset: SoundPresetId) {
    this.preset = preset;
  }

  public setMasterVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.01);
    }
  }

  public setPieceVolume(piece: DrumPieceId, vol: number) {
    this.pieceVolumes[piece] = Math.max(0, Math.min(1.2, vol));
  }

  public async loadCustomSample(piece: DrumPieceId, sourceUrlOrDataUrl: string): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !sourceUrlOrDataUrl) return false;
    try {
      const res = await fetch(sourceUrlOrDataUrl);
      if (!res.ok) return false;
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      this.customBuffers[piece] = decoded;
      return true;
    } catch {
      return false;
    }
  }

  public clearCustomSample(piece: DrumPieceId) {
    delete this.customBuffers[piece];
  }

  public hasCustomSample(piece: DrumPieceId): boolean {
    return Boolean(this.customBuffers[piece]);
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public trigger(piece: DrumPieceId, velocity = 0.88, atTime?: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    const now = atTime ?? ctx.currentTime;
    const pieceVol = this.pieceVolumes[piece] ?? 0.9;
    const gainAmount = Math.max(0.05, Math.min(1.25, velocity * pieceVol));

    const custom = this.customBuffers[piece];
    if (custom) {
      const src = ctx.createBufferSource();
      src.buffer = custom;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainAmount, now);
      src.connect(g);
      g.connect(this.compressor);
      src.start(now);
      return;
    }

    const p = PRESET_PROFILES[this.preset];
    switch (piece) {
      case 'kick':
      case 'doubleKick':
        this.synthKick(ctx, now, gainAmount, piece === 'doubleKick' ? p.kickPitch * 1.06 : p.kickPitch, p.kickDecay);
        break;
      case 'snare':
        this.synthSnare(ctx, now, gainAmount, p.snareTone, p.snareSnap);
        break;
      case 'tom1':
        this.synthTom(ctx, now, gainAmount, 195 * p.tomPitchScale, 108 * p.tomPitchScale, 0.28);
        break;
      case 'tom2':
        this.synthTom(ctx, now, gainAmount, 150 * p.tomPitchScale, 82 * p.tomPitchScale, 0.34);
        break;
      case 'floorTom':
        this.synthTom(ctx, now, gainAmount, 112 * p.tomPitchScale, 58 * p.tomPitchScale, 0.45);
        break;
      case 'floorTom2':
        this.synthTom(ctx, now, gainAmount, 94 * p.tomPitchScale, 48 * p.tomPitchScale, 0.52);
        break;
      case 'hihat':
        this.synthCymbal(ctx, now, gainAmount * 0.68, p.cymbalBrightness * 1.45, 0.09, 'hihat');
        break;
      case 'crash':
        this.synthCymbal(ctx, now, gainAmount * 0.78, p.cymbalBrightness, 1.35 * p.cymbalDecayScale, 'crash');
        break;
      case 'crash2':
        this.synthCymbal(ctx, now, gainAmount * 0.75, p.cymbalBrightness * 1.12, 1.15 * p.cymbalDecayScale, 'crash');
        break;
      case 'ride':
        this.synthCymbal(ctx, now, gainAmount * 0.72, p.cymbalBrightness * 0.9, 1.6 * p.cymbalDecayScale, 'ride');
        break;
      case 'splash':
        this.synthCymbal(ctx, now, gainAmount * 0.7, p.cymbalBrightness * 1.35, 0.52 * p.cymbalDecayScale, 'crash');
        break;
      case 'china':
        this.synthCymbal(ctx, now, gainAmount * 0.78, p.cymbalBrightness * 0.75, 0.92 * p.cymbalDecayScale, 'china');
        break;
    }
  }

  public playMetronomeClick(accent = false, atTime?: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = atTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    g.gain.setValueAtTime(accent ? 0.32 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playBackingBassNote(style: MusicStyle, stepIndex: number, atTime: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const scales: Record<MusicStyle, number[]> = {
      Rock: [82.41, 82.41, 98.0, 110.0, 82.41, 123.47, 110.0, 98.0],
      Metal: [73.42, 73.42, 77.78, 73.42, 87.31, 73.42, 82.41, 65.41],
      Blues: [82.41, 103.83, 110.0, 123.47, 110.0, 103.83, 98.0, 82.41],
      Jazz: [87.31, 110.0, 130.81, 116.54, 98.0, 123.47, 146.83, 130.81],
      Funk: [82.41, 164.81, 98.0, 110.0, 82.41, 146.83, 110.0, 98.0],
      Samba: [98.0, 146.83, 110.0, 146.83, 123.47, 146.83, 110.0, 98.0],
      Pop: [110.0, 110.0, 87.31, 98.0, 130.81, 130.81, 98.0, 110.0],
    };
    const freq = scales[style][stepIndex % scales[style].length];
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = style === 'Metal' || style === 'Rock' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, atTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(style === 'Metal' ? 460 : 340, atTime);
    g.gain.setValueAtTime(0.16, atTime);
    g.gain.exponentialRampToValueAtTime(0.001, atTime + 0.24);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.compressor);
    osc.start(atTime);
    osc.stop(atTime + 0.25);
  }

  private synthKick(ctx: AudioContext, now: number, vol: number, startHz: number, decay: number) {
    const osc = ctx.createOscillator();
    const clickOsc = ctx.createOscillator();
    const g = ctx.createGain();
    const clickG = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.085);
    osc.frequency.exponentialRampToValueAtTime(30, now + decay);

    g.gain.setValueAtTime(1.0 * vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + decay);

    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1900, now);
    clickOsc.frequency.exponentialRampToValueAtTime(280, now + 0.018);
    clickG.gain.setValueAtTime(0.32 * vol, now);
    clickG.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

    osc.connect(g);
    clickOsc.connect(clickG);
    g.connect(this.compressor!);
    clickG.connect(this.compressor!);

    osc.start(now);
    osc.stop(now + decay + 0.02);
    clickOsc.start(now);
    clickOsc.stop(now + 0.03);
  }

  private synthSnare(ctx: AudioContext, now: number, vol: number, toneHz: number, snapDecay: number) {
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'highpass';
      bandpass.frequency.setValueAtTime(1100, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.75 * vol, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + snapDecay);
      noise.connect(bandpass);
      bandpass.connect(ng);
      ng.connect(this.compressor!);
      noise.start(now);
      noise.stop(now + snapDecay + 0.02);
    }

    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(toneHz, now);
    body.frequency.exponentialRampToValueAtTime(toneHz * 0.58, now + 0.09);
    bg.gain.setValueAtTime(0.62 * vol, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    body.connect(bg);
    bg.connect(this.compressor!);
    body.start(now);
    body.stop(now + 0.16);
  }

  private synthTom(ctx: AudioContext, now: number, vol: number, startHz: number, endHz: number, decay: number) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + decay * 0.65);
    g.gain.setValueAtTime(0.85 * vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + decay);
    osc.connect(g);
    g.connect(this.compressor!);
    osc.start(now);
    osc.stop(now + decay + 0.02);

    if (this.noiseBuffer) {
      const attack = ctx.createBufferSource();
      attack.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(startHz * 4, now);
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(0.18 * vol, now);
      ag.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      attack.connect(bp);
      bp.connect(ag);
      ag.connect(this.compressor!);
      attack.start(now);
      attack.stop(now + 0.035);
    }
  }

  private synthCymbal(
    ctx: AudioContext,
    now: number,
    vol: number,
    cutoffHz: number,
    decay: number,
    kind: 'hihat' | 'crash' | 'ride' | 'china',
  ) {
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = kind === 'china' ? 'bandpass' : 'highpass';
      hp.frequency.setValueAtTime(cutoffHz, now);
      if (kind === 'china') hp.Q.setValueAtTime(1.4, now);

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.55 * vol, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + decay);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(this.compressor!);
      noise.start(now);
      noise.stop(now + decay + 0.03);
    }

    const ratios = kind === 'ride' ? [340, 512, 845, 1180] : [295, 421, 613, 878];
    for (const f of ratios) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f * (kind === 'hihat' ? 1.55 : 1), now);
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.setValueAtTime(cutoffHz * 0.85, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime((kind === 'ride' ? 0.05 : 0.035) * vol, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + Math.min(decay, kind === 'ride' ? 1.4 : 0.45));
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.compressor!);
      osc.start(now);
      osc.stop(now + Math.min(decay, 1.45) + 0.02);
    }
  }
}

export const drumAudio = new DrumAudioEngine();
