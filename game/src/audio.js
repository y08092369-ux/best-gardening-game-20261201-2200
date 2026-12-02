// Tiny synth sound effects: no audio files, no network — a few oscillators
// and a noise burst through WebAudio. Created lazily on the first user
// gesture, so browsers never block it.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        context = new AC();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, when, dur, type, gain) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0, ctx.currentTime + when);
    amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + when + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  function noise(when, dur, gain) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(ctx.currentTime + when);
  }

  return {
    unlock() { ensure(); },
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
    plant() { tone(520, 0, 0.12, 'sine', 0.12); tone(780, 0.06, 0.14, 'sine', 0.1); },
    water() { noise(0, 0.25, 0.12); tone(300, 0, 0.1, 'sine', 0.06); tone(240, 0.1, 0.12, 'sine', 0.06); },
    harvest(combo) {
      const base = 660 + Math.min(combo, 8) * 40;
      tone(base, 0, 0.12, 'triangle', 0.14);
      tone(base * 1.25, 0.07, 0.14, 'triangle', 0.12);
      tone(base * 1.5, 0.14, 0.18, 'triangle', 0.1);
    },
    clear() { tone(180, 0, 0.12, 'square', 0.07); noise(0, 0.08, 0.06); },
    deny() { tone(140, 0, 0.12, 'sawtooth', 0.05); },
    season() { tone(523, 0, 0.15, 'sine', 0.1); tone(659, 0.12, 0.15, 'sine', 0.1); tone(784, 0.24, 0.25, 'sine', 0.1); },
    pest() { tone(110, 0, 0.2, 'sawtooth', 0.06); tone(98, 0.15, 0.2, 'sawtooth', 0.05); },
    wither() { tone(330, 0, 0.2, 'sine', 0.08); tone(262, 0.18, 0.3, 'sine', 0.08); },
    over() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.3, 'triangle', 0.12));
    },
  };
}
