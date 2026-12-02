import * as THREE from '../vendor/three.mjs';
import {
  makeHumanoid, animateHumanoid, makeAnimal,
  makeTree, makeRock, makeCrystal, makeLabel, box, mat,
} from './models.js';
import { makeMonster, animateMonster } from './monsters.js';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass, RoomEnvironment } from '../vendor/three-addons.mjs';
import { CATALOG, buildMesh, sanitizeBlueprint } from './buildings.js';
import { npcTalk, designBuilding, GameAIError } from './ai.js';

// ---------------- 저장 ----------------
const SAVE_KEY = 'fv3d_save_v1';
const KEY_KEY = 'fv_api_key';
const MODEL_KEY = 'fv_model';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 무시 */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
};

const NEIGHBOR_DEFS = [
  { id: 'pori', kind: 'hedgehog', name: '고슴도치 할머니 포리', pos: [-9, 5], persona: '빵 굽는 걸 좋아하는 다정한 고슴도치 할머니. "~구나", "~란다" 말투. 손주처럼 플레이어를 챙긴다.' },
  { id: 'ben', kind: 'otter', name: '수달 목수 벤', pos: [9, -7], persona: '말수 적고 무뚝뚝하지만 속은 따뜻한 수달 목수. 짧게 말한다. 건물과 나무 이야기를 좋아한다.' },
  { id: 'lumi', kind: 'fairy', name: '꼬마 요정 루미', pos: [-15, -15], persona: '반딧불을 몰고 다니는 장난꾸러기 요정. 신나고 들뜬 반말, "히히" 웃음. 동굴의 비밀을 조금 안다.' },
  { id: 'toto', kind: 'raccoon', name: '너구리 상인 토토', pos: [7, 15], persona: '수다스럽고 셈이 빠른 너구리 상인. 존댓말에 "헤헤". 물고기와 수정을 사고 싶어 한다.' },
];

function freshSave() {
  return {
    day: 1, clock: 0.08, hp: 100, energy: 100, coins: 10,
    inventory: { 나무: 4, 돌: 1 },
    buildings: [],
    custom: [],
    npcs: Object.fromEntries(NEIGHBOR_DEFS.map((n) => [n.id, { friendship: 0, history: [], quest: null }])),
  };
}
function loadSave() {
  try {
    const s = JSON.parse(store.get(SAVE_KEY));
    if (!s || typeof s.day !== 'number') return null;
    const base = freshSave();
    return { ...base, ...s, npcs: { ...base.npcs, ...s.npcs } };
  } catch { return null; }
}
let save = loadSave() ?? freshSave();
let saveTimer = 0;
const persist = () => store.set(SAVE_KEY, JSON.stringify(save));

let apiKey = store.get(KEY_KEY) ?? '';
let model = store.get(MODEL_KEY) ?? 'claude-opus-5-5';
const HQ_KEY = 'fv_hq';
let hq = store.get(HQ_KEY) !== '0';

// ---------------- 렌더러/장면 ----------------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(hq ? Math.min(window.devicePixelRatio, 2) : 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#bfe3f2', 40, 120);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

// 고화질: 주변 반사(환경맵)와 빛 번짐(블룸)
const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.5, 0.97);
composer.addPass(bloom);
composer.addPass(new OutputPass());
function applyQuality() {
  scene.environment = hq ? envMap : null;
  renderer.shadowMap.enabled = true;
  sun.shadow.mapSize.set(hq ? 2048 : 1024, hq ? 2048 : 1024);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  renderer.setPixelRatio(hq ? Math.min(window.devicePixelRatio, 2) : 1);
  resize();
}

