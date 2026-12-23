// v5.3 미션을 다양하게.
// "목표"(OBJ) 하나를 길드 의뢰 · 이웃의 부탁 · 오늘의 이야기가 같이 쓴다.
// 목표는 { type, target, need } 이고, 게임에서 일이 일어날 때마다 questEvent(type, target, 개수)로 센다.
// 이 파일에는 three.js도 화면도 없다. 무엇을 시킬지 고르는 일만 한다.
import { RESIDENTS, NPC_QUEST_ITEMS, ICON } from './data.js?v=5.31';

const MON = { slime: ['🫧', '슬라임', 1], bat: ['🦇', '박쥐', 1], spider: ['🕷️', '거미', 1], shroom: ['🍄', '버섯돌이', 3], beetle: ['🪲', '뿔딱정벌레', 4], wisp: ['👻', '도깨비불', 9] };

// 가 볼 곳 (걸어서 갈 수 있는 본섬의 명소)
export const SPOTS = [
  { id: 'plaza', name: '광장 분수', emoji: '⛲', x: 0, z: 4 },
  { id: 'park', name: '달맞이 공원', emoji: '🌳', x: 3, z: 46 },
  { id: 'scope', name: '공원 망원경', emoji: '🔭', x: 25.5, z: 38.5 },
  { id: 'farm', name: '새벽 농장', emoji: '🌾', x: -68, z: 60 },
  { id: 'forest', name: '속삭임 숲', emoji: '🌲', x: -82, z: 0 },
  { id: 'hill', name: '돌무지 언덕', emoji: '🪨', x: 82, z: 10 },
  { id: 'mount', name: '바람마루 산', emoji: '⛰️', x: 30, z: -84 },
  { id: 'beach', name: '모래톱 해변', emoji: '🏖️', x: -2, z: 98 },
  { id: 'harbor', name: '반딧불 항구', emoji: '⚓', x: 18.8, z: 122 },
  { id: 'lighthouse', name: '등대', emoji: '🗼', x: -30, z: 97 },
  { id: 'playground', name: '파쿠르 놀이터', emoji: '🏃', x: -40, z: 66 },
];
export const SPOT_BY_ID = Object.fromEntries(SPOTS.map((s) => [s.id, s]));
export const VISIT_R = 9; // 이만큼 가까이 가면 "가 봤다"

