// 파쿠르 놀이터: 발판을 밟고 뛰어서 탑 꼭대기까지 오르는 코스.
// 발판(platforms)은 main.js가 "딛고 설 수 있는 바닥"으로 쓴다.
// 단계(level)가 오를수록 발판이 작아지고, 높아지고, 움직이거나 깜빡이는 발판이 늘어난다.
import * as THREE from '../vendor/three.mjs';
import { box, mat, makeLabel } from './models.js';

export const PARKOUR = { x: -40, z: 50, r: 19, name: '파쿠르 놀이터', emoji: '🏃' };
const O = PARKOUR;

const mesh = (geo, color, opts) => { const m = new THREE.Mesh(geo, mat(color, opts)); m.castShadow = true; m.receiveShadow = true; return m; };
const cyl = (rt, rb, h, color, seg = 18, opts) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color, opts);
const lighten = (c, k) => `#${new THREE.Color(c).lerp(new THREE.Color('#ffffff'), k).getHexString()}`;

// 단계마다 색을 바꿔서 "새 코스"처럼 보이게 한다
const THEMES = [
  { step: '#2fa39a', pillar: '#f0a02f', cp: '#7a52cc', red: '#e2533f', bounce: '#2f6fd6', beam: '#b9773f' },
  { step: '#3f8fe0', pillar: '#ff7ab6', cp: '#1fa36b', red: '#f0a02f', bounce: '#7a52cc', beam: '#8a5a3a' },
  { step: '#d6553f', pillar: '#3fc4d6', cp: '#2f4fd6', red: '#9b4fe0', bounce: '#ff8a1f', beam: '#6b6b80' },
  { step: '#6b4fd6', pillar: '#ffd23f', cp: '#e2533f', red: '#1fa38a', bounce: '#ff5fa2', beam: '#a0703a' },
  { step: '#1f9f5a', pillar: '#ff5f3f', cp: '#2f6fd6', red: '#d63f9b', bounce: '#ffb31f', beam: '#5a4a3a' },
];
// 단계 번호로 정해지는 난수 (같은 단계는 늘 같은 코스, 단계마다 전혀 다른 코스)
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 단계별 난이도 값. 10단계에서 가장 어렵고, 그 뒤로도 단계마다 새 길이 만들어진다.
export function levelSpec(level) {
  const L = Math.max(1, level | 0); const d = Math.min(1, (L - 1) / 9);
  return {
    L, d,
    size: 1 - 0.4 * d, // 발판 크기
    gapMin: 0.9 + 1.0 * d, gapMax: 1.6 + 1.4 * d, // 발판 사이 틈
    riseMax: 0.6 + 0.6 * d, // 한 칸에 오르는 높이
    beamW: 0.8 - 0.35 * d,
    moveAmp: 1.3 + 1.2 * d, moveSpeed: 0.9 + 1.0 * d,
    mover: L >= 2, // 앞뒤로 오가는 발판
    lift: L >= 3, // 오르내리는 발판
    blink: L >= 5 ? (L >= 8 ? 2 : 1) : 0, // 깜빡이는 발판
    theme: THEMES[(L - 1) % THEMES.length],
  };
}
// 단계 설명 (출발선·안내에 쓴다)
export function levelNote(level) {
  const S = levelSpec(level); const bits = ['새 코스'];
  if (S.L === 1) return '발판을 밟고 탑 꼭대기 🏆까지 올라가요';
  if (S.d > 0) bits.push(`발판 ${Math.round((1 - S.size) * 100)}% 작게`);
  if (S.lift) bits.push('오르내리는 발판');
  if (S.blink) bits.push('깜빡이는 발판');
  return bits.join(' · ');
}

