// v5.23 이웃과 친해지면 받는 확실한 보상.
// 하트(♥)가 차는 단계마다 보상이 하나씩 열린다. 이 파일에는 three.js도 화면도 없다. 무엇을 주는지만 정한다.
//   ♥♥ 친구(3점)            🎁 매일 처음 말 걸 때 선물 · 가게 주인이면 10% 할인
//   ♥♥♥ 친한 친구(5점)      ⭐ 특별 부탁(보상 2배 + 특산 선물) · 15% 할인
//   ♥♥♥♥ 단짝(7점)          그 주민만 주는 전용 꾸미기(옷장) · 20% 할인
//   ♥♥♥♥♥ 둘도 없는 사이(9점) 우정 증표(늘 켜져 있는 능력) · 25% 할인
import { RESIDENTS, WEARS, ICON, SELL } from './data.js?v=5.23';
import { OBJ_BY_KEY, canDo, npcQuestText } from './missions.js?v=5.23';

export const heartsOf = (f) => Math.min(5, Math.ceil(Math.max(0, f) / 2));
// 0: 아는 사이 · 1: 친구 · 2: 친한 친구 · 3: 단짝 · 4: 둘도 없는 사이
export const bondTier = (f) => Math.max(0, heartsOf(f) - 1);
export const TIER_AT = [0, 3, 5, 7, 9]; // 그 단계가 되는 친밀도
export const TIER_NAME = ['아는 사이', '친구', '친한 친구', '단짝', '둘도 없는 사이'];
export const DISCOUNT = [0, 0.1, 0.15, 0.2, 0.25];
export const BANK_BONUS = [0, 0.005, 0.01, 0.015, 0.02]; // 은행원과 친하면 이자가 더 붙는다
// 하루에 대화로 오르는 친밀도와 선물 횟수 (주민 한 명마다). 보상이 붙었으니 하루 만에 다 채우지 못하게.
export const TALK_CAP = 1; export const GIFT_CAP = 1;

// 값을 깎아 주는 가게가 아닌 곳은 친해지면 다른 덤을 준다
export const PLACE_PERK = {
  bank: (t) => `🏦 이자 +${BANK_BONUS[t] * 100}%p`,
  guild: (t) => `⚔️ 의뢰 보상 +${DISCOUNT[t] * 100}%`,
  post: (t) => `📦 배달 알바비 +${DISCOUNT[t] * 100}%`,
  cityhall: (t) => `🏅 칭호 축하금 +${DISCOUNT[t] * 100}%`,
};
export const placePerkText = (placeId, tier) => (PLACE_PERK[placeId] ? PLACE_PERK[placeId](tier) : `🏷️ ${DISCOUNT[tier] * 100}% 할인`);

// 우정 증표의 능력 종류
export const PERK_TEXT = {
  hp: (v) => `최대 체력 +${v}`, en: (v) => `최대 기운 +${v}`, atk: (v) => `공격력 +${Math.round(v * 100)}%`, def: (v) => `받는 피해 -${Math.round(v * 100)}%`,
  xp: (v) => `경험치 +${Math.round(v * 100)}%`, spd: (v) => `이동 속도 +${Math.round(v * 100)}%`, crit: (v) => `치명타 +${Math.round(v * 100)}%`,
  sell: (v) => `파는 값 +${Math.round(v * 100)}%`, pay: (v) => `알바비 +${Math.round(v * 100)}%`, interest: (v) => `은행 이자 +${v * 100}%p`,
  disc: (v) => `모든 가게 ${Math.round(v * 100)}% 더 할인`, friend: (v) => `${Math.round(v * 100)}% 확률로 친밀도 +1 더`, food: (v) => `음식 회복 +${Math.round(v * 100)}%`, chop: (v) => `나무·돌 캐는 힘 +${v}`,
};