// key = "type" 또는 "type:target". cat: 같은 날 의뢰가 한 종류로 몰리지 않게 하는 묶음.
// n: [최소, 최대] 개수, pay: 하나당 보상 기준, where: 길 안내할 곳(main.js objWhere가 푼다)
const O = (key, cat, lv, n, pay, text, where = null, extra = {}) => {
  const i = key.indexOf(':');
  return { key, type: i < 0 ? key : key.slice(0, i), target: i < 0 ? null : key.slice(i + 1), cat, lv, n, pay, text, where, ...extra };
};
export const OBJ = [
  // 싸움
  O('kill', 'fight', 1, [4, 8], 6, (n) => `👾 몬스터 ${n}마리 물리치기`, { gate: '*' }),
  ...Object.entries(MON).map(([k, [e, name, lv]]) => O(`kill:${k}`, 'fight', lv, [3, 5], 5 + lv * 1.5, (n) => `${e} ${name} ${n}마리 물리치기`, { gate: k })),
  O('boss', 'fight', 2, [1, 1], 70, () => '🏆 던전 보스 물리치기', { gate: '*' }),
  O('descend', 'fight', 1, [1, 2], 22, (n) => `⬇️ 던전에서 ${n}층 더 내려가기`, { gate: '*' }),
  // 기술 (던전에서 실제로 써 보기)
  O('move:counter', 'skill', 1, [2, 4], 9, (n) => `⚡ 아슬아슬 피한 뒤 반격 ${n}번`, { gate: '*' }),
  O('move:dodge', 'skill', 1, [2, 5], 7, (n) => `💨 공격을 아슬아슬하게 ${n}번 피하기`, { gate: '*' }),
  O('move:plunge', 'skill', 1, [2, 4], 8, (n) => `⤵️ 점프 내려찍기 ${n}번 맞히기`, { gate: '*' }),
  O('move:charge', 'skill', 1, [2, 4], 8, (n) => `💥 모아 베기 ${n}번 맞히기`, { gate: '*' }),
  O('move:dashStab', 'skill', 1, [2, 4], 8, (n) => `🗡️ 구른 뒤 찌르기 ${n}번 맞히기`, { gate: '*' }),
  O('move:combo3', 'skill', 1, [2, 5], 7, (n) => `⚔️ 3단 콤보 ${n}번 끝까지 넣기`, { gate: '*' }),
  // 모으기
  O('gather:나무', 'gather', 1, [6, 10], 2.2, (n) => `🪵 나무 ${n}개 모으기`, { node: 'tree' }),
  O('gather:돌', 'gather', 1, [5, 8], 2.6, (n) => `🪨 돌 ${n}개 캐기`, { node: 'rock' }),
  O('gather:빛나는 수정', 'gather', 1, [2, 4], 9, (n) => `💎 빛나는 수정 ${n}개 캐기`, { dungeon: 'moss' }),
  O('gather:이끼', 'gather', 1, [2, 4], 8, (n) => `🌿 이끼 ${n}개 모으기`, { dungeon: 'moss' }),
  O('gather:낡은 톱니', 'gather', 3, [2, 4], 12, (n) => `⚙️ 낡은 톱니 ${n}개 캐기`, { dungeon: 'sewer' }),
  O('gather:끈적 젤리', 'gather', 3, [2, 3], 12, (n) => `🍮 끈적 젤리 ${n}개 모으기`, { dungeon: 'sewer' }),
  O('gather:불씨 광석', 'gather', 6, [2, 4], 17, (n) => `🔥 불씨 광석 ${n}개 캐기`, { dungeon: 'ember' }),
  O('gather:서리 결정', 'gather', 9, [2, 4], 23, (n) => `❄️ 서리 결정 ${n}개 캐기`, { dungeon: 'frost' }),
  // 낚시
  O('fish', 'fish', 1, [2, 4], 8, (n) => `🎣 물고기 ${n}마리 낚기`, { find: '연못 낚시터' }),
  // 밤
  O('gather:반딧불 병', 'night', 1, [3, 6], 6, (n) => `🫙 밤에 반딧불 ${n}마리 잡기`, { spot: 'park' }, { night: true }),
  O('star', 'night', 1, [1, 1], 30, () => '🔭 밤에 망원경으로 별자리 보기', { spot: 'scope' }, { night: true, need: 'stars' }),
  // 생활
  O('job', 'life', 1, [1, 2], 12, (n) => `📦 알바 ${n}번 하기`, { place: 'post' }),
  O('job:cook', 'life', 1, [1, 2], 13, (n) => `🍳 식당 주방 알바 ${n}번`, { place: 'restaurant' }),
  O('job:deliver', 'life', 1, [1, 2], 13, (n) => `📮 소포 배달 ${n}번`, { place: 'post' }),
  O('train', 'life', 1, [1, 3], 9, (n) => `💪 훈련 ${n}번 하기`, { place: 'gym' }),
  O('train:int', 'life', 1, [1, 2], 10, (n) => `📚 도서관에서 공부 ${n}번`, { place: 'library' }),
  O('train:agi', 'life', 1, [1, 2], 10, (n) => `🥋 도장에서 발놀림 수련 ${n}번`, { place: 'dojo' }),
  O('eat', 'life', 1, [1, 1], 14, () => '🍜 가게에서 밥 사 먹기', { place: 'restaurant' }),
  O('sell', 'life', 1, [30, 80], 0.4, (n) => `💰 물건을 팔아 ✨${n} 벌기`, { place: 'general' }, { step: 10 }),
  O('deposit', 'life', 1, [20, 60], 0.35, (n) => `🏦 은행에 ✨${n} 저금하기`, { place: 'bank' }, { step: 10 }),
  // 놀이
  O('parkour', 'play', 1, [1, 1], 40, () => '🏃 파쿠르 코스 완주하기', { spot: 'playground' }),
  O('vehicle:tram', 'play', 1, [1, 1], 18, () => '🚋 전차 타고 다른 동네까지 가기', { find: '전차' }),
  O('vehicle:car', 'play', 1, [1, 1], 18, () => '🚗 차를 몰고 드라이브하기', { find: '내 차' }),
  // 이웃
  O('talk', 'social', 1, [2, 4], 7, (n) => `💬 이웃 ${n}명과 이야기하기`, { npcAny: true }),
  O('gift', 'social', 1, [1, 2], 16, (n) => `🎁 이웃에게 선물 ${n}번 하기`, { npcAny: true }),
  O('favor', 'social', 1, [1, 1], 22, () => '📋 이웃의 부탁 하나 들어주기', { npcAny: true }),
  // 탐험
  ...SPOTS.filter((s) => !['plaza', 'scope'].includes(s.id)).map((s) => O(`visit:${s.id}`, 'explore', 1, [1, 1], 16, () => `📍 ${s.emoji} ${s.name}에 가 보기`, { spot: s.id })),
  ...['plaza', 'scope'].map((id) => O(`visit:${id}`, 'story', 1, [1, 1], 10, () => `📍 ${SPOT_BY_ID[id].emoji} ${SPOT_BY_ID[id].name}에 가 보기`, { spot: id })),
  // 바다 (배를 타 본 뒤에)
  O('seaLoot', 'sea', 1, [1, 2], 25, (n) => `🧰 바다에 뜬 보물 ${n}개 건지기`, { harbor: true }, { sea: true }),
  O('seaRace', 'sea', 1, [1, 1], 50, () => '⛵ 부표 레이스 완주하기', { harbor: true }, { sea: true }),
  O('isleChest', 'sea', 1, [1, 1], 40, () => '🗝️ 섬 보물 상자 열기', { harbor: true }, { sea: true }),
  O('ride', 'sea', 1, [1, 3], 14, (n) => `🎡 놀이섬 놀이기구 ${n}번 타기`, { harbor: true }, { sea: true }),
  O('gather:진주', 'sea', 1, [1, 2], 30, (n) => `🦪 산호 바다에서 진주 ${n}개 캐기`, { harbor: true }, { sea: true }),
  // 이야기 전용: 정해진 이웃에게 말 걸기
  ...RESIDENTS.map((r) => O(`talkto:${r.id}`, 'story', 1, [1, 1], 8, () => `${r.emoji} ${r.name}에게 말 걸기`, { npc: r.id })),
];
export const OBJ_BY_KEY = Object.fromEntries(OBJ.map((o) => [o.key, o]));

