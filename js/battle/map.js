// 대전 전용 섬 "별똥섬": 판마다 씨앗(seed)으로 지형·마을·상자 자리가 새로 정해진다.
// 같은 씨앗이면 모든 사람 화면에서 똑같이 만들어진다.
import * as THREE from '../../vendor/three.mjs';
import { makeTree, makeRock, makeBush, mat, box } from '../models.js?v=4.10';
import { mergeStatic } from '../merge.js';
import { rollFloor, rollWeapon, rollUse } from './items.js?v=3';

export const ISLE_R = 190; // 땅 끝 (바다는 더 바깥)
export const MAP_HALF = 225;

export function rngOf(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const POI_NAMES = {
  village: ['버섯 마을', '등불 마을', '조약돌 마을', '풍차 마을'],
  ruins: ['돌기둥 유적', '이끼 신전'],
  fort: ['바위 요새', '깃발 성벽'],
  camp: ['숲속 캠프', '호숫가 오두막', '낚시꾼 쉼터'],
  light: ['별빛 등대'],
};

// 섬을 네 구역으로 나눈다 (가운데는 늘 풀밭)
export const BIOMES = [
  { id: 'meadow', name: '풀밭', g1: '#6cbf55', g2: '#4f9a45' },
  { id: 'autumn', name: '단풍 숲', g1: '#d6a94e', g2: '#bd843a' },
  { id: 'snow', name: '눈밭', g1: '#f6f9fd', g2: '#dce7f2' },
  { id: 'desert', name: '모래 언덕', g1: '#efd493', g2: '#deba76' },
];
const M3 = (geo, color, opts) => { const o = new THREE.Mesh(geo, mat(color, opts)); o.castShadow = true; o.receiveShadow = true; return o; };
function leafTree(rng, colors) {
  const g = new THREE.Group(); const h = 1.8 + rng() * 1.4;
  const trunk = M3(new THREE.CylinderGeometry(0.22, 0.36, h, 10), '#6b4630', { roughness: 0.95 }); trunk.position.y = h / 2; g.add(trunk);
  for (let i = 0; i < 6; i++) { const leaf = M3(new THREE.IcosahedronGeometry(0.7 + rng() * 0.6, 2), colors[Math.floor(rng() * colors.length)], { roughness: 0.85 }); leaf.position.set((rng() - 0.5) * 1.6, h + 0.4 + rng() * 1.2, (rng() - 0.5) * 1.6); g.add(leaf); }
  return g;
}
function snowPine(rng) {
  const g = new THREE.Group(); const h = 1.6 + rng() * 1.2;
  const trunk = M3(new THREE.CylinderGeometry(0.2, 0.32, h, 10), '#5d4030', { roughness: 0.95 }); trunk.position.y = h / 2; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const c = M3(new THREE.ConeGeometry(1.5 - i * 0.3, 1.5, 12), '#2f6e55'); c.position.y = h + i * 0.85; g.add(c);
    const cap = M3(new THREE.ConeGeometry(1.1 - i * 0.24, 0.9, 12), '#f4f8fc', { roughness: 0.9 }); cap.position.y = h + i * 0.85 + 0.36; g.add(cap);
  }
  return g;
}
function cactus(rng) {
  const g = new THREE.Group(); const h = 1.8 + rng() * 1.4; const col = '#4f9a5a';
  const body = M3(new THREE.CapsuleGeometry(0.36, h, 6, 12), col); body.position.y = h / 2 + 0.2; g.add(body);
  for (const s of [-1, 1]) {
    if (rng() < 0.25) continue;
    const y = 0.8 + rng() * (h - 1.1);
    const arm = M3(new THREE.CapsuleGeometry(0.2, 0.5, 4, 10), col); arm.rotation.z = Math.PI / 2; arm.position.set(s * 0.55, y, 0); g.add(arm);
    const up = M3(new THREE.CapsuleGeometry(0.2, 0.6, 4, 10), col); up.position.set(s * 0.86, y + 0.45, 0); g.add(up);
  }
  if (rng() < 0.5) { const fl = M3(new THREE.SphereGeometry(0.16, 8, 6), '#ff7aa8'); fl.position.y = h + 0.75; g.add(fl); }
  g.rotation.y = rng() * 6.28;
  return g;
}
function palm(rng) {
  const g = new THREE.Group(); const h = 3.2 + rng() * 1.4; const lean = (rng() - 0.5) * 0.5;
  for (let i = 0; i < 5; i++) { const seg = M3(new THREE.CylinderGeometry(0.2 - i * 0.015, 0.24 - i * 0.015, h / 5 + 0.05, 8), i % 2 ? '#8a6a45' : '#7a5c3a', { roughness: 0.95 }); seg.position.set(lean * (i / 5) ** 2 * 2.2, (i + 0.5) * (h / 5), 0); seg.rotation.z = -lean * (i / 5) * 0.5; g.add(seg); }
  const tx = lean * 0.64 * 2.2;
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + rng() * 0.4; const leaf = M3(new THREE.SphereGeometry(1, 8, 6), i % 2 ? '#3f9a4f' : '#4fae5a'); leaf.scale.set(1.45, 0.1, 0.42); leaf.position.set(tx + Math.cos(a) * 1.15, h - 0.12, Math.sin(a) * 1.15); leaf.rotation.set(0, -a, -0.42); g.add(leaf); }
  for (let i = 0; i < 2; i++) { const nut = M3(new THREE.SphereGeometry(0.19, 8, 6), '#6b4a2b'); nut.position.set(tx + (i - 0.5) * 0.36, h - 0.3, 0.14); g.add(nut); }
  g.rotation.y = rng() * 6.28;
  return g;
}
function snowman(rng) {
  const g = new THREE.Group();
  const a = M3(new THREE.SphereGeometry(0.6, 14, 10), '#f8fbff'); a.position.y = 0.5; g.add(a);
  const b = M3(new THREE.SphereGeometry(0.4, 14, 10), '#f8fbff'); b.position.y = 1.3; g.add(b);
  const nose = M3(new THREE.ConeGeometry(0.07, 0.32, 8), '#ff8a2a'); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.32, 0.5); g.add(nose);
  for (const x of [-0.14, 0.14]) { const eye = M3(new THREE.SphereGeometry(0.05, 6, 6), '#2a2a2a'); eye.position.set(x, 1.44, 0.34); g.add(eye); }
  const hat = M3(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 12), '#c8443a'); hat.position.y = 1.78; g.add(hat);
  g.rotation.y = rng() * 6.28;
  return g;
}
// 밟으면 높이 튀어 오르는 통통 버섯
export function makePad() {
  const g = new THREE.Group();
  const stem = M3(new THREE.CylinderGeometry(0.6, 0.75, 0.7, 14), '#fff3dc'); stem.position.y = 0.35; g.add(stem);
  const cap = new THREE.Group(); cap.position.y = 0.7; g.add(cap);
  const top = M3(new THREE.SphereGeometry(1.75, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#ff5a8a', { emissive: '#ff2a6a', emissiveIntensity: 0.35, roughness: 0.5 }); top.scale.y = 0.5; cap.add(top);
  const under = M3(new THREE.CircleGeometry(1.75, 20), '#ffd9e4'); under.rotation.x = Math.PI / 2; cap.add(under);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; const d = i % 2 ? 1.15 : 0.6; const dot = M3(new THREE.SphereGeometry(0.24, 8, 6), '#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.4 }); dot.scale.y = 0.35; dot.position.set(Math.cos(a) * d, 0.875 * Math.sqrt(Math.max(0, 1 - (d / 1.75) ** 2)), Math.sin(a) * d); cap.add(dot); }
  g.userData = { cap, squash: 0 };
  return g;
}

export function buildArena(parent, seed) {
  const rng = rngOf(seed);
  const root = new THREE.Group();
  const cols = []; // { x1, x2, z1, z2, y0, y1 } 상자 모양 벽·건물
  const circles = []; // { x, z, r, y1 } 나무·바위
  const houses = []; // { x1, x2, z1, z2, roof }
  const loot = []; // { id, x, z, y, item }
  const chests = []; // { id, x, z, y, yaw, luck }
  let lootN = 0; let chestN = 0;

  // ---- 지형: 부드러운 언덕 + 큰 산 2~3개, 마을 자리는 평평하게 ----
  const waves = Array.from({ length: 5 }, () => ({ fx: 0.012 + rng() * 0.03, fz: 0.012 + rng() * 0.03, p: rng() * 6.28, q: rng() * 6.28, a: 0.6 + rng() * 1.3 }));
  const pois = [];
  // 바깥 고리에 7곳, 안쪽 고리에 4곳, 한가운데 분화구
  const kinds = ['village', 'ruins', 'fort', 'camp', 'village', 'camp', 'ruins', 'village', 'camp', 'fort', 'village'];
  const a0 = rng() * Math.PI * 2;
  for (let i = 0; i < kinds.length; i++) {
    const outer = i < 7;
    const a = a0 + (outer ? (i / 7) : ((i - 7) / 4 + 0.07)) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    const d = outer ? 118 + rng() * 34 : 58 + rng() * 18;
    const kind = kinds[i];
    const list = POI_NAMES[kind]; const name = list[pois.filter((p) => p.kind === kind).length % list.length];
    pois.push({ kind, name, x: Math.cos(a) * d, z: Math.sin(a) * d, r: kind === 'fort' ? 17 : 19, h: 0 });
  }
  { const a = a0 + (Math.floor(rng() * 7) + 0.5) / 7 * Math.PI * 2; pois.push({ kind: 'light', name: POI_NAMES.light[0], x: Math.cos(a) * (ISLE_R - 28), z: Math.sin(a) * (ISLE_R - 28), r: 9, h: 0 }); }
  pois.push({ kind: 'crater', name: '별똥 분화구', x: (rng() - 0.5) * 16, z: (rng() - 0.5) * 16, r: 15, h: 0 });
  const peaks = [];
  for (let i = 0; i < 6; i++) {
    for (let t = 0; t < 20; t++) {
      const a = rng() * Math.PI * 2; const d = 30 + rng() * 135;
      const x = Math.cos(a) * d; const z = Math.sin(a) * d;
      if (pois.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 26) && peaks.every((p) => Math.hypot(p.x - x, p.z - z) > 40)) { peaks.push({ x, z, h: 9 + rng() * 8, w: 15 + rng() * 8 }); break; }
    }
  }
  const raw = (x, z) => {
    let h = 2.2;
    for (const w of waves) h += Math.sin(x * w.fx + w.p) * Math.cos(z * w.fz + w.q) * w.a;
    for (const p of peaks) { const d2 = ((x - p.x) ** 2 + (z - p.z) ** 2) / (p.w * p.w); h += p.h * Math.exp(-d2); }
    return h;
  };
  for (const p of pois) p.h = Math.max(p.kind === 'crater' ? 3.4 : 1.4, raw(p.x, p.z));
  // 구역: 섬을 네 조각으로 (경계는 살짝 구불구불), 가운데는 풀밭
  const bRot = rng() * Math.PI * 2; const _w = [0, 0, 0, 0];
  const biomeW = (x, z) => {
    const r = Math.hypot(x, z); const ang = Math.atan2(z, x) - bRot + Math.sin(r * 0.045 + bRot) * 0.22;
    let sum = 0;
    for (let k = 0; k < 4; k++) { let d = ang - k * Math.PI / 2; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); _w[k] = 1 - smooth(Math.PI / 4 - 0.1, Math.PI / 4 + 0.1, d); sum += _w[k]; }
    const c = 1 - smooth(40, 64, r);
    for (let k = 0; k < 4; k++) _w[k] = (_w[k] / (sum || 1)) * (1 - c);
    _w[0] += c;
    return _w;
  };
  const biomeAt = (x, z) => { const w = biomeW(x, z); let b = 0; for (let k = 1; k < 4; k++) if (w[k] > w[b]) b = k; return b; };
  for (const p of pois) p.biome = biomeAt(p.x, p.z);
  const crater = pois[pois.length - 1];
  const hAt = (x, z) => {
    let h = raw(x, z);
    for (const p of pois) {
      const d = Math.hypot(x - p.x, z - p.z);
      const k = 1 - smooth(p.r + 2, p.r + 14, d);
      h = h * (1 - k) + p.h * k;
      if (p === crater && d < p.r) h -= 2.2 * Math.cos((d / p.r) * Math.PI / 2); // 오목한 분화구
    }
    const r = Math.hypot(x, z);
    const edge = smooth(ISLE_R - 22, ISLE_R + 6, r);
    return h * (1 - edge) + -4 * edge;
  };

  // 땅 메시 (높이별 색)
  const N = 190;
  const geo = new THREE.PlaneGeometry(MAP_HALF * 2, MAP_HALF * 2, N, N); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position; const col = new Float32Array(pos.count * 3); const c = new THREE.Color();
  const sand = new THREE.Color('#e8d39a'); const rock = new THREE.Color('#9a958c'); const snowTop = new THREE.Color('#ffffff'); const dirt = new THREE.Color('#b8925e');
  const bcol = BIOMES.map((b) => [new THREE.Color(b.g1), new THREE.Color(b.g2)]); const tc = new THREE.Color();
  const colorAt = (x, z, h, out) => {
    if (h < 0.9) return out.copy(sand);
    const w = biomeW(x, z); const n = (Math.sin(x * 0.11) * Math.cos(z * 0.13) + 1) * 0.3;
    out.setRGB(0, 0, 0);
    for (let k = 0; k < 4; k++) if (w[k] > 0) { tc.copy(bcol[k][0]).lerp(bcol[k][1], n); out.r += tc.r * w[k]; out.g += tc.g * w[k]; out.b += tc.b * w[k]; }
    if (h > 9) out.lerp(w[2] > 0.5 ? snowTop : rock, smooth(9, 14, h));
    return out;
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); const z = pos.getZ(i); const h = hAt(x, z); pos.setY(i, h);
    colorAt(x, z, h, c);
    for (const p of pois) if (Math.hypot(x - p.x, z - p.z) < p.r - 3) c.lerp(p === crater ? rock : p.biome === 2 ? snowTop : dirt, p.biome === 2 && p !== crater ? 0.2 : 0.55);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true; ground.userData.keep = true; root.add(ground);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshStandardMaterial({ color: '#3a9bd0', roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.9 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.4; sea.userData.keep = true; root.add(sea);

  const statics = new THREE.Group();
  const addBox = (x1, x2, z1, z2, y0, y1, color, opts) => {
    const m = box(x2 - x1, y1 - y0, z2 - z1, color, opts);
    m.position.set((x1 + x2) / 2, (y0 + y1) / 2, (z1 + z2) / 2); m.castShadow = true; m.receiveShadow = true;
    statics.add(m); cols.push({ x1, x2, z1, z2, y0, y1 });
    return m;
  };
  const addLoot = (x, z, item, y = null) => loot.push({ id: `l${lootN++}`, x, z, y: y ?? hAt(x, z), item });
  const addChest = (x, z, yaw, luck, y = null) => chests.push({ id: `c${chestN++}`, x, z, y: y ?? hAt(x, z), yaw, luck });
  const free = (x, z, pad) => cols.every((b) => x < b.x1 - pad || x > b.x2 + pad || z < b.z1 - pad || z > b.z2 + pad) && circles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + pad);

  // ---- 집: 문으로 들어가서 안의 상자를 연다. 들어가면 지붕이 사라진다 ----
  const wallColors = ['#f2e2c4', '#e9d0b0', '#dfe8f0', '#f5d7d0', '#e2efd8'];
  const roofColors = ['#c8553d', '#4a7fb5', '#7a5a9a', '#3f8a5a', '#d08a2e'];
  function house(cx, cz, w, d, face, y) {
    const T = 0.35; const H = 3.3; const DOOR = 1.9;
    const x1 = cx - w / 2; const x2 = cx + w / 2; const z1 = cz - d / 2; const z2 = cz + d / 2;
    const wc = wallColors[Math.floor(rng() * wallColors.length)];
    const wall = (ax1, ax2, az1, az2) => addBox(ax1, ax2, az1, az2, y - 0.5, y + H, wc);
    const sides = { n: [x1, x2, z1, z1 + T], s: [x1, x2, z2 - T, z2], w: [x1, x1 + T, z1, z2], e: [x2 - T, x2, z1, z2] };
    for (const [k, [a1, a2, b1, b2]] of Object.entries(sides)) {
      if (k !== face) { wall(a1, a2, b1, b2); continue; }
      if (k === 'n' || k === 's') { const m = (a1 + a2) / 2; wall(a1, m - DOOR / 2, b1, b2); wall(m + DOOR / 2, a2, b1, b2); addBox(m - DOOR / 2, m + DOOR / 2, b1, b2, y + 2.4, y + H, wc); cols.pop(); }
      else { const m = (b1 + b2) / 2; wall(a1, a2, b1, m - DOOR / 2); wall(a1, a2, m + DOOR / 2, b2); addBox(a1, a2, m - DOOR / 2, m + DOOR / 2, y + 2.4, y + H, wc); cols.pop(); }
    }
    const floor = box(w - 0.1, 0.12, d - 0.1, '#a87a52'); floor.position.set(cx, y + 0.02, cz); floor.receiveShadow = true; statics.add(floor);
    // 지붕 (따로 두고, 안에 들어가면 숨긴다)
    const roof = new THREE.Group();
    const rc = roofColors[Math.floor(rng() * roofColors.length)];
    const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1), mat(rc, { roughness: 0.8 }));
    cone.rotation.y = Math.PI / 4; cone.scale.set(w + 1.2, 2.4, d + 1.2); cone.position.set(cx, y + H + 1.2, cz); cone.castShadow = true; roof.add(cone);
    const eave = box(w + 0.8, 0.25, d + 0.8, rc); eave.position.set(cx, y + H + 0.05, cz); roof.add(eave);
    if (rng() < 0.7) { const ch = box(0.7, 1.5, 0.7, '#8f7a6a'); ch.position.set(cx + (rng() < 0.5 ? -1 : 1) * w * 0.24, y + H + 1.35, cz); ch.castShadow = true; roof.add(ch); }
    root.add(roof);
    houses.push({ x1, x2, z1, z2, roof });
    // 창문 (문이 없는 벽마다 하나씩, 밤에는 노랗게 빛난다)
    const win = (wx, wz, alongX) => { const g1 = box(alongX ? 1.3 : 0.12, 1.0, alongX ? 0.12 : 1.3, '#ffe9a8', { emissive: '#ffb84a', emissiveIntensity: 0.55 }); g1.position.set(wx, y + 1.75, wz); statics.add(g1); const fr = box(alongX ? 1.5 : 0.08, 0.12, alongX ? 0.08 : 1.5, '#7a5a3a'); fr.position.set(wx, y + 1.2, wz); statics.add(fr); };
    if (face !== 'n') win(cx, z1 - 0.03, true); if (face !== 's') win(cx, z2 + 0.03, true);
    if (face !== 'w') win(x1 - 0.03, cz, false); if (face !== 'e') win(x2 + 0.03, cz, false);
    // 안: 상자 또는 바닥 물건
    const inner = () => [cx + (rng() - 0.5) * (w - 2.4), cz + (rng() - 0.5) * (d - 2.4)];
    if (rng() < 0.6) { const [ix, iz] = inner(); addChest(ix, iz, { n: 0, s: Math.PI, w: -Math.PI / 2, e: Math.PI / 2 }[face], 0.2, y); }
    const nl = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < nl; i++) { const [ix, iz] = inner(); addLoot(ix, iz, rollFloor(rng, 0.1), y); }
  }
  const faceTo = (x, z, tx, tz) => (Math.abs(tx - x) > Math.abs(tz - z) ? (tx > x ? 'e' : 'w') : (tz > z ? 's' : 'n'));

  function crate(x, z, y, s = 1.2) { addBox(x - s / 2, x + s / 2, z - s / 2, z + s / 2, y - 0.3, y + s * 0.9, '#b07a45'); }

  for (const p of pois) {
    const y = p.h;
    if (p.kind === 'village' || p.kind === 'camp') {
      const n = p.kind === 'village' ? 5 : 3;
      for (let i = 0; i < n; i++) {
        for (let t = 0; t < 12; t++) {
          const a = rng() * Math.PI * 2; const d = 5 + rng() * (p.r - 9);
          const x = p.x + Math.cos(a) * d; const z = p.z + Math.sin(a) * d;
          const w = p.kind === 'camp' ? 6 : 7 + rng() * 2; const dd = p.kind === 'camp' ? 5.5 : 6.5 + rng() * 2;
          if (!cols.every((b) => x + w / 2 + 2.5 < b.x1 || x - w / 2 - 2.5 > b.x2 || z + dd / 2 + 2.5 < b.z1 || z - dd / 2 - 2.5 > b.z2)) continue;
          house(x, z, w, dd, faceTo(x, z, p.x, p.z), y); break;
        }
      }
      for (let i = 0; i < 4; i++) { const a = rng() * 6.28; const d = rng() * p.r; const x = p.x + Math.cos(a) * d; const z = p.z + Math.sin(a) * d; if (free(x, z, 1.5)) crate(x, z, y); }
    } else if (p.kind === 'ruins') {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2; const x = p.x + Math.cos(a) * (p.r - 5); const z = p.z + Math.sin(a) * (p.r - 5);
        if (rng() < 0.25) continue;
        const h = 2 + rng() * 4.5;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, h, 10), mat('#cfc6b4', { roughness: 0.9 }));
        pillar.position.set(x, y + h / 2 - 0.3, z); pillar.castShadow = true; statics.add(pillar);
        circles.push({ x, z, r: 0.95, y1: y + h });
      }
      for (let i = 0; i < 5; i++) {
        const a = rng() * 6.28; const d = 3 + rng() * (p.r - 9); const x = p.x + Math.cos(a) * d; const z = p.z + Math.sin(a) * d;
        if (!free(x, z, 2)) continue;
        if (rng() < 0.5) addBox(x - 3, x + 3, z - 0.4, z + 0.4, y - 0.3, y + 1.2 + rng(), '#bdb4a0'); else addBox(x - 0.4, x + 0.4, z - 3, z + 3, y - 0.3, y + 1.2 + rng(), '#bdb4a0');
      }
      // 가운데 제단 (올라가면 좋은 상자)
      addBox(p.x - 3, p.x + 3, p.z - 3, p.z + 3, y - 0.3, y + 1.3, '#d8cfbb');
      addChest(p.x, p.z, rng() * 6.28, 0.45, y + 1.3);
    } else if (p.kind === 'fort') {
      const R = p.r - 4;
      for (let i = 0; i < 4; i++) {
        // 네모 성벽, 각 변 가운데 출입구
        const s = R; const g = 2.4; const t = 0.8; const H = 3.6;
        const sides = [[p.x - s, p.x - g, p.z - s, p.z - s + t], [p.x + g, p.x + s, p.z - s, p.z - s + t], [p.x - s, p.x - g, p.z + s - t, p.z + s], [p.x + g, p.x + s, p.z + s - t, p.z + s], [p.x - s, p.x - s + t, p.z - s, p.z - g], [p.x - s, p.x - s + t, p.z + g, p.z + s], [p.x + s - t, p.x + s, p.z - s, p.z - g], [p.x + s - t, p.x + s, p.z + g, p.z + s]];
        if (i === 0) for (const [a1, a2, b1, b2] of sides) addBox(a1, a2, b1, b2, y - 0.3, y + H, '#a8a296');
      }
      // 계단처럼 오르는 상자 → 망루 위 상자
      const tx = p.x + R - 3; const tz = p.z + R - 3;
      addBox(tx - 2, tx + 2, tz - 2, tz + 2, y - 0.3, y + 3.0, '#8f897e');
      addBox(tx - 4.6, tx - 2, tz - 1, tz + 1, y - 0.3, y + 1.0, '#9a9488');
      addBox(tx - 2, tx + 0.2, tz - 4.6, tz - 2, y - 0.3, y + 2.0, '#9a9488');
      addChest(tx, tz, 0, 0.5, y + 3.0);
      for (let i = 0; i < 5; i++) { const x = p.x + (rng() - 0.5) * (R * 1.4); const z = p.z + (rng() - 0.5) * (R * 1.4); if (free(x, z, 1.6)) crate(x, z, y, 1.1 + rng() * 0.6); }
      addChest(p.x, p.z, 0, 0.3, y);
    } else if (p.kind === 'crater') {
      // 별똥 조각 (빛나는 돌) 사이에 좋은 상자들
      const glow = new THREE.MeshStandardMaterial({ color: '#c9a8ff', emissive: '#7a4dff', emissiveIntensity: 1.5, roughness: 0.25, flatShading: true });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + rng(); const d = 7 + rng() * 5; const x = p.x + Math.cos(a) * d; const z = p.z + Math.sin(a) * d; const gy = hAt(x, z);
        for (let k = 0; k < 3; k++) { const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.42 + rng() * 0.3, 0), glow); s2.scale.y = 2.2 + rng() * 1.6; s2.position.set(x + (rng() - 0.5) * 1.1, gy + 0.5 + rng() * 0.4, z + (rng() - 0.5) * 1.1); s2.rotation.set((rng() - 0.5) * 0.7, rng() * 3, (rng() - 0.5) * 0.7); s2.castShadow = true; root.add(s2); }
        circles.push({ x, z, r: 1.0, y1: gy + 2.4 });
      }
      { // 한가운데 박힌 별똥
        const gy = hAt(p.x, p.z);
        const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshStandardMaterial({ color: '#3a3148', roughness: 0.8, flatShading: true, emissive: '#5a2dff', emissiveIntensity: 0.35 })); core.position.set(p.x, gy + 0.5, p.z); core.scale.y = 0.8; core.castShadow = true; root.add(core);
        const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.7, 40), new THREE.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, gy + 0.12, p.z); root.add(ring);
        const lamp = new THREE.PointLight('#a070ff', 6, 26); lamp.position.set(p.x, gy + 3, p.z); root.add(lamp);
        circles.push({ x: p.x, z: p.z, r: 1.7, y1: gy + 1.9 });
      }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; addChest(p.x + Math.cos(a) * 4.2, p.z + Math.sin(a) * 4.2, a, 0.75); }
    } else if (p.kind === 'light') {
      // 등대: 멀리서도 보이는 길잡이
      const H = 15;
      const tower = M3(new THREE.CylinderGeometry(1.7, 2.4, H, 16), '#f7f3ea'); tower.position.set(p.x, y + H / 2 - 0.3, p.z); statics.add(tower);
      for (let i = 0; i < 3; i++) { const band = M3(new THREE.CylinderGeometry(1.86 + (2 - i) * 0.19, 2.0 + (2 - i) * 0.19, 1.6, 16), '#d9483f'); band.position.set(p.x, y + 2.4 + i * 4.4, p.z); statics.add(band); }
      const deck = M3(new THREE.CylinderGeometry(2.5, 2.5, 0.3, 16), '#5a4a4a'); deck.position.set(p.x, y + H - 0.2, p.z); statics.add(deck);
      const lampM = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.7, 12), new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#ffd76a', emissiveIntensity: 2.2 })); lampM.position.set(p.x, y + H + 0.8, p.z); root.add(lampM);
      const cap2 = M3(new THREE.ConeGeometry(1.7, 1.6, 12), '#d9483f'); cap2.position.set(p.x, y + H + 2.4, p.z); statics.add(cap2);
      const beamL = new THREE.PointLight('#ffe9a8', 30, 70); beamL.position.set(p.x, y + H + 1, p.z); root.add(beamL);
      circles.push({ x: p.x, z: p.z, r: 2.4, y1: y + H });
      addChest(p.x + 4, p.z, Math.PI / 2, 0.5, y); addChest(p.x - 4, p.z, -Math.PI / 2, 0.3, y);
      for (let i = 0; i < 3; i++) { const a = rng() * 6.28; const x = p.x + Math.cos(a) * 6; const z = p.z + Math.sin(a) * 6; if (free(x, z, 1.5)) crate(x, z, y); }
    }
    // 마을 둘레에 흩어진 물건
    for (let i = 0; i < 5; i++) { const a = rng() * 6.28; const d = rng() * (p.r + 4); const x = p.x + Math.cos(a) * d; const z = p.z + Math.sin(a) * d; if (free(x, z, 0.8)) addLoot(x, z, rollFloor(rng, p.kind === 'crater' ? 0.35 : 0)); }
  }

  // ---- 자연: 나무·바위·덤불 (마을 안은 피한다) ----
  const inPoi = (x, z, pad) => pois.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + pad);
  for (let i = 0; i < 340; i++) {
    const a = rng() * Math.PI * 2; const d = Math.sqrt(rng()) * (ISLE_R - 14);
    const x = Math.cos(a) * d; const z = Math.sin(a) * d; const h = hAt(x, z);
    if (h < 1 || inPoi(x, z, 3) || !free(x, z, 2)) continue;
    const r = rng(); const bi = biomeAt(x, z);
    if (r < (bi === 3 ? 0.42 : 0.62)) {
      let t; let cr = 0.55;
      if (bi === 1) t = leafTree(rng, ['#e8743b', '#d9512c', '#f0a93b', '#c43d2b', '#f2c14e']);
      else if (bi === 2) t = rng() < 0.1 ? snowman(rng) : snowPine(rng);
      else if (bi === 3) { if (rng() < 0.55) { t = cactus(rng); cr = 0.6; } else t = palm(rng); }
      else t = makeTree(rng, h > 8 ? 'pine' : null);
      t.position.set(x, h - 0.1, z); t.scale.setScalar(1.1 + rng() * 0.5); statics.add(t); circles.push({ x, z, r: cr, y1: h + 6 });
    }
    else if (r < 0.82) { const k = makeRock(rng, bi === 2 ? '#c9d3dc' : bi === 3 ? '#c9a877' : h > 8 ? '#8a857c' : '#9a9a9a'); const s = 1.2 + rng() * 1.4; k.scale.setScalar(s); k.position.set(x, h - 0.2, z); statics.add(k); circles.push({ x, z, r: 0.95 * s, y1: h + 0.9 * s }); }
    else if (bi !== 2 && bi !== 3) { const b = makeBush(rng); b.position.set(x, h, z); b.scale.setScalar(1.3); statics.add(b); }
  }
  // 통통 버섯 점프대: 들판 곳곳 + 마을 어귀
  const pads = [];
  const addPad = (x, z) => { const m = makePad(); const y = hAt(x, z); m.position.set(x, y - 0.05, z); root.add(m); pads.push({ x, z, y, mesh: m }); circles.push({ x, z, r: 0.5, y1: y + 0.5 }); };
  for (const p of pois) { if (p.kind === 'crater' || p.kind === 'light') continue; for (let t = 0; t < 8; t++) { const a = rng() * 6.28; const x = p.x + Math.cos(a) * (p.r + 5); const z = p.z + Math.sin(a) * (p.r + 5); if (hAt(x, z) > 1.2 && free(x, z, 2.6)) { addPad(x, z); break; } } }
  for (let i = 0; i < 40 && pads.length < 22; i++) {
    const a = rng() * Math.PI * 2; const d = 20 + Math.sqrt(rng()) * (ISLE_R - 45); const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (hAt(x, z) < 1.2 || inPoi(x, z, 6) || !free(x, z, 2.6) || pads.some((q) => Math.hypot(q.x - x, q.z - z) < 30)) continue;
    addPad(x, z);
  }
  // 들판에 흩어진 물건과 상자
  for (let i = 0; i < 96; i++) {
    const a = rng() * Math.PI * 2; const d = 10 + Math.sqrt(rng()) * (ISLE_R - 26); const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (hAt(x, z) < 1 || inPoi(x, z, 2) || !free(x, z, 1)) continue;
    if (i % 6 === 0) addChest(x, z, rng() * 6.28, 0); else addLoot(x, z, i % 3 === 0 ? rollUse(rng) : rollWeapon(rng));
  }

  const merged = mergeStatic(statics);
  root.add(merged);
  parent.add(root);

  // 충돌 검사용 격자
  const CELL = 12; const grid = new Map();
  const key = (i, j) => `${i},${j}`;
  const put = (o, x1, x2, z1, z2) => { for (let i = Math.floor(x1 / CELL); i <= Math.floor(x2 / CELL); i++) for (let j = Math.floor(z1 / CELL); j <= Math.floor(z2 / CELL); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); } };
  for (const b of cols) { b.box = true; put(b, b.x1, b.x2, b.z1, b.z2); }
  for (const o of circles) put(o, o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r);
  const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];

  return { root, hAt, cols, circles, houses, loot, chests, pois, near, crater, pads, biomeAt, colorAt };
}