const hemi = new THREE.HemisphereLight('#dff2ff', '#5a7a4a', 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4dc', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 150 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
const torch = new THREE.PointLight('#ffb25a', 0, 26, 1.2);
scene.add(torch);

function resize() {
  const w = window.innerWidth; const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  composer.setSize(w, h);
  composer.setPixelRatio(renderer.getPixelRatio());
}
window.addEventListener('resize', resize);
resize();

// 고정 난수 (나무·바위 위치가 매번 같도록)
function seeded(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

// ---------------- 마을 ----------------
const village = new THREE.Group();
const dungeon = new THREE.Group();
scene.add(village, dungeon);
const DUNGEON_X = 600;
dungeon.position.x = DUNGEON_X;

const colliders = { village: [], dungeon: [] }; // {x, z, r, ref}
const nodes = []; // 채집 가능한 것: 나무, 바위, 수정
const POND = { x: 18, z: 12, r: 7 };
const CAVE = { x: 0, z: -52 };
const EXIT = { x: 0, z: 28 };
const VILLAGE_R = 68;

function buildVillage() {
  const rng = seeded(7);
  // 땅 (색을 조금씩 섞어 자연스럽게)
  const geo = new THREE.PlaneGeometry(180, 180, 60, 60);
  geo.rotateX(-Math.PI / 2);
  const colors = [];
  const c = new THREE.Color();
  for (let i = 0; i < geo.attributes.position.count; i++) {
    c.set('#7cbf5e').offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.08);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  ground.userData.ground = true;
  village.add(ground);

  // 흙길
  const path = (x, z, w, d, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), mat('#d8c08e', { roughness: 1 }));
    m.position.set(x, 0.03, z); m.rotation.y = ry; m.receiveShadow = true; village.add(m);
  };
  path(0, -22, 4, 56);
  path(0, 0, 30, 4);
  path(8, 10, 4, 14, 0.4);

  // 연못
  const pond = new THREE.Mesh(new THREE.CircleGeometry(POND.r, 32),
    new THREE.MeshStandardMaterial({ color: '#4aa3df', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.9 }));
  pond.rotation.x = -Math.PI / 2; pond.position.set(POND.x, 0.06, POND.z); village.add(pond);
  const shore = new THREE.Mesh(new THREE.RingGeometry(POND.r, POND.r + 0.9, 32), mat('#d8c08e'));
  shore.rotation.x = -Math.PI / 2; shore.position.set(POND.x, 0.05, POND.z); village.add(shore);
  colliders.village.push({ x: POND.x, z: POND.z, r: POND.r - 0.6 });
  for (let i = 0; i < 6; i++) {
    const lily = new THREE.Mesh(new THREE.CircleGeometry(0.5, 10), mat('#3d8b3d'));
    const a = rng() * Math.PI * 2; const d = rng() * (POND.r - 1.5);
    lily.rotation.x = -Math.PI / 2; lily.position.set(POND.x + Math.cos(a) * d, 0.08, POND.z + Math.sin(a) * d);
    village.add(lily);
  }

  // 동굴 입구
  const cave = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    const r = makeRock(rng, '#6f6a62');
    r.scale.setScalar(2.2);
    r.position.set(Math.cos(a) * 4, Math.sin(a) * 4.2, 0);
    cave.add(r);
  }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#050507' }));
  hole.position.set(0, 0.05, -0.6); cave.add(hole);
  const moss = new THREE.Mesh(new THREE.CircleGeometry(6, 20), mat('#4a7a3a'));
  moss.rotation.x = -Math.PI / 2; moss.position.y = 0.04; cave.add(moss);
  cave.position.set(CAVE.x, 0, CAVE.z - 1.5);
  village.add(cave);
  colliders.village.push({ x: CAVE.x - 4, z: CAVE.z - 1.5, r: 2 }, { x: CAVE.x + 4, z: CAVE.z - 1.5, r: 2 });
  const caveLabel = makeLabel('🕳️ 이끼 동굴', '#ffd27a');
  caveLabel.position.set(CAVE.x, 7.5, CAVE.z - 1.5); village.add(caveLabel);

  // 토토의 노점
  const stall = new THREE.Group();
  const counter = box(3, 1, 1.2, '#a8703f'); counter.position.y = 0.5; stall.add(counter);
  for (const x of [-1.4, 1.4]) { const pole = box(0.15, 2.6, 0.15, '#6b4426'); pole.position.set(x, 1.3, -0.4); stall.add(pole); }
  const awning = box(3.4, 0.12, 1.8, '#e46b5d'); awning.position.set(0, 2.6, 0); awning.rotation.x = 0.2; stall.add(awning);
  stall.position.set(7, 0, 17.2); village.add(stall);
  colliders.village.push({ x: 7, z: 17.2, r: 1.6 });

  // 나무와 바위
  const free = (x, z, pad) => {
    if (Math.hypot(x - POND.x, z - POND.z) < POND.r + pad + 1) return false;
    if (Math.abs(x) < 4 + pad && z < 4 && z > -58) return false; // 동굴 길
    if (Math.hypot(x, z) < 12 + pad) return false; // 마을 광장
    if (Math.hypot(x - 7, z - 15) < 5) return false;
    return !NEIGHBOR_DEFS.some((n) => Math.hypot(x - n.pos[0], z - n.pos[1]) < 4);
  };
  let tries = 0;
  for (let i = 0; i < 55 && tries < 2000; tries++) {
    const a = rng() * Math.PI * 2; const d = 14 + rng() * (VILLAGE_R - 18);
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (!free(x, z, 1)) continue;
    addNode('tree', village, x, z, makeTree(rng), 0.7);
    i++;
  }
  for (let i = 0; i < 18 && tries < 4000; tries++) {
    const a = rng() * Math.PI * 2; const d = 14 + rng() * (VILLAGE_R - 18);
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (!free(x, z, 1)) continue;
    addNode('rock', village, x, z, makeRock(rng), 1.0);
    i++;
  }
  // 가장자리 숲 (못 지나가는 벽)
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2; const d = VILLAGE_R + 4 + rng() * 6;
    const t = makeTree(rng); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); t.scale.setScalar(1.3);
    village.add(t);
  }
  // 꽃
  const flowerColors = ['#ff6f91', '#ffd23f', '#a78bfa', '#ffffff', '#ff9f43'];
  for (let i = 0; i < 160; i++) {
    const x = (rng() - 0.5) * 130; const z = (rng() - 0.5) * 130;
    if (!free(x, z, 0) || Math.hypot(x, z) > VILLAGE_R) continue;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), mat(flowerColors[i % 5]));
    f.position.set(x, 0.15, z); village.add(f);
  }
}

function addNode(type, parent, x, z, mesh, r) {
  mesh.position.set(x, 0, z);
  parent.add(mesh);
  const area = parent === village ? 'village' : 'dungeon';
  const col = { x, z, r, ref: null };
  const node = { type, mesh, x, z, area, hp: type === 'tree' ? 3 : type === 'rock' ? 4 : 2, maxHp: type === 'tree' ? 3 : type === 'rock' ? 4 : 2, alive: true, respawn: 0, col, shake: 0 };
  col.ref = node;
  colliders[area].push(col);
  nodes.push(node);
  return node;
}

// ---------------- 던전 ----------------
const monsters = [];
const DUN_HALF = 34;
function buildDungeon() {
  const rng = seeded(99);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(DUN_HALF * 2 + 4, DUN_HALF * 2 + 4, 30, 30), mat('#3d3a40', { roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.ground = true;
  dungeon.add(floor);
  // 이끼 얼룩
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.8 + rng() * 2, 10), mat('#3f6b3a', { roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.set((rng() - 0.5) * DUN_HALF * 2, 0.02, (rng() - 0.5) * DUN_HALF * 2);
    dungeon.add(m);
  }
  // 벽
  for (let i = -DUN_HALF; i <= DUN_HALF; i += 4) {
    for (const [x, z] of [[i, -DUN_HALF - 2], [i, DUN_HALF + 2], [-DUN_HALF - 2, i], [DUN_HALF + 2, i]]) {
      const r = makeRock(rng, '#4e4a52'); r.scale.set(3, 4 + rng() * 3, 3); r.position.set(x, 0, z); dungeon.add(r);
    }
  }
  // 기둥과 바위
  for (let i = 0; i < 26; i++) {
    const x = (rng() - 0.5) * DUN_HALF * 1.8; const z = (rng() - 0.5) * DUN_HALF * 1.8;
    if (Math.hypot(x - EXIT.x, z - EXIT.z) < 7) continue;
    const r = makeRock(rng, '#58535c'); const s = 1.5 + rng() * 2;
    r.scale.set(s, s * (1.5 + rng() * 2), s); r.position.set(x, 0, z); dungeon.add(r);
    colliders.dungeon.push({ x, z, r: s * 0.9 });
  }
  // 종유석 (천장 대신 분위기용)
  for (let i = 0; i < 30; i++) {
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.4 + rng() * 0.5, 2 + rng() * 3, 6), mat('#5d5862', { flatShading: true }));
    s.position.set((rng() - 0.5) * DUN_HALF * 2, 0.8, (rng() - 0.5) * DUN_HALF * 2);
    s.castShadow = true; dungeon.add(s);
  }
  // 나가는 문
  const portal = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.25, 10, 30), mat('#9bf', { emissive: '#6af', emissiveIntensity: 1.5 }));
  portal.position.set(EXIT.x, 2.4, EXIT.z + 2); dungeon.add(portal);
  const pl = new THREE.PointLight('#8cf', 3, 14); pl.position.set(EXIT.x, 2.5, EXIT.z + 1); dungeon.add(pl);
  const exitLabel = makeLabel('↩ 마을로 돌아가기', '#bfe3ff'); exitLabel.position.set(EXIT.x, 5.4, EXIT.z + 2); dungeon.add(exitLabel);

  // 수정
  for (let i = 0; i < 12; i++) {
    const x = (rng() - 0.5) * DUN_HALF * 1.7; const z = (rng() - 0.5) * DUN_HALF * 1.7 - 4;
    if (Math.hypot(x - EXIT.x, z - EXIT.z) < 8) continue;
    addNode('crystal', dungeon, x, z, makeCrystal(), 0.8);
  }
  // 몬스터
  const kinds = ['slime', 'slime', 'slime', 'bat', 'bat', 'spider', 'spider', 'slime', 'bat', 'spider'];
  kinds.forEach((k) => spawnMonster(k, rng));
  spawnMonster('golem', rng, [0, -26]);
}

