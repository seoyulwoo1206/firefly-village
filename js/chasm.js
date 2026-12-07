// 던전 절벽 파쿠르 구간: 던전 한가운데를 가로지르는 낭떠러지를 발판·함정·전투로 건넌다.
// 층마다 길 모양(지그재그·물결·U턴·오르막·나룻배)과 발판 배치를 새로 뽑는다.
// 발판(platforms)은 main.js가 "딛고 설 수 있는 바닥"으로 쓴다 (파쿠르 놀이터와 같은 모양의 자료).
import * as THREE from '../vendor/three.mjs';
import { box, mat } from './models.js';
import { compact } from './merge.js';

export const PIT_Y = -22; // 낭떠러지 바닥 (떨어지면 마지막 깃발로 돌아간다)
const FENCE_H = 3.6;

const lighten = (c, k) => `#${new THREE.Color(c).lerp(new THREE.Color('#ffffff'), k).getHexString()}`;
const darken = (c, k) => `#${new THREE.Color(c).lerp(new THREE.Color('#000000'), k).getHexString()}`;
const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; };
const cyl = (rt, rb, h, color, seg = 14, opts) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, opts));
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// 던전 모양마다 쓸 수 있는 길 모양 (좁은 수로·등대에서는 U턴 길이 안 들어간다)
export function shapesFor(hw) { return hw >= 9 ? ['zigzag', 'wave', 'hook', 'climb', 'ferry'] : ['zigzag', 'wave', 'climb', 'ferry']; }

// 난이도 d(0~1)에 따른 값
function spec(d) {
  return {
    k: 1 - 0.3 * d, // 발판 크기
    gapMin: 1.6 + 0.9 * d, gapMax: 2.6 + 1.9 * d, // 달리며 뛰면 약 7, 걸으며 뛰면 약 4.8까지 닿는다
    slideAmp: 1.5 + 1.3 * d, slideSpd: 0.9 + 0.8 * d,
    crumble: 0.8 - 0.4 * d, // 밟고 무너지기까지 (초)
    spinSpd: 1.3 + 1.1 * d,
    flamePeriod: 3.8 - 1.0 * d,
  };
}