// gifts: 매일 선물 [물건, 개수] · treat: 특별 부탁을 들어주면 받는 특산 선물 · keep: 우정 증표 · special: 특별 부탁 후보
// special 한 줄은 "목표키*개수"(missions.js의 OBJ) 또는 "fetch:물건*개수"
export const BONDS = {
  pori: { gifts: [['도토리빵', 1], ['꿀 도넛', 1]], treat: ['꿀 도넛', 3], keep: { name: '할머니의 비법 수첩', icon: '📒', perk: 'food', val: 0.25 }, special: ['talk*4', 'fetch:나무*8', 'fetch:방울버섯*3'] },
  ben: { gifts: [['나무', 2], ['고대 목재', 1]], treat: ['고대 목재', 3], keep: { name: '벤의 손때 묻은 숫돌', icon: '🪚', perk: 'chop', val: 1 }, special: ['gather:나무*12', 'fetch:고대 목재*3', 'fetch:돌*8'] },
  lumi: { gifts: [['빛나는 수정', 1], ['이끼', 1]], treat: ['달빛 조각', 1], keep: { name: '루미의 반딧불 병', icon: '🫙', perk: 'xp', val: 0.08 }, special: ['gather:반딧불 병*6', 'star*1', 'gather:빛나는 수정*4'] },
  toto: { gifts: [['회복 물약', 1]], treat: ['회복 물약', 3], keep: { name: '토토의 단골 도장', icon: '🔖', perk: 'sell', val: 0.12 }, special: ['sell*100', 'fetch:빛나는 수정*3', 'fetch:낡은 톱니*3'] },
  momo: { gifts: [['꿀 도넛', 1], ['꼬치', 1]], treat: ['귀환 깃털', 2], keep: { name: '명예 시민 훈장', icon: '🎖️', perk: 'pay', val: 0.15 }, special: ['talk*5', 'favor*2', 'visit:mount*1'] },
  daram: { gifts: [['coins', 6]], treat: ['coins', 40], keep: { name: '황금 도토리 통장', icon: '📗', perk: 'interest', val: 0.02 }, special: ['deposit*80', 'sell*80'] },
  bogeul: { gifts: [['꼬치', 1], ['당근', 2]], treat: ['꼬치', 3], keep: { name: '보글의 국자', icon: '🥄', perk: 'en', val: 20 }, special: ['job:cook*2', 'fetch:통통 새우*3', 'fetch:무지개 붕어*2'] },
  kung: { gifts: [['돌', 2], ['낡은 톱니', 1]], treat: ['불씨 광석', 2], keep: { name: '쿵의 강철 숫돌', icon: '⚒️', perk: 'atk', val: 0.06 }, special: ['gather:돌*10', 'fetch:불씨 광석*3', 'gather:낡은 톱니*4', 'kill:beetle*5'] },
  silbi: { gifts: [['바람꽃', 1]], treat: ['모래 장미', 2], keep: { name: '실비의 은골무', icon: '🧵', perk: 'def', val: 0.04 }, special: ['gift*2', 'fetch:바람꽃*3', 'fetch:꽃다발*2'] },
  teun: { gifts: [['회복 물약', 1]], treat: ['회복 물약', 3], keep: { name: '관장의 아령', icon: '🏋️', perk: 'hp', val: 25 }, special: ['train*3', 'parkour*1', 'kill*10'] },
  bueong: { gifts: [['빛나는 수정', 1]], treat: ['빛나는 수정', 3], keep: { name: '부엉의 깃펜', icon: '🪶', perk: 'xp', val: 0.08 }, special: ['train:int*2', 'star*1', 'gather:빛나는 수정*4'] },
  baram: { gifts: [['회복 물약', 1]], treat: ['회복 물약', 3], keep: { name: '사범의 목검', icon: '🗡️', perk: 'crit', val: 0.05 }, special: ['move:counter*5', 'move:charge*5', 'move:combo3*6', 'train:agi*2'] },
  kkang: { gifts: [['귀환 깃털', 1]], treat: ['귀환 깃털', 2], keep: { name: '깡총의 운동화', icon: '👟', perk: 'spd', val: 0.05 }, special: ['job:deliver*3', 'talk*5'] },
  byeol: { gifts: [['회복 물약', 1], ['귀환 깃털', 1]], treat: ['귀환 깃털', 2], keep: { name: '길드 행운 방울', icon: '🔔', perk: 'crit', val: 0.04 }, special: ['boss*1', 'kill*12', 'descend*3'] },
  nari: { gifts: [['꽃다발', 1]], treat: ['꽃다발', 2], keep: { name: '나리의 꽃반지', icon: '💍', perk: 'friend', val: 0.25 }, special: ['gift*3', 'fetch:바람꽃*3'] },
  kkwaek: { gifts: [['꼬치', 1]], treat: ['꼬치', 4], keep: { name: '꽥꽥의 비법 양념', icon: '🧂', perk: 'food', val: 0.2 }, special: ['fish*5', 'fetch:통통 새우*3'] },
  cheol: { gifts: [['은빛 송어', 1], ['통통 새우', 1]], treat: ['꼬마 문어', 2], keep: { name: '철썩의 행운 찌', icon: '🎣', perk: 'sell', val: 0.08 }, special: ['fish*6', 'fetch:달빛 메기*2', 'fetch:무지개 붕어*3'] },
  bori: { gifts: [['당근', 2]], treat: ['당근', 5], keep: { name: '보리의 네잎클로버', icon: '🍀', perk: 'hp', val: 20 }, special: ['gather:돌*8', 'gather:나무*12'] },
  kong: { gifts: [['돌', 1], ['소라 껍데기', 1]], treat: ['빛나는 수정', 2], keep: { name: '콩이의 딱지', icon: '🃏', perk: 'xp', val: 0.05 }, special: ['kill:slime*6', 'parkour*1', 'gather:반딧불 병*5'] },
  deung: { gifts: [['소라 껍데기', 1], ['모래 게', 1]], treat: ['달빛 조각', 1], keep: { name: '등불의 낡은 등잔', icon: '🏮', perk: 'def', val: 0.04 }, special: ['kill:wisp*4', 'gather:반딧불 병*6', 'fish*5'] },
  miru: { gifts: [['도토리빵', 1]], treat: ['회복 물약', 2], keep: { name: '미루의 운동화 끈', icon: '🎽', perk: 'spd', val: 0.04 }, special: ['parkour*1', 'train:agi*2', 'train*3'] },
  sol: { gifts: [['방울버섯', 1], ['바람꽃', 1], ['모래 장미', 1]], treat: ['모래 장미', 2], keep: { name: '솔의 나침반', icon: '🧭', perk: 'en', val: 20 }, special: ['isleChest*1', 'seaLoot*2', 'ride*3', 'visit:mount*1'] },
  duri: { gifts: [['도토리빵', 1], ['꼬치', 1], ['꿀 도넛', 1]], treat: ['회복 물약', 2], keep: { name: '두리의 쿠폰북', icon: '🎟️', perk: 'disc', val: 0.05 }, special: ['sell*100', 'fetch:꿀 도넛*3', 'fetch:꽃다발*2'] },
  haru: { gifts: [['통통 새우', 1], ['꼬마 문어', 1]], treat: ['꼬마 문어', 2], keep: { name: '옛 선장의 망원경', icon: '🔭', perk: 'atk', val: 0.05 }, special: ['seaRace*1', 'seaLoot*2', 'gather:진주*1', 'fish*5'] },
};
export const bondWear = (id) => WEARS.find((w) => w.bond === id) ?? null;
export const keepText = (k) => PERK_TEXT[k.perk](k.val);
// 가진 증표들의 능력 합계
export const perkSum = (keeps, type) => (keeps ?? []).reduce((s, id) => s + (BONDS[id]?.keep.perk === type ? BONDS[id].keep.val : 0), 0);