function spawnMonster(kind, rng = Math.random, at = null) {
  const m = makeMonster(kind);
  let x; let z;
  if (at) [x, z] = at;
  else do { x = (rng() - 0.5) * DUN_HALF * 1.7; z = (rng() - 0.5) * DUN_HALF * 1.7 - 6; } while (Math.hypot(x - EXIT.x, z - EXIT.z) < 14);
  m.position.set(x, 0, z);
  m.userData.home = new THREE.Vector3(x, 0, z);
  m.userData.wander = Math.random() * 6;
  m.userData.hitCd = 0;
  m.userData.flash = 0;
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.12), new THREE.MeshBasicMaterial({ color: '#ff5a5a', depthTest: false }));
  bar.position.y = kind === 'bat' ? 0.8 : kind === 'golem' ? 5 : 2.1;
  if (kind === 'golem') bar.scale.set(2, 1.5, 1); bar.renderOrder = 11; bar.visible = false;
  m.add(bar); m.userData.bar = bar;
  dungeon.add(m);
  monsters.push(m);
}

// ---------------- 이웃 ----------------
const npcs = NEIGHBOR_DEFS.map((def) => {
  const mesh = makeAnimal(def.kind);
  mesh.position.set(def.pos[0], 0, def.pos[1]);
  mesh.rotation.y = Math.atan2(-def.pos[0], -def.pos[1]);
  const label = makeLabel(def.name.split(' ').pop());
  label.position.y = 3.2; mesh.add(label);
  const mark = makeLabel('❗', '#ffd23f'); mark.scale.set(1.6, 0.4, 1); mark.position.y = 3.8; mark.visible = false; mesh.add(mark);
  village.add(mesh);
  colliders.village.push({ x: def.pos[0], z: def.pos[1], r: 0.9 });
  return { ...def, mesh, mark, baseRot: mesh.rotation.y };
});

// ---------------- 플레이어 ----------------
const player = makeHumanoid({ shirt: '#4f8fd6', pants: '#3b3f58', hair: '#3a2a20', hat: '#d9a74a' });
scene.add(player);
const P = { area: 'village', facing: 0, target: null, attackCd: 0, hurtCd: 0, busy: false };

function teleport(area, x, z) {
  P.area = area;
  const ox = area === 'dungeon' ? DUNGEON_X : 0;
  player.position.set(ox + x, 0, z);
  P.target = null;
  P.snapCam = true;
  village.visible = area === 'village';
  dungeon.visible = area === 'dungeon';
  setText('hArea', area === 'village' ? '반딧불 마을' : '이끼 동굴');
  if (area === 'dungeon') {
    // 들어갈 때마다 수정과 몬스터를 다시 채운다
    nodes.filter((n) => n.area === 'dungeon' && !n.alive).forEach(reviveNode);
    while (monsters.filter((m) => m.userData.kind !== 'golem').length < 10) spawnMonster(['slime', 'bat', 'spider'][Math.floor(Math.random() * 3)]);
    if (!monsters.some((m) => m.userData.kind === 'golem')) spawnMonster('golem', Math.random, [0, -26]);
  }
}

// ---------------- 건물 ----------------
const placed = []; // {rec, mesh, col}
function allBlueprints() { return [...CATALOG, ...save.custom]; }
function findBlueprint(id) { return allBlueprints().find((b) => b.id === id); }
function addBuildingMesh(rec) {
  const bp = findBlueprint(rec.id);
  if (!bp) return;
  const mesh = buildMesh(bp);
  mesh.position.set(rec.x, 0, rec.z);
  mesh.rotation.y = rec.rot;
  village.add(mesh);
  const col = { x: rec.x, z: rec.z, r: mesh.userData.radius, building: rec };
  colliders.village.push(col);
  placed.push({ rec, mesh, col, bp });
}

// ---------------- 반딧불 ----------------
const FIRE_N = 160;
const fireGeo = new THREE.BufferGeometry();
const firePos = new Float32Array(FIRE_N * 3);
const fireSeed = [];
for (let i = 0; i < FIRE_N; i++) {
  const a = Math.random() * Math.PI * 2; const d = Math.random() * 60;
  fireSeed.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: 0.6 + Math.random() * 3, p: Math.random() * 10 });
}
fireGeo.setAttribute('position', new THREE.BufferAttribute(firePos, 3));
const fireflies = new THREE.Points(fireGeo, new THREE.PointsMaterial({
  color: '#fff38a', size: 0.35, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
}));
village.add(fireflies);

// ---------------- 하루 시간 ----------------
const DAY_SECONDS = 480;
const SKY = [
  [0.0, '#f6c7a1'], [0.15, '#a9dcf5'], [0.5, '#8fd0f2'], [0.66, '#f3a477'], [0.75, '#2b2f5a'], [0.95, '#141a33'], [1.0, '#f6c7a1'],
];
function timeName(c) { return c < 0.2 ? '아침' : c < 0.55 ? '낮' : c < 0.72 ? '저녁' : '밤'; }
function skyColor(c) {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [a, ca] = SKY[i]; const [b, cb] = SKY[i + 1];
    if (c >= a && c <= b) return new THREE.Color(ca).lerp(new THREE.Color(cb), (c - a) / (b - a));
  }
  return new THREE.Color(SKY[0][1]);
}
function nightness(c) {
  if (c < 0.66) return c < 0.05 ? 0.3 : 0;
  if (c < 0.76) return (c - 0.66) / 0.1;
  if (c > 0.97) return 1 - (c - 0.97) / 0.03;
  return 1;
}

// ---------------- UI 도우미 ----------------
const $ = (id) => document.getElementById(id);
function setText(id, t) { const el = $(id); if (el.textContent !== String(t)) el.textContent = t; }
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3300);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
}
function addItem(name, qty) {
  save.inventory[name] = (save.inventory[name] ?? 0) + qty;
  if (save.inventory[name] <= 0) delete save.inventory[name];
  renderInventory();
}
const has = (name, qty) => (save.inventory[name] ?? 0) >= qty;
const canAfford = (cost) => cost.every((c) => has(c.item, c.qty));

function updateHud() {
  setText('hDay', `${save.day}일차`);
  setText('hTime', timeName(save.clock));
  setText('hHp', Math.round(save.hp));
  setText('hEn', Math.round(save.energy));
  setText('hCoins', save.coins);
  $('mHp').style.width = `${save.hp}%`;
  $('mEn').style.width = `${save.energy}%`;
}

