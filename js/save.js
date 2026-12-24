// 저장: 이 기기(localStorage)에 게임 기록을 읽고 쓴다.
// 새 저장 만들기, 예전 저장을 지금 모양으로 옮기기(migrateV2·normalize)도 여기서 한다.
// 계정(클라우드) 쪽은 js/account.js
import { RESIDENTS, STATS, QUEST_ORDER_V1 } from './data.js';
import { CATALOG } from './buildings.js';
import { cleanName } from './names.js';
import { CITY_TIPS, FIGHT_TIPS } from './coach.js';
import { freshVilla, VILLA_LEVELS } from './villa.js';

export const SAVE_KEY = 'fv3d_save_v3';
export const OLD_SAVE_KEY = 'fv3d_save_v2';
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 무시 */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
};

const newStats = () => Object.fromEntries(Object.keys(STATS).map((k) => [k, { lv: 1, xp: 0 }]));
export function freshSave() {
  // clock 0.126 = 아침 9시: 첫 미션인 마을 회관(9시에 연다)이 처음부터 열려 있게 (v5.31까지는 8시에 시작해서 30초쯤 기다려야 했다)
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
// 예전(v2, 작은 마을 시절) 저장을 지금 저장으로 옮긴다. 지도가 바뀌어서 지어 둔 건물은 재료로 돌려준다.
export function migrateV2(o) {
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
export const save = loadSave() ?? freshSave();
save.name = cleanName(save.name);
export const loadedAt = save.savedAt ?? 0; // 이 기기 저장이 마지막으로 쓰인 시각 (계정 기록과 견줄 때 쓴다)
// sync.dirty: 계정에 아직 안 올린 변경이 있다 · sync.reloading: 다른 기록으로 바꿔 다시 여는 중이라 지금 것을 저장하면 안 된다
export const sync = { dirty: false, reloading: false };
export const persist = () => { if (sync.reloading) return; save.savedAt = Date.now(); store.set(SAVE_KEY, JSON.stringify(save)); sync.dirty = true; };
