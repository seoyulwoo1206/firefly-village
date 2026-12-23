// 섬 지형, 하늘, 구름, 풀, 물, 바다
import * as THREE from '../vendor/three.mjs';
import { noise3 } from './monsters.js?v=5.31';

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function fbm2(x, z) { let s = 0; let a = 0.5; let f = 1; for (let i = 0; i < 4; i++) { s += a * noise3(x * f, 0.5, z * f); a *= 0.5; f *= 2; } return s; }
export function distSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax; const vz = bz - az; const L2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2));
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}

export const WORLD_R = 124;
export const SEA_Y = -0.75;
export const POND = { x: 16, z: 47, r: 8.5 };
export const PLAZA_R = 11;
export const CURB = 0.14;
export const CITY = { x1: -51, x2: 51, z1: -29, z2: 29 };
// 인도 블록 (도로 사이의 땅)
export const BLOCKS = [
  { id: 'NA', x1: -45.5, x2: -26.5, z1: -23.5, z2: -3.5 },
  { id: 'NB', x1: -21.5, x2: 21.5, z1: -23.5, z2: -3.5 },
  { id: 'ND', x1: 26.5, x2: 45.5, z1: -23.5, z2: -3.5 },
  { id: 'SA', x1: -45.5, x2: -26.5, z1: 3.5, z2: 23.5 },
  { id: 'SB', x1: -21.5, x2: -3.5, z1: 3.5, z2: 23.5 },
  { id: 'SC', x1: 3.5, x2: 21.5, z1: 3.5, z2: 23.5 },
  { id: 'SD', x1: 26.5, x2: 45.5, z1: 3.5, z2: 23.5, lawn: true },
];
// 내 집터: 여기와 도시 바깥에만 건물을 지을 수 있다
export const LOT = { x1: 27.5, x2: 44.5, z1: 4.5, z2: 22.5 };
export const PIER = { x1: 17.6, x2: 22.4, z1: 107, z2: 133, y: 0.5 };
// v5.8 큰 섬 항구: 남쪽(PIER) 말고도 동·서·북쪽에 배 타는 곳이 있다. dock은 나무 부두, boat는 배가 서는 곳(yaw는 바다 쪽), land는 내리면 서는 곳
export const HARBORS = [
  { id: 'main', main: true, name: '반딧불 항구', side: '남쪽', emoji: '⚓', dock: PIER, boat: { x: 15.9, z: 124, yaw: 0 }, land: { x: 18.8, z: 124 }, sign: { x: 20, z: 108 } },
  { id: 'main_e', main: true, name: '동쪽 항구', side: '동쪽', emoji: '⚓', dock: { x1: 105, x2: 131, z1: 25.6, z2: 30.4 }, boat: { x: 121.5, z: 32.1, yaw: Math.PI / 2 }, land: { x: 121.5, z: 29.2 }, sign: { x: 106.5, z: 28 } },
  { id: 'main_w', main: true, name: '서쪽 항구', side: '서쪽', emoji: '⚓', dock: { x1: -134, x2: -108, z1: -2.4, z2: 2.4 }, boat: { x: -124.5, z: 4.1, yaw: -Math.PI / 2 }, land: { x: -124.5, z: 1.2 }, sign: { x: -109.5, z: 0 } },
  { id: 'main_n', main: true, name: '북쪽 항구', side: '북쪽', emoji: '⚓', dock: { x1: 25.6, x2: 30.4, z1: -131, z2: -105 }, boat: { x: 23.9, z: -121.5, yaw: Math.PI }, land: { x: 26.8, z: -121.5 }, sign: { x: 28, z: -106.5 } },
];
// 던전 입구 (rot: 입구가 열린 방향)
export const GATES = {
  moss: { x: 0, z: -68, rot: 0 },
  sewer: { x: 39.5, z: 54, rot: -Math.PI / 2 },
  ember: { x: 86, z: -4, rot: -Math.PI / 2 },
  frost: { x: -56, z: -72, rot: 0.1 },
  light: { x: -34, z: 98, rot: 2.25 },
  // v5.16 새 던전: 속삭임 숲 깊은 곳의 뿌리 굴, 동쪽 바닷가 언덕의 별빛 수정굴
  root: { x: -85, z: -31, rot: 0.36 },
  crystal: { x: 85, z: 55, rot: Math.PI },
};
// 흙길 (도시 밖으로 나가는 길)
export const TRAILS = [
  [[0, -26], [0, -46], [0, -63]],
  [[-48, -26], [-54, -46], [-55.5, -66]],
  [[48, 0], [66, -2], [81, -4]],
  [[0, 26], [0, 37]],
  [[0, 57], [0, 64], [-12, 80], [-29, 93]],
  [[0, 64], [14, 84], [20, 98]],
  [[24.5, 50], [36, 54]],
  [[-48, 0], [-70, 2], [-92, -4]],
  [[-48, 26], [-60, 40]],
  // v5.8 새 항구로 가는 길: 동쪽(광산 언덕 남쪽으로 돌아서), 서쪽(숲길 끝에서 바닷가까지), 북쪽(산을 가르는 고갯길)
  [[66, -2], [80, 16], [96, 27], [106, 28]],
  [[-92, -4], [-103, -1], [-109, 0]],
  [[0, -46], [16, -60], [28, -78], [28, -106]],
  // v5.16 새 던전으로 가는 길
  [[-70, 2], [-78, -13], [-83.2, -26]],
  [[80, 16], [87, 33], [85, 50]],
];
const PARK_RING = POND.r + 4.5;
export function trailDist(x, z) {
  let d = Math.abs(Math.hypot(x - POND.x, z - POND.z) - PARK_RING);
  // 공원 입구 ~ 연못 둘레길
  d = Math.min(d, distSeg(x, z, 0, 37, 4, 42));
  d = Math.min(d, distSeg(x, z, 0, 37, 0, 57));
  for (const t of TRAILS) for (let i = 0; i < t.length - 1; i++) d = Math.min(d, distSeg(x, z, t[i][0], t[i][1], t[i + 1][0], t[i + 1][1]));
  return d;
}
export const inRect = (x, z, r, pad = 0) => x > r.x1 - pad && x < r.x2 + pad && z > r.z1 - pad && z < r.z2 + pad;
export const inCity = (x, z, pad = 0) => inRect(x, z, CITY, pad);
export const inPark = (x, z) => x > -30 && x < 50 && z > 29 && z < 64;
export const inFarm = (x, z) => x > -78 && x < -54 && z > 38 && z < 58;

