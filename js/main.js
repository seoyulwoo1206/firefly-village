import * as THREE from '../vendor/three.mjs';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass, RoomEnvironment } from '../vendor/three-addons.mjs';
import {
  makeHumanoid, animateHumanoid, setToolLook, makeAnimal, makeTree, makeRock, makeBush, makeCrystal, makeLabel, box, mat,
} from './models.js';
import { makeMonster, animateMonster } from './monsters.js';
import { heightAt, createTerrain, createGrass, createWater, createSky, POND, CAVE, VILLAGE_R } from './world.js';
import { CATALOG, buildMesh, sanitizeBlueprint } from './buildings.js';
import { npcTalk, designBuilding, GameAIError } from './ai.js';
import { sfx } from './sfx.js';
import { cloud } from './cloud.js';

// ================= 저장 =================
const SAVE_KEY = 'fv3d_save_v2';
const KEY_KEY = 'fv_api_key';
const MODEL_KEY = 'fv_model';
const HQ_KEY = 'fv_hq';
const HELP_KEY = 'fv_help_seen';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 무시 */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
};

const NEIGHBOR_DEFS = [
  { id: 'pori', kind: 'hedgehog', emoji: '🦔', name: '포리 할머니', pos: [-9, 5], persona: '빵 굽는 걸 좋아하는 다정한 고슴도치 할머니. "~구나", "~란다" 말투. 손주처럼 플레이어를 챙긴다.' },
  { id: 'ben', kind: 'otter', emoji: '🦦', name: '목수 벤', pos: [9, -7], persona: '말수 적고 무뚝뚝하지만 속은 따뜻한 수달 목수. 아주 짧게 말한다. 건물과 나무 이야기를 좋아한다.' },
  { id: 'lumi', kind: 'fairy', emoji: '🧚', name: '요정 루미', pos: [-14, -13], persona: '반딧불을 몰고 다니는 장난꾸러기 요정. 신난 반말, "히히" 웃음. 동굴의 비밀을 조금 안다.' },
  { id: 'toto', kind: 'raccoon', emoji: '🦝', name: '상인 토토', pos: [7, 24], persona: '수다스럽고 셈이 빠른 너구리 상인. 존댓말에 "헤헤". 물고기와 수정을 사고 싶어 한다. 상점을 운영한다.' },
];

const ICON = {
  나무: '🪵', 돌: '🪨', '빛나는 수정': '💎', '고대 목재': '🌳', 이끼: '🌿',
  '은빛 송어': '🐟', '무지개 붕어': '🐠', '달빛 메기': '🐡', '낡은 장화': '👢', '회복 물약': '🧪',
};
const EDIBLE = { '은빛 송어': { en: 25, hp: 10 }, '무지개 붕어': { en: 35, hp: 15 }, '달빛 메기': { en: 50, hp: 25 }, '회복 물약': { en: 10, hp: 60 } };
const SELL = { '은빛 송어': 6, '무지개 붕어': 9, '달빛 메기': 14, '낡은 장화': 1, '빛나는 수정': 10, '고대 목재': 6, 이끼: 2 };
const GIFTABLE = ['나무', '돌', '빛나는 수정', '고대 목재', '이끼', '은빛 송어', '무지개 붕어', '달빛 메기'];

const QUESTS = [
  { id: 'hello', title: '이웃에게 인사하기', desc: '머리 위에 ❗가 뜬 이웃에게 가서 E (폰은 ✋)', type: 'talk', need: 1, reward: { coins: 5, xp: 10 } },
  { id: 'wood', title: '나무 6개 모으기', desc: '나무 앞에서 클릭이나 F (폰은 ⚔️)', type: 'gather', target: '나무', need: 6, reward: { coins: 5, xp: 15 } },
  { id: 'stone', title: '돌 3개 캐기', desc: '회색 바위를 클릭해서 캐기', type: 'gather', target: '돌', need: 3, reward: { coins: 5, xp: 15 } },
  { id: 'hut', title: '첫 오두막 짓기', desc: 'B(🔨)를 눌러 오두막을 골라 짓기', type: 'build', target: 'hut', need: 1, reward: { coins: 20, xp: 30 } },
  { id: 'fish', title: '물고기 2마리 낚기', desc: '연못가에서 E', type: 'fish', need: 2, reward: { coins: 10, xp: 20 } },
  { id: 'shop', title: '토토 상점에서 물건 사기', desc: '토토에게 말 걸고 🛒 상점', type: 'buy', need: 1, reward: { coins: 10, xp: 20 } },
  { id: 'cave', title: '이끼 동굴 들어가기', desc: '북쪽 산의 동굴 입구에서 E', type: 'enter', target: 'dungeon', need: 1, reward: { coins: 5, xp: 15 } },
  { id: 'slime', title: '슬라임 3마리 물리치기', desc: '빨갛게 번쩍이면 공격이 와요. 피하기!', type: 'kill', target: 'slime', need: 3, reward: { coins: 15, xp: 30, items: { '회복 물약': 1 } } },
  { id: 'crystal', title: '빛나는 수정 2개 캐기', desc: '동굴 속 파란 수정을 공격', type: 'gather', target: '빛나는 수정', need: 2, reward: { coins: 10, xp: 25 } },
  { id: 'lamp', title: '반딧불 등불 세우기', desc: 'B → 반딧불 등불', type: 'build', target: 'lamp', need: 1, reward: { coins: 15, xp: 30 } },
  { id: 'custom', title: '나만의 건물 짓기', desc: 'B → Claude에게 설계 부탁 → 짓기', type: 'buildCustom', need: 1, reward: { coins: 20, xp: 40 } },
  { id: 'spider', title: '돌거미 3마리 물리치기', desc: '동굴 깊은 곳의 빨간 눈 거미', type: 'kill', target: 'spider', need: 3, reward: { coins: 25, xp: 50 } },
  { id: 'level5', title: '레벨 5 되기', desc: '사냥·채집·건설로 경험치 모으기', type: 'level', need: 5, reward: { coins: 30, items: { '회복 물약': 2 } } },
  { id: 'golem', title: '보스 이끼 골렘 물리치기', desc: '동굴 가장 안쪽! 내려찍기는 멀리 피하기', type: 'kill', target: 'golem', need: 1, reward: { coins: 80, xp: 120 } },
  { id: 'friends', title: '이웃 넷 모두와 친해지기', desc: '친밀도 ♥♥ 이상 (대화·선물)', type: 'friends', need: 4, reward: { coins: 50, xp: 80 } },
];

function freshSave() {
  return {
    v: 2, day: 1, clock: 0.06, hp: 100, maxHp: 100, energy: 100, coins: 10, xp: 0, level: 1,
    inventory: { 나무: 2 },
    tools: { axe: 0, sword: 0 },
    buildings: [], custom: [],
    quest: { idx: 0, prog: 0 },
    npcs: Object.fromEntries(NEIGHBOR_DEFS.map((n) => [n.id, { friendship: 0, history: [], quest: null }])),
  };
}
function loadSave() {
  try {
    const s = JSON.parse(store.get(SAVE_KEY));
    if (!s || s.v !== 2) return null;
    const base = freshSave();
    return { ...base, ...s, tools: { ...base.tools, ...s.tools }, quest: { ...base.quest, ...s.quest }, npcs: { ...base.npcs, ...s.npcs } };
  } catch { return null; }
}
const save = loadSave() ?? freshSave();
let cloudDirty = false;
let reloading = false;
const persist = () => { if (reloading) return; save.savedAt = Date.now(); store.set(SAVE_KEY, JSON.stringify(save)); cloudDirty = true; };

let apiKey = store.get(KEY_KEY) ?? '';
let model = store.get(MODEL_KEY) ?? 'claude-opus-5-5';
let hq = store.get(HQ_KEY) !== '0';
const isTouch = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches);
if (isTouch && store.get(HQ_KEY) === null) hq = false; // 폰은 처음엔 가볍게
const $ = (id) => document.getElementById(id);

// ================= 렌더러 =================
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#cfe8f5', 60, 170);
const camera = new THREE.PerspectiveCamera(isTouch ? 62 : 55, 1, 0.1, 700);

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const hemi = new THREE.HemisphereLight('#dff2ff', '#6a8a4a', 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4dc', 2.4);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const torch = new THREE.PointLight('#ffb25a', 0, 26, 1.2);
scene.add(torch);

let grassField = null;
function resize() {
  const w = window.innerWidth; const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
}
function applyQuality() {
  scene.environment = hq ? envMap : null;
  sun.shadow.mapSize.set(hq ? 2048 : 1024, hq ? 2048 : 1024);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  renderer.setPixelRatio(hq ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio, 1.25));
  if (grassField) grassField.mesh.visible = hq || !isTouch;
  resize();
}
window.addEventListener('resize', resize);

function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

// ================= 마을 =================
const village = new THREE.Group();
const dungeon = new THREE.Group();
scene.add(village, dungeon);
const DUNGEON_X = 800;
dungeon.position.x = DUNGEON_X;
const DUN_HALF = 34;
const EXIT = { x: 0, z: 28 };

const colliders = { village: [], dungeon: [] };
const nodes = [];
let water = null;
const sky = createSky(scene);

const onPath = (x, z) => (Math.abs(x) < 2.6 && z < 2 && z > CAVE.z) || (Math.abs(z) < 2.6 && Math.abs(x) < 15) || Math.hypot(x, z) < 6.5;
function freeSpot(x, z, pad = 1) {
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + pad + 0.5) return false;
  if (Math.abs(x) < 4 + pad && z < 4 && z > CAVE.z - 2) return false;
  if (Math.hypot(x, z) < 11 + pad) return false;
  if (Math.hypot(x - 7, z - 26) < 5) return false;
  if (heightAt(x, z) > 7) return false;
  return !NEIGHBOR_DEFS.some((n) => Math.hypot(x - n.pos[0], z - n.pos[1]) < 4);
}

function addNode(type, parent, x, z, mesh, r) {
  const area = parent === village ? 'village' : 'dungeon';
  const y = area === 'village' ? heightAt(x, z) : 0;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  const col = { x, z, r, ref: null };
  const maxHp = type === 'crystal' ? 3 : 4;
  const node = { type, mesh, x, z, y, area, hp: maxHp, maxHp, alive: true, respawn: 0, col, shake: 0 };
  col.ref = node;
  colliders[area].push(col);
  nodes.push(node);
  return node;
}

