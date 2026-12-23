// 별똥섬의 야생 몬스터: 풀숲의 슬라임 무리, 멀리서 쏘는 도깨비불, 길목을 지키는 바위 골렘, 분화구의 별똥 골렘(보스).
// 자리는 씨앗으로 정해져서 모든 사람 화면에서 같고, 움직임과 체력은 방장이 정한다 (game.js).
import * as THREE from '../../vendor/three.mjs';
import { makeMonster, animateMonster } from '../monsters.js?v=5.26';
import { preloadMonsters } from '../monskin.js?v=5.26';
preloadMonsters(['slime', 'wisp', 'golem']); // 판이 시작되기 전에 모델을 받아 둔다
import { rngOf, blocked, ISLE_R } from './map.js?v=5';

// spd 걷는 빠르기 · aggro 알아채는 거리 · leash 집에서 이만큼 멀어지면 돌아간다 · range 공격을 시작하는 거리
// wind 공격을 미리 알리는 시간(이때 피하거나 막는다) · cool 다음 공격까지 · rad 몸 두께(맞는 범위에 더한다)
export const MOBS = {
  slime: { name: '슬라임', icon: '', hp: 45, spd: 4.4, aggro: 13, leash: 26, range: 2.2, wind: 0.5, cool: 1.2, dmg: 9, xp: 14, rad: 0.35, hit: 2.7, push: 1 },
  wisp: { name: '도깨비불', icon: '', hp: 34, spd: 3.8, aggro: 19, leash: 30, range: 15, keep: 9, wind: 0.65, cool: 2.0, dmg: 11, xp: 18, rad: 0.25, push: 1 },
  golem: { name: '바위 골렘', icon: '🗿', hp: 260, spd: 3.5, aggro: 15, leash: 30, range: 4.4, wind: 0.9, cool: 1.6, dmg: 24, xp: 70, rad: 1.3, slam: 4.8, elite: true, push: 0.15 },
  boss: { name: '별똥 골렘', icon: '☄️', hp: 800, spd: 3.7, aggro: 24, leash: 36, range: 6.4, wind: 1.0, cool: 1.5, dmg: 30, xp: 200, rad: 2.3, slam: 7.2, boss: true, push: 0 },
};
// 구역(풀밭·단풍·눈밭·모래)마다 색이 다르다
const LOOK = {
  slime: ['slime', 'slime:fire', 'slime:ice', 'slime:toxic'],
  wisp: ['wisp:wind', 'wisp:star', 'wisp:ice', 'wisp'],
  golem: ['golem', 'golem', 'golem:wind', 'golem:sky'],
  boss: ['golem:crystal', 'golem:crystal', 'golem:crystal', 'golem:crystal'],
};
const SCALE = { slime: 0.85, wisp: 1, golem: 0.8, boss: 1.45 };
const SLIME_C = ['#5fe08a', '#ff9a3a', '#7fd0ff', '#d8e04a'];

// 몬스터 자리: [{ id, n, kind, x, z, camp, biome }]
export function planMobs(A, seed) {
  const rng = rngOf((seed ^ 0x7f4a7c15) >>> 0);
  const out = []; const camps = [];
  const add = (kind, x, z, camp) => out.push({ id: `#m${out.length}`, n: out.length, kind, x, z, camp, biome: A.biomeAt(x, z) });
  const okAt = (x, z, pad) => {
    const h = A.hAt(x, z); if (h < 1.3 || Math.hypot(x, z) > ISLE_R - 24) return false;
    if (Math.abs(A.hAt(x + 3, z) - h) > 1.6 || Math.abs(A.hAt(x, z + 3) - h) > 1.6) return false; // 가파른 산비탈은 뺀다
    if (blocked(A, x, h + 1, z)) return false;
    for (const p of A.pois) if (Math.hypot(p.x - x, p.z - z) < p.r + pad) return false;
    return camps.every((c) => Math.hypot(c.x - x, c.z - z) > 34);
  };
  const place = (min, max, pad) => { for (let t = 0; t < 40; t++) { const a = rng() * Math.PI * 2; const d = min + rng() * (max - min); const x = Math.cos(a) * d; const z = Math.sin(a) * d; if (okAt(x, z, pad)) { camps.push({ x, z }); return { x, z }; } } return null; };
  add('boss', A.crater.x, A.crater.z, 0); camps.push({ x: A.crater.x, z: A.crater.z });
  for (let i = 0; i < 4; i++) { const c = place(62, 150, 12); if (c) add('golem', c.x, c.z, camps.length); }
  for (let i = 0; i < 9; i++) {
    const c = place(34, 168, 8); if (!c) continue;
    const n = 2 + (rng() < 0.6 ? 1 : 0);
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + rng(); add('slime', c.x + Math.cos(a) * 2.6, c.z + Math.sin(a) * 2.6, camps.length); }
    if (rng() < 0.45) add('wisp', c.x + (rng() - 0.5) * 5, c.z + (rng() - 0.5) * 5, camps.length);
  }
  for (let i = 0; i < 4; i++) { const c = place(40, 165, 6); if (c) { add('wisp', c.x, c.z, camps.length); add('wisp', c.x + 3, c.z + 2, camps.length); } }
  return out;
}

