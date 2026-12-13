// audio.js — tiny WebAudio bleeps, created lazily on first user gesture.

let ctx = null;
function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'triangle', vol = 0.12, slide = 0, delay = 0) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.08),
  move: () => tone(330, 0.12, 'sine', 0.1, 140),
  swing: () => tone(880, 0.14, 'sawtooth', 0.05, -520),
  hit: () => { tone(180, 0.16, 'square', 0.11, -70); tone(90, 0.2, 'sine', 0.14, -30); },
  miss: () => tone(520, 0.16, 'sine', 0.07, 260),
  crit: () => { tone(1180, 0.12, 'square', 0.09); tone(1560, 0.18, 'square', 0.09, 0, 0.07); },
  zap: () => tone(1400, 0.22, 'sawtooth', 0.06, -1100),
  heal: () => { tone(523, 0.14, 'sine', 0.1); tone(784, 0.2, 'sine', 0.1, 0, 0.09); },
  down: () => tone(300, 0.4, 'triangle', 0.12, -190),
  turn: () => { tone(440, 0.1, 'triangle', 0.09); tone(587, 0.14, 'triangle', 0.09, 0, 0.08); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.11, 0, i * 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, 0, i * 0.15)),
};
