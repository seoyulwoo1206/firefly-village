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
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// 단계별 난이도 값. 10단계에서 가장 어렵고, 그 뒤로는 배치만 조금씩 달라진다.
export function levelSpec(level) {
  const L = Math.max(1, level | 0); const d = Math.min(1, (L - 1) / 9);
  return {
    L, d,
    mirror: L % 2 === 0, // 짝수 단계는 좌우가 뒤집힌 코스
    size: 1 - 0.4 * d, // 발판 크기
    hMul: 1 + 0.3 * d, // 높이
    jit: L === 1 ? 0 : 0.25 + 0.25 * d, // 발판 위치를 살짝 흔든다
    beamW: 0.8 - 0.35 * d,
    moveAmp: 3 + 1.2 * d, moveSpeed: 0.9 + 1.0 * d,
    lift: L >= 3, // 빨간 계단 일부가 오르내린다
    blink: L >= 5 ? (L >= 8 ? 2 : 1) : 0, // 깜빡이는 발판 (1: 조금, 2: 많이)
    theme: THEMES[(L - 1) % THEMES.length],
  };
}
// 단계 설명 (출발선·안내에 쓴다)
export function levelNote(level) {
  const S = levelSpec(level); const bits = [];
  if (S.L === 1) return '기본 코스';
  if (S.d > 0) bits.push(`발판 ${Math.round((1 - S.size) * 100)}% 작게`);
  if (S.lift) bits.push('오르내리는 발판');
  if (S.blink) bits.push('깜빡이는 발판');
  if (S.mirror) bits.push('좌우 반대');
  return bits.join(' · ');
}