function rawHeight(x, z) {
  const r = Math.hypot(x, z);
  const dx = Math.max(0, Math.abs(x) - 54); const dz = z < -32 ? -32 - z : z > 64 ? z - 64 : 0;
  const out = smooth(2, 26, Math.hypot(dx, dz));
  let h = Math.max(0, fbm2(x * 0.03 + 10, z * 0.03) - 0.36) * 15 * out;
  h += fbm2(x * 0.012 + 40, z * 0.012 + 7) * 2.4 * out;
  // 북쪽 산맥 (동굴들이 있는 곳)
  h += 27 * smooth(40, 6, distSeg(x, z, -85, -102, 75, -102));
  // 동쪽 광산 언덕
  h += 14 * smooth(22, 4, Math.hypot(x - 101, z + 4));
  // 농장은 평평하게
  if (inFarm(x, z)) h *= 0.15;
  // 길은 평평하게
  h *= smooth(2.2, 7.5, trailDist(x, z));
  // 수로 입구가 있는 공원 언덕, 등대 바위
  h += 4.5 * smooth(8.5, 2.5, Math.hypot(x - 46.5, z - 54));
  h += 2.2 * smooth(13, 6, Math.hypot(x - GATES.light.x, z - GATES.light.z));
  // 연못
  const dp = Math.hypot(x - POND.x, z - POND.z);
  if (dp < POND.r) h = -0.7 * smooth(POND.r, POND.r - 2.5, dp);
  // 바닷가: 낮아지다가 물속으로
  const cr = r + (fbm2(x * 0.02 + 3, z * 0.02 + 9) - 0.5) * 12;
  h *= 1 - smooth(WORLD_R - 36, WORLD_R - 12, cr) * 0.9;
  const coast = smooth(WORLD_R - 12, WORLD_R + 5, cr);
  h = h * (1 - coast) - 3.2 * coast + smooth(WORLD_R - 20, WORLD_R - 12, cr) * 0.25 * (1 - coast);
  return h;
}
const inPlaza = (x, z) => x * x + z * z < PLAZA_R * PLAZA_R;