// ---------------- 길 자료 만들기 (그리기 전에 겹침 검사) ----------------
function plan(o, salt) {
  const { hw, d } = o; const rng = o.rng; const S = spec(d);
  const R = (a, b) => a + rng() * (b - a);
  const E = o.extent(0) - 4.5; // 옆으로 쓸 수 있는 폭
  const A = hw - 2.6; // 길이 출렁이는 폭
  const shapes = shapesFor(hw).filter((s) => s !== o.avoid);
  const shape = shapes[(Math.floor(rng() * shapes.length) + salt) % shapes.length];
  const s = rng() < 0.5 ? 1 : -1;
  let xa = s * R(0.55, 0.85) * E; let xb = -s * R(0.3, 0.85) * E;
  const zS = hw - 2.0; const zE = -hw + 2.0;
  let base; // u → [x, 길 가운데에서 z]
  if (shape === 'hook') { // 멀리 갔다가 U턴해서 돌아온다
    xb = -s * R(0, 0.25) * E;
    const rr = 0.56 * A; const xe = -s * (E - rr);
    const L1 = Math.abs(xe - xa); const L2 = Math.PI * rr; const L3 = Math.abs(xb - xe); const L = L1 + L2 + L3;
    base = (u) => {
      const q = u * L;
      if (q < L1) return [xa + (xe - xa) * (q / L1), rr];
      if (q < L1 + L2) { const a = (q - L1) / rr; return [xe - s * Math.sin(a) * rr, Math.cos(a) * rr]; }
      return [xe + (xb - xe) * ((q - L1 - L2) / L3), -rr];
    };
  } else {
    const m = R(1.4, 2.6); const ph = rng() * Math.PI * 2;
    const amp = shape === 'ferry' ? A * R(0.2, 0.4) : shape === 'climb' ? A * R(0.35, 0.6) : A * R(0.7, 0.95);
    const wave = shape === 'zigzag' ? (t) => (2 / Math.PI) * Math.asin(Math.sin(t)) : Math.sin;
    base = (u) => [xa + (xb - xa) * u, amp * wave(Math.PI * m * u + ph)];
  }
  // 처음과 끝은 낭떠러지 가장자리(입구·출구)로 이어진다
  const along = (u) => {
    u = Math.max(0, Math.min(1, u));
    const [x, z] = base(u);
    const w0 = smooth(0, 0.12, u); const w1 = smooth(0.88, 1, u);
    let zz = zS + (z - zS) * w0; zz += (zE - zz) * w1;
    let xx = x;
    if (u < 0.12) xx = xa + (x - xa) * w0;
    if (u > 0.88) xx = x + (xb - x) * w1;
    return [xx, zz];
  };

  const box2 = (q) => ({ x: (q.r ?? q.hw) + (q.ax === 'x' ? q.amp : 0), z: (q.r ?? q.hd) + (q.ax === 'z' ? q.amp : 0) });
  let u = 0; let prev = { x: xa, z: hw + 1, hw: 2.2, hd: 1, amp: 0 }; // 입구 쪽 바닥 끝
  const nextSpot = (cur, gap) => { const a = box2(prev); const c = box2(cur);
    while (u < 1.6) { u += 0.002; const [x, z] = along(u); if (Math.max(Math.abs(x - prev.x) - a.x - c.x, Math.abs(z - prev.z) - a.z - c.z) >= gap) return [x, z]; }
    return along(u); };

  const list = []; let h = R(-0.2, 0.4); let n = 0; let cpDone = 0; let lastSpecial = true;
  const peak = shape === 'climb' ? (hw >= 9 ? 2.8 : 1.9) : 0;
  const pool = ['pad', 'pad', 'pillar', 'crumble', 'slide'];
  if (d >= 0.12) pool.push('beam');
  if (d >= 0.2) pool.push('lift');
  if (d >= 0.25 || o.flavor === 'ember') pool.push('flame');
  if (d >= 0.3) pool.push('spin');
  if (d >= 0.35 || o.flavor === 'light') pool.push('blink');
  if (shape === 'ferry') pool.push('slide', 'slide');
  if (o.flavor === 'ember') pool.push('flame');
  if (o.flavor === 'light') pool.push('blink');
  if (o.flavor === 'moss' || o.flavor === 'sewer') pool.push('crumble');
  const SPECIAL = new Set(['crumble', 'slide', 'lift', 'flame', 'spin', 'blink']);
  while (u < 0.93) {
    n++;
    let kind;
    if (n === 1) kind = 'pad';
    else if (cpDone === 0 && u >= 0.42) kind = o.island ? 'island' : 'cp';
    else if (cpDone === 1 && shape === 'hook' && u >= 0.76) kind = 'cp';
    else {
      kind = pool[Math.floor(rng() * pool.length)];
      if (lastSpecial && SPECIAL.has(kind) && rng() > d * 0.5) kind = rng() < 0.6 ? 'pad' : 'pillar';
    }
    if (kind === 'island' || kind === 'cp') cpDone++;
    const gap = R(S.gapMin, S.gapMax) * (kind === 'island' || kind === 'cp' || n === 1 ? 0.75 : 1);
    // 높이: 오르막 길은 가운데가 높고, 나머지는 오르락내리락
    let top;
    if (kind === 'island') top = 0;
    else if (peak) top = Math.min(h + 0.9, peak * Math.sin(Math.PI * Math.min(1, u + 0.05)) + R(-0.2, 0.3));
    else top = Math.max(-0.7, Math.min(1.0, h + R(-0.55, 0.65)));
    if (top - h > 0.9) top = h + 0.9;
    if (kind === 'slide' || kind === 'spin') top = Math.min(top, h + 0.3);
    const [ex, ez] = along(Math.min(1, u + 0.05));
    const ax = Math.abs(ex - prev.x) > Math.abs(ez - prev.z) ? 'x' : 'z';
    const k = S.k; let w = 0; let dd = 0; let r; let amp = 0;
    if (kind === 'island') { w = dd = 6.4; }
    else if (kind === 'cp') { w = dd = 3.4; }
    else if (kind === 'pillar') r = R(0.95, 1.25) * k;
    else if (kind === 'spin') r = 2.8;
    else if (kind === 'beam') { const len = R(4, 5.4); const bw = 0.95 - 0.3 * d; w = ax === 'x' ? len : bw; dd = ax === 'x' ? bw : len; }
    else if (kind === 'slide') { w = dd = 2.4 * k; amp = R(S.slideAmp * 0.8, S.slideAmp); }
    else if (kind === 'flame') { w = dd = 2.9 * k; }
    else { w = R(2.2, 2.8) * k; dd = R(2.2, 2.8) * k; }
    const [x, z] = nextSpot({ hw: w / 2, hd: dd / 2, r, ax, amp }, gap);
    const P = { kind, x, z, top, ax, amp };
    if (r !== undefined) P.r = r; else { P.hw = w / 2; P.hd = dd / 2; }
    list.push(P);
    prev = { x, z, hw: w / 2, hd: dd / 2, r, ax, amp };
    h = top; lastSpecial = SPECIAL.has(kind);
  }
  // 마지막 발판: 출구 바로 앞의 단단한 발판
  { const w = 2.6 * S.k; const [x, z] = nextSpot({ hw: w / 2, hd: w / 2, amp: 0 }, R(S.gapMin, S.gapMax) * 0.8); list.push({ kind: 'pad', x, z, top: Math.max(-0.3, Math.min(0.6, h)), hw: w / 2, hd: w / 2, amp: 0 }); }
  return { shape, list, xa, xb, S };
}