// 몬스터 모습. 조명은 떼어 낸다 (판 도중에 조명 수가 바뀌면 화면이 멈칫한다)
export function makeMob(kind, biome = 0) {
  const inner = makeMonster(LOOK[kind][biome] ?? LOOK[kind][0]);
  const lights = []; inner.traverse((o) => { if (o.isLight) lights.push(o); });
  for (const l of lights) l.parent.remove(l);
  if (kind === 'slime') { // 유리처럼 비치는 재질은 무거워서, 살짝 비치는 젤리로 바꾼다
    const u = inner.userData; const m = u.body.material; m.transmission = 0; m.transparent = true; m.opacity = 0.9; m.iridescence = 0;
    m.color.set(SLIME_C[biome] ?? SLIME_C[0]); m.emissive.set(SLIME_C[biome] ?? SLIME_C[0]); m.emissiveIntensity = 0.28; // 노을·달밤에도 색이 또렷하게
    for (const b of u.insides) inner.remove(b); u.insides = [];
  }
  if (kind === 'golem' || kind === 'boss') { // 던전용 어두운 바위라서 햇빛 아래에서는 새까맣게 보인다: 밝게 하고 울퉁불퉁함을 줄인다
    const seen = new Set(); inner.traverse((o) => { const m = o.material; if (!m?.map || seen.has(m)) return; seen.add(m); m.color.setScalar(kind === 'boss' ? 2.4 : 1.9); m.bumpScale = 3; if (!m.emissiveIntensity || m.emissive.getHex() === 0) { m.emissive.set(kind === 'boss' ? '#3a2a7a' : '#2a2018'); m.emissiveIntensity = 0.5; } });
  }
  const sc = (inner.userData.sc ?? 1) * SCALE[kind]; inner.scale.setScalar(sc);
  inner.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  const g = new THREE.Group(); g.add(inner);
  g.userData = { inner, kind, sc, barY: (inner.userData.barY ?? 2.2) * sc + (kind === 'wisp' ? 1.7 : 0.2), t: Math.random() * 10 };
  return g;
}
// st: 0 가만히 · 1 움직임 · 2 공격 준비
export function animateMob(g, dt, st, near) {
  const u = g.userData; u.t += dt;
  const iu = u.inner.userData;
  iu.state = st === 2 ? 'tele' : '';
  if (iu.kind === 'slime' && !near) return; // 멀리 있는 슬라임은 출렁이지 않는다 (꼭짓점을 하나하나 옮기는 게 무겁다)
  animateMonster(u.inner, u.t, st === 1);
  if (st === 2 && iu.kind === 'slime') u.inner.position.y = 0.5 + Math.sin(u.t * 30) * 0.06; // 덮치기 전에 움찔움찔
  if (st === 2 && iu.kind === 'wisp') u.inner.scale.setScalar(u.sc * (1.15 + Math.sin(u.t * 26) * 0.1)); else if (iu.kind === 'wisp') u.inner.scale.setScalar(u.sc);
}
export function disposeMob(g) {
  g.traverse((o) => { if (o.geometry && !o.isSprite && !o.geometry.userData.shared) o.geometry.dispose(); }); // 이름표·체력바(스프라이트)의 모양은 모두 같이 쓰는 것이라 그대로 둔다
}