function buildVillage() {
  const rng = seeded(7);
  createTerrain(village);
  water = createWater(village);
  colliders.village.push({ x: POND.x, z: POND.z, r: POND.r - 0.8 });

  const pathMat = new THREE.MeshStandardMaterial({ color: '#dcc590', roughness: 1 });
  const path = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); m.receiveShadow = true; village.add(m); };
  path(0, -24, 4, 52); path(0, 0, 30, 4);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(6, 32), pathMat); plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.035; plaza.receiveShadow = true; village.add(plaza);

  // 광장 분수
  const fount = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 0.6, 28), mat('#c9c2b4')); basin.position.y = 0.3; fount.add(basin);
  const fw = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.05, 28), new THREE.MeshPhysicalMaterial({ color: '#59b7e8', roughness: 0.05, clearcoat: 1 })); fw.position.y = 0.58; fount.add(fw);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.6, 14), mat('#c9c2b4')); pillar.position.y = 1.1; fount.add(pillar);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14), new THREE.MeshStandardMaterial({ color: '#fff7b0', emissive: '#ffd84a', emissiveIntensity: 1.5 })); orb.position.y = 2.1; fount.add(orb);
  fount.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  village.add(fount);
  colliders.village.push({ x: 0, z: 0, r: 2.2 });

  // 동굴 입구
  const cave = new THREE.Group();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    const r = makeRock(rng, '#6f6a62'); r.scale.setScalar(1.8);
    r.position.set(Math.cos(a) * 3.6, Math.sin(a) * 4, 0); cave.add(r);
  }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(3.3, 28, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#030305' }));
  hole.position.set(0, 0.02, -0.3); cave.add(hole);
  const glowL = new THREE.PointLight('#7fd0ff', 3, 10); glowL.position.set(0, 2, 1); cave.add(glowL);
  for (const s of [-1, 1]) {
    const post = box(0.25, 2.2, 0.25, '#6b4426'); post.position.set(s * 4.8, 1.1, 2); cave.add(post);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffb030', emissiveIntensity: 2 }));
    lantern.position.set(s * 4.8, 2.4, 2); cave.add(lantern);
  }
  cave.position.set(CAVE.x, heightAt(CAVE.x, CAVE.z), CAVE.z);
  village.add(cave);
  colliders.village.push({ x: CAVE.x - 4.2, z: CAVE.z, r: 1.6 }, { x: CAVE.x + 4.2, z: CAVE.z, r: 1.6 }, { x: CAVE.x, z: CAVE.z - 2.5, r: 3 });
  const caveLabel = makeLabel('🕳️ 이끼 동굴', '#ffd27a'); caveLabel.position.set(CAVE.x, heightAt(CAVE.x, CAVE.z) + 7, CAVE.z); caveLabel.scale.set(4, 1, 1); village.add(caveLabel);

  // 토토 노점
  const stall = new THREE.Group();
  const counter = box(3.2, 1.1, 1.3, '#a8703f'); counter.position.y = 0.55; stall.add(counter);
  for (const x of [-1.5, 1.5]) { const pole = box(0.15, 2.8, 0.15, '#6b4426'); pole.position.set(x, 1.4, -0.5); stall.add(pole); }
  for (let i = 0; i < 6; i++) {
    const stripe = box(0.6, 0.1, 2, i % 2 ? '#ffffff' : '#e46b5d'); stripe.position.set(-1.5 + i * 0.6 + 0.3, 2.75, 0); stripe.rotation.x = 0.22; stall.add(stripe);
  }
  for (let i = 0; i < 5; i++) { const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(['#ffb703', '#e63946', '#8ac926'][i % 3])); fruit.position.set(-1 + i * 0.5, 1.2, 0.3); stall.add(fruit); }
  const sign = makeLabel('🛒 토토 상점', '#ffe68a'); sign.position.set(0, 3.7, 0); sign.scale.set(3.2, 0.8, 1); stall.add(sign);
  stall.position.set(7, heightAt(7, 26.8), 26.8);
  stall.rotation.y = Math.PI;
  village.add(stall);
  colliders.village.push({ x: 7, z: 26.8, r: 1.8 });

  // 나무·바위·덤불
  let tries = 0;
  for (let i = 0; i < 70 && tries < 4000; tries++) {
    const a = rng() * Math.PI * 2; const d = 13 + rng() * (VILLAGE_R - 16);
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (!freeSpot(x, z, 1)) continue;
    addNode('tree', village, x, z, makeTree(rng), 0.7); i++;
  }
  for (let i = 0; i < 22 && tries < 8000; tries++) {
    const a = rng() * Math.PI * 2; const d = 13 + rng() * (VILLAGE_R - 16);
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (!freeSpot(x, z, 1)) continue;
    addNode('rock', village, x, z, makeRock(rng), 1.0); i++;
  }
  for (let i = 0; i < 45; i++) {
    const a = rng() * Math.PI * 2; const d = 9 + rng() * (VILLAGE_R - 10);
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (onPath(x, z) || Math.hypot(x - POND.x, z - POND.z) < POND.r + 1 || NEIGHBOR_DEFS.some((n) => Math.hypot(x - n.pos[0], z - n.pos[1]) < 2.5)) continue;
    const b = makeBush(rng); b.position.set(x, heightAt(x, z), z); village.add(b);
  }
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2; const d = VILLAGE_R + 2 + rng() * 14;
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    const t = makeTree(rng, rng() < 0.5 ? 'pine' : null); t.position.set(x, heightAt(x, z) - 0.3, z); t.scale.setScalar(1.4 + rng() * 0.6);
    village.add(t);
  }
  const flowerGeo = new THREE.SphereGeometry(0.13, 8, 6);
  const flowerColors = ['#ff6f91', '#ffd23f', '#a78bfa', '#ffffff', '#ff9f43'];
  for (let i = 0; i < 260; i++) {
    const x = (rng() - 0.5) * 120; const z = (rng() - 0.5) * 120;
    if (Math.hypot(x, z) > VILLAGE_R - 3 || onPath(x, z) || Math.hypot(x - POND.x, z - POND.z) < POND.r + 1) continue;
    const f = new THREE.Mesh(flowerGeo, mat(flowerColors[i % 5]));
    f.position.set(x, heightAt(x, z) + 0.2, z); village.add(f);
  }
  grassField = createGrass(village, (x, z) => !onPath(x, z) && Math.hypot(x - POND.x, z - POND.z) > POND.r + 1.2, isTouch ? 3500 : 8000);
}

// ================= 던전 =================
const monsters = [];
function buildDungeon() {
  const rng = seeded(99);
  const floorGeo = new THREE.PlaneGeometry(DUN_HALF * 2 + 8, DUN_HALF * 2 + 8, 60, 60);
  floorGeo.rotateX(-Math.PI / 2);
  const fc = []; const c = new THREE.Color();
  for (let i = 0; i < floorGeo.attributes.position.count; i++) { c.set('#3f3b44').offsetHSL(0, 0, (rng() - 0.5) * 0.05); fc.push(c.r, c.g, c.b); }
  floorGeo.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  floor.receiveShadow = true; dungeon.add(floor);
  for (let i = 0; i < 50; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.8 + rng() * 2.2, 14), mat('#3f6b3a', { roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.set((rng() - 0.5) * DUN_HALF * 2, 0.02, (rng() - 0.5) * DUN_HALF * 2); m.receiveShadow = true;
    dungeon.add(m);
  }
  for (let i = -DUN_HALF - 2; i <= DUN_HALF + 2; i += 3.5) {
    for (const [x, z] of [[i, -DUN_HALF - 3], [i, DUN_HALF + 3], [-DUN_HALF - 3, i], [DUN_HALF + 3, i]]) {
      const r = makeRock(rng, '#4e4a52'); r.scale.set(3.2, 5 + rng() * 4, 3.2); r.position.set(x, 0, z); dungeon.add(r);
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = (rng() - 0.5) * DUN_HALF * 1.8; const z = (rng() - 0.5) * DUN_HALF * 1.8;
    if (Math.hypot(x - EXIT.x, z - EXIT.z) < 8 || Math.hypot(x, z + 26) < 9) continue;
    const r = makeRock(rng, '#58535c'); const s = 1.4 + rng() * 1.8;
    r.scale.set(s, s * (1.5 + rng() * 2), s); r.position.set(x, 0, z); dungeon.add(r);
    colliders.dungeon.push({ x, z, r: s * 0.9 });
  }
  for (let i = 0; i < 40; i++) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.4, 8), mat('#e8e0d0')); stem.position.y = 0.2; g.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b48cff', emissive: '#8a4dff', emissiveIntensity: 1.3 }));
    cap.position.y = 0.38; g.add(cap);
    g.position.set((rng() - 0.5) * DUN_HALF * 2, 0, (rng() - 0.5) * DUN_HALF * 2); g.scale.setScalar(0.8 + rng());
    dungeon.add(g);
  }
  const portal = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.25, 12, 36), new THREE.MeshStandardMaterial({ color: '#9bf', emissive: '#6af', emissiveIntensity: 2 }));
  portal.position.set(EXIT.x, 2.4, EXIT.z + 2); dungeon.add(portal);
  const pl = new THREE.PointLight('#8cf', 4, 16); pl.position.set(EXIT.x, 2.5, EXIT.z + 1); dungeon.add(pl);
  const exitLabel = makeLabel('↩ 마을로', '#bfe3ff'); exitLabel.position.set(EXIT.x, 5.4, EXIT.z + 2); exitLabel.scale.set(3, 0.75, 1); dungeon.add(exitLabel);
  const ring = new THREE.Mesh(new THREE.RingGeometry(7, 7.4, 48), new THREE.MeshBasicMaterial({ color: '#38d0ff', transparent: true, opacity: 0.4 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.04, -26); dungeon.add(ring);
  for (let i = 0; i < 12; i++) {
    const x = (rng() - 0.5) * DUN_HALF * 1.7; const z = (rng() - 0.5) * DUN_HALF * 1.7 - 4;
    if (Math.hypot(x - EXIT.x, z - EXIT.z) < 8) continue;
    addNode('crystal', dungeon, x, z, makeCrystal(), 0.8);
  }
  ['slime', 'slime', 'slime', 'slime', 'bat', 'bat', 'spider', 'spider', 'bat', 'spider'].forEach((k) => spawnMonster(k, rng));
  spawnMonster('golem', rng, [0, -26]);
}

function spawnMonster(kind, rng = Math.random, at = null) {
  const m = makeMonster(kind);
  let x; let z;
  if (at) [x, z] = at;
  else {
    let n = 0;
    do { x = (rng() - 0.5) * DUN_HALF * 1.7; z = (rng() - 0.5) * DUN_HALF * 1.7 - 4; n++; }
    while (n < 50 && (Math.hypot(x - EXIT.x, z - EXIT.z) < 14 || (kind === 'slime' && z < -5) || Math.hypot(x, z + 26) < 9));
  }
  m.position.set(x, 0, z);
  Object.assign(m.userData, { home: new THREE.Vector3(x, 0, z), wander: Math.random() * 4, dir: 0, state: 'idle', timer: 0, flash: 0, kb: new THREE.Vector3() });
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.14), new THREE.MeshBasicMaterial({ color: '#ff5a5a', depthTest: false }));
  bar.position.y = kind === 'bat' ? 0.9 : kind === 'golem' ? 5.2 : 2.2; bar.renderOrder = 11; bar.visible = false;
  m.add(bar); m.userData.bar = bar;
  m.userData.glow = [];
  m.traverse((o) => {
    if (o.isMesh && o !== bar && o.material && 'emissive' in o.material) {
      o.material = o.material.clone();
      m.userData.glow.push({ o, em: o.material.emissive.clone(), ei: o.material.emissiveIntensity });
    }
  });
  dungeon.add(m);
  monsters.push(m);
  return m;
}

// ================= 이웃 =================
const npcs = NEIGHBOR_DEFS.map((def) => {
  const mesh = makeAnimal(def.kind);
  mesh.position.set(def.pos[0], heightAt(def.pos[0], def.pos[1]), def.pos[1]);
  mesh.rotation.y = Math.atan2(-def.pos[0], -def.pos[1]);
  const label = makeLabel(def.name); label.position.y = 3.0; label.scale.set(2.6, 0.65, 1); mesh.add(label);
  const mark = makeLabel('❗', '#ffd23f', 'rgba(0,0,0,0)'); mark.scale.set(2, 0.5, 1); mark.position.y = 3.6; mark.visible = false; mesh.add(mark);
  village.add(mesh);
  colliders.village.push({ x: def.pos[0], z: def.pos[1], r: 0.9 });
  return { ...def, mesh, mark, baseRot: mesh.rotation.y };
});

// ================= 플레이어 =================
const player = makeHumanoid();
scene.add(player);
const P = { area: 'village', facing: Math.PI, vy: 0, onGround: true, attackCd: 0, hurtCd: 0, busy: false, snapCam: true, stepT: 0 };
player.traverse((o) => { if (o.isMesh) o.castShadow = true; });
const cam = { yaw: Math.PI, pitch: 0.42, dist: isTouch ? 12 : 13 };

function groundAt(x, z) { return P.area === 'village' ? heightAt(x, z) : 0; }
function lp() { return { x: player.position.x - (P.area === 'dungeon' ? DUNGEON_X : 0), z: player.position.z }; }
function toolLevel() { return save.tools.sword >= 2 ? 3 : Math.max(save.tools.sword, save.tools.axe); }

function teleport(area, x, z, facing = null) {
  P.area = area;
  const ox = area === 'dungeon' ? DUNGEON_X : 0;
  player.position.set(ox + x, groundAt(x, z), z);
  P.vy = 0; P.snapCam = true;
  if (facing !== null) { P.facing = facing; player.rotation.y = facing; cam.yaw = facing; }
  village.visible = area === 'village';
  dungeon.visible = area === 'dungeon';
  sky.visible = area === 'village';
  $('mapLabel').textContent = area === 'village' ? '반딧불 마을' : '이끼 동굴';
  if (area === 'dungeon') {
    nodes.filter((n) => n.area === 'dungeon' && !n.alive).forEach(reviveNode);
    while (monsters.filter((m) => m.userData.kind !== 'golem').length < 10) spawnMonster(['slime', 'bat', 'spider'][Math.floor(Math.random() * 3)]);
    if (!monsters.some((m) => m.userData.kind === 'golem')) spawnMonster('golem', Math.random, [0, -26]);
  }
}
function fadeTo(fn) {
  const f = $('fade');
  f.classList.add('on');
  setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 120); }, 600);
}