const extX = (p) => (p.r ?? p.hw) + (p.ax === 'x' ? p.amp : 0);
const extZ = (p) => (p.r ?? p.hd) + (p.ax === 'z' ? p.amp : 0);
const clearance = (a, b) => Math.max(Math.abs(a.x - b.x) - extX(a) - extX(b), Math.abs(a.z - b.z) - extZ(a) - extZ(b));
function valid(o, pl) {
  const { list, xa, xb, S } = pl; const hw = o.hw;
  if (list.length < 6) return false;
  if (!list.some((p) => p.kind === 'island' || p.kind === 'cp')) return false;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (Math.abs(a.z) + extZ(a) > hw - 0.6) return false; // 낭떠러지 안에
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // 옆 벽 안에
      const cx = a.x + sx * extX(a); const cz = a.z + sz * extZ(a);
      if (Math.abs(cx) > o.extent(cz) - 1.6) return false;
    }
    for (let j = i + 1; j < list.length; j++) if (clearance(a, list[j]) < (j === i + 1 ? 0.4 : 1.1)) return false;
  }
  // 입구·출구: 첫 발판은 입구에서, 마지막 발판은 출구에서 뛸 수 있는 거리
  const f = list[0]; const l = list[list.length - 1];
  if (hw - (f.z + extZ(f)) > S.gapMax + 0.6 || Math.abs(f.x - xa) > 2.6) return false;
  if ((l.z - extZ(l)) + hw > S.gapMax + 0.6 || Math.abs(l.x - xb) > 2.6) return false;
  return true;
}

