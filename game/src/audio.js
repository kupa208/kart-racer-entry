// WebAudio sound for Lantern Kart GP: a little engine hum that follows your
// speed, countdown beeps, pickup chimes and item effects. Every sound is
// synthesised here; no audio files are loaded.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  // Browsers only allow audio after a user gesture, so this runs on the
  // first click or key press.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startEngine();
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
  }

  // speedRatio 0..1.2, racing false silences the engine on menus.
  setEngine(speedRatio, racing, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 52 + speedRatio * 165 + (boosting ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(380 + speedRatio * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.03 : 0, t, 0.1);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.12, freq = 900, when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  click() { this.tone(660, 0.07, 'triangle', 0.12); }
  countBeep(final) {
    if (final) this.tone(880, 0.42, 'square', 0.14);
    else this.tone(440, 0.16, 'square', 0.12);
  }
  pickup() {
    this.tone(784, 0.1, 'triangle', 0.16);
    this.tone(1047, 0.12, 'triangle', 0.16, 0.07);
    this.tone(1319, 0.16, 'triangle', 0.14, 0.14);
  }
  itemReady() { this.tone(1568, 0.12, 'sine', 0.12); }
  boost() {
    this.noise(0.55, 0.14, 1400);
    this.tone(220, 0.5, 'sawtooth', 0.05, 0, 660);
  }
  gate() {
    this.tone(1175, 0.14, 'sine', 0.15);
    this.tone(1760, 0.2, 'sine', 0.13, 0.08);
  }
  shieldUp() { this.tone(523, 0.3, 'sine', 0.13, 0, 1047); }
  inkDrop() { this.tone(300, 0.22, 'sine', 0.12, 0, 90); }
  magnet() {
    this.tone(196, 0.5, 'triangle', 0.16, 0, 392);
    this.tone(294, 0.5, 'triangle', 0.1, 0.05, 587);
  }
  spin() {
    this.noise(0.4, 0.13, 700);
    this.tone(700, 0.45, 'square', 0.07, 0, 160);
  }
  bump() { this.noise(0.12, 0.16, 300); }
  blocked() { this.tone(988, 0.16, 'triangle', 0.14); }
  lapBell(finalLap) {
    this.tone(1047, 0.25, 'triangle', 0.16);
    if (finalLap) {
      this.tone(1047, 0.25, 'triangle', 0.16, 0.22);
      this.tone(1568, 0.4, 'triangle', 0.16, 0.44);
    }
  }
  finishFanfare(won) {
    const notes = won ? [523, 659, 784, 1047, 784, 1047] : [392, 494, 587, 784];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, i * 0.16));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }
}
