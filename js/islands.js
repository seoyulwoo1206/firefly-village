// 바다 건너 섬: 방울버섯 섬, 노을 모래섬, 바람꽃 언덕섬, 놀이섬, 무인도 + v5.16 해골 해적섬·얼음꽃 빙하섬·불꽃 화산섬. 배, 섬마다 다른 볼거리와 오르는 코스, 보물 상자.
import * as THREE from '../vendor/three.mjs';
import { box, mat, makeTree, makeRock, makeBush, makeLabel } from './models.js';
import { mergeStatic, compact } from './merge.js';
const compactKeep = (g) => { compact(g); g.userData.keep = true; return g; }; // 움직이는 작은 모형: 재질별로 합쳐 그리는 횟수를 줄인다
import { heightAt, ISLANDS, HARBOR, HARBORS, ALL_DOCKS, SEA_Y, DOCK_Y, GATES, ISLAND_GATES, SKY, REEF, CRATER } from './world.js?v=5.32';

const NEW_ISLES = new Set(['pirate', 'ice', 'volcano', 'candy', 'moon', 'dino']); const NEW_GATES = new Set(['cove', 'glacier', 'magma']); // v5.16에 생긴 곳 (난수를 따로 써서 예전 섬 배치는 그대로)

const mesh = (geo, color, opts) => { const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, opts) : color); m.castShadow = true; m.receiveShadow = true; return m; };
const keep = (o) => { o.userData.keep = true; return o; };

// ================= 배 =================
// 둥근 선체(위에서 본 모양을 깎아 내밀기) + 갑판 + 작은 조타실 + 돛대와 깃발. 앞이 +z
// 작은 물 위 비행기 (프로펠러 하나, 물에 뜨는 다리 둘)
export function makePlane(body = '#ff6f4a', wing = '#fff2d8', trim = '#3fa9ff') {
  const g = new THREE.Group();
  const fus = mesh(new THREE.CapsuleGeometry(0.62, 3.0, 8, 16).rotateX(Math.PI / 2), body, { roughness: 0.45 }); fus.scale.set(1, 0.95, 1); fus.position.y = 0.55; g.add(fus);
  const nose = mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.5, 14).rotateX(Math.PI / 2), trim); nose.position.set(0, 0.55, 2.3); g.add(nose);
  const prop = new THREE.Group(); prop.position.set(0, 0.55, 2.62); g.add(prop);
  for (let i = 0; i < 3; i++) { const b = box(0.16, 1.5, 0.05, '#3a3a44'); b.position.y = 0.6; const h = new THREE.Group(); h.rotation.z = (i / 3) * Math.PI * 2; h.add(b); prop.add(h); }
  const spin = mesh(new THREE.SphereGeometry(0.2, 10, 8), '#ffd23f'); prop.add(spin);
  const mw = box(8.2, 0.14, 1.35, wing); mw.position.set(0, 1.28, 0.55); g.add(mw);
  for (const s of [-1, 1]) { const tip = box(0.5, 0.16, 1.35, trim); tip.position.set(s * 3.9, 1.28, 0.55); g.add(tip); const st = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), '#5a5a66'); st.position.set(s * 1.5, 0.55, 0.5); st.rotation.z = s * 0.5; g.add(st); }
  const tail = box(2.6, 0.1, 0.8, wing); tail.position.set(0, 0.75, -2.05); g.add(tail);
  const fin = box(0.1, 1.1, 0.9, trim); fin.position.set(0, 1.2, -2.1); g.add(fin);
  const glass = mesh(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#bfe8ff', { transparent: true, opacity: 0.45, roughness: 0.1 }); glass.position.set(0, 1.0, 0.25); glass.scale.set(0.9, 0.7, 0.7); g.add(glass);
  for (const s of [-1, 1]) {
    const fl = mesh(new THREE.CapsuleGeometry(0.26, 2.6, 6, 10).rotateX(Math.PI / 2), wing); fl.position.set(s * 1.15, -0.5, 0.3); g.add(fl);
    for (const z of [-0.5, 1.0]) { const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), '#5a5a66'); leg.position.set(s * 1.0, -0.05, z); leg.rotation.z = -s * 0.3; g.add(leg); }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.prop = prop;
  return g;
}
export function makeBoat(hull = '#ece6da', stripe = '#e2533f', flag = '#ffd23f') {
  const g = new THREE.Group();
  const L = 3.3; const B = 1.3;
  const sh = new THREE.Shape();
  sh.moveTo(0, L);
  sh.bezierCurveTo(B * 0.9, L * 0.6, B, 0.2, B, -L * 0.55);
  sh.quadraticCurveTo(B, -L, 0, -L);
  sh.quadraticCurveTo(-B, -L, -B, -L * 0.55);
  sh.bezierCurveTo(-B, 0.2, -B * 0.9, L * 0.6, 0, L);
  const ext = (depth, bevel, color) => {
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 20 });
    geo.rotateX(Math.PI / 2); // 모양이 x-z 평면에 눕고 아래로 두께
    return mesh(geo, color);
  };
  const body = ext(0.9, 0.22, hull); body.position.y = 0.55; body.scale.set(1, 1, 1); g.add(body);
  const band = ext(0.18, 0.06, stripe); band.position.y = 0.2; band.scale.set(1.04, 1, 1.03); g.add(band);
  const keel = ext(0.35, 0.12, '#3b4a6b'); keel.position.y = -0.3; keel.scale.set(0.82, 1, 0.92); g.add(keel);
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(sh, 20), mat('#c08a52', { roughness: 0.8 }));
  deck.rotation.x = -Math.PI / 2; deck.scale.set(0.9, 0.92, 1); deck.position.y = 0.6; deck.receiveShadow = true; g.add(deck);
  for (let i = -2; i <= 2; i++) { const plank = box(0.03, 0.01, 5.4, '#9a6a3c'); plank.position.set(i * 0.4, 0.62, -0.2); plank.scale.z = 1 - Math.abs(i) * 0.12; g.add(plank); }
  // 조타실
  const cab = mesh(new THREE.CapsuleGeometry(0.62, 0.5, 6, 14), hull); cab.rotation.x = Math.PI / 2; cab.scale.set(1.15, 1, 1); cab.position.set(0, 1.2, -1.6); g.add(cab);
  const roof = mesh(new THREE.SphereGeometry(0.85, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), stripe); roof.scale.set(1, 0.42, 1.25); roof.position.set(0, 1.62, -1.6); g.add(roof);
  for (const s of [-1, 1]) { const w = mesh(new THREE.CircleGeometry(0.2, 16), '#7fd0ff', { roughness: 0.1, metalness: 0.2 }); w.position.set(s * 0.73, 1.25, -1.6); w.rotation.y = s * Math.PI / 2; g.add(w); }
  // 돛대·깃발·구명 튜브
  const mast = mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 8), '#7b5234'); mast.position.set(0, 2.5, -1.6); g.add(mast);
  const fl = mesh(new THREE.PlaneGeometry(0.8, 0.5), flag, { side: THREE.DoubleSide }); fl.position.set(0.42, 3.5, -1.6); g.add(fl);
  g.userData.flag = fl;
  const ring = mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 20), '#ff6a3d'); ring.position.set(1.32, 0.95, -0.6); ring.rotation.y = Math.PI / 2; g.add(ring);
  for (let a = 0; a < 4; a++) { const st = mesh(new THREE.TorusGeometry(0.32, 0.095, 8, 4, Math.PI / 4), '#ffffff'); st.position.copy(ring.position); st.rotation.set(0, Math.PI / 2, a * Math.PI / 2); g.add(st); }
  const bow = mesh(new THREE.SphereGeometry(0.12, 10, 8), '#ffd23f', { emissive: '#ffb000', emissiveIntensity: 0.6 }); bow.position.set(0, 0.95, 3.25); g.add(bow);
  return g;
}

// ================= 섬 소품 =================
const capMats = {};
function capMat(color, glow) {
  const k = color + glow;
  if (!capMats[k]) capMats[k] = new THREE.MeshStandardMaterial({ color, roughness: 0.55, emissive: glow ? color : '#000000', emissiveIntensity: glow ? 0.25 : 0 });
  return capMats[k];
}
function makeMushroom(h, r, color, { spots = true, glow = false } = {}) {
  const g = new THREE.Group();
  const stem = new THREE.LatheGeometry([[0.34, 0], [0.3, h * 0.3], [0.26, h * 0.7], [0.3, h * 0.95], [0.1, h]].map(([a, b]) => new THREE.Vector2(a * (0.6 + r * 0.25), b)), 16);
  g.add(mesh(stem, '#f3ead8', { roughness: 0.8 }));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), capMat(color, glow));
  cap.castShadow = true; cap.receiveShadow = true; cap.scale.y = 0.55; cap.position.y = h - 0.05; g.add(cap);
  const gill = mesh(new THREE.CircleGeometry(r * 0.98, 26), '#f7dcc8', { side: THREE.DoubleSide }); gill.rotation.x = Math.PI / 2; gill.position.y = h - 0.04; g.add(gill);
  if (spots) for (let i = 0; i < 7; i++) {
    const a = i * 2.4; const t = 0.35 + (i % 3) * 0.2;
    const s = mesh(new THREE.SphereGeometry(r * 0.13, 10, 6), '#fffaf0');
    const nx = Math.cos(a) * Math.sin(t * 1.3); const nz = Math.sin(a) * Math.sin(t * 1.3); const ny = Math.cos(t * 1.3);
    s.position.set(nx * r * 0.98, h - 0.05 + ny * r * 0.55, nz * r * 0.98); s.scale.y = 0.4; s.lookAt(s.position.x * 2, s.position.y + 1, s.position.z * 2);
    g.add(s);
  }
  g.userData.cap = cap; g.userData.capTop = h - 0.05 + r * 0.55;
  return g;
}
function makePalm(rng) {
  const g = new THREE.Group();
  const h = 4.2 + rng() * 1.6; const lean = (rng() - 0.5) * 0.5;
  const pts = []; for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(Math.sin(i / 8 * 1.2) * lean * 2, (i / 8) * h, 0));
  const trunk = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.2, 8), '#9a7448', { roughness: 0.95 });
  g.add(trunk);
  const top = pts[pts.length - 1];
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? '#3f9a4a' : '#4fb352', { side: THREE.DoubleSide });
    leaf.scale.set(0.45, 0.16, 2.1); leaf.position.copy(top); leaf.rotation.set(0.5, (i / 7) * Math.PI * 2, 0, 'YXZ');
    leaf.translateZ(1.3); g.add(leaf);
  }
  for (let i = 0; i < 3; i++) { const c = mesh(new THREE.SphereGeometry(0.2, 10, 8), '#6b4a2a'); c.position.set(top.x + Math.cos(i * 2) * 0.3, top.y - 0.25, Math.sin(i * 2) * 0.3); g.add(c); }
  return g;
}
function makeCactus(rng) {
  const g = new THREE.Group(); const h = 1.6 + rng() * 1.4;
  const trunk = mesh(new THREE.CapsuleGeometry(0.32, h, 6, 12), '#4f9a52'); trunk.position.y = h / 2 + 0.3; g.add(trunk);
  for (const s of [-1, 1]) if (rng() < 0.75) {
    const arm = mesh(new THREE.CapsuleGeometry(0.2, 0.7, 6, 10), '#58a85a'); arm.position.set(s * 0.55, h * 0.55 + 0.4, 0); g.add(arm);
    const j = mesh(new THREE.CapsuleGeometry(0.2, 0.3, 6, 10), '#58a85a'); j.rotation.z = Math.PI / 2; j.position.set(s * 0.35, h * 0.55, 0); g.add(j);
  }
  if (rng() < 0.5) { const f = mesh(new THREE.SphereGeometry(0.16, 8, 6), '#ff6fa3'); f.position.y = h + 0.65; g.add(f); }
  return g;
}
function makeTent(color, stripe) {
  const g = new THREE.Group();
  const roof = mesh(new THREE.ConeGeometry(2.6, 2.2, 10), color); roof.position.y = 3.3; g.add(roof);
  for (let i = 0; i < 10; i += 2) { const s = mesh(new THREE.ConeGeometry(2.62, 2.2, 10, 1, true, (i / 10) * Math.PI * 2, Math.PI / 10), stripe, { side: THREE.DoubleSide }); s.position.y = 3.3; g.add(s); }
  for (const [x, z] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) { const p = mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), '#7b5234'); p.position.set(x * 0.8, 1.2, z * 0.8); g.add(p); }
  const rug = mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.04, 20), stripe); rug.position.y = 0.04; g.add(rug);
  const counter = box(2.6, 0.8, 0.7, '#b07a44'); counter.position.set(0, 0.4, 1.1); g.add(counter);
  for (let i = 0; i < 3; i++) { const pot = mesh(new THREE.SphereGeometry(0.22, 12, 8), ['#e2843f', '#3fa3d6', '#d6c23f'][i]); pot.scale.y = 1.2; pot.position.set(-0.8 + i * 0.8, 1.05, 1.1); g.add(pot); }
  const lamp = mesh(new THREE.SphereGeometry(0.18, 10, 8), '#ffd27a', { emissive: '#ffae3f', emissiveIntensity: 1.2 }); lamp.position.set(0, 2.25, 1.5); g.add(lamp);
  return g;
}
function makeWindmill(scale = 1, roofC = '#e2533f') {
  const g = new THREE.Group();
  const tower = mesh(new THREE.CylinderGeometry(1.25 * scale, 2.0 * scale, 8 * scale, 18), '#f4ecdc', { roughness: 0.85 }); tower.position.y = 4 * scale; g.add(tower);
  for (let i = 0; i < 3; i++) { const band = mesh(new THREE.CylinderGeometry((1.9 - i * 0.27) * scale, (1.95 - i * 0.27) * scale, 0.25 * scale, 18), '#c99a5a'); band.position.y = (1.2 + i * 2.4) * scale; g.add(band); }
  const roof = mesh(new THREE.ConeGeometry(1.7 * scale, 2.4 * scale, 18), roofC); roof.position.y = 9.2 * scale; g.add(roof);
  const door = box(0.9 * scale, 1.6 * scale, 0.2, '#7b5234'); door.position.set(0, 0.8 * scale, 1.95 * scale); g.add(door);
  for (let i = 0; i < 3; i++) { const w = mesh(new THREE.CircleGeometry(0.28 * scale, 14), '#7fd0ff'); w.position.set(Math.sin(i * 2.1 + 0.6) * 1.62 * scale, (3 + i * 1.7) * scale, Math.cos(i * 2.1 + 0.6) * 1.62 * scale); w.lookAt(w.position.x * 2, w.position.y, w.position.z * 2); g.add(w); }
  const hub = new THREE.Group(); hub.position.set(0, 7.6 * scale, 1.65 * scale); g.add(hub);
  hub.add(mesh(new THREE.CylinderGeometry(0.3 * scale, 0.3 * scale, 0.6 * scale, 12).rotateX(Math.PI / 2), '#7b5234'));
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = (i / 4) * Math.PI * 2; hub.add(arm);
    const rod = box(0.16 * scale, 4.4 * scale, 0.12 * scale, '#8a5a32'); rod.position.y = 2.3 * scale; arm.add(rod);
    const sail = box(1.0 * scale, 3.4 * scale, 0.05 * scale, i % 2 ? '#fff6e6' : '#ffd9e6'); sail.position.set(0.6 * scale, 2.7 * scale, 0.05); arm.add(sail);
  }
  keep(hub);
  g.userData.hub = hub;
  return g;
}
function makeHayBale() {
  const g = new THREE.Group();
  const b = mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.3, 18).rotateZ(Math.PI / 2), '#e6c45a', { roughness: 1 }); g.add(b);
  for (const s of [-0.35, 0.35]) { const t = mesh(new THREE.TorusGeometry(0.91, 0.04, 6, 24).rotateY(Math.PI / 2), '#a8742e'); t.position.x = s; g.add(t); }
  return g;
}
function makeMushHouse(color) {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(1.5, 1.8, 2.6, 18), '#f6ecd6'); body.position.y = 1.3; g.add(body);
  const roof = mesh(new THREE.SphereGeometry(2.8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), capMat(color, false)); roof.scale.y = 0.62; roof.position.y = 2.5; g.add(roof);
  for (let i = 0; i < 6; i++) { const s = mesh(new THREE.SphereGeometry(0.32, 10, 6), '#fffaf0'); const a = i * 1.05; s.position.set(Math.cos(a) * 1.9, 3.6 + (i % 2) * 0.35, Math.sin(a) * 1.9); s.scale.y = 0.4; g.add(s); }
  const door = mesh(new THREE.CapsuleGeometry(0.45, 0.6, 6, 12), '#8a5a32'); door.position.set(0, 0.85, 1.72); door.scale.z = 0.25; g.add(door);
  const win = mesh(new THREE.CircleGeometry(0.32, 16), '#ffd27a', { emissive: '#ffb347', emissiveIntensity: 0.7 }); win.position.set(1.0, 1.7, 1.42); win.rotation.y = 0.6; g.add(win);
  return g;
}
// 섬 채집거리 모양
export function makeForage(item, rng = Math.random) {
  const g = new THREE.Group();
  if (item === '방울버섯') {
    for (let i = 0; i < 3; i++) { const m = makeMushroom(0.35 + rng() * 0.3, 0.22 + rng() * 0.12, ['#ff5f8f', '#ffb13f', '#8f6aff'][i], { spots: false }); m.position.set((rng() - 0.5) * 0.7, 0, (rng() - 0.5) * 0.7); g.add(m); }
  } else if (item === '모래 장미') {
    for (let i = 0; i < 6; i++) { const p = mesh(new THREE.CylinderGeometry(0.28, 0.05, 0.06, 7), '#e8a08a', { roughness: 0.4, emissive: '#ff9a7a', emissiveIntensity: 0.15 }); p.position.set((rng() - 0.5) * 0.3, 0.2 + i * 0.07, (rng() - 0.5) * 0.3); p.rotation.set(rng() - 0.5, rng() * 3, rng() - 0.5); p.scale.setScalar(1.6 - i * 0.15); g.add(p); }
    const r = makeRock(rng, '#d9b48a'); r.scale.setScalar(0.5); g.add(r);
  } else if (item === '해적 금화') {
    for (let i = 0; i < 5; i++) { const c = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), '#ffd23f', { metalness: 0.7, roughness: 0.25, emissive: '#ffb000', emissiveIntensity: 0.35 }); c.position.set((rng() - 0.5) * 0.5, 0.05 + i * 0.045, (rng() - 0.5) * 0.5); c.rotation.set((rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5); g.add(c); }
  } else if (item === '얼음꽃') {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const pt = mesh(new THREE.OctahedronGeometry(0.16, 0), '#e8fbff', { emissive: '#5fd0ff', emissiveIntensity: 0.8, roughness: 0.1 }); pt.scale.set(0.55, 0.3, 1.5); pt.position.set(Math.cos(a) * 0.22, 0.42, Math.sin(a) * 0.22); pt.rotation.set(-0.5, -a + Math.PI / 2, 0, 'YXZ'); g.add(pt); }
    const st = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.4, 5), '#bfe0f4'); st.position.y = 0.2; g.add(st);
    const c = mesh(new THREE.SphereGeometry(0.09, 8, 6), '#ffffff', { emissive: '#bff0ff', emissiveIntensity: 1 }); c.position.y = 0.44; g.add(c);
  } else if (item === '별사탕') {
    ['#ff7eb6', '#7fd8ff', '#ffd84a', '#9fe6a0'].forEach((c, i) => { const s = mesh(new THREE.IcosahedronGeometry(0.15, 0), c, { roughness: 0.3, emissive: c, emissiveIntensity: 0.35 }); s.position.set((rng() - 0.5) * 0.55, 0.16 + (i % 2) * 0.12, (rng() - 0.5) * 0.55); s.rotation.set(rng() * 3, rng() * 3, 0); g.add(s); });
  } else if (item === '달떡') {
    const st = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 5), '#c9a56a'); st.position.y = 0.42; st.rotation.z = 0.2; g.add(st);
    ['#ffc4dd', '#fffdf4', '#c8ecc0'].forEach((c, i) => { const d = mesh(new THREE.SphereGeometry(0.15, 10, 8), c, { roughness: 0.6, emissive: '#fff3b8', emissiveIntensity: 0.25 }); d.position.set(-0.035 - i * 0.045, 0.28 + i * 0.22, 0); g.add(d); });
  } else if (item === '호박 화석') {
    const r = makeRock(rng, '#9a8468'); r.scale.setScalar(0.5); g.add(r);
    const a = mesh(new THREE.OctahedronGeometry(0.24, 0), '#ffb13f', { emissive: '#ff8a1a', emissiveIntensity: 0.9, roughness: 0.15 }); a.scale.y = 1.3; a.position.set(0.05, 0.45, 0.05); a.rotation.y = 0.6; g.add(a);
  } else if (item === '용암 구슬') {
    const r = makeRock(rng, '#3a3238'); r.scale.setScalar(0.55); g.add(r);
    const o = mesh(new THREE.SphereGeometry(0.2, 12, 9), '#ff7a2a', { emissive: '#ff3a00', emissiveIntensity: 1.6, roughness: 0.3 }); o.position.set(0.05, 0.42, 0.05); g.add(o);
  } else {
    for (let i = 0; i < 4; i++) {
      const st = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.6, 5), '#3f8f3f'); st.position.set((rng() - 0.5) * 0.6, 0.3, (rng() - 0.5) * 0.6); g.add(st);
      const f = mesh(new THREE.SphereGeometry(0.13, 10, 6), ['#ff7eb6', '#ffffff', '#ffd84a', '#b78bff'][i]); f.scale.y = 0.5; f.position.set(st.position.x, 0.62, st.position.z); g.add(f);
      const c = mesh(new THREE.SphereGeometry(0.05, 8, 6), '#ffb000'); c.position.set(st.position.x, 0.67, st.position.z); g.add(c);
    }
  }
  return g;
}
function makeChest() {
  const g = new THREE.Group();
  const base = box(1.2, 0.6, 0.8, '#c8902a', { metalness: 0.4, roughness: 0.35 }); base.position.y = 0.3; g.add(base);
  const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.4); g.add(lid);
  const top = mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), '#e0a83a', { metalness: 0.5, roughness: 0.3 }); top.position.z = 0.4; lid.add(top);
  for (const s of [-0.45, 0.45]) { const band = box(0.12, 0.62, 0.84, '#7a4e1c'); band.position.set(s, 0.3, 0); g.add(band); }
  const lock = box(0.2, 0.25, 0.06, '#fff0a0', { emissive: '#ffcc33', emissiveIntensity: 0.8 }); lock.position.set(0, 0.55, 0.43); g.add(lock);
  keep(lid);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = 20; keep(beam); g.add(beam);
  g.userData.lid = lid; g.userData.beam = beam;
  return g;
}

// 섬 위 발판 (올라설 수 있는 윗면). 파쿠르 발판과 같은 모양: { x, z, r | hw,hd, top, bot, bounce? }
function circlePlat(x, z, r, top, thick = 0.6, extra = {}) { return { x, z, r, top, bot: top - thick, ...extra }; }
function rectPlat(x, z, hw, hd, top, thick = 0.6, extra = {}) { return { x, z, hw, hd, top, bot: top - thick, ...extra }; }
const bounceFor = (from, to) => Math.max(17, Math.sqrt(76 * (to - from + 1.4))); // 도시 점프 중력(오를 때 38)에 맞춤