// ---------------- 그리기 ----------------
// o: { rng, d, hw, extent(z), circle, flavor, theme: { floorC, wallC, glow, light }, avoid, island }
export function buildChasm(root, o) {
  let pl = null;
  for (let salt = 0; salt < 60 && !pl; salt++) { const c = plan(o, salt); if (valid(o, c)) pl = c; }
  if (!pl) { // 거의 없지만, 안 되면 물결 모양으로 더 넉넉하게
    for (let salt = 0; salt < 60 && !pl; salt++) { const c = plan({ ...o, d: o.d * 0.5, avoid: null }, salt); if (valid(o, c)) pl = c; }
  }
  if (!pl) return null;
  const { hw, theme: T } = o; const S = pl.S; const R = (a, b) => a + o.rng() * (b - a);
  const live = new THREE.Group(); live.userData.keep = true; root.add(live);
  const platforms = []; const spins = []; const flames = []; const crumbles = []; const blinks = []; const slides = []; const lifts = [];
  const slab = lighten(`#${new THREE.Color(T.wallC).lerp(new THREE.Color(T.glow), 0.4).getHexString()}`, 0.3);  const rock = darken(T.wallC, 0.35); const trimM = mat(T.glow, { emissive: T.glow, emissiveIntensity: 1.0 });

  // --- 낭떠러지: 절벽 벽, 바닥 불빛, 가장자리 돌 ---
  const E0 = o.extent(hw);
  for (const sz of [-1, 1]) {
    const cliff = new THREE.Mesh(new THREE.PlaneGeometry(E0 * 2 + 2, -PIT_Y + 0.5, 24, 6), new THREE.MeshStandardMaterial({ color: darken(T.wallC, 0.15), roughness: 0.95, side: THREE.DoubleSide }));
    { const p = cliff.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (Math.sin(p.getX(i) * 1.7) + Math.cos(p.getY(i) * 2.3 + p.getX(i))) * 0.18); cliff.geometry.computeVertexNormals(); }
    cliff.position.set(0, PIT_Y / 2, sz * hw); cliff.receiveShadow = true; root.add(cliff);
    for (let y = -2.5; y > PIT_Y + 2; y -= R(2.2, 3.4)) { const st = box(E0 * 2, 0.25, 0.5, darken(T.wallC, 0.35)); st.position.set(0, y, sz * (hw - 0.2)); st.castShadow = false; root.add(st); }
    const rim = box(E0 * 2 + 0.6, 0.22, 0.6, lighten(T.floorC, 0.22)); rim.position.set(0, 0.06, sz * (hw + 0.25)); rim.castShadow = false; root.add(rim);
  }
  const glowC = { ember: ['#ff6a1a', '#ff3a00', 2.4], sewer: ['#2a8a4a', '#1aa04a', 0.9], frost: ['#4f9fd6', '#2f6fb6', 0.7] }[o.flavor] ?? [darken(T.glow, 0.55), darken(T.glow, 0.5), 0.6]; // 깊은 어둠 속 희미한 빛
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(E0 * 2 + 4, hw * 2, 1, 1), new THREE.MeshStandardMaterial({ color: glowC[0], emissive: glowC[1], emissiveIntensity: glowC[2], roughness: 0.4 }));
  bottom.rotation.x = -Math.PI / 2; bottom.position.y = PIT_Y; bottom.userData.keep = true; root.add(bottom);
  if (o.circle) { // 둥근 방: 낭떠러지 양 끝은 둥근 벽이 아래로 이어진다
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(o.circle + 1, o.circle + 1, -PIT_Y, 48, 1, true), new THREE.MeshStandardMaterial({ color: darken(T.wallC, 0.2), side: THREE.BackSide, roughness: 0.95 }));
    ring.position.y = PIT_Y / 2; ring.userData.keep = true; root.add(ring);
  } else for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, -PIT_Y), new THREE.MeshStandardMaterial({ color: darken(T.wallC, 0.2), side: THREE.DoubleSide, roughness: 0.95 }));
    cap.rotation.y = Math.PI / 2; cap.position.set(sx * (o.extent(0) + 0.4), PIT_Y / 2, 0); root.add(cap);
  }

  // --- 울타리: 입구·출구 문만 열려 있다 (그 밖으로는 못 건너뛴다) ---
  const colliders = [];
  const fence = (zSide, gx) => {
    const zf = zSide * (hw + 0.55); const E = o.extent(hw + 0.55) - 0.3;
    for (const [a, b] of [[-E, gx - 2.3], [gx + 2.3, E]]) {
      if (b - a < 0.5) continue;
      const len = b - a; const cx = (a + b) / 2;
      for (const y of [1.1, 2.6]) { const rl = box(len, 0.14, 0.14, '#3a3440', { metalness: 0.6, roughness: 0.4 }); rl.position.set(cx, y, zf); root.add(rl); }
      const n = Math.max(2, Math.round(len / 1.1));
      for (let i = 0; i <= n; i++) {
        const x = a + (len * i) / n;
        const bar = cyl(0.06, 0.07, FENCE_H - 0.4, '#4a4452', 6, { metalness: 0.6, roughness: 0.4 }); bar.position.set(x, (FENCE_H - 0.4) / 2, zf); root.add(bar);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 6), trimM); tip.position.set(x, FENCE_H - 0.2, zf); root.add(tip);
      }
      colliders.push({ x: cx, z: zf, hw: len / 2, hd: 0.3, h: FENCE_H, top: FENCE_H, fence: true });
    }
    for (const s of [-1, 1]) { // 문 기둥과 등불
      const gp = cyl(0.3, 0.36, 3.4, T.wallC, 10); gp.position.set(gx + s * 2.3, 1.7, zf); root.add(gp);
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat('#fff3c4', { emissive: T.light, emissiveIntensity: 2.4 })); lan.position.set(gx + s * 2.3, 3.6, zf); root.add(lan);
      colliders.push({ x: gx + s * 2.3, z: zf, r: 0.4, h: 3.4, top: 3.4, fence: true });
    }
  };
  fence(1, pl.xa); fence(-1, pl.xb);

  // --- 발판 ---
  const column = (x, z, top, rad) => { const hgt = top - 0.3 - PIT_Y; const c = cyl(rad * 0.75, rad * 1.05, hgt, rock, 9); c.position.set(x, PIT_Y + hgt / 2, z); root.add(c); };
  const slabAt = (parent, w, dd, top, color, thick = 0.5) => {
    const b = box(w, thick, dd, color); b.position.y = top - thick / 2; parent.add(b);
    for (const s of [-1, 1]) { const e1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.1, 0.1), trimM); e1.position.set(0, top - 0.04, s * dd / 2); parent.add(e1);
      const e2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, dd + 0.06), trimM); e2.position.set(s * w / 2, top - 0.04, 0); parent.add(e2); }
  };
  const flag = (parent, x, z, top) => {
    const pole = cyl(0.06, 0.06, 2.4, '#f4f0e4', 8); pole.position.set(x, top + 1.2, z); parent.add(pole);
    const f = box(0.9, 0.55, 0.05, T.light, { emissive: T.light, emissiveIntensity: 0.5 }); f.position.set(x + 0.48, top + 2.1, z); parent.add(f);
  };
  const cps = [];
  const groupAt = (x, z) => { const g = new THREE.Group(); g.position.set(x, 0, z); live.add(g); return g; };
  for (const q of pl.list) {
    const P = { x: q.x, z: q.z, top: q.top, bot: q.top - 0.5, kind: q.kind };
    if (q.r !== undefined) P.r = q.r; else { P.hw = q.hw; P.hd = q.hd; }
    if (q.kind === 'pad' || q.kind === 'cp' || q.kind === 'island') {
      const g = new THREE.Group(); g.position.set(q.x, 0, q.z); root.add(g);
      if (q.kind === 'island') {
        const isl = cyl(q.hw * 1.05, q.hw * 0.55, -PIT_Y, rock, 10); isl.scale.z = q.hd / q.hw; isl.position.y = PIT_Y / 2 - 0.4; g.add(isl);
        slabAt(g, q.hw * 2, q.hd * 2, 0, lighten(T.floorC, 0.08), 0.6);
        for (let i = 0; i < 5; i++) { const pt = new THREE.Mesh(new THREE.CircleGeometry(R(0.4, 0.9), 10), mat(T.patch ?? T.floorC, { roughness: 1 })); pt.rotation.x = -Math.PI / 2; pt.position.set(R(-2.2, 2.2), 0.02, R(-2.2, 2.2)); g.add(pt); }
      } else { column(q.x, q.z, q.top, Math.min(q.hw, q.hd)); slabAt(g, q.hw * 2, q.hd * 2, q.top, q.kind === 'cp' ? lighten(T.light, 0.1) : slab); }
      if (q.kind !== 'pad') { flag(g, q.hw - 0.4, -q.hd + 0.4, q.top); P.cp = true; cps.push(P); }
    } else if (q.kind === 'pillar') {
      column(q.x, q.z, q.top, q.r);
      const cap = cyl(q.r, q.r * 0.9, 0.5, slab, 18); cap.position.set(q.x, q.top - 0.25, q.z); root.add(cap);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(q.r, 0.06, 6, 24), trimM); ring.rotation.x = Math.PI / 2; ring.position.set(q.x, q.top - 0.02, q.z); root.add(ring);
    } else if (q.kind === 'beam') {
      const b = box(q.hw * 2, 0.32, q.hd * 2, '#7a5a3a'); b.position.set(q.x, q.top - 0.16, q.z); root.add(b);
      for (const s of [-1, 1]) { const along = q.hw > q.hd; const px = along ? s * (q.hw - 0.5) : 0; const pz = along ? 0 : s * (q.hd - 0.5); column(q.x + px, q.z + pz, q.top - 0.2, 0.35); }
      P.bot = q.top - 0.32;
    } else if (q.kind === 'spin') { // 둥근 발판 위로 막대가 빙빙 돈다: 점프로 넘기
      column(q.x, q.z, q.top, q.r * 0.6);
      const disc = cyl(q.r, q.r * 0.92, 0.5, slab, 28); disc.position.set(q.x, q.top - 0.25, q.z); root.add(disc);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(q.r, 0.07, 6, 32), trimM); ring.rotation.x = Math.PI / 2; ring.position.set(q.x, q.top - 0.02, q.z); root.add(ring);
      const g = groupAt(q.x, q.z);
      const hub = cyl(0.35, 0.45, 0.9, '#3a3440', 12, { metalness: 0.6 }); hub.position.y = q.top + 0.45; g.add(hub);
      const arm = new THREE.Group(); arm.position.y = q.top + 0.55; g.add(arm);
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const seg = box(0.32, 0.32, q.r / 6, i % 2 ? '#f4f0e4' : '#e2533f'); seg.position.z = s * (q.r / 6) * (i + 0.5); seg.castShadow = false; arm.add(seg); }
      compact(arm);
      const sp = { P, arm, a: R(0, 6), spd: S.spinSpd * (o.rng() < 0.5 ? 1 : -1), len: q.r - 0.1, cd: 0, dmg: 0.8 };
      spins.push(sp);
    } else if (q.kind === 'flame') { // 불기둥 발판: 빨갛게 번쩍이면 곧 불이 뿜어진다
      column(q.x, q.z, q.top, Math.min(q.hw, q.hd));
      const g = groupAt(q.x, q.z);
      slabAt(g, q.hw * 2, q.hd * 2, q.top, '#3a3036');
      const warn = new THREE.Mesh(new THREE.PlaneGeometry(q.hw * 2 - 0.2, q.hd * 2 - 0.2), new THREE.MeshBasicMaterial({ color: '#ff3b2f', transparent: true, opacity: 0, depthWrite: false }));
      warn.rotation.x = -Math.PI / 2; warn.position.y = q.top + 0.03; g.add(warn);
      const fire = new THREE.Group(); fire.position.y = q.top; fire.visible = false; g.add(fire);
      const fm = new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff5a00', emissiveIntensity: 2.6, transparent: true, opacity: 0.85, depthWrite: false });
      for (const [vx, vz] of [[-0.55, -0.55], [0.55, 0.55], [0.55, -0.55], [-0.55, 0.55]]) {
        const vent = cyl(0.18, 0.22, 0.16, '#1a1418', 8); vent.position.set(vx * q.hw, q.top + 0.06, vz * q.hd); g.add(vent);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.6, 8, 1, true), fm); cone.rotation.x = Math.PI; cone.position.set(vx * q.hw, 1.3, vz * q.hd); fire.add(cone);
      }
      flames.push({ P, warn, fire, fm, phase: R(0, 4), period: S.flamePeriod * R(0.9, 1.1), dmg: 1, hitN: -1 });
    } else { // 움직이거나 사라지는 발판
      const g = groupAt(q.x, q.z); P.g = g;
      const col = { crumble: '#9a7a52', blink: T.glow, slide: '#c9a24a', lift: '#d65a8a' }[q.kind];
      if (q.kind === 'blink') {
        const cm = new THREE.MeshStandardMaterial({ color: lighten(T.glow, 0.3), emissive: T.glow, emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.15 });
        const b = new THREE.Mesh(new THREE.BoxGeometry(q.hw * 2, 0.45, q.hd * 2), cm); b.position.y = q.top - 0.22; b.castShadow = true; g.add(b);
        P.cm = cm; P.blink = { period: 3.3 - 0.6 * o.d, on: 2.1 - 0.4 * o.d, phase: R(0, 3) }; blinks.push(P);
      } else slabAt(g, q.hw * 2, q.hd * 2, q.top, col, 0.45);
      if (q.kind === 'crumble') { // 금 간 돌: 밟으면 흔들리다가 떨어진다
        for (let i = 0; i < 3; i++) { const c = box(q.hw * 1.6, 0.03, 0.06, '#3a2a1a'); c.position.set(0, q.top + 0.01, R(-q.hd * 0.6, q.hd * 0.6)); c.rotation.y = R(-0.6, 0.6); c.castShadow = false; g.add(c); }
        P.crumble = { life: S.crumble * R(0.9, 1.15), t: 0, down: 0 }; crumbles.push(P);
      }
      if (q.kind === 'slide') {
        P.move = { axis: q.ax, base: q.ax === 'x' ? q.x : q.z, amp: q.amp, speed: S.slideSpd * R(0.85, 1.15), phase: R(0, 6) }; P.dx = 0; P.dz = 0;
        for (const s of [-1, 1]) { const ar = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 3), mat('#ffffff')); ar.rotation[q.ax === 'x' ? 'z' : 'x'] = (q.ax === 'x' ? -s : s) * Math.PI / 2; ar.position.set(q.ax === 'x' ? s * 0.55 : 0, q.top + 0.1, q.ax === 'z' ? s * 0.55 : 0); g.add(ar); }
        slides.push(P);
      }
      if (q.kind === 'lift') { const amp = 0.7 + 0.5 * o.d; P.lift = { base: q.top - amp * 0.3, amp, speed: R(1.0, 1.5) + 0.5 * o.d, phase: R(0, 6) }; lifts.push(P); }
      compact(g);
    }
    platforms.push(P);
  }

  const entry = { x: pl.xa, z: hw + 2.4, top: 0, entry: true };
  const exit = { x: pl.xb, z: -hw - 2.4, top: 0, exit: true };
  const isl = platforms.find((p) => p.kind === 'island');
  const flyAt = [0.3, 0.72].map((f) => platforms[Math.min(platforms.length - 1, Math.floor(f * platforms.length))]).map((p) => [p.x, p.z]);

  const C = {
    shape: pl.shape, hw, z0: -hw, z1: hw, platforms, colliders, entry, exit, checkpoints: [entry, ...cps, exit],
    islandSpots: isl ? [[isl.x - 1.4, isl.z], [isl.x + 1.4, isl.z + 0.8]] : [], flySpots: flyAt,
    inPit: (x, z) => Math.abs(z) < hw,
    onIsland: (x, z, pad = 0) => Boolean(isl && Math.abs(x - isl.x) < isl.hw - pad && Math.abs(z - isl.z) < isl.hd - pad),
    // ctx: { px, pz, py, plat } (던전 좌표). 함정에 맞으면 [{ dmg(배수), fx, fz }]를 돌려준다
    update(t, dt, ctx) {
      const hits = [];
      for (const p of slides) { const m = p.move; const v = m.base + Math.sin(t * m.speed + m.phase) * m.amp;
        if (m.axis === 'x') { p.dx = v - p.x; p.dz = 0; p.x = v; p.g.position.x = v; } else { p.dz = v - p.z; p.dx = 0; p.z = v; p.g.position.z = v; } }
      for (const p of lifts) { const L = p.lift; const ny = L.base + Math.sin(t * L.speed + L.phase) * L.amp; const dy = ny - p.top; p.top = ny; p.bot = ny - 0.45; p.g.position.y += dy; }
      for (const p of blinks) {
        const B = p.blink; const u = ((t + B.phase) % B.period + B.period) % B.period;
        p.off = u >= B.on;
        p.g.visible = !p.off && !(u > B.on - 0.7 && Math.floor(u * 10) % 2 === 0);
      }
      for (const p of crumbles) {
        const c = p.crumble;
        if (p.off) { c.down += dt; p.g.position.y -= dt * (4 + c.down * 14); if (c.down > 3.2) { p.off = false; c.t = 0; c.down = 0; p.g.position.set(p.x, 0, p.z); p.g.visible = true; } else if (c.down > 1.2) p.g.visible = false; continue; }
        if (ctx.plat === p && c.t === 0) c.t = 0.0001;
        if (c.t > 0) { c.t += dt; const j = Math.min(0.09, c.t * 0.12); p.g.position.x = p.x + (Math.random() - 0.5) * j; p.g.position.z = p.z + (Math.random() - 0.5) * j; if (c.t >= c.life) { p.off = true; c.down = 0; } }
      }
      for (const sp of spins) {
        sp.a += sp.spd * dt; sp.arm.rotation.y = sp.a; sp.cd = Math.max(0, sp.cd - dt);
        const P = sp.P; const dx = ctx.px - P.x; const dz = ctx.pz - P.z; const rho = Math.hypot(dx, dz);
        if (sp.cd > 0 || rho > sp.len + 0.45 || ctx.py < P.top - 0.3 || ctx.py > P.top + 0.95) continue;
        const ang = Math.atan2(dx, dz);
        for (const arm of [sp.a, sp.a + Math.PI]) {
          const dl = wrap(ang - arm);
          if (Math.abs(dl) < Math.PI / 2 && rho * Math.abs(Math.sin(dl)) < 0.5) {
            sp.cd = 0.9;
            const tx = Math.cos(arm) * Math.sign(sp.spd); const tz = -Math.sin(arm) * Math.sign(sp.spd); // 막대가 쓸고 가는 방향
            hits.push({ dmg: sp.dmg, fx: ctx.px - tx, fz: ctx.pz - tz, kind: 'spin' });
            break;
          }
        }
      }
      for (const f of flames) {
        const n = Math.floor((t + f.phase) / f.period); const u = (t + f.phase) - n * f.period;
        const warnT = f.period - 1.9; const burnT = f.period - 1.0;
        const burning = u >= burnT;
        f.warn.material.opacity = u >= warnT && !burning ? 0.25 + 0.35 * (Math.sin(t * 24) > 0 ? 1 : 0) : 0;
        f.fire.visible = burning;
        if (burning) { const k = Math.min(1, (u - burnT) * 6); f.fire.scale.set(1, k * (0.9 + Math.sin(t * 40) * 0.1), 1); f.fm.opacity = 0.85; }
        const P = f.P;
        if (burning && f.hitN !== n && Math.abs(ctx.px - P.x) < P.hw + 0.2 && Math.abs(ctx.pz - P.z) < P.hd + 0.2 && ctx.py > P.top - 0.4 && ctx.py < P.top + 2.4) {
          f.hitN = n; hits.push({ dmg: f.dmg, fx: P.x, fz: P.z, kind: 'fire' });
        }
      }
      return hits;
    },
  };
  return C;
}