// 대화창 "우정 보상" 목록: 단계마다 무엇이 열리는지 (keeper: 이 주민이 맡은 가게 id 또는 null)
export function bondRewards(id, keeperOf) {
  const B = BONDS[id]; const w = bondWear(id);
  const shop = (t) => (keeperOf ? ` · ${placePerkText(keeperOf, t)}` : '');
  return [
    { tier: 1, text: `🎁 매일 선물${shop(1)}` },
    { tier: 2, text: `⭐ 특별 부탁 (보상 2배)${shop(2)}` },
    { tier: 3, text: `${w ? `${w.icon} ${w.name}` : '🎀 전용 꾸미기'}${shop(3)}` },
    { tier: 4, text: `${B.keep.icon} ${B.keep.name} (${keepText(B.keep)})${shop(4)}` },
  ];
}

// 오늘의 선물: [물건, 개수]. 단짝부터는 하나 더 준다
export function dailyGiftOf(id, tier, rng = Math.random) {
  const B = BONDS[id]; if (!B || tier < 1) return null;
  const [item, qty] = B.gifts[Math.floor(rng() * B.gifts.length)];
  return { item, qty: item === 'coins' ? qty * (tier >= 3 ? 2 : 1) : qty + (tier >= 3 ? 1 : 0) };
}

