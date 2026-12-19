// 대전에서 줍는 물건들 (무기 7종 × 등급 5단계, 소모품 4종)
export const RARITY = [
  { name: '일반', color: '#d5dbe2', pre: '낡은', mult: 1 },
  { name: '고급', color: '#6fd46a', pre: '단단한', mult: 1.15 },
  { name: '희귀', color: '#4aa8ff', pre: '빛나는', mult: 1.32 },
  { name: '영웅', color: '#c07bff', pre: '달빛', mult: 1.5 },
  { name: '전설', color: '#ffc23d', pre: '별똥', mult: 1.72 },
];
export const MAX_R = RARITY.length - 1;

// kind: melee(휘두르기) · shot(쏘기). skills: 무기마다 스킬 두 개 [Q, R]. Q는 자주 쓰는 기술, R은 오래 기다리는 큰 기술
export const WEAPONS = {
  fist: { icon: '✊', name: '맨손', dmg: 8, cd: 0.4, range: 2.2, kind: 'melee' },
  sword: { icon: '🗡️', name: '검', dmg: 16, cd: 0.44, range: 3.0, kind: 'melee', tip: '빠른 3단 베기', skills: [
    { id: 'dash', icon: '💨', name: '돌진 베기', cd: 6, tip: '앞으로 뚫고 지나가며 벤다' },
    { id: 'wave', icon: '🌙', name: '초승달 검기', cd: 12, tip: '멀리 날아가 줄줄이 베는 검기' }] },
  dagger: { icon: '🔪', name: '쌍단검', dmg: 10, cd: 0.25, range: 2.5, kind: 'melee', tip: '아주 빠른 연속 공격', skills: [
    { id: 'blink', icon: '🌫️', name: '그림자 걸음', cd: 7, tip: '적 등 뒤로 순간이동해 찌른다' },
    { id: 'flurry', icon: '🌀', name: '칼날 난무', cd: 12, tip: '눈 깜짝할 새 여섯 번 벤다' }] },
  spear: { icon: '🔱', name: '창', dmg: 19, cd: 0.6, range: 4.6, kind: 'melee', thrust: true, tip: '멀리 닿는 찌르기', skills: [
    { id: 'spin', icon: '🌪️', name: '회오리 창', cd: 7, tip: '빙글 돌아 주변을 모두 날린다' },
    { id: 'javelin', icon: '⚡', name: '번개 창 던지기', cd: 13, tip: '멀리까지 꿰뚫는 창을 던진다' }] },
  hammer: { icon: '🔨', name: '망치', dmg: 26, cd: 0.95, range: 3.4, kind: 'melee', slam: 3.4, tip: '느리지만 주변을 한꺼번에', skills: [
    { id: 'quake', icon: '💥', name: '땅 가르기', cd: 7, tip: '앞으로 쭉 뻗는 충격파' },
    { id: 'leap', icon: '☄️', name: '도약 내려찍기', cd: 12, tip: '높이 뛰어올라 크게 내려찍는다' }] },
  bow: { icon: '🏹', name: '활', dmg: 13, cd: 0.7, speed: 52, kind: 'shot', tip: '멀리서 빠른 화살', skills: [
    { id: 'volley', icon: '🎯', name: '세 갈래 화살', cd: 6, tip: '화살 세 발을 한꺼번에' },
    { id: 'rain', icon: '🌧️', name: '화살비', cd: 13, tip: '조준한 곳에 화살이 쏟아진다' }] },
  staff: { icon: '🔥', name: '불 지팡이', dmg: 20, cd: 1.15, speed: 26, splash: 3, kind: 'shot', tip: '터지는 불덩이', skills: [
    { id: 'flare', icon: '🎇', name: '불꽃 고리', cd: 7, tip: '붙은 적을 불길로 밀어낸다' },
    { id: 'meteor', icon: '🌠', name: '별똥 소환', cd: 12, tip: '조준한 곳에 별똥을 떨어뜨린다' }] },
  frost: { icon: '❄️', name: '얼음 지팡이', dmg: 12, cd: 0.55, speed: 36, chill: 1.6, kind: 'shot', tip: '맞으면 느려지는 얼음 조각', skills: [
    { id: 'lance', icon: '🧊', name: '얼음 창', cd: 7, tip: '꿰뚫고 지나가며 꽁꽁 얼린다' },
    { id: 'nova', icon: '💠', name: '얼음 폭발', cd: 12, tip: '주변 적을 모두 얼려 느리게' }] },
};
// 스킬로 쏘는 것들: 맞아도 사라지지 않고 뚫고 지나간다 (base 무기의 공격력 × mul)
export const SKILL_SHOTS = {
  wave: { base: 'sword', mul: 1.8, speed: 30, life: 0.7, rad: 1.9, k: 1.5, pierce: true, kind: 'pierce' },
  javelin: { base: 'spear', mul: 2.0, speed: 46, life: 0.95, rad: 1.1, k: 1.7, pierce: true, kind: 'pierce' },
  lance: { base: 'frost', mul: 1.7, speed: 42, life: 0.85, rad: 1.1, k: 0.8, chill: 2.6, pierce: true, kind: 'pierce' },
};
// 몬스터가 쏘는 것 (공격력이 정해져 있다)
export const MOB_SHOTS = { orb: { dmg: 11, speed: 17, life: 2.4, rad: 0.95, kind: 'shot' } };
export const WEAPON_IDS = Object.keys(WEAPONS).filter((k) => k !== 'fist');
// 던지는 폭탄 (소모품이지만 날아가는 건 무기처럼 다룬다)
export const BOMB = { icon: '💣', name: '통통 폭탄', dmg: 46, speed: 17, splash: 4.8, kind: 'lob' };
export const shotSpec = (w) => (w === 'bomb' ? BOMB : SKILL_SHOTS[w] ?? MOB_SHOTS[w] ?? (WEAPONS[w]?.kind === 'shot' ? WEAPONS[w] : null));