// 코스를 만들고, 발판이 겹치거나 너무 짧거나 놀이터 밖으로 나가면 다른 배치로 다시 만든다
export function buildParkour(parent, heightAt, level = 1) {
  let best = -1; let bestSalt = 0;
  for (let salt = 0; salt < 16; salt++) {
    const c = buildCourse(parent, heightAt, level, salt);
    const sc = courseScore(c);
    if (sc >= 13) return c;
    c.dispose();
    if (sc > best) { best = sc; bestSalt = salt; }
  }
  return buildCourse(parent, heightAt, level, bestSalt); // 다 짧으면 겹치지 않는 것 중 가장 긴 코스
}
const extX = (p) => (p.r ?? p.hw) + (p.move?.axis === 'x' ? p.move.amp : 0);
const extZ = (p) => (p.r ?? p.hd) + (p.move?.axis === 'z' ? p.move.amp : 0);
const clear = (a, b) => Math.max(Math.abs(a.x - b.x) - extX(a) - extX(b), Math.abs(a.z - b.z) - extZ(a) - extZ(b));
function courseScore(c) { // 겹치면 -1, 아니면 발판 수
  const ps = c.platforms; const F = c.finish;
  if (c.checkpoints.length !== 3) return -1;
  // 출발선(문 기둥 포함 반지름 2.6) 둘레가 비어 있어야 한다
  const st = { x: c.start.x, z: c.start.z, r: 2.6 };
  if (Math.hypot(st.x - F.x, st.z - F.z) < 2.6 + 1.3 + 0.6) return -1;
  for (const p of ps) if (p !== F && p !== c.first && clear(st, p) < 0.3) return -1;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    if (Math.hypot(a.x - O.x, a.z - O.z) + Math.max(extX(a), extZ(a)) > 17.5) return -1;
    if (a !== F && Math.max(Math.abs(a.x - F.x) - extX(a), Math.abs(a.z - F.z) - extZ(a)) - 1.3 < 0.4) return -1; // 탑 기둥
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      if (a === F || b === F) { const o = a === F ? b : a; if (o.top + 4.2 < F.bot) continue; }
      const need = j === i + 1 ? 0.5 : 1.2; // 바로 다음 발판은 틈만 있으면 되고, 나머지는 넉넉히 떨어져야 한다
      if (clear(a, b) < need) return -1;
    }
  }
  return ps.length;
}