// ctx = { lv, sea } : 지금 플레이어가 할 수 있는 목표만
// need: 아직 소개하지 않은 재미(별자리 등)는 ctx[need]가 false인 동안 시키지 않는다 (v5.30 장별 소개)
const can = (o, ctx) => o.lv <= ctx.lv && (!o.sea || ctx.sea) && (!o.need || ctx[o.need] !== false);
export const canDo = can;
const pickOne = (a, rng) => a[Math.floor(rng() * a.length)];
const between = ([a, b], rng, step = 1) => Math.round((a + Math.floor(rng() * (b - a + 1))) / step) * step || a;
const lvMul = (lv) => 1 + 0.06 * (Math.max(1, lv) - 1);
export const objText = (o, n) => o.text(n);

// ---------- 길드 의뢰: 하루 4개, 종류가 겹치지 않게, 어제 했던 건 빼고 ----------
export const BOUNTY_N = 4;
export function rollBounties(rng, ctx, prevKeys = []) {
  const pool = OBJ.filter((o) => o.cat !== 'story' && can(o, ctx));
  const cats = [...new Set(pool.map((o) => o.cat))];
  const list = [];
  // 싸움(또는 기술) 하나는 꼭 넣고, 나머지는 서로 다른 종류에서
  const order = [pickOne(['fight', 'skill'], rng), ...cats.sort(() => rng() - 0.5)];
  const used = new Set();
  for (const cat of order) {
    if (list.length >= BOUNTY_N) break;
    if (used.has(cat)) continue;
    let cands = pool.filter((o) => o.cat === cat && !prevKeys.includes(o.key));
    if (!cands.length) cands = pool.filter((o) => o.cat === cat);
    if (!cands.length) continue;
    used.add(cat);
    const o = pickOne(cands, rng);
    const need = between(o.n, rng, o.step);
    const coins = Math.max(10, Math.round(o.pay * need * lvMul(ctx.lv) * 1.05));
    list.push({ key: o.key, type: o.type, target: o.target, label: o.text(need), need, coins, xp: Math.round(coins * 0.85), prog: 0, done: false });
  }
  return list;
}