// 바닥(땅 + 올라설 수 있는 상자 윗면)
export function floorAt(A, x, z, y) {
  let g = A.hAt(x, z);
  for (const o of A.near(x, z)) {
    if (!o.box) continue;
    if (x > o.x1 - 0.25 && x < o.x2 + 0.25 && z > o.z1 - 0.25 && z < o.z2 + 0.25 && o.y1 <= y + 0.45 && o.y1 > g) g = o.y1;
  }
  return g;
}

// 벽·나무에 막히면 밀어낸다
export function pushOut(A, p, r = 0.45) {
  for (const o of A.near(p.x, p.z)) {
    if (o.box) {
      if (p.y >= o.y1 - 0.4 || p.y + 1.8 < o.y0) continue;
      const cx = Math.max(o.x1, Math.min(p.x, o.x2)); const cz = Math.max(o.z1, Math.min(p.z, o.z2));
      const dx = p.x - cx; const dz = p.z - cz; const d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 1e-4) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
        else { // 안에 들어가 있으면 가장 가까운 면으로
          const opts = [[o.x1 - r - p.x, 0], [o.x2 + r - p.x, 0], [0, o.z1 - r - p.z], [0, o.z2 + r - p.z]].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
          p.x += opts[0][0]; p.z += opts[0][1];
        }
      }
    } else {
      if (p.y >= o.y1) continue;
      const dx = p.x - o.x; const dz = p.z - o.z; const d = Math.hypot(dx, dz); const m = o.r + r;
      if (d < m && d > 1e-4) { p.x = o.x + (dx / d) * m; p.z = o.z + (dz / d) * m; }
    }
  }
}

