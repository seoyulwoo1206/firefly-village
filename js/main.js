import * as THREE from '../vendor/three.mjs';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass, RoomEnvironment } from '../vendor/three-addons.mjs';
import { makeHumanoid, animateHumanoid, setToolLook, drawSword, applyWear, makeTree, makeRock, makeBush, makeLabel, box, mat } from './models.js?v=5.32';
import { makeMonster, animateMonster } from './monsters.js?v=5.32';
import { preloadMonsters } from './monskin.js?v=5.32';
import {
  heightAt, createTerrain, createGrass, createWater, createSky, POND, WORLD_R, SEA_Y, SKY, REEF, LOT, PIER, GATES, CITY, BLOCKS, TRAILS, PLAZA_R,
  trailDist, inRect, inCity, inFarm, isBeach, ISLANDS, HARBOR, HARBORS, nearestHarbor, ALL_DOCKS, onDock, nearIsland, landOf, islandById, createIslandTerrain, islandMapTint, islandAt, VILLA_PLOT,
} from './world.js?v=5.32';
import { BUILDINGS, PLACES, SPOTS, buildCity, findPath } from './city.js?v=5.32';
import { createResidents } from './residents.js?v=5.32';
import { buildDungeon } from './dungeons.js?v=5.32';
import { createTelegraphs } from './telegraph.js?v=4.0';
import { compact, mergeStatic, disposeTree } from './merge.js';
import { timingGame, memoryGame, minigame, holdMini } from './minigame.js?v=5.5';
import { createStarDome, openStarView, starView, setSkyDate, skyAt, QUIZ_IDS } from './stars.js?v=5.5';
import {
  RESIDENTS, ICON, EDIBLE, SELL, FISH, GIFTABLE, GIFT_POWER, NPC_QUEST_ITEMS, STATS, statNeed, RANKS, SWORDS, AXES, ARMORS, RODS, OUTFITS,
  MEALS, GOODS, DUNGEONS, MON_BASE, MON_VAR, zoneAt, MAP_LABELS, QUESTS, QUEST_ORDER_V1, ITEM_SOURCE, WEAR_SLOTS, WEARS, DYES,
} from './data.js?v=5.32';
import { CATALOG, buildMesh, sanitizeBlueprint, setBuildNight } from './buildings.js?v=5.10';
import { npcTalk, designBuilding, writeStory, checkKey, sharedStatus, petNames, petDiary, GameAIError } from './ai.js?v=5.32';
import { sharedAI } from './ai-config.js?v=5.32';
import { OBJ_BY_KEY, SPOTS as VISIT_SPOTS, SPOT_BY_ID, VISIT_R, rollBounties, npcQuestText, offerFromAI, offerTag, bookStory, storyFromAI, storyObjectives, storyReward } from './missions.js?v=5.32';
import { BONDS, bondTier, TIER_AT, TIER_NAME, DISCOUNT, BANK_BONUS, TALK_CAP, GIFT_CAP, PLACE_PERK, placePerkText, perkSum, bondWear, keepText, bondRewards, dailyGiftOf, specialOffer, bonusText, heartsOf } from './bonds.js?v=5.32';
import { sfx } from './sfx.js?v=4.5';
import { music } from './music.js?v=4.9';
import { cloud } from './cloud.js?v=5.32';
import { keyStore } from './keystore.js?v=5.32';
import { cleanName, callName } from './names.js?v=5.32';
import { createCoach, CITY_TIPS, FIGHT_TIPS } from './coach.js?v=5.32'; // v5.32 조작을 한 번에 하나씩 알려 주기
import { buildParkour, PARKOUR, levelNote } from './parkour.js?v=4.5';
import { makeCar } from './vehicles.js';
import { createTraining, TRAINS, TRAIN_ORDER } from './training.js?v=4.5';
import { buildIslands, makeForage, voyagePath } from './islands.js?v=5.32';
import { createEggs } from './eggs.js?v=5.32';
import { createPets } from './pets.js?v=5.32';
import { createTreasure } from './treasure.js?v=5.32';
import { createEvents } from './events.js?v=5.32';
import { CHAPTERS, FINALE, INTROS, ROLE_ICON, ROLE_NAME, CH_BOSS_OF, DUNE_TREASURES, buildQuestLine, chapterOf, fliesBack } from './chapters.js?v=5.32';
import { createSkills, SKILLS, SLOTS, SLOT_KEYS, skillsAt, learnAt } from './skills.js?v=5.32'; // v5.27 기술 14가지 + 세 칸에 골라 끼우기
import { createVilla, freshVilla, villaCozy, villaReserved, onVillaIsle, VILLA_ISLE, VILLA_LEVELS, VILLA_DECOS, VILLA_WALLS, VILLA_ROOFS, decoPos } from './villa.js?v=5.32';

// ================= 저장 =================
const SAVE_KEY = 'fv3d_save_v3';
const OLD_SAVE_KEY = 'fv3d_save_v2';
const MODEL_KEY = 'fv_model';
const HQ_KEY = 'fv_hq';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 무시 */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
};

const newStats = () => Object.fromEntries(Object.keys(STATS).map((k) => [k, { lv: 1, xp: 0 }]));
function freshSave() {
  // clock 0.126 = 아침 9시: 첫 미션인 시청(9시에 연다)이 처음부터 열려 있게 (v5.31까지는 8시에 시작해서 30초쯤 기다려야 했다)
  return {
    v: 3, name: '', day: 1, clock: 0.126, hp: 100, energy: 100, coins: 30, xp: 0, level: 1,
    inventory: { 나무: 2, 도토리빵: 1 },
    tools: { axe: 0, sword: 0, armor: 0, rod: 0 },
    stats: newStats(), bank: 0, outfit: 'default', outfits: ['default'], skills: [],
    wear: { hat: null, face: null, neck: null, back: null, top: null, bottom: null, hair: null }, closet: [],
    buffs: {}, met: [], registered: false, rank: 0,
    bounty: { day: 0, list: [] }, dun: {}, daily: { day: 0, cook: 0, deliver: 0 }, crate: null,
    buildings: [], custom: [], parkour: { best: 0, clears: 0, level: 1, max: 1, bests: {} }, seen: [], isles: { seen: [], chest: {} }, villa: freshVilla(),
    quest: { idx: 0, prog: 0, done: [], progs: {}, pick: null },
    story: null, storyLog: [], talkDay: { day: 0, ids: [] }, keeps: [],
    tips: [], played: 0, // v5.32: 이미 알려 준 조작 안내, 지금까지 한 시간(초)
    npcs: Object.fromEntries(RESIDENTS.map((n) => [n.id, { friendship: 0, history: [], quest: null }])),
  };
}
// 예전(마을 시절) 저장을 도시 저장으로 옮긴다. 지도가 바뀌어서 지어 둔 건물은 재료로 돌려준다.
function migrateV2(o) {
  const s = freshSave();
  s.day = o.day ?? 1; s.coins = (o.coins ?? 0) + 20; s.level = Math.max(1, Math.min(o.level ?? 1, 30));
  s.inventory = { ...(o.inventory ?? {}) };
  s.tools.axe = Math.min(2, o.tools?.axe ?? 0); s.tools.sword = Math.min(2, o.tools?.sword ?? 0);
  s.custom = Array.isArray(o.custom) ? o.custom : [];
  for (const b of o.buildings ?? []) {
    const bp = [...CATALOG, ...s.custom].find((c) => c.id === b.id);
    for (const c of bp?.cost ?? []) s.inventory[c.item] = (s.inventory[c.item] ?? 0) + c.qty;
  }
  for (const [id, n] of Object.entries(o.npcs ?? {})) if (s.npcs[id]) s.npcs[id].friendship = n.friendship ?? 0;
  if (s.level > 1) s.tips = [...CITY_TIPS, ...FIGHT_TIPS];
  s.migrated = true;
  return s;
}
function normalize(s) {
  const base = freshSave();
  const out = { ...base, ...s, tools: { ...base.tools, ...s.tools }, quest: { ...base.quest, ...s.quest }, npcs: { ...base.npcs, ...s.npcs }, bounty: { ...base.bounty, ...s.bounty }, daily: { ...base.daily, ...s.daily }, wear: { ...base.wear, ...s.wear } };
  if (!Array.isArray(out.closet)) out.closet = [];
  if (!Array.isArray(out.keeps)) out.keeps = [];
  // 파쿠르 단계: 예전 저장(단계 없음)의 기록은 1단계 기록으로 옮긴다
  const pkr = { ...base.parkour, ...s.parkour }; pkr.bests = { ...(s.parkour?.bests ?? {}) };
  if (!s.parkour?.bests && s.parkour?.best) pkr.bests[1] = s.parkour.best;
  pkr.max = Math.max(1, pkr.max | 0); pkr.level = Math.max(1, Math.min(pkr.max, pkr.level | 0));
  out.parkour = pkr;
  out.isles = { ...(s.isles ?? {}), seen: Array.isArray(s.isles?.seen) ? [...s.isles.seen] : [], chest: { ...(s.isles?.chest ?? {}) } };
  out.villa = { ...freshVilla(), ...(s.villa ?? {}), deco: [...(s.villa?.deco ?? [])], used: { ...(s.villa?.used ?? {}) } };
  out.villa.lv = Math.max(0, Math.min(VILLA_LEVELS.length - 1, out.villa.lv | 0));
  out.stats = newStats();
  // 미션: 예전엔 순서대로 하나씩이었다 → 끝낸 미션 목록 + 미션마다 진행도로 옮긴다
  // (v5.32에 미션 순서를 바꿨으니, 번호는 바꾸기 전 순서 QUEST_ORDER_V1로 읽는다)
  if (!Array.isArray(s.quest?.done)) out.quest = { ...out.quest, done: QUEST_ORDER_V1.slice(0, out.quest.idx | 0), progs: QUEST_ORDER_V1[out.quest.idx | 0] ? { [QUEST_ORDER_V1[out.quest.idx | 0]]: out.quest.prog | 0 } : {}, pick: null };
  out.quest.progs ??= {};
  for (const k of Object.keys(out.stats)) if (s.stats?.[k]) out.stats[k] = { lv: Math.max(1, s.stats[k].lv | 0), xp: Number(s.stats[k].xp) || 0 };
  // v5.32 조작 안내: 전부터 하던 사람에게는 이미 아는 것을 다시 알려 주지 않는다
  if (!Array.isArray(s.tips)) {
    const walked = (out.level | 0) > 1 || out.xp > 0 || out.met.length > 0 || out.registered || out.quest.done.length > 0;
    const fought = (out.level | 0) > 1 || Object.keys(out.dun ?? {}).length > 0;
    out.tips = [...(walked || fought ? CITY_TIPS : []), ...(fought ? FIGHT_TIPS : [])];
  } else out.tips = [...s.tips];
  out.played = Number(s.played) || 0;
  return out;
}
function loadSave() {
  try { const s = JSON.parse(store.get(SAVE_KEY)); if (s && s.v === 3) return normalize(s); } catch { /* 무시 */ }
  try { const o = JSON.parse(store.get(OLD_SAVE_KEY)); if (o && o.v === 2) return migrateV2(o); } catch { /* 무시 */ }
  return null;
}
const save = loadSave() ?? freshSave();
save.name = cleanName(save.name);
const loadedAt = save.savedAt ?? 0; // 이 기기 저장이 마지막으로 쓰인 시각 (계정 기록과 견줄 때 쓴다)
// 알림에서 이름 부르기: 이름을 넣어 뒀으면 "민준 님, " 처럼 앞에 붙일 말 (없으면 빈칸)
const sir = (tail = ', ') => (save.name ? `${callName(save.name)}${tail}` : '');
let cloudDirty = false;
let reloading = false;
const persist = () => { if (reloading) return; save.savedAt = Date.now(); store.set(SAVE_KEY, JSON.stringify(save)); cloudDirty = true; };

let apiKey = keyStore.load(); // 키는 기본으로 이 탭(sessionStorage)에만 둔다: js/keystore.js
let model = store.get(MODEL_KEY) ?? 'claude-opus-5-5';
// "모두의 Claude": 내 키가 없으면 중계 서버(js/ai-config.js)를 거쳐 Claude를 쓴다. 하루 횟수는 서버가 센다.
// state: ''(없음·확인 전) · on · 꺼진 까닭(limit 내 횟수 끝 · busy 오늘 모두의 분량 끝 · budget 크레딧 끝 · off · net)
const DEVICE_KEY = 'fv_device';
const sharedUrl = (() => {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) ? new URLSearchParams(location.search).get('shared') : null; // 내 컴퓨터에서 시험할 때만
  return String(local ?? sharedAI?.url ?? '').trim().replace(/\/+$/, '');
})();
const sharedInfo = { state: '', left: null, limit: null, designLeft: null, pool: null, user: false, told: '' };
const deviceId = () => {
  let d = store.get(DEVICE_KEY);
  if (!d) { d = crypto.randomUUID?.() ?? `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`; store.set(DEVICE_KEY, d); }
  return d;
};
const sharedLink = {
  url: sharedUrl,
  headers: (kind) => ({ 'x-fv-device': deviceId(), 'x-fv-kind': kind, ...(cloud.user?.token ? { 'x-fv-session': cloud.user.token } : {}) }),
  onLeft(left, designLeft) { sharedInfo.left = left; if (designLeft != null) sharedInfo.designLeft = designLeft; renderBadge(); },
  fail(why, kind) {
    if (why === 'design') { sharedInfo.designLeft = 0; toast('🔨 오늘 모두의 Claude 건물 설계 횟수를 다 썼어요. 체험 모드 설계로 대신 그렸어요. 내일 다시 채워져요.'); return; }
    if (why === 'net' || why === 'bad') { if (kind === 'design') toast('🔨 Claude에 닿지 못해서 체험 모드 설계로 대신 그렸어요.'); return; } // 잠깐의 문제: 이번만 체험 모드 답
    sharedInfo.state = why; if (why === 'limit') sharedInfo.left = 0;
    if (sharedInfo.told !== why) { sharedInfo.told = why; toast(SHARED_WHY[why] ? `✨ ${SHARED_WHY[why]} 지금부터는 체험 모드예요.` : '✨ 모두의 Claude를 지금 쓸 수 없어서 체험 모드로 바꿨어요.'); }
    renderBadge();
  },
};
const SHARED_WHY = {
  limit: '오늘 모두의 Claude 횟수를 다 썼어요. 내일 다시 채워져요.',
  busy: '오늘 모두의 Claude 분량이 다 나갔어요. 내일 다시 채워져요.',
  budget: '모두의 Claude 크레딧이 다 떨어졌어요.',
};
// 지금 공용 서버로 부를 수 있으면 그 연결을, 아니면 null (내 키가 있으면 언제나 내 키가 먼저)
const aiShared = () => (!apiKey && sharedUrl && sharedInfo.state === 'on' ? sharedLink : null);
let sharedCheckedAt = 0; let sharedStoryTried = false;
async function refreshShared() {
  if (!sharedUrl || apiKey) { renderBadge(); return; }
  sharedCheckedAt = Date.now();
  const s = await sharedStatus(sharedLink);
  sharedInfo.state = s.on ? 'on' : (s.why || 'off');
  sharedInfo.left = s.left ?? null; sharedInfo.limit = s.limit ?? null; sharedInfo.designLeft = s.design_left ?? null; sharedInfo.pool = s.pool ?? null; sharedInfo.user = Boolean(s.user);
  renderBadge();
  // 모두의 Claude가 켜졌으면, 아직 시작 안 한 이야기책 이야기는 Claude가 새로 써 준다 (켤 때마다 한 번만)
  const st = save.story;
  if (sharedInfo.state === 'on' && !sharedStoryTried && st && st.by !== 'claude' && !st.done && st.step === 0 && !(save.quest.progs.story > 0)) { sharedStoryTried = true; save.story = null; ensureStory(false); }
}
// 화면으로 돌아왔을 때 10분이 지났으면 다시 확인 (자정에 횟수가 채워지면 체험 모드에서 돌아오게)
document.addEventListener('visibilitychange', () => { if (!document.hidden && sharedUrl && !apiKey && Date.now() - sharedCheckedAt > 600000) refreshShared(); });
let hq = store.get(HQ_KEY) !== '0';
const isTouch = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches);
if (isTouch && store.get(HQ_KEY) === null) hq = false; // 폰은 처음엔 가볍게
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ================= 시간·능력치 계산 =================
const DAY_SECONDS = 720; // 하루 12분, 게임 속 1시간 = 30초
const hourNow = () => (6 + save.clock * 24) % 24;
const nowT = () => save.day + save.clock;
const timeName = (h) => (h >= 5 && h < 11 ? '아침' : h >= 11 && h < 17 ? '낮' : h >= 17 && h < 20 ? '저녁' : '밤');
const outfitOf = () => OUTFITS.find((o) => o.id === save.outfit) ?? OUTFITS[0];
const stat = (k) => save.stats[k].lv + (outfitOf().bonus[k] ?? 0);
const buffVal = (id) => { const b = save.buffs[id]; return b && b.until > nowT() ? b.val : 0; };
const perk = (type) => perkSum(save.keeps, type); // v5.23 우정 증표(♥5)의 능력 합계
const maxHp = () => 100 + 12 * (stat('vit') - 1) + 5 * (save.level - 1) + perk('hp');
const maxEn = () => 100 + 6 * (stat('vit') - 1) + perk('en');
const atkPower = () => SWORDS[save.tools.sword].dmg * (1 + PLUS_ATK * (save.swordPlus ?? 0)) * (1 + 0.08 * (stat('str') - 1)) * (1 + buffVal('atk')) * (1 + perk('atk'));
// 강화: 별조각을 모아 칼과 갑옷을 한 단계씩 단단하게 (실패 없음, 최대 +10)
const PLUS_MAX = 10; const PLUS_ATK = 0.07; const PLUS_DEF = 0.025;
const plusCost = (n, base) => Math.round(base * Math.pow(n + 1, 1.5) / 5) * 5;
const armorDef = () => Math.min(0.65, Math.min(0.6, ARMORS[save.tools.armor].def + PLUS_DEF * (save.armorPlus ?? 0)) + perk('def'));
const swordName = () => `${SWORDS[save.tools.sword].name}${save.swordPlus ? ` +${save.swordPlus}` : ''}`;
const sellMul = () => 1 + 0.03 * (stat('cha') - 1) + perk('sell');
const payMul = () => 1 + 0.04 * (stat('cha') - 1) + perk('pay');
const totalScore = () => save.level + Object.values(save.stats).reduce((s, v) => s + v.lv, 0);
const xpNeed = () => 30 + (save.level - 1) * 35;
// v5.11 던전 레벨 차이: 몬스터 체력·공격은 던전 Lv에 따라 가파르게 (Lv1은 그대로, Lv20은 체력 약 37배·공격 약 6.6배)
// 장비를 잘 갖춘 내 공격력이 Lv1→20 동안 약 20배 자라서, 예전 배율(최대 7.6배)로는 높은 던전일수록 한두 방에 녹았다
const monHpScale = (lv) => 1 + 0.45 * (lv - 1) + 0.075 * (lv - 1) ** 2;
const monDmgScale = (lv) => 1 + 0.18 * (lv - 1) + 0.006 * (lv - 1) ** 2;

// ================= 렌더러 =================
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#cfe8f5', 80, 240);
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
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 240 });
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

// ================= 세계 =================
const village = new THREE.Group(); // 섬 전체 (도시 + 바깥)
const dungeon = new THREE.Group(); // 지금 들어가 있는 던전
scene.add(village, dungeon);
const DUNGEON_X = 800;
dungeon.position.x = DUNGEON_X;
dungeon.visible = false;
const tele = createTelegraphs(dungeon); // 적의 공격 예고
const slowMo = 0; // v4.5: 회피 때 시간이 느려지던 연출은 뺐다 (흐름을 끊어서)
const DASH_T = 0.3; // 구르기 시간

const colliders = { city: [], dungeon: [] };
const nodes = [];
let water = null;
let city = null;
let residents = null;
let parkour = null; // 파쿠르 놀이터 (발판 목록)
let isles = null; // 바다 건너 섬들 (발판·배·보물 상자)
let villa = null; // 무인도 별장 (js/villa.js)
const VILLA_I = islandById(VILLA_ISLE);
// 내가 몰 수 있는 꼬마 자동차
const CAR_HOME = { x: 25.5, z: 20, yaw: Math.PI };
const car = { mesh: null, x: CAR_HOME.x, z: CAR_HOME.z, yaw: CAR_HOME.yaw, v: 0, steer: 0, col: { x: CAR_HOME.x, z: CAR_HOME.z, r: 1.6, h: 1.6 } };
const sky = createSky(scene);
scene.remove(sky.stars); // 아무렇게나 뿌린 별 대신 진짜 별
const starDome = createStarDome(scene);

// 던전 목록 (수련장 빼고 쉬운 것부터): 내 성장·던전 기록·던전 안내에 이 순서로 보인다
const DUN_LIST = Object.entries(DUNGEONS).filter(([, T]) => T.layout !== 'arena').sort((a, b) => a[1].lv - b[1].lv);
// 던전 입구 앞 (들어가고 나오는 자리)
const GATE_SPOT = {};
for (const [id, g] of Object.entries(GATES)) GATE_SPOT[id] = { x: g.x + Math.sin(g.rot) * 5.4, z: g.z + Math.cos(g.rot) * 5.4, rot: g.rot };
GATE_SPOT.sky = { x: SKY.gate.x + Math.sin(SKY.gate.rot) * 5.4, z: SKY.gate.z + Math.cos(SKY.gate.rot) * 5.4, rot: SKY.gate.rot, y: SKY.y };
GATE_SPOT.light = { x: PLACES.lighthouse.x, z: PLACES.lighthouse.z, rot: GATES.light.rot };

function natureFree(x, z, pad = 1, maxH = 13) {
  if (Math.hypot(x, z) > WORLD_R - 12) return false;
  if (inCity(x, z, 4 + pad)) return false;
  if (trailDist(x, z) < 2.8 + pad) return false;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 1.6 + pad) return false;
  if (inFarm(x, z) || HARBORS.some((H) => inRect(x, z, H.dock, 3))) return false;
  for (const g of Object.values(GATES)) if (Math.hypot(x - g.x, z - g.z) < 11 + pad) return false;
  if (Math.hypot(x - 46.5, z - 54) < 10 || Math.hypot(x - 2.5, z - 44) < 5 + pad) return false;
  for (const s of Object.values(SPOTS)) if (Math.hypot(x - s.x, z - s.z) < 3.5 + pad) return false;
  for (const p of Object.values(PLACES)) if (Math.hypot(x - (p.bx ?? p.x), z - (p.bz ?? p.z)) < 7 + pad) return false;
  const h = heightAt(x, z);
  if (h < 0.3 || h > maxH || isBeach(x, z)) return false;
  if (Math.abs(heightAt(x + 1.5, z) - h) > 1.5 || Math.abs(heightAt(x, z + 1.5) - h) > 1.5) return false;
  return true;
}

function addNode(type, area, x, z, mesh, r, item = null) {
  const y = area === 'city' ? heightAt(x, z) : 0;
  mesh.position.set(x, y, z);
  (area === 'city' ? village : dungeon).add(mesh);
  const col = { x, z, r, ref: null };
  const maxHp = type === 'ore' ? 3 : 4;
  const node = { type, item, mesh, x, z, y, area, hp: maxHp, maxHp, alive: true, respawn: 0, col, shake: 0 };
  col.ref = node;
  colliders[area].push(col);
  nodes.push(node);
  return node;
}

// ---------- 잠자는 나무: 여러 그루를 한 덩어리로 합쳐 그리다가, 베기 시작하면 따로 떼어 낸다 ----------
const treeChunks = new Map();
const TREE_CELL = 40;
function treeMesh(t) {
  const g = makeTree(seeded(t.seed), t.kind);
  g.scale.setScalar(t.s); g.rotation.y = t.rot;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function addSleepingTree(t) {
  const key = `${Math.floor(t.x / TREE_CELL)}|${Math.floor(t.z / TREE_CELL)}`;
  const holder = new THREE.Object3D(); holder.scale.setScalar(t.s);
  const col = { x: t.x, z: t.z, r: t.r, ref: null };
  const node = { type: 'tree', item: null, mesh: holder, x: t.x, z: t.z, y: t.y, area: 'city', hp: 4, maxHp: 4, alive: true, respawn: 0, col, shake: 0, sleep: t, chunk: key };
  col.ref = node;
  colliders.city.push(col); nodes.push(node);
  if (!treeChunks.has(key)) treeChunks.set(key, { group: null, list: [] });
  treeChunks.get(key).list.push(node);
}
function rebuildTreeChunk(key) {
  const c = treeChunks.get(key);
  if (c.group) { village.remove(c.group); c.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
  const tmp = new THREE.Group();
  for (const n of c.list) if (n.sleep) { const g = treeMesh(n.sleep); g.position.set(n.x, n.y, n.z); tmp.add(g); }
  c.group = mergeStatic(tmp, TREE_CELL * 2);
  village.add(c.group);
}
function wakeTree(n) {
  const g = treeMesh(n.sleep); compact(g);
  g.position.set(n.x, n.y, n.z);
  village.add(g);
  n.mesh = g; n.sleep = null;
  rebuildTreeChunk(n.chunk);
}

function buildWorld() {
  const rng = seeded(7);
  createTerrain(village);
  water = createWater(village);
  colliders.city.push({ x: POND.x, z: POND.z, r: POND.r - 0.8 });
  city = buildCity(village, rng);
  for (const c of city.colliders) colliders.city.push(c);
  residents = createResidents(village, colliders.city);
  setParkourLevel(save.parkour.level);
  // 바다 건너 섬: 땅, 볼거리, 배, 채집거리
  for (const I of ISLANDS) createIslandTerrain(village, I);
  isles = buildIslands(village, seeded(4242));
  for (const c of isles.colliders) colliders.city.push(c);
  // 무인도 별장: 섬의 나무·바위·소라, 지어 둔 별장과 마당 시설
  villa = createVilla(village, { plats: isles.near(VILLA_I.x, VILLA_I.z) });
  for (const c of villa.colliders) colliders.city.push(c);
  for (const f of villa.forage) addNode('forage', 'city', f.x, f.z, f.mesh, 0.55, f.item);
  villa.apply(save.villa);
  { const frng = seeded(99); for (const f of isles.forage) { const m = makeForage(f.item, frng); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); compact(m); addNode('forage', 'city', f.x, f.z, m, 0.55, f.item); } }
  car.mesh = makeCar('#e2533f');
  car.mesh.rotation.order = 'YXZ';
  car.mesh.position.set(car.x, heightAt(car.x, car.z), car.z); car.mesh.rotation.y = car.yaw;
  village.add(car.mesh);
  colliders.city.push(car.col);

  // 캘 수 있는 나무 (서쪽 속삭임 숲에 빽빽하게, 나머지는 드문드문)
  const shadowOn = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const placeTree = (x, z, kind = null) => { const t = makeTree(rng, kind); compact(t); shadowOn(t); t.scale.setScalar(1 + rng() * 0.35); addNode('tree', 'city', x, z, t, 0.7); };
  const placeRock = (x, z) => { const r = makeRock(rng); compact(r); shadowOn(r); r.scale.setScalar(1 + rng() * 0.4); addNode('rock', 'city', x, z, r, 1.0); };
  const far = (x, z, d) => nodes.every((n) => Math.hypot(n.x - x, n.z - z) > d);
  for (let i = 0, tries = 0; i < 46 && tries < 3000; tries++) {
    const x = -102 + rng() * 48; const z = -36 + rng() * 72;
    if (!natureFree(x, z, 1) || !far(x, z, 3.4)) continue;
    placeTree(x, z, rng() < 0.4 ? 'pine' : null); i++;
  }
  for (let i = 0, tries = 0; i < 30 && tries < 4000; tries++) {
    const a = rng() * Math.PI * 2; const d = 40 + rng() * 62; const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (x < -54 && Math.abs(z) < 36) continue;
    if (!natureFree(x, z, 1) || !far(x, z, 5)) continue;
    placeTree(x, z); i++;
  }
  // 돌 (동쪽 돌무지 언덕에 많이)
  for (let i = 0, tries = 0; i < 20 && tries < 3000; tries++) {
    const x = 56 + rng() * 44; const z = -34 + rng() * 64;
    if (!natureFree(x, z, 1, 16) || !far(x, z, 3.6)) continue;
    placeRock(x, z); i++;
  }
  for (let i = 0, tries = 0; i < 12 && tries < 3000; tries++) {
    const a = rng() * Math.PI * 2; const d = 40 + rng() * 60; const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (!natureFree(x, z, 1) || !far(x, z, 5)) continue;
    placeRock(x, z); i++;
  }
  // 덤불·바위 장식 (한 덩어리로 합쳐서 가볍게). 나무는 아래에서 벨 수 있게 따로 심는다
  const deco = new THREE.Group();
  const wildTrees = [];
  for (let i = 0, tries = 0; i < 150 && tries < 6000; tries++) {
    const a = rng() * Math.PI * 2; const d = 34 + Math.sqrt(rng()) * 80; const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (!natureFree(x, z, 0.5, 24) || !far(x, z, 3)) continue;
    const kind = z < -40 && rng() < 0.75 ? 'pine' : null;
    wildTrees.push({ x, z, y: heightAt(x, z) - 0.2, kind, s: 1.2 + rng() * 0.7, rot: rng() * 6, seed: 1 + Math.floor(rng() * 2147483000), r: 0.6 });
    i++;
  }
  for (let i = 0, tries = 0; i < 80 && tries < 3000; tries++) {
    const a = rng() * Math.PI * 2; const d = 32 + Math.sqrt(rng()) * 78; const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (!natureFree(x, z, 0, 18)) continue;
    const b = makeBush(rng); b.position.set(x, heightAt(x, z), z); b.scale.setScalar(0.9 + rng() * 0.6); deco.add(b); i++;
  }
  for (let i = 0; i < 26; i++) { // 산과 언덕의 바위
    const a = rng() * Math.PI * 2; const d = 60 + rng() * 48; const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 6 || trailDist(x, z) < 6) continue;
    const r = makeRock(rng, '#8d8a86'); r.position.set(x, h - 0.3, z); r.scale.setScalar(1.6 + rng() * 2.2); deco.add(r);
  }
  shadowOn(deco);
  village.add(mergeStatic(deco, 90));
  // 숲·거리의 모든 나무는 똑같이 벨 수 있다. 멀리 있는 나무는 묶어서 가볍게 그리고, 처음 치는 순간 혼자 서는 나무로 바뀐다
  for (const r of villa.rocks) placeRock(r.x, r.z);
  for (const t of [...wildTrees, ...city.trees, ...isles.trees, ...villa.trees]) addSleepingTree(t);
  for (const key of treeChunks.keys()) rebuildTreeChunk(key);

  // 꽃
  const flowerColors = ['#ff6f91', '#ffd23f', '#a78bfa', '#ffffff', '#ff9f43'].map((c) => new THREE.Color(c));
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 7, 5), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 420);
  const m4 = new THREE.Matrix4(); let fn = 0;
  for (let tries = 0; fn < 420 && tries < 4000; tries++) {
    const park = tries % 3 === 0;
    const x = park ? -28 + rng() * 76 : (rng() - 0.5) * 200; const z = park ? 31 + rng() * 32 : (rng() - 0.5) * 200;
    if (!natureFree(x, z, -0.5, 9)) continue;
    m4.makeTranslation(x, heightAt(x, z) + 0.2, z); flowers.setMatrixAt(fn, m4); flowers.setColorAt(fn, flowerColors[fn % 5]); fn++;
  }
  flowers.count = fn; flowers.frustumCulled = false; village.add(flowers);
  grassField = createGrass(village, (x, z) => !inCity(x, z, 1.5) && trailDist(x, z) > 2.4 && Math.hypot(x - POND.x, z - POND.z) > POND.r + 1.2 && !inFarm(x, z) && !isBeach(x, z), isTouch ? 4500 : 11000);

  // 던전 입구 이름표
  for (const [id, g] of Object.entries(GATES)) {
    const T = DUNGEONS[id];
    const l = makeLabel(`${T.emoji} ${T.name} · Lv ${T.lv}`, '#ffd27a');
    l.position.set(g.x, heightAt(g.x, g.z) + (id === 'light' ? 9 : 7.4), g.z); l.scale.set(6.4, 1.6, 1);
    village.add(l);
  }
}

// ================= 던전 상태 =================
const monsters = [];
let D = null; // 지금 던전 (buildDungeon 결과)
const run = { id: null, floor: 0, kills: 0, arena: null, train: null, autoExit: 0, pitShape: null, pitCp: null, firstFight: false };
let joinDue = false; // v5.32: 첫 던전을 끝내고 나왔다 (가입 권유 때 본다)
let coach = null; // v5.32: 조작을 하나씩 알려 주는 안내 (js/coach.js)

// ================= 플레이어 =================
const player = makeHumanoid();
scene.add(player);
const P = {
  area: 'city', facing: Math.PI, vy: 0, onGround: true, attackCd: 0, hurtCd: 0, busy: false, snapCam: true, stepT: 0,
  vx: 0, vz: 0, dashT: 0, dashX: 0, dashZ: 0, spinT: 0, hazCd: 0, slow: 0, work: null, cd: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, 0])),
};
player.traverse((o) => { if (o.isMesh) o.castShadow = true; });
const parcel = box(0.62, 0.5, 0.42, '#c9914f'); parcel.scale.setScalar(0.8); parcel.position.set(0, 0.5, -0.52); parcel.visible = false; player.userData.torso.add(parcel);
P.ride = null; P.plat = null;
{ const tape = box(0.64, 0.1, 0.44, '#e2533f'); tape.position.y = 0; parcel.add(tape); }
const cam = { yaw: Math.PI, pitch: 0.42, dist: isTouch ? 12 : 13 };

function groundAt(x, z) { return P.area === 'city' ? heightAt(x, z) : 0; }
const ox = () => (P.area === 'dungeon' ? DUNGEON_X : 0);
function lp() { return { x: player.position.x - ox(), z: player.position.z }; }
const above = (h = 3.2) => player.position.clone().add(new THREE.Vector3(0, h, 0));

function teleport(area, x, z, facing = null) {
  if (dive.on) diveOff();
  if (P.ride) endRide();
  P.area = area; P.plat = null;
  player.position.set((area === 'dungeon' ? DUNGEON_X : 0) + x, groundAt(x, z), z);
  P.vy = 0; P.vx = 0; P.vz = 0; P.dashT = 0; P.snapCam = true; P.work = null;
  if (facing !== null) { P.facing = facing; player.rotation.y = facing; cam.yaw = facing; }
  village.visible = area === 'city';
  dungeon.visible = area === 'dungeon';
  document.body.classList.toggle('in-dungeon', area === 'dungeon');
  sky.visible = area === 'city';
  if (area !== 'city') starDome.update(0, false, 0, player.position, 0);
  $('dunHud').classList.toggle('hidden', area !== 'dungeon');
  if (area === 'city') { $('bossBar').classList.add('hidden'); lastZone = ''; }
}
function fadeTo(fn) {
  if (fading) return;
  fading = true;
  const f = $('fade');
  f.classList.add('on');
  setTimeout(() => { try { fn(); } finally { fading = false; setTimeout(() => f.classList.remove('on'), 120); } }, 600);
}

// ================= 내가 지은 건물 =================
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
  colliders.city.push(col);
  const lights = [];
  mesh.traverse((o) => { if (o.userData.nightLight) lights.push(o); });
  const b = { rec, mesh, col, bp, lights };
  placed.push(b);
  return b;
}

// ================= 반딧불·별조각·별똥 상자 =================
const FIRE_N = 260;
const fireGeo = new THREE.BufferGeometry();
const firePos = new Float32Array(FIRE_N * 3);
const fireSeed = Array.from({ length: FIRE_N }, (_, i) => {
  let x; let z;
  if (i % 3 === 0) { x = -28 + Math.random() * 76; z = 30 + Math.random() * 34; } // 공원
  else { const a = Math.random() * Math.PI * 2; const d = Math.random() * 88; x = Math.cos(a) * d; z = Math.sin(a) * d; }
  return { x, z, y: Math.max(0, heightAt(x, z)) + 0.6 + Math.random() * 3, p: Math.random() * 10 };
});
fireGeo.setAttribute('position', new THREE.BufferAttribute(firePos, 3));
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,240,150,.8)'); g.addColorStop(1, 'rgba(255,220,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const fireflies = new THREE.Points(fireGeo, new THREE.PointsMaterial({ map: glowTex, color: '#fff38a', size: 0.6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
fireflies.frustumCulled = false;
village.add(fireflies);

const orbs = [];
const orbGeo = new THREE.OctahedronGeometry(0.35, 0);
const orbMat = new THREE.MeshStandardMaterial({ color: '#fff3a0', emissive: '#ffcf33', emissiveIntensity: 2.2 });
function spawnOrbs(n = 16) {
  orbs.forEach((o) => village.remove(o)); orbs.length = 0;
  for (let i = 0, tries = 0; i < n && tries < 800; tries++) {
    const a = Math.random() * Math.PI * 2; const d = 12 + Math.random() * 86;
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    const onStreet = inCity(x, z) && heightAt(x, z) === 0 && Math.hypot(x, z) > PLAZA_R;
    if (!onStreet && !natureFree(x, z, 0, 9) && trailDist(x, z) > 2) continue;
    if (inCity(x, z) && !onStreet) continue;
    const h = heightAt(x, z); if (h < 0) continue;
    const o = new THREE.Mesh(orbGeo, orbMat); o.position.set(x, h + 1, z); o.userData.base = o.position.y;
    village.add(o); orbs.push(o); i++;
  }
}
// 밤사이 떨어진 별똥 상자: 매일 한 곳, 먼 곳에 떨어진다
const CRATE_SPOTS = [[-84, 12], [84, 16], [-8, 96], [30, -52], [-30, -50], [62, 40], [-50, 72], [94, -22], [-96, -12], [42, 82], [-70, -30], [70, -34]];
let crate = null;
function spawnCrate() {
  if (crate) { village.remove(crate.mesh); crate = null; }
  if (!save.crate || save.crate.day !== save.day) save.crate = { day: save.day, i: (save.day * 7 + 3) % CRATE_SPOTS.length, open: false };
  if (save.crate.open) return;
  const [x, z] = CRATE_SPOTS[save.crate.i]; const y = heightAt(x, z);
  const g = new THREE.Group();
  const b = box(1.1, 0.8, 1.1, '#3d5a80'); b.position.y = 0.4; g.add(b);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), orbMat); star.position.y = 1.4; g.add(star);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 46, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe68a', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.y = 23; g.add(beam);
  g.position.set(x, y, z); village.add(g);
  crate = { mesh: g, star, x, z };
}

// 퀘스트·배달 목적지를 알려 주는 빛기둥
function makeBeacon(color, label) {
  const b = new THREE.Group();
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 40, 14, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  col.position.y = 20; b.add(col);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.3, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; b.add(ring); b.userData.ring = ring;
  const mark = makeLabel(label, '#2a1a00', color); mark.scale.set(1.5, 0.38, 1); mark.position.y = 4.4; b.add(mark); b.userData.mark = mark;
  b.visible = false; village.add(b);
  return b;
}
const beacon = makeBeacon('#ffd23f', '❗'); // 퀘스트 목적지
const pinBeacon = makeBeacon('#4ab8ff', '📍'); // 내가 지도에서 고른 곳

// ---- 길 안내 화살표: 고른 곳까지 도로를 따라 바닥에 흐르는 화살표 ----
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 가까우면 곧장, 멀면 도로망을 따라가는 길을 점 목록으로
function planRoute(ax, az, bx, bz) {
  const dockOf = (id, x, z) => (id === 'main' ? nearestHarbor(x, z) : islandById(id)) ?? HARBOR; // 큰 섬은 가장 가까운 항구
  if (P.ride === 'plane' && plane.air) return [[ax, az], [bx, bz]];
  if (P.ride === 'sail' || P.ride === 'plane') { // 바다 위: 땅이 목적지면 그 섬 부두로, 큰 섬은 돌아서
    if (heightAt(bx, bz) >= SEA_Y - 0.7) { const D = dockOf(landOf(bx, bz), bx, bz); bx = D.boat.x; bz = D.boat.z; }
    return seaPath(ax, az, bx, bz);
  }
  if (dive.on || player.position.y > SKY.y - 3) return [[ax, az], [bx, bz]];
  if (heightAt(bx, bz) < SEA_Y - 0.3 && !onDock(bx, bz)) { const D = dockOf(landOf(ax, az), ax, az); bx = D.land.x; bz = D.land.z; } // 바다·하늘이 목적지면 우선 배 타는 곳으로
  { const la = landOf(ax, az); if (la !== landOf(bx, bz)) { const D = dockOf(la, ax, az); bx = D.land.x; bz = D.land.z; } } // 다른 섬이면 우선 배 타는 곳으로
  const direct = Math.hypot(bx - ax, bz - az);
  const straight = [[ax, az], [bx, bz]];
  if (direct < 14 || (!inCity(ax, az, 8) && !inCity(bx, bz, 8) && direct < 70)) return straight;
  const pts = [[ax, az], ...findPath(ax, az, bx, bz)];
  // 바로 옆 도로 한가운데로 꺾는 첫 점은 건너뛴다
  if (pts.length > 2 && Math.hypot(pts[1][0] - ax, pts[1][1] - az) < 5) pts.splice(1, 1);
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len > direct * 2.4 + 25 ? straight : pts;
}
const ROUTE_N = 14; const ROUTE_GAP = 2.6;
const route = { pts: [], t: 9, arrows: [], dir: 0 };
{
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.62); sh.lineTo(0.62, -0.1); sh.lineTo(0.62, -0.52); sh.lineTo(0, 0.2); sh.lineTo(-0.62, -0.52); sh.lineTo(-0.62, -0.1); sh.closePath();
  const geo = new THREE.ShapeGeometry(sh); geo.rotateX(Math.PI / 2); // 바닥에 눕히고 앞(+z)을 가리키게
  for (let i = 0; i < ROUTE_N; i++) {
    const a = new THREE.Group();
    const edge = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
    edge.scale.setScalar(1.34); edge.position.set(0, -0.015, -0.035); a.add(edge);
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#1f8fff', transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide }));
    a.add(fill);
    a.renderOrder = 3; edge.renderOrder = 3; fill.renderOrder = 4;
    a.visible = false; village.add(a);
    route.arrows.push({ g: a, edge, fill });
  }
}
function hideRoute() { for (const a of route.arrows) a.g.visible = false; }
function updateRoute(dt, lx, lz) {
  if (!pin || P.ride === 'boat') { hideRoute(); return; }
  route.t += dt;
  if (route.t > 0.35) { route.t = 0; route.pts = planRoute(lx, lz, pin.x, pin.z); }
  const pts = route.pts; if (pts.length < 2) { hideRoute(); return; }
  pts[0] = [lx, lz];
  let total = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(L); total += L; }
  const at = (d) => { // 길 위에서 d 미터 앞의 점과 방향
    let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
    const L = seg[i] || 1; const t = clamp(d / L, 0, 1);
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t, Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])];
  };
  const vehicle = P.ride === 'sail' || P.ride === 'plane';
  const flow = (elapsed * 3.2) % ROUTE_GAP; const start = vehicle ? 6 : P.ride === 'car' ? 3.4 : 1.8;
  const far = start + ROUTE_GAP * (ROUTE_N - 1);
  for (let i = 0; i < ROUTE_N; i++) {
    const a = route.arrows[i]; const d = start + i * ROUTE_GAP + flow;
    if (d > total - 1.6) { a.g.visible = false; continue; }
    const [x, z, yaw] = at(d);
    a.g.visible = true;
    a.g.position.set(x, P.ride === 'plane' && plane.air ? plane.y - 1.4 : dive.on ? heightAt(x, z) + 0.25 : Math.max(heightAt(x, z), SEA_Y) + 0.2, z);
    a.g.rotation.y = yaw;
    const fade = clamp((d - start) / 1.6, 0, 1) * clamp((far + ROUTE_GAP - d) / (ROUTE_GAP * 4), 0, 1);
    a.fill.material.opacity = fade; a.edge.material.opacity = fade * 0.95;
    a.g.scale.setScalar((vehicle ? 2.2 : P.ride === 'car' ? 1.6 : 1.2) * (1 + 0.1 * Math.sin(elapsed * 6 - i * 0.9)));
  }
  // 화면 위 안내 칩의 화살표: 다음 길목 쪽을 가리킨다 (화면 기준)
  const [nx, nz] = at(Math.min(total, 7));
  const vx = nx - lx; const vz = nz - lz; const ca = cam.yaw + Math.PI;
  const rx = vx * Math.cos(ca) - vz * Math.sin(ca); const ry = vx * Math.sin(ca) + vz * Math.cos(ca);
  route.dir = Math.atan2(rx, -ry);
  $('pinArrow').style.transform = `rotate(${route.dir.toFixed(2)}rad)`;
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
function floatText(pos, text, color = '#ffffff', size = 1) {
  const s = makeLabel(text, color, 'rgba(0,0,0,0)');
  s.scale.set(2.4 * size, 0.6 * size, 1);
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
    if (f.spin) { if (f.obj.rotation.z) f.obj.rotation.x -= f.spin * dt * 0.9; else f.obj.rotation.y -= f.spin * dt; f.mat.opacity = k * 0.9; }
    else if (f.ghost) f.ghost.opacity = 0.45 * k;
    else if (f.grow) { f.obj.scale.setScalar(1 + (1 - k) * f.grow); f.obj.material.opacity = k; }
    else if (!f.shared) f.obj.material.opacity = f.sprite ? Math.min(1, k * 2) : k;
    else f.obj.scale.setScalar(Math.max(0.05, k));
    if (f.life <= 0) {
      scene.remove(f.obj);
      if (f.spin) f.mat.dispose();
      else if (f.ghost) f.ghost.dispose();
      else if (!f.shared) { f.obj.material.map?.dispose(); f.obj.material.dispose(); if (f.ring || f.grow) f.obj.geometry.dispose(); }
      fx.splice(i, 1);
    }
  }
}
let shake = 0;
let hitStop = 0;
let fovKick = 0; // 큰 한 방에 화면이 살짝 당겨졌다 돌아온다
let camLock = false;
let autoRun = false;
const targetMark = makeLabel(isTouch ? '✋' : 'E', '#2a1a00', '#ffd23f');
targetMark.scale.set(1.3, 0.33, 1); targetMark.renderOrder = 12; targetMark.visible = false;
scene.add(targetMark);
// 칼 궤적 (반달 모양)
const slashGeo = new THREE.RingGeometry(1.2, 2.5, 32, 1, -1.2, 2.4);
const fullSlashGeo = new THREE.RingGeometry(1.6, 4.2, 48);
function slashFx(color = '#ffffff', big = false, full = false, style = 0) {
  const m = new THREE.Mesh(full ? fullSlashGeo : slashGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  const holder = new THREE.Group();
  holder.position.copy(player.position).add(new THREE.Vector3(0, 1.3, 0));
  holder.rotation.y = P.facing + Math.PI / 2;
  // style 1: 반대로 베기 · 2: 위에서 내려찍기(세로) · 3: 찌르기(길고 가늘게)
  if (style === 2) { holder.rotation.order = 'YXZ'; holder.rotation.x = 0; holder.rotation.z = -Math.PI / 2 + 0.25; holder.position.y -= 0.2; }
  if (style === 3) { m.scale.set(0.5, 2.6, 1); }
  holder.add(m);
  holder.scale.multiplyScalar((big ? 1.3 : 1) * (style === 2 ? 1.35 : 1));
  scene.add(holder);
  fx.push({ obj: holder, mat: m.material, life: full ? 0.35 : 0.22, max: full ? 0.35 : 0.22, spin: (full ? 16 : 9) * (style === 1 ? -1 : 1) * (style === 3 ? 0.15 : 1) });
}
function sparkFx(pos, color) {
  burst(pos, '#ffffff', 6, 8);
  burst(pos, color, 10, 6);
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff6c0', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.position.copy(pos); scene.add(s);
  fx.push({ obj: s, life: 0.15, max: 0.15, grow: 1.6 });
}
const SWORD_FX = ['#ffffff', '#cfe6ff', '#7fe0ff', '#ffae6a', '#c9a0ff'];

// ================= UI 도우미 =================
function setText(id, t) { const e = $(id); if (e.textContent !== String(t)) e.textContent = t; }
function toast(msg) {
  const e = el('div', 'toast', msg);
  $('toasts').appendChild(e);
  setTimeout(() => e.remove(), 3300);
  const olds = () => [...$('toasts').children].filter((c) => !c.classList.contains('coach')); // 조작 안내 줄은 밀어내지 않는다
  while (olds().length > 4) olds()[0].remove();
}
function banner(title, sub = '', kind = '', ms = 2600) {
  const b = $('banner');
  b.classList.add('hidden'); void b.offsetWidth;
  b.className = `banner hidden${kind ? ` b-${kind}` : ''}`;
  b.replaceChildren(document.createTextNode(title));
  if (sub) b.appendChild(el('small', null, sub));
  b.classList.remove('hidden');
  // 큰 알림은 대화창 위쪽으로, 좁은 화면에서는 미션 창 아래로 (글자끼리 겹치지 않게)
  b.style.top = '';
  const bw = b.offsetWidth; const bh = b.offsetHeight; const bx = innerWidth / 2 - bw / 2; const by = b.offsetTop;
  const hits = (e) => { if (!shown(e)) return null; const r = e.getBoundingClientRect(); return r.left < bx + bw - 2 && r.right > bx + 2 && r.top < by + bh && r.bottom > by ? r : null; };
  const d = hits($('dialog')); const qr = d ? null : hits($('quests'));
  if (d && d.top - bh - 6 >= 4) b.style.top = `${Math.round(d.top - bh - 6)}px`;
  else if (qr && qr.bottom + 8 + bh < innerHeight * 0.72) b.style.top = `${Math.round(qr.bottom + 8)}px`;
  clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), ms);
}
let lastPop = null;
function addItem(name, qty, quiet = false) {
  save.inventory[name] = (save.inventory[name] ?? 0) + qty;
  if (save.inventory[name] <= 0) delete save.inventory[name];
  if (qty > 0) {
    lastPop = name;
    if (!save.seen.includes(name)) { save.seen.push(name); if (!quiet) toast(`${ICON[name] ?? '📦'} ${name}: ${itemInfo(name).lines[0]}`); }
    if (!quiet) floatText(above(), `${ICON[name] ?? '📦'} +${qty}`, '#fff3a0');
    questEvent('gather', name, qty);
    // 이웃이 부탁한 물건을 방금 다 모았으면 알려 준다
    if (residents) for (const n of residents.list) { const q = save.npcs[n.id].quest; if (q && questKind(q) === 'fetch' && q.item === name && save.inventory[name] >= q.qty && save.inventory[name] - qty < q.qty) toast(`✅ ${n.name}의 부탁 물건을 다 모았어요! 가져다주러 가요.`); }
  }
  renderHotbar();
  renderQuests();
  if (!$('invPanel').classList.contains('hidden')) renderInventory();
}
const has = (name, qty) => (save.inventory[name] ?? 0) >= qty;
const canAfford = (cost) => cost.every((c) => has(c.item, c.qty));
function addCoins(n, pos = null) { save.coins += n; if (pos) floatText(pos, `✨+${n}`, '#ffe68a'); }

function updateHud() {
  const mh = maxHp(); const me = maxEn();
  if (save.hp > mh) save.hp = mh;
  if (save.energy > me) save.energy = me;
  const h = hourNow();
  setText('hLv', save.level);
  setText('hDay', `${save.day}일차`);
  setText('hTime', `${timeName(h)} ${Math.floor(h)}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`);
  setText('hTimeIcon', h >= 5 && h < 17 ? '☀️' : h >= 17 && h < 20 ? '🌇' : '🌙');
  setText('hHp', `${Math.round(save.hp)}/${mh}`);
  setText('hEn', `${Math.round(save.energy)}/${me}`);
  setText('hCoins', save.coins);
  setText('hRank', `🏅 ${RANKS[save.rank].name}`);
  setText('hBuffs', Object.values(save.buffs).filter((b) => b.until > nowT()).map((b) => b.icon).join(''));
  $('mHp').style.width = `${(save.hp / mh) * 100}%`;
  $('mEn').style.width = `${(save.energy / me) * 100}%`;
  $('mXp').style.width = `${Math.min(1, save.xp / xpNeed()) * 100}%`;
  updatePowerHud();
}

// ================= 물건 설명 =================
// 물건마다 "어디에 쓰는지"를 데이터에서 뽑아 한 줄씩 만든다
const CRAFT_USE = {};
for (const list of [SWORDS, AXES, ARMORS, RODS]) for (const g of list) for (const k of Object.keys(g.mats ?? {})) (CRAFT_USE[k] ??= []).push(g.name);
const BUILD_USE = new Set(CATALOG.flatMap((b) => b.cost.map((c) => c.item)));
const VILLA_USE = new Set([...VILLA_LEVELS, ...VILLA_DECOS].flatMap((b) => Object.keys(b.mats ?? {})));
const TAG_CLASS = { 먹기: 'eat', 쓰기: 'eat', 재료: 'mat', 선물: 'gift', 팔기: 'sell' };
function itemInfo(name) {
  const lines = []; let tag = '';
  const e = EDIBLE[name];
  if (name === '귀환 깃털') { tag = '쓰기'; lines.push('던전 안에서 쓰면 바로 밖으로 나와요'); }
  if (e) { tag = '먹기'; lines.push(`먹으면 ❤️+${e.hp} ⚡+${e.en}`); }
  if (BUILD_USE.has(name)) { tag ||= '재료'; lines.push('내 집터에서 건물 지을 때 써요'); }
  if (VILLA_USE.has(name)) { tag ||= '재료'; lines.push('무인도 별장을 짓고 꾸밀 때 써요'); }
  if (CRAFT_USE[name]) { tag ||= '재료'; lines.push(`${CRAFT_USE[name].slice(0, 2).join(', ')} 만들 때 써요`); }
  if (GIFT_POWER[name]) { tag ||= '선물'; lines.push(`주민에게 선물하면 ♥+${GIFT_POWER[name]}`); }
  else if (GIFTABLE.includes(name)) lines.push('주민에게 선물할 수 있어요');
  if (SELL[name]) { tag ||= '팔기'; lines.push(`토토 상회에서 ✨${Math.max(1, Math.round(SELL[name] * sellMul()))}에 팔아요`); }
  if (NPC_QUEST_ITEMS.includes(name)) lines.push('주민이 부탁할 때가 있어요');
  if (!lines.length) lines.push('모아 두면 쓸 데가 생겨요');
  return { tag: tag || '재료', lines };
}

// ================= 가방 =================
const usable = (n) => Boolean(EDIBLE[n]) || n === '귀환 깃털';
function useItem(name) {
  if (!has(name, 1) || minigame.active || save.hp <= 0) return;
  if (name === '귀환 깃털') {
    if (P.area !== 'dungeon') { toast('🪶 귀환 깃털은 던전 안에서 써요.'); return; }
    addItem(name, -1); sfx.magic();
    toast('🪶 깃털이 빛나며 밖으로 데려다줘요!');
    leaveDungeon();
    return;
  }
  const e = EDIBLE[name];
  if (!e) return;
  addItem(name, -1);
  const fm = 1 + perk('food'); const fhp = Math.round(e.hp * fm); const fen = Math.round(e.en * fm);
  save.energy = Math.min(maxEn(), save.energy + fen); save.hp = Math.min(maxHp(), save.hp + fhp);
  sfx.pickup();
  floatText(above(3), `❤️+${fhp} ⚡+${fen}`, '#9be89a');
  toast(name === '회복 물약' ? '🧪 물약을 마셨어요!' : `${ICON[name] ?? ''} ${name}을(를) 먹었어요!`);
}
const invEntries = () => Object.entries(save.inventory).filter(([, q]) => q > 0).sort((a, b) => Number(usable(b[0])) - Number(usable(a[0])));

// 아이템 칸은 가방 안으로 옮겼다. 가방이 열려 있으면 내용만 새로 그린다
function renderHotbar() { if (panelOpen('invPanel')) renderInventory(); }
// 숫자 키 1~8: 가방의 그 차례 물건 쓰기
function useSlot(i) {
  const [name] = invEntries()[i] ?? [];
  if (!name) return;
  if (usable(name)) useItem(name); else toast(`${ICON[name] ?? '📦'} ${name}: ${itemInfo(name).lines[0]}`);
}
let invOpenRow = null;
function renderInventory() {
  const grid = $('invGrid');
  grid.replaceChildren();
  const entries = invEntries();
  if (!entries.length) grid.appendChild(el('p', 'hint', '아직 비어 있어요. 나무를 베거나 낚시해 봐요!'));
  let slotNo = 0;
  for (const [name, qty] of entries) {
    const d = el('div', 'inv-cell'); slotNo += 1;
    if (!isTouch && slotNo <= 8 && usable(name)) d.appendChild(el('i', 'num', slotNo));
    const info = itemInfo(name);
    const desc = info.lines.join(' · ');
    d.title = desc;
    d.append(el('span', 'e', ICON[name] ?? '📦'), el('b', null, `${name} × ${qty}`), el('span', `tag ${TAG_CLASS[info.tag]}`, usable(name) ? `눌러서 ${info.tag}` : info.tag), el('small', null, desc));
    if (invOpenRow === name) d.classList.add('open');
    // 쓸 수 있는 물건은 눌러서 쓰고, 나머지는 눌러서 설명을 펼친다
    if (usable(name)) { d.classList.add('usable'); d.addEventListener('click', () => { useItem(name); renderInventory(); }); }
    else d.addEventListener('click', () => { invOpenRow = invOpenRow === name ? null : name; renderInventory(); });
    grid.appendChild(d);
  }
  const ti = $('toolInfo'); ti.replaceChildren();
  for (const t of gearTexts()) ti.appendChild(el('span', null, t));
}
const gearTexts = () => [
  `🗡️ ${swordName()} (공격 ${Math.round(atkPower())})`,
  `🛡️ ${ARMORS[save.tools.armor].name} ${save.armorPlus ? ` +${save.armorPlus}` : ''} (피해 -${Math.round(armorDef() * 100)}%)`,
  `🪓 ${AXES[save.tools.axe].name} (채집 ×${AXES[save.tools.axe].power})`,
  `🎣 ${RODS[save.tools.rod].name}`,
  `👕 ${outfitOf().name}`,
];

let pets = null; // 펫 (js/pets.js). 세상을 다 지은 뒤에 만든다
let skills = null; // 기술 (js/skills.js). 세상을 다 지은 뒤에 만든다
const SLOT_BTN = ['skS0', 'skS1', 'skS2']; // PC 기술 칸 (R·T·V)
const SLOT_TBTN = ['tSpin', 'tBolt', 'tSk3']; // 폰 기술 단추 (첫째·둘째·셋째 칸)
const cdShown = [-1, -1, -1];
const PANELS = ['invPanel', 'buildPanel', 'placePanel', 'statPanel', 'mapPanel', 'ferryPanel', 'villaPanel'];
let placeId = null;
function togglePanel(id, show) {
  const e = $(id);
  const on = show ?? e.classList.contains('hidden');
  PANELS.forEach((p) => $(p).classList.add('hidden'));
  if (on) {
    e.classList.remove('hidden');
    if (id === 'buildPanel') renderBuildList();
    if (id === 'invPanel') renderInventory();
    if (id === 'placePanel') renderPlace();
    if (id === 'ferryPanel') renderFerry();
    if (id === 'villaPanel') renderVilla();
    if (id === 'statPanel') renderStats();
    if (id === 'mapPanel') { $('mapSearch').value = ''; renderFinder(); if (mapView.zoom > 1 && P.area === 'city') { const p = lp(); mapView.cx = p.x; mapView.cz = p.z; } drawBigMap(); requestAnimationFrame(drawBigMap); }
  }
}
const panelOpen = (id) => !$(id).classList.contains('hidden');
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));
// 왼쪽 알림 칩(길 안내·화면 고정·파쿠르·배달)은 언제나 상태 창 바로 아래에 둔다. 상태 창 높이가 화면마다 달라서 직접 잰다.
function placeChips() {
  const r = $('hud').getBoundingClientRect();
  if (!r.height) return;
  $('chips').style.top = `${Math.round(r.bottom + 6)}px`;
  $('chips').style.left = `${Math.round(r.left)}px`;
}
if (window.ResizeObserver) new ResizeObserver(placeChips).observe($('hud'));
window.addEventListener('resize', placeChips);
placeChips();

// ================= v5.3 화면 자리 정리: HUD끼리 겹치지 않게 =================
// 미션 창·가방·던전 표시는 크기가 그때그때 달라서, 서로 닿으면 자리를 비켜 준다.
const hitBox = (a, b, pad = 2) => a.width > 0 && b.width > 0 && a.left < b.right - pad && a.right > b.left + pad && a.top < b.bottom - pad && a.bottom > b.top + pad;
const shown = (e) => e && !e.classList.contains('hidden') && e.getClientRects().length > 0;
let layoutQueued = false;
function queueLayout() { if (layoutQueued) return; layoutQueued = true; requestAnimationFrame(() => { layoutQueued = false; layoutHud(); }); }
function layoutHud() {
  const vw = window.innerWidth; const vh = window.innerHeight;
  const phone = isTouch && (vh <= 500 || vw <= 640);
  const q = $('quests'); const qb = $('qBody'); const tb = document.querySelector('.tbtns');
  const dlg = $('dialog'); const bag = $('invPanel'); const dh = $('dunHud');
  const hudR = $('hud').getBoundingClientRect(); const mapR = document.querySelector('.map-wrap').getBoundingClientRect(); const menuR = $('menuBtn').getBoundingClientRect();
  // 0) 가로 폰: 미션 줄은 상태 창과 ☰ 단추 사이를 꽉 채운다 (두 줄이 되면 지도 왼쪽까지만)
  const bar = isTouch && vh <= 500;
  if (bar && shown(q) && !q.classList.contains('closed')) {
    q.style.left = `${Math.round(hudR.right + 8)}px`;
    q.style.right = `${Math.round(vw - menuR.left + 8)}px`;
    if (q.getBoundingClientRect().bottom > mapR.top - 2) q.style.right = `${Math.round(vw - Math.min(menuR.left, mapR.left) + 8)}px`;
  } else { q.style.left = ''; q.style.right = ''; }
  // 1) 미션 창: 화면 아래로 넘치거나 폰 조작 버튼·대화창을 덮지 않게, 넘치면 창 안에서 스크롤
  q.classList.remove('squeezed', 'tucked');
  if (shown(q) && !q.classList.contains('closed')) {
    const qr = q.getBoundingClientRect();
    let limit = vh - 12;
    for (const e of [isTouch ? tb : null, dlg]) {
      if (!shown(e)) continue;
      const t = e.getBoundingClientRect();
      if (t.left < qr.right - 2 && t.right > qr.left + 2 && t.bottom > qr.top + 30) limit = Math.min(limit, t.top - 8);
    }
    const room = Math.round(limit - qb.getBoundingClientRect().top - 10);
    if (room < 70) { // 자리가 없으면 잠깐 제목 줄만, 그래도 대화창에 걸치면 대화하는 동안 숨긴다
      q.classList.add('squeezed'); qb.style.maxHeight = '';
      if (shown(dlg)) { const a = q.getBoundingClientRect(); const d = dlg.getBoundingClientRect(); if (a.left < d.right - 2 && a.right > d.left + 2 && a.top < d.bottom - 2 && a.bottom > d.top + 2) q.classList.add('tucked'); }
    }
    else qb.style.maxHeight = `${room}px`;
  } else qb.style.maxHeight = '';
  // 2) 가방: PC·패드는 미션 창·지도 왼쪽으로 비키고, 폰은 ☰ 단추와 미션 창 아래까지만 커진다
  if (shown(bag)) {
    bag.style.right = ''; bag.style.bottom = ''; bag.style.maxHeight = '';
    const col = [q, document.querySelector('.map-wrap')].filter(shown).map((e) => e.getBoundingClientRect());
    const br = bag.getBoundingClientRect();
    if (!phone) {
      const hit = [...col, ...(isTouch && shown(tb) ? [tb.getBoundingClientRect()] : [])].filter((r) => hitBox(br, r));
      if (hit.length) {
        bag.style.right = `${Math.round(vw - Math.min(...hit.map((r) => r.left)) + 8)}px`;
        // 비킨 자리에 가방 단추·기술 칸이 있으면 그 위로 올린다
        const b2 = bag.getBoundingClientRect();
        const low = [$('invBtn'), $('skillbar')].filter(shown).map((e) => e.getBoundingClientRect()).filter((r) => hitBox(b2, r));
        if (low.length) { const up = Math.round(vh - Math.min(...low.map((r) => r.top)) + 8); bag.style.bottom = `${up}px`; bag.style.maxHeight = `${Math.max(150, Math.min(b2.height, vh - up - 58))}px`; } // 맨 위 알림 한 줄 자리는 남긴다
      }
    } else {
      let top = $('menuBtn').getBoundingClientRect().bottom + 6;
      if (vw <= 640) for (const r of col) if (r.left < br.right && r.right > br.left) top = Math.max(top, r.bottom + 6); // 세로 폰: 지도·미션 아래
      bag.style.maxHeight = `${Math.max(150, Math.round(br.bottom - top))}px`;
    }
  }
  // 3) 위쪽 가운데에 뜨는 것들(던전 표시 → 보스 체력 → 알림): 상태 창·미션 창에 닿으면 그 아래로, 서로도 차례로
  const ts = $('toasts');
  ts.style.left = ''; ts.style.width = ''; ts.style.minWidth = ''; ts.style.top = ''; ts.style.bottom = '';
  const ts0 = ts.getBoundingClientRect(); const tsTop = ts0.top < vh - ts0.bottom; // 좁은 화면의 알림은 아래쪽에 따로 뜬다
  if (tsTop) {
    const l = hudR.right + 8; let r2 = (shown(q) && !bar ? Math.min(mapR.left, q.getBoundingClientRect().left) : mapR.left) - 8;
    if (phone && shown(bag)) r2 = Math.min(r2, bag.getBoundingClientRect().left - 8);
    ts.style.left = `${Math.round((l + r2) / 2)}px`; ts.style.width = `${Math.round(Math.max(phone ? 130 : 200, Math.min(440, r2 - l)))}px`; ts.style.minWidth = '0';
  }
  let few = false;
  if (!tsTop && isTouch) { // 세로 폰: 알림은 가방 단추(열려 있으면 가방 창) 바로 위에
    const tops = [$('invBtn'), bag].filter(shown).map((e) => e.getBoundingClientRect().top);
    if (tops.length) ts.style.bottom = `${Math.round(vh - Math.min(...tops) + 8)}px`;
    if (shown(q)) { // 미션 창이 거기까지 내려와 있으면 그 왼쪽 빈자리로 좁힌다
      const qr = q.getBoundingClientRect(); const bot = ts.getBoundingClientRect().bottom; const w = Math.round(qr.left - 16);
      if (qr.bottom > bot - 150 && qr.top < bot && w >= 120) { ts.style.left = `${8 + w / 2}px`; ts.style.width = `${w}px`; ts.style.minWidth = '0'; few = true; }
    }
  }
  ts.classList.toggle('few', few); // 좁은 빈자리에서는 최근 알림 두 개만
  const fixedTop = [$('hud'), q, $('chips')];
  const stack = [];
  for (const e of [dh, $('bossBar'), ts]) {
    if (e !== ts && !shown(e)) continue;
    if (e === ts && !tsTop) continue;
    e.style.top = '';
    const r = e.getBoundingClientRect(); const h = e === ts ? Math.max(34, ts.querySelector('.coach')?.offsetHeight ?? 0) : r.height; let top = r.top; // 조작 안내 줄은 보통 알림보다 조금 크다
    for (let pass = 0; pass < 3; pass++) for (const o of [...fixedTop.filter(shown).map((x) => x.getBoundingClientRect()), ...stack]) if (o.width > 0 && o.left < r.right - 2 && o.right > r.left + 2 && o.top < top + h && o.bottom > top) top = o.bottom + 6;
    if (Math.abs(top - r.top) > 1) e.style.top = `${Math.round(top)}px`;
    if (e !== ts) stack.push({ left: r.left, right: r.right, top, bottom: top + h, width: r.width });
  }
  // 4) 가방이 위로 길어져 던전 표시·보스 체력에 닿으면 그 아래까지만
  if (shown(bag)) for (const e of [dh, $('bossBar')]) {
    if (!shown(e)) continue;
    const b = bag.getBoundingClientRect(); const o = e.getBoundingClientRect();
    if (hitBox(b, o)) bag.style.maxHeight = `${Math.max(150, Math.round(b.bottom - o.bottom - 8))}px`;
  }
}
if (window.ResizeObserver) { const ro = new ResizeObserver(queueLayout); for (const e of [$('quests'), $('qBody'), $('hud'), $('chips'), $('invPanel'), $('dunHud'), $('bossBar'), $('dialog'), document.querySelector('.tbtns'), document.querySelector('.map-wrap')]) if (e) ro.observe(e); }
window.addEventListener('resize', queueLayout);
queueLayout();

// ================= 레벨·능력치 =================
function gainXp(n, pos = null) {
  if (n <= 0) return;
  n = Math.max(1, Math.round(n * (1 + 0.04 * (stat('int') - 1) + buffVal('xp') + perk('xp'))));
  save.xp += n;
  if (pos) floatText(pos, `+${n} XP`, '#9fd8ff');
  const pw0 = basePower(); const hp0 = maxHp();
  let leveled = false;
  while (save.xp >= xpNeed()) { save.xp -= xpNeed(); save.level += 1; leveled = true; }
  if (leveled) {
    save.hp = maxHp(); save.energy = maxEn();
    sfx.levelUp();
    banner(`⬆ ${sir(' ')}레벨 업! Lv.${save.level}`, `⚔️ 전투력 ${pw0} → ${basePower()} · ❤️ 최대 체력 ${hp0} → ${maxHp()} · 회복!`, 'lv');
    burst(above(1.5), '#ffe68a', 36, 8);
    levelFx();
    refreshAura(true);
    const unlocked = Object.values(DUNGEONS).find((d) => d.lv === save.level && d.lv > 1 && d.layout !== 'arena');
    if (unlocked) setTimeout(() => toast(`${unlocked.emoji} 이제 "${unlocked.name}"에 들어갈 수 있어요!`), 2800);
    checkQuestDone();
  }
}
function gainStat(k, n, quiet = false) {
  const s = save.stats[k];
  if (s.lv >= 20 || n <= 0) return;
  s.xp += n;
  const pw0 = basePower();
  let up = false;
  while (s.lv < 20 && s.xp >= statNeed(s.lv)) { s.xp -= statNeed(s.lv); s.lv += 1; up = true; }
  if (up) {
    sfx.levelUp();
    const pw1 = basePower();
    banner(`${STATS[k].icon} ${STATS[k].name} Lv.${s.lv}!`, `${STAT_FX[k]()}${pw1 > pw0 ? ` · ⚔️ 전투력 ${pw0} → ${pw1}` : ''}`, 'stat');
    ringFx(player.position.clone(), '#c9a0ff', 4);
    levelFx('#c9a0ff');
    burst(above(1.5), '#c9a0ff', 16, 6);
    checkQuestDone();
  } else if (!quiet) floatText(above(3.8), `${STATS[k].icon}+${n}`, '#d9b8ff');
  if (panelOpen('statPanel')) renderStats();
}
function nextRank() { return RANKS[save.rank + 1] ?? null; }

let bondFold = false;
function renderStats() {
  const body = $('statBody'); body.replaceChildren();
  const nr = nextRank(); const tot = totalScore();
  // 전투력: 숫자 하나로 얼마나 강해졌는지, 던전마다 권장 전투력과 비교
  const pw = basePower(); const at = auraTier(); const nextA = [...AURA].reverse().find((a) => a[0] > save.level);
  const pb = el('div', 'pow-box');
  pb.append(el('b', null, `⚔️ 전투력 ${pw}`), el('span', null, `공격 ${Math.round(atkPower())} · 최대 체력 ${maxHp()} · 받는 피해 -${Math.round(ARMORS[save.tools.armor].def * 100)}%`),
    el('span', null, `${at ? `✨ ${at[2]} 오라` : '오라 없음'}${nextA ? ` · Lv ${nextA[0]}에 ${nextA[2]} 오라` : ''}`));
  const recs = el('div', 'dun-recs');
  for (const [, T] of DUN_LIST) { const r = recPower(T.lv); recs.appendChild(el('i', pw >= r ? 'ok' : pw >= r * 0.8 ? '' : 'hard', `${T.emoji} ${r}`)); }
  pb.appendChild(recs);
  body.appendChild(pb);
  const rb = el('div', 'rank-box');
  rb.append(el('b', null, `🏅 ${RANKS[save.rank].name}`), document.createTextNode(nr ? `성장 점수 ${tot} / ${nr.need} → 다음 칭호 "${nr.name}"${tot >= nr.need ? ' (시청에서 받을 수 있어요!)' : ''}` : `성장 점수 ${tot} · 최고 칭호예요!`));
  if (nr) { const bar = el('div', 'sbar'); const f = el('div'); f.style.width = `${Math.min(1, tot / nr.need) * 100}%`; bar.appendChild(f); rb.appendChild(bar); }
  body.appendChild(rb);
  const wd = el('details', 'ward-fold'); wd.open = ward.open ?? false;
  wd.appendChild(el('summary', null, '👗 옷장 · 갈아입기'));
  wd.addEventListener('toggle', () => { if (ward.open !== wd.open) { ward.open = wd.open; renderStats(); } });
  if (wd.open) wd.appendChild(wardrobeUI(false, renderStats));
  body.appendChild(wd);
  // v5.23 이웃: 누구와 얼마나 친한지, 다음 보상이 무엇인지, 모은 우정 증표
  const bf = el('details', 'ward-fold bond-fold'); bf.open = bondFold;
  const metList = residents.list.filter((r) => save.met.includes(r.id)).sort((a, b) => save.npcs[b.id].friendship - save.npcs[a.id].friendship);
  bf.appendChild(el('summary', null, `💛 이웃 ${metList.length}/${residents.list.length} · 우정 증표 ${save.keeps.length}`));
  bf.addEventListener('toggle', () => { bondFold = bf.open; });
  if (save.keeps.length) { const kt = el('div', 'tags'); for (const id of save.keeps) { const k = BONDS[id]?.keep; if (k) kt.appendChild(el('span', 'keep', `${k.icon} ${k.name} · ${keepText(k)}`)); } bf.appendChild(kt); }
  for (const r of metList) {
    const f = save.npcs[r.id].friendship; const t = bondTier(f);
    const next = bondRewards(r.id, keeperPlace(r.id)).find((x) => x.tier === t + 1);
    const row = el('button', 'bond-line'); row.type = 'button'; row.title = '눌러서 길 안내';
    row.append(el('b', null, `${r.emoji} ${r.name}`), el('span', 'hearts', hearts(f)), el('i', null, TIER_NAME[t]), el('small', null, next ? `다음: ${next.text} (${TIER_AT[next.tier] - f}점 더)` : '모든 보상 받음 ✔'));
    row.addEventListener('click', () => { if (P.area !== 'city') { toast('던전 밖에서 쓸 수 있어요.'); return; } const it = finderList().find((i) => i.name === r.name); if (it) { setPin(it); togglePanel('statPanel', false); } });
    bf.appendChild(row);
  }
  if (!metList.length) bf.appendChild(el('p', 'hint', '이웃에게 말을 걸어 봐요. 친해질수록 선물·할인·특별 부탁이 열려요.'));
  body.appendChild(bf);
  for (const [k, S] of Object.entries(STATS)) {
    const s = save.stats[k]; const bonus = outfitOf().bonus[k] ?? 0;
    const row = el('div', 'stat-row');
    const bar = el('div', 'sbar'); const f = el('div'); f.style.width = `${s.lv >= 20 ? 100 : (s.xp / statNeed(s.lv)) * 100}%`; bar.appendChild(f);
    row.append(el('span', 'si', S.icon), el('b', null, S.name), el('span', 'lv', `Lv ${s.lv}${bonus ? ` +${bonus}` : ''}`), bar, el('small', null, S.desc));
    body.appendChild(row);
  }
  body.appendChild(el('p', 'hint', '💪❤️ 체육관 · 🧠 도서관 · 🏃 도장 · 💬 주민과 대화·알바로 키워요.'));
  body.appendChild(el('h3', null, '🛠️ 장비'));
  const tags = el('div', 'tags'); for (const t of gearTexts()) tags.appendChild(el('span', null, t)); body.appendChild(tags);
  body.appendChild(el('h3', null, '✨ 기술'));
  const sk = el('div', 'tags');
  for (const t of skills.tags()) sk.appendChild(el('span', null, t));
  body.appendChild(sk);
  { const b = el('button', 'ghost', '✨ 기술 고르기'); b.type = 'button'; b.addEventListener('click', () => skills.toggle(true)); body.appendChild(b); }
  body.appendChild(el('h3', null, '🗝️ 던전 기록'));
  const dg = el('div', 'tags');
  for (const [id, T] of DUN_LIST) {
    const rec = save.dun[id];
    dg.appendChild(el('span', null, `${T.emoji} ${T.name} ${rec?.cleared ? '🏆 정복' : rec?.best ? `${rec.best}층` : save.level >= T.lv ? '도전 가능' : `Lv ${T.lv}부터`}`));
  }
  body.appendChild(dg);
  body.appendChild(el('p', 'hint', `🏦 은행 저금 ✨${save.bank}`));
  eggs.renderBook(body); // 비밀 수첩 (이스터에그를 하나라도 찾은 뒤에만 보인다)
}

// ================= 퀘스트 =================
const BOSS_OF = { golem: 'moss', 'slime:king': 'sewer', 'golem:magma': 'ember', 'spider:queen': 'frost', 'wisp:keeper': 'light', 'beetle:stag': 'root', 'golem:crystal': 'crystal', ...CH_BOSS_OF };
// v5.30 미션은 레벨 구간 네 개(장)로 나뉜다 (js/chapters.js). 필수 줄(QLINE.MAIN)은 지금 장에서 아직 안 끝낸 앞의 3개 중에 골라서 하고,
// 예전 미션 가운데 필수에서 빠진 것은 선택 미션(QLINE.SIDE)으로 남는다. 고른 미션이 길 안내를 받는다.
const OPEN_N = 3;
const QLINE = buildQuestLine(QUESTS, 450); // 4장 "전투력 올리기" 목표. 구름 신전 권장(875)은 높아서, 가장 좋은 검·갑옷에 능력치 8쯤이면 닿는 값으로
for (const q of QLINE.SIDE) if (typeof q.obj === 'string') q.obj = OBJ_BY_KEY[q.obj];
const qx = { treasure: null, events: null }; // 미션 진행도를 읽어 올 곳 (세상을 다 지은 뒤에 채운다)
// 예전부터 하던 사람이 이미 지나온 장(보스와 칭호를 끝낸 장)에 남은 새 미션은 save.quest.late에 적어 두고 선택 미션처럼 보여 준다 (장은 넘어간 것으로 친다)
const isLate = (q) => Boolean(save.quest.late?.includes(q.id));
const passed = () => (save.quest.late?.length ? [...save.quest.done, ...save.quest.late] : save.quest.done);
const curChapter = () => chapterOf(QLINE.MAIN, passed());
const mainOpen = () => { const ch = curChapter(); const ps = passed(); return ch ? QLINE.MAIN.filter((q) => q.ch === ch && !ps.includes(q.id)).slice(0, OPEN_N) : []; };
const sideOpen = () => { const ch = curChapter() ?? 99; return [...QLINE.MAIN.filter((q) => isLate(q) && !save.quest.done.includes(q.id)), ...QLINE.SIDE.filter((q) => q.ch <= ch && !save.quest.done.includes(q.id))]; };
function openQuests() { const list = mainOpen(); const sq = storyQuest(); if (sq) list.push(sq); return list; }
// 진행도를 세고 완료를 확인하는 미션: 열린 필수 + 선택 + 오늘의 이야기
function activeQuests() { return [...openQuests(), ...sideOpen()]; }
function currentQuest() { const open = openQuests(); return open.find((q) => q.id === save.quest.pick) ?? sideOpen().find((q) => q.id === save.quest.pick) ?? open[0] ?? null; }
// 네 가지 새 재미(행사·펫·보물·별자리)를 이미 소개했는지. 소개 미션이 열리거나, 이미 써 본 사람이면 true
const introduced = (k) => Boolean(save.intro?.[k]);
function pickQuest(id) { save.quest.pick = id; sfx.pickup(); renderQuests(); const q = currentQuest(); if (q) questIntro(q); persist(); }
function questProgress(q) {
  if (q.story) return save.quest.progs.story ?? 0;
  if (q.type === 'rank') return save.rank;
  if (q.type === 'friends') return Object.values(save.npcs).filter((n) => n.friendship >= 4).length;
  if (q.type === 'floor') return save.dun[q.target]?.best ?? 0;
  if (q.type === 'meet') return save.met.length;
  if (q.type === 'island') return save.isles.seen.length;
  if (q.type === 'villa') return save.villa.lv;
  if (q.type === 'do' && q.target === 'register') return save.registered ? 1 : 0;
  if (q.type === 'build' && placed.length) return q.need;
  if (q.type === 'buildCustom' && placed.some((b) => b.rec.id.startsWith('custom'))) return q.need;
  if (q.type === 'learn') return save.skills.length;
  if (q.type === 'outfit') return save.outfits.length - 1 + save.closet.filter((id) => !WEAR_BY_ID[id]?.earn).length;
  if (q.type === 'kill' && BOSS_OF[q.target] && save.dun[BOSS_OF[q.target]]?.cleared) return q.need;
  // v5.30 장 미션: 저장된 값에서 바로 읽는다 (이미 해 둔 사람은 자동으로 끝난다)
  if (q.type === 'pet') return save.pets?.list?.length ?? 0;
  if (q.type === 'treasure') return qx.treasure?.count() ?? 0;
  if (q.type === 'treasureAt') return DUNE_TREASURES.filter((id) => save.treasure?.found?.[id]).length;
  if (q.type === 'constel') return save.constel?.length ?? 0;
  if (q.type === 'gear') return save.tools.sword + save.tools.armor;
  if (q.type === 'loadout') return (save.loadout ?? []).filter(Boolean).length;
  if (q.type === 'power') return basePower();
  if (q.type === 'isleSeen') return save.isles.seen.includes(q.target) ? q.need : 0;
  if (q.type === 'chestAt') return save.isles.chest[q.target] ? q.need : 0;
  if (q.type === 'event') return Math.max(save.quest.progs[q.id] ?? 0, qx.events?.total() ? 1 : 0);
  if (q.type === 'ride') return Math.max(save.quest.progs[q.id] ?? 0, save.isles.rideDay ? 1 : 0);
  return save.quest.progs[q.id] ?? 0;
}
const evMatch = (want, type, target) => want == null || want === target || (type === 'kill' && typeof target === 'string' && !want.includes(':') && target.split(':')[0] === want);
function questEvent(type, target = null, qty = 1) {
  bountyEvent(type, target, qty);
  npcTaskEvent(type, target, qty);
  for (const q of activeQuests()) if (q.type === type && evMatch(q.target ?? null, type, target)) save.quest.progs[q.id] = (save.quest.progs[q.id] ?? 0) + qty;
  checkQuestDone();
}
let questLock = false;
function checkQuestDone() {
  const q = activeQuests().find((o) => questProgress(o) >= o.need);
  if (q?.story && !questLock) { advanceStory(); renderQuests(); return; }
  if (q && !questLock) {
    questLock = true;
    const wasPick = currentQuest()?.id === q.id;
    const r = q.reward;
    save.coins += r.coins ?? 0;
    for (const [k, v] of Object.entries(r.items ?? {})) addItem(k, v, true);
    sfx.quest();
    banner(save.name ? `✅ ${sir()}미션 완료!` : `✅ 미션 완료! ${q.title}`, `${save.name ? `${q.title} · ` : ''}✨+${r.coins ?? 0}${r.xp ? ` · ⭐+${r.xp}` : ''}${Object.keys(r.items ?? {}).map((k) => ` · ${ICON[k] ?? ''}${k}`).join('')}`, 'win');
    burst(above(1.5), '#9be89a', 22, 6);
    const ch0 = curChapter();
    save.quest.done.push(q.id); delete save.quest.progs[q.id];
    save.quest.idx = save.quest.done.length;
    if (wasPick) save.quest.pick = null;
    questLock = false;
    if (r.xp) setTimeout(() => gainXp(r.xp), 900);
    // 장의 보스를 잡으면 길잡이 반딧불 한 마리가 돌아온다. 장이 끝나면 다음 장(또는 마지막 장면)
    const C = q.side ? null : CHAPTERS[q.ch - 1];
    if (C && q.role === 'boss') { storySay(`🔆 ${C.fly}가 돌아왔어요! (${fliesBack(QLINE.MAIN, save.quest.done)}/${CHAPTERS.length})`, C.back, 'win'); refreshFlies(true); }
    const ch1 = curChapter();
    if (!q.side && ch1 !== ch0) { if (ch1) chapterCheck(); else storySay(FINALE.title, FINALE.sub, 'win'); }
    const next = currentQuest();
    if (next && wasPick && ch1 === ch0 && !(C && q.role === 'boss')) setTimeout(() => questIntro(next), 2800);
    persist();
    setTimeout(checkQuestDone, 1500); // 이미 조건을 채운 다른 미션
  }
  renderQuests();
}
function goalPos() {
  if (job) return { x: job.x, z: job.z };
  const t = questTarget();
  return t ? { x: t.x, z: t.z } : null;
}
// 미션을 어디서 하는지: 가게·던전 입구, 아니면 가장 가까운 주민·나무, 집터
function gateWhere(id) { const g = GATE_SPOT[id]; const T = DUNGEONS[id]; return g ? { x: g.x, z: g.z, name: T.name, emoji: T.emoji, lock: save.level < T.lv ? T.lv : 0, rec: recPower(T.lv) } : null; }
function nearestNpc(skip = () => false) {
  const { x, z } = lp(); let best = null; let bd = Infinity;
  for (const n of residents.list) { if (n.state === 'inside' || skip(n)) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
  return best ? { x: best.x, z: best.z, name: `가까운 주민 ${best.name}`, emoji: best.emoji, track: () => best } : null;
}
function nearestNode(want) {
  const { x, z } = lp(); let best = null; let bd = Infinity;
  for (const n of nodes) { if (!n.alive || n.area !== 'city' || n.type !== want) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
  return best ? { x: best.x, z: best.z, name: want === 'tree' ? '가까운 나무' : '가까운 바위', emoji: want === 'tree' ? '🌳' : '🪨' } : null;
}
const MAIN_DUNS = ['moss', 'sewer', 'root', 'ember', 'frost', 'crystal', 'light']; // 큰 섬 던전 (쉬운 것부터)
// v5.3 목표(js/missions.js OBJ)를 어디서 하는지
function objWhere(o) {
  const w = o?.where; if (!w || !residents) return null;
  if (w.gate) {
    const open = MAIN_DUNS.filter((id) => DUNGEONS[id].lv <= save.level);
    if (w.gate !== '*') return gateWhere(open.find((id) => DUNGEONS[id].mobs.some(([m]) => m.split(':')[0] === w.gate)) ?? MAIN_DUNS.find((id) => DUNGEONS[id].mobs.some(([m]) => m.split(':')[0] === w.gate)) ?? 'moss');
    return gateWhere([...open].reverse().find((id) => recPower(DUNGEONS[id].lv) <= basePower()) ?? 'moss');
  }
  if (w.dungeon) return gateWhere(w.dungeon);
  if (w.place && PLACES[w.place]) { const p = PLACES[w.place]; return { x: p.x, z: p.z, name: p.name, emoji: p.emoji }; }
  if (w.spot) { const sp = SPOT_BY_ID[w.spot]; return { x: sp.x, z: sp.z, name: sp.name, emoji: sp.emoji }; }
  if (w.harbor) { const p = lp(); const H = nearestHarbor(p.x, p.z); return { x: H.land.x, z: H.land.z, name: H.name, emoji: '⛵' }; } // 가장 가까운 항구
  if (w.find) { const it = finderList().find((i) => i.name === w.find); if (!it) return null; const pp = it.track ? it.track() : it; return { x: pp.x, z: pp.z, name: it.name, emoji: it.emoji, track: it.track }; }
  if (w.npc) { const n = residents.list.find((r) => r.id === w.npc); return n ? { x: n.x, z: n.z, name: n.name, emoji: n.emoji, track: () => n } : null; }
  if (w.npcAny) return nearestNpc();
  if (w.node) return nearestNode(w.node);
  return null;
}
function questTarget(q = currentQuest()) {
  if (!q || !residents) return null;
  if (q.obj) return objWhere(q.obj);
  const { x, z } = lp();
  if (q.isle) { const t = isleWhere(q, x, z); if (t) return t; }
  if (q.type === 'pet' && pets) return { x: pets.SH.x, z: pets.SH.z + 3, name: '꼬리별 쉼터', emoji: '🐾' };
  if (q.type === 'constel') { const sp = SPOT_BY_ID.scope; return { x: sp.x, z: sp.z, name: sp.name, emoji: sp.emoji }; }
  if (q.type === 'loadout') { const p = PLACES.dojo; return { x: p.x, z: p.z, name: p.name, emoji: p.emoji }; }
  if (q.type === 'treasure' && qx.treasure) { const t = nearestTreasure((u) => u.set === 'city') ?? nearestTreasure(); if (t) return t; }
  if (q.type === 'event' && qx.events) { const t = eventWhere(); if (t) return t; }
  if (q.goal?.startsWith('gate:')) return gateWhere(q.goal.slice(5));
  if (q.goal && PLACES[q.goal]) { const p = PLACES[q.goal]; return { x: p.x, z: p.z, name: p.name, emoji: p.emoji }; }
  if (q.type === 'meet' || q.type === 'friends') return nearestNpc((n) => (q.type === 'meet' && save.met.includes(n.id)) || (q.type === 'friends' && save.npcs[n.id].friendship >= 4));
  if (q.type === 'gather') return nearestNode(q.target === '돌' ? 'rock' : 'tree');
  if (q.type === 'build' || q.type === 'buildCustom') return { x: 36, z: 14, name: '내 집터', emoji: '🔨' };
  const H = nearestHarbor(x, z);
  if (q.type === 'island' || q.type === 'isleChest') return { x: H.land.x, z: H.land.z, name: H.name, emoji: '⛵' };
  if (q.type === 'villa') { const d = villa.doorPos; return landOf(x, z) === VILLA_ISLE ? { x: d.x, z: d.z, name: '내 별장', emoji: '🏝️' } : { x: H.land.x, z: H.land.z, name: `${H.name} → 🏝️ ${VILLA_I.name}`, emoji: '⛵' }; }
  if (q.type === 'learn') { const p = PLACES.dojo; return { x: p.x, z: p.z, name: p.name, emoji: p.emoji }; }
  return null;
}
// v5.30 장 미션의 "어디": 그 섬에 있지 않으면 가까운 항구부터, 섬에 닿으면 할 일이 있는 자리
function isleWhere(q, x, z) {
  if (q.isle === 'sky') return { x: SKY.x, z: SKY.z, name: `비행기로 ${SKY.name}`, emoji: SKY.emoji };
  const I = islandById(q.isle); if (!I) return null;
  if (landOf(x, z) !== q.isle) return { x: I.land.x, z: I.land.z, name: `배 타고 ${I.name}`, emoji: I.emoji }; // 길 안내가 가까운 항구부터 이어 준다
  if (q.type === 'ride' && isles?.rides?.length) { const R = [...isles.rides].sort((u, v) => Math.hypot(u.board.x - x, u.board.z - z) - Math.hypot(v.board.x - x, v.board.z - z))[0]; return { x: R.board.x, z: R.board.z, name: R.name, emoji: R.emoji }; }
  if (q.type === 'chestAt') { const c = isles?.chests?.find((k) => k.id === q.target); if (c) return { x: c.x, z: c.z, name: '섬 보물 상자', emoji: '🎁' }; }
  if (q.type === 'treasureAt') return nearestTreasure((u) => DUNE_TREASURES.includes(u.id));
  return null;
}
// 아직 못 찾은 보물 가운데 가장 가까운 것의 "근처" (정확한 자리는 안 알려 준다)
function nearestTreasure(ok = () => true) {
  const T = qx.treasure; if (!T) return null;
  const { x, z } = lp(); let best = null; let bd = Infinity;
  for (const u of T.list) { if (T.has(u.id) || u.sea || u.y === 'sky' || !ok(u)) continue; const d = Math.hypot(u.x - x, u.z - z); if (d < bd) { bd = d; best = u; } }
  return best ? { ...T.pinSpot(best), name: '보물 단서', emoji: '💎' } : null;
}
// 오늘 아직 안 한 행사가 열리는 곳 (지금 열려 있는 것부터)
function eventWhere() {
  const E = qx.events; const st = E.state();
  const list = E.today().filter((e) => !st.done[e.id]); if (!list.length) return null;
  const e = list.find((k) => E.run[k.id]) ?? list[0];
  let w = null; try { w = E.H[e.id]?.where?.(E.run[e.id]); } catch { w = null; }
  return w && Number.isFinite(w.x) ? { x: w.x, z: w.z, name: `${e.name}${E.run[e.id] ? '' : ` (${e.from}시부터)`}`, emoji: e.icon } : null;
}
// ---------- 이야기 알림: 다른 알림이 지나간 뒤에 하나씩, 읽을 만큼 길게 ----------
const storyQ = []; let storyQT = 0;
function storySay(title, sub = '', kind = 'quest') { storyQ.push([title, sub, kind]); storyQT = Math.max(storyQT, 2.9); }
function storyStep(dt) {
  if (!storyQ.length) return;
  storyQT -= dt; if (storyQT > 0 || !quietNow() || P.area !== 'city' && storyQ[0][2] !== 'win') return;
  const [title, sub, kind] = storyQ.shift(); storyQT = 5.6;
  sfx.quest(); banner(title, sub, kind, 5200);
}
// 장이 열릴 때 한 번: 루미가 이번 장의 이야기를 들려준다 (1장은 첫 미션을 끝낸 뒤에)
function chapterCheck() {
  const ch = curChapter(); if (!ch) return;
  save.chap ??= { seen: {} }; save.chap.seen ??= {};
  if (save.chap.seen[ch] || (ch === 1 && !save.quest.done.length)) return;
  save.chap.seen[ch] = save.day;
  const C = CHAPTERS[ch - 1];
  storySay(`🔆 ${ch}장 · ${C.name}`, C.intro, 'quest');
  persist();
}
// 네 가지 새 재미는 그 장의 소개 미션이 열릴 때 한 번만 소개한다. 이미 써 본 사람에게는 소개 없이 켜 둔다
function introCheck() {
  const I = (save.intro ??= {}); let changed = false;
  const legacy = { pet: (save.pets?.list?.length ?? 0) > 0, event: (qx.events?.total() ?? 0) > 0, treasure: (qx.treasure?.count() ?? 0) > 0, stars: (save.constel?.length ?? 0) > 0 };
  for (const [k, on] of Object.entries(legacy)) if (on && !I[k]) { I[k] = save.day; changed = true; }
  for (const q of mainOpen()) {
    if (!q.intro || I[q.intro]) continue;
    I[q.intro] = save.day; changed = true;
    const T = INTROS[q.intro]; storySay(`${T.icon} ${T.title}`, T.sub(isTouch), 'quest');
  }
  if (changed) { updateIntroUi(); persist(); }
}
function updateIntroUi() {
  for (const k of ['pet', 'event', 'treasure']) document.body.classList.toggle(`noi-${k}`, !introduced(k));
}
// 저장된 값으로 끝나는 미션(펫 입양·보물·칭호 등)이 있어서, 조금씩 쉬어 가며 다시 확인한다
let qPollT = 2; let qSig = '';
function pollQuests(dt) {
  qPollT -= dt; if (qPollT > 0 || !residents) return; qPollT = 1.2;
  chapterCheck(); introCheck();
  if (!questLock && activeQuests().some((o) => !o.story && questProgress(o) >= o.need)) { checkQuestDone(); qPollT = 3; return; }
  const cq = currentQuest(); const sig = `${cq?.id}:${cq ? questProgress(cq) : ''}:${sideOpen().length}`;
  if (sig !== qSig) { qSig = sig; renderQuests(); }
}
// 미션 줄이 바뀐 뒤 처음 켰을 때 한 번: 이미 해 둔 일로 끝나는 미션을 조용히 넘기고 보상은 묶어서 한 번에 준다
function settleQuests() {
  save.chap ??= { seen: {} }; save.chap.seen ??= {}; save.intro ??= {};
  if (save.questV === 2) { updateIntroUi(); refreshFlies(); return; }
  save.questV = 2;
  const fresh = !save.quest.done.length && save.level === 1;
  if (!fresh) {
    const sum = { coins: 0, xp: 0, items: {}, n: 0 };
    const finish = (q) => {
      save.quest.done.push(q.id); delete save.quest.progs[q.id]; sum.n += 1;
      sum.coins += q.reward.coins ?? 0; sum.xp += q.reward.xp ?? 0;
      for (const [k, v] of Object.entries(q.reward.items ?? {})) sum.items[k] = (sum.items[k] ?? 0) + v;
      if (q.intro) save.intro[q.intro] ??= save.day;
    };
    for (let i = 0; i < 120; i++) {
      const q = [...mainOpen(), ...sideOpen()].find((o) => questProgress(o) >= o.need);
      if (q) { finish(q); continue; }
      // 이 장의 보스와 칭호를 이미 끝낸 사람은 다음 장으로. 남은 새 미션은 선택 미션으로 돌린다
      const ch = curChapter(); if (!ch) break;
      const inCh = QLINE.MAIN.filter((o) => o.ch === ch); const ends = inCh.filter((o) => o.role === 'boss' || o.role === 'end');
      if (!ends.length || !ends.every((o) => save.quest.done.includes(o.id) || questProgress(o) >= o.need)) break;
      for (const o of ends) if (!save.quest.done.includes(o.id)) finish(o);
      save.quest.late ??= [];
      for (const o of inCh) if (!save.quest.done.includes(o.id)) { save.quest.late.push(o.id); if (o.intro) save.intro[o.intro] ??= save.day; }
    }
    const ch = curChapter() ?? CHAPTERS.length + 1;
    for (let n = 1; n < ch; n++) save.chap.seen[n] ??= save.day;
    save.quest.idx = save.quest.done.length;
    if (!activeQuests().some((o) => o.id === save.quest.pick)) save.quest.pick = null;
    if (sum.n) {
      save.coins += sum.coins; for (const [k, v] of Object.entries(sum.items)) addItem(k, v, true);
      storySay('🔆 미션이 네 구간으로 새로 짜였어요', `이미 해 둔 일 ${sum.n}개 완료 · ✨+${sum.coins} · ⭐+${sum.xp} · 끝낸 기록은 그대로예요`, 'win');
      if (sum.xp) setTimeout(() => gainXp(sum.xp), 3400);
    } else storySay('🔆 미션이 네 구간으로 새로 짜였어요', '끝낸 기록은 그대로예요. 미션 창에서 지금 구간을 확인해요.', 'quest');
  }
  updateIntroUi(); refreshFlies(); persist();
}
// 새 미션을 시작할 때: 무엇을, 어디서 하는지 크게 알려 준다
function questIntro(q) {
  const t = questTarget(q);
  banner(q.story ? `📖 ${q.title} · ${q.stepNo}/${q.stepN}` : `🎯 ${q.title}`, `${q.story ? '' : sir(' 새 미션 · ')}${t ? `📍 ${t.emoji} ${t.name} · ` : ''}${q.desc}`, 'quest');
}

// ================= v5.3 오늘의 이야기: 세 걸음짜리 작은 이야기 =================
// 키가 있으면 Claude가 그날 이야기를 새로 쓰고, 없으면 이야기책(js/missions.js)에서 꺼낸다.
const storyCtx = () => ({ lv: save.level, sea: save.isles.seen.length > 0, night: isNightNow(), stars: introduced('stars') });
function storyQuest() {
  const st = save.story; if (!st || st.done || !Array.isArray(st.steps)) return null;
  const sp = st.steps[st.step]; const o = OBJ_BY_KEY[sp?.key]; if (!o) return null;
  const last = st.step === st.steps.length - 1;
  return { id: 'story', story: true, title: st.title, desc: sp.text, type: o.type, target: o.target, need: sp.n, obj: o, reward: last ? storyReward(save.level) : { coins: 0, xp: 12 }, stepNo: st.step + 1, stepN: st.steps.length };
}
function advanceStory() {
  const st = save.story; const wasPick = currentQuest()?.id === 'story';
  delete save.quest.progs.story;
  sfx.quest();
  if (st.step < st.steps.length - 1) {
    st.step += 1;
    const nq = storyQuest(); const t = questTarget(nq);
    banner(`📖 ${st.title} · ${st.step + 1}/${st.steps.length}`, `${t ? `📍 ${t.emoji} ${t.name} · ` : ''}${nq.desc}`, 'quest');
    setTimeout(() => gainXp(12), 900);
  } else {
    const r = storyReward(save.level);
    st.done = true; save.storyLog = [...(save.storyLog ?? []), st.id].slice(-10);
    save.coins += r.coins; for (const [k, v] of Object.entries(r.items ?? {})) addItem(k, v, true);
    banner(`📖 ${sir()}이야기 끝! ${st.title}`, `${st.outro ? `${st.outro} · ` : ''}✨+${r.coins} · ⭐+${r.xp}`, 'win');
    burst(above(1.5), '#ffd9a0', 26, 6);
    if (wasPick) save.quest.pick = null;
    setTimeout(() => gainXp(r.xp), 900);
  }
  persist();
  setTimeout(checkQuestDone, 1500);
}
let guildOpen = false; let sideListOpen = false;
let storyBusy = false;
function ensureStory(announce = true) {
  const st = save.story;
  if (storyBusy || (st && Array.isArray(st.steps) && (!st.done || st.day >= save.day))) return;
  const start = (story) => {
    save.story = { ...story, day: save.day, done: false }; delete save.quest.progs.story;
    renderQuests(); persist();
    if (announce) setTimeout(() => { if (!save.story.done) banner(`📖 ${sir('의 ')}오늘의 이야기: ${save.story.title}`, save.story.intro, 'quest'); }, 4200);
  };
  const recent = save.storyLog ?? [];
  const shared = aiShared();
  if (!apiKey && !shared) { start(bookStory(storyCtx(), recent)); return; }
  storyBusy = true; renderQuests();
  writeStory({ apiKey, model, shared, player: { ...(save.name ? { name: save.name } : {}), level: save.level, title: RANKS[save.rank].name, day: save.day, been_to_sea: save.isles.seen.length > 0 }, objectives: storyObjectives(storyCtx()), recentTitles: save.storyTitles ?? [] })
    .then((res) => { const made = storyFromAI(res, storyCtx()); if (!made) throw new GameAIError('이야기를 읽지 못했어요.'); save.storyTitles = [...(save.storyTitles ?? []), made.title].slice(-8); start(made); })
    .catch((err) => { console.error(err); start(bookStory(storyCtx(), recent)); if (!shared) toast(`📖 Claude가 이야기를 못 써서 이야기책에서 꺼냈어요. (${err instanceof GameAIError ? err.message : '연결 문제'})`); })
    .finally(() => { storyBusy = false; renderQuests(); });
}

// ================= v5.3 이웃의 부탁: 가져오기 말고도 전해 주기·해 보기·찾아 주기 =================
const questKind = (q) => q?.kind ?? 'fetch';
// 부탁을 다 했는지 (전해 주기는 받는 사람에게 가면 끝나서 "다 했다"가 따로 없다)
function npcQuestReady(q) {
  if (!q) return false;
  const k = questKind(q);
  return k === 'task' ? q.prog >= q.qty : k === 'find' ? Boolean(q.found) : k === 'deliver' ? false : has(q.item, q.qty);
}
// 할 일 목록 한 줄: 무엇을 얼마나 했는지
function npcQuestStatus(q) {
  const k = questKind(q);
  if (k === 'task') return `${npcQuestText(q)} · ${Math.min(q.prog, q.qty)}/${q.qty}`;
  if (k === 'find') return q.found ? `🔎 ${q.thing} 찾았어요!` : npcQuestText(q);
  if (k === 'deliver') return npcQuestText(q);
  return `${ICON[q.item] ?? ''} ${q.item} ${Math.min(save.inventory[q.item] ?? 0, q.qty)}/${q.qty}`;
}
function npcTaskEvent(type, target, qty) {
  if (!residents) return;
  for (const n of residents.list) {
    const q = save.npcs[n.id].quest;
    if (!q || q.kind !== 'task' || q.prog >= q.qty || q.type !== type || !evMatch(q.target ?? null, type, target)) continue;
    q.prog = Math.min(q.qty, q.prog + qty);
    if (q.prog >= q.qty) toast(`✅ ${n.name}의 부탁을 다 했어요! 돌아가서 알려 줘요.`);
  }
}
// 이 주민에게 전해 줄 물건을 들고 있나 (다른 이웃이 맡긴 것)
const deliveryFor = (npc) => residents.list.find((n) => { const q = save.npcs[n.id].quest; return q?.kind === 'deliver' && q.to === npc.id; }) ?? null;
// 잃어버린 물건: 부탁을 받으면 그 근처에 반짝이며 놓인다
const lostMeshes = new Map();
function makeLost() {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), new THREE.MeshStandardMaterial({ color: '#ffe27a', emissive: '#ffb300', emissiveIntensity: 1.4, roughness: 0.3 }));
  gem.position.y = 0.9; g.add(gem);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, 7, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 3.6; g.add(beam);
  g.userData.gem = gem;
  return g;
}
function placeLost(q) { // 물이나 건물 속이 아닌 자리로
  const sp = SPOT_BY_ID[q.spot];
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2; const r = 4 + Math.random() * 8;
    const [x, z] = pushOut(sp.x + Math.cos(a) * r, sp.z + Math.sin(a) * r, 0.8, colliders.city);
    if (heightAt(x, z) > SEA_Y + 0.4) { q.x = Math.round(x * 10) / 10; q.z = Math.round(z * 10) / 10; return; }
  }
  q.x = sp.x; q.z = sp.z;
}
function syncLost() {
  if (!residents) return;
  for (const [id, m] of lostMeshes) { const q = save.npcs[id]?.quest; if (!q || q.kind !== 'find' || q.found) { village.remove(m); lostMeshes.delete(id); } }
  for (const n of residents.list) {
    const q = save.npcs[n.id].quest;
    if (q?.kind !== 'find' || q.found || lostMeshes.has(n.id)) continue;
    const m = makeLost(); m.position.set(q.x, heightAt(q.x, q.z), q.z); village.add(m); lostMeshes.set(n.id, m);
  }
}
let visitT = 0;
function updateErrands(dt, t, lx, lz) {
  for (const [id, m] of lostMeshes) {
    m.userData.gem.rotation.y = t * 2; m.userData.gem.position.y = 0.9 + Math.sin(t * 3) * 0.15;
    if (Math.hypot(m.position.x - lx, m.position.z - lz) < 1.9) {
      const q = save.npcs[id].quest; const n = residents.list.find((r) => r.id === id);
      q.found = true; sfx.quest(); burst(m.position.clone().add(new THREE.Vector3(0, 1, 0)), '#ffe27a', 18, 5);
      toast(`🔎 ${q.thing}! ${n.name}에게 돌려주러 가요.`);
      syncLost(); renderQuests(); persist();
    }
  }
  visitT -= dt; if (visitT > 0) return; visitT = 0.4;
  for (const sp of VISIT_SPOTS) {
    if (Math.hypot(sp.x - lx, sp.z - lz) > VISIT_R || !visitWanted(sp.id)) continue;
    toast(`📍 ${sp.emoji} ${sp.name}에 도착했어요!`);
    questEvent('visit', sp.id);
  }
}
function visitWanted(id) {
  const sq = storyQuest(); if (sq && sq.type === 'visit' && sq.target === id) return true;
  if (save.bounty.day === save.day && save.bounty.list.some((b) => b.type === 'visit' && b.target === id && !b.done && b.prog < b.need)) return true;
  return residents.list.some((n) => { const q = save.npcs[n.id].quest; return q?.kind === 'task' && q.type === 'visit' && q.target === id && q.prog < q.qty; });
}
// 던전에서 기술을 실제로 썼을 때 (수련장에서는 수련 기록으로, 밖에서는 미션으로 센다)
function moveEvent(name) { if (run.train) drill.event(name); else questEvent('move', name); }

// ================= v4.5 강해지는 느낌: 전투력·레벨업 연출·오라 =================
// 전투력 = 공격(무기×힘) + 버티는 힘(최대 체력÷받는 피해) + 민첩. 먹은 버프는 빼고 센다
function basePower() {
  const atk = SWORDS[save.tools.sword].dmg * (1 + PLUS_ATK * (save.swordPlus ?? 0)) * (1 + 0.08 * (stat('str') - 1));
  return Math.round(atk * 3 + (maxHp() * 0.5) / (1 - armorDef()) + stat('agi') * 2);
}
// 던전마다 권장 전투력 (그 레벨쯤 장비·능력치를 갖췄을 때)
function recPower(lv) { return Math.round(60 + 22 * (lv - 1) + 1.1 * (lv - 1) ** 2); }
let shownPow = 0;
function updatePowerHud() {
  const pw = basePower();
  if (pw === shownPow) return;
  if (shownPow && pw > shownPow && save.hp > 0) {
    const e = $('hPowBox'); e.classList.remove('up'); void e.offsetWidth; e.classList.add('up');
    floatText(above(4.4), `⚔️ 전투력 +${pw - shownPow}`, '#ffb347', 1.15);
  }
  shownPow = pw; setText('hPow', pw);
}
// 능력치가 오르면 실제로 무엇이 좋아졌는지
const STAT_FX = {
  str: () => `공격력 +${8 * (stat('str') - 1)}% · 나무·돌 더 빨리`,
  vit: () => `최대 체력 ${maxHp()} · 기운 ${maxEn()}`,
  int: () => `경험치 +${4 * (stat('int') - 1)}% · 반딧불 탄 더 세게`,
  cha: () => `파는 값 +${3 * (stat('cha') - 1)}% · 알바비 +${4 * (stat('cha') - 1)}%`,
  agi: () => `달리기 +${Math.round(Math.min(30, 1.5 * (stat('agi') - 1)))}% · 치명타 ${5 + stat('agi')}%`,
};
// 레벨 업: 발밑에서 금빛 기둥이 솟고 화면이 번쩍
function levelFx(color = '#ffe68a') {
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 9, 24, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  col.position.copy(player.position); col.position.y += 4.5;
  scene.add(col);
  fx.push({ obj: col, life: 1.1, max: 1.1, grow: 0.35 });
  for (let i = 0; i < 3; i++) setTimeout(() => ringFx(player.position.clone(), color, 4 + i * 2), i * 160);
  const f = $('lvFlash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  shake = Math.max(shake, 0.25);
}
// 레벨이 오를수록 발밑 오라와 무기 빛이 바뀐다 (Lv 5 초록 → 10 파랑 → 15 보라 → 20 금빛)
const AURA = [[20, '#ffd23f', '금빛'], [15, '#c08aff', '보랏빛'], [10, '#5ac8ff', '파란'], [5, '#7dff9a', '초록']];
const auraTier = (lv = save.level) => AURA.find((a) => lv >= a[0]) ?? null;
const aura = new THREE.Group();
const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 48), new THREE.MeshBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 0.06; aura.add(auraRing);
const auraDisc = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ map: glowTex, color: '#7dff9a', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
auraDisc.rotation.x = -Math.PI / 2; auraDisc.position.y = 0.04; aura.add(auraDisc);
const auraSparks = [];
for (let i = 0; i < 9; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#7dff9a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.setScalar(0.28); sp.userData.ph = i / 9; aura.add(sp); auraSparks.push(sp); }
aura.visible = false;
player.add(aura);
auraRing.onBeforeRender = () => {
  const t = performance.now() / 1000;
  auraRing.rotation.z = t * 0.8;
  const s = 1 + Math.sin(t * 3) * 0.06; auraRing.scale.set(s, s, 1);
  for (const sp of auraSparks) {
    const k = (t * 0.45 + sp.userData.ph) % 1; const a = sp.userData.ph * Math.PI * 2 + t * 0.6;
    sp.position.set(Math.cos(a) * 0.85, 0.2 + k * 2.6, Math.sin(a) * 0.85);
    sp.material.opacity = Math.sin(k * Math.PI) * 0.95;
  }
};
function refreshAura(announce = false) {
  const t = auraTier();
  aura.visible = Boolean(t);
  if (!t) return;
  for (const m of [auraRing.material, auraDisc.material, ...auraSparks.map((s) => s.material)]) m.color.set(t[1]);
  const big = 1 + AURA.length - AURA.indexOf(t); aura.scale.setScalar(0.9 + big * 0.06);
  if (announce && t[0] === save.level) setTimeout(() => banner(`✨ ${t[2]} 오라가 생겼어요!`, `Lv ${t[0]} 달성 · 발밑의 빛이 강해진 증거예요`, 'lv'), 2700);
}

// ================= v4.5 밤에도 할 게 있게 =================
const isNightNow = () => { const h = hourNow(); return h >= 20 || h < 5; };
// 밤 영업: 길드·상회·체육관·낚시점은 24시간, 식당은 새벽 2시, 꼬치 노점은 저녁 5시~새벽 3시 야시장
const NIGHT_HOURS = { guild: [0, 24], general: [0, 24], gym: [0, 24], fishshop: [0, 24], restaurant: [10, 2], skewer: [17, 3] };
for (const [id, h] of Object.entries(NIGHT_HOURS)) if (PLACES[id]) PLACES[id].open = h;
const hoursText = (p) => (p.open[1] - p.open[0] >= 24 ? '24시간' : `${p.open[0]}시~${p.open[1] < p.open[0] ? '새벽 ' : ''}${p.open[1]}시`);
// 밤에만 나오는 것들
ICON['반딧불 병'] = '🫙'; SELL['반딧불 병'] = 9; GIFT_POWER['반딧불 병'] = 3; GIFTABLE.push('반딧불 병');
ITEM_SOURCE['반딧불 병'] = { how: '밤(20시~5시)에 공원·숲·농장의 큰 반딧불에 다가가면 잡아요', go: '달맞이 공원' };
ITEM_SOURCE['달빛 메기'].how = '공원 연못에서 낚시해요 (밤에 잘 잡혀요)';
// 큰 반딧불: 밤마다 공원·숲·농장·연못가에 16마리. 다가가면 병에 담는다
const BUG_SPOTS = [[14, 40, 14], [-80, 2, 14], [-66, 58, 11], [30, 56, 10]];
const bugs = [];
const bugMat = new THREE.SpriteMaterial({ map: glowTex, color: '#d4ff6a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
let bugNight = -1; let bugTotal = 0;
function clearBugs() { for (const b of bugs) village.remove(b); bugs.length = 0; }
function spawnBugs() {
  clearBugs();
  const want = 10 + 3 * fliesBack(QLINE.MAIN, save.quest.done); // 길잡이 반딧불이 돌아올수록 밤의 반딧불이 늘어난다 (10 → 22)
  for (let i = 0, tries = 0; i < want && tries < 400; tries++) {
    const [cx, cz, r] = BUG_SPOTS[i % BUG_SPOTS.length];
    const a = Math.random() * Math.PI * 2; const d = Math.sqrt(Math.random()) * r;
    const x = cx + Math.cos(a) * d; const z = cz + Math.sin(a) * d;
    const h = heightAt(x, z); if (h < SEA_Y + 0.15 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.5) continue;
    const sp = new THREE.Sprite(bugMat); sp.scale.setScalar(1.3);
    sp.userData = { bx: x, bz: z, by: h + 1.3, ph: Math.random() * 10 };
    sp.position.set(x, h + 1.3, z); village.add(sp); bugs.push(sp); i++;
  }
  bugTotal = bugs.length;
}
// v5.30 돌아온 길잡이 반딧불: 밤이면 광장 분수 위를 맴돈다 (장의 보스를 잡을 때마다 한 마리)
const guideFlies = [];
const flyMat = new THREE.SpriteMaterial({ map: glowTex, color: '#ffc94a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
function refreshFlies(respawn = false) {
  const n = fliesBack(QLINE.MAIN, save.quest.done);
  while (guideFlies.length < n) { const sp = new THREE.Sprite(flyMat); sp.scale.setScalar(1.1); sp.visible = false; village.add(sp); guideFlies.push(sp); }
  if (respawn && isNightNow() && bugNight >= 0) spawnBugs();
}
function updateFlies(t) {
  const on = isNightNow() && P.area === 'city';
  const y0 = guideFlies.length && on ? heightAt(0, 4) + 3.4 : 0;
  guideFlies.forEach((sp, i) => {
    sp.visible = on; if (!on) return;
    const a = t * 0.45 + (i / guideFlies.length) * Math.PI * 2;
    sp.position.set(Math.cos(a) * 3.6, y0 + Math.sin(t * 1.2 + i * 1.7) * 0.55, 4 + Math.sin(a) * 3.6);
    sp.scale.setScalar(1.05 + Math.sin(t * 3.1 + i) * 0.2);
  });
}
// 달맞이 공원 망원경: 밤에 별자리 잇기 → 지혜·경험치, 가끔 달빛 조각
const SCOPE = { x: 25.5, z: 36.5 };
const scope = new THREE.Group();
{
  const metal = new THREE.MeshStandardMaterial({ color: '#3d5a80', roughness: 0.35, metalness: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d9b45a', roughness: 0.3, metalness: 0.8 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 8), metal); leg.position.set(Math.cos(a) * 0.38, 0.8, Math.sin(a) * 0.38); leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); leg.castShadow = true; scope.add(leg); }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.7, 16), metal); tube.position.set(0, 1.85, 0.1); tube.rotation.x = -0.9; tube.castShadow = true; scope.add(tube);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), brass); lens.position.set(0, 2.38, -0.6); lens.rotation.x = -0.9; scope.add(lens);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.16, 28), new THREE.MeshStandardMaterial({ color: '#d8cdb5', roughness: 0.9 })); pad.position.y = 0.08; pad.receiveShadow = true; scope.add(pad);
  const sign = makeLabel('🔭 별 보기', '#1a1236', '#cfe0ff'); sign.scale.set(1.9, 0.48, 1); sign.position.y = 3.3; scope.add(sign);
  scope.position.set(SCOPE.x, heightAt(SCOPE.x, SCOPE.z), SCOPE.z); scope.rotation.y = 0.6;
  village.add(scope);
}
// 오늘 진짜 날짜와 게임 시각에 맞는 서울 밤하늘을 보여 준다. 하룻밤에 한 번 별자리 3개 찾기, 그 뒤로는 자유롭게 구경
async function stargaze(pick = null) {
  if (starView.open) return;
  if (!isNightNow()) { sfx.fail(); toast('🔭 별은 밤(20시~5시)에 보여요. 그때 다시 와요!'); return; }
  const night = hourNow() < 5 ? save.day - 1 : save.day;
  if (!Array.isArray(save.constel)) save.constel = [];
  P.busy = true;
  const release = holdMini();
  const res = await openStarView({ hour: hourNow(), quiz: save.stars !== night, found: save.constel, sfx: miniSfx, pick: Array.isArray(pick) ? pick : null });
  release(); P.busy = false;
  if (!res) return;
  save.stars = night; questEvent('star');
  for (const id of res.found) if (!save.constel.includes(id)) save.constel.push(id);
  const score = res.score;
  gainStat('int', 10 + Math.round(score * 14));
  gainXp(10 + Math.round(score * 10));
  if (score >= 0.8) { addItem('달빛 조각', 1); toast('🌙 별똥별이 떨어졌어요! 달빛 조각을 주웠어요.'); }
  else toast(`🔭 별자리를 찾았어요. (모은 별자리 ${save.constel.length}/${QUIZ_IDS.length})`);
  renderQuests(); persist();
}
// 미션 창 아래 "밤 할 일" 줄: 눌러서 바로 길 안내
function nightRow() {
  const box = el('div', 'q-night');
  box.appendChild(el('span', 'q-ohead', '🌙 밤에 할 수 있는 것'));
  const night = hourNow() < 5 ? save.day - 1 : save.day;
  const go = (label, x, z, emoji, name, done = false) => {
    const b = el('button', `q-nchip${done ? ' done' : ''}`, label); b.type = 'button';
    b.addEventListener('click', (e) => { e.stopPropagation(); if (P.area !== 'city') return; setPin({ name, emoji, x, z }); });
    box.appendChild(b);
  };
  go(`🫙 반딧불 잡기 ${bugTotal - bugs.length}/${bugTotal}`, 14, 40, '🫙', '반딧불 숲', bugs.length === 0);
  if (introduced('stars')) go(save.stars === night ? '🔭 별 보기 ✓' : '🔭 별 보기', SCOPE.x, SCOPE.z, '🔭', '달맞이 공원 망원경', save.stars === night);
  go('🍢 야시장', PLACES.skewer.x, PLACES.skewer.z, '🍢', '꽥꽥 꼬치 야시장');
  go('🎣 밤낚시', POND.x, POND.z - POND.r - 1.5, '🎣', '연못 낚시터');
  return box;
}
let wasNight = null;
function updateNight(dt, t) {
  const night = isNightNow();
  if (night !== wasNight) {
    if (night && wasNight === false && save.nightTip !== save.day) { save.nightTip = save.day; banner('🌙 밤이 됐어요', `반딧불 잡기${introduced('stars') ? ' · 🔭 별 보기' : ''} · 🍢 야시장 · 밤낚시 · 24시 상회·길드·체육관`, 'quest'); }
    wasNight = night; renderQuests();
  }
  const key = hourNow() < 5 ? save.day - 1 : save.day;
  if (night && bugNight !== key) { bugNight = key; spawnBugs(); renderQuests(); }
  if (!night && bugs.length) clearBugs();
  updateFlies(t);
  const px = player.position.x; const pz = player.position.z;
  for (let i = bugs.length - 1; i >= 0; i--) {
    const b = bugs[i]; const u = b.userData;
    b.position.set(u.bx + Math.sin(t * 0.7 + u.ph) * 2.2, u.by + Math.sin(t * 2.1 + u.ph) * 0.45, u.bz + Math.cos(t * 0.53 + u.ph * 1.3) * 2.2);
    b.scale.setScalar(1.1 + Math.sin(t * 6 + u.ph) * 0.35);
    if (Math.hypot(b.position.x - px, b.position.z - pz) < 1.7 && Math.abs(b.position.y - player.position.y - 1) < 2.2) {
      village.remove(b); bugs.splice(i, 1);
      sfx.pickup(); burst(b.position.clone(), '#d4ff6a', 14, 3);
      addItem('반딧불 병', 1, true);
      floatText(b.position.clone().add(new THREE.Vector3(0, 0.6, 0)), '🫙 반딧불 +1', '#e8ff9a');
      gainStat('agi', 2, true); gainXp(2);
      if (!bugs.length) toast('🫙 오늘 밤 반딧불을 다 잡았어요! 토토 상회에서 팔거나 선물해요.');
      renderQuests();
    }
  }
}
// 미션 창의 "어디" 줄: 거리와 방향을 계속 새로 고친다
let qCardT = 0;
function updateQuestCard(dt, lx, lz) {
  qCardT -= dt; if (qCardT > 0) return; qCardT = 0.25;
  const w = document.getElementById('qWhere'); if (!w) return;
  const t = questTarget(); if (!t) return;
  const d = Math.hypot(t.x - lx, t.z - lz);
  w.querySelector('.q-wtext').textContent = `${t.emoji} ${t.name} · ${d < 4 ? '바로 여기!' : `${Math.round(d)}m`}`;
  const vx = t.x - lx; const vz = t.z - lz; const ca = cam.yaw + Math.PI;
  const rx = vx * Math.cos(ca) - vz * Math.sin(ca); const ry = vx * Math.sin(ca) + vz * Math.cos(ca);
  w.querySelector('.q-arrow2').style.transform = `rotate(${Math.atan2(rx, -ry).toFixed(2)}rad)`;
}

// ================= v4.5 물건 찾기: 어디서 어떻게 구하는지 =================
function itemSources() {
  const out = {};
  const add = (name, how, go) => { if (!out[name]) out[name] = { how, go }; };
  for (const [k, v] of Object.entries(ITEM_SOURCE)) add(k, v.how, v.go);
  for (const [shop, list] of Object.entries(GOODS)) for (const [name, price] of list) add(name, `${PLACES[shop].name}에서 ✨${price}에 사요`, PLACES[shop].name);
  for (const [shop, list] of Object.entries(MEALS)) for (const m of list) add(m.name, `${PLACES[shop]?.name ?? ''}에서 ✨${m.price}에 먹어요 · ${m.desc}`, PLACES[shop]?.name);
  for (const [list, kind] of [[SWORDS, '검'], [AXES, '도끼'], [ARMORS, '갑옷']]) for (const g of list) if (g.price) add(g.name, `쿵쿵 대장간에서 ✨${g.price}${g.mats ? ` + ${Object.entries(g.mats).map(([a, b]) => `${a} ${b}`).join(', ')}` : ''} (${kind})`, '쿵쿵 대장간');
  for (const g of RODS) if (g.price) add(g.name, `철썩 낚시점에서 ✨${g.price}${g.mats ? ` + ${Object.entries(g.mats).map(([a, b]) => `${a} ${b}`).join(', ')}` : ''}`, '철썩 낚시점');
  for (const w of WEARS) add(w.name, w.earn ? `${w.earn}` : `실과 바늘(옷가게)에서 ✨${w.price}`, '실과 바늘');
  return out;
}
function renderQuests() {
  if (!residents) return;
  const q = currentQuest();
  const main = $('qMain');
  main.replaceChildren();
  if (q) {
    const prog = questProgress(q);
    const bar = el('div', 'q-prog'); const fill = el('div'); fill.style.width = `${Math.min(1, prog / q.need) * 100}%`; bar.appendChild(fill);
    const ch = curChapter(); const C = ch ? CHAPTERS[ch - 1] : null;
    if (!q.story) main.appendChild(el('div', 'q-chap', q.side || isLate(q) ? `🧩 선택 미션 · 안 해도 이야기는 이어져요` : `🔆 ${q.ch}장 ${C.name} · ${q.role ? ROLE_NAME[q.role] : `돌아온 반딧불 ${fliesBack(QLINE.MAIN, save.quest.done)}/${CHAPTERS.length}`}`));
    const tl = el('b', 'q-title2', q.story ? `📖 ${q.desc} ` : `${q.side || isLate(q) ? '🧩' : ROLE_ICON[q.role] ?? '🎯'} ${q.title} `); tl.appendChild(el('small', 'q-num', `${Math.min(prog, q.need)}/${q.need}`));
    main.append(tl, bar, el('div', 'q-how', q.story ? `오늘의 이야기 「${q.title}」 ${q.stepNo}/${q.stepN}${save.story.by === 'claude' ? ' · ✍️ Claude' : ''}` : q.desc));
    const t = questTarget(q);
    if (t) {
      const w = el('button', 'q-where'); w.type = 'button'; w.id = 'qWhere';
      w.append(el('i', 'q-arrow2', '▲'), el('span', 'q-wtext', `${t.emoji} ${t.name}`), el('em', 'q-go', '길 안내'));
      w.title = '눌러서 바닥 화살표로 길 안내';
      w.addEventListener('click', (e) => { e.stopPropagation(); const tt = questTarget(q); if (!tt) return; if (P.area !== 'city') { toast('던전 밖에서 안내해요.'); return; } setPin(tt); });
      main.appendChild(w);
      if (t.lock) main.appendChild(el('div', 'q-lock', `🔒 Lv ${t.lock}부터 · 지금 Lv ${save.level} → 다른 미션·길드 의뢰로 레벨 올리기`));
      else if (t.rec && basePower() < t.rec) main.appendChild(el('div', 'q-lock warn', `⚔️ 권장 전투력 ${t.rec} · 내 전투력 ${basePower()}`));
    }
    const r = q.reward;
    main.appendChild(el('div', 'q-rew', `🎁 ${r.coins ? `✨${r.coins}` : ''}${r.xp ? ` ⭐${r.xp}` : ''}${Object.keys(r.items ?? {}).map((k) => ` ${ICON[k] ?? k}`).join('')}${q.story && q.stepNo < q.stepN ? ' · 끝까지 하면 큰 보상' : ''}`));
    // 다른 미션: 눌러서 이걸로 바꾸기
    const others = openQuests().filter((o) => o.id !== q.id);
    if (others.length) {
      const box = el('div', 'q-others');
      box.appendChild(el('span', 'q-ohead', '다른 미션 (눌러서 고르기)'));
      for (const o of others) {
        const b = el('button', 'q-other'); b.type = 'button';
        const op = questProgress(o);
        const sr = o.story ? storyReward(save.level) : o.reward;
        b.append(el('span', null, o.story ? `📖 ${o.title}` : o.title), el('small', null, `${o.story ? `${o.stepNo}/${o.stepN} · ` : op ? `${Math.min(op, o.need)}/${o.need} · ` : ''}✨${sr.coins ?? 0}${sr.xp ? ` ⭐${sr.xp}` : ''}`));
        b.title = o.desc;
        if (o.story) b.classList.add('story');
        b.addEventListener('click', (e) => { e.stopPropagation(); pickQuest(o.id); });
        box.appendChild(b);
      }
      main.appendChild(box);
    }
    const inCh = ch ? QLINE.MAIN.filter((o) => o.ch === ch) : [];
    setText('qStep', q.story ? '📖' : q.side || isLate(q) ? '선택' : `${q.ch}장 ${inCh.filter((o) => passed().includes(o.id)).length + 1}/${inCh.length}`);
  } else { main.appendChild(el('b', null, storyBusy ? '📖 Claude가 오늘의 이야기를 쓰는 중…' : curChapter() ? '오늘 미션은 다 했어요! 🌙' : '🔆 반딧불이 모두 돌아왔어요! 오늘 미션도 끝 🌙')); setText('qStep', ''); }
  if (q && storyBusy) main.appendChild(el('div', 'q-how', '📖 Claude가 오늘의 이야기를 쓰는 중…'));
  else if (q && save.story?.done) main.appendChild(el('div', 'q-how', '📖 오늘의 이야기는 끝! 내일 아침에 새 이야기가 와요'));
  if (isNightNow()) main.appendChild(nightRow());
  const side = $('qSide'); side.replaceChildren();
  const todo = residents.list.filter((n) => save.npcs[n.id].quest);
  const nReady = todo.filter((n) => npcQuestReady(save.npcs[n.id].quest)).length;
  setText('qBadge', todo.length ? `${nReady ? '✅' : '📋'}${todo.length}` : '');
  // v5.30 선택 미션: 한 줄로 접어 두고, 펴서 누르면 그 미션을 따라간다
  const sides = sideOpen();
  if (sides.length) {
    const head = el('button', 'q-todo q-guild q-sidehead'); head.type = 'button';
    head.append(el('b', null, `🧩 선택 미션 ${sides.length}개`), el('small', null, sideListOpen ? '눌러서 접기' : '눌러서 펴기 · 하고 싶은 것만'));
    head.addEventListener('click', () => { sideListOpen = !sideListOpen; renderQuests(); });
    side.appendChild(head);
    if (sideListOpen) for (const o of sides) {
      const row = el('button', `q-todo q-bounty${q && o.id === q.id ? ' ready' : ''}`); row.type = 'button';
      const op = questProgress(o);
      row.append(el('span', null, `${q && o.id === q.id ? '▶ ' : ''}${o.title}`), el('small', null, `${op ? `${Math.min(op, o.need)}/${o.need} · ` : ''}✨${o.reward.coins ?? 0}${o.reward.xp ? ` ⭐${o.reward.xp}` : ''}`));
      row.title = o.desc;
      row.addEventListener('click', () => pickQuest(q && o.id === q.id ? null : o.id));
      side.appendChild(row);
    }
  }
  // 오늘의 길드 의뢰: 한 줄로 접어 두고, 누르면 펴진다
  if (save.registered && save.bounty.day === save.day && save.bounty.list.length) {
    const bl = save.bounty.list; const got = bl.filter((b) => b.done).length; const ok = bl.filter((b) => !b.done && b.prog >= b.need).length;
    const head = el('button', `q-todo q-guild${ok ? ' ready' : ''}`); head.type = 'button';
    head.append(el('b', null, `⚔️ 오늘의 길드 의뢰 ${got}/${bl.length}`), el('small', null, ok ? `✅ ${ok}개 달성! 길드에서 보상 받기` : guildOpen ? '눌러서 접기' : '눌러서 펴기'));
    head.addEventListener('click', () => { guildOpen = !guildOpen; renderQuests(); });
    side.appendChild(head);
    if (guildOpen) for (const b of bl) {
      const row = el('button', `q-todo q-bounty${b.done ? ' done' : b.prog >= b.need ? ' ready' : ''}`); row.type = 'button';
      row.append(el('span', null, `${b.done ? '✅ ' : ''}${b.label}`), el('small', null, b.done ? '' : `${b.prog}/${b.need} → ✨${b.coins}`));
      row.addEventListener('click', () => { if (P.area !== 'city') { toast('던전 밖에서 안내해요.'); return; } const t = b.done || b.prog >= b.need ? { x: PLACES.guild.x, z: PLACES.guild.z, name: PLACES.guild.name, emoji: PLACES.guild.emoji } : objWhere(OBJ_BY_KEY[b.key]); if (t) setPin(t); });
      side.appendChild(row);
    }
  }
  if (todo.length) {
    side.appendChild(el('div', 'q-todo-head', `📋 이웃의 부탁 ${todo.length}`));
    main.appendChild(el('span', 'q-count', `📋 부탁 ${todo.length}`));
  }
  for (const n of todo) {
    const sq = save.npcs[n.id].quest; const k = questKind(sq);
    const ready = npcQuestReady(sq);
    const b = el('button', `q-todo${ready ? ' ready' : ''}`); b.type = 'button';
    b.append(el('b', null, `${sq.special ? '⭐ ' : ''}${n.emoji} ${n.name}`), el('span', null, `${npcQuestStatus(sq)} → ✨${sq.reward_coins}${sq.special ? ` + ${bonusText(sq.bonus)}` : ''}`), el('small', null, ready ? '✅ 돌아가서 알려 주기 ➜' : ''));
    b.title = ready ? '다 했어요! 눌러서 길 안내' : k === 'fetch' ? `${ITEM_SOURCE[sq.item]?.how ?? '여기저기서 구해요'} · 눌러서 길 안내` : '눌러서 길 안내';
    b.addEventListener('click', () => guideTodo(n));
    side.appendChild(b);
  }
  for (const n of residents.list) {
    const mem = save.npcs[n.id];
    n.mark.visible = npcQuestReady(mem.quest) || Boolean(deliveryFor(n)) || (q?.type === 'meet' && !save.met.includes(n.id)) || (q?.type === 'talkto' && q.target === n.id);
  }
  syncLost();
  queueLayout();
}

// ================= 길드 의뢰 (매일 4개) =================
function ensureBounties() {
  if (save.bounty.day === save.day && save.bounty.list.length) return;
  // v5.3: 목표 60여 가지에서 종류가 겹치지 않게 4개. 어제 나온 건 오늘 안 나온다 (js/missions.js)
  const prev = (save.bounty.list ?? []).map((b) => b.key ?? `${b.type}${b.target ? `:${b.target}` : ''}`);
  save.bounty = { day: save.day, list: rollBounties(seeded(save.day * 7919 + 13), { lv: save.level, sea: save.isles.seen.length > 0, stars: introduced('stars') }, prev) };
}
function bountyEvent(type, target, qty) {
  if (save.bounty.day !== save.day) return;
  for (const b of save.bounty.list) {
    if (b.done || b.prog >= b.need || b.type !== type || !evMatch(b.target, type, target)) continue;
    b.prog = Math.min(b.need, b.prog + qty);
    if (b.prog >= b.need) toast('⚔️ 길드 의뢰 달성! 길드에서 보상을 받아요.');
  }
}

// ================= 가게·시설 =================
function isOpen(p) { if (!p.open) return true; const [a, b] = p.open; if (b - a >= 24) return true; const h = hourNow(); return a < b ? h >= a && h < b : h >= a || h < b; }
function openPlace(id) {
  const p = PLACES[id];
  if (!p) return;
  if (!isOpen(p)) { sfx.fail(); toast(`🔒 ${hoursText(p)}`); return; }
  placeId = id;
  sfx.door();
  togglePanel('placePanel', true);
}
// v5.23 가게 주인과 친하면 값을 깎아 준다 (♥2부터 10·15·20·25%). 값을 받지 않는 곳은 다른 덤을 준다
const keeperTier = (placeId) => { const k = PLACES[placeId]?.keeper; return k && save.npcs[k] ? bondTier(save.npcs[k].friendship) : 0; };
const shopDisc = (placeId) => (PLACE_PERK[placeId] ? 0 : Math.min(0.4, DISCOUNT[keeperTier(placeId)] + perk('disc')));
const priceAt = (placeId, price) => { const d = shopDisc(placeId); return d > 0 && price > 0 ? Math.max(1, Math.round(price * (1 - d))) : price; };
const placeBonus = (placeId) => 1 + DISCOUNT[keeperTier(placeId)]; // 길드 의뢰 보상·배달 알바비·칭호 축하금
const bankRate = () => 0.03 + BANK_BONUS[keeperTier('bank')] + perk('interest');
const matsText = (mats) => Object.entries(mats ?? {}).map(([k, v]) => `${ICON[k] ?? ''}${k} ${save.inventory[k] ?? 0}/${v}`).join(' · ');
const canPay = (price, mats) => save.coins >= price && Object.entries(mats ?? {}).every(([k, v]) => has(k, v));
function pay(price, mats) { save.coins -= price; for (const [k, v] of Object.entries(mats ?? {})) addItem(k, -v, true); sfx.coin(); }
function itemRow({ icon, name, desc, price, was, right, disabled, own, onClick }) {
  const b = el('button', `shop-item${own ? ' own' : ''}`); b.type = 'button';
  const l = el('span'); const tx = el('span', 'txt', name);
  if (desc) tx.appendChild(el('span', 'meta', desc));
  if (desc) b.title = desc;
  l.append(el('span', 'ico', icon ?? ''), tx);
  const pr = el('span', 'price', right ?? (price != null ? `✨ ${price}` : ''));
  if (right == null && price != null && was > price) pr.prepend(el('s', 'was', `✨${was}`)); // 깎아 준 값이면 원래 값에 줄을 긋는다
  b.append(l, pr);
  b.disabled = Boolean(disabled);
  if (onClick) b.addEventListener('click', onClick);
  return b;
}
const afterBuy = () => { renderPlace(); renderHotbar(); persist(); };
function gearRow(list, key, icon, descFn, shop) {
  const lv = save.tools[key]; const next = list[lv + 1];
  if (!next) return itemRow({ icon, name: list[lv].name, desc: '가장 좋은 장비예요!', right: '✔', own: true, disabled: true });
  const cost = priceAt(shop, next.price);
  return itemRow({
    icon, name: next.name, desc: `${descFn(next)}${next.mats ? ` · 재료 ${matsText(next.mats)}` : ''}`, price: cost, was: next.price, disabled: !canPay(cost, next.mats),
    onClick: () => {
      if (!canPay(cost, next.mats)) return;
      pay(cost, next.mats); save.tools[key] = lv + 1;
      setToolLook(player, save.tools.sword, save.swordPlus ?? 0);
      toast(`${icon} ${next.name}을(를) 장만했어요!`);
      questEvent('buy', shop);
      afterBuy();
    },
  });
}
function goodsRows(body, id) {
  for (const [name, full] of GOODS[id] ?? []) {
    const e = EDIBLE[name]; const price = priceAt(id, full);
    body.appendChild(itemRow({
      was: full, icon: ICON[name], name, desc: e ? `기운 +${e.en} · 체력 +${e.hp} (가방에 넣어 둬요)` : name === '귀환 깃털' ? '던전에서 바로 밖으로 나와요' : name === '꽃다발' ? '선물하면 친밀도가 쑥!' : '', price, disabled: save.coins < price,
      onClick: () => { if (save.coins < price) return; pay(price); addItem(name, 1, true); toast(`${ICON[name] ?? ''} ${name}을(를) 샀어요!`); questEvent('buy', id); afterBuy(); },
    }));
  }
}
function mealRows(body, id) {
  for (const m of MEALS[id] ?? []) {
    const price = priceAt(id, m.price);
    body.appendChild(itemRow({
      icon: m.icon, name: m.name, desc: m.desc, price, was: m.price, disabled: save.coins < price,
      onClick: () => {
        if (save.coins < price) return;
        pay(price);
        const fm = 1 + perk('food'); const fhp = Math.round(m.hp * fm); const fen = Math.round(m.en * fm);
        save.energy = Math.min(maxEn(), save.energy + fen); save.hp = Math.min(maxHp(), save.hp + fhp);
        if (m.buff) save.buffs[m.buff.id] = { ...m.buff, until: nowT() + 0.5 };
        floatText(above(3), `❤️+${fhp} ⚡+${fen}`, '#9be89a');
        toast(`${m.icon} ${m.name}, 잘 먹었습니다!${m.buff ? ` (${m.buff.name})` : ''}`);
        questEvent('eat', id);
        afterBuy();
      },
    }));
  }
}
function sellRows(body, filter = () => true) {
  const sellable = Object.entries(save.inventory).filter(([n, q]) => q > 0 && SELL[n] && filter(n));
  if (!sellable.length) { body.appendChild(el('p', 'hint', '팔 물건이 없어요. 물고기·광석·던전 재료를 가져와요!')); return; }
  for (const [name, qty] of sellable) {
    const each = Math.max(1, Math.round(SELL[name] * sellMul()));
    body.appendChild(itemRow({
      icon: ICON[name], name: `${name} × ${qty}`, desc: `하나에 ✨${each}`, right: `전부 ✨${each * qty}`,
      onClick: () => { addItem(name, -qty, true); save.coins += each * qty; sfx.coin(); toast(`✨ +${each * qty}`); questEvent('sell', null, each * qty); afterBuy(); },
    }));
  }
}
function trainRow(body, k, opts) {
  const s = save.stats[k]; const full = opts.fee;
  opts = { ...opts, fee: priceAt(placeId, full) };
  body.appendChild(itemRow({
    icon: STATS[k].icon, name: opts.name, desc: `${STATS[k].name} Lv ${s.lv} (${s.xp}/${statNeed(s.lv)}) · 기운 -${opts.en} · 1시간`, price: opts.fee, was: full, disabled: save.coins < opts.fee || save.energy < opts.en,
    onClick: () => train(k, opts),
  }));
}
// 기술은 많이 배워도 한 번에 세 개만 끼워 쓴다 (js/skills.js)
function skillHint() {
  const p = el('p', 'hint', `배운 기술은 ${SLOTS}개만 골라 끼워 써요. `);
  const b = el('button', 'ghost', '✨ 기술 고르기'); b.type = 'button'; b.addEventListener('click', () => skills.toggle(true));
  p.appendChild(b);
  return p;
}
function skillRow(body, id) {
  const S = SKILLS[id]; const own = save.skills.includes(id);
  const [rk, rv] = Object.entries(S.req)[0];
  const ok = save.stats[rk].lv >= rv; const cost = priceAt(S.at, S.price);
  const row = itemRow({
    icon: S.icon, name: `기술: ${S.name}`, desc: own ? `배웠어요! ${skills.slotOf(id) >= 0 ? `${isTouch ? '오른쪽 버튼' : `${skills.keyOf(skills.slotOf(id))} 키`}로 써요` : '🎒 가방 → ✨ 기술에서 끼워야 써요'}` : `${S.desc} · ${STATS[rk].name} Lv ${rv} 필요${ok ? '' : ' (아직 부족)'}`,
    price: own ? null : cost, was: S.price, right: own ? '✔' : null, own, disabled: own || !ok || save.coins < cost,
    onClick: () => {
      if (own || !ok || save.coins < cost) return;
      pay(cost); save.skills.push(id);
      const slot = skills.learned(id); // 빈칸이 있으면 바로 끼워 준다
      sfx.levelUp(); banner(`${S.icon} ${S.name} 습득!`, slot >= 0 ? (isTouch ? '오른쪽 버튼으로 써요' : `${skills.keyOf(slot)} 키로 써요`) : `칸이 꽉 찼어요 · 🎒 가방 → ✨ 기술에서 골라 끼워요`);
      questEvent('learn', id); updateSkillBar(); afterBuy();
    },
  });
  row.classList.add('skill-row'); // 설명이 길어서 줄을 바꿔 보여 준다
  body.appendChild(row);
}

// ================= 꾸미기 (옷장) =================
const WEAR_BY_ID = Object.fromEntries(WEARS.map((w) => [w.id, w]));
// 저장된 차림(save.wear)을 모델에 입힐 모양으로 바꾼다
function wearLook() {
  const w = save.wear; const out = { top: w.top, bottom: w.bottom, hair: w.hair };
  for (const s of WEAR_SLOTS) { const v = w[s.id]; out[s.id] = v === 'none' ? 'none' : WEAR_BY_ID[v] ? { kind: WEAR_BY_ID[v].kind, color: WEAR_BY_ID[v].color } : null; }
  return out;
}
function dressPlayer() {
  applyWear(player, outfitOf(), wearLook());
  if (ward.model) applyWear(ward.model, outfitOf(), wearLook());
}
function grantWear(id) {
  const w = WEAR_BY_ID[id];
  if (!w || save.closet.includes(id)) return;
  save.closet.push(id);
  toast(`🎁 ${w.icon} ${w.name}`);
}
// 옷장 속 미리보기: 작은 화면에 내 캐릭터를 따로 그린다
const ward = { tab: 'hat', cv: null, r: null, scene: null, cam: null, model: null, yaw: 0, drag: null, t: 0 };
function wardCanvas() {
  if (ward.cv) return ward.cv;
  const cv = document.createElement('canvas'); cv.className = 'ward-cv'; cv.width = 300; cv.height = 380;
  ward.cv = cv;
  try {
    ward.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    ward.r.setPixelRatio(1); ward.r.setSize(300, 380, false);
    ward.r.toneMapping = renderer.toneMapping; ward.r.toneMappingExposure = renderer.toneMappingExposure;
    ward.scene = new THREE.Scene();
    ward.scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a9a', 2.2));
    const d = new THREE.DirectionalLight('#fff4dd', 2.4); d.position.set(3, 6, 5); ward.scene.add(d);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.16 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; ward.scene.add(floor);
    ward.cam = new THREE.PerspectiveCamera(26, 300 / 380, 0.5, 40); ward.cam.position.set(0, 2.15, 9.4); ward.cam.lookAt(0, 1.72, 0);
    ward.model = makeHumanoid(); setToolLook(ward.model, save.tools.sword, save.swordPlus ?? 0); ward.scene.add(ward.model);
    applyWear(ward.model, outfitOf(), wearLook());
  } catch (err) { console.warn('옷장 미리보기를 만들지 못했어요', err); ward.r = null; }
  cv.addEventListener('pointerdown', (e) => { ward.drag = e.clientX; cv.setPointerCapture?.(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (ward.drag === null) return; ward.yaw += (e.clientX - ward.drag) * 0.02; ward.drag = e.clientX; });
  const end = () => { ward.drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  return cv;
}
function wardTick(dt) {
  if (!ward.r || !ward.cv.isConnected || ward.cv.offsetParent === null) return;
  ward.t += dt;
  animateHumanoid(ward.model, 0, dt);
  ward.model.rotation.y = ward.yaw + (ward.drag === null ? Math.sin(ward.t * 0.8) * 0.45 : 0);
  ward.r.render(ward.scene, ward.cam);
}
// shop: true면 실과 바늘(사기 + 입기), false면 내 옷장(가진 것만 입기)
function wardrobeUI(shop, rerender) {
  const root = el('div', 'ward');
  const top = el('div', 'ward-top');
  const cvBox = el('div', 'ward-view'); cvBox.appendChild(wardCanvas()); cvBox.appendChild(el('small', null, '↔ 끌어서 돌려 보기'));
  const now = el('div', 'ward-now');
  now.appendChild(el('b', null, '지금 차림'));
  now.appendChild(el('span', null, `👕 ${outfitOf().name}`));
  for (const s of WEAR_SLOTS) { const v = save.wear[s.id]; now.appendChild(el('span', v ? 'on' : null, `${s.icon} ${v === 'none' ? s.none : WEAR_BY_ID[v]?.name ?? s.base}`)); }
  const reset = el('button', 'ward-reset', '↩ 꾸미기 모두 벗기'); reset.type = 'button';
  reset.disabled = !Object.values(save.wear).some(Boolean);
  reset.addEventListener('click', () => { for (const k of Object.keys(save.wear)) save.wear[k] = null; dressPlayer(); sfx.pickup(); persist(); rerender(); });
  now.appendChild(reset);
  top.append(cvBox, now); root.appendChild(top);
  const tabs = el('div', 'ward-tabs');
  for (const s of [...WEAR_SLOTS, { id: 'dye', name: '염색', icon: '🎨' }]) {
    const b = el('button', ward.tab === s.id ? 'on' : null, `${s.icon} ${s.name}`); b.type = 'button';
    b.addEventListener('click', () => { ward.tab = s.id; rerender(); });
    tabs.appendChild(b);
  }
  root.appendChild(tabs);
  const put = (slot, v, label) => { save.wear[slot] = v; dressPlayer(); sfx.pickup(); if (label) toast(label); persist(); rerender(); };
  if (ward.tab === 'dye') {
    for (const D2 of DYES) {
      const row = el('div', 'dye-row');
      row.appendChild(el('b', null, `${D2.icon} ${D2.name}`));
      const sw = el('div', 'dye-sw');
      const base = el('button', `swatch base${save.wear[D2.id] ? '' : ' on'}`, '세트'); base.type = 'button'; base.title = '옷 세트 색 그대로';
      base.addEventListener('click', () => put(D2.id, null));
      sw.appendChild(base);
      for (const c of D2.colors) {
        const key = `${D2.id}:${c}`; const own = save.closet.includes(key); const on = save.wear[D2.id] === c;
        if (!shop && !own) continue;
        const dCost = priceAt('tailor', D2.price);
        const b = el('button', `swatch${on ? ' on' : ''}${own ? '' : ' lock'}`, own ? (on ? '✔' : '') : `✨${dCost}`); b.type = 'button';
        b.style.background = c; b.style.color = ['#ffffff', '#f2e2c0', '#ffd23f', '#e8c36a', '#d8d8e0', '#b8b8c4'].includes(c) ? '#3a2a10' : '#fff';
        b.disabled = !own && save.coins < dCost;
        b.title = own ? D2.name : `${D2.name} · ✨${dCost}`;
        b.addEventListener('click', () => {
          if (!own) { if (save.coins < dCost) return; pay(dCost); save.closet.push(key); questEvent('outfit', key); }
          put(D2.id, c, own ? '' : `🎨 ${D2.name}을 바꿨어요!`);
          renderHotbar();
        });
        sw.appendChild(b);
      }
      row.appendChild(sw); root.appendChild(row);
    }
    root.appendChild(el('p', 'hint', shop ? '색 하나를 사 두면 옷장에서 언제든 다시 바꿀 수 있어요.' : '새 색은 🧵 실과 바늘에서 살 수 있어요.'));
  } else {
    const S = WEAR_SLOTS.find((s) => s.id === ward.tab); const cur = save.wear[S.id];
    const grid = el('div', 'ward-grid');
    const card = (icon, name, foot, cls, onClick, disabled = false) => {
      const b = el('button', `wcard ${cls}`); b.type = 'button';
      b.append(el('span', 'wi', icon), el('span', 'wn', name), el('span', 'wf', foot));
      b.disabled = disabled; if (onClick) b.addEventListener('click', onClick);
      grid.appendChild(b);
    };
    card('✨', S.base, cur ? '되돌리기' : '입는 중', cur ? '' : 'on', () => put(S.id, null));
    if (S.none) card('🚫', S.none, cur === 'none' ? '지금 이 상태' : '벗기', cur === 'none' ? 'on' : '', () => put(S.id, 'none'));
    for (const w of WEARS) {
      if (w.slot !== S.id) continue;
      const own = save.closet.includes(w.id); const on = cur === w.id;
      if (!own && !shop && !w.earn) continue;
      if (own) card(w.icon, w.name, on ? '입는 중' : '입기', on ? 'on' : 'own', () => put(S.id, on ? null : w.id));
      else if (w.earn) card(w.icon, w.name, `🔒 ${w.earn}`, 'lock', null, true);
      else {
        const wCost = priceAt('tailor', w.price);
        card(w.icon, w.name, `✨ ${wCost}`, 'buy', () => {
          if (save.coins < wCost) return;
          pay(wCost); save.closet.push(w.id); questEvent('outfit', w.id);
          put(S.id, w.id, `${w.icon} ${w.name}을(를) 샀어요!`); renderHotbar();
        }, save.coins < wCost);
      }
    }
    root.appendChild(grid);
    if (!shop) {
      const go = el('button', 'ward-go', '🧵 새 옷과 장신구는 실과 바늘에서 사요 · 📍 길 안내'); go.type = 'button';
      go.addEventListener('click', () => { const it = finderList().find((i) => i.name === PLACES.tailor.name); if (it) { setPin(it); togglePanel('statPanel', false); } });
      root.appendChild(go);
    }
  }
  return root;
}

function renderPlace() {
  const p = PLACES[placeId];
  if (!p) return;
  const body = $('placeBody'); body.replaceChildren(); const id0 = placeId;
  setText('placeTitle', `${p.emoji} ${p.name}`);
  const sub = $('placeSub'); sub.replaceChildren();
  const keeper = p.keeper ? residents.byId[p.keeper] : null;
  if (keeper) sub.appendChild(el('span', null, `${keeper.emoji} ${keeper.name}`));
  if (keeper && id0 !== 'home') { // v5.23 주인과 친한 만큼 받는 덤
    const kt = keeperTier(id0); const d = shopDisc(id0);
    if (PLACE_PERK[id0] ? kt > 0 : d > 0) sub.appendChild(el('span', 'bond-perk', `💛 ${PLACE_PERK[id0] ? `${TIER_NAME[kt]} · ${placePerkText(id0, kt)}` : `${kt > 0 ? `${TIER_NAME[kt]} · ` : ''}🏷️ ${Math.round(d * 100)}% 할인`}`));
    else sub.appendChild(el('span', 'bond-hint', `♥♥부터 ${PLACE_PERK[id0] ? placePerkText(id0, 1).replace(/\+.*$/, '덤') : '할인'}`));
  }
  if (p.open) sub.appendChild(el('span', 'open', `영업 ${hoursText(p)}`));
  sub.appendChild(el('span', null, `내 별조각 ✨${save.coins}`));
  const h3 = (t) => body.appendChild(el('h3', null, t));
  const id = placeId;
  if (id === 'general') {
    h3('🛒 사기'); goodsRows(body, 'general');
    h3('💰 팔기'); sellRows(body);
  } else if (id === 'smith') {
    h3('⚒️ 장비 맞추기');
    body.appendChild(gearRow(SWORDS, 'sword', '🗡️', (n) => `공격력 ${n.dmg}`, 'smith'));
    body.appendChild(gearRow(ARMORS, 'armor', '🛡️', (n) => `받는 피해 -${Math.round(n.def * 100)}%`, 'smith'));
    body.appendChild(gearRow(AXES, 'axe', '🪓', (n) => `나무·돌 ${n.power}배 빨리`, 'smith'));
    body.appendChild(el('p', 'hint', '좋은 장비는 던전에서 캔 재료가 필요해요.'));
    h3('🔨 강화하기 (별조각만, 실패 없음)');
    const plusRow = (key, icon, label, base, eff) => {
      const n = save[key] ?? 0;
      if (n >= PLUS_MAX) return itemRow({ icon, name: `${label} +${n}`, desc: '최고 강화예요!', right: '✔', own: true, disabled: true });
      const full = plusCost(n, base); const cost = priceAt('smith', full);
      return itemRow({ icon, name: `${label} +${n} → +${n + 1}`, desc: eff(n + 1), price: cost, was: full, disabled: save.coins < cost, onClick: () => {
        if (save.coins < cost) return;
        pay(cost); save[key] = n + 1;
        if (key === 'swordPlus') setToolLook(player, save.tools.sword, save.swordPlus);
        sfx.quest(); burst(above(), '#ffd23f', 18, 5);
        toast(`${icon} ${label} +${n + 1} 강화 성공!${key === 'swordPlus' && [3, 5, 6, 8, 10].includes(n + 1) ? ' 칼 모양이 더 멋져졌어요' : ''}`);
        afterBuy();
      } });
    };
    body.appendChild(plusRow('swordPlus', '🗡️', SWORDS[save.tools.sword].name, 30, (k) => `공격력 +${Math.round(PLUS_ATK * k * 100)}% · 칼 장식이 늘어나요`));
    body.appendChild(plusRow('armorPlus', '🛡️', ARMORS[save.tools.armor].name, 25, (k) => `받는 피해 -${Math.round(Math.min(0.6, ARMORS[save.tools.armor].def + PLUS_DEF * k) * 100)}%`));
    body.appendChild(el('p', 'hint', '강화는 칼·갑옷을 바꿔도 그대로 이어져요. 체력은 🏋️ 체육관 러닝머신으로 길러요.'));
  } else if (id === 'tailor') {
    h3('👗 모자·장신구·염색');
    body.appendChild(wardrobeUI(true, renderPlace));
    h3('👕 옷 세트 (능력치가 붙어요)');
    for (const o of OUTFITS) {
      const own = save.outfits.includes(o.id); const on = save.outfit === o.id;
      const bonus = Object.entries(o.bonus).map(([k, v]) => `${STATS[k].name} +${v}`).join(', ') || '기본 옷';
      const oCost = priceAt('tailor', o.price);
      body.appendChild(itemRow({
        icon: '👕', name: o.name, desc: bonus, price: own ? null : oCost, was: o.price, right: on ? '입는 중' : own ? '입기' : null, own: on, disabled: on || (!own && save.coins < oCost),
        onClick: () => {
          if (on) return;
          if (!own) { if (save.coins < oCost) return; pay(oCost); save.outfits.push(o.id); questEvent('outfit', o.id); toast(`👕 ${o.name}을(를) 샀어요!`); }
          save.outfit = o.id; dressPlayer(); sfx.pickup();
          afterBuy();
        },
      }));
    }
  } else if (id === 'restaurant') {
    h3('🍽️ 차림표 (바로 먹어요)'); mealRows(body, 'restaurant');
    h3('🍳 주방 알바');
    const left = 3 - (save.daily.day === save.day ? save.daily.cook : 0);
    body.appendChild(itemRow({ icon: '🍳', name: '프라이팬 뒤집기', desc: `타이밍 맞춰 뒤집기 · 기운 -12 · 오늘 ${left}번 남음`, right: `✨ ${Math.round(12 * payMul())}~${Math.round(28 * payMul())}`, disabled: left <= 0 || save.energy < 12, onClick: cookJob }));
  } else if (id === 'bakery') {
    h3('🥐 갓 구운 빵'); goodsRows(body, 'bakery');
    h3('☕ 마시고 가기'); mealRows(body, 'bakery');
  } else if (id === 'skewer') {
    h3('🍢 꼬치'); goodsRows(body, 'skewer');
    body.appendChild(el('p', 'hint', '던전 가기 전에 몇 개 챙겨 가요. 저녁 5시부터는 야시장, 새벽 3시까지 해요!'));
  } else if (id === 'flower') {
    h3('💐 꽃'); goodsRows(body, 'flower');
    body.appendChild(el('p', 'hint', '주민과 대화하다 🎁 선물하기를 누르면 꽃다발부터 건네요.'));
  } else if (id === 'bank') {
    const box1 = el('div', 'bank-box'); box1.append(document.createTextNode('저금한 별조각'), el('b', null, `✨ ${save.bank}`), document.createTextNode(`매일 아침 ${Math.round(bankRate() * 1000) / 10}% 이자 (하루 최대 ${50 + save.rank * 25}) · 쓰러져도 안전해요`));
    body.appendChild(box1);
    const mk = (label, fn) => { const b = el('button', null, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const dep = (n) => () => { n = Math.min(n, save.coins); if (n <= 0) { toast('맡길 별조각이 없어요.'); return; } save.coins -= n; save.bank += n; sfx.coin(); toast(`🏦 ✨${n} 저금했어요.`); questEvent('deposit', null, n); afterBuy(); };
    const wd = (n) => () => { n = Math.min(n, save.bank); if (n <= 0) { toast('찾을 별조각이 없어요.'); return; } save.bank -= n; save.coins += n; sfx.coin(); toast(`🏦 ✨${n} 찾았어요.`); afterBuy(); };
    h3('맡기기'); const r1 = el('div', 'btn-row'); r1.append(mk('✨10', dep(10)), mk('✨50', dep(50)), mk('전부', dep(Infinity))); body.appendChild(r1);
    h3('찾기'); const r2 = el('div', 'btn-row'); r2.append(mk('✨10', wd(10)), mk('✨50', wd(50)), mk('전부', wd(Infinity))); body.appendChild(r2);
  } else if (id === 'gym') {
    h3('🏋️ 운동하기');
    trainRow(body, 'str', { name: '바벨 들기', fee: 5, en: 20, title: '💪 바벨 들기', hint: '표시가 초록 칸에 오면 번쩍!', speed: 1, zone: 0.22 });
    trainRow(body, 'vit', { name: '러닝머신 달리기', fee: 5, en: 20, title: '❤️ 러닝머신', hint: '박자에 맞춰 발을 굴러요!', speed: 1.15, zone: 0.24, rounds: 4 });
    body.appendChild(el('p', 'hint', '힘이 세지면 공격이 아파지고, 체력이 늘면 오래 버텨요.'));
    h3('💪 체술 배우기'); for (const sk of skillsAt('gym')) skillRow(body, sk);
    body.appendChild(skillHint());
  } else if (id === 'library') {
    h3('📖 공부하기');
    trainRow(body, 'int', { name: '책 읽고 외우기', fee: 5, en: 15, title: '🧠 그림 순서 외우기', hint: '나오는 순서를 잘 봐요!', game: 'memory' });
    h3('✨ 마법 배우기'); for (const sk of skillsAt('library')) skillRow(body, sk);
    body.appendChild(skillHint());
    body.appendChild(itemRow({ icon: TRAINS.bolt.emoji, name: TRAINS.bolt.name, desc: TRAINS.bolt.desc, right: save.train?.bolt ? '⭐'.repeat(save.train.bolt.stars) : '무료', onClick: () => enterTraining('bolt') }));
    body.appendChild(el('p', 'hint', '지혜가 오르면 경험치를 더 받고 마법이 세져요.'));
  } else if (id === 'dojo') {
    h3('🥋 수련하기');
    trainRow(body, 'agi', { name: '발놀림 수련', fee: 5, en: 20, title: '🏃 발놀림 수련', hint: '빠르니까 집중!', speed: 1.5, zone: 0.24, rounds: 4 });
    h3('⚔️ 검술 배우기'); for (const sk of skillsAt('dojo')) skillRow(body, sk);
    body.appendChild(skillHint());
    h3('🎯 스킬 훈련장');
    save.train ??= {};
    for (const tid of TRAIN_ORDER) {
      const TR = TRAINS[tid]; const rec = save.train[tid];
      const lock = TR.skill && !save.skills.includes(TR.skill);
      body.appendChild(itemRow({ icon: TR.emoji, name: TR.name, desc: `${TR.desc}${lock ? ' · 배우기 전 체험 가능' : ''}`, right: rec ? '⭐'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) : '무료', onClick: () => enterTraining(tid) }));
    }
    h3('🔥 실전 대련');
    body.appendChild(itemRow({ icon: '🥋', name: '수련장 3판 대련', desc: '몰려오는 적을 세 번 버티면 상금과 힘·민첩 경험', price: priceAt('dojo', 10), was: 10, disabled: save.coins < priceAt('dojo', 10), onClick: () => { const c = priceAt('dojo', 10); if (save.coins < c) return; pay(c); togglePanel('placePanel', false); fadeTo(() => enterDungeon('arena', 1)); } }));
  } else if (id === 'cityhall') {
    if (!save.registered) {
      h3('📝 주민 등록');
      body.appendChild(itemRow({ icon: '📝', name: '반딧불 시 주민으로 등록하기', desc: '환영 선물로 별조각을 드려요', right: '무료', onClick: () => { save.registered = true; sfx.quest(); banner('🎉 반딧불 시 주민이 됐어요!', `모모 시장: "환영해요, ${save.name ? callName(save.name) : '새내기 주민님'}!"`); questEvent('do', 'register'); afterBuy(); } }));
    }
    h3('🏅 칭호');
    const nr = nextRank(); const tot = totalScore();
    const rb = el('div', 'rank-box');
    rb.append(el('b', null, RANKS[save.rank].name), document.createTextNode(nr ? `성장 점수 ${tot} / ${nr.need} (레벨 + 능력치 레벨 합)` : '최고 칭호예요! 반딧불 시의 자랑이에요.'));
    body.appendChild(rb);
    if (nr) {
      body.appendChild(itemRow({
        icon: '🏅', name: `"${nr.name}" 칭호 받기`, desc: tot >= nr.need ? '축하해요! 받을 수 있어요' : `성장 점수가 ${nr.need - tot} 더 필요해요`, right: `✨ +${Math.round((save.rank + 1) * 50 * placeBonus('cityhall'))}`, disabled: tot < nr.need,
        onClick: () => { if (totalScore() < nr.need) return; save.rank += 1; const rc = Math.round(save.rank * 50 * placeBonus('cityhall')); save.coins += rc; sfx.levelUp(); banner(`🏅 ${RANKS[save.rank].name}!`, `시청에서 새 칭호를 받았어요 · ✨+${rc}`); burst(above(1.5), '#ffe68a', 30, 7); checkQuestDone(); afterBuy(); },
      }));
    }
    body.appendChild(el('p', 'hint', '운동·공부·수련으로 능력치를 올리고, 던전에서 레벨을 올리면 칭호가 올라가요.'));
  } else if (id === 'guild') {
    ensureBounties();
    h3('📋 오늘의 의뢰');
    for (const b of save.bounty.list) {
      const ready = b.prog >= b.need && !b.done; const bc = Math.round(b.coins * placeBonus('guild'));
      body.appendChild(itemRow({
        icon: b.done ? '✅' : '📋', name: b.label, desc: `${b.prog}/${b.need}${b.done ? ' · 보상 받음' : ready ? ' · 달성! 눌러서 보상 받기' : objWhere(OBJ_BY_KEY[b.key]) ? ' · 눌러서 길 안내' : ''}`, right: `✨${bc} ⭐${b.xp}`, own: b.done, disabled: b.done || (!ready && !objWhere(OBJ_BY_KEY[b.key])),
        onClick: () => { if (b.done) return; if (!ready) { const t = objWhere(OBJ_BY_KEY[b.key]); if (t) { togglePanel('placePanel', false); setPin(t); } return; } b.done = true; save.coins += bc; sfx.quest(); toast(`⚔️ 의뢰 완료! ✨+${bc}`); gainXp(b.xp); questEvent('bounty'); afterBuy(); },
      }));
    }
    h3('🗝️ 던전 안내');
    for (const [did, T] of DUN_LIST) {
      const rec = save.dun[did];
      body.appendChild(itemRow({ icon: T.emoji, name: `${T.name} (Lv ${T.lv}부터)`, desc: `권장 ⚔️${recPower(T.lv)} · 내 ⚔️${basePower()}${T.intro ? ` · ${T.intro}` : ''}`, right: rec?.cleared ? '🏆' : rec?.best ? `${rec.best}층` : save.level >= T.lv ? '도전!' : '🔒', own: true, disabled: true }));
    }
  } else if (id === 'post') {
    h3('📦 배달 알바');
    const left = 4 - (save.daily.day === save.day ? save.daily.deliver : 0);
    body.appendChild(itemRow({ icon: '📦', name: job ? '배달하는 중이에요!' : '소포 배달하기', desc: job ? `${job.emoji} ${job.name}(으)로 가요` : `시간 안에 문 앞까지 · 기운 -8 · 오늘 ${left}번 남음`, right: `✨ ${Math.round(10 * payMul() * placeBonus('post'))}~`, disabled: Boolean(job) || left <= 0 || save.energy < 8, onClick: startDelivery }));
    body.appendChild(el('p', 'hint', '빨리 도착하면 보너스! 민첩과 매력도 조금씩 올라요.'));
  } else if (id === 'home') {
    h3('🏠 내 방');
    const h = hourNow(); const canSleep = h >= 18 || h < 5 || save.energy < 30;
    body.appendChild(itemRow({ icon: '🌙', name: '푹 자기', desc: canSleep ? '다음 날 아침까지 자요. 체력·기운 전부 회복!' : '저녁 6시부터 잘 수 있어요 (기운이 30 밑이면 낮잠 OK)', right: '무료', disabled: !canSleep, onClick: () => { togglePanel('placePanel', false); sleep(); } }));
    body.appendChild(itemRow({ icon: '🛋️', name: '잠깐 쉬기', desc: '1시간 쉬고 기운 +25', right: '무료', disabled: save.energy >= maxEn(), onClick: () => { advanceClock(1); save.energy = Math.min(maxEn(), save.energy + 25); sfx.pickup(); toast('🛋️ 한숨 돌렸어요. 기운 +25'); afterBuy(); } }));
    body.appendChild(el('p', 'hint', '하숙집은 내 집이에요. 동쪽 "내 집터"에는 B(🔨)로 내 건물을 지을 수 있어요.'));
  } else if (id === 'fishshop') {
    h3('🎣 낚시 도구');
    body.appendChild(gearRow(RODS, 'rod', '🎣', () => '초록 칸이 넓어지고 좋은 물고기가 잘 잡혀요', 'fishshop'));
    h3('🐟 물고기 팔기 (여기가 20% 더 쳐줘요)');
    const fishSell = Object.entries(save.inventory).filter(([n, q]) => q > 0 && FISH.includes(n));
    if (!fishSell.length) body.appendChild(el('p', 'hint', '연못이나 부두 끝에서 E로 낚시해요!'));
    for (const [name, qty] of fishSell) {
      const each = Math.round(SELL[name] * sellMul() * 1.2);
      body.appendChild(itemRow({ icon: ICON[name], name: `${name} × ${qty}`, desc: `하나에 ✨${each}`, right: `전부 ✨${each * qty}`, onClick: () => { addItem(name, -qty, true); save.coins += each * qty; sfx.coin(); toast(`✨ +${each * qty}`); questEvent('sell', null, each * qty); afterBuy(); } }));
    }
  }
}
function advanceClock(hours) { save.clock += hours / 24; }

// 훈련: 미니게임 점수만큼 능력치 경험을 얻는다
const miniSfx = (r) => (r === 'miss' ? sfx.fail() : r === 'perfect' ? sfx.coin() : sfx.pickup());
async function train(k, { fee = 5, en = 20, title, hint, game = 'timing', speed = 1, zone = 0.2, rounds = 3 }) {
  if (P.busy || minigame.active) return;
  if (save.coins < fee) { toast('별조각이 모자라요.'); return; }
  if (save.energy < en) { toast('⚡ 기운이 모자라요. 밥을 먹거나 자고 와요.'); return; }
  save.coins -= fee; save.energy -= en;
  P.busy = true;
  togglePanel('placePanel', false);
  const score = game === 'memory'
    ? await memoryGame({ title, hint, len: 4 + Math.min(2, Math.floor(save.stats[k].lv / 4)), sfx: miniSfx })
    : await timingGame({ title, hint, rounds, speed, zone, sfx: miniSfx });
  P.busy = false;
  const gain = Math.round(10 + score * 18);
  advanceClock(1);
  toast(`${STATS[k].icon} ${STATS[k].name} 경험 +${gain}${score > 0.9 ? ' · 완벽해요!' : ''}`);
  gainStat(k, gain);
  gainXp(3 + Math.round(score * 4));
  questEvent('train', k);
  persist();
  if (placeId && isOpen(PLACES[placeId])) togglePanel('placePanel', true);
}
function dailyCount(key) { if (save.daily.day !== save.day) save.daily = { day: save.day, cook: 0, deliver: 0 }; save.daily[key] += 1; }
async function cookJob() {
  if (P.busy || minigame.active || save.energy < 12) return;
  dailyCount('cook'); save.energy -= 12;
  P.busy = true;
  togglePanel('placePanel', false);
  const score = await timingGame({ title: '🍳 주방 알바', hint: '노릇해지는 순간에 뒤집어요!', rounds: 4, speed: 1.2, zone: 0.22, sfx: miniSfx });
  P.busy = false;
  const payN = Math.round((12 + score * 16) * payMul());
  advanceClock(1.5);
  addCoins(payN, above());
  sfx.coin();
  toast(`🍳 알바비 ✨+${payN}${score > 0.9 ? ' · 보글 아저씨: "솜씨 좋은데?"' : ''}`);
  gainStat('cha', 5 + Math.round(score * 5));
  gainXp(5);
  questEvent('job', 'cook');
  persist();
  if (isOpen(PLACES.restaurant)) togglePanel('placePanel', true);
}
// 배달: 우체국에서 소포를 받아 시간 안에 문 앞까지
let job = null;
function startDelivery() {
  if (job || save.energy < 8) return;
  const cands = Object.values(PLACES).filter((p) => !['post', 'lighthouse', 'barn', 'flower', 'skewer'].includes(p.id));
  const p = pick(cands);
  const d = Math.hypot(p.x - PLACES.post.x, p.z - PLACES.post.z);
  dailyCount('deliver'); save.energy -= 8;
  const max = 22 + d / 4.2;
  job = { to: p.id, name: p.name, emoji: p.emoji, x: p.x, z: p.z, t: max, max, pay: Math.round((10 + d * 0.22) * payMul() * placeBonus('post')) };
  parcel.visible = true;
  togglePanel('placePanel', false);
  sfx.quest();
  banner(`📦 ${p.emoji} ${p.name}`, '노란 빛기둥이 선 문 앞까지 배달해요!');
  renderQuests();
}
function finishDelivery() {
  const fast = job.t > job.max * 0.45;
  const payN = job.pay + (fast ? 6 : 0);
  addCoins(payN, above());
  sfx.quest(); sfx.coin();
  banner('📦 배달 완료!', `✨+${payN}${fast ? ' · 빠른 배달 보너스!' : ''}`);
  job = null; parcel.visible = false;
  $('jobHud').classList.add('hidden');
  gainStat('agi', 8); gainStat('cha', 4, true);
  gainXp(8);
  questEvent('job', 'deliver');
  persist();
}
function failDelivery(msg) {
  job = null; parcel.visible = false;
  $('jobHud').classList.add('hidden');
  sfx.fail(); toast(msg);
  renderQuests();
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
  if (minigame.active) { if ([' ', 'e', 'f', 'enter'].includes(k) || /^[1-9]$/.test(k)) { e.preventDefault(); if (!e.repeat) minigame.key(k); } return; }
  if (pv.open) { // 미리보기 창: Enter = 이걸로, Esc = 닫기
    if (k === 'enter') { e.preventDefault(); if (!e.repeat && !$('pvYes').disabled) closePreview(true); } else if (k === 'escape') closePreview(false);
    return;
  }
  keys.add(k);
  if (dialogNpc && ['1', '2', '3'].includes(k)) { $('dChoices').children[Number(k) - 1]?.click(); return; }
  if (dialogNpc && k === 'escape') { closeDialog(); return; }
  if (dialogNpc && k === 'enter') { e.preventDefault(); $('dForm').classList.remove('hidden'); $('dInput').focus(); return; }
  if (e.repeat) return;
  if (k === 'e') interact();
  else if (k === ' ') { e.preventDefault(); jump(); }
  else if (k === 'f') { attack(); startHold(); }
  else if (k === 'b') togglePanel('buildPanel');
  else if (k === 'i' || k === 'tab') { e.preventDefault(); togglePanel('invPanel'); }
  else if (k === 'p') togglePanel('statPanel');
  else if (panelOpen('mapPanel') && (k === '+' || k === '=')) zoomMap(1.6);
  else if (panelOpen('mapPanel') && (k === '-' || k === '_')) zoomMap(1 / 1.6);
  else if (k === 'm') togglePanel('mapPanel');
  else if (k === 'z') trySleep();
  else if (k === 'c') toggleCamLock();
  else if (k === 'x' && pk.on) endParkour('🏃 파쿠르를 그만뒀어요.');
  else if (k === 'x' && P.area === 'dungeon') askLeaveDungeon();
  else if (k === 'h') openSettings(true);
  else if (k === 'j') toggleQuests();
  else if (k === 'k') pets.toggle();
  else if (k === 'g') treasure.toggle(); // 💎 보물 도감
  else if (k === 'o') events.toggle(); // 📅 행사 달력
  else if ((k === 'r' || k === 'q') && ghost) rotateGhost(k === 'q' ? 1 : -1);
  else if (k === 'q') useSkill('dash');
  else if (k === 'r') useSkillSlot(0);
  else if (k === 't') useSkillSlot(1);
  else if (k === 'v') useSkillSlot(2);
  else if (k === 'n') skills.toggle(); // ✨ 기술 고르기
  else if (k === 'enter' && ghost) placeGhost();
  else if (k === 'escape') { if (ghost || editPick) cancelGhost(); else PANELS.forEach((p) => $(p).classList.add('hidden')); }
  else if (/^[1-8]$/.test(k)) useSlot(Number(k) - 1);
});
window.addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); keys.delete(k); if (k === 'f') releaseHold(); });
window.addEventListener('blur', () => { keys.clear(); dive.touch = false; });

// 카메라: 마우스 드래그/한 손가락 드래그, 휠/두 손가락 핀치
const pointers = new Map();
let pinch0 = 0;
let lastTouchUp = -1e9;
canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, t: performance.now() });
  canvas.setPointerCapture(e.pointerId);
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); if (ghost) ghost.grab = null; }
  else if (ghost && isTouch) grabGhost(e); // 놓을 건물을 손가락으로 잡았으면 화면 대신 건물이 움직인다
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x; const dy = e.clientY - p.y;
  p.moved += Math.abs(dx) + Math.abs(dy);
  if (p.moved > 10 && P.holdId === e.pointerId) cancelHold(); // 화면을 끌어 돌리는 중
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch0) cam.dist = Math.min(26, Math.max(5, cam.dist * (pinch0 / d)));
    pinch0 = d;
    return;
  }
  if (ghost?.grab?.id === e.pointerId) { dragGhost(e.clientX, e.clientY); return; }
  if (document.pointerLockElement === canvas) return;
  const sens = e.pointerType === 'touch' ? 0.008 : 0.0065;
  cam.yaw -= dx * sens;
  cam.pitch = Math.min(1.2, Math.max(0.05, cam.pitch + dy * sens * 0.6));
});
function endPointer(e) {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch0 = 0;
  if (P.holdId === e.pointerId && P.charge > 0) { releaseHold(); return; }
  if (P.holdId === e.pointerId) cancelHold();
  if (e.pointerType !== 'mouse') lastTouchUp = performance.now();
  if (ghost?.grab?.id === e.pointerId) { ghost.grab = null; return; }
  if (!p || p.moved > 10 || performance.now() - p.t > 350) return;
  if (e.pointerType === 'mouse') return; // 마우스 왼쪽 클릭은 아래 mousedown/mouseup에서 따로 처리
  if (editPick) pickBuilding(e.clientX, e.clientY);
  else if (ghost) moveGhostTo(e.clientX, e.clientY); // 톡 누른 자리로 옮긴다 (짓기는 단추로)
}
canvas.addEventListener('pointerup', endPointer);
// 마우스 왼쪽 버튼: 포인터 이벤트는 버튼이 여러 개 눌리면(오른쪽으로 화면을 돌리는 중) 왼쪽 클릭을 따로 알려 주지 않는다.
// 그래서 mousedown/mouseup으로 따로 받아서, 오른쪽을 누른 채로도 공격·모아 베기가 된다.
let mouseL = null;
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  mouseL = { t: performance.now(), x: e.clientX, y: e.clientY };
  if (!ghost && !editPick) startHold('mouseL');
});
window.addEventListener('mousemove', (e) => {
  if (!mouseL || document.pointerLockElement === canvas) return;
  if (Math.abs(e.clientX - mouseL.x) + Math.abs(e.clientY - mouseL.y) > 10 && !(e.buttons & 2) && P.holdId === 'mouseL') { cancelHold(); mouseL.drag = true; } // 왼쪽으로 끌어 화면 돌리는 중
});
window.addEventListener('mouseup', (e) => {
  if (e.button !== 0 || !mouseL) return;
  const m = mouseL; mouseL = null;
  if (P.holdId === 'mouseL' && P.charge > 0) { releaseHold(); return; }
  if (P.holdId === 'mouseL') cancelHold();
  if (m.drag || performance.now() - m.t > 350) return;
  const fromTouch = performance.now() - lastTouchUp < 800; // 손가락 톡 뒤에 따라오는 가짜 마우스 클릭 (위 endPointer에서 이미 처리함)
  if (editPick) { if (!fromTouch) pickBuilding(e.clientX, e.clientY); }
  else if (ghost) { if (fromTouch) return; if (isTouch) moveGhostTo(e.clientX, e.clientY); else placeGhost(); }
  else attack();
});
canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); pinch0 = 0; if (ghost?.grab?.id === e.pointerId) ghost.grab = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
function setCamLock(on) {
  camLock = on;
  $('camBtn').classList.toggle('on', on); $('tCam').classList.toggle('on', on);
  $('camBadge').classList.toggle('hidden', !on);
  $('crosshair').classList.toggle('hidden', !on || isTouch);
  $('camBadge').textContent = isTouch ? '🔒 화면 고정' : '🔒 화면 고정 (C로 풀기)';
}
function lockCam() {
  if (isTouch) { setCamLock(true); return; }
  try { const r = canvas.requestPointerLock(); if (r?.catch) r.catch(() => setCamLock(true)); } catch { setCamLock(true); }
  setCamLock(true);
}
function toggleCamLock() {
  camRelock = false;
  if (isTouch) { setCamLock(!camLock); return; }
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  else if (camLock) setCamLock(false);
  else lockCam();
}
// 대화·가게·가방처럼 마우스가 필요한 동안에는 화면 고정을 잠깐 풀고, 닫히면 다시 고정한다
let camRelock = false;
function autoCamLock() {
  if (isTouch) return;
  const needMouse = Boolean(dialogNpc) || minigame.active || pv.open || PANELS.some(panelOpen) || $('settings').open || $('loginDlg').open;
  if (needMouse && camLock) { camRelock = true; if (document.pointerLockElement === canvas) document.exitPointerLock(); setCamLock(false); }
  else if (!needMouse && camRelock) { camRelock = false; lockCam(); }
}
document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === canvas; if (on || !camRelock) setCamLock(on); });
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  cam.yaw -= e.movementX * 0.0035;
  cam.pitch = Math.min(1.2, Math.max(0.05, cam.pitch + e.movementY * 0.0025));
});
function setAutoRun(on) { autoRun = on; $('runBtn').classList.toggle('on', on); $('tRun').classList.toggle('on', on); }
$('runBtn').addEventListener('click', () => setAutoRun(!autoRun));
$('camBtn').addEventListener('click', toggleCamLock);
$('tRun').addEventListener('pointerdown', (e) => { e.preventDefault(); if (boostable()) { sfx.unlock(); BOOST.held = true; } else setAutoRun(!autoRun); }); // 탈것에서는 꾹 누르는 🚀 부스터
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('tRun').addEventListener(ev, () => { BOOST.held = false; });
$('tCam').addEventListener('pointerdown', (e) => { e.preventDefault(); toggleCamLock(); });
canvas.addEventListener('wheel', (e) => {
  if (ghost) { rotateGhost(e.deltaY > 0 ? -1 : 1, STEP5); return; } // 짓는 중에는 휠이 건물을 5°씩 돌린다
  cam.dist = Math.min(26, Math.max(5, cam.dist + e.deltaY * 0.01));
}, { passive: true });

// ================= 입력 (폰) =================
if (isTouch) {
  document.body.classList.add('is-touch');
  $('touchUI').classList.remove('hidden');
  $('prompt').querySelector('kbd').textContent = '✋';
  const base = $('joy'); const knob = $('knob');
  let jid = null;
  const setJoy = (e) => {
    const r = base.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    joy.x = x; joy.y = y;
    const kr = r.width * 0.3;
    knob.style.transform = `translate(${x * kr}px, ${y * kr}px)`;
  };
  base.addEventListener('pointerdown', (e) => { sfx.unlock(); jid = e.pointerId; base.setPointerCapture(jid); setJoy(e); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === jid) setJoy(e); });
  const end = (e) => { if (e.pointerId !== jid) return; jid = null; joy.x = 0; joy.y = 0; knob.style.transform = ''; };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
  const hold = { attack: false };
  $('tJump').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); jump(); });
  $('tAttack').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); hold.attack = true; attack(); startHold(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('tAttack').addEventListener(ev, () => { if (hold.attack) releaseHold(); hold.attack = false; });
  $('tInteract').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); dive.touch = true; interact(); });
  $('prompt').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); dive.touch = true; interact(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) for (const id of ['tInteract', 'prompt']) $(id).addEventListener(ev, () => { dive.touch = false; }); // 잠수: 꾹 누르면 배로
  $('tDash').addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); useSkill('dash'); });
  SLOT_TBTN.forEach((id, i) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); useSkillSlot(i); }));
  setInterval(() => { if (hold.attack && P.area !== 'dungeon') attack(); }, 120); // 밖에서는 꾹 누르면 연속 채집 (던전에서는 모아 베기)
}
// v5.27 기술 칸: 끼운 기술 세 개가 R·T·V(폰은 오른쪽 단추 세 개)에 놓인다. 빈칸은 PC에선 흐린 ＋, 폰에선 숨긴다
$('skDash').addEventListener('click', () => useSkill('dash'));
SLOT_BTN.forEach((id, i) => $(id).addEventListener('click', () => { if (skills.slotSkill(i)) useSkillSlot(i); else skills.toggle(true); }));
function updateSkillBar() {
  for (let i = 0; i < SLOTS; i++) {
    const id = skills.slotSkill(i); const S = id ? SKILLS[id] : null;
    const a = $(SLOT_BTN[i]); const b = $(SLOT_TBTN[i]);
    a.classList.toggle('locked', !S); b.classList.toggle('locked', !S);
    a.firstElementChild.textContent = S ? S.icon : '＋'; a.title = S ? `${S.name} (${SLOT_KEYS[i]})` : `빈칸 (${SLOT_KEYS[i]}) · 눌러서 기술 고르기`;
    b.textContent = S ? S.icon : '';
  }
  queueLayout();
}
function useSkillSlot(i) {
  const id = skills.slotSkill(i);
  if (id) { useSkill(id); return; }
  if (P.area === 'dungeon' && elapsed - (useSkillSlot.t ?? -9) > 2) { useSkillSlot.t = elapsed; toast(save.skills.length ? '빈칸이에요. 🎒 가방 → ✨ 기술에서 끼워요' : '🔒 도장·도서관·체육관에서 기술을 배워요'); }
}

$('buildBtn').addEventListener('click', () => togglePanel('buildPanel'));
$('invBtn').addEventListener('click', () => { sfx.unlock(); togglePanel('invPanel'); });
$('statBtn').addEventListener('click', () => togglePanel('statPanel'));
$('mapBtn').addEventListener('click', () => togglePanel('mapPanel'));
$('sleepBtn').addEventListener('click', () => { togglePanel('invPanel', false); trySleep(); });
$('keysBtn').addEventListener('click', () => { togglePanel('invPanel', false); openSettings(true); });
// 미션 창 접기·펴기 (J)
const Q_KEY = 'fv_q_closed';
function toggleQuests(closed = !$('quests').classList.contains('closed')) {
  $('quests').classList.toggle('closed', closed);
  $('qArrow').textContent = closed ? '▸' : '▾';
  store.set(Q_KEY, closed ? '1' : '');
}
$('qToggle').addEventListener('click', () => { sfx.unlock(); toggleQuests(); });
// 오른쪽 위 ☰ 메뉴: 작은 단추들을 하나로 접어 두고, 누르면 큰 단추 목록이 펼쳐진다
function toggleMenu(open = !$('menuRow').classList.contains('open')) { if (open && isTouch && panelOpen('invPanel')) togglePanel('invPanel', false); $('menuRow').classList.toggle('open', open); $('menuBtn').classList.toggle('on', open); $('menuBtn').setAttribute('aria-expanded', String(open)); }
$('menuBtn').addEventListener('click', (e) => { e.stopPropagation(); sfx.unlock(); toggleMenu(); });
$('menuRow').addEventListener('click', (e) => { if (e.target.id !== 'muteBtn') toggleMenu(false); });
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#menuRow, #menuBtn')) toggleMenu(false); });
$('findBtn').addEventListener('click', () => { sfx.unlock(); togglePanel('mapPanel', true); setTimeout(() => { $('mapSearch').focus(); }, 60); });
$('muteBtn').addEventListener('click', () => { sfx.setMuted(!sfx.muted); music.setMuted(sfx.muted); $('muteBtn').textContent = sfx.muted ? '🔇' : '🔊'; });
$('muteBtn').textContent = sfx.muted ? '🔇' : '🔊';

// ================= 충돌·이동 =================
// 원(r)과 네모(hw, hd) 충돌체 밖으로 밀어낸다
function pushOut(x, z, pr, cols, skipLow = false, y = null) {
  for (const c of cols) {
    if (c.off || (c.ref && !c.ref.alive)) continue;
    if (y !== null && c.top !== undefined && y >= c.top - 0.3) continue; // 그 위에 올라서 있다
    if (skipLow && (c.ref || (c.h !== undefined && c.h <= 1.2))) continue;
    const dx = x - c.x; const dz = z - c.z;
    if (c.hw !== undefined) {
      const px = c.hw + pr - Math.abs(dx); const pz = c.hd + pr - Math.abs(dz);
      if (px > 0 && pz > 0) { if (px < pz) x = c.x + (dx < 0 ? -1 : 1) * (c.hw + pr); else z = c.z + (dz < 0 ? -1 : 1) * (c.hd + pr); }
    } else {
      const d = Math.hypot(dx, dz); const min = c.r + pr;
      if (d < min && d > 0.0001) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
    }
  }
  return [x, z];
}
function clampDungeon(x, z, pad) {
  if (!D) return [x, z];
  if (D.circle) { const d = Math.hypot(x, z); const lim = D.circle - pad; if (d > lim) { x *= lim / d; z *= lim / d; } }
  else { const lim = D.half - pad; x = Math.max(-lim, Math.min(lim, x)); z = Math.max(-lim, Math.min(lim, z)); }
  return [x, z];
}
const SKY_WALK_R = 110; // 하늘섬과 구름 발판·별 조각섬이 모두 들어가고도 남는 반지름 (이 안의 땅은 전부 바다 밑)
const SUBSTEP = 0.35; // 한 번에 움직이는 가장 긴 거리. 가장 얇은 울타리(반 두께 0.3 + 몸 0.45)의 절반보다 짧아야 건너편으로 밀려 나가지 않는다
function resolveCollisions(pos, prevX, prevZ) {
  let x = pos.x - ox(); let z = pos.z;
  [x, z] = pushOut(x, z, 0.45, colliders[P.area], false, pos.y);
  if (P.area === 'city' && dive.on) { /* v5.8 잠수 중: 물속을 마음대로 헤엄친다 (산호 바다 둘레는 diveStep이 막는다) */ }
  else if (P.area === 'city' && Math.hypot(x - SKY.x, z - SKY.z) < SKY_WALK_R) { /* v5.9 구름 하늘섬: 발판 위를 걷는 곳이라 "큰 섬 밖·깊은 물은 못 감"에 걸리면 안 된다. 아래는 바다뿐이고, 떨어지면 구조선이 데려간다 */ }
  else if (P.area === 'city') {
    const d = Math.hypot(x, z); const lim = WORLD_R + 4;
    if (d > lim && !nearIsland(x, z)) { x *= lim / d; z *= lim / d; }
    if (!onDock(x, z) && heightAt(x, z) < SEA_Y - 0.3) { x = prevX; z = prevZ; } // 깊은 물은 못 들어간다
  } else [x, z] = clampDungeon(x, z, 0.6);
  pos.x = x + ox(); pos.z = z;
}

const canAct = () => !(P.busy || dialogNpc || minigame.active || save.hp <= 0 || fading);
// v5.13 점프 판정: 발판 끝을 살짝 지나서 눌러도(COYOTE), 땅에 닿기 직전에 미리 눌러도(JUMP_BUF) 뛴다.
const COYOTE = 0.12; // 땅을 떠난 뒤에도 점프를 받아 주는 시간(초)
const JUMP_BUF = 0.15; // 공중에서 누른 점프를 기억해 두는 시간(초)
const EDGE = 0.3; // 발판 가장자리 밖으로 이만큼 벗어나도 서 있다 (몸 반지름 0.4보다 조금 작게)
const HEAD = 1.8; // 머리 높이: 발판 밑에서 뛰면 여기까지 올라가서 닿는다
function jump() {
  if (dive.on) { if (canAct()) { P.vy = 6.5; P.onGround = false; } return; } // 물속: 언제든 헤엄쳐 올라간다
  if (P.ride) { if (P.ride === 'car' && canAct()) sfx.honk(); return; }
  if (!canAct() || (P.onGround && P.lowCeil)) return;
  const late = !P.onGround && P.coyote > 0 && P.vy <= 0.5 && !P.plunge; // 방금 발판에서 걸어 나왔다 (튕겨 오르는 중·내려찍는 중은 아님)
  if (!P.onGround && !late) { P.jumpBuf = JUMP_BUF; return; } // 공중: 곧 땅에 닿으면 그때 뛴다
  P.vy = P.area === 'dungeon' ? 12.5 : 12; P.onGround = false; P.coyote = 0; P.jumpBuf = 0;
  sfx.jump();
}

// ================= 탈것 (자동차·전차) =================
// 자리 위치(탈것 기준). 앞이 +z
const SEAT = { car: { x: 0.38, y: -0.04, z: -0.42 }, tram: { x: 0, y: 2.24, z: -1.25 } };
const toWorld = (base, yaw, lx2, lz2) => [base.x + lx2 * Math.cos(yaw) + lz2 * Math.sin(yaw), base.z - lx2 * Math.sin(yaw) + lz2 * Math.cos(yaw)];
function placeCar(dt = 1) {
  const sn = Math.sin(car.yaw); const cs = Math.cos(car.yaw);
  const hf = heightAt(car.x + sn * 1.3, car.z + cs * 1.3); const hb = heightAt(car.x - sn * 1.3, car.z - cs * 1.3);
  const hp = heightAt(car.x + cs * 0.95, car.z - sn * 0.95); const hn = heightAt(car.x - cs * 0.95, car.z + sn * 0.95);
  const k = Math.min(1, dt * 10); const m = car.mesh;
  m.position.set(car.x, Math.max((hf + hb) / 2, (hp + hn) / 2), car.z);
  m.rotation.y = car.yaw;
  m.rotation.x += (Math.atan2(hb - hf, 2.6) - m.rotation.x) * k;
  m.rotation.z += (Math.atan2(hp - hn, 1.9) - m.rotation.z) * k;
}
let honkCd = 0;
function driveCar(dt, mx, mz) {
  honkCd = Math.max(0, honkCd - dt);
  const top = inCity(car.x, car.z) ? 24 : 15; // 도시 길에서 더 빠르다
  if (mz > 0.1) car.v += (car.v < 0 ? 26 : 13) * mz * dt;
  else if (mz < -0.1) car.v += (car.v > 0 ? 28 : 9) * mz * dt;
  else car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), 6 * dt);
  if (car.v > top) car.v = Math.max(top, car.v - 22 * dt);
  car.v = Math.max(-7, car.v);
  car.steer += (Math.max(-1, Math.min(1, mx)) - car.steer) * Math.min(1, dt * 6);
  const grip = Math.max(-1, Math.min(1, car.v / 6));
  car.yaw += car.steer * (2.3 - Math.min(0.9, Math.abs(car.v) / 28)) * grip * dt;
  const px = car.x; const pz = car.z;
  const tx = px + Math.sin(car.yaw) * car.v * dt; const tz = pz + Math.cos(car.yaw) * car.v * dt;
  let [x, z] = pushOut(tx, tz, 1.4, colliders.city);
  [x, z] = pushOut(x, z, 1.4, parkour.low);
  for (const n of residents.list) {
    if (n.state === 'inside') continue;
    const d = Math.hypot(x - n.x, z - n.z);
    if (d < 2 && d > 0.001) { x = n.x + ((x - n.x) / d) * 2; z = n.z + ((z - n.z) / d) * 2; if (Math.abs(car.v) > 3 && honkCd <= 0) { honkCd = 1.5; sfx.honk(); } }
  }
  const dr = Math.hypot(x, z); const lim = WORLD_R + 2;
  if (dr > lim) { x *= lim / dr; z *= lim / dr; }
  if (!onDock(x, z) && heightAt(x, z) < SEA_Y + 0.05) { x = px; z = pz; car.v *= -0.25; } // 물에는 못 들어간다
  const push = Math.hypot(x - tx, z - tz);
  if (push > 0.02) {
    if (Math.abs(car.v) > 10 && push > 0.14) { shake = 0.3; sfx.land(); burst(new THREE.Vector3(x, car.mesh.position.y + 0.8, z), '#ffe68a', 6, 4); }
    car.v *= Math.max(0.25, 1 - push * 3.2);
  }
  car.x = x; car.z = z;
  placeCar(dt);
  const u = car.mesh.userData;
  for (const w of u.wheels) { w.spin.rotation.x += (car.v * dt) / 0.44; if (w.front) w.pivot.rotation.y = car.steer * 0.5; }
  u.steer.rotation.z = car.steer * 1.3;
  u.body.rotation.z += (-car.steer * grip * 0.07 - u.body.rotation.z) * Math.min(1, dt * 6);
  if (Math.abs(car.v) > 9 && Math.random() < dt * 14 && !inCity(car.x, car.z)) burst(new THREE.Vector3(car.x - Math.sin(car.yaw) * 2, car.mesh.position.y + 0.3, car.z - Math.cos(car.yaw) * 2), '#d8c9a8', 2, 2);
  if (!camLock && Math.abs(car.v) > 1.5) { let d = car.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 2.4); } // 카메라가 차 뒤를 따라온다
}
// 탈것 위의 내 자리와 앉은 자세
function seatRider(dt) {
  const isCar = P.ride === 'car';
  const base = isCar ? car : city.tram.position; const yaw = isCar ? car.yaw : city.tram.rotation.y;
  const seat = SEAT[P.ride];
  const [x, z] = toWorld(base, yaw, seat.x, seat.z);
  player.position.set(x, (isCar ? car.mesh.position.y : city.tram.position.y) + seat.y, z);
  player.rotation.y = yaw; P.facing = yaw; P.vy = 0; P.vx = 0; P.vz = 0; P.onGround = true;
  animateHumanoid(player, 0, dt, false);
  const u = player.userData;
  u.legL.rotation.x = u.legR.rotation.x = -1.42; u.kneeL.rotation.x = u.kneeR.rotation.x = 1.3;
  u.body.rotation.x = 0; u.torso.rotation.x = isCar ? 0.06 : 0;
  if (isCar) { u.armL.rotation.x = -1.05 - car.steer * 0.18; u.armR.rotation.x = -1.05 + car.steer * 0.18; u.elbowL.rotation.x = u.elbowR.rotation.x = -0.45; u.armL.rotation.z = -0.12; u.armR.rotation.z = 0.12; }
  else { u.armL.rotation.x = u.armR.rotation.x = -0.5; u.elbowL.rotation.x = u.elbowR.rotation.x = -0.75; }
}
function startRide(kind) {
  if (pk.on) endParkour('🏃 탈것에 타서 파쿠르를 그만뒀어요.');
  P.ride = kind; P.work = null; P.dashT = 0; P.plat = null;
  P.rideFrom = { x: player.position.x, z: player.position.z };
  player.userData.tool.visible = false; parcel.visible = false;
  if (kind === 'car') {
    car.col.off = true; car.v = 0;
    sfx.door();
    toast(isTouch ? '🚗 조이스틱으로 운전해요. ⤴는 경적!' : '🚗 W·S로 달리고 A·D로 방향 · Space 경적');
  } else {
    city.tramSt.boost = 1.7;
    sfx.bell();
    toast('🚋 전차 지붕에 탔어요. 도시를 한 바퀴 돌아요.');
  }
  seatRider(0.016);
}
function endRide() {
  const kind = P.ride;
  if (!kind) return;
  if (kind === 'boat') { abortVoyage(); return; }
  if (kind === 'sail') { abortSail(); return; }
  if (kind === 'plane') { const D0 = plane.air || plane.y > SKY.y - 2 ? ALL_DOCKS[0] : (dockNearPlane() ?? ALL_DOCKS[0]); abortPlane(); player.position.set(D0.land.x, heightAt(D0.land.x, D0.land.z), D0.land.z); return; }
  if (kind === 'fun') { endFunRide(); return; }
  P.ride = null;
  parcel.visible = Boolean(job);
  const isCar = kind === 'car';
  const base = isCar ? car : city.tram.position; const yaw = isCar ? car.yaw : city.tram.rotation.y;
  if (isCar) { car.v = 0; car.steer = 0; car.col.off = false; car.col.x = car.x; car.col.z = car.z; } else city.tramSt.boost = 1;
  if (P.rideFrom && Math.hypot(base.x - P.rideFrom.x, base.z - P.rideFrom.z) > 28) questEvent('vehicle', kind); // 다른 동네까지 갔을 때만
  const side = isCar ? 2.3 : 3.1;
  let best = null;
  for (const [ax, az] of [[side, 0], [-side, 0], [0, -(side + 1.8)], [0, side + 1.8]]) {
    const [x, z] = toWorld(base, yaw, ax, az);
    const [qx, qz] = pushOut(x, z, 0.45, colliders.city);
    const cost = Math.hypot(qx - x, qz - z) + (!onDock(qx, qz) && heightAt(qx, qz) < SEA_Y - 0.3 ? 99 : 0);
    if (!best || cost < best.cost - 0.01) best = { x: qx, z: qz, cost };
  }
  player.position.set(best.x, heightAt(best.x, best.z), best.z);
  P.vy = 0; P.onGround = true; P.facing = yaw; player.rotation.y = yaw;
  sfx.door();
}

// ================= 배 (섬 오가기) =================
// 부두의 배에 타서 갈 곳을 고르면, 큰 섬을 빙 도는 뱃길을 따라 간다. 가는 동안 E(⏩)로 빨리 가기.
const SAIL_SPEED = 15;
let voyage = null; // { from, to, curve, len, s, v, fast, arriving }
let ferryFrom = null;
function nearDock(x, z) {
  for (const D of ALL_DOCKS) if (Math.hypot(D.boat.x - x, D.boat.z - z) < 4.6) return D;
  return null;
}
function openFerry(D) { ferryFrom = D; sfx.door(); togglePanel('ferryPanel', true); }
function renderFerry() {
  const D = ferryFrom; if (!D) return;
  setText('ferryTitle', D.main ? `⛵ ${D.name}` : `⛵ ${D.name} 부두`);
  const body = $('ferryBody'); body.replaceChildren();
  body.appendChild(itemRow({ icon: '🚤', name: '배 직접 몰기', desc: '어느 섬이든 · 바다 보물 · 부표 레이스', right: '⛵', onClick: () => startSail(D) }));
  body.appendChild(itemRow({ icon: '✈️', name: '비행기 조종하기', desc: `어디든 날아가요 · ${SKY.emoji} ${SKY.name} ${'⭐'.repeat(SKY.stars)}`, right: '🛫', onClick: () => startPlane(D) }));
  // 큰 섬 항구들은 한 줄짜리 작은 단추로 (목록이 길어지지 않게). 섬에서는 돌아가는 줄이 맨 위, 큰 섬에서는 맨 아래
  const secsTo = (T) => Math.round(voyagePath(D, T).getLength() / SAIL_SPEED);
  const ports = el('div', 'port-row');
  ports.appendChild(el('span', 'port-label', D.main ? '⚓ 다른 항구' : '🏙️ 반딧불 시'));
  for (const { T, secs } of HARBORS.filter((T) => T.id !== D.id).map((T) => ({ T, secs: secsTo(T) })).sort((p, q) => p.secs - q.secs)) {
    const pb = el('button', 'port-btn'); pb.type = 'button'; pb.title = `${T.name} · 큰 섬 ${T.side}`;
    pb.append(el('b', '', T.side), el('span', '', `${secs}초`));
    pb.addEventListener('click', () => startVoyage(D, T));
    ports.appendChild(pb);
  }
  if (!D.main) body.appendChild(ports);
  for (const T of ISLANDS.filter((I) => I.id !== D.id).sort((p, q) => (p.stars ?? 0) - (q.stars ?? 0))) { // 쉬운 섬부터
    const seen = save.isles.seen.includes(T.id);
    body.appendChild(itemRow({
      icon: T.emoji, name: `${T.name}${seen ? '' : ' ❔'}`,
      desc: !T.stars ? T.desc : `${'⭐'.repeat(T.stars)} Lv ${T.lv}${save.level < T.lv ? ' ⚠️' : ''} · ${T.desc.split(' · ')[0]}`, right: `${secsTo(T)}초`,
      onClick: () => startVoyage(D, T),
    }));
  }
  if (D.main) body.appendChild(ports);
  body.appendChild(el('p', 'hint', isTouch ? '배는 공짜! 가는 동안 ⏩를 누르면 빨리 가요.' : '배는 공짜! 가는 동안 E를 누르면 빨리 가요.'));
}
function startVoyage(from, to) {
  if (!canAct() || P.ride) return;
  $('ferryPanel').classList.add('hidden');
  if (pk.on) endParkour('⛵ 배를 타서 파쿠르를 그만뒀어요.');
  const curve = voyagePath(from, to);
  voyage = { from, to, curve, len: curve.getLength(), s: 0, v: 2, fast: false, arriving: false };
  P.ride = 'boat'; P.work = null; P.dashT = 0; P.plat = null; P.vy = 0; P.vx = 0; P.vz = 0;
  player.userData.tool.visible = false;
  isles.boats[from.id].visible = false;
  const b = isles.sailBoat; b.visible = true; b.rotation.set(0, from.boat.yaw, 0); b.position.set(from.boat.x, SEA_Y + 0.1, from.boat.z);
  cam.yaw = from.boat.yaw;
  sfx.bell();
  sailStep(0.016);
}
function sailStep(dt) {
  const V = voyage; if (!V) return;
  const remain = V.len - V.s;
  const want = Math.min(V.fast ? SAIL_SPEED * 4 : SAIL_SPEED, 2.5 + remain * 0.8); // 도착 전엔 천천히
  V.v += (want - V.v) * Math.min(1, dt * (V.fast ? 3 : 1.1));
  V.s = Math.min(V.len, V.s + V.v * dt);
  const u = V.s / V.len;
  const p = V.curve.getPointAt(u); const tg = V.curve.getTangentAt(u);
  const b = isles.sailBoat;
  const yaw = Math.atan2(tg.x, tg.z);
  let dy = yaw - b.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  b.rotation.y += dy * Math.min(1, dt * 3.5);
  b.rotation.z += ((-dy * 0.9) + Math.sin(elapsed * 1.6) * 0.035 - b.rotation.z) * Math.min(1, dt * 3); // 돌 때 기울고 물결에 흔들린다
  b.rotation.x = Math.sin(elapsed * 1.3) * 0.03 - Math.min(0.06, V.v * 0.002);
  b.position.set(p.x, SEA_Y + 0.1 + Math.sin(elapsed * 2.1) * 0.09, p.z);
  if (b.userData.flag) b.userData.flag.rotation.y = Math.sin(elapsed * 9) * 0.25 + 0.4;
  // 갑판 앞쪽에 서 있기
  const [x, z] = toWorld(b.position, b.rotation.y, 0, 1.6);
  player.position.set(x, b.position.y + 0.62, z);
  player.rotation.y = b.rotation.y; P.facing = b.rotation.y; P.vy = 0; P.vx = 0; P.vz = 0; P.onGround = true;
  animateHumanoid(player, 0, dt, false);
  // 물보라
  if (V.v > 4 && Math.random() < dt * (V.fast ? 40 : 18)) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const [wx, wz] = toWorld(b.position, b.rotation.y, side * 1.3, 2.2);
    burst(new THREE.Vector3(wx, SEA_Y + 0.3, wz), '#ffffff', 2, 2.5);
  }
  if (!camLock) { let d = b.rotation.y - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 1.4); }
  if (remain < 1.2 && !V.arriving) { V.arriving = true; fadeTo(finishVoyage); }
}
function finishVoyage() {
  const V = voyage; if (!V) return;
  abortVoyage();
  arriveAt(V.to);
}
// 부두에 내리기 (배로 가든 직접 몰든)
function arriveAt(to) {
  const L = to.land; const face = to.boat.yaw + Math.PI;
  player.position.set(L.x, heightAt(L.x, L.z), L.z);
  P.facing = face; player.rotation.y = face; cam.yaw = face; P.snapCam = true; P.onGround = true;
  if (to.main) banner(`⚓ ${to.name}`, to.id === 'main' ? '반딧불 시에 돌아왔어요' : `반딧불 시 ${to.side} 바닷가`);
  else if (!save.isles.seen.includes(to.id)) {
    save.isles.seen.push(to.id);
    sfx.quest(); banner(`${to.emoji} ${to.name}`, to.stars ? `새 섬 발견! · 난이도 ${'⭐'.repeat(to.stars)} (던전 Lv ${to.lv})` : `새 섬 발견! · ${to.desc}`);
    setTimeout(() => { gainXp(30); checkQuestDone(); persist(); }, 2800); // 발견 이름이 먼저 보이게
  } else banner(`${to.emoji} ${to.name}`, to.stars ? `난이도 ${'⭐'.repeat(to.stars)} · 던전 Lv ${to.lv}` : to.desc);
  persist();
}

// ================= 배 직접 몰기 (바다 위 보물·부표 레이스) =================
const sail = { from: null, x: 0, z: 0, yaw: 0, v: 0, steer: 0 };
const SAIL_TOP = 19;
function startSail(from) {
  if (!canAct() || P.ride) return;
  $('ferryPanel').classList.add('hidden');
  if (pk.on) endParkour('⛵ 배를 타서 파쿠르를 그만뒀어요.');
  Object.assign(sail, { from, x: from.boat.x, z: from.boat.z, yaw: from.boat.yaw, v: 0, steer: 0 });
  P.ride = 'sail'; P.work = null; P.dashT = 0; P.plat = null; P.vy = 0;
  player.userData.tool.visible = false;
  isles.boats[from.id].visible = false;
  const b = isles.sailBoat; b.visible = true; b.rotation.set(0, sail.yaw, 0); b.position.set(sail.x, SEA_Y + 0.1, sail.z);
  cam.yaw = sail.yaw;
  sfx.bell();
  toast(isTouch ? '⛵ 조이스틱으로 배를 몰아요. 🚀를 꾹 누르면 부스터!' : '⛵ W·S 속도, A·D 방향 · Shift 꾹 = 🚀 부스터 · 부두 가까이에서 E로 내려요');
  sailMove(0.016, 0, 0);
}
const sailOk = (x, z) => Math.hypot(x, z) < 380 && heightAt(x, z) < SEA_Y - 0.7 && !onDock(x, z);
function sailMove(dt, mx, mz) {
  const bo = BOOST.on; const top = bo ? SAIL_BOOST : SAIL_TOP;
  if (mz > 0.1) { if (sail.v < SAIL_TOP) sail.v = Math.min(SAIL_TOP, sail.v + 9 * mz * dt); } else if (mz < -0.1) sail.v += (sail.v > 0 ? 14 : 5) * mz * dt; else sail.v -= Math.sign(sail.v) * Math.min(Math.abs(sail.v), 3 * dt);
  if (bo) sail.v = Math.max(sail.v, Math.min(top, sail.v + 30 * dt)); // 부스터: 앞으로 확 밀어 준다
  else if (sail.v > top) sail.v = Math.max(top, sail.v - 14 * dt); // 부스터가 끝나면 천천히 원래 속도로
  sail.v = Math.max(-5, sail.v);
  sail.steer += (Math.max(-1, Math.min(1, mx)) - sail.steer) * Math.min(1, dt * 4);
  sail.yaw += sail.steer * (1.1 - Math.min(0.5, Math.abs(sail.v) / 40)) * Math.max(-1, Math.min(1, sail.v / 4 + 0.25 * Math.sign(sail.v))) * dt;
  const nx = sail.x + Math.sin(sail.yaw) * sail.v * dt; const nz = sail.z + Math.cos(sail.yaw) * sail.v * dt;
  const fx = nx + Math.sin(sail.yaw) * 3 * Math.sign(sail.v || 1); const fz = nz + Math.cos(sail.yaw) * 3 * Math.sign(sail.v || 1);
  if (sailOk(nx, nz) && sailOk(fx, fz)) { sail.x = nx; sail.z = nz; }
  else { if (Math.abs(sail.v) > 6) { shake = 0.25; sfx.land(); burst(new THREE.Vector3(fx, SEA_Y + 0.4, fz), '#ffffff', 10, 4); } sail.v *= -0.3; }
  const b = isles.sailBoat;
  b.position.set(sail.x, SEA_Y + 0.1 + Math.sin(elapsed * 2.1) * 0.09, sail.z);
  b.rotation.y = sail.yaw;
  b.rotation.z += ((-sail.steer * Math.min(1, Math.abs(sail.v) / 10) * 0.12) + Math.sin(elapsed * 1.6) * 0.03 - b.rotation.z) * Math.min(1, dt * 3);
  b.rotation.x += (Math.sin(elapsed * 1.3) * 0.03 - Math.min(0.15, Math.max(0, sail.v) * 0.004) - b.rotation.x) * Math.min(1, dt * 5); // 빠를수록 뱃머리가 들린다
  if (b.userData.flag) b.userData.flag.rotation.y = Math.sin(elapsed * 9) * 0.25 + 0.4;
  const [x, z] = toWorld(b.position, b.rotation.y, 0, 1.6);
  player.position.set(x, b.position.y + 0.62, z);
  player.rotation.y = sail.yaw; P.facing = sail.yaw; P.vy = 0; P.vx = 0; P.vz = 0; P.onGround = true;
  animateHumanoid(player, 0, dt, false);
  if (Math.abs(sail.v) > 4 && Math.random() < dt * (bo ? 60 : 22)) { const side = Math.random() < 0.5 ? -1 : 1; const [wx, wz] = toWorld(b.position, b.rotation.y, side * 1.3, 2.2); burst(new THREE.Vector3(wx, SEA_Y + 0.3, wz), '#ffffff', 2, 2.5); }
  if (!camLock && Math.abs(sail.v) > 1) { let d = sail.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 2); }
  seaLootCheck(); raceStep(dt);
}
function dockNearSail() {
  for (const D of ALL_DOCKS) if (Math.hypot(D.boat.x - sail.x, D.boat.z - sail.z) < 12) return D;
  return null;
}
function endSail(D) {
  if (P.ride !== 'sail') return;
  fadeTo(() => { abortSail(); arriveAt(D); });
}
function abortSail() {
  if (P.ride === 'sail') P.ride = null;
  isles.sailBoat.visible = false;
  if (sail.from) isles.boats[sail.from.id].visible = true;
  player.userData.tool.visible = true; parcel.visible = Boolean(job);
  if (seaRace.on) { seaRace.on = false; $('pkHud').classList.add('hidden'); }
}
// ================= 비행기 직접 조종 (물에서 떠올라 하늘섬까지) =================
// 앞으로 밀면 속도가 붙어 떠오르고, 하늘에서는 앞=올라가기, 뒤=내려가기. 물에 내려앉아 부두 가까이에서 내린다.
const SEA_BG = new THREE.Color('#0b6a8a');
const plane = { from: null, x: 0, y: 0, z: 0, yaw: 0, v: 0, vy: 0, steer: 0, air: false, airT: 0, auto: null, autoT: 0, skip: new Set(), done: false };
const PLANE_TOP = 30; const PLANE_LIFT = 17; const PLANE_CEIL = 120;
const overSky = (x, z, pad = 0) => Math.hypot(x - SKY.x, z - SKY.z) < SKY.r + pad;
// 착륙 지점: 부두 배 옆의 빈 물 위 (이륙할 때 서는 자리와 같다)
const planeSpots = new Map();
function planeSpot(D) {
  if (planeSpots.has(D.id)) return planeSpots.get(D.id);
  const B0 = { x: D.boat.x, z: D.boat.z }; let S = { x: B0.x, z: B0.z };
  const clear = (d, f) => [-5, 0, 5].every((w) => [-3, 0, 4].every((l) => { const [qx, qz] = toWorld(B0, D.boat.yaw, d + w, f + l); return sailOk(qx, qz); }));
  out: for (const f of [0, 8, 14, -8]) for (const d of [12, -12, 16, -16, 21, -21]) if (clear(d, f)) { const [x, z] = toWorld(B0, D.boat.yaw, d, f); S = { x, z }; break out; }
  planeSpots.set(D.id, S); return S;
}
// 착륙 구역: 날다가 섬 가까이(구역 안)에 들어오면 그 섬 착륙 지점으로 알아서 내려 준다
let landZones = null;
function planeZones() {
  if (landZones) return landZones;
  // 큰 섬은 항구마다 착륙 지점이 있다 (구역은 같고, 가장 가까운 항구에 내린다)
  landZones = HARBORS.map((H) => { const hs = planeSpot(H); return { id: 'main', name: H.name, emoji: '⚓', x: 0, z: 0, r: WORLD_R + 15, sx: hs.x, sz: hs.z, dock: H }; });
  for (const I of ISLANDS) { const sp = planeSpot(I); landZones.push({ id: I.id, name: I.name, emoji: I.emoji, x: I.x, z: I.z, r: I.r + 25, sx: sp.x, sz: sp.z, dock: I }); }
  landZones.push({ id: 'sky', name: SKY.name, emoji: SKY.emoji, x: SKY.x, z: SKY.z, r: SKY.r + 40, sx: isles.skyPad.x, sz: isles.skyPad.z, sky: true });
  return landZones;
}
const zoneDist = (Z, x, z) => Math.hypot(Z.x - x, Z.z - z);
const spotDist = (Z, x, z) => Math.hypot(Z.sx - x, Z.sz - z);
function planeZoneAt(x, z, skip, pad = 0) { // 지금 들어와 있는 구역 (여러 곳이면 착륙 지점이 가까운 쪽)
  let best = null; let bd = 1e9;
  for (const Z of planeZones()) { if (skip?.has(Z.id) || zoneDist(Z, x, z) > Z.r + pad) continue; const d = spotDist(Z, x, z); if (d < bd) { bd = d; best = Z; } }
  return best;
}
// 🛬 말풍선(E): 섬 근처(착륙 구역 안이나 바로 옆)에 있을 때만 뜬다. 먼바다 위에서는 안 뜬다 (v5.8)
const LAND_PAD = 12;
const planeZoneNear = (x, z) => planeZoneAt(x, z, null, LAND_PAD);
function startAutoLand(Z, byHand) {
  const A = plane; if (!Z || P.ride !== 'plane' || !A.air || A.done) return;
  A.auto = Z; A.autoT = 0; A.skip.delete(Z.id);
  sfx.bell(); // 안내는 머리 위 말풍선과 착륙 지점 빛기둥으로
}
// 착륙 지점을 알려 주는 빛기둥
let landBeam = null;
function showLandBeam(Z) {
  if (!Z) { if (landBeam) landBeam.visible = false; return; }
  if (!landBeam) {
    landBeam = new THREE.Group();
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 44, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe68a', transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    col.position.y = 22; landBeam.add(col);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.28, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', fog: false }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; landBeam.add(ring); landBeam.userData.ring = ring;
    scene.add(landBeam);
  }
  landBeam.visible = true;
  landBeam.position.set(Z.sx, Z.sky ? SKY.y + 0.1 : SEA_Y, Z.sz);
  landBeam.userData.ring.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.12);
}
function cancelAutoLand() {
  const A = plane; if (!A.auto) return;
  A.skip.add(A.auto.id); A.auto = null; // 이 섬은 한 번 벗어났다 돌아오기 전까지 다시 붙잡지 않는다
  sfx.door(); toast('✈️ 착륙을 그만두고 계속 날아요');
}
// 착륙 끝: 물에 내려앉았으면 부두로, 하늘섬이면 착륙장에
function finishAutoLand(Z) {
  const A = plane; if (A.done) return;
  A.auto = null;
  if (Z.sky) { if (!overSky(A.x, A.z, -1)) { A.x = Z.sx; A.z = Z.sz; } A.y = SKY.y + 0.75; landOnSky(); return; }
  A.done = true; A.air = false; A.v = Math.min(A.v, 6); A.vy = 0; A.y = SEA_Y + 0.55;
  sfx.land(); burst(new THREE.Vector3(A.x, SEA_Y + 0.4, A.z), '#ffffff', 18, 5);
  if (fading) { abortPlane(); arriveAt(Z.dock); } else endPlane(Z.dock);
}
// 착륙 도우미가 조종: 착륙 지점 쪽으로 돌고, 가까워질수록 느리게, 낮게. 돌려준 값이 false면 착륙이 끝난 것
function autoLandStep(dt) {
  const A = plane; const Z = A.auto;
  A.autoT += dt;
  const dx = Z.sx - A.x; const dz = Z.sz - A.z; const d = Math.hypot(dx, dz);
  if (A.autoT > 45) { finishAutoLand(Z); return false; } // 어떤 일이 있어도 끝은 난다
  const to = Math.atan2(dx, dz);
  let head = to; let vWant; let yWant;
  if (Z.sky) {
    const dc = Math.hypot(SKY.x - A.x, SKY.z - A.z); const over = overSky(A.x, A.z, -3);
    const low = A.y < SKY.y + 2.5; const onTop = over && A.y > SKY.y - 2.5;
    if (low && !onTop && dc < SKY.r + 34) { // 섬보다 낮으면 섬 둘레를 돌면서 올라간다
      head = Math.atan2(SKY.x - A.x, SKY.z - A.z) + Math.PI / 2 + Math.max(-0.7, Math.min(0.7, (SKY.r + 24 - dc) * 0.06));
      vWant = 16; yWant = SKY.y + 5;
    } else {
      vWant = Math.max(5, Math.min(26, 5 + d * 0.5));
      yWant = d < 5 || (over && d < 9) ? SKY.y - 3 : SKY.y + 4; // 착륙장 위에 와서야 내려간다
    }
  } else {
    vWant = Math.max(6, Math.min(26, 6 + d * 0.45));
    yWant = d > 9 ? SEA_Y + 2.5 + Math.min(70, (d - 9) * 0.3) : SEA_Y - 2; // 가까이 가서야 물에 닿는다
    if (A.y - yWant > 18) vWant = Math.min(vWant, 13); // 너무 높으면 천천히 가며 내려간다
  }
  let dy = head - A.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  if (Math.abs(dy) > 1) vWant = Math.min(vWant, 14); // 크게 돌 때는 느리게 (좁게 돈다)
  if (d > 3) A.yaw += Math.max(-1.9 * dt, Math.min(1.9 * dt, dy));
  A.steer += (Math.max(-1, Math.min(1, dy * 1.4)) - A.steer) * Math.min(1, dt * 4);
  A.v += (vWant - A.v) * Math.min(1, dt * 1.8);
  A.vy += (Math.max(-14, Math.min(12, (yWant - A.y) * 1.3)) - A.vy) * Math.min(1, dt * 3);
  let nx = A.x + Math.sin(A.yaw) * A.v * dt; let nz = A.z + Math.cos(A.yaw) * A.v * dt; let ny = Math.min(PLANE_CEIL, A.y + A.vy * dt);
  if (d < 14 && !(Z.sky && A.y < SKY.y + 0.75)) { const k = Math.min(1, dt * 1.3); nx += (Z.sx - nx) * k; nz += (Z.sz - nz) * k; } // 마지막엔 착륙 지점으로 살짝 끌어당긴다
  if (overSky(nx, nz, 1.5) && ny < SKY.y + 0.75 && A.y <= SKY.y - 3) { // 하늘섬 아래쪽 바위에 부딪히지 않게
    if (ny > SKY.y - 22) { ny = Math.min(ny, A.y); if (ny > SKY.y - 22 + (Math.hypot(nx - SKY.x, nz - SKY.z) / SKY.r) * 20) { nx = A.x; nz = A.z; A.yaw += dt * 1.5; } }
  }
  const fl = planeFloor(nx, nz, A.y);
  if (ny <= fl) {
    if (Z.sky && fl > SKY.y) { A.x = nx; A.z = nz; finishAutoLand(Z); return false; }
    if (!Z.sky && fl < SEA_Y + 1 && A.vy < 0) { A.x = nx; A.z = nz; finishAutoLand(Z); return false; }
    ny += (fl - ny) * Math.min(1, dt * 3) + Math.max(0, A.vy) * dt; A.vy = Math.max(A.vy, 0); if (ny < fl - 3) ny = fl - 3; // 땅 위에서는 저절로 떠오른다
  }
  A.x = nx; A.z = nz; A.y = ny;
  return true;
}
function planeFloor(x, z, y) {
  if (overSky(x, z, -1) && y > SKY.y - 3) return SKY.y + 0.75; // 하늘섬 위
  const h = heightAt(x, z);
  if (h < SEA_Y - 0.4) return SEA_Y + 0.55;
  return h + (Math.hypot(x, z) < WORLD_R + 16 ? 32 : 9); // 도시 위는 건물보다 높이
}
function startPlane(from) {
  if (!canAct() || P.ride) return;
  $('ferryPanel').classList.add('hidden');
  if (pk.on) endParkour('✈️ 비행기를 타서 파쿠르를 그만뒀어요.');
  const sky = from === 'sky';
  // 출발한 섬은 한 번 벗어났다 돌아와야 자동 착륙한다 (뜨자마자 다시 내리지 않게)
  const st = { v: 0, vy: 0, steer: 0, air: false, auto: null, autoT: 0, done: false, skip: new Set([sky ? 'sky' : from.main ? 'main' : from.id]) };
  if (sky) Object.assign(plane, st, { from, x: isles.skyPad.x, y: SKY.y + 0.75, z: isles.skyPad.z, yaw: Math.PI / 2 });
  else { const sp = planeSpot(from); Object.assign(plane, st, { from, x: sp.x, y: SEA_Y + 0.55, z: sp.z, yaw: from.boat.yaw }); } // 배 옆 물 위에서 출발
  P.ride = 'plane'; P.work = null; P.dashT = 0; P.plat = null; P.vy = 0;
  player.userData.tool.visible = false;
  const b = isles.skyPlane; b.visible = true;
  cam.yaw = plane.yaw;
  sfx.bell();
  toast(isTouch ? '✈️ 앞으로 밀면 떠올라요. 🚀를 꾹 누르면 부스터! 섬 근처에 가면 알아서 착륙해요.' : '✈️ W로 달리면 떠올라요 · W=위로, S=아래로 · Shift 꾹 = 🚀 부스터 · 섬 근처에 가면 알아서 착륙해요');
  planeMove(0.016, 0, 0);
}
function planeMove(dt, mx, mz) {
  const A = plane; const bo = BOOST.on;
  if (A.done) { mx = 0; mz = 0; } // 내려앉아 부두로 옮겨 가는 중
  if (A.air && !A.done) {
    if (A.skip.size) for (const Zs of planeZones()) if (A.skip.has(Zs.id) && zoneDist(Zs, A.x, A.z) > Zs.r + 35) A.skip.delete(Zs.id); // 멀리 벗어나면 다시 자동 착륙 대상
    A.airT += dt;
    // 뜨자마자(5초 안에) 닿는 옆 섬은 자동으로 붙잡지 않는다 (서쪽 항구 바로 앞이 놀이섬). 그 섬은 E로 내리거나, 벗어났다 다시 오면 자동 착륙
    if (!A.auto) { const Zn = planeZoneAt(A.x, A.z, A.skip); if (Zn) { if (A.airT < 5) A.skip.add(Zn.id); else startAutoLand(Zn, false); } }
  } else A.airT = 0;
  if (!(A.air && A.auto)) A.steer += (Math.max(-1, Math.min(1, mx)) - A.steer) * Math.min(1, dt * 4);
  const onSky = !A.air && A.y > SKY.y - 1;
  if (A.air && A.auto) { if (!autoLandStep(dt)) { if (P.ride !== 'plane') return; } }
  else if (!A.air) { // 물 위 (또는 하늘섬 위): 달려서 속도를 붙인다
    if (mz > 0.1) A.v += 11 * mz * dt; else if (mz < -0.1) A.v += (A.v > 0 ? 24 : 5) * mz * dt; else if (!bo) A.v -= Math.sign(A.v) * Math.min(Math.abs(A.v), 9 * dt); // 손을 떼면 금방 선다
    if (bo) A.v += 26 * dt; // 부스터: 물 위에서도 금방 속도가 붙어 떠오른다
    A.v = Math.max(-4, Math.min(PLANE_TOP, A.v));
    A.yaw += A.steer * 1.2 * Math.max(-1, Math.min(1, A.v / 4 + 0.3 * Math.sign(A.v || 1))) * dt;
    const nx = A.x + Math.sin(A.yaw) * A.v * dt; const nz = A.z + Math.cos(A.yaw) * A.v * dt;
    if (onSky) { A.x = nx; A.z = nz; if (!overSky(nx, nz, -1) || A.v >= PLANE_LIFT * 0.6) { A.air = true; A.v = Math.max(A.v, 20); A.vy = 2; sfx.dash(); } }
    else {
      const fx = nx + Math.sin(A.yaw) * 3 * Math.sign(A.v || 1); const fz = nz + Math.cos(A.yaw) * 3 * Math.sign(A.v || 1);
      if (sailOk(nx, nz) && sailOk(fx, fz)) { A.x = nx; A.z = nz; }
      else if (A.v >= PLANE_LIFT - 3) { A.air = true; A.vy = 6; A.x = nx; A.z = nz; } // 거의 다 떴으면 그대로 날아오른다
      else { if (Math.abs(A.v) > 6) { shake = 0.25; sfx.land(); } A.v *= -0.3; }
      A.y = SEA_Y + 0.55 + Math.sin(elapsed * 2.1) * 0.06;
      if (A.v >= PLANE_LIFT) { A.air = true; A.vy = 3; sfx.dash(); burst(new THREE.Vector3(A.x, SEA_Y + 0.4, A.z), '#ffffff', 16, 5); }
      if (Math.abs(A.v) > 5 && Math.random() < dt * 26) { const [wx, wz] = toWorld(A, A.yaw, (Math.random() < 0.5 ? -1 : 1) * 1.2, -1.5); burst(new THREE.Vector3(wx, SEA_Y + 0.3, wz), '#ffffff', 2, 2.5); }
    }
  } else { // 하늘
    A.v += ((bo ? PLANE_BOOST : mz < -0.1 ? 15 : PLANE_TOP - 2) - A.v) * Math.min(1, dt * (bo ? 2.2 : mz < -0.1 ? 1.6 : 0.8)); // 뒤로 당기면 속도도 줄어든다 · 부스터는 훨씬 빠르게
    const want = (mz > 0.1 ? 10 * mz : mz < -0.1 ? 13 * mz : 0) * (bo ? 1.5 : 1);
    A.vy += (want - A.vy) * Math.min(1, dt * 2.5);
    A.yaw += A.steer * 0.95 * dt;
    let nx = A.x + Math.sin(A.yaw) * A.v * dt; let nz = A.z + Math.cos(A.yaw) * A.v * dt; let ny = Math.min(PLANE_CEIL, A.y + A.vy * dt);
    const far = Math.hypot(nx, nz); if (far > 390) { nx *= 390 / far; nz *= 390 / far; }
    if (overSky(nx, nz, 1.5) && ny < SKY.y + 0.75 && A.y <= SKY.y - 3) { // 하늘섬 아래쪽 바위에 부딪히지 않게
      if (ny > SKY.y - 22) { ny = Math.min(ny, A.y); if (ny > SKY.y - 22 + (Math.hypot(nx - SKY.x, nz - SKY.z) / SKY.r) * 20) { nx = A.x; nz = A.z; A.yaw += dt * 1.5; } }
    }
    const fl = planeFloor(nx, nz, A.y);
    const isSea = fl < SEA_Y + 1; const isSky = fl > SKY.y;
    if (ny <= fl) {
      if (isSea && A.vy < 0) { A.air = false; A.vy = 0; ny = fl; sfx.land(); burst(new THREE.Vector3(nx, SEA_Y + 0.4, nz), '#ffffff', 18, 5); A.v = Math.min(A.v, 11); }
      else if (isSky && A.vy <= 0.5) { A.x = nx; A.z = nz; A.y = fl; landOnSky(); return; }
      else { ny += (fl - ny) * Math.min(1, dt * 3) + Math.max(0, A.vy) * dt; A.vy = Math.max(A.vy, 0); if (ny < fl - 3) ny = fl - 3; } // 땅 위에서는 저절로 떠오른다
    }
    A.x = nx; A.z = nz; A.y = ny;
  }
  const b = isles.skyPlane;
  b.position.set(A.x, A.y, A.z);
  b.rotation.order = 'YXZ';
  b.rotation.y = A.yaw;
  b.rotation.z += ((A.air ? A.steer * 0.55 : A.steer * 0.08) - b.rotation.z) * Math.min(1, dt * 3);
  b.rotation.x += ((A.air ? -A.vy * 0.03 : -Math.min(0.1, Math.max(0, A.v) * 0.006)) - b.rotation.x) * Math.min(1, dt * 3);
  b.userData.prop.rotation.z += dt * (6 + Math.abs(A.v) * 1.6);
  const [x, z] = toWorld(b.position, A.yaw, 0, -0.75);
  player.position.set(x, A.y + 0.3, z);
  player.rotation.y = A.yaw; P.facing = A.yaw; P.vy = 0; P.vx = 0; P.vz = 0; P.onGround = true;
  sitPose(dt);
  showLandBeam(A.air && A.auto ? A.auto : null);
  if (!camLock && Math.abs(A.v) > 1) { let d = A.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 2.2); }
}
function parkPlane() { const b = isles.skyPlane; b.position.set(isles.skyPad.x, SKY.y + 0.75, isles.skyPad.z); b.rotation.set(0, Math.PI / 2, 0); }
function landOnSky() {
  const A = plane; A.auto = null; A.air = false; showLandBeam(null);
  P.ride = null; player.userData.tool.visible = true; parcel.visible = Boolean(job);
  player.userData.legL.rotation.z = 0; player.userData.legR.rotation.z = 0;
  const [x, z] = toWorld(A, A.yaw, 2.2, 0);
  const k = Math.min(1, (SKY.r - 2.5) / Math.max(0.01, Math.hypot(x - SKY.x, z - SKY.z)));
  player.position.set(SKY.x + (x - SKY.x) * k, SKY.y + 0.05, SKY.z + (z - SKY.z) * k); P.vy = 0; P.onGround = true; P.snapCam = true;
  parkPlane();
  sfx.land(); shake = 0.2;
  if (!save.isles.seen.includes('sky')) {
    save.isles.seen.push('sky'); sfx.quest(); banner(`${SKY.emoji} ${SKY.name}`, `하늘 위 섬 발견! · 난이도 ${'⭐'.repeat(SKY.stars)}`);
    setTimeout(() => { gainXp(120); persist(); }, 2800);
  } else banner(`${SKY.emoji} ${SKY.name}`, `난이도 ${'⭐'.repeat(SKY.stars)} · 던전 Lv ${SKY.lv}`);
  persist();
}
// 먼바다에 빠지면(하늘섬에서 떨어지는 등) 구조선이 가장 가까운 부두로 데려다준다
function seaRescue() {
  let best = ALL_DOCKS[0]; let bd = 1e9;
  for (const D of ALL_DOCKS) { const d = Math.hypot(D.land.x - player.position.x, D.land.z - player.position.z); if (d < bd) { bd = d; best = D; } }
  burst(new THREE.Vector3(player.position.x, SEA_Y + 0.4, player.position.z), '#ffffff', 24, 6); sfx.land();
  fadeTo(() => { player.position.set(best.land.x, heightAt(best.land.x, best.land.z), best.land.z); P.vy = 0; P.onGround = true; P.snapCam = true; toast('🛟 풍덩! 구조선이 가까운 부두로 데려다줬어요'); });
}
// v5.9 하늘섬·구름 발판에서 떨어지면 구름이 받아서 착륙장 옆에 다시 내려 준다 (먼 부두로 실려 가면 비행기로 또 와야 해서)
function skyCatch() {
  burst(player.position.clone(), '#ffffff', 18, 5); sfx.boing();
  const pad = isles.skyPad; const d = Math.hypot(SKY.x - pad.x, SKY.z - pad.z) || 1;
  const x = pad.x + ((SKY.x - pad.x) / d) * 4.2; const z = pad.z + ((SKY.z - pad.z) / d) * 4.2;
  fadeTo(() => { player.position.set(x, SKY.y + 0.05, z); P.vx = 0; P.vz = 0; P.vy = 0; P.dashT = 0; P.lunge = null; P.onGround = true; P.snapCam = true; toast('☁️ 폭신! 구름이 받아서 착륙장 옆에 내려 줬어요'); });
}
function dockNearPlane() {
  if (plane.air) return null;
  let best = null; let bd = 70; // 손으로 물에 내려앉았을 때도 부두가 꽤 멀리서 잡힌다
  for (const D of ALL_DOCKS) { const d = Math.hypot(D.boat.x - plane.x, D.boat.z - plane.z); if (d < bd) { bd = d; best = D; } }
  return best;
}
function endPlane(D) {
  if (P.ride !== 'plane') return;
  fadeTo(() => { abortPlane(); arriveAt(D); });
}
function abortPlane() {
  if (P.ride === 'plane') P.ride = null;
  plane.auto = null; plane.done = false; plane.air = false; showLandBeam(null);
  parkPlane();
  player.userData.tool.visible = true; parcel.visible = Boolean(job);
  player.userData.legL.rotation.z = 0; player.userData.legR.rotation.z = 0;
}
// ================= v5.8 부스터 (직접 모는 배·비행기) =================
// Shift(폰은 🚀 단추)를 꾹 누르는 동안 연료를 쓰면서 훨씬 빨라진다. 손을 떼면 연료가 다시 찬다.
const BOOST = { fuel: 1, on: false, held: false, wait: 0, lock: false, k: 0, puff: 0 };
const SAIL_BOOST = 36; const PLANE_BOOST = 54;
const BOOST_USE = 3.6; const BOOST_FILL = 6.5; // 다 쓰는 데 3.6초, 다 차는 데 6.5초
const boostable = () => P.ride === 'sail' || (P.ride === 'plane' && !plane.auto && !plane.done);
function boostFlame(b, y, z, color, core) { // 탈것 꼬리에 붙는 불꽃 (처음 쓸 때 만든다)
  if (b.userData.flame) return b.userData.flame;
  const g = new THREE.Group(); g.position.set(0, y, z);
  const mk = (r, len, c, op) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -len / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); g.add(m); return m; };
  mk(0.5, 3.4, color, 0.75); mk(0.27, 2.1, core, 0.95);
  g.visible = false; b.add(g); b.userData.flame = g;
  return g;
}
function boostStep(dt) {
  const B = BOOST; const can = boostable();
  const want = can && canAct() && !typing() && (keys.has('shift') || B.held);
  if (B.fuel <= 0) B.lock = true; // 다 쓰면 조금 찰 때까지 쉰다
  if (B.lock && B.fuel >= 0.35) B.lock = false;
  const was = B.on;
  B.on = want && !B.lock && B.fuel > 0;
  if (B.on) { B.fuel = Math.max(0, B.fuel - dt / BOOST_USE); B.wait = 0.5; }
  else { B.wait -= dt; if (B.wait <= 0) B.fuel = Math.min(1, B.fuel + dt / BOOST_FILL); }
  if (B.on && !was) { sfx.dash(); shake = Math.max(shake, 0.22); }
  B.k += ((B.on ? 1 : 0) - B.k) * Math.min(1, dt * (B.on ? 6 : 3.5));
  if (B.k > 0.01) fovKick = Math.min(fovKick, -11 * B.k); // 빨라지면 화면이 넓어진다
  // 불꽃·연기
  const plane0 = P.ride === 'plane'; const b = plane0 ? isles.skyPlane : isles.sailBoat;
  for (const v of [isles.skyPlane, isles.sailBoat]) if (v.userData.flame && (v !== b || !can)) v.userData.flame.visible = false;
  if (can) {
    const f = plane0 ? boostFlame(b, 0.55, -2.3, '#ff8a2a', '#fff3b0') : boostFlame(b, 0.75, -3.5, '#4fd8ff', '#ffffff');
    f.visible = B.k > 0.03;
    if (f.visible) { const fl = 0.85 + Math.random() * 0.3; f.scale.set(B.k * fl, B.k * fl, B.k * (0.8 + Math.random() * 0.5)); }
    B.puff -= dt;
    if (B.on && B.puff <= 0) {
      B.puff = 0.05;
      const [tx, tz] = toWorld(b.position, b.rotation.y, (Math.random() - 0.5) * 0.6, plane0 ? -4.5 : -5);
      burst(new THREE.Vector3(tx, b.position.y + (plane0 ? 0.5 : 0.6), tz), plane0 ? (Math.random() < 0.5 ? '#ffd27a' : '#ff9a4a') : '#e8fbff', plane0 ? 1 : 2, plane0 ? 1.6 : 3.2);
    }
  }
  // 연료 막대: 쓰는 중이거나 다시 차는 동안에만 탈것 아래에 작게 보인다
  const bar = $('boostBar'); const show = can && (B.on || B.fuel < 0.995) && !fading;
  bar.classList.toggle('hidden', !show);
  if (show) {
    bar.classList.toggle('low', B.lock); bar.classList.toggle('on', B.on);
    $('boostFill').style.width = `${Math.round(B.fuel * 100)}%`;
    _promptV.set(b.position.x, b.position.y - (plane0 ? 1.6 : 0.4), b.position.z).project(camera);
    const r = canvas.getBoundingClientRect(); const w = bar.offsetWidth || 76;
    const off = _promptV.z > 1 || Math.abs(_promptV.x) > 1 || Math.abs(_promptV.y) > 1;
    const x = off ? r.left + r.width / 2 : r.left + (_promptV.x + 1) / 2 * r.width; const y = off ? r.top + r.height * 0.7 : Math.min(r.bottom - 82, r.top + (1 - _promptV.y) / 2 * r.height + 14); // 맨 아래 가방 단추는 가리지 않는다
    bar.style.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(y)}px)`;
  }
  // 폰: 달리기 단추가 탈것에서는 🚀 부스터 단추가 된다
  if (isTouch && BOOST.btn !== can) { BOOST.btn = can; $('tRun').textContent = can ? '🚀' : '🏃'; $('tRun').classList.toggle('on', can ? false : autoRun); if (!can) B.held = false; }
  if (isTouch && can) $('tRun').classList.toggle('on', B.on);
}
// ================= 잠수 (산호 바다) =================
// 배를 몰고 🤿 부표에 가서 잠수한다. 숨이 다하거나 ⬆를 누르면 배로 돌아온다.
// v5.10: E 한 번에 배로 올라가 버려서 E를 연타할 수 없었다. 이제 E 연타 = 물장구(빨리 헤엄), E 꾹 = 배로 올라가기.
const dive = { on: false, air: 0, max: 80, boat: null, bub: 0, hold: 0, arm: false, touch: false, kickCd: 0, kicks: 0, combo: 0, comboT: 0 };
const DIVE_HOLD = 0.55; // 이만큼 꾹 눌러야 배로 올라간다
const pearlReady = (i) => { const S = save.isles.pearl; return !(S && S.day === save.day && S.got.includes(i)); };
function startDive() {
  if (P.ride !== 'sail' || fading) return;
  const B = { x: sail.x, z: sail.z, yaw: sail.yaw, from: sail.from };
  sfx.land(); burst(new THREE.Vector3(B.x, SEA_Y + 0.4, B.z), '#ffffff', 26, 6);
  fadeTo(() => {
    if (seaRace.on) { seaRace.on = false; }
    P.ride = null; dive.on = true; dive.air = dive.max; dive.boat = B; Object.assign(dive, { hold: 0, arm: false, touch: false, kickCd: 0, kicks: 0, combo: 0, comboT: 0 });
    player.userData.tool.visible = true;
    player.position.set(B.x + 1.5, SEA_Y - 4, B.z); P.vy = -1; P.onGround = false; P.snapCam = true;
    document.body.classList.add('diving');
    banner(`🤿 ${REEF.name}`, '보물 상자 2개 · 진주 조개 8개');
    toast(isTouch ? '🤿 점프 = 위로 · 🤚 연타 = 물장구 · ⬆ 꾹 = 배로' : '🤿 Space = 위로 · E 연타 = 물장구 · E 꾹 = 배로');
  });
}
function diveOff() { dive.on = false; dive.hold = 0; dive.arm = false; dive.touch = false; $('prompt').classList.remove('holdfill'); player.rotation.x = 0; document.body.classList.remove('diving'); if (!pk.on && !seaRace.on) $('pkHud').classList.add('hidden'); }
function endDive(msg = '') {
  if (!dive.on || fading) return;
  fadeTo(() => {
    diveOff();
    const B = dive.boat;
    Object.assign(sail, { from: B.from, x: B.x, z: B.z, yaw: B.yaw, v: 0, steer: 0 });
    P.ride = 'sail'; P.work = null; P.plat = null; P.vy = 0; player.userData.tool.visible = false; isles.sailBoat.visible = true; P.snapCam = true;
    sailMove(0.016, 0, 0);
    if (msg) toast(msg);
    persist();
  });
}
// 헤엄치는 자세: 물에 떠 있을 때는 몸을 앞으로 눕히고 팔다리를 젓는다 (바닥에 서면 그냥 걷는다)
function swimPose(dt, moving) {
  const u = player.userData; const sw = !P.onGround;
  player.rotation.order = 'YXZ';
  player.rotation.x += ((sw ? (moving > 0.5 ? 1.1 : 0.3) : 0) - player.rotation.x) * Math.min(1, dt * 4);
  if (!sw) return;
  const t = elapsed * (moving > 0.5 ? 7 : 3);
  u.armL.rotation.x = -2.5 + Math.sin(t) * 0.7; u.armR.rotation.x = -2.5 - Math.sin(t) * 0.7; u.armL.rotation.z *= 0.3; u.armR.rotation.z *= 0.3;
  u.legL.rotation.x = Math.sin(t * 1.3) * 0.5; u.legR.rotation.x = -Math.sin(t * 1.3) * 0.5;
}
function diveStep(dt) {
  dive.air -= dt;
  const p = player.position; const top = SEA_Y - 2.4;
  if (p.y > top) { p.y = top; P.vy = Math.min(P.vy, 0); }
  const d = Math.hypot(p.x - REEF.x, p.z - REEF.z); const lim = REEF.r + 14;
  if (d > lim) { p.x = REEF.x + (p.x - REEF.x) * (lim / d); p.z = REEF.z + (p.z - REEF.z) * (lim / d); }
  dive.bub -= dt; if (dive.bub <= 0) { dive.bub = 0.9 + Math.random(); burst(new THREE.Vector3(p.x, p.y + 1.7, p.z), '#dff6ff', 3, 1.2); }
  $('pkHud').classList.remove('hidden');
  const left = Math.max(0, Math.ceil(dive.air));
  setText('pkHudText', `🫧 숨 ${left}초${left <= 15 ? ' ⚠️' : ''} · 🦪 ${save.isles.pearl?.day === save.day ? save.isles.pearl.got.length : 0}/8`);
  dive.kickCd -= dt; dive.comboT -= dt; if (dive.comboT <= 0) dive.combo = 0;
  // 배로 올라가기: 빈 물에서 E(폰은 ⬆ 말풍선·🤚)를 꾹 누르고 있어야 한다. 짧게 누르는 연타로는 올라가지 않는다.
  const held = dive.arm && (keys.has('e') || dive.touch) && currentTarget?.kind === 'surface';
  if (!held) { dive.arm = false; dive.hold = 0; } else { dive.hold += dt; if (dive.hold >= DIVE_HOLD) { dive.arm = false; dive.hold = 0; endDive(); } }
  if (dive.air <= 0) endDive('🫧 숨이 차서 배로 올라왔어요');
}
// 물장구: 빈 물에서 E를 누를 때마다 보는 쪽으로 쭉 나아간다. 연타하면 그냥 헤엄칠 때보다 빠르다.
function diveKick() {
  dive.arm = true; dive.hold = 0;
  if (dive.kickCd > 0) return;
  dive.kickCd = 0.16; dive.kicks++;
  const fx = Math.sin(P.facing); const fz = Math.cos(P.facing);
  P.lunge = { vx: fx * 15, vz: fz * 15, t: 0.2 };
  if (!P.onGround) P.vy = Math.max(P.vy, 0.6); // 가라앉지 않고 그 높이로 나아간다
  const p = player.position;
  burst(new THREE.Vector3(p.x - fx * 0.9, p.y + 0.9, p.z - fz * 0.9), '#dff6ff', 7, 2.6);
  sfx.kick(dive.kicks);
}
function openClam(c) {
  if (!pearlReady(c.i)) return;
  if (!save.isles.pearl || save.isles.pearl.day !== save.day) save.isles.pearl = { day: save.day, got: [] };
  save.isles.pearl.got.push(c.i);
  const pos = new THREE.Vector3(c.x, c.y + 1, c.z);
  dive.combo = dive.comboT > 0 ? dive.combo + 1 : 1; dive.comboT = 14; // 이어서 열면 연속 보너스
  const n = dive.combo;
  sfx.pearl(n); burst(pos, '#ffd8f0', 14 + n * 4, 4 + n * 0.4);
  c.pop = 1; // 뚜껑이 활짝 튀어 열렸다가 닫힌다
  dive.kickCd = 0.4; // 조개를 연 바로 다음 연타에 휙 떠내려가지 않게
  addItem('진주', 1, true); gainXp(15, pos);
  if (n >= 2) { addCoins(n * 5); floatText(pos.clone().setY(pos.y + 0.9), `🦪 ×${n} 연속! ✨+${n * 5}`, '#ffd8f0', 1.15); }
  if (save.isles.pearl.got.length === 8) { addCoins(120, pos); banner('🦪 진주를 다 모았어요!', '✨+120'); }
  renderHotbar(); persist();
}
// 큰 섬을 피해 바다로 돌아가는 길 (배·물 위 비행기 길 안내용)
function seaPath(ax, az, bx, bz) {
  const R = 144; const dx = bx - ax; const dz = bz - az; const L2 = dx * dx + dz * dz || 1;
  const t = clamp(-(ax * dx + az * dz) / L2, 0, 1);
  if (Math.hypot(ax + dx * t, az + dz * t) >= R - 8) return [[ax, az], [bx, bz]];
  const a0 = Math.atan2(az, ax); let d = Math.atan2(bz, bx) - a0; d = Math.atan2(Math.sin(d), Math.cos(d));
  const pts = [[ax, az]]; const n = Math.max(2, Math.ceil(Math.abs(d) / 0.3));
  for (let i = Math.hypot(ax, az) < R - 12 ? 0 : 1; i < n; i++) { /* 섬 가까이에서 떠나면 먼저 바다 쪽으로 곧장 나간다 */ const a = a0 + (d * i) / n; pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
  pts.push([bx, bz]);
  return pts;
}
// 떠다니는 보물: 배로 지나가면 줍는다. 하루마다 다시 떠오른다
function seaLootReady(i) { const S = save.isles.sea; return !(S && S.day === save.day && S.got.includes(i)); }
function seaLootCheck() {
  isles.seaLoot.forEach((L, i) => {
    if (!L.g.visible || Math.hypot(L.x - sail.x, L.z - sail.z) > 3.4) return;
    if (!save.isles.sea || save.isles.sea.day !== save.day) save.isles.sea = { day: save.day, got: [] };
    save.isles.sea.got.push(i);
    const n = 10 + Math.floor(Math.random() * 10); const pos = new THREE.Vector3(L.x, SEA_Y + 1.5, L.z);
    addCoins(n, pos); sfx.coin(); burst(pos, '#ffd23f', 16, 5);
    const bonus = pick(['통통 새우', '꼬마 문어', '모래 게', '모래 장미', '방울버섯']); addItem(bonus, 1, true);
    toast(`🧰 바다 보물! ✨+${n} · ${ICON[bonus] ?? ''}${bonus}`);
    gainXp(6); questEvent('seaLoot'); persist();
  });
}
// 부표 레이스: 항구 앞 노란 문을 지나면 시작, 파란 문을 차례로 지나 큰 섬을 한 바퀴
const seaRace = { on: false, next: 0, t: 0 };
function raceStep(dt) {
  const G = isles.race.gates; const N = G.length;
  const pass = (i) => Math.hypot(G[i].x - sail.x, G[i].z - sail.z) < 5.5;
  if (!seaRace.on) { if (pass(0) && Math.abs(sail.v) > 2) { Object.assign(seaRace, { on: true, next: 1, t: 0 }); sfx.bell(); banner('⛵ 부표 레이스!', '파란 문을 차례로 지나 큰 섬을 한 바퀴'); } }
  else {
    seaRace.t += dt;
    const target = seaRace.next % N;
    if (pass(target)) {
      if (seaRace.next === N) {
        seaRace.on = false; $('pkHud').classList.add('hidden');
        const t = Math.round(seaRace.t * 10) / 10; const best = save.isles.raceBest;
        const nb = !best || t < best; if (nb) save.isles.raceBest = t;
        const prize = 25 + (nb ? 25 : 0);
        sfx.quest(); burst(above(1.5), '#ffd23f', 30, 7); addCoins(prize, above());
        banner(nb ? '🏁 새 기록!' : '🏁 완주!', `${t}초${best && !nb ? ` · 최고 ${best}초` : ''} · ✨+${prize}`);
        gainXp(30); questEvent('seaRace'); persist();
      } else { seaRace.next += 1; sfx.pickup(); }
    }
    if (seaRace.t > 300) { seaRace.on = false; $('pkHud').classList.add('hidden'); toast('⛵ 레이스 시간이 지나 그만뒀어요.'); }
  }
  for (let i = 0; i < N; i++) {
    const on = seaRace.on ? i === seaRace.next % N : i === 0;
    G[i].flag.material.emissiveIntensity = on ? 1.2 + Math.sin(elapsed * 6) * 0.4 : 0.15;
    G[i].flag.scale.y = on ? 1.4 : 1;
  }
  if (seaRace.on) { $('pkHud').classList.remove('hidden'); setText('pkHudText', `⛵ ${seaRace.t.toFixed(1)}초 · 🚩 ${seaRace.next - 1}/${N}${save.isles.raceBest ? ` · 최고 ${save.isles.raceBest}초` : ''}`); }
}

// ================= 놀이기구 (반짝 놀이섬) =================
let rideSt = null;
function startFunRide(r) {
  if (!canAct() || P.ride) return;
  if (pk.on) endParkour('🎡 놀이기구를 타서 파쿠르를 그만뒀어요.');
  rideSt = { ride: r, st: r.start(), left: 0, screamed: false };
  P.ride = 'fun'; P.work = null; P.dashT = 0; P.plat = null; P.vy = 0;
  player.userData.tool.visible = false;
  sfx.bell();
  funStep(0.016);
}
function sitPose(dt, astride = false) {
  animateHumanoid(player, 0, dt, false);
  const u = player.userData;
  u.legL.rotation.x = u.legR.rotation.x = -1.42; u.kneeL.rotation.x = u.kneeR.rotation.x = 1.3;
  u.legL.rotation.z = astride ? 0.35 : 0; u.legR.rotation.z = astride ? -0.35 : 0;
  u.body.rotation.x = 0; u.torso.rotation.x = 0;
  u.armL.rotation.x = u.armR.rotation.x = -0.5; u.elbowL.rotation.x = u.elbowR.rotation.x = -0.75;
}
function funStep(dt) {
  const R = rideSt; if (!R) return;
  const o = R.ride.step(R.st, dt);
  R.left = o.left ?? 0;
  player.position.set(o.x, o.y, o.z); player.rotation.y = o.yaw; P.facing = o.yaw;
  P.vy = 0; P.vx = 0; P.vz = 0; P.onGround = true;
  sitPose(dt, o.astride);
  if (o.shake) shake = Math.max(shake, o.shake);
  if (o.cam && !camLock) { let d = o.yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 2.5); }
  if (o.fall && !R.screamed) { R.screamed = true; sfx.dash(); burst(above(1), '#ffffff', 10, 4); }
  if (o.done) { endFunRide(true); }
}
function endFunRide(finished = false) {
  const R = rideSt; rideSt = null;
  if (P.ride === 'fun') P.ride = null;
  player.userData.tool.visible = true;
  player.userData.legL.rotation.z = 0; player.userData.legR.rotation.z = 0;
  if (!R) return;
  R.ride.stop?.();
  const e = R.ride.exit; player.position.set(e.x, heightAt(e.x, e.z), e.z); P.onGround = true; P.snapCam = true;
  if (finished) {
    const day = save.isles.rideDay === save.day ? save.isles.rideDone : [];
    if (!day.includes(R.ride.id)) { // 기구마다 하루 첫 번째는 기분이 좋아서 기운이 찬다
      save.isles.rideDay = save.day; save.isles.rideDone = [...day, R.ride.id];
      save.energy = Math.min(maxEn(), save.energy + 15); gainXp(8); toast(`${R.ride.emoji} 재밌었다! ⚡+15`);
    }
    questEvent('ride'); persist();
  }
}
function abortVoyage() {
  const V = voyage; voyage = null;
  if (P.ride === 'boat') P.ride = null;
  isles.sailBoat.visible = false;
  if (V) isles.boats[V.from.id].visible = true;
  player.userData.tool.visible = true; parcel.visible = Boolean(job);
}
// 섬 보물 상자: 하루에 한 번 다시 채워진다
const ISLE_LOOT = { reef: { coins: 180, item: '진주', xp: 120 }, reef2: { coins: 260, item: '달빛 조각', xp: 160 }, sky: { coins: 400, item: '달빛 조각', xp: 260 }, shroom: { coins: 60, item: '방울버섯', xp: 40 }, dune: { coins: 130, item: '모래 장미', xp: 90 }, wind: { coins: 220, item: '바람꽃', xp: 150 }, pirate: { coins: 95, item: '해적 금화', xp: 65 }, ice: { coins: 170, item: '얼음꽃', xp: 115 }, volcano: { coins: 300, item: '용암 구슬', xp: 200 }, candy: { coins: 45, item: '별사탕', xp: 30 }, moon: { coins: 140, item: '달떡', xp: 95 }, dino: { coins: 200, item: '호박 화석', xp: 135 } }; // 어려운 섬일수록 보물이 크다
const chestOpen = (c) => save.isles.chest[c.id] === save.day;
function openIsleChest(c) {
  if (chestOpen(c)) { if (elapsed - (c.openedAt ?? -9) < 2.5) return; sfx.fail(); toast('🎁 오늘은 이미 열었어요. 내일 다시 채워져요.'); return; } // 방금 연 상자를 연타해도 조용히
  save.isles.chest[c.id] = save.day; c.openedAt = elapsed;
  const L = ISLE_LOOT[c.id];
  const pos = new THREE.Vector3(c.x, c.y + 1, c.z);
  sfx.chest(); burst(pos, '#ffd23f', 26, 6); shake = 0.2;
  addCoins(L.coins, pos); addItem(L.item, 3, true);
  if (Math.random() < 0.5) addItem('회복 물약', 1, true);
  gainXp(L.xp, pos);
  banner('🎁 섬 보물!', `✨+${L.coins} · ${ICON[L.item]}${L.item} ×3`);
  questEvent('isleChest');
  renderHotbar(); persist();
}
function updateIsles(dt, night) {
  isles.update(elapsed, dt, night);
  isles.seaLoot.forEach((L, i) => { L.g.visible = seaLootReady(i); });
  for (const c of isles.clams) { const ok = pearlReady(c.i); c.pearl.visible = ok; if (c.pop > 0) c.pop -= dt * 2.2; c.lid.rotation.x += ((ok ? -0.7 : c.pop > 0 ? -1.5 : -0.12) - c.lid.rotation.x) * Math.min(1, dt * (c.pop > 0 ? 14 : 5)); }
  for (const c of isles.chests) { const open = chestOpen(c); c.beam.visible = !open; c.lid.rotation.x += ((open ? -1.9 : 0) - c.lid.rotation.x) * Math.min(1, dt * 6); }
  villa.update(elapsed, dt, night, !villaDay('garden'));
  if (panelOpen('villaPanel')) { const p = lp(); const d = villa.doorPos; if (P.ride || P.area !== 'city' || Math.hypot(d.x - p.x, d.z - p.z) > 7) $('villaPanel').classList.add('hidden'); }
  if (panelOpen('ferryPanel') && ferryFrom) { const p = lp(); if (P.ride || Math.hypot(ferryFrom.boat.x - p.x, ferryFrom.boat.z - p.z) > 7) $('ferryPanel').classList.add('hidden'); }
}

// ================= 파쿠르 =================
// 코스를 깨면 다음 단계 코스가 새로 나타난다 (발판이 작아지고, 움직이고, 깜빡인다)
const pk = { on: false, t: 0, cp: 0 };
function setParkourLevel(level) {
  if (parkour) {
    const old = new Set(parkour.colliders);
    const cc = colliders.city; let n = 0; // 주민도 같은 배열을 보고 있어서 제자리에서 지운다
    for (const c of cc) if (!old.has(c)) cc[n++] = c;
    cc.length = n;
    parkour.dispose();
  }
  parkour = buildParkour(village, heightAt, level);
  for (const c of parkour.colliders) { c.top = heightAt(c.x, c.z) + c.h; colliders.city.push(c); }
  parkour.low = parkour.platforms.filter((q) => q.bot < 1.6 + heightAt(q.x, q.z));
  save.parkour.level = parkour.level;
}
const pkBest = (lv = parkour.level) => save.parkour.bests[lv] ?? 0;
function startParkour() {
  pk.on = true; pk.t = 0; pk.cp = 0;
  sfx.pickup();
  const lv = parkour.level;
  banner(`🏁 파쿠르 ${lv}단계 시작!`, lv === 1 ? '발판을 밟고 탑 꼭대기 🏆까지 올라가요' : levelNote(lv));
  toast(isTouch ? '그만하려면 왼쪽 위 주황색 칸을 눌러요.' : '그만하려면 X 키를 눌러요.');
}
function endParkour(msg = '') {
  pk.on = false;
  $('pkHud').classList.add('hidden');
  if (msg) toast(msg);
}
function finishParkour() {
  const t = Math.round(pk.t * 10) / 10; const rec = save.parkour; const lv = parkour.level;
  const first = !rec.bests[lv]; const best = !rec.bests[lv] || t < rec.bests[lv];
  rec.clears += 1; if (best) rec.bests[lv] = t;
  questEvent('parkour');
  if (lv === 1 && (!rec.best || t < rec.best)) rec.best = t;
  endParkour();
  const coins = first ? 100 + 30 * lv : best ? 20 + 5 * lv : 10 + 2 * lv;
  burst(above(1.5), '#ffd23f', 26, 7); ringFx(player.position.clone().add(new THREE.Vector3(0, 0.2, 0)), '#ffd23f', 5);
  addCoins(coins, above());
  gainStat('agi', first ? 30 + 6 * lv : 10 + lv); gainXp(first ? 20 + 8 * lv : 8);
  sfx.quest();
  banner(`🏆 ${lv}단계 완주!`, `${t}초${first ? ' · 첫 완주 보너스!' : best ? ' · 새 기록!' : ` · 최고 ${rec.bests[lv]}초`}`);
  toast(`🏆 파쿠르 ${lv}단계를 ${t}초에 완주했어요! ✨+${coins}`);
  grantWear('bolt');
  const next = lv + 1;
  rec.max = Math.max(rec.max, next);
  persist();
  // 잠깐 기뻐한 뒤, 더 어려운 다음 단계 코스가 나타나고 출발선으로 옮겨 준다
  setTimeout(() => {
    if (pk.on || P.area !== 'city' || parkour.level !== lv) return;
    setParkourLevel(next); redrawMapImage(); persist();
    const near = Math.hypot(lp().x - PARKOUR.x, lp().z - PARKOUR.z) < PARKOUR.r + 4;
    if (near && !P.ride) { const s = parkour.start; const f = parkour.first; player.position.set(s.x + ox(), heightAt(s.x, s.z), s.z); P.vy = 0; P.vx = 0; P.vz = 0; P.facing = Math.atan2(f.x - s.x, f.z - s.z); player.rotation.y = P.facing; cam.yaw = P.facing; P.snapCam = true; }
    sfx.door(); burst(above(1), '#ff9f1a', 18, 6);
    banner(`🔥 ${next}단계 코스가 나타났어요!`, levelNote(next));
  }, 2600);
}
function updateParkour(dt, lx, lz) {
  if (!pk.on) { if (P.plat && P.plat === parkour.first) startParkour(); else return; } // 첫 발판을 밟아도 시작
  pk.t += dt;
  if (Math.hypot(lx - PARKOUR.x, lz - PARKOUR.z) > PARKOUR.r + 4) { endParkour('🏃 파쿠르 놀이터를 벗어나서 기록을 멈췄어요.'); return; }
  const p = P.plat;
  const cpN = parkour.checkpoints.length - 1;
  if (p?.cp && p.cp > pk.cp) { pk.cp = p.cp; sfx.coin(); toast(`🚩 체크포인트 ${p.cp}! 떨어지면 여기서 다시 해요.`); burst(above(1), '#c9a0ff', 12, 5); }
  if (p?.finish) { finishParkour(); return; }
  // 땅으로 떨어지면 마지막 체크포인트로
  if (P.onGround && !p && Math.hypot(lx - parkour.start.x, lz - parkour.start.z) > 6.5) {
    const c = parkour.checkpoints[pk.cp];
    player.position.set(c.x + ox(), c.top, c.z); P.vy = 0; P.vx = 0; P.vz = 0; P.dashT = 0; P.snapCam = true;
    sfx.fail();
    toast(pk.cp ? `↩ 체크포인트 ${pk.cp}에서 다시!` : '↩ 출발선에서 다시!');
  }
  const best = pkBest();
  $('pkHud').classList.remove('hidden');
  setText('pkHudText', `🏃 ${parkour.level}단계 · ${pk.t.toFixed(1)}초 · 🚩 ${pk.cp}/${cpN}${best ? ` · 최고 ${best}초` : ''}`);
}

// ================= 길 찾기 핀 =================
let pin = null; // { name, emoji, x, z, track? } 지도에서 고른 곳
function finderList() {
  const list = [];
  for (const p of Object.values(PLACES)) { if (p.home && p.id !== 'home') continue; list.push({ cat: '가게·시설', name: p.name, emoji: p.emoji, x: p.x, z: p.z }); }
  list.push({ cat: '놀 거리', name: PARKOUR.name, emoji: PARKOUR.emoji, x: parkour.start.x, z: parkour.start.z });
  list.push({ cat: '놀 거리', name: '연못 낚시터', emoji: '🎣', x: POND.x, z: POND.z - POND.r - 1.5 });
  list.push({ cat: '놀 거리', name: '바다 부두', emoji: '⚓', x: (PIER.x1 + PIER.x2) / 2, z: 120 });
  for (const H of HARBORS) list.push({ cat: '섬', name: H.name, emoji: '⛵', x: H.land.x, z: H.land.z, sub: `배 타는 곳 · 큰 섬 ${H.side}` });
  list.push({ cat: '섬', name: SKY.name, emoji: SKY.emoji, x: SKY.x, z: SKY.z, sub: '비행기로 가요' }, { cat: '섬', name: REEF.name, emoji: '🤿', x: REEF.x, z: REEF.z, sub: '배를 몰고 가서 잠수해요' });
  for (const I of ISLANDS) {
    list.push({ cat: '섬', name: I.name, emoji: I.emoji, x: I.land.x, z: I.land.z, sub: I.desc });
    for (const p of I.pois) list.push({ cat: '섬', name: p.name, emoji: '📍', x: p.x, z: p.z, sub: I.name });
  }
  list.push({ cat: '놀 거리', name: '내 집터', emoji: '🔨', x: (LOT.x1 + LOT.x2) / 2, z: (LOT.z1 + LOT.z2) / 2 });
  // 재료 구하는 곳: 그쪽에서 가장 가까운 나무·바위
  for (const [name, emoji, type, ax, az] of [['속삭임 숲', '🌲', 'tree', -66, 2], ['돌무지 언덕', '🪨', 'rock', 70, 8]]) {
    let best = null; let bd = Infinity;
    for (const n of nodes) { if (n.area !== 'city' || n.type !== type) continue; const d = Math.hypot(n.x - ax, n.z - az); if (d < bd) { bd = d; best = n; } }
    if (best) list.push({ cat: '재료 구하는 곳', name, emoji, x: best.x, z: best.z });
  }
  list.push({ cat: '탈것', name: '내 차', emoji: '🚗', track: () => car });
  list.push({ cat: '탈것', name: '전차', emoji: '🚋', track: () => city.tram.position });
  for (const [id, g] of Object.entries(GATE_SPOT)) list.push({ cat: '던전', name: DUNGEONS[id].name, emoji: DUNGEONS[id].emoji, x: g.x, z: g.z, sub: `Lv ${DUNGEONS[id].lv}` });
  for (const n of residents.list) list.push({ cat: '주민', name: n.name, emoji: n.emoji, track: () => n, sub: n.job });
  list.push({ cat: '놀 거리', name: '달맞이 공원 망원경', emoji: '🔭', x: SCOPE.x, z: SCOPE.z, sub: '밤에 별자리 잇기' });
  if (pets) list.push(pets.finder());
  for (const it of list) if (it.track) { const t = it.track(); it.x = t.x; it.z = t.z; }
  // 물건: 검색했을 때만 나온다. 누르면 구하는 곳으로 안내
  for (const [name, src] of Object.entries(itemSources())) {
    const at = list.find((i) => i.name === src.go);
    list.push({ cat: '물건 (구하는 곳)', name, emoji: ICON[name] ?? WEARS.find((w) => w.name === name)?.icon ?? '📦', sub: src.how, item: true, at, x: at?.x ?? 0, z: at?.z ?? 0 });
  }
  return list;
}
function setPin(it) {
  pin = { name: it.name, emoji: it.emoji, x: it.x, z: it.z, track: it.track ?? null };
  sfx.pickup();
  route.t = 9;
  toast(`📍 ${it.emoji} ${it.name}까지 바닥의 파란 화살표를 따라가요.`);
  renderFinder(); drawBigMap();
}
function clearPin(msg = '') {
  if (!pin) return;
  pin = null; pinBeacon.visible = false; hideRoute();
  $('pinHud').classList.add('hidden');
  if (msg) toast(msg);
  if (panelOpen('mapPanel')) { renderFinder(); drawBigMap(); }
}
function renderFinder() {
  const q = $('mapSearch').value.trim().toLowerCase();
  const box2 = $('mapList'); box2.replaceChildren();
  const items = finderList().filter((it) => (!q ? !it.item : it.name.toLowerCase().includes(q) || (!it.item && (it.cat.includes(q) || (it.sub ?? '').toLowerCase().includes(q)))));
  if (pin) { const b = el('button', 'fchip off', `✕ ${pin.name} 안내 끄기`); b.type = 'button'; b.addEventListener('click', () => clearPin()); box2.appendChild(b); }
  if (!items.length) { box2.appendChild(el('span', 'fnone', '찾는 곳이 없어요. 다른 이름으로 찾아봐요.')); return; }
  let cat = '';
  const here = lp();
  for (const it of items) {
    if (it.cat !== cat) { cat = it.cat; box2.appendChild(el('span', 'fcat', cat)); }
    if (it.item) { // 물건: 이름 + 구하는 법을 한 줄로, 누르면 구하는 곳으로 안내
      const b = el('button', 'fchip fitem'); b.type = 'button';
      b.append(el('b', null, `${it.emoji} ${it.name}`), el('span', null, it.sub));
      if (it.at && P.area === 'city') b.appendChild(el('small', null, `📍 ${it.at.name} ${Math.round(Math.hypot(it.x - here.x, it.z - here.z))}m`));
      b.addEventListener('click', () => { if (it.at) setPin(it.at); toast(`${it.emoji} ${it.name}: ${it.sub}`); });
      box2.appendChild(b);
      continue;
    }
    const b = el('button', 'fchip', `${it.emoji} ${it.name}`); b.type = 'button';
    if (P.area === 'city') b.appendChild(el('small', null, `${Math.round(Math.hypot(it.x - here.x, it.z - here.z))}m`));
    if (pin && pin.name === it.name) b.classList.add('on');
    b.title = it.sub ?? it.cat;
    b.addEventListener('click', () => setPin(it));
    box2.appendChild(b);
  }
}
function updatePin(lx, lz) {
  if (!pin) return;
  if (pin.track) { const t = pin.track(); pin.x = t.x; pin.z = t.z; }
  const d = Math.hypot(pin.x - lx, pin.z - lz);
  if (d < (P.ride === 'plane' ? 26 : P.ride === 'sail' ? 10 : pin.track ? 3.4 : 4.2)) { sfx.coin(); clearPin(`📍 ${pin.emoji} ${pin.name}에 도착했어요!`); return; }
  $('pinHud').classList.remove('hidden');
  setText('pinHudText', `${pin.emoji} ${pin.name} · ${Math.round(d)}m`);
  pinBeacon.visible = d > 5;
  pinBeacon.position.set(pin.x, dive.on ? heightAt(pin.x, pin.z) : Math.max(heightAt(pin.x, pin.z), SEA_Y), pin.z);
  const rs = 1 + Math.sin(elapsed * 4) * 0.15; pinBeacon.userData.ring.scale.set(rs, rs, 1);
  pinBeacon.userData.mark.position.y = 4.4 + Math.sin(elapsed * 3) * 0.25;
}

// ================= 상호작용 =================
function nearestInteractable() {
  const { x, z } = lp();
  let best = null; let bestD = Infinity;
  const consider = (d, obj) => { if (d < bestD) { bestD = d; best = obj; } };
  if (P.ride === 'boat') return { kind: 'boatfast', label: voyage?.fast ? '⛵ 빨리 가는 중…' : '⏩ 빨리 가기' };
  if (P.ride === 'plane' && plane.done) return null;
  if (P.ride === 'plane' && plane.air) {
    if (plane.auto) return { kind: 'planeland', label: `🛬 ${plane.auto.emoji} ${plane.auto.name}에 착륙하는 중 · ${isTouch ? '누르면 취소' : '취소'}` };
    const Zn = planeZoneNear(plane.x, plane.z);
    return Zn ? { kind: 'planeland', label: `🛬 ${Zn.emoji} ${Zn.name}에 착륙` } : null; // 섬 근처에서만 뜬다
  }
  if (P.ride === 'plane') { const Dk = dockNearPlane(); return Dk ? { kind: 'planedock', dock: Dk, label: `⚓ ${Dk.name}에 내리기` } : null; }
  if (P.ride === 'sail') { const Dk = dockNearSail(); return Dk ? { kind: 'saildock', dock: Dk, label: `⚓ ${Dk.name}에 내리기` } : Math.hypot(sail.x - REEF.x, sail.z - REEF.z) < 24 ? { kind: 'dive', label: '🤿 잠수하기' } : null; }
  if (P.ride === 'fun') return { kind: 'funleave', label: `⏏ 내리기 · ${Math.max(0, Math.ceil(rideSt?.left ?? 0))}초` };
  if (P.ride) return { kind: 'leave', label: P.ride === 'car' ? '🚗 차에서 내리기' : '🚋 전차에서 내리기' };
  if (P.area === 'city') {
    { const d = Math.hypot(car.x - x, car.z - z); if (d < 3.7) consider(d - 2.4, { kind: 'car', label: '🚗 차 타기' }); }
    { const t = city.tram.position; const d = Math.hypot(t.x - x, t.z - z); if (d < 5.2) consider(d - 2.8, { kind: 'tram', label: '🚋 전차 타기' }); }
    if (!pk.on) { const d = Math.hypot(parkour.start.x - x, parkour.start.z - z); if (d < 2.6) consider(d - 1.2, { kind: 'parkour', label: `🏁 파쿠르 ${parkour.level}단계 시작${pkBest() ? ` (최고 ${pkBest()}초)` : ''}` }); }
    for (const n of residents.list) {
      if (n.state === 'inside') continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < 4.2) consider(d - 1.4, { kind: 'npc', npc: n, label: `${n.name}와 대화` });
    }
    if (job) { const d = Math.hypot(job.x - x, job.z - z); if (d < 3.2) consider(d - 3, { kind: 'deliver', label: `📦 ${job.name}에 소포 전하기` }); }
    for (const p of Object.values(PLACES)) {
      if (p.home && p.id !== 'home') continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < 2.7) consider(d - 0.4, { kind: 'place', place: p, label: isOpen(p) ? `${p.emoji} ${p.name} ${p.stall ? '구경하기' : '들어가기'}` : `🔒 ${p.name} (${p.open[0]}시에 열어요)` });
    }
    const dp = Math.hypot(x - POND.x, z - POND.z) - POND.r;
    if (dp < 3.2) consider(dp + 0.6, { kind: 'fish', sea: false, label: '🎣 연못 낚시' });
    if (HARBORS.some((H) => inRect(x, z, H.dock) && Math.hypot(x - H.boat.x, z - H.boat.z) < 9) || ISLANDS.some((I) => inRect(x, z, I.dock) && Math.hypot(x - I.boat.x, z - I.boat.z) < 11)) consider(1.2, { kind: 'fish', sea: true, label: '🎣 바다낚시' });
    for (const r of isles.rides) { const d = Math.hypot(r.board.x - x, r.board.z - z); if (d < 2.8) consider(d - 1.2, { kind: 'ride', ride: r, label: `${r.emoji} ${r.name} 타기` }); }
    { const Dk = nearDock(x, z); if (Dk) consider(Math.hypot(Dk.boat.x - x, Dk.boat.z - z) - 2.8, { kind: 'ferry', dock: Dk, label: '⛵ 배 타기' }); }
    for (const c of isles.chests) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < 2.6 && Math.abs(player.position.y - c.y) < 1.6) consider(d - 1.6, { kind: 'isleChest', chest: c, label: chestOpen(c) ? '🎁 내일 다시 채워져요' : '🎁 섬 보물 상자 열기' });
    }
    if (dive.on) { consider(60, { kind: 'surface', quiet: true, label: '⬆ 꾹 눌러 배로' }); for (const c of isles.clams) { const d = Math.hypot(c.x - x, c.z - z); if (d < 3.2 && Math.abs(player.position.y - c.y) < 3.5 && pearlReady(c.i)) consider(d - 2.4, { kind: 'clam', clam: c, pos: { x: c.x, y: c.y + 2, z: c.z }, label: '🦪 진주 조개 열기' }); } }
    if (player.position.y > SKY.y - 2 && overSky(x, z, 2)) { const d = Math.hypot(x - isles.skyPad.x, z - isles.skyPad.z); if (d < 4.5) consider(d - 2, { kind: 'planepad', label: '✈️ 비행기 타기' }); }
    for (const [id, g] of Object.entries(GATE_SPOT)) {
      const d = Math.hypot(x - g.x, z - g.z);
      if (d < 5 && Math.abs(player.position.y - (g.y ?? player.position.y)) < 4) consider(d - 1.5, { kind: 'gate', id, label: save.level >= DUNGEONS[id].lv ? `${DUNGEONS[id].emoji} ${DUNGEONS[id].name} 들어가기` : `🔒 ${DUNGEONS[id].name} (Lv ${DUNGEONS[id].lv}부터)` });
    }
    for (const b of placed) {
      if (!b.bp.sleep) continue;
      const d = Math.hypot(b.rec.x - x, b.rec.z - z) - b.col.r;
      if (d < 2.6) consider(d + 0.3, { kind: 'bed', label: `🌙 ${b.bp.name}에서 자기` });
    }
    treasure.targets(x, z, consider); // 숨은 보물 (반쯤 묻힌 반짝임)
    events.targets(x, z, consider); // 행사(상인·등불·무지개 단지)와 새 섬 명물
    if (crate) { const d = Math.hypot(crate.x - x, crate.z - z); if (d < 3.4) consider(d - 2, { kind: 'crate', label: '⭐ 별똥 상자 열기' }); }
    if (onVillaIsle(x, z)) for (const sp of villa.spots()) { const d = Math.hypot(sp.x - x, sp.z - z); if (d < sp.r) consider(d - 1.3, { kind: 'villa', pos: sp, quiet: sp.id !== 'door' && villaDay(sp.id), run: () => villaUse(sp.id), label: villaLabel(sp) }); }
    { const d = Math.hypot(SCOPE.x - x, SCOPE.z - z); if (d < 2.8) consider(d - 1, { kind: 'scope', run: stargaze, label: isNightNow() ? '🔭 진짜 별자리 보기' : '🔭 망원경 (밤에 별이 보여요)' }); }
    eggs.targets(x, z, consider); // 숨은 이스터에그 (분수·고양이)
    pets.targets(x, z, consider); // 펫 (쉼터·곁에 앉은 펫·집에서 기다리는 펫)
  } else if (D) {
    pets.dunTarget(x, z, consider);
    const de = Math.hypot(x - D.exit.x, z - D.exit.z);
    if (de < 4.6) consider(de, { kind: 'exit', label: '↩ 밖으로 나가기' });
    if (D.stairs) { const d = Math.hypot(x - D.stairs.x, z - D.stairs.z); if (d < 3.6) consider(d - 1, { kind: 'stairs', label: D.stairs.open ? `⬇ ${run.floor + 1}층으로 내려가기` : `🔒 몬스터를 ${Math.max(0, D.needKills - run.kills)}마리 더 잡아요` }); }
    for (const c of D.chests) { if (c.open) continue; const d = Math.hypot(x - c.x, z - c.z); if (d < 3) consider(d - 1.5, { kind: 'chest', chest: c, label: '🎁 보물 상자 열기' }); }
  }
  for (const n of nodes) {
    if (!n.alive || n.area !== P.area) continue;
    const d = Math.hypot(n.x - x, n.z - z) - n.col.r;
    if (d < 2.6) consider(d, { kind: 'node', node: n, label: n.type === 'tree' ? '🪓 나무 베기' : n.type === 'rock' ? '⛏️ 돌 캐기' : n.type === 'forage' ? `🧺 ${ICON[n.item] ?? ''}${n.item} 따기` : `⛏️ ${n.item} 캐기` });
  }
  return best;
}

let currentTarget = null;
const _promptV = new THREE.Vector3();
let _avoid = []; let _avoidT = 0;
function promptAvoid() { // 말풍선이 피해 갈 위쪽 창들 (가끔만 다시 잰다)
  const now = performance.now();
  if (now - _avoidT > 400) { _avoidT = now; _avoid = [$('hud'), $('quests'), document.querySelector('.map-wrap'), $('menuBtn')].filter(shown).map((e) => e.getBoundingClientRect()); }
  return _avoid;
}
function placePrompt(pos) {
  const el = $('prompt');
  _promptV.copy(pos).project(camera);
  const r = canvas.getBoundingClientRect();
  const off = _promptV.z > 1 || Math.abs(_promptV.x) > 1.15 || Math.abs(_promptV.y) > 1.15;
  el.classList.toggle('offscreen', off);
  if (off) return;
  const w = el.offsetWidth || 80; const h = el.offsetHeight || 30;
  let x = r.left + (_promptV.x + 1) / 2 * r.width;
  let y = r.top + (1 - _promptV.y) / 2 * r.height;
  x = Math.min(innerWidth - w / 2 - 8, Math.max(w / 2 + 8, x));
  y = Math.min(innerHeight - 8, Math.max(h + 8, y));
  for (const o of promptAvoid()) if (x + w / 2 > o.left && x - w / 2 < o.right && y > o.top && y - h < o.bottom) y = o.bottom + h + 4; // 위쪽 창에 가리지 않게
  const bag = $('invPanel'); // 열린 가방 밑으로 들어가면 가방 왼쪽으로 비킨다
  if (shown(bag)) { const o = bag.getBoundingClientRect(); if (x + w / 2 > o.left && x - w / 2 < o.right && y > o.top && y - h < o.bottom) x = Math.max(w / 2 + 8, o.left - w / 2 - 6); }
  el.style.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(y - h)}px)`;
}
function interact() {
  if (!canAct()) return;
  const t = currentTarget;
  if (!t) return;
  coach.did('talk');
  if (t.run) { t.run(); return; }
  if (t.kind === 'npc') openDialog(t.npc);
  else if (t.kind === 'place') openPlace(t.place.id);
  else if (t.kind === 'deliver') finishDelivery();
  else if (t.kind === 'fish') fish(t.sea);
  else if (t.kind === 'gate') {
    const T = DUNGEONS[t.id];
    if (save.level < T.lv) { sfx.fail(); toast(`🔒 Lv ${T.lv}부터`); return; }
    if (job) failDelivery('📦 던전에 들어가서 소포는 우체국에 돌려줬어요.');
    fadeTo(() => enterDungeon(t.id, 1));
  } else if (t.kind === 'exit') leaveDungeon();
  else if (t.kind === 'stairs') {
    if (!D.stairs.open) { sfx.fail(); toast(`🔒 💀 ${Math.max(0, D.needKills - run.kills)}마리 더`); return; }
    const id = run.id; const f = run.floor + 1;
    questEvent('descend', id);
    fadeTo(() => enterDungeon(id, f));
  } else if (t.kind === 'chest') openChest(t.chest);
  else if (t.kind === 'crate') openCrate();
  else if (t.kind === 'bed') sleep();
  else if (t.kind === 'node') hitNode(t.node);
  else if (t.kind === 'car' || t.kind === 'tram') startRide(t.kind);
  else if (t.kind === 'leave') endRide();
  else if (t.kind === 'boatfast') { if (voyage) voyage.fast = true; }
  else if (t.kind === 'saildock') endSail(t.dock);
  else if (t.kind === 'funleave') endFunRide();
  else if (t.kind === 'ride') startFunRide(t.ride);
  else if (t.kind === 'ferry') openFerry(t.dock);
  else if (t.kind === 'isleChest') openIsleChest(t.chest);
  else if (t.kind === 'planepad') startPlane('sky');
  else if (t.kind === 'planedock') endPlane(t.dock);
  else if (t.kind === 'dive') startDive();
  else if (t.kind === 'surface') diveKick();
  else if (t.kind === 'clam') openClam(t.clam);
  else if (t.kind === 'planeland') { if (plane.auto) cancelAutoLand(); else startAutoLand(planeZoneNear(plane.x, plane.z), true); }
  else if (t.kind === 'parkour') startParkour();
}
function faceTowards(x, z) { const p = lp(); P.facing = Math.atan2(x - p.x, z - p.z); }

function hitNode(n) {
  if (P.attackCd > 0 || !n.alive || !canAct()) return;
  if (n.sleep) wakeTree(n);
  if (save.energy < 2) { toast('⚡ 기운이 없어요. 뭘 좀 먹거나 Z(🌙)로 잠을 자요.'); return; }
  P.attackCd = 0.5;
  P.work = n;
  faceTowards(n.x, n.z);
  player.userData.swing = 1;
  save.energy = Math.max(0, save.energy - 1.2);
  const power = AXES[save.tools.axe].power + (stat('str') >= 5 ? 1 : 0) + perk('chop');
  n.hp -= power; n.shake = 0.3;
  const hitPos = new THREE.Vector3(n.x + ox(), n.y + 1.2, n.z);
  if (n.type === 'tree') { sfx.chop(); burst(hitPos, '#8b5a2b', 6, 3); burst(hitPos.clone().add(new THREE.Vector3(0, 2, 0)), '#5aad55', 6, 2); }
  else if (n.type === 'rock') { sfx.mine(); burst(hitPos, '#bbbbbb', 8, 4); }
  else if (n.type === 'forage') { sfx.pickup(); burst(hitPos, { '모래 장미': '#ffb39a', 바람꽃: '#ff9ad0', '해적 금화': '#ffd23f', 얼음꽃: '#bff0ff', '용암 구슬': '#ff7a2a', 별사탕: '#ff9ec4', 달떡: '#fff3b8', '호박 화석': '#ffb13f' }[n.item] ?? '#c79aff', 8, 3); }
  else { sfx.crystal(); burst(hitPos, D?.T.node?.color ?? '#8fd8ff', 10, 4); }
  sparkFx(hitPos, n.type === 'tree' ? '#ffcf7a' : n.type === 'rock' ? '#ffffff' : '#8fd8ff');
  shake = 0.1;
  if (n.hp > 0) return;
  P.work = null;
  n.alive = false; n.mesh.visible = false;
  n.respawn = n.type === 'tree' ? 60 : n.type === 'rock' ? 80 : n.type === 'forage' ? 120 : Infinity;
  if (n.type === 'tree') {
    addItem('나무', 2 + Math.floor(Math.random() * 2));
    if (Math.random() < 0.18) addItem('고대 목재', 1);
  } else if (n.type === 'rock') addItem('돌', 2 + Math.floor(Math.random() * 2));
  else addItem(n.item, 1 + (n.type === 'forage' ? events.forageBonus(n.x, n.z) : 0)); // 오늘의 섬에서는 한 개 더
  sfx.pickup();
  gainXp(n.type === 'ore' ? 4 + Math.round(D.T.tier * 2) : 2);
  gainStat('str', 1, true);
}
function reviveNode(n) { n.alive = true; n.hp = n.maxHp; n.mesh.visible = true; }

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
async function fish(sea) {
  if (save.energy < 3) { toast('⚡ 기운이 없어요. 뭘 좀 먹거나 자고 와요.'); return; }
  P.busy = true;
  save.energy -= 3;
  const p = lp();
  let dx = 0; let dz = 1;
  if (!sea) { const l = Math.hypot(POND.x - p.x, POND.z - p.z) || 1; dx = (POND.x - p.x) / l; dz = (POND.z - p.z) / l; }
  P.facing = Math.atan2(dx, dz);
  sfx.splash();
  toast('🎣 찌를 던졌어요... 두근두근');
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat('#ff4d4d'));
  const dist = sea ? 4.6 : 3.4; const wy = sea ? SEA_Y + 0.08 : -0.08;
  bob.position.set(p.x + dx * dist, wy, p.z + dz * dist); village.add(bob);
  let t = 0;
  const iv = setInterval(() => { t += 0.05; bob.position.y = wy + Math.sin(t * 8) * 0.05; }, 50);
  await wait(900 + Math.random() * 800);
  sfx.splash();
  const rod = save.tools.rod;
  const score = await timingGame({ title: sea ? '🎣 바다낚시' : '🎣 연못 낚시', hint: '입질이다! 초록 칸에서 채요!', rounds: 1, speed: (sea ? 1.45 : 1.25) - rod * 0.12, zone: 0.2 + rod * 0.06, sfx: miniSfx });
  clearInterval(iv); village.remove(bob);
  P.busy = false;
  if (score < 0.5) {
    if (Math.random() < 0.3) { addItem('낡은 장화', 1); toast('...낡은 장화가 올라왔어요 😅'); } else toast('아이쿠, 놓쳤어요! 다시 던져 봐요.');
    return;
  }
  const r = Math.random() + (score > 0.9 ? 0.22 : 0) + rod * 0.08 + (isNightNow() ? 0.25 : 0); // 밤낚시는 큰 게 잘 문다
  const name = sea ? (r < 0.45 ? '통통 새우' : r < 0.8 ? '모래 게' : '꼬마 문어') : (r < 0.5 ? '은빛 송어' : r < 0.85 ? '무지개 붕어' : '달빛 메기');
  addItem(name, 1);
  sfx.pickup();
  toast(`${ICON[name]} ${name}을(를) 낚았어요!${score > 0.9 ? ' 완벽한 손맛!' : ''}`);
  questEvent('fish', name);
  gainXp(4);
  gainStat('agi', 2, true);
}

function openChest(c) {
  c.open = true;
  c.mesh.userData.lid.rotation.x = -1.2;
  sfx.chest();
  const pos = new THREE.Vector3(c.x + DUNGEON_X, 1.2, c.z);
  const coins = Math.round((10 + Math.random() * 12) * D.T.tier);
  addCoins(coins, pos.clone().add(new THREE.Vector3(0, 1.2, 0)));
  burst(pos, '#ffe68a', 20, 6);
  if (Math.random() < 0.6) addItem('회복 물약', 1);
  else if (D.T.node) addItem(D.T.node.item, 2);
  if (D.T.drop && Math.random() < 0.5) addItem(D.T.drop, 2, true);
  gainXp(6);
}
function openCrate() {
  if (!crate) return;
  const pos = new THREE.Vector3(crate.x, heightAt(crate.x, crate.z) + 1.2, crate.z);
  village.remove(crate.mesh); crate = null;
  save.crate.open = true;
  sfx.chest(); sfx.coin();
  const coins = 18 + Math.floor(Math.random() * 16) + save.level * 2;
  addCoins(coins, pos.clone().add(new THREE.Vector3(0, 1.2, 0)));
  burst(pos, '#ffe68a', 30, 7); ringFx(pos, '#ffe68a', 5);
  const gift = pick(['빛나는 수정', '고대 목재', '회복 물약', '꿀 도넛', '귀환 깃털']);
  addItem(gift, gift === '빛나는 수정' ? 2 : 1);
  banner('⭐ 별똥 상자 발견!', `✨+${coins} · ${gift}`);
  gainXp(10);
  persist();
}

// ================= 잠·하루 =================
function trySleep() {
  if (!canAct()) return;
  if (P.ride) { toast('먼저 내려요.'); return; }
  if (P.area !== 'city') { toast('던전에선 잘 수 없어요. 밖으로 나가요.'); return; }
  const h = hourNow();
  if (!(h >= 18 || h < 5 || save.energy < 30 || placed.some((b) => b.bp.sleep))) { toast('🌙 저녁 6시부터 (⚡30 밑이면 낮잠)'); return; }
  sleep();
}
function newDay(quiet = false) {
  const interest = Math.min(50 + save.rank * 25, Math.floor(save.bank * bankRate()));
  if (interest > 0) { save.bank += interest; setTimeout(() => toast(`🏦 은행 이자가 붙었어요! ✨+${interest}`), 3200); }
  save.daily = { day: save.day, cook: 0, deliver: 0 };
  ensureBounties();
  ensureStory(!quiet);
  spawnOrbs();
  spawnCrate();
  if (!quiet) setTimeout(() => toast('⭐ 별똥별! 🗺️ M'), 5200);
}
// 집 앞 길에서 집을 바라보며 깨어난다 (카메라가 건물에 박히지 않게)
function wakeAtHome() { const h = PLACES.home; teleport('city', h.x + Math.sin(h.yaw) * 3.6, h.z + Math.cos(h.yaw) * 3.6, h.yaw + Math.PI); }
function sleep() {
  if (job) failDelivery('📦 잠들기 전에 소포는 우체국에 돌려줬어요.');
  sfx.sleep();
  fadeTo(() => {
    save.day += 1; save.clock = 0.045; save.hp = maxHp(); save.energy = maxEn();
    const atVilla = P.area === 'city' && save.villa.lv > 0 && onVillaIsle(lp().x, lp().z); // 무인도에서 자면 별장 앞에서 깬다
    if (atVilla) { const w = villa.wake; teleport('city', w.x, w.z, w.yaw); } else if (P.area === 'city') wakeAtHome();
    newDay();
    if (atVilla) { const pct = villaBonus(); if (buffVal('xp') < pct / 100) save.buffs.xp = { id: 'xp', name: `경험치 +${pct}%`, icon: '🏝️', val: pct / 100, until: nowT() + 0.5 }; banner(`☀️ ${save.day}일차`, `🏝️ 별장에서 푹 잤어요 · ⭐ 경험치 +${pct}% (반나절)`); }
    else banner(`☀️ ${save.day}일차`, `${save.name ? `좋은 아침이에요, ${callName(save.name)}! · ` : ''}❤️ ⚡ 회복`);
    persist();
  });
}
let fading = false;

// ================= 몬스터 =================
const MON_COLOR = { slime: '#59d98a', spider: '#5a4060', bat: '#5a4060', golem: '#9a948a', shroom: '#d9443a', beetle: '#3a6a8a', wisp: '#c9a0ff' };
const barGeo = new THREE.PlaneGeometry(1.2, 0.14);
function spawnMonster(spec, x, z, opts = {}) {
  const m = opts.mesh ?? makeMonster(spec);
  const u = m.userData;
  const base = MON_BASE[u.kind] ?? MON_BASE.slime; const v = MON_VAR[spec] ?? {};
  const tier = opts.tier ?? D.T.tier;
  const lv = opts.lv ?? D.T.lv;
  const hs = monHpScale(lv); const ds = monDmgScale(lv); const rs = Math.sqrt(tier * hs); // 오래 걸리는 만큼 별조각도 더 (경험치는 그대로)
  const boss = Boolean(v.boss ?? base.boss);
  const fl = boss ? 1 : 1 + 0.4 * (run.floor - 1);
  Object.assign(u, {
    name: v.name ?? base.name, boss, ai: v.ai ?? base.ai, spore: Boolean(base.spore), summon: v.summon ?? null, burstShot: Boolean(v.burst), lava: Boolean(v.lava),
    maxHp: Math.max(4, Math.round(base.hp * (v.hp ?? 1) * hs * fl)),
    dmg: Math.max(1, Math.round(base.dmg * (v.dmg ?? 1) * ds * (boss ? 1 : 1 + 0.25 * (run.floor - 1)))),
    speed: base.speed * (v.speed ?? 1) * (1 + 0.03 * (tier - 1)),
    xp: Math.max(1, Math.round(base.xp * (v.xp ?? 1) * tier * (boss ? 1 : 1 + 0.2 * (run.floor - 1)))),
    coin: Math.max(1, Math.round(base.coin * (v.coin ?? 1) * rs)),
    lv,
    home: new THREE.Vector3(x, 0, z), wander: Math.random() * 4, dir: 0, state: 'idle', timer: 0, flash: 0, kb: new THREE.Vector3(),
    cdT: 1 + Math.random() * 2, strafe: Math.random() < 0.5 ? 1 : -1, aggro: Boolean(opts.aggro), sumT: 5, shots: 0, squash: 0, phase: 1, tf: 1, air: 0, inv: 0,
  });
  if (opts.hp) u.maxHp = opts.hp;
  u.hp = u.maxHp;
  m.position.set(x, 0, z);
  u.glow = [];
  m.traverse((o) => {
    if (o.isMesh && o.material && 'emissive' in o.material) {
      o.material = o.material.clone();
      u.glow.push({ o, em: o.material.emissive.clone(), ei: o.material.emissiveIntensity });
    }
  });
  const bar = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: boss ? '#c06aff' : '#ff5a5a', depthTest: false }));
  bar.position.y = u.barY; bar.renderOrder = 11; bar.visible = false;
  m.add(bar); u.bar = bar;
  dungeon.add(m);
  monsters.push(m);
  return m;
}
function removeMonsterMesh(m) {
  dungeon.remove(m);
  const u = m.userData;
  m.traverse((o) => { if (o.isMesh && o !== u.bar && !o.geometry.userData.shared) o.geometry.dispose(); });
  for (const gl of u.glow) gl.o.material.dispose();
  u.bar.material.dispose();
}

// 위험 지대 (용암·독) 잠깐 생겼다 사라지는 것
function addTempHazard(x, z, r, kind, life) {
  if (!D) return;
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: kind === 'lava' ? '#ff6a1a' : '#8aff5a', transparent: true, opacity: 0.6, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.07, z);
  dungeon.add(m);
  D.hazards.push({ x, z, r, kind, mesh: m, life, temp: true });
}

// 날아가는 빛 (적의 공격, 내 반딧불 탄)
const shots = [];
const shotGeo = new THREE.SphereGeometry(0.3, 10, 8);
const shotMats = new Map();
function fireShot(x, y, z, dx, dz, { speed = 9, dmg, color = '#c9a0ff', friendly = false, life = 2.6, crit = false }) {
  if (!shotMats.has(color)) shotMats.set(color, new THREE.MeshBasicMaterial({ color }));
  const mesh = new THREE.Mesh(shotGeo, shotMats.get(color));
  const parent = P.area === 'dungeon' ? dungeon : village;
  mesh.position.set(x, y, z);
  if (friendly) mesh.scale.setScalar(1.3);
  parent.add(mesh);
  shots.push({ mesh, parent, vx: dx * speed, vz: dz * speed, dmg, friendly, life, area: P.area, color, crit });
}
function updateShots(dt) {
  const p = lp();
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.life -= dt;
    s.mesh.position.x += s.vx * dt; s.mesh.position.z += s.vz * dt;
    const sx = s.mesh.position.x; const sz = s.mesh.position.z;
    let dead = s.life <= 0 || s.area !== P.area;
    if (!dead && s.area === 'dungeon' && D) {
      for (const c of D.colliders) {
        if (c.ref || !(c.h > 2.4)) continue;
        if (c.hw !== undefined ? (Math.abs(sx - c.x) < c.hw && Math.abs(sz - c.z) < c.hd) : Math.hypot(sx - c.x, sz - c.z) < c.r) { dead = true; break; }
      }
      if (!dead && s.friendly) {
        for (const m of monsters) {
          if (Math.hypot(m.position.x - sx, m.position.z - sz) < m.userData.radius + 0.6) {
            const l = Math.hypot(s.vx, s.vz) || 1;
            if (run.train && 'moving' in m.userData) drill.event(m.userData.moving ? 'boltMove' : 'bolt');
            damageMonster(m, s.dmg, new THREE.Vector3(s.vx / l, 0, s.vz / l), s.crit, 5);
            sfx.hit(); dead = true; break;
          }
        }
      } else if (!dead && Math.hypot(p.x - sx, p.z - sz) < 0.95 && player.position.y < 1.7) {
        hurt(s.dmg, new THREE.Vector3(sx + DUNGEON_X, 0, sz));
        dead = true;
      }
    }
    if (dead) {
      burst(new THREE.Vector3(sx + (s.area === 'dungeon' ? DUNGEON_X : 0), s.mesh.position.y, sz), s.color, 6, 3);
      s.parent.remove(s.mesh);
      shots.splice(i, 1);
    }
  }
}

function damageMonster(m, dmg, fwd, crit = false, kb = 9, opt = {}) {
  const u = m.userData;
  if (u.hp <= 0) return;
  if (u.inv > 0) { sparkFx(at(m).setY(2), '#ffffff'); return; } // 분노하는 동안은 안 맞는다
  u.hp -= dmg; u.flash = 0.18; u.aggro = true;
  u.bar.visible = true; u.bar.scale.x = Math.max(0.001, u.hp / u.maxHp) * (u.boss ? 2 : 1);
  if (fwd) u.kb.copy(fwd).multiplyScalar(u.boss ? 1.5 : kb);
  // 가벼운 적(슬라임·박쥐·도깨비불)은 예고 중에 맞으면 공격이 끊긴다. 무거운 적은 그대로 밀고 들어온다
  if (u.state === 'tele' && !u.boss && (u.kind === 'slime' || u.kind === 'bat' || u.kind === 'wisp')) { tele.cancel(m); u.air = 0; u.state = 'stun'; u.timer = 0.5; u.cdT = 0.8; m.scale.setScalar(u.sc); }
  if (u.boss && u.hp > 0 && u.phase < 3 && u.hp <= u.maxHp * (u.phase === 1 ? 0.66 : 0.33)) bossPhase(m);
  const hp = new THREE.Vector3(m.position.x + DUNGEON_X, u.fly ? m.position.y : 1.2 * u.sc, m.position.z);
  const pw = opt.power ?? 1;
  floatText(hp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.4, 0)), crit ? `${dmg}!` : `${dmg}`, crit ? '#ffd23f' : pw >= 1.5 ? '#ffb38a' : '#ffffff', crit ? 1.5 : pw >= 1.5 ? 1.25 : 1);
  burst(hp, MON_COLOR[u.kind] ?? '#ffffff', 8 + Math.round(pw * 4), 5 + pw);
  sparkFx(hp, crit ? '#ffd23f' : '#ffe68a');
  if (crit) ringFx(hp.clone().setY(0.1), '#ffd23f', 1.6);
  m.scale.set((1.2 + pw * 0.08) * u.sc, (0.85 - pw * 0.06) * u.sc, (1.2 + pw * 0.08) * u.sc); u.squash = 0.12 + pw * 0.03;
  if (opt.launch && !u.boss && u.state !== 'tele' && !u.fly) { u.liftV = opt.launch; u.state = 'stun'; u.timer = Math.max(u.timer, 0.5 + opt.launch * 0.05); }
  if (u.spec === 'slime:king' && !u.split && u.hp > 0 && u.hp <= u.maxHp * 0.5) {
    u.split = true;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const [sx, sz] = clampDungeon(m.position.x + Math.cos(a) * 3.5, m.position.z + Math.sin(a) * 3.5, 2); spawnMonster('slime:toxic', sx, sz, { aggro: true }); }
    floatText(at(m).add(new THREE.Vector3(0, 4, 0)), '🫧🫧🫧', '#8aff5a');
  }
  if (u.hp <= 0) killMonster(m);
}

function killMonster(m) {
  const u = m.userData; const T = D.T;
  const pos = new THREE.Vector3(m.position.x + DUNGEON_X, 1, m.position.z);
  monsters.splice(monsters.indexOf(m), 1);
  removeMonsterMesh(m);
  if (u.dummy) { sfx.pickup(); burst(pos, '#e8c870', 12, 5); return; } // 훈련장 허수아비·과녁
  sfx.kill(); sfx.coin();
  burst(pos, '#ffe68a', u.boss ? 40 : 14, 6);
  const arena = Boolean(run.arena);
  addCoins(arena ? Math.ceil(u.coin / 2) : u.coin, pos.clone().add(new THREE.Vector3(0, 1.8, 0)));
  gainXp(arena ? Math.ceil(u.xp / 2) : u.xp, pos.clone().add(new THREE.Vector3(0, 2.6, 0)));
  gainStat('str', u.boss ? 12 : 2, true);
  const drops = [];
  const drop = (name, n) => { addItem(name, n, true); drops.push(`${ICON[name] ?? '📦'}+${n} ${name}`); };
  if (!arena) {
    if (u.boss) { if (T.drop) drop(T.drop, 4); if (T.node) drop(T.node.item, 3); drop('회복 물약', 1); }
    else if (T.drop && Math.random() < 0.35) drop(T.drop, 1);
    if (u.kind === 'spider' && !u.boss && Math.random() < 0.25) drop('고대 목재', 1);
    run.kills += 1;
  }
  if (u.spore) addTempHazard(m.position.x, m.position.z, 2.6, 'poison', 5);
  questEvent('kill', u.spec);
  if (u.boss && !arena) {
    questEvent('boss', run.id);
    save.dun[run.id].cleared = true;
    grantWear('goggles');
    banner('🏆 보스 처치!', `${u.name} · 잠시 후 밖으로`);
    shake = 0.5;
    run.autoExit = 4; // 보상 줍는 시간 조금 주고 저절로 나간다
    for (const o of [...monsters]) if (o.userData.spec === 'spider:mini') { monsters.splice(monsters.indexOf(o), 1); removeMonsterMesh(o); }
    checkQuestDone();
    persist();
  }
  if (drops.length) floatText(pos.clone().add(new THREE.Vector3(0, 3.4, 0)), drops.map((t) => t.split(' ')[0]).join(' '), '#bfe8ff');
  if (D.stairs && !D.stairs.open && run.kills >= D.needKills) { D.openStairs(); sfx.quest(); banner('⬇ 계단 열림'); }
  updateDunHud();
}

// v5.15: 맞아서 밀려날 때도 짧게 나눠 벽에 막히게 한다 (한 번에 1.2칸 밀리면 얇은 벽·울타리 건너편으로 넘어갔다)
function shovePlayer(dir, dist) {
  if (P.ride) { player.position.addScaledVector(dir, dist); return; }
  const n = Math.ceil(dist / SUBSTEP);
  for (let i = 0; i < n; i++) {
    const { x, z } = lp();
    player.position.addScaledVector(dir, dist / n);
    resolveCollisions(player.position, x, z);
  }
}

function hurt(dmg, from = null) {
  if (P.hurtCd > 0 || save.hp <= 0 || fading) return;
  const sk = skills.onHurt(from); // 🛡️ 받아치기(막고 되받아침) · 🪨 무쇠 몸(덜 아프고 안 밀림)
  if (sk.block) return;
  if (sk.firm) from = null;
  if (run.train && P.area === 'dungeon' && drill.onHurt()) { // 훈련장: 체력은 그대로, 맞은 횟수만 센다
    P.hurtCd = 0.75; sfx.hurt(); shake = 0.2; floatText(above(), '💥', '#ff8a6a', 0.9);
    if (from) shovePlayer(player.position.clone().sub(from).setY(0).normalize(), 0.8);
    return;
  }
  dmg = Math.max(1, Math.round(dmg * (1 - armorDef()) * sk.mul));
  P.hurtCd = 0.75;
  save.hp = Math.max(0, save.hp - dmg);
  sfx.hurt(); shake = 0.3;
  floatText(above(), `-${dmg}`, '#ff5a5a');
  if (from) { shovePlayer(player.position.clone().sub(from).setY(0).normalize(), 1.2); P.vy = 5; P.onGround = false; }
  canvas.style.filter = 'saturate(2) hue-rotate(-25deg) brightness(1.2)';
  setTimeout(() => { canvas.style.filter = ''; }, 120);
  if (navigator.vibrate) try { navigator.vibrate(60); } catch { /* 무시 */ }
  gainStat('vit', 1, true);
  if (save.hp <= 0) {
    const lost = Math.floor(save.coins * 0.15);
    fadeTo(() => {
      save.coins -= lost; save.day += 1; save.clock = 0.045;
      if (P.area === 'dungeon') { if (run.id !== 'arena' && !run.train) joinDue = true; clearDungeon(); run.id = null; run.train = null; updateSkillBar(); }
      wakeAtHome();
      save.hp = Math.round(maxHp() * 0.6); save.energy = Math.max(save.energy, 40);
      newDay(true);
      banner('정신을 잃었어요...', `주민들이 하숙집에 데려다줬어요 · ✨-${lost} (은행에 맡긴 돈은 안전!)`);
      persist();
    });
  }
}

// ================= 내 공격·기술 =================
function rollDamage(mult = 1) {
  let crit = Math.random() < 0.05 + 0.01 * stat('agi') + perk('crit');
  if (P.counter > 0) { crit = true; mult *= 1.5; P.counter = 0; counterFx(false); moveEvent('counter'); } // 회피 직후 반격
  mult *= skills.atkMul(); // 💢 기합
  return { dmg: Math.max(1, Math.round(atkPower() * mult * (0.9 + Math.random() * 0.2) * (crit ? 1.6 : 1))), crit };
}
function nearestMonster(range) {
  let best = null; let bd = range;
  for (const m of monsters) {
    const d = Math.hypot(m.position.x + DUNGEON_X - player.position.x, m.position.z - player.position.z) - m.userData.radius * 0.5;
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}
// ---------- 내 공격: 3단 콤보 · 꾹 눌러 모아 베기 · 점프 내려찍기 · 구르며 찌르기 ----------
const COMBO = [
  null,
  { range: 2.8, dot: 0.1, mult: 1.0, kb: 7, cd: 0.25, stop: 0.06, shake: 0.16, style: 0, swing: 1, spd: 6 },
  { range: 2.9, dot: 0.05, mult: 1.15, kb: 8, cd: 0.25, stop: 0.07, shake: 0.2, style: 1, swing: 2, spd: 6 },
  { range: 3.7, dot: -0.4, mult: 1.9, kb: 15, cd: 0.5, stop: 0.13, shake: 0.42, style: 2, swing: 3, spd: 4.2, launch: 6, fov: 4 },
];
const toLocal = (m) => new THREE.Vector3(m.position.x + DUNGEON_X - player.position.x, 0, m.position.z - player.position.z);
// 부채꼴(또는 둥근) 범위 안의 적을 때린다
function strike({ range, dot = -2, mult, kb, stop, shake: sh, launch = 0, fov = 0, sound = 'hit' }) {
  const fwd = new THREE.Vector3(Math.sin(P.facing), 0, Math.cos(P.facing));
  let n = 0;
  for (const m of [...monsters]) {
    const to = toLocal(m); const d = to.length();
    if (d > range + m.userData.radius * 0.6) continue;
    if (d > 0.01 && dot > -1 && to.clone().normalize().dot(fwd) < dot) continue;
    const { dmg, crit } = rollDamage(mult);
    damageMonster(m, dmg, d > 0.01 ? to.normalize() : fwd, crit, kb, { launch, power: mult });
    n += 1;
  }
  if (n) landHit(n, stop, sh, fov, sound);
  return n;
}
function landHit(n, stop, sh, fov, sound) {
  if (sound === 'heavy') sfx.heavy(); else sfx.hit(Math.min(1.5, 0.8 + stop * 4));
  shake = Math.max(shake, sh); hitStop = Math.max(hitStop, stop + Math.min(0.04, n * 0.01)); fovKick = Math.max(fovKick, fov);
  P.hits = (P.hits ?? 0) + n; P.hitChainT = 1.6;
  if (P.hits >= 2) { const c = $('comboHud'); c.textContent = `${P.hits}`; c.dataset.big = P.hits >= 10 ? '2' : P.hits >= 5 ? '1' : ''; c.classList.remove('hidden', 'pop'); void c.offsetWidth; c.classList.add('pop'); }
}
// 가까운 적 쪽으로 몸만 돌린다. v5.12: 예전에는 칠 때마다 앞으로 미끄러졌는데, 캐릭터가 제멋대로 밀려서 없앴다 (제자리에서 벤다)
function faceTarget() {
  const tg = nearestMonster(5);
  if (tg) { const to = toLocal(tg); if (to.lengthSq() > 0.0001) P.facing = Math.atan2(to.x, to.z); }
}
function attack() {
  if (!canAct() || P.ride) return;
  if (currentTarget?.kind === 'node') { if (P.attackCd <= 0) hitNode(currentTarget.node); return; }
  if (P.attackCd > 0) { if (P.area === 'dungeon' && P.attackCd < 0.22) P.buffer = 0.25; return; } // 미리 눌러 두면 바로 이어진다
  P.work = null;
  const col = SWORD_FX[save.tools.sword];
  const u = player.userData;
  unsheathe();
  if (P.area !== 'dungeon') { P.attackCd = 0.42; u.swing = 1; u.swingKind = 1; u.swingSpd = 4; sfx.swing(); slashFx(col); return; }
  // 공중에서 공격 → 내려찍기
  const fb = floorBelow();
  if (!P.onGround && player.position.y - fb > 0.8 && fb > -30 && !P.plunge) { // 낭떠러지 위 허공에서는 내려찍지 않는다
    P.plunge = true; P.vy = -34; P.attackCd = 0.35; u.swing = 1; u.swingKind = 3; u.swingSpd = 3; sfx.dash();
    return;
  }
  // 구르는 중이나 직후 → 앞으로 길게 찌르기 (지나가는 길의 적 모두)
  if (P.dashT > 0 || P.sinceDash < 0.3) { dashStrike(col); coach.did('stab'); return; }
  coach.did('atk');
  P.combo = P.combo >= 3 ? 1 : (P.combo ?? 0) + 1;
  const C = COMBO[P.combo];
  P.comboT = C.cd + 0.55;
  P.attackCd = C.cd;
  u.swing = 1; u.swingKind = C.swing; u.swingSpd = C.spd;
  faceTarget();
  sfx.swing(P.combo);
  slashFx(col, save.tools.sword >= 2 || P.combo === 3, false, C.style);
  if (P.combo === 3) { ringFx(player.position.clone().add(new THREE.Vector3(Math.sin(P.facing) * 1.6, 0, Math.cos(P.facing) * 1.6)), col, 3.4); burst(player.position.clone().add(new THREE.Vector3(Math.sin(P.facing) * 1.8, 0.3, Math.cos(P.facing) * 1.8)), '#d8c9a8', 10, 4); }
  if (strike(C) && P.combo === 3) moveEvent('combo3');
}
function dashStrike(col) {
  const u = player.userData;
  P.attackCd = 0.38; P.combo = 1; P.comboT = 0.9; P.dashT = 0; P.sinceDash = 9;
  const tg = nearestMonster(7);
  if (tg) { const to = toLocal(tg); P.facing = Math.atan2(to.x, to.z); }
  const fx0 = Math.sin(P.facing); const fz0 = Math.cos(P.facing); const len = 5;
  P.lunge = { vx: fx0 * len / 0.14, vz: fz0 * len / 0.14, t: 0.14 };
  P.hurtCd = Math.max(P.hurtCd, 0.25);
  u.swing = 1; u.swingKind = 4; u.swingSpd = 5;
  sfx.dash(); slashFx(col, true, false, 3);
  let n = 0;
  for (const m of [...monsters]) {
    const to = toLocal(m); const along = to.x * fx0 + to.z * fz0; const side = Math.abs(to.x * fz0 - to.z * fx0);
    if (along < -0.5 || along > len + 1.5 || side > 1.5 + m.userData.radius * 0.5) continue;
    const { dmg, crit } = rollDamage(1.5);
    damageMonster(m, dmg, new THREE.Vector3(fx0, 0, fz0), crit, 10, { power: 1.5 });
    n += 1;
  }
  if (n) { landHit(n, 0.09, 0.3, 2, 'hit'); moveEvent('dashStab'); }
}
// 발밑에서 가장 가까운 바닥 (낭떠러지 발판 포함, 허공이면 -60)
function floorBelow() {
  const { x, z } = lp(); let g = groundAt(x, z);
  if (P.area !== 'dungeon' || !D?.pit) return g;
  if (D.pit.inPit(x, z)) g = -60;
  for (const p of D.pit.platforms) {
    if (p.off) continue;
    const inside = p.r !== undefined ? Math.hypot(x - p.x, z - p.z) <= p.r + EDGE : Math.abs(x - p.x) <= p.hw + EDGE && Math.abs(z - p.z) <= p.hd + EDGE;
    if (inside && p.top <= player.position.y + 0.1 && p.top > g) g = p.top;
  }
  return g;
}
// ---------- 낭떠러지 파쿠르: 함정, 깃발(체크포인트), 떨어지면 마지막 깃발로 ----------
function updatePit(dt) {
  const C = D?.pit; if (!C) return;
  const { x, z } = lp(); const y = player.position.y;
  const hits = C.update(elapsed, dt, { px: x, pz: z, py: y, plat: P.plat });
  for (const h of hits) {
    if (save.hp <= 0 || fading) break;
    P.hurtCd = 0; hurt(Math.max(2, Math.round(5 * monDmgScale(D.T.lv) * h.dmg)), new THREE.Vector3(h.fx + DUNGEON_X, y, h.fz));
    if (h.kind === 'spin') { P.vy = 7; P.vx *= 0.3; P.vz *= 0.3; }
    burst(player.position.clone().add(new THREE.Vector3(0, 1, 0)), h.kind === 'fire' ? '#ff8a2a' : '#ffffff', 10, 5);
  }
  if (P.onGround && y > -0.6) {
    let cp = P.plat?.cp ? P.plat : null;
    if (!P.plat && y > -0.1) cp = z > 0 ? C.entry : C.exit;
    if (cp && cp !== run.pitCp) {
      if (cp.cp) { floatText(above(), '🚩', '#bfffd0'); sfx.coin(); }
      if (cp === C.exit && !C.crossed && run.pitCp !== C.exit) { // 처음 건넜다
        C.crossed = true; sfx.quest();
        const prize = 4 + run.floor * 3 + Math.round(C.d * 24); // v5.17: 어려운 낭떠러지일수록 상금이 크다
        addCoins(prize, above()); gainStat('agi', 6 + Math.round(C.d * 12));
        floatText(above().add(new THREE.Vector3(0, 0.8, 0)), '🏃 돌파!', '#bfffd0');
      }
      run.pitCp = cp;
    }
  }
  if (y < -7 && !fading && save.hp > 0) { // 떨어졌다: 마지막 깃발로
    const c = run.pitCp ?? C.entry;
    player.position.set(c.x + DUNGEON_X, (c.top ?? 0) + 0.05, c.z);
    P.vy = 0; P.vx = 0; P.vz = 0; P.dashT = 0; P.lunge = null; P.plunge = false; P.onGround = true; P.plat = null;
    P.hurtCd = 0; hurt(Math.max(3, Math.round(maxHp() * (0.06 + 0.08 * C.d)))); // v5.17: 쉬운 던전은 덜 아프고(6%) 어려운 던전은 더 아프다(14%)
    burst(player.position.clone().add(new THREE.Vector3(0, 1, 0)), '#bfe3ff', 14, 4);
    sfx.fail();
  }
}
function plungeLand() {
  P.plunge = false;
  const u = player.userData; u.land = 1.4;
  ringFx(player.position.clone(), '#ffe68a', 3.6); burst(player.position.clone().add(new THREE.Vector3(0, 0.2, 0)), '#d8c9a8', 18, 6);
  shake = Math.max(shake, 0.35);
  if (P.area !== 'dungeon') return;
  coach.did('plunge');
  if (!strike({ range: 3.4, mult: 1.7, kb: 11, stop: 0.11, shake: 0.45, launch: 7, fov: 3, sound: 'heavy' })) sfx.land();
  else if (run.train) drill.event('plunge');
}
// 꾹 누르면 모으고, 놓으면 한 바퀴 크게 벤다
const chargeRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 48), new THREE.MeshBasicMaterial({ color: '#ffe68a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
chargeRing.rotation.x = -Math.PI / 2; chargeRing.renderOrder = 5; scene.add(chargeRing);
function startHold(id = 'key') { P.holding = true; P.holdT = 0; P.holdId = id; }
function cancelHold() { P.holding = false; P.holdId = null; P.charge = 0; P.chargeFull = false; }
function releaseHold() {
  const c = P.charge ?? 0;
  cancelHold();
  if (c < 0.35 || P.area !== 'dungeon' || !canAct() || P.ride) return;
  coach.did('hold');
  const col = SWORD_FX[save.tools.sword]; const u = player.userData;
  P.attackCd = 0.45; P.combo = 0; P.spinT = 0.38; u.swing = 1; u.swingKind = 1; u.swingSpd = 3;
  slashFx(col, false, true); ringFx(player.position.clone(), c >= 1 ? '#ffb347' : '#ffe68a', 3 + c * 2.2);
  burst(player.position.clone().add(new THREE.Vector3(0, 0.6, 0)), '#ffb347', 8 + Math.round(c * 8), 7);
  const hit = strike({ range: 3 + c * 1.8, mult: 1.2 + c * 1.5, kb: 10 + c * 8, stop: 0.08 + c * 0.1, shake: 0.3 + c * 0.3, launch: c >= 1 ? 8 : 4, fov: c >= 1 ? 6 : 3, sound: 'heavy' });
  if (!hit) { sfx.spin(); shake = Math.max(shake, 0.15); }
  if (hit && run.train) { if (c >= 1) drill.event('chargeFull'); if (hit >= 3) drill.event('charge3'); }
  else if (hit) questEvent('move', 'charge');
}
function updateCharge(dt) {
  if (P.holding) {
    P.holdT += dt;
    const was = P.charge ?? 0;
    P.charge = P.area === 'dungeon' && canAct() && !P.ride ? Math.min(1, Math.max(0, (P.holdT - 0.3) / 0.55)) : 0;
    if (P.charge >= 1 && was < 1) { sfx.chargeFull(); burst(player.position.clone().add(new THREE.Vector3(0, 1.2, 0)), '#ffffff', 12, 4); }
    else if (P.charge > 0 && Math.floor(P.charge * 4) > Math.floor(was * 4)) sfx.chargeTick(P.charge);
  }
  const c = P.charge ?? 0;
  chargeRing.visible = c > 0;
  if (c > 0) {
    chargeRing.position.copy(player.position).setY(player.position.y + 0.08);
    const full = c >= 1;
    chargeRing.scale.setScalar(full ? 1.7 + Math.sin(elapsed * 30) * 0.08 : 0.5 + c * 1.1);
    chargeRing.material.color.set(full ? '#ffffff' : c > 0.6 ? '#ffb347' : '#ffe68a');
    chargeRing.material.opacity = 0.2 + c * 0.35;
    const u = player.userData; u.chargePose = c; unsheathe();
  } else player.userData.chargePose = 0;
}
// 파쿠르 중에는 기술(구르기와 끼운 기술 전부)을 끈다. 발판에서 실수로 굴러 떨어지지 않게.
// 다른 발판 코스(던전 낭떠러지·섬)도 여기에 조건을 더하면 된다.
function skillsOff() { // 파쿠르 놀이터·섬 발판·던전 낭떠러지 발판 위 (싸우는 넓은 섬 발판은 빼고), 발판에서 막 뛰어오른 동안
  if (pk.on) return true;
  if (P.plat) return !(P.plat.hw >= 3);
  return !P.onGround && elapsed - (P.platAt ?? -9) < 1.2;
}
function useSkill(id) {
  if (P.ride) return;
  if (skillsOff()) { if (elapsed - (useSkill.t ?? -9) > 2) { useSkill.t = elapsed; toast('🏃 파쿠르 중에는 기술을 쉬어요'); } return; }
  const S = SKILLS[id];
  if (!canAct() || ghost) return;
  const trial = run.train && P.area === 'dungeon' && drill.allows(id); // 훈련장에서는 배우기 전에도 체험
  if (id !== 'dash' && !save.skills.includes(id) && !trial) { toast(`🔒 ${S.icon} ${learnAt(id)}에서 배워요`); return; }
  if (P.cd[id] > 0) return;
  { const why = skills.blocked(id); if (why) { if (elapsed - (useSkill.w ?? -9) > 1.5) { useSkill.w = elapsed; toast(why); } return; } }
  const en = run.train && P.area === 'dungeon' ? 0 : S.en; // 훈련장에서는 기력이 들지 않는다
  if (save.energy < en) { toast('⚡ 부족'); return; }
  P.cd[id] = S.cd * (run.train ? drill.cdMul(id) : 1); save.energy -= en;
  P.work = null;
  if (skills.cast(id)) return; // v5.27 새 기술 12가지는 js/skills.js에
  if (id !== 'dash') unsheathe();
  if (id === 'dash') {
    // 누르고 있는 방향으로 구른다 (안 누르면 보는 방향). 처음엔 빠르고 끝에서 자연스럽게 걸음으로 이어진다
    const dir = P.inDir && elapsed - P.inDir.t < 0.12 ? P.inDir : { x: Math.sin(P.facing), z: Math.cos(P.facing) };
    P.dashT = DASH_T; P.dashX = dir.x; P.dashZ = dir.z;
    coach.did('roll');
    if (!camLock) { P.facing = Math.atan2(dir.x, dir.z); player.rotation.y = P.facing; }
    P.hurtCd = Math.max(P.hurtCd, 0.4);
    if (P.area === 'dungeon' && D && perfectDodge()) {
      // 아슬아슬 회피: 시간은 그대로 두고, 잔상과 작은 반짝임만. 다음 한 방은 치명타
      P.counter = 2.5; P.hurtCd = Math.max(P.hurtCd, 0.7); P.cd.dash = 0.15;
      afterImage(); counterFx(true); sfx.dodge();
      moveEvent('dodge');
    }
    sfx.dash();
    burst(player.position.clone().add(new THREE.Vector3(0, 0.3, 0)), '#e8e0d0', 8, 3);
  } else if (id === 'spin') {
    P.spinT = 0.4; player.userData.swing = 1;
    sfx.spin();
    slashFx(SWORD_FX[save.tools.sword], false, true);
    ringFx(player.position.clone(), '#ffe68a', 4.5);
    let hitAny = 0;
    if (P.area === 'dungeon') for (const m of [...monsters]) {
      const to = new THREE.Vector3(m.position.x + DUNGEON_X - player.position.x, 0, m.position.z - player.position.z);
      const d = to.length();
      if (d > 4.4 + m.userData.radius * 0.6) continue;
      const { dmg, crit } = rollDamage(1.6);
      damageMonster(m, dmg, d > 0.01 ? to.normalize() : null, crit, 13);
      hitAny += 1;
    }
    if (hitAny) { sfx.hit(); shake = 0.3; hitStop = 0.09; }
    if (run.train && hitAny >= 3) drill.event('spin3');
  } else if (id === 'bolt') {
    const t = P.area === 'dungeon' ? nearestMonster(18) : null;
    if (t) P.facing = Math.atan2(t.position.x + DUNGEON_X - player.position.x, t.position.z - player.position.z);
    const { dmg, crit } = rollDamage(1.0 + 0.15 * stat('int'));
    const p = lp();
    fireShot(p.x + Math.sin(P.facing) * 0.8, player.position.y + 1.4, p.z + Math.cos(P.facing) * 0.8, Math.sin(P.facing), Math.cos(P.facing), { speed: 22, dmg, color: '#fff38a', friendly: true, life: 1.1, crit });
    player.userData.swing = 1;
    sfx.magic();
  }
}

// 칼: 평소엔 등에 차고 있다가 공격하면 뽑는다. 던전에서는 계속 들고 있고, 나무·돌을 캘 때는 도끼로 바꿔 든다
function unsheathe() { P.drawT = 3.5; if (!P.work && drawSword(player, true)) { sfx.draw(); sparkFx(player.position.clone().add(new THREE.Vector3(0, 1.6, 0)).addScaledVector(new THREE.Vector3(Math.sin(P.facing), 0, Math.cos(P.facing)), 0.3), '#ffffff'); } }
function updateSwordCarry(dt) {
  P.drawT = Math.max(0, (P.drawT ?? 0) - dt);
  const u = player.userData;
  const work = Boolean(P.work) && !P.ride;
  u.tool.visible = work;
  const want = !work && !P.ride && (P.drawT > 0 || (P.area === 'dungeon' && !run.autoExit));
  if (drawSword(player, want) && !want) sfx.sheathe();
  if (u.sword?.userData.ring) u.sword.userData.ring.rotation.z += dt * 2;
}
// 아슬아슬 회피 잔상: 내 모습이 반투명하게 남았다가 사라진다
const ghostMat = new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
function afterImage() {
  const g = player.clone(true);
  g.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } if (o.isSprite) o.visible = false; });
  const mt = ghostMat.clone(); g.traverse((o) => { if (o.isMesh) o.material = mt; });
  scene.add(g);
  fx.push({ obj: g, life: 0.35, max: 0.35, ghost: mt });
}
// 반격 준비: 발밑에 옅은 하늘색 고리가 남아 있는 동안 다음 공격이 치명타
const counterRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 40), new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
counterRing.rotation.x = -Math.PI / 2; scene.add(counterRing);
function counterFx(on) { counterRing.visible = on; if (on) burst(player.position.clone().add(new THREE.Vector3(0, 1, 0)), '#cff6ff', 6, 2.5); }
function updateCounterRing() {
  counterRing.visible = P.counter > 0;
  if (!counterRing.visible) return;
  counterRing.position.copy(player.position).setY(player.position.y + 0.06);
  counterRing.material.opacity = Math.min(0.55, P.counter) * (0.75 + Math.sin(elapsed * 10) * 0.25);
}
// 공격이 닿기 직전(0.3초 안)에 구르면 아슬아슬 회피: 시간이 잠깐 느려지고 다음 공격은 무조건 치명타
function perfectDodge() {
  const p = lp();
  if (tele.aboutToHit(p.x, p.z, player.position.y)) return true;
  for (const s of shots) {
    if (s.friendly || s.area !== 'dungeon') continue;
    const rx = p.x - s.mesh.position.x; const rz = p.z - s.mesh.position.z;
    if (Math.hypot(rx, rz) < 2.6 && rx * s.vx + rz * s.vz > 0) return true;
  }
  return monsters.some((m) => m.userData.state === 'dash' && !m.userData.hitP && Math.hypot(p.x - m.position.x, p.z - m.position.z) < m.userData.radius + 2.5);
}

// ================= 던전 드나들기 =================
const oreGeo = new THREE.OctahedronGeometry(0.34, 0);
let oreMat = null;
function makeOre() {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(oreGeo, oreMat);
    const s = 0.8 + Math.random() * 0.7;
    c.scale.set(s, s * 2.3, s); c.position.set((Math.random() - 0.5) * 0.8, 0.55, (Math.random() - 0.5) * 0.8);
    c.rotation.z = (Math.random() - 0.5) * 0.6; c.rotation.x = (Math.random() - 0.5) * 0.4;
    c.castShadow = true;
    g.add(c);
  }
  return g;
}
function clearDungeon() {
  for (const m of monsters) removeMonsterMesh(m);
  monsters.length = 0;
  for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i].area === 'dungeon') { dungeon.remove(nodes[i].mesh); nodes.splice(i, 1); }
  for (const s of shots) s.parent.remove(s.mesh);
  shots.length = 0;
  tele.clear();
  skills.clear();
  if (D) {
    for (const h of D.hazards) if (h.temp) { dungeon.remove(h.mesh); h.mesh.geometry.dispose(); h.mesh.material.dispose(); }
    dungeon.remove(D.root); disposeTree(D.root);
  }
  if (oreMat) { oreMat.dispose(); oreMat = null; }
  D = null; colliders.dungeon = [];
  $('bossBar').classList.add('hidden');
}
// 던전 어디서든 나가기: 위쪽 던전 표시(↩)를 두 번 누르거나 X를 두 번 (낭떠러지 건너편에 갇히지 않게)
let leaveAsk = -99;
function askLeaveDungeon() {
  if (P.area !== 'dungeon' || !D || fading || save.hp <= 0) return;
  if (elapsed - leaveAsk < 4) { leaveAsk = -99; leaveDungeon(); return; }
  leaveAsk = elapsed; sfx.door();
  updateDunHud(); setTimeout(updateDunHud, 4100);
}
$('dunHud').addEventListener('click', askLeaveDungeon);
function updateDunHud() {
  if (!D) return;
  const T = D.T;
  let t;
  if (run.train) t = drill.title();
  else if (run.arena) t = run.arena.done ? '🥋 승리! 🌀' : `🥋 ${Math.max(1, run.arena.wave)}/${run.arena.total}`;
  else if (D.bossAt) t = `${T.emoji} ${run.floor}F · ${save.dun[run.id]?.cleared && !monsters.some((m) => m.userData.boss) ? '🏆' : '👑'}`;
  else t = `${T.emoji} ${run.floor}F · ${D.stairs?.open ? '⬇ 열림' : `💀 ${run.kills}/${D.needKills}`}`;
  setText('dunHud', elapsed - leaveAsk < 4 ? (isTouch ? '↩ 한 번 더 누르면 밖으로 나가요' : '↩ X를 한 번 더 누르면 밖으로 나가요') : `${t} · ↩`);
  setText('mapLabel', run.train ? TRAINS[run.train].name : `${T.name}${run.arena ? '' : ` ${run.floor}층`}`);
}
// ---------- 스킬 훈련장 (도장 수련장 방을 기술별로 꾸민다) ----------
const drill = createTraining({
  root: () => D.root, tele, monsters,
  addDummy: (mesh, x, z, hp) => spawnMonster('dummy', x, z, { mesh, hp, tier: 1 }),
  removeDummy: (m) => { const i = monsters.indexOf(m); if (i >= 0) monsters.splice(i, 1); removeMonsterMesh(m); },
  fireShot: (x, y, z, dx, dz, o) => fireShot(x, y, z, dx, dz, o),
  hit: (x, z) => hurt(1, new THREE.Vector3(x + DUNGEON_X, 0, z)),
  local: () => lp(), py: () => player.position.y,
  float: (x, y, z, text, color, size) => floatText(new THREE.Vector3(x + DUNGEON_X, player.position.y + y, z), text, color, size),
  banner, sfx,
  onDone: (id, stars, time) => {
    const T = TRAINS[id];
    save.train ??= {};
    const rec = save.train[id] ?? { stars: 0, clears: 0 };
    const first = !rec.clears;
    rec.clears += 1; rec.stars = Math.max(rec.stars, stars);
    save.train[id] = rec;
    const prize = first ? 40 : 10;
    addCoins(prize, above());
    gainStat(T.stat, first ? 24 : 8);
    sfx.quest();
    banner(`🏅 ${T.name} 완료! ${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}`, `${Math.round(time)}초 · ✨+${prize} · 잠시 후 밖으로`);
    run.autoExit = 3.5;
    updateDunHud(); persist();
  },
});
function enterTraining(id) {
  togglePanel('placePanel', false);
  fadeTo(() => { enterDungeon('arena', 1, { train: id }); });
}
function enterDungeon(id, floor = 1, opts = {}) {
  clearDungeon();
  drill.end();
  const T = DUNGEONS[id];
  run.id = id; run.floor = floor; run.kills = 0; run.autoExit = 0;
  run.train = opts.train ?? null;
  updateSkillBar(); // 훈련장에서는 그 훈련의 기술이 칸에 잠깐 놓인다
  run.arena = id === 'arena' && !run.train ? { wave: 0, total: 3, timer: 2.2, done: false } : null;
  D = buildDungeon(dungeon, id, floor, { avoidShape: run.pitShape }); // 층마다 낭떠러지 길 모양이 바뀐다
  run.pitShape = D.pit?.shape ?? run.pitShape; run.pitCp = D.pit?.entry ?? null;
  colliders.dungeon = D.colliders;
  D.camCols = D.colliders.filter((c) => c.hw !== undefined && c.h > 2.5 && !c.fence); // 벽은 카메라를 바짝 당기고
  D.camRocks = D.colliders.filter((c) => c.hw === undefined && !c.ref && c.h > 3); // 큰 바위·기둥은 조금만 당긴다
  if (T.node) {
    oreMat = new THREE.MeshStandardMaterial({ color: T.node.color, emissive: T.node.em, emissiveIntensity: 1.2, roughness: 0.15, flatShading: true });
    for (const [x, z] of D.nodeSpots) addNode('ore', 'dungeon', x, z, makeOre(), 0.8, T.node.item);
  }
  const sz = D.start.z - (D.layout === 'maze' ? 5.5 : D.layout === 'arena' ? 7 : 8);
  // v5.32 처음 들어온 이끼 동굴 1층은 짧게: 입구 쪽(낭떠러지를 건너기 전)에 슬라임 3마리만. 전투 기술을 하나씩 해 보는 자리
  if (id === 'moss' && floor === 1 && !run.train && !save.dun.moss && !save.tips.includes('atk')) {
    let edge = 0; while (D.pit?.inPit(0, edge) && edge < 20) edge += 0.5; // 낭떠러지 끝 (동굴 모양은 들어올 때마다 다르다)
    const clear = (x, z) => !D.colliders.some((c) => (c.hw !== undefined ? Math.abs(x - c.x) < c.hw + 1.6 && Math.abs(z - c.z) < c.hd + 1.6 : Math.hypot(x - c.x, z - c.z) < c.r + 1.6)) && !D.nodeSpots.some(([nx, nz]) => Math.hypot(x - nx, z - nz) < 2.4);
    const spots = [[-7, edge + 4], [7, edge + 4], [-15, edge + 7], [15, edge + 7], [-11, sz + 3], [11, sz + 3], [-19, sz], [19, sz], [0, edge + 3]].filter(([x, z]) => clear(D.start.x + x, z)).slice(0, 3).map(([x, z]) => ({ spec: 'slime', x: D.start.x + x, z }));
    const rest = D.plan.filter((s) => !s.pit && !s.boss).sort((a, b2) => Math.hypot(a.x - D.start.x, a.z - sz) - Math.hypot(b2.x - D.start.x, b2.z - sz)); // 자리가 모자라면 원래 자리 가운데 가까운 곳
    D.plan = [...spots, ...rest.map((s) => ({ ...s, spec: 'slime' }))].slice(0, 3);
    D.needKills = D.plan.length;
    run.firstFight = true;
  } else run.firstFight = false;
  for (const s of D.plan) spawnMonster(s.spec, s.x, s.z);
  teleport('dungeon', D.start.x, sz, Math.PI);
  torch.color.set(T.light);
  dunBg.set(T.fog);
  if (run.train) { drill.start(run.train); updateDunHud(); persist(); return; }
  if (id !== 'arena') {
    save.dun[id] ??= { best: 0, cleared: false };
    if (floor > save.dun[id].best) save.dun[id].best = floor;
    banner(`${T.emoji} ${T.name} ${floor}층`, D.bossAt ? '👑 보스' : floor === 1 ? T.intro : '');
  } else banner(`${T.emoji} ${T.name}`, T.intro);
  updateDunHud();
  questEvent('enter', id);
  persist();
}
function leaveDungeon() {
  const id = run.id;
  run.autoExit = 0;
  fadeTo(() => {
    clearDungeon();
    drill.end();
    if (id !== 'arena' && !run.train) joinDue = true; // 첫 던전을 끝냈다 → 로그인 없이 하는 사람에게 가입을 한 번 권한다
    run.id = null; run.arena = null; run.train = null;
    updateSkillBar();
    if (id === 'arena') teleport('city', PLACES.dojo.x, PLACES.dojo.z, PLACES.dojo.yaw);
    else { const g = GATE_SPOT[id] ?? GATE_SPOT.moss; teleport('city', g.x, g.z, g.rot); if (g.y) { player.position.y = g.y + 0.05; P.onGround = true; } }
    persist();
  });
}
function updateArena(dt) {
  const A = run.arena;
  if (!A || A.done || monsters.length) return;
  A.timer -= dt;
  if (A.timer > 0) return;
  if (A.wave >= A.total) {
    A.done = true;
    const prize = 24 + save.level * 4;
    addCoins(prize, above());
    sfx.quest();
    banner('🥋 대련 승리!', `✨+${prize} · 잠시 후 밖으로`);
    run.autoExit = 3.5;
    gainStat('str', 14); gainStat('agi', 10, true);
    updateDunHud(); persist();
    return;
  }
  A.wave += 1; A.timer = 2.2;
  const tier = 0.7 + save.level * 0.13; const lv = 1 + (save.level - 1) * 0.6; // 대련 상대는 내 레벨을 따라온다
  const pool = D.T.mobs.map((mm) => mm[0]);
  for (let i = 0; i < 2 + A.wave; i++) {
    const a = Math.random() * Math.PI * 2; const d = 9 + Math.random() * 4;
    spawnMonster(pick(pool), Math.cos(a) * d, Math.sin(a) * d, { tier, lv, aggro: true });
  }
  banner(`🥋 ${A.wave}/${A.total}`, A.wave === A.total ? '마지막!' : '');
  updateDunHud();
}

const RED = new THREE.Color('#ff2020');
const WHITE = new THREE.Color('#ffffff');

// ---------- 적의 공격: 바닥 예고가 다 차오르면 터진다. 예고 밖으로 피하거나 구르면 안 맞는다. ----------
const angTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
const at = (m) => new THREE.Vector3(m.position.x + DUNGEON_X, 0, m.position.z);
function hitBy(u, m, mult = 1, from = null) { hurt(Math.max(1, Math.round(u.dmg * mult)), from ?? at(m)); }
function endAtk(m, rec, cd) { const u = m.userData; u.state = 'recover'; u.timer = rec; u.air = 0; u.cdT = cd ?? (u.boss ? (0.5 + Math.random() * 0.6) * u.tf : 0.9 + Math.random() * 1.3); if (rec >= 1.3) floatText(at(m).add(new THREE.Vector3(0, u.barY * u.sc + 0.6, 0)), '💫', '#ffe68a'); }
function hopTo(m, tx, tz, peak) { // 예고가 차오르는 마지막 순간에 목표 지점으로 뛰어든다
  const u = m.userData; const sx = m.position.x; const sz = m.position.z;
  return (k) => { if (k < 0.55) { m.scale.y = u.sc * (1 - k * 0.3); return; } const q = (k - 0.55) / 0.45; m.scale.y = u.sc; m.position.x = sx + (tx - sx) * q; m.position.z = sz + (tz - sz) * q; u.air = Math.sin(q * Math.PI) * peak; };
}
function aimNear(m, maxD) { // 플레이어 쪽, 하지만 너무 멀지 않게
  const p = lp(); const dx = p.x - m.position.x; const dz = p.z - m.position.z; const d = Math.hypot(dx, dz) || 1;
  const k = Math.min(1, maxD / d);
  return clampDungeon(m.position.x + dx * k, m.position.z + dz * k, 1.5);
}
const ATK = {
  melee(m, u) { // 한 번 할퀴기
    const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
    tele.add({ owner: m, shape: 'cone', x: m.position.x, z: m.position.z, ang, r: u.radius + 1.9, half: 0.7, dur: 0.62 * u.tf, fire: (hit) => { if (hit) hitBy(u, m); u.kb.set(Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(5); endAtk(m, 0.8); } });
  },
  combo(m, u) { // 두 번 연속 할퀴기: 첫 번째를 피해도 두 번째가 따라온다
    const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
    const r = u.radius + (u.boss ? 3.2 : 1.9);
    tele.add({ owner: m, shape: 'cone', x: m.position.x, z: m.position.z, ang, r, half: 0.65, dur: 0.6 * u.tf, fire: (hit) => {
      if (hit) hitBy(u, m, 0.7);
      const q = lp(); const a2 = angTo(m.position.x, m.position.z, q.x, q.z); u.face = a2;
      tele.add({ owner: m, shape: 'cone', x: m.position.x, z: m.position.z, ang: a2, r: r + 0.6, half: 0.8, dur: 0.4 * u.tf, fire: (h2) => { if (h2) hitBy(u, m, 0.8); endAtk(m, 1.0); } });
    } });
  },
  hop(m, u) { // 슬라임: 플레이어 자리로 뛰어올라 내려찍기
    const [tx, tz] = aimNear(m, 5.5);
    tele.add({ owner: m, shape: 'circle', x: tx, z: tz, r: 1.7 + u.radius * 0.3, dur: 0.95 * u.tf, onTick: hopTo(m, tx, tz, 2.2), fire: (hit) => { if (hit) hitBy(u, m); burst(at(m), MON_COLOR[u.kind], 8, 4); endAtk(m, 0.9); } });
  },
  swoop(m, u) { // 박쥐: 줄 따라 급강하
    const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
    const len = Math.min(12, Math.hypot(p.x - m.position.x, p.z - m.position.z) + 3.5);
    tele.add({ owner: m, shape: 'line', x: m.position.x, z: m.position.z, ang, len, w: 1.3, dur: 0.7 * u.tf, fire: () => { Object.assign(u, { state: 'dash', dvx: Math.sin(ang), dvz: Math.cos(ang), dashSpd: 15, timer: len / 15, hitP: false }); } });
  },
  charge(m, u) { // 딱정벌레·여왕: 일직선 돌진. 벽에 박으면 한동안 어질어질
    const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
    const len = u.boss ? 18 : 11;
    tele.add({ owner: m, shape: 'line', x: m.position.x, z: m.position.z, ang, len, w: u.boss ? 3 : 1.8, dur: (u.boss ? 1.0 : 0.85) * u.tf, fire: () => { Object.assign(u, { state: 'dash', dvx: Math.sin(ang), dvz: Math.cos(ang), dashSpd: u.boss ? 17 : 15, timer: len / (u.boss ? 17 : 15), hitP: false, wallStun: true }); } });
  },
  spore(m, u) { // 버섯: 주위에 포자 폭발 + 잠깐 독 웅덩이
    tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: 3.3, dur: 1.15 * u.tf, fire: (hit) => { if (hit) hitBy(u, m); burst(at(m).setY(1), '#8aff5a', 16, 5); addTempHazard(m.position.x, m.position.z, 2.4, 'poison', 3); endAtk(m, 1.1); } });
  },
  beam(m, u) { // 도깨비불: 조준선 → 빠른 빛 한 발 (옆으로 비키면 피함)
    const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
    tele.add({ owner: m, shape: 'line', x: m.position.x, z: m.position.z, ang, len: 15, w: 0.9, dur: 0.75 * u.tf, fire: () => { shoot(m, u, ang, 19); endAtk(m, 0.5); } });
  },
  fan(m, u) { // 부채꼴 세 줄 (보스는 다섯 줄)
    const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
    const spread = u.boss ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.35, 0, 0.35];
    spread.forEach((o, i) => tele.add({ owner: m, shape: 'line', x: m.position.x, z: m.position.z, ang: ang + o, len: 16, w: 0.8, dur: 0.85 * u.tf, fire: () => { shoot(m, u, ang + o, 15); if (i === spread.length - 1) endAtk(m, 0.7); } }));
  },
  slam(m, u) { // 내려찍기: 넓은 원. 점프하거나 밖으로 피하기
    tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: u.radius + 3.6, dur: 1.1 * u.tf, ground: true, fire: (hit) => {
      if (hit) hitBy(u, m, 1.2); ringFx(at(m), u.lava ? '#ff7a2a' : '#ffb347', u.radius + 3.6); shake = 0.45; sfx.hit();
      if (u.lava) addTempHazard(m.position.x, m.position.z, 3, 'lava', 4);
      endAtk(m, 1.4);
    } });
  },
  sweep(m, u) { // 크게 휘두르기: 뒤쪽은 안전
    const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
    tele.add({ owner: m, shape: 'cone', x: m.position.x, z: m.position.z, ang, r: u.radius + 4.2, half: 1.15, dur: 0.85 * u.tf, fire: (hit) => { if (hit) hitBy(u, m); shake = 0.25; sfx.swing(); endAtk(m, 0.9); } });
  },
  leap(m, u) { // 높이 뛰어 플레이어 자리에 착지
    const [tx, tz] = aimNear(m, 15);
    tele.add({ owner: m, shape: 'circle', x: tx, z: tz, r: u.radius + 2.2, dur: 1.25 * u.tf, onTick: hopTo(m, tx, tz, 5), fire: (hit) => { if (hit) hitBy(u, m, 1.3); ringFx(at(m), '#ffb347', u.radius + 2.2); shake = 0.5; sfx.hit(); if (u.lava) addTempHazard(tx, tz, 2.6, 'lava', 4); endAtk(m, 1.5); } });
  },
  quake(m, u) { // 땅을 따라 세 번 터지는 충격
    const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
    for (let i = 0; i < 4; i++) {
      const [x, z] = clampDungeon(m.position.x + Math.sin(ang) * (3 + i * 3.4), m.position.z + Math.cos(ang) * (3 + i * 3.4), 1);
      tele.add({ owner: m, shape: 'circle', x, z, r: 2.4, delay: i * 0.3 * u.tf, dur: 0.75 * u.tf, ground: true, fire: (hit) => { if (hit) hitBy(u, m, 0.9, new THREE.Vector3(x + DUNGEON_X, 0, z)); ringFx(new THREE.Vector3(x + DUNGEON_X, 0, z), u.lava ? '#ff7a2a' : '#ffb347', 2.4); shake = 0.2; if (i === 3) endAtk(m, 1.2); } });
    }
  },
  rain(m, u) { // 하늘에서 떨어지는 것들: 하나는 내 자리, 나머지는 주변
    const p = lp(); const n = 4 + u.phase;
    const col = u.lava ? '#ff7a2a' : u.spec === 'spider:queen' ? '#bfeaff' : u.kind === 'wisp' ? '#ffd27a' : u.kind === 'slime' ? '#8aff5a' : '#c9b48a';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2; const r = i === 0 ? 0 : 2.5 + Math.random() * 4;
      const [x, z] = clampDungeon(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 1.5);
      tele.add({ owner: m, shape: 'circle', x, z, r: 1.8, delay: i * 0.18, dur: 0.95 * u.tf, fire: (hit) => { const c = new THREE.Vector3(x + DUNGEON_X, 0.3, z); if (hit) hitBy(u, m, 0.8, c); burst(c, col, 10, 5); if (u.lava && i % 2) addTempHazard(x, z, 1.6, 'lava', 3); if (i === n - 1) endAtk(m, 1.0); } });
    }
    floatText(at(m).add(new THREE.Vector3(0, u.barY * u.sc + 0.6, 0)), '⬇⬇⬇', col);
  },
  wave(m, u) { // 퍼지는 충격파: 점프로 넘거나 구르기
    const n = u.phase >= 3 ? 2 : 1;
    tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: u.radius + 1.5, dur: 0.9 * u.tf, ground: true, fire: (hit) => {
      if (hit) hitBy(u, m);
      for (let i = 0; i < n; i++) tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: 0.6, delay: i * 0.75, dur: 0.05, fire: () => { tele.wave(m.position.x, m.position.z, { speed: 9, maxR: D.circle ? D.circle * 2 : 30, color: u.lava ? '#ff7a2a' : '#ffd27a', onHit: () => hitBy(u, m, 0.9) }); shake = 0.3; sfx.hit(); } });
      endAtk(m, 0.6 + n * 0.75);
    } });
    floatText(at(m).add(new THREE.Vector3(0, u.barY * u.sc + 0.6, 0)), '⤴ 점프!', '#ffd27a');
  },
  burst(m, u) { // 사방으로 빛 열두 발
    tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: 2.2, dur: 0.75 * u.tf, fire: (hit) => {
      if (hit) hitBy(u, m, 0.6);
      const off = Math.random(); for (let i = 0; i < 12; i++) shoot(m, u, (i / 12) * Math.PI * 2 + off, 7.5, 3.4);
      ringFx(at(m), '#ffd27a', 5); shake = 0.2; endAtk(m, 0.9);
    } });
  },
  spiral(m, u) { // 빙글빙글 도는 빛줄기 (틈으로 빠져나가기)
    tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: 2.2, dur: 0.6 * u.tf, fire: () => { u.spiral = { t: 2.4, cd: 0, a: Math.random() * 6 }; u.state = 'cast'; u.timer = 2.6; } });
  },
  blink(m, u) { // 사라졌다가 내 옆에 나타나 폭발
    const p = lp(); const a = Math.random() * Math.PI * 2;
    burst(at(m).setY(1.5), '#c9a0ff', 16, 6);
    const [x, z] = clampDungeon(p.x + Math.cos(a) * 6, p.z + Math.sin(a) * 6, 2);
    m.position.x = x; m.position.z = z;
    burst(at(m).setY(1.5), '#c9a0ff', 16, 6);
    ATK.burst(m, u);
  },
};
function shoot(m, u, ang, speed, life = 2.6) {
  const color = u.spec === 'wisp:ice' || u.spec === 'spider:queen' ? '#7fd8ff' : u.boss ? '#ffd27a' : MON_COLOR.wisp;
  fireShot(m.position.x, 1.2, m.position.z, Math.sin(ang), Math.cos(ang), { speed, dmg: Math.max(1, Math.round(u.dmg * (u.boss ? 0.7 : 1))), color, life });
  sfx.shoot();
}
// 보스는 체력이 줄 때마다 새 기술이 늘고 빨라진다 (3단계)
const BOSS_PAT = {
  golem: [['slam', 'sweep', 'leap'], ['slam', 'sweep', 'leap', 'quake', 'rain'], ['quake', 'rain', 'wave', 'leap', 'sweep']],
  'slime:king': [['leap', 'slam'], ['leap', 'rain', 'slam', 'leap'], ['leap', 'wave', 'rain', 'leap']],
  'spider:queen': [['combo', 'fan', 'sweep'], ['combo', 'charge', 'rain', 'fan'], ['charge', 'rain', 'wave', 'combo']],
  'wisp:keeper': [['fan', 'burst'], ['fan', 'spiral', 'rain', 'burst'], ['spiral', 'blink', 'rain', 'wave', 'fan']],
  // 섬 던전 보스
  'shroom:king': [['slam', 'leap', 'rain'], ['slam', 'rain', 'leap', 'wave'], ['quake', 'rain', 'wave', 'spiral', 'leap']],
  'beetle:gold': [['charge', 'sweep', 'slam'], ['charge', 'sweep', 'leap', 'rain'], ['charge', 'quake', 'wave', 'leap', 'sweep']],
  'wisp:boo': [['fan', 'burst'], ['fan', 'blink', 'burst'], ['spiral', 'blink', 'fan', 'rain']],
  'golem:wind': [['slam', 'sweep', 'leap'], ['slam', 'spiral', 'wave', 'leap'], ['quake', 'spiral', 'wave', 'rain', 'sweep']],
  'golem:sky': [['slam', 'spiral', 'leap', 'wave'], ['quake', 'spiral', 'wave', 'rain', 'leap'], ['quake', 'spiral', 'wave', 'rain', 'sweep', 'leap', 'slam']],
  // v5.16 새 던전 보스
  'beetle:stag': [['charge', 'sweep', 'slam'], ['charge', 'sweep', 'leap', 'slam'], ['charge', 'quake', 'leap', 'sweep', 'rain']],
  'slime:captain': [['leap', 'slam', 'rain'], ['leap', 'wave', 'rain', 'slam'], ['leap', 'wave', 'spiral', 'rain', 'quake']],
  'golem:crystal': [['slam', 'sweep', 'fan'], ['slam', 'spiral', 'leap', 'rain'], ['quake', 'spiral', 'wave', 'rain', 'leap', 'sweep']],
  'wisp:aurora': [['fan', 'burst', 'blink'], ['fan', 'spiral', 'rain', 'burst', 'blink'], ['spiral', 'blink', 'rain', 'wave', 'fan', 'burst']],
  'spider:lava': [['combo', 'fan', 'sweep', 'charge'], ['combo', 'charge', 'rain', 'fan', 'slam'], ['charge', 'rain', 'wave', 'combo', 'quake', 'spiral']],
};
const CLOSE = new Set(['slam', 'sweep', 'combo', 'melee', 'spore']);
function bossPick(u, d) {
  const pool = (BOSS_PAT[u.spec] ?? BOSS_PAT[u.kind] ?? BOSS_PAT.golem)[u.phase - 1].filter((p) => p !== u.last && (d < u.radius + 4 || !CLOSE.has(p)));
  return pool.length ? pick(pool) : null;
}
function mobPick(u, d) {
  const k = u.kind;
  if (k === 'slime') return d < 5.5 ? 'hop' : null;
  if (k === 'bat') return d < 8 ? 'swoop' : null;
  if (k === 'spider') return d < u.radius + 1.8 ? 'combo' : null;
  if (k === 'shroom') return d < 3 ? (Math.random() < 0.55 ? 'spore' : 'melee') : null;
  if (k === 'beetle') return d > 3.5 && d < 10 ? 'charge' : d < u.radius + 1.6 ? 'melee' : null;
  if (k === 'wisp') return d < 14 ? (u.shots % 3 === 2 ? 'fan' : 'beam') : null;
  return d < u.radius + 1.6 ? 'melee' : null;
}
const KEEP = { wisp: 7, bat: 5.5, slime: 3.8, beetle: 6 }; // 이 거리쯤에서 맴돈다
function bossPhase(m) {
  const u = m.userData;
  u.phase += 1; u.tf = 1 - 0.14 * (u.phase - 1); u.speed *= 1.15;
  tele.cancel(m); u.spiral = null; u.air = 0;
  u.state = 'roar'; u.timer = 1.4; u.inv = 1.4;
  ringFx(at(m), '#ff5a5a', 9); shake = 0.6; sfx.quest();
  banner(`${'🔥'.repeat(u.phase - 1)} ${u.name}`, u.phase === 2 ? '분노!' : '마지막 힘!');
}

// v5.27 기술로 적을 멈춰 세운다. 보스와, 이미 큰 공격(돌진·시전)을 시작했거나 예고 중인 무거운 적은 멈추지 않고 느려지기만 한다.
// 돌려주는 값: 정말 멈췄으면 true
function stunMonster(m, t, slow = t) {
  const u = m.userData;
  if (u.hp <= 0 || u.dummy || u.falling) return false;
  u.slowT = Math.max(u.slowT ?? 0, slow);
  if (u.boss || u.state === 'dash' || u.state === 'cast' || u.state === 'roar') return false;
  if (u.state === 'tele') {
    if (!(u.kind === 'slime' || u.kind === 'bat' || u.kind === 'wisp')) return false;
    tele.cancel(m); u.air = 0; m.scale.setScalar(u.sc);
  }
  u.timer = u.state === 'stun' ? Math.max(u.timer, t) : t;
  u.state = 'stun'; u.cdT = Math.max(u.cdT, 0.6); u.aggro = true;
  return true;
}
function updateMonsters(dt) {
  const px = player.position.x - DUNGEON_X; const pz = player.position.z;
  const busy = monsters.reduce((n, o) => n + (!o.userData.boss && (o.userData.state === 'tele' || o.userData.state === 'dash') ? 1 : 0), 0);
  const maxBusy = run.floor >= 3 || run.arena ? 3 : 2;
  let tokens = maxBusy - busy;
  let bossM = null;
  for (const m of [...monsters]) {
    const u = m.userData;
    if (u.hp <= 0) continue;
    if (u.falling) { // 낭떠러지로 떨어지는 중
      u.fallV += 40 * dt; m.position.y -= u.fallV * dt; m.rotation.x += dt * 5;
      if (m.position.y < -9) killMonster(m);
      continue;
    }
    if (u.boss) bossM = m;
    const dx = px - m.position.x; const dz = pz - m.position.z; const d = Math.hypot(dx, dz) || 0.001;
    let mvx = 0; let mvz = 0; let spd = u.speed;
    u.timer -= dt; u.cdT = Math.max(0, u.cdT - dt); u.inv = Math.max(0, (u.inv ?? 0) - dt);
    const ox0 = m.position.x; const oz0 = m.position.z;
    if (u.dummy) { [mvx, mvz, spd] = u.dummy(m, dt, dx, dz, d); } // 훈련장 허수아비·과녁
    else if (u.state === 'stun' || u.state === 'recover') { if (u.timer <= 0) u.state = 'chase'; }
    else if (u.state === 'roar') { m.scale.setScalar(u.sc * (1 + Math.sin(elapsed * 30) * 0.04)); if (u.timer <= 0) { m.scale.setScalar(u.sc); u.state = 'chase'; u.cdT = 0.3; } }
    else if (u.state === 'tele') { if (u.timer <= 0) u.state = 'chase'; } // 예고가 끝나면 콜백이 상태를 바꾼다 (안전장치)
    else if (u.state === 'cast') {
      const S = u.spiral;
      if (S) { S.t -= dt; S.cd -= dt; if (S.cd <= 0) { S.cd = 0.13; S.a += 0.42; for (const o of [0, Math.PI]) shoot(m, u, S.a + o, 7, 3.6); } if (S.t <= 0) { u.spiral = null; endAtk(m, 0.8); } }
      else if (u.timer <= 0) u.state = 'chase';
    } else if (u.state === 'dash') {
      mvx = u.dvx; mvz = u.dvz; spd = u.dashSpd ?? 13;
      if (!u.hitP && d < u.radius + 0.9 && player.position.y < 1.6) { u.hitP = true; hitBy(u, m); }
      if (u.timer <= 0) { u.wallStun = false; endAtk(m, 0.9); }
    } else if ((d < (u.boss ? 24 : 13) && !(u.boss && D.pit && pz > D.pit.z0 - 1)) || u.aggro) { // 보스는 낭떠러지를 다 건너야 깨어난다
      u.state = 'chase';
      u.aggro = true;
      const act = u.cdT <= 0 && (u.boss || tokens > 0) ? (u.boss ? bossPick(u, d) : mobPick(u, d)) : null;
      if (act) {
        if (!u.boss) tokens -= 1;
        u.last = act; u.shots += 1;
        u.state = 'tele'; u.timer = 5; u.face = Math.atan2(dx, dz);
        ATK[act](m, u);
      } else {
        // 다가가기 · 맴돌기: 공격 차례가 아니면 둘러싸고 빙빙 돈다
        const keep = u.boss ? (u.kind === 'wisp' ? 8 : u.radius + 2.5) : (u.cdT > 0 || tokens <= 0 ? Math.max(4.2, KEEP[u.kind] ?? 3.6) : (KEEP[u.kind] ?? u.radius + 1.2));
        const tx = (-dz / d) * u.strafe; const tz = (dx / d) * u.strafe;
        if (d > keep + 1) { mvx = dx / d + tx * 0.25; mvz = dz / d + tz * 0.25; }
        else if (d < keep - 1.2) { mvx = -dx / d * 0.8 + tx * 0.4; mvz = -dz / d * 0.8 + tz * 0.4; spd *= 0.8; }
        else { mvx = tx * 0.7; mvz = tz * 0.7; spd *= 0.7; }
        if (Math.random() < dt * 0.25) u.strafe = -u.strafe;
      }
    } else {
      u.state = 'idle';
      u.wander -= dt;
      if (u.wander <= 0) { u.wander = 2 + Math.random() * 4; u.dir = Math.random() * Math.PI * 2; }
      mvx = Math.sin(u.dir) * 0.35; mvz = Math.cos(u.dir) * 0.35;
      if (Math.hypot(m.position.x - u.home.x, m.position.z - u.home.z) > 8) { mvx = (u.home.x - m.position.x) * 0.1; mvz = (u.home.z - m.position.z) * 0.1; }
    }
    if (u.summon && u.aggro) {
      u.sumT -= dt;
      if (u.sumT <= 0) {
        u.sumT = u.phase >= 3 ? 6 : 9;
        if (monsters.filter((o) => o.userData.spec === 'spider:mini').length < 6) {
          for (const s of [-1, 1]) { const [sx, sz] = clampDungeon(m.position.x + s * 3, m.position.z + 1.5, 2); spawnMonster('spider:mini', sx, sz, { aggro: true }); }
          floatText(at(m).add(new THREE.Vector3(0, 6, 0)), '🕷️🕷️', '#dff6ff');
        }
      }
    }
    if (u.slowT > 0) { u.slowT -= dt; spd *= 0.45; } // v5.27 얼음 고리 등으로 느려진 동안
    let nx = m.position.x + (mvx * spd + u.kb.x) * dt; let nz = m.position.z + (mvz * spd + u.kb.z) * dt;
    u.kb.multiplyScalar(Math.max(0, 1 - dt * 8));
    [nx, nz] = pushOut(nx, nz, u.radius * 0.6, D.colliders, true);
    [nx, nz] = clampDungeon(nx, nz, u.radius * 0.6 + 0.4);
    if (D.pit && !u.fly && !(u.air > 0.05) && D.pit.inPit(nx, nz) && !D.pit.onIsland(nx, nz)) {
      // 걸어서는 낭떠러지에 안 들어간다. 세게 밀려나거나 돌진·뛰어들다 빠지면 떨어진다 (보스는 제자리로)
      const safe0 = !D.pit.inPit(ox0, oz0) || D.pit.onIsland(ox0, oz0);
      if (u.boss) { nx = safe0 ? ox0 : u.home.x; nz = safe0 ? oz0 : u.home.z; }
      else if (safe0 && u.kb.length() < 4 && u.state !== 'dash') { nx = ox0; nz = oz0; }
      else {
        m.position.x = nx; m.position.z = nz; u.falling = true; u.fallV = 0; u.state = 'stun'; u.timer = 9;
        floatText(at(m).add(new THREE.Vector3(0, 2.2, 0)), '⬇', '#ffe68a'); sfx.swing();
        continue;
      }
    }
    m.position.x = nx; m.position.z = nz;
    if (u.state === 'dash' && u.wallStun && Math.hypot(nx - ox0, nz - oz0) < spd * dt * 0.4) { // 벽에 쿵!
      u.wallStun = false; shake = 0.3; sfx.hit(); burst(at(m).setY(1), '#e8e0d0', 12, 4); endAtk(m, u.boss ? 2.2 : 1.8);
    }
    if (u.state === 'tele' || u.state === 'dash') m.rotation.y = u.face ?? Math.atan2(dx, dz);
    else if (u.ai === 'ranged' || u.state === 'roar') m.rotation.y = Math.atan2(dx, dz);
    else if (mvx || mvz) m.rotation.y = Math.atan2(mvx, mvz);
    animateMonster(m, elapsed + m.id, Boolean(mvx || mvz));
    if (u.liftV || u.lift > 0) { // 띄워 올려진 적
      u.lift = (u.lift || 0) + u.liftV * dt; u.liftV -= 28 * dt;
      if (u.lift <= 0) { u.lift = 0; u.liftV = 0; burst(at(m).setY(0.2), '#d8c9a8', 6, 3); }
    }
    if (u.air || u.lift) m.position.y += (u.air || 0) + (u.lift || 0);
    if (u.squash > 0) { u.squash -= dt; if (u.squash <= 0) m.scale.setScalar(u.sc); }
    // 빨간 번쩍 = 공격 예고, 흰 번쩍 = 맞음
    if (u.flash > 0) u.flash -= dt;
    const warn = (u.state === 'tele' || u.state === 'roar') && Math.sin(elapsed * 30) > 0;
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
    if (m.parent) m.getWorldQuaternion(tmpQ), u.bar.quaternion.premultiply(tmpQ.invert());
  }
  tele.update(dt, px, pz, player.position.y, new Set(monsters));
  // 보스 체력 막대
  const bb = $('bossBar');
  if (bossM && (bossM.userData.aggro || bossM.userData.state !== 'idle')) {
    bb.classList.remove('hidden');
    setText('bossName', `👑 ${bossM.userData.name}${bossM.userData.phase > 1 ? ` ${'🔥'.repeat(bossM.userData.phase - 1)}` : ''}`);
    $('bossFill').style.width = `${Math.max(0, bossM.userData.hp / bossM.userData.maxHp) * 100}%`;
  } else bb.classList.add('hidden');
}
const tmpQ = new THREE.Quaternion();

// ================= 대화 =================
let dialogBusy = false;
let typeTimer = null;
function hearts(f) { const h = heartsOf(f); return '♥'.repeat(h) + '♡'.repeat(5 - h); }
function playerSummary() {
  const p = lp(); const h = hourNow();
  return {
    ...(save.name ? { name: save.name } : {}), day: save.day, time: `${timeName(h)} ${Math.floor(h)}시`, level: save.level, title: RANKS[save.rank].name, coins: save.coins,
    stats: Object.fromEntries(Object.entries(STATS).map(([k, S]) => [S.name, save.stats[k].lv])),
    sword: swordName(), where: zoneAt(p.x, p.z), inventory: save.inventory,
    dungeons_cleared: Object.entries(save.dun).filter(([, v]) => v.cleared).map(([k]) => DUNGEONS[k].name),
    buildings: placed.map((b) => b.bp.name),
    main_quest: mainQuestInfo(),
    neighbor_requests: residents.list.filter((n) => save.npcs[n.id].quest).map((n) => `${n.name}: ${npcQuestText(save.npcs[n.id].quest)}`),
    today_story: save.story && !save.story.done ? save.story.title : null,
    pet: pets?.summary() ?? null,
    treasure: introduced('treasure') ? treasure.summary(dialogNpc) : null, // 보물 도감 진행도와 이 이웃이 아는 소문
    events: introduced('event') ? events.summary() : null, // 오늘 열리는 행사
  };
}
function mainQuestInfo() {
  const q = currentQuest();
  if (!q) return null;
  const place = !q.goal ? '' : q.goal.startsWith('gate:') ? DUNGEONS[q.goal.slice(5)].name : PLACES[q.goal]?.name ?? '';
  return { title: q.title, desc: q.desc, place };
}
// ================= v5.23 우정 보상 (js/bonds.js) =================
// 하트 단계가 오를 때마다 보상이 열린다: ♥2 매일 선물·가게 할인, ♥3 특별 부탁, ♥4 전용 꾸미기, ♥5 우정 증표
const npcOfMem = (mem) => residents?.list.find((r) => save.npcs[r.id] === mem) ?? null;
const keeperPlace = (id) => Object.values(PLACES).find((p) => p.keeper === id)?.id ?? null;
function fdToday(mem) { if (mem.fd?.day !== save.day) mem.fd = { day: save.day, talk: 0, gift: 0 }; return mem.fd; }
// src 'talk': 대화로 오르는 친밀도는 주민마다 하루 TALK_CAP까지. 실제로 오른 만큼을 돌려준다
function addFriend(mem, n, src = '') {
  const t0 = bondTier(mem.friendship);
  if (n > 0) {
    if (src === 'talk') { const fd = fdToday(mem); n = Math.min(n, TALK_CAP - fd.talk); if (n <= 0) return 0; fd.talk += n; }
    else if (Math.random() < (stat('cha') - 1) * 0.08 + perk('friend')) n += 1; // 매력이 높으면 더 빨리 친해진다
  }
  mem.friendship = Math.max(0, Math.min(10, mem.friendship + n));
  const npc = npcOfMem(mem); const t1 = bondTier(mem.friendship);
  if (npc && t1 > t0) bondUp(npc, t0, t1);
  if (npc && npc === dialogNpc) renderBond(npc);
  return n;
}
// 그 단계의 보상을 준다. 화면에 띄울 말들을 돌려준다
function grantBond(id, t) {
  const kp = keeperPlace(id); const out = [];
  if (t === 1) out.push('🎁 매일 선물');
  if (t === 2) out.push('⭐ 특별 부탁');
  if (t === 3) { const w = bondWear(id); if (w) { if (!save.closet.includes(w.id)) save.closet.push(w.id); out.push(`${w.icon} ${w.name} (옷장에 넣었어요)`); } }
  if (t === 4) { const k = BONDS[id].keep; if (!save.keeps.includes(id)) save.keeps.push(id); out.push(`${k.icon} ${k.name}: ${keepText(k)}`); }
  if (kp) out.push(placePerkText(kp, t));
  return out;
}
function bondUp(npc, t0, t1) {
  const got = [];
  for (let t = t0 + 1; t <= t1; t++) { const g = grantBond(npc.id, t); if (t === t1) got.push(...g); else got.push(...g.filter((x) => !/할인|\+\d/.test(x))); }
  sfx.levelUp();
  banner(`💛 ${npc.name} · ${TIER_NAME[t1]}!`, got.join(' · '), 'quest');
  burst(npc.mesh.position.clone().add(new THREE.Vector3(0, 2.6, 0)), '#ff8aa0', 22, 5);
  if (panelOpen('placePanel')) renderPlace();
  if (panelOpen('statPanel')) renderStats();
  updateHud(); persist();
}
// 예전부터 친했던 이웃의 보상을 챙긴다 (게임을 켤 때 한 번)
function syncBonds() {
  let n = 0;
  for (const r of RESIDENTS) {
    const t = bondTier(save.npcs[r.id]?.friendship ?? 0); const w = bondWear(r.id);
    if (t >= 3 && w && !save.closet.includes(w.id)) { save.closet.push(w.id); n += 1; }
    if (t >= 4 && !save.keeps.includes(r.id)) { save.keeps.push(r.id); n += 1; }
  }
  if (n) setTimeout(() => toast(`💛 친한 이웃들이 보낸 선물 ${n}개가 도착했어요! (내 성장 → 이웃)`), 2600);
}
function giveBonus(b, npc) {
  if (!b) return;
  const pos = npc?.mesh ? npc.mesh.position.clone().add(new THREE.Vector3(0, 3.4, 0)) : null;
  if (b.item === 'coins') { addCoins(b.qty, pos); sfx.coin(); } else { addItem(b.item, b.qty, true); if (pos) floatText(pos, `${ICON[b.item] ?? '🎁'} +${b.qty}`, '#fff3a0'); }
}
// 대화창의 하트 옆 단계 이름, 다음 보상 한 줄, 눌러서 펴는 보상 목록
function renderBond(npc) {
  const mem = save.npcs[npc.id]; const f = mem.friendship; const t = bondTier(f);
  setText('dHearts', hearts(f));
  setText('dTier', TIER_NAME[t]);
  $('dBond').classList.toggle('t0', t === 0);
  const rewards = bondRewards(npc.id, keeperPlace(npc.id));
  const next = rewards.find((r) => r.tier === t + 1);
  setText('dNext', next ? `다음 ${'♥'.repeat(next.tier + 1)} ${next.text} · ${TIER_AT[next.tier] - f}점 더` : '💛 모든 우정 보상을 받았어요');
  const card = $('dBondCard'); card.replaceChildren();
  for (const r of rewards) {
    const on = t >= r.tier;
    const row = el('div', `bond-row${on ? ' on' : ''}${r === next ? ' next' : ''}`);
    row.append(el('span', 'bh', '♥'.repeat(r.tier + 1)), el('b', null, TIER_NAME[r.tier]), el('span', 'bt', r.text), el('i', null, on ? '✔' : r === next ? `${TIER_AT[r.tier] - f}점 더` : '🔒'));
    card.appendChild(row);
  }
  card.appendChild(el('p', 'bond-tip', `대화로는 하루 +${TALK_CAP}점, 선물은 하루 한 번. 부탁을 들어주면 더 빨리 친해져요.`));
  $('dSpecialBtn').classList.toggle('hidden', !(t >= 2 && !mem.quest && mem.spDay !== save.day && !pendingOffer && !deliveryFor(npc)));
}
// 특별 부탁: 친한 친구(♥3)부터, 주민마다 하루 한 번. 보상 2배에 특산 선물이 붙는다
let specialDraft = null;
function askSpecial() {
  const npc = dialogNpc;
  if (!npc || dialogBusy) return;
  const mem = save.npcs[npc.id];
  if (bondTier(mem.friendship) < 2 || mem.quest || mem.spDay === save.day) return;
  const o = specialOffer(npc.id, storyCtx(), Math.random, mem.spLast ?? '');
  if (!o) { toast('지금은 특별 부탁이 없대요.'); return; }
  specialDraft = o;
  const what = npcQuestText(o).replace(/^\S+\s/, '');
  say(`(아주 친한 플레이어가 특별한 부탁은 없냐고 묻는다. 너는 이 일을 부탁한다: "${what}". 답례로 별조각 ${o.reward_coins}개와 ${bonusText(o.bonus).replace(/^\S+\s/, '')}를 주겠다고 한다)`, true, 'special', { special: what });
}
function openDialog(npc) {
  dialogNpc = npc; npc.talking = true;
  PANELS.forEach((p) => $(p).classList.add('hidden'));
  faceTowards(npc.x, npc.z);
  $('dialog').classList.remove('hidden');
  document.body.classList.add('talking');
  $('dForm').classList.add('hidden'); // 직접 말하기는 ✏️나 Enter로 연다 (대화창을 단순하게)
  askIntent = ''; pendingOffer = null;
  $('dInput').placeholder = TYPE_HINT;
  setText('dPortrait', npc.emoji);
  setText('dName', `${npc.name} · ${npc.job}`);
  const mem = save.npcs[npc.id];
  toggleBondCard(false);
  renderBond(npc);
  const wp = npc.work ? PLACES[npc.work] : null;
  $('dShopBtn').classList.toggle('hidden', !(wp && isOpen(wp) && Math.hypot(npc.x - wp.kx, npc.z - wp.kz) < 4));
  const first = !save.met.includes(npc.id);
  if (first) { save.met.push(npc.id); gainStat('cha', 3, true); questEvent('meet', npc.id); }
  let opener = first ? '(도시에 막 이사 온 플레이어가 다가와 처음 인사한다)' : '(플레이어가 다가와 말을 건다)';
  if (save.talkDay?.day !== save.day) save.talkDay = { day: save.day, ids: [] };
  if (!save.talkDay.ids.includes(npc.id)) { save.talkDay.ids.push(npc.id); questEvent('talk', npc.id); } // "이웃 n명과 이야기"는 하루에 한 사람 한 번
  questEvent('talkto', npc.id);
  const mq = mem.quest; const from = deliveryFor(npc);
  // 친구(♥2)부터: 그날 처음 말을 걸면 선물을 준다
  let gave = null; const tier = bondTier(mem.friendship);
  if (!first && tier >= 1 && mem.giftDay !== save.day) {
    gave = dailyGiftOf(npc.id, tier); mem.giftDay = save.day;
    if (gave) { giveBonus(gave, npc); sfx.pickup(); toast(`🎁 ${npc.name}의 오늘 선물: ${bonusText(gave).replace(' 더', '')}`); renderHotbar(); }
  }
  let extra = {};
  if (from) opener = `(플레이어가 ${from.name}의 부탁으로 ${save.npcs[from.id].quest.thing}을(를) 전해 주러 왔다. 아직 건네지는 않았다)`;
  else if (npcQuestReady(mq)) opener = questKind(mq) === 'fetch' ? `(플레이어가 부탁받은 ${mq.item} ${mq.qty}개를 다 모아서 찾아왔다. 아직 건네지는 않았다)` : `(플레이어가 부탁받은 일을 다 하고 찾아왔다: ${npcQuestText(mq)})`;
  else if (gave) { const g = gave.item === 'coins' ? `용돈 별조각 ${gave.qty}개` : `${gave.item} ${gave.qty}개`; opener = `(플레이어가 다가와 말을 건다. 너는 ${TIER_NAME[tier]} 사이인 플레이어에게 오늘의 선물로 ${g}를 방금 건넸다. 선물 이야기를 한마디 해)`; extra = { gave: g }; }
  say(opener, true, '', extra);
}
function closeDialog() {
  if (!dialogNpc) return;
  dialogNpc.talking = false;
  dialogNpc = null; pendingOffer = null; askIntent = ''; specialDraft = null;
  talkSeq++; dialogBusy = false; // 답을 기다리다 닫아도 다음 대화가 막히지 않게 (늦게 온 답은 버린다)
  clearInterval(typeTimer);
  $('dialog').classList.add('hidden');
  document.body.classList.remove('talking');
  $('dInput').blur();
  renderQuests();
  persist();
}
$('dClose').addEventListener('click', closeDialog);
$('dTypeBtn').addEventListener('click', () => { $('dForm').classList.toggle('hidden'); if (!$('dForm').classList.contains('hidden')) $('dInput').focus(); });
// 빠른 질문: 누르면 주민이 그것부터 답한다
const TYPE_HINT = '하고 싶은 말을 써요 (예: 은행 어디야? 나무 어디서 구해?)';
let askIntent = '';
let pendingOffer = null; // 주민이 방금 한 부탁 (수락하기 전)
let talkSeq = 0;
$('dAskQuest').addEventListener('click', () => say('도와줄 거 있어요?', false, 'quest'));
$('dSpecialBtn').addEventListener('click', askSpecial);
// 우정 보상 목록 펴기·접기 (좁은 화면에서는 펴는 동안 대사와 대답 단추를 잠깐 숨겨 창이 커지지 않게 한다)
function toggleBondCard(force) { const open = force ?? $('dBondCard').classList.contains('hidden'); $('dBondCard').classList.toggle('hidden', !open); $('dialog').classList.toggle('bond-open', open); }
$('dBond').addEventListener('click', () => toggleBondCard());
$('dNext').addEventListener('click', () => toggleBondCard());
$('dAskTip').addEventListener('click', () => say('뭘 하면 좋을지 조언해 줘요.', false, 'tip'));
$('dAskWhere').addEventListener('click', () => {
  askIntent = 'where';
  $('dForm').classList.remove('hidden');
  $('dInput').placeholder = '찾는 곳이나 물건 이름을 써요 (예: 은행, 나무, 낚시)';
  $('dInput').focus();
});
$('dHandBtn').addEventListener('click', () => { if (dialogNpc && deliveryFor(dialogNpc) && !npcQuestReady(save.npcs[dialogNpc.id].quest)) deliverTo(); else handIn(); });
// 부탁 끝내기: 게임이 바로 처리하고(물건 건네기·다 했다고 알리기), 주민은 고맙다고 답한다
function handIn() {
  const npc = dialogNpc;
  if (!npc || dialogBusy) return;
  const mem = save.npcs[npc.id]; const q = mem.quest;
  if (!npcQuestReady(q)) return;
  const k = questKind(q);
  if (k === 'fetch') addItem(q.item, -q.qty, true);
  addCoins(q.reward_coins, npc.mesh.position.clone().add(new THREE.Vector3(0, 3.4, 0)));
  sfx.quest(); sfx.coin();
  if (q.special) giveBonus(q.bonus, npc);
  toast(q.special ? `⭐ ${npc.name}의 특별 부탁 완료! ✨+${q.reward_coins} · ${bonusText(q.bonus)}` : `✅ ${npc.name}의 부탁 완료! ✨+${q.reward_coins}`);
  mem.quest = null;
  addFriend(mem, q.special ? 2 : 1);
  gainXp(q.special ? 45 : k === 'fetch' ? 15 : 22); gainStat('cha', q.special ? 10 : 6, true);
  questEvent('favor', npc.id);
  renderHotbar(); renderQuests(); renderDQuest(npc);
  say(k === 'fetch' ? `(플레이어가 부탁받은 ${q.item} ${q.qty}개를 건넸다)` : k === 'find' ? `(플레이어가 잃어버린 ${q.thing}을(를) 찾아서 돌려줬다)` : `(플레이어가 부탁받은 일을 다 했다고 알려 줬다: ${npcQuestText(q)})`, true, 'handin');
}
// 다른 이웃이 맡긴 물건을 이 주민에게 전해 준다 (부탁은 여기서 끝난다)
function deliverTo() {
  const npc = dialogNpc; const from = npc && deliveryFor(npc);
  if (!npc || !from || dialogBusy) return;
  const fm = save.npcs[from.id]; const q = fm.quest;
  addCoins(q.reward_coins, npc.mesh.position.clone().add(new THREE.Vector3(0, 3.4, 0)));
  sfx.quest(); sfx.coin();
  toast(`✅ ${from.name}의 부탁 완료! ${q.thing} 전달 · ✨+${q.reward_coins}`);
  addFriend(fm, 1); addFriend(save.npcs[npc.id], 1);
  gainXp(22); gainStat('cha', 6, true);
  fm.quest = null;
  questEvent('favor', from.id);
  renderQuests(); renderDQuest(npc);
  say(`(플레이어가 ${from.name}이(가) 보낸 ${q.thing}을(를) 건네줬다)`, true, 'delivered');
}
function acceptOffer() {
  const npc = dialogNpc; const o = pendingOffer;
  if (!npc || !o || dialogBusy) return;
  pendingOffer = null;
  if (o.kind === 'find') placeLost(o);
  save.npcs[npc.id].quest = o;
  if (o.special) { save.npcs[npc.id].spDay = save.day; save.npcs[npc.id].spLast = o.tag; }
  sfx.quest();
  toast(`${o.special ? '⭐ 특별 부탁을 맡았어요' : `📋 ${sir()}할 일에 추가했어요`}: ${npc.name} · ${npcQuestText(o)}`);
  renderQuests(); renderDQuest(npc);
  persist();
  say('(플레이어가 부탁을 수락했다)', true, 'accept');
}
function declineOffer() {
  if (!dialogNpc || !pendingOffer || dialogBusy) return;
  pendingOffer = null;
  renderDQuest(dialogNpc);
  say('(플레이어가 지금은 어렵다고 부탁을 거절했다)', true, 'decline');
}
// 할 일 목록에서 누르면: 다 했으면 그 주민에게, 아니면 그 일을 하는 곳으로 안내
function guideTodo(n) {
  const q = save.npcs[n.id].quest;
  if (!q) return;
  if (P.area !== 'city') { toast('던전 밖에서 쓸 수 있어요.'); return; }
  const list = finderList(); const k = questKind(q);
  const toNpc = (id) => { const it = list.find((i) => i.name === residents.list.find((r) => r.id === id)?.name); if (it) setPin(it); };
  if (npcQuestReady(q)) { toNpc(n.id); return; }
  if (k === 'deliver') { toNpc(q.to); return; }
  if (k === 'find') { const sp = SPOT_BY_ID[q.spot]; setPin({ x: q.x, z: q.z, name: `${sp.name} 근처 (반짝이는 ${q.thing})`, emoji: '🔎' }); return; }
  if (k === 'task') { const t = objWhere(OBJ_BY_KEY[q.key]); if (t) setPin(t); else toast(npcQuestText(q)); return; }
  const srcIt = list.find((i) => i.name === ITEM_SOURCE[q.item]?.go);
  if (srcIt) { setPin(srcIt); toast(`${ICON[q.item] ?? ''} ${q.item}: ${ITEM_SOURCE[q.item].how}`); } else toast(`${ICON[q.item] ?? ''} ${q.item}: ${ITEM_SOURCE[q.item]?.how ?? '여기저기서 구할 수 있어요'}`);
}
$('dShopBtn').addEventListener('click', () => { const w = dialogNpc?.work; closeDialog(); if (w) openPlace(w); });
$('dForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('dInput').value.trim();
  if (!v) return;
  $('dInput').value = '';
  $('dInput').blur();
  const it = askIntent; askIntent = ''; $('dInput').placeholder = TYPE_HINT;
  say(v, false, it);
});
$('dGiftBtn').addEventListener('click', () => {
  if (!dialogNpc || dialogBusy) return;
  const fd = fdToday(save.npcs[dialogNpc.id]);
  if (fd.gift >= GIFT_CAP) { toast(`🎁 ${dialogNpc.name}에게는 오늘 이미 선물했어요. 내일 또 건네요!`); return; }
  const item = GIFTABLE.find((i) => has(i, 1));
  if (!item) { toast('선물할 물건이 없어요. 꽃수레에서 꽃다발을 사 봐요!'); return; }
  addItem(item, -1, true); fd.gift += 1;
  addFriend(save.npcs[dialogNpc.id], GIFT_POWER[item] ?? 1);
  questEvent('gift', dialogNpc.id);
  floatText(dialogNpc.mesh.position.clone().add(new THREE.Vector3(0, 3.6, 0)), '♥', '#ff8aa0');
  sfx.pickup();
  gainStat('cha', 3, true);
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

async function say(message, silent = false, intent = '', extra = {}) {
  if (!dialogNpc || dialogBusy) return;
  const npc = dialogNpc;
  const mem = save.npcs[npc.id];
  const draft = intent === 'special' ? specialDraft : null; specialDraft = null;
  dialogBusy = true; const my = ++talkSeq;
  const line = $('dLine');
  clearInterval(typeTimer);
  line.textContent = '💭 ...';
  line.classList.add('thinking');
  $('dChoices').replaceChildren();
  pendingOffer = null;
  renderDQuest(npc);
  try {
    const secret = eggs.whisper(message, npc); // 이스터에그: 비밀 낱말에는 정해진 전설로 답한다
    const res = secret ? { line: secret } : await npcTalk({
      apiKey, model, shared: aiShared(),
      npc: { id: npc.id, name: npc.name, kind: npc.kind, job: npc.job, lines: npc.lines, persona: npc.persona, friendship: mem.friendship, history: mem.history, quest: mem.quest ? { ...mem.quest, text: npcQuestText(mem.quest), ready: npcQuestReady(mem.quest) } : null },
      ctx: { ...storyCtx(), avoid: save.offerLog ?? [], ...extra },
      player: playerSummary(), message, intent, places: P.area === 'city' ? finderList().map((i) => i.name) : [],
    });
    if (dialogNpc !== npc || my !== talkSeq) return;
    const text = String(res.line ?? '').slice(0, 200) || '...';
    line.classList.remove('thinking');
    typeLine(text);
    if (!silent) mem.history.push(`플레이어: ${message.slice(0, 120)}`);
    mem.history.push(`${npc.name}: ${text}`);
    mem.history = mem.history.slice(-12);
    const delta = Math.max(-1, Math.min(2, Math.round(Number(res.friendship_delta) || 0)));
    if (delta) {
      const got = addFriend(mem, delta, 'talk');
      if (got > 0) floatText(npc.mesh.position.clone().add(new THREE.Vector3(0, 3.6, 0)), '♥', '#ff8aa0');
    }
    if (!silent) gainStat('cha', 2, true);
    if (intent === 'special') { if (draft && !mem.quest) { pendingOffer = draft; sfx.pickup(); } } // 특별 부탁은 게임이 정하고 주민은 말만 한다
    else if (res.quest?.active && !mem.quest && !deliveryFor(npc) && !['accept', 'decline', 'handin', 'delivered'].includes(intent)) { // 전해 줄 물건을 들고 왔으면 그 일부터
      // 부탁은 제안이다. 수락해야 할 일 목록에 들어간다 (종류: 가져오기·전해 주기·해 보기·찾아 주기)
      if (res.quest.made) { const { active, made, ...rest } = res.quest; pendingOffer = rest; } // 체험 모드가 만든 부탁
      else pendingOffer = offerFromAI(res.quest, npc, storyCtx());
      if (pendingOffer) { sfx.pickup(); save.offerLog = [...(save.offerLog ?? []), offerTag(pendingOffer)].slice(-3); }
    }
    if (res.guide_to && P.area === 'city') { const it = finderList().find((i) => i.name === res.guide_to); if (it && pin?.name !== it.name) setPin(it); }
    const gq = Math.round(res.gift?.qty) || 0;
    if (gq > 0 && NPC_QUEST_ITEMS.includes(res.gift.item)) { addItem(res.gift.item, Math.min(2, gq)); toast(`🎁 ${res.gift.item}을(를) 선물받았어요!`); }
    renderDQuest(npc); renderBond(npc);
    checkQuestDone();
    let choices = (Array.isArray(res.choices) ? res.choices : []).map((c) => String(c).slice(0, 30)).filter(Boolean).map((c) => ({ text: c }));
    const isBye = (c) => /또 올게|안녕|갈게|다음에 봐|잘 있어/.test(c);
    if (pendingOffer) choices = [{ text: '✅ 좋아요, 할게요!', run: acceptOffer }, { text: '🙅 지금은 어려워요', run: declineOffer }, ...choices.filter((c) => isBye(c.text))];
    else if (deliveryFor(npc)) choices = [{ text: `💌 ${save.npcs[deliveryFor(npc).id].quest.thing} 전해 주기`, run: deliverTo }, ...choices];
    else if (npcQuestReady(mem.quest)) choices = [{ text: questKind(mem.quest) === 'fetch' ? `📦 ${mem.quest.item} 건네주기` : questKind(mem.quest) === 'find' ? `🔎 ${mem.quest.thing} 돌려주기` : '✅ 다 했어요!', run: handIn }, ...choices.filter((c) => !/가져|여기 있/.test(c.text))];
    if (!choices.some((c) => isBye(c.text))) choices.push({ text: '또 올게요!' });
    choices = choices.slice(0, 3);
    choices.forEach((c, i) => {
      const b = el('button'); b.type = 'button';
      if (c.run) b.classList.add('act');
      b.append(el('kbd', null, i + 1), document.createTextNode(c.text));
      b.addEventListener('click', () => {
        if (c.run) { c.run(); return; }
        if (isBye(c.text)) { sfx.talk(); closeDialog(); return; }
        say(c.text);
      });
      $('dChoices').appendChild(b);
    });
    persist();
  } catch (err) {
    console.error(err);
    if (my !== talkSeq) return;
    line.classList.remove('thinking');
    line.textContent = `⚠️ ${err instanceof GameAIError ? err.message : '문제가 생겼어요. 다시 말을 걸어 주세요.'}`;
  } finally {
    if (my === talkSeq) dialogBusy = false;
  }
}
function renderDQuest(npc) {
  const q = save.npcs[npc.id].quest; const o = pendingOffer; const from = deliveryFor(npc);
  const e = $('dQuest');
  e.classList.toggle('offer', Boolean(o));
  if (!q && !o && !from) { e.classList.add('hidden'); return; }
  e.classList.remove('hidden');
  const ready = npcQuestReady(q);
  const hb = $('dHandBtn');
  hb.classList.toggle('hidden', !(ready || (from && !o)));
  hb.textContent = from && !o ? '💌 전해 주기' : ready && questKind(q) !== 'fetch' ? '✅ 다 했어요' : '📦 건네주기';
  e.classList.toggle('special', Boolean((o ?? q)?.special));
  if (o?.special) setText('dQuestText', `⭐ 특별 부탁: ${npcQuestText(o)} → 보상 ✨${o.reward_coins} + ${bonusText(o.bonus)}`);
  else if (o) setText('dQuestText', `📜 부탁: ${npcQuestText(o)} → 보상 ✨${o.reward_coins} · 수락하면 할 일에 들어가요`);
  else if (from) setText('dQuestText', `💌 ${from.name}이(가) 보낸 ${save.npcs[from.id].quest.thing}을(를) 전해 줄 수 있어요 → 보상 ✨${save.npcs[from.id].quest.reward_coins}`);
  else setText('dQuestText', `${q.special ? '⭐ 특별 부탁' : '📋 할 일'}: ${npcQuestStatus(q)} → 보상 ✨${q.reward_coins}${q.special ? ` + ${bonusText(q.bonus)}` : ''}${ready ? '' : questKind(q) === 'fetch' ? ` · ${ITEM_SOURCE[q.item]?.how ?? ''}` : questKind(q) === 'deliver' ? ' · 받는 이웃에게 말을 걸어요' : questKind(q) === 'find' ? ' · 반짝이는 빛 기둥을 찾아요' : ''}`);
}
function onGreet(r) {
  const f = save.npcs[r.id].friendship; const h = hourNow();
  const text = !save.met.includes(r.id) ? pick(['안녕하세요!', '새 이웃이네?', '👋'])
    : f >= 6 ? pick(['왔구나! 😊', '오늘도 파이팅!', '반가워! ♥'])
      : h >= 20 || h < 5 ? '좋은 밤!' : pick(['안녕!', '좋은 하루!', '👋']);
  residents.say(r, text, 2.4);
}

// ================= 짓기 전 미리보기 =================
// 건물·별장·마당 시설을 고르면 다 지은 모습을 작은 화면에 따로 그려 보여 주고 "이걸로 지을까요?"를 묻는다.
// 같은 화면으로 짓기 목록의 작은 사진도 찍는다.
const pv = { open: false, r: null, scene: null, cam: null, pivot: null, sun: null, floor: null, model: null, anims: [], yaw: 0.6, drag: null, t: 0, R: 2, H: 2, onYes: null, onNo: null };
function pvInit() {
  if (pv.scene) return Boolean(pv.r);
  pv.scene = new THREE.Scene();
  const cv = $('pvCanvas');
  try {
    pv.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    pv.r.setPixelRatio(1);
    pv.r.toneMapping = renderer.toneMapping; pv.r.toneMappingExposure = renderer.toneMappingExposure;
    pv.r.shadowMap.enabled = true; pv.r.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch (err) { console.warn('미리보기 화면을 만들지 못했어요', err); pv.r = null; return false; }
  pv.scene.add(new THREE.HemisphereLight('#ffffff', '#9fcf8a', 1.7));
  pv.sun = new THREE.DirectionalLight('#fff1d6', 2.6); pv.sun.castShadow = true; pv.sun.shadow.mapSize.set(1024, 1024); pv.sun.shadow.bias = -0.0015;
  pv.scene.add(pv.sun, pv.sun.target);
  // 둥근 잔디 받침
  pv.floor = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 56), new THREE.MeshStandardMaterial({ color: '#86d268', roughness: 1 })); top.position.y = -0.15; top.receiveShadow = true;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.86, 0.5, 56), new THREE.MeshStandardMaterial({ color: '#b98a5a', roughness: 1 })); soil.position.y = -0.55;
  pv.floor.add(top, soil);
  pv.pivot = new THREE.Group(); pv.pivot.add(pv.floor); pv.scene.add(pv.pivot);
  pv.cam = new THREE.PerspectiveCamera(30, 4 / 3, 0.3, 300);
  cv.addEventListener('pointerdown', (e) => { pv.drag = e.clientX; cv.setPointerCapture?.(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (pv.drag === null) return; pv.yaw += (e.clientX - pv.drag) * 0.012; pv.drag = e.clientX; });
  const end = () => { pv.drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  return true;
}
// 보여 줄 모양을 바꾸고, 크기에 맞춰 받침·해·카메라 거리를 잡는다
function pvShow(model) {
  if (pv.model) { pv.pivot.remove(pv.model); disposeTree(pv.model); }
  pv.pivot.rotation.y = 0; pv.pivot.updateMatrixWorld(true);
  model.position.set(0, 0, 0); model.rotation.set(0, 0, 0); model.scale.setScalar(1);
  pv.model = model; pv.pivot.add(model); model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3()); const sz = box.getSize(new THREE.Vector3());
  model.position.set(-c.x, -Math.min(0, box.min.y), -c.z);
  const R = Math.max(1.1, Math.hypot(sz.x, sz.z) / 2); const H = Math.max(0.8, box.max.y);
  pv.R = R; pv.H = H;
  pv.floor.scale.set(R * 1.2, 1, R * 1.2);
  pv.sun.position.set(R * 1.4, H + R * 2.2, R * 1.8); pv.sun.target.position.set(0, H * 0.3, 0);
  const k = R * 1.5 + H * 0.4; const sc = pv.sun.shadow.camera;
  Object.assign(sc, { left: -k, right: k, top: k, bottom: -k, near: 0.5, far: (H + R * 2.2) * 2.5 }); sc.updateProjectionMatrix();
}
function pvSize(w, h) {
  if (!pv.r) return;
  pv.r.setSize(Math.max(8, w), Math.max(8, h), false);
  const asp = w / h; const cam = pv.cam; cam.aspect = asp; cam.updateProjectionMatrix();
  const t = Math.tan((cam.fov * Math.PI) / 360); const tilt = 0.36; // 내려다보는 각도
  const need = Math.max((pv.R * 1.2) / (t * asp), (pv.H * 0.5 * Math.cos(tilt) + pv.R * 1.2 * Math.sin(tilt) + 0.3) / t) * 1.12;
  cam.position.set(0, pv.H * 0.42 + need * Math.sin(tilt), need * Math.cos(tilt)); cam.lookAt(0, pv.H * 0.42, 0);
}
function openPreview({ title = '이걸로 지을까요?', name, desc = '', model, anims = [], costs = [], ok = true, yes = '이걸로 지을게요', no = '다른 거 볼래요', onYes, onNo }) {
  if (!pvInit()) { if (ok) onYes?.(); return; } // 작은 화면을 못 만들면 묻지 않고 넘어간다
  pv.open = true; pv.onYes = onYes; pv.onNo = onNo; pv.anims = anims; pv.yaw = 0.55; pv.t = 0; pv.drag = null;
  keys.clear(); joy.x = 0; joy.y = 0;
  setText('pvTitle', title); setText('pvName', name); setText('pvDesc', desc);
  const cost = $('pvCost'); cost.replaceChildren();
  for (const c of costs) cost.appendChild(el('span', c.ok ? null : 'short', c.text));
  $('pvYes').textContent = ok ? yes : '재료가 모자라요'; $('pvYes').disabled = !ok;
  $('pvNo').textContent = no;
  $('pvPanel').classList.remove('hidden');
  pvShow(model);
  const cv = $('pvCanvas'); const k = Math.min(2, window.devicePixelRatio || 1);
  pvSize(Math.round(cv.clientWidth * k), Math.round(cv.clientHeight * k));
  pvTick(0);
  sfx.door();
}
function closePreview(yes = false) {
  if (!pv.open) return;
  pv.open = false;
  $('pvPanel').classList.add('hidden');
  const f = yes ? pv.onYes : pv.onNo; pv.onYes = null; pv.onNo = null; pv.anims = [];
  f?.();
  setTimeout(pumpThumbs, 80);
}
function pvTick(dt) {
  if (!pv.open || !pv.r) return;
  pv.t += dt;
  if (pv.drag === null) pv.yaw += dt * 0.4;
  pv.pivot.rotation.y = pv.yaw;
  for (const f of pv.anims) f(pv.t, dt);
  pv.r.render(pv.scene, pv.cam);
}
$('pvYes').addEventListener('click', () => closePreview(true));
$('pvNo').addEventListener('click', () => closePreview(false));
$('pvPanel').addEventListener('pointerdown', (e) => { if (e.target === $('pvPanel')) closePreview(false); });
// 짓기 목록의 작은 사진: 한 번 찍어 두고 다시 쓴다
const thumbs = new Map();
let thumbQueue = [];
function pumpThumbs() {
  if (pv.open || !thumbQueue.length || !pvInit()) return;
  const { bp, img } = thumbQueue.shift();
  if (!thumbs.has(bp.id)) {
    pvShow(buildMesh(bp)); pv.pivot.rotation.y = 0.55; pvSize(128, 128);
    pv.r.render(pv.scene, pv.cam);
    try { thumbs.set(bp.id, $('pvCanvas').toDataURL('image/png')); } catch { /* 무시 */ }
  }
  if (thumbs.has(bp.id)) img.src = thumbs.get(bp.id);
  if (thumbQueue.length) setTimeout(pumpThumbs, 16);
}
function previewBuilding(bp, fresh = false) {
  const lack = bp.cost.some((c) => !has(c.item, c.qty));
  openPreview({
    title: fresh ? '✏️ 설계도가 나왔어요! 지을까요?' : '이걸로 지을까요?', name: bp.name, desc: bp.description, model: buildMesh(bp),
    costs: bp.cost.map((c) => ({ text: `${ICON[c.item] ?? ''} ${c.item} ${save.inventory[c.item] ?? 0}/${c.qty}`, ok: has(c.item, c.qty) })),
    ok: !lack, yes: '🔨 이걸로 지을게요', no: fresh ? '나중에 지을래요' : '다른 거 볼래요', onYes: () => startGhost(bp),
  });
}

// ================= 짓기 =================
// 고른 건물은 반투명 모양(ghost)으로 땅에 놓아 보고 짓는다.
// PC: 마우스가 가리키는 땅을 따라다닌다. 휠(5°)이나 Q·R(15°, 누르고 있으면 계속)로 돌리고 클릭하면 짓는다.
// 폰: 모양을 손가락으로 끌거나 땅을 톡 눌러 옮기고, ⟲ ⟳(누르고 있으면 계속)로 돌린 뒤 "여기에 짓기".
// 이미 지은 건물도 다시 집어서 옮기거나 치울 수 있다 (재료는 돌려받는다).
const BUILD_REACH = 26; // 내 자리에서 이만큼 떨어진 곳까지 놓을 수 있다
const STEP15 = Math.PI / 12; const STEP5 = Math.PI / 36;
const mouse = { x: 0, y: 0, on: false };
window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.target === canvas; });
let editPick = false; // 옮길 건물을 고르는 중
let pickRing = null;
const _ray = new THREE.Raycaster(); const _ndc = new THREE.Vector2();
function aimRay(cx, cy) {
  const r = canvas.getBoundingClientRect();
  if (document.pointerLockElement === canvas) _ndc.set(0, 0); // 화면 고정 중에는 가운데 십자선
  else _ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  camera.updateMatrixWorld();
  _ray.setFromCamera(_ndc, camera);
  return _ray.ray;
}
// 화면의 한 점이 가리키는 땅 (없으면 null)
function groundUnder(cx, cy) {
  const { origin: o, direction: d } = aimRay(cx, cy);
  const gy = (x, z) => Math.max(heightAt(x, z), SEA_Y - 0.3);
  let prev = 0;
  for (let t = 0.75; t < 150; t += 0.75) {
    if (o.y + d.y * t <= gy(o.x + d.x * t, o.z + d.z * t)) {
      let a = prev; let b = t;
      for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (o.y + d.y * m <= gy(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return { x: o.x + d.x * b, z: o.z + d.z * b };
    }
    prev = t;
  }
  return null;
}
function renderBuildList() {
  const ul = $('buildList');
  ul.replaceChildren();
  $('editBuildBtn').classList.toggle('hidden', !placed.length);
  thumbQueue = [];
  for (const bp of allBlueprints()) {
    const li = el('li');
    const custom = bp.id.startsWith('custom');
    const btn = el('button', `build-item${custom ? ' custom' : ''}`); btn.type = 'button';
    const img = document.createElement('img'); img.className = 'thumb'; img.alt = '';
    if (thumbs.has(bp.id)) img.src = thumbs.get(bp.id); else thumbQueue.push({ bp, img });
    const left = el('span', 'txt', (custom ? '✨ ' : '') + bp.name);
    left.appendChild(el('span', 'meta', bp.description));
    const cost = el('span', 'cost');
    bp.cost.forEach((c) => cost.appendChild(el('div', has(c.item, c.qty) ? null : 'short', `${ICON[c.item] ?? ''} ${save.inventory[c.item] ?? 0}/${c.qty}`)));
    btn.append(img, left, cost);
    btn.addEventListener('click', () => previewBuilding(bp));
    li.appendChild(btn);
    ul.appendChild(li);
  }
  setTimeout(pumpThumbs, 60);
}
function showBuildHint(mode) {
  const h = $('buildHint');
  h.classList.toggle('hidden', !mode); h.classList.toggle('pick', mode === 'pick');
  $('removeBuildBtn').classList.toggle('hidden', mode !== 'move');
  if (!mode) return;
  $('placeBtn').textContent = mode === 'move' ? '여기에 놓기' : '여기에 짓기';
  $('buildHintText').textContent = mode === 'pick' ? (isTouch ? '옮기거나 치울 건물을 눌러요' : '옮기거나 치울 건물을 클릭해요 · Esc 취소')
    : isTouch ? '건물을 끌어서 옮기고 ⟲ ⟳로 돌려요' : `마우스로 옮기고 · 휠이나 Q·R로 돌리고 · 클릭하면 ${mode === 'move' ? '놓아요' : '지어요'} · Esc 취소`;
}
// moving: 이미 지은 건물을 집어 옮길 때 그 건물
function startGhost(bp, moving = null) {
  if (P.area !== 'city') { toast('건물은 던전 밖에서만 지을 수 있어요.'); return; }
  if (!moving && !canAfford(bp.cost)) { toast(`재료가 부족해요: ${bp.cost.filter((c) => !has(c.item, c.qty)).map((c) => `${c.item} ${c.qty - (save.inventory[c.item] ?? 0)}개 더`).join(', ')}`); return; }
  cancelGhost();
  togglePanel('buildPanel', false);
  const mesh = buildMesh(bp, true);
  village.add(mesh);
  const r = mesh.userData.radius;
  ghost = {
    bp, mesh, r, valid: null, moving, grab: null, spin: 0, spinT: 0, deg: null,
    rot: moving ? moving.rec.rot : Math.round((P.facing + Math.PI) / STEP15) * STEP15,
    x: moving ? moving.rec.x : player.position.x + Math.sin(P.facing) * (r + 2.2),
    z: moving ? moving.rec.z : player.position.z + Math.cos(P.facing) * (r + 2.2),
  };
  if (moving) { moving.mesh.visible = false; moving.col.off = true; }
  showBuildHint(moving ? 'move' : 'place');
  const p = lp();
  if (!moving && inCity(p.x, p.z, 2) && !inRect(p.x, p.z, LOT, 3)) toast('🏗️ 도시 안에서는 동쪽 "내 집터"(울타리 친 잔디밭)에만 지을 수 있어요.');
  updateGhost(0);
}
// dir: +1 왼쪽(시계 반대), -1 오른쪽(시계). step 단위에 딱 맞춘다
function rotateGhost(dir = -1, step = STEP15) { if (ghost) ghost.rot = Math.round((ghost.rot + dir * step) / step) * step; }
function cancelGhost() {
  if (editPick) { editPick = false; if (pickRing) pickRing.visible = false; showBuildHint(null); }
  if (!ghost) return;
  if (ghost.moving) { ghost.moving.mesh.visible = true; ghost.moving.col.off = false; }
  village.remove(ghost.mesh); disposeTree(ghost.mesh); ghost.mesh.traverse((o) => o.material?.dispose?.());
  ghost = null;
  showBuildHint(null);
}
// 그 자리에 지을 수 있는지와 놓일 높이
function buildSpot(x, z, r) {
  const hs = [heightAt(x, z), heightAt(x + r * 0.7, z), heightAt(x - r * 0.7, z), heightAt(x, z + r * 0.7), heightAt(x, z - r * 0.7)];
  const lo = Math.min(...hs);
  const k = r * 0.6;
  const inLot = x - k > LOT.x1 && x + k < LOT.x2 && z - k > LOT.z1 && z + k < LOT.z2;
  const inVilla = onVillaIsle(x, z) && !villaReserved(x, z, r * 0.7); // 무인도는 별장·시설 자리만 빼고 어디든
  let ok = (inLot || inVilla || !inCity(x, z, r + 2)) && (inVilla || Math.hypot(x, z) < WORLD_R - 16) && Math.max(...hs) - lo < 1.6 && lo > (inVilla ? 0.45 : 0.1);
  if (ok && !inLot && !inVilla && trailDist(x, z) < r + 2) ok = false;
  if (ok && Math.hypot(x - player.position.x, z - player.position.z) < r * 0.85 + 0.7) ok = false; // 내가 서 있는 자리
  if (ok) {
    for (const c of colliders.city) {
      if (c.off || (c.ref && !c.ref.alive)) continue;
      if (c.hw !== undefined ? (Math.abs(c.x - x) < c.hw + r * 0.85 && Math.abs(c.z - z) < c.hd + r * 0.85) : Math.hypot(c.x - x, c.z - z) < c.r + r * 0.85) { ok = false; break; }
    }
  }
  if (ok) for (const g of Object.values(GATES)) if (Math.hypot(x - g.x, z - g.z) < 9 + r) ok = false;
  return { ok, y: lo };
}
function updateGhost(dt = 0.016) {
  if (editPick) { updatePick(); return; }
  if (!ghost) return;
  // 자리: PC는 마우스가 가리키는 땅 (단추 위에 있을 때는 그대로 둔다)
  if (!isTouch && (mouse.on || document.pointerLockElement === canvas)) { const hit = groundUnder(mouse.x, mouse.y); if (hit) { ghost.x = hit.x; ghost.z = hit.z; } }
  const dx = ghost.x - player.position.x; const dz = ghost.z - player.position.z; const far = Math.hypot(dx, dz);
  if (far > BUILD_REACH) { ghost.x = player.position.x + (dx / far) * BUILD_REACH; ghost.z = player.position.z + (dz / far) * BUILD_REACH; }
  // 돌리기: 키나 단추를 누르고 있으면 계속 돈다
  const held = ghost.spin || (keys.has('q') ? 1 : 0) - (keys.has('r') ? 1 : 0);
  if (held) { ghost.spinT += dt; if (ghost.spinT > 0.3) ghost.rot += held * 1.5 * dt; } else ghost.spinT = 0;
  const { ok, y } = buildSpot(ghost.x, ghost.z, ghost.r);
  ghost.mesh.position.set(ghost.x, y, ghost.z);
  ghost.mesh.rotation.y = ghost.rot;
  if (ok !== ghost.valid) {
    ghost.valid = ok;
    ghost.mesh.traverse((o) => { if (o.material?.color) { o.material.color.set(ok ? '#7fdcff' : '#ff6b6b'); o.material.emissive?.set(ok ? '#2a6f9a' : '#8a2222'); } });
    $('placeBtn').disabled = !ok;
  }
  const deg = ((Math.round((-ghost.rot * 180) / Math.PI) % 360) + 360) % 360;
  if (deg !== ghost.deg) { ghost.deg = deg; $('rotDeg').textContent = `${deg}°`; }
}
function placeGhost() {
  if (!ghost) return;
  if (!ghost.valid) { sfx.fail(); toast(onVillaIsle(ghost.x, ghost.z) ? '여기엔 지을 수 없어요. 별장·마당 시설 자리와 길을 피해 평평한 땅에 지어요.' : '여기엔 지을 수 없어요. 동쪽 "내 집터"나 도시 밖 평평한 빈 땅, 무인도에 지어요.'); return; }
  const { bp, moving, x, z, rot } = ghost;
  const gy = heightAt(x, z);
  if (moving) { // 옮기기: 값은 그대로, 자리만 바꾼다
    ghost.moving = null; cancelGhost();
    Object.assign(moving.rec, { x, z, rot });
    moving.mesh.position.set(x, gy, z); moving.mesh.rotation.y = rot; moving.mesh.visible = true;
    moving.col.x = x; moving.col.z = z; moving.col.off = false;
    moving.grow = 0.75;
    sfx.build(); ringFx(new THREE.Vector3(x, gy, z), '#ffffff', 4);
    persist();
    return;
  }
  if (!canAfford(bp.cost)) { toast('재료가 부족해요.'); cancelGhost(); return; }
  bp.cost.forEach((c) => addItem(c.item, -c.qty, true));
  const rec = { id: bp.id, x, z, rot };
  save.buildings.push(rec);
  cancelGhost();
  const b = addBuildingMesh(rec);
  if (b) { b.mesh.scale.setScalar(0.01); b.grow = 0; }
  sfx.build();
  burst(new THREE.Vector3(x, gy + 1, z), '#e8d5b0', 24, 6);
  ringFx(new THREE.Vector3(x, gy, z), '#ffffff', 5);
  banner(`🎉 ${bp.name} 완성!`, bp.sleep ? '여기서도 잘 수 있어요' : '');
  questEvent('build', bp.id);
  if (bp.id.startsWith('custom')) questEvent('buildCustom');
  gainXp(10 + bp.cost.reduce((s, c) => s + c.qty, 0));
  persist();
}
// 집어 든 건물을 치우고 재료를 돌려받는다
function removeGhostBuilding() {
  const b = ghost?.moving;
  if (!b) return;
  ghost.moving = null; cancelGhost();
  b.bp.cost.forEach((c) => addItem(c.item, c.qty, true));
  village.remove(b.mesh); disposeTree(b.mesh);
  placed.splice(placed.indexOf(b), 1);
  const ci = colliders.city.indexOf(b.col); if (ci >= 0) colliders.city.splice(ci, 1);
  const si = save.buildings.indexOf(b.rec); if (si >= 0) save.buildings.splice(si, 1);
  sfx.pickup();
  toast(`🗑 ${b.bp.name} 치움 · 재료를 돌려받았어요`);
  renderHotbar(); persist();
}
// ---- 폰: 손가락으로 끌어 옮기기 ----
function ghostScreen() {
  const v = new THREE.Vector3(ghost.x, ghost.mesh.position.y + Math.min(2, (ghost.mesh.userData.top ?? 2) / 2), ghost.z);
  const dist = v.distanceTo(camera.position);
  v.project(camera);
  if (v.z > 1) return null;
  const r = canvas.getBoundingClientRect();
  const px = r.height / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(1, dist)); // 1m가 화면에서 몇 픽셀인지
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, rad: Math.max(60, Math.min(190, ghost.r * px * 1.15)) };
}
function grabGhost(e) {
  const s = ghostScreen();
  if (!s || Math.hypot(e.clientX - s.x, e.clientY - s.y) > s.rad) return;
  const hit = groundUnder(e.clientX, e.clientY);
  if (hit) ghost.grab = { id: e.pointerId, ox: ghost.x - hit.x, oz: ghost.z - hit.z };
}
function dragGhost(cx, cy) {
  const hit = groundUnder(cx, cy);
  if (hit && ghost?.grab) { ghost.x = hit.x + ghost.grab.ox; ghost.z = hit.z + ghost.grab.oz; }
}
function moveGhostTo(cx, cy) {
  const hit = groundUnder(cx, cy);
  if (hit && ghost) { ghost.x = hit.x; ghost.z = hit.z; sfx.pickup(); }
}
// ---- 지은 건물 다시 집기 ----
function startPick() {
  if (!placed.length || P.area !== 'city') return;
  cancelGhost();
  togglePanel('buildPanel', false);
  editPick = true;
  showBuildHint('pick');
}
function buildingUnder(cx, cy) {
  const ray = aimRay(cx, cy);
  let best = null; let bd = Infinity;
  for (const b of placed) { // 건물 몸통을 직접 가리켰는지
    const hit = _ray.intersectObject(b.mesh, true)[0];
    if (hit && hit.distance < bd) { bd = hit.distance; best = b; }
  }
  if (best) return best;
  const g = groundUnder(cx, cy); // 아니면 가리킨 땅에서 가장 가까운 건물
  if (!g) return null;
  for (const b of placed) { const d = Math.hypot(b.rec.x - g.x, b.rec.z - g.z) - b.col.r; if (d < 1 && d < bd) { bd = d; best = b; } }
  void ray;
  return best;
}
function updatePick() {
  const b = !isTouch && (mouse.on || document.pointerLockElement === canvas) ? buildingUnder(mouse.x, mouse.y) : null;
  if (!b) { if (pickRing) pickRing.visible = false; return; }
  if (!pickRing) {
    pickRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
    pickRing.rotation.x = -Math.PI / 2; pickRing.renderOrder = 5; village.add(pickRing);
  }
  const s = b.col.r + 0.7 + Math.sin(elapsed * 5) * 0.08;
  pickRing.visible = true; pickRing.scale.set(s, s, 1); pickRing.position.set(b.rec.x, heightAt(b.rec.x, b.rec.z) + 0.25, b.rec.z);
}
function pickBuilding(cx, cy) {
  const b = buildingUnder(cx, cy);
  if (!b) { toast('내가 지은 건물을 눌러요.'); return; }
  editPick = false; if (pickRing) pickRing.visible = false;
  sfx.pickup();
  startGhost(b.bp, b);
}
for (const [id, dir] of [['rotLBtn', 1], ['rotateBtn', -1]]) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); rotateGhost(dir); if (ghost) { ghost.spin = dir; ghost.spinT = 0; } });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { if (ghost) ghost.spin = 0; });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
$('cancelBuildBtn').addEventListener('click', cancelGhost);
$('placeBtn').addEventListener('click', placeGhost);
$('removeBuildBtn').addEventListener('click', removeGhostBuilding);
$('editBuildBtn').addEventListener('click', startPick);

$('designForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const req = $('designInput').value.trim();
  if (!req) return;
  const btn = $('designBtn'); const status = $('designStatus');
  btn.disabled = true;
  const shared = aiShared();
  status.textContent = apiKey || shared ? '✏️ Claude가 설계도를 그리는 중... (조금 걸려요)' : '✏️ 체험 모드 설계 중...';
  try {
    const bp = sanitizeBlueprint(await designBuilding({ apiKey, model, shared, request: req }));
    save.custom.push(bp);
    persist();
    $('designInput').value = '';
    status.textContent = `"${bp.name}" 설계 완료! 목록 맨 아래에 들어갔어요.`;
    sfx.quest();
    renderBuildList();
    previewBuilding(bp, true);
  } catch (err) {
    console.error(err);
    status.textContent = `⚠️ ${err instanceof GameAIError ? err.message : '설계에 실패했어요. 다시 해 주세요.'}`;
  } finally {
    btn.disabled = false;
  }
});

// ================= 무인도 별장 =================
// 파도소리 무인도의 별장 터에서 재료와 ✨로 별장을 짓고(4단계), 마당 시설을 들이고, 벽·지붕 색을 고른다. 모양은 js/villa.js
const villaDay = (k) => save.villa.used[k] === save.day; // 오늘 이미 쓴 시설
const villaBonus = () => Math.min(30, 4 + 2 * villaCozy(save.villa)); // 별장에서 자고 난 아침 경험치 보너스(%)
function villaLabel(sp) {
  if (sp.id === 'door') return save.villa.lv ? `${VILLA_LEVELS[save.villa.lv].emoji} 내 별장` : '🔨 별장 짓기';
  if (sp.id === 'hammock') return sp.deco.use;
  return villaDay(sp.id) ? `${sp.deco.emoji} 내일 또 와요` : sp.deco.use;
}
function villaUse(id) {
  if (id === 'door') { sfx.door(); togglePanel('villaPanel', true); return; }
  const d = VILLA_DECOS.find((q) => q.id === id); if (!d) return;
  const at = decoPos(d); const pos = new THREE.Vector3(at.x, VILLA_PLOT.y + 1.2, at.z);
  if (id === 'hammock') {
    if (save.energy >= maxEn()) { toast('🌴 기운이 가득해요. 지금은 안 쉬어도 돼요.'); return; }
    advanceClock(1); save.energy = Math.min(maxEn(), save.energy + 30); sfx.pickup(); floatText(pos, '⚡+30', '#8fe0ff'); toast('🌴 해먹에서 한숨 잤어요. 기운 +30');
    persist(); return;
  }
  if (villaDay(id)) { sfx.fail(); toast(`${d.emoji} 오늘은 이미 했어요. 내일 또 와요!`); return; }
  save.villa.used[id] = save.day;
  if (id === 'fire') { save.energy = Math.min(maxEn(), save.energy + 25); sfx.pickup(); burst(pos, '#ffb13f', 14, 3); floatText(pos, '⚡+25', '#ffd27a'); toast('🔥 모닥불이 따뜻해요. 기운 +25'); }
  else if (id === 'garden') { addItem('당근', 3); if (Math.random() < 0.35) addItem('꽃다발', 1); sfx.pickup(); burst(pos, '#7fd36a', 12, 3); gainStat('vit', 2, true); }
  else if (id === 'bath') { save.hp = maxHp(); save.energy = maxEn(); sfx.sleep(); burst(pos, '#bff4ff', 22, 4); ringFx(new THREE.Vector3(pos.x, VILLA_PLOT.y + 0.4, pos.z), '#bff4ff', 3); toast('♨️ 따뜻한 물에 피로가 싹! 체력·기운 전부 회복'); }
  renderHotbar(); persist();
}
function villaBuild() {
  const next = VILLA_LEVELS[save.villa.lv + 1];
  if (!next || !canPay(next.coins, next.mats)) { sfx.fail(); return; }
  pay(next.coins, next.mats);
  save.villa.lv += 1;
  togglePanel('villaPanel', false);
  villa.apply(save.villa, true);
  { const d = villa.wake; const p = lp(); if (Math.hypot(p.x - villa.center.x, p.z - villa.center.z) < 9) teleport('city', d.x, d.z, d.yaw); } // 새로 선 벽에 끼지 않게 문 앞으로
  const c = new THREE.Vector3(villa.center.x, VILLA_PLOT.y + 1.5, villa.center.z);
  sfx.build(); burst(c, '#e8d5b0', 40, 8); ringFx(new THREE.Vector3(c.x, VILLA_PLOT.y + 0.1, c.z), '#ffffff', 9); shake = 0.3;
  banner(`${next.emoji} ${next.name} 완성!`, next.perk, 'win');
  const lvNow = save.villa.lv;
  setTimeout(() => { gainXp(20 + 10 * lvNow); checkQuestDone(); renderQuests(); persist(); }, 2800); // 완성 알림이 먼저 보이게
  renderHotbar(); persist();
}
function villaBuyDeco(d) {
  if (save.villa.deco.includes(d.id) || !save.villa.lv || !canPay(d.coins, d.mats)) { sfx.fail(); return; }
  const at = decoPos(d);
  for (const b of placed) if (Math.hypot(b.rec.x - at.x, b.rec.z - at.z) < d.r + b.col.r) { sfx.fail(); toast('그 자리에 내가 지은 건물이 있어요.'); return; }
  pay(d.coins, d.mats);
  save.villa.deco.push(d.id);
  villa.apply(save.villa);
  const c = new THREE.Vector3(at.x, VILLA_PLOT.y + 1, at.z);
  sfx.build(); burst(c, '#fff3c4', 20, 5); ringFx(new THREE.Vector3(c.x, VILLA_PLOT.y + 0.1, c.z), '#ffffff', 4);
  { const p = lp(); const dd = Math.hypot(p.x - c.x, p.z - c.z); if (d.r && dd < d.r + 0.6) { const w = villa.wake; teleport('city', w.x, w.z, w.yaw); } }
  toast(`${d.emoji} ${d.name} 완성! 아늑함 ♥${villaCozy(save.villa)}`);
  gainXp(12);
  renderVilla(); renderHotbar(); persist();
}
// 짓기 전에 다 지은 모습을 보여 주고 묻는다
const payList = (coins, mats) => [{ text: `✨ ${save.coins}/${coins}`, ok: save.coins >= coins }, ...Object.entries(mats ?? {}).map(([k, v]) => ({ text: `${ICON[k] ?? ''} ${k} ${save.inventory[k] ?? 0}/${v}`, ok: has(k, v) }))];
function previewVillaLevel() {
  const lv = save.villa.lv + 1; const next = VILLA_LEVELS[lv];
  if (!next) return;
  const m = villa.preview({ lv });
  openPreview({
    title: save.villa.lv ? '이렇게 키울까요?' : '이걸로 지을까요?', name: `${next.emoji} ${next.name}`, desc: next.perk, model: m.group, anims: m.anims,
    costs: payList(next.coins, next.mats), ok: canPay(next.coins, next.mats), yes: save.villa.lv ? '🔨 이렇게 키울게요' : '🔨 이걸로 지을게요', no: '나중에 할래요', onYes: villaBuild,
  });
}
function previewVillaDeco(d) {
  const m = villa.preview({ deco: d.id });
  openPreview({
    title: '이걸 마당에 둘까요?', name: `${d.emoji} ${d.name}`, desc: d.desc, model: m.group, anims: m.anims,
    costs: payList(d.coins, d.mats), ok: canPay(d.coins, d.mats), yes: '🪴 마당에 둘게요', onYes: () => villaBuyDeco(d),
  });
}
function villaPaint(kind, id) {
  if (save.villa[kind] === id) return;
  save.villa[kind] = id; villa.apply(save.villa); sfx.pickup(); renderVilla(); persist();
}
function renderVilla() {
  const V = save.villa; const L = VILLA_LEVELS[V.lv]; const next = VILLA_LEVELS[V.lv + 1];
  setText('villaTitle', V.lv ? `${L.emoji} 내 별장` : '🏝️ 내 별장 터');
  setText('villaSub', V.lv ? `${L.name} · 아늑함 ♥${villaCozy(V)}` : '아무도 없는 섬, 여기가 내 별장 자리!');
  const body = $('villaBody'); body.replaceChildren();
  const h3 = (t) => body.appendChild(el('h3', null, t));
  const short = (coins, mats) => [save.coins < coins ? `✨ ${coins - save.coins}` : '', ...Object.entries(mats ?? {}).filter(([k, v]) => !has(k, v)).map(([k, v]) => `${ICON[k] ?? ''}${k} ${v - (save.inventory[k] ?? 0)}`)].filter(Boolean).join(', ');
  if (V.lv) {
    const h = hourNow(); const canSleep = h >= 18 || h < 5 || save.energy < 30;
    body.appendChild(itemRow({ icon: '🌙', name: '별장에서 푹 자기', desc: canSleep ? `아침에 ⭐ 경험치 +${villaBonus()}% (반나절)` : '저녁 6시부터 잘 수 있어요', right: '무료', disabled: !canSleep, onClick: () => { togglePanel('villaPanel', false); sleep(); } }));
  }
  h3(V.lv ? '🔨 별장 키우기' : '🔨 별장 짓기');
  if (next) {
    body.appendChild(itemRow({ icon: next.emoji, name: V.lv ? `${next.name}(으)로 키우기` : `${next.name} 짓기`, desc: matsText(next.mats), price: next.coins, onClick: previewVillaLevel }));
    const lack = short(next.coins, next.mats);
    body.appendChild(el('p', 'hint', lack ? `모자란 것: ${lack} · 나무와 돌은 이 섬에서도 나와요` : `✨ ${next.perk}`));
  } else body.appendChild(itemRow({ icon: L.emoji, name: L.name, desc: '가장 멋진 별장이에요!', right: '✔', own: true, disabled: true }));
  if (V.lv) {
    h3('🪴 마당 꾸미기');
    for (const d of VILLA_DECOS) {
      const own = V.deco.includes(d.id);
      const row = itemRow({ icon: d.emoji, name: d.name, desc: d.desc, price: d.coins, right: own ? '✔' : undefined, own, disabled: own, onClick: () => previewVillaDeco(d) });
      if (!own) row.querySelector('.txt').appendChild(el('span', 'meta', matsText(d.mats)));
      body.appendChild(row);
    }
    for (const [kind, title, list] of [['wall', '🎨 벽 색', VILLA_WALLS], ['roof', '🎨 지붕 색', VILLA_ROOFS]]) {
      h3(title);
      const row = el('div', 'villa-colors');
      for (const c of list) { const b = el('button', `villa-color${V[kind] === c.id ? ' on' : ''}`); b.type = 'button'; b.title = c.name; b.setAttribute('aria-label', c.name); b.style.background = c.c; b.addEventListener('click', () => villaPaint(kind, c.id)); row.appendChild(b); }
      body.appendChild(row);
    }
  }
  h3('🏗️ 섬에 건물 더 짓기');
  body.appendChild(itemRow({ icon: '🔨', name: '내 건물 짓기', desc: 'Claude가 설계한 건물도 이 섬에 지어요', right: isTouch ? '🔨' : 'B', onClick: () => togglePanel('buildPanel', true) }));
}

// ================= 지도 =================
const MAP_M = 340; const MAP_PX = 2048; const MAP_N = 1100; // 바다 건너 섬까지 보이게
const mapImg = document.createElement('canvas'); // 미니맵용 (땅 + 길·건물)
const terrainImg = document.createElement('canvas'); // 땅 색만 (큰 지도는 길·건물을 그때그때 또렷하게 그린다)
function buildMapImage() {
  mapImg.width = mapImg.height = MAP_PX;
  const g = mapImg.getContext('2d');
  // 땅: 높이를 촘촘히 재고, 북서쪽에서 비추는 빛으로 언덕에 음영을 넣는다
  const N = MAP_N; const step = (MAP_M * 2) / N;
  const H = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = heightAt(-MAP_M + i * step, -MAP_M + j * step);
  const small = terrainImg; small.width = small.height = N;
  const sg = small.getContext('2d'); const img = sg.createImageData(N, N);
  const c = new THREE.Color(); const sea = new THREE.Color('#2f8fd6'); const deep = new THREE.Color('#1f6fb8');
  const lowG = new THREE.Color('#74bd58'); const highG = new THREE.Color('#4f9245'); const rockC = new THREE.Color('#8fa878'); const peak = new THREE.Color('#e4e0d8');
  const sand = new THREE.Color('#f0dfa8'); const soil = new THREE.Color('#b99a62'); const foam = new THREE.Color('#bfe6f7');
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * (N + 1) + i;
    const h = (H[k] + H[k + 1] + H[k + N + 1] + H[k + N + 2]) / 4;
    const x = -MAP_M + (i + 0.5) * step; const z = -MAP_M + (j + 0.5) * step;
    if (h < SEA_Y + 0.05) { c.copy(sea).lerp(deep, Math.min(1, (SEA_Y - h) / 2.2)); if (h > SEA_Y - 0.35) c.lerp(foam, 0.45); }
    else {
      if (h < 0.35 && isBeach(x, z)) c.copy(sand);
      else if (h < 9) c.copy(lowG).lerp(highG, Math.min(1, h / 9));
      else c.copy(rockC).lerp(peak, Math.min(1, (h - 9) / 16));
      if (inFarm(x, z)) c.lerp(soil, 0.35);
      const tint = islandMapTint(x, z, h); if (tint) c.set(tint);
      const sh = ((H[k + 1] - H[k]) + (H[k + N + 1] - H[k])) / step; // 남동쪽으로 오르면 밝게
      c.multiplyScalar(Math.max(0.72, Math.min(1.22, 1 - sh * 0.5)));
    }
    c.convertLinearToSRGB();
    const o = (j * N + i) * 4;
    img.data[o] = Math.min(255, c.r * 255); img.data[o + 1] = Math.min(255, c.g * 255); img.data[o + 2] = Math.min(255, c.b * 255); img.data[o + 3] = 255;
  }
  addRelief(img.data, H, N, step);
  sg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, MAP_PX, MAP_PX);
  const s = MAP_PX / (MAP_M * 2);
  g.setTransform(s, 0, 0, s, MAP_PX / 2, MAP_PX / 2);
  drawMapShapes(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// 지도를 입체적으로: 북서쪽 위에서 비추는 빛으로 비탈에 음영을 한 번 더, 높이 2.5m마다 등고선
function addRelief(data, H, N, step) {
  const L = [-0.55, 0.62, -0.55]; const Ln = Math.hypot(...L); const lx = L[0] / Ln; const ly = L[1] / Ln; const lz = L[2] / Ln;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const k = j * (N + 1) + i;
    const h = H[k]; if (h < SEA_Y + 0.05) continue;
    const ex = (H[k + 1] - H[k - 1]) / (2 * step); const ez = (H[k + N + 1] - H[k - N - 1]) / (2 * step);
    const nl = Math.hypot(ex, 1, ez);
    const lam = (-ex * lx + ly - ez * lz) / nl;
    let m = Math.max(0.62, Math.min(1.28, 0.35 + 0.65 * (lam / ly)));
    const band = Math.floor(h / 2.5);
    if (h > 1 && (Math.floor(H[k + 1] / 2.5) !== band || Math.floor(H[k + N + 1] / 2.5) !== band)) m *= band % 4 === 0 ? 0.7 : 0.84;
    const o = (j * N + i) * 4;
    data[o] = Math.min(255, data[o] * m); data[o + 1] = Math.min(255, data[o + 1] * m); data[o + 2] = Math.min(255, data[o + 2] * m);
  }
}
const mapShade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return `#${c.getHexString()}`; };
// 파쿠르 코스가 바뀌면 미니맵의 발판 모양도 다시 그린다 (땅 색은 그대로)
function redrawMapImage() {
  const g = mapImg.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(terrainImg, 0, 0, MAP_PX, MAP_PX);
  const s = MAP_PX / (MAP_M * 2);
  g.setTransform(s, 0, 0, s, MAP_PX / 2, MAP_PX / 2);
  drawMapShapes(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// 길·숲·도시·건물을 미터 좌표 그대로 그린다 (어떤 배율에서도 또렷하게)
function drawMapShapes(g) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  const circle = (x, z, r) => { g.beginPath(); g.arc(x, z, r, 0, Math.PI * 2); };
  // 숲과 바위 (도시 밖)
  for (const n of nodes) {
    if (n.area !== 'city') continue;
    if (n.type === 'tree') { g.fillStyle = 'rgba(20,60,30,.35)'; circle(n.x + 0.5, n.z + 0.6, 1.5); g.fill(); g.fillStyle = '#3f8f45'; circle(n.x, n.z, 1.5); g.fill(); g.fillStyle = '#5fb05a'; circle(n.x - 0.4, n.z - 0.4, 0.8); g.fill(); }
    else if (n.type === 'rock') { g.fillStyle = 'rgba(30,30,40,.35)'; circle(n.x + 0.4, n.z + 0.5, 1.1); g.fill(); g.fillStyle = '#9a9aa6'; circle(n.x, n.z, 1.1); g.fill(); g.fillStyle = '#c4c4cc'; circle(n.x - 0.3, n.z - 0.3, 0.5); g.fill(); }
  }
  // 흙길 (테두리 + 속)
  const trails = () => {
    for (const t of TRAILS) { g.beginPath(); g.moveTo(t[0][0], t[0][1]); for (const p of t.slice(1)) g.lineTo(p[0], p[1]); g.stroke(); }
    g.beginPath(); g.moveTo(0, 26); g.lineTo(0, 57); g.stroke();
    circle(POND.x, POND.z, POND.r + 4.5); g.stroke();
  };
  g.strokeStyle = '#a58a55'; g.lineWidth = 3.8; trails();
  g.strokeStyle = '#e6d19a'; g.lineWidth = 2.8; trails();
  // 연못과 부두
  g.fillStyle = '#d8c58e'; circle(POND.x, POND.z, POND.r + 0.9); g.fill();
  g.fillStyle = '#4aa3df'; circle(POND.x, POND.z, POND.r); g.fill();
  g.fillStyle = '#7cc3ee'; circle(POND.x - POND.r * 0.25, POND.z - POND.r * 0.25, POND.r * 0.45); g.fill();
  for (const H of HARBORS) { // 항구 부두 (남·동·서·북)
    const R = H.dock;
    g.fillStyle = '#7a4e28'; g.fillRect(R.x1 - 0.3, R.z1 - 0.3, R.x2 - R.x1 + 0.6, R.z2 - R.z1 + 0.6);
    g.fillStyle = '#b98248'; g.fillRect(R.x1, R.z1, R.x2 - R.x1, R.z2 - R.z1);
    g.strokeStyle = 'rgba(80,45,20,.5)'; g.lineWidth = 0.18; g.lineCap = 'butt';
    if (R.z2 - R.z1 > R.x2 - R.x1) for (let z = R.z1 + 1; z < R.z2; z += 1) { g.beginPath(); g.moveTo(R.x1, z); g.lineTo(R.x2, z); g.stroke(); }
    else for (let x = R.x1 + 1; x < R.x2; x += 1) { g.beginPath(); g.moveTo(x, R.z1); g.lineTo(x, R.z2); g.stroke(); }
  }
  // 섬: 뱃길(점선), 부두, 오아시스·포자샘, 발판
  g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.1; g.setLineDash([3, 3.5]);
  for (const I of ISLANDS) { const pts = voyagePath(HARBOR, I).getSpacedPoints(60); g.beginPath(); g.moveTo(pts[0].x, pts[0].z); for (const q of pts) g.lineTo(q.x, q.z); g.stroke(); }
  g.restore();
  for (const I of ISLANDS) {
    const d = I.dock;
    g.fillStyle = '#7a4e28'; g.fillRect(d.x1 - 0.3, d.z1 - 0.3, d.x2 - d.x1 + 0.6, d.z2 - d.z1 + 0.6);
    g.fillStyle = '#b98248'; g.fillRect(d.x1, d.z1, d.x2 - d.x1, d.z2 - d.z1);
    if (I.oasis) { g.fillStyle = I.id === 'shroom' ? '#5fe8d8' : '#4aa3df'; circle(I.oasis.x, I.oasis.z, I.oasis.r); g.fill(); }
  }
  for (const p of isles.plats) { g.fillStyle = 'rgba(40,30,20,.3)'; circle(p.x + 0.3, p.z + 0.4, Math.max(0.8, p.r ?? p.hw)); g.fill(); g.fillStyle = p.bounce ? '#3fa9ff' : '#f0c27a'; circle(p.x, p.z, Math.max(0.8, p.r ?? p.hw)); g.fill(); }
  for (const G of isles.race.gates) { g.fillStyle = '#ffffff'; circle(G.x, G.z, 1.6); g.fill(); g.fillStyle = '#3fa9ff'; circle(G.x, G.z, 1.0); g.fill(); }
  for (const D of ALL_DOCKS) { g.fillStyle = '#fff'; g.save(); g.translate(D.boat.x, D.boat.z); g.rotate(-D.boat.yaw); g.beginPath(); g.ellipse(0, 0, 1.3, 3.2, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
  // 도시: 도로, 차선, 인도 블록, 광장
  g.fillStyle = '#5c5a70'; g.fillRect(CITY.x1 - 0.5, CITY.z1 - 0.5, CITY.x2 - CITY.x1 + 1, CITY.z2 - CITY.z1 + 1);
  g.fillStyle = '#77748a'; g.fillRect(CITY.x1, CITY.z1, CITY.x2 - CITY.x1, CITY.z2 - CITY.z1);
  g.strokeStyle = '#f4e9b8'; g.lineWidth = 0.28; g.setLineDash([1.6, 1.6]);
  for (const x of [-48.25, -24, 24, 48.25]) { g.beginPath(); g.moveTo(x, CITY.z1 + 1); g.lineTo(x, CITY.z2 - 1); g.stroke(); }
  for (const z of [-26.25, 0, 26.25]) { g.beginPath(); g.moveTo(CITY.x1 + 1, z); g.lineTo(CITY.x2 - 1, z); g.stroke(); }
  g.setLineDash([]);
  for (const b of BLOCKS) {
    g.fillStyle = '#b9b0a0'; g.fillRect(b.x1 - 0.3, b.z1 - 0.3, b.x2 - b.x1 + 0.6, b.z2 - b.z1 + 0.6);
    g.fillStyle = b.lawn ? '#7fc466' : '#ddd4bf'; g.fillRect(b.x1, b.z1, b.x2 - b.x1, b.z2 - b.z1);
  }
  g.fillStyle = '#c9b48a'; circle(0, 0, PLAZA_R + 0.5); g.fill();
  g.fillStyle = '#ecd6ac'; circle(0, 0, PLAZA_R); g.fill();
  g.strokeStyle = 'rgba(160,120,70,.5)'; g.lineWidth = 0.25; for (const r of [4.5, 7.5]) { circle(0, 0, r); g.stroke(); }
  g.fillStyle = '#e8f6ff'; circle(0, 0, 3); g.fill(); g.fillStyle = '#59b7e8'; circle(0, 0, 2.3); g.fill();
  // 파쿠르 발판
  for (const p of parkour.platforms) { g.fillStyle = 'rgba(40,30,20,.3)'; circle(p.x + 0.3, p.z + 0.4, Math.max(0.8, (p.r ?? p.hw ?? 1))); g.fill(); g.fillStyle = p.finish ? '#ffd23f' : p.bounce ? '#ff5fa2' : '#ff9f1a'; circle(p.x, p.z, Math.max(0.8, (p.r ?? p.hw ?? 1))); g.fill(); }
  // 건물: 입체로 (남동쪽 그림자 → 앞벽과 창문 → 위로 솟은 지붕과 용마루)
  for (const b of BUILDINGS) {
    const side = b.face === 'E' || b.face === 'W'; const w = side ? b.d : b.w; const d = side ? b.w : b.d;
    const H = (b.h ?? 4.5) * 0.42; const x0 = b.x - w / 2; const z0 = b.z - d / 2;
    g.fillStyle = 'rgba(20,16,36,.34)';
    g.beginPath(); g.moveTo(x0 + w, z0 - H); g.lineTo(x0 + w + H * 0.85, z0 - H * 0.35); g.lineTo(x0 + w + H * 0.85, z0 + d + H * 0.5); g.lineTo(x0 + H * 0.6, z0 + d + H * 0.5); g.lineTo(x0, z0 + d); g.lineTo(x0 + w, z0 + d); g.closePath(); g.fill();
    g.fillStyle = mapShade(b.wall, 0.72); g.fillRect(x0, z0 + d - H, w, H);
    g.fillStyle = 'rgba(255,246,208,.75)';
    const wn = Math.max(1, Math.floor(w / 2.4));
    for (let i = 0; i < wn; i++) g.fillRect(x0 + ((i + 0.5) * w) / wn - 0.35, z0 + d - H * 0.68, 0.7, H * 0.3);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0, z0 + d - 0.18, w, 0.18);
    g.fillStyle = b.roof.c; g.fillRect(x0, z0 - H, w, d);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x0, z0 - H, w, d / 2);
    g.lineWidth = 0.35; g.strokeStyle = 'rgba(15,12,28,.75)'; g.strokeRect(x0, z0 - H, w, d + H);
    g.beginPath(); g.moveTo(x0, z0 + d - H); g.lineTo(x0 + w, z0 + d - H); g.stroke();
    const cz = b.z - H;
    if (b.roof.t === 'gable' || b.roof.t === 'hip' || b.roof.t === 'pagoda') {
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.3; g.beginPath();
      if ((b.roof.dir === 'x') !== side) { g.moveTo(x0 + 0.8, cz); g.lineTo(x0 + w - 0.8, cz); } else { g.moveTo(b.x, cz - d / 2 + 0.8); g.lineTo(b.x, cz + d / 2 - 0.8); }
      g.stroke();
    } else if (b.roof.t === 'dome') { g.fillStyle = 'rgba(255,255,255,.35)'; circle(b.x, cz, Math.min(w, d) * 0.3); g.fill(); }
    // 문 앞 표시
    const P2 = PLACES[b.id]; if (P2 && !b.home) { g.fillStyle = 'rgba(255,246,208,.8)'; circle(P2.x, P2.z, 0.32); g.fill(); }
  }
  // 던전 입구
  for (const gt of Object.values(GATES)) { g.fillStyle = '#e7c8ff'; circle(gt.x, gt.z, 3.1); g.fill(); g.fillStyle = '#7a2ad6'; circle(gt.x, gt.z, 2.6); g.fill(); g.fillStyle = '#12081e'; circle(gt.x, gt.z, 1.4); g.fill(); }
  pets?.drawMap(g); // 꼬리별 쉼터
  g.lineCap = 'butt'; g.lineJoin = 'miter';
}

const mm = $('minimap').getContext('2d');
function dot(x, z, r) { mm.beginPath(); mm.arc(x, z, r, 0, Math.PI * 2); mm.fill(); }
function drawMinimap() {
  const W = 300; const S = W / 2;
  mm.clearRect(0, 0, W, W);
  const { x: px, z: pz } = lp();
  const scale = P.area === 'city' ? 2.6 : D?.circle ? 4.6 : 3.4;
  mm.save();
  mm.beginPath(); mm.arc(S, S, S, 0, Math.PI * 2); mm.clip();
  mm.fillStyle = P.area === 'city' ? '#2f8fd6' : '#1c1a22'; mm.fillRect(0, 0, W, W);
  mm.translate(S, S);
  // 카메라가 보는 방향이 위쪽
  mm.rotate(cam.yaw + Math.PI);
  mm.scale(scale, scale);
  mm.translate(-px, -pz);
  const goal = P.area === 'city' ? goalPos() : null;
  if (P.area === 'city') {
    mm.drawImage(mapImg, -MAP_M, -MAP_M, MAP_M * 2, MAP_M * 2);
    mm.fillStyle = '#c0703a';
    for (const b of placed) dot(b.rec.x, b.rec.z, Math.max(1.5, b.col.r * 0.8));
    mm.fillStyle = '#ffe14a';
    for (const o of orbs) dot(o.position.x, o.position.z, 1.1);
    if (crate) { mm.fillStyle = '#fff38a'; dot(crate.x, crate.z, 2.4); mm.fillStyle = '#ff9f1a'; dot(crate.x, crate.z, 1.3); }
    mm.fillStyle = '#e2533f'; dot(city.tramSt.col.x, city.tramSt.col.z, 2);
    for (const n of residents.list) { if (n.state === 'inside') continue; mm.fillStyle = n.mark.visible ? '#ffd23f' : '#ffffff'; dot(n.x, n.z, 1.5); }
    mm.fillStyle = '#ff5a4a'; dot(car.x, car.z, 1.6);
    mm.fillStyle = '#ff9f1a'; dot(parkour.start.x, parkour.start.z, 1.8);
    if (goal) { mm.strokeStyle = '#ffd23f'; mm.lineWidth = 1.2; mm.beginPath(); mm.arc(goal.x, goal.z, 3 + Math.sin(elapsed * 5) * 0.8, 0, Math.PI * 2); mm.stroke(); mm.fillStyle = '#ffd23f'; dot(goal.x, goal.z, 1.6); }
    if (pin) { mm.strokeStyle = '#4ab8ff'; mm.lineWidth = 1.4; mm.beginPath(); mm.arc(pin.x, pin.z, 3.4 + Math.sin(elapsed * 5) * 0.8, 0, Math.PI * 2); mm.stroke(); mm.fillStyle = '#4ab8ff'; dot(pin.x, pin.z, 2); mm.fillStyle = '#fff'; dot(pin.x, pin.z, 0.8); }
  } else if (D) {
    mm.fillStyle = '#3a3642';
    if (D.circle) dot(0, 0, D.circle); else mm.fillRect(-D.half, -D.half, D.half * 2, D.half * 2);
    if (D.pit) { // 낭떠러지와 발판
      mm.save();
      if (D.circle) { mm.beginPath(); mm.arc(0, 0, D.circle, 0, Math.PI * 2); mm.clip(); }
      mm.fillStyle = '#0b0910'; mm.fillRect(-D.half - 2, -D.pit.hw, D.half * 2 + 4, D.pit.hw * 2);
      mm.restore();
      for (const p of D.pit.platforms) { if (p.off) continue; mm.fillStyle = p.cp ? '#7dff9a' : '#c9b48a'; if (p.r !== undefined) dot(p.x, p.z, p.r); else mm.fillRect(p.x - p.hw, p.z - p.hd, p.hw * 2, p.hd * 2); }
    }
    for (const h of D.hazards) { mm.fillStyle = h.kind === 'lava' ? '#ff6a1a' : '#6ad64a'; dot(h.x, h.z, h.r); }
    mm.fillStyle = '#7a7480';
    for (const c of D.colliders) { if (c.ref || c.h <= 1.2) continue; if (c.hw !== undefined) mm.fillRect(c.x - c.hw, c.z - c.hd, c.hw * 2, c.hd * 2); else dot(c.x, c.z, c.r); }
    mm.fillStyle = '#5bc0ff'; for (const n of nodes) if (n.area === 'dungeon' && n.alive) dot(n.x, n.z, 1);
    mm.fillStyle = '#ffd23f'; for (const c of D.chests) if (!c.open) dot(c.x, c.z, 1.3);
    mm.fillStyle = '#8cf'; dot(D.exit.x, D.exit.z, 2);
    if (D.stairs) { mm.fillStyle = D.stairs.open ? '#7dff9a' : '#ff6a6a'; dot(D.stairs.x, D.stairs.z, 2); }
    for (const m of monsters) { mm.fillStyle = m.userData.boss ? '#c06aff' : '#ff5a5a'; dot(m.position.x, m.position.z, m.userData.boss ? 2.6 : 1.2); }
  }
  mm.restore();
  mm.save(); mm.translate(S, S);
  // 지도 밖 목적지는 가장자리 화살표로 (노랑: 퀘스트, 파랑: 내가 고른 곳)
  for (const [tg, color] of [[goal, '#ffd23f'], [P.area === 'city' ? pin : null, '#4ab8ff']]) {
    if (!tg) continue;
    const vx = scale * (tg.x - px); const vz = scale * (tg.z - pz); const a = cam.yaw + Math.PI;
    const rx = vx * Math.cos(a) - vz * Math.sin(a); const ry = vx * Math.sin(a) + vz * Math.cos(a);
    if (Math.hypot(rx, ry) <= S - 14) continue;
    mm.save(); mm.rotate(Math.atan2(rx, -ry)); mm.translate(0, -(S - 16));
    mm.fillStyle = color; mm.strokeStyle = '#12203a'; mm.lineWidth = 2;
    mm.beginPath(); mm.moveTo(0, -11); mm.lineTo(9, 7); mm.lineTo(-9, 7); mm.closePath(); mm.stroke(); mm.fill();
    mm.restore();
  }
  mm.rotate(cam.yaw - P.facing);
  mm.fillStyle = '#fff'; mm.strokeStyle = '#000'; mm.lineWidth = 3;
  mm.beginPath(); mm.moveTo(0, -12); mm.lineTo(8, 9); mm.lineTo(0, 4); mm.lineTo(-8, 9); mm.closePath(); mm.stroke(); mm.fill();
  mm.restore();
}
// ---- 큰 지도: 휠·두 손가락으로 확대하고 끌어서 옮긴다 ----
const bmC = $('bigmap'); const bm = bmC.getContext('2d');
const mapView = { zoom: 1, cx: 0, cz: 0 };
const MAP_ZMAX = 15;
function fitBigMap() { // 캔버스 화소 수를 실제 화면 크기 × 화소 밀도에 맞춘다
  const r = bmC.getBoundingClientRect();
  if (r.width < 10) return;
  const px = Math.round(Math.min(1800, Math.max(720, r.width * Math.min(window.devicePixelRatio || 1, 3))));
  if (bmC.width !== px) bmC.width = bmC.height = px;
}
function clampMapView() {
  mapView.zoom = clamp(mapView.zoom, 1, MAP_ZMAX);
  const half = MAP_M / mapView.zoom;
  mapView.cx = clamp(mapView.cx, -MAP_M + half, MAP_M - half);
  mapView.cz = clamp(mapView.cz, -MAP_M + half, MAP_M - half);
}
// 화면의 (fx, fz: 0~1) 자리를 붙잡고 확대·축소
function zoomMap(factor, fx = 0.5, fz = 0.5) {
  const span = (MAP_M * 2) / mapView.zoom;
  const wx = mapView.cx + (fx - 0.5) * span; const wz = mapView.cz + (fz - 0.5) * span;
  mapView.zoom = clamp(mapView.zoom * factor, 1, MAP_ZMAX);
  const span2 = (MAP_M * 2) / mapView.zoom;
  mapView.cx = wx - (fx - 0.5) * span2; mapView.cz = wz - (fz - 0.5) * span2;
  clampMapView(); drawBigMap();
}
function centerMapOnMe() { const p = lp(); if (P.area !== 'city') return; mapView.cx = p.x; mapView.cz = p.z; if (mapView.zoom < 4.5) mapView.zoom = 4.5; clampMapView(); drawBigMap(); }
function mapWorldAt(clientX, clientY) {
  const r = bmC.getBoundingClientRect(); const span = (MAP_M * 2) / mapView.zoom;
  return { x: mapView.cx + ((clientX - r.left) / r.width - 0.5) * span, z: mapView.cz + ((clientY - r.top) / r.height - 0.5) * span };
}
function drawBigMap() {
  if (!panelOpen('mapPanel')) return;
  setText('mapHere', P.area === 'city' ? `📍 지금 ${zoneAt(lp().x, lp().z)}` : `📍 지금 ${$('mapLabel').textContent}`);
  fitBigMap(); clampMapView();
  const W = bmC.width; const zm = mapView.zoom;
  const cssW = bmC.getBoundingClientRect().width || 570;
  const k = (W / (cssW * 1.263)) * clamp(cssW / 570, 0.72, 1); // 글자·표시 크기는 화면에 보이는 크기에 맞춘다
  const s = (W / (MAP_M * 2)) * zm;
  const X = (v) => W / 2 + (v - mapView.cx) * s; const Z = (v) => W / 2 + (v - mapView.cz) * s;
  const seen = (x, z, pad = 20) => X(x) > -pad * k && X(x) < W + pad * k && Z(z) > -pad * k && Z(z) < W + pad * k;
  bm.setTransform(1, 0, 0, 1, 0, 0);
  bm.clearRect(0, 0, W, W);
  bm.imageSmoothingEnabled = true; bm.imageSmoothingQuality = 'high';
  const src = MAP_N / zm; const u = MAP_N / (MAP_M * 2);
  bm.drawImage(terrainImg, (mapView.cx + MAP_M) * u - src / 2, (mapView.cz + MAP_M) * u - src / 2, src, src, 0, 0, W, W);
  bm.setTransform(s, 0, 0, s, W / 2 - mapView.cx * s, W / 2 - mapView.cz * s);
  drawMapShapes(bm);
  bm.setTransform(1, 0, 0, 1, 0, 0);
  bm.textAlign = 'center'; bm.textBaseline = 'middle'; bm.lineJoin = 'round';
  const grow = 1 + Math.min(zm - 1, 3) * 0.14; // 확대하면 글자도 조금 커진다
  // 이름표는 먼저 그린 것과 겹치면 그리지 않는다 (확대하면 자리가 생겨서 더 많이 보인다)
  const boxes = [];
  const text = (t, x, z, size, fill = '#fff', dy = 0) => {
    if (!seen(x, z, 80)) return false;
    const px = size * k * grow;
    bm.font = `900 ${px}px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
    const hw = bm.measureText(t).width / 2 + 3 * k; const hh = px * 0.62;
    let cx = X(x); const cy = Z(z) + dy * k * grow;
    if (cx > 0 && cx < W) cx = Math.min(W - hw - 2 * k, Math.max(hw + 2 * k, cx)); // 지도 끝에 있는 섬 이름이 잘리지 않게
    for (const b of boxes) if (Math.abs(b[0] - cx) < b[2] + hw && Math.abs(b[1] - cy) < b[3] + hh) return false;
    boxes.push([cx, cy, hw, hh]);
    bm.lineWidth = 3.5 * k; bm.strokeStyle = 'rgba(18,14,30,.85)';
    bm.strokeText(t, cx, cy); bm.fillStyle = fill; bm.fillText(t, cx, cy);
    return true;
  };
  { const g0 = goalPos(); if (g0) text('❗', g0.x, g0.z, 14, '#ffd23f'); } // 미션 목적지는 가장 먼저 자리 잡는다
  for (const b of BUILDINGS) {
    if (b.home && !b.mine) { if (zm >= 3) text(b.emoji, b.x, b.z, 13); continue; }
    const names = s * (b.face === 'E' || b.face === 'W' ? b.d : b.w) > 62 * k; // 건물이 이름이 들어갈 만큼 크게 보일 때만 이름
    text(b.emoji, b.x, b.z, 14, '#fff', names ? -7 : 0);
    if (names) text(b.name, b.x, b.z, 10, '#fff', 8);
  }
  if (s > 9 * k) for (const id of ['flower', 'skewer']) { const p = PLACES[id]; text(p.emoji, p.x, p.z, 11); }
  for (const [name, x, z] of MAP_LABELS) {
    const small = name.includes('거리') || name.includes('가') || name.includes('터') || name.includes('광장');
    if (small && name !== '내 집터' && s > 4.2 * k) continue; // 가게 이름이 보일 만큼 확대하면 거리 이름은 뺀다
    if (small && zm >= 1.8 && name === '반딧불 광장') { text(name, x, z + 7.5, 11, '#fff8d8'); continue; }
    text(name, x, z + (name === '반딧불 광장' ? 5 : 0), small ? 11 : 15, '#fff8d8');
  }
  text(`${SKY.emoji} ${save.isles.seen.includes('sky') ? SKY.name : '❔'}`, SKY.x, SKY.z, 15, '#dff0ff');
  text(`🤿 ${REEF.name}`, REEF.x, REEF.z, 13, '#dff0ff'); // 하늘섬은 아이콘 하나로만
  for (const I of ISLANDS) text(`${I.emoji} ${I.name}${save.isles.seen.includes(I.id) ? '' : ' ❔'}`, I.x, I.z - I.r * 0.55, 15, '#fff8d8'); // 섬 이름이 던전 이름보다 먼저 (작은 섬에서 가려지지 않게)
  for (const [id, gt] of Object.entries(GATES)) { const T = DUNGEONS[id]; text(`${T.emoji}${T.name}`, gt.x, gt.z, 12, save.level >= T.lv ? '#e7c8ff' : '#b8a8c8', -20); text(save.dun[id]?.cleared ? '🏆' : `Lv${T.lv}`, gt.x, gt.z, 11, '#ffd27a', 20); }
  for (const b of placed) { bm.fillStyle = '#c0703a'; bm.strokeStyle = '#3a1c0a'; bm.lineWidth = 1.5 * k; bm.beginPath(); bm.arc(X(b.rec.x), Z(b.rec.z), 4 * k * grow, 0, Math.PI * 2); bm.fill(); bm.stroke(); }
  if (crate) text('⭐', crate.x, crate.z, 20);
  for (const I of ISLANDS) {
    if (zm >= 1.6) for (const p of I.pois) text(p.name, p.x, p.z, 10.5, '#fff');
  }
  if (save.villa.lv) text(VILLA_LEVELS[save.villa.lv].emoji, villa.center.x, villa.center.z, 17);
  for (const c of isles.chests) if (!chestOpen(c)) text('🎁', c.x, c.z, 14);
  isles.seaLoot.forEach((L, i) => { if (seaLootReady(i)) text('🧰', L.x, L.z, 12); });
  { const G0 = isles.race.gates[0]; text('🏁', G0.x, G0.z, 14); }
  for (const H of HARBORS) text('⚓', H.land.x + Math.sin(H.boat.yaw) * 5, H.land.z + Math.cos(H.boat.yaw) * 5, 15);
  text('🏃', parkour.start.x + 8, parkour.start.z + 9, 16);
  text('🚗', car.x, car.z, 14);
  text('🚋', city.tram.position.x, city.tram.position.z, 14);
  if (P.area !== 'city') { bm.font = `900 ${18 * k}px sans-serif`; bm.lineWidth = 4 * k; bm.strokeStyle = 'rgba(18,14,30,.85)'; bm.strokeText('던전 탐험 중이에요', W / 2, 30 * k); bm.fillStyle = '#ffd27a'; bm.fillText('던전 탐험 중이에요', W / 2, 30 * k); drawMapScale(W, k, s); return; }
  for (const n of residents.list) {
    if (n.state === 'inside' || !seen(n.x, n.z)) continue;
    const todo = Boolean(save.npcs[n.id].quest);
    if (!todo && s < 3.2 * k) continue; // 멀리서 볼 땐 부탁 있는 주민만
    bm.fillStyle = todo ? '#ffd23f' : 'rgba(255,255,255,.9)'; bm.strokeStyle = 'rgba(0,0,0,.7)'; bm.lineWidth = 1 * k; bm.beginPath(); bm.arc(X(n.x), Z(n.z), (todo ? 3 : 2) * k * grow, 0, Math.PI * 2); bm.fill(); bm.stroke();
    if (s > 9 * k) text(`${n.emoji}${n.name}`, n.x, n.z, 9, '#fff', -11); // 많이 확대하면 주민 이름도
  }
  const goal = goalPos();
  if (goal) { bm.strokeStyle = '#ffd23f'; bm.lineWidth = 3 * k; bm.beginPath(); bm.arc(X(goal.x), Z(goal.z), 10 * k, 0, Math.PI * 2); bm.stroke(); }
  const p = lp();
  if (pin) { // 내가 고른 곳: 길을 따라가는 파란 선과 화살표, 그리고 핀
    const pts = planRoute(p.x, p.z, pin.x, pin.z);
    bm.save();
    bm.lineCap = 'round'; bm.lineJoin = 'round';
    const line = () => { bm.beginPath(); bm.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts.slice(1)) bm.lineTo(X(q[0]), Z(q[1])); bm.stroke(); };
    bm.strokeStyle = 'rgba(255,255,255,.95)'; bm.lineWidth = 7 * k; line();
    bm.strokeStyle = '#1f7fe0'; bm.lineWidth = 4 * k; line();
    // 길 위의 방향 화살표 (화면에서 일정한 간격)
    const gap = 26 * k; let carry = gap * 0.6;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = X(pts[i][0]); const az = Z(pts[i][1]); const bx = X(pts[i + 1][0]); const bz = Z(pts[i + 1][1]);
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
      const ang = Math.atan2(bz - az, bx - ax);
      let d = carry;
      for (; d < L; d += gap) {
        bm.save(); bm.translate(ax + ((bx - ax) * d) / L, az + ((bz - az) * d) / L); bm.rotate(ang);
        bm.fillStyle = '#fff'; bm.strokeStyle = '#0c3f86'; bm.lineWidth = 1.5 * k;
        bm.beginPath(); bm.moveTo(6 * k, 0); bm.lineTo(-4 * k, -5.5 * k); bm.lineTo(-1.5 * k, 0); bm.lineTo(-4 * k, 5.5 * k); bm.closePath(); bm.fill(); bm.stroke();
        bm.restore();
      }
      carry = d - L;
    }
    bm.translate(X(pin.x), Z(pin.z)); bm.scale(k, k);
    bm.fillStyle = '#1f7fe0'; bm.strokeStyle = '#fff'; bm.lineWidth = 3;
    bm.beginPath(); bm.moveTo(0, 0); bm.bezierCurveTo(-16, -18, -12, -34, 0, -34); bm.bezierCurveTo(12, -34, 16, -18, 0, 0); bm.closePath(); bm.stroke(); bm.fill();
    bm.fillStyle = '#fff'; bm.beginPath(); bm.arc(0, -22, 5, 0, Math.PI * 2); bm.fill();
    bm.restore();
    text(`${pin.emoji} ${pin.name}`, pin.x, pin.z, 13, '#bfe6ff', 12);
  }
  bm.save(); bm.translate(X(p.x), Z(p.z)); bm.scale(k, k); bm.rotate(Math.atan2(Math.sin(P.facing), -Math.cos(P.facing)));
  bm.fillStyle = '#ffd23f'; bm.strokeStyle = '#000'; bm.lineWidth = 3;
  bm.beginPath(); bm.moveTo(0, -13); bm.lineTo(9, 10); bm.lineTo(0, 5); bm.lineTo(-9, 10); bm.closePath(); bm.stroke(); bm.fill();
  bm.restore();
  drawMapScale(W, k, s);
}
// 왼쪽 아래 축척 막대와 배율
function drawMapScale(W, k, s) {
  const m = [100, 50, 20, 10, 5].find((v) => v * s < 150 * k) ?? 5;
  const x0 = 14 * k; const y0 = W - 16 * k; const len = m * s;
  bm.save();
  bm.lineCap = 'butt'; bm.strokeStyle = 'rgba(18,14,30,.85)'; bm.lineWidth = 7 * k; bm.beginPath(); bm.moveTo(x0, y0); bm.lineTo(x0 + len, y0); bm.stroke();
  bm.strokeStyle = '#fff'; bm.lineWidth = 3.5 * k; bm.beginPath(); bm.moveTo(x0 + 2 * k, y0); bm.lineTo(x0 + len - 2 * k, y0); bm.stroke();
  bm.textAlign = 'left'; bm.textBaseline = 'bottom'; bm.font = `900 ${12 * k}px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  bm.lineWidth = 4 * k; bm.strokeStyle = 'rgba(18,14,30,.85)'; const label = `${m}m`;
  bm.strokeText(label, x0, y0 - 6 * k); bm.fillStyle = '#fff'; bm.fillText(label, x0, y0 - 6 * k);
  bm.restore();
  setText('mapZoomText', `×${mapView.zoom.toFixed(mapView.zoom < 10 && mapView.zoom % 1 ? 1 : 0)}`);
  $('mapZoomOut').disabled = mapView.zoom <= 1.001; $('mapZoomIn').disabled = mapView.zoom >= MAP_ZMAX - 0.001;
}
// 미니맵을 누르면 큰 지도가 열린다. 큰 지도를 누르면 그곳(가까운 장소가 있으면 그 장소)에 핀을 꽂는다
document.querySelector('.map-wrap').addEventListener('click', () => { sfx.unlock(); togglePanel('mapPanel'); });
function pinAtMap(clientX, clientY) {
  if (P.area !== 'city') { toast('던전 밖에서 쓸 수 있어요.'); return; }
  const { x, z } = mapWorldAt(clientX, clientY);
  let near = null; let nd = Math.max(2.5, 7 / Math.sqrt(mapView.zoom));
  for (const it of finderList()) { const d = Math.hypot(it.x - x, it.z - z); if (d < nd) { nd = d; near = it; } }
  if (near) { setPin(near); return; }
  if (heightAt(x, z) < SEA_Y - 0.3) { setPin({ name: '바다 한가운데', emoji: '🌊', x, z }); if (!P.ride) toast('🌊 바다예요. 부두에서 배나 비행기를 직접 몰아서 가요.'); return; }
  setPin({ name: `${zoneAt(x, z)} 쪽`, emoji: '📌', x, z });
}
{
  // 손가락·마우스: 한 점으로 끌면 옮기기, 두 점이면 벌려서 확대, 짧게 누르면 핀
  const pts = new Map(); let moved = 0; let pinch = 0; let multi = false;
  const frac = (e) => { const r = bmC.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r]; };
  bmC.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [fx, fz] = frac(e);
    const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    zoomMap(Math.exp(-clamp(dy, -240, 240) * 0.0022), fx, fz);
  }, { passive: false });
  bmC.addEventListener('pointerdown', (e) => {
    bmC.setPointerCapture?.(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { moved = 0; multi = false; } else { multi = true; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  bmC.addEventListener('pointermove', (e) => {
    const o = pts.get(e.pointerId); if (!o) return;
    const dx = e.clientX - o.x; const dy = e.clientY - o.y;
    o.x = e.clientX; o.y = e.clientY;
    const r = bmC.getBoundingClientRect(); const span = (MAP_M * 2) / mapView.zoom;
    if (pts.size === 1) {
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6 && mapView.zoom > 1) { mapView.cx -= (dx / r.width) * span; mapView.cz -= (dy / r.height) * span; bmC.classList.add('drag'); drawBigMap(); }
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      mapView.cx -= (dx / 2 / r.width) * span; mapView.cz -= (dy / 2 / r.height) * span;
      if (pinch > 10 && d > 10) zoomMap(d / pinch, ((a.x + b.x) / 2 - r.left) / r.width, ((a.y + b.y) / 2 - r.top) / r.height);
      pinch = d;
    }
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    const single = pts.size === 1 && !multi;
    pts.delete(e.pointerId); bmC.classList.remove('drag');
    if (e.type === 'pointerup' && single && moved <= 6) pinAtMap(e.clientX, e.clientY);
  };
  bmC.addEventListener('pointerup', up); bmC.addEventListener('pointercancel', up);
  $('mapZoomIn').addEventListener('click', () => zoomMap(1.6));
  $('mapZoomOut').addEventListener('click', () => zoomMap(1 / 1.6));
  $('mapZoomMe').addEventListener('click', centerMapOnMe);
  $('mapZoomAll').addEventListener('click', () => { mapView.zoom = 1; clampMapView(); drawBigMap(); });
  window.addEventListener('resize', () => { if (panelOpen('mapPanel')) drawBigMap(); });
}
$('mapSearch').addEventListener('input', renderFinder);
$('mapSearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('mapList').querySelector('.fchip:not(.off)')?.click(); } });
$('pinHud').addEventListener('click', () => clearPin('📍 길 안내를 껐어요.'));
$('pkHud').addEventListener('click', () => { if (pk.on) endParkour('🏃 파쿠르를 그만뒀어요.'); });

// ================= 설정 =================
// 키 상태: ''(확인 전) · checking · ok · bad
let keyState = ''; let keyNote = '';
function renderBadge() {
  const b = $('modeBadge');
  const shared = Boolean(aiShared());
  const leftText = sharedInfo.left != null ? `오늘 ${sharedInfo.left}번 남음` : '';
  b.textContent = shared ? '✨' : !apiKey ? '🧪' : keyState === 'bad' ? '⚠️' : '🤖';
  b.title = shared ? `모두의 Claude · 키 없이도 Claude가 대화·부탁·오늘의 이야기·건물 설계를 해요${leftText ? ` (${leftText})` : ''}`
    : !apiKey ? '체험 모드 (설정에서 API 키를 넣으면 Claude가 대화·부탁·오늘의 이야기·건물 설계를 해요)' : keyState === 'bad' ? `Claude 연결 문제: ${keyNote}` : `Claude · ${model.replace('claude-', '')} · 대화·부탁·오늘의 이야기·건물 설계를 내 키로`;
  b.dataset.label = shared ? '모두의 Claude' : !apiKey ? '체험 모드' : keyState === 'bad' ? 'Claude 연결 문제' : keyState === 'checking' ? 'Claude 확인 중…' : 'Claude 연결됨';
  b.classList.toggle('live', shared || (Boolean(apiKey) && keyState !== 'bad'));
  const ks = $('keyStatus');
  const sharedNote = shared ? `✨ 키가 없어도 모두의 Claude로 이야기해요.${leftText ? ` ${leftText}${sharedInfo.limit ? ` (하루 ${sharedInfo.limit}번${sharedInfo.user || !cloud.enabled ? '' : ', 로그인하면 더 많이'})` : ''}.` : ''}${sharedInfo.pool != null && sharedInfo.pool <= 20 ? ` 모두의 크레딧이 ${sharedInfo.pool}%쯤 남았어요.` : ''}`
    : SHARED_WHY[sharedInfo.state] ? `🧪 ${SHARED_WHY[sharedInfo.state]} 지금은 체험 모드예요.` : '🧪 지금은 체험 모드예요.';
  ks.textContent = !apiKey ? sharedNote : keyState === 'checking' ? '⏳ 키를 확인하는 중…' : keyState === 'ok' ? `✅ 연결됨 · ${keyNote}` : keyState === 'bad' ? `⚠️ ${keyNote}` : '';
  ks.className = `hint key-status ${apiKey ? keyState : shared ? 'ok' : ''}`;
}
// 키와 모델이 맞는지 확인 (토큰을 쓰지 않는 요청). loud: 결과를 알림으로도 보여 준다
async function verifyKey(loud = true) {
  if (!apiKey) { keyState = ''; keyNote = ''; renderBadge(); refreshShared(); return false; }
  const key0 = apiKey; const model0 = model;
  keyState = 'checking'; renderBadge();
  try {
    const r = await checkKey({ apiKey: key0, model: model0 });
    if (key0 !== apiKey || model0 !== model) return false;
    keyState = 'ok'; keyNote = r.name;
    if (loud) toast(`🤖 Claude 연결 완료 (${r.name})! 주민 대화·이웃의 부탁·오늘의 이야기·건물 설계를 이제 이 키로 해요.`);
  } catch (err) {
    if (key0 !== apiKey || model0 !== model) return false;
    console.error(err);
    keyState = 'bad'; keyNote = err instanceof GameAIError ? err.message : '확인하지 못했어요. 잠시 후 다시 해 주세요.';
    toast(`⚠️ Claude: ${keyNote}`);
  }
  renderBadge();
  return keyState === 'ok';
}
function openSettings(showKeys = false) {
  $('keyInput').value = apiKey;
  $('rememberKey').checked = keyStore.kept;
  $('modelSelect').value = model;
  $('hqCheck').checked = hq;
  $('musicCheck').checked = music.on; $('musicVol').value = Math.round(music.volume * 100); showMusicNow();
  $('keysBox').open = showKeys;
  $('settings').showModal();
  if (showKeys) $('keysBox').scrollIntoView({ block: 'nearest' });
}
$('settingsBtn').addEventListener('click', () => openSettings(false));
// 배경음악은 고르는 대로 바로 들리게 (저장 단추를 기다리지 않는다)
function showMusicNow() { setText('musicNow', music.on && music.volume > 0 ? (music.title ? `♪ ${music.title}` : '') : '꺼짐'); }
$('musicCheck').addEventListener('change', () => { music.setOn($('musicCheck').checked); showMusicNow(); });
$('musicVol').addEventListener('input', () => { music.setVolume($('musicVol').value / 100); showMusicNow(); });
$('saveSettingsBtn').addEventListener('click', () => {
  const changed = $('keyInput').value.trim() !== apiKey || $('modelSelect').value !== model;
  apiKey = $('keyInput').value.trim();
  model = $('modelSelect').value;
  store.set(MODEL_KEY, model);
  if ($('hqCheck').checked !== hq) { hq = $('hqCheck').checked; applyQuality(); }
  store.set(HQ_KEY, hq ? '1' : '0');
  keyStore.save(apiKey, $('rememberKey').checked);
  renderBadge();
  if (changed || keyState === 'bad') verifyKey(true).then((ok) => {
    // 키가 생겼으니, 아직 시작 안 한 이야기책 이야기는 Claude가 새로 써 준다
    const st = save.story;
    if (ok && st && st.by !== 'claude' && !st.done && st.step === 0 && !(save.quest.progs.story > 0)) { save.story = null; ensureStory(true); }
  });
});
$('clearKeyBtn').addEventListener('click', () => { apiKey = ''; keyState = ''; keyNote = ''; $('keyInput').value = ''; keyStore.clear(); renderBadge(); refreshShared(); });
$('newGameBtn').addEventListener('click', () => {
  // 이름은 남기고 처음부터. 로그인 중이면 계정 기록보다 이 새 저장을 쓰게 표시해 둔다
  const f = freshSave(); f.name = save.name; f.savedAt = Date.now();
  reloading = true;
  store.set(SAVE_KEY, JSON.stringify(f)); store.del(OLD_SAVE_KEY);
  if (cloud.user) store.set(FORCE_KEY, cloud.user.id);
  location.reload();
});

// ================= 하루의 하늘 =================
// 게임 시계(0 = 아침 6시)를 하늘 색 시간표(0~1)로 옮긴다: 낮이 길고, 저녁 6시 반부터 노을, 8시 반이면 밤
function skyClock(c) {
  const seg = [[0, 0], [0.52, 0.64], [0.604, 0.76], [0.958, 0.97], [1, 1]];
  for (let i = 0; i < seg.length - 1; i++) {
    if (c <= seg[i + 1][0]) { const [a, A] = seg[i]; const [b, B] = seg[i + 1]; return A + ((c - a) / (b - a)) * (B - A); }
  }
  return 1;
}
const SKYC = [[0.0, '#f6c7a1'], [0.1, '#cfe8f5'], [0.5, '#cfe8f5'], [0.64, '#f7b58a'], [0.74, '#2b2f5a'], [0.96, '#141a33'], [1.0, '#f6c7a1']].map(([a, c]) => [a, new THREE.Color(c)]);
const skyTmp = new THREE.Color();
function skyColor(c) {
  for (let i = 0; i < SKYC.length - 1; i++) {
    const [a, ca] = SKYC[i]; const [b, cb] = SKYC[i + 1];
    if (c >= a && c <= b) return skyTmp.copy(ca).lerp(cb, (c - a) / (b - a));
  }
  return skyTmp.copy(SKYC[0][1]);
}
function nightness(c) {
  if (c < 0.64) return c < 0.03 ? 0.3 * (1 - c / 0.03) : 0;
  if (c < 0.76) return (c - 0.64) / 0.12;
  if (c > 0.97) return 1 - ((c - 0.97) / 0.03) * 0.7;
  return 1;
}
const dunBg = new THREE.Color('#0d0c12');

// 카메라가 벽·건물에 가리지 않게 당기기
let cityTall = [];
function camClip(px, py, pz, tx, ty, tz, cols, minK = 0.14) {
  const N = 14;
  for (let i = 2; i <= N; i++) {
    const t = i / N; const x = px + (tx - px) * t; const z = pz + (tz - pz) * t; const y = py + (ty - py) * t;
    for (const c of cols) {
      if (y > c.h + 0.3) continue;
      if (c.hw !== undefined ? (Math.abs(x - c.x) < c.hw + 0.4 && Math.abs(z - c.z) < c.hd + 0.4) : Math.hypot(x - c.x, z - c.z) < c.r + 0.4) return Math.max(minK, (i - 1.5) / N);
    }
  }
  return 1;
}

// ================= 메인 루프 =================
const timer = new THREE.Timer();
const tmp = new THREE.Vector3();
const FAR_AWAY = { x: 1e5, z: 1e5 };
let elapsed = 0;
let hpRegen = 0;
let saveTimer = 0;
let mapTimer = 0;
let zoneTimer = 0;
let lastZone = '';
let camK = 1;

function step(dt) {
  elapsed += dt;
  save.played += dt;
  coach.update(dt);
  joinTick();
  storyStep(dt); pollQuests(dt);
  P.attackCd = Math.max(0, P.attackCd - dt);
  P.hurtCd = Math.max(0, P.hurtCd - dt);
  P.counter = Math.max(0, (P.counter ?? 0) - dt);
  P.sinceDash = (P.sinceDash ?? 9) + dt;
  P.comboT = Math.max(0, (P.comboT ?? 0) - dt); if (P.comboT <= 0) P.combo = 0;
  P.hitChainT = Math.max(0, (P.hitChainT ?? 0) - dt); if (P.hitChainT <= 0 && P.hits) { P.hits = 0; $('comboHud').classList.add('hidden'); }
  if (P.buffer > 0) { P.buffer -= dt; if (P.attackCd <= 0) { P.buffer = 0; attack(); } }
  updateCharge(dt);
  updateCounterRing();
  updateSwordCarry(dt);
  fovKick *= Math.max(0, 1 - dt * 7);
  P.hazCd = Math.max(0, P.hazCd - dt);
  P.slow = Math.max(0, P.slow - dt);
  for (const k of Object.keys(P.cd)) P.cd[k] = Math.max(0, P.cd[k] - dt);

  // 이동 (카메라 기준)
  let mx = 0; let mz = 0;
  if (!typing() && canAct()) {
    if (keys.has('w') || keys.has('arrowup')) mz += 1;
    if (keys.has('s') || keys.has('arrowdown')) mz -= 1;
    if (keys.has('a') || keys.has('arrowleft')) mx += 1;
    if (keys.has('d') || keys.has('arrowright')) mx -= 1;
    if (joy.x || joy.y) { mx = -joy.x; mz = -joy.y; }
  }
  if (P.area === 'city') parkour.update(elapsed);
  if (P.jumpBuf > 0) P.jumpBuf -= dt; // 미리 누른 점프는 잠깐만 기억한다 (탈것에 타도 시간은 흐른다)
  if (P.area === 'city' && !P.ride && !fading && !dive.on && player.position.y < SKY.y - 20 && player.position.y > SEA_Y + 4 && Math.hypot(player.position.x - SKY.x, player.position.z - SKY.z) < SKY_WALK_R) skyCatch(); // 하늘섬 아래는 바다뿐이라, 이 높이에 있으면 떨어지는 중이다
  if (P.area === 'city' && !P.ride && player.position.y < SEA_Y - 1.6 && Math.hypot(player.position.x, player.position.z) > WORLD_R + 30 && !fading && !dive.on) seaRescue();
  if (dive.on) diveStep(dt);
  boostStep(dt);
  if (P.ride === 'boat') sailStep(dt);
  else if (P.ride === 'sail') sailMove(dt, mx, mz);
  else if (P.ride === 'plane') planeMove(dt, mx, mz);
  else if (P.ride === 'fun') funStep(dt);
  else if (P.ride) { if (P.ride === 'car') driveCar(dt, mx, mz); seatRider(dt); } else {
  const mag = Math.min(1, Math.hypot(mx, mz));
  const run2 = keys.has('shift') || autoRun || (isTouch && mag > 0.92);
  const agiMul = 1 + Math.min(0.3, 0.015 * (stat('agi') - 1)) + buffVal('spd') + perk('spd');
  const speed = (run2 ? 11.2 : 7.6) * mag * agiMul * (P.slow > 0 ? 0.55 : 1) * (P.charge > 0 ? 0.45 : 1);
  let wx = 0; let wz = 0;
  if (mag > 0.08) {
    const fx2 = Math.sin(cam.yaw); const fz2 = Math.cos(cam.yaw);
    const dx = fx2 * mz + fz2 * mx; const dz = fz2 * mz - fx2 * mx;
    const len = Math.hypot(dx, dz);
    P.facing = camLock ? cam.yaw : Math.atan2(dx, dz);
    wx = (dx / len) * speed; wz = (dz / len) * speed;
    P.inDir = { x: dx / len, z: dz / len, t: elapsed };
    P.work = null;
  }
  if (camLock && !P.work && !P.busy) P.facing = cam.yaw;
  if (P.area === 'dungeon' && D?.slippery && P.onGround) { const k = Math.min(1, dt * 2.6); P.vx += (wx - P.vx) * k; P.vz += (wz - P.vz) * k; } else { P.vx = wx; P.vz = wz; }
  if (P.dashT > 0) {
    const q = 1 - P.dashT / DASH_T; // 0 → 1
    const v = 25 - 15 * q * q; // 확 튀어 나갔다가 부드럽게 속도가 줄어든다
    P.dashT -= dt; P.sinceDash = 0;
    P.vx = P.dashX * v; P.vz = P.dashZ * v;
    if (P.dashT <= 0 && mag > 0.08) { P.vx = wx; P.vz = wz; } // 누르던 방향이면 그대로 달려 나간다
    else if (Math.random() < 0.5) burst(player.position.clone().add(new THREE.Vector3(0, 0.25, 0)), '#e8e0d0', 1, 1.2);
  }
  if (P.lunge) { P.lunge.t -= dt; P.vx = P.lunge.vx; P.vz = P.lunge.vz; if (P.lunge.t <= 0) P.lunge = null; }
  const prev = lp();
  const nearPk = P.area === 'city' && Math.hypot(prev.x - PARKOUR.x, prev.z - PARKOUR.z) < PARKOUR.r + 5;
  const plats = nearPk ? parkour.platforms : P.area === 'city' ? isles.near(prev.x, prev.z) : P.area === 'dungeon' && D?.pit ? D.pit.platforms : null; // 올라설 수 있는 발판 (파쿠르 놀이터·섬·던전 낭떠러지)
  if (plats && P.plat?.move && P.onGround) { player.position.z += P.plat.dz; player.position.x += P.plat.dx ?? 0; } // 움직이는 발판이 나를 싣고 간다
  const moving = mag > 0.08 || P.dashT > 0 ? Math.hypot(P.vx, P.vz) : 0;
  { // v5.15: 구르기·구른 뒤 찌르기는 한 프레임에 벽 두께보다 멀리 가서, 벽 속 깊이 들어갔다가 건너편으로 밀려 나갔다(화면이 느릴수록 잘 뚫림). 짧은 걸음으로 나눠 걸음마다 벽에 막히게 한다. 공격 판정은 따로라서 그대로 벽 너머까지 닿는다
    const sx = P.vx * dt; const sz = P.vz * dt;
    const n = Math.min(8, Math.max(1, Math.ceil(Math.hypot(sx, sz) / SUBSTEP)));
    let px = prev.x; let pz = prev.z;
    for (let i = 0; i < n; i++) {
      player.position.x += sx / n; player.position.z += sz / n;
      resolveCollisions(player.position, px, pz);
      px = player.position.x - ox(); pz = player.position.z;
    }
  }
  const y0 = player.position.y;
  if (plats) { // 발판 옆면은 막힌다 (발이 윗면 가까이 닿으면 올라선다)
    for (const p of plats) {
      if (p.off || y0 >= p.top - 0.55 || y0 + 1.6 <= p.bot) continue;
      [player.position.x, player.position.z] = pushOut(player.position.x, player.position.z, 0.4, [p]);
    }
  }
  if (P.area === 'dungeon' && D?.pit && y0 < -0.25) { // 낭떠러지 아래로 떨어지면 벽을 타고 올라올 수 없다
    const lim = D.pit.hw - 0.45; player.position.z = Math.max(-lim, Math.min(lim, player.position.z));
  }
  const { x: lx, z: lz } = lp();
  let g = groundAt(lx, lz); let plat = null; let ceil = Infinity;
  if (P.area === 'dungeon' && D?.pit?.inPit(lx, lz)) g = -60;
  if (plats) {
    for (const p of plats) {
      if (p.off) continue; // 깜빡여서 사라진 발판
      const ex = p.r !== undefined ? Math.hypot(lx - p.x, lz - p.z) - p.r : Math.max(Math.abs(lx - p.x) - p.hw, Math.abs(lz - p.z) - p.hd); // 가장자리에서 밖으로 나간 거리
      if (ex > EDGE) continue;
      if (p.top <= y0 + 0.55) { if (p.top > g) { g = p.top; plat = p; } }
      else if (ex <= 0 && y0 < p.bot) ceil = Math.min(ceil, p.bot - HEAD); // 머리 위에 발판이 있다
    }
  }
  const wasGround = P.onGround; P.lowCeil = ceil - y0 < 0.25; // 머리 바로 위가 막혀 있으면 뛰지 않는다
  if (dive.on) { P.vy -= (P.vy > -2.6 ? 7 : 0) * dt; player.position.y += P.vy * dt; } else {
    // v5.13: 화면이 느려도(프레임이 낮아도) 점프 높이·거리가 같게, 한 프레임 안의 움직임을 정확히 계산한다 (오르다 꼭대기를 지나면 그 뒤는 내려가는 중력으로).
    // 도시: 뛰는 속도 12, 중력 오를 때 38 / 내려올 때 56 → 높이 1.89, 체공 0.58초. 던전: 12.5, 36/52 → 높이 2.17
    const dun = P.area === 'dungeon'; const gUp = dun ? 36 : 38; const gDn = dun ? (P.plunge ? 0 : 52) : 56;
    let t = dt;
    if (P.vy > 0) { const tu = Math.min(t, P.vy / gUp); player.position.y += P.vy * tu - 0.5 * gUp * tu * tu; P.vy -= gUp * tu; t -= tu; if (t > 0) P.vy = 0; }
    if (t > 0) { player.position.y += P.vy * t - 0.5 * gDn * t * t; P.vy -= gDn * t; }
  }
  if (player.position.y > ceil && player.position.y > y0) { player.position.y = Math.max(y0, ceil); if (P.vy > 0) P.vy = -1; } // 머리가 발판 밑에 닿았다
  // 내리막을 달릴 때 한 프레임에 땅이 꺼지는 만큼은 붙어서 간다 (느린 화면·구르기에서 공중으로 뜨지 않게)
  const stick = wasGround && P.vy <= 0 ? Math.min(0.7, Math.max(0.3, Math.hypot(P.vx, P.vz) * dt * 1.1 + 0.05)) : 0.3;
  if (player.position.y <= g) {
    if (!P.onGround && P.vy < -8) { sfx.land(); burst(player.position.clone(), '#d8c9a8', 5, 2); player.userData.land = 1; }
    player.position.y = g; P.vy = 0; P.onGround = true;
    if (P.plunge) plungeLand();
  } else if (player.position.y > g + stick) P.onGround = false;
  else if (P.vy <= 0) { player.position.y = g; P.vy = 0; P.onGround = true; } // 내리막에서 붙어 걷기
  P.plat = P.onGround ? plat : null;
  if (P.plat && !(P.plat.hw >= 3)) P.platAt = elapsed;
  if (P.plat?.bounce) { // 통통 발판
    P.vy = P.plat.bounce; P.onGround = false; P.plat.squash = 1; P.plat = null;
    sfx.boing(); burst(player.position.clone(), '#7fe0ff', 8, 4);
  }
  // 점프 판정: 땅을 떠난 지 얼마 안 됐으면 아직 뛸 수 있고, 미리 누른 점프는 땅에 닿자마자 뛴다
  if (P.onGround) P.coyote = COYOTE; else if (P.vy > 0.5 || P.plunge || dive.on) P.coyote = 0; else P.coyote = (P.coyote ?? 0) - dt;
  if (P.onGround && !dive.on && P.jumpBuf > 0) jump();
  let diff = P.facing - player.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  if (P.spinT > 0) { P.spinT -= dt; player.rotation.y += dt * 26; } else player.rotation.y += diff * Math.min(1, dt * (P.area === 'dungeon' ? 28 : 18));
  animateHumanoid(player, moving, dt, !P.onGround, { vy: P.vy, turn: P.spinT > 0 ? 0 : diff, roll: P.dashT > 0 ? Math.min(1, 1 - P.dashT / DASH_T) : null });
  if (dive.on) swimPose(dt, dive.kickCd > -0.2 ? 12 : moving);
  // 일하는 자세: 채집 중엔 계속 휘두르고 몸을 숙인다
  if (P.work) {
    const w = P.work;
    const d = Math.hypot(w.x - lx, w.z - lz) - w.col.r;
    if (!w.alive || d > 2.8 || !canAct()) P.work = null;
    else if (P.attackCd <= 0) hitNode(w);
  }
  const ub = player.userData.body;
  const lean = P.work ? 0.15 + Math.sin(elapsed * 12) * 0.03 : P.busy ? 0.12 : 0;
  if (!(P.dashT > 0)) ub.rotation.x += (lean - ub.rotation.x) * Math.min(1, dt * 10); // 구르는 동안은 models.js가 한 바퀴 돌린다
  if (P.busy && !P.work) { player.userData.armR.rotation.x = -1.3 + Math.sin(elapsed * 6) * 0.08; player.userData.armL.rotation.x = -1.2; }
  if (moving && P.onGround) { P.stepT += dt * moving; if (P.stepT > 2.6) { P.stepT = 0; sfx.step(); } }
  }
  const { x: lx, z: lz } = lp();

  // 상호작용 안내
  currentTarget = canAct() ? nearestInteractable() : null;
  const t = currentTarget;
  // 가게·지도 같은 창이나 도움말이 떠 있을 땐 말풍선이 그 위에 겹치지 않게 숨긴다
  const showT = Boolean(t && !ghost && !editPick && !pv.open && !PANELS.some((id) => (id !== 'invPanel' || isTouch) && panelOpen(id)) && !$('menuRow').classList.contains('open') && $('dialog').classList.contains('hidden'));
  if (showT) {
    $('prompt').classList.remove('hidden');
    $('prompt').classList.toggle('quiet', t.kind === 'node' || t.kind === 'fish' || t.kind === 'leave' || t.kind === 'boatfast' || t.kind === 'funleave' || (t.kind === 'isleChest' && chestOpen(t.chest)) || Boolean(t.quiet)); // 늘 하던 일은 작게
    setText('promptText', t.kind === 'node' ? `${t.label} (${isTouch ? '⚔️' : '클릭'})` : t.label);
    const hf = t.kind === 'surface' && dive.hold > 0; $('prompt').classList.toggle('holdfill', hf); if (hf) $('prompt').style.setProperty('--hold', `${Math.min(100, Math.round(dive.hold / DIVE_HOLD * 100))}%`);
  } else $('prompt').classList.add('hidden');
  // E 안내는 화면 아래가 아니라 대상 머리 위에 말풍선으로 띄운다 (3D 표시 자리를 화면 좌표로 옮김)
  targetMark.visible = false;
  if (showT) {
    if (t.kind === 'node') targetMark.position.set(t.node.x + ox(), t.node.y + (t.node.type === 'tree' ? 5.4 : 2.6), t.node.z);
    else if (t.kind === 'npc') targetMark.position.set(t.npc.mesh.position.x, t.npc.mesh.position.y + 3.3, t.npc.mesh.position.z);
    else if (t.kind === 'chest') targetMark.position.set(t.chest.x + DUNGEON_X, 2.2, t.chest.z);
    else if (t.kind === 'car') targetMark.position.set(car.x, car.mesh.position.y + 3.2, car.z);
    else if (t.kind === 'ferry') targetMark.position.set(t.dock.boat.x, SEA_Y + 3.4, t.dock.boat.z);
    else if (t.kind === 'isleChest') targetMark.position.set(t.chest.x, t.chest.y + 2, t.chest.z);
    else if (t.kind === 'ride') targetMark.position.set(t.ride.board.x, heightAt(t.ride.board.x, t.ride.board.z) + 3.2, t.ride.board.z);
    else if (t.kind === 'tram') targetMark.position.set(city.tram.position.x, 5.4, city.tram.position.z);
    else if (t.pos) targetMark.position.set(t.pos.x, t.pos.y, t.pos.z);
    else targetMark.position.set(player.position.x, player.position.y + 3.7, player.position.z);
    targetMark.position.y += Math.sin(elapsed * 6) * 0.12;
    placePrompt(targetMark.position);
  }
  // 가방은 오른쪽 구석의 작은 목록이라 화면을 어둡게 하지 않는다
  document.body.classList.toggle('panel-open', PANELS.some((id) => id !== 'invPanel' && panelOpen(id)));
  $('invBtn').classList.toggle('on', panelOpen('invPanel'));
  autoCamLock();
  if (dialogNpc && Math.hypot(dialogNpc.x - lx, dialogNpc.z - lz) > 6.5) closeDialog();
  if (panelOpen('placePanel') && placeId && (P.area !== 'city' || Math.hypot(PLACES[placeId].x - lx, PLACES[placeId].z - lz) > 6)) $('placePanel').classList.add('hidden');

  // 채집물·지은 건물
  for (const n of nodes) {
    if (n.shake > 0) { n.shake -= dt; n.mesh.rotation.z = Math.sin(n.shake * 60) * 0.07; if (n.shake <= 0) n.mesh.rotation.z = 0; }
    if (!n.alive && n.respawn !== Infinity) { n.respawn -= dt; if (n.respawn <= 0) { reviveNode(n); n.base = n.mesh.scale.x; n.mesh.scale.setScalar(0.01); n.grow = 0; } }
    if (n.grow !== undefined) { n.grow = Math.min(1, n.grow + dt * 1.5); n.mesh.scale.setScalar(0.01 + n.grow * (n.base - 0.01)); if (n.grow >= 1) delete n.grow; }
  }
  for (const b of placed) {
    if (b.grow === undefined) continue;
    b.grow = Math.min(1, b.grow + dt * 2.5);
    const s = b.grow * (1 + Math.sin(b.grow * Math.PI) * 0.12);
    b.mesh.scale.set(s, s, s);
    if (b.grow >= 1) { b.mesh.scale.setScalar(1); delete b.grow; }
  }

  // 하루
  save.clock += dt / DAY_SECONDS;
  if (save.clock >= 1) { save.clock -= 1; save.day += 1; newDay(P.area !== 'city'); toast(`☀️ 날이 밝았어요. ${save.day}일차!`); }
  const hour = hourNow();
  const sc = skyClock(save.clock);
  const night = nightness(sc);

  if (P.area === 'city') {
    residents.update(dt, hour, elapsed, { x: lx, z: lz }, onGreet, camera.position);
    city.update(dt, elapsed, night, P.ride === 'tram' ? null : { x: lx, z: lz }, () => { sfx.bell(); });
    if (P.ride === 'tram') seatRider(dt);
    car.mesh.userData.lamp.emissiveIntensity = 0.3 + night * 3.2;
    updateIsles(dt, night);
    updateParkour(dt, lx, lz);
    updatePin(lx, lz);
    updateRoute(dt, lx, lz);
    // 별조각
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.rotation.y += dt * 2; o.position.y = o.userData.base + Math.sin(elapsed * 3 + i) * 0.2;
      if (Math.hypot(o.position.x - player.position.x, o.position.z - player.position.z) < 1.5 && Math.abs(o.position.y - player.position.y - 1) < 2) {
        village.remove(o); orbs.splice(i, 1);
        sfx.coin();
        burst(o.position.clone(), '#ffe14a', 10, 4);
        addCoins(3, o.position.clone().add(new THREE.Vector3(0, 1, 0)));
        gainXp(2);
      }
    }
    if (crate) crate.star.rotation.y += dt * 2;
    updateNight(dt, elapsed); updateQuestCard(dt, lx, lz); updateErrands(dt, elapsed, lx, lz);
    // 목적지 빛기둥
    const goal = goalPos();
    beacon.visible = Boolean(goal) && Math.hypot(goal.x - lx, goal.z - lz) > 3.5;
    if (goal) {
      beacon.position.set(goal.x, heightAt(goal.x, goal.z), goal.z);
      const rs = 1 + Math.sin(elapsed * 4) * 0.15; beacon.userData.ring.scale.set(rs, rs, 1);
      beacon.userData.mark.position.y = 4.4 + Math.sin(elapsed * 3) * 0.25;
    }
    // 배달 시간
    if (job) {
      job.t -= dt;
      const jh = $('jobHud'); jh.classList.remove('hidden');
      setText('jobHud', `📦 ${job.emoji} ${job.name}까지 ${Math.max(0, Math.ceil(job.t))}초`);
      if (job.t <= 0) failDelivery('📦 너무 늦었어요... 소포는 우체국에 돌려줬어요.');
    }
    // 지역 이름
    zoneTimer -= dt;
    if (zoneTimer <= 0) {
      zoneTimer = 0.5;
      const z = zoneAt(lx, lz);
      if (z !== lastZone) {
        const first = lastZone === '';
        lastZone = z;
        setText('mapLabel', z);
      }
    }
    hpRegen += dt;
    if (hpRegen > 1.5) { hpRegen = 0; save.hp = Math.min(maxHp(), save.hp + Math.max(1, Math.round(maxHp() * 0.01))); }

    const horizon = skyColor(sc);
    scene.background = horizon;
    scene.fog.color.copy(horizon); scene.fog.near = 80; scene.fog.far = 240;
    if (dive.on) { scene.background = SEA_BG; scene.fog.color.copy(SEA_BG); scene.fog.near = 3; scene.fog.far = 62; }
    const sunDir = sky.update(dt, sc, night, player.position, horizon);
    starDome.update(dt, !dive.on, night, player.position, hourNow(), renderer.getPixelRatio());
    sun.position.copy(player.position).addScaledVector(sunDir, 90);
    sun.intensity = 2.6 * (1 - night) + 0.12;
    hemi.intensity = 1.0 * (1 - night) + 0.42;
    hemi.color.set(night > 0.5 ? '#8fa0ff' : '#dff2ff');
    sun.color.set(sc > 0.55 && sc < 0.76 ? '#ffb27a' : '#fff4dc');
    scene.environmentIntensity = 0.08 * (1 - night) + 0.03;
    torch.color.set('#ffb25a');
    torch.intensity = night * 4; torch.distance = 26;
    bloom.threshold = 1.5 + 1.7 * (1 - night); bloom.strength = 0.3 + 0.15 * night; // 낮엔 밝은 바닥이 번지지 않게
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
    setBuildNight(night);
    grassField?.update(elapsed);
    water?.update(elapsed);
  } else if (D) {
    $('pinHud').classList.add('hidden');
    residents.update(dt, hour, elapsed, FAR_AWAY, null);
    updateMonsters(dt);
    updateArena(dt);
    if (run.train) { drill.tick(dt); if (Math.floor(elapsed * 2) !== Math.floor((elapsed - dt) * 2)) updateDunHud(); }
    if (run.autoExit > 0) { run.autoExit -= dt; if (run.autoExit <= 0 && !fading) leaveDungeon(); }
    updatePit(dt);
    // 위험 지대
    for (let i = D.hazards.length - 1; i >= 0; i--) {
      const h = D.hazards[i];
      if (h.temp) { h.life -= dt; h.mesh.material.opacity = Math.min(0.6, h.life * 0.6); if (h.life <= 0) { dungeon.remove(h.mesh); h.mesh.geometry.dispose(); h.mesh.material.dispose(); D.hazards.splice(i, 1); continue; } }
      if (Math.hypot(lx - h.x, lz - h.z) < h.r && player.position.y < 0.5) {
        if (h.kind === 'lava') { if (P.hazCd <= 0) { P.hazCd = 0.7; hurt(Math.round(5 * monDmgScale(D.T.lv))); burst(player.position.clone(), '#ff7a1a', 8, 4); } }
        else { P.slow = 0.4; if (P.hazCd <= 0) { P.hazCd = 1; hurt(Math.round(2 * monDmgScale(D.T.lv))); burst(player.position.clone(), '#8aff5a', 6, 3); } }
      }
    }
    D.update(elapsed);
    scene.background = dunBg;
    scene.fog.color.copy(dunBg); scene.fog.near = 14; scene.fog.far = D.layout === 'tower' ? 70 : 58;
    sun.intensity = 0.3; hemi.intensity = D.layout === 'arena' ? 1.0 : 0.85; hemi.color.set('#8a90b0');
    scene.environmentIntensity = 0.1;
    torch.intensity = 8; torch.distance = 38;
    bloom.threshold = 0.95; bloom.strength = 0.5;
    sun.position.copy(player.position).add(new THREE.Vector3(10, 40, 10));
  }
  updateShots(dt);
  updateFx(dt);
  skills.update(dt, elapsed); // v5.27 새 기술 이펙트·버프
  treasure.update(dt, elapsed); // 숨은 보물 반짝임·도감 보상 꾸밈
  events.update(dt, elapsed); // 오늘의 행사·도장 꾸밈
  torch.position.set(player.position.x, player.position.y + 3, player.position.z);
  sun.target.position.copy(player.position);

  // 카메라 (땅·벽·건물에 안 박히게)
  shake = Math.max(0, shake - dt);
  const hx = player.position.x; const hy = player.position.y + 2; const hz = player.position.z;
  tmp.set(hx - Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, hy + Math.sin(cam.pitch) * cam.dist, hz - Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
  const o = ox();
  let k = 1;
  if (P.area === 'dungeon' && D) {
    k = Math.min(camClip(hx - o, hy, hz, tmp.x - o, tmp.y, tmp.z, D.camCols), camClip(hx - o, hy, hz, tmp.x - o, tmp.y, tmp.z, D.camRocks, 0.34));
    // 바깥 벽 밖이나 나가는 문 뒤로는 못 나간다
    for (let i = 0; i < 9 && k > 0.15; i++) {
      const cx = hx - o + (tmp.x - o - (hx - o)) * k; const cz = hz + (tmp.z - hz) * k;
      const out = (D.circle ? Math.hypot(cx, cz) > D.circle - 0.8 : D.layout === 'cave' && Math.max(Math.abs(cx), Math.abs(cz)) > D.half - 1.5)
        || (cz > D.start.z + 2 && Math.abs(cx - D.start.x) < 5);
      if (!out) break;
      k -= 0.1;
    }
  } else k = camClip(hx, hy, hz, tmp.x, tmp.y, tmp.z, cityTall, 0.24);
  camK = k < camK ? k : camK + (k - camK) * Math.min(1, dt * 4);
  if (camK < 1) { tmp.x = hx + (tmp.x - hx) * camK; tmp.y = hy + (tmp.y - hy) * Math.max(camK, 0.5); tmp.z = hz + (tmp.z - hz) * camK; }
  if (P.area === 'city') { const gh = heightAt(tmp.x, tmp.z) + 1.2; if (tmp.y < gh) tmp.y = gh; }
  { const fv = (isTouch ? 62 : 55) - fovKick; if (Math.abs(camera.fov - fv) > 0.01) { camera.fov = fv; camera.updateProjectionMatrix(); } }
  if (P.snapCam) { camera.position.copy(tmp); P.snapCam = false; camK = k; } else camera.position.lerp(tmp, Math.min(1, dt * 10));
  if (shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake));
  camera.lookAt(hx, player.position.y + 2.1, hz);

  updateGhost(dt);
  updateHud();
  // 기술 쿨타임
  $('skDash').lastElementChild.style.height = `${(P.cd.dash / SKILLS.dash.cd) * 100}%`;
  for (let i = 0; i < SLOTS; i++) {
    const sk = skills.slotSkill(i); const k = sk ? Math.min(1, P.cd[sk] / SKILLS[sk].cd) : 0;
    const pc = Math.round(k * 100);
    if (cdShown[i] === pc) continue;
    cdShown[i] = pc; $(SLOT_BTN[i]).lastElementChild.style.height = `${pc}%`; $(SLOT_TBTN[i]).style.setProperty('--cd', k.toFixed(2));
  }
  document.body.classList.toggle('skills-off', skillsOff());
  mapTimer += dt;
  if (mapTimer > 0.1) { mapTimer = 0; drawMinimap(); if (panelOpen('mapPanel') && Math.floor(elapsed * 2) % 2 === 0) drawBigMap(); }

  eggs.update(dt, elapsed); // 숨은 이스터에그 (주민이 자리를 잡은 뒤에 돌아야 한다)
  pets.update(dt, elapsed); // 펫

  saveTimer += dt;
  if (saveTimer > 8) { saveTimer = 0; persist(); }
}

// ================= 배경음악 =================
// 지금 있는 곳과 하는 일에 맞는 곡을 고른다. 곡은 music.js가 부드럽게 바꿔 준다.
const SHOP_KEYS = [0, 2, -3, 4, -1];
let musicNext = 0;
// 곡이 아직 없는 새 장소: [빌려 쓰는 곡, 조옮김(반음)]
const MUSIC_LEND = { dun_root: ['dun_moss', -3], dun_cove: ['dun_sewer', 2], dun_crystal: ['dun_frost', 5], dun_glacier: ['dun_frost', -2], dun_magma: ['dun_ember', -4], isle_pirate: ['isle_dune', -2], isle_ice: ['isle_wind', 3], isle_volcano: ['isle_dune', -5], isle_candy: ['isle_fun', 2], isle_moon: ['isle_wind', -4], isle_dino: ['isle_shroom', -3] };
function musicTick() {
  const now = performance.now();
  if (now < musicNext) return;
  musicNext = now + 200;
  if (P.area === 'dungeon') {
    const boss = monsters.find((m) => m.userData.boss && m.userData.hp > 0 && (m.userData.aggro || m.userData.state !== 'idle'));
    if (boss) { music.scene('boss', { intensity: boss.userData.phase ?? 1 }); return; }
    const fight = monsters.some((m) => m.userData.hp > 0 && m.userData.aggro && m.position.distanceTo(player.position) < 18); // 가까이서 덤비는 적이 있을 때만
    // 곡이 아직 없는 새 던전은 생김새가 비슷한 던전의 곡을 빌린다
    const own = `dun_${run.id}`; const like = { maze: 'dun_sewer', tower: 'dun_light', arena: 'dun_arena' }[DUNGEONS[run.id]?.layout] ?? 'dun_moss';
    const lend = MUSIC_LEND[own]; // v5.16 새 던전은 분위기가 닮은 곡을 조를 바꿔서 빌린다
    music.scene(run.train ? 'dun_arena' : music.has(own) ? own : lend ? lend[0] : like, { intensity: fight && !run.train ? 1 : 0, shift: !run.train && !music.has(own) && lend ? lend[1] : 0 });
    return;
  }
  const h = hourNow(); const night = h >= 20 || h < 5;
  if (!$('mini').classList.contains('hidden')) { music.scene('mini'); return; }
  if (P.ride === 'boat' || P.ride === 'sail' || P.ride === 'plane') { music.scene('voyage', { night }); return; }
  if (pk.on) { music.scene('parkour'); return; }
  if (placeId && panelOpen('placePanel') && !PLACES[placeId]?.home) {
    let n = 0; for (const c of placeId) n += c.charCodeAt(0);
    music.scene('shop', { shift: SHOP_KEYS[n % SHOP_KEYS.length] }); // 가게마다 조를 달리해서 조금씩 다르게 들린다
    return;
  }
  const p = lp(); const land = landOf(p.x, p.z);
  if (land !== 'main') { const own = `isle_${land}`; const lend = MUSIC_LEND[own]; music.scene(music.has(own) ? own : lend ? lend[0] : 'meadow', { night, hold: 1500, shift: !music.has(own) && lend ? lend[1] : 0 }); return; }
  if (inCity(p.x, p.z, 5)) music.scene(night ? 'city_night' : h >= 17 ? 'city_dusk' : 'city_day', { hold: 2500 });
  else music.scene(night ? 'wild_night' : 'meadow', { hold: 2500 });
}

let loopN = 0;
function loop() {
  musicTick();
  timer.update();
  let dt = Math.min(0.05, timer.getDelta());
  if (hitStop > 0) { hitStop -= dt; dt *= 0.08; }
  if (!gatePaused() || loopN < 3) step(dt); // 로그인 화면 뒤에서는 멈춰 있는다 (첫 장면만 그린다)
  loopN += 1;
  if (hq) composer.render(); else renderer.render(scene, camera);
  wardTick(dt);
  pvTick(dt);
  requestAnimationFrame(loop);
}

// ================= 시작 =================
buildWorld();
// 숨은 이스터에그 (js/eggs.js). 필요한 것만 넘겨준다
const quietNow = () => !dialogNpc && !minigame.active && !ghost && !editPick && !pv.open && !PANELS.some(panelOpen) && !$('settings').open && !$('loginDlg').open;
const eggs = createEggs({
  scene, village, save, player, P, heightAt, SEA_Y, PLACES, GATES, sfx, makeLabel, glowTex, isTouch,
  toast, banner, burst, floatText, ringFx, addCoins, addItem, gainXp, persist, canAct, hourNow, sitPose,
  isNight: () => isNightNow(), diving: () => dive.on, residents: () => residents, city: () => city, colliders: () => colliders.city,
  quiet: quietNow,
  refreshBook: () => { if (panelOpen('statPanel')) renderStats(); },
  petsOwnCat: () => Boolean(pets?.ownsCat()), // 같이 살게 된 고양이 반디는 펫 쪽에서 돌본다
});
// 펫 키우기 (js/pets.js). 달맞이 공원의 꼬리별 쉼터, 따라다니는 펫, 🐾 펫 창
pets = createPets({
  selfIntro: false, // v5.30 펫 소개는 2장 미션이 한다
  scene, village, save, player, P, heightAt, SEA_Y, PLACES, sfx, makeLabel, isTouch, ICON, EDIBLE, DUNGEON_X, PANELS, eggs,
  toast, banner, burst, floatText, ringFx, addCoins, addItem, persist, canAct, togglePanel, setPin,
  isNight: () => isNightNow(), diving: () => dive.on, colliders: () => colliders.city, quiet: quietNow, planeSpot,
  monsters: () => monsters, training: () => Boolean(run.train), maxHp,
  heal: (n) => { save.hp = Math.min(maxHp(), save.hp + n); },
  petHit: (m, k) => damageMonster(m, Math.max(1, Math.round(atkPower() * k)), null, false, 0, { power: 0.5 }),
  timeText: () => timeName(hourNow()),
  hasKey: () => Boolean(apiKey) && keyState !== 'bad',
  ai: { names: (q) => petNames({ apiKey, model, ...q }), diary: (q) => petDiary({ apiKey, model, ...q }) },
});
cityTall = colliders.city.filter((c) => c.h > 2.5);
buildMapImage();
// 숨은 보물찾기 (js/treasure.js). 필요한 것만 넘겨준다
const treasure = createTreasure({
  scene, village, save, player, P, heightAt, SEA_Y, SKY, sfx, makeLabel, isTouch,
  toast, banner, burst, ringFx, addCoins, addItem, gainXp, persist, canAct, setPin, togglePanel,
  isNight: () => isNightNow(), diving: () => dive.on, colliders: () => colliders.city,
  introduced: () => introduced('treasure'),
});
PANELS.push('treasurePanel');
// 날마다 열리는 행사 (js/events.js). 필요한 것만 넘겨준다
const events = createEvents({
  scene, village, save, player, P, heightAt, SEA_Y, HARBORS, ISLANDS, sfx, makeLabel, glowTex, isTouch, ICON, SELL,
  toast, banner, burst, floatText, ringFx, addCoins, addItem, gainXp, persist, canAct, setPin, togglePanel, questEvent,
  isNight: () => isNightNow(), diving: () => dive.on, colliders: () => colliders.city, quiet: quietNow, planeSpot,
  heal: (hp, en) => { save.hp = Math.min(maxHp(), save.hp + hp); save.energy = Math.min(maxEn(), save.energy + en); },
  introduced: () => introduced('event'),
});
qx.treasure = treasure; qx.events = events;
PANELS.push('eventPanel', 'eventShopPanel');
// 기술 14가지와 ✨ 기술 창 (js/skills.js). 새 기술의 동작·이펙트, 끼운 세 칸 관리
skills = createSkills({
  scene, player, P, save, sfx, isTouch, monsters, DUNGEON_X, PANELS, STATS,
  toast, persist, togglePanel, canAct, burst, floatText, sparkFx, slashFx,
  damageMonster, rollDamage, strike, landHit, nearestMonster, toLocal, faceTarget, unsheathe, afterImage, maxHp, stat,
  stun: stunMonster,
  now: () => elapsed,
  kick: (sh, stop = 0, fov = 0) => { shake = Math.max(shake, sh); hitStop = Math.max(hitStop, stop); fovKick = Math.max(fovKick, fov); },
  heal: (n) => { save.hp = Math.min(maxHp(), save.hp + n); },
  swordColor: () => SWORD_FX[save.tools.sword],
  inDungeon: () => P.area === 'dungeon' && Boolean(D),
  training: () => Boolean(run.train),
  trialSkill: () => (run.train && P.area === 'dungeon' ? TRAINS[run.train].skill ?? null : null),
  wallAt: (x, z) => Boolean(D) && D.colliders.some((c) => !c.ref && c.h > 2.4 && (c.hw !== undefined ? Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd : Math.hypot(x - c.x, z - c.z) < c.r)),
  pitAt: (x, z) => Boolean(D?.pit) && D.pit.inPit(x, z) && !D.pit.onIsland(x, z),
  onLoadout: () => updateSkillBar(),
  guide: (place, msg) => { // 아직 못 배운 기술을 누르면 배우는 곳까지 길 안내
    toast(msg);
    if (P.area !== 'city') return;
    const it = finderList().find((i) => i.name === PLACES[place].name);
    if (it) { togglePanel('skillPanel', false); setPin(it); }
  },
});
// 조작 안내 (js/coach.js): 도시에서는 이동·말 걸기만, 전투 기술은 던전에서 하나씩
coach = createCoach({
  save, isTouch, persist, sfx,
  box: () => $('toasts'),
  layout: queueLayout, // 안내 줄이 뜨고 질 때 위쪽 표시들(던전 표시 등)과 자리를 다시 맞춘다
  pos: () => player.position,
  zone: () => (P.area === 'city' && !P.ride ? 'city' : P.area === 'dungeon' && D && !run.train && !run.arena ? 'fight' : null),
  quiet: () => quietNow() && !fading && save.hp > 0,
});
save.buildings.forEach(addBuildingMesh);
applyQuality();
dressPlayer();
setToolLook(player, save.tools.sword, save.swordPlus ?? 0);
residents.init(hourNow());
syncBonds();
teleport('city', 0, 8, Math.PI);
ensureBounties();
ensureStory(false);
if (apiKey) verifyKey(false); else refreshShared();
spawnOrbs();
spawnCrate();
refreshAura();
updateSkillBar();
renderBadge();
renderHotbar();
settleQuests(); // v5.30 미션 줄이 바뀐 뒤 첫 실행: 이미 해 둔 일은 묶어서 넘긴다
renderQuests();
updateHud();
checkQuestDone();
window.addEventListener('beforeunload', persist);
// ================= 첫 입장 로그인 + 클라우드 저장 (Back4App) =================
// 이 기기 저장(SAVE_KEY)이 누구 것인지 OWNER_KEY에 적어 둔다. 없으면 로그인 없이 하던 기록이다.
// 로그인하면 그 기록이 계정으로 이어지고, 다른 사람이 같은 기기에서 로그인하면 따로 보관해 섞이지 않게 한다.
const OWNER_KEY = 'fv_save_owner';
const SYNC_KEY = 'fv_sync_at'; // 마지막으로 서버와 맞춘 저장의 시각 ("아이디:savedAt")
const FORCE_KEY = 'fv_force_local'; // 새 게임: 서버 기록보다 이 기기의 새 저장을 쓴다
const PENDING_KEY = 'fv_sync_pending'; // 로그인은 했는데 기록 맞추기가 아직 안 끝났다
const BACKUP_KEY = 'fv_save_backup'; // 고르지 않아 덮어쓰게 된 계정 기록을 한 벌 남겨 둔다
const JOIN_KEY = 'fv_join_asked'; // v5.32: 가입 권유는 이 기기에서 한 번만
const JOIN_AFTER = 20 * 60; // 로그인 없이 이만큼(초) 하면 가입을 권한다
const stashKey = (id) => `fv_save_stash_${id}`;
const qs = new URLSearchParams(location.search);
// 테스트하기 쉽게 localhost에서는 첫 화면·로그인 화면·가입 권유를 건너뛴다 (보려면 ?login=1)
const gateOn = cloud.enabled && (!['localhost', '127.0.0.1'].includes(location.hostname) || qs.has('login'));
let gateFree = !gateOn; // 로그인 없이 하고 있는 상태 ("바로 시작", 서버가 안 될 때 "이번만" 포함)
const parseSave = (raw) => { try { const o = JSON.parse(raw); return o && o.v === 3 ? o : null; } catch { return null; } };
const progressOf = (x) => (x?.level ?? 1) * 10000 + (x?.quest?.done?.length ?? x?.quest?.idx ?? 0) * 100 + (x?.day ?? 1);
const hasProgress = (x) => Boolean(x) && (progressOf(x) > 10001 || (x.xp ?? 0) > 0 || (x.met?.length ?? 0) > 0 || x.registered === true);
const recText = (x) => `Lv ${x.level ?? 1} · ${x.day ?? 1}일차 · ✨${x.coins ?? 0} · 미션 ${x.quest?.done?.length ?? x.quest?.idx ?? 0}개`;
const syncedAt = (id) => { const [u, t] = (store.get(SYNC_KEY) ?? '').split(':'); return u === id ? Number(t) : null; };
const markSynced = (id, at) => store.set(SYNC_KEY, `${id}:${at ?? 0}`);

async function pushCloud(closing = false) {
  if (!cloud.user || !cloudDirty || reloading || store.get(OWNER_KEY) !== cloud.user.id) return;
  cloudDirty = false;
  const at = save.savedAt;
  try { await cloud.save(save, closing); markSynced(cloud.user.id, at); } catch (e) { console.warn('cloud save', e); cloudDirty = true; }
}
// 무료 서버라 요청 수를 아낀다: 3분마다 + 화면을 떠날 때 + 로그아웃할 때
setInterval(pushCloud, 180000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); pushCloud(true); } });
window.addEventListener('pagehide', () => { persist(); pushCloud(true); });

// ----- 첫 화면·로그인 창 (바로 시작 | 로그인 → 기록 고르기 → 이름 | 가입 권유) -----
// v5.32: 처음 온 사람은 로그인 없이 "바로 시작"한다. 기록은 이 기기에 저장되고(OWNER_KEY 없음),
// 나중에 가입·로그인하면 syncAccount가 그 기록을 계정으로 잇는다.
const lg = $('loginDlg');
let lgMust = false; // 닫을 수 없는 상태 (뒤의 게임이 멈춰 있다)
let lgFrom = ''; // 로그인 창을 어디서 열었나 ('start'면 닫기 = 첫 화면으로)
function lgShow(step, must) {
  lgMust = must;
  for (const id of ['lgStart', 'loginForm', 'lgPick', 'nameForm', 'lgJoin']) $(id).classList.toggle('hidden', id !== step);
  lg.classList.toggle('gate', must);
  if (!lg.open) lg.showModal();
  autoCamLock();
}
function lgClose() { lgMust = false; lgFrom = ''; if (lg.open) lg.close(); renderAccount(); }
lg.addEventListener('cancel', (e) => { if (lgMust) e.preventDefault(); });
// 처음 온 사람의 첫 화면: 큰 "바로 시작", 작은 "로그인"
function openStart() {
  lgFrom = '';
  lgShow('lgStart', true);
  $('startBtn').focus();
}
function startFree() {
  gateFree = true;
  sfx.unlock();
  lgClose();
}
$('startBtn').addEventListener('click', startFree);
$('startLogin').addEventListener('click', () => openLogin(true, '', 'start'));
// from: 'start' = 첫 화면에서 열었다 (닫기 → 첫 화면), 'lock' = 이 기기 기록이 어떤 계정 것이라 로그인부터 (다른 사람은 새로 시작할 수 있다)
function openLogin(must, msg = '', from = '') {
  lgFrom = from;
  $('loginCancel').classList.toggle('hidden', must && from !== 'start');
  setText('loginCancel', from === 'start' ? '← 뒤로' : '닫기');
  $('lgFresh').classList.toggle('hidden', from !== 'lock');
  $('lgOffline').classList.add('hidden');
  const keep = !store.get(OWNER_KEY) && hasProgress(save);
  $('lgKeep').classList.toggle('hidden', !keep);
  if (keep) setText('lgKeep', `💾 이 기기에서 하던 기록(${recText(save)})은 로그인하면 내 계정으로 그대로 이어져요.`);
  const m = $('loginMsg'); m.classList.remove('ok'); m.textContent = msg;
  lgShow('loginForm', must);
  if (!isTouch) $('loginNick').focus();
}
// 두 기록 가운데 하나를 고르게 한다. 반환: 'a' | 'b'
function askRecord({ title, hint, a, b }) {
  return new Promise((done) => {
    setText('lgPickTitle', title); setText('lgPickHint', hint);
    for (const [id, o, v] of [['lgPickA', a, 'a'], ['lgPickB', b, 'b']]) {
      const e = $(id);
      e.replaceChildren(el('b', null, o.label), el('small', null, o.sub));
      e.onclick = () => done(v);
    }
    lgShow('lgPick', true);
  });
}
function openName(account) {
  setText('nameTitle', account ? `☁️ ${cloud.user?.displayName ?? ''} 님의 계정` : '👋 뭐라고 부를까요?');
  setText('nameHint', account ? '주민들이 부르는 이름을 바꿀 수 있어요. 기록은 이 계정에 저장되고 있어요.' : '주민들이 대화할 때, 미션 알림이 올 때 이 이름으로 불러 줘요. 별명도 좋아요.');
  $('nameInput').value = save.name || cleanName(cloud.user?.displayName ?? '');
  $('logoutBtn').classList.toggle('hidden', !account);
  $('nameClose').classList.toggle('hidden', !account);
  setText('nameOk', account ? '저장' : '시작하기');
  $('nameMsg').textContent = '';
  lgShow('nameForm', !account);
  if (!isTouch) $('nameInput').select();
}
$('nameForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = cleanName($('nameInput').value);
  if (!n) { $('nameMsg').textContent = '⚠️ 글자나 숫자로 1~8자를 적어 주세요.'; return; }
  const first = !save.name; const changed = save.name !== n;
  save.name = n; persist(); pushCloud();
  lgClose();
  if (first) banner(`🌙 어서 와요, ${callName(n)}!`, '이제 주민들이 이름을 불러 줄 거예요', 'quest');
  else if (changed) toast(`이제 "${n}"(이)라고 불러 줄게요.`);
});
$('nameClose').addEventListener('click', lgClose);
$('logoutBtn').addEventListener('click', async () => {
  $('logoutBtn').disabled = true;
  persist();
  await pushCloud();
  await cloud.signOut();
  $('logoutBtn').disabled = false;
  renderAccount();
  refreshShared(); // 모두의 Claude 횟수는 로그인 계정·기기마다 따로 센다
  if (gateOn) { gateFree = false; openLogin(true, '로그아웃했어요. 기록은 계정에 저장돼 있어요.', 'lock'); $('loginMsg').classList.add('ok'); } else { lgClose(); toast('로그아웃했어요. 이제 이 기기에만 저장돼요.'); }
});
// 이름까지 다 정해졌는지 보고, 아니면 묻는다
function settle() {
  renderAccount();
  if (gateOn && !save.name) { openName(false); return; }
  lgClose();
}
function renderAccount() {
  const b = $('accountBtn');
  b.classList.toggle('hidden', !cloud.enabled);
  b.classList.toggle('in', Boolean(cloud.user));
  b.textContent = cloud.user ? '☁️' : '🔑';
  b.title = cloud.user ? `${cloud.user.displayName} 님 · 이름 바꾸기·로그아웃` : '닉네임으로 로그인';
}
$('accountBtn').addEventListener('click', () => { if (cloud.user) openName(true); else openLogin(false); });

// 로그인한 뒤: 이 기기 기록과 계정 기록을 맞춘다.
// fresh: 방금 로그인 창에서 로그인했다 (false면 전부터 로그인돼 있던 기기)
async function syncAccount(fresh) {
  const u = cloud.user;
  if (!u) return;
  if (store.get(PENDING_KEY) === u.id) fresh = true; // 지난번에 맞추다 끊겼으면 처음부터 다시
  let remote = null;
  try { remote = await cloud.load(); } catch (e) { console.warn('cloud load', e); if (!e.network) throw e; u.offline = true; }
  if (u.offline) return; // 서버에 못 닿으면 이 기기 기록으로 계속하고, 다음에 닿을 때 맞춘다
  // 예전 마을(v2) 저장만 계정에 있으면 도시 저장으로 옮겨서 본다
  if (remote?.v === 2) { remote = migrateV2(remote); remote.savedAt = 1; } else if (remote?.v !== 3) remote = null;
  let owner = store.get(OWNER_KEY);
  if (!owner && !fresh) { owner = u.id; store.set(OWNER_KEY, owner); } // 이번 판 전부터 로그인해 둔 기기: 이 기록은 이미 이 계정 것
  // 이 기기에 있는 것 가운데 내 것(mine)과 주인 없는 것(guest)을 가린다
  let mine = null; let guest = null; let guestStashed = false;
  if (owner === u.id) mine = save;
  else if (!owner) { if (hasProgress(save)) guest = save; } else store.set(stashKey(owner), JSON.stringify(save)); // 다른 사람 기록은 따로 보관
  if (!mine) mine = parseSave(store.get(stashKey(u.id)));
  if (!guest && fresh) { guest = parseSave(store.get(stashKey('guest'))); guestStashed = Boolean(guest); }
  // 내 것끼리: 서버가 그대로면 이 기기가 최신, 이 기기가 그대로면 서버가 최신, 둘 다 바뀌었으면 더 많이 한 쪽
  let pick = mine;
  if (remote && mine) {
    const base = syncedAt(u.id);
    // 방금 로그인했으면(진행이 같을 때) 계정 기록을 믿는다: 로그아웃할 때 이미 올려 뒀고, 그 사이 다른 기기에서 했을 수 있다
    const mineAt = mine === save ? (fresh ? 0 : loadedAt) : mine.savedAt ?? 0;
    const remoteAt = remote.savedAt ?? 0;
    let remoteWins;
    if (store.get(FORCE_KEY) === u.id || remoteAt === base) remoteWins = false;
    else if (base !== null && mineAt === base) remoteWins = true;
    else remoteWins = progressOf(remote) > progressOf(mine) || (progressOf(remote) === progressOf(mine) && remoteAt > mineAt + 2000);
    if (remoteWins) pick = remote;
  } else if (remote) pick = remote;
  store.del(FORCE_KEY);
  if (!pick && !owner && !hasProgress(save)) pick = save; // 막 시작한 새 기기: 지금 것 그대로 계정에 올린다 (다시 열 필요 없음)
  // 로그인 없이 하던 기록 이어받기
  if (guest) {
    const same = pick && progressOf(pick) === progressOf(guest) && pick.coins === guest.coins;
    if (same) { if (!guestStashed) pick = guest; else { store.del(stashKey('guest')); guest = null; } } // 같은 기록이면 묻지 않는다
    else if (!hasProgress(pick) && !guestStashed) pick = guest; // 계정이 비어 있으면 묻지 않고 그대로 잇는다
    else {
      const empty = !hasProgress(pick);
      const ans = await askRecord({
        title: empty ? '이 기기에 남은 기록이 있어요' : '어느 기록으로 이어 할까요?',
        hint: empty ? '전에 로그인 없이 하던 기록이에요. 이 계정으로 이어 할까요?' : '이 기기에서 로그인 없이 하던 기록과 계정에 저장된 기록이 둘 다 있어요. 고르지 않은 쪽도 이 기기에 보관해 둬요.',
        a: { label: '💾 이 기기에서 하던 기록', sub: recText(guest) },
        b: empty ? { label: '🌱 새로 시작하기', sub: '남은 기록은 그대로 보관해 둬요' } : { label: `☁️ ${u.displayName} 계정의 기록`, sub: recText(pick) },
      });
      if (ans === 'a') {
        if (hasProgress(remote)) store.set(BACKUP_KEY, JSON.stringify({ user: u.displayName, at: Date.now(), save: remote }));
        pick = guest;
      }
    }
    if (guest && guest === pick) { if (guestStashed) store.del(stashKey('guest')); } else if (guest && !guestStashed) store.set(stashKey('guest'), JSON.stringify(guest)); // 고르지 않은 기록은 보관
  }
  store.set(OWNER_KEY, u.id);
  store.del(stashKey(u.id));
  if (remote) markSynced(u.id, remote.savedAt ?? 0); // 이 서버 기록은 봤다. 다음부터는 이 기기 것이 최신
  store.del(PENDING_KEY);
  if (pick === save) { // 지금 하던 그대로 계정에 올린다
    persist();
    await pushCloud();
    return;
  }
  // 다른 기록(계정·보관해 둔 것·새 게임)으로 바꿔서 다시 연다
  reloading = true;
  if (pick) store.set(SAVE_KEY, JSON.stringify(pick)); else { store.del(SAVE_KEY); store.del(OLD_SAVE_KEY); }
  if (lg.open) {
    lgShow('loginForm', true);
    const m = $('loginMsg'); m.classList.add('ok'); m.textContent = '☁️ 기록을 불러오는 중...';
    $('signInBtn').disabled = true; $('signUpBtn').disabled = true;
  } else toast('☁️ 계정에 저장된 기록을 불러오는 중...');
  await new Promise(() => { setTimeout(() => location.reload(), 600); });
}
async function doLogin(isNew) {
  const nick = $('loginNick').value; const pw = $('loginPw').value;
  const msg = $('loginMsg');
  msg.classList.remove('ok'); msg.textContent = '잠깐만요...';
  $('signInBtn').disabled = true; $('signUpBtn').disabled = true;
  try {
    persist();
    if (isNew) await cloud.signUp(nick, pw); else await cloud.signIn(nick, pw);
    store.set(PENDING_KEY, cloud.user.id);
    refreshShared();
    $('loginPw').value = '';
    await syncAccount(true);
    toast(`☁️ ${cloud.user.displayName} 님, 기록이 계정에 저장돼요!`);
    settle();
  } catch (e) {
    console.warn('login', e);
    msg.textContent = `⚠️ ${e.message}`;
    if (e.network && lgMust) $('lgOffline').classList.remove('hidden');
    if (cloud.user && !$('loginForm').classList.contains('hidden')) { /* 로그인은 됐는데 맞추다 실패: 이 기기 기록으로 계속 */ settle(); }
  } finally {
    if (!reloading) { $('signInBtn').disabled = false; $('signUpBtn').disabled = false; }
  }
}
$('loginForm').addEventListener('submit', (e) => { e.preventDefault(); doLogin(false); });
$('signUpBtn').addEventListener('click', () => { if ($('loginForm').reportValidity()) doLogin(true); });
$('loginCancel').addEventListener('click', () => { if (lgFrom === 'start') openStart(); else lgClose(); });
$('lgOffline').addEventListener('click', () => { gateFree = true; toast('이번에는 이 기기에만 저장해요. 다음에 들어올 때 다시 로그인해 주세요.'); settle(); });
// 이 기기에 남은 기록이 어떤 계정 것인데 로그인하지 않고 하려는 사람(같은 기기를 쓰는 다른 사람):
// 그 기록은 그 계정 몫으로 보관해 두고(그 계정으로 로그인하면 돌아온다) 새 기록으로 바로 시작한다
$('lgFresh').addEventListener('click', () => {
  const owner = store.get(OWNER_KEY);
  if (!owner) { startFree(); return; } // 주인 없는 기록이면 그대로 이어서 한다
  persist();
  store.set(stashKey(owner), JSON.stringify(save));
  if (parseSave(store.get(stashKey(owner)))?.savedAt !== save.savedAt) { $('loginMsg').textContent = '⚠️ 이 기기에 기록을 보관할 자리가 없어요. 로그인해 주세요.'; return; } // 보관을 못 했으면 지우지 않는다
  reloading = true;
  store.del(OWNER_KEY); store.del(SAVE_KEY); store.del(OLD_SAVE_KEY);
  location.reload();
});
// 가입 권유: 로그인 없이 하는 사람에게, 첫 던전을 끝냈거나 20분쯤 했을 때 한 번만. 닫을 수 있다
function joinTick() {
  if (!gateOn || !gateFree || cloud.user || cloud.hasToken || lg.open || store.get(JOIN_KEY)) return;
  if (!(joinDue || save.played >= JOIN_AFTER)) return;
  if (P.area !== 'city' || P.ride || fading || save.hp <= 0 || !P.onGround || !quietNow() || pk.on || job) return; // 한가할 때만
  store.set(JOIN_KEY, '1');
  setText('joinHint', `지금 기록(${recText(save)})은 이 기기에만 있어요. 가입하면 그대로 계정에 저장돼서 폰이랑 컴퓨터 어디서든 이어 할 수 있어요.`);
  keys.clear(); joy.x = 0; joy.y = 0; // 걷던 중이면 멈춘다 (창이 뜨면 손을 떼는 신호를 못 받을 수 있다)
  lgShow('lgJoin', false);
}
$('joinLater').addEventListener('click', () => { lgClose(); toast('💾 가입은 언제든 ☰ 메뉴의 🔑에서 할 수 있어요.'); });
$('joinYes').addEventListener('click', () => openLogin(false));
// 첫 화면·로그인 화면이 떠 있는 동안에는 게임 시간을 멈춘다
const gatePaused = () => lgMust && lg.open;

renderAccount();
if (gateOn && !cloud.hasToken) {
  if (store.get(OWNER_KEY)) openLogin(true, '', 'lock'); // 이 기기 기록이 어떤 계정 것: 로그인부터 (전과 같다)
  else if (hasProgress(save)) gateFree = true; // 로그인 없이 하던 사람: 묻지 않고 하던 기록 그대로
  else openStart(); // 처음 온 사람: 바로 시작
}
cloud.init().then(async (state) => {
  renderAccount();
  if (state === 'in' || state === 'offline') {
    refreshShared();
    try { await syncAccount(false); } catch (e) { console.error(e); toast('⚠️ 클라우드 저장을 불러오지 못했어요.'); }
    if (state === 'offline') toast('🔌 서버에 닿지 않아요. 지금은 이 기기에 저장하고, 연결되면 계정에 올릴게요.');
    else if (save.name) toast(`🌙 어서 와요, ${callName(save.name)}!`);
    settle();
  } else if (state === 'expired' && gateOn) { gateFree = false; openLogin(true, '⚠️ 로그인이 끝났어요. 다시 로그인해 주세요.', 'lock'); }
}).catch((e) => console.error('cloud init', e));
$('loading').style.opacity = '0';
setTimeout(() => $('loading').remove(), 600);
if (save.migrated) { delete save.migrated; setTimeout(() => banner('🏙️ 마을이 도시로 자랐어요!', '레벨·가방·도구는 그대로, 지었던 건물은 재료로 돌려드렸어요'), 1200); persist(); }
if (store.get(Q_KEY)) toggleQuests(true);
else 
// 테스트용
window.__game = {
  QLINE, CHAPTERS, curChapter, mainOpen, sideOpen, introduced, settleQuests, questProgress, storyQ, guideFlies, pickQuest, questTarget,
  music, scene, camera, bloom, save, player, P, cam, teleport, monsters, residents, placed, nodes, gainXp, gainStat, questEvent, attack, interact, useSkill, enterDungeon, leaveDungeon, openPlace, togglePanel, city,
  get D() { return D; }, get bugs() { return bugs; }, stargaze, starView, starDome, setSkyDate, skyAt, pickQuest, basePower, get job() { return job; }, get isles() { return isles; }, get villa() { return villa; }, villaUse, villaBuild, villaBuyDeco, villaPaint, previewBuilding, previewVillaLevel, previewVillaDeco, closePreview, pv, startGhost, placeGhost, cancelGhost, rotateGhost, startPick, pickBuilding, groundUnder, moveGhostTo, removeGhostBuilding, get ghost() { return ghost; }, get editPick() { return editPick; }, thumbs, get voyage() { return voyage; }, startVoyage, openFerry, startSail, sail, seaRace, startPlane, plane, planeZones, planeSpot, planeZoneNear, BOOST, boostable, HARBORS, nearestHarbor, startDive, endDive, get dive() { return dive; }, startAutoLand, cancelAutoLand, SKY, REEF, dive, startDive, endDive, startFunRide, endFunRide, get rideSt() { return rideSt; }, ALL_DOCKS, ISLANDS, get dialogNpc() { return dialogNpc; }, openDialog, say, handIn, renderQuests, get pin() { return pin; }, run, colliders, PLACES, GATE_SPOT, car, pk, jump, startRide, endRide, setPin, addItem, renderHotbar, finderList, itemInfo, toggleCamLock, get camLock() { return camLock; }, get parkour() { return parkour; }, setParkourLevel, finishParkour, keys,
  ensureStory, storyQuest, objWhere, npcQuestReady, syncLost, lostMeshes, layoutHud, verifyKey, ensureBounties, acceptOffer, deliverTo, guideTodo, get pendingOffer() { return pendingOffer; }, OBJ_BY_KEY,
  dressPlayer, grantWear, zoomMap, mapView, route, damageMonster, dunX: DUNGEON_X, updatePit, floorBelow, releaseHold, startHold, tele, get slowMo() { return slowMo; }, drill, enterTraining, setToolLook, hitNode, wakeTree, treeChunks,
  setHour(h) { save.clock = (((h - 6) / 24) % 1 + 1) % 1; residents.init(hourNow()); },
  hurt, shovePlayer, treasure, PLACES, openDialog, closeDialog, addFriend, askSpecial, handIn, renderBond, priceAt, shopDisc, syncBonds, say, get dialogBusy() { return dialogBusy; },
  sim(sec, dt = 0.05) { for (let t = 0; t < sec - 1e-9; t += dt) step(dt); },
  errors: [], renderer,
};
window.__game.eggs = eggs;
window.__game.events = events;
window.__game.pets = pets;
window.__game.skills = skills;
loop();
setTimeout(() => preloadMonsters(), 2500); // 던전에 가기 전에 몬스터 모델을 미리 받아 둔다