const FISH = { '은빛 송어': 6, '무지개 붕어': 9, '달빛 메기': 14, '낡은 장화': 1 };
function renderInventory() {
  const ul = $('invList');
  ul.replaceChildren();
  const entries = Object.entries(save.inventory).filter(([, q]) => q > 0);
  if (!entries.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = '비어 있어요'; ul.appendChild(li); }
  for (const [name, qty] of entries) {
    const li = document.createElement('li');
    const a = document.createElement('span'); a.textContent = name;
    const b = document.createElement('span'); b.textContent = `× ${qty}`;
    li.append(a, b);
    if (name in FISH && name !== '낡은 장화') {
      li.classList.add('clickable'); li.title = '먹기';
      li.addEventListener('click', () => {
        addItem(name, -1);
        save.energy = Math.min(100, save.energy + 25); save.hp = Math.min(100, save.hp + 10);
        toast(`${name}을(를) 구워 먹었어요! 기운 +25`);
      });
    }
    ul.appendChild(li);
  }
  const ql = $('questList');
  ql.replaceChildren();
  const quests = npcs.filter((n) => save.npcs[n.id].quest);
  if (!quests.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = '받은 부탁이 없어요'; ql.appendChild(li); }
  for (const n of quests) {
    const q = save.npcs[n.id].quest;
    const li = document.createElement('li');
    li.textContent = `${n.name.split(' ').pop()}: ${q.item} ${Math.min(save.inventory[q.item] ?? 0, q.qty)}/${q.qty} (보상 ✨${q.reward_coins})`;
    ql.appendChild(li);
  }
  npcs.forEach((n) => { n.mark.visible = Boolean(save.npcs[n.id].quest) || save.npcs[n.id].history.length === 0; });
  if (!$('buildPanel').classList.contains('hidden')) renderBuildList();
}

function togglePanel(id, show) {
  const el = $(id);
  const on = show ?? el.classList.contains('hidden');
  ['invPanel', 'buildPanel'].forEach((p) => $(p).classList.add('hidden'));
  if (on) { el.classList.remove('hidden'); if (id === 'buildPanel') renderBuildList(); else renderInventory(); }
}
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));

// ---------------- 입력 ----------------
const keys = new Set();
const typing = () => ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
window.addEventListener('keydown', (e) => {
  if (typing()) { if (e.key === 'Escape') document.activeElement.blur(); return; }
  if ($('settings').open) return;
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === 'e') interact();
  else if (k === ' ') { e.preventDefault(); attack(); }
  else if (k === 'b') togglePanel('buildPanel');
  else if (k === 'i') togglePanel('invPanel');
  else if (k === 'r' && ghost) rotateGhost();
  else if (k === 'enter' && ghost) placeGhost();
  else if (k === 'escape') { cancelGhost(); closeDialog(); togglePanel('invPanel', false); }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

const cam = { yaw: 0, pitch: 0.55, dist: 14 };
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX; drag.y = e.clientY;
  cam.yaw -= dx * 0.006;
  cam.pitch = Math.min(1.25, Math.max(0.15, cam.pitch + dy * 0.004));
});
canvas.addEventListener('pointerup', (e) => {
  if (drag && drag.moved < 8) clickGround(e);
  drag = null;
});
canvas.addEventListener('wheel', (e) => { cam.dist = Math.min(30, Math.max(6, cam.dist + e.deltaY * 0.01)); }, { passive: true });

const raycaster = new THREE.Raycaster();
function clickGround(e) {
  if (ghost) { placeGhost(); return; }
  const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const group = P.area === 'village' ? village : dungeon;
  const hits = raycaster.intersectObjects(group.children, true);
  const hit = hits.find((h) => h.object.userData.ground) ?? null;
  // 몬스터를 누르면 공격
  if (P.area === 'dungeon') {
    const mHit = raycaster.intersectObjects(monsters, true)[0];
    if (mHit) { attack(); return; }
  }
  if (hit) P.target = hit.point.clone();
}

$('interactBtn').addEventListener('click', () => interact());
$('attackBtn').addEventListener('click', () => attack());
$('buildBtn').addEventListener('click', () => togglePanel('buildPanel'));
$('invBtn').addEventListener('click', () => togglePanel('invPanel'));
$('sleepBtn').addEventListener('click', () => sleep());

// ---------------- 충돌 ----------------
function resolveCollisions(pos) {
  const ox = P.area === 'dungeon' ? DUNGEON_X : 0;
  const px = pos.x - ox;
  let x = px; let z = pos.z;
  for (const c of colliders[P.area]) {
    if (c.ref && !c.ref.alive) continue;
    const dx = x - c.x; const dz = z - c.z; const d = Math.hypot(dx, dz); const min = c.r + 0.5;
    if (d < min && d > 0.0001) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
  }
  if (P.area === 'village') {
    const d = Math.hypot(x, z);
    if (d > VILLAGE_R) { x *= VILLAGE_R / d; z *= VILLAGE_R / d; }
  } else {
    x = Math.max(-DUN_HALF, Math.min(DUN_HALF, x)); z = Math.max(-DUN_HALF, Math.min(DUN_HALF, z));
  }
  pos.x = x + ox; pos.z = z;
}

// ---------------- 상호작용 ----------------
function localPos() { return { x: player.position.x - (P.area === 'dungeon' ? DUNGEON_X : 0), z: player.position.z }; }

function nearestInteractable() {
  const { x, z } = localPos();
  let best = null; let bestD = Infinity;
  const consider = (d, obj) => { if (d < bestD) { bestD = d; best = obj; } };
  if (P.area === 'village') {
    for (const n of npcs) { const d = Math.hypot(n.mesh.position.x - x, n.mesh.position.z - z); if (d < 3.6) consider(d - 0.5, { kind: 'npc', npc: n, label: `💬 ${n.name.split(' ').pop()}와 대화` }); }
    const dp = Math.hypot(x - POND.x, z - POND.z) - POND.r;
    if (dp < 2) consider(dp + 0.5, { kind: 'fish', label: '🎣 낚시하기' });
    const dc = Math.hypot(x - CAVE.x, z - CAVE.z);
    if (dc < 4) consider(dc, { kind: 'cave', label: '🕳️ 동굴로 들어가기' });
    for (const b of placed) {
      if (!b.bp.sleep) continue;
      const d = Math.hypot(b.rec.x - x, b.rec.z - z) - b.col.r;
      if (d < 1.8) consider(d + 0.3, { kind: 'bed', label: `🌙 ${b.bp.name}에서 잠자기` });
    }
  } else {
    const de = Math.hypot(x - EXIT.x, z - EXIT.z);
    if (de < 3.5) consider(de, { kind: 'exit', label: '↩ 마을로 돌아가기' });
  }
  for (const n of nodes) {
    if (!n.alive || n.area !== P.area) continue;
    const d = Math.hypot(n.x - x, n.z - z) - n.col.r;
    if (d < 1.6) consider(d, { kind: 'node', node: n, label: n.type === 'tree' ? '🪓 나무 베기' : n.type === 'rock' ? '⛏️ 돌 캐기' : '💎 수정 캐기' });
  }
  return best;
}

