// Tiny WebAudio synth: no audio assets, just short tones and filtered noise.
// The context is created on the first user gesture, so browsers allow it.
let context = null;

function audio() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    return context;
  } catch {
    return null;
  }
}

function tone(freq, duration, type, volume, when) {
  const ctx = audio();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const t0 = ctx.currentTime + (when || 0);
    gain.gain.setValueAtTime(volume || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function noise(duration, volume, when) {
  const ctx = audio();
  if (!ctx) return;
  try {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume || 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(ctx.currentTime + (when || 0));
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export const sounds = {
  plant() { tone(320, 0.09, 'triangle', 0.09); tone(480, 0.08, 'triangle', 0.06, 0.05); },
  water() { noise(0.35, 0.06); tone(220, 0.2, 'sine', 0.03); },
  harvest() { tone(660, 0.08, 'sine', 0.09); tone(880, 0.12, 'sine', 0.09, 0.07); },
  coin() { tone(990, 0.07, 'square', 0.05); tone(1320, 0.14, 'square', 0.05, 0.06); },
  pest() { tone(180, 0.15, 'sawtooth', 0.05); tone(140, 0.2, 'sawtooth', 0.05, 0.1); },
  dusk() { tone(392, 0.15, 'triangle', 0.08); tone(523, 0.2, 'triangle', 0.08, 0.12); },
  buy() { tone(523, 0.08, 'triangle', 0.08); tone(784, 0.12, 'triangle', 0.08, 0.06); },
};