// ================= 바다 건너 섬 =================
// 섬마다 테마가 다른 지역(POI)이 있고, 반딧불 항구에서 배를 타고 간다.
// dock: 걸어 다니는 나무 부두, boat: 배가 서는 곳(yaw는 바다 쪽), land: 내리면 서는 곳
const SEA_FLOOR = -3.2;
export const DOCK_Y = 0.5;
export const HARBOR = HARBORS[0]; // 남쪽 항구 (처음부터 있던 곳)
// 가장 가까운 큰 섬 항구
export function nearestHarbor(x, z) { let best = HARBOR; let bd = 1e9; for (const H of HARBORS) { const d = Math.hypot(H.land.x - x, H.land.z - z); if (d < bd) { bd = d; best = H; } } return best; }
export const ISLANDS = [
  {
    id: 'shroom', name: '방울버섯 섬', emoji: '🍄', lv: 6, stars: 2, x: -88, z: 212, r: 62, seed: 1.7, base: 1.1,
    desc: '통통 버섯숲 · 빛나는 포자샘',
    dock: { x1: -33, x2: -12, z1: 209.6, z2: 214.4 }, boat: { x: -16, z: 216.1, yaw: Math.PI / 2 }, land: { x: -16, z: 213.2 },
    pois: [{ name: '통통 버섯숲', x: -64, z: 200, r: 17 }, { name: '반짝 포자샘', x: -82, z: 228, r: 11 }, { name: '버섯 오두막', x: -46, z: 228, r: 10 }, { name: '거인 버섯숲', x: -114, z: 232, r: 18 }, { name: '포자 굴 입구', x: -124, z: 196, r: 9 }],
  },
  {
    id: 'dune', name: '노을 모래섬', emoji: '🏜️', lv: 11, stars: 3, x: 192, z: 170, r: 67, seed: 4.3, base: 0.9,
    desc: '기둥 유적 · 야자 오아시스',
    dock: { x1: 104, x2: 133, z1: 165.6, z2: 170.4 }, boat: { x: 108, z: 172.1, yaw: -Math.PI / 2 }, land: { x: 108, z: 169.2 },
    pois: [{ name: '잠든 기둥 유적', x: 182, z: 152, r: 15 }, { name: '야자 오아시스', x: 160, z: 192, r: 12 }, { name: '모래바람 장터', x: 140, z: 166, r: 9 }, { name: '모래 피라미드', x: 226, z: 180, r: 16 }, { name: '선인장 골짜기', x: 205, z: 125, r: 14 }],
  },
  {
    id: 'wind', name: '바람꽃 언덕섬', emoji: '🌸', lv: 16, stars: 4, x: 228, z: -44, r: 58, seed: 7.9, base: 1.0,
    desc: '바람개비 언덕 · 꽃잎 들판',
    dock: { x1: 150, x2: 179, z1: -46.4, z2: -41.6 }, boat: { x: 154, z: -39.9, yaw: -Math.PI / 2 }, land: { x: 154, z: -42.8 },
    pois: [{ name: '바람개비 언덕', x: 214, z: -52, r: 14 }, { name: '꽃잎 들판', x: 198, z: -22, r: 14 }, { name: '구름 열기구 언덕', x: 250, z: -24, r: 12 }, { name: '해바라기 밭', x: 236, z: -82, r: 14 }, { name: '바람 탑 입구', x: 262, z: -56, r: 9 }],
  },
  {
    id: 'fun', name: '반짝 놀이섬', emoji: '🎡', lv: 2, stars: 1, x: -232, z: 40, r: 62, seed: 2.9, base: 0.9,
    desc: '관람차 · 롤러코스터 · 낙하탑 · 회전목마 · 찻잔',
    dock: { x1: -184, x2: -155, z1: 37.6, z2: 42.4 }, boat: { x: -159, z: 35.9, yaw: Math.PI / 2 }, land: { x: -159, z: 40 },
    pois: [{ name: '별빛 관람차', x: -226, z: 20, r: 13 }, { name: '구름 롤러코스터', x: -232, z: 52, r: 14 }, { name: '통통 낙하탑', x: -200, z: 62, r: 8 }, { name: '꿈결 회전목마', x: -196, z: 22, r: 8 }, { name: '빙글 찻잔', x: -262, z: 58, r: 8 }, { name: '게임 부스 거리', x: -262, z: 20, r: 10 }, { name: '유령의 집', x: -282, z: 40, r: 8 }],
  },
  {
    // 아무도 살지 않는 작은 섬. 가운데 평평한 터에 내 별장을 짓는다 (js/villa.js)
    id: 'lone', name: '파도소리 무인도', emoji: '🏝️', x: 140, z: -205, r: 44, seed: 5.6, base: 1.0, stars: 0, lv: 1,
    desc: '아무도 없는 섬 · 내 별장 터',
    dock: { x1: 84, x2: 106, z1: -205.4, z2: -200.6 }, boat: { x: 88, z: -198.9, yaw: -Math.PI / 2 }, land: { x: 88, z: -201.8 },
    pois: [{ name: '내 별장 터', x: 146, z: -201, r: 19 }, { name: '조개 해변', x: 172, z: -221, r: 9 }, { name: '바람 언덕', x: 128, z: -231, r: 8 }],
  },
  // v5.16 새 섬 3곳 (hill: 언덕·봉우리 자리)
  {
    id: 'pirate', name: '해골 해적섬', emoji: '🏴‍☠️', lv: 8, stars: 2, x: -262, z: 190, r: 38, seed: 3.3, base: 1.0,
    desc: '난파선 돛대 · 해골 바위 · 보물 모래톱',
    dock: { x1: -236, x2: -210, z1: 187.6, z2: 192.4 }, boat: { x: -214, z: 185.9, yaw: Math.PI / 2 }, land: { x: -214, z: 190 },
    hill: { x: -287, z: 187 },
    pois: [{ name: '난파선 돛대', x: -257, z: 207, r: 11 }, { name: '해골 바위', x: -281, z: 188, r: 10 }, { name: '보물 모래톱', x: -252, z: 172, r: 10 }, { name: '대포 언덕', x: -274, z: 168, r: 8 }],
  },
  {
    id: 'ice', name: '얼음꽃 빙하섬', emoji: '🧊', lv: 13, stars: 3, x: 268, z: -178, r: 32, seed: 6.1, base: 1.1,
    desc: '오로라 얼음 봉우리 · 이글루 마을',
    dock: { x1: 220, x2: 246, z1: -180.4, z2: -175.6 }, boat: { x: 224, z: -173.9, yaw: -Math.PI / 2 }, land: { x: 224, z: -176.8 },
    hill: { x: 272, z: -190 },
    pois: [{ name: '오로라 얼음 봉우리', x: 272, z: -190, r: 11 }, { name: '이글루 마을', x: 258, z: -164, r: 9 }, { name: '눈사람 언덕', x: 284, z: -166, r: 8 }, { name: '얼음 궁전 입구', x: 284, z: -180, r: 8 }],
  },
  {
    id: 'volcano', name: '불꽃 화산섬', emoji: '🌋', lv: 18, stars: 5, x: 58, z: 258, r: 40, seed: 8.8, base: 1.0,
    desc: '끓는 분화구 · 김 나는 온천',
    dock: { x1: 86, x2: 112, z1: 255.6, z2: 260.4 }, boat: { x: 108, z: 253.9, yaw: Math.PI / 2 }, land: { x: 108, z: 258 },
    hill: { x: 47, z: 260 }, oasis: { x: 76, z: 277, r: 4.2 },
    pois: [{ name: '끓는 분화구', x: 47, z: 260, r: 9 }, { name: '김 나는 온천', x: 76, z: 277, r: 9 }, { name: '흑요석 숲', x: 62, z: 232, r: 10 }, { name: '화산 심장 입구', x: 78, z: 247, r: 8 }],
  },
  // v5.28 새 섬 3곳: 던전 없이 구경하고 노는 섬이라 난이도 별(stars)이 없다 (bite: 섬을 둥글게 베어 문 자리 → 초승달 모양, spot: 하루 한 번 하는 섬 명물 자리 → js/events.js)
  {
    id: 'candy', name: '달콤 과자섬', emoji: '🍰', lv: 1, stars: 0, x: -300, z: -86, r: 34, seed: 2.2, base: 1.2,
    desc: '층층 케이크 언덕 · 초콜릿 연못',
    dock: { x1: -278, x2: -252, z1: -88.4, z2: -83.6 }, boat: { x: -256, z: -90.1, yaw: Math.PI / 2 }, land: { x: -256, z: -86 },
    hill: { x: -306, z: -92 }, oasis: { x: -292, z: -70, r: 4.0 }, spot: { x: -292, z: -70, reach: 6.6 },
    pois: [{ name: '층층 케이크 언덕', x: -306, z: -92, r: 10 }, { name: '초콜릿 연못', x: -292, z: -70, r: 8 }, { name: '과자집 골목', x: -288, z: -102, r: 9 }, { name: '막대사탕 숲', x: -318, z: -74, r: 9 }],
  },
  {
    id: 'moon', name: '달토끼 초승달섬', emoji: '🌙', lv: 1, stars: 0, x: -130, z: -300, r: 34, seed: 9.4, base: 1.2,
    desc: '달맞이 탑 · 떡방아 마당 · 초승달 못',
    dock: { x1: -108, x2: -82, z1: -302.4, z2: -297.6 }, boat: { x: -86, z: -304.1, yaw: Math.PI / 2 }, land: { x: -86, z: -300 },
    hill: { x: -127, z: -314 }, spot: { x: -118, z: -290, reach: 3.4 }, bite: { x: -150, z: -292, r: 16 },
    pois: [{ name: '달맞이 탑', x: -127, z: -314, r: 9 }, { name: '떡방아 마당', x: -118, z: -290, r: 9 }, { name: '초승달 못', x: -150, z: -292, r: 14 }, { name: '계수나무 숲', x: -128, z: -278, r: 8 }],
  },
  {
    id: 'dino', name: '공룡 화석섬', emoji: '🦕', lv: 1, stars: 0, x: 298, z: 70, r: 32, seed: 5.1, base: 1.0,
    desc: '거대 공룡 뼈 · 알 둥지 · 끈적 타르 못',
    dock: { x1: 250, x2: 276, z1: 67.6, z2: 72.4 }, boat: { x: 254, z: 74.1, yaw: -Math.PI / 2 }, land: { x: 254, z: 71.2 },
    hill: { x: 304, z: 64 }, oasis: { x: 288, z: 88, r: 3.6 }, spot: { x: 298, z: 54, reach: 3.2 },
    pois: [{ name: '거대 공룡 뼈', x: 304, z: 64, r: 12 }, { name: '끈적 타르 못', x: 288, z: 88, r: 8 }, { name: '알 둥지', x: 312, z: 86, r: 8 }, { name: '고사리 숲', x: 286, z: 52, r: 8 }],
  },
];
export const CRATER = { r: 4.1, y: 11.7 }; // 화산섬 분화구의 용암 (hill 자리, 반지름·높이)
// 무인도 별장 터 (가운데가 평평하다)
export const VILLA_PLOT = { x: 146, z: -201, y: 1.7, r: 19 };
// 부두 바다 쪽 방향 (+1: 동쪽이 바다, -1: 서쪽이 바다)
for (const I of ISLANDS) I.seaSide = I.boat.x > (I.dock.x1 + I.dock.x2) / 2 ? 1 : -1;
// 섬 던전 입구 (rot: 입구가 열린 방향)
Object.assign(GATES, {
  boo: { x: -284, z: 40, rot: Math.PI / 2 },
  spore: { x: -126, z: 194, rot: 1.19 },
  tomb: { x: 210, z: 180, rot: -Math.PI / 2 },
  gale: { x: 264, z: -58, rot: -1.19 },
  cove: { x: -276, z: 189, rot: Math.PI / 2 },
  glacier: { x: 286.5, z: -180, rot: -Math.PI / 2 },
  magma: { x: 79, z: 245, rot: 0.9 },
});
// 하늘에 떠 있는 섬 (비행기로만 간다). 땅 높이(heightAt)와는 상관없이 발판으로만 서 있다
export const SKY = { id: 'sky', name: '구름 하늘섬', emoji: '☁️', x: -190, z: -170, y: 64, r: 18, lv: 20, stars: 5, gate: { x: -182, z: -180, rot: -0.6 } };
export const ISLAND_GATES = ['boo', 'spore', 'tomb', 'gale', 'cove', 'glacier', 'magma'];
for (const I of ISLANDS) {
  I.hill ??= I.id === 'wind' ? { x: 214, z: -52 } : I.id === 'shroom' ? { x: -76, z: 206 } : I.id === 'fun' ? { x: -232, z: 40 } : I.id === 'lone' ? { x: 128, z: -231 } : { x: 182, z: 152 };
  if (I.id === 'dune') I.oasis = { x: 160, z: 192, r: 6.5 };
  if (I.id === 'shroom') I.oasis = { x: -82, z: 228, r: 4.5 };
}
export const ALL_DOCKS = [...HARBORS, ...ISLANDS];
const rectDist = (x, z, r) => Math.hypot(Math.max(r.x1 - x, 0, x - r.x2), Math.max(r.z1 - z, 0, z - r.z2));
// 어느 땅에 있는지: 'main' 또는 섬 id
export function landOf(x, z) {
  for (const I of ISLANDS) if (Math.hypot(x - I.x, z - I.z) < I.r + 24) return I.id;
  return 'main';
}
export const islandById = (id) => ISLANDS.find((I) => I.id === id) ?? null;
export function onDock(x, z) {
  for (const H of HARBORS) if (inRect(x, z, H.dock)) return true;
  for (const I of ISLANDS) if (inRect(x, z, I.dock)) return true;
  return false;
}
// 섬 근처 바다는 걸어서 막히지 않게 (섬 둘레까지 갈 수 있다)
export const nearIsland = (x, z) => ISLANDS.some((I) => Math.hypot(x - I.x, z - I.z) < I.r + 20);
const FLAT_ISLES = new Set(['fun', 'lone', 'pirate', 'ice', 'volcano', 'candy', 'moon', 'dino']); // 낮은 언덕을 따로 얹지 않는 섬
function islandH(I, x, z) {
  const dx = x - I.x; const dz = z - I.z; const d = Math.hypot(dx, dz);
  const n = fbm2(x * 0.035 + I.seed * 13, z * 0.035 - I.seed * 5);
  const edge = I.r + (n - 0.5) * 16;
  let land = smooth(edge + 7, edge - 7, d);
  if (I.bite) land *= smooth(I.bite.r - 4, I.bite.r + 5, Math.hypot(x - I.bite.x, z - I.bite.z)); // 초승달: 한쪽을 둥글게 베어 문 못
  if (land <= 0) return SEA_FLOOR;
  let h = I.base;
  const hd = Math.hypot(x - I.hill.x, z - I.hill.z);
  if (I.id === 'shroom') {
    h += Math.max(0, fbm2(x * 0.06 + 3, z * 0.06) - 0.4) * 8 + 2.6 * smooth(22, 6, hd);
  } else if (I.id === 'dune') {
    const ridge = Math.sin(x * 0.13 + z * 0.05 + n * 6) * 0.5 + 0.5;
    h += ridge * ridge * 3.2 * smooth(0.25, 0.65, n) + 1.2 * smooth(16, 6, hd);
  } else if (I.id === 'fun') {
    h += Math.max(0, fbm2(x * 0.04, z * 0.04 + 3) - 0.5) * 2; // 놀이공원은 거의 평평하게
  } else if (I.id === 'pirate') {
    // 낮은 모래섬 + 서쪽 해골 바위 언덕
    h += Math.max(0, fbm2(x * 0.06 + 8, z * 0.06 + 1) - 0.45) * 3 + 4.6 * smooth(14, 4, hd);
  } else if (I.id === 'ice') {
    // 층층이 얼어붙은 빙하 언덕 (계단처럼 층이 진다)
    // 봉우리 둘레(반지름 10)는 평평한 마루: 얼음 기둥 코스가 서는 자리
    const t = 6.5 * smooth(19, 10, hd) + Math.max(0, fbm2(x * 0.05 + 6, z * 0.05 + 2) - 0.42) * 5 * smooth(9, 15, hd);
    h += Math.floor(t / 1.1) * 1.1 * 0.55 + t * 0.45;
  } else if (I.id === 'volcano') {
    // 화산: 가파른 산 + 꼭대기 분화구
    h += 15 * smooth(25, 6.5, hd) - 5.5 * smooth(6, 3, hd) + Math.max(0, fbm2(x * 0.08 + 1, z * 0.08 + 4) - 0.45) * 2.2 * smooth(7, 12, hd);
  } else if (I.id === 'candy') {
    // 과자섬: 거의 평평한 설탕 들판 (케이크 언덕은 발판으로 쌓는다)
    h += Math.max(0, fbm2(x * 0.07 + 4, z * 0.07 + 7) - 0.5) * 1.6 * smooth(8, 13, hd);
  } else if (I.id === 'moon') {
    // 초승달섬: 북쪽 끝 달맞이 언덕 (꼭대기는 평평한 마루: 탑이 서는 자리)
    h += Math.min(4.2, 6.2 * smooth(15, 5.5, hd)) + Math.max(0, fbm2(x * 0.06 + 2, z * 0.06 + 6) - 0.5) * 1.8 * smooth(10, 15, hd);
  } else if (I.id === 'dino') {
    // 화석섬: 우묵한 발굴터를 둘러싼 낮은 밀림 언덕
    h += Math.max(0, fbm2(x * 0.06 + 5, z * 0.06 + 3) - 0.42) * 3.4 * smooth(11, 17, hd);
  } else if (I.id === 'lone') {
    // 낮은 모래 둔덕 + 바람 언덕, 가운데 별장 터는 평평하게
    h += Math.max(0, fbm2(x * 0.07 + 2, z * 0.07 + 5) - 0.42) * 2.4 + 4.2 * smooth(11, 2, hd);
    h = VILLA_PLOT.y + (h - VILLA_PLOT.y) * smooth(VILLA_PLOT.r, VILLA_PLOT.r + 7, Math.hypot(x - VILLA_PLOT.x, z - VILLA_PLOT.z));
  } else {
    h += 10 * smooth(28, 2, hd) + Math.max(0, fbm2(x * 0.05, z * 0.05 + 9) - 0.45) * 5;
  }
  if (!FLAT_ISLES.has(I.id)) h += Math.max(0, fbm2(x * 0.028 + I.seed * 3, z * 0.028) - 0.48) * 7; // 넓어진 섬에 낮은 언덕
  if (I.oasis) { const o = Math.hypot(x - I.oasis.x, z - I.oasis.z); h = h * smooth(I.oasis.r - 1, I.oasis.r + 5, o) + (0.35 - 1.1 * smooth(I.oasis.r, I.oasis.r - 2.5, o)) * (1 - smooth(I.oasis.r - 1, I.oasis.r + 5, o)); }
  // 부두 근처와 던전 입구 앞은 평평하게
  h = 0.55 + (h - 0.55) * smooth(1.5, 10, rectDist(x, z, I.dock));
  for (const id of ISLAND_GATES) { const G = GATES[id]; const gd = Math.hypot(x - G.x, z - G.z); if (gd < 12) { const g0 = I.base + 0.4; h = g0 + (h - g0) * smooth(4, 11, gd); } }
  return h * land + SEA_FLOOR * (1 - land) + smooth(0.15, 0.6, land) * 0.2 * (1 - land);
}
export function islandAt(x, z) {
  for (const I of ISLANDS) if (Math.hypot(x - I.x, z - I.z) < I.r + 28) return I;
  return null;
}
// 산호 바다: 배에서 잠수하는 깊은 바닷속 (둥글게 파인 바닥)
export const REEF = { x: -20, z: -255, r: 46, depth: 20, name: '산호 바다' };
function seaHeight(x, z) {
  const I = islandAt(x, z);
  if (I) return islandH(I, x, z);
  const d = Math.hypot(x - REEF.x, z - REEF.z);
  if (d < REEF.r + 2) return SEA_FLOOR - REEF.depth * smooth(REEF.r, REEF.r * 0.45, d) + Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.9 * smooth(REEF.r, REEF.r * 0.6, d);
  return SEA_FLOOR;
}
// 섬 지역 이름 (POI)
export function islandZone(x, z) {
  const I = islandAt(x, z);
  if (!I) return null;
  for (const p of I.pois) if (Math.hypot(x - p.x, z - p.z) < p.r) return p.name;
  return I.name;
}
// 섬 땅 메쉬 (섬마다 따로)
export function createIslandTerrain(parent, I) {
  const size = (I.r + 24) * 2; const seg = Math.round(size / 1.1);
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const T = {
    shroom: { a: '#57b88a', b: '#3f9a8c', hi: '#9a7ae0', beach: '#f1d9cf', dirt: '#b98fd0' },
    dune: { a: '#f0cf86', b: '#e2b066', hi: '#d99a55', beach: '#f6e2ae', dirt: '#c9925a' },
    wind: { a: '#72cf5c', b: '#55b34c', hi: '#a8d86a', beach: '#efe0aa', dirt: '#b99a62' },
    fun: { a: '#7fd36a', b: '#66c25a', hi: '#f4c9e0', beach: '#f4e4b4', dirt: '#e8d6b8' },
    lone: { a: '#7ccf62', b: '#5fb95a', hi: '#a9dc74', beach: '#fbeec2', dirt: '#e6d3a0' },
    pirate: { a: '#ecd79c', b: '#dcc282', hi: '#74b95a', beach: '#f8ebbc', dirt: '#c9a36a' },
    ice: { a: '#f2f8ff', b: '#d6e9f8', hi: '#9fd4f2', beach: '#cfe2ee', dirt: '#b8d4e6' },
    volcano: { a: '#4c434a', b: '#39323a', hi: '#8a3a26', beach: '#5c545c', dirt: '#2a2428' },
    candy: { a: '#ffbcd8', b: '#ffa6cc', hi: '#a6ecd4', beach: '#fff1d0', dirt: '#8a5a3c' },
    moon: { a: '#a3b0ec', b: '#8796dc', hi: '#f6efb8', beach: '#dcdcf2', dirt: '#6f78b4' },
    dino: { a: '#5fae4c', b: '#3f8f44', hi: '#c9a56a', beach: '#ecd9a0', dirt: '#8a6a44' },
  }[I.id];
  const lava = new THREE.Color('#ff7a1a');
  const ca = new THREE.Color(T.a); const cb = new THREE.Color(T.b); const chi = new THREE.Color(T.hi); const cbeach = new THREE.Color(T.beach);
  const seabed = new THREE.Color('#c9c08a'); const green = new THREE.Color('#5fbf55'); const petal = [new THREE.Color('#ff7eb6'), new THREE.Color('#ffd84a'), new THREE.Color('#ffffff'), new THREE.Color('#b78bff')];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + I.x; const z = pos.getZ(i) + I.z;
    const h = islandH(I, x, z);
    pos.setY(i, h < SEA_Y - 0.4 ? h - 0.12 : h);
    const n = noise3(x * 0.12, 1.3, z * 0.12);
    c.copy(ca).lerp(cb, n);
    if (I.id === 'shroom' && noise3(x * 0.05, 4, z * 0.05) > 0.62) c.lerp(chi, 0.55);
    if (I.id === 'dune' && h > 2.2) c.lerp(chi, Math.min(1, (h - 2.2) / 2) * 0.5);
    if (I.id === 'fun') { const pv = Math.hypot(x - I.x, z - I.z); const ring = Math.abs(pv - 20) < 3 || Math.abs(x - I.x - (z - I.z) * 0.1) < 2.5 && pv < 30; if (ring && h > 0.7) c.copy(chi).lerp(new THREE.Color('#ffe7a8'), Math.floor(x * 0.5 + z * 0.5) % 2 ? 0.5 : 0); }
    if (I.id === 'wind' && h > 4) c.lerp(chi, Math.min(1, (h - 4) / 6) * 0.5);
    if (I.id === 'wind' && noise3(x * 0.3, 7, z * 0.3) > 0.68 && h > 0.8) c.lerp(petal[Math.floor(noise3(x * 0.9, 2, z * 0.9) * 4) % 4], 0.65);
    if (I.id === 'pirate' && h > 2.3) c.lerp(chi, Math.min(1, (h - 2.3) / 1.6) * 0.75); // 높은 곳은 풀밭
    if (I.id === 'ice') { c.lerp(chi, smooth(0.55, 0.8, noise3(x * 0.07, 9, z * 0.07)) * 0.6); if (h > 5) c.lerp(chi, 0.35); }
    if (I.id === 'volcano') { // 위로 갈수록 붉은 바위, 분화구 안쪽은 달아오른 빛
      const hd = Math.hypot(x - I.hill.x, z - I.hill.z);
      if (h > 5) c.lerp(chi, Math.min(1, (h - 5) / 9) * 0.7);
      if (hd < 6.5) c.lerp(lava, smooth(6.5, 4, hd) * 0.8);
      if (noise3(x * 0.25, 3, z * 0.25) > 0.7 && h > 1.2) c.lerp(lava, 0.25);
    }
    if (I.id === 'candy') { // 민트·크림 줄무늬 들판, 연못가는 초콜릿빛
      if (Math.floor((x + z) * 0.16) % 2 === 0) c.lerp(chi, 0.7);
      const o = Math.hypot(x - I.oasis.x, z - I.oasis.z); if (o < I.oasis.r + 3) c.lerp(new THREE.Color(T.dirt), smooth(I.oasis.r + 3, I.oasis.r, o) * 0.85);
    }
    if (I.id === 'moon') { // 달빛 얼룩, 언덕 위는 노란 달빛
      if (noise3(x * 0.22, 5, z * 0.22) > 0.66) c.lerp(new THREE.Color(T.dirt), 0.4);
      if (h > 3) c.lerp(chi, Math.min(1, (h - 3) / 2) * 0.55);
    }
    if (I.id === 'dino') { // 발굴터는 흙빛, 타르 못 둘레는 검게
      const hd = Math.hypot(x - I.hill.x, z - I.hill.z); c.lerp(chi, smooth(15, 9, hd) * 0.8);
      const o = Math.hypot(x - I.oasis.x, z - I.oasis.z); if (o < I.oasis.r + 3) c.lerp(new THREE.Color('#2a2420'), smooth(I.oasis.r + 3, I.oasis.r, o) * 0.85);
    }
    if (I.oasis) { const o = Math.hypot(x - I.oasis.x, z - I.oasis.z); if (I.id === 'dune' && o < I.oasis.r + 7) c.lerp(green, smooth(I.oasis.r + 7, I.oasis.r + 1, o)); }
    if (I.id === 'lone') { // 넓은 모래사장, 별장 터에서 부두로 가는 모랫길
      if (h > 3.4) c.lerp(chi, Math.min(1, (h - 3.4) / 2) * 0.6);
      c.lerp(cbeach, smooth(1.75, 1.15, h));
      const pd = distSeg(x, z, VILLA_PLOT.x + I.seaSide * 8, VILLA_PLOT.z, I.seaSide > 0 ? I.dock.x1 + 2 : I.dock.x2 - 2, (I.dock.z1 + I.dock.z2) / 2);
      if (pd < 2.2 && h > 0.5) c.lerp(new THREE.Color(T.dirt), smooth(2.2, 1.2, pd) * 0.85);
    }
    if (h < 1.0) c.lerp(cbeach, smooth(1.0, 0.5, h));
    if (h < SEA_Y) c.lerp(seabed, 0.6);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  ground.position.set(I.x, 0, I.z);
  ground.receiveShadow = true;
  ground.userData.ground = true;
  parent.add(ground);
  return ground;
}
// 지도 색 (섬 테마)
export function islandMapTint(x, z, h) {
  const I = islandAt(x, z);
  if (!I || h < SEA_Y + 0.05) return null;
  if (I.id === 'dune') return h > 2.2 ? '#e0b56e' : '#f0d290';
  if (I.id === 'shroom') return noise3(x * 0.05, 4, z * 0.05) > 0.62 ? '#9a86d8' : '#5bb98e';
  if (I.id === 'fun') return Math.abs(Math.hypot(x - I.x, z - I.z) - 20) < 3 ? '#f4c9e0' : '#86d872';
  if (I.id === 'lone') return h < 1.5 ? '#f6e6b0' : h > 3.6 ? '#a4d670' : '#7fd066';
  if (I.id === 'pirate') return h > 2.6 ? '#7fc266' : '#ecd79c';
  if (I.id === 'ice') return h > 4 ? '#bfe2f6' : '#eef6ff';
  if (I.id === 'volcano') return Math.hypot(x - I.hill.x, z - I.hill.z) < 4.5 ? '#ff8a2a' : h > 7 ? '#8a4a36' : '#5a5058';
  if (I.id === 'candy') return Math.floor((x + z) * 0.16) % 2 === 0 ? '#b4ecd8' : '#ffb4d4';
  if (I.id === 'moon') return h > 3.2 ? '#f0e8ae' : '#aab6e6';
  if (I.id === 'dino') return Math.hypot(x - I.hill.x, z - I.hill.z) < 11 ? '#c9a56a' : '#56a548';
  return h > 5 ? '#9ccf6a' : '#78cc5e';
}