let currentTarget = null;
function interact() {
  if (P.busy || dialogNpc) return;
  const t = currentTarget;
  if (!t) return;
  if (t.kind === 'npc') openDialog(t.npc);
  else if (t.kind === 'fish') fish();
  else if (t.kind === 'cave') { teleport('dungeon', EXIT.x, EXIT.z - 3); toast('어둡고 축축한 이끼 동굴이에요. 조심해요!'); }
  else if (t.kind === 'exit') { teleport('village', CAVE.x, CAVE.z + 5); toast('마을로 돌아왔어요.'); }
  else if (t.kind === 'bed') sleep(true);
  else if (t.kind === 'node') hitNode(t.node);
}

function faceTowards(x, z) {
  const { x: px, z: pz } = localPos();
  P.facing = Math.atan2(x - px, z - pz);
}

function hitNode(n) {
  if (save.energy < 3) { toast('기운이 없어요. 물고기를 먹거나 잠을 자요.'); return; }
  faceTowards(n.x, n.z);
  player.userData.swing = 1;
  save.energy = Math.max(0, save.energy - 3);
  n.hp -= 1; n.shake = 0.3;
  if (n.hp > 0) return;
  n.alive = false; n.mesh.visible = false;
  n.respawn = n.type === 'tree' ? 60 : n.type === 'rock' ? 90 : Infinity;
  if (n.type === 'tree') { const q = 2 + Math.floor(Math.random() * 2); addItem('나무', q); toast(`나무 +${q}`); if (Math.random() < 0.15) { addItem('고대 목재', 1); toast('오래된 나무에서 고대 목재를 찾았어요!'); } }
  if (n.type === 'rock') { const q = 2 + Math.floor(Math.random() * 2); addItem('돌', q); toast(`돌 +${q}`); }
  if (n.type === 'crystal') { addItem('빛나는 수정', 1); toast('빛나는 수정 +1 ✨'); }
}
function reviveNode(n) { n.alive = true; n.hp = n.maxHp; n.mesh.visible = true; }

function fish() {
  if (save.energy < 3) { toast('기운이 없어요. 잠을 자요.'); return; }
  P.busy = true;
  faceTowards(POND.x, POND.z);
  save.energy -= 3;
  toast('🎣 찌를 던졌어요... 조용히 기다리는 중');
  setTimeout(() => {
    const r = Math.random();
    const catchName = r < 0.45 ? '은빛 송어' : r < 0.75 ? '무지개 붕어' : r < 0.88 ? '달빛 메기' : '낡은 장화';
    addItem(catchName, 1);
    toast(catchName === '낡은 장화' ? '...낡은 장화가 올라왔어요 😅' : `${catchName}을(를) 낚았어요! 🐟`);
    P.busy = false;
  }, 1600);
}

function sleep(atBed = false) {
  if (P.area !== 'village') { toast('동굴에선 잘 수 없어요.'); return; }
  if (!atBed && !placed.some((b) => b.bp.sleep) && save.clock < 0.66) { toast('아직 밝아요. 저녁이 되면 어디서든 잘 수 있어요 (집이 있으면 언제든!).'); return; }
  if (!atBed && placed.some((b) => b.bp.sleep) && save.clock < 0.66) { toast('집 앞에서 E를 눌러 잘 수 있어요.'); return; }
  save.day += 1; save.clock = 0.04; save.hp = 100; save.energy = 100;
  toast(`🌙 푹 잤어요. ${save.day}일차 아침이에요!`);
  persist();
}

// ---------------- 전투 ----------------
function attack() {
  if (P.attackCd > 0 || P.busy) return;
  P.attackCd = 0.45;
  player.userData.swing = 1;
  if (P.area === 'village') {
    if (currentTarget?.kind === 'node') hitNode(currentTarget.node);
    return;
  }
  if (currentTarget?.kind === 'node') { hitNode(currentTarget.node); return; }
  save.energy = Math.max(0, save.energy - 1);
  const fwd = new THREE.Vector3(Math.sin(P.facing), 0, Math.cos(P.facing));
  // 가장 가까운 적을 향해 자동으로 몸을 돌린다
  let closest = null; let cd = 3.2;
  for (const m of monsters) {
    const d = Math.hypot(m.position.x + DUNGEON_X - player.position.x, m.position.z - player.position.z);
    if (d < cd) { cd = d; closest = m; }
  }
  if (closest) { P.facing = Math.atan2(closest.position.x + DUNGEON_X - player.position.x, closest.position.z - player.position.z); fwd.set(Math.sin(P.facing), 0, Math.cos(P.facing)); }
  for (const m of [...monsters]) {
    const to = new THREE.Vector3(m.position.x + DUNGEON_X - player.position.x, 0, m.position.z - player.position.z);
    const d = to.length();
    if (d > 2.4 + m.userData.radius * 0.5) continue;
    if (to.normalize().dot(fwd) < 0.2) continue;
    m.userData.hp -= 1;
    m.userData.flash = 0.15;
    m.userData.bar.visible = true;
    m.userData.bar.scale.x = Math.max(0, m.userData.hp / m.userData.maxHp);
    m.position.addScaledVector(fwd, 0.9);
    if (m.userData.hp <= 0) killMonster(m);
  }
}

const LOOT = {
  slime: () => { const q = 1 + Math.floor(Math.random() * 2); addItem('이끼', q); save.coins += 2; return `이끼 +${q}, ✨+2`; },
  bat: () => { save.coins += 3; return '✨+3'; },
  spider: () => { addItem('고대 목재', 1); save.coins += 6; return '고대 목재 +1, ✨+6'; },
  golem: () => { addItem('빛나는 수정', 3); addItem('돌', 6); addItem('고대 목재', 2); save.coins += 30; return '빛나는 수정 +3, 돌 +6, 고대 목재 +2, ✨+30'; },
};
const MON_NAME = { slime: '슬라임', bat: '동굴박쥐', spider: '돌거미', golem: '이끼 골렘' };
function killMonster(m) {
  dungeon.remove(m);
  monsters.splice(monsters.indexOf(m), 1);
  toast(`${MON_NAME[m.userData.kind]}을(를) 물리쳤어요! ${LOOT[m.userData.kind]()}`);
  if (m.userData.kind !== 'golem') setTimeout(() => { if (monsters.length < 11) spawnMonster(m.userData.kind); }, 30000);
}

function hurt(dmg) {
  if (P.hurtCd > 0) return;
  P.hurtCd = 0.9;
  save.hp = Math.max(0, save.hp - dmg);
  canvas.style.filter = 'brightness(1.4) saturate(1.6) hue-rotate(-20deg)';
  setTimeout(() => { canvas.style.filter = ''; }, 120);
  if (save.hp <= 0) {
    const lost = Math.floor(save.coins * 0.2);
    save.coins -= lost; save.hp = 60; save.energy = Math.max(save.energy, 40);
    save.day += 1; save.clock = 0.05;
    teleport('village', 0, 6);
    toast(`정신을 잃었어요... 이웃들이 마을로 데려다줬어요. ✨-${lost}`);
    persist();
  }
}