// ================= 섬 전체 =================
export function buildIslands(parent, rng) {
  const root = new THREE.Group(); parent.add(root);
  const rng0 = rng;
  let nightK = 0; // 밤 정도 (update가 알려 준다)
  let sd2 = 51607; const rnd = () => ((sd2 = (sd2 * 16807) % 2147483647) - 1) / 2147483646; // 새 섬·새 입구용 난수
  const deco = new THREE.Group();
  const live = new THREE.Group(); root.add(live); // 움직이는 것들
  const colliders = []; const plats = []; const forage = []; const chests = []; const glows = []; const mills = []; const bouncers = []; const signs = []; const anims = []; const trees = [];
  const byIsland = Object.fromEntries(ISLANDS.map((I) => [I.id, []]));
  const at = (o, x, z, dy = 0) => { o.position.set(x, heightAt(x, z) + dy, z); return o; };
  const addPlat = (I, p) => { plats.push(p); byIsland[I.id].push(p); return p; };
  const free = (x, z, pad = 2) => {
    for (const id of ISLAND_GATES) if (Math.hypot(x - GATES[id].x, z - GATES[id].z) < 9 + pad) return false; // 던전 입구 앞은 비워 둔다
    for (const c of colliders) if (Math.hypot(x - c.x, z - c.z) < (c.r ?? Math.max(c.hw, c.hd)) + pad) return false;
    for (const p of plats) if (Math.hypot(x - p.x, z - p.z) < (p.r ?? Math.max(p.hw, p.hd)) + pad) return false;
    for (const f of forage) if (Math.hypot(x - f.x, z - f.z) < pad + 1) return false;
    for (const t of trees) if (Math.hypot(x - t.x, z - t.z) < pad + 0.6) return false;
    return true;
  };
  const landSpot = (I, minH = 0.7, maxH = 30, tries = 60, inner = 0.85, rng = rng0) => {
    for (let k = 0; k < tries; k++) {
      const a = rng() * Math.PI * 2; const d = Math.sqrt(rng()) * I.r * inner; const x = I.x + Math.cos(a) * d; const z = I.z + Math.sin(a) * d;
      const h = heightAt(x, z); if (h < minH || h > maxH) continue;
      if (x > I.dock.x1 - 4 && x < I.dock.x2 + 4 && z > I.dock.z1 - 5 && z < I.dock.z2 + 5) continue;
      if (I.oasis && Math.hypot(x - I.oasis.x, z - I.oasis.z) < I.oasis.r + 1.5) continue;
      return [x, z];
    }
    return null;
  };

  // ---- 부두와 배 (모든 섬 + 반딧불 항구) ----
  const boats = {};
  const dockMat = mat('#b98248', { roughness: 0.85 });
  for (const I of [...ISLANDS, ...HARBORS.slice(1)]) { // 남쪽 항구 부두는 city.js가 만든다
    const d = I.dock; const w = d.x2 - d.x1; const dd = d.z2 - d.z1;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, dd), dockMat); deck.position.set((d.x1 + d.x2) / 2, DOCK_Y - 0.15, (d.z1 + d.z2) / 2); deck.receiveShadow = true; deck.castShadow = true; deco.add(deck);
    if (w >= dd) { // 동서로 뻗은 부두
      for (let x = d.x1 + 1; x < d.x2; x += 3) for (const z of [d.z1 + 0.3, d.z2 - 0.3]) { const post = mesh(new THREE.CylinderGeometry(0.16, 0.18, 4, 8), '#7a4e28'); post.position.set(x, DOCK_Y - 1.6, z); deco.add(post); }
      for (let x = d.x1 + 0.5; x < d.x2; x += 1.1) { const line = box(0.05, 0.02, dd - 0.1, '#8a5a32'); line.position.set(x, DOCK_Y + 0.005, (d.z1 + d.z2) / 2); deco.add(line); }
    } else { // 남북으로 뻗은 부두
      for (let z = d.z1 + 1; z < d.z2; z += 3) for (const x of [d.x1 + 0.3, d.x2 - 0.3]) { const post = mesh(new THREE.CylinderGeometry(0.16, 0.18, 4, 8), '#7a4e28'); post.position.set(x, DOCK_Y - 1.6, z); deco.add(post); }
      for (let z = d.z1 + 0.5; z < d.z2; z += 1.1) { const line = box(w - 0.1, 0.02, 0.05, '#8a5a32'); line.position.set((d.x1 + d.x2) / 2, DOCK_Y + 0.005, z); deco.add(line); }
    }
  }
  const boatColors = { fun: ['#ece6da', '#ff6fa3', '#3fa9ff'], main: ['#ece6da', '#e2533f', '#ffd23f'], shroom: ['#ece6da', '#8f6aff', '#ff7eb6'], dune: ['#ece6da', '#e08a2f', '#3fa3d6'], wind: ['#ece6da', '#2f9f6a', '#ffd84a'], lone: ['#ece6da', '#2fa7c9', '#ffffff'], pirate: ['#4a3a30', '#1a1a1e', '#1a1a1e'], ice: ['#f4faff', '#5fc8ff', '#bff0ff'], volcano: ['#3a3238', '#ff6a1a', '#ffb000'], candy: ['#fff1f7', '#ff7eb6', '#7fd8ff'], moon: ['#e8eaff', '#6a78c8', '#fff3b8'], dino: ['#e6d8b4', '#5a8f3c', '#ffb13f'] };
  for (const D of ALL_DOCKS) {
    const b = makeBoat(...(boatColors[D.id] ?? boatColors.main)); b.position.set(D.boat.x, SEA_Y + 0.1, D.boat.z); b.rotation.y = D.boat.yaw; live.add(b); boats[D.id] = b;
    const sign = makeLabel(D.id === 'main' ? '⛵ 배 타는 곳' : D.main ? `⛵ ${D.name}` : `⛵ ${D.emoji} ${D.name} ${'⭐'.repeat(D.stars ?? 0)}`, '#fff6c8', 'rgba(20,60,110,0.62)', true);
    // 표지판은 부두 뭍 쪽 끝 위에 (지나가는 길을 가리지 않게)
    const sx = D.main ? D.sign.x : D.seaSide > 0 ? D.dock.x1 + 1 : D.dock.x2 - 1; const sz = D.main ? D.sign.z : (D.dock.z1 + D.dock.z2) / 2;
    sign.scale.set(4.4, 1.1, 1); sign.position.set(sx, DOCK_Y + 4.6, sz); live.add(sign); signs.push(sign);
  }
  const sailBoat = makeBoat(...boatColors.main); sailBoat.visible = false; live.add(sailBoat);

  // ---- 섬 공통: 해변 바위, 덤불 ----
  for (const I of ISLANDS) {
    if (I.id !== 'lone' && !NEW_ISLES.has(I.id)) for (let i = 0; i < 22; i++) { const s = landSpot(I, 0.2, 1.6, 60, 1.05); if (!s || !free(s[0], s[1], 2)) continue; const k = 0.8 + rng() * 1.6; const r = makeRock(rng, I.id === 'dune' ? '#c9a77a' : '#9a9aa6'); at(r, s[0], s[1], -0.25).scale.setScalar(k); deco.add(r); colliders.push({ x: s[0], z: s[1], r: 0.75 * k, top: heightAt(s[0], s[1]) + 0.45 * k }); }
    if (I.id !== 'dune' && I.id !== 'fun' && I.id !== 'lone' && !NEW_ISLES.has(I.id)) for (let i = 0; i < 26; i++) { const s = landSpot(I, 0.8, 12); if (!s || !free(s[0], s[1], 1)) continue; const b = makeBush(rng); at(b, s[0], s[1]).scale.setScalar(0.9 + rng() * 0.6); deco.add(b); }
    // 섬 이름 표지판 기둥
    const post = mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 8), '#7a4e28'); at(post, I.land.x - I.seaSide * 6, I.land.z - 2.6, 1.1); deco.add(post);
  }

  // ================= 방울버섯 섬 =================
  {
    const I = ISLANDS[0];
    // 통통 버섯숲: 파란 버섯을 밟으면 높이 튄다 → 꼭대기 버섯 위 보물
    const g0 = heightAt(-60, 203);
    const course = [
      { x: -55, z: 205, top: 1.2, r: 1.7, b: true, c: '#3fa9ff' },
      { x: -58.5, z: 199.5, top: 6.0, r: 1.9, c: '#e2533f' },
      { x: -63.5, z: 196.5, top: 5.4, r: 1.5, b: true, c: '#3fa9ff' },
      { x: -68.5, z: 199.5, top: 11.0, r: 1.8, c: '#8f6aff' },
      { x: -70, z: 205.5, top: 10.2, r: 1.4, b: true, c: '#3fa9ff' },
      { x: -75.5, z: 202, top: 16.5, r: 2.6, c: '#ff7eb6', chest: true },
    ];
    for (let i = 0; i < course.length; i++) {
      const s = course[i]; const top = g0 + s.top; const gy = heightAt(s.x, s.z);
      const next = course[i + 1];
      const m = makeMushroom(top - gy - s.r * 0.55 + 0.05, s.r, s.c, { spots: !s.b, glow: s.b });
      m.position.set(s.x, gy, s.z); deco.add(m);
      const p = addPlat(I, circlePlat(s.x, s.z, s.r * 0.92, top, 0.9, s.b ? { bounce: bounceFor(top, g0 + next.top) } : {}));
      colliders.push({ x: s.x, z: s.z, r: 0.45 + s.r * 0.12, top: top - 1 });
      if (s.b) { // 튀는 버섯은 따로 두고 눌리는 모양을 보여 준다
        m.removeFromParent(); live.add(m); bouncers.push({ p, cap: m.userData.cap, y: m.userData.cap.position.y });
        const ring = mesh(new THREE.TorusGeometry(s.r * 0.7, 0.07, 6, 24), '#ffffff', { emissive: '#bfe6ff', emissiveIntensity: 0.6 }); ring.rotation.x = Math.PI / 2; ring.position.y = m.userData.capTop - gy + 0.02; m.add(ring);
      }
      if (s.chest) chests.push({ id: I.id, x: s.x - 0.6, z: s.z + 0.4, y: top, yaw: 0.6 });
    }
    // 큰 장식 버섯 (아래로 지나갈 수 있다)
    for (let i = 0; i < 30; i++) {
      const s = landSpot(I, 0.9, 12, 60, 0.85); if (!s || !free(s[0], s[1], 3)) continue;
      const h = 3.5 + rng() * 5; const r = 1.6 + rng() * 2;
      const m = makeMushroom(h, r, ['#e2533f', '#8f6aff', '#ff7eb6', '#ffb13f', '#2fb5a3'][i % 5], { glow: i % 3 === 0 });
      at(m, s[0], s[1]); m.rotation.y = rng() * 6; m.rotation.z = (rng() - 0.5) * 0.15; deco.add(m);
      colliders.push({ x: s[0], z: s[1], r: 0.5 + r * 0.12 });
    }
    // 빛나는 꼬마 버섯 무리 (밤에 더 밝게)
    const glowMat = new THREE.MeshStandardMaterial({ color: '#7ff0ff', emissive: '#3fd8ff', emissiveIntensity: 0.6, roughness: 0.4 });
    const glowMat2 = new THREE.MeshStandardMaterial({ color: '#ffa0e0', emissive: '#ff5fc8', emissiveIntensity: 0.6, roughness: 0.4 });
    glows.push(glowMat, glowMat2);
    for (let i = 0; i < 55; i++) {
      const s = landSpot(I, 0.7, 12); if (!s) continue;
      for (let k = 0; k < 4; k++) {
        const x = s[0] + (rng() - 0.5) * 1.6; const z = s[1] + (rng() - 0.5) * 1.6; const h = 0.25 + rng() * 0.4;
        const st = mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 6), '#f3ead8'); at(st, x, z, h / 2); deco.add(st);
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.15 + rng() * 0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), k % 2 ? glowMat : glowMat2); c.scale.y = 0.6; at(c, x, z, h); deco.add(c);
      }
    }
    // 반짝 포자샘: 빛나는 물 + 떠오르는 포자
    const o = I.oasis;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(o.r + 0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#3fe0d0', emissive: '#1fb8c8', emissiveIntensity: 0.5, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }));
    pool.position.set(o.x, 0.0, o.z); keep(pool); deco.add(pool); glows.push(pool.material);
    colliders.push({ x: o.x, z: o.z, r: o.r - 0.6 });
    const spGeo = new THREE.BufferGeometry(); const sp = new Float32Array(120 * 3);
    for (let i = 0; i < 120; i++) { const a = rng() * 6.28; const d = rng() * (o.r + 6); sp.set([o.x + Math.cos(a) * d, rng() * 6, o.z + Math.sin(a) * d], i * 3); }
    spGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
    const spores = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: '#b6fff4', map: dotTex, size: 0.45, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    live.add(spores); I.spores = spores;
    // 버섯 오두막 마을
    const hp = I.pois[2];
    for (const [dx, dz, c, rot] of [[-4, -2, '#e2533f', 0.4], [4, -3, '#ffb13f', -0.3], [0, 5, '#8f6aff', 3.2]]) {
      const x = hp.x + dx; const z = hp.z + dz; const hh = makeMushHouse(c); at(hh, x, z, -0.1); hh.rotation.y = rot; deco.add(hh);
      colliders.push({ x, z, r: 1.9 });
    }
    // 채집: 방울버섯
    for (let i = 0; i < 15; i++) { const s = landSpot(I, 0.8, 10); if (s && free(s[0], s[1], 2)) forage.push({ island: I.id, item: '방울버섯', x: s[0], z: s[1] }); }
  }

  // ================= 노을 모래섬 =================
  {
    const I = ISLANDS[1];
    // 잠든 기둥 유적: 돌기둥을 빙글빙글 밟고 올라가 가운데 큰 기둥 꼭대기로
    const C = I.pois[0];
    const g0 = heightAt(C.x + Math.cos(0.4) * 6.6, C.z + Math.sin(0.4) * 6.6) - 0.1; // 첫 기둥 발밑 높이 기준
    const stoneA = '#d9c3a0'; const stoneB = '#c9ad85';
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const a = i * 0.72 + 0.4; const rad = 6.6 - i * 0.4; // v4.7: 체공이 짧아져서 틈을 3 아래로
      const x = C.x + Math.cos(a) * rad; const z = C.z + Math.sin(a) * rad; const top = g0 + 1.5 + i * 1.55;
      const gy = heightAt(x, z) - 0.4; const h = top - gy;
      const col = mesh(new THREE.CylinderGeometry(0.85, 1.0, h, 14), i % 2 ? stoneA : stoneB, { roughness: 0.9 }); col.position.set(x, gy + h / 2, z); deco.add(col);
      for (let k = 0; k < 3; k++) { const ring = mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.14, 14), '#b89a70'); ring.position.set(x, gy + 0.4 + k * (h / 3), z); deco.add(ring); }
      const capS = box(2.1, 0.34, 2.1, '#e8d6b4'); capS.position.set(x, top - 0.17, z); capS.rotation.y = a; deco.add(capS);
      addPlat(I, rectPlat(x, z, 1.0, 1.0, top, 0.5));
      colliders.push({ x, z, r: 1.0, top: top - 0.3 });
    }
    { // 가운데 큰 기둥
      const top = g0 + 1.5 + steps * 1.55 + 0.2; const gy = g0 - 0.5; const h = top - gy;
      const col = mesh(new THREE.CylinderGeometry(1.6, 2.0, h, 18), stoneA, { roughness: 0.9 }); col.position.set(C.x, gy + h / 2, C.z); deco.add(col);
      const capS = box(3.6, 0.5, 3.6, '#efdfbf'); capS.position.set(C.x, top - 0.25, C.z); deco.add(capS);
      for (let k = 0; k < 4; k++) { const orn = mesh(new THREE.SphereGeometry(0.3, 10, 8), '#ffcf5a', { metalness: 0.5, roughness: 0.3 }); orn.position.set(C.x + (k % 2 ? 1.5 : -1.5), top + 0.2, C.z + (k < 2 ? 1.5 : -1.5)); deco.add(orn); }
      addPlat(I, rectPlat(C.x, C.z, 1.8, 1.8, top, 0.6));
      colliders.push({ x: C.x, z: C.z, r: 2.0, top: top - 0.3 });
      chests.push({ id: I.id, x: C.x, z: C.z - 0.3, y: top, yaw: Math.PI });
    }
    // 무너진 문과 반쯤 묻힌 돌 구슬
    for (const [x, z, rot] of [[C.x - 11, C.z + 6, 0.5], [C.x + 10, C.z + 8, -0.7]]) {
      for (const s of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.7, 0.8, 5, 12), stoneB); p.position.set(x + Math.cos(rot) * s * 2.2, heightAt(x, z) + 2.2, z + Math.sin(rot) * s * 2.2); deco.add(p); colliders.push({ x: p.position.x, z: p.position.z, r: 0.8 }); }
      const lintel = box(6.2, 0.9, 1.4, stoneA); lintel.position.set(x, heightAt(x, z) + 5, z); lintel.rotation.y = -rot; lintel.rotation.z = 0.08; deco.add(lintel);
    }
    { const orb = mesh(new THREE.SphereGeometry(2.4, 24, 16), '#c9ad85', { roughness: 0.95 }); at(orb, C.x + 4, C.z + 13, 0.6); deco.add(orb); colliders.push({ x: orb.position.x, z: orb.position.z, r: 2.3 }); }
    // 야자 오아시스
    const o = I.oasis;
    const water = new THREE.Mesh(new THREE.CircleGeometry(o.r + 0.8, 36).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#2fb0e0', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.86 }));
    water.position.set(o.x, 0.05, o.z); keep(water); deco.add(water);
    colliders.push({ x: o.x, z: o.z, r: o.r - 0.6 });
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + rng() * 0.3; const d = o.r + 2.2 + rng() * 3; const x = o.x + Math.cos(a) * d; const z = o.z + Math.sin(a) * d; const p = makePalm(rng); at(p, x, z, -0.1); p.rotation.y = rng() * 6; deco.add(p); colliders.push({ x, z, r: 0.35 }); }
    // 모래바람 장터
    const M = I.pois[2];
    for (const [dx, dz, c, s, rot] of [[-4, -4, '#e2533f', '#fff2d8', 0.3], [4, -3, '#3fa3d6', '#fff2d8', -0.4], [0, 4.5, '#8f6aff', '#ffd84a', 3.1]]) {
      const t = makeTent(c, s); at(t, M.x + dx, M.z + dz); t.rotation.y = rot; deco.add(t); colliders.push({ x: M.x + dx, z: M.z + dz, r: 1.7 });
    }
    for (let i = 0; i < 6; i++) { const cr = box(0.8, 0.8, 0.8, '#b07a44'); at(cr, M.x - 6 + i * 2.2, M.z + (i % 2 ? 7.5 : -8), 0.4); cr.rotation.y = rng(); deco.add(cr); }
    // 선인장·바위
    for (let i = 0; i < 38; i++) { const s = landSpot(I, 0.9, 8); if (!s || !free(s[0], s[1], 2)) continue; const c = makeCactus(rng); at(c, s[0], s[1], -0.1); c.rotation.y = rng() * 6; deco.add(c); colliders.push({ x: s[0], z: s[1], r: 0.45 }); }
    for (let i = 0; i < 12; i++) { const s = landSpot(I, 0.9, 8); if (!s || !free(s[0], s[1], 2)) continue; forage.push({ island: I.id, item: '모래 장미', x: s[0], z: s[1] }); }
  }

  // ================= 바람꽃 언덕섬 =================
  {
    const I = ISLANDS[2];
    const H = I.pois[0]; const gH = heightAt(H.x, H.z);
    const big = makeWindmill(1.25, '#e2533f'); at(big, H.x, H.z, -0.2); big.rotation.y = -1.2; deco.add(big); mills.push({ hub: big.userData.hub, speed: 0.9 });
    colliders.push({ x: H.x, z: H.z, r: 2.4 });
    // 풍차를 빙 둘러 올라가는 건초 더미·나무 발판 → 꼭대기 테라스의 보물
    const N = 8;
    for (let i = 0; i < N; i++) {
      const a = i * 0.82 + 0.3; const rad = 4.6 + (i % 2) * 0.4;
      const x = H.x + Math.cos(a) * rad; const z = H.z + Math.sin(a) * rad; const top = gH + 1.3 + i * 1.32;
      if (i < 2) { const hb = makeHayBale(); hb.position.set(x, top - 0.9, z); hb.rotation.y = a; deco.add(hb); addPlat(I, circlePlat(x, z, 0.95, top, 1.8)); colliders.push({ x, z, r: 0.9, top: top - 0.3 }); continue; }
      const plank = box(1.7, 0.22, 1.3, i % 2 ? '#b98248' : '#a8743e'); plank.position.set(x, top - 0.11, z); plank.rotation.y = -a; deco.add(plank);
      const gy = heightAt(x, z) - 0.3; const ph = top - 0.2 - gy; // 땅에서 올라온 나무 기둥 위 발판
      for (const [px, pz] of [[-0.6, -0.45], [0.6, 0.45]]) { const [qx, qz] = [x + px * Math.cos(-a) - pz * Math.sin(-a), z + px * Math.sin(-a) + pz * Math.cos(-a)]; const post = mesh(new THREE.CylinderGeometry(0.09, 0.11, ph, 6), '#7a4e28'); post.position.set(qx, gy + ph / 2, qz); deco.add(post); }
      addPlat(I, rectPlat(x, z, 0.8, 0.8, top, 0.4));
    }
    { // 꼭대기 테라스 (풍차 몸통 둘레)
      const top = gH + 1.3 + N * 1.32 + 0.1; const ang = N * 0.82 + 0.3;
      const ring = mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.3, 28), '#a8743e'); ring.position.set(H.x, top - 0.15, H.z); deco.add(ring);
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; const pst = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), '#7a4e28'); pst.position.set(H.x + Math.cos(a) * 3.45, top + 0.45, H.z + Math.sin(a) * 3.45); deco.add(pst); }
      addPlat(I, circlePlat(H.x, H.z, 3.6, top, 0.4));
      chests.push({ id: I.id, x: H.x + Math.cos(ang) * 2.7, z: H.z + Math.sin(ang) * 2.7, y: top, yaw: -ang + Math.PI / 2 });
    }
    // 작은 풍차들
    for (const [dx, dz, c] of [[-18, 14, '#3fa3d6'], [8, 26, '#ffb13f'], [-26, -6, '#8f6aff']]) {
      const x = I.x + dx; const z = I.z + dz; if (heightAt(x, z) < 0.6) continue;
      const m = makeWindmill(0.7, c); at(m, x, z, -0.1); m.rotation.y = rng() * 6; deco.add(m); mills.push({ hub: m.userData.hub, speed: 1.3 + rng() });
      colliders.push({ x, z, r: 1.5 });
    }
    // 꽃잎 들판: 촘촘한 꽃 + 벚꽃 나무
    const F = I.pois[1];
    const fl = new THREE.InstancedMesh(new THREE.ConeGeometry(0.17, 0.24, 6).rotateX(Math.PI), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 900); // 위가 열린 꽃송이
    const m4 = new THREE.Matrix4(); const cols = ['#ff7eb6', '#ffd84a', '#ffffff', '#b78bff', '#ff9f43'].map((c) => new THREE.Color(c)); let n = 0;
    for (let k = 0; k < 3000 && n < 900; k++) {
      const near = k % 3 !== 0; const a = rng() * 6.28; const d = Math.sqrt(rng()) * (near ? F.r + 6 : I.r * 0.9);
      const x = (near ? F.x : I.x) + Math.cos(a) * d; const z = (near ? F.z : I.z) + Math.sin(a) * d; const h = heightAt(x, z);
      if (h < 0.8 || x < I.dock.x2 + 2) continue;
      m4.makeRotationY(rng() * 6).setPosition(x, h + 0.2, z); fl.setMatrixAt(n, m4); fl.setColorAt(n, cols[n % 5]); n++;
    }
    fl.count = n; fl.frustumCulled = false; keep(fl); deco.add(fl);
    for (let i = 0; i < 24; i++) { const s = landSpot(I, 0.9, 9); if (!s || !free(s[0], s[1], 3)) continue; trees.push({ x: s[0], z: s[1], y: heightAt(s[0], s[1]) - 0.2, kind: 'blossom', s: 1.2 + rng() * 0.6, rot: rng() * 6, seed: 1 + Math.floor(rng() * 2147483000), r: 0.6 }); }
    for (let i = 0; i < 16; i++) { const s = landSpot(I, 0.9, 9); if (s && free(s[0], s[1], 2)) forage.push({ island: I.id, item: '바람꽃', x: s[0], z: s[1] }); }
  }

  // ================= 섬 던전 입구 =================
  for (const id of ISLAND_GATES) {
    const G = GATES[id]; const gy = heightAt(G.x, G.z);
    const g = new THREE.Group(); g.position.set(G.x, gy, G.z); g.rotation.y = G.rot;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(3.1, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#030305' })); hole.position.set(0, 0.02, -0.2); g.add(hole);
    const theme = { boo: ['#6a4a7a', '#ff9ad0'], spore: ['#5a4a7a', '#3fffe0'], tomb: ['#c9a26a', '#ffcf5a'], gale: ['#a8c8d6', '#7fffe0'], cove: ['#8f897c', '#5fd8ff'], glacier: ['#bfe0f4', '#7ff0ff'], magma: ['#4a3a36', '#ff6a1a'] }[id];
    const rngG = NEW_GATES.has(id) ? rnd : rng;
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      const r = makeRock(rngG, theme[0]); r.scale.setScalar(1.7); r.position.set(Math.cos(a) * 3.5, Math.sin(a) * 3.9, 0); g.add(r);
    }
    const gem = mesh(new THREE.OctahedronGeometry(0.55, 0), theme[1], { emissive: theme[1], emissiveIntensity: 1.3, roughness: 0.2 }); gem.position.set(0, 4.7, 0.6); g.add(gem);
    if (id === 'boo') { for (const s of [-1, 1]) { const ghost = mesh(new THREE.CapsuleGeometry(0.45, 0.7, 6, 12), '#f4f6ff', { emissive: '#c8d0ff', emissiveIntensity: 0.4 }); ghost.position.set(s * 3.4, 4.6, 0.8); g.add(ghost); } }
    if (id === 'cove') { // 입구 위에 얹힌 커다란 해골 바위
      const bone = '#e8e0cc';
      const skull = mesh(new THREE.SphereGeometry(3.0, 20, 14), bone, { roughness: 0.95 }); skull.scale.set(1.1, 0.95, 1); skull.position.set(0, 6.6, -1.3); g.add(skull);
      for (const s of [-1, 1]) {
        const eye = mesh(new THREE.SphereGeometry(0.8, 14, 10), '#14100c'); eye.scale.z = 0.5; eye.position.set(s * 1.15, 7.0, 1.3); g.add(eye);
        const glint = mesh(new THREE.SphereGeometry(0.2, 8, 6), '#bff0ff', { emissive: '#5fd8ff', emissiveIntensity: 2 }); glint.position.set(s * 1.15, 7.0, 1.55); g.add(glint);
        const cheek = mesh(new THREE.SphereGeometry(1.1, 12, 9), bone, { roughness: 0.95 }); cheek.position.set(s * 2.3, 5.0, -0.3); g.add(cheek);
      }
      const nose = mesh(new THREE.ConeGeometry(0.35, 0.7, 3), '#14100c'); nose.position.set(0, 6.0, 1.62); nose.rotation.x = 0.2; g.add(nose);
      for (let i = -2; i <= 2; i++) { const t = box(0.62, 0.85, 0.5, '#f4eedc'); t.position.set(i * 0.72, 4.55, 0.95); g.add(t); }
    }
    if (id === 'glacier') for (let i = 0; i < 9; i++) { // 얼음 기둥
      const c = mesh(new THREE.OctahedronGeometry(0.55, 0), '#dff8ff', { emissive: '#5fd0ff', emissiveIntensity: 1.1, roughness: 0.1 }); c.scale.y = 2.4 + (i % 3) * 0.9; c.position.set(-4.8 + i * 1.2, i % 2 ? 4.6 - Math.abs(i - 4) * 0.35 : 0.9, 0.8 + (i % 3) * 0.3); c.rotation.z = (i - 4) * 0.15; g.add(c);
    }
    if (id === 'magma') for (const s of [-1, 1]) { // 용암 화로
      const bowl = mesh(new THREE.CylinderGeometry(0.75, 0.45, 0.6, 10), '#2a2428'); bowl.position.set(s * 4.9, 1.5, 1.6); g.add(bowl);
      const leg = mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.3, 8), '#2a2428'); leg.position.set(s * 4.9, 0.6, 1.6); g.add(leg);
      const fire = mesh(new THREE.SphereGeometry(0.55, 10, 8), '#ffb04a', { emissive: '#ff4a00', emissiveIntensity: 2.2 }); fire.scale.y = 1.3; fire.position.set(s * 4.9, 2.0, 1.6); g.add(fire);
    }
    deco.add(g);
    colliders.push({ x: G.x + Math.cos(G.rot) * 3.6, z: G.z - Math.sin(G.rot) * 3.6, r: 1.3 }, { x: G.x - Math.cos(G.rot) * 3.6, z: G.z + Math.sin(G.rot) * 3.6, r: 1.3 });
  }

  // ================= 반짝 놀이섬 =================
  const rides = [];
  {
    const I = ISLANDS[3];
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff2b0', emissive: '#ffd24a', emissiveIntensity: 0.6 }); glows.push(bulbMat);
    const bulbMat2 = new THREE.MeshStandardMaterial({ color: '#ffc0e0', emissive: '#ff5fb0', emissiveIntensity: 0.6 }); glows.push(bulbMat2);
    const bulb = (m) => new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), m);
    // 입구 아치
    {
      const ax = -190; const az = 40; const gy = heightAt(ax, az);
      for (const s of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.45, 0.55, 6.5, 14), s < 0 ? '#ff6fa3' : '#3fa9ff'); p.position.set(ax, gy + 3.25, az + s * 4.2); deco.add(p); const top = mesh(new THREE.SphereGeometry(0.7, 14, 10), '#ffd23f'); top.position.set(ax, gy + 6.9, az + s * 4.2); deco.add(top); colliders.push({ x: ax, z: az + s * 4.2, r: 0.6 }); }
      const beam = mesh(new THREE.TorusGeometry(4.2, 0.35, 10, 30, Math.PI), '#ff9f1a'); beam.rotation.y = Math.PI / 2; beam.position.set(ax, gy + 6.3, az); deco.add(beam);
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; const b = bulb(i % 2 ? bulbMat : bulbMat2); b.position.set(ax + 0.4, gy + 6.3 + Math.sin(a) * 4.2, az + Math.cos(a) * 4.2); deco.add(b); }
      const lab = makeLabel('🎡 반짝 놀이섬', '#fff6c8', 'rgba(200,40,120,0.75)', true); lab.scale.set(5.6, 1.4, 1); lab.position.set(ax, gy + 11.6, az); live.add(lab); signs.push(lab);
    }
    // 가운데 광장: 분수 + 풍선 + 노점
    {
      const cx = -210; const cz = 40; const gy = heightAt(cx, cz);
      const basin = mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.7, 28), '#f0e6d6'); basin.position.set(cx, gy + 0.35, cz); deco.add(basin);
      const w = new THREE.Mesh(new THREE.CircleGeometry(2.9, 28).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#5fc8ff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 })); w.position.set(cx, gy + 0.62, cz); keep(w); deco.add(w);
      const jet = mesh(new THREE.CylinderGeometry(0.12, 0.4, 2.6, 10), '#bfeaff', { transparent: true, opacity: 0.7, emissive: '#7fd0ff', emissiveIntensity: 0.3 }); jet.position.set(cx, gy + 1.9, cz); deco.add(jet);
      colliders.push({ x: cx, z: cz, r: 3.4 });
      for (const [dx, dz, c, st, rot] of [[8, -9, '#ff6fa3', '#fff2d8', -0.6], [8, 9, '#3fa9ff', '#fff2d8', 0.5], [-9, -1, '#ffb13f', '#fff2d8', 1.6]]) { const t = makeTent(c, st); at(t, cx + dx, cz + dz); t.rotation.y = rot; t.scale.setScalar(0.8); deco.add(t); colliders.push({ x: cx + dx, z: cz + dz, r: 1.5 }); }
      const balloons = new THREE.Group(); balloons.position.set(cx + 4, gy, cz - 4);
      for (let i = 0; i < 7; i++) { const b = mesh(new THREE.SphereGeometry(0.42, 14, 10), ['#ff5f8f', '#ffd23f', '#3fa9ff', '#7fe07a', '#b78bff', '#ff9f1a', '#ffffff'][i]); b.scale.y = 1.2; b.position.set(Math.cos(i) * 0.7, 3.3 + (i % 3) * 0.5, Math.sin(i) * 0.7); balloons.add(b); const str = mesh(new THREE.CylinderGeometry(0.01, 0.01, b.position.y, 4), '#ffffff'); str.position.set(b.position.x / 2, b.position.y / 2, b.position.z / 2); str.rotation.z = -b.position.x / b.position.y; str.rotation.x = b.position.z / b.position.y; balloons.add(str); }
      live.add(balloons); I.balloons = balloons;
    }
    // 가로등
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2; const x = I.x + Math.cos(a) * 33; const z = I.z + Math.sin(a) * 33; if (heightAt(x, z) < 0.6) continue;
      const p = mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 8), '#3a3550'); at(p, x, z, 1.7); deco.add(p);
      const b = bulb(i % 2 ? bulbMat : bulbMat2); b.scale.setScalar(2.2); at(b, x, z, 3.5); deco.add(b); colliders.push({ x, z, r: 0.2 });
    }

    // ---- 별빛 관람차 ----
    {
      const P0 = I.pois[0]; const gy = heightAt(P0.x, P0.z); const R = 12.5; const hubY = gy + R + 2.2;
      const wheel = new THREE.Group(); wheel.position.set(P0.x, hubY, P0.z);
      for (const zz of [-1.1, 1.1]) {
        const rim = mesh(new THREE.TorusGeometry(R, 0.22, 8, 64), '#ffffff'); rim.position.z = zz; wheel.add(rim);
        const rim2 = mesh(new THREE.TorusGeometry(R * 0.55, 0.14, 8, 40), '#ff6fa3'); rim2.position.z = zz; wheel.add(rim2);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const sp = mesh(new THREE.CylinderGeometry(0.08, 0.08, R, 6), '#d8d8e8'); sp.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, zz); sp.rotation.z = a - Math.PI / 2; wheel.add(sp); }
        for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const b = bulb(i % 2 ? bulbMat : bulbMat2); b.position.set(Math.cos(a) * R, Math.sin(a) * R, zz + Math.sign(zz) * 0.25); wheel.add(b); }
      }
      const hub = mesh(new THREE.CylinderGeometry(0.8, 0.8, 3, 16).rotateX(Math.PI / 2), '#ffd23f'); wheel.add(hub);
      live.add(wheel);
      for (const s of [-1, 1]) for (const zz of [-2.4, 2.4]) { // A자 다리
        const fx = P0.x + s * 7; const len = Math.hypot(7, hubY - gy);
        const leg = mesh(new THREE.CylinderGeometry(0.25, 0.35, len, 10), '#7a7aa8'); leg.position.set((P0.x + fx) / 2, (gy + hubY) / 2, P0.z + zz); leg.rotation.z = Math.atan2(s * 7, hubY - gy); deco.add(leg);
        colliders.push({ x: fx, z: P0.z + zz, r: 0.5 });
      }
      const gondolas = [];
      const N = 10; const cols = ['#ff5f8f', '#ffd23f', '#3fa9ff', '#7fe07a', '#b78bff'];
      for (let i = 0; i < N; i++) {
        const gnd = new THREE.Group();
        const cab = mesh(new THREE.CylinderGeometry(1.0, 0.9, 1.5, 14), cols[i % 5]); cab.position.y = -1.35; gnd.add(cab);
        const roof = mesh(new THREE.SphereGeometry(1.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff'); roof.scale.y = 0.5; roof.position.y = -0.6; gnd.add(roof);
        const bar = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6), '#888'); bar.position.y = -0.3; gnd.add(bar);
        live.add(gnd); gondolas.push(gnd);
      }
      const W = { wheel, gondolas, ang: 0, speed: 0.2, R, hubY, cx: P0.x, cz: P0.z };
      W.place = () => { for (let i = 0; i < N; i++) { const a = W.ang + (i / N) * Math.PI * 2 - Math.PI / 2; gondolas[i].position.set(W.cx + Math.cos(a) * R, W.hubY + Math.sin(a) * R, W.cz); } wheel.rotation.z = W.ang; };
      W.place();
      anims.push((t, dt) => { W.ang += W.speed * dt; W.place(); });
      const board = { x: P0.x, z: P0.z + 3.4 };
      rides.push({
        id: 'wheel', name: '별빛 관람차', emoji: '🎡', board, exit: board,
        start() { // 가장 아래에 있는 칸에 탄다
          let best = 0; let by = Infinity; gondolas.forEach((g, i) => { if (g.position.y < by) { by = g.position.y; best = i; } });
          return { g: gondolas[best], a0: W.ang, dur: (Math.PI * 2) / W.speed };
        },
        step(st) {
          const p = st.g.position;
          return { x: p.x, y: p.y - 2.1, z: p.z + 0.1, yaw: 0, sit: true, done: W.ang - st.a0 >= Math.PI * 2 - 0.05, left: Math.max(0, (Math.PI * 2 - (W.ang - st.a0)) / W.speed) };
        },
      });
    }

    // ---- 꿈결 회전목마 ----
    {
      const P0 = I.pois[3]; const gy = heightAt(P0.x, P0.z);
      const base = mesh(new THREE.CylinderGeometry(5.4, 5.6, 0.5, 32), '#f4e6ff'); base.position.set(P0.x, gy + 0.25, P0.z); deco.add(base);
      const spin = new THREE.Group(); spin.position.set(P0.x, gy + 0.5, P0.z); live.add(spin);
      const floor = mesh(new THREE.CylinderGeometry(5, 5, 0.12, 32), '#ffd6ea'); spin.add(floor);
      const pole = mesh(new THREE.CylinderGeometry(0.5, 0.5, 4.6, 16), '#ffd23f'); pole.position.y = 2.3; spin.add(pole);
      const roof = mesh(new THREE.ConeGeometry(5.8, 2.2, 16), '#ff6fa3'); roof.position.y = 5.6; spin.add(roof);
      for (let i = 0; i < 16; i += 2) { const st = mesh(new THREE.ConeGeometry(5.82, 2.2, 16, 1, true, (i / 16) * Math.PI * 2, Math.PI / 8), '#ffffff', { side: THREE.DoubleSide }); st.position.y = 5.6; spin.add(st); }
      const horses = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2; const hz = new THREE.Group(); hz.position.set(Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6); hz.rotation.y = -a; spin.add(hz);
        const rod = mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.5, 6), '#e0c060', { metalness: 0.6, roughness: 0.3 }); rod.position.y = 2.3; hz.add(rod);
        const horse = new THREE.Group(); hz.add(horse);
        const c = ['#ffffff', '#ffd6ea', '#d6ecff', '#fff2b0'][i % 4];
        const body = mesh(new THREE.CapsuleGeometry(0.32, 0.9, 6, 12), c); body.rotation.x = Math.PI / 2; body.position.y = 1.4; horse.add(body);
        const neck = mesh(new THREE.CapsuleGeometry(0.17, 0.45, 6, 10), c); neck.position.set(0, 1.8, 0.5); neck.rotation.x = 0.6; horse.add(neck);
        const head = mesh(new THREE.CapsuleGeometry(0.16, 0.3, 6, 10), c); head.position.set(0, 2.05, 0.75); head.rotation.x = 1.3; horse.add(head);
        const mane = mesh(new THREE.BoxGeometry(0.08, 0.5, 0.3), ['#ff6fa3', '#3fa9ff', '#ffb13f', '#b78bff'][i % 4]); mane.position.set(0, 2.0, 0.42); mane.rotation.x = 0.6; horse.add(mane);
        for (const [lx, lz] of [[-0.15, 0.4], [0.15, 0.4], [-0.15, -0.4], [0.15, -0.4]]) { const leg = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.6, 6), c); leg.position.set(lx, 0.95, lz); horse.add(leg); }
        const saddle = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 12), '#e2533f'); saddle.position.y = 1.72; horse.add(saddle);
        horses.push({ horse, hz, ph: i * 0.8 });
      }
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const b = bulb(i % 2 ? bulbMat : bulbMat2); b.position.set(Math.cos(a) * 5.7, 4.5, Math.sin(a) * 5.7); spin.add(b); }
      colliders.push({ x: P0.x, z: P0.z, r: 5.4 });
      const C = { spin, horses, speed: 0.55, on: 0 };
      anims.push((t, dt) => { spin.rotation.y += dt * C.speed; for (const h of horses) h.horse.position.y = Math.sin(t * 2.4 + h.ph) * 0.35; });
      const board = { x: P0.x + 6.6, z: P0.z };
      const tmpV = new THREE.Vector3();
      rides.push({
        id: 'carousel', name: '꿈결 회전목마', emoji: '🎠', board, exit: board,
        start() { let best = horses[0]; let bd = Infinity; for (const h of horses) { h.horse.getWorldPosition(tmpV); const d = Math.hypot(tmpV.x - board.x, tmpV.z - board.z); if (d < bd) { bd = d; best = h; } } return { h: best, t: 0, dur: 22 }; },
        step(st, dt) {
          st.t += dt; st.h.horse.getWorldPosition(tmpV);
          return { x: tmpV.x, y: tmpV.y + 1.15, z: tmpV.z, yaw: -spin.rotation.y + st.h.hz.rotation.y * 0 - (Math.atan2(st.h.hz.position.z, st.h.hz.position.x)) - Math.PI, sit: true, astride: true, done: st.t > st.dur, left: st.dur - st.t };
        },
      });
    }

    // ---- 통통 낙하탑 ----
    {
      const P0 = I.pois[2]; const gy = heightAt(P0.x, P0.z); const H = 28;
      const tower = mesh(new THREE.CylinderGeometry(0.9, 1.3, H, 16), '#5a4ab0'); tower.position.set(P0.x, gy + H / 2, P0.z); deco.add(tower);
      for (let i = 0; i < 9; i++) { const ring = mesh(new THREE.TorusGeometry(1.15, 0.08, 6, 20), '#ffd23f'); ring.rotation.x = Math.PI / 2; ring.position.set(P0.x, gy + 2 + i * 3, P0.z); deco.add(ring); }
      const crown = mesh(new THREE.ConeGeometry(1.6, 2.4, 16), '#ff6fa3'); crown.position.set(P0.x, gy + H + 1.2, P0.z); deco.add(crown);
      const star = mesh(new THREE.OctahedronGeometry(0.7, 0), '#ffd23f', { emissive: '#ffb000', emissiveIntensity: 1 }); star.position.set(P0.x, gy + H + 3, P0.z); deco.add(star);
      const seat = new THREE.Group(); seat.position.set(P0.x, gy + 1, P0.z); live.add(seat);
      const ring = mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 24, 1, true), '#ffb13f', { side: THREE.DoubleSide }); seat.add(ring);
      const ringIn = mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.6, 20), '#7a6ad0'); seat.add(ringIn);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const ch = mesh(new THREE.BoxGeometry(0.7, 0.9, 0.5), ['#ff5f8f', '#3fa9ff'][i % 2]); ch.position.set(Math.cos(a) * 2.3, 0.2, Math.sin(a) * 2.3); ch.rotation.y = -a + Math.PI / 2; seat.add(ch); }
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const b = bulb(i % 2 ? bulbMat : bulbMat2); b.position.set(Math.cos(a) * 2.65, 0.3, Math.sin(a) * 2.65); seat.add(b); }
      colliders.push({ x: P0.x, z: P0.z, r: 2.8, top: gy + 1.4 });
      const DR = { seat, gy, y: 1, busy: false };
      anims.push(() => { if (!DR.busy) DR.seat.position.y = gy + 1; });
      const board = { x: P0.x + 3.8, z: P0.z };
      rides.push({
        id: 'drop', name: '통통 낙하탑', emoji: '🗼', board, exit: board,
        start() { DR.busy = true; return { t: 0, dur: 13 }; },
        stop() { DR.busy = false; },
        step(st, dt) {
          st.t += dt; const t = st.t; let y;
          if (t < 7) y = 1 + (H - 5) * (0.5 - Math.cos((t / 7) * Math.PI) / 2); // 천천히 올라가고
          else if (t < 9) y = H - 4 + Math.sin(t * 20) * 0.03; // 꼭대기에서 잠깐 멈췄다가
          else if (t < 10.6) { const k = (t - 9) / 1.6; y = H - 4 - (H - 9) * k * k; } // 쿵! 떨어진다
          else y = Math.max(1, 5 - (t - 10.6) * 2.2); // 브레이크
          DR.seat.position.y = gy + y;
          const done = t > st.dur; if (done) DR.busy = false;
          return { x: P0.x + 2.3, y: gy + y - 0.1, z: P0.z, yaw: Math.PI / 2, sit: true, done, left: st.dur - t, shake: t > 9 && t < 10.7 ? 0.08 : 0, fall: t > 9 && t < 10.6 };
        },
      });
    }

    // ---- 구름 롤러코스터 ----
    {
      const P0 = I.pois[1]; const gy = heightAt(P0.x, P0.z) + 1.4;
      const L = [[0, -9, 0], [6, -9, 0.4], [10, -6, 4], [11, -1, 9], [8, 4, 14], [2, 7, 15.5], [-4, 8, 12], [-9, 5, 4], [-11, -1, 7], [-8, -6, 9], [-3, -3, 4], [1, 1, 6], [5, -1, 2.5], [3, -6, 0.8], [-3, -9, 0.2]];
      const pts = L.map(([x, z, y]) => new THREE.Vector3(P0.x + x, gy + y, P0.z + z));
      const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
      const len = curve.getLength();
      for (const off of [-0.45, 0.45]) { // 레일 두 줄
        const rp = curve.getSpacedPoints(240).map((p, i, arr) => { const nx = arr[(i + 1) % arr.length]; const d = new THREE.Vector3().subVectors(nx, p); const side = new THREE.Vector3(-d.z, 0, d.x).normalize(); return p.clone().addScaledVector(side, off); });
        const rail = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp, true), 400, 0.09, 6, true), '#e0e0f0', { metalness: 0.6, roughness: 0.3 }); deco.add(rail);
      }
      const sp = curve.getSpacedPoints(80);
      for (let i = 0; i < sp.length; i++) {
        const p = sp[i]; const nx = sp[(i + 1) % sp.length];
        const tie = box(1.2, 0.12, 0.25, '#8a5a32'); tie.position.copy(p).y -= 0.1; tie.rotation.y = Math.atan2(nx.x - p.x, nx.z - p.z); deco.add(tie);
        if (i % 2 === 0 && p.y - gy > 1.2) { const gh = heightAt(p.x, p.z); const h = p.y - 0.2 - gh; const col = mesh(new THREE.CylinderGeometry(0.12, 0.16, h, 6), i % 4 ? '#ff6fa3' : '#3fa9ff'); col.position.set(p.x, gh + h / 2, p.z); deco.add(col); colliders.push({ x: p.x, z: p.z, r: 0.25, top: p.y - 1.8 }); }
      }
      const st0 = curve.getPointAt(0); const stY = heightAt(st0.x, st0.z);
      const plat = box(4.6, 0.5, 3.2, '#ffd6ea'); plat.position.set(st0.x + 0.2, stY + 0.25, st0.z - 2); deco.add(plat);
      const roofS = box(5, 0.25, 3.6, '#ff6fa3'); roofS.position.set(st0.x + 0.2, gy + 3.6, st0.z - 1); deco.add(roofS);
      for (const [dx, dz] of [[-2.2, -3.4], [2.6, -3.4], [-2.2, 0.6], [2.6, 0.6]]) { const p = mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.6, 6), '#ffffff'); p.position.set(st0.x + dx, gy + 1.8, st0.z + dz); deco.add(p); }
      const car = new THREE.Group();
      const body = mesh(new THREE.CapsuleGeometry(0.75, 1.6, 6, 14), '#e2533f'); body.rotation.x = Math.PI / 2; body.scale.set(1, 1, 0.55); body.position.y = 0.45; car.add(body);
      const seatB = box(1.2, 0.5, 0.25, '#3a3550'); seatB.position.set(0, 0.85, -0.4); car.add(seatB);
      const nose = mesh(new THREE.SphereGeometry(0.4, 12, 8), '#ffd23f'); nose.position.set(0, 0.5, 1.4); car.add(nose);
      live.add(car);
      const CO = { curve, len, car, s: 0, v: 0 };
      const up = new THREE.Vector3(0, 1, 0); const m4 = new THREE.Matrix4(); const tmp = new THREE.Vector3();
      CO.place = () => { const u = ((CO.s / len) % 1 + 1) % 1; const p = curve.getPointAt(u); const tg = curve.getTangentAt(u); car.position.copy(p); m4.lookAt(tmp.copy(p).add(tg), p, up); car.quaternion.setFromRotationMatrix(m4); return { p, tg }; };
      CO.place();
      const topIdx = curve.getPointAt(0.33).y; // 꼭대기 근처
      let ymax = -Infinity; for (let i = 0; i <= 200; i++) ymax = Math.max(ymax, curve.getPointAt(i / 200).y);
      const board = { x: st0.x + 0.2, z: st0.z - 2.4 };
      rides.push({
        id: 'coaster', name: '구름 롤러코스터', emoji: '🎢', board, exit: board,
        start() { CO.s = 0; CO.v = 0; return { lift: true }; },
        stop() { CO.s = 0; CO.v = 0; CO.place(); },
        step(st, dt) {
          const { p, tg } = CO.place();
          if (st.lift && (tg.y < 0.02 && p.y > ymax - 1.2)) st.lift = false;
          if (st.lift) CO.v = Math.min(5.5, CO.v + dt * 4);
          else { const want = Math.sqrt(Math.max(9, 30 + 2 * 22 * (ymax - p.y))); CO.v += (want - CO.v) * Math.min(1, dt * 3); }
          if (CO.s > len * 0.94) CO.v = Math.max(2.5, CO.v - dt * 14); // 역에 들어오며 브레이크
          CO.s += CO.v * dt;
          const done = CO.s >= len; if (done) { CO.s = 0; CO.v = 0; CO.place(); }
          const seatP = tmp.set(0, 0.45, -0.25).applyQuaternion(car.quaternion).add(car.position);
          return { x: seatP.x, y: seatP.y, z: seatP.z, yaw: Math.atan2(tg.x, tg.z), pitch: -Math.asin(Math.max(-1, Math.min(1, tg.y))), sit: true, done, left: (len - CO.s) / Math.max(4, CO.v), cam: true, shake: !st.lift && CO.v > 14 ? 0.03 : 0 };
        },
      });
    }
    // 놀이섬 채집 없음 대신 솜사탕 노점 장식
    for (let i = 0; i < 30; i++) { const s = landSpot(I, 0.7, 4, 60, 0.95); if (!s || !free(s[0], s[1], 3)) continue; trees.push({ x: s[0], z: s[1], y: heightAt(s[0], s[1]) - 0.2, kind: i % 2 ? 'blossom' : 'round', s: 1.1 + rng() * 0.4, rot: rng() * 6, seed: 1 + Math.floor(rng() * 2147483000), r: 0.6 }); }
  }

  // ================= 넓어진 섬의 새 볼거리 =================
  {
    // 방울버섯 섬: 거인 버섯숲 (아래로 걸어 다니는 아주 큰 버섯, 몇 개는 갓 위에 올라설 수 있다)
    const I = ISLANDS[0]; const P0 = I.pois[3];
    const giants = [[0, 0, 13, 6.5, '#e2533f'], [-15, 8, 10, 5, '#8f6aff'], [14, 10, 11, 5.5, '#ff7eb6'], [-12, -13, 9, 4.6, '#2fb5a3'], [15, -10, 7.5, 4, '#ffb13f'], [0, 17, 8, 4.2, '#3fa9ff']];
    for (const [dx, dz, h, r, c] of giants) {
      const x = P0.x + dx; const z = P0.z + dz; const gy = heightAt(x, z);
      const m = makeMushroom(h, r, c, { glow: c === '#2fb5a3' || c === '#3fa9ff' }); m.position.set(x, gy, z); m.rotation.y = rng() * 6; deco.add(m);
      colliders.push({ x, z, r: 0.5 + r * 0.14, top: gy + h - 1 });
      if (dx || dz) addPlat(I, circlePlat(x, z, r * 0.9, gy + m.userData.capTop, 1.2));
    }
    // 노란 버섯 나선 계단 → 가장 큰 버섯 갓 위로
    const gyC = heightAt(P0.x, P0.z);
    for (let k = 0; k < 12; k++) {
      const a = -0.5 + k * (1.9 * Math.PI / 12); const x = P0.x + Math.cos(a) * 8.8; const z = P0.z + Math.sin(a) * 8.8; const gy = heightAt(x, z);
      const top = gyC + 1.4 + k * 1.3 - gy; const r = 1.5;
      const m = makeMushroom(Math.max(0.6, top - r * 0.55 + 0.05), r, '#ffd84a', { spots: true }); m.position.set(x, gy, z); deco.add(m);
      addPlat(I, circlePlat(x, z, r * 0.9, gy + m.userData.capTop, 0.8)); colliders.push({ x, z, r: 0.35, top: gy + m.userData.capTop - 1 });
    }
    const gy0 = heightAt(P0.x, P0.z);
    addPlat(I, circlePlat(P0.x, P0.z, 6.5 * 0.92, gy0 + 13 - 0.05 + 6.5 * 0.55, 1.2));
    for (let i = 0; i < 40; i++) { const a = rng() * 6.28; const d = 4 + rng() * 16; const x = P0.x + Math.cos(a) * d; const z = P0.z + Math.sin(a) * d; if (!free(x, z, 0.5)) continue; const c = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), glows[i % 2 ? 0 : 1] ?? mat('#7ff0ff')); c.scale.y = 0.6; at(c, x, z, 0.3); deco.add(c); }
  }
  {
    // 노을 모래섬: 계단 피라미드 (층마다 뛰어올라 꼭대기에 서면 섬이 다 보인다) + 선인장 골짜기
    const I = ISLANDS[1]; const P0 = I.pois[3]; const gy = heightAt(P0.x, P0.z) - 0.3;
    const layers = 7;
    for (let k = 0; k < layers; k++) {
      const half = 11 - k * 1.45; const top = gy + 1.45 * (k + 1);
      const blk = box(half * 2, 1.45, half * 2, k % 2 ? '#e0c08a' : '#d4ae74', { roughness: 0.9 }); blk.position.set(P0.x, top - 0.725, P0.z); deco.add(blk);
      addPlat(I, rectPlat(P0.x, P0.z, half, half, top, 1.45));
    }
    const cap = mesh(new THREE.ConeGeometry(1.6, 2.4, 4), '#ffcf5a', { metalness: 0.5, roughness: 0.3, emissive: '#ffb000', emissiveIntensity: 0.3 }); cap.position.set(P0.x, gy + 1.45 * layers + 1.2, P0.z); cap.rotation.y = Math.PI / 4; deco.add(cap);
    for (const s of [-1, 1]) { const st = makeRock(rng, '#c9a06a'); st.scale.set(1.4, 2.4, 1.4); at(st, P0.x - 14, P0.z + s * 6); deco.add(st); colliders.push({ x: P0.x - 14, z: P0.z + s * 6, r: 1.2 }); }
    const V = I.pois[4];
    for (let i = 0; i < 18; i++) { const a = rng() * 6.28; const d = Math.sqrt(rng()) * V.r; const x = V.x + Math.cos(a) * d; const z = V.z + Math.sin(a) * d; if (heightAt(x, z) < 0.7 || !free(x, z, 1.5)) continue; const c = makeCactus(rng); at(c, x, z, -0.1); c.scale.setScalar(1 + rng() * 0.9); c.rotation.y = rng() * 6; deco.add(c); colliders.push({ x, z, r: 0.5 }); }
    for (let i = 0; i < 6; i++) { const a = rng() * 6.28; const x = V.x + Math.cos(a) * (V.r + 2); const z = V.z + Math.sin(a) * (V.r + 2); const r = makeRock(rng, '#b98a5a'); at(r, x, z, -0.4).scale.set(3, 2.2 + rng() * 2, 3); deco.add(r); colliders.push({ x, z, r: 2.4 }); }
  }
  {
    // 바람꽃 언덕섬: 구름 열기구, 해바라기 밭
    const I = ISLANDS[2]; const B = I.pois[2]; const gy = heightAt(B.x, B.z);
    const bal = new THREE.Group(); bal.position.set(B.x, gy, B.z);
    const env = mesh(new THREE.SphereGeometry(4, 24, 18), '#ff7eb6'); env.scale.y = 1.15; env.position.y = 13; bal.add(env);
    for (let i = 0; i < 8; i += 2) { const st = mesh(new THREE.SphereGeometry(4.03, 24, 18, (i / 8) * Math.PI * 2, Math.PI / 4), '#fff2d8'); st.scale.y = 1.15; st.position.y = 13; bal.add(st); }
    const basket = mesh(new THREE.CylinderGeometry(1.1, 0.9, 1.1, 12), '#a8743e'); basket.position.y = 7.4; bal.add(basket);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; const rope = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 4), '#d9c49a'); rope.position.set(Math.cos(a) * 1.6, 9.4, Math.sin(a) * 1.6); rope.rotation.z = Math.cos(a) * 0.35; rope.rotation.x = -Math.sin(a) * 0.35; bal.add(rope); }
    const tether = mesh(new THREE.CylinderGeometry(0.04, 0.04, 7, 4), '#d9c49a'); tether.position.y = 3.5; bal.add(tether);
    keep(bal); live.add(bal); anims.push((t) => { bal.position.y = gy + Math.sin(t * 0.7) * 0.6; bal.rotation.y = Math.sin(t * 0.3) * 0.3; });
    const peg = mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.8, 8), '#7a4e28'); at(peg, B.x, B.z, 0.4); deco.add(peg); colliders.push({ x: B.x, z: B.z, r: 0.6 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const fx = B.x + Math.cos(a) * 7; const fz = B.z + Math.sin(a) * 7; const f = makeHayBale(); at(f, fx, fz, 0.9); f.rotation.y = a; deco.add(f); colliders.push({ x: fx, z: fz, r: 0.9 }); }
    const S = I.pois[3];
    const sun = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 10).rotateX(Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: '#ffcf2a', roughness: 0.6 }), 260);
    const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 1.6, 5), new THREE.MeshStandardMaterial({ color: '#4f9a3a' }), 260);
    const m4 = new THREE.Matrix4(); let n = 0;
    for (let row = -6; row <= 6; row++) for (let k = -10; k <= 10 && n < 260; k++) {
      const x = S.x + k * 1.3 + (rng() - 0.5) * 0.3; const z = S.z + row * 1.6; const h = heightAt(x, z); if (h < 0.8) continue;
      m4.makeTranslation(x, h + 0.8, z); stem.setMatrixAt(n, m4); m4.makeTranslation(x, h + 1.65, z); sun.setMatrixAt(n, m4); n++;
    }
    sun.count = stem.count = n; for (const im of [sun, stem]) { im.frustumCulled = false; keep(im); deco.add(im); }
    const scare = new THREE.Group(); const pole = mesh(new THREE.CylinderGeometry(0.08, 0.08, 3, 6), '#7a4e28'); pole.position.y = 1.5; scare.add(pole);
    const arm = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), '#7a4e28'); arm.rotation.z = Math.PI / 2; arm.position.y = 2.2; scare.add(arm);
    const shirt = box(0.9, 0.9, 0.35, '#3fa9ff'); shirt.position.y = 2.0; scare.add(shirt); const head = mesh(new THREE.SphereGeometry(0.35, 12, 10), '#f0d9a0'); head.position.y = 2.75; scare.add(head);
    const hat = mesh(new THREE.ConeGeometry(0.55, 0.5, 12), '#c99a4a'); hat.position.y = 3.15; scare.add(hat);
    at(scare, S.x, S.z - 11); deco.add(scare); colliders.push({ x: S.x, z: S.z - 11, r: 0.4 });
  }
  {
    // 놀이섬: 게임 부스 거리 (천막 + 인형)
    const I = ISLANDS[3]; const G = I.pois[5];
    for (let i = 0; i < 4; i++) {
      const x = G.x - 6 + i * 4; const z = G.z; const t = makeTent(['#ff6fa3', '#3fa9ff', '#ffb13f', '#7fe07a'][i], '#fff2d8'); at(t, x, z); t.scale.setScalar(0.7); t.rotation.y = Math.PI; deco.add(t); colliders.push({ x, z, r: 1.3 });
      for (let k = 0; k < 3; k++) { const toy = mesh(new THREE.SphereGeometry(0.28, 12, 10), ['#ffd23f', '#ff7eb6', '#b78bff'][k]); at(toy, x - 0.6 + k * 0.6, z - 0.6, 1.25); deco.add(toy); }
    }
    // 빙글 찻잔: 큰 원판 위에서 찻잔들이 돈다 (올라서면 같이 돈다)
    const T = I.pois[4]; const ty = heightAt(T.x, T.z);
    const disc = mesh(new THREE.CylinderGeometry(7, 7.2, 0.5, 32), '#ffe0ef'); disc.position.set(T.x, ty + 0.25, T.z); deco.add(disc);
    addPlat(I, circlePlat(T.x, T.z, 7, ty + 0.5, 0.5));
    const spin = new THREE.Group(); spin.position.set(T.x, ty + 0.5, T.z); keep(spin); live.add(spin);
    const cups = [];
    for (let i = 0; i < 6; i++) {
      const a2 = (i / 6) * Math.PI * 2; const cup = new THREE.Group();
      const body = mesh(new THREE.CylinderGeometry(1.25, 0.8, 1.1, 18, 1, true), ['#ff7eb6', '#3fa9ff', '#ffd23f', '#7fe07a', '#b78bff', '#ff9a4a'][i], { side: THREE.DoubleSide }); body.position.y = 0.6; cup.add(body);
      const saucer = mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.1, 18), '#fff6e6'); saucer.position.y = 0.05; cup.add(saucer);
      const handle = mesh(new THREE.TorusGeometry(0.38, 0.1, 8, 14), '#fff6e6'); handle.position.set(1.4, 0.6, 0); cup.add(handle);
      cup.position.set(Math.cos(a2) * 4.6, 0, Math.sin(a2) * 4.6); spin.add(cup); cups.push(cup);
    }
    const pot = mesh(new THREE.SphereGeometry(1.5, 18, 14), '#fff6e6'); pot.scale.y = 0.9; pot.position.y = 1.3; spin.add(pot);
    const lid = mesh(new THREE.SphereGeometry(0.3, 10, 8), '#ff7eb6'); lid.position.y = 2.75; spin.add(lid);
    colliders.push({ x: T.x, z: T.z, r: 1.5 });
    anims.push((t) => { spin.rotation.y = t * 0.5; for (let i = 0; i < cups.length; i++) cups[i].rotation.y = t * (i % 2 ? -1.6 : 1.9); });
    const sign = makeLabel('🎯 게임 부스', '#fff6c8', 'rgba(60,40,120,0.7)', true); sign.scale.set(3.6, 0.9, 1); sign.position.set(G.x, heightAt(G.x, G.z) + 4.4, G.z); live.add(sign); signs.push(sign);
  }

  // ================= 구름 하늘섬 (비행기로만 갈 수 있는, 가장 어려운 곳) =================
  const skyPlats = []; const skyPlane = makePlane(); const skyPad = { x: SKY.x - 9, z: SKY.z + 3, y: SKY.y };
  {
    const S = SKY; const top = S.y;
    const grass = mesh(new THREE.CylinderGeometry(S.r, S.r * 0.9, 1.4, 40), '#8fe0a0', { roughness: 0.9 }); grass.position.set(S.x, top - 0.7, S.z); deco.add(grass);
    const rockG = new THREE.ConeGeometry(S.r * 0.92, 20, 14, 3); rockG.rotateX(Math.PI);
    { const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(p.getX(i) * 1.7 + p.getY(i) * 2.3) * 0.5 + Math.sin(p.getZ(i) * 2.1) * 0.5) * 0.12; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } rockG.computeVertexNormals(); }
    const rock = mesh(rockG, '#8a7a9a', { roughness: 1, flatShading: true }); rock.position.set(S.x, top - 11.3, S.z); deco.add(rock);
    skyPlats.push(circlePlat(S.x, S.z, S.r - 0.3, top, 1.4));
    // 떠 있는 돌 조각, 구름
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; const d = S.r * (0.5 + rng() * 0.7); const r = makeRock(rng, '#9a8aaa'); r.scale.setScalar(1.5 + rng() * 2); r.position.set(S.x + Math.cos(a) * d, top - 8 - rng() * 12, S.z + Math.sin(a) * d); deco.add(r); }
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92 });
    const makeCloud = (sc = 1) => { const g = new THREE.Group(); for (const [x, y, z, r] of [[0, 0, 0, 1.5], [1.4, 0.2, 0.3, 1.1], [-1.3, 0.1, -0.2, 1.2], [0.4, 0.6, -0.5, 1.0], [-0.4, 0.3, 0.7, 0.9]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), cloudMat); m.position.set(x, y, z); m.scale.y = 0.6; g.add(m); } g.scale.setScalar(sc); return g; };
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const c = makeCloud(2.2 + rng() * 1.6); const d = S.r + 5 + rng() * 9; const y0 = top - 5 - rng() * 5; c.position.set(S.x + Math.cos(a) * d, y0, S.z + Math.sin(a) * d); keep(c); live.add(c); anims.push((t) => { c.position.y = y0 + Math.sin(t * 0.4 + i) * 0.6; }); }
    // 수정 나무, 꽃밭, 반짝이 기둥
    const crystalMat = new THREE.MeshStandardMaterial({ color: '#bfe8ff', emissive: '#5fc8ff', emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.2 }); glows.push(crystalMat);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; const d = S.r - 2.5 - (i % 2) * 2; const g = new THREE.Group(); const h = 2.4 + rng() * 2.4;
      const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), crystalMat); c1.scale.y = h / 1.2; c1.position.y = h * 0.55; g.add(c1);
      const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), crystalMat); c2.scale.y = 1.8; c2.position.set(0.6, 0.6, 0.2); c2.rotation.z = -0.4; g.add(c2);
      g.position.set(S.x + Math.cos(a) * d, top, S.z + Math.sin(a) * d); deco.add(g); colliders.push({ x: g.position.x, z: g.position.z, r: 0.6 }); }
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.8; const t = makeTree(rng, 'blossom'); t.position.set(S.x + Math.cos(a) * 6.5, top - 0.2, S.z + Math.sin(a) * 6.5); t.scale.setScalar(1.1 + rng() * 0.4); deco.add(t); colliders.push({ x: t.position.x, z: t.position.z, r: 0.45 }); }
    for (let i = 0; i < 60; i++) { const a = rng() * 6.28; const d = Math.sqrt(rng()) * (S.r - 1.5); const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), mat(['#ff9ad0', '#fff2a0', '#b8a0ff', '#ffffff'][i % 4])); f.position.set(S.x + Math.cos(a) * d, top + 0.12, S.z + Math.sin(a) * d); deco.add(f); }
    const lab = makeLabel(`${S.emoji} ${S.name} ${'⭐'.repeat(S.stars)}`, '#fff6c8', 'rgba(60,90,180,0.7)', true); lab.scale.set(6.4, 1.5, 1); lab.position.set(S.x, top + 9, S.z); live.add(lab); signs.push(lab);
    // 비행기 내리는 곳
    const pad = mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.08, 28), '#fff2d8'); pad.position.set(skyPad.x, top + 0.04, skyPad.z); deco.add(pad);
    const padRing = mesh(new THREE.TorusGeometry(2.6, 0.14, 8, 28), '#ff7eb6'); padRing.rotation.x = Math.PI / 2; padRing.position.set(skyPad.x, top + 0.1, skyPad.z); deco.add(padRing);
    skyPlane.position.set(skyPad.x, top + 0.75, skyPad.z); skyPlane.rotation.y = Math.PI / 2; keep(skyPlane); live.add(skyPlane);
    // 구름 신전 입구
    { const G = SKY.gate; const g = new THREE.Group(); g.position.set(G.x, top, G.z); g.rotation.y = G.rot;
      const hole = new THREE.Mesh(new THREE.CircleGeometry(3.1, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#030305' })); hole.position.set(0, 0.02, -0.2); g.add(hole);
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; const r = makeRock(rng, '#e8eefc'); r.scale.setScalar(1.7); r.position.set(Math.cos(a) * 3.5, Math.sin(a) * 3.9, 0); g.add(r); }
      const gem = mesh(new THREE.OctahedronGeometry(0.6, 0), '#ffe27a', { emissive: '#ffd23f', emissiveIntensity: 1.4, roughness: 0.2 }); gem.position.set(0, 4.8, 0.6); g.add(gem);
      deco.add(g); }
    // 구름 발판 길 → 별 조각섬 (보물)
    const steps = 9; let px = S.x + S.r + 1.6; let pz = S.z + 2; let py = top + 0.6;
    for (let i = 0; i < steps; i++) {
      const r = i % 3 === 2 ? 1.25 : 1.6; const c = makeCloud(r / 1.5); c.position.set(px, py - 0.75, pz); deco.add(c);
      skyPlats.push(circlePlat(px, pz, r, py, 0.8));
      const a = 0.25 + Math.sin(i * 1.7) * 0.8; const gap = 2.2 + (i % 3) * 0.3; const nr = (i + 1) % 3 === 2 ? 1.25 : 1.6;
      px += Math.cos(a) * (r + nr + gap); pz += Math.sin(a) * (r + nr + gap); py += 1.1;
    }
    const ir = 5; px += 3.2; const iy = py - 0.2;
    const islet = mesh(new THREE.CylinderGeometry(ir, ir * 0.85, 1.2, 24), '#a8ecc0'); islet.position.set(px, iy - 0.6, pz); deco.add(islet);
    const isletRock = mesh(new THREE.ConeGeometry(ir * 0.85, 7, 10).rotateX(Math.PI), '#8a7a9a', { flatShading: true }); isletRock.position.set(px, iy - 4.7, pz); deco.add(isletRock);
    skyPlats.push(circlePlat(px, pz, ir - 0.2, iy, 1.2));
    const star = mesh(new THREE.OctahedronGeometry(1.1, 0), '#ffe27a', { emissive: '#ffd23f', emissiveIntensity: 1.2 }); star.position.set(px, iy + 5, pz); keep(star); live.add(star); anims.push((t) => { star.rotation.y = t; star.position.y = iy + 5 + Math.sin(t * 1.5) * 0.4; });
    chests.push({ id: 'sky', x: px, z: pz, y: iy, yaw: Math.PI });
    for (const p of skyPlats) plats.push(p);
  }

  // ================= 산호 바다 (배에서 잠수하는 바닷속) =================
  const clams = []; const reefBuoy = { x: REEF.x, z: REEF.z };
  {
    const R = REEF; const lim = R.r + 30; const SEG = 56;
    const geo = new THREE.PlaneGeometry(lim * 2, lim * 2, SEG, SEG); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position; const col = new Float32Array(pos.count * 3); const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const x = R.x + pos.getX(i); const z = R.z + pos.getZ(i); const h = heightAt(x, z); pos.setY(i, h); const k = Math.min(1, Math.max(0, (-3.2 - h) / R.depth)); c.set('#e8d8a8').lerp(new THREE.Color('#4fb0a8'), k * 0.75); const n = 0.92 + ((Math.sin(x * 1.7) + Math.sin(z * 2.3)) * 0.04); col[i * 3] = c.r * n; col[i * 3 + 1] = c.g * n; col[i * 3 + 2] = c.b * n; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const floor = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); floor.position.set(R.x, 0, R.z); floor.receiveShadow = true; keep(floor); live.add(floor);
    // 물속에서 올려다보는 수면
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(lim + 40, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.85, side: THREE.FrontSide, fog: true })); ceil.position.set(R.x, SEA_Y - 0.06, R.z); keep(ceil); live.add(ceil);
    const fy = (x, z) => heightAt(x, z);
    const spot = (minD = 0, maxD = R.r * 0.92) => { const a = rng() * 6.28; const d = minD + Math.sqrt(rng()) * (maxD - minD); return [R.x + Math.cos(a) * d, R.z + Math.sin(a) * d]; };
    const CC = ['#ff5f8a', '#ff9a3f', '#ffd23f', '#b78bff', '#3fd8c8', '#ff7ed0', '#5fa8ff', '#ff6f4a'];
    const coralMat = (cc) => mat(cc, { roughness: 0.7, emissive: cc, emissiveIntensity: 0.25 });
    for (let i = 0; i < 90; i++) {
      const [x, z] = spot(4); const y = fy(x, z); const cc = CC[i % CC.length]; const g = new THREE.Group(); const s = 0.7 + rng() * 1.3; const kind = i % 4;
      if (kind === 0) { for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 1.2 + rng(), 6), coralMat(cc)); b.position.y = 0.5; const h = new THREE.Group(); h.rotation.set((rng() - 0.5) * 1.1, rng() * 6, (rng() - 0.5) * 1.1); h.add(b); g.add(h); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), coralMat('#fff2d8')); tip.position.y = 1.15; h.add(tip); } }
      else if (kind === 1) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), coralMat(cc)); b.scale.y = 0.65; b.position.y = 0.3; g.add(b); }
      else if (kind === 2) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.9, 14, 0, Math.PI), new THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: 0.25, side: THREE.DoubleSide, roughness: 0.8 })); b.rotation.y = rng() * 3; g.add(b); }
      else { for (let k = 0; k < 4; k++) { const hh = 0.6 + rng() * 1.1; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, hh, 10, 1, true), new THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: 0.25, side: THREE.DoubleSide })); b.position.set((rng() - 0.5) * 0.7, hh / 2, (rng() - 0.5) * 0.7); g.add(b); } }
      g.position.set(x, y - 0.05, z); g.scale.setScalar(s); deco.add(g);
    }
    for (let i = 0; i < 22; i++) { const [x, z] = spot(6); const r = makeRock(rng, i % 3 ? '#5a7a88' : '#6a6a8a'); r.position.set(x, fy(x, z) - 0.3, z); r.scale.setScalar(1.2 + rng() * 2.2); deco.add(r); }
    // 흔들리는 다시마 숲
    const kelpMat = new THREE.MeshStandardMaterial({ color: '#2f9a5a', emissive: '#0f4a2a', emissiveIntensity: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
    for (let i = 0; i < 12; i++) { const [x, z] = spot(8); const g = new THREE.Group(); g.position.set(x, fy(x, z), z);
      for (let k = 0; k < 5; k++) { const hh = 5 + rng() * 6; const b = new THREE.Mesh(new THREE.PlaneGeometry(0.45, hh, 1, 6), kelpMat); b.geometry.translate(0, hh / 2, 0); b.position.set((rng() - 0.5) * 2.4, 0, (rng() - 0.5) * 2.4); b.rotation.y = rng() * 3; g.add(b); }
      keep(g); live.add(g); anims.push((t) => { for (let k = 0; k < g.children.length; k++) { g.children[k].rotation.z = Math.sin(t * 0.9 + i + k) * 0.14; g.children[k].rotation.x = Math.cos(t * 0.7 + k) * 0.08; } }); }
    // 난파선
    const W = { x: R.x + 13, z: R.z - 9 }; const wy = fy(W.x, W.z);
    { const g = new THREE.Group(); g.position.set(W.x, wy + 0.9, W.z); g.rotation.set(0.1, 0.8, 0.38);
      const hull = makeBoat('#6a4a32', '#4a3020', '#8a6a4a'); hull.scale.setScalar(3.6); g.add(hull);
      const mast = mesh(new THREE.CylinderGeometry(0.22, 0.3, 11, 8), '#5a3c24'); mast.position.set(0, 5.5, 1); mast.rotation.z = 0.25; g.add(mast);
      const yard = mesh(new THREE.CylinderGeometry(0.12, 0.12, 6, 6), '#5a3c24'); yard.rotation.z = Math.PI / 2 + 0.25; yard.position.set(-1.6, 8, 1); g.add(yard);
      const sailRag = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 3.2, 4, 3), new THREE.MeshStandardMaterial({ color: '#d8cfb8', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })); sailRag.position.set(-1.4, 6.2, 1); sailRag.rotation.z = 0.25; g.add(sailRag);
      for (let k = 0; k < 4; k++) { const pl = box(0.5, 0.12, 3 + rng() * 2, '#5a3c24'); pl.position.set(4 + rng() * 3, -0.6, -3 + k * 2.2); pl.rotation.set(rng() * 0.4, rng() * 3, rng() * 0.4); g.add(pl); }
      deco.add(g);
      const lamp = new THREE.PointLight('#ffd27a', 14, 22, 1.6); lamp.position.set(W.x - 2, wy + 3, W.z + 2); keep(lamp); live.add(lamp); }
    chests.push({ id: 'reef', x: W.x - 3.5, z: W.z + 3.5, y: fy(W.x - 3.5, W.z + 3.5), yaw: 2.2 });
    // 바위 문 뒤의 두 번째 보물
    { const a = 2.6; const x = R.x + Math.cos(a) * R.r * 0.62; const z = R.z + Math.sin(a) * R.r * 0.62; const y = fy(x, z);
      for (const s of [-1, 1]) { const p = makeRock(rng, '#5a6a8a'); p.scale.set(2.2, 5.5, 2.2); p.position.set(x + Math.cos(a + Math.PI / 2) * 3 * s, y + 1.5, z + Math.sin(a + Math.PI / 2) * 3 * s); deco.add(p); }
      const topR = makeRock(rng, '#5a6a8a'); topR.scale.set(5.5, 1.8, 2.6); topR.position.set(x, y + 6.2, z); topR.rotation.y = -a; deco.add(topR);
      chests.push({ id: 'reef2', x: x + Math.cos(a) * 2.5, z: z + Math.sin(a) * 2.5, y: fy(x + Math.cos(a) * 2.5, z + Math.sin(a) * 2.5), yaw: -a - Math.PI / 2 }); }
    // 진주 조개 (하루에 한 번씩)
    const pearlMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffd8f0', emissiveIntensity: 1.2, roughness: 0.15 }); glows.push(pearlMat);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + 0.4; const d = R.r * (0.3 + (i % 3) * 0.2); const x = R.x + Math.cos(a) * d; const z = R.z + Math.sin(a) * d; const y = fy(x, z);
      const g = new THREE.Group(); const sh = mesh(new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#f0c8e0'); sh.position.y = 0.3; g.add(sh);
      const lid = new THREE.Group(); lid.position.set(0, 0.3, -0.5); const top = mesh(new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffd8ec'); top.position.z = 0.5; lid.add(top); lid.rotation.x = -0.7; g.add(lid);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), pearlMat); pearl.position.y = 0.42; g.add(pearl);
      g.position.set(x, y, z); g.rotation.y = rng() * 6; keep(g); live.add(g); clams.push({ i, x, z, y, g, pearl, lid }); }
    // 물고기 떼, 해파리, 거북, 물방울
    const fishGeo = new THREE.ConeGeometry(0.16, 0.6, 6).rotateX(Math.PI / 2);
    for (let s = 0; s < 5; s++) { const [cx, cz] = spot(0, R.r * 0.7); const cy = fy(cx, cz) + 4 + rng() * 6; const fm = mat(['#ffb13f', '#5fd8ff', '#ff7eb6', '#ffe14a', '#9affc0'][s], { emissive: ['#ffb13f', '#5fd8ff', '#ff7eb6', '#ffe14a', '#9affc0'][s], emissiveIntensity: 0.35 }); const g = new THREE.Group(); g.position.set(cx, Math.min(cy, SEA_Y - 3), cz);
      const fs = []; for (let k = 0; k < 14; k++) { const f = new THREE.Mesh(fishGeo, fm); const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.25, 4).rotateX(-Math.PI / 2), fm); tail.position.z = -0.4; f.add(tail); f.userData = { r: 3 + rng() * 4, ph: rng() * 6.28, y: (rng() - 0.5) * 2.4, sp: 0.5 + rng() * 0.3 }; g.add(f); fs.push(f); }
      keep(g); live.add(g); const dir = s % 2 ? 1 : -1;
      anims.push((t) => { for (const f of fs) { const u = f.userData; const a = u.ph + t * u.sp * dir; f.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 1.3 + u.ph) * 0.3, Math.sin(a) * u.r); f.rotation.y = -a + (dir > 0 ? 0 : Math.PI); } }); }
    for (let j = 0; j < 7; j++) { const [x, z] = spot(3); const y0 = fy(x, z) + 5 + rng() * 7; const jc = ['#ff9ad0', '#9ad0ff', '#d0a0ff'][j % 3]; const g = new THREE.Group();
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: jc, emissive: jc, emissiveIntensity: 0.9, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); g.add(bell);
      for (let k = 0; k < 6; k++) { const tn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 1.6, 4), new THREE.MeshStandardMaterial({ color: jc, emissive: jc, emissiveIntensity: 0.6, transparent: true, opacity: 0.6 })); tn.position.set(Math.cos(k) * 0.4, -0.8, Math.sin(k) * 0.4); g.add(tn); }
      g.position.set(x, Math.min(y0, SEA_Y - 3), z); keep(g); live.add(g); const yb = g.position.y; anims.push((t) => { g.position.y = yb + Math.sin(t * 0.8 + j) * 1.0; const p = 1 + Math.sin(t * 2 + j) * 0.12; bell.scale.set(p, 2 - p, p); }); }
    { const g = new THREE.Group(); const sh = mesh(new THREE.SphereGeometry(1.1, 14, 10), '#4a9a5a'); sh.scale.set(1, 0.45, 1.25); g.add(sh); const hd = mesh(new THREE.SphereGeometry(0.35, 10, 8), '#8fd08a'); hd.position.set(0, 0.05, 1.55); g.add(hd);
      const flips = []; for (const [sx, sz] of [[1, 0.8], [-1, 0.8], [1, -0.9], [-1, -0.9]]) { const f = mesh(new THREE.SphereGeometry(0.5, 8, 6), '#8fd08a'); f.scale.set(1.3, 0.15, 0.55); f.position.set(sx * 1.2, -0.05, sz); g.add(f); flips.push(f); }
      keep(g); live.add(g); anims.push((t) => { const a = t * 0.16; g.position.set(R.x + Math.cos(a) * R.r * 0.5, SEA_Y - 7 + Math.sin(t * 0.3) * 1.5, R.z + Math.sin(a) * R.r * 0.5); g.rotation.y = -a; for (let k = 0; k < 4; k++) flips[k].rotation.z = Math.sin(t * 2 + k) * 0.4; }); }
    const bubMat = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.6 });
    for (let k = 0; k < 36; k++) { const [x, z] = spot(0); const b = new THREE.Mesh(new THREE.SphereGeometry(0.06 + rng() * 0.1, 6, 5), bubMat); const y0 = fy(x, z); const span = SEA_Y - y0; const ph = rng() * span; keep(b); live.add(b); anims.push((t) => { b.position.set(x + Math.sin(t * 2 + k) * 0.3, y0 + ((t * 1.6 + ph) % span), z); }); }
    // 물 위의 잠수 부표
    const buoy = new THREE.Group(); const fl = mesh(new THREE.SphereGeometry(0.9, 14, 10), '#ff6f4a'); fl.scale.y = 0.7; buoy.add(fl); const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), '#ffffff'); pole.position.y = 1.5; buoy.add(pole);
    const flag = box(1.1, 0.7, 0.05, '#e2533f'); flag.position.set(0.6, 2.4, 0); buoy.add(flag); const stripe = box(1.12, 0.14, 0.06, '#ffffff'); stripe.position.set(0.6, 2.4, 0); stripe.rotation.z = -0.55; buoy.add(stripe);
    buoy.position.set(R.x, SEA_Y, R.z); keep(buoy); live.add(buoy); anims.push((t) => { buoy.position.y = SEA_Y + Math.sin(t * 1.4) * 0.12; buoy.rotation.z = Math.sin(t * 1.1) * 0.08; });
    const lab = makeLabel(`🤿 ${R.name}`, '#fff6c8', 'rgba(20,90,130,0.7)', true); lab.scale.set(4.4, 1.1, 1); lab.position.set(R.x, SEA_Y + 5, R.z); live.add(lab); signs.push(lab);
    const rope = mesh(new THREE.CylinderGeometry(0.05, 0.05, R.depth + 3, 5), '#d9c49a'); rope.position.set(R.x, SEA_Y - (R.depth + 3) / 2, R.z); deco.add(rope);
  }

  // ================= 바다 놀거리: 떠다니는 보물, 부표 레이스 =================
  const seaLoot = [];
  {
    const spots = [[60, 150], [-90, 150], [-150, -60], [140, 60], [0, -150], [95, -120], [-150, 110], [150, -100], [-40, 175], [210, 60]];
    for (const [x, z] of spots) {
      const g = new THREE.Group();
      const crate = box(1.1, 0.8, 1.1, '#b07a44'); crate.position.y = 0.2; g.add(crate);
      for (const s of [-0.4, 0.4]) { const band = box(1.14, 0.84, 0.12, '#6b4426'); band.position.set(0, 0.2, s); g.add(band); }
      const star = mesh(new THREE.OctahedronGeometry(0.3, 0), '#ffd23f', { emissive: '#ffb000', emissiveIntensity: 1.2 }); star.position.y = 1.1; g.add(star);
      const ring = mesh(new THREE.TorusGeometry(1.2, 0.08, 6, 24), '#ffffff', { emissive: '#bfe6ff', emissiveIntensity: 0.5 }); ring.rotation.x = Math.PI / 2; ring.position.y = -0.15; g.add(ring);
      g.position.set(x, SEA_Y, z); live.add(g);
      seaLoot.push({ x, z, g, star });
    }
  }
  const race = { gates: [] };
  {
    // 큰 섬을 한 바퀴 도는 부표 문 12개 (항구 앞에서 출발)
    const N = 12; const R0 = 150;
    for (let i = 0; i < N; i++) {
      const a = Math.PI / 2 - 0.12 + (i / N) * Math.PI * 2 * -1; // 시계 반대로
      const r = R0 + Math.sin(i * 1.7) * 10;
      let x = Math.cos(a) * r; let z = Math.sin(a) * r;
      if (i === 0) { x = 18; z = 150; }
      const g = new THREE.Group(); g.position.set(x, SEA_Y, z);
      const ang = Math.atan2(-Math.sin(a), Math.cos(a)); g.rotation.y = a; // 원 둘레 방향으로 서게
      for (const s of [-1, 1]) {
        const buoy = mesh(new THREE.CylinderGeometry(0.5, 0.65, 1.6, 12), s < 0 ? '#e2533f' : '#ffffff'); buoy.position.set(s * 4, 0.5, 0); g.add(buoy);
        const top = mesh(new THREE.SphereGeometry(0.35, 10, 8), '#ffd23f', { emissive: '#ffb000', emissiveIntensity: 0.4 }); top.position.set(s * 4, 1.5, 0); g.add(top);
      }
      const flag = mesh(new THREE.PlaneGeometry(8, 1.0), i === 0 ? '#ffd23f' : '#3fa9ff', { side: THREE.DoubleSide, transparent: true, opacity: 0.85, emissive: i === 0 ? '#ffb000' : '#1f7fe0', emissiveIntensity: 0.4 }); flag.position.y = 3.2; g.add(flag);
      for (const s of [-1, 1]) { const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), '#ffffff'); pole.position.set(s * 4, 2.2, 0); g.add(pole); }
      live.add(g);
      race.gates.push({ x, z, g, flag, ang });
    }
  }

  // ================= v5.16 새 섬 3곳: 해골 해적섬 · 얼음꽃 빙하섬 · 불꽃 화산섬 =================
  {
    const isle = (id) => ISLANDS.find((q) => q.id === id);
    const spot = (I, minH, maxH, pad, inner = 0.85) => { const s = landSpot(I, minH, maxH, 60, inner, rnd); return s && free(s[0], s[1], pad) ? s : null; };
    const cyl = (rt, rb, h, color, seg = 12, opts) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color, opts);
    const ball = (r, color, opts, seg = 12) => mesh(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), color, opts);
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
    // 떠오르거나(눈은 떨어지는) 작은 알갱이: 김, 불티, 눈
    const drift = (n, color, cx, cz, rad, y0, y1, size, speed, opacity = 0.8, add = true) => {
      const geo = new THREE.BufferGeometry(); const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const an = rnd() * 6.28; const d = Math.sqrt(rnd()) * rad; a.set([cx + Math.cos(an) * d, y0 + rnd() * (y1 - y0), cz + Math.sin(an) * d], i * 3); }
      geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, map: dot, size, transparent: true, opacity, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
      live.add(pts);
      anims.push((t, dt) => { const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { let y = q.getY(i) + dt * speed; if (y > y1) y = y0; else if (y < y0) y = y1; q.setY(i, y); } q.needsUpdate = true; });
      return pts;
    };
    const beachRocks = (I, n, color) => { for (let i = 0; i < n; i++) { const s = landSpot(I, 0.2, 1.6, 60, 1.05, rnd); if (!s || !free(s[0], s[1], 2)) continue; const k = 0.8 + rnd() * 1.5; const r = makeRock(rnd, color); at(r, s[0], s[1], -0.25).scale.setScalar(k); deco.add(r); colliders.push({ x: s[0], z: s[1], r: 0.75 * k, top: heightAt(s[0], s[1]) + 0.45 * k }); } };

    { // ---------- 🏴‍☠️ 해골 해적섬: 모래톱에 걸린 난파선. 돛대를 빙빙 돌아 망대 위 보물로 ----------
      const I = isle('pirate');
      const wood = '#7a5232'; const woodD = '#573a24'; const woodL = '#a8743e';
      const W = I.pois[0]; const g0 = heightAt(W.x, W.z); const deckTop = g0 + 2.7;
      const hull = mesh(new THREE.CylinderGeometry(3.4, 3.4, 16, 18, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2), woodD, { roughness: 0.95, side: THREE.DoubleSide }); hull.scale.z = 0.96; hull.position.set(W.x, deckTop - 0.15, W.z); deco.add(hull);
      const bow = mesh(new THREE.ConeGeometry(3.4, 5.6, 18, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2), woodD, { roughness: 0.95, side: THREE.DoubleSide }); bow.scale.z = 0.96; bow.position.set(W.x + 10.8, deckTop - 0.15, W.z); deco.add(bow);
      const deck = box(16, 0.3, 6.5, woodL); deck.position.set(W.x, deckTop - 0.15, W.z); deco.add(deck);
      const bowDeck = mesh(new THREE.CylinderGeometry(3.25, 3.25, 0.3, 3), woodL); bowDeck.scale.set(1.55, 1, 1); bowDeck.rotation.y = -Math.PI / 2; bowDeck.position.set(W.x + 9.6, deckTop - 0.15, W.z); deco.add(bowDeck);
      for (let i = -3; i <= 3; i++) { const ln = box(16, 0.02, 0.06, wood); ln.position.set(W.x, deckTop + 0.005, W.z + i * 0.9); deco.add(ln); }
      for (const k of [-1, 0, 1]) { const band = box(0.5, 0.2, 6.7, '#3a2a1c'); band.position.set(W.x + k * 5.4, deckTop + 0.02, W.z); deco.add(band); }
      for (const s of [-1, 1]) for (let x = -7.5; x <= 7.5; x += 1.5) { if (s > 0 && x > 0.5 && x < 5) continue; const p = cyl(0.08, 0.08, 0.8, wood, 6); p.position.set(W.x + x, deckTop + 0.4, W.z + s * 3.1); deco.add(p); } // 난간 (나무 상자 쪽은 비워 둔다)
      for (const s of [-1, 1]) { const rail = box(s > 0 ? 8.2 : 15.4, 0.1, 0.14, wood); rail.position.set(W.x + (s > 0 ? -3.6 : 0), deckTop + 0.8, W.z + s * 3.1); deco.add(rail); }
      const quarter = box(4.6, 1.5, 6.5, wood); quarter.position.set(W.x - 5.7, deckTop + 0.75, W.z); deco.add(quarter);
      const door = box(0.06, 1.2, 0.9, '#2a1c12'); door.position.set(W.x - 3.38, deckTop + 0.6, W.z); deco.add(door);
      const wheel = mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 16), woodL); wheel.rotation.y = Math.PI / 2; wheel.position.set(W.x - 4.2, deckTop + 2.5, W.z); deco.add(wheel);
      { const st = cyl(0.07, 0.09, 1, wood, 6); st.position.set(W.x - 4.2, deckTop + 2.0, W.z); deco.add(st); }
      addPlat(I, rectPlat(W.x, W.z, 8, 3.25, deckTop, 0.6));
      addPlat(I, rectPlat(W.x + 9.4, W.z, 1.5, 1.7, deckTop, 0.5));
      addPlat(I, rectPlat(W.x - 5.7, W.z, 2.3, 3.25, deckTop + 1.5, 1.5));
      colliders.push({ x: W.x + 0.8, z: W.z, hw: 9.6, hd: 3.2, top: deckTop }, { x: W.x - 5.7, z: W.z, hw: 2.3, hd: 3.25, top: deckTop + 1.5 });
      // 갑판으로 올라가는 나무 상자, 갑판 위 통
      { const cx = W.x + 2.7; const cz = W.z + 4.3; const top = g0 + 1.35; const gy = heightAt(cx, cz) - 0.3; const cr = box(1.7, top - gy, 1.7, woodL); cr.position.set(cx, (top + gy) / 2, cz); deco.add(cr);
        for (const s of [-1, 1]) { const b = box(1.74, 0.14, 0.14, woodD); b.position.set(cx, top - 0.2, cz + s * 0.7); deco.add(b); }
        addPlat(I, rectPlat(cx, cz, 0.85, 0.85, top, 1.3)); colliders.push({ x: cx, z: cz, hw: 0.85, hd: 0.85, top }); }
      for (const [dx, dz] of [[5.6, -2.2], [6.5, -1.4], [-1.6, 2.4]]) { const b = cyl(0.42, 0.42, 1, '#8a5a32', 12); b.position.set(W.x + dx, deckTop + 0.5, W.z + dz); deco.add(b); for (const y of [0.25, 0.75]) { const r = cyl(0.44, 0.44, 0.08, '#3a2a1c', 12); r.position.set(W.x + dx, deckTop + y, W.z + dz); deco.add(r); } colliders.push({ x: W.x + dx, z: W.z + dz, r: 0.45, top: deckTop + 1 }); }
      // 큰 돛대: 가로대를 밟고 빙 돌아 올라가면 꼭대기 망대
      const mx = W.x + 1.5; const mz = W.z; const N = 6;
      const mast = cyl(0.3, 0.4, 13.4, wood, 10); mast.position.set(mx, deckTop + 6.7, mz); deco.add(mast); colliders.push({ x: mx, z: mz, r: 0.42 });
      for (let i = 0; i < N; i++) {
        const a = 0.6 + i * 1.2; const x = mx + Math.cos(a) * 3; const z = mz + Math.sin(a) * 3; const top = deckTop + 1.4 * (i + 1);
        const plank = box(1.7, 0.2, 1.5, i % 2 ? woodL : '#b98248'); plank.position.set(x, top - 0.1, z); plank.rotation.y = -a; deco.add(plank);
        const arm = box(3, 0.16, 0.18, wood); arm.position.set(mx + Math.cos(a) * 1.5, top - 0.28, mz + Math.sin(a) * 1.5); arm.rotation.y = -a; deco.add(arm);
        addPlat(I, rectPlat(x, z, 0.8, 0.75, top, 0.35));
      }
      const nestTop = deckTop + 1.4 * (N + 1); const aN = 0.6 + (N - 1) * 1.2 + Math.PI;
      const nest = cyl(2.0, 1.7, 0.3, woodL, 20); nest.position.set(mx, nestTop - 0.15, mz); deco.add(nest);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; const p = cyl(0.05, 0.05, 0.8, wood, 6); p.position.set(mx + Math.cos(a) * 1.9, nestTop + 0.4, mz + Math.sin(a) * 1.9); deco.add(p); }
      { const ring = mesh(new THREE.TorusGeometry(1.9, 0.06, 6, 28), wood); ring.rotation.x = Math.PI / 2; ring.position.set(mx, nestTop + 0.8, mz); deco.add(ring); }
      addPlat(I, circlePlat(mx, mz, 2.0, nestTop, 0.35));
      chests.push({ id: I.id, x: mx + Math.cos(aN) * 1.15, z: mz + Math.sin(aN) * 1.15, y: nestTop, yaw: Math.PI / 2 - aN });
      // 찢어진 돛과 해적 깃발
      { const yard = box(0.18, 0.18, 5.6, wood); yard.position.set(mx, nestTop + 3.1, mz); deco.add(yard);
        const sail = mesh(new THREE.PlaneGeometry(5, 1.5, 6, 2), '#e8dcc0', { side: THREE.DoubleSide, roughness: 1 }); const sp = sail.geometry.attributes.position; for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0) sp.setY(i, sp.getY(i) + Math.abs(Math.sin(sp.getX(i) * 2.3)) * 0.6); sail.rotation.y = Math.PI / 2; sail.position.set(mx, nestTop + 2.3, mz); keep(sail); live.add(sail);
        const flag = new THREE.Group(); flag.position.set(mx, deckTop + 13.1, mz); live.add(flag);
        const cloth = mesh(new THREE.PlaneGeometry(1.8, 1.1), '#16161a', { side: THREE.DoubleSide }); cloth.position.x = 0.95; flag.add(cloth);
        for (const sz of [0.012, -0.012]) { const sk = mesh(new THREE.CircleGeometry(0.26, 14), '#f4eedc', { side: THREE.DoubleSide }); sk.position.set(0.95, 0.1, sz); flag.add(sk); for (const r of [-0.6, 0.6]) { const bn = mesh(new THREE.PlaneGeometry(0.85, 0.09), '#f4eedc', { side: THREE.DoubleSide }); bn.position.set(0.95, -0.22, sz); bn.rotation.z = r; flag.add(bn); } }
        anims.push((t) => { flag.rotation.y = Math.sin(t * 2.2) * 0.35; }); }
      { const stump = cyl(0.26, 0.34, 5, wood, 8); stump.position.set(W.x + 6.4, deckTop + 1.9, W.z + 1.2); stump.rotation.set(0.5, 0, -0.75); deco.add(stump); }
      // 보물 모래톱: X 표시와 금화 더미
      const T = I.pois[2]; const ty = heightAt(T.x, T.z);
      const gold = new THREE.MeshStandardMaterial({ color: '#ffd23f', metalness: 0.75, roughness: 0.25, emissive: '#ffb000', emissiveIntensity: 0.4 }); glows.push(gold);
      for (const r of [-1, 1]) { const xm = box(4.6, 0.05, 0.7, '#d63a2a'); xm.position.set(T.x + 4, heightAt(T.x + 4, T.z + 2) + 0.06, T.z + 2); xm.rotation.y = r * Math.PI / 4; keep(xm); deco.add(xm); }
      { const base = box(1.5, 0.8, 1.0, '#8a5a2c'); at(base, T.x, T.z, 0.3); deco.add(base); for (const s of [-0.6, 0.6]) { const b = box(0.14, 0.84, 1.04, '#ffd23f', { metalness: 0.7, roughness: 0.3 }); at(b, T.x + s, T.z, 0.3); deco.add(b); }
        const lid = box(1.5, 0.14, 1.0, '#a8703f'); lid.position.set(T.x, ty + 1.15, T.z - 0.72); lid.rotation.x = -1.1; deco.add(lid);
        for (let i = 0; i < 22; i++) { const a = rnd() * 6.28; const d = rnd() * 1.5; const c = new THREE.Mesh(new THREE.SphereGeometry(0.13 + rnd() * 0.1, 8, 6), gold); c.scale.y = 0.6; c.position.set(T.x + Math.cos(a) * d, ty + (d < 0.6 ? 0.75 : 0.08) + rnd() * 0.1, T.z + Math.sin(a) * d * (d < 0.6 ? 0.6 : 1)); deco.add(c); }
        for (const [dx, c] of [[-0.3, '#ff5f8f'], [0.25, '#5fd8ff'], [0, '#9dff6a']]) { const gem = mesh(new THREE.OctahedronGeometry(0.16, 0), c, { emissive: c, emissiveIntensity: 0.8, roughness: 0.1 }); gem.position.set(T.x + dx, ty + 0.95, T.z + dx * 0.4); deco.add(gem); }
        colliders.push({ x: T.x, z: T.z, r: 1.0 });
        const sh = cyl(0.05, 0.05, 1.6, wood, 6); at(sh, T.x + 5.3, T.z + 0.6, 0.7); sh.rotation.z = 0.25; deco.add(sh); const bl = box(0.34, 0.45, 0.04, '#8a8a92', { metalness: 0.7 }); at(bl, T.x + 5.5, T.z + 0.6, 0.05); bl.rotation.z = 0.25; deco.add(bl); }
      // 대포 언덕
      const K = I.pois[3]; const out = Math.atan2(K.x - I.x, K.z - I.z); // 바다 쪽
      for (const k of [-1, 0, 1]) {
        const ya = out + k * 0.55; const x = K.x + Math.sin(ya) * 3.2; const z = K.z + Math.cos(ya) * 3.2; const cg = new THREE.Group();
        const car = box(1.0, 0.45, 1.5, wood); car.position.y = 0.5; cg.add(car);
        for (const s of [-1, 1]) for (const zz of [-0.45, 0.45]) { const wh = cyl(0.36, 0.36, 0.14, '#3a2a1c', 12); wh.rotation.z = Math.PI / 2; wh.position.set(s * 0.6, 0.36, zz); cg.add(wh); }
        const brl = cyl(0.24, 0.34, 2.2, '#2a2a30', 12, { metalness: 0.6, roughness: 0.4 }); brl.rotation.x = Math.PI / 2 - 0.22; brl.position.set(0, 1.0, 0.45); cg.add(brl);
        const rim = cyl(0.3, 0.3, 0.16, '#1a1a1e', 12); rim.rotation.x = Math.PI / 2 - 0.22; rim.position.set(0, 1.23, 1.5); cg.add(rim);
        at(cg, x, z); cg.rotation.y = ya; deco.add(cg); colliders.push({ x, z, r: 0.95 });
        for (const [bx, by, bz] of [[0.9, 0.2, -0.3], [1.3, 0.2, -0.3], [1.1, 0.2, 0.05], [1.1, 0.52, -0.18]]) { const cb = ball(0.2, '#1a1a1e', { metalness: 0.5, roughness: 0.4 }, 10); cb.position.set(x + bx * Math.cos(ya), heightAt(x, z) + by, z - bx * Math.sin(ya) + bz); deco.add(cb); }
      }
      { const pole = cyl(0.08, 0.1, 5, wood, 6); at(pole, K.x, K.z, 2.5); deco.add(pole); colliders.push({ x: K.x, z: K.z, r: 0.25 }); const fl = mesh(new THREE.PlaneGeometry(1.5, 0.9), '#d63a2a', { side: THREE.DoubleSide }); fl.position.set(K.x + 0.8, heightAt(K.x, K.z) + 4.4, K.z); keep(fl); live.add(fl); anims.push((t) => { fl.rotation.y = Math.sin(t * 2.6) * 0.3; }); }
      // 야자나무, 바위, 덤불, 횃불
      beachRocks(I, 12, '#9a958a');
      for (let i = 0; i < 18; i++) { const s = spot(I, 0.9, 6, 2.5); if (!s) continue; const pm = makePalm(rnd); at(pm, s[0], s[1], -0.1); pm.rotation.y = rnd() * 6; deco.add(pm); colliders.push({ x: s[0], z: s[1], r: 0.35 }); }
      for (let i = 0; i < 10; i++) { const s = spot(I, 2.2, 9, 1.5); if (!s) continue; const b = makeBush(rnd); at(b, s[0], s[1]).scale.setScalar(0.9 + rnd() * 0.6); deco.add(b); }
      const flame = new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ff8a1a', emissiveIntensity: 0.6 }); glows.push(flame);
      for (const [x, z] of [[I.land.x - 8, I.land.z - 3.4], [I.land.x - 8, I.land.z + 3.4], [W.x + 5, W.z + 7], [W.x - 4, W.z + 7], [T.x - 3, T.z - 3], [GATES.cove.x + 8, GATES.cove.z - 4.5], [GATES.cove.x + 8, GATES.cove.z + 4.5]]) {
        if (heightAt(x, z) < 0.6) continue;
        const p = cyl(0.07, 0.09, 1.9, wood, 6); at(p, x, z, 0.95); deco.add(p); const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), flame); f.scale.y = 1.4; at(f, x, z, 2.05); deco.add(f); colliders.push({ x, z, r: 0.2 });
      }
      for (let i = 0, n = 0; i < 40 && n < 12; i++) { const s = spot(I, 0.8, 5, 2); if (s) { forage.push({ island: I.id, item: '해적 금화', x: s[0], z: s[1] }); n++; } }
    }

    { // ---------- 🧊 얼음꽃 빙하섬: 얼음 기둥을 돌아 올라가는 봉우리, 밤에는 오로라 ----------
      const I = isle('ice');
      const iceM = new THREE.MeshStandardMaterial({ color: '#d4f0ff', emissive: '#3fa8ff', emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.9 }); glows.push(iceM);
      const warm = new THREE.MeshStandardMaterial({ color: '#fff2b0', emissive: '#ffb84a', emissiveIntensity: 0.6 }); glows.push(warm);
      const H = I.pois[0]; const steps = 7;
      const g0 = heightAt(H.x, H.z) - 0.1; // 봉우리 둘레는 평평한 마루 (world.js islandH)
      for (let i = 0; i < steps; i++) {
        const a = i * 0.72 + 3.5; const rad = 6.6 - i * 0.4; const x = H.x + Math.cos(a) * rad; const z = H.z + Math.sin(a) * rad; const top = g0 + 1.5 + i * 1.5; // 첫 기둥은 부두 쪽(서쪽) 마루 위
        const gy = heightAt(x, z) - 0.5; const h = top - gy;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.36, h, 6), iceM); col.position.set(x, gy + h / 2, z); col.rotation.y = a; deco.add(col);
        const cap = cyl(1.42, 1.42, 0.2, '#f6fcff', 6, { roughness: 0.6 }); cap.position.set(x, top - 0.1, z); cap.rotation.y = a; deco.add(cap);
        addPlat(I, circlePlat(x, z, 1.3, top, 0.5)); colliders.push({ x, z, r: 1.2, top: top - 0.3 });
      }
      { const top = g0 + 1.5 + steps * 1.5 + 0.2; const gy = heightAt(H.x, H.z) - 0.5; const h = top - gy;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.2, h, 6), iceM); col.position.set(H.x, gy + h / 2, H.z); deco.add(col);
        const cap = cyl(1.95, 1.95, 0.25, '#f6fcff', 6, { roughness: 0.6 }); cap.position.set(H.x, top - 0.125, H.z); deco.add(cap);
        addPlat(I, circlePlat(H.x, H.z, 1.85, top, 0.6)); colliders.push({ x: H.x, z: H.z, r: 1.9, top: top - 0.3 });
        chests.push({ id: I.id, x: H.x - 0.3, z: H.z - 0.5, y: top, yaw: 2.6 });
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: '#e8fbff', emissive: '#7ff0ff', emissiveIntensity: 1.4, roughness: 0.1 })); star.scale.y = 1.6; star.position.set(H.x, top + 6, H.z); keep(star); live.add(star); anims.push((t) => { star.rotation.y = t * 0.8; star.position.y = top + 6 + Math.sin(t * 1.3) * 0.4; });
        for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.2; const d = 8.6 + (k % 2) * 1.6; const x = H.x + Math.cos(a) * d; const z = H.z + Math.sin(a) * d; if (heightAt(x, z) < 0.8 || !free(x, z, 1.2)) continue; const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), iceM); c.scale.set(1, 3 + (k % 3), 1); at(c, x, z, 1.6); c.rotation.z = (k % 2 ? 1 : -1) * 0.25; deco.add(c); colliders.push({ x, z, r: 0.7 }); } }
      // 오로라 (밤에만 보인다)
      const auroras = [];
      ['#5fffc8', '#7fb8ff', '#d08fff'].forEach((c, k) => {
        const geo = new THREE.PlaneGeometry(96, 20, 64, 4); const q = geo.attributes.position; const col = new Float32Array(q.count * 3); const base = new THREE.Color(c);
        for (let i = 0; i < q.count; i++) { // 물결치는 커튼 모양, 아래쪽이 밝고 위로 갈수록 흐려지며 세로 줄무늬가 진다
          const x = q.getX(i); const v = (q.getY(i) + 10) / 20; q.setZ(i, Math.sin(x * 0.11 + k * 2.1) * 6 + Math.sin(x * 0.045 + k) * 9);
          const b = (v < 0.25 ? v / 0.25 : 1 - (v - 0.25) / 0.75) * (0.55 + 0.45 * Math.sin(x * 0.42 + k * 1.3)) * (1 - Math.abs(x) / 48) ** 0.5;
          col.set([base.r * b, base.g * b, base.b * b], i * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        m.position.set(I.x + 34 + k * 10, 36 + k * 6, I.z - 44 + k * 24); m.rotation.y = 0.9 + k * 0.25; m.visible = false; keep(m); live.add(m); auroras.push(m); // 섬 뒤쪽(먼바다 쪽) 하늘에 걸려서 부두에서 올려다보인다
      });
      anims.push((t) => auroras.forEach((m, k) => { m.visible = nightK > 0.03; m.material.opacity = nightK * (0.55 + 0.2 * Math.sin(t * 0.7 + k * 2)); m.position.y = 36 + k * 6 + Math.sin(t * 0.3 + k) * 1.5; }));
      // 이글루 마을
      const V = I.pois[1];
      for (const [dx, dz, rot] of [[-4.2, -1.5, 0.9], [4.2, -2.4, -0.8], [0, 4.6, Math.PI]]) {
        const x = V.x + dx; const z = V.z + dz; const ig = new THREE.Group();
        const dome = mesh(new THREE.SphereGeometry(2.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#f4faff', { roughness: 0.9 }); ig.add(dome);
        for (const [yy, rr] of [[0.55, 2.24], [1.15, 1.99], [1.7, 1.55]]) { const ln = mesh(new THREE.TorusGeometry(rr, 0.03, 4, 28), '#c4dceb'); ln.rotation.x = Math.PI / 2; ln.position.y = yy; ig.add(ln); }
        const tun = box(1.5, 1.25, 1.3, '#eaf4fb'); tun.position.set(0, 0.62, 2.4); ig.add(tun);
        const hole = box(0.95, 0.95, 0.06, '#18222c'); hole.position.set(0, 0.5, 3.06); ig.add(hole);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), warm); lamp.position.set(0.95, 1.1, 2.9); ig.add(lamp);
        at(ig, x, z, -0.1); ig.rotation.y = rot; deco.add(ig); colliders.push({ x, z, r: 2.3 }, { x: x + Math.sin(rot) * 2.5, z: z + Math.cos(rot) * 2.5, r: 0.8 });
      }
      { const fy = heightAt(V.x, V.z); for (let k = 0; k < 4; k++) { const lg = cyl(0.1, 0.1, 1.1, '#6b4426', 6); lg.rotation.set(Math.PI / 2 - 0.5, k * 1.57, 0, 'YXZ'); lg.position.set(V.x, fy + 0.3, V.z); deco.add(lg); } const fire = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), warm); fire.scale.y = 1.5; fire.position.set(V.x, fy + 0.55, V.z); deco.add(fire); colliders.push({ x: V.x, z: V.z, r: 0.6 }); }
      // 눈사람 언덕
      const S = I.pois[2];
      for (const [dx, dz, c, sc] of [[0, 0, '#e2533f', 1.2], [3, 1.6, '#3fa3d6', 0.9], [-2.6, 2.2, '#8f6aff', 0.8], [1, -3, '#ffb13f', 1.0]]) {
        const x = S.x + dx; const z = S.z + dz; if (heightAt(x, z) < 0.8) continue; const sm = new THREE.Group();
        for (const [yy, rr] of [[0.6, 0.72], [1.55, 0.52], [2.25, 0.36]]) { const b = ball(rr, '#fafdff', { roughness: 0.9 }, 14); b.position.y = yy; sm.add(b); }
        const nose = mesh(new THREE.ConeGeometry(0.07, 0.4, 8), '#ff8a2a'); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.25, 0.5); sm.add(nose);
        for (const s of [-1, 1]) { const e = ball(0.05, '#1a1a1e', {}, 6); e.position.set(s * 0.13, 2.36, 0.32); sm.add(e); const arm = cyl(0.03, 0.03, 0.9, '#6b4426', 5); arm.rotation.z = s * 1.1; arm.position.set(s * 0.8, 1.7, 0); sm.add(arm); }
        const scarf = mesh(new THREE.TorusGeometry(0.4, 0.1, 6, 16), c); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.98; sm.add(scarf);
        const hat = cyl(0.26, 0.28, 0.34, '#2a2a33', 12); hat.position.y = 2.72; sm.add(hat); const brim = cyl(0.42, 0.42, 0.05, '#2a2a33', 12); brim.position.y = 2.56; sm.add(brim);
        at(sm, x, z, -0.1); sm.rotation.y = Math.atan2(I.land.x - x, I.land.z - z); sm.scale.setScalar(sc); deco.add(sm); colliders.push({ x, z, r: 0.7 * sc });
      }
      // 눈 덮인 나무, 얼음 결정, 바위, 내리는 눈
      for (let i = 0; i < 18; i++) {
        const s = spot(I, 0.9, 9, 2.2); if (!s) continue; const tr = new THREE.Group(); const k = 1 + rnd() * 0.7;
        const trunk = cyl(0.16, 0.22, 1.0, '#6b4a30', 8); trunk.position.y = 0.5; tr.add(trunk);
        for (const [yy, rr, hh] of [[1.5, 1.25, 1.7], [2.4, 0.95, 1.4], [3.2, 0.65, 1.2]]) { const c = mesh(new THREE.ConeGeometry(rr, hh, 9), '#3f8f7a'); c.position.y = yy; tr.add(c); const sn = mesh(new THREE.ConeGeometry(rr * 0.78, hh * 0.62, 9), '#fafdff', { roughness: 0.9 }); sn.position.y = yy + hh * 0.22; tr.add(sn); }
        at(tr, s[0], s[1], -0.1); tr.scale.setScalar(k); deco.add(tr); colliders.push({ x: s[0], z: s[1], r: 0.4 });
      }
      for (let i = 0; i < 14; i++) { const s = spot(I, 0.8, 9, 1.6); if (!s) continue; for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 + rnd() * 0.25, 0), iceM); c.scale.y = 2 + rnd() * 1.6; at(c, s[0] + (k - 1) * 0.45, s[1] + (rnd() - 0.5) * 0.6, 0.5 + rnd() * 0.3); c.rotation.z = (k - 1) * 0.3; deco.add(c); } colliders.push({ x: s[0], z: s[1], r: 0.6 }); }
      beachRocks(I, 10, '#c4dceb');
      drift(260, '#ffffff', I.x, I.z, I.r + 4, 0.5, 17, 0.4, -1.4, 0.85, false);
      for (let i = 0, n = 0; i < 40 && n < 12; i++) { const s = spot(I, 0.8, 8, 2); if (s) { forage.push({ island: I.id, item: '얼음꽃', x: s[0], z: s[1] }); n++; } }
    }

    { // ---------- 🌋 불꽃 화산섬: 분화구 용암 위 돌기둥을 건너 한가운데 보물로 ----------
      const I = isle('volcano'); const C = I.hill;
      const lavaM = new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff4a00', emissiveIntensity: 1.8, roughness: 0.35 });
      anims.push((t) => { lavaM.emissiveIntensity = 1.6 + Math.sin(t * 2.2) * 0.5; });
      const basalt = '#2a2428';
      const lava = new THREE.Mesh(new THREE.CircleGeometry(CRATER.r + 0.3, 28).rotateX(-Math.PI / 2), lavaM); lava.position.set(C.x, CRATER.y, C.z); keep(lava); live.add(lava);
      colliders.push({ x: C.x, z: C.z, r: CRATER.r - 0.3, top: CRATER.y + 0.8 });
      const rimY = heightAt(C.x + 6.3, C.z);
      const column = (x, z, r, top) => { const h = top - (CRATER.y - 1.5); const col = cyl(r, r * 1.12, h, basalt, 6, { roughness: 0.7 }); col.position.set(x, top - h / 2, z); col.rotation.y = x; deco.add(col); const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.15, 0.08, 6, 12), lavaM); ring.rotation.x = Math.PI / 2; ring.position.set(x, CRATER.y + 0.06, z); deco.add(ring); addPlat(I, circlePlat(x, z, r, top, 0.8)); colliders.push({ x, z, r: r - 0.1, top: top - 0.3 }); };
      column(C.x + Math.cos(0.2) * 5.0, C.z + Math.sin(0.2) * 5.0, 0.95, rimY + 0.2);
      column(C.x + Math.cos(1.1) * 3.2, C.z + Math.sin(1.1) * 3.2, 0.9, rimY + 0.6);
      column(C.x, C.z, 1.8, rimY + 1.0);
      chests.push({ id: I.id, x: C.x - 0.55, z: C.z - 0.35, y: rimY + 1.0, yaw: 1.1 });
      // 분화구 연기
      const smokeM = new THREE.MeshBasicMaterial({ color: '#5a5258', transparent: true, opacity: 0.3, depthWrite: false });
      const puffs = []; for (let i = 0; i < 7; i++) { const pf = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), smokeM); keep(pf); live.add(pf); puffs.push(pf); }
      anims.push((t) => puffs.forEach((pf, i) => { const k = (t * 0.07 + i / puffs.length) % 1; pf.position.set(C.x + Math.sin(i * 2.4 + k * 3) * (1 + k * 4) + k * 6, CRATER.y + 3 + k * 26, C.z + Math.cos(i * 1.7) * (1 + k * 3)); pf.scale.setScalar(0.8 + k * 2.4); pf.visible = k > 0.03; }));
      // 산비탈을 타고 흐르는 용암
      for (const a0 of [2.5, 3.95, 5.35]) for (let d = 7.2; d < 23; d += 1.5) {
        const a = a0 + Math.sin(d * 0.45 + a0) * 0.1; const x = C.x + Math.cos(a) * d; const z = C.z + Math.sin(a) * d; const y = heightAt(x, z);
        const a2 = a0 + Math.sin((d + 1.5) * 0.45 + a0) * 0.1; const x2 = C.x + Math.cos(a2) * (d + 1.5); const z2 = C.z + Math.sin(a2) * (d + 1.5); const y2 = heightAt(x2, z2);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(1.2 - d * 0.02, 0.1, Math.hypot(x2 - x, z2 - z, y2 - y) + 0.3), lavaM); seg.position.set((x + x2) / 2, (y + y2) / 2 + 0.07, (z + z2) / 2); seg.lookAt(x2, y2 + 0.07, z2); deco.add(seg);
      }
      // 김 나는 온천
      const o = I.oasis;
      const pool = new THREE.Mesh(new THREE.CircleGeometry(o.r + 0.7, 32).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#5fe6dc', emissive: '#1fa8a0', emissiveIntensity: 0.35, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.86 }));
      pool.position.set(o.x, 0.05, o.z); keep(pool); deco.add(pool); colliders.push({ x: o.x, z: o.z, r: o.r - 0.6 });
      for (let k = 0; k < 11; k++) { const a = k * 0.571 + 0.2; const d = o.r + 1.5 + (k % 2) * 0.5; const x = o.x + Math.cos(a) * d; const z = o.z + Math.sin(a) * d; const r = makeRock(rnd, '#4a4248'); at(r, x, z, -0.2).scale.setScalar(0.9 + (k % 3) * 0.3); deco.add(r); }
      drift(70, '#ffffff', o.x, o.z, o.r, 0.2, 5.5, 0.9, 0.8, 0.35, false);
      // 흑요석 숲
      const O = I.pois[2];
      for (let i = 0; i < 22; i++) {
        const a = rnd() * 6.28; const d = 1.5 + Math.sqrt(rnd()) * 10; const x = O.x + Math.cos(a) * d; const z = O.z + Math.sin(a) * d;
        if (heightAt(x, z) < 0.8 || !free(x, z, 1.3)) continue; const h = 2.6 + rnd() * 4.2; const r = 0.45 + rnd() * 0.5;
        const sp = mesh(new THREE.ConeGeometry(r, h, 5), '#1e1820', { metalness: 0.7, roughness: 0.18 }); at(sp, x, z, h / 2 - 0.2); sp.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3); deco.add(sp);
        if (i % 3 === 0) { const gl = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, 0.07, 6, 10), lavaM); gl.rotation.x = Math.PI / 2; at(gl, x, z, 0.08); deco.add(gl); }
        colliders.push({ x, z, r: r * 0.8 });
      }
      // 타 버린 나무, 바위, 불티
      for (let i = 0; i < 14; i++) {
        const s = spot(I, 0.9, 7, 2); if (!s) continue; const tr = new THREE.Group(); const h = 2.2 + rnd() * 1.4;
        const trunk = cyl(0.1, 0.22, h, '#2a2226', 7); trunk.position.y = h / 2; trunk.rotation.z = (rnd() - 0.5) * 0.2; tr.add(trunk);
        for (let k = 0; k < 3; k++) { const br = cyl(0.03, 0.07, 1.1, '#2a2226', 5); br.position.set(Math.cos(k * 2.1) * 0.4, h * (0.55 + k * 0.15), Math.sin(k * 2.1) * 0.4); br.rotation.set(Math.sin(k * 2.1) * 0.9, 0, -Math.cos(k * 2.1) * 0.9); tr.add(br); }
        at(tr, s[0], s[1], -0.1); tr.rotation.y = rnd() * 6; deco.add(tr); colliders.push({ x: s[0], z: s[1], r: 0.3 });
      }
      beachRocks(I, 14, '#3e363c');
      for (let i = 0; i < 12; i++) { const s = spot(I, 1.2, 9, 2); if (!s) continue; const k = 1 + rnd() * 1.6; const r = makeRock(rnd, '#3a3238'); at(r, s[0], s[1], -0.2).scale.setScalar(k); deco.add(r); colliders.push({ x: s[0], z: s[1], r: 0.7 * k, top: heightAt(s[0], s[1]) + 0.45 * k }); }
      drift(110, '#ffb04a', C.x, C.z, 22, 2, 24, 0.32, 1.5, 0.9);
      for (let i = 0, n = 0; i < 60 && n < 10; i++) { const s = spot(I, 0.9, 9, 2); if (s) { forage.push({ island: I.id, item: '용암 구슬', x: s[0], z: s[1] }); n++; } }
    }
    // ================= v5.28 새 섬 3곳: 달콤 과자섬 · 달토끼 초승달섬 · 공룡 화석섬 =================
    { // ---------- 🍰 달콤 과자섬: 마시멜로를 밟고 통통 튀어 3단 케이크 꼭대기 보물로 ----------
      const I = isle('candy'); const H = I.hill; const g0 = heightAt(H.x, H.z);
      const cream = '#fff6e6'; const choco = '#6b3f26'; const sweets = ['#ff7eb6', '#7fd8ff', '#ffd84a', '#9fe6a0', '#c79aff'];
      const flame = new THREE.MeshStandardMaterial({ color: '#fff2b0', emissive: '#ffb84a', emissiveIntensity: 0.6 }); glows.push(flame);
      const tiers = [[7, 2.2, '#f2b872'], [4.8, 4.6, '#ffb3d1'], [2.8, 7.0, '#fff1d0']]; // [반지름, 윗면 높이, 빵 색]
      tiers.forEach(([r, top, c], k) => {
        const bot = k ? tiers[k - 1][1] : -0.5; const h = top - bot;
        const body = cyl(r, r, h, c, 36, { roughness: 0.9 }); body.position.set(H.x, g0 + bot + h / 2, H.z); deco.add(body);
        const mid = cyl(r + 0.03, r + 0.03, 0.22, k === 1 ? cream : '#e2533f', 36); mid.position.set(H.x, g0 + bot + h * 0.5, H.z); deco.add(mid); // 가운데 잼·크림 줄
        const icing = cyl(r + 0.1, r + 0.1, 0.26, cream, 36, { roughness: 0.6 }); icing.position.set(H.x, g0 + top - 0.115, H.z); deco.add(icing);
        const n = Math.round(r * 4.5);
        for (let i = 0; i < n; i++) { // 흘러내린 크림
          const a = (i / n) * 6.283 + k; const d = ball(0.34, cream, { roughness: 0.6 }, 8); d.scale.set(1, 1.1 + (i % 3) * 0.75, 0.55);
          d.position.set(H.x + Math.cos(a) * r, g0 + top - 0.4 - (i % 3) * 0.2, H.z + Math.sin(a) * r); d.rotation.y = -a + Math.PI / 2; deco.add(d);
        }
        if (k < 2) for (let i = 0; i < n; i += 2) { // 가장자리 크림 꽃과 딸기
          const a = (i / n) * 6.283 + 0.2 + k; const x = H.x + Math.cos(a) * (r - 0.45); const z = H.z + Math.sin(a) * (r - 0.45);
          const puff = ball(0.3, cream, { roughness: 0.6 }, 8); puff.scale.y = 0.7; puff.position.set(x, g0 + top + 0.16, z); deco.add(puff);
          const berry = mesh(new THREE.ConeGeometry(0.2, 0.36, 8), '#e2334a', { roughness: 0.5 }); berry.rotation.x = Math.PI; berry.position.set(x, g0 + top + 0.5, z); deco.add(berry);
        }
        addPlat(I, circlePlat(H.x, H.z, r, g0 + top, h));
        colliders.push({ x: H.x, z: H.z, r: r - 0.15, top: g0 + top - 0.3 });
      });
      // 통통 마시멜로 (밟으면 딱 한 층 위로 튄다): 땅 → 1단 → 2단 → 3단
      const mallows = [];
      [[8.4, 0.3, -0.1, 1.15], [5.9, 2.5, tiers[0][1], 0.95], [3.8, 4.7, tiers[1][1], 0.85]].forEach(([d, a, base, r], k) => {
        const x = H.x + Math.cos(a) * d; const z = H.z + Math.sin(a) * d; const y0 = k ? g0 + base : heightAt(x, z) - 0.1; const top = y0 + 0.8;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.8, 20).translate(0, 0.4, 0), mat(k % 2 ? '#ffd0e6' : '#ffffff', { roughness: 0.95 })); m.position.set(x, y0, z); m.castShadow = true; keep(m); live.add(m);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.66, 0.06, 6, 22).rotateX(Math.PI / 2).translate(0, 0.82, 0), mat('#ff7eb6', { emissive: '#ff7eb6', emissiveIntensity: 0.5 })); m.add(ring);
        const p = addPlat(I, circlePlat(x, z, r * 0.95, top, 0.8, { bounce: Math.sqrt(76 * (g0 + tiers[k][1] - top + 0.9)) }));
        if (!k) colliders.push({ x, z, r: r * 0.6, top: top - 0.3 });
        mallows.push({ m, p });
      });
      anims.push((t, dt) => { for (const q of mallows) { if (q.p.squash > 0) q.p.squash = Math.max(0, q.p.squash - dt * 3.5); const k = q.p.squash ?? 0; q.m.scale.set(1 + k * 0.18, 1 - k * 0.45, 1 + k * 0.18); } });
      { // 꼭대기: 체리와 촛불, 보물
        const top = g0 + tiers[2][1];
        const cherry = ball(0.7, '#d81e3c', { roughness: 0.25, metalness: 0.1 }, 16); cherry.position.set(H.x - 0.9, top + 0.65, H.z - 0.6); deco.add(cherry); colliders.push({ x: H.x - 0.9, z: H.z - 0.6, r: 0.65 });
        const stem = cyl(0.04, 0.05, 1.0, '#4f8a3a', 6); stem.position.set(H.x - 0.75, top + 1.7, H.z - 0.6); stem.rotation.z = -0.3; deco.add(stem);
        for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; const x = H.x + Math.cos(a) * 2.35; const z = H.z + Math.sin(a) * 2.35; const cd = cyl(0.09, 0.09, 0.9, sweets[i % 5], 8); cd.position.set(x, top + 0.45, z); deco.add(cd); const f = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), flame); f.scale.y = 1.6; f.position.set(x, top + 1.05, z); deco.add(f); }
        chests.push({ id: I.id, x: H.x + 0.9, z: H.z + 0.5, y: top, yaw: 0.9 });
      }
      // 막대사탕·지팡이 사탕·솜사탕 나무·젤리
      const lolly = (x, z, h, r, c) => {
        const st = cyl(0.07, 0.08, h, '#ffffff', 6); at(st, x, z, h / 2); deco.add(st);
        const g = new THREE.Group(); const disc = cyl(r, r, 0.24, c, 22, { roughness: 0.35 }); disc.rotation.x = Math.PI / 2; g.add(disc);
        for (const rr of [0.72, 0.4]) for (const s of [-1, 1]) { const sw = mesh(new THREE.TorusGeometry(r * rr, 0.045, 5, 20), '#ffffff'); sw.position.z = s * 0.13; g.add(sw); }
        at(g, x, z, h + r * 0.8); g.rotation.y = rnd() * 3.14; deco.add(g); colliders.push({ x, z, r: 0.25 });
      };
      const L = I.pois[3];
      for (let i = 0; i < 13; i++) { const a = rnd() * 6.28; const d = 1 + Math.sqrt(rnd()) * 8; const x = L.x + Math.cos(a) * d; const z = L.z + Math.sin(a) * d; if (heightAt(x, z) < 0.8 || !free(x, z, 1.2)) continue; lolly(x, z, 2.2 + rnd() * 2.6, 0.8 + rnd() * 0.6, sweets[i % 5]); }
      for (let i = 0; i < 8; i++) { const s = spot(I, 0.8, 4, 2); if (s) lolly(s[0], s[1], 1.8 + rnd() * 1.6, 0.7 + rnd() * 0.3, sweets[(i + 2) % 5]); }
      { // 떨어뜨린 커다란 아이스크림
        const y = heightAt(L.x, L.z); const sc = ball(1.9, '#ffb3d1', { roughness: 0.8 }, 18); sc.scale.y = 0.72; sc.position.set(L.x, y + 0.9, L.z); deco.add(sc);
        const sc2 = ball(1.2, '#bff0e0', { roughness: 0.8 }, 14); sc2.scale.y = 0.6; sc2.position.set(L.x + 1.7, y + 0.4, L.z + 0.9); deco.add(sc2);
        const cone = mesh(new THREE.ConeGeometry(1.25, 3.4, 14), '#d9a05a', { roughness: 0.9 }); cone.position.set(L.x - 0.5, y + 3.0, L.z - 0.3); cone.rotation.z = 0.35; deco.add(cone);
        colliders.push({ x: L.x, z: L.z, r: 1.9 });
      }
      for (let i = 0; i < 9; i++) { // 지팡이 사탕
        const s = spot(I, 0.8, 4, 1.8); if (!s) continue; const h = 2 + rnd() * 1.2; const g = new THREE.Group();
        const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), new THREE.Vector3(0.25, h + 0.5, 0), new THREE.Vector3(0.75, h + 0.55, 0), new THREE.Vector3(1.0, h + 0.1, 0)];
        const curve = new THREE.CatmullRomCurve3(pts); g.add(mesh(new THREE.TubeGeometry(curve, 18, 0.16, 8), '#ffffff', { roughness: 0.4 }));
        for (let k = 1; k < 11; k++) { const u = k / 11; const p = curve.getPointAt(u); const tg = curve.getTangentAt(u); const rg = mesh(new THREE.TorusGeometry(0.165, 0.04, 5, 12), '#e2334a'); rg.position.copy(p); rg.lookAt(p.clone().add(tg)); g.add(rg); }
        at(g, s[0], s[1], -0.1); g.rotation.y = rnd() * 6.28; deco.add(g); colliders.push({ x: s[0], z: s[1], r: 0.3 });
      }
      for (let i = 0; i < 10; i++) { // 솜사탕 나무
        const s = spot(I, 0.8, 4, 2.2); if (!s) continue; const c = i % 2 ? '#ffc4e0' : '#c4e6ff'; const h = 1.6 + rnd() * 0.8;
        const st = cyl(0.09, 0.12, h, '#f4e6c8', 6); at(st, s[0], s[1], h / 2); deco.add(st);
        for (const [dx, dy, dz, rr] of [[0, 0.7, 0, 1.0], [0.6, 0.4, 0.2, 0.7], [-0.5, 0.5, -0.3, 0.75], [0.1, 1.3, 0.1, 0.65]]) { const b = ball(rr, c, { roughness: 1 }, 10); at(b, s[0] + dx, s[1] + dz, h + dy); deco.add(b); }
        colliders.push({ x: s[0], z: s[1], r: 0.35 });
      }
      const jelly = sweets.map((c) => { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.25, transparent: true, opacity: 0.9 }); glows.push(m); return m; });
      for (let i = 0; i < 26; i++) { const s = spot(I, 0.7, 4, 0.8, 0.95); if (!s) continue; const r = 0.28 + rnd() * 0.3; const j = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), jelly[i % 5]); j.scale.y = 1.25; at(j, s[0], s[1]); keep(j); deco.add(j); }
      // 과자집 골목
      const G = I.pois[2];
      for (const [dx, dz, rot, wall] of [[-4.2, -1.2, 0.7, '#b5713c'], [3.8, -2.0, -0.6, '#c58a4c'], [0.2, 4.4, Math.PI, '#a8642f']]) {
        const x = G.x + dx; const z = G.z + dz; const hs = new THREE.Group();
        const body = box(3.4, 2.3, 3.0, wall, { roughness: 0.95 }); body.position.y = 1.15; hs.add(body);
        const roof = mesh(new THREE.CylinderGeometry(0.02, 2.75, 1.9, 4), cream, { roughness: 0.7 }); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.9); roof.position.y = 3.2; hs.add(roof);
        for (let i = 0; i < 7; i++) { const d = ball(0.24, cream, { roughness: 0.6 }, 8); d.scale.y = 1.5; d.position.set(-1.6 + i * 0.53, 2.25, 1.55); hs.add(d); }
        const door = box(0.8, 1.4, 0.1, choco); door.position.set(0, 0.7, 1.52); hs.add(door);
        for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(0.36, 14), flame); w.position.set(s * 1.05, 1.45, 1.515); hs.add(w); const cane = cyl(0.07, 0.07, 1.5, '#e2334a', 6); cane.position.set(s * 0.6, 0.75, 1.6); hs.add(cane); }
        for (let i = 0; i < 6; i++) { const gd = ball(0.16, sweets[i % 5], { roughness: 0.3 }, 8); gd.position.set(-1.2 + (i % 3) * 1.2, 2.85 + Math.floor(i / 3) * 0.55, 1.2 - Math.floor(i / 3) * 0.5); hs.add(gd); }
        at(hs, x, z, -0.1); hs.rotation.y = rot; deco.add(hs); colliders.push({ x, z, r: 2.1 });
      }
      { // 초콜릿 연못과 3단 초콜릿 분수, 가장자리 쿠키
        const o = I.oasis;
        const pool = new THREE.Mesh(new THREE.CircleGeometry(o.r + 0.7, 32).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#5a3320', roughness: 0.12, clearcoat: 1 })); pool.position.set(o.x, 0.05, o.z); keep(pool); deco.add(pool);
        colliders.push({ x: o.x, z: o.z, r: o.r - 0.6 });
        for (const [r, y] of [[1.3, 0.3], [0.85, 0.95], [0.45, 1.55]]) { const b = cyl(r, r * 0.8, 0.26, '#e8d8c0', 18); b.position.set(o.x, y, o.z); deco.add(b); const c = cyl(r * 0.92, r * 0.92, 0.1, choco, 18, { roughness: 0.15 }); c.position.set(o.x, y + 0.17, o.z); deco.add(c); const pst = cyl(0.14, 0.2, 0.65, '#e8d8c0', 8); pst.position.set(o.x, y - 0.4, o.z); deco.add(pst); }
        const flows = []; for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(choco, { roughness: 0.15 })); keep(f); live.add(f); flows.push(f); }
        anims.push((t) => flows.forEach((f, i) => { const k = (t * 0.7 + i / flows.length) % 1; const a = i * 2.4; const d = 0.3 + k * 1.2; f.position.set(o.x + Math.cos(a) * d, 1.85 - k * k * 1.7, o.z + Math.sin(a) * d); }));
        for (let k = 0; k < 12; k++) { const a = k * 0.5236; const x = o.x + Math.cos(a) * (o.r + 1.5); const z = o.z + Math.sin(a) * (o.r + 1.5); const ck = cyl(0.62, 0.62, 0.16, k % 2 ? '#d9a05a' : '#8a5a3c', 14); at(ck, x, z, 0.06); ck.rotation.y = a; deco.add(ck); if (k % 2 === 0) for (let j = 0; j < 4; j++) { const ch = ball(0.07, choco, {}, 6); at(ch, x + Math.cos(j * 1.7) * 0.3, z + Math.sin(j * 1.7) * 0.3, 0.16); deco.add(ch); } }
      }
      { // 부두에서 들어오는 길의 도넛 문
        const x = I.land.x - I.seaSide * 27; const z = I.land.z; const y = heightAt(x, z);
        const dn = mesh(new THREE.TorusGeometry(2.6, 0.62, 12, 30), '#e8b06a', { roughness: 0.8 }); dn.rotation.y = Math.PI / 2; dn.position.set(x, y + 1.9, z); deco.add(dn);
        const ic = mesh(new THREE.TorusGeometry(2.6, 0.66, 12, 30, Math.PI), '#ff9ec4', { roughness: 0.5 }); ic.rotation.y = Math.PI / 2; ic.position.set(x, y + 1.95, z); deco.add(ic);
        for (let i = 0; i < 16; i++) { const a = 0.2 + (i / 16) * 2.8; const spk = box(0.1, 0.1, 0.34, sweets[i % 5]); spk.position.set(x + (i % 2 ? 0.5 : -0.5), y + 1.95 + Math.sin(a) * 3.05, z + Math.cos(a) * 3.05); spk.rotation.set(a, i, 0); deco.add(spk); }
        colliders.push({ x, z: z - 2.6, r: 0.7 }, { x, z: z + 2.6, r: 0.7 });
      }
      beachRocks(I, 8, '#fff1dc');
      drift(110, '#ffe0f0', I.x, I.z, I.r - 6, 0.5, 9, 0.34, 0.45, 0.7);
      for (let i = 0, n = 0; i < 60 && n < 12; i++) { const s = spot(I, 0.8, 4, 2); if (s) { forage.push({ island: I.id, item: '별사탕', x: s[0], z: s[1] }); n++; } }
    }

    { // ---------- 🌙 달토끼 초승달섬: 떠 있는 달돌을 빙 돌아 달맞이 탑 꼭대기로. 밤이면 큰 달이 뜬다 ----------
      const I = isle('moon'); const H = I.hill; const g0 = heightAt(H.x, H.z);
      const stone = '#cfd3ea'; const stoneD = '#9aa1c8';
      const moonM = new THREE.MeshStandardMaterial({ color: '#fff3b8', emissive: '#ffd95a', emissiveIntensity: 0.6, roughness: 0.5 }); glows.push(moonM);
      const paper = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffb84a', emissiveIntensity: 0.6 }); glows.push(paper);
      const blue = new THREE.MeshStandardMaterial({ color: '#dfeaff', emissive: '#7fb0ff', emissiveIntensity: 0.5, roughness: 0.3 }); glows.push(blue);
      const N = 8; const stepH = 1.3;
      for (let i = 0; i < N; i++) { // 달돌 징검다리 (탑을 빙 돈다)
        const a = 2.2 + i * 0.8; const rad = 4.8 - i * 0.18; const x = H.x + Math.cos(a) * rad; const z = H.z + Math.sin(a) * rad; const top = g0 + stepH * (i + 1);
        const st = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.85, 0.5, 9), moonM); st.position.set(x, top - 0.25, z); st.rotation.y = a; deco.add(st);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), blue); orb.position.set(x, top - 0.85, z); deco.add(orb);
        addPlat(I, circlePlat(x, z, 1.2, top, 0.5));
      }
      { // 달맞이 탑과 꼭대기 초승달
        const top = g0 + stepH * N + 1.0; const gy = g0 - 0.5; const h = top - gy;
        const col = cyl(1.5, 1.95, h, stone, 10, { roughness: 0.85 }); col.position.set(H.x, gy + h / 2, H.z); deco.add(col);
        for (let k = 1; k < 5; k++) { const band = cyl(1.56 + (1 - k / 5) * 0.4, 1.6 + (1 - k / 5) * 0.4, 0.22, stoneD, 10); band.position.set(H.x, gy + (h * k) / 5, H.z); deco.add(band); }
        const cap = cyl(2.2, 1.7, 0.4, stone, 10); cap.position.set(H.x, top - 0.2, H.z); deco.add(cap);
        addPlat(I, circlePlat(H.x, H.z, 2.15, top, 0.6)); colliders.push({ x: H.x, z: H.z, r: 1.85, top: top - 0.4 });
        const cs = new THREE.Shape(); cs.absarc(0, 0, 2.4, 0.934, Math.PI * 2 - 0.934, false); cs.absarc(0.9, 0, 2.0, -1.304, 1.304 - Math.PI * 2, true);
        const cres = new THREE.Mesh(new THREE.ExtrudeGeometry(cs, { depth: 0.5, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -0.25), moonM); cres.rotation.z = 0.45; cres.position.set(H.x, top + 3.6, H.z); keep(cres); live.add(cres);
        anims.push((t) => { cres.position.y = top + 3.6 + Math.sin(t * 0.9) * 0.2; cres.rotation.y = 0.9 + Math.sin(t * 0.35) * 0.5; });
        chests.push({ id: I.id, x: H.x, z: H.z, y: top, yaw: 2.4 });
        for (let k = 0; k < 6; k++) { // 마루 둘레 돌등
          const a = k * 1.047 + 0.3; const x = H.x + Math.cos(a) * 7.4; const z = H.z + Math.sin(a) * 7.4; if (heightAt(x, z) < g0 - 0.6) continue;
          const p = cyl(0.14, 0.2, 1.2, stoneD, 6); at(p, x, z, 0.6); deco.add(p); const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), paper); at(lamp, x, z, 1.4); deco.add(lamp); const roof = mesh(new THREE.ConeGeometry(0.44, 0.3, 4), stoneD); at(roof, x, z, 1.78); roof.rotation.y = Math.PI / 4; deco.add(roof); colliders.push({ x, z, r: 0.25 });
        }
      }
      // 밤하늘에 뜨는 큰 달
      const bigMoon = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6cf', transparent: true, opacity: 0, fog: false })); bigMoon.position.set(I.x - 20, 46, I.z - 46); bigMoon.visible = false; keep(bigMoon); live.add(bigMoon);
      anims.push(() => { bigMoon.visible = nightK > 0.03; bigMoon.material.opacity = Math.min(1, nightK * 1.2); });
      // 달토끼
      const rabbit = (sc = 1) => {
        const g = new THREE.Group(); const w = '#ffffff';
        const body = ball(0.42, w, { roughness: 0.9 }, 12); body.scale.set(0.9, 1.05, 1.1); body.position.y = 0.45; g.add(body);
        const head = ball(0.3, w, { roughness: 0.9 }, 12); head.position.set(0, 1.0, 0.18); g.add(head);
        for (const s of [-1, 1]) { const ear = mesh(new THREE.CapsuleGeometry(0.075, 0.5, 4, 8), w, { roughness: 0.9 }); ear.position.set(s * 0.13, 1.52, 0.1); ear.rotation.z = -s * 0.14; g.add(ear); const inn = mesh(new THREE.CapsuleGeometry(0.035, 0.36, 4, 6), '#ffb3d1'); inn.position.set(s * 0.13, 1.52, 0.165); inn.rotation.z = -s * 0.14; g.add(inn);
          const eye = ball(0.045, '#2a1a22', {}, 6); eye.position.set(s * 0.12, 1.05, 0.44); g.add(eye); const ck = ball(0.06, '#ffb3d1', {}, 6); ck.position.set(s * 0.2, 0.95, 0.4); g.add(ck); const foot = ball(0.13, w, {}, 8); foot.scale.set(1, 0.6, 1.6); foot.position.set(s * 0.2, 0.08, 0.2); g.add(foot); }
        const tail = ball(0.14, w, {}, 8); tail.position.set(0, 0.4, -0.45); g.add(tail);
        g.scale.setScalar(sc); return g;
      };
      const Y = I.spot; const yy = heightAt(Y.x, Y.z);
      { // 떡방아 마당: 절구를 사이에 두고 번갈아 찧는 두 마리
        const mortar = cyl(0.95, 0.7, 1.0, '#8a5a32', 14, { roughness: 0.9 }); mortar.position.set(Y.x, yy + 0.5, Y.z); deco.add(mortar);
        const rim = mesh(new THREE.TorusGeometry(0.88, 0.1, 6, 18), '#6b4426'); rim.rotation.x = Math.PI / 2; rim.position.set(Y.x, yy + 1.0, Y.z); deco.add(rim);
        const dough = ball(0.7, '#fffdf4', { roughness: 0.7 }, 12); dough.scale.y = 0.4; dough.position.set(Y.x, yy + 0.98, Y.z); deco.add(dough);
        colliders.push({ x: Y.x, z: Y.z, r: 1.0 });
        [-1, 1].forEach((s, k) => {
          const rb = rabbit(1.15); rb.position.set(Y.x + s * 1.75, yy, Y.z); rb.rotation.y = -s * Math.PI / 2; compactKeep(rb); live.add(rb); colliders.push({ x: Y.x + s * 1.75, z: Y.z, r: 0.5 });
          const pivot = new THREE.Group(); pivot.position.set(Y.x + s * 1.35, yy + 1.2, Y.z); pivot.rotation.y = -s * Math.PI / 2; live.add(pivot);
          const hd = cyl(0.05, 0.05, 1.5, '#b98248', 6); hd.rotation.x = Math.PI / 2; hd.position.z = 0.55; pivot.add(hd); const hm = cyl(0.2, 0.2, 0.66, '#d9b07a', 10); hm.position.set(0, -0.15, 1.3); pivot.add(hm);
          anims.push((t) => { const k2 = Math.max(0, Math.sin(t * 3.2 + k * Math.PI)); pivot.rotation.x = -1.0 * k2; rb.position.y = yy + k2 * 0.12; });
        });
        const tb = box(2.2, 0.5, 1.1, '#b98248'); at(tb, Y.x + 0.4, Y.z + 3.6, 0.25); deco.add(tb); colliders.push({ x: Y.x + 0.4, z: Y.z + 3.6, r: 1.1 });
        for (let i = 0; i < 7; i++) { const d = ball(0.2, ['#fffdf4', '#ffc4dd', '#c8ecc0'][i % 3], { roughness: 0.6 }, 8); at(d, Y.x - 0.4 + (i % 4) * 0.42 + (i > 3 ? 0.2 : 0), Y.z + 3.6, i > 3 ? 0.98 : 0.66); deco.add(d); }
      }
      // 깡충깡충 뛰어다니는 달토끼
      for (let i = 0; i < 6; i++) {
        const s = spot(I, 0.8, 3.5, 3, 0.8); if (!s) continue; const rb = rabbit(0.75 + rnd() * 0.3); compactKeep(rb); live.add(rb);
        const R = 1.6 + rnd() * 1.4; const w = (0.5 + rnd() * 0.4) * (i % 2 ? 1 : -1); const ph = rnd() * 6.28;
        anims.push((t) => { const a = t * w + ph; const x = s[0] + Math.cos(a) * R; const z = s[1] + Math.sin(a) * R; rb.position.set(x, heightAt(x, z) + Math.abs(Math.sin(t * 5 + ph)) * 0.45, z); rb.rotation.y = Math.atan2(-Math.sin(a) * w, Math.cos(a) * w); });
      }
      { // 부두 쪽 달문
        const x = I.land.x - I.seaSide * 25; const z = I.land.z; const y = heightAt(x, z);
        const gate = mesh(new THREE.TorusGeometry(2.7, 0.42, 8, 30), stone, { roughness: 0.85 }); gate.rotation.y = Math.PI / 2; gate.position.set(x, y + 2.25, z); deco.add(gate);
        for (const s of [-1, 1]) { const b = box(0.9, 0.8, 1.3, stoneD); b.position.set(x, y + 0.3, z + s * 2.75); deco.add(b); colliders.push({ x, z: z + s * 2.75, r: 0.7 }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), paper); lamp.position.set(x, y + 1.1, z + s * 2.75); deco.add(lamp); }
      }
      // 계수나무 숲 (달빛 잎)
      const K = I.pois[3];
      const leaf = [new THREE.MeshStandardMaterial({ color: '#f4e7a1', emissive: '#e8c84a', emissiveIntensity: 0.22, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#e3e8ff', emissive: '#8fa8ff', emissiveIntensity: 0.22, roughness: 0.8 })]; // 밤에도 은은하게만 (glows에 안 넣는다)
      const katsura = (x, z, k) => { const h = 2.4 + rnd() * 1.4; const tr = cyl(0.16, 0.3, h, '#e9e3f2', 8); at(tr, x, z, h / 2); deco.add(tr); for (const [dx, dy, dz, rr] of [[0, 0.5, 0, 1.5], [0.9, 0.1, 0.3, 1.0], [-0.8, 0.2, -0.4, 1.1], [0.1, 1.4, -0.1, 0.95]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(rr, 10, 8), leaf[k % 2]); at(b, x + dx, z + dz, h + dy); b.castShadow = true; deco.add(b); } colliders.push({ x, z, r: 0.4 }); };
      for (let i = 0; i < 9; i++) { const a = rnd() * 6.28; const d = Math.sqrt(rnd()) * 7; const x = K.x + Math.cos(a) * d; const z = K.z + Math.sin(a) * d; if (heightAt(x, z) < 0.8 || !free(x, z, 1.6)) continue; katsura(x, z, i); }
      for (let i = 0; i < 6; i++) { const s = spot(I, 0.8, 4, 2.4); if (s) katsura(s[0], s[1], i + 1); }
      // 초승달 못: 물 위의 달빛 연꽃
      const B = I.bite;
      for (let i = 0; i < 14; i++) { const a = rnd() * 6.28; const d = Math.sqrt(rnd()) * (B.r - 4); const x = B.x + Math.cos(a) * d; const z = B.z + Math.sin(a) * d; if (heightAt(x, z) > SEA_Y - 0.5) continue; const pad = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12).rotateX(-Math.PI / 2), mat('#7fbfae')); pad.position.set(x, SEA_Y + 0.04, z); deco.add(pad); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), moonM); fl.scale.y = 0.7; fl.position.set(x, SEA_Y + 0.18, z); deco.add(fl); }
      // 별꽃, 바위, 떠다니는 달빛
      for (let i = 0; i < 34; i++) { const s = spot(I, 0.75, 5.5, 0.7, 0.95); if (!s) continue; const st = cyl(0.02, 0.03, 0.34, '#8fa8c8', 4); at(st, s[0], s[1], 0.17); deco.add(st); const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), i % 3 ? blue : moonM); at(f, s[0], s[1], 0.42); deco.add(f); }
      beachRocks(I, 10, '#b9bedc');
      drift(90, '#fff6b0', I.x, I.z, I.r - 8, 0.6, 8, 0.4, 0.3, 0.8);
      for (let i = 0, n = 0; i < 60 && n < 12; i++) { const s = spot(I, 0.8, 5.5, 2); if (s) { forage.push({ island: I.id, item: '달떡', x: s[0], z: s[1] }); n++; } }
    }

    { // ---------- 🦕 공룡 화석섬: 꼬리뼈에서 등뼈, 목뼈를 밟고 올라 머리뼈 위 보물로 ----------
      const I = isle('dino'); const H = I.hill; const g0 = heightAt(H.x, H.z);
      const bone = '#efe6cf'; const boneD = '#d6c8a6'; const wood = '#8a5a32';
      const amber = new THREE.MeshStandardMaterial({ color: '#ffb13f', emissive: '#ff8a1a', emissiveIntensity: 0.5, roughness: 0.2, transparent: true, opacity: 0.92 }); glows.push(amber);
      // 등뼈 길: [dx, dz, 높이, 반지름]. 꼬리 끝(서쪽)에서 머리(동쪽)까지
      const spine = [[-11, -4.5, 0.7, 0.85], [-9, -3.9, 1.5, 0.9], [-7.1, -3.2, 2.4, 0.95], [-5.2, -2.4, 3.3, 1.0], [-3.3, -1.5, 4.1, 1.05],
        [-1.2, -0.6, 4.7, 1.2], [1.0, 0.3, 4.9, 1.25], [3.2, 1.2, 4.9, 1.2],
        [5.0, 2.2, 5.9, 0.9], [6.5, 3.3, 7.1, 0.88], [7.9, 4.5, 8.3, 0.86], [9.2, 5.8, 9.5, 0.86]];
      spine.forEach(([dx, dz, y, r], i) => {
        const x = H.x + dx; const z = H.z + dz; const top = g0 + y; const nx = spine[Math.min(i + 1, spine.length - 1)]; const pv = spine[Math.max(i - 1, 0)]; const yaw = Math.atan2(nx[0] - pv[0], nx[1] - pv[1]);
        const v = cyl(r, r * 0.8, 0.5, bone, 10, { roughness: 0.8 }); v.position.set(x, top - 0.25, z); v.rotation.y = yaw; deco.add(v);
        for (const s of [-1, 1]) { const wing = mesh(new THREE.ConeGeometry(0.2, r * 1.1, 6), boneD); wing.rotation.set(0, 0, -s * Math.PI / 2 - s * 0.25, 'YXZ'); wing.rotation.y = yaw; wing.position.set(x + Math.cos(yaw) * s * (r + 0.3), top - 0.3, z - Math.sin(yaw) * s * (r + 0.3)); deco.add(wing); }
        addPlat(I, circlePlat(x, z, r, top, 0.5));
        if (i === 9 || i === 11) for (const s of [-1, 1]) { // 긴 목을 받친 발굴터 버팀목
          const px = x + Math.cos(yaw) * s * (r - 0.15); const pz = z - Math.sin(yaw) * s * (r - 0.15); const gy = heightAt(px, pz); const h = top - 0.5 - gy; if (h < 0.3) continue;
          const pole = cyl(0.07, 0.09, h, wood, 6); pole.position.set(px, gy + h / 2, pz); deco.add(pole);
        }
        if (i >= 5 && i <= 7) { // 갈비뼈
          for (const off of [-0.7, 0.7]) { const rib = mesh(new THREE.TorusGeometry(2.1, 0.13, 6, 16, Math.PI), bone, { roughness: 0.8 }); rib.rotation.set(0, yaw, Math.PI, 'YXZ'); rib.scale.y = 1.5; rib.position.set(x + Math.sin(yaw) * off, top - 0.4, z + Math.cos(yaw) * off); deco.add(rib); }
        }
      });
      { // 뼈마디를 잇는 등줄기
        const pts = spine.map(([dx, dz, y]) => new THREE.Vector3(H.x + dx, g0 + y - 0.42, H.z + dz)); pts.unshift(new THREE.Vector3(H.x - 12.6, g0 + 0.1, H.z - 5)); pts.push(new THREE.Vector3(H.x + 10.6, g0 + 9.9, H.z + 6.9));
        deco.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, 0.24, 8), boneD, { roughness: 0.8 }));
      }
      { // 다리뼈 넷
        const yaw = Math.atan2(4.4, 1.8);
        for (const [dx, dz, y] of [[-1.8, -0.85, 4.7], [3.4, 1.3, 4.9]]) for (const s of [-1, 1]) {
          const x = H.x + dx + Math.cos(yaw) * s * 2.3; const z = H.z + dz - Math.sin(yaw) * s * 2.3; const gy = heightAt(x, z); const h = g0 + y - 0.9 - gy;
          const up = cyl(0.3, 0.38, h * 0.55, bone, 8); up.position.set(x, gy + h * 0.72, z); deco.add(up); const lo = cyl(0.34, 0.26, h * 0.45, bone, 8); lo.position.set(x, gy + h * 0.22, z); deco.add(lo);
          const knee = ball(0.42, boneD, {}, 10); knee.position.set(x, gy + h * 0.45, z); deco.add(knee); const foot = ball(0.6, boneD, {}, 10); foot.scale.y = 0.45; foot.position.set(x, gy + 0.15, z); deco.add(foot);
          const sh = box(0.3, 0.3, 2.5, bone); sh.position.set((x + H.x + dx) / 2, g0 + y - 0.75, (z + H.z + dz) / 2); sh.rotation.y = yaw + Math.PI / 2; deco.add(sh);
          colliders.push({ x, z, r: 0.5 });
        }
      }
      { // 머리뼈 (위에 보물)
        const [dx, dz, y] = [11.3, 7.5, 10.3]; const x = H.x + dx; const z = H.z + dz; const top = g0 + y; const yaw = Math.atan2(2.1, 1.7);
        const sk = new THREE.Group();
        const cran = ball(1.5, bone, { roughness: 0.8 }, 16); cran.scale.set(1.0, 0.62, 1.25); cran.position.y = -0.95; sk.add(cran);
        const flat = cyl(1.75, 1.5, 0.3, bone, 14); flat.position.y = -0.15; sk.add(flat);
        const snout = box(1.5, 0.75, 1.9, bone); snout.position.set(0, -1.15, 1.9); sk.add(snout);
        const jaw = box(1.3, 0.3, 2.3, boneD); jaw.position.set(0, -1.95, 1.5); jaw.rotation.x = 0.22; sk.add(jaw);
        for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const t = mesh(new THREE.ConeGeometry(0.1, 0.34, 5), '#fffdf2'); t.rotation.x = Math.PI; t.position.set(s * 0.62, -1.65, 1.2 + i * 0.36); sk.add(t); }
        for (const s of [-1, 1]) { const eye = ball(0.36, '#2a2420', {}, 10); eye.scale.x = 0.4; eye.position.set(s * 1.0, -0.85, 0.75); sk.add(eye); }
        sk.position.set(x, top, z); sk.rotation.y = yaw; deco.add(sk);
        addPlat(I, circlePlat(x, z, 1.7, top, 0.6));
        chests.push({ id: I.id, x: x - 0.2, z: z - 0.2, y: top, yaw: yaw + Math.PI });
        for (const s of [-1, 1]) { const px = x + Math.cos(yaw) * s * 1.2; const pz = z - Math.sin(yaw) * s * 1.2; const gy = heightAt(px, pz); const h = top - 2.2 - gy; const pole = cyl(0.09, 0.12, h, wood, 6); pole.position.set(px, gy + h / 2, pz); deco.add(pole); colliders.push({ x: px, z: pz, r: 0.25 }); }
      }
      // 발굴터: 말뚝 울타리, 나무 상자, 삽, 파다 만 구덩이(섬 명물 자리)
      for (let k = 0; k < 12; k++) { const a = k * 0.5236 + 0.26; const x = H.x + Math.cos(a) * 13.2; const z = H.z + Math.sin(a) * 13.2; if (heightAt(x, z) < 0.7 || !free(x, z, 0.6)) continue; const p = cyl(0.09, 0.11, 1.1, wood, 6); at(p, x, z, 0.55); deco.add(p); const fl = box(0.34, 0.22, 0.02, k % 2 ? '#e2533f' : '#ffd23f'); at(fl, x + 0.18, z, 0.95); deco.add(fl); colliders.push({ x, z, r: 0.2 }); }
      { const D2 = I.spot; const y = heightAt(D2.x, D2.z);
        const pit = cyl(1.5, 1.2, 0.12, '#7a5a38', 16); pit.position.set(D2.x, y + 0.03, D2.z); deco.add(pit);
        for (let k = 0; k < 9; k++) { const a = k * 0.7; const r = makeRock(rnd, '#a8906a'); r.position.set(D2.x + Math.cos(a) * 1.7, y - 0.1, D2.z + Math.sin(a) * 1.7); r.scale.setScalar(0.35 + (k % 3) * 0.12); deco.add(r); }
        const sp = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.11, 6, 16), mat(bone)); sp.rotation.x = Math.PI / 2; sp.position.set(D2.x + 0.2, y + 0.1, D2.z - 0.1); deco.add(sp); const sp2 = mesh(new THREE.TorusGeometry(0.24, 0.09, 6, 12), boneD); sp2.rotation.x = Math.PI / 2; sp2.position.set(D2.x + 0.2, y + 0.12, D2.z - 0.1); deco.add(sp2); // 암모나이트
        const sh = cyl(0.04, 0.04, 1.5, wood, 6); sh.position.set(D2.x - 1.5, y + 0.7, D2.z + 0.9); sh.rotation.z = 0.3; deco.add(sh); const bl = box(0.3, 0.4, 0.04, '#8a8a92', { metalness: 0.7 }); bl.position.set(D2.x - 1.28, y + 0.1, D2.z + 0.9); bl.rotation.z = 0.3; deco.add(bl);
        for (const [dx, dz, s] of [[2.6, 1.6, 1], [3.5, 1.1, 0.75]]) { const cr = box(1.1 * s, 1.0 * s, 1.1 * s, '#b98248'); at(cr, D2.x + dx, D2.z + dz, 0.5 * s); cr.rotation.y = dx; deco.add(cr); colliders.push({ x: D2.x + dx, z: D2.z + dz, r: 0.7 * s }); }
      }
      { // 알 둥지: 알 하나는 금이 가서 아기 공룡이 빼꼼
        const E = I.pois[2]; const y = heightAt(E.x, E.z);
        const nest = mesh(new THREE.TorusGeometry(2.1, 0.5, 8, 20), '#8a6a44', { roughness: 1 }); nest.rotation.x = Math.PI / 2; nest.position.set(E.x, y + 0.25, E.z); deco.add(nest);
        for (let k = 0; k < 16; k++) { const a = k * 0.39; const tw = cyl(0.05, 0.05, 1.4, k % 2 ? '#a8845a' : '#6b4f30', 5); tw.position.set(E.x + Math.cos(a) * 2.1, y + 0.6, E.z + Math.sin(a) * 2.1); tw.rotation.set(Math.sin(a) * 1.2, a, Math.cos(a) * 1.2); deco.add(tw); }
        for (const [dx, dz, c] of [[-0.8, -0.5, '#f4ecd8'], [0.7, -0.7, '#e8f0d8'], [0.9, 0.6, '#f4e4d8']]) { const egg = ball(0.6, c, { roughness: 0.6 }, 14); egg.scale.y = 1.35; egg.position.set(E.x + dx, y + 0.8, E.z + dz); egg.rotation.z = dx * 0.2; deco.add(egg); for (let j = 0; j < 5; j++) { const spk = ball(0.09, '#b89a6a', {}, 6); spk.scale.z = 0.3; spk.position.set(E.x + dx + Math.cos(j * 1.3) * 0.5, y + 0.6 + j * 0.16, E.z + dz + Math.sin(j * 1.3) * 0.5); deco.add(spk); } }
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 8, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), mat('#f4ecd8', { side: THREE.DoubleSide, roughness: 0.6 })); shell.scale.y = 1.35; shell.position.set(E.x - 0.5, y + 0.8, E.z + 0.8); deco.add(shell);
        const baby = new THREE.Group(); const hd = ball(0.4, '#7fcf6a', { roughness: 0.7 }, 12); baby.add(hd); const sn = ball(0.26, '#7fcf6a', {}, 10); sn.position.set(0, -0.08, 0.3); baby.add(sn);
        for (const s of [-1, 1]) { const e = ball(0.09, '#ffffff', {}, 8); e.position.set(s * 0.17, 0.12, 0.3); baby.add(e); const pu = ball(0.045, '#1a1a1e', {}, 6); pu.position.set(s * 0.17, 0.12, 0.38); baby.add(pu); }
        for (let j = 0; j < 3; j++) { const pl = mesh(new THREE.ConeGeometry(0.09, 0.2, 4), '#4f9a52'); pl.position.set(0, 0.42 - j * 0.04, -0.05 - j * 0.16); baby.add(pl); }
        baby.position.set(E.x - 0.5, y + 1.0, E.z + 0.8); compactKeep(baby); live.add(baby);
        anims.push((t) => { const k = Math.max(0, Math.sin(t * 0.9)); baby.position.y = y + 0.75 + k * 0.5; baby.rotation.y = Math.sin(t * 0.6) * 0.9; });
        colliders.push({ x: E.x, z: E.z, r: 2.3 });
      }
      { // 끈적 타르 못: 뽀글거리는 거품, 반쯤 잠긴 뼈
        const o = I.oasis;
        const pool = new THREE.Mesh(new THREE.CircleGeometry(o.r + 0.7, 28).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#17130f', roughness: 0.08, clearcoat: 1 })); pool.position.set(o.x, 0.05, o.z); keep(pool); deco.add(pool);
        colliders.push({ x: o.x, z: o.z, r: o.r - 0.6 });
        const bub = []; for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#2a2420', { roughness: 0.1 })); b.position.set(o.x + Math.cos(i * 2.3) * (0.6 + (i % 3) * 0.8), 0.06, o.z + Math.sin(i * 2.3) * (0.6 + (i % 3) * 0.8)); keep(b); live.add(b); bub.push(b); }
        anims.push((t) => bub.forEach((b, i) => { const k = (t * 0.45 + i * 0.37) % 1; b.scale.setScalar(k < 0.85 ? 0.2 + k * 1.1 : 0.01); }));
        for (const [a, len] of [[0.5, 2.2], [2.2, 1.6]]) { const rb = mesh(new THREE.TorusGeometry(len, 0.13, 6, 12, Math.PI * 0.6), bone); rb.position.set(o.x + Math.cos(a) * 1.6, -0.3, o.z + Math.sin(a) * 1.6); rb.rotation.y = a; deco.add(rb); }
        for (let k = 0; k < 9; k++) { const a = k * 0.7 + 0.3; const r = makeRock(rnd, '#5a4e44'); at(r, o.x + Math.cos(a) * (o.r + 1.6), o.z + Math.sin(a) * (o.r + 1.6), -0.2).scale.setScalar(0.8 + (k % 3) * 0.3); deco.add(r); }
      }
      // 고사리, 야자, 세 발가락 발자국
      const fern = (x, z, k) => { const g = new THREE.Group(); const n = 7; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; const lf = mesh(new THREE.ConeGeometry(0.34, 2.0 * k, 4), i % 2 ? '#3f8f44' : '#2f7a3c'); lf.scale.z = 0.25; lf.rotation.set(0.95, a, 0, 'YXZ'); lf.position.set(Math.sin(a) * 0.75 * k, 0.6 * k, Math.cos(a) * 0.75 * k); g.add(lf); } at(g, x, z); deco.add(g); };
      const F = I.pois[3];
      for (let i = 0; i < 16; i++) { const a = rnd() * 6.28; const d = Math.sqrt(rnd()) * 8; const x = F.x + Math.cos(a) * d; const z = F.z + Math.sin(a) * d; if (heightAt(x, z) < 0.8 || !free(x, z, 0.8)) continue; fern(x, z, 0.9 + rnd() * 0.9); }
      for (let i = 0; i < 22; i++) { const s = spot(I, 0.8, 6, 1.2, 0.92); if (s) fern(s[0], s[1], 0.6 + rnd() * 0.8); }
      for (let i = 0; i < 16; i++) { const s = spot(I, 0.9, 6, 2.4); if (!s) continue; const pm = makePalm(rnd); at(pm, s[0], s[1], -0.1); pm.rotation.y = rnd() * 6; pm.scale.setScalar(1 + rnd() * 0.5); deco.add(pm); colliders.push({ x: s[0], z: s[1], r: 0.4 }); }
      { const x0 = I.land.x - I.seaSide * 24; const z0 = I.land.z; const n = 7; const fm = mat('#6b4f30', { roughness: 1 });
        for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; const x = x0 + (H.x - 9 - x0) * u; const z = z0 + (H.z - 6 - z0) * u + (i % 2 ? 1.2 : -1.2); if (heightAt(x, z) < 0.7) continue; const yaw = Math.atan2(H.x - x0, H.z - z0); const fp = new THREE.Group();
          const pad = new THREE.Mesh(new THREE.CircleGeometry(0.75, 12).rotateX(-Math.PI / 2), fm); fp.add(pad); for (const s of [-1, 0, 1]) { const toe = new THREE.Mesh(new THREE.CircleGeometry(0.36, 8).rotateX(-Math.PI / 2), fm); toe.scale.z = 1.8; toe.position.set(s * 0.6, 0, 0.95 - Math.abs(s) * 0.25); toe.rotation.y = -s * 0.4; fp.add(toe); }
          at(fp, x, z, 0.05); fp.rotation.y = yaw; deco.add(fp); }
      }
      { // 부두 옆 세뿔 공룡 머리뼈
        const x = I.land.x - I.seaSide * 27; const z = I.land.z + 6.5; const sk = new THREE.Group();
        const cr = ball(1.0, bone, { roughness: 0.8 }, 12); cr.scale.set(0.85, 0.8, 1.4); cr.position.y = 0.7; sk.add(cr);
        const frill = cyl(1.5, 1.5, 0.18, boneD, 14); frill.rotation.x = 1.15; frill.position.set(0, 1.3, -0.9); sk.add(frill);
        for (const [hx, hy, hz, len] of [[-0.5, 1.5, 0.2, 1.3], [0.5, 1.5, 0.2, 1.3], [0, 1.0, 1.3, 0.6]]) { const horn = mesh(new THREE.ConeGeometry(0.16, len, 7), '#fffdf2'); horn.rotation.x = 0.7; horn.position.set(hx, hy, hz + 0.3); sk.add(horn); }
        at(sk, x, z, -0.1); sk.rotation.y = I.seaSide > 0 ? 0.9 : -2.2; deco.add(sk); colliders.push({ x, z, r: 1.3 });
      }
      // 하늘을 도는 익룡
      for (let k = 0; k < 2; k++) {
        const pt = new THREE.Group(); const bd = mesh(new THREE.ConeGeometry(0.3, 2.0, 6), '#8a6a54'); bd.rotation.x = Math.PI / 2; pt.add(bd); const beak = mesh(new THREE.ConeGeometry(0.1, 0.9, 5), '#d9b07a'); beak.rotation.x = Math.PI / 2; beak.position.z = 1.4; pt.add(beak); const crest = mesh(new THREE.ConeGeometry(0.1, 0.8, 4), '#c9523f'); crest.rotation.x = -1.2; crest.position.set(0, 0.25, 0.5); pt.add(crest);
        const wings = [-1, 1].map((s) => { const w = new THREE.Group(); const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.7, s * 3.1, 0, 0.1, 0, 0, -0.7]), 3)), new THREE.MeshStandardMaterial({ color: '#a8845a', side: THREE.DoubleSide })); tri.geometry.computeVertexNormals(); w.add(tri); pt.add(w); return w; });
        keep(pt); live.add(pt);
        anims.push((t) => { const a = t * 0.22 * (k ? -1 : 1) + k * 2.6; const R = 19 + k * 7; pt.position.set(I.x + Math.cos(a) * R, 21 + k * 5 + Math.sin(t * 0.5 + k) * 1.5, I.z + Math.sin(a) * R); pt.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)) * (k ? -1 : 1) + (k ? Math.PI : 0); const fl = Math.sin(t * 3 + k) * 0.5; wings[0].rotation.z = fl; wings[1].rotation.z = -fl; });
      }
      beachRocks(I, 12, '#a89878');
      for (let i = 0; i < 9; i++) { const s = spot(I, 1.0, 6, 2); if (!s) continue; const k = 0.9 + rnd() * 1.3; const r = makeRock(rnd, '#9a8468'); at(r, s[0], s[1], -0.2).scale.setScalar(k); deco.add(r); colliders.push({ x: s[0], z: s[1], r: 0.7 * k, top: heightAt(s[0], s[1]) + 0.45 * k }); if (i % 2 === 0) { const am = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 * k, 0), amber); at(am, s[0] + 0.5 * k, s[1], 0.3 * k); keep(am); deco.add(am); } }
      for (let i = 0, n = 0; i < 60 && n < 12; i++) { const s = spot(I, 0.8, 6, 2); if (s) { forage.push({ island: I.id, item: '호박 화석', x: s[0], z: s[1] }); n++; } }
    }

  }

  // 보물 상자
  for (const c of chests) { const m = makeChest(); m.position.set(c.x, c.y, c.z); m.rotation.y = c.yaw; live.add(m); c.mesh = m; c.lid = m.userData.lid; c.beam = m.userData.beam; }

  deco.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.add(mergeStatic(deco, 40));

  return {
    root, colliders, trees, plats, forage, skyPlane, skyPad, clams, reefBuoy, chests, boats, sailBoat, signs, rides, seaLoot, race,
    // 섬 근처에 있으면 그 섬의 발판들 (아니면 null)
    near(x, z) {
      for (const I of ISLANDS) if (Math.hypot(x - I.x, z - I.z) < I.r + 12) return byIsland[I.id];
      if (Math.hypot(x - SKY.x, z - SKY.z) < 90) return skyPlats;
      return null;
    },
    update(t, dt, night) {
      nightK = night;
      for (const m of mills) m.hub.rotation.z += dt * m.speed;
      for (const f of anims) f(t, dt);
      for (const L of seaLoot) { if (!L.g.visible) continue; L.g.position.y = SEA_Y + Math.sin(t * 1.5 + L.x) * 0.12; L.g.rotation.y += dt * 0.4; L.star.rotation.y += dt * 2; }
      for (const G of race.gates) G.g.position.y = SEA_Y + Math.sin(t * 1.2 + G.x) * 0.08;
      const bl = ISLANDS[3].balloons; if (bl) bl.rotation.y = Math.sin(t * 0.6) * 0.2;
      for (const b of Object.values(boats)) { b.position.y = SEA_Y + 0.1 + Math.sin(t * 1.4 + b.position.x) * 0.08; b.rotation.z = Math.sin(t * 1.1 + b.position.z) * 0.03; if (b.userData.flag) b.userData.flag.rotation.y = Math.sin(t * 5 + b.position.x) * 0.3; }
      for (const g of glows) g.emissiveIntensity = 0.35 + night * 1.6;
      for (const b of bouncers) { if (b.p.squash > 0) b.p.squash = Math.max(0, b.p.squash - dt * 3.5); const k = b.p.squash ?? 0; b.cap.scale.y = 0.55 * (1 - k * 0.45); b.cap.scale.x = b.cap.scale.z = 1 + k * 0.15; }
      for (const c of chests) { if (!c.beam.visible) continue; c.beam.material.opacity = 0.2 + Math.sin(t * 2.4) * 0.08; c.beam.rotation.y += dt * 0.4; }
      const sp = ISLANDS[0].spores;
      if (sp) { const a = sp.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * 0.5; if (y > 7) y = 0; a.setY(i, y); } a.needsUpdate = true; sp.material.opacity = 0.35 + night * 0.6; }
    },
  };
}