function buildCourse(parent, heightAt, level, salt) {
  const S = levelSpec(level); const T = S.theme; const rand = rng(Math.imul(S.L, 2654435761) ^ 0x5f3759df ^ Math.imul(salt, 40503));
  const R = (a, b) => a + rand() * (b - a);
  const root = new THREE.Group(); parent.add(root);
  const platforms = []; const colliders = []; const movers = []; const blinkers = []; const sliders = [];
  const gy = heightAt(O.x, O.z);

  // 네모 발판(월드 좌표). solid면 땅까지 막힌 덩어리, 아니면 기둥 위에 뜬 판
  function pad(x, z, w, d, top, color, { solid = false, thick = 0.5, pole = true, extra = {} } = {}) {
    const g = new THREE.Group(); g.position.set(x, gy, z); root.add(g);
    const bot = solid ? 0 : top - thick;
    const body = mesh(new THREE.BoxGeometry(w, top - bot, d), color); body.position.y = (top + bot) / 2; g.add(body);
    const cap = mesh(new THREE.BoxGeometry(Math.max(0.2, w - 0.24), 0.08, Math.max(0.2, d - 0.24)), lighten(color, 0.22)); cap.position.y = top + 0.03; cap.castShadow = false; g.add(cap);
    for (const s of [-1, 1]) {
      const a = box(w + 0.1, 0.14, 0.14, '#ffd23f'); a.position.set(0, top - 0.05, s * (d / 2)); g.add(a);
      const b = box(0.14, 0.14, d + 0.1, '#ffd23f'); b.position.set(s * (w / 2), top - 0.05, 0); g.add(b);
    }
    if (!solid && pole) {
      const p = cyl(0.2, 0.26, bot, '#3a3a48', 10, { metalness: 0.5, roughness: 0.5 }); p.position.y = bot / 2; g.add(p);
      const base = cyl(0.6, 0.7, 0.2, '#55556a', 12); base.position.y = 0.1; g.add(base);
      colliders.push({ x, z, r: 0.34, h: bot });
    }
    const P = { x, z, hw: w / 2, hd: d / 2, top: gy + top, bot: gy + bot, g, ...extra };
    platforms.push(P);
    return P;
  }
  // 둥근 기둥 발판
  function pillar(x, z, r, top, color) {
    const g = new THREE.Group(); g.position.set(x, gy, z); root.add(g);
    const body = cyl(r * 0.92, r * 0.8, top, color, 20); body.position.y = top / 2; g.add(body);
    const cap = cyl(r, r, 0.22, lighten(color, 0.2), 22); cap.position.y = top - 0.11; g.add(cap);
    const ring = mesh(new THREE.TorusGeometry(r, 0.07, 6, 24), '#ffd23f'); ring.rotation.x = Math.PI / 2; ring.position.y = top - 0.02; g.add(ring);
    const P = { x, z, r, top: gy + top, bot: gy, g };
    platforms.push(P);
    return P;
  }
  function flag(P, text, color) {
    const pole = cyl(0.06, 0.06, 2.6, '#f4f0e4', 8); pole.position.set(P.hw - 0.35, P.top - gy + 1.3, -P.hd + 0.35); P.g.add(pole);
    const f = box(1.0, 0.6, 0.05, color); f.position.set(P.hw - 0.9, P.top - gy + 2.25, -P.hd + 0.35); P.g.add(f);
    const l = makeLabel(text, '#2a1a00', '#ffd23f', true); l.scale.set(2.4, 0.6, 1); l.position.set(0, P.top - gy + 3.3, 0); P.g.add(l);
  }
  // 깜빡이는 발판: 켜져 있다가 잠깐 반짝이고 사라진다
  function blinky(P, phase) { P.blink = { period: 3.4 - 0.6 * S.d, on: 2.2 - 0.4 * S.d, phase }; blinkers.push(P);
    const dot = mesh(new THREE.SphereGeometry(0.16, 10, 8), '#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.8 }); dot.position.y = P.top - gy + 0.25; dot.castShadow = false; P.g.add(dot); }
  // 오르내리는 발판
  function lifter(P, amp, speed, phase) { P.lift = { base: P.top, amp, speed, phase, h: P.top - P.bot, gy0: P.g.position.y }; movers.push(P); }

  // ---- 길 모양: 단계마다 모양(빙글/뱀/꽃잎/지그재그)이 바뀌고, 방향·굽이·길이도 새로 정한다 ----
  const SHAPES = ['ring', 'snake', 'petal', 'zigzag'];
  const shape = SHAPES[(S.L - 1) % SHAPES.length];
  const a0 = rand() * Math.PI * 2; const turn = rand() < 0.5 ? 1 : -1;
  const e1 = [Math.cos(a0), Math.sin(a0)]; const e2 = [-e1[1] * turn, e1[0] * turn];
  const fit = (x, z, rmin = 0) => { const r = Math.hypot(x, z) || 1; const c = Math.max(rmin, Math.min(15, r)) / r; return [O.x + x * c, O.z + z * c]; };
  let along;
  if (shape === 'ring') { // 바깥에서 안쪽으로 빙글
    const sweep = R(4.2, 5.0); const R0 = R(12.5, 14); const R1 = R(6.5, 8.5);
    const wig = R(0.8, 2.6); const wf = R(1.2, 3.4); const wp = rand() * Math.PI * 2;
    along = (u) => { const r = R0 + (R1 - R0) * u + wig * Math.sin(wf * u * Math.PI * 2 + wp) * 4 * u * (1 - u); const a = a0 + turn * u * sweep; return fit(Math.cos(a) * r, Math.sin(a) * r, 6); };
  } else if (shape === 'petal') { // 안팎으로 크게 출렁이며 한 바퀴
    const sweep = R(4.6, 5.3); const lobes = 3 + Math.floor(rand() * 2); const ph = rand() * Math.PI * 2; const mid = R(9.5, 10.5); const amp = R(3.2, 4.2);
    along = (u) => { const t = u * sweep; const r = mid + amp * Math.sin(lobes * t + ph); const a = a0 + turn * t; return fit(Math.cos(a) * r, Math.sin(a) * r, 5); };
  } else { // 놀이터를 가로지르며 구불구불(snake) 또는 꺾어 가며(zigzag)
    const m = R(2.4, 3.2); const ph = rand() * Math.PI; const A = shape === 'zigzag' ? R(7.5, 9.5) : R(6.5, 8.5); const len = R(12, 13);
    const wave = shape === 'snake' ? (t) => Math.sin(t) : (t) => (2 / Math.PI) * Math.asin(Math.sin(t));
    along = (u) => { const t = -len + 1.8 * len * u; const l = A * wave(Math.PI * m * u + ph) * Math.min(1, u * 4); return fit(e1[0] * t + e2[0] * l, e1[1] * t + e2[1] * l); };
  }
  // 앞 발판에서 원하는 거리만큼 떨어진 곳을 길 위에서 찾는다
  let u = 0; let prev = null;
  // 앞 발판과 x·z 어느 한쪽으로 gap 이상 떨어지는 첫 자리 (움직이는 발판은 움직이는 폭까지 셈)
  const box2 = (q) => ({ x: (q.r ?? q.hw) + (q.ax === 'x' ? q.amp : 0), z: (q.r ?? q.hd) + (q.ax === 'z' ? q.amp : 0) });
  const nextSpot = (cur, gap) => { const a = box2(prev); const c = box2(cur);
    while (u < 1.8) { u += 0.002; const [x, z] = along(u); if (Math.max(Math.abs(x - prev.x) - a.x - c.x, Math.abs(z - prev.z) - a.z - c.z) >= gap) return [x, z]; }
    return along(u); };

  const k = S.size; const kinds = [];
  let h = 0.9; let hTop = h; let cpN = 0; let lastSpecial = true;
  const [fx, fz] = along(0);
  const first = pad(fx, fz, 2.6, 2.6, h, T.step, { solid: true });
  prev = { x: fx, z: fz, hw: 1.3, hd: 1.3, amp: 0 };
  const cpsP = [];
  let n = 0;
  while (u < 1) {
    n++;
    // 체크포인트: 길의 1/3, 2/3 지점
    const wantCp = cpN < 2 && u >= (cpN + 1) / 3;
    let kind = 'pad';
    if (wantCp) kind = 'cp';
    else if (n <= 2) kind = 'step';
    else {
      const pool = ['pad', 'pad', 'pillar', 'pillar'];
      if (S.L >= 2) pool.push('beam');
      if (!lastSpecial) { if (S.mover) pool.push('mover'); if (S.lift) pool.push('lift'); if (S.blink) pool.push('blink', ...(S.blink > 1 ? ['blink'] : [])); }
      kind = pool[Math.floor(rand() * pool.length)];
    }
    const gap = R(S.gapMin, S.gapMax) * (kind === 'cp' || prev.cp ? 0.8 : 1);
    const rise = kind === 'cp' ? R(0.2, 0.5) : R(0.3, S.riseMax);
    h = h + rise > 8.2 + 1.2 * S.d ? Math.max(3, h - R(0.1, 0.6)) : h + rise; // 너무 높아지면 살짝 내려간다
    hTop = Math.max(hTop, h + (kind === 'lift' ? 1 : 0));
    // 크기 (진행 방향으로 반 길이)
    let half; let w; let dd; let r;
    if (kind === 'cp') { w = dd = 3.6; half = 1.8; }
    else if (kind === 'pillar') { r = R(0.9, 1.2) * k; half = r; }
    else if (kind === 'step' || kind === 'pad' || kind === 'blink' || kind === 'lift') { w = R(2.2, 2.8) * k; dd = R(2.2, 2.8) * k; half = Math.max(w, dd) / 2; }
    else if (kind === 'mover') { w = dd = 2.4 * k; half = 1.2 * k; }
    // 외나무다리: 진행 방향에 맞춰 길게 놓는다
    let beamAxis = null;
    if (kind === 'beam') {
      const [tx, tz] = along(Math.min(1, u + 0.06)); const ddx = tx - prev.x; const ddz = tz - prev.z;
      beamAxis = Math.abs(ddx) > Math.abs(ddz) ? 'x' : 'z';
      const len = R(4, 5.5); w = beamAxis === 'x' ? len : S.beamW; dd = beamAxis === 'x' ? S.beamW : len; half = len / 2;
    }
    const amp = kind === 'mover' ? S.moveAmp : 0;
    const [ex, ez] = along(Math.min(1.3, u + 0.05)); const ax = Math.abs(ex - prev.x) > Math.abs(ez - prev.z) ? 'x' : 'z'; // 움직이는 발판은 길 방향으로 오간다
    const [x, z] = nextSpot({ hw: (w ?? 0) / 2, hd: (dd ?? 0) / 2, r, ax, amp }, gap);
    let P;
    if (kind === 'pillar') P = pillar(x, z, r, h, T.pillar);
    else if (kind === 'cp') { cpN++; P = pad(x, z, w, dd, h, T.cp, { extra: { cp: cpN } }); flag(P, String(cpN), T.cp); cpsP.push(P); }
    else if (kind === 'beam') {
      P = pad(x, z, w, dd, h, T.beam, { thick: 0.3, pole: false });
      for (const s of [-1, 1]) { const px = beamAxis === 'x' ? s * (w / 2 - 0.7) : 0; const pz = beamAxis === 'z' ? s * (dd / 2 - 0.7) : 0; const p = cyl(0.14, 0.18, h - 0.3, '#3a3a48', 8); p.position.set(px, (h - 0.3) / 2, pz); P.g.add(p); colliders.push({ x: x + px, z: z + pz, r: 0.28, h: h - 0.3 }); }
    } else if (kind === 'mover') {
      P = pad(x, z, w, dd, h, '#ff7a2f', { pole: false, extra: { move: { axis: ax, base: ax === 'x' ? x : z, amp, speed: S.moveSpeed * R(0.85, 1.15), phase: rand() * 6 }, dx: 0, dz: 0 } });
      for (const s of [-1, 1]) { const ar = mesh(new THREE.ConeGeometry(0.3, 0.6, 3), '#ffffff'); ar.rotation[ax === 'x' ? 'z' : 'x'] = (ax === 'x' ? -s : s) * Math.PI / 2; ar.position.set(ax === 'x' ? s * 0.6 : 0, h + 0.1, ax === 'z' ? s * 0.6 : 0); ar.castShadow = false; P.g.add(ar); }
      sliders.push(P);
      prev = { x, z, hw: w / 2, hd: dd / 2, ax, amp }; kinds.push(kind); lastSpecial = true; continue;
    } else if (kind === 'lift') { P = pad(x, z, w, dd, h, T.red, { pole: false }); lifter(P, 0.6 + 0.4 * S.d, R(1.1, 1.6) + 0.6 * S.d, rand() * 6); }
    else if (kind === 'blink') { P = pad(x, z, w, dd, h, T.red); blinky(P, rand() * 3); }
    else P = pad(x, z, w, dd, h, kind === 'step' ? T.step : (rand() < 0.5 ? T.step : T.red));
    kinds.push(kind);
    lastSpecial = kind === 'mover' || kind === 'lift' || kind === 'blink';
    prev = { x, z, hw: (w ?? 0) / 2, hd: (dd ?? 0) / 2, r, amp: 0, cp: kind === 'cp' };
  }
  // 통통 발판: 밟으면 높이 튀어 오른다
  const bTop = h; const finTop = Math.max(10.5, hTop + 3.4);
  const bw = 2.6 * (0.7 + 0.3 * k);
  const [bx, bz] = nextSpot({ hw: bw / 2, hd: bw / 2 }, R(S.gapMin, S.gapMax));
  const bouncer = pad(bx, bz, bw, bw, bTop, T.bounce, { extra: { bounce: Math.max(19, Math.sqrt(76 * (finTop - bTop + 1.0))) } }); // 도시 점프 중력(오를 때 38)에 맞춘 속도
  { const t = mesh(new THREE.TorusGeometry(0.95 * (0.7 + 0.3 * k), 0.14, 8, 24), '#e2533f'); t.rotation.x = Math.PI / 2; t.position.y = bTop + 0.1; bouncer.g.add(t);
    const d = mesh(new THREE.CylinderGeometry(0.9 * (0.7 + 0.3 * k), 0.9 * (0.7 + 0.3 * k), 0.08, 24), '#ffffff'); d.position.y = bTop + 0.08; d.castShadow = false; bouncer.g.add(d); bouncer.disc = d; bouncer.discY = bTop + 0.08; }
  // 도착 탑: 통통 발판 앞쪽에서, 탑 기둥이 다른 발판과 부딪치지 않는 자리를 고른다
  const fd = bw / 2 + 3 + R(2.2, 3.2);
  const [nx, nz] = along(u + 0.08); const fwd = Math.atan2(nz - bz, nx - bx); const toC = Math.atan2(O.z - bz, O.x - bx);
  let fx2 = bx + Math.cos(toC) * fd; let fz2 = bz + Math.sin(toC) * fd;
  search: for (const base of [fwd, toC]) for (let i = 0; i < 18; i++) {
    const a = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35; const x = bx + Math.cos(a) * fd; const z = bz + Math.sin(a) * fd;
    if (Math.hypot(x - O.x, z - O.z) > 13.5) continue;
    if (platforms.some((p) => Math.max(Math.abs(x - p.x) - (p.r ?? p.hw) - (p.move?.axis === 'x' ? p.move.amp : 0), Math.abs(z - p.z) - (p.r ?? p.hd) - (p.move?.axis === 'z' ? p.move.amp : 0)) < 1.6)) continue;
    fx2 = x; fz2 = z; break search;
  }
  const fin = pad(fx2, fz2, 6, 6, finTop, '#ffd23f', { thick: 0.6, pole: false, extra: { finish: true } });
  { const ch = finTop - 0.6; const col = cyl(1.0, 1.3, ch, '#f4efe2', 16); col.position.y = ch / 2; fin.g.add(col); colliders.push({ x: fin.x, z: fin.z, r: 1.3, h: ch });
    for (let i = 0; i < 5; i++) { const band = cyl(1.16 - i * 0.03, 1.2 - i * 0.03, 0.5, i % 2 ? '#e2533f' : '#2f9fd6', 16); band.position.y = 1.2 + i * (ch - 2.4) / 4; fin.g.add(band); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const br = box(0.18, 3.6, 0.18, '#3a3a48'); br.position.set(s * 1.9, finTop - 2.0, t * 1.9); br.rotation.z = s * 0.62; br.rotation.x = -t * 0.62; fin.g.add(br); }
    const top = finTop;
    const cup = cyl(0.55, 0.25, 0.8, '#ffcf3f', 16, { metalness: 0.75, roughness: 0.25 }); cup.position.set(0, top + 1.2, 0); fin.g.add(cup);
    const stem = cyl(0.12, 0.12, 0.5, '#ffcf3f', 10, { metalness: 0.75, roughness: 0.25 }); stem.position.set(0, top + 0.6, 0); fin.g.add(stem);
    const foot = cyl(0.5, 0.6, 0.3, '#6b4426', 14); foot.position.set(0, top + 0.2, 0); fin.g.add(foot);
    for (const s of [-1, 1]) { const hh = mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 14), '#ffcf3f', { metalness: 0.75, roughness: 0.25 }); hh.position.set(s * 0.6, top + 1.2, 0); fin.g.add(hh); }
    const l = makeLabel(`🏆 ${S.L}단계 도착`, '#2a1a00', '#ffd23f', true); l.position.set(0, top + 2.8, 0); fin.g.add(l);
    for (const s of [-1, 1]) { const p = cyl(0.07, 0.07, 3, '#f4f0e4', 8); p.position.set(s * 2.6, top + 1.5, -2.6); fin.g.add(p); const f = box(1.1, 0.7, 0.05, s > 0 ? '#e2533f' : '#2f9fd6'); f.position.set(s * 2.6 + 0.6, top + 2.6, -2.6); fin.g.add(f); }
  }

  // ---- 출발선: 첫 발판 바깥쪽에서 길을 바라보게 ----
  const out = Math.atan2(fz - O.z, fx - O.x);
  const sx = fx + Math.cos(out) * 3.6; const sz = fz + Math.sin(out) * 3.6;
  {
    const g = new THREE.Group(); g.position.set(sx, gy, sz); root.add(g);
    const yaw = Math.atan2(fx - sx, fz - sz); g.rotation.y = yaw;
    const ring = mesh(new THREE.CylinderGeometry(1.9, 2.0, 0.12, 28), T.step); ring.position.y = 0.06; ring.castShadow = false; g.add(ring);
    const inner = mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.14, 28), '#fff8e8'); inner.position.y = 0.07; inner.castShadow = false; g.add(inner);
    for (const s of [-1, 1]) {
      const p = cyl(0.16, 0.2, 3.6, '#e2533f', 10); p.position.set(s * 2.4, 1.8, 1.9); g.add(p);
      const b = mesh(new THREE.SphereGeometry(0.26, 12, 10), '#ffd23f', { metalness: 0.5, roughness: 0.4 }); b.position.set(s * 2.4, 3.7, 1.9); g.add(b);
      const lx = s * 2.4; const lz = 1.9;
      colliders.push({ x: sx + lx * Math.cos(yaw) + lz * Math.sin(yaw), z: sz - lx * Math.sin(yaw) + lz * Math.cos(yaw), r: 0.3, h: 3.6 });
    }
    const bar = box(5.2, 0.7, 0.16, '#2a2233'); bar.position.set(0, 3.2, 1.9); g.add(bar);
    for (let i = 0; i < 8; i++) { const c = box(0.3, 0.3, 0.18, i % 2 ? '#ffffff' : '#ffd23f'); c.position.set(-2.3 + i * 0.66, 3.2 + (i % 2 ? 0.17 : -0.17), 1.9); g.add(c); }
    const l = makeLabel(`🏁 파쿠르 ${S.L}단계`, '#2a1a00', '#ffd23f', true); l.position.set(0, 4.5, 1.9); g.add(l);
  }
  // 꾸밈: 둘레 깃발 줄
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2; const x = O.x + Math.cos(a) * 16.5; const z = O.z + Math.sin(a) * 16.5;
    const p = cyl(0.09, 0.11, 2.4, '#f4f0e4', 8); p.position.set(x, heightAt(x, z) + 1.2, z); root.add(p);
    const f = mesh(new THREE.ConeGeometry(0.34, 0.7, 3), [T.red, '#ffd23f', T.bounce, T.cp, T.step][i % 5]); f.rotation.z = -Math.PI / 2; f.scale.z = 0.2; f.position.set(x + 0.4, heightAt(x, z) + 2.15, z); root.add(f);
  }

  const cps = [{ x: sx, z: sz, top: gy }, ...cpsP.map((c) => ({ x: c.x, z: c.z, top: c.top }))];
  return {
    level: S.L, spec: S, shape, kinds, root, platforms, colliders, start: { x: sx, z: sz }, first, checkpoints: cps, finish: fin,
    update(t) {
      for (const p of sliders) { // 앞뒤로 오가는 발판 (올라탄 사람도 같이 옮겨진다)
        const m = p.move; const v = m.base + Math.sin(t * m.speed + m.phase) * m.amp;
        if (m.axis === 'x') { p.dx = v - p.x; p.dz = 0; p.x = v; p.g.position.x = v; } else { p.dz = v - p.z; p.dx = 0; p.z = v; p.g.position.z = v; }
      }
      for (const p of movers) { const L = p.lift; const ny = L.base + Math.sin(t * L.speed + L.phase) * L.amp; p.dy = ny - p.top; p.top = ny; p.bot = ny - L.h; p.g.position.y = L.gy0 + (ny - L.base); }
      for (const p of blinkers) {
        const B = p.blink; const u = ((t + B.phase) % B.period + B.period) % B.period;
        p.off = u >= B.on;
        p.g.visible = !p.off && !(u > B.on - 0.7 && Math.floor(u * 10) % 2 === 0); // 사라지기 전에 반짝반짝
      }
      if (bouncer.squash > 0) { bouncer.squash = Math.max(0, bouncer.squash - 0.06); }
      bouncer.disc.position.y = bouncer.discY - (bouncer.squash ?? 0) * 0.25;
    },
    dispose() {
      root.parent?.remove(root);
      root.traverse((o) => { o.geometry?.dispose?.(); if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } });
    },
  };
}
