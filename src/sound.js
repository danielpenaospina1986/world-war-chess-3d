// Efectos de sonido sintetizados (sin archivos de audio).
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('wwc3d-muted') === '1'; } catch (e) {}

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('wwc3d-muted', muted ? '1' : '0'); } catch (e) {}
}

function noise(dur, { freq = 800, q = 1, gain = 0.5, type = 'lowpass', decay = dur } = {}) {
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + decay);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + dur);
  return f;
}

function tone(freq, dur, { type = 'sine', gain = 0.2, to = null, delay = 0 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function sfx(name) {
  if (muted || !ctx) return;
  try {
    switch (name) {
      case 'click': tone(880, 0.06, { type: 'square', gain: 0.05 }); break;
      case 'step': tone(140, 0.08, { gain: 0.15 }); tone(120, 0.08, { gain: 0.12, delay: 0.15 }); break;
      case 'engine': noise(0.6, { freq: 180, gain: 0.35, decay: 0.6 }); tone(60, 0.6, { type: 'sawtooth', gain: 0.06, to: 80 }); break;
      case 'whoosh': noise(0.4, { freq: 1200, type: 'bandpass', q: 0.8, gain: 0.3 }); break;
      case 'shot': noise(0.15, { freq: 2500, gain: 0.4, decay: 0.12 }); break;
      case 'cannon': noise(0.5, { freq: 600, gain: 0.7, decay: 0.45 }); tone(90, 0.3, { gain: 0.3, to: 40 }); break;
      case 'boom': noise(0.8, { freq: 400, gain: 0.8, decay: 0.7 }); tone(70, 0.5, { gain: 0.35, to: 30 }); break;
      case 'bigboom': noise(1.4, { freq: 300, gain: 1, decay: 1.3 }); tone(55, 0.9, { gain: 0.45, to: 25 }); break;
      case 'promote': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { type: 'triangle', gain: 0.12, delay: i * 0.09 })); break;
      case 'alarm': tone(660, 0.15, { type: 'square', gain: 0.06 }); tone(520, 0.15, { type: 'square', gain: 0.06, delay: 0.18 }); break;
      case 'win': [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.14, delay: i * 0.14 })); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.12, delay: i * 0.18 })); break;
    }
  } catch (e) {}
}