// ================= 항로 =================
// 배 타는 곳에서 바다 쪽으로 나간 뒤, 큰 섬을 크게 도는 원(반지름 144)을 따라 가서 도착지로 들어간다.
const HUB_R = 144;
const fwd = (D, d) => [D.boat.x + Math.sin(D.boat.yaw) * d, D.boat.z + Math.cos(D.boat.yaw) * d];
export function voyagePath(from, to) {
  const pts = [];
  const add = (x, z) => pts.push(new THREE.Vector3(x, 0, z));
  add(from.boat.x, from.boat.z);
  const [ax, az] = fwd(from, 14); add(ax, az);
  const [bx, bz] = fwd(to, 14);
  const a0 = Math.atan2(az, ax); let a1 = Math.atan2(bz, bx);
  let da = a1 - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); a1 = a0 + da;
  const steps = Math.max(1, Math.ceil(Math.abs(da) / 0.16));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (da * i) / steps;
    const r = i === 0 ? Math.max(HUB_R, Math.hypot(ax, az) * 0.7 + HUB_R * 0.3) : i === steps ? Math.max(HUB_R, Math.hypot(bx, bz) * 0.7 + HUB_R * 0.3) : HUB_R;
    add(Math.cos(a) * r, Math.sin(a) * r);
  }
  add(bx, bz);
  add(to.boat.x + Math.sin(to.boat.yaw) * 4, to.boat.z + Math.cos(to.boat.yaw) * 4);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  return curve;
}