// ---------- 특별 부탁 ----------
const FETCH_REQ = { '낡은 톱니': { lv: 3 }, '불씨 광석': { lv: 6 }, 바람꽃: { sea: true }, 방울버섯: { sea: true } };
const FETCH_VAL = { 나무: 4, 돌: 4, '고대 목재': 12, '빛나는 수정': 14, '낡은 톱니': 14, '불씨 광석': 20, '통통 새우': 14, '무지개 붕어': 13, '달빛 메기': 22, '꼬마 문어': 22, 바람꽃: 10, 방울버섯: 10, 꽃다발: 16, '꿀 도넛': 12 };
const lvMul = (lv) => 1 + 0.06 * (Math.max(1, lv) - 1);
function parseSpecial(s, ctx) {
  const [key, n] = s.split('*'); const qty = Number(n) || 1;
  if (key.startsWith('fetch:')) {
    const item = key.slice(6); const req = FETCH_REQ[item] ?? {};
    if ((req.lv ?? 1) > ctx.lv || (req.sea && !ctx.sea)) return null;
    return { kind: 'fetch', item, qty, reward_coins: Math.min(240, Math.round((6 + (FETCH_VAL[item] ?? (SELL[item] ?? 6) * 1.3) * qty) * 2)) };
  }
  const o = OBJ_BY_KEY[key];
  if (!o || !canDo(o, ctx)) return null;
  return { kind: 'task', key: o.key, type: o.type, target: o.target, qty, prog: 0, reward_coins: Math.min(240, Math.round((o.pay * qty * lvMul(ctx.lv) * 1.25 + 6) * 2)) };
}
// 이 주민이 지금 줄 수 있는 특별 부탁 하나. 없으면 null. avoidKey: 지난번에 준 것(되도록 피한다)
export function specialOffer(id, ctx, rng = Math.random, avoidKey = '') {
  const B = BONDS[id]; if (!B) return null;
  let cands = B.special.map((s) => parseSpecial(s, ctx)).filter(Boolean);
  if (!cands.length) return null;
  const tag = (q) => (q.kind === 'fetch' ? `fetch:${q.item}` : q.key);
  if (cands.length > 1) cands = cands.filter((q) => tag(q) !== avoidKey);
  const q = cands[Math.floor(rng() * cands.length)];
  const [item, qty] = B.treat;
  return { ...q, special: true, tag: tag(q), bonus: { item, qty }, description: npcQuestText(q) };
}
export const bonusText = (b) => (!b ? '' : b.item === 'coins' ? `✨${b.qty} 더` : `${ICON[b.item] ?? '🎁'} ${b.item} ${b.qty}개`);
export const residentName = (id) => RESIDENTS.find((r) => r.id === id)?.name ?? id;
