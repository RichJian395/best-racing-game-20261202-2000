// Ember Ridge GP — sound, synthesized, no audio files. One file, one job:
// every beep, scrape and engine hum comes from the Web Audio API, so the
// game ships no sound assets and still feels alive. Silent until the
// player first interacts (browsers demand that).
export function makeSound() {
  const sound = {
    ctx: null,
    enabled: true,
    engineOsc: null,
    engineGain: null,
  };

  function ensure() {
    if (sound.ctx) return sound.ctx;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      sound.ctx = new Ctx();
    } catch {
      sound.ctx = null;
    }
    return sound.ctx;
  }

  function tone(freq, dur, type, vol, when = 0) {
    const ctx = ensure();
    if (!ctx || !sound.enabled) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    /** Call from a user gesture so the browser unlocks audio. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    toggle() {
      sound.enabled = !sound.enabled;
      if (!sound.enabled) this.engineStop();
      return sound.enabled;
    },
    get enabled() {
      return sound.enabled;
    },
    beep() {
      tone(880, 0.14, 'square', 0.12);
    },
    go() {
      tone(660, 0.12, 'square', 0.14);
      tone(990, 0.3, 'square', 0.16, 0.12);
    },
    scrape() {
      tone(140, 0.08, 'sawtooth', 0.06);
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.13));
    },
    engineStart() {
      const ctx = ensure();
      if (!ctx || !sound.enabled || sound.engineOsc) return;
      sound.engineOsc = ctx.createOscillator();
      sound.engineGain = ctx.createGain();
      sound.engineOsc.type = 'sawtooth';
      sound.engineOsc.frequency.value = 55;
      sound.engineGain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      sound.engineOsc.connect(filter);
      filter.connect(sound.engineGain);
      sound.engineGain.connect(ctx.destination);
      sound.engineOsc.start();
    },
    /** speedFrac 0..1 sets the engine's pitch and volume. */
    engineSet(speedFrac, throttle) {
      if (!sound.engineOsc || !sound.engineGain || !sound.enabled) return;
      const t = sound.ctx.currentTime;
      sound.engineOsc.frequency.setTargetAtTime(55 + speedFrac * 165, t, 0.08);
      sound.engineGain.gain.setTargetAtTime(throttle > 0 ? 0.035 + speedFrac * 0.03 : 0.012, t, 0.1);
    },
    engineStop() {
      if (sound.engineOsc) {
        try { sound.engineOsc.stop(); } catch { /* already stopped */ }
        sound.engineOsc = null;
        sound.engineGain = null;
      }
    },
  };
}
