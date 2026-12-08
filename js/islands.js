// 바다 건너 섬 3곳: 방울버섯 섬, 노을 모래섬, 바람꽃 언덕섬. 배, 섬마다 다른 볼거리와 오르는 코스, 보물 상자.
import * as THREE from '../vendor/three.mjs';
import { box, mat, makeTree, makeRock, makeBush, makeLabel } from './models.js';
import { mergeStatic } from './merge.js';
import { heightAt, ISLANDS, HARBOR, HARBORS, ALL_DOCKS, SEA_Y, DOCK_Y, GATES, ISLAND_GATES, SKY, REEF } from './world.js?v=5.10';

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
  const landSpot = (I, minH = 0.7, maxH = 30, tries = 60, inner = 0.85) => {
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
  const boatColors = { fun: ['#ece6da', '#ff6fa3', '#3fa9ff'], main: ['#ece6da', '#e2533f', '#ffd23f'], shroom: ['#ece6da', '#8f6aff', '#ff7eb6'], dune: ['#ece6da', '#e08a2f', '#3fa3d6'], wind: ['#ece6da', '#2f9f6a', '#ffd84a'], lone: ['#ece6da', '#2fa7c9', '#ffffff'] };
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
    if (I.id !== 'lone') for (let i = 0; i < 22; i++) { const s = landSpot(I, 0.2, 1.6, 60, 1.05); if (!s || !free(s[0], s[1], 2)) continue; const k = 0.8 + rng() * 1.6; const r = makeRock(rng, I.id === 'dune' ? '#c9a77a' : '#9a9aa6'); at(r, s[0], s[1], -0.25).scale.setScalar(k); deco.add(r); colliders.push({ x: s[0], z: s[1], r: 0.75 * k, top: heightAt(s[0], s[1]) + 0.45 * k }); }
    if (I.id !== 'dune' && I.id !== 'fun' && I.id !== 'lone') for (let i = 0; i < 26; i++) { const s = landSpot(I, 0.8, 12); if (!s || !free(s[0], s[1], 1)) continue; const b = makeBush(rng); at(b, s[0], s[1]).scale.setScalar(0.9 + rng() * 0.6); deco.add(b); }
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
    const theme = { boo: ['#6a4a7a', '#ff9ad0'], spore: ['#5a4a7a', '#3fffe0'], tomb: ['#c9a26a', '#ffcf5a'], gale: ['#a8c8d6', '#7fffe0'] }[id];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      const r = makeRock(rng, theme[0]); r.scale.setScalar(1.7); r.position.set(Math.cos(a) * 3.5, Math.sin(a) * 3.9, 0); g.add(r);
    }
    const gem = mesh(new THREE.OctahedronGeometry(0.55, 0), theme[1], { emissive: theme[1], emissiveIntensity: 1.3, roughness: 0.2 }); gem.position.set(0, 4.7, 0.6); g.add(gem);
    if (id === 'boo') { for (const s of [-1, 1]) { const ghost = mesh(new THREE.CapsuleGeometry(0.45, 0.7, 6, 12), '#f4f6ff', { emissive: '#c8d0ff', emissiveIntensity: 0.4 }); ghost.position.set(s * 3.4, 4.6, 0.8); g.add(ghost); } }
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
