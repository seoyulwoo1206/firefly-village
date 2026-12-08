// 대전 무기·소모품 3D 모양. 손에 들 때와 바닥에 떨어져 있을 때 같은 모델을 쓴다.
// 손잡이 가운데가 원점, 무기는 +Y 쪽으로 뻗는다.
import * as THREE from '../../vendor/three.mjs';

const cache = new Map();
function M(color, o = {}) {
  const k = `${color}|${o.e ?? ''}|${o.ei ?? 0}|${o.m ?? 0}|${o.r ?? 0.6}|${o.t ?? 1}`;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, emissive: o.e ?? '#000', emissiveIntensity: o.ei ?? 0, metalness: o.m ?? 0, roughness: o.r ?? 0.6, transparent: (o.t ?? 1) < 1, opacity: o.t ?? 1 }));
  return cache.get(k);
}
const mesh = (geo, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; return m; };
const cyl = (r1, r2, h, seg = 10) => new THREE.CylinderGeometry(r1, r2, h, seg);

// 등급별 색: 쇠/나무 → 초록 → 푸른 빛 → 보랏빛 → 금빛
const TIER = [
  { metal: '#cfd6de', glow: '#000000', gi: 0, wood: '#8b5a2b', trim: '#9aa3ad' },
  { metal: '#d9f2d4', glow: '#3fbf4a', gi: 0.55, wood: '#6b5a2b', trim: '#6fd46a' },
  { metal: '#bfe3ff', glow: '#2f9bff', gi: 0.9, wood: '#5a4a7a', trim: '#4aa8ff' },
  { metal: '#e6d2ff', glow: '#9a4dff', gi: 1.15, wood: '#3d2f5a', trim: '#c07bff' },
  { metal: '#fff0b0', glow: '#ffb400', gi: 1.4, wood: '#6b3d1e', trim: '#ffc23d' },
];

