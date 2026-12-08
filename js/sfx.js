// 효과음: 파일 없이 Web Audio로 직접 만든다.
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('fv_mute') === '1'; } catch { /* 무시 */ }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.15, slide = 0, delay = 0) {
  const a = ac(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.2, filterFreq = 1200, delay = 0) {
  const a = ac(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  get muted() { return muted; },
  setMuted(v) { muted = v; try { localStorage.setItem('fv_mute', v ? '1' : '0'); } catch { /* 무시 */ } },
  unlock() { ac(); },
  chop() { noise(0.12, 0.35, 900); tone(180, 0.1, 'triangle', 0.12, -60); },
  mine() { noise(0.08, 0.3, 3000); tone(900, 0.08, 'square', 0.05, -200); },
  crystal() { tone(1320, 0.25, 'sine', 0.1); tone(1980, 0.3, 'sine', 0.06, 0, 0.05); },
  swing(n = 1) { noise(0.1, 0.13, 2500 + n * 700); tone(420 + n * 90, 0.08, 'sine', 0.03, 500); },
  hit(p = 1) { noise(0.09, 0.42 * p, 1800 + 600 * p); tone(170 - 30 * p, 0.12, 'square', 0.1 * p, -90); tone(2400, 0.04, 'sine', 0.04); },
  heavy() { noise(0.25, 0.55, 900); tone(90, 0.35, 'sawtooth', 0.16, -50); tone(60, 0.4, 'sine', 0.2, -20, 0.02); noise(0.12, 0.3, 4000, 0.02); },
  chargeTick(c = 0.5) { tone(500 + c * 600, 0.06, 'sine', 0.05); },
  chargeFull() { tone(1300, 0.15, 'sine', 0.09); tone(1950, 0.25, 'sine', 0.06, 0, 0.05); },
  hurt() { tone(220, 0.25, 'sawtooth', 0.12, -120); },
  jump() { tone(320, 0.15, 'triangle', 0.1, 260); },
  land() { noise(0.06, 0.15, 500); },
  coin() { tone(988, 0.08, 'square', 0.06); tone(1319, 0.18, 'square', 0.06, 0, 0.07); },
  pickup() { tone(660, 0.08, 'triangle', 0.1); tone(880, 0.1, 'triangle', 0.1, 0, 0.06); },
  build() { [0, 0.1, 0.2].forEach((d) => noise(0.07, 0.3, 800, d)); tone(523, 0.3, 'triangle', 0.1, 0, 0.3); tone(784, 0.4, 'triangle', 0.1, 0, 0.4); },
  levelUp() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, 0, i * 0.09)); },
  quest() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, 0, i * 0.08)); },
  talk() { tone(500 + Math.random() * 200, 0.06, 'sine', 0.06); },
  splash() { noise(0.3, 0.25, 700); },
  kick(n = 1) { noise(0.14, 0.16, 520 + (n % 4) * 90); tone(170 + (n % 4) * 22, 0.12, 'sine', 0.05, 120); }, // 물장구
  pearl(n = 1) { const k = Math.pow(1.122, Math.min(8, n - 1)); tone(660 * k, 0.08, 'triangle', 0.1); tone(880 * k, 0.1, 'triangle', 0.1, 0, 0.06); tone(1320 * k, 0.22, 'sine', 0.06, 0, 0.12); }, // 이어서 열수록 높아진다
  sleep() { [784, 659, 523].forEach((f, i) => tone(f, 0.5, 'sine', 0.08, 0, i * 0.25)); },
  kill() { tone(400, 0.3, 'square', 0.07, -300); noise(0.2, 0.2, 1000, 0.05); },
  step() { noise(0.03, 0.04, 600); },
  bell() { tone(1568, 0.5, 'sine', 0.08); tone(2093, 0.6, 'sine', 0.05, 0, 0.14); },
  door() { tone(880, 0.12, 'sine', 0.07); tone(1175, 0.2, 'sine', 0.07, 0, 0.1); },
  dash() { noise(0.18, 0.18, 1800); tone(240, 0.15, 'triangle', 0.06, 300); },
  draw() { noise(0.16, 0.06, 6000); tone(2400, 0.22, 'triangle', 0.03, -600, 0.04); },
  sheathe() { noise(0.1, 0.05, 2500); tone(900, 0.08, 'triangle', 0.025, -300, 0.05); },
  dodge() { noise(0.12, 0.08, 4200); tone(1500, 0.12, 'sine', 0.035, 700, 0.02); },
  magic() { tone(1200, 0.2, 'sine', 0.08, 900); tone(600, 0.25, 'triangle', 0.05, 600, 0.03); },
  spin() { noise(0.3, 0.2, 2200); tone(300, 0.3, 'sawtooth', 0.05, 400); },
  shoot() { tone(500, 0.2, 'square', 0.04, -300); },
  chest() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, 0, i * 0.07)); },
  honk() { tone(392, 0.16, 'square', 0.06); tone(494, 0.16, 'square', 0.06); tone(392, 0.22, 'square', 0.06, 0, 0.2); tone(494, 0.22, 'square', 0.06, 0, 0.2); },
  boing() { tone(220, 0.32, 'sine', 0.14, 520); tone(440, 0.2, 'triangle', 0.06, 500, 0.04); },
  fail() { tone(300, 0.2, 'sawtooth', 0.07, -120); tone(200, 0.3, 'sawtooth', 0.07, -80, 0.15); },
};