// 걸어 다니는 높이: 인도 턱과 부두 포함
export function heightAt(x, z) {
  if (onDock(x, z)) return DOCK_Y;
  if (x * x + z * z > 137 * 137) return seaHeight(x, z);
  if (inRect(x, z, CITY)) {
    if (inPlaza(x, z)) return CURB;
    for (const b of BLOCKS) if (inRect(x, z, b)) return CURB;
    return 0;
  }
  return rawHeight(x, z);
}
// 바닷가 모래인지 (나무·풀 배치용)
export function isBeach(x, z) {
  const r = Math.hypot(x, z);
  return r > WORLD_R - 22 && rawHeight(x, z) < 1.3;
}

export function createTerrain(parent) {
  const SIZE = 310; const SEG = 210;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grassA = new THREE.Color('#63b54a'); const grassB = new THREE.Color('#4a9a3c'); const sand = new THREE.Color('#ecd9a0');
  const rock = new THREE.Color('#8a857c'); const hill = new THREE.Color('#7cc25a'); const snow = new THREE.Color('#f4f8ff');
  const dirt = new THREE.Color('#c9a56a'); const pave = new THREE.Color('#b9b3a6'); const park = new THREE.Color('#6cc552');
  const forest = new THREE.Color('#3f8a3a'); const soil = new THREE.Color('#8a5f3a'); const seabed = new THREE.Color('#c9c08a');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); const z = pos.getZ(i);
    const h = rawHeight(x, z);
    pos.setY(i, inCity(x, z) ? -0.02 : h);
    const n = noise3(x * 0.15, 0, z * 0.15);
    c.copy(grassA).lerp(grassB, n);
    if (x < -56 && Math.abs(z) < 50) c.lerp(forest, 0.55 * smooth(-56, -68, x));
    if (inPark(x, z)) c.lerp(park, 0.7);
    if (h > 3) c.lerp(hill, Math.min(1, (h - 3) / 6) * 0.6);
    if (h > 9) c.lerp(rock, Math.min(1, (h - 9) / 5));
    if (h > 19) c.lerp(snow, Math.min(1, (h - 19) / 3));
    if (Math.hypot(x - 101, z + 4) < 24) c.lerp(rock, 0.6 * smooth(24, 12, Math.hypot(x - 101, z + 4)));
    if (inFarm(x, z)) c.lerp(soil, 0.25);
    const td = trailDist(x, z);
    if (td < 3 && !inCity(x, z)) c.lerp(dirt, smooth(3, 1.4, td));
    const r = Math.hypot(x, z);
    if (r > WORLD_R - 24 && h < 1.6) c.lerp(sand, smooth(1.6, 0.7, h));
    if (h < SEA_Y) c.lerp(seabed, 0.6);
    const dp = Math.hypot(x - POND.x, z - POND.z);
    if (dp < POND.r + 1.6) c.copy(sand);
    if (inCity(x, z, 1.5)) c.copy(pave);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true;
  ground.userData.ground = true;
  parent.add(ground);
  return ground;
}