function sword(t) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.035, 0.04, 0.3), M(t.wood)));
  g.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), M(t.trim, { m: 0.25, r: 0.3 }), 0, -0.17, 0));
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.05, 0.08), M(t.trim, { m: 0.25, r: 0.3 }), 0, 0.17, 0));
  const blade = M(t.metal, { m: 0.25, r: 0.2, e: t.glow, ei: t.gi });
  g.add(mesh(new THREE.BoxGeometry(0.11, 0.78, 0.028), blade, 0, 0.58, 0));
  const tip = mesh(new THREE.ConeGeometry(0.078, 0.2, 4), blade, 0, 1.07, 0); tip.rotation.y = Math.PI / 4; tip.scale.z = 0.26; g.add(tip);
  g.add(mesh(new THREE.BoxGeometry(0.025, 0.7, 0.034), M(t.trim, { m: 0.25, r: 0.3, e: t.glow, ei: t.gi * 0.6 }), 0, 0.56, 0));
  return g;
}
function hammer(t) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.035, 0.045, 1.05), M(t.wood), 0, 0.3, 0));
  g.add(mesh(cyl(0.05, 0.05, 0.16), M('#3a2a1a'), 0, -0.1, 0));
  const head = mesh(cyl(0.19, 0.19, 0.5, 14), M(t === TIER[0] ? '#8f949c' : t.metal, { m: 0.25, r: 0.35, e: t.glow, ei: t.gi * 0.5 }), 0, 0.82, 0); head.rotation.z = Math.PI / 2; g.add(head);
  for (const x of [-0.22, 0.22]) { const band = mesh(cyl(0.205, 0.205, 0.07, 14), M(t.trim, { m: 0.25, r: 0.3, e: t.glow, ei: t.gi }), x, 0.82, 0); band.rotation.z = Math.PI / 2; g.add(band); }
  return g;
}
function bow(t) {
  const g = new THREE.Group();
  const limb = mesh(new THREE.TorusGeometry(0.62, 0.032, 8, 24, 2.0), M(t.wood, { e: t.glow, ei: t.gi * 0.5 })); limb.rotation.z = -1.0; limb.position.x = -0.5; g.add(limb);
  g.add(mesh(cyl(0.045, 0.045, 0.22), M(t.trim, { m: 0.25, r: 0.4 }), 0.12, 0, 0));
  const y = Math.sin(1.0) * 0.62; const x = Math.cos(1.0) * 0.62 - 0.5;
  g.add(mesh(cyl(0.008, 0.008, y * 2, 4), M('#f4f0e0'), x, 0, 0));
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), M(t.trim, { m: 0.25, r: 0.3, e: t.glow, ei: t.gi }), x, s * y, 0));
  return g;
}
function staff(t) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.03, 0.045, 1.35), M(t.wood), 0, 0.35, 0));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const claw = mesh(new THREE.ConeGeometry(0.035, 0.26, 6), M(t.trim, { m: 0.25, r: 0.3 }), Math.cos(a) * 0.1, 1.1, Math.sin(a) * 0.1); claw.rotation.set(Math.sin(a) * -0.5, 0, Math.cos(a) * 0.5); g.add(claw); }
  const col = ['#ff8a2a', '#ff7a2a', '#ff5a1a', '#ff4a6a', '#ffd23f'][TIER.indexOf(t)];
  const orb = mesh(new THREE.SphereGeometry(0.13, 14, 10), M(col, { e: col, ei: 2.4 }), 0, 1.16, 0); orb.castShadow = false; g.add(orb);
  g.userData.orb = orb;
  return g;
}
function frost(t) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.03, 0.04, 1.3), M('#dfe9f2', { m: 0.2, r: 0.35 }), 0, 0.33, 0));
  g.add(mesh(cyl(0.05, 0.05, 0.1), M(t.trim, { m: 0.25, r: 0.3, e: t.glow, ei: t.gi }), 0, 0.95, 0));
  const ice = M('#bdf2ff', { e: '#39c8ff', ei: 1.8, r: 0.15, t: 0.9 });
  const big = mesh(new THREE.OctahedronGeometry(0.17, 0), ice, 0, 1.2, 0); big.scale.y = 1.7; big.castShadow = false; g.add(big);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const sh = mesh(new THREE.OctahedronGeometry(0.07, 0), ice, Math.cos(a) * 0.17, 1.08, Math.sin(a) * 0.17); sh.scale.y = 1.8; sh.castShadow = false; g.add(sh); }
  return g;
}
function dagger(t) {
  // 쌍단검: 손에 든 하나 + 옆에 겹쳐 든 하나
  const g = new THREE.Group();
  const one = (x, tilt) => {
    const d = new THREE.Group();
    d.add(mesh(cyl(0.03, 0.035, 0.22), M(t.wood)));
    d.add(mesh(new THREE.BoxGeometry(0.2, 0.04, 0.07), M(t.trim, { m: 0.25, r: 0.3 }), 0, 0.12, 0));
    const blade = M(t.metal, { m: 0.25, r: 0.2, e: t.glow, ei: t.gi });
    d.add(mesh(new THREE.BoxGeometry(0.085, 0.4, 0.024), blade, 0, 0.34, 0));
    const tip = mesh(new THREE.ConeGeometry(0.06, 0.16, 4), blade, 0, 0.62, 0); tip.rotation.y = Math.PI / 4; tip.scale.z = 0.26; d.add(tip);
    d.position.x = x; d.rotation.z = tilt; return d;
  };
  g.add(one(0, 0), one(0.16, -0.5));
  return g;
}
function spear(t) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.028, 0.032, 2.0), M(t.wood), 0, 0.55, 0));
  g.add(mesh(cyl(0.05, 0.05, 0.1), M(t.trim, { m: 0.25, r: 0.3, e: t.glow, ei: t.gi }), 0, 1.5, 0));
  const blade = M(t.metal, { m: 0.25, r: 0.2, e: t.glow, ei: t.gi });
  const head = mesh(new THREE.ConeGeometry(0.1, 0.46, 4), blade, 0, 1.78, 0); head.rotation.y = Math.PI / 4; head.scale.z = 0.4; g.add(head);
  for (const s of [-1, 1]) { const wing = mesh(new THREE.ConeGeometry(0.05, 0.22, 4), blade, s * 0.1, 1.6, 0); wing.rotation.z = s * -0.6; wing.scale.z = 0.4; g.add(wing); }
  g.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), M(t.trim, { m: 0.25, r: 0.3 }), 0, -0.46, 0));
  return g;
}
function bomb() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.24, 14, 10), M('#2b2f3a', { m: 0.3, r: 0.35 }), 0, 0.26, 0));
  g.add(mesh(cyl(0.07, 0.08, 0.1), M('#8a8f9a', { m: 0.3, r: 0.4 }), 0, 0.52, 0));
  const spark = mesh(new THREE.SphereGeometry(0.06, 8, 6), M('#ffd23f', { e: '#ff8a2a', ei: 2.5 }), 0.04, 0.66, 0); spark.castShadow = false; g.add(spark);
  const band = mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 20), M('#ff6a4a', { e: '#ff3a1a', ei: 0.8 }), 0, 0.26, 0); band.rotation.x = Math.PI / 2; g.add(band);
  return g;
}
function bandage() {
  const g = new THREE.Group();
  const roll = mesh(cyl(0.2, 0.2, 0.26, 16), M('#fbf6ea'), 0, 0.2, 0); roll.rotation.z = Math.PI / 2; g.add(roll);
  g.add(mesh(new THREE.BoxGeometry(0.02, 0.2, 0.07), M('#e63946'), 0.135, 0.2, 0));
  g.add(mesh(new THREE.BoxGeometry(0.02, 0.07, 0.2), M('#e63946'), 0.135, 0.2, 0));
  return g;
}
function flask(color, big) {
  const g = new THREE.Group(); const s = big ? 1.15 : 1;
  const liquid = mesh(new THREE.SphereGeometry(0.2 * s, 14, 10), M(color, { e: color, ei: 0.9, r: 0.2 }), 0, 0.22 * s, 0); g.add(liquid);
  g.add(mesh(new THREE.SphereGeometry(0.23 * s, 14, 10), M('#ffffff', { t: 0.28, r: 0.05 }), 0, 0.22 * s, 0));
  g.add(mesh(cyl(0.07 * s, 0.09 * s, 0.16 * s), M('#ffffff', { t: 0.4, r: 0.05 }), 0, 0.46 * s, 0));
  g.add(mesh(cyl(0.08 * s, 0.07 * s, 0.08 * s), M('#9a6a3a'), 0, 0.57 * s, 0));
  return g;
}

const MAKERS = { sword, hammer, bow, staff, frost, dagger, spear };
export function weaponModel(w, r = 0) { return MAKERS[w] ? MAKERS[w](TIER[r] ?? TIER[0]) : new THREE.Group(); }
export const bombModel = bomb;
export function itemModel(it) {
  if (it.k === 'w') { const m = weaponModel(it.w, it.r); return m; }
  return it.u === 'bomb' ? bomb() : it.u === 'bandage' ? bandage() : flask(it.u === 'potion' ? '#ff4d6d' : '#3fb8ff', it.u === 'shield');
}
