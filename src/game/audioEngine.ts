export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private muted = false;
  private volume = 0.75;
  private sfxEnabled = true;
  private unlocked = false;

  private getEffectiveGain(): number {
    if (this.muted) return 0;
    return Math.max(0, Math.min(1, this.volume)) * 0.6;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.getEffectiveGain();
      this.masterGain.connect(this.ctx.destination);

      // Eerie sub-bass room drone
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.0;
      this.droneGain.connect(this.masterGain);

      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc1.type = 'sawtooth';
      this.droneOsc1.frequency.value = 46;

      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = 'triangle';
      this.droneOsc2.frequency.value = 47.4;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;

      this.droneOsc1.connect(filter);
      this.droneOsc2.connect(filter);
      filter.connect(this.droneGain);

      this.droneOsc1.start();
      this.droneOsc2.start();
      this.unlocked = true;
    } catch {
      // Ignore audio errors in headless environments
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveGain(), this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveGain(), this.ctx.currentTime, 0.04);
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public setAmbientActive(active: boolean): void {
    if (!this.droneGain || !this.ctx) return;
    this.droneGain.gain.setTargetAtTime(active ? 0.14 : 0.0, this.ctx.currentTime, 0.25);
  }

  private canPlaySfx(): boolean {
    return Boolean(this.ctx && this.masterGain && !this.muted && this.sfxEnabled);
  }

  public playUiClick(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playFootstep(crouching: boolean): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = crouching ? 85 : 115;
    osc.frequency.setValueAtTime(baseFreq + (Math.random() - 0.5) * 18, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);

    gain.gain.setValueAtTime(crouching ? 0.04 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playGrannyStep(distance: number): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain || distance > 19) return;
    const atten = Math.max(0.02, 1 - distance / 19);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(68 + Math.random() * 10, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.14);

    gain.gain.setValueAtTime(0.28 * atten * atten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playGrandpaStep(distance: number): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain || distance > 19) return;
    const atten = Math.max(0.02, 1 - distance / 19);
    const now = this.ctx.currentTime;

    // Heavy boot thump
    const bootOsc = this.ctx.createOscillator();
    const bootGain = this.ctx.createGain();
    bootOsc.type = 'triangle';
    bootOsc.frequency.setValueAtTime(52 + Math.random() * 6, now);
    bootOsc.frequency.exponentialRampToValueAtTime(24, now + 0.18);
    bootGain.gain.setValueAtTime(0.32 * atten * atten, now);
    bootGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    bootOsc.connect(bootGain);
    bootGain.connect(this.masterGain);
    bootOsc.start(now);
    bootOsc.stop(now + 0.21);

    // Distinct wooden cane tap slightly offset
    const caneOsc = this.ctx.createOscillator();
    const caneGain = this.ctx.createGain();
    caneOsc.type = 'sine';
    caneOsc.frequency.setValueAtTime(290 + Math.random() * 25, now + 0.06);
    caneOsc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
    caneGain.gain.setValueAtTime(0.14 * atten * atten, now + 0.06);
    caneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    caneOsc.connect(caneGain);
    caneGain.connect(this.masterGain);
    caneOsc.start(now + 0.06);
    caneOsc.stop(now + 0.14);
  }

  public playElderAlert(who: 'granny' | 'grandpa'): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (who === 'granny') {
      // Sharp eerie shriek
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(590, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.36);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 620;
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      // Grandpa low brassy growl
      [86, 129].forEach((freq) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * 0.78, now + 0.42);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.46);
      });
    }
  }

  public playClockChime(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [220, 329.6, 440].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.5);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.55);
    });
  }

  public playPepperStun(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Glass shatter + pepper hiss burst
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
    const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.42);
    const gain = this.ctx.createGain();
    gain.gain.value = 0.28;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);

    // Coughing stun groan
    const osc = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.42);
    g2.gain.setValueAtTime(0.16, now + 0.08);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g2);
    g2.connect(this.masterGain);
    osc.start(now + 0.08);
    osc.stop(now + 0.47);
  }

  public playHeartbeat(intensity: number): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain || intensity <= 0.05) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.16;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 58 : 48, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.12);
      gain.gain.setValueAtTime(0.26 * intensity, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.15);
    }
  }

  public playInteract(
    event: 'pickup' | 'drawer' | 'smash' | 'unlock' | 'escape' | 'hide' | 'locked',
  ): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (event === 'pickup') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(690, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
      return;
    }

    if (event === 'drawer' || event === 'hide') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.linearRampToValueAtTime(115, now + 0.24);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 380;
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(f);
      f.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.27);
      return;
    }

    if (event === 'smash') {
      const bufferSize = this.ctx.sampleRate * 0.28;
      const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 650;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.35;
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
      return;
    }

    if (event === 'unlock') {
      [520, 740].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.18, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.14);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.15);
      });
      return;
    }

    if (event === 'locked') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.setValueAtTime(105, now + 0.06);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }

    if (event === 'escape') {
      [261.6, 329.6, 392.0, 523.25].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        gain.gain.setValueAtTime(0.18, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.45);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.48);
      });
    }
  }

  public playScareSting(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [110, 116.5, 233.1, 311.1];
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.92, now + 0.65);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.75);
    });
  }

  public dispose(): void {
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
