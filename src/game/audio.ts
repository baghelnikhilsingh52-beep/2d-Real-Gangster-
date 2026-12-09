import { RADIO_STATIONS } from './worldData';

export interface MusicPlayerState {
  playing: boolean;
  stationIndex: number;
  volume: number; // 0..1
  muted: boolean;
  customTracks: { id: string; name: string; url: string }[];
  activeCustomTrackId: string | null;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private musicVolume = 0.45;
  private radioPlaying = false;
  private stationIndex = 0;
  private stepTimer: number | null = null;
  private stepIdx = 0;
  private htmlAudio: HTMLAudioElement | null = null;
  private customTracks: { id: string; name: string; url: string }[] = [];
  private activeCustomTrackId: string | null = null;
  private lastEngineTick = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.7, this.ctx.currentTime, 0.03);
    }
    if (this.htmlAudio) {
      this.htmlAudio.muted = mute;
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public getMusicState(): MusicPlayerState {
    return {
      playing: this.radioPlaying,
      stationIndex: this.stationIndex,
      volume: this.musicVolume,
      muted: this.muted,
      customTracks: [...this.customTracks],
      activeCustomTrackId: this.activeCustomTrackId,
    };
  }

  public setMusicVolume(v: number) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.03);
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = this.musicVolume;
    }
  }

  public addCustomTrack(name: string, url: string) {
    const id = `track_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.customTracks.push({ id, name, url });
    this.playCustomTrack(id);
  }

  public playCustomTrack(id: string) {
    const track = this.customTracks.find((t) => t.id === id);
    if (!track) return;
    this.stopSynthRadioLoop();
    this.activeCustomTrackId = id;
    this.radioPlaying = true;
    if (!this.htmlAudio) {
      this.htmlAudio = new Audio();
      this.htmlAudio.loop = true;
    }
    this.htmlAudio.src = track.url;
    this.htmlAudio.volume = this.musicVolume;
    this.htmlAudio.muted = this.muted;
    this.htmlAudio.play().catch(() => {});
  }

  public playStation(index: number) {
    this.stationIndex = ((index % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    this.activeCustomTrackId = null;
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
    this.radioPlaying = true;
    this.startSynthRadioLoop();
  }

  public toggleRadio(): boolean {
    if (this.radioPlaying) {
      this.pauseRadio();
    } else if (this.activeCustomTrackId) {
      this.playCustomTrack(this.activeCustomTrackId);
    } else {
      this.playStation(this.stationIndex);
    }
    return this.radioPlaying;
  }

  public pauseRadio() {
    this.radioPlaying = false;
    this.stopSynthRadioLoop();
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
  }

  public nextStation() {
    if (this.activeCustomTrackId && this.customTracks.length > 0) {
      const idx = this.customTracks.findIndex((t) => t.id === this.activeCustomTrackId);
      const next = this.customTracks[(idx + 1) % this.customTracks.length];
      this.playCustomTrack(next.id);
      return;
    }
    this.playStation(this.stationIndex + 1);
  }

  public prevStation() {
    if (this.activeCustomTrackId && this.customTracks.length > 0) {
      const idx = this.customTracks.findIndex((t) => t.id === this.activeCustomTrackId);
      const prev = this.customTracks[(idx - 1 + this.customTracks.length) % this.customTracks.length];
      this.playCustomTrack(prev.id);
      return;
    }
    this.playStation(this.stationIndex - 1);
  }

  private stopSynthRadioLoop() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private startSynthRadioLoop() {
    this.stopSynthRadioLoop();
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    const station = RADIO_STATIONS[this.stationIndex];
    const stepMs = Math.round((60 / station.bpm / 2) * 1000);

    this.stepTimer = window.setInterval(() => {
      if (!this.radioPlaying || this.muted || !this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const st = RADIO_STATIONS[this.stationIndex];
      const patternIdx = this.stepIdx % 8;

      // Soft percussive tabla/kick pulse
      if (patternIdx === 0 || patternIdx === 4 || (st.bpm > 110 && patternIdx === 6)) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(patternIdx === 0 ? 115 : 155, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.14);
      }

      // Plucked Indian synth / raga melody
      if (patternIdx % 2 === 0 || patternIdx === 3 || patternIdx === 7) {
        const note = st.scale[(this.stepIdx * 3 + patternIdx) % st.scale.length];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = this.stationIndex === 2 ? 'triangle' : 'sawtooth';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1100, now);

        osc.frequency.setValueAtTime(note, now);
        g.gain.setValueAtTime(0.075, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.3);
      }

      // Warm bass drone on beat 0
      if (patternIdx === 0) {
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(st.bassFreq, now);
        bg.gain.setValueAtTime(0.11, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        bass.connect(bg);
        bg.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 0.48);
      }

      this.stepIdx++;
    }, stepMs);
  }

  public playSfx(
    kind:
      | 'footstep'
      | 'jump'
      | 'land'
      | 'horn'
      | 'cash'
      | 'interact'
      | 'door'
      | 'crash'
      | 'siren'
      | 'thunder'
      | 'shutter'
      | 'splash'
      | 'rocket'
      | 'punch'
      | 'kick'
      | 'pistol'
      | 'rifle'
      | 'shotgun'
      | 'sniper'
      | 'plasma'
      | 'explosion'
      | 'reload'
      | 'smoke'
      | 'narmada_siren'
      | 'narmada_blast',
    weight = 1
  ) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    if (kind === 'punch' || kind === 'kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((kind === 'kick' ? 165 : 220) * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      g.gain.setValueAtTime(0.22 * weight, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (kind === 'pistol' || kind === 'rifle' || kind === 'shotgun' || kind === 'sniper') {
      const dur = kind === 'shotgun' ? 0.24 : kind === 'sniper' ? 0.3 : 0.12;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(
        (kind === 'sniper' ? 520 : kind === 'shotgun' ? 210 : kind === 'rifle' ? 380 : 440) * pitchJitter,
        now
      );
      osc.frequency.exponentialRampToValueAtTime(48, now + dur);
      g.gain.setValueAtTime((kind === 'shotgun' || kind === 'sniper' ? 0.26 : 0.18) * weight, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.03);
      return;
    }

    if (kind === 'plasma') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.18);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.21);
      return;
    }

    if (kind === 'reload' || kind === 'smoke') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = kind === 'smoke' ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(kind === 'smoke' ? 420 : 320, now);
      osc.frequency.linearRampToValueAtTime(kind === 'smoke' ? 180 : 620, now + 0.16);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
      return;
    }

    if (kind === 'explosion' || kind === 'narmada_blast') {
      const isMega = kind === 'narmada_blast';
      const dur = isMega ? 1.8 : 0.55;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isMega ? 110 : 145, now);
      osc.frequency.exponentialRampToValueAtTime(18, now + dur);
      g.gain.setValueAtTime(Math.min(0.45, (isMega ? 0.42 : 0.28) * weight), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.08);
      return;
    }

    if (kind === 'narmada_siren') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.linearRampToValueAtTime(760, now + 0.45);
      osc.frequency.linearRampToValueAtTime(320, now + 0.9);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.98);
      return;
    }

    if (kind === 'splash') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
      g.gain.setValueAtTime(0.14 * weight, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.26);
      return;
    }

    if (kind === 'rocket') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.28);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }

    if (kind === 'footstep' || kind === 'land') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((kind === 'land' ? 110 : 140) * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.06);
      g.gain.setValueAtTime(kind === 'land' ? 0.18 : 0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
      return;
    }

    if (kind === 'jump') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190 * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(380 * pitchJitter, now + 0.12);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (kind === 'horn') {
      // Classic Indian dual-tone vehicle horn ("peep-peep")
      [440, 554].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.1, now);
        g.gain.setValueAtTime(0.001, now + 0.12);
        g.gain.setValueAtTime(0.1, now + 0.17);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.36);
      });
      return;
    }

    if (kind === 'cash' || kind === 'interact') {
      const notes = kind === 'cash' ? [523.25, 659.25, 783.99] : [440, 587.33];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.06);
        g.gain.setValueAtTime(0.14, now + idx * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.17);
      });
      return;
    }

    if (kind === 'door' || kind === 'shutter') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(kind === 'shutter' ? 920 : 180, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'shutter' ? 280 : 90, now + 0.07);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
      return;
    }

    if (kind === 'crash' || kind === 'thunder') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(kind === 'thunder' ? 75 : 130, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + (kind === 'thunder' ? 0.8 : 0.24));
      g.gain.setValueAtTime(Math.min(0.32, 0.22 * weight), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'thunder' ? 0.85 : 0.26));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + (kind === 'thunder' ? 0.88 : 0.28));
      return;
    }

    if (kind === 'siren') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.linearRampToValueAtTime(880, now + 0.22);
      osc.frequency.linearRampToValueAtTime(620, now + 0.44);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    }
  }

  public pulseEngine(speedRatio: number, isAir = false) {
    if (this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastEngineTick < (isAir ? 95 : 130)) return;
    this.lastEngineTick = nowMs;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isAir ? 'triangle' : 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isAir ? 520 + speedRatio * 380 : 320 + speedRatio * 420;
    osc.frequency.setValueAtTime(isAir ? 42 + speedRatio * 75 : 58 + speedRatio * 95, now);
    g.gain.setValueAtTime(isAir ? 0.065 : 0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}

export const soundEngine = new SoundEngine();