// ---------------- 대화 (Claude) ----------------
let dialogNpc = null;
let dialogBusy = false;
function playerSummary() {
  return {
    day: save.day, time: timeName(save.clock), coins: save.coins,
    inventory: save.inventory, buildings: placed.map((b) => b.bp.name),
  };
}
function openDialog(npc) {
  dialogNpc = npc;
  P.target = null;
  faceTowards(npc.mesh.position.x, npc.mesh.position.z);
  npc.mesh.rotation.y = Math.atan2(player.position.x - npc.mesh.position.x, player.position.z - npc.mesh.position.z);
  $('dialog').classList.remove('hidden');
  setText('dName', npc.name);
  $('sellBtn').classList.toggle('hidden', npc.id !== 'toto');
  const first = save.npcs[npc.id].history.length === 0;
  say(first ? '(처음 이사 온 플레이어가 다가와 인사한다)' : '(플레이어가 다가와 말을 건다)', true);
}
function closeDialog() {
  if (!dialogNpc) return;
  dialogNpc.mesh.rotation.y = dialogNpc.baseRot;
  dialogNpc = null;
  $('dialog').classList.add('hidden');
  persist();
}
$('dClose').addEventListener('click', closeDialog);
$('dForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('dInput').value.trim();
  if (!v) return;
  $('dInput').value = '';
  say(v);
});
$('sellBtn').addEventListener('click', () => {
  let total = 0;
  for (const [name, price] of Object.entries(FISH)) {
    const q = save.inventory[name] ?? 0;
    if (q > 0) { total += q * price; addItem(name, -q); }
  }
  if (!total) { toast('팔 물고기가 없어요.'); return; }
  save.coins += total;
  toast(`물고기를 팔아 ✨${total}을 벌었어요!`);
  persist();
});

function renderQuestLine(npc) {
  const q = save.npcs[npc.id].quest;
  const el = $('dQuest');
  if (!q) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.textContent = `📜 부탁: ${q.description} — ${q.item} ${Math.min(save.inventory[q.item] ?? 0, q.qty)}/${q.qty}, 보상 ✨${q.reward_coins}`;
}

const VALID_GIFTS = ['나무', '돌', '빛나는 수정', '고대 목재', '이끼', '은빛 송어', '무지개 붕어', '달빛 메기'];
async function say(message, silent = false) {
  if (!dialogNpc || dialogBusy) return;
  const npc = dialogNpc;
  const mem = save.npcs[npc.id];
  dialogBusy = true;
  const line = $('dLine');
  line.textContent = apiKey ? `${npc.name.split(' ').pop()}이(가) 생각하는 중...` : '...';
  line.classList.add('thinking');
  $('dChoices').replaceChildren();
  renderQuestLine(npc);
  try {
    const res = await npcTalk({
      apiKey, model,
      npc: { name: npc.name, kind: npc.kind, persona: npc.persona, friendship: mem.friendship, history: mem.history, quest: mem.quest },
      player: playerSummary(), message,
    });
    if (dialogNpc !== npc) return;
    const text = String(res.line ?? '').slice(0, 400) || '...';
    line.textContent = text;
    line.classList.remove('thinking');
    if (!silent) mem.history.push(`플레이어: ${message.slice(0, 150)}`);
    mem.history.push(`${npc.name}: ${text}`);
    mem.history = mem.history.slice(-12);
    const delta = Math.max(-1, Math.min(2, Math.round(Number(res.friendship_delta) || 0)));
    if (delta) {
      mem.friendship = Math.max(0, Math.min(10, mem.friendship + delta));
      toast(`${npc.name.split(' ').pop()} 친밀도 ${delta > 0 ? '+' : ''}${delta} (${mem.friendship}/10)`);
    }
    if (res.complete_quest && mem.quest && has(mem.quest.item, mem.quest.qty)) {
      addItem(mem.quest.item, -mem.quest.qty);
      save.coins += mem.quest.reward_coins;
      toast(`부탁 완료! ✨+${mem.quest.reward_coins}`);
      mem.quest = null;
    } else if (res.quest?.active && !mem.quest && VALID_GIFTS.includes(res.quest.item)) {
      mem.quest = {
        description: String(res.quest.description).slice(0, 100),
        item: res.quest.item,
        qty: Math.max(1, Math.min(6, Math.round(res.quest.qty) || 1)),
        reward_coins: Math.max(5, Math.min(40, Math.round(res.quest.reward_coins) || 10)),
      };
      toast('📜 새 부탁을 받았어요!');
    }
    const gq = Math.round(res.gift?.qty) || 0;
    if (gq > 0 && VALID_GIFTS.includes(res.gift.item)) {
      addItem(res.gift.item, Math.min(2, gq));
      toast(`🎁 ${res.gift.item} ${Math.min(2, gq)}개를 선물받았어요!`);
    }
    renderQuestLine(npc);
    renderInventory();
    const choices = (Array.isArray(res.choices) ? res.choices : []).slice(0, 3);
    for (const c of choices) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = String(c).slice(0, 40);
      b.addEventListener('click', () => say(String(c)));
      $('dChoices').appendChild(b);
    }
    persist();
  } catch (err) {
    console.error(err);
    line.classList.remove('thinking');
    line.textContent = `⚠️ ${err instanceof GameAIError ? err.message : '문제가 생겼어요. 다시 말을 걸어 주세요.'}`;
  } finally {
    dialogBusy = false;
  }
}

