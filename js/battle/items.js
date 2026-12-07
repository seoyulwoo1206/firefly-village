// 대전에서 줍는 물건들 (무기 4종 × 등급 3단계, 소모품 3종)
export const RARITY = [
  { name: '일반', color: '#e4e9ee' },
  { name: '희귀', color: '#4aa8ff' },
  { name: '전설', color: '#ffc23d' },
];

export const WEAPONS = {
  fist: { icon: '✊', names: ['맨손', '맨손', '맨손'], dmg: [8, 8, 8], cd: 0.42, range: 2.2, kind: 'melee' },
  sword: { icon: '🗡️', names: ['나무 검', '강철 검', '별빛 검'], dmg: [16, 23, 31], cd: 0.46, range: 3.0, kind: 'melee', tip: '가까이서 빠르게 베기' },
  hammer: { icon: '🔨', names: ['돌 망치', '쇠 망치', '천둥 망치'], dmg: [26, 35, 46], cd: 1.0, range: 3.4, kind: 'melee', slam: 3.2, tip: '느리지만 주변을 한꺼번에 내려찍기' },
  bow: { icon: '🏹', names: ['사냥 활', '바람 활', '별빛 활'], dmg: [13, 19, 26], cd: 0.75, speed: 48, kind: 'shot', tip: '멀리서 빠른 화살' },
  staff: { icon: '🔥', names: ['불씨 지팡이', '불꽃 지팡이', '태양 지팡이'], dmg: [20, 28, 38], cd: 1.25, speed: 24, splash: 3, kind: 'shot', tip: '느린 불덩이, 맞은 곳 주변까지 데미지' },
};

export const USES = {
  bandage: { icon: '🩹', name: '붕대', heal: 25, cap: 100, time: 1.3, max: 8, tip: '체력 +25 (빨리 감아요)' },
  potion: { icon: '🧪', name: '회복 물약', heal: 50, cap: 100, time: 2.0, max: 3, tip: '체력 +50' },
  shield: { icon: '🛡️', name: '방패 물약', shield: 50, time: 2.0, max: 3, tip: '보호막 +50' },
};
export const USE_ORDER = ['bandage', 'potion', 'shield'];

export const itemIcon = (it) => (it.k === 'w' ? WEAPONS[it.w].icon : USES[it.u].icon);
export const itemName = (it) => (it.k === 'w' ? WEAPONS[it.w].names[it.r] : `${USES[it.u].name}${it.n > 1 ? ` ×${it.n}` : ''}`);
export const itemColor = (it) => (it.k === 'w' ? RARITY[it.r].color : '#9ff0b0');

// luck이 높을수록(상자, 가운데 분화구) 좋은 등급이 잘 나온다
export function rollRarity(rng, luck = 0) {
  const x = rng() + luck * 0.25;
  return x > 0.93 ? 2 : x > 0.62 ? 1 : 0;
}
export function rollWeapon(rng, luck = 0) {
  const w = ['sword', 'sword', 'bow', 'bow', 'staff', 'hammer'][Math.floor(rng() * 6)];
  return { k: 'w', w, r: rollRarity(rng, luck) };
}
export function rollUse(rng) {
  const x = rng();
  return x < 0.5 ? { k: 'u', u: 'bandage', n: 3 } : x < 0.78 ? { k: 'u', u: 'potion', n: 1 } : { k: 'u', u: 'shield', n: 1 };
}
export function rollFloor(rng, luck = 0) { return rng() < 0.55 ? rollWeapon(rng, luck) : rollUse(rng); }

// 받은 데이터가 이상하면 버린다
export function sanitizeItem(it) {
  if (!it || typeof it !== 'object') return null;
  if (it.k === 'w' && WEAPONS[it.w] && it.w !== 'fist') return { k: 'w', w: it.w, r: Math.max(0, Math.min(2, Math.floor(it.r) || 0)) };
  if (it.k === 'u' && USES[it.u]) return { k: 'u', u: it.u, n: Math.max(1, Math.min(USES[it.u].max, Math.floor(it.n) || 1)) };
  return null;
}