// 흔들리는 풀 (인스턴싱 + 셰이더 바람)
export function createGrass(parent, isFree, count = 7000) {
  const blade = new THREE.ConeGeometry(0.07, 0.55, 3);
  blade.translate(0, 0.27, 0);
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const uniforms = { uTime: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float sway = sin(uTime * 1.8 + wp.x * 0.35 + wp.z * 0.27) * 0.18 + sin(uTime * 3.1 + wp.x) * 0.05;
      transformed.x += sway * position.y * 1.6;
      transformed.z += sway * position.y * 0.6;`,
    );
  };
  const mesh = new THREE.InstancedMesh(blade, material, count);
  const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s = new THREE.Vector3(); const p = new THREE.Vector3();
  const col = new THREE.Color();
  let n = 0;
  for (let tries = 0; n < count && tries < count * 5; tries++) {
    let x; let z;
    if (tries % 2) { // 절반은 사람이 많이 다니는 도시 둘레와 공원에
      x = (Math.random() - 0.5) * 150; z = -50 + Math.random() * 125;
    } else {
      const a = Math.random() * Math.PI * 2; const d = Math.sqrt(Math.random()) * (WORLD_R - 14);
      x = Math.cos(a) * d; z = Math.sin(a) * d;
    }
    if (!isFree(x, z)) continue;
    const h = heightAt(x, z);
    if (h > 9 || h < 0.05) continue;
    p.set(x, h, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI);
    const k = 0.6 + Math.random() * 0.9;
    s.set(k, k * (0.8 + Math.random() * 0.6), k);
    m4.compose(p, q, s);
    mesh.setMatrixAt(n, m4);
    col.setHSL(0.27 + Math.random() * 0.06, 0.6, 0.3 + Math.random() * 0.14);
    mesh.setColorAt(n, col);
    n++;
  }
  mesh.count = n;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return { mesh, update: (t) => { uniforms.uTime.value = t; } };
}

export function createWater(parent) {
  const geo = new THREE.CircleGeometry(POND.r + 0.3, 48, 0, Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  const base = geo.attributes.position.array.slice();
  const water = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
    color: '#2f9fe0', roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.84,
  }));
  water.position.set(POND.x, -0.12, POND.z);
  parent.add(water);
  // 연잎과 꽃
  for (let i = 0; i < 9; i++) {
    const lily = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16, 0.3, Math.PI * 1.8), new THREE.MeshStandardMaterial({ color: '#2f8b3d', side: THREE.DoubleSide }));
    const a = Math.random() * Math.PI * 2; const d = 1 + Math.random() * (POND.r - 2.5);
    lily.rotation.x = -Math.PI / 2; lily.position.set(POND.x + Math.cos(a) * d, -0.06, POND.z + Math.sin(a) * d);
    parent.add(lily);
    if (i % 3 === 0) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff9ac4' }));
      f.position.copy(lily.position).add(new THREE.Vector3(0, 0.1, 0)); parent.add(f);
    }
  }
  // 바다
  const seaGeo = new THREE.RingGeometry(WORLD_R - 30, 420, 72, 1);
  seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshPhysicalMaterial({ color: '#1f8fd6', roughness: 0.12, metalness: 0.15, clearcoat: 1, transparent: true, opacity: 0.86 }));
  sea.position.y = SEA_Y;
  parent.add(sea);
  // 파도 거품 띠
  const foamGeo = new THREE.RingGeometry(WORLD_R - 9.5, WORLD_R - 7, 96, 1);
  foamGeo.rotateX(-Math.PI / 2);
  const foam = new THREE.Mesh(foamGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
  foam.position.y = SEA_Y + 0.03;
  parent.add(foam);
  return {
    update(t) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3]; const z = base[i * 3 + 2];
        p.setY(i, Math.sin(t * 1.5 + x * 0.9) * 0.04 + Math.cos(t * 1.2 + z * 1.1) * 0.04);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
      sea.position.y = SEA_Y + Math.sin(t * 0.7) * 0.06;
      const k = 1 + Math.sin(t * 0.9) * 0.012;
      foam.scale.set(k, 1, k);
      foam.material.opacity = 0.25 + Math.sin(t * 0.9) * 0.12;
    },
  };
}

// 그라데이션 하늘 + 해 + 별 + 구름
export function createSky(scene) {
  const uniforms = { top: { value: new THREE.Color('#5fb4ee') }, bottom: { value: new THREE.Color('#d9f0ff') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 16), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6 + 0.15, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.8)), 1.0); }',
  }));
  sky.renderOrder = -10;
  scene.add(sky);

  const sunTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,0.9)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true }));
  sunSprite.scale.set(60, 60, 1);
  scene.add(sunSprite);

  const starGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) + 0.05; v.normalize().multiplyScalar(480);
    sp.set([v.x, v.y, v.z], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#fff', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(stars);

  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.95, fog: false });
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + Math.random() * 4, 2), cloudMat);
      s.position.set(j * 4.5 - 9, Math.random() * 2, Math.random() * 4);
      s.scale.y = 0.6;
      c.add(s);
    }
    const a = Math.random() * Math.PI * 2; const d = 80 + Math.random() * 190;
    c.position.set(Math.cos(a) * d, 70 + Math.random() * 30, Math.sin(a) * d);
    c.userData.speed = 0.6 + Math.random();
    clouds.add(c);
  }
  scene.add(clouds);

  const tmpC = new THREE.Color();
  return {
    sky, stars, clouds,
    set visible(v) { sky.visible = v; sunSprite.visible = v; stars.visible = v; clouds.visible = v; },
    update(dt, clock, night, playerPos, horizon) {
      // clock: 0~1 하루. 해는 동쪽에서 떠서 서쪽으로
      const ang = (clock - 0.02) * Math.PI * 1.35;
      const sunDir = new THREE.Vector3(Math.cos(ang), Math.sin(ang) * 0.9 + 0.1, -0.35).normalize();
      sunSprite.position.copy(playerPos).addScaledVector(sunDir, 420);
      sunSprite.material.opacity = 1 - night;
      sky.position.copy(playerPos); stars.position.copy(playerPos);
      uniforms.bottom.value.copy(horizon);
      tmpC.set('#2f86dc').lerp(new THREE.Color('#0a0f26'), night);
      if (clock > 0.58 && clock < 0.74) tmpC.lerp(new THREE.Color('#6b5aa6'), 0.5 * (1 - night));
      uniforms.top.value.copy(tmpC);
      stars.material.opacity = night;
      cloudMat.color.set('#ffffff').lerp(new THREE.Color('#3a4066'), night * 0.85);
      if (clock > 0.6 && clock < 0.75) cloudMat.color.lerp(new THREE.Color('#ffb48a'), 0.4);
      for (const c of clouds.children) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 280) c.position.x = -280;
      }
      return sunDir;
    },
  };
}