// ---------------- 짓기 ----------------
let ghost = null; // {bp, mesh, rot, valid}
function renderBuildList() {
  const ul = $('buildList');
  ul.replaceChildren();
  for (const bp of allBlueprints()) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `build-item${bp.id.startsWith('custom') ? ' custom' : ''}`;
    const left = document.createElement('span');
    left.textContent = bp.name;
    const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = bp.description; left.appendChild(meta);
    const cost = document.createElement('span'); cost.className = 'cost';
    bp.cost.forEach((c, i) => {
      const s = document.createElement('span');
      s.textContent = `${i ? ' · ' : ''}${c.item} ${save.inventory[c.item] ?? 0}/${c.qty}`;
      if (!has(c.item, c.qty)) s.className = 'short';
      cost.appendChild(s);
    });
    btn.append(left, cost);
    btn.addEventListener('click', () => startGhost(bp));
    li.appendChild(btn);
    ul.appendChild(li);
  }
}
function startGhost(bp) {
  if (P.area !== 'village') { toast('건물은 마을에서만 지을 수 있어요.'); return; }
  if (!canAfford(bp.cost)) { toast(`재료가 부족해요: ${bp.cost.filter((c) => !has(c.item, c.qty)).map((c) => `${c.item} ${c.qty - (save.inventory[c.item] ?? 0)}개 더`).join(', ')}`); return; }
  cancelGhost();
  togglePanel('buildPanel', false);
  const mesh = buildMesh(bp, true);
  village.add(mesh);
  ghost = { bp, mesh, rot: P.facing + Math.PI, valid: true };
  $('buildHint').classList.remove('hidden');
}
function rotateGhost() { if (ghost) ghost.rot += Math.PI / 4; }
function cancelGhost() {
  if (!ghost) return;
  village.remove(ghost.mesh);
  ghost = null;
  $('buildHint').classList.add('hidden');
}
function updateGhost() {
  if (!ghost) return;
  const r = ghost.mesh.userData.radius;
  const dist = r + 2.2;
  const x = player.position.x + Math.sin(P.facing) * dist;
  const z = player.position.z + Math.cos(P.facing) * dist;
  ghost.mesh.position.set(x, 0, z);
  ghost.mesh.rotation.y = ghost.rot;
  let valid = Math.hypot(x, z) < VILLAGE_R - r;
  for (const c of colliders.village) {
    if (c.ref && !c.ref.alive) continue;
    if (Math.hypot(c.x - x, c.z - z) < c.r + r * 0.85) { valid = false; break; }
  }
  if (Math.hypot(x - CAVE.x, z - CAVE.z) < 7 + r) valid = false;
  if (valid !== ghost.valid) {
    ghost.valid = valid;
    ghost.mesh.traverse((o) => { if (o.material) o.material.color.set(valid ? '#7fdcff' : '#ff6b6b'); });
  }
}
function placeGhost() {
  if (!ghost) return;
  if (!ghost.valid) { toast('여기엔 지을 수 없어요. 자리를 옮겨 봐요.'); return; }
  if (!canAfford(ghost.bp.cost)) { toast('재료가 부족해요.'); cancelGhost(); return; }
  ghost.bp.cost.forEach((c) => addItem(c.item, -c.qty));
  const rec = { id: ghost.bp.id, x: ghost.mesh.position.x, z: ghost.mesh.position.z, rot: ghost.rot };
  save.buildings.push(rec);
  addBuildingMesh(rec);
  toast(`🎉 ${ghost.bp.name} 완성!`);
  cancelGhost();
  persist();
}
$('rotateBtn').addEventListener('click', rotateGhost);
$('cancelBuildBtn').addEventListener('click', cancelGhost);
$('placeBtn').addEventListener('click', placeGhost);

$('designForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const req = $('designInput').value.trim();
  if (!req) return;
  const btn = $('designBtn'); const status = $('designStatus');
  btn.disabled = true;
  status.textContent = apiKey ? 'Claude가 설계도를 그리는 중... (조금 걸려요)' : '체험 모드 설계 중...';
  try {
    const bp = sanitizeBlueprint(await designBuilding({ apiKey, model, request: req }));
    save.custom.push(bp);
    persist();
    $('designInput').value = '';
    status.textContent = `"${bp.name}" 설계 완료! 목록에서 골라 지어 봐요.`;
    renderBuildList();
  } catch (err) {
    console.error(err);
    status.textContent = `⚠️ ${err instanceof GameAIError ? err.message : '설계에 실패했어요. 다시 해 주세요.'}`;
  } finally {
    btn.disabled = false;
  }
});

// ---------------- 설정 ----------------
function renderBadge() {
  const b = $('modeBadge');
  b.textContent = apiKey ? `Claude 연결됨 · ${model.replace('claude-', '')}` : '체험 모드';
  b.classList.toggle('live', Boolean(apiKey));
}
$('settingsBtn').addEventListener('click', () => {
  $('keyInput').value = apiKey;
  $('rememberKey').checked = Boolean(store.get(KEY_KEY));
  $('modelSelect').value = model;
  $('hqCheck').checked = hq;
  $('settings').showModal();
});
$('saveSettingsBtn').addEventListener('click', () => {
  apiKey = $('keyInput').value.trim();
  model = $('modelSelect').value;
  if ($('hqCheck').checked !== hq) { hq = $('hqCheck').checked; store.set(HQ_KEY, hq ? '1' : '0'); applyQuality(); }
  store.set(MODEL_KEY, model);
  if (apiKey && $('rememberKey').checked) store.set(KEY_KEY, apiKey); else store.del(KEY_KEY);
  renderBadge();
});
$('clearKeyBtn').addEventListener('click', () => { apiKey = ''; $('keyInput').value = ''; store.del(KEY_KEY); renderBadge(); });
$('newGameBtn').addEventListener('click', () => {
  store.del(SAVE_KEY);
  location.reload();
});

// ---------------- 메인 루프 ----------------
const timer = new THREE.Timer();
const tmp = new THREE.Vector3();
let elapsed = 0;
let hpRegen = 0;