export function buildParkour(parent, heightAt, level = 1) {
  const S = levelSpec(level); const T = S.theme; const rand = rng(1000 + S.L * 7919);
  const root = new THREE.Group(); parent.add(root);
  const platforms = []; const colliders = []; const movers = []; const blinkers = [];
  const gy = heightAt(O.x, O.z);
  const W = (lx, lz) => [O.x + (S.mirror ? -lx : lx), O.z + lz];
  const J = () => (rand() * 2 - 1) * S.jit; // 위치 흔들기
  const H = (h) => Math.round(h * S.hMul * 100) / 100;

  // 네모 발판. solid면 땅까지 막힌 덩어리, 아니면 기둥 위에 뜬 판
  function pad(lx, lz, w, d, top, color, { solid = false, thick = 0.5, pole = true, extra = {} } = {}) {
    const [x, z] = W(lx, lz);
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
  function pillar(lx, lz, r, top, color) {
    const [x, z] = W(lx, lz);
    const g = new THREE.Group(); g.position.set(x, gy, z); root.add(g);
    const body = cyl(r * 0.92, r * 0.8, top, color, 20); body.position.y = top / 2; g.add(body);
    const cap = cyl(r, r, 0.22, lighten(color, 0.2), 22); cap.position.y = top - 0.11; g.add(cap);
    const ring = mesh(new THREE.TorusGeometry(r, 0.07, 6, 24), '#ffd23f'); ring.rotation.x = Math.PI / 2; ring.position.y = top - 0.02; g.add(ring);
    const P = { x, z, r, top: gy + top, bot: gy, g };
    platforms.push(P);
    return P;
  }
  function flag(P, text, color) {
    const sx2 = S.mirror ? -1 : 1;
    const pole = cyl(0.06, 0.06, 2.6, '#f4f0e4', 8); pole.position.set(sx2 * (P.hw - 0.35), P.top - gy + 1.3, -P.hd + 0.35); P.g.add(pole);
    const f = box(1.0, 0.6, 0.05, color); f.position.set(sx2 * (P.hw - 0.9), P.top - gy + 2.25, -P.hd + 0.35); P.g.add(f);
    const l = makeLabel(text, '#2a1a00', '#ffd23f', true); l.scale.set(2.4, 0.6, 1); l.position.set(0, P.top - gy + 3.3, 0); P.g.add(l);
  }
  // 깜빡이는 발판: 켜져 있다가 잠깐 반짝이고 사라진다
  function blinky(P, phase) { P.blink = { period: 3.4 - 0.6 * S.d, on: 2.2 - 0.4 * S.d, phase }; blinkers.push(P);
    const dot = mesh(new THREE.SphereGeometry(0.16, 10, 8), '#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.8 }); dot.position.y = P.top - gy + 0.25; dot.castShadow = false; P.g.add(dot); }
  // 오르내리는 발판
  function lifter(P, amp, speed, phase) { P.lift = { base: P.top, amp, speed, phase, h: P.top - P.bot, gy0: P.g.position.y }; movers.push(P); }

  // ---- 출발선 ----
  const [sx, sz] = W(-10, -10.5);
  {
    const g = new THREE.Group(); g.position.set(sx, gy, sz); root.add(g);
    const ring = mesh(new THREE.CylinderGeometry(1.9, 2.0, 0.12, 28), T.step); ring.position.y = 0.06; ring.castShadow = false; g.add(ring);
    const inner = mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.14, 28), '#fff8e8'); inner.position.y = 0.07; inner.castShadow = false; g.add(inner);
    for (const s of [-1, 1]) { const p = cyl(0.16, 0.2, 3.6, '#e2533f', 10); p.position.set(s * 2.4, 1.8, 1.9); g.add(p); const b = mesh(new THREE.SphereGeometry(0.26, 12, 10), '#ffd23f', { metalness: 0.5, roughness: 0.4 }); b.position.set(s * 2.4, 3.7, 1.9); g.add(b); colliders.push({ x: sx + s * 2.4, z: sz + 1.9, r: 0.3, h: 3.6 }); }
    const bar = box(5.2, 0.7, 0.16, '#2a2233'); bar.position.set(0, 3.2, 1.9); g.add(bar);
    for (let i = 0; i < 8; i++) { const c = box(0.3, 0.3, 0.18, i % 2 ? '#ffffff' : '#ffd23f'); c.position.set(-2.3 + i * 0.66, 3.2 + (i % 2 ? 0.17 : -0.17), 1.9); g.add(c); }
    const l = makeLabel(`🏁 파쿠르 ${S.L}단계`, '#2a1a00', '#ffd23f', true); l.position.set(0, 4.5, 1.9); g.add(l);
  }

  // ---- 코스 ----
  const k = S.size;
  const first = pad(-10, -6, 2.6 * k + 0.4 * (1 - k), 2.6 * k + 0.4 * (1 - k), H(0.9), T.step, { solid: true }); // 첫 발판은 너무 작지 않게
  pad(-10 + J(), -2, 2.6 * k, 2.6 * k, H(1.8), T.step, { solid: true });
  pad(-10 + J(), 2, 2.6 * k, 2.6 * k, H(2.7), T.step, { solid: true });
  const pillars = [
    pillar(-9.5 + J(), 6.2 + J(), 1.1 * k, H(3.2), T.pillar),
    pillar(-6.6 + J(), 8.6 + J(), 1.1 * k, H(3.7), T.pillar),
    pillar(-3.2 + J(), 9.5, 1.1 * k, H(4.2), T.pillar),
  ];
  const c1 = pad(1.5, 9.5, 4, 4, H(4.2), T.cp, { extra: { cp: 1 } });
  flag(c1, '1', T.cp);
  const beam = pad(7, 9.5, 7, S.beamW, H(4.2), T.beam, { thick: 0.3, pole: false });
  for (const s of [-1, 1]) { const p = cyl(0.14, 0.18, H(4.2) - 0.3, '#3a3a48', 8); p.position.set(s * 2.2, (H(4.2) - 0.3) / 2, 0); beam.g.add(p); colliders.push({ x: beam.x + s * 2.2, z: beam.z, r: 0.28, h: H(4.2) - 0.3 }); }
  pad(12, 9.5, 3 * (0.6 + 0.4 * k), 3 * (0.6 + 0.4 * k), H(4.2), T.cp);
  // 움직이는 발판: 남북으로 오간다
  const mover = pad(12, 2.6, 2.6 * k, 2.6 * k, H(4.2), '#ff7a2f', { pole: false, extra: { move: { z0: O.z + 2.6, amp: S.moveAmp, speed: S.moveSpeed }, dx: 0, dz: 0 } });
  for (const s of [-1, 1]) { const ar = mesh(new THREE.ConeGeometry(0.3, 0.6, 3), '#ffffff'); ar.rotation.x = s * Math.PI / 2; ar.position.set(0, H(4.2) + 0.1, s * 0.6); ar.scale.y = 0.9; ar.castShadow = false; mover.g.add(ar); }
  { const [rx, rz] = W(12, 2.6); const rh = H(4.2) - 0.7; const len = 2 * S.moveAmp + 3.4; const rail = box(0.16, 0.16, len, '#3a3a48', { metalness: 0.5 }); rail.position.set(rx, gy + rh + 0.05, rz); root.add(rail); for (const s of [-1, 1]) { const p = cyl(0.16, 0.2, rh, '#3a3a48', 8); p.position.set(rx, gy + rh / 2, rz + s * (len / 2 - 0.1)); root.add(p); colliders.push({ x: rx, z: rz + s * (len / 2 - 0.1), r: 0.3, h: rh }); } }
  const c2 = pad(12, -5.5, 4, 4, H(4.8), T.cp, { extra: { cp: 2 } });
  flag(c2, '2', T.cp);
  const rs = 2.2 * (0.7 + 0.3 * k);
  const reds = [
    pad(8 + J(), -8.5, rs, rs, H(5.5), T.red),
    pad(4.6 + J(), -5.4, rs, rs, H(6.2), T.red, { pole: !S.lift }),
    pad(1.2 + J(), -8.5, rs, rs, H(6.9), T.red),
    pad(-2.2 + J(), -5.4, rs, rs, H(7.6), T.red, { pole: !S.lift }),
  ];
  // 통통 발판: 밟으면 높이 튀어 오른다 (도착 탑까지 닿을 만큼)
  const bTop = H(7.6); const finTop = H(11.4);
  const bouncer = pad(-5.8, -8.5, 2.6 * (0.7 + 0.3 * k), 2.6 * (0.7 + 0.3 * k), bTop, T.bounce, { extra: { bounce: Math.max(17, Math.sqrt(60 * (finTop - bTop + 1.0))) } });
  { const t = mesh(new THREE.TorusGeometry(0.95 * (0.7 + 0.3 * k), 0.14, 8, 24), '#e2533f'); t.rotation.x = Math.PI / 2; t.position.y = bTop + 0.1; bouncer.g.add(t);
    const d = mesh(new THREE.CylinderGeometry(0.9 * (0.7 + 0.3 * k), 0.9 * (0.7 + 0.3 * k), 0.08, 24), '#ffffff'); d.position.y = bTop + 0.08; d.castShadow = false; bouncer.g.add(d); bouncer.disc = d; bouncer.discY = bTop + 0.08; }
  // 도착 탑
  const fin = pad(-5.8, -1.0, 6, 6, finTop, '#ffd23f', { thick: 0.6, pole: false, extra: { finish: true } });
  { const ch = finTop - 0.6; const col = cyl(1.0, 1.3, ch, '#f4efe2', 16); col.position.y = ch / 2; fin.g.add(col); colliders.push({ x: fin.x, z: fin.z, r: 1.3, h: ch });
    for (let i = 0; i < 5; i++) { const band = cyl(1.16 - i * 0.03, 1.2 - i * 0.03, 0.5, i % 2 ? '#e2533f' : '#2f9fd6', 16); band.position.y = 1.2 + i * (ch - 2.4) / 4; fin.g.add(band); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const br = box(0.18, 3.6, 0.18, '#3a3a48'); br.position.set(s * 1.9, finTop - 2.0, t * 1.9); br.rotation.z = s * 0.62; br.rotation.x = -t * 0.62; fin.g.add(br); }
    // 꼭대기 장식: 트로피와 깃발
    const top = finTop;
    const cup = cyl(0.55, 0.25, 0.8, '#ffcf3f', 16, { metalness: 0.75, roughness: 0.25 }); cup.position.set(0, top + 1.2, 0); fin.g.add(cup);
    const stem = cyl(0.12, 0.12, 0.5, '#ffcf3f', 10, { metalness: 0.75, roughness: 0.25 }); stem.position.set(0, top + 0.6, 0); fin.g.add(stem);
    const foot = cyl(0.5, 0.6, 0.3, '#6b4426', 14); foot.position.set(0, top + 0.2, 0); fin.g.add(foot);
    for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 14), '#ffcf3f', { metalness: 0.75, roughness: 0.25 }); h.position.set(s * 0.6, top + 1.2, 0); fin.g.add(h); }
    const l = makeLabel(`🏆 ${S.L}단계 도착`, '#2a1a00', '#ffd23f', true); l.position.set(0, top + 2.8, 0); fin.g.add(l);
    for (const s of [-1, 1]) { const p = cyl(0.07, 0.07, 3, '#f4f0e4', 8); p.position.set(s * 2.6, top + 1.5, -2.6); fin.g.add(p); const f = box(1.1, 0.7, 0.05, s > 0 ? '#e2533f' : '#2f9fd6'); f.position.set(s * 2.6 + 0.6, top + 2.6, -2.6); fin.g.add(f); }
  }
  // 단계 장치: 오르내리는 빨간 발판, 깜빡이는 발판
  if (S.lift) { lifter(reds[1], 0.6 + 0.4 * S.d, 1.2 + 0.8 * S.d, 0); lifter(reds[3], 0.6 + 0.4 * S.d, 1.2 + 0.8 * S.d, Math.PI); }
  if (S.blink) { blinky(pillars[1], 0); blinky(reds[2], 1.7); if (S.blink > 1) { blinky(pillars[0], 1.1); blinky(pillars[2], 2.2); } }
  // 꾸밈: 둘레 깃발 줄
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2; const x = O.x + Math.cos(a) * 16.5; const z = O.z + Math.sin(a) * 16.5;
    const p = cyl(0.09, 0.11, 2.4, '#f4f0e4', 8); p.position.set(x, heightAt(x, z) + 1.2, z); root.add(p);
    const f = mesh(new THREE.ConeGeometry(0.34, 0.7, 3), [T.red, '#ffd23f', T.bounce, T.cp, T.step][i % 5]); f.rotation.z = -Math.PI / 2; f.scale.z = 0.2; f.position.set(x + 0.4, heightAt(x, z) + 2.15, z); root.add(f);
  }

  const cps = [{ x: sx, z: sz, top: gy }, { x: c1.x, z: c1.z, top: c1.top }, { x: c2.x, z: c2.z, top: c2.top }];
  return {
    level: S.L, spec: S, root, platforms, colliders, start: { x: sx, z: sz }, first, checkpoints: cps, finish: fin,
    update(t) {
      const m = mover.move; const nz = m.z0 + Math.sin(t * m.speed) * m.amp;
      mover.dz = nz - mover.z; mover.z = nz; mover.g.position.z = nz;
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