export const USES = {
  bandage: { icon: '🩹', name: '붕대', heal: 25, time: 1.3, max: 8, tip: '체력 +25 (빨리 감아요)' },
  potion: { icon: '🧪', name: '회복 물약', heal: 50, time: 2.0, max: 3, tip: '체력 +50' },
  shield: { icon: '🛡️', name: '방패 물약', shield: 50, time: 2.0, max: 3, tip: '보호막 +50' },
  bomb: { icon: '💣', name: '통통 폭탄', throw: true, time: 0, max: 4, tip: '던지면 터져요 · 막기를 깨요 (G)' },
};
export const USE_ORDER = ['bandage', 'potion', 'shield', 'bomb'];
export const newUses = () => ({ bandage: 0, potion: 0, shield: 0, bomb: 0 });

const rOf = (it) => Math.max(0, Math.min(MAX_R, it?.r ?? 0));
export const dmgOf = (it) => (it && WEAPONS[it.w] ? Math.round(WEAPONS[it.w].dmg * RARITY[rOf(it)].mult) : WEAPONS.fist.dmg);
export const itemIcon = (it) => (it.k === 'w' ? WEAPONS[it.w].icon : USES[it.u].icon);
export const itemName = (it) => (it.k === 'w' ? (it.w === 'fist' ? '맨손' : `${RARITY[rOf(it)].pre} ${WEAPONS[it.w].name}`) : `${USES[it.u].name}${it.n > 1 ? ` ×${it.n}` : ''}`);
export const itemColor = (it) => (it.k === 'w' ? RARITY[rOf(it)].color : it.u === 'bomb' ? '#ff9a6a' : '#9ff0b0');

// luck이 높을수록(상자, 가운데 분화구, 별똥별) 좋은 등급이 잘 나온다
export function rollRarity(rng, luck = 0, min = 0) {
  const x = rng() + luck * 0.25;
  return Math.max(min, x > 0.975 ? 4 : x > 0.88 ? 3 : x > 0.68 ? 2 : x > 0.4 ? 1 : 0);
}
const POOL = ['sword', 'sword', 'dagger', 'spear', 'hammer', 'bow', 'bow', 'staff', 'frost'];
export function rollWeapon(rng, luck = 0, min = 0) {
  const w = POOL[Math.floor(rng() * POOL.length)];
  return { k: 'w', w, r: rollRarity(rng, luck, min) };
}
export function rollUse(rng) {
  const x = rng();
  return x < 0.42 ? { k: 'u', u: 'bandage', n: 3 } : x < 0.64 ? { k: 'u', u: 'potion', n: 1 } : x < 0.84 ? { k: 'u', u: 'shield', n: 1 } : { k: 'u', u: 'bomb', n: 1 };
}
export function rollFloor(rng, luck = 0) { return rng() < 0.55 ? rollWeapon(rng, luck) : rollUse(rng); }

// 받은 데이터가 이상하면 버린다
export function sanitizeItem(it) {
  if (!it || typeof it !== 'object') return null;
  if (it.k === 'w' && WEAPONS[it.w] && it.w !== 'fist') return { k: 'w', w: it.w, r: Math.max(0, Math.min(MAX_R, Math.floor(it.r) || 0)) };
  if (it.k === 'u' && USES[it.u]) return { k: 'u', u: it.u, n: Math.max(1, Math.min(USES[it.u].max, Math.floor(it.n) || 1)) };
  return null;
}