// 화살·불덩이가 벽에 막혔는지
export function blocked(A, x, y, z) {
  if (y < A.hAt(x, z) + 0.1) return true;
  for (const o of A.near(x, z)) {
    if (o.box) { if (x > o.x1 && x < o.x2 && z > o.z1 && z < o.z2 && y > o.y0 && y < o.y1) return true; }
    else if (y < o.y1 && Math.hypot(x - o.x, z - o.z) < o.r * 0.8) return true;
  }
  return false;
}

// 상자 모양
export function makeChest() {
  const g = new THREE.Group();
  const wood = mat('#9a5f2e', { roughness: 0.8 }); const gold = mat('#ffcf3f', { metalness: 0.7, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.8), wood); base.position.y = 0.3; g.add(base);
  const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.4); g.add(lid);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 12, 1, false, 0, Math.PI), wood); top.rotation.z = Math.PI / 2; top.position.z = 0.4; lid.add(top);
  for (const x of [-0.5, 0.5]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.84), gold); band.position.set(x, 0.3, 0); g.add(band); }
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.08), gold); lock.position.set(0, 0.55, 0.42); g.add(lock);
  // 빛나는 표시 (진짜 조명은 폰에서 무거워서 빛나는 공으로 대신한다)
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.y = 1.0; glow.scale.set(1.6, 1, 1.2); g.add(glow);
  g.userData = { lid, glow };
  g.traverse((o) => { if (o.isMesh && o !== glow) o.castShadow = true; });
  return g;
}

// 열기구 (모두 함께 타고 섬 위를 지나가다 원하는 곳에서 뛰어내린다)
export function makeBalloon() {
  const g = new THREE.Group();
  const stripes = ['#ff5a5f', '#ffd23f', '#4ab8ff', '#7ad36a'];
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 16, (i / 8) * Math.PI * 2, Math.PI / 4), mat(stripes[i % 4], { roughness: 0.6, side: THREE.DoubleSide }));
    seg.scale.y = 1.15; seg.position.y = 10; g.add(seg);
  }
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2, 1.6, 12), mat('#9a6a3a')); basket.position.y = 0.8; g.add(basket);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.5), mat('#5a4030')); rope.position.set(Math.cos(a) * 2.6, 4.5, Math.sin(a) * 2.6); rope.rotation.z = Math.cos(a) * 0.22; rope.rotation.x = -Math.sin(a) * 0.22; g.add(rope); }
  const fire = new THREE.PointLight('#ffb25a', 3, 14); fire.position.y = 4; g.add(fire);
  return g;
}
