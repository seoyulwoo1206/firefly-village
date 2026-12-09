// 던전 만들기: 테마(이끼·수로·광산·서리·등대·수련장 + v5.16 뿌리 굴·해적 소굴·수정굴·얼음 궁전·화산 심장)와 층에 따라 매번 새로 짓는다.
import * as THREE from '../vendor/three.mjs';
import { box, mat, makeRock, makeLabel } from './models.js';
import { mergeStatic } from './merge.js';
import { DUNGEONS } from './data.js?v=5.18';
import { buildChasm, pitDifficulty } from './chasm.js?v=5.18';

const R = Math.random;
const CRYSTAL_C = ['#8fd8ff', '#c9a0ff', '#ff9ad0', '#9dffd8', '#fff3a8']; // 별빛 수정굴의 수정 빛깔
function cyl(rt, rb, h, color, seg = 12, opts) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, opts)); m.castShadow = true; m.receiveShadow = true; return m; }
function put(parent, obj, x, y, z, ry = 0) { obj.position.set(x, y, z); if (ry) obj.rotation.y = ry; parent.add(obj); return obj; }

function floorMesh(size, color, rng, circle = 0, geo0 = null) {
  const geo = geo0 ?? (circle ? new THREE.CircleGeometry(circle, 64) : new THREE.PlaneGeometry(size, size, 48, 48));
  geo.rotateX(-Math.PI / 2);
  const fc = []; const c = new THREE.Color();
  for (let i = 0; i < geo.attributes.position.count; i++) { c.set(color).offsetHSL(0, 0, (rng() - 0.5) * 0.06); fc.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  m.receiveShadow = true; m.userData.keep = true;
  return m;
}
function glowShroom(color) {
  const g = new THREE.Group();
  put(g, cyl(0.06, 0.08, 0.4, '#e8e0d0', 6), 0, 0.2, 0);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(color, { emissive: color, emissiveIntensity: 1.3 }));
  cap.position.y = 0.38; g.add(cap);
  return g;
}
function hazardDisc(kind, r) {
  const col = kind === 'lava' ? ['#ff7a1a', '#ff3a00', 2.2] : kind === 'poison' ? ['#7dff5a', '#2fae2a', 1.4] : ['#b06aff', '#6a2ad6', 1.2];
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshStandardMaterial({ color: col[0], emissive: col[1], emissiveIntensity: col[2], roughness: 0.3, transparent: true, opacity: 0.92 }));
  m.rotation.x = -Math.PI / 2; m.userData.keep = true;
  return m;
}
function chestMesh() {
  const g = new THREE.Group();
  put(g, box(1.3, 0.7, 0.9, '#8a5a2c'), 0, 0.35, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.7, -0.45);
  put(lid, box(1.34, 0.35, 0.94, '#a8703f'), 0, 0.17, 0.45);
  g.add(lid);
  put(g, box(0.2, 0.3, 0.06, '#ffd23f', { metalness: 0.7, roughness: 0.3 }), 0, 0.62, 0.47);
  for (const s of [-1, 1]) put(g, box(0.12, 0.74, 0.94, '#ffd23f', { metalness: 0.7, roughness: 0.3 }), s * 0.5, 0.36, 0);
  g.userData.lid = lid; g.userData.keep = true;
  return g;
}