// ---------- 이웃의 부탁: 물건 가져다주기 말고도 여러 가지 ----------
// kind: fetch(물건 가져오기) · deliver(다른 이웃에게 전해 주기) · task(무언가 하고 와서 알려 주기) · find(잃어버린 물건 찾기)
export const LOST_THINGS = ['빨간 목도리', '손수건', '장바구니', '열쇠 꾸러미', '밀짚모자', '도시락 통', '안경집', '작은 방울', '낡은 수첩', '곰 인형'];
export const SEND_THINGS = ['편지', '도시락', '꽃씨 봉투', '빌린 책', '빵 봉지', '약초 주머니', '초대장', '작은 선물'];
const HUNT_KEYS = ['kill', 'kill:slime', 'kill:bat', 'kill:spider', 'kill:shroom', 'kill:beetle', 'kill:wisp'];
const CATCH_KEYS = ['fish', 'gather:반딧불 병'];
const TRY_KEYS = ['star', 'parkour', 'job:cook', 'job:deliver', 'train', 'train:int', 'train:agi', 'eat', 'vehicle:tram', 'move:plunge', 'move:charge', 'move:counter', 'deposit', 'seaLoot', 'ride'];
const VISIT_KEYS = SPOTS.filter((s) => !['plaza', 'scope'].includes(s.id)).map((s) => `visit:${s.id}`);
// Claude가 고르는 이름 → 게임 안의 키
const AI_NAME = {
  hunt: { '아무 몬스터': 'kill', ...Object.fromEntries(Object.entries(MON).map(([k, v]) => [v[1], `kill:${k}`])) },
  catch: { 물고기: 'fish', 반딧불: 'gather:반딧불 병' },
  try: { '별자리 보기': 'star', '파쿠르 완주': 'parkour', '주방 알바': 'job:cook', '배달 알바': 'job:deliver', 운동: 'train', '도서관 공부': 'train:int', '도장 수련': 'train:agi', '밥 사 먹기': 'eat', '전차 타기': 'vehicle:tram', '내려찍기 연습': 'move:plunge', '모아 베기 연습': 'move:charge', '반격 연습': 'move:counter', 저금: 'deposit', '바다 보물 건지기': 'seaLoot', '놀이기구 타기': 'ride' },
};
export const AI_QUEST_KINDS = ['fetch', 'deliver', 'hunt', 'catch', 'find', 'visit', 'try'];
export const AI_QUEST_TARGETS = [...new Set([...RESIDENTS.map((r) => r.name), ...Object.keys(AI_NAME.hunt), ...Object.keys(AI_NAME.catch), ...Object.keys(AI_NAME.try), ...SPOTS.map((s) => s.name)])];
// Claude에게 보여 주는 설명 (ai.js의 시스템 프롬프트에 들어간다)
export const AI_QUEST_GUIDE = `부탁의 종류(kind)는 일곱 가지야. 네 직업과 성격, 지금 시각, 대화 흐름에 어울리는 걸 골라. 같은 종류만 계속 주지 말고 골고루 섞어. 물건 가져오기(fetch)는 세 번에 한 번쯤만.
  · fetch: 물건을 가져다 달라. item에 물건, qty 1~6, reward_coins 5~40.
  · deliver: 다른 이웃에게 무언가 전해 달라. target은 받는 이웃의 이름(너 자신은 안 돼), thing은 전할 물건 이름(예: 편지, 도시락, 빌린 책).
  · hunt: 몬스터를 혼내 달라. target은 ${Object.keys(AI_NAME.hunt).join(', ')} 중 하나, qty 2~6.
  · catch: 잡아 달라. target은 물고기 또는 반딧불(반딧불은 밤에만 나와), qty 2~5.
  · find: 잃어버린 물건을 찾아 달라. target은 잃어버린 곳, thing은 잃어버린 물건 이름(예: 빨간 목도리). 곳은 ${SPOTS.filter((s) => !['plaza', 'scope'].includes(s.id)).map((s) => s.name).join(', ')} 중 하나.
  · visit: 어디에 가서 어떤지 보고 와 달라. target은 위의 곳 중 하나.
  · try: 무언가 해 보고 와서 이야기해 달라. target은 ${Object.keys(AI_NAME.try).join(', ')} 중 하나, qty 1~3.
  fetch가 아니면 item은 "", 보상은 게임이 정하니까 reward_coins는 0으로 두고 대사에서 보상 숫자를 말하지 마. deliver·find·visit는 qty 1. fetch·deliver·find가 아니면 thing은 "".`;