function step(dt) {
  elapsed += dt;
  P.attackCd = Math.max(0, P.attackCd - dt);
  P.hurtCd = Math.max(0, P.hurtCd - dt);

  // 이동
  let mx = 0; let mz = 0;
  if (!typing() && !dialogNpc) {
    if (keys.has('w') || keys.has('arrowup')) mz += 1;
    if (keys.has('s') || keys.has('arrowdown')) mz -= 1;
    if (keys.has('a') || keys.has('arrowleft')) mx += 1;
    if (keys.has('d') || keys.has('arrowright')) mx -= 1;
  }
  const speed = keys.has('shift') ? 10 : 7;
  let moving = 0;
  if (mx || mz) {
    P.target = null;
    const fx = Math.sin(cam.yaw); const fz = Math.cos(cam.yaw);
    const dx = fx * mz + fz * mx; const dz = fz * mz - fx * mx;
    const len = Math.hypot(dx, dz);
    P.facing = Math.atan2(dx, dz);
    player.position.x += (dx / len) * speed * dt;
    player.position.z += (dz / len) * speed * dt;
    moving = speed;
  } else if (P.target) {
    tmp.subVectors(P.target, player.position); tmp.y = 0;
    const d = tmp.length();
    if (d < 0.3) P.target = null;
    else {
      P.facing = Math.atan2(tmp.x, tmp.z);
      const s = Math.min(d, 7 * dt);
      player.position.addScaledVector(tmp.normalize(), s);
      moving = 7;
    }
  }
  resolveCollisions(player.position);
  // 부드럽게 몸 돌리기
  let diff = P.facing - player.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  player.rotation.y += diff * Math.min(1, dt * 12);
  animateHumanoid(player, moving, dt);

  // 동굴 입구에 들어서면 자동 입장 안내
  currentTarget = nearestInteractable();
  const ib = $('interactBtn');
  if (currentTarget) {
    $('prompt').classList.toggle('hidden', Boolean(ghost || dialogNpc));
    setText('prompt', `E · ${currentTarget.label}`);
    ib.disabled = false;
  } else {
    $('prompt').classList.add('hidden');
    ib.disabled = true;
  }
  if (dialogNpc && Math.hypot(dialogNpc.mesh.position.x - player.position.x, dialogNpc.mesh.position.z - player.position.z) > 6) closeDialog();

  // 채집물 흔들림과 다시 자라기
  for (const n of nodes) {
    if (n.shake > 0) { n.shake -= dt; n.mesh.rotation.z = Math.sin(n.shake * 60) * 0.06; if (n.shake <= 0) n.mesh.rotation.z = 0; }
    if (!n.alive && n.respawn !== Infinity) { n.respawn -= dt; if (n.respawn <= 0) reviveNode(n); }
  }

  // 이웃 (살짝 숨쉬기, 요정은 둥둥)
  for (const n of npcs) {
    n.mesh.position.y = n.mesh.userData.float ? 0.6 + Math.sin(elapsed * 2) * 0.25 : 0;
    n.mesh.scale.y = 1 + Math.sin(elapsed * 2.5 + n.pos[0]) * 0.02;
  }

  // 몬스터
  if (P.area === 'dungeon') {
    const px = player.position.x - DUNGEON_X; const pz = player.position.z;
    for (const m of monsters) {
      const u = m.userData;
      const dx = px - m.position.x; const dz = pz - m.position.z; const d = Math.hypot(dx, dz);
      let mvx = 0; let mvz = 0;
      if (d < 15) { mvx = dx / d; mvz = dz / d; } else {
        u.wander -= dt;
        if (u.wander <= 0) { u.wander = 2 + Math.random() * 4; u.dir = Math.random() * Math.PI * 2; }
        mvx = Math.sin(u.dir ?? 0) * 0.4; mvz = Math.cos(u.dir ?? 0) * 0.4;
        if (m.position.distanceTo(u.home) > 10) { mvx = (u.home.x - m.position.x) * 0.1; mvz = (u.home.z - m.position.z) * 0.1; }
      }
      const close = d < u.radius + 0.7;
      if (!close) {
        m.position.x += mvx * u.speed * dt; m.position.z += mvz * u.speed * dt;
        m.position.x = Math.max(-DUN_HALF, Math.min(DUN_HALF, m.position.x));
        m.position.z = Math.max(-DUN_HALF, Math.min(DUN_HALF, m.position.z));
      } else hurt(u.dmg);
      if (mvx || mvz) m.rotation.y = Math.atan2(mvx, mvz);
      animateMonster(m, elapsed + m.id, Boolean(mvx || mvz));
      if (u.flash > 0) { u.flash -= dt; m.visible = Math.floor(u.flash * 40) % 2 === 0; } else m.visible = true;
      u.bar.lookAt(camera.position);
    }
  } else {
    hpRegen += dt;
    if (hpRegen > 2) { hpRegen = 0; save.hp = Math.min(100, save.hp + 1); }
  }

  // 하루 흐름
  save.clock += dt / DAY_SECONDS;
  if (save.clock >= 1) { save.clock -= 1; save.day += 1; toast(`날이 밝았어요. ${save.day}일차!`); }
  const night = nightness(save.clock);
  if (P.area === 'village') {
    const sky = skyColor(save.clock);
    scene.background = sky;
    scene.fog.color.copy(sky);
    scene.fog.near = 40; scene.fog.far = 120;
    sun.intensity = 2.4 * (1 - night) + 0.15;
    hemi.intensity = 0.9 * (1 - night) + 0.25;
    scene.environmentIntensity = 0.15 * (1 - night) + 0.05;
    sun.color.set(save.clock > 0.55 && save.clock < 0.75 ? '#ffc08a' : '#fff4dc');
    torch.intensity = night * 1.2;
    fireflies.material.opacity = night;
    if (night > 0) {
      for (let i = 0; i < FIRE_N; i++) {
        const f = fireSeed[i];
        firePos[i * 3] = f.x + Math.sin(elapsed * 0.6 + f.p) * 1.5;
        firePos[i * 3 + 1] = f.y + Math.sin(elapsed * 1.3 + f.p * 2) * 0.4;
        firePos[i * 3 + 2] = f.z + Math.cos(elapsed * 0.5 + f.p) * 1.5;
      }
      fireGeo.attributes.position.needsUpdate = true;
    }
    for (const b of placed) b.mesh.traverse((o) => { if (o.userData.nightLight) o.intensity = night * 3; });
  } else {
    scene.background = new THREE.Color('#0d0c12');
    scene.fog.color.set('#0d0c12'); scene.fog.near = 12; scene.fog.far = 55;
    sun.intensity = 0.25; hemi.intensity = 0.55;
    torch.intensity = 5;
    scene.environmentIntensity = 0.1;
  }
  torch.position.set(player.position.x, 3, player.position.z);

  // 카메라
  const cx = player.position.x - Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  const cz = player.position.z - Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  const cy = 1.8 + Math.sin(cam.pitch) * cam.dist;
  tmp.set(cx, cy, cz);
  if (P.area === 'dungeon') {
    // 동굴 벽 밖으로 카메라가 나가지 않게
    const lim = DUN_HALF - 7;
    tmp.x = DUNGEON_X + Math.max(-lim, Math.min(lim, tmp.x - DUNGEON_X));
    tmp.z = Math.max(-lim, Math.min(lim, tmp.z));
  }
  if (P.snapCam) { camera.position.copy(tmp); P.snapCam = false; } else camera.position.lerp(tmp, Math.min(1, dt * 8));
  camera.lookAt(player.position.x, player.position.y + 2, player.position.z);
  sun.position.set(player.position.x + 25, 40, player.position.z + 15);
  sun.target.position.copy(player.position);

  updateGhost();
  updateHud();

  saveTimer += dt;
  if (saveTimer > 10) { saveTimer = 0; persist(); }
}

function loop() {
  timer.update(); const dt = Math.min(0.05, timer.getDelta());
  step(dt);
  if (hq) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------------- 시작 ----------------
buildVillage();
buildDungeon();
save.buildings.forEach(addBuildingMesh);
teleport('village', 0, 8);
cam.yaw = Math.PI; // 처음엔 마을 광장을 바라보게
P.facing = Math.PI;
applyQuality();
renderBadge();
renderInventory();
updateHud();
window.addEventListener('beforeunload', persist);
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
$('loading').style.opacity = '0';
setTimeout(() => $('loading').remove(), 600);
if (save.day === 1 && save.buildings.length === 0) {
  setTimeout(() => toast('반딧불 마을에 온 걸 환영해요! 머리 위에 ❗가 뜬 이웃에게 말을 걸어 봐요.'), 800);
  setTimeout(() => toast('나무를 베고(E) 돌을 캐서 B로 집을 지어 봐요.'), 4200);
}
window.__game = { save, player, P, cam, teleport, monsters, npcs, placed }; // 테스트·디버깅용
loop();