// ================= 건물 =================
const placed = [];
const allBlueprints = () => [...CATALOG, ...save.custom];
const findBlueprint = (id) => allBlueprints().find((b) => b.id === id);
function addBuildingMesh(rec) {
  const bp = findBlueprint(rec.id);
  if (!bp) return null;
  const mesh = buildMesh(bp);
  mesh.position.set(rec.x, heightAt(rec.x, rec.z), rec.z);
  mesh.rotation.y = rec.rot;
  village.add(mesh);
  const col = { x: rec.x, z: rec.z, r: mesh.userData.radius };
  colliders.village.push(col);
  const lights = [];
  mesh.traverse((o) => { if (o.userData.nightLight) lights.push(o); });
  const b = { rec, mesh, col, bp, lights };
  placed.push(b);
  return b;
}

// ================= 반딧불·별조각 =================
const FIRE_N = 220;
const fireGeo = new THREE.BufferGeometry();
const firePos = new Float32Array(FIRE_N * 3);
const fireSeed = Array.from({ length: FIRE_N }, () => { const a = Math.random() * Math.PI * 2; const d = Math.random() * 58; const x = Math.cos(a) * d; const z = Math.sin(a) * d; return { x, z, y: heightAt(x, z) + 0.6 + Math.random() * 3, p: Math.random() * 10 }; });
fireGeo.setAttribute('position', new THREE.BufferAttribute(firePos, 3));
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,240,150,.8)'); g.addColorStop(1, 'rgba(255,220,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const fireflies = new THREE.Points(fireGeo, new THREE.PointsMaterial({ map: glowTex, color: '#fff38a', size: 0.6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
fireflies.frustumCulled = false;
village.add(fireflies);

const orbs = [];
const orbGeo = new THREE.OctahedronGeometry(0.35, 0);
const orbMat = new THREE.MeshStandardMaterial({ color: '#fff3a0', emissive: '#ffcf33', emissiveIntensity: 2.2 });
function spawnOrbs(n = 10) {
  orbs.forEach((o) => village.remove(o)); orbs.length = 0;
  for (let i = 0, tries = 0; i < n && tries < 500; tries++) {
    const a = Math.random() * Math.PI * 2; const d = 8 + Math.random() * (VILLAGE_R - 12);
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 1 || heightAt(x, z) > 8) continue;
    const o = new THREE.Mesh(orbGeo, orbMat); o.position.set(x, heightAt(x, z) + 1, z); o.userData.base = o.position.y;
    village.add(o); orbs.push(o); i++;
  }
}

// ================= 이펙트 =================
const fx = [];
const partGeo = new THREE.SphereGeometry(0.08, 6, 4);
function burst(pos, color, n = 10, speed = 5) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true });
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(partGeo, m);
    p.position.copy(pos);
    const v = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5 + 0.5, (Math.random() - 0.5) * 2).multiplyScalar(speed * (0.5 + Math.random() * 0.5));
    scene.add(p);
    fx.push({ obj: p, life: 0.6 + Math.random() * 0.3, max: 0.9, vel: v, grav: 14, shared: true });
  }
}
function floatText(pos, text, color = '#ffffff') {
  const s = makeLabel(text, color, 'rgba(0,0,0,0)');
  s.scale.set(2.4, 0.6, 1);
  s.position.copy(pos);
  scene.add(s);
  fx.push({ obj: s, life: 0.9, max: 0.9, vel: new THREE.Vector3(0, 2.2, 0), grav: 0, sprite: true });
}
function ringFx(pos, color, maxR = 4) {
  const r = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.5, 40), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }));
  r.rotation.x = -Math.PI / 2; r.position.copy(pos); r.position.y += 0.1;
  scene.add(r);
  fx.push({ obj: r, life: 0.5, max: 0.5, ring: maxR });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life -= dt;
    const k = Math.max(0, f.life / f.max);
    if (f.vel) { f.vel.y -= f.grav * dt; f.obj.position.addScaledVector(f.vel, dt); }
    if (f.ring) { const s = (1 - k) * f.ring * 2 + 0.2; f.obj.scale.set(s, s, s); }
    if (f.spin) { f.obj.rotation.y -= f.spin * dt; f.mat.opacity = k * 0.9; }
    else if (f.grow) { f.obj.scale.setScalar(1 + (1 - k) * f.grow); f.obj.material.opacity = k; }
    else if (!f.shared) f.obj.material.opacity = f.sprite ? Math.min(1, k * 2) : k;
    else f.obj.scale.setScalar(Math.max(0.05, k));
    if (f.life <= 0) {
      scene.remove(f.obj);
      if (f.spin) f.mat.dispose();
      else if (!f.shared) { f.obj.material.map?.dispose(); f.obj.material.dispose(); if (f.ring || f.grow) f.obj.geometry.dispose(); }
      fx.splice(i, 1);
    }
  }
}
let shake = 0;
let hitStop = 0;
let camLock = false;
let autoRun = false;
const targetMark = makeLabel(isTouch ? '✋' : 'E', '#2a1a00', '#ffd23f');
targetMark.scale.set(1.3, 0.33, 1); targetMark.renderOrder = 12; targetMark.visible = false;
scene.add(targetMark);
// 칼 궤적 (반달 모양)
const slashGeo = new THREE.RingGeometry(1.2, 2.5, 32, 1, -1.2, 2.4);
function slashFx(color = '#ffffff', big = false) {
  const m = new THREE.Mesh(slashGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  const holder = new THREE.Group();
  holder.position.copy(player.position).add(new THREE.Vector3(0, 1.3, 0));
  holder.rotation.y = P.facing + Math.PI / 2;
  holder.add(m);
  if (big) holder.scale.setScalar(1.3);
  scene.add(holder);
  fx.push({ obj: holder, mat: m.material, life: 0.22, max: 0.22, spin: 9 });
}
function sparkFx(pos, color) {
  burst(pos, '#ffffff', 6, 8);
  burst(pos, color, 10, 6);
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff6c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.position.copy(pos); scene.add(s);
  fx.push({ obj: s, life: 0.15, max: 0.15, grow: 3 });
}

// ================= UI 도우미 =================
function setText(id, t) { const el = $(id); if (el.textContent !== String(t)) el.textContent = t; }
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3300);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
}
function banner(title, sub = '') {
  const b = $('banner');
  b.classList.add('hidden'); void b.offsetWidth;
  b.replaceChildren(document.createTextNode(title));
  if (sub) { const s = document.createElement('small'); s.textContent = sub; b.appendChild(s); }
  b.classList.remove('hidden');
  clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), 2600);
}
let lastPop = null;
function addItem(name, qty, quiet = false) {
  save.inventory[name] = (save.inventory[name] ?? 0) + qty;
  if (save.inventory[name] <= 0) delete save.inventory[name];
  if (qty > 0) {
    lastPop = name;
    if (!quiet) floatText(player.position.clone().add(new THREE.Vector3(0, 3.2, 0)), `${ICON[name] ?? '📦'} +${qty}`, '#fff3a0');
    questEvent('gather', name, qty);
  }
  renderHotbar();
  renderQuests();
  if (!$('invPanel').classList.contains('hidden')) renderInventory();
}
const has = (name, qty) => (save.inventory[name] ?? 0) >= qty;
const canAfford = (cost) => cost.every((c) => has(c.item, c.qty));
const timeName = (c) => (c < 0.2 ? '아침' : c < 0.55 ? '낮' : c < 0.72 ? '저녁' : '밤');

function updateHud() {
  setText('hLv', save.level);
  setText('hDay', `${save.day}일차`);
  setText('hTime', timeName(save.clock));
  setText('hTimeIcon', save.clock < 0.72 ? (save.clock > 0.55 ? '🌇' : '☀️') : '🌙');
  setText('hHp', `${Math.round(save.hp)}/${save.maxHp}`);
  setText('hEn', Math.round(save.energy));
  setText('hCoins', save.coins);
  $('mHp').style.width = `${(save.hp / save.maxHp) * 100}%`;
  $('mEn').style.width = `${save.energy}%`;
  $('mXp').style.width = `${Math.min(1, save.xp / xpNeed()) * 100}%`;
}

function useItem(name) {
  const e = EDIBLE[name];
  if (!e || !has(name, 1)) return;
  addItem(name, -1);
  save.energy = Math.min(100, save.energy + e.en); save.hp = Math.min(save.maxHp, save.hp + e.hp);
  sfx.pickup();
  floatText(player.position.clone().add(new THREE.Vector3(0, 3, 0)), `❤️+${e.hp} ⚡+${e.en}`, '#9be89a');
  toast(name === '회복 물약' ? '🧪 물약을 마셨어요!' : `${ICON[name]} ${name}을(를) 구워 먹었어요!`);
}

function renderHotbar() {
  const hb = $('hotbar');
  hb.replaceChildren();
  const entries = Object.entries(save.inventory).filter(([, q]) => q > 0);
  const slots = isTouch ? 6 : 8;
  for (let i = 0; i < slots; i++) {
    const [name, qty] = entries[i] ?? [];
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'slot';
    if (name) {
      b.append(document.createTextNode(ICON[name] ?? '📦'));
      const c = document.createElement('span'); c.className = 'cnt'; c.textContent = qty; b.appendChild(c);
      const n = document.createElement('span'); n.className = 'nm'; n.textContent = EDIBLE[name] ? `${name} (눌러서 먹기)` : name; b.appendChild(n);
      b.title = name;
      if (EDIBLE[name]) { b.classList.add('usable'); b.addEventListener('click', () => useItem(name)); }
      if (name === lastPop) b.classList.add('pop');
    }
    hb.appendChild(b);
  }
  lastPop = null;
}

function renderInventory() {
  const grid = $('invGrid');
  grid.replaceChildren();
  const entries = Object.entries(save.inventory).filter(([, q]) => q > 0);
  if (!entries.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = '비어 있어요. 나무를 베거나 낚시해 봐요!'; grid.appendChild(p); }
  for (const [name, qty] of entries) {
    const d = document.createElement('div'); d.className = 'inv-cell';
    const e = document.createElement('span'); e.className = 'e'; e.textContent = ICON[name] ?? '📦';
    const b = document.createElement('b'); b.textContent = `× ${qty}`;
    d.append(e, document.createTextNode(name), b);
    if (EDIBLE[name]) { d.classList.add('usable'); d.addEventListener('click', () => { useItem(name); renderInventory(); }); }
    grid.appendChild(d);
  }
  const ti = $('toolInfo'); ti.replaceChildren();
  const axeN = ['낡은 도끼', '철 도끼', '황금 도끼'][save.tools.axe];
  const swN = ['나무 검', '강철 검', '반딧불 검'][save.tools.sword];
  for (const t of [`🪓 ${axeN} (채집 ×${1 + save.tools.axe})`, `🗡️ ${swN} (공격력 ${1 + save.tools.sword})`]) { const s = document.createElement('span'); s.textContent = t; ti.appendChild(s); }
}

const PANELS = ['invPanel', 'buildPanel', 'shopPanel'];
function togglePanel(id, show) {
  const el = $(id);
  const on = show ?? el.classList.contains('hidden');
  PANELS.forEach((p) => $(p).classList.add('hidden'));
  if (on) {
    el.classList.remove('hidden');
    if (id === 'buildPanel') renderBuildList();
    if (id === 'invPanel') renderInventory();
    if (id === 'shopPanel') renderShop();
  }
}
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));

// ================= 레벨·퀘스트 =================
const xpNeed = () => 20 + (save.level - 1) * 25;
function gainXp(n, pos = null) {
  if (n <= 0) return;
  save.xp += n;
  if (pos) floatText(pos, `+${n} XP`, '#9fd8ff');
  let leveled = false;
  while (save.xp >= xpNeed()) {
    save.xp -= xpNeed();
    save.level += 1;
    save.maxHp += 10; save.hp = save.maxHp; save.energy = 100;
    leveled = true;
  }
  if (leveled) {
    sfx.levelUp();
    banner(`레벨 업! Lv.${save.level}`, '최대 체력 +10 · 체력·기운 회복');
    burst(player.position.clone().add(new THREE.Vector3(0, 1.5, 0)), '#ffe68a', 24, 7);
    ringFx(player.position.clone(), '#ffe68a', 5);
    checkQuestDone();
  }
}