const npcName = (id) => RESIDENTS.find((r) => r.id === id)?.name ?? id;
const has받침 = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
const 을 = (w) => `${w}${has받침(w) ? '을' : '를'}`;
// 할 일 목록·대화창에 쓰는 한 줄 설명
export function npcQuestText(q) {
  if (!q) return '';
  if (q.kind === 'deliver') return `💌 ${을(q.thing)} ${npcName(q.to)}에게 전해 주기`;
  if (q.kind === 'find') return `🔎 ${SPOT_BY_ID[q.spot]?.name ?? ''} 근처에서 ${q.thing} 찾아 주기`;
  if (q.kind === 'task') return OBJ_BY_KEY[q.key]?.text(q.qty) ?? q.description;
  return `${ICON[q.item] ?? ''} ${q.item} ${q.qty}개 가져다주기`;
}
function taskQuest(o, qty, ctx) {
  qty = Math.max(1, Math.min(o.n[1], qty));
  return { kind: 'task', key: o.key, type: o.type, target: o.target, qty, prog: 0, reward_coins: Math.min(70, Math.max(8, Math.round(o.pay * qty * lvMul(ctx.lv) * 1.25 + 6))) };
}
const deliverQuest = (to, thing) => ({ kind: 'deliver', to, thing: String(thing || '편지').slice(0, 12), qty: 1, reward_coins: 18 });
function findQuest(spotId, thing, rng) {
  const s = SPOT_BY_ID[spotId]; const a = rng() * Math.PI * 2; const r = 5 + rng() * 7;
  return { kind: 'find', spot: spotId, thing: String(thing || '손수건').slice(0, 12), x: Math.round((s.x + Math.cos(a) * r) * 10) / 10, z: Math.round((s.z + Math.sin(a) * r) * 10) / 10, found: false, qty: 1, reward_coins: 26 };
}
// Claude가 준 부탁(res.quest)을 게임이 쓸 수 있는 부탁으로. 못 쓰겠으면 null
export function offerFromAI(q, npc, ctx, rng = Math.random) {
  if (!q?.active) return null;
  const desc = String(q.description ?? '').slice(0, 80);
  const qty = Math.round(Number(q.qty)) || 1;
  let out = null;
  if (q.kind === 'deliver') { const to = RESIDENTS.find((r) => r.name === q.target && r.id !== npc.id); if (to) out = deliverQuest(to.id, q.thing); }
  else if (q.kind === 'find' || q.kind === 'visit') {
    const s = SPOTS.find((x) => x.name === q.target);
    if (s && q.kind === 'find') out = findQuest(s.id, q.thing, rng);
    else if (s && OBJ_BY_KEY[`visit:${s.id}`]) out = taskQuest(OBJ_BY_KEY[`visit:${s.id}`], 1, ctx);
  } else if (AI_NAME[q.kind]) {
    let o = OBJ_BY_KEY[AI_NAME[q.kind][q.target]];
    if (o && !can(o, ctx)) o = q.kind === 'hunt' ? OBJ_BY_KEY['kill:slime'] : null; // 아직 못 만나는 몬스터면 쉬운 걸로
    if (o) out = taskQuest(o, qty, ctx);
  }
  if (!out && NPC_QUEST_ITEMS.includes(q.item)) out = { kind: 'fetch', item: q.item, qty: Math.max(1, Math.min(6, qty)), reward_coins: Math.max(5, Math.min(40, Math.round(q.reward_coins) || 10)) };
  if (!out) return null;
  out.description = desc || npcQuestText(out);
  return out;
}
// 부탁의 갈래 이름 (같은 갈래가 연달아 나오지 않게 하는 데 쓴다)
export const offerTag = (q) => (q.kind !== 'task' ? (q.kind ?? 'fetch') : q.type === 'kill' ? 'hunt' : q.type === 'visit' ? 'visit' : q.type === 'fish' || q.key === 'gather:반딧불 병' ? 'catch' : 'try');
// 체험 모드(키 없음)의 부탁: 종류를 섞어서 하나. { quest, line }. ctx.avoid: 최근에 받은 갈래(이번엔 피한다)
export function mockOffer(npc, ctx, fetchQuest, rng = Math.random) {
  let o = null;
  for (let i = 0; i < 6; i++) { o = mockOfferOnce(npc, ctx, fetchQuest, rng); if (!(ctx.avoid ?? []).slice(-2).includes(offerTag(o.quest))) break; }
  return o;
}
function mockOfferOnce(npc, ctx, fetchQuest, rng) {
  const r = rng();
  const others = RESIDENTS.filter((x) => x.id !== npc.id);
  let quest; let line;
  if (r < 0.24) { quest = fetchQuest(); line = `마침 잘 됐다! ${quest.item} ${quest.qty}개만 구해다 줄래? 답례는 넉넉히 할게.`; }
  else if (r < 0.44) {
    const to = pickOne(others, rng); const thing = pickOne(SEND_THINGS, rng);
    quest = deliverQuest(to.id, thing); line = `이 ${을(thing)} ${to.name}한테 좀 전해 줄래? 내가 지금 자리를 못 비워서.`;
  } else if (r < 0.6) {
    const s = pickOne(SPOTS.filter((x) => !['plaza', 'scope'].includes(x.id)), rng); const thing = pickOne(LOST_THINGS, rng);
    quest = findQuest(s.id, thing, rng); line = `${s.name} 근처에서 ${을(thing)} 잃어버렸어. 반짝이는 게 보이면 그거야. 찾아 줄래?`;
  } else {
    const night = ctx.night;
    const keys = [...HUNT_KEYS, ...CATCH_KEYS, ...TRY_KEYS, ...VISIT_KEYS, ...VISIT_KEYS.slice(0, 4)].filter((k) => can(OBJ_BY_KEY[k], ctx) && (night || !OBJ_BY_KEY[k].night));
    const o = OBJ_BY_KEY[pickOne(keys, rng)];
    quest = taskQuest(o, between(o.n, rng, o.step), ctx);
    const what = o.text(quest.qty).replace(/^\S+\s/, '');
    line = o.type === 'kill' ? `요즘 던전 몬스터 때문에 걱정이야. ${what}, 부탁해도 될까?`
      : o.type === 'visit' ? `${SPOT_BY_ID[o.target].name}이(가) 요즘 어떤지 궁금해. 한번 가서 보고 와 줄래?`
        : `부탁이 하나 있어. ${what}! 하고 와서 어땠는지 들려줘.`;
  }
  quest.description = npcQuestText(quest);
  return { quest, line };
}

