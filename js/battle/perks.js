// 판 안에서 크는 힘: 경험치 → 레벨업 → 능력 3개 중 하나 고르기
// cat: atk(공격) · def(버티기) · move(몸놀림). max: 같은 능력을 겹쳐 고를 수 있는 횟수
export const PERKS = [
  { id: 'sharp', cat: 'atk', icon: '🗡️', name: '날카로운 날', tip: '모든 피해 +12%', max: 3 },
  { id: 'crit', cat: 'atk', icon: '🎯', name: '급소 찌르기', tip: '치명타 확률 +20% (피해 1.8배)', max: 2 },
  { id: 'heavy', cat: 'atk', icon: '💢', name: '묵직한 한 방', tip: '콤보 마무리·스킬의 큰 타격 +25%', max: 2 },
  { id: 'execute', cat: 'atk', icon: '⚰️', name: '마무리꾼', tip: '체력이 절반 아래인 적에게 +25%', max: 1 },
  { id: 'burn', cat: 'atk', icon: '🔥', name: '불씨', tip: '맞은 적이 3초 동안 불탄다', max: 1 },
  { id: 'chain', cat: 'atk', icon: '⚡', name: '번개 사슬', tip: '공격이 가끔 옆의 적에게 번개로 튄다', max: 1 },
  { id: 'back', cat: 'atk', icon: '🥷', name: '암습', tip: '등 뒤에서 치면 피해 +45%', max: 1 },
  { id: 'frenzy', cat: 'atk', icon: '💨', name: '연타', tip: '공격 속도 +12%', max: 2 },
  { id: 'giant', cat: 'atk', icon: '👾', name: '몬스터 사냥꾼', tip: '몬스터에게 피해 +40%, 경험치 +30%', max: 1 },
  { id: 'vamp', cat: 'def', icon: '🩸', name: '흡혈', tip: '준 피해의 10%만큼 체력 회복', max: 2 },
  { id: 'tough', cat: 'def', icon: '❤️', name: '튼튼한 몸', tip: '최대 체력 +25 (바로 채워진다)', max: 3 },
  { id: 'armor', cat: 'def', icon: '🦺', name: '두꺼운 가죽', tip: '받는 피해 -12%', max: 2 },
  { id: 'regen', cat: 'def', icon: '🌿', name: '숨 고르기', tip: '4초 동안 안 맞으면 체력이 차오른다', max: 1 },
  { id: 'phoenix', cat: 'def', icon: '🪶', name: '불사조 깃털', tip: '쓰러질 때 한 번, 체력 50으로 되살아난다', max: 1 },
  { id: 'bounty', cat: 'def', icon: '🏅', name: '사냥의 기쁨', tip: '처치하면 체력 30 · 보호막 30 회복', max: 1 },
  { id: 'wall', cat: 'def', icon: '🛡️', name: '철벽', tip: '막기 버티는 힘 +50%, 쳐내기 타이밍이 넉넉해진다', max: 1 },
  { id: 'swift', cat: 'move', icon: '👟', name: '날쌘 발', tip: '이동 속도 +10%', max: 2 },
  { id: 'djump', cat: 'move', icon: '🦘', name: '이단 점프', tip: '공중에서 한 번 더 뛴다', max: 1 },
  { id: 'roll', cat: 'move', icon: '🌀', name: '구르기 달인', tip: '구르기를 거의 두 배 자주 쓴다', max: 1 },
  { id: 'haste', cat: 'move', icon: '⏱️', name: '재빠른 손', tip: '스킬 쿨타임 -20%', max: 2 },
  { id: 'mist', cat: 'move', icon: '🌫️', name: '안개 걸음', tip: '안개 피해 절반, 안개 속에서 더 빨리 달린다', max: 1 },
  { id: 'luck', cat: 'move', icon: '🍀', name: '행운의 별', tip: '상자에서 나오는 무기 등급이 한 단계 높다', max: 1 },
];
export const PERK_BY_ID = Object.fromEntries(PERKS.map((p) => [p.id, p]));
export const CAT_COLOR = { atk: '#ff8a5a', def: '#6fd46a', move: '#6ab8ff' };
export const CAT_NAME = { atk: '공격', def: '버티기', move: '몸놀림' };

// 레벨 n이 되려면 모아야 하는 경험치 (LV_XP[n - 1])
export const LV_XP = [0, 35, 90, 160, 250, 360, 490, 640, 810, 1000];
export const MAX_LV = LV_XP.length;
export const levelOf = (xp) => { let l = 1; while (l < MAX_LV && xp >= LV_XP[l]) l++; return l; };
// 지금 레벨에서 다음 레벨까지 얼마나 찼나 (0~1)
export const lvProgress = (xp, lv) => (lv >= MAX_LV ? 1 : Math.max(0, Math.min(1, (xp - LV_XP[lv - 1]) / (LV_XP[lv] - LV_XP[lv - 1]))));
export const XP = { kill: 60, killPerLv: 10, chest: 12, star: 40, alive: 1 / 3 };

// 아직 더 고를 수 있는 능력 가운데 3개. 되도록 갈래가 서로 다르게 뽑는다.
export function rollPerks(have, rng = Math.random) {
  const pool = PERKS.filter((p) => (have[p.id] ?? 0) < p.max);
  const out = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const cats = new Set(out.map((id) => PERK_BY_ID[id].cat));
    const fresh = pool.filter((p) => !cats.has(p.cat));
    const from = fresh.length ? fresh : pool;
    const p = from[Math.floor(rng() * from.length)];
    out.push(p.id); pool.splice(pool.indexOf(p), 1);
  }
  return out;
}