function currentQuest() { return QUESTS[save.quest.idx] ?? null; }
function questProgress(q) {
  if (q.type === 'level') return save.level;
  if (q.type === 'build' && placed.some((b) => b.rec.id === q.target)) return q.need;
  if (q.type === 'buildCustom' && placed.some((b) => b.rec.id.startsWith('custom'))) return q.need;
  if (q.type === 'buy' && (save.tools.axe || save.tools.sword)) return q.need;
  if (q.type === 'friends') return Object.values(save.npcs).filter((n) => n.friendship >= 4).length;
  return save.quest.prog;
}
function questEvent(type, target = null, qty = 1) {
  const q = currentQuest();
  if (!q) return;
  if (q.type === type && (q.target == null || q.target === target)) save.quest.prog += qty;
  checkQuestDone();
}
let questLock = false;
function checkQuestDone() {
  const q = currentQuest();
  if (q && !questLock && questProgress(q) >= q.need) {
    questLock = true;
    const r = q.reward;
    save.coins += r.coins ?? 0;
    for (const [k, v] of Object.entries(r.items ?? {})) addItem(k, v, true);
    sfx.quest();
    banner('퀘스트 완료!', `${q.title} · ✨+${r.coins ?? 0}${r.xp ? ` · ⭐+${r.xp}` : ''}`);
    save.quest.idx += 1; save.quest.prog = 0;
    questLock = false;
    if (r.xp) setTimeout(() => gainXp(r.xp), 900);
    const next = currentQuest();
    if (next) setTimeout(() => toast(`📜 새 퀘스트: ${next.title}`), 2700);
    else setTimeout(() => banner('모든 퀘스트 완료! 🎉', '이제 마을을 마음껏 꾸며 봐요'), 2700);
    persist();
    setTimeout(checkQuestDone, 1500); // 이미 조건을 채운 다음 퀘스트(예: 레벨)
  }
  renderQuests();
}
function renderQuests() {
  const q = currentQuest();
  const main = $('qMain');
  main.replaceChildren();
  if (q) {
    const t = document.createElement('b'); t.textContent = `${save.quest.idx + 1}. ${q.title}`;
    const d = document.createElement('div'); d.className = 'q-desc'; d.textContent = `${q.desc} (${Math.min(questProgress(q), q.need)}/${q.need})`;
    const bar = document.createElement('div'); bar.className = 'q-prog'; const fill = document.createElement('div'); fill.style.width = `${Math.min(1, questProgress(q) / q.need) * 100}%`; bar.appendChild(fill);
    main.append(t, d, bar);
  } else {
    const t = document.createElement('b'); t.textContent = '자유 모드 🌙'; main.appendChild(t);
  }
  const side = $('qSide'); side.replaceChildren();
  for (const n of npcs) {
    const sq = save.npcs[n.id].quest;
    if (!sq) continue;
    const d = document.createElement('div');
    d.textContent = `${n.emoji} ${ICON[sq.item] ?? ''}${sq.item} ${Math.min(save.inventory[sq.item] ?? 0, sq.qty)}/${sq.qty} → ✨${sq.reward_coins}`;
    side.appendChild(d);
  }
  npcs.forEach((n) => {
    const mem = save.npcs[n.id];
    n.mark.visible = Boolean(mem.quest && has(mem.quest.item, mem.quest.qty)) || mem.history.length === 0 || (q?.type === 'buy' && n.id === 'toto');
  });
}

// ================= 입력 (PC) =================
const keys = new Set();
const typing = () => ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
const joy = { x: 0, y: 0 };
let dialogNpc = null;
let ghost = null;
window.addEventListener('keydown', (e) => {
  sfx.unlock();
  if (typing()) { if (e.key === 'Escape') document.activeElement.blur(); return; }
  if ($('settings').open || $('loginDlg').open) return;
  const k = e.key.toLowerCase();
  if (!$('help').classList.contains('hidden')) { if (['enter', ' ', 'escape', 'h'].includes(k)) { e.preventDefault(); closeHelp(); } return; }
  keys.add(k);
  if (dialogNpc && ['1', '2', '3'].includes(k)) { $('dChoices').children[Number(k) - 1]?.click(); return; }
  if (dialogNpc && k === 'escape') { closeDialog(); return; }
  if (e.repeat) return;
  if (k === 'e') interact();
  else if (k === ' ') { e.preventDefault(); jump(); }
  else if (k === 'f') attack();
  else if (k === 'b') togglePanel('buildPanel');
  else if (k === 'i' || k === 'tab') { e.preventDefault(); togglePanel('invPanel'); }
  else if (k === 'z') trySleep();
  else if (k === 'c') toggleCamLock();
  else if (k === 'h') $('help').classList.remove('hidden');
  else if ((k === 'r' || k === 'q') && ghost) rotateGhost(k === 'q' ? -1 : 1);
  else if (k === 'enter' && ghost) placeGhost();
  else if (k === 'escape') { if (ghost) cancelGhost(); else PANELS.forEach((p) => $(p).classList.add('hidden')); }
  else if (/^[1-8]$/.test(k)) $('hotbar').children[Number(k) - 1]?.click();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

// 카메라: 마우스 드래그/한 손가락 드래그, 휠/두 손가락 핀치
const pointers = new Map();
let pinch0 = 0;
canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, t: performance.now() });
  canvas.setPointerCapture(e.pointerId);
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x; const dy = e.clientY - p.y;
  p.moved += Math.abs(dx) + Math.abs(dy);
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch0) cam.dist = Math.min(26, Math.max(5, cam.dist * (pinch0 / d)));
    pinch0 = d;
    return;
  }
  if (document.pointerLockElement === canvas) return;
  const sens = e.pointerType === 'touch' ? 0.008 : 0.0065;
  cam.yaw -= dx * sens;
  cam.pitch = Math.min(1.2, Math.max(0.05, cam.pitch + dy * sens * 0.6));
});
function endPointer(e) {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch0 = 0;
  if (!p || p.moved > 10 || performance.now() - p.t > 350) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  // 탭/클릭: 짓기 중이면 짓기, 아니면 공격·채집
  if (ghost) placeGhost(); else if (e.pointerType === 'mouse') attack();
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); pinch0 = 0; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
function setCamLock(on) {
  camLock = on;
  $('camBtn').classList.toggle('on', on); $('tCam').classList.toggle('on', on);
  $('camBadge').classList.toggle('hidden', !on);
  $('crosshair').classList.toggle('hidden', !on || isTouch);
  $('camBadge').textContent = isTouch ? '🔒 화면 고정' : '🔒 화면 고정 (C로 풀기)';
}
function toggleCamLock() {
  if (isTouch) { setCamLock(!camLock); return; }
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  else { try { const r = canvas.requestPointerLock(); if (r?.catch) r.catch(() => setCamLock(true)); } catch { setCamLock(true); } setCamLock(true); }
}
document.addEventListener('pointerlockchange', () => setCamLock(document.pointerLockElement === canvas));
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  cam.yaw -= e.movementX * 0.0035;
  cam.pitch = Math.min(1.2, Math.max(0.05, cam.pitch + e.movementY * 0.0025));
});
function setAutoRun(on) { autoRun = on; $('runBtn').classList.toggle('on', on); $('tRun').classList.toggle('on', on); }
$('runBtn').addEventListener('click', () => setAutoRun(!autoRun));
$('camBtn').addEventListener('click', toggleCamLock);
$('tRun').addEventListener('pointerdown', (e) => { e.preventDefault(); setAutoRun(!autoRun); });
$('tCam').addEventListener('pointerdown', (e) => { e.preventDefault(); toggleCamLock(); });
canvas.addEventListener('wheel', (e) => { cam.dist = Math.min(26, Math.max(5, cam.dist + e.deltaY * 0.01)); }, { passive: true });