// ---------- 오늘의 이야기: 세 걸음짜리 작은 이야기 ----------
// 키가 있으면 Claude가 새로 쓰고(ai.js writeStory), 없으면 아래 이야기책에서 꺼낸다.
const S = (id, giver, title, intro, steps, outro) => ({ id, giver, title, intro, steps: steps.map(([key, n, text]) => ({ key, n, text })), outro });
export const STORY_BOOK = [
  S('lamp', 'lumi', '꺼진 가로등의 비밀', '요정 루미가 속삭여요. "어젯밤 공원 가로등이 혼자 꺼졌대!"',
    [['talkto:lumi', 1, '요정 루미에게 무슨 일인지 물어보기'], ['gather:반딧불 병', 3, '밤에 반딧불 3마리를 모아 가로등 밝히기'], ['visit:scope', 1, '공원 망원경 옆 가로등 살펴보기']], '가로등이 다시 켜졌어요. 반딧불이 장난친 거였대요!'),
  S('bread', 'pori', '사라진 빵 냄새', '포리 할머니의 화덕이 식었대요. 땔감이 다 떨어졌나 봐요.',
    [['talkto:pori', 1, '포리 할머니에게 사정 듣기'], ['gather:나무', 6, '화덕에 넣을 나무 6개 모으기'], ['eat', 1, '다시 문을 연 가게에서 든든하게 먹기']], '온 동네에 고소한 냄새가 다시 퍼졌어요.'),
  S('letter', 'kkang', '주인 없는 편지', '집배원 깡총의 가방에서 주소 없는 편지가 나왔어요.',
    [['talkto:kkang', 1, '집배원 깡총에게 편지 이야기 듣기'], ['job:deliver', 1, '소포 배달을 도우며 단서 찾기'], ['talkto:deung', 1, '등대지기 등불에게 편지 전하기']], '오래전 친구가 보낸 편지였어요. 등불 할아버지가 한참 웃었대요.'),
  S('ghostlight', 'deung', '등대 아래 푸른 불빛', '등대지기 등불이 밤마다 바닷가에서 푸른 불빛을 본대요.',
    [['visit:lighthouse', 1, '등대에 가서 주변 살펴보기'], ['visit:beach', 1, '모래톱 해변에서 불빛 흔적 찾기'], ['fish', 2, '바닷가에서 낚시하며 기다려 보기']], '푸른 불빛은 밤바다의 반짝이는 물고기 떼였어요.'),
  S('trainee', 'miru', '미루의 달리기 대회', '달리는 미루가 대회를 앞두고 같이 연습할 사람을 찾아요.',
    [['talkto:miru', 1, '달리는 미루와 약속하기'], ['train:agi', 1, '도장에서 발놀림 수련하기'], ['parkour', 1, '파쿠르 코스를 끝까지 완주하기']], '미루가 엄지를 척 올렸어요. "이 정도면 우승이야!"'),
  S('slimeparty', 'byeol', '동굴 슬라임 소동', '길드 접수원 별이가 한숨을 쉬어요. 이끼 동굴에 슬라임이 너무 불어났대요.',
    [['talkto:byeol', 1, '접수원 별이에게 상황 듣기'], ['kill:slime', 4, '이끼 동굴에서 슬라임 4마리 물리치기'], ['move:plunge', 2, '점프 내려찍기로 2번 혼내 주기']], '동굴이 조용해졌어요. 별이가 길드 명부에 이름을 크게 적었대요.'),
  S('crystal', 'kung', '쿵의 새 망치', '대장장이 쿵이 새 망치를 만들 수정을 찾고 있어요.',
    [['talkto:kung', 1, '대장장이 쿵에게 필요한 걸 묻기'], ['gather:빛나는 수정', 2, '이끼 동굴에서 빛나는 수정 2개 캐기'], ['gather:돌', 5, '받침돌로 쓸 돌 5개 캐기']], '쿵! 새 망치 소리가 거리 끝까지 울렸어요.'),
  S('festival', 'momo', '작은 광장 잔치', '모모 시장이 광장에서 작은 잔치를 열고 싶대요.',
    [['talkto:momo', 1, '모모 시장에게 계획 듣기'], ['talk', 3, '이웃 3명에게 잔치 소식 알리기'], ['gift', 1, '이웃 한 명에게 선물 건네기']], '광장에 웃음소리가 가득했어요. 허허!'),
  S('stars', 'bueong', '사서 부엉의 별 지도', '사서 부엉이 오래된 별 지도의 빈칸을 채우고 싶어 해요.',
    [['train:int', 1, '도서관에서 별 지도 공부하기'], ['star', 1, '밤에 망원경으로 별자리 보기'], ['talkto:bueong', 1, '사서 부엉에게 본 것을 알려 주기']], '별 지도의 빈칸에 새 별자리 이름이 적혔어요.'),
  S('farm', 'bori', '농부 보리의 바쁜 하루', '농부 보리네 농장에 일손이 모자라요.',
    [['visit:farm', 1, '새벽 농장에 가 보기'], ['talkto:bori', 1, '농부 보리에게 할 일 묻기'], ['gather:나무', 6, '울타리 고칠 나무 6개 모으기']], '울타리가 튼튼해졌어요. 보리가 큰 소리로 고맙다고 했어요.'),
  S('recipe', 'bogeul', '보글의 새 메뉴', '요리사 보글이 새 메뉴를 만들 재료를 찾고 있어요. 보글보글!',
    [['fish', 2, '싱싱한 물고기 2마리 낚기'], ['job:cook', 1, '주방 알바로 보글 도와주기'], ['eat', 1, '완성된 요리 맛보기']], '새 메뉴가 메뉴판에 올랐어요. 이름은 비밀이래요.'),
  S('tram', 'haru', '선장 하루의 전차 여행', '산책하는 하루가 전차를 타고 옛 바다 이야기를 들려주고 싶대요.',
    [['talkto:haru', 1, '산책하는 하루에게 인사하기'], ['vehicle:tram', 1, '전차를 타고 다른 동네까지 가 보기'], ['visit:harbor', 1, '반딧불 항구에서 바다 바라보기']], '하루의 옛 배가 저 멀리 수평선에 보이는 것 같았어요.'),
  S('counter', 'baram', '바람 사범의 숙제', '바람 사범이 진짜 싸움에서 기술을 써 보라고 숙제를 냈어요.',
    [['talkto:baram', 1, '바람 사범에게 숙제 받기'], ['move:counter', 2, '공격을 아슬아슬 피한 뒤 2번 반격하기'], ['move:charge', 2, '모아 베기를 2번 맞히기']], '사범이 고개를 끄덕였어요. "바람처럼 움직이는구나."'),
  S('mountain', 'sol', '여행자 솔의 지도', '여행자 솔이 섬 지도를 그리는데 높은 곳 풍경이 궁금하대요.',
    [['visit:mount', 1, '바람마루 산에 올라가 보기'], ['visit:hill', 1, '돌무지 언덕에도 가 보기'], ['talkto:sol', 1, '여행자 솔에게 본 풍경 들려주기']], '솔의 지도에 산과 언덕이 예쁘게 그려졌어요.'),
  S('deep', 'byeol', '더 깊은 곳의 소리', '길드에 이상한 신고가 들어왔어요. 던전 아래층에서 쿵쿵 소리가 난대요.',
    [['descend', 1, '던전에서 한 층 더 내려가 보기'], ['kill', 5, '몬스터 5마리 물리치기'], ['talkto:byeol', 1, '접수원 별이에게 보고하기']], '소리의 정체는 잠꼬대하던 큰 몬스터였대요.'),
  S('treasure', 'sol', '바다에 뜬 상자', '여행자 솔이 바다에 둥둥 뜬 상자를 봤대요.',
    [['visit:harbor', 1, '반딧불 항구로 가기'], ['seaLoot', 1, '배를 몰고 바다 보물 1개 건지기'], ['talkto:sol', 1, '여행자 솔에게 보여 주기']], '상자 안에는 오래된 나침반이 들어 있었어요.'),
  S('funday', 'kong', '꼬마 콩이의 소원', '꼬마 콩이가 놀이섬 이야기를 듣고 싶어 눈을 반짝여요.',
    [['ride', 2, '놀이섬에서 놀이기구 2번 타기'], ['isleChest', 1, '섬 보물 상자 하나 열기'], ['talkto:kong', 1, '꼬마 콩이에게 이야기 들려주기']], '콩이는 밤새 놀이섬 꿈을 꿨대요.'),
  S('saving', 'daram', '다람의 도토리 장부', '은행원 다람이 저금 습관을 알려 주고 싶어 해요.',
    [['sell', 30, '물건을 팔아 ✨30 벌기'], ['deposit', 20, '은행에 ✨20 저금하기'], ['talkto:daram', 1, '은행원 다람에게 칭찬받기']], '다람이 장부에 별 스티커를 붙여 줬어요.'),
];
const storyOk = (st, ctx) => st.steps.every((s) => OBJ_BY_KEY[s.key] && can(OBJ_BY_KEY[s.key], ctx));
export const storyReward = (lv) => ({ coins: Math.min(320, 30 + 10 * lv), xp: Math.min(500, 40 + 14 * lv), items: { '회복 물약': 1 } });
// 이야기책에서 다음 이야기: 최근에 한 건 빼고 고른다
export function bookStory(ctx, recent = [], rng = Math.random) {
  const ok = STORY_BOOK.filter((s) => storyOk(s, ctx));
  let cands = ok.filter((s) => !recent.includes(s.id));
  if (!cands.length) cands = ok.filter((s) => s.id !== recent[recent.length - 1]);
  const s = pickOne(cands.length ? cands : ok, rng);
  return { id: s.id, by: 'book', giver: s.giver, title: s.title, intro: s.intro, outro: s.outro, steps: s.steps.map((x) => ({ ...x })), step: 0 };
}
// Claude에게 주는 "쓸 수 있는 걸음" 목록
export function storyObjectives(ctx) {
  return OBJ.filter((o) => can(o, ctx) && (ctx.night || !o.night || true)).map((o) => ({ key: o.key, text: o.text(o.n[1]).replace(/^\S+\s/, ''), max: o.n[1], min: o.n[0] }));
}
export const STORY_KEYS = OBJ.map((o) => o.key);
// Claude가 쓴 이야기를 검사해서 게임이 쓸 수 있게. 못 쓰겠으면 null
export function storyFromAI(res, ctx) {
  const steps = [];
  for (const s of Array.isArray(res?.steps) ? res.steps : []) {
    const o = OBJ_BY_KEY[s?.objective];
    if (!o || !can(o, ctx)) continue;
    const n = Math.max(o.step ? o.n[0] : 1, Math.min(o.n[1], Math.round(Number(s.count)) || 1));
    if (steps.some((x) => x.key === o.key)) continue;
    steps.push({ key: o.key, n, text: String(s.text ?? '').trim().slice(0, 44) || o.text(n) });
  }
  if (steps.length < 2) return null;
  const giver = RESIDENTS.find((r) => r.name === res.giver)?.id ?? '';
  return {
    id: `ai${Date.now().toString(36)}`, by: 'claude', giver, step: 0, steps: steps.slice(0, 3),
    title: String(res.title ?? '').trim().slice(0, 22) || '오늘의 이야기',
    intro: String(res.intro ?? '').trim().slice(0, 90), outro: String(res.outro ?? '').trim().slice(0, 90),
  };
}