// 바닥: 가운데 낭떠러지(|z| < pit)를 비워 두고 깐다
function floorWithPit(root, size, color, rng, pit, circle = 0) {
  if (!pit) { put(root, floorMesh(size, color, rng, circle), 0, 0, 0); return; }
  for (const s of [-1, 1]) {
    let geo;
    if (circle) { // 원을 가로로 자른 조각 (도형 y가 바닥의 -z가 된다)
      const a0 = Math.asin(Math.min(1, pit / circle)); const sh = new THREE.Shape();
      sh.moveTo(Math.cos(a0) * circle, pit); sh.absarc(0, 0, circle, a0, Math.PI - a0, false); sh.lineTo(Math.cos(a0) * circle, pit);
      geo = new THREE.ShapeGeometry(sh, 40); if (s > 0) geo.scale(1, -1, 1);
      if (s > 0 && geo.index) geo.setIndex(Array.from(geo.index.array).reverse()); // 뒤집었으니 면 방향도 되돌린다
    } else { const d = size / 2 - pit; geo = new THREE.PlaneGeometry(size, d, 48, 24); geo.translate(0, -s * (pit + d / 2), 0); }
    put(root, floorMesh(0, color, rng, 0, geo), 0, 0, 0);
  }
}

export function buildDungeon(group, id, floor, opts = {}) {
  const T = DUNGEONS[id];
  const rng = R;
  const root = new THREE.Group();
  const D = { id, T, floor, layout: T.layout, half: 34, circle: 0, colliders: [], hazards: [], chests: [], nodeSpots: [], plan: [], lights: [], slippery: T.hazard === 'ice' };
  const isBossFloor = T.boss && floor >= 3;
  // 낭떠러지 파쿠르 구간 (수련장 빼고 모든 층). 던전 레벨이 높고 층이 깊을수록 어렵다
  const pitHW = T.layout === 'arena' ? 0 : T.layout === 'cave' ? 9 + rng() * 1.8 : T.layout === 'maze' ? 6.8 : 8 + 2.5 * Math.max(0, Math.min(1, (T.lv - 12) / 8)); // v5.17: 높은 레벨 탑은 낭떠러지가 더 넓다 (Lv 12 8칸 → Lv 20 10.5칸)
  const taken = [];
  const free = (x, z, r) => {
    if (pitHW && Math.abs(z) < pitHW + r + 1.2) return false;
    if (D.circle ? Math.hypot(x, z) > D.circle - r - 1 : Math.max(Math.abs(x), Math.abs(z)) > D.half - r - 1) return false;
    for (const [tx, tz, tr] of taken) if (Math.hypot(x - tx, z - tz) < r + tr) return false;
    for (const c of D.colliders) {
      if (c.hw) { if (Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r) return false; }
      else if (Math.hypot(x - c.x, z - c.z) < c.r + r) return false;
    }
    return true;
  };
  const randSpot = (r, tries = 60) => {
    for (let i = 0; i < tries; i++) {
      const lim = (D.circle || D.half) - 2;
      const x = (rng() - 0.5) * 2 * lim; const z = (rng() - 0.5) * 2 * lim;
      if (free(x, z, r)) return [x, z];
    }
    return null;
  };

  if (T.layout === 'cave') {
    D.start = { x: 0, z: 27 }; D.far = { x: 0, z: -26 };
    floorWithPit(root, D.half * 2 + 10, T.floorC, rng, pitHW);
    for (let i = 0; i < 46; i++) {
      const pr = 0.8 + rng() * 2.4; const pz = (rng() - 0.5) * D.half * 2;
      if (Math.abs(pz) < pitHW + pr) continue;
      const m = new THREE.Mesh(new THREE.CircleGeometry(pr, 12), mat(T.patch, { roughness: 1 }));
      m.rotation.x = -Math.PI / 2; m.position.set((rng() - 0.5) * D.half * 2, 0.02 + i * 0.0004, pz); m.receiveShadow = true; root.add(m);
    }
    for (let i = -D.half - 2; i <= D.half + 2; i += 3.6) {
      for (const [x, z] of [[i, -D.half - 3], [i, D.half + 3], [-D.half - 3, i], [D.half + 3, i]]) {
        const r = makeRock(rng, T.wallC); r.scale.set(3.3, 5 + rng() * 4, 3.3); r.position.set(x, 0, z); root.add(r);
      }
    }
    taken.push([D.start.x, D.start.z, 9], [D.far.x, D.far.z, isBossFloor ? 12 : 7]);
    for (let i = 0; i < 22; i++) {
      const s = 1.4 + rng() * 1.8; const p = randSpot(s + 1.2);
      if (!p) continue;
      const r = makeRock(rng, T.wallC); r.scale.set(s, s * (1.5 + rng() * 2), s); r.position.set(p[0], 0, p[1]); root.add(r);
      D.colliders.push({ x: p[0], z: p[1], r: s * 0.9, h: s * 2.2 });
      if (id === 'crystal' && rng() < 0.8) { const cc = CRYSTAL_C[i % CRYSTAL_C.length]; for (let k = 0; k < 3; k++) { const ic = new THREE.Mesh(new THREE.OctahedronGeometry(0.4 + rng() * 0.25, 0), mat(cc, { emissive: cc, emissiveIntensity: 1.1, roughness: 0.1 })); ic.scale.set(1, 2.4 + rng() * 1.6, 1); ic.position.set(p[0] + Math.cos(k * 2.1) * s * 0.75, 0.9 + rng() * 0.8, p[1] + Math.sin(k * 2.1) * s * 0.75); ic.rotation.set(Math.sin(k * 2.1) * 0.4, 0, -Math.cos(k * 2.1) * 0.4); root.add(ic); } }
      if (id === 'magma' && rng() < 0.6) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3 + rng() * 2.5, 5), mat('#1e1820', { metalness: 0.7, roughness: 0.18 })); sp.position.set(p[0] + s * 0.8, 1.4, p[1] - s * 0.4); sp.rotation.z = -0.25; sp.castShadow = true; root.add(sp); }
      if (id === 'frost' && rng() < 0.7) { const ic = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mat('#dff6ff', { emissive: '#4fc0ff', emissiveIntensity: 0.9, roughness: 0.1 })); ic.scale.set(1, 3, 1); ic.position.set(p[0] + s * 0.7, 1.2, p[1] + s * 0.3); ic.rotation.z = 0.3; root.add(ic); }
    }
    if (id === 'root') { // 천장에서 내려와 바닥을 가로지르는 굵은 뿌리, 빛나는 열매
      for (let i = 0; i < 12; i++) {
        const p = randSpot(2.4); if (!p) continue;
        const a = rng() * Math.PI; const span = 2.6 + rng() * 2.2; const hgt = 3 + rng() * 2.5; const ex = Math.cos(a) * span; const ez = Math.sin(a) * span;
        if (!free(p[0] + ex, p[1] + ez, 0.8) || !free(p[0] - ex, p[1] - ez, 0.8)) continue;
        const pts = [new THREE.Vector3(-ex, -0.3, -ez), new THREE.Vector3(-ex * 0.55, hgt * 0.8, -ez * 0.55), new THREE.Vector3(0, hgt, 0), new THREE.Vector3(ex * 0.55, hgt * 0.8, ez * 0.55), new THREE.Vector3(ex, -0.3, ez)];
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.3 + rng() * 0.16, 7), mat('#7a5632', { roughness: 0.95 })); tube.castShadow = true; tube.position.set(p[0], 0, p[1]); root.add(tube);
        const fr = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat('#eaffb0', { emissive: T.glow, emissiveIntensity: 2 })); fr.position.set(p[0], hgt - 0.6, p[1]); root.add(fr);
        for (const s of [-1, 1]) D.colliders.push({ x: p[0] + s * ex, z: p[1] + s * ez, r: 0.5, h: 2 });
        taken.push([p[0] + ex, p[1] + ez, 0.9], [p[0] - ex, p[1] - ez, 0.9]);
      }
    }
    if (id === 'magma') { // 바닥의 달아오른 금
      const crack = mat('#ff8a2a', { emissive: '#ff4a00', emissiveIntensity: 1.6, roughness: 0.4 });
      for (let i = 0; i < 26; i++) { const x = (rng() - 0.5) * D.half * 1.9; const z = (rng() - 0.5) * D.half * 1.9; if (Math.abs(z) < pitHW + 2.5) continue; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16 + rng() * 0.12, 2 + rng() * 3.5), crack); m.rotation.set(-Math.PI / 2, 0, rng() * Math.PI); m.position.set(x, 0.03, z); root.add(m); }
    }
    if (id === 'ember') { // 선로와 버팀목
      const rl = 28 - pitHW;
      for (const s of [-1, 1]) for (const t of [-1, 1]) put(root, box(0.14, 0.12, rl, '#8a8a92', { metalness: 0.7 }), s * 0.6, 0.07, t * (pitHW + rl / 2));
      for (let z = -27; z <= 27; z += 2.2) if (Math.abs(z) > pitHW + 0.3) put(root, box(1.9, 0.08, 0.3, '#4a3020'), 0, 0.04, z);
    }
  } else if (T.layout === 'maze') {
    const N = 5; const CS = (D.half * 2) / N; const WH = 5.5; const TH = 1.4;
    D.start = { x: 0, z: D.half - CS / 2 }; D.far = { x: 0, z: -D.half + CS / 2 };
    floorWithPit(root, D.half * 2 + 4, T.floorC, rng, pitHW);
    // 미로: 깊이 우선으로 벽 허물기
    const open = new Set(); const key = (a, b, c, d) => (a < c || (a === c && b < d) ? `${a},${b}|${c},${d}` : `${c},${d}|${a},${b}`);
    const seen = new Set(['2,4']); const stack = [[2, 4]];
    while (stack.length) {
      const [cx, cz] = stack[stack.length - 1];
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [cx + dx, cz + dz]).filter(([x, z]) => x >= 0 && z >= 0 && x < N && z < N && !seen.has(`${x},${z}`));
      if (!nb.length) { stack.pop(); continue; }
      const [nx, nz] = nb[Math.floor(rng() * nb.length)];
      open.add(key(cx, cz, nx, nz)); seen.add(`${nx},${nz}`); stack.push([nx, nz]);
    }
    for (let i = 0; i < 7; i++) { const x = Math.floor(rng() * (N - 1)); const z = Math.floor(rng() * N); if (rng() < 0.5) open.add(key(x, z, x + 1, z)); else if (z < N - 1) open.add(key(x, z, x, z + 1)); }
    // 가운데 줄은 낭떠러지: 그 양옆 줄은 가로로 다 트여 있어야 어디서든 입구·출구로 갈 수 있다
    for (let x = 0; x < N - 1; x++) { open.add(key(x, 1, x + 1, 1)); open.add(key(x, 3, x + 1, 3)); }
    if (isBossFloor) for (const [a, b, c, d] of [[1, 0, 2, 0], [2, 0, 3, 0], [1, 1, 2, 1], [2, 1, 3, 1], [1, 0, 1, 1], [2, 0, 2, 1], [3, 0, 3, 1]]) open.add(key(a, b, c, d));
    const wall = (x, z, hw, hd) => {
      if (hd < 10 && Math.abs(z) - hd < pitHW - 0.05) return; // 낭떠러지 안의 벽은 없다
      put(root, box(hw * 2, WH, hd * 2, T.wallC), x, WH / 2, z);
      put(root, box(hw * 2 + 0.2, 0.4, hd * 2 + 0.2, '#3f4a46'), x, WH - 0.1, z);
      D.colliders.push({ x, z, hw, hd, h: WH });
    };
    const cc = (i) => -D.half + CS * (i + 0.5);
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      if (x < N - 1 && !open.has(key(x, z, x + 1, z))) wall(cc(x) + CS / 2, cc(z), TH / 2, CS / 2 + TH / 2);
      if (z < N - 1 && !open.has(key(x, z, x, z + 1))) wall(cc(x), cc(z) + CS / 2, CS / 2 + TH / 2, TH / 2);
    }
    wall(0, -D.half - 0.7, D.half + 1.4, 0.7); wall(0, D.half + 0.7, D.half + 1.4, 0.7); wall(-D.half - 0.7, 0, 0.7, D.half + 1.4); wall(D.half + 0.7, 0, 0.7, D.half + 1.4);
    // 물길과 배관
    for (let i = 0; i < 5; i++) { const wz = cc(Math.floor(rng() * N)); if (Math.abs(wz) < pitHW + CS * 0.4) continue; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, CS * 0.8), mat('#2fa39a', { emissive: '#1a6a60', emissiveIntensity: 0.6, roughness: 0.15 })); m.rotation.x = -Math.PI / 2; m.position.set(cc(i) + 3, 0.03, wz); root.add(m); }
    for (let i = 0; i < 8; i++) { const p = cyl(0.3, 0.3, CS * 0.7, '#7a6a4a', 8, { metalness: 0.6, roughness: 0.4 }); p.rotation.z = Math.PI / 2; put(root, p, cc(Math.floor(rng() * N)), 4.2, cc(Math.floor(rng() * N)) + CS / 2 - 1.2); }
    taken.push([D.start.x, D.start.z, 6], [D.far.x, D.far.z, isBossFloor ? 12 : 5]);
    if (id === 'cove') { // 해적 소굴: 통·나무 상자·금화 더미·등불
      const gold = mat('#ffd23f', { metalness: 0.75, roughness: 0.25, emissive: '#ffb000', emissiveIntensity: 0.5 });
      for (let i = 0; i < 16; i++) {
        const p = randSpot(1.3); if (!p) continue;
        if (i % 3 === 0) { for (let k = 0; k < 12; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.14 + rng() * 0.1, 8, 6), gold); c.scale.y = 0.55; c.position.set(p[0] + (rng() - 0.5) * 1.3, 0.08 + (k < 4 ? 0.2 : 0), p[1] + (rng() - 0.5) * 1.3); root.add(c); } continue; }
        if (i % 3 === 1) { put(root, cyl(0.45, 0.45, 1.1, '#8a5a32', 12), p[0], 0.55, p[1]); for (const y of [0.3, 0.8]) put(root, cyl(0.47, 0.47, 0.08, '#3a2a1c', 12), p[0], y, p[1]); D.colliders.push({ x: p[0], z: p[1], r: 0.5, h: 1.1 }); }
        else { put(root, box(1.2, 1.2, 1.2, '#a8743e'), p[0], 0.6, p[1], rng()); put(root, box(1.26, 0.14, 1.26, '#573a24'), p[0], 1.0, p[1], 0); D.colliders.push({ x: p[0], z: p[1], r: 0.75, h: 1.2 }); }
        taken.push([p[0], p[1], 1.1]);
      }
      for (let i = 0; i < 10; i++) { const x = cc(Math.floor(rng() * N)); const z = cc(Math.floor(rng() * N)); if (Math.abs(z) < pitHW + 1) continue; put(root, cyl(0.03, 0.03, 1.2, '#3a2a1c', 5), x, WH - 0.7, z); const lan = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat('#fff3c4', { emissive: T.light, emissiveIntensity: 2.2 })); lan.position.set(x, WH - 1.4, z); root.add(lan); }
    }
  } else {
    // 둥근 방: 등대 지하(tower), 수련장(arena)
    const arena = T.layout === 'arena';
    D.circle = arena ? 17 : 27; D.half = D.circle;
    D.start = { x: 0, z: D.circle - 6 }; D.far = { x: 0, z: -(D.circle - 7) };
    floorWithPit(root, 0, T.floorC, rng, pitHW, D.circle + 1);
    const icy = id === 'glacier'; // 얼음 궁전은 보랏빛 대신 얼음빛
    for (const [r, c] of arena ? [[16.6, T.wallC], [11, '#b9a070']] : icy ? [[26.4, '#dff6ff'], [18, '#4f7fa8'], [9, '#dff6ff']] : [[26.4, '#6a52a0'], [18, '#241c33'], [9, '#6a52a0']]) {
      if (r <= pitHW + 0.4) continue;
      const a0 = pitHW ? Math.asin(pitHW / (r - 0.35)) : 0; // 낭떠러지에 걸치는 부분은 빼고 두 조각으로
      for (const st of pitHW ? [a0, Math.PI + a0] : [0]) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.35, r, 48, 1, st, pitHW ? Math.PI - 2 * a0 : Math.PI * 2), mat(c, { roughness: 0.6 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; root.add(ring);
      }
    }
    const wallH = arena ? 3 : 14;
    const wallM = new THREE.Mesh(new THREE.CylinderGeometry(D.circle + 1, D.circle + 1, wallH, 48, 1, true), new THREE.MeshStandardMaterial({ color: T.wallC, side: THREE.BackSide, roughness: 0.9 }));
    wallM.position.y = wallH / 2; wallM.userData.keep = true; root.add(wallM);
    const n = arena ? 10 : 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2; const x = Math.cos(a) * (D.circle + 0.2); const z = Math.sin(a) * (D.circle + 0.2);
      put(root, cyl(0.7, 0.8, wallH, arena ? '#8a2a22' : icy ? '#7fb0d0' : '#3a2f52', 10), x, wallH / 2, z);
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat('#fff3c4', { emissive: T.light, emissiveIntensity: 2 })); lan.position.set(x * 0.95, arena ? 2.6 : 4.5, z * 0.95); root.add(lan);
    }
    if (!arena) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39; const x = Math.cos(a) * 14; const z = Math.sin(a) * 14;
        if (Math.abs(z) < pitHW + 2) continue;
        put(root, cyl(1.1, 1.3, 9, icy ? '#bfe8ff' : '#4a3f66', icy ? 6 : 10, icy ? { emissive: '#3fa8ff', emissiveIntensity: 0.3, roughness: 0.1 } : undefined), x, 4.5, z);
        put(root, cyl(1.5, 1.5, 0.5, icy ? '#f6fcff' : '#6a52a0', icy ? 6 : 10), x, 0.25, z);
        D.colliders.push({ x, z, r: 1.4, h: 9 });
      }
      for (let i = 0; i < 14; i++) { const p = randSpot(1); if (!p) continue; const cndl = new THREE.Group(); put(cndl, cyl(0.1, 0.12, 0.6, '#f1e6cf', 6), 0, 0.3, 0); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), mat('#fff3c4', { emissive: T.light, emissiveIntensity: 2.5 })); fl.position.y = 0.72; cndl.add(fl); put(root, cndl, p[0], 0, p[1]); }
    }
    taken.push([D.start.x, D.start.z, 6], [D.far.x, D.far.z, isBossFloor ? 10 : 5]);
    if (icy) for (let i = 0; i < 12; i++) { // 얼음 결정 무리
      const p = randSpot(1.4); if (!p) continue;
      for (let k = 0; k < 3; k++) { const ic = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 + rng() * 0.3, 0), mat('#dff8ff', { emissive: '#5fd0ff', emissiveIntensity: 1, roughness: 0.1 })); ic.scale.y = 2.2 + rng() * 1.8; ic.position.set(p[0] + (k - 1) * 0.5, 0.7 + rng() * 0.4, p[1] + (rng() - 0.5) * 0.6); ic.rotation.z = (k - 1) * 0.3; ic.castShadow = true; root.add(ic); }
      D.colliders.push({ x: p[0], z: p[1], r: 0.8, h: 2 }); taken.push([p[0], p[1], 1.2]);
    }
  }

  // 빛나는 버섯·촛불 장식
  if (T.layout !== 'arena') for (let i = 0; i < 34; i++) { const p = randSpot(0.5); if (!p) continue; const g = glowShroom(T.glow); g.scale.setScalar(0.8 + rng()); put(root, g, p[0], 0, p[1]); }

  // 위험 지대
  if (T.hazard === 'lava' || T.hazard === 'poison') {
    const n = (T.hazard === 'lava' ? 7 : 6) + floor;
    for (let i = 0; i < n; i++) {
      const r = T.hazard === 'lava' ? 2 + rng() * 1.8 : 1.6 + rng() * 1.2; const p = randSpot(r + 1);
      if (!p) continue;
      const m = hazardDisc(T.hazard, r); m.position.set(p[0], 0.05, p[1]); root.add(m);
      D.hazards.push({ x: p[0], z: p[1], r, kind: T.hazard, mesh: m });
      taken.push([p[0], p[1], r]);
    }
  }
  // 캘 수 있는 광맥
  if (T.node) for (let i = 0; i < 9 + floor; i++) { const p = randSpot(1.6); if (p) { D.nodeSpots.push(p); taken.push([p[0], p[1], 1.5]); } }
  // 보물 상자
  if (T.layout !== 'arena') for (let i = 0; i < (isBossFloor ? 1 : 2); i++) {
    const p = randSpot(2); if (!p || Math.hypot(p[0] - D.start.x, p[1] - D.start.z) < 16) continue;
    const m = chestMesh(); m.position.set(p[0], 0, p[1]); m.rotation.y = rng() * 6; root.add(m);
    D.chests.push({ x: p[0], z: p[1], mesh: m, open: false });
    D.colliders.push({ x: p[0], z: p[1], r: 0.8, h: 1 }); taken.push([p[0], p[1], 2]);
  }

  // 나가는 문
  const portal = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.25, 12, 36), new THREE.MeshStandardMaterial({ color: '#9bf', emissive: '#6af', emissiveIntensity: 2 }));
  portal.position.set(D.start.x, 2.4, D.start.z + 3.4); portal.userData.keep = true; root.add(portal);
  const pl = new THREE.PointLight('#8cf', 4, 16); pl.position.set(D.start.x, 2.5, D.start.z + 2.4); root.add(pl);
  const exitLabel = makeLabel(floor > 1 && T.layout !== 'arena' ? '↩ 밖으로' : '↩ 도시로', '#bfe3ff'); exitLabel.position.set(D.start.x, 5.4, D.start.z + 3.4); exitLabel.scale.set(3, 0.75, 1); root.add(exitLabel);
  D.exit = { x: D.start.x, z: D.start.z + 2.2 };

  // 아래층 계단 (또는 보스 자리)
  if (T.layout !== 'arena') {
    if (isBossFloor) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(7, 7.4, 48), new THREE.MeshBasicMaterial({ color: T.light, transparent: true, opacity: 0.45 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(D.far.x, 0.04, D.far.z); ring.userData.keep = true; root.add(ring);
      D.bossAt = [D.far.x, D.far.z];
    } else {
      const st = new THREE.Group();
      for (let i = 0; i < 4; i++) put(st, box(3.2, 0.3, 0.8, '#2a2630'), 0, 0.15 - i * 0.02, -i * 0.75);
      put(st, box(3.6, 0.2, 3.4, '#050308'), 0, 0.06, -1.1);
      for (const s of [-1, 1]) put(st, cyl(0.3, 0.36, 3.2, T.wallC, 8), s * 2, 1.6, 0.3);
      put(st, box(4.6, 0.5, 0.6, T.wallC), 0, 3.4, 0.3);
      const seal = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.1), new THREE.MeshBasicMaterial({ color: '#ff4a4a', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
      seal.position.set(0, 1.6, 0.3); seal.userData.keep = true; st.add(seal);
      st.userData.keep = true; st.position.set(D.far.x, 0, D.far.z); root.add(st);
      const sl = makeLabel('🔒 아래층', '#ffb0b0'); sl.position.set(D.far.x, 4.6, D.far.z); sl.scale.set(3, 0.75, 1); root.add(sl);
      D.stairs = { x: D.far.x, z: D.far.z + 1.2, open: false, seal, label: sl };
      D.colliders.push({ x: D.far.x - 2, z: D.far.z + 0.3, r: 0.5, h: 3 }, { x: D.far.x + 2, z: D.far.z + 0.3, r: 0.5, h: 3 });
    }
  }

  // 낭떠러지 파쿠르 구간
  if (pitHW) {
    const d = pitDifficulty(T.lv, floor); // v5.17: 던전 레벨이 높을수록, 층이 깊을수록 어렵다 (Lv 1 1층 0 ~ Lv 20 3층 1)
    const extent = D.circle ? (z) => Math.sqrt(Math.max(0, D.circle * D.circle - z * z)) - 0.6 : () => D.half - 0.6;
    D.pit = buildChasm(root, { rng, d, hw: pitHW, extent, circle: D.circle, flavor: id, theme: T, avoid: opts.avoidShape, island: !isBossFloor || T.layout === 'cave' });
    if (D.pit) D.colliders.push(...D.pit.colliders);
  }

  // 몬스터 배치 계획
  if (T.layout === 'arena') D.plan = [];
  else {
    const mult = isBossFloor ? 0.6 : 1 + (floor - 1) * 0.2;
    for (const [spec, cnt] of T.mobs) {
      const n = Math.max(1, Math.round(cnt * mult));
      for (let i = 0; i < n; i++) {
        let p = null;
        for (let k = 0; k < 30 && !p; k++) { const q = randSpot(1.6); if (q && Math.hypot(q[0] - D.start.x, q[1] - D.start.z) > 15 && (!isBossFloor || Math.hypot(q[0] - D.far.x, q[1] - D.far.z) > 11)) p = q; }
        if (p) D.plan.push({ spec, x: p[0], z: p[1] });
      }
    }
    if (D.pit) { // 낭떠러지 위: 섬을 지키는 몬스터와 발판 사이를 날아다니는 몬스터
      const ground = T.mobs.map((m) => m[0]).filter((s) => !/^(bat|wisp)/.test(s));
      const fly = T.mobs.map((m) => m[0]).filter((s) => /^(bat|wisp)/.test(s));
      const nIsl = D.pit.d >= 0.35 ? 2 : 1;
      D.pit.islandSpots.slice(0, nIsl).forEach(([x, z]) => D.plan.push({ spec: ground[Math.floor(rng() * ground.length)], x, z, pit: true }));
      if (fly.length) D.pit.flySpots.slice(0, D.pit.d >= 0.45 ? 2 : 1).forEach(([x, z]) => D.plan.push({ spec: fly[Math.floor(rng() * fly.length)], x, z, pit: true }));
    }
    if (isBossFloor) D.plan.push({ spec: T.boss, x: D.far.x, z: D.far.z, boss: true });
    D.needKills = isBossFloor ? Infinity : Math.max(3, Math.ceil(D.plan.length * 0.55));
  }

  const merged = mergeStatic(root, 200);
  group.add(merged);
  D.root = merged; D.portal = portal;
  D.openStairs = () => {
    if (!D.stairs || D.stairs.open) return;
    D.stairs.open = true; D.stairs.seal.visible = false;
    const old = D.stairs.label; const nl = makeLabel('⬇ 아래층으로', '#bfffd0'); nl.position.copy(old.position); nl.scale.copy(old.scale);
    old.parent.add(nl); old.parent.remove(old); old.material.map.dispose(); old.material.dispose(); D.stairs.label = nl;
  };
  D.update = (t) => {
    portal.rotation.z = t * 0.6;
    for (const h of D.hazards) h.mesh.material.emissiveIntensity = (h.kind === 'lava' ? 2 : 1.2) + Math.sin(t * 3 + h.x) * 0.5;
    if (D.stairs && !D.stairs.open) D.stairs.seal.material.opacity = 0.35 + Math.sin(t * 4) * 0.12;
  };
  return D;
}