// ================= 입력 (폰) =================
if (isTouch) {
  document.body.classList.add('is-touch');
  $('touchUI').classList.remove('hidden');
  $('help').querySelector('.help-grid').classList.add('hidden');
  $('prompt').querySelector('kbd').textContent = '✋';
  $('buildHint').querySelector('span').textContent = '↻로 돌리고, 걸어서 옮긴 뒤 "여기에 짓기"';
  const base = $('joy'); const knob = $('knob');
  let jid = null;
  const setJoy = (e) => {
    const r = base.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    joy.x = x; joy.y = y;
    knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`;
  };
  base.addEventListener('pointerdown', (e) => { sfx.unlock(); jid = e.pointerId; base.setPointerCapture(jid); setJoy(e); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === jid) setJoy(e); });
  const end = (e) => { if (e.pointerId !== jid) return; jid = null; joy.x = 0; joy.y = 0; knob.style.transform = ''; };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
  const hold = { attack: false };
  $('tJump').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); jump(); });
  $('tAttack').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); hold.attack = true; attack(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('tAttack').addEventListener(ev, () => { hold.attack = false; });
  $('tInteract').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); interact(); });
  setInterval(() => { if (hold.attack) attack(); }, 120); // 꾹 누르면 연속 공격
}

$('buildBtn').addEventListener('click', () => togglePanel('buildPanel'));
$('invBtn').addEventListener('click', () => togglePanel('invPanel'));
$('sleepBtn').addEventListener('click', () => trySleep());
$('helpBtn').addEventListener('click', () => $('help').classList.remove('hidden'));
function closeHelp() { $('help').classList.add('hidden'); store.set(HELP_KEY, '1'); sfx.unlock(); }
$('helpClose').addEventListener('click', closeHelp);
$('muteBtn').addEventListener('click', () => { sfx.setMuted(!sfx.muted); $('muteBtn').textContent = sfx.muted ? '🔇' : '🔊'; });
$('muteBtn').textContent = sfx.muted ? '🔇' : '🔊';

// ================= 충돌·이동 =================
function resolveCollisions(pos) {
  const ox = P.area === 'dungeon' ? DUNGEON_X : 0;
  let x = pos.x - ox; let z = pos.z;
  for (const c of colliders[P.area]) {
    if (c.ref && !c.ref.alive) continue;
    const dx = x - c.x; const dz = z - c.z; const d = Math.hypot(dx, dz); const min = c.r + 0.45;
    if (d < min && d > 0.0001) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
  }
  if (P.area === 'village') {
    const d = Math.hypot(x, z);
    if (d > VILLAGE_R - 2) { x *= (VILLAGE_R - 2) / d; z *= (VILLAGE_R - 2) / d; }
  } else {
    x = Math.max(-DUN_HALF, Math.min(DUN_HALF, x)); z = Math.max(-DUN_HALF, Math.min(DUN_HALF, z));
  }
  pos.x = x + ox; pos.z = z;
}

function jump() {
  if (dialogNpc || !P.onGround) return;
  P.vy = 11; P.onGround = false;
  sfx.jump();
}

// ================= 상호작용 =================
function nearestInteractable() {
  const { x, z } = lp();
  let best = null; let bestD = Infinity;
  const consider = (d, obj) => { if (d < bestD) { bestD = d; best = obj; } };
  if (P.area === 'village') {
    for (const n of npcs) { const d = Math.hypot(n.pos[0] - x, n.pos[1] - z); if (d < 5) consider(d - 1.2, { kind: 'npc', npc: n, label: `${n.name}와 대화` }); }
    const dp = Math.hypot(x - POND.x, z - POND.z) - POND.r;
    if (dp < 3.5) consider(dp + 0.5, { kind: 'fish', label: '🎣 낚시하기' });
    const dc = Math.hypot(x - CAVE.x, z - CAVE.z);
    if (dc < 8) consider(dc - 2, { kind: 'cave', label: '🕳️ 동굴로 들어가기' });
    for (const b of placed) {
      if (!b.bp.sleep) continue;
      const d = Math.hypot(b.rec.x - x, b.rec.z - z) - b.col.r;
      if (d < 2.6) consider(d + 0.3, { kind: 'bed', label: `🌙 ${b.bp.name}에서 자기` });
    }
  } else {
    const de = Math.hypot(x - EXIT.x, z - EXIT.z);
    if (de < 5.5) consider(de, { kind: 'exit', label: '↩ 마을로 돌아가기' });
  }
  for (const n of nodes) {
    if (!n.alive || n.area !== P.area) continue;
    const d = Math.hypot(n.x - x, n.z - z) - n.col.r;
    if (d < 2.6) consider(d, { kind: 'node', node: n, label: n.type === 'tree' ? '🪓 나무 베기' : n.type === 'rock' ? '⛏️ 돌 캐기' : '💎 수정 캐기' });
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
  else if (t.kind === 'cave') fadeTo(() => { teleport('dungeon', EXIT.x, EXIT.z - 3, Math.PI); toast('어둡고 축축한 이끼 동굴이에요. 조심해요!'); questEvent('enter', 'dungeon'); });
  else if (t.kind === 'exit') fadeTo(() => { teleport('village', CAVE.x, CAVE.z + 7, 0); toast('마을로 돌아왔어요.'); });
  else if (t.kind === 'bed') sleep();
  else if (t.kind === 'node') hitNode(t.node);
}
function faceTowards(x, z) { const p = lp(); P.facing = Math.atan2(x - p.x, z - p.z); }

function hitNode(n) {
  if (P.attackCd > 0 || !n.alive) return;
  if (save.energy < 2) { toast('⚡ 기운이 없어요. 물고기를 먹거나 Z(🌙)로 잠을 자요.'); return; }
  P.attackCd = 0.5;
  P.work = n;
  faceTowards(n.x, n.z);
  player.userData.swing = 1;
  save.energy = Math.max(0, save.energy - 1.5);
  const power = 1 + save.tools.axe;
  n.hp -= power; n.shake = 0.3;
  const hitPos = new THREE.Vector3(n.x + (n.area === 'dungeon' ? DUNGEON_X : 0), n.y + 1.2, n.z);
  if (n.type === 'tree') { sfx.chop(); burst(hitPos, '#8b5a2b', 6, 3); burst(hitPos.clone().add(new THREE.Vector3(0, 2, 0)), '#5aad55', 6, 2); }
  else if (n.type === 'rock') { sfx.mine(); burst(hitPos, '#bbbbbb', 8, 4); }
  else { sfx.crystal(); burst(hitPos, '#8fd8ff', 10, 4); }
  sparkFx(hitPos, n.type === 'tree' ? '#ffcf7a' : n.type === 'rock' ? '#ffffff' : '#8fd8ff');
  shake = 0.1;
  if (n.hp > 0) return;
  P.work = null;
  n.alive = false; n.mesh.visible = false;
  n.respawn = n.type === 'tree' ? 50 : n.type === 'rock' ? 70 : Infinity;
  if (n.type === 'tree') {
    addItem('나무', 2 + Math.floor(Math.random() * 2));
    if (Math.random() < 0.18) addItem('고대 목재', 1);
  }
  if (n.type === 'rock') addItem('돌', 2 + Math.floor(Math.random() * 2));
  if (n.type === 'crystal') addItem('빛나는 수정', 1);
  sfx.pickup();
  gainXp(n.type === 'crystal' ? 5 : 2);
}
function reviveNode(n) { n.alive = true; n.hp = n.maxHp; n.mesh.visible = true; }

function fish() {
  if (save.energy < 3) { toast('⚡ 기운이 없어요. Z(🌙)로 잠을 자요.'); return; }
  P.busy = true;
  faceTowards(POND.x, POND.z);
  save.energy -= 3;
  sfx.splash();
  toast('🎣 찌를 던졌어요... 두근두근');
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat('#ff4d4d'));
  const p = lp(); const dir = new THREE.Vector2(POND.x - p.x, POND.z - p.z).normalize();
  const bx = p.x + dir.x * 3; const bz = p.z + dir.y * 3;
  const wy = heightAt(POND.x, POND.z) + 0.1;
  bob.position.set(bx, wy, bz); village.add(bob);
  let t = 0;
  const iv = setInterval(() => { t += 0.05; bob.position.y = wy + Math.sin(t * 8) * 0.05 - (t > 1.3 ? 0.2 : 0); }, 50);
  setTimeout(() => {
    clearInterval(iv); village.remove(bob);
    const r = Math.random();
    const catchName = r < 0.45 ? '은빛 송어' : r < 0.75 ? '무지개 붕어' : r < 0.9 ? '달빛 메기' : '낡은 장화';
    addItem(catchName, 1);
    sfx.splash(); sfx.pickup();
    toast(catchName === '낡은 장화' ? '...낡은 장화가 올라왔어요 😅' : `${ICON[catchName]} ${catchName}을(를) 낚았어요!`);
    if (catchName !== '낡은 장화') questEvent('fish');
    gainXp(4);
    P.busy = false;
  }, 1700);
}

function trySleep() {
  if (dialogNpc) return;
  if (P.area !== 'village') { toast('동굴에선 잘 수 없어요. 마을로 돌아가요.'); return; }
  const hasBed = placed.some((b) => b.bp.sleep);
  if (save.clock < 0.6 && !hasBed) { toast('🌙 아직 밝아요. 저녁부터 잘 수 있어요 (오두막을 지으면 언제든!)'); return; }
  sleep();
}
function sleep() {
  sfx.sleep();
  fadeTo(() => {
    save.day += 1; save.clock = 0.04; save.hp = save.maxHp; save.energy = 100;
    spawnOrbs();
    banner(`☀️ ${save.day}일차 아침`, '체력·기운 회복! 마을에 별조각 ✨이 떨어졌어요');
    persist();
  });
}

// ================= 전투 =================
function attack() {
  if (P.attackCd > 0 || P.busy || dialogNpc) return;
  if (currentTarget?.kind === 'node') { hitNode(currentTarget.node); return; }
  P.attackCd = 0.42;
  P.work = null;
  player.userData.swing = 1;
  sfx.swing();
  if (P.area !== 'dungeon') { slashFx(['#ffffff', '#cfe6ff', '#ffe68a'][Math.min(2, save.tools.sword)]); return; }
  let closest = null; let cd = 4;
  for (const m of monsters) {
    const d = Math.hypot(m.position.x + DUNGEON_X - player.position.x, m.position.z - player.position.z) - m.userData.radius * 0.5;
    if (d < cd) { cd = d; closest = m; }
  }
  if (closest) P.facing = Math.atan2(closest.position.x + DUNGEON_X - player.position.x, closest.position.z - player.position.z);
  const fwd = new THREE.Vector3(Math.sin(P.facing), 0, Math.cos(P.facing));
  const dmg = 1 + save.tools.sword;
  slashFx(['#ffffff', '#cfe6ff', '#7fe0ff'][Math.min(2, save.tools.sword)], save.tools.sword >= 2);
  for (const m of [...monsters]) {
    const to = new THREE.Vector3(m.position.x + DUNGEON_X - player.position.x, 0, m.position.z - player.position.z);
    const d = to.length();
    if (d > 2.6 + m.userData.radius * 0.6) continue;
    if (d > 0.01 && to.normalize().dot(fwd) < 0.1) continue;
    const u = m.userData;
    u.hp -= dmg; u.flash = 0.18;
    u.bar.visible = true; u.bar.scale.x = Math.max(0.001, u.hp / u.maxHp) * (u.kind === 'golem' ? 2.4 : 1);
    u.kb.copy(fwd).multiplyScalar(u.kind === 'golem' ? 2 : 9);
    if (u.state === 'windup' && u.kind !== 'golem') { u.state = 'stun'; u.timer = 0.4; m.scale.setScalar(1); }
    const hp = new THREE.Vector3(m.position.x + DUNGEON_X, (u.kind === 'bat' ? m.position.y : 1.2), m.position.z);
    floatText(hp.clone().add(new THREE.Vector3(0, 1.4, 0)), `-${dmg}`, '#ff8a7a');
    burst(hp, u.kind === 'slime' ? '#59d98a' : u.kind === 'golem' ? '#9a948a' : '#5a4060', 8, 5);
    sparkFx(hp, '#ffe68a');
    m.scale.set(1.25, 0.8, 1.25); u.squash = 0.15;
    sfx.hit(); shake = 0.22; hitStop = 0.07;
    if (u.hp <= 0) killMonster(m);
  }
}

const LOOT = {
  slime: () => { addItem('이끼', 1 + Math.floor(Math.random() * 2), true); save.coins += 2; return 2; },
  bat: () => { save.coins += 3; return 3; },
  spider: () => { addItem('고대 목재', 1, true); save.coins += 6; return 6; },
  golem: () => { addItem('빛나는 수정', 3, true); addItem('돌', 6, true); addItem('고대 목재', 2, true); save.coins += 40; return 40; },
};
const XP = { slime: 6, bat: 5, spider: 12, golem: 80 };
const MON_NAME = { slime: '슬라임', bat: '동굴박쥐', spider: '돌거미', golem: '이끼 골렘' };
function killMonster(m) {
  const u = m.userData;
  const pos = new THREE.Vector3(m.position.x + DUNGEON_X, 1, m.position.z);
  dungeon.remove(m);
  monsters.splice(monsters.indexOf(m), 1);
  const coins = LOOT[u.kind]();
  sfx.kill(); sfx.coin();
  burst(pos, '#ffe68a', u.kind === 'golem' ? 40 : 14, 6);
  floatText(pos.clone().add(new THREE.Vector3(0, 1.8, 0)), `✨+${coins}`, '#ffe68a');
  gainXp(XP[u.kind], pos.clone().add(new THREE.Vector3(0, 2.6, 0)));
  questEvent('kill', u.kind);
  if (u.kind === 'golem') banner('보스 처치! 🏆', '이끼 골렘을 물리쳤어요');
  else toast(`${MON_NAME[u.kind]}을(를) 물리쳤어요!`);
  if (u.kind !== 'golem') setTimeout(() => { if (monsters.length < 12) spawnMonster(u.kind); }, 25000);
}

function hurt(dmg, from) {
  if (P.hurtCd > 0 || save.hp <= 0) return;
  P.hurtCd = 0.6;
  save.hp = Math.max(0, save.hp - dmg);
  sfx.hurt(); shake = 0.3;
  floatText(player.position.clone().add(new THREE.Vector3(0, 3.2, 0)), `-${dmg}`, '#ff5a5a');
  if (from) { const away = player.position.clone().sub(from).setY(0).normalize(); player.position.addScaledVector(away, 1.2); P.vy = 5; P.onGround = false; }
  canvas.style.filter = 'saturate(2) hue-rotate(-25deg) brightness(1.2)';
  setTimeout(() => { canvas.style.filter = ''; }, 120);
  if (navigator.vibrate) try { navigator.vibrate(60); } catch { /* 무시 */ }
  if (save.hp <= 0) {
    const lost = Math.floor(save.coins * 0.15);
    fadeTo(() => {
      save.coins -= lost; save.hp = Math.round(save.maxHp * 0.6); save.energy = Math.max(save.energy, 40);
      save.day += 1; save.clock = 0.05;
      teleport('village', 0, 7, Math.PI);
      banner('정신을 잃었어요...', `이웃들이 마을로 데려다줬어요 · ✨-${lost}`);
      persist();
    });
  }
}

// ================= 대화 =================
let dialogBusy = false;
let typeTimer = null;
function hearts(f) { const h = Math.min(5, Math.ceil(f / 2)); return '♥'.repeat(h) + '♡'.repeat(5 - h); }
function playerSummary() {
  return { day: save.day, time: timeName(save.clock), level: save.level, coins: save.coins, inventory: save.inventory, buildings: placed.map((b) => b.bp.name) };
}
function openDialog(npc) {
  dialogNpc = npc;
  PANELS.forEach((p) => $(p).classList.add('hidden'));
  faceTowards(npc.pos[0], npc.pos[1]);
  npc.mesh.rotation.y = Math.atan2(player.position.x - npc.mesh.position.x, player.position.z - npc.mesh.position.z);
  $('dialog').classList.remove('hidden');
  document.body.classList.add('talking');
  $('dForm').classList.add('hidden');
  setText('dPortrait', npc.emoji);
  setText('dName', npc.name);
  setText('dHearts', hearts(save.npcs[npc.id].friendship));
  $('dShopBtn').classList.toggle('hidden', npc.id !== 'toto');
  questEvent('talk', npc.id);
  const mem = save.npcs[npc.id];
  const first = mem.history.length === 0;
  let opener = first ? '(처음 이사 온 플레이어가 다가와 인사한다)' : '(플레이어가 다가와 말을 건다)';
  if (mem.quest && has(mem.quest.item, mem.quest.qty)) opener = `(플레이어가 부탁한 ${mem.quest.item} ${mem.quest.qty}개를 가져왔다)`;
  say(opener, true);
}
function closeDialog() {
  if (!dialogNpc) return;
  dialogNpc.mesh.rotation.y = dialogNpc.baseRot;
  dialogNpc = null;
  clearInterval(typeTimer);
  $('dialog').classList.add('hidden');
  document.body.classList.remove('talking');
  $('dInput').blur();
  persist();
}
$('dClose').addEventListener('click', closeDialog);
$('dTypeBtn').addEventListener('click', () => { $('dForm').classList.toggle('hidden'); if (!$('dForm').classList.contains('hidden')) $('dInput').focus(); });
$('dShopBtn').addEventListener('click', () => { closeDialog(); togglePanel('shopPanel', true); });
$('dForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('dInput').value.trim();
  if (!v) return;
  $('dInput').value = '';
  $('dInput').blur();
  say(v);
});
$('dGiftBtn').addEventListener('click', () => {
  if (!dialogNpc || dialogBusy) return;
  const order = ['달빛 메기', '무지개 붕어', '빛나는 수정', '은빛 송어', '고대 목재', '이끼', '돌', '나무'];
  const item = order.find((i) => has(i, 1));
  if (!item) { toast('선물할 물건이 없어요.'); return; }
  addItem(item, -1);
  const mem = save.npcs[dialogNpc.id];
  mem.friendship = Math.min(10, mem.friendship + (item === '나무' || item === '돌' ? 1 : 2));
  setText('dHearts', hearts(mem.friendship));
  floatText(dialogNpc.mesh.position.clone().add(new THREE.Vector3(0, 3.6, 0)), '♥', '#ff8aa0');
  sfx.pickup();
  checkQuestDone();
  say(`(플레이어가 ${item}을(를) 선물로 준다)`);
});

function typeLine(text) {
  const line = $('dLine');
  clearInterval(typeTimer);
  line.textContent = '';
  let i = 0;
  const chars = [...text];
  typeTimer = setInterval(() => {
    i += 1; line.textContent = chars.slice(0, i).join('');
    if (i % 3 === 0) sfx.talk();
    if (i >= chars.length) clearInterval(typeTimer);
  }, 28);
}

async function say(message, silent = false) {
  if (!dialogNpc || dialogBusy) return;
  const npc = dialogNpc;
  const mem = save.npcs[npc.id];
  dialogBusy = true;
  const line = $('dLine');
  clearInterval(typeTimer);
  line.textContent = '💭 ...';
  line.classList.add('thinking');
  $('dChoices').replaceChildren();
  renderDQuest(npc);
  try {
    const res = await npcTalk({
      apiKey, model,
      npc: { name: npc.name, kind: npc.kind, persona: npc.persona, friendship: mem.friendship, history: mem.history, quest: mem.quest },
      player: playerSummary(), message,
    });
    if (dialogNpc !== npc) return;
    const text = String(res.line ?? '').slice(0, 200) || '...';
    line.classList.remove('thinking');
    typeLine(text);
    if (!silent) mem.history.push(`플레이어: ${message.slice(0, 120)}`);
    mem.history.push(`${npc.name}: ${text}`);
    mem.history = mem.history.slice(-12);
    const delta = Math.max(-1, Math.min(2, Math.round(Number(res.friendship_delta) || 0)));
    if (delta) {
      mem.friendship = Math.max(0, Math.min(10, mem.friendship + delta));
      setText('dHearts', hearts(mem.friendship));
      if (delta > 0) floatText(npc.mesh.position.clone().add(new THREE.Vector3(0, 3.6, 0)), '♥', '#ff8aa0');
    }
    if (res.complete_quest && mem.quest && has(mem.quest.item, mem.quest.qty)) {
      addItem(mem.quest.item, -mem.quest.qty);
      save.coins += mem.quest.reward_coins;
      sfx.quest(); sfx.coin();
      toast(`부탁 완료! ✨+${mem.quest.reward_coins}`);
      mem.friendship = Math.min(10, mem.friendship + 1);
      setText('dHearts', hearts(mem.friendship));
      gainXp(15);
      mem.quest = null;
    } else if (res.quest?.active && !mem.quest && GIFTABLE.includes(res.quest.item)) {
      mem.quest = {
        description: String(res.quest.description ?? '').slice(0, 80),
        item: res.quest.item,
        qty: Math.max(1, Math.min(6, Math.round(res.quest.qty) || 1)),
        reward_coins: Math.max(5, Math.min(40, Math.round(res.quest.reward_coins) || 10)),
      };
      toast('📜 이웃의 부탁을 받았어요!');
    }
    const gq = Math.round(res.gift?.qty) || 0;
    if (gq > 0 && GIFTABLE.includes(res.gift.item)) { addItem(res.gift.item, Math.min(2, gq)); toast(`🎁 ${res.gift.item}을(를) 선물받았어요!`); }
    renderDQuest(npc);
    checkQuestDone();
    let choices = (Array.isArray(res.choices) ? res.choices : []).map((c) => String(c).slice(0, 30)).filter(Boolean);
    if (mem.quest && has(mem.quest.item, mem.quest.qty) && !choices.some((c) => c.includes('가져'))) choices.unshift(`${mem.quest.item} 가져왔어요!`);
    if (!choices.some((c) => /또 올게|안녕|갈게|다음에/.test(c))) choices.push('또 올게요!');
    choices = choices.slice(0, 3);
    choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      const k = document.createElement('kbd'); k.textContent = i + 1;
      b.append(k, document.createTextNode(c));
      const bye = /또 올게|안녕|갈게|다음에/.test(c);
      b.addEventListener('click', () => {
        if (bye) { sfx.talk(); closeDialog(); return; }
        say(c);
      });
      $('dChoices').appendChild(b);
    });
    persist();
  } catch (err) {
    console.error(err);
    line.classList.remove('thinking');
    line.textContent = `⚠️ ${err instanceof GameAIError ? err.message : '문제가 생겼어요. 다시 말을 걸어 주세요.'}`;
  } finally {
    dialogBusy = false;
  }
}
function renderDQuest(npc) {
  const q = save.npcs[npc.id].quest;
  const el = $('dQuest');
  if (!q) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.textContent = `📜 부탁: ${ICON[q.item] ?? ''} ${q.item} ${Math.min(save.inventory[q.item] ?? 0, q.qty)}/${q.qty}개 → 보상 ✨${q.reward_coins}`;
}

// ================= 상점 =================
const SHOP = [
  { name: '철 도끼', desc: '나무·돌을 두 배 빨리', price: 25, ok: () => save.tools.axe === 0, buy: () => { save.tools.axe = 1; } },
  { name: '황금 도끼', desc: '세 배 빨리', price: 70, ok: () => save.tools.axe === 1, buy: () => { save.tools.axe = 2; } },
  { name: '강철 검', desc: '공격력 2', price: 30, ok: () => save.tools.sword === 0, buy: () => { save.tools.sword = 1; } },
  { name: '반딧불 검', desc: '공격력 3, 빛나는 칼날', price: 90, ok: () => save.tools.sword === 1, buy: () => { save.tools.sword = 2; } },
  { name: '회복 물약', desc: '체력 +60', price: 12, ok: () => true, buy: () => addItem('회복 물약', 1, true) },
];
function renderShop() {
  const bl = $('buyList'); bl.replaceChildren();
  for (const it of SHOP.filter((s) => s.ok())) {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'shop-item';
    const l = document.createElement('span'); l.textContent = it.name; const m = document.createElement('span'); m.className = 'meta'; m.textContent = it.desc; l.appendChild(m);
    const p = document.createElement('span'); p.className = 'price'; p.textContent = `✨ ${it.price}`;
    b.append(l, p);
    b.disabled = save.coins < it.price;
    b.addEventListener('click', () => {
      if (save.coins < it.price) return;
      save.coins -= it.price; it.buy(); sfx.coin();
      setToolLook(player, toolLevel());
      toast(`🛒 ${it.name}을(를) 샀어요!`);
      questEvent('buy');
      renderShop(); persist();
    });
    li.appendChild(b); bl.appendChild(li);
  }
  const sl = $('sellList'); sl.replaceChildren();
  const sellable = Object.entries(save.inventory).filter(([n, q]) => q > 0 && SELL[n]);
  if (!sellable.length) { const li = document.createElement('li'); li.className = 'hint'; li.textContent = '팔 물건이 없어요. 물고기·수정·이끼를 가져와요!'; sl.appendChild(li); }
  for (const [name, qty] of sellable) {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'shop-item';
    const l = document.createElement('span'); l.textContent = `${ICON[name] ?? ''} ${name} × ${qty}`;
    const p = document.createElement('span'); p.className = 'price'; p.textContent = `전부 ✨${SELL[name] * qty}`;
    b.append(l, p);
    b.addEventListener('click', () => { addItem(name, -qty); save.coins += SELL[name] * qty; sfx.coin(); toast(`✨ +${SELL[name] * qty}`); renderShop(); persist(); });
    li.appendChild(b); sl.appendChild(li);
  }
}

// ================= 짓기 =================
function renderBuildList() {
  const ul = $('buildList');
  ul.replaceChildren();
  for (const bp of allBlueprints()) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `build-item${bp.id.startsWith('custom') ? ' custom' : ''}`;
    const left = document.createElement('span');
    left.textContent = (bp.id.startsWith('custom') ? '✨ ' : '') + bp.name;
    const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = bp.description; left.appendChild(meta);
    const cost = document.createElement('span'); cost.className = 'cost';
    bp.cost.forEach((c) => {
      const s = document.createElement('div');
      s.textContent = `${ICON[c.item] ?? ''} ${save.inventory[c.item] ?? 0}/${c.qty}`;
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
  ghost = { bp, mesh, rot: P.facing + Math.PI, valid: null };
  $('buildHint').classList.remove('hidden');
}
function rotateGhost(dir = 1) { if (ghost) ghost.rot += (Math.PI / 4) * dir; }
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
  const hs = [heightAt(x, z), heightAt(x + r * 0.7, z), heightAt(x - r * 0.7, z), heightAt(x, z + r * 0.7), heightAt(x, z - r * 0.7)];
  ghost.mesh.position.set(x, Math.min(...hs), z);
  ghost.mesh.rotation.y = ghost.rot;
  let valid = Math.hypot(x, z) < VILLAGE_R - r - 2 && Math.max(...hs) - Math.min(...hs) < 1.6;
  if (valid) {
    for (const c of colliders.village) {
      if (c.ref && !c.ref.alive) continue;
      if (Math.hypot(c.x - x, c.z - z) < c.r + r * 0.85) { valid = false; break; }
    }
  }
  if (Math.hypot(x - CAVE.x, z - CAVE.z) < 8 + r) valid = false;
  if (valid !== ghost.valid) {
    ghost.valid = valid;
    ghost.mesh.traverse((o) => { if (o.material?.color) o.material.color.set(valid ? '#7fdcff' : '#ff6b6b'); });
    $('placeBtn').disabled = !valid;
  }
}
function placeGhost() {
  if (!ghost) return;
  if (!ghost.valid) { toast('여기엔 지을 수 없어요. 평평한 빈 땅으로 옮겨 봐요.'); return; }
  if (!canAfford(ghost.bp.cost)) { toast('재료가 부족해요.'); cancelGhost(); return; }
  const bp = ghost.bp;
  bp.cost.forEach((c) => addItem(c.item, -c.qty));
  const rec = { id: bp.id, x: ghost.mesh.position.x, z: ghost.mesh.position.z, rot: ghost.rot };
  save.buildings.push(rec);
  cancelGhost();
  const b = addBuildingMesh(rec);
  if (b) { b.mesh.scale.setScalar(0.01); b.grow = 0; }
  sfx.build();
  const gy = heightAt(rec.x, rec.z);
  burst(new THREE.Vector3(rec.x, gy + 1, rec.z), '#e8d5b0', 24, 6);
  ringFx(new THREE.Vector3(rec.x, gy, rec.z), '#ffffff', 5);
  banner(`🎉 ${bp.name} 완성!`, bp.sleep ? '이제 언제든 Z로 잘 수 있어요' : '');
  questEvent('build', bp.id);
  if (bp.id.startsWith('custom')) questEvent('buildCustom');
  gainXp(10 + bp.cost.reduce((s, c) => s + c.qty, 0));
  persist();
}
$('rotateBtn').addEventListener('click', () => rotateGhost());
$('cancelBuildBtn').addEventListener('click', cancelGhost);
$('placeBtn').addEventListener('click', placeGhost);

$('designForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const req = $('designInput').value.trim();
  if (!req) return;
  const btn = $('designBtn'); const status = $('designStatus');
  btn.disabled = true;
  status.textContent = apiKey ? '✏️ Claude가 설계도를 그리는 중... (조금 걸려요)' : '✏️ 체험 모드 설계 중...';
  try {
    const bp = sanitizeBlueprint(await designBuilding({ apiKey, model, request: req }));
    save.custom.push(bp);
    persist();
    $('designInput').value = '';
    status.textContent = `"${bp.name}" 설계 완료! 목록 맨 아래에서 골라 지어 봐요.`;
    sfx.quest();
    renderBuildList();
  } catch (err) {
    console.error(err);
    status.textContent = `⚠️ ${err instanceof GameAIError ? err.message : '설계에 실패했어요. 다시 해 주세요.'}`;
  } finally {
    btn.disabled = false;
  }
});

// ================= 미니맵 =================
const mm = $('minimap').getContext('2d');
function dot(x, z, r) { mm.beginPath(); mm.arc(x, z, r, 0, Math.PI * 2); mm.fill(); }
function drawMinimap() {
  const W = 300; const S = W / 2;
  mm.clearRect(0, 0, W, W);
  const { x: px, z: pz } = lp();
  const scale = P.area === 'village' ? 2.2 : 3.2;
  mm.save();
  mm.beginPath(); mm.arc(S, S, S, 0, Math.PI * 2); mm.clip();
  mm.fillStyle = P.area === 'village' ? '#6fb556' : '#2a2830'; mm.fillRect(0, 0, W, W);
  mm.translate(S, S);
  // 카메라가 보는 방향이 위쪽
  mm.rotate(cam.yaw + Math.PI);
  mm.scale(-scale, scale);
  mm.translate(-px, -pz);
  if (P.area === 'village') {
    mm.fillStyle = '#d9c38c'; mm.fillRect(-2, CAVE.z, 4, -CAVE.z); mm.fillRect(-15, -2, 30, 4); dot(0, 0, 6);
    mm.fillStyle = '#4aa3df'; dot(POND.x, POND.z, POND.r);
    mm.fillStyle = '#7c7468'; dot(CAVE.x, CAVE.z - 8, 12);
    mm.fillStyle = '#111'; dot(CAVE.x, CAVE.z, 2.5);
    mm.fillStyle = '#2f7a3a';
    for (const n of nodes) if (n.area === 'village' && n.alive && n.type === 'tree') dot(n.x, n.z, 1.4);
    mm.fillStyle = '#c8c8c8';
    for (const n of nodes) if (n.area === 'village' && n.alive && n.type === 'rock') dot(n.x, n.z, 1.2);
    mm.fillStyle = '#c0703a';
    for (const b of placed) dot(b.rec.x, b.rec.z, Math.max(1.5, b.col.r * 0.8));
    mm.fillStyle = '#ffe14a';
    for (const o of orbs) dot(o.position.x, o.position.z, 1.3);
    for (const n of npcs) { mm.fillStyle = n.mark.visible ? '#ffd23f' : '#ffffff'; dot(n.pos[0], n.pos[1], 1.8); }
  } else {
    mm.strokeStyle = '#555'; mm.lineWidth = 2; mm.strokeRect(-DUN_HALF, -DUN_HALF, DUN_HALF * 2, DUN_HALF * 2);
    mm.fillStyle = '#4e4a52'; for (const c of colliders.dungeon) if (!c.ref) dot(c.x, c.z, c.r);
    mm.fillStyle = '#5bc0ff'; for (const n of nodes) if (n.area === 'dungeon' && n.alive) dot(n.x, n.z, 1);
    mm.fillStyle = '#8cf'; dot(EXIT.x, EXIT.z, 2);
    for (const m of monsters) { mm.fillStyle = m.userData.kind === 'golem' ? '#38d0ff' : '#ff5a5a'; dot(m.position.x, m.position.z, m.userData.kind === 'golem' ? 2.5 : 1.2); }
  }
  mm.restore();
  mm.save(); mm.translate(S, S); mm.rotate(cam.yaw - P.facing);
  mm.fillStyle = '#fff'; mm.strokeStyle = '#000'; mm.lineWidth = 3;
  mm.beginPath(); mm.moveTo(0, -12); mm.lineTo(8, 9); mm.lineTo(0, 4); mm.lineTo(-8, 9); mm.closePath(); mm.stroke(); mm.fill();
  mm.restore();
}

// ================= 설정 =================
function renderBadge() {
  const b = $('modeBadge');
  b.textContent = apiKey ? `Claude · ${model.replace('claude-', '')}` : '체험 모드';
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
  store.set(MODEL_KEY, model);
  if ($('hqCheck').checked !== hq) { hq = $('hqCheck').checked; applyQuality(); }
  store.set(HQ_KEY, hq ? '1' : '0');
  if (apiKey && $('rememberKey').checked) store.set(KEY_KEY, apiKey); else store.del(KEY_KEY);
  renderBadge();
});
$('clearKeyBtn').addEventListener('click', () => { apiKey = ''; $('keyInput').value = ''; store.del(KEY_KEY); renderBadge(); });
$('newGameBtn').addEventListener('click', () => { store.del(SAVE_KEY); location.reload(); });

// ================= 하루 =================
const DAY_SECONDS = 540;
const SKYC = [[0.0, '#f6c7a1'], [0.12, '#cfe8f5'], [0.5, '#cfe8f5'], [0.64, '#f7b58a'], [0.74, '#2b2f5a'], [0.96, '#141a33'], [1.0, '#f6c7a1']].map(([a, c]) => [a, new THREE.Color(c)]);
const skyTmp = new THREE.Color();
function skyColor(c) {
  for (let i = 0; i < SKYC.length - 1; i++) {
    const [a, ca] = SKYC[i]; const [b, cb] = SKYC[i + 1];
    if (c >= a && c <= b) return skyTmp.copy(ca).lerp(cb, (c - a) / (b - a));
  }
  return skyTmp.copy(SKYC[0][1]);
}
function nightness(c) {
  if (c < 0.64) return c < 0.04 ? 0.3 : 0;
  if (c < 0.76) return (c - 0.64) / 0.12;
  if (c > 0.97) return 1 - (c - 0.97) / 0.03;
  return 1;
}
const DUN_BG = new THREE.Color('#0d0c12');
const RED = new THREE.Color('#ff2020');
const WHITE = new THREE.Color('#ffffff');

// ================= 메인 루프 =================
const timer = new THREE.Timer();
const tmp = new THREE.Vector3();
let elapsed = 0;
let hpRegen = 0;
let saveTimer = 0;
let mapTimer = 0;

function step(dt) {
  elapsed += dt;
  P.attackCd = Math.max(0, P.attackCd - dt);
  P.hurtCd = Math.max(0, P.hurtCd - dt);

  // 이동 (카메라 기준)
  let mx = 0; let mz = 0;
  if (!typing() && !dialogNpc && !P.busy) {
    if (keys.has('w') || keys.has('arrowup')) mz += 1;
    if (keys.has('s') || keys.has('arrowdown')) mz -= 1;
    if (keys.has('a') || keys.has('arrowleft')) mx += 1;
    if (keys.has('d') || keys.has('arrowright')) mx -= 1;
    if (joy.x || joy.y) { mx = -joy.x; mz = -joy.y; }
  }
  const mag = Math.min(1, Math.hypot(mx, mz));
  const run = keys.has('shift') || autoRun || (isTouch && mag > 0.92);
  const speed = (run ? 10.5 : 7) * mag;
  let moving = 0;
  if (mag > 0.08) {
    const fx = Math.sin(cam.yaw); const fz = Math.cos(cam.yaw);
    const dx = fx * mz + fz * mx; const dz = fz * mz - fx * mx;
    const len = Math.hypot(dx, dz);
    P.facing = camLock ? cam.yaw : Math.atan2(dx, dz);
    player.position.x += (dx / len) * speed * dt;
    player.position.z += (dz / len) * speed * dt;
    moving = speed;
  }
  if (camLock && !P.work && !P.busy) P.facing = cam.yaw;
  if (mag > 0.08) P.work = null;
  resolveCollisions(player.position);
  const { x: lx, z: lz } = lp();
  const lx0 = lx; const lz0 = lz;
  const g = groundAt(lx, lz);
  P.vy -= 30 * dt;
  player.position.y += P.vy * dt;
  if (player.position.y <= g) {
    if (!P.onGround && P.vy < -8) { sfx.land(); burst(player.position.clone(), '#d8c9a8', 5, 2); }
    player.position.y = g; P.vy = 0; P.onGround = true;
  } else if (player.position.y > g + 0.3) P.onGround = false;
  else if (P.vy <= 0) { player.position.y = g; P.vy = 0; P.onGround = true; } // 내리막에서 붙어 걷기
  let diff = P.facing - player.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  player.rotation.y += diff * Math.min(1, dt * 14);
  animateHumanoid(player, moving, dt, !P.onGround);
  // 일하는 자세: 채집 중엔 계속 휘두르고 몸을 숙인다
  if (P.work) {
    const w = P.work;
    const d = Math.hypot(w.x - lx0, w.z - lz0) - w.col.r;
    if (!w.alive || d > 2.8 || dialogNpc) P.work = null;
    else if (P.attackCd <= 0) hitNode(w);
  }
  const ub = player.userData.body;
  if (ub) {
    const lean = P.work ? 0.15 + Math.sin(elapsed * 12) * 0.03 : P.busy ? 0.12 : 0;
    ub.rotation.x += (lean - ub.rotation.x) * Math.min(1, dt * 10);
    if (P.busy && !P.work) { player.userData.armR.rotation.x = -1.3 + Math.sin(elapsed * 6) * 0.08; player.userData.armL.rotation.x = -1.2; }
  }
  if (moving && P.onGround) { P.stepT += dt * speed; if (P.stepT > 2.6) { P.stepT = 0; sfx.step(); } }

  // 상호작용 안내
  currentTarget = nearestInteractable();
  if (currentTarget && !ghost && !dialogNpc) {
    $('prompt').classList.remove('hidden');
    const lbl = currentTarget.kind === 'node' ? `${currentTarget.label} (${isTouch ? '⚔️' : '클릭'})` : currentTarget.label;
    setText('promptText', lbl);
  } else $('prompt').classList.add('hidden');
  // 머리 위 E 표시
  const t = currentTarget;
  targetMark.visible = Boolean(t && !ghost && !dialogNpc);
  if (targetMark.visible) {
    const ox = P.area === 'dungeon' ? DUNGEON_X : 0;
    if (t.kind === 'node') targetMark.position.set(t.node.x + ox, t.node.y + (t.node.type === 'tree' ? 5.2 : 2.6), t.node.z);
    else if (t.kind === 'npc') targetMark.position.set(t.npc.mesh.position.x, t.npc.mesh.position.y + 4.3, t.npc.mesh.position.z);
    else targetMark.position.set(player.position.x, player.position.y + 3.7, player.position.z);
    targetMark.position.y += Math.sin(elapsed * 6) * 0.12;
  }
  document.body.classList.toggle('panel-open', PANELS.some((id) => !$(id).classList.contains('hidden')));
  if (dialogNpc && Math.hypot(dialogNpc.pos[0] - lx, dialogNpc.pos[1] - lz) > 6) closeDialog();

  // 채집물
  for (const n of nodes) {
    if (n.shake > 0) { n.shake -= dt; n.mesh.rotation.z = Math.sin(n.shake * 60) * 0.07; if (n.shake <= 0) n.mesh.rotation.z = 0; }
    if (!n.alive && n.respawn !== Infinity) { n.respawn -= dt; if (n.respawn <= 0) { reviveNode(n); n.mesh.scale.setScalar(0.01); n.grow = 0; } }
    if (n.grow !== undefined) { n.grow = Math.min(1, n.grow + dt * 1.5); n.mesh.scale.setScalar(0.01 + n.grow * 0.99); if (n.grow >= 1) delete n.grow; }
  }
  for (const b of placed) {
    if (b.grow === undefined) continue;
    b.grow = Math.min(1, b.grow + dt * 2.5);
    const s = b.grow * (1 + Math.sin(b.grow * Math.PI) * 0.12);
    b.mesh.scale.set(s, s, s);
    if (b.grow >= 1) { b.mesh.scale.setScalar(1); delete b.grow; }
  }

  // 이웃
  for (const n of npcs) {
    const baseY = heightAt(n.pos[0], n.pos[1]);
    n.mesh.position.y = baseY + (n.mesh.userData.float ? 0.6 + Math.sin(elapsed * 2) * 0.25 : 0);
    n.mesh.scale.y = 1 + Math.sin(elapsed * 2.5 + n.pos[0]) * 0.02;
    n.mark.position.y = 3.6 + Math.sin(elapsed * 4) * 0.12;
    if (n !== dialogNpc && n.mesh.userData.head) n.mesh.userData.head.rotation.y = Math.sin(elapsed * 0.7 + n.pos[1]) * 0.4;
  }

  // 별조각
  if (P.area === 'village') {
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.rotation.y += dt * 2; o.position.y = o.userData.base + Math.sin(elapsed * 3 + i) * 0.2;
      if (Math.hypot(o.position.x - player.position.x, o.position.z - player.position.z) < 1.4 && Math.abs(o.position.y - player.position.y - 1) < 2) {
        village.remove(o); orbs.splice(i, 1);
        save.coins += 3; sfx.coin();
        burst(o.position.clone(), '#ffe14a', 10, 4);
        floatText(o.position.clone().add(new THREE.Vector3(0, 1, 0)), '✨+3', '#ffe68a');
        gainXp(2);
      }
    }
  }

  // 몬스터
  if (P.area === 'dungeon') {
    const px = player.position.x - DUNGEON_X; const pz = player.position.z;
    for (const m of [...monsters]) {
      const u = m.userData;
      const dx = px - m.position.x; const dz = pz - m.position.z; const d = Math.hypot(dx, dz);
      let mvx = 0; let mvz = 0;
      const reach = u.radius + (u.kind === 'golem' ? 2.2 : 1.1);
      u.timer -= dt;
      if (u.state === 'stun' || u.state === 'recover') { if (u.timer <= 0) u.state = 'chase'; }
      else if (u.state === 'windup') {
        const t = 1 - Math.max(0, u.timer) / u.windup;
        m.scale.setScalar(1 + t * 0.15);
        if (u.timer <= 0) {
          m.scale.setScalar(1);
          const from = new THREE.Vector3(m.position.x + DUNGEON_X, 0, m.position.z);
          if (u.kind === 'golem') {
            ringFx(from, '#38d0ff', 5);
            shake = 0.4; sfx.hit();
            if (d < 5.5) hurt(u.dmg, from);
          } else if (d < reach + 0.6) hurt(u.dmg, from);
          u.state = 'recover'; u.timer = u.kind === 'golem' ? 1.4 : 0.8;
        }
      } else if (d < 13) {
        u.state = 'chase';
        if (d < reach) { u.state = 'windup'; u.windup = u.kind === 'golem' ? 0.9 : 0.5; u.timer = u.windup; }
        else { mvx = dx / d; mvz = dz / d; }
      } else {
        u.state = 'idle';
        u.wander -= dt;
        if (u.wander <= 0) { u.wander = 2 + Math.random() * 4; u.dir = Math.random() * Math.PI * 2; }
        mvx = Math.sin(u.dir) * 0.35; mvz = Math.cos(u.dir) * 0.35;
        if (m.position.distanceTo(u.home) > 9) { mvx = (u.home.x - m.position.x) * 0.1; mvz = (u.home.z - m.position.z) * 0.1; }
      }
      m.position.x += (mvx * u.speed + u.kb.x) * dt; m.position.z += (mvz * u.speed + u.kb.z) * dt;
      u.kb.multiplyScalar(Math.max(0, 1 - dt * 8));
      for (const c of colliders.dungeon) {
        if (c.ref) continue;
        const ex = m.position.x - c.x; const ez = m.position.z - c.z; const ed = Math.hypot(ex, ez); const mn = c.r + u.radius * 0.6;
        if (ed < mn && ed > 0.01) { m.position.x = c.x + (ex / ed) * mn; m.position.z = c.z + (ez / ed) * mn; }
      }
      m.position.x = Math.max(-DUN_HALF, Math.min(DUN_HALF, m.position.x));
      m.position.z = Math.max(-DUN_HALF, Math.min(DUN_HALF, m.position.z));
      if (u.state === 'windup') m.rotation.y = Math.atan2(dx, dz);
      else if (mvx || mvz) m.rotation.y = Math.atan2(mvx, mvz);
      animateMonster(m, elapsed + m.id, Boolean(mvx || mvz));
      if (u.squash > 0) { u.squash -= dt; if (u.squash <= 0 && u.state !== 'windup') m.scale.setScalar(1); }
      // 빨간 번쩍 = 공격 예고, 흰 번쩍 = 맞음
      if (u.flash > 0) u.flash -= dt;
      const warn = u.state === 'windup' && Math.sin(elapsed * 30) > 0;
      const mode = u.flash > 0 ? 2 : warn ? 1 : 0;
      if (mode !== u.glowMode) {
        u.glowMode = mode;
        for (const gl of u.glow) {
          if (mode === 2) { gl.o.material.emissive.copy(WHITE); gl.o.material.emissiveIntensity = 0.8; }
          else if (mode === 1) { gl.o.material.emissive.copy(RED); gl.o.material.emissiveIntensity = 0.9; }
          else { gl.o.material.emissive.copy(gl.em); gl.o.material.emissiveIntensity = gl.ei; }
        }
      }
      u.bar.quaternion.copy(camera.quaternion);
    }
  } else {
    hpRegen += dt;
    if (hpRegen > 1.5) { hpRegen = 0; save.hp = Math.min(save.maxHp, save.hp + 1); }
  }

  updateFx(dt);

  // 하루
  save.clock += dt / DAY_SECONDS;
  if (save.clock >= 1) { save.clock -= 1; save.day += 1; spawnOrbs(); toast(`☀️ 날이 밝았어요. ${save.day}일차!`); }
  const night = nightness(save.clock);
  if (P.area === 'village') {
    const horizon = skyColor(save.clock);
    scene.background = horizon;
    scene.fog.color.copy(horizon); scene.fog.near = 60; scene.fog.far = 170;
    const sunDir = sky.update(dt, save.clock, night, player.position, horizon);
    sun.position.copy(player.position).addScaledVector(sunDir, 80);
    sun.intensity = 2.6 * (1 - night) + 0.12;
    hemi.intensity = 1.0 * (1 - night) + 0.3;
    hemi.color.set(night > 0.5 ? '#8fa0ff' : '#dff2ff');
    sun.color.set(save.clock > 0.55 && save.clock < 0.76 ? '#ffb27a' : '#fff4dc');
    scene.environmentIntensity = 0.25 * (1 - night) + 0.05;
    torch.intensity = night * 1.4;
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
    for (const b of placed) for (const l of b.lights) l.intensity = night * 3;
    grassField?.update(elapsed);
    water?.update(elapsed);
  } else {
    scene.background = DUN_BG;
    scene.fog.color.copy(DUN_BG); scene.fog.near = 14; scene.fog.far = 58;
    sun.intensity = 0.3; hemi.intensity = 0.6; hemi.color.set('#8a90b0');
    scene.environmentIntensity = 0.1;
    torch.intensity = 5;
    sun.position.copy(player.position).add(new THREE.Vector3(10, 40, 10));
  }
  torch.position.set(player.position.x, player.position.y + 3, player.position.z);
  sun.target.position.copy(player.position);

  // 카메라 (땅·벽에 안 박히게)
  shake = Math.max(0, shake - dt);
  tmp.set(
    player.position.x - Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
    player.position.y + 2 + Math.sin(cam.pitch) * cam.dist,
    player.position.z - Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
  );
  if (P.area === 'dungeon') {
    // 바위가 카메라를 가리면 앞으로 당기기
    const px0 = player.position.x - DUNGEON_X; const pz0 = player.position.z;
    const vx = tmp.x - DUNGEON_X - px0; const vz = tmp.z - pz0; const L2 = vx * vx + vz * vz;
    let k = 1;
    for (const c of colliders.dungeon) {
      if (c.ref) continue;
      const t = Math.max(0, Math.min(1, ((c.x - px0) * vx + (c.z - pz0) * vz) / L2));
      const ex = px0 + vx * t - c.x; const ez = pz0 + vz * t - c.z;
      if (Math.hypot(ex, ez) < c.r + 0.6) k = Math.min(k, Math.max(0.25, t - (c.r + 0.6) / Math.sqrt(L2)));
    }
    if (k < 1) { tmp.x = player.position.x + vx * k; tmp.z = pz0 + vz * k; tmp.y = player.position.y + 2 + (tmp.y - player.position.y - 2) * Math.max(k, 0.6); }
    const lim = DUN_HALF - 6;
    tmp.x = DUNGEON_X + Math.max(-lim, Math.min(lim, tmp.x - DUNGEON_X));
    tmp.z = Math.max(-lim, Math.min(lim, tmp.z));
  } else {
    const gh = heightAt(tmp.x, tmp.z) + 1.2;
    if (tmp.y < gh) tmp.y = gh;
  }
  if (P.snapCam) { camera.position.copy(tmp); P.snapCam = false; } else camera.position.lerp(tmp, Math.min(1, dt * 10));
  if (shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake));
  camera.lookAt(player.position.x, player.position.y + 2.1, player.position.z);

  updateGhost();
  updateHud();
  mapTimer += dt;
  if (mapTimer > 0.1) { mapTimer = 0; drawMinimap(); }

  saveTimer += dt;
  if (saveTimer > 8) { saveTimer = 0; persist(); }
}

function loop() {
  timer.update();
  let dt = Math.min(0.05, timer.getDelta());
  if (hitStop > 0) { hitStop -= dt; dt *= 0.08; }
  step(dt);
  if (hq) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ================= 시작 =================
buildVillage();
buildDungeon();
save.buildings.forEach(addBuildingMesh);
applyQuality();
teleport('village', 0, 9, Math.PI);
setToolLook(player, toolLevel());
spawnOrbs();
renderBadge();
renderHotbar();
renderQuests();
updateHud();
window.addEventListener('beforeunload', persist);
// 닉네임 로그인 + 클라우드 저장 (Back4App)
async function pushCloud() {
  if (!cloud.user || !cloudDirty) return;
  cloudDirty = false;
  try { await cloud.save(save); } catch (e) { console.warn('cloud save', e); cloudDirty = true; }
}
setInterval(pushCloud, 30000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); pushCloud(); } });
function renderAccount() {
  const b = $('accountBtn');
  b.classList.toggle('hidden', !cloud.enabled);
  b.classList.toggle('in', Boolean(cloud.user));
  b.textContent = cloud.user ? `☁️ ${cloud.user.displayName}` : '🔑 로그인';
}
$('accountBtn').addEventListener('click', async () => {
  if (cloud.user) {
    persist();
    await pushCloud();
    await cloud.signOut();
    renderAccount();
    toast('로그아웃했어요. 이제 이 기기에만 저장돼요.');
    return;
  }
  $('loginMsg').textContent = '';
  $('loginDlg').showModal();
});
async function doLogin(isNew) {
  const nick = $('loginNick').value; const pw = $('loginPw').value;
  const msg = $('loginMsg');
  msg.textContent = '잠깐만요...';
  $('signInBtn').disabled = true; $('signUpBtn').disabled = true;
  try {
    persist();
    if (isNew) await cloud.signUp(nick, pw); else await cloud.signIn(nick, pw);
    $('loginPw').value = '';
    $('loginDlg').close();
  } catch (e) {
    msg.textContent = `⚠️ ${e.message}`;
  } finally {
    $('signInBtn').disabled = false; $('signUpBtn').disabled = false;
  }
}
$('loginForm').addEventListener('submit', (e) => { e.preventDefault(); doLogin(false); });
$('signUpBtn').addEventListener('click', () => { if ($('loginForm').reportValidity()) doLogin(true); });
$('loginCancel').addEventListener('click', () => $('loginDlg').close());
let cloudChecked = false;
cloud.init(async (user) => {
  renderAccount();
  if (cloudChecked && !user) return;
  cloudChecked = true;
  $('accountBtn').title = user ? '눌러서 로그아웃' : '닉네임으로 로그인';
  if (!user) return;
  try {
    const remote = await cloud.load();
    const score = (x) => (x.level ?? 1) * 10000 + (x.quest?.idx ?? 0) * 100 + (x.day ?? 1);
    const remoteBetter = remote?.v === 2 && (score(remote) > score(save) || (score(remote) === score(save) && (remote.savedAt ?? 0) > (save.savedAt ?? 0) + 2000));
    if (remoteBetter) {
      reloading = true;
      store.set(SAVE_KEY, JSON.stringify(remote));
      toast('☁️ 클라우드 저장을 불러오는 중...');
      setTimeout(() => location.reload(), 800);
      return;
    }
    persist();
    await pushCloud();
    toast(`☁️ ${user.displayName} 님, 마을이 클라우드에 저장돼요!`);
  } catch (e) { console.error(e); toast('⚠️ 클라우드 저장을 불러오지 못했어요.'); }
}).catch((e) => console.error('cloud init', e));
renderAccount();
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
$('loading').style.opacity = '0';
setTimeout(() => $('loading').remove(), 600);
if (!store.get(HELP_KEY)) $('help').classList.remove('hidden');
else setTimeout(() => toast('📜 오른쪽 위 퀘스트를 따라가 봐요!'), 800);
window.__game = { save, player, P, cam, teleport, monsters, npcs, placed, nodes, gainXp, questEvent, attack, interact }; // 테스트용
loop();
