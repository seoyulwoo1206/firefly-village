// 파도소리 무인도의 내 별장: 빈 터 → 오두막 → 테라스 별장 → 이층 별장 → 바다 전망 저택.
// 재료와 별조각으로 짓고, 마당 시설을 하나씩 들이고, 벽·지붕 색을 고른다. 섬의 나무·바위·소라도 여기서 만든다.
import * as THREE from '../vendor/three.mjs';
import { mat, makeLabel, makeRock, makeTree } from './models.js';
import { tmat, tone } from './textures.js';
import { compact, mergeStatic, disposeTree } from './merge.js';
import { heightAt, islandById, VILLA_PLOT as VP, inRect } from './world.js?v=5.21';

export const VILLA_ISLE = 'lone';
// 별장 단계 (0은 빈 터)
export const VILLA_LEVELS = [
  { name: '빈 터', emoji: '🚧' },
  { name: '통나무 오두막', emoji: '🛖', coins: 60, mats: { 나무: 10, 돌: 4 }, perk: '섬에서 잘 수 있어요' },
  { name: '테라스 별장', emoji: '🏠', coins: 180, mats: { 나무: 18, 돌: 8, '소라 껍데기': 4 }, perk: '넓은 나무 테라스 · 아침 보너스 ↑' },
  { name: '이층 바닷가 별장', emoji: '🏡', coins: 420, mats: { 나무: 26, 돌: 14, '고대 목재': 4, '빛나는 수정': 4 }, perk: '계단으로 올라가는 옥상 테라스' },
  { name: '바다 전망 저택', emoji: '🏰', coins: 900, mats: { 나무: 36, 돌: 20, '고대 목재': 8, '빛나는 수정': 8, '서리 결정': 3 }, perk: '깃발 달린 전망 탑' },
];
// 마당 시설. x, z는 별장 터 가운데에서 잰 자리 (+x가 부두 쪽)
export const VILLA_DECOS = [
  { id: 'fire', name: '모닥불', emoji: '🔥', coins: 20, mats: { 나무: 4, 돌: 3 }, desc: '불 쬐면 기운 +25 (하루 한 번)', use: '🔥 불 쬐기', x: 6.5, z: 6.5, r: 1.5 },
  { id: 'garden', name: '텃밭', emoji: '🥕', coins: 30, mats: { 나무: 3, 이끼: 2 }, desc: '매일 당근이 자라요', use: '🥕 텃밭 거두기', x: 5.5, z: -10.5, r: 2.6 },
  { id: 'hammock', name: '야자수 해먹', emoji: '🌴', coins: 40, mats: { 나무: 4 }, desc: '한 시간 쉬고 기운 +30', use: '🌴 해먹에서 쉬기', x: -1, z: 13.5, r: 2.4 },
  { id: 'parasol', name: '파라솔과 선베드', emoji: '⛱️', coins: 60, mats: { 나무: 3 }, desc: '바다를 보며 눕는 자리', x: 11.5, z: -7, r: 2.1 },
  { id: 'swing', name: '나무 그네', emoji: '🪢', coins: 30, mats: { 나무: 5 }, desc: '바람에 살랑살랑', x: 13, z: 5.5, r: 1.6 },
  { id: 'flowers', name: '꽃길', emoji: '🌺', coins: 20, mats: { 바람꽃: 3, 이끼: 1 }, desc: '별장 앞길 양쪽에 꽃밭', x: 5, z: 0, r: 0 },
  { id: 'lights', name: '알전구 줄', emoji: '💡', coins: 50, mats: { '빛나는 수정': 2, 나무: 2 }, desc: '밤이 되면 마당이 반짝', x: 8, z: 0, r: 0 },
  { id: 'shell', name: '조개 풍경 탑', emoji: '🐚', coins: 20, mats: { '소라 껍데기': 6 }, desc: '소라를 쌓아 만든 장식', x: 14.5, z: -3, r: 1.0 },
  { id: 'bath', name: '노천탕', emoji: '♨️', coins: 120, mats: { 돌: 14, '빛나는 수정': 2 }, desc: '몸 담그면 체력·기운 전부 회복 (하루 한 번)', use: '♨️ 노천탕에 몸 담그기', x: -3, z: -13.5, r: 2.7 },
];
export const VILLA_WALLS = [
  { id: 'cream', name: '크림', c: '#f3e3bf' }, { id: 'white', name: '하양', c: '#f7f4ec' }, { id: 'sky', name: '하늘', c: '#9fd0f0' },
  { id: 'mint', name: '민트', c: '#9fdcb8' }, { id: 'pink', name: '분홍', c: '#f6b0c2' }, { id: 'lemon', name: '노랑', c: '#f7da6a' }, { id: 'wood', name: '나무', c: '#c58b55' },
];
export const VILLA_ROOFS = [
  { id: 'red', name: '빨강', c: '#cf4638' }, { id: 'blue', name: '파랑', c: '#3a76d0' }, { id: 'green', name: '초록', c: '#2f9a66' },
  { id: 'purple', name: '보라', c: '#7b57cc' }, { id: 'orange', name: '주황', c: '#e9882a' }, { id: 'brown', name: '밤색', c: '#7a5234' },
];
export const freshVilla = () => ({ lv: 0, deco: [], wall: 'cream', roof: 'red', used: {} });
// 아늑함: 별장 단계와 시설 수. 별장에서 자면 아침 보너스가 커진다
export const villaCozy = (v) => (v?.lv ?? 0) * 2 + (v?.deco?.length ?? 0);

const DIR = islandById(VILLA_ISLE).seaSide; // 부두가 있는 쪽 (+1 동쪽, -1 서쪽). 집 앞과 마당이 그쪽을 본다
const HOUSE = { x: VP.x - DIR * 6, z: VP.z }; // 집 가운데
const toW = (lx, lz) => [HOUSE.x + DIR * lz, HOUSE.z - DIR * lx]; // 집 좌표(앞이 +z) → 월드
// 마당 시설 자리 (월드)
export const decoPos = (d) => ({ x: VP.x + DIR * d.x, z: VP.z + DIR * d.z });
// 건물을 새로 지을 수 없는 자리: 별장과 시설 자리, 부두로 가는 길
export function villaReserved(x, z, r = 0) {
  const dx = (x - VP.x) * DIR; const dz = (z - VP.z) * DIR;
  if (dx > -11.5 - r && dx < 1.6 + r && Math.abs(dz) < 8 + r) return true;
  if (dx > 0 && dx < 24 && Math.abs(dz) < 1.8 + r) return true;
  for (const d of VILLA_DECOS) if (d.r && Math.hypot(dx - d.x, dz - d.z) < d.r + r + 0.6) return true;
  return false;
}

const M = (geo, material, cast = true) => { const m = new THREE.Mesh(geo, typeof material === 'string' ? mat(material) : material); m.castShadow = cast; m.receiveShadow = true; return m; };
const put = (p, o, x, y, z, ry = 0) => { o.position.set(x, y, z); if (ry) o.rotation.y = ry; p.add(o); return o; };
const bx = (w, h, d, material, cast = true) => M(new THREE.BoxGeometry(w, h, d), material, cast);
const cy = (rt, rb, h, material, seg = 14, cast = true) => M(new THREE.CylinderGeometry(rt, rb, h, seg), material, cast);
const sp = (r, material, seg = 14, cast = true) => M(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), material, cast);
const keep = (o) => { o.userData.keep = true; return o; };
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- 집 부품 ----------
function gableRoof(g, w, d, y, S, alongX = false, pitch = 0.42, over = 0.55) {
  const r = new THREE.Group(); r.position.y = y; if (alongX) r.rotation.y = Math.PI / 2; g.add(r);
  const sw = alongX ? d : w; const sl = alongX ? w : d; // 세모로 보이는 폭, 용마루 길이
  const rh = sw * pitch; const a = sw / 2; const th = Math.atan2(rh, a);
  const s = new THREE.Shape(); s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(0, rh); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: sl, bevelEnabled: false }); geo.translate(0, 0, -sl / 2);
  r.add(M(geo, S.wall));
  const L = Math.hypot(a, rh) + over; const len = sl + over * 2; const t = 0.22;
  for (const sd of [-1, 1]) {
    const slab = bx(L, t, len, S.roof);
    slab.position.set(sd * (L / 2) * Math.cos(th), rh - (L / 2) * Math.sin(th) + t * 0.6, 0); slab.rotation.z = -sd * th; r.add(slab);
    const fascia = bx(0.1, 0.24, len, S.trim, false); fascia.position.set(sd * L * Math.cos(th), rh - L * Math.sin(th) + 0.1, 0); r.add(fascia);
  }
  const cap = cy(0.16, 0.16, len + 0.1, S.roofDark, 10, false); cap.rotation.x = Math.PI / 2; cap.position.y = rh + t * 0.75; r.add(cap);
  // 박공 둥근 창
  for (const e of [-1, 1]) { const o = cy(0.38, 0.38, 0.1, S.trim, 16, false); o.rotation.x = Math.PI / 2; o.position.set(0, rh * 0.42, e * (sl / 2 + 0.02)); r.add(o); const gl = cy(0.28, 0.28, 0.14, S.glass, 16, false); gl.rotation.x = Math.PI / 2; gl.position.copy(o.position); r.add(gl); }
  return rh;
}
function win(g, x, y, z, ry, w, h, S, flowers = 0) {
  const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.y = ry; g.add(k);
  put(k, bx(w + 0.26, h + 0.26, 0.12, S.trim, false), 0, 0, 0);
  put(k, bx(w, h, 0.16, S.glass, false), 0, 0, 0.01);
  put(k, bx(0.07, h, 0.2, S.trim, false), 0, 0, 0.01);
  put(k, bx(w, 0.07, 0.2, S.trim, false), 0, 0, 0.01);
  put(k, bx(w + 0.5, 0.1, 0.32, S.trim, false), 0, -h / 2 - 0.17, 0.1);
  if (flowers) {
    put(k, bx(w + 0.3, 0.24, 0.36, S.dark, false), 0, -h / 2 - 0.36, 0.26);
    const cols = ['#ff5f8f', '#ffd23f', '#ffffff', '#ff8f2f', '#c08cff'];
    for (let i = 0; i < 5; i++) { put(k, sp(0.13, cols[(i + flowers) % 5], 8, false), -w / 2 + 0.1 + (i * (w - 0.2)) / 4, -h / 2 - 0.17, 0.3); put(k, sp(0.15, '#3f9a3a', 8, false), -w / 2 + 0.22 + (i * (w - 0.5)) / 4, -h / 2 - 0.24, 0.22); }
  }
}
function door(g, x, y, z, ry, S, w = 1.1, h = 2.15) {
  const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.y = ry; g.add(k);
  put(k, bx(w + 0.34, h + 0.2, 0.14, S.trim, false), 0, h / 2 + 0.02, 0);
  put(k, bx(w, h, 0.2, S.door, false), 0, h / 2, 0.01);
  const n = w > 1.5 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const cx = n === 2 ? (i ? 1 : -1) * w / 4 : 0; const lw = w / n;
    put(k, bx(lw - 0.3, 0.6, 0.24, S.glass, false), cx, h - 0.55, 0.01);
    put(k, bx(lw - 0.3, 0.8, 0.24, S.doorLight, false), cx, 0.62, 0.01);
    put(k, sp(0.07, S.brass, 8, false), n === 2 ? (i ? 0.14 : -0.14) : w / 2 - 0.2, 1.05, 0.14);
  }
}
// 난간: 기둥 + 위·가운데 가로대
function rail(g, x1, z1, x2, z2, y, S, h = 0.95) {
  const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.3) return;
  const n = Math.max(1, Math.round(len / 1.15)); const ang = Math.atan2(x2 - x1, z2 - z1);
  for (let i = 0; i <= n; i++) put(g, bx(0.11, h, 0.11, S.trim, false), x1 + ((x2 - x1) * i) / n, y + h / 2, z1 + ((z2 - z1) * i) / n);
  for (const yy of [h, h * 0.5]) { const b = bx(0.08, 0.08, len, S.trim, false); b.position.set((x1 + x2) / 2, y + yy, (z1 + z2) / 2); b.rotation.y = ang; g.add(b); }
}
// 나무 테라스: 바닥, 받침 기둥, 난간(앞 가운데는 틔움), 계단
function deck(g, cz, w, d, fy, S) {
  put(g, bx(w, 0.16, d, S.wood), 0, fy - 0.08, cz);
  put(g, bx(w + 0.12, 0.2, 0.12, S.dark, false), 0, fy - 0.12, cz + d / 2);
  for (let x = -w / 2 + 0.4; x <= w / 2 - 0.3; x += (w - 0.8) / Math.round(w / 2.4)) for (const z of [cz - d / 2 + 0.4, cz + d / 2 - 0.3]) put(g, cy(0.13, 0.15, fy, S.dark, 8, false), x, fy / 2 - 0.1, z);
  const fz = cz + d / 2 - 0.08; const bz = cz - d / 2 + 0.1; const hx = w / 2 - 0.08;
  rail(g, -hx, fz, -1.25, fz, fy, S); rail(g, 1.25, fz, hx, fz, fy, S);
  rail(g, -hx, bz, -hx, fz, fy, S); rail(g, hx, bz, hx, fz, fy, S);
  put(g, bx(2.3, fy * 0.5, 0.55, S.wood), 0, fy * 0.25, cz + d / 2 + 0.28);
  for (const s of [-1, 1]) { put(g, cy(0.1, 0.1, 1.5, S.dark, 8, false), s * 1.25, fy + 0.75, fz); put(g, keep(sp(0.14, S.bulb, 10, false)), s * 1.25, fy + 1.6, fz); }
  return [{ x: 0, z: cz, hw: w / 2, hd: d / 2, top: fy, thick: fy + 0.2 }, { x: 0, z: cz + d / 2 + 0.28, hw: 1.15, hd: 0.28, top: fy * 0.5, thick: fy }];
}
function chimney(g, x, z, top, S) {
  put(g, bx(0.85, top, 0.85, S.stone), x, top / 2, z);
  put(g, bx(1.05, 0.18, 1.05, S.stone), x, top + 0.05, z);
  put(g, cy(0.22, 0.26, 0.4, S.dark, 10, false), x, top + 0.32, z);
}

// 1단계: 통나무 오두막
function cabin(g, S) {
  put(g, bx(5.4, 0.3, 4.4, S.stone), 0, 0.15, 0);
  put(g, bx(5, 2.6, 4, S.wall), 0, 1.6, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, cy(0.18, 0.18, 2.6, S.dark, 8), sx * 2.5, 1.6, sz * 2.0);
  const rh = gableRoof(g, 5, 4, 2.9, S);
  door(g, 0, 0.3, 2.0, 0, S);
  win(g, -1.6, 1.75, 2.0, 0, 0.85, 0.9, S, 1); win(g, 1.6, 1.75, 2.0, 0, 0.85, 0.9, S, 3);
  win(g, 2.5, 1.75, 0, Math.PI / 2, 1.0, 0.9, S); win(g, -2.5, 1.75, 0, -Math.PI / 2, 1.0, 0.9, S);
  put(g, bx(2.7, 0.2, 1.3, S.wood), 0, 0.2, 2.65); put(g, bx(1.7, 0.14, 0.5, S.wood), 0, 0.07, 3.5);
  for (const s of [-1, 1]) put(g, cy(0.08, 0.08, 2.2, S.dark, 8), s * 1.2, 1.4, 3.15);
  const aw = bx(3.0, 0.12, 1.6, S.roof); aw.position.set(0, 2.62, 2.72); aw.rotation.x = 0.22; g.add(aw);
  put(g, keep(sp(0.13, S.bulb, 10, false)), 0.9, 2.1, 2.14);
  put(g, cy(0.36, 0.32, 0.8, S.wood, 12), -2.05, 0.4, 2.7);
  chimney(g, -1.5, -1.0, 2.9 + rh + 0.3, S);
  return { cols: [{ x: 0, z: 0, hw: 2.7, hd: 2.2 }], plats: [], door: { x: 0, z: 3.7 }, lamp: { x: 0.9, y: 2.3, z: 2.9 }, sign: 5.6 };
}
// 2단계: 테라스 별장
function terrace(g, S) {
  const fy = 0.35; const cz = -1.2;
  put(g, bx(7.4, fy, 5.4, S.stone), 0, fy / 2, cz);
  put(g, bx(7, 2.9, 5, S.wall), 0, fy + 1.45, cz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, bx(0.24, 2.9, 0.24, S.trim, false), sx * 3.5, fy + 1.45, cz + sz * 2.5);
  const rh = gableRoof(put(g, new THREE.Group(), 0, 0, cz), 7, 5, fy + 2.9, S, true);
  door(g, 0, fy, 1.3, 0, S, 1.2);
  win(g, -2.2, fy + 1.55, 1.3, 0, 1.5, 1.2, S, 2); win(g, 2.2, fy + 1.55, 1.3, 0, 1.5, 1.2, S, 4);
  win(g, 3.5, fy + 1.55, cz, Math.PI / 2, 1.5, 1.1, S); win(g, -3.5, fy + 1.55, cz, -Math.PI / 2, 1.5, 1.1, S);
  chimney(g, -2.4, cz - 1.2, fy + 2.9 + rh * 0.75, S);
  const plats = deck(g, 3.6, 9, 4.6, fy, S);
  // 테라스 탁자와 의자
  put(g, cy(0.6, 0.6, 0.08, S.wood, 16), 2.7, fy + 0.72, 3.9); put(g, cy(0.07, 0.1, 0.7, S.dark, 8, false), 2.7, fy + 0.35, 3.9);
  for (const a of [0.6, 2.7, 4.6]) put(g, cy(0.24, 0.2, 0.42, S.wood, 10), 2.7 + Math.cos(a) * 0.95, fy + 0.21, 3.9 + Math.sin(a) * 0.95);
  put(g, keep(sp(0.13, S.bulb, 10, false)), 0.95, fy + 2.1, 1.44);
  return { cols: [{ x: 0, z: cz, hw: 3.7, hd: 2.7 }], plats, door: { x: 0, z: 2.5 }, lamp: { x: 0, y: fy + 2.4, z: 2.6 }, sign: fy + 2.9 + rh + 1.1 };
}
// 3·4단계: 이층 별장 (옆 계단으로 옥상 테라스에 올라간다), 4단계는 전망 탑이 붙는다
function manor(g, S, big) {
  const fy = 0.35; const W = 8; const Dp = 5.6; const cz = -1.4; const H1 = 2.9; const T = fy + H1 + 0.16; // 옥상 테라스 높이
  const fz = cz + Dp / 2; const bz = cz - Dp / 2; const hx = W / 2;
  put(g, bx(W + 0.4, fy, Dp + 0.4, S.stone), 0, fy / 2, cz);
  put(g, bx(W, H1, Dp, S.wall), 0, fy + H1 / 2, cz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, bx(0.26, H1, 0.26, S.trim, false), sx * hx, fy + H1 / 2, cz + sz * Dp / 2);
  put(g, bx(W + 0.6, 0.16, Dp + 0.6, S.wood), 0, T - 0.08, cz);
  put(g, bx(W + 0.7, 0.14, Dp + 0.7, S.trim, false), 0, T - 0.2, cz);
  // 이층
  const uz = -2.4; const UW = 5.6; const UD = 3.6; const H2 = 2.6;
  put(g, bx(UW, H2, UD, S.wall), 0, T + H2 / 2, uz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, bx(0.22, H2, 0.22, S.trim, false), sx * UW / 2, T + H2 / 2, uz + sz * UD / 2);
  const rh = gableRoof(put(g, new THREE.Group(), 0, 0, uz), UW, UD, T + H2, S, true);
  door(g, 0, T, uz + UD / 2, 0, S, 1.7, 2.0);
  win(g, -1.95, T + 1.35, uz + UD / 2, 0, 0.9, 1.1, S); win(g, 1.95, T + 1.35, uz + UD / 2, 0, 0.9, 1.1, S);
  win(g, UW / 2, T + 1.35, uz, Math.PI / 2, 1.3, 1.0, S); win(g, -UW / 2, T + 1.35, uz, -Math.PI / 2, 1.3, 1.0, S);
  // 일층 앞·옆
  door(g, 0, fy, fz, 0, S, 1.7);
  win(g, -2.6, fy + 1.55, fz, 0, 1.7, 1.25, S, 2); win(g, 2.6, fy + 1.55, fz, 0, 1.7, 1.25, S, 4);
  win(g, -hx, fy + 1.55, cz, -Math.PI / 2, 1.8, 1.2, S); win(g, 0, fy + 1.55, bz, Math.PI, 1.8, 1.2, S);
  // 옥상 난간 (오른쪽 뒤는 계단참으로 틔움)
  rail(g, -hx, fz + 0.2, hx, fz + 0.2, T, S); rail(g, -hx - 0.2, bz, -hx - 0.2, fz + 0.2, T, S); rail(g, hx + 0.2, -2.8, hx + 0.2, fz + 0.2, T, S);
  // 옥상 화분과 의자
  for (const s of [-1, 1]) { put(g, cy(0.3, 0.24, 0.5, S.stone, 12), s * 3.4, T + 0.25, fz - 0.3); put(g, sp(0.42, '#3f9a4a', 10), s * 3.4, T + 0.8, fz - 0.3); put(g, sp(0.14, s > 0 ? '#ff5f8f' : '#ffd23f', 8, false), s * 3.4 + 0.2, T + 1.1, fz - 0.2); }
  // 오른쪽 옆 계단: 앞에서 뒤로 올라간다
  const sx0 = hx + 0.05; const sw = 2.0; const scx = sx0 + sw / 2; const plats = [];
  for (let i = 1; i <= 7; i++) {
    const top = (T * i) / 8; const z = fz - 0.6 * (i - 0.5);
    put(g, bx(sw, top, 0.6, S.stone), scx, top / 2, z);
    put(g, bx(sw + 0.1, 0.08, 0.66, S.wood, false), scx, top + 0.03, z);
    plats.push({ x: scx, z, hw: sw / 2, hd: 0.3, top: top + 0.06, thick: top + 0.06 });
  }
  const lz1 = fz - 4.2; // 계단참
  put(g, bx(sw, 0.16, lz1 - bz + 0.1, S.wood), scx, T - 0.08, (lz1 + bz) / 2);
  for (const z of [bz + 0.2, lz1 - 0.15]) put(g, cy(0.12, 0.14, T - 0.16, S.dark, 8), sx0 + sw - 0.2, (T - 0.16) / 2, z);
  plats.push({ x: scx, z: (lz1 + bz) / 2, hw: sw / 2, hd: (lz1 - bz) / 2 + 0.05, top: T, thick: 0.3 });
  plats.push({ x: 0, z: cz, hw: hx + 0.05, hd: Dp / 2 + 0.3, top: T, thick: 0.3 });
  { // 계단 바깥 난간 (비스듬한 손잡이)
    const x = sx0 + sw; const n = 7;
    for (let i = 0; i <= n; i++) { const z = fz - 0.6 * i; const y0 = (T * Math.min(7, i)) / 8; put(g, bx(0.1, 0.95, 0.1, S.trim, false), x, y0 + 0.5, z); }
    const hb = bx(0.08, 0.08, Math.hypot(4.2, T * 7 / 8), S.trim, false); hb.position.set(x, T * 7 / 16 + 0.95, fz - 2.1); hb.rotation.x = Math.atan2(T * 7 / 8, 4.2); g.add(hb);
    rail(g, x, bz, x, lz1, T, S); rail(g, sx0, bz - 0.02, x, bz - 0.02, T, S);
  }
  chimney(g, -2.0, uz - 0.9, T + H2 + rh * 0.8, S);
  const dw = big ? 12.5 : 10; const dcx = 0;
  const dp = deck(g, fz + 2.3, dw, 4.6, fy, S).map((p) => ({ ...p, x: p.x + dcx }));
  // 테라스 탁자
  put(g, cy(0.65, 0.65, 0.08, S.wood, 16), 3.0, fy + 0.72, fz + 2.6); put(g, cy(0.07, 0.1, 0.7, S.dark, 8, false), 3.0, fy + 0.35, fz + 2.6);
  for (const a of [0.6, 2.7, 4.6]) put(g, cy(0.24, 0.2, 0.42, S.wood, 10), 3.0 + Math.cos(a) * 1.0, fy + 0.21, fz + 2.6 + Math.sin(a) * 1.0);
  for (const s of [-1, 1]) put(g, keep(sp(0.13, S.bulb, 10, false)), s * 1.25, fy + 2.15, fz + 0.14);
  const cols = [{ x: 0, z: cz, hw: hx + 0.1, hd: Dp / 2 + 0.1, top: T }, { x: 0, z: uz, hw: UW / 2 + 0.1, hd: UD / 2 + 0.1 }];
  let sign = T + H2 + rh + 1.2;
  if (big) { // 전망 탑: 둥근 탑, 고깔 지붕, 깃발
    const tx = -hx - 1.0; const tz = fz - 1.0; const TH = 9.2; const R = 1.75;
    put(g, cy(R, R + 0.15, TH, S.wall, 24), tx, TH / 2, tz);
    put(g, cy(R + 0.22, R + 0.22, 0.3, S.stone, 24), tx, 0.15, tz);
    for (const y of [T, TH - 0.5]) put(g, cy(R + 0.14, R + 0.14, 0.2, S.trim, 24, false), tx, y, tz);
    const cone = M(new THREE.ConeGeometry(R + 0.75, 3.0, 24), S.roof); put(g, cone, tx, TH + 1.5, tz);
    for (const y of [fy + 1.7, T + 1.5, TH - 1.8]) for (const a of [0, -Math.PI / 2]) { const k = new THREE.Group(); k.position.set(tx, y, tz); k.rotation.y = a; g.add(k); put(k, bx(0.86, 1.26, 0.2, S.trim, false), 0, 0, R - 0.02); put(k, bx(0.62, 1.0, 0.26, S.glass, false), 0, 0, R - 0.01); }
    put(g, cy(0.05, 0.05, 2.0, S.dark, 6, false), tx, TH + 3.9, tz);
    put(g, sp(0.12, S.brass, 8, false), tx, TH + 4.95, tz);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.75), new THREE.MeshStandardMaterial({ color: S.roofC, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.geometry.translate(0.65, 0, 0); flag.position.set(tx, TH + 4.4, tz); flag.castShadow = true; keep(flag); flag.userData.flag = true; g.add(flag);
    cols.push({ x: tx, z: tz, r: R + 0.2 });
    sign = TH + 5.6;
  }
  return { cols, plats: [...plats, ...dp], door: { x: 0, z: fz + 1.2 }, lamp: { x: 0, y: fy + 2.5, z: fz + 1.4 }, sign };
}
// 0단계: 말뚝과 밧줄을 두른 빈 터, 통나무 더미, 팻말
function emptyLot(g, S) {
  const hw = 3.6; const hd = 3.0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { put(g, cy(0.09, 0.11, 1.1, S.dark, 8), sx * hw, 0.55, sz * hd); put(g, sp(0.13, '#e2533f', 8, false), sx * hw, 1.15, sz * hd); }
  const rope = mat('#f3e3bf');
  for (const sz of [-1, 1]) put(g, bx(hw * 2, 0.05, 0.05, rope, false), 0, 0.9, sz * hd);
  for (const sx of [-1, 1]) put(g, bx(0.05, 0.05, hd * 2, rope, false), sx * hw, 0.9, 0);
  for (let i = 0; i < 5; i++) { const l = cy(0.2, 0.2, 2.4, S.woodPlain, 10); l.rotation.z = Math.PI / 2; put(g, l, -1.2, 0.2 + (i > 2 ? 0.36 : 0), -0.9 + (i > 2 ? (i - 3.5) * 0.42 : (i - 1) * 0.42)); }
  for (let i = 0; i < 3; i++) put(g, bx(0.7, 0.3, 0.5, S.stone), 1.3 + (i % 2) * 0.4, 0.15 + (i === 2 ? 0.3 : 0), 0.8 - (i === 2 ? 0.2 : i * 0.6));
  // 팻말
  put(g, cy(0.07, 0.08, 1.9, S.dark, 8), 0, 0.95, hd + 1.4);
  put(g, bx(1.7, 0.8, 0.1, S.wood), 0, 1.75, hd + 1.4);
  return { cols: [{ x: -1.2, z: -0.5, r: 1.3 }], plats: [], door: { x: 0, z: hd + 2.3 }, lamp: null, sign: 3.3 };
}

// ---------- 마당 시설 ----------
function makePalm(rng, h = 4.6) {
  const g = new THREE.Group(); const lean = (rng() - 0.5) * 0.5;
  const pts = []; for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(Math.sin((i / 8) * 1.2) * lean * 2, (i / 8) * h, 0));
  g.add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.2, 8), mat('#9a7448', { roughness: 0.95 })));
  const top = pts[pts.length - 1];
  for (let i = 0; i < 7; i++) {
    const leaf = M(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(i % 2 ? '#3f9a4a' : '#4fb352', { side: THREE.DoubleSide }));
    leaf.scale.set(0.45, 0.16, 2.1); leaf.position.copy(top); leaf.rotation.set(0.5, (i / 7) * Math.PI * 2, 0, 'YXZ'); leaf.translateZ(1.3); g.add(leaf);
  }
  for (let i = 0; i < 3; i++) put(g, sp(0.2, '#6b4a2a', 10), top.x + Math.cos(i * 2) * 0.3, top.y - 0.25, Math.sin(i * 2) * 0.3);
  g.userData.top = top;
  return g;
}
const DECO_BUILD = {
  fire(g, S, A) {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const r = makeRock(seeded(i + 3), '#9a958c'); r.scale.setScalar(0.32); put(g, r, Math.cos(a) * 0.85, -0.05, Math.sin(a) * 0.85); }
    for (let i = 0; i < 4; i++) { const l = cy(0.09, 0.11, 1.0, S.dark, 8); l.rotation.set(0.55, (i / 4) * Math.PI * 2, 0, 'YXZ'); put(g, l, Math.sin((i / 4) * Math.PI * 2) * 0.2, 0.4, Math.cos((i / 4) * Math.PI * 2) * 0.2); }
    const fl = new THREE.Group(); keep(fl); g.add(fl);
    const fm = [new THREE.MeshBasicMaterial({ color: '#ff7a1a' }), new THREE.MeshBasicMaterial({ color: '#ffc23a' }), new THREE.MeshBasicMaterial({ color: '#fff3b0' })];
    [[0.42, 1.1], [0.3, 0.85], [0.16, 0.55]].forEach(([r, h], i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), fm[i]); c.position.y = 0.3 + h / 2; fl.add(c); });
    A.push((t) => { fl.scale.set(1 + Math.sin(t * 11) * 0.08, 1 + Math.sin(t * 7.3) * 0.14 + Math.sin(t * 17) * 0.06, 1 + Math.cos(t * 9) * 0.08); fl.rotation.y = t * 1.5; });
    for (const a of [0.5, 2.6, 4.4]) { const b = cy(0.26, 0.26, 1.7, S.woodPlain, 10); b.rotation.z = Math.PI / 2; b.rotation.y = -a + Math.PI / 2; put(g, b, Math.cos(a) * 2.0, 0.26, Math.sin(a) * 2.0); }
    return { fire: { x: 0, y: 1.2, z: 0 } };
  },
  garden(g, S, A, st) {
    put(g, bx(4.6, 0.26, 3.0, mat('#7a5234')), 0, 0.13, 0);
    put(g, bx(4.2, 0.1, 2.6, mat('#5a3d28', { roughness: 1 }), false), 0, 0.27, 0);
    const crops = new THREE.Group(); keep(crops); g.add(crops);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
      const k = new THREE.Group(); k.position.set(-1.6 + c * 0.8, 0.3, -0.85 + r * 0.85); crops.add(k);
      for (let i = 0; i < 3; i++) { const lf = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.45, 5), mat('#3fae4a')); lf.position.set(Math.cos(i * 2.1) * 0.08, 0.2, Math.sin(i * 2.1) * 0.08); lf.rotation.z = Math.cos(i * 2.1) * 0.4; lf.rotation.x = Math.sin(i * 2.1) * 0.4; k.add(lf); }
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat('#ff8a2a')); top.position.y = 0.02; k.add(top);
    }
    st.crops = crops;
    put(g, cy(0.05, 0.05, 1.0, S.dark, 6, false), -2.0, 0.6, 1.7); put(g, bx(0.6, 0.36, 0.06, S.wood, false), -2.0, 1.0, 1.7);
    // 물뿌리개
    put(g, cy(0.2, 0.22, 0.4, mat('#3fa9d6', { metalness: 0.4, roughness: 0.4 }), 12), 2.6, 0.2, 1.2);
    return {};
  },
  hammock(g, S, A) {
    const rng = seeded(31);
    for (const s of [-1, 1]) { const p = makePalm(rng, 4.8); p.rotation.y = s > 0 ? 0 : Math.PI; put(g, p, s * 2.2, 0, 0); }
    const hm = new THREE.Group(); keep(hm); hm.position.set(0, 1.5, 0); g.add(hm);
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff7a5a', roughness: 0.9, side: THREE.DoubleSide }));
    cloth.scale.set(1.7, 0.45, 0.6); cloth.castShadow = true; hm.add(cloth);
    for (let i = -2; i <= 2; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 1.22), mat('#fff3d6')); st.position.set(i * 0.55, -0.44 * Math.sqrt(Math.max(0, 1 - (i * 0.55 / 1.7) ** 2)) + 0.01, 0); hm.add(st); }
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 5), mat('#f3e3bf')); r.rotation.z = Math.PI / 2; r.position.set(s * 1.95, 0, 0); hm.add(r); }
    A.push((t) => { hm.rotation.x = Math.sin(t * 1.1) * 0.12; });
    return { cols: [{ x: -2.2, z: 0, r: 0.3 }, { x: 2.2, z: 0, r: 0.3 }] };
  },
  parasol(g, S) {
    put(g, cy(0.05, 0.05, 2.7, mat('#f7f4ec'), 8), 0, 1.35, 0);
    const top = M(new THREE.ConeGeometry(2.0, 0.7, 12), mat(S.roofC, { side: THREE.DoubleSide })); put(g, top, 0, 2.75, 0);
    for (let i = 0; i < 12; i += 2) { const st = M(new THREE.ConeGeometry(2.02, 0.71, 12, 1, true, (i / 12) * Math.PI * 2, Math.PI / 6), mat('#fff8ea', { side: THREE.DoubleSide }), false); put(g, st, 0, 2.76, 0); }
    put(g, cy(0.5, 0.5, 0.12, S.stone, 12), 0, 0.06, 0);
    for (const s of [-1, 1]) {
      const b = new THREE.Group(); b.position.set(s * 1.2, 0, 0.4); b.rotation.y = s * 0.15 + Math.PI / 2; g.add(b);
      put(b, bx(0.7, 0.12, 1.5, S.wood), 0, 0.36, 0); const back = bx(0.7, 0.12, 0.8, S.wood); back.position.set(0, 0.62, -1.02); back.rotation.x = 0.7; b.add(back);
      put(b, bx(0.6, 0.08, 1.3, mat(s > 0 ? '#3fa9d6' : '#ff7eb6'), false), 0, 0.45, 0.05);
      for (const z of [-0.6, 0.6]) for (const x of [-0.28, 0.28]) put(b, cy(0.04, 0.04, 0.32, S.dark, 6, false), x, 0.16, z);
    }
    return {};
  },
  swing(g, S, A) {
    for (const s of [-1, 1]) { for (const k of [-1, 1]) { const leg = cy(0.08, 0.09, 3.3, S.dark, 8); leg.rotation.x = k * 0.3; put(g, leg, s * 1.1, 1.55, k * 0.48); } }
    const beam = cy(0.09, 0.09, 2.5, S.dark, 8); beam.rotation.z = Math.PI / 2; put(g, beam, 0, 3.1, 0);
    const sw = new THREE.Group(); keep(sw); sw.position.set(0, 3.05, 0); g.add(sw);
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.3, 5), mat('#f3e3bf')); r.position.set(s * 0.35, -1.15, 0); sw.add(r); }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.36), mat('#e2533f')); seat.position.y = -2.3; seat.castShadow = true; sw.add(seat);
    A.push((t) => { sw.rotation.x = Math.sin(t * 1.6) * 0.22; });
    return {};
  },
  flowers(g, S) {
    const cols = ['#ff5f8f', '#ffd23f', '#ffffff', '#ff8f2f', '#c08cff', '#ff3f6a'];
    for (const s of [-1, 1]) {
      put(g, bx(6.4, 0.16, 1.0, mat('#7a5234')), 0.4, 0.08, s * 2.4);
      for (let i = 0; i < 16; i++) {
        const x = -2.5 + (i % 8) * 0.83 + (i > 7 ? 0.3 : 0); const z = s * 2.4 + (i > 7 ? 0.22 : -0.22);
        put(g, cy(0.02, 0.025, 0.45, mat('#3f8f3f'), 5, false), x, 0.38, z); const f = sp(0.14, cols[(i * 5 + (s > 0 ? 2 : 0)) % 6], 8, false); f.scale.y = 0.6; put(g, f, x, 0.63, z); put(g, sp(0.05, '#ffb000', 6, false), x, 0.69, z);
      }
      for (let i = 0; i < 4; i++) put(g, sp(0.24, '#3f9a4a', 8), -2.2 + i * 1.75, 0.28, s * 2.4);
    }
    return {};
  },
  lights(g, S) {
    // 마당 기둥 네 개를 잇는 전구 줄
    const P = [[-5.5, 3.3, -5.5], [0.5, 3.3, -4.6], [0.5, 3.3, 4.6], [-5.5, 3.3, 5.5]];
    for (const [x, , z] of P) { put(g, cy(0.07, 0.09, 3.4, S.dark, 8), x, 1.7, z); put(g, cy(0.3, 0.34, 0.14, S.stone, 10), x, 0.07, z); }
    let n = 0;
    for (let s = 0; s < 3; s++) {
      const [ax, ay, az] = P[s]; const [bx2, by, bz] = P[s + 1]; const len = Math.hypot(bx2 - ax, bz - az); const k = Math.round(len / 0.8);
      const pts = [];
      for (let i = 0; i <= k; i++) { const u = i / k; const y = ay + (by - ay) * u - Math.sin(u * Math.PI) * 0.55; const x = ax + (bx2 - ax) * u; const z = az + (bz - az) * u; pts.push(new THREE.Vector3(x, y, z)); if (i > 0 && i < k) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), S.bulbs[n++ % 4]); b.position.set(x, y - 0.1, z); keep(b); g.add(b); } }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), k * 2, 0.015, 4), mat('#3a3a44')));
    }
    return { cols: P.map(([x, , z]) => ({ x, z, r: 0.25 })) };
  },
  shell(g, S) {
    put(g, cy(0.7, 0.8, 0.3, S.stone, 14), 0, 0.15, 0);
    const pearl = mat('#fff1e6', { roughness: 0.3, metalness: 0.1 }); const pink = mat('#ffc4cf', { roughness: 0.35 });
    for (let i = 0; i < 5; i++) { const r = 0.52 - i * 0.08; const s = M(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? pink : pearl); s.scale.y = 0.8; put(g, s, 0, 0.3 + i * 0.36, 0, i * 0.7); for (let k = 0; k < 6; k++) { const rib = bx(0.04, 0.03, r * 0.9, i % 2 ? pearl : pink, false); rib.position.set(Math.sin(k) * r * 0.45, 0.32 + i * 0.36 + r * 0.42, Math.cos(k) * r * 0.45); rib.rotation.y = k; g.add(rib); } }
    put(g, keep(sp(0.16, S.bulb, 10, false)), 0, 2.25, 0);
    return {};
  },
  bath(g, S, A) {
    const R = 2.1;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const r = makeRock(seeded(i * 7 + 1), i % 3 ? '#8f8a84' : '#a39d94'); r.scale.set(0.55, 0.5, 0.55); put(g, r, Math.cos(a) * (R + 0.25), -0.02, Math.sin(a) * (R + 0.25)); }
    put(g, cy(R + 0.1, R + 0.1, 0.2, mat('#6f6a64'), 24, false), 0, 0.06, 0);
    const water = new THREE.Mesh(new THREE.CircleGeometry(R, 28), new THREE.MeshStandardMaterial({ color: '#7fe3e6', roughness: 0.15, transparent: true, opacity: 0.85, emissive: '#2fb0c0', emissiveIntensity: 0.25 }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.3; keep(water); g.add(water);
    const steam = [];
    const sm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false });
    for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), sm); keep(p); g.add(p); steam.push({ p, o: i / 7, x: Math.cos(i * 2.4) * 1.1, z: Math.sin(i * 2.4) * 1.1 }); }
    A.push((t) => { for (const s of steam) { const u = (t * 0.22 + s.o) % 1; s.p.position.set(s.x + Math.sin(t + s.o * 9) * 0.2, 0.4 + u * 2.6, s.z); s.p.scale.setScalar(0.5 + u * 1.3); s.p.visible = u < 0.92; } water.position.y = 0.3 + Math.sin(t * 1.3) * 0.015; });
    // 대나무 가림막과 수건 걸이
    for (let i = 0; i < 9; i++) { const a = Math.PI * 0.62 + (i / 8) * Math.PI * 0.76; put(g, cy(0.09, 0.09, 2.0 + (i % 2) * 0.2, mat('#8fb85a'), 8), Math.cos(a) * (R + 0.95), 1.0, Math.sin(a) * (R + 0.95)); }
    put(g, cy(0.3, 0.3, 0.5, S.wood, 12), R + 0.7, 0.25, 1.3);
    return {};
  },
};

// ---------- 섬의 자연: 야자수, 벨 수 있는 나무, 캘 수 있는 바위, 소라 ----------
function makeShell(rng) {
  const g = new THREE.Group();
  const s = M(new THREE.ConeGeometry(0.2, 0.5, 10), mat('#ffe9dc', { roughness: 0.35 })); s.rotation.z = Math.PI / 2 - 0.3; s.position.y = 0.16; g.add(s);
  for (let i = 0; i < 4; i++) { const r = M(new THREE.TorusGeometry(0.19 - i * 0.045, 0.028, 6, 14), mat('#ff9fb0', { roughness: 0.4 }), false); r.rotation.y = Math.PI / 2; r.rotation.x = 0.3; r.position.set(-0.2 + i * 0.12, 0.13 + i * 0.03, 0); g.add(r); }
  const fan = M(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffd9c2', { roughness: 0.4 })); fan.scale.set(1, 0.4, 0.8); fan.position.set(0.25, 0.02, 0.28); g.add(fan);
  g.rotation.y = rng() * 6;
  return g;
}
function buildNature(parent, I, rng) {
  const deco = new THREE.Group(); const cols = []; const trees = []; const rocks = []; const forage = [];
  const taken = [];
  const dockPad = (x, z) => x > I.dock.x1 - 5 && x < I.dock.x2 + 5 && z > I.dock.z1 - 5 && z < I.dock.z2 + 5;
  const onPath = (x, z) => x > Math.min(VP.x, I.dock.x1) - 4 && x < Math.max(VP.x, I.dock.x2) + 4 && Math.abs(z - VP.z) < 4;
  const spot = (minH, maxH, pad, inner = 1.0, near = null) => {
    for (let k = 0; k < 80; k++) {
      let x; let z;
      if (near) { const a = rng() * Math.PI * 2; const d = Math.sqrt(rng()) * near.r; x = near.x + Math.cos(a) * d; z = near.z + Math.sin(a) * d; }
      else { const a = rng() * Math.PI * 2; const d = Math.sqrt(rng()) * I.r * inner; x = I.x + Math.cos(a) * d; z = I.z + Math.sin(a) * d; }
      const h = heightAt(x, z); if (h < minH || h > maxH) continue;
      if (dockPad(x, z) || onPath(x, z)) continue;
      if (Math.hypot(x - VP.x, z - VP.z) < VP.r + 2.5) continue;
      if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < pad + t[2])) continue;
      taken.push([x, z, pad]);
      return [x, z, h];
    }
    return null;
  };
  for (let i = 0; i < 20; i++) { // 바닷가 야자수 (장식)
    const s = spot(0.7, 1.7, 1.6, 1.08); if (!s) continue;
    const p = makePalm(rng, 4.2 + rng() * 1.8); p.rotation.y = rng() * 6; p.scale.setScalar(0.9 + rng() * 0.3); put(deco, p, s[0], s[2] - 0.1, s[1]);
    cols.push({ x: s[0], z: s[1], r: 0.32 });
  }
  for (let i = 0; i < 18; i++) { // 벨 수 있는 나무
    const s = spot(0.95, 9, 1.8, 0.86); if (!s) continue;
    trees.push({ x: s[0], z: s[1], y: s[2] - 0.2, kind: i % 4 === 0 ? 'blossom' : 'round', s: 1.1 + rng() * 0.4, rot: rng() * 6, seed: 1 + Math.floor(rng() * 2147483000), r: 0.6 });
  }
  for (let i = 0; i < 9; i++) { const s = spot(1.0, 9, 2.0, 0.9); if (s) rocks.push({ x: s[0], z: s[1] }); } // 캘 수 있는 바위
  const beach = I.pois[1];
  for (let i = 0; i < 12; i++) { // 소라: 조개 해변에 많고, 다른 바닷가에도 조금
    const s = spot(0.3, 1.25, 1.2, 1.08, i < 7 ? { x: beach.x, z: beach.z, r: beach.r + 3 } : null); if (!s) continue;
    const m = makeShell(rng); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); compact(m);
    forage.push({ x: s[0], z: s[1], item: '소라 껍데기', mesh: m });
  }
  { // 바닷가에 떠밀려 온 낡은 나룻배와 통나무
    const s = spot(0.45, 1.1, 3, 1.05, { x: beach.x + 6, z: beach.z + 4, r: 8 });
    if (s) {
      const b = new THREE.Group(); const wood = mat('#8a6a48', { roughness: 1 });
      const hull = M(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#8a6a48', { roughness: 1, side: THREE.DoubleSide })); hull.scale.set(0.9, 0.6, 2.2); hull.position.y = 0.55; b.add(hull);
      for (const z of [-0.8, 0.5]) put(b, bx(1.5, 0.08, 0.3, wood), 0, 0.45, z);
      const oar = cy(0.04, 0.04, 2.6, wood, 6); oar.rotation.z = 1.2; put(b, oar, 1.2, 0.4, 0.4);
      b.rotation.set(0.1, rng() * 6, 0.22); put(deco, b, s[0], s[2] - 0.05, s[1]);
      cols.push({ x: s[0], z: s[1], r: 1.3 });
    }
  }
  { // 바람 언덕 꼭대기: 큰 나무와 벤치 (바다 구경)
    const H = I.hill; const y = heightAt(H.x, H.z);
    const t = makeTree(seeded(77), 'round'); t.scale.setScalar(2.1); put(deco, t, H.x - 1.5, y - 0.2, H.z - 1.2); cols.push({ x: H.x - 1.5, z: H.z - 1.2, r: 0.8 });
    const wood = tmat('#b07a48', 'plank'); const bn = new THREE.Group();
    put(bn, bx(2.0, 0.12, 0.6, wood), 0, 0.5, 0); put(bn, bx(2.0, 0.5, 0.1, wood), 0, 0.9, -0.28);
    for (const sx of [-0.8, 0.8]) put(bn, bx(0.12, 0.5, 0.5, mat('#6b4426')), sx, 0.25, 0);
    bn.rotation.y = Math.atan2(H.x - I.x, H.z - I.z); put(deco, bn, H.x + 1.4, heightAt(H.x + 1.4, H.z + 1.0), H.z + 1.0);
    cols.push({ x: H.x + 1.4, z: H.z + 1.0, r: 0.9 });
  }
  deco.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  parent.add(mergeStatic(deco, 60));
  return { cols, trees, rocks, forage };
}

// ================= 별장 =================
export function createVilla(parent, { plats = [] } = {}) {
  const I = islandById(VILLA_ISLE);
  const root = new THREE.Group(); parent.add(root);
  const nature = buildNature(root, I, seeded(20261207));
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe3ff', roughness: 0.15, metalness: 0.1, emissive: '#ffc86a', emissiveIntensity: 0 });
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd27a', emissiveIntensity: 0.3 });
  const bulbs = ['#ffd23f', '#ff7eb6', '#7fe0ff', '#a8ff8a'].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.3 }));
  // 불빛 두 개는 처음부터 만들어 두고 켜고 끄기만 한다 (불빛 수가 바뀌면 화면이 잠깐 멈춘다)
  const porch = new THREE.PointLight('#ffd27a', 0, 16); const fireL = new THREE.PointLight('#ff9a3a', 0, 14);
  porch.position.set(HOUSE.x, VP.y + 3, HOUSE.z); fireL.position.set(VP.x, VP.y + 1, VP.z); root.add(porch, fireL);
  // 충돌체: 집 몸통 3개 + 시설마다 2개씩. 쓰지 않는 것은 off
  const houseCols = [0, 1, 2].map(() => ({ x: 0, z: 0, r: 1, off: true }));
  const decoCols = Object.fromEntries(VILLA_DECOS.map((d) => [d.id, [0, 1, 2, 3].map(() => ({ x: 0, z: 0, r: 1, off: true }))]));
  const colliders = [...nature.cols, ...houseCols, ...Object.values(decoCols).flat()];
  let house = null; let yard = null; let label = null; let anims = []; let flag = null; let crops = null;
  let info = { door: { x: 0, z: 5 } }; let fireOn = false; let lampOn = false; let state = freshVilla();
  let grow = 1;

  function styleOf(v) {
    const wc = (VILLA_WALLS.find((w) => w.id === v.wall) ?? VILLA_WALLS[0]).c; const rc = (VILLA_ROOFS.find((r) => r.id === v.roof) ?? VILLA_ROOFS[0]).c;
    return {
      wall: tmat(wc, wc === '#c58b55' ? 'plank' : 'siding'), roof: tmat(rc, 'shingle'), roofC: rc, roofDark: mat(tone(rc, -0.12)), trim: mat('#fff8ea'),
      wood: tmat('#b07a48', 'plank'), woodPlain: mat('#a8703f', { roughness: 0.9 }), dark: mat('#6b4426', { roughness: 0.9 }), stone: tmat('#a9a49b', 'stone'),
      door: mat(tone(rc, -0.06)), doorLight: mat(tone(rc, 0.08)), brass: mat('#ffd23f', { metalness: 0.7, roughness: 0.3 }), glass, bulb, bulbs,
    };
  }
  function clear(o) { if (!o) return; root.remove(o); disposeTree(o); }
  function setCol(c, def, wx, wz, swap) {
    if (!def) { c.off = true; return; }
    c.off = false; c.x = wx; c.z = wz; delete c.r; delete c.hw; delete c.hd; delete c.top;
    if (def.r !== undefined) c.r = def.r; else { c.hw = swap ? def.hd : def.hw; c.hd = swap ? def.hw : def.hd; }
    if (def.top !== undefined) c.top = VP.y + def.top;
  }
  // 저장된 별장 상태대로 다시 짓는다
  function apply(v, pop = false) {
    state = v; clear(house); clear(yard); clear(label); anims = []; flag = null; crops = null;
    const S = styleOf(v);
    house = new THREE.Group();
    info = v.lv >= 3 ? manor(house, S, v.lv >= 4) : v.lv === 2 ? terrace(house, S) : v.lv === 1 ? cabin(house, S) : emptyLot(house, S);
    house.traverse((o) => { if (o.userData.flag) flag = o; });
    compact(house);
    house.position.set(HOUSE.x, VP.y, HOUSE.z); house.rotation.y = DIR * Math.PI / 2;
    root.add(house);
    if (pop) grow = 0;
    houseCols.forEach((c, i) => { const d = info.cols[i]; if (d) { const [wx, wz] = toW(d.x, d.z); setCol(c, d, wx, wz, true); } else c.off = true; });
    plats.length = 0;
    for (const p of info.plats) { const [wx, wz] = toW(p.x, p.z); plats.push({ x: wx, z: wz, hw: p.hd, hd: p.hw, top: VP.y + p.top, bot: VP.y + p.top - p.thick }); }
    // 문 위 이름표
    label = makeLabel(v.lv ? `${VILLA_LEVELS[v.lv].emoji} 내 별장` : '🚧 내 별장 터', '#fff6c8', 'rgba(20,60,110,0.62)', true);
    { const [wx, wz] = toW(info.door.x, info.door.z - 1.2); label.scale.set(3.4, 0.85, 1); label.position.set(wx, VP.y + info.sign, wz); root.add(label); }
    lampOn = Boolean(info.lamp && v.lv);
    if (info.lamp) { const [wx, wz] = toW(info.lamp.x, info.lamp.z); porch.position.set(wx, VP.y + info.lamp.y, wz); }
    // 마당 시설
    yard = new THREE.Group(); fireOn = false;
    for (const d of VILLA_DECOS) {
      const cs = decoCols[d.id]; const own = v.lv > 0 && v.deco.includes(d.id);
      if (!own) { cs.forEach((c) => { c.off = true; }); continue; }
      const g = new THREE.Group(); const st = {};
      const out = DECO_BUILD[d.id](g, S, anims, st) ?? {};
      if (st.crops) crops = st.crops;
      compact(g);
      const at = decoPos(d); g.position.set(at.x, VP.y, at.z); if (DIR < 0) g.rotation.y = Math.PI; yard.add(g);
      const defs = out.cols ?? (d.r ? [{ x: 0, z: 0, r: d.r * (d.id === 'garden' ? 0.8 : 0.62) }] : []);
      cs.forEach((c, i) => { const q = defs[i]; if (q) setCol(c, q, at.x + DIR * q.x, at.z + DIR * q.z, false); else c.off = true; });
      if (out.fire) { fireOn = true; fireL.position.set(at.x, VP.y + out.fire.y, at.z); }
    }
    root.add(yard);
  }
  // 짓기 전 미리보기에 쓸 모양: 별장 단계({ lv }) 또는 마당 시설({ deco }). 지금 고른 벽·지붕 색 그대로
  function preview(what) {
    const S = styleOf(state); const g = new THREE.Group(); const A = [];
    if (what.lv) { if (what.lv >= 3) manor(g, S, what.lv >= 4); else if (what.lv === 2) terrace(g, S); else cabin(g, S); }
    else DECO_BUILD[what.deco](g, S, A, {});
    compact(g);
    return { group: g, anims: A };
  }
  // 가까이에서 할 수 있는 일들: { id, x, z, y }
  function spots() {
    const [dx, dz] = toW(info.door.x, info.door.z);
    const list = [{ id: 'door', x: dx, z: dz, y: VP.y + (state.lv ? 3.0 : 2.6), r: 2.6 }];
    if (state.lv > 0) for (const d of VILLA_DECOS) if (d.use && state.deco.includes(d.id)) list.push({ id: d.id, ...decoPos(d), y: VP.y + 2.6, r: d.r + 1.6, deco: d });
    return list;
  }
  function update(t, dt, night, cropsReady = true) {
    glass.emissiveIntensity = state.lv ? night * 1.5 : 0;
    bulb.emissiveIntensity = 0.3 + night * 2.2;
    bulbs.forEach((b, i) => { b.emissiveIntensity = 0.25 + night * (1.6 + Math.sin(t * 2.2 + i * 1.7) * 0.6); });
    porch.intensity = lampOn ? night * 14 : 0;
    fireL.intensity = fireOn ? (4 + night * 16) * (1 + Math.sin(t * 13) * 0.12 + Math.sin(t * 7.1) * 0.1) : 0;
    for (const f of anims) f(t, dt);
    if (flag) flag.rotation.y = Math.sin(t * 2.4) * 0.35 + 0.3;
    if (crops) crops.visible = cropsReady;
    if (grow < 1 && house) { grow = Math.min(1, grow + dt * 1.6); const k = 1 - (1 - grow) ** 3; house.scale.set(1, Math.max(0.02, k * (1 + Math.sin(grow * Math.PI) * 0.12)), 1); }
  }
  return {
    root, colliders, trees: nature.trees, rocks: nature.rocks, forage: nature.forage, apply, spots, update, preview,
    get doorPos() { const [x, z] = toW(info.door.x, info.door.z); return { x, z }; },
    // 별장 앞에서 깨어날 자리와 바라볼 방향 (집을 본다)
    get wake() { const [x, z] = toW(info.door.x, info.door.z + 1.2); return { x, z, yaw: -DIR * Math.PI / 2 }; },
    center: { x: HOUSE.x, z: HOUSE.z },
  };
}
export const onVillaIsle = (x, z) => { const I = islandById(VILLA_ISLE); return Math.hypot(x - I.x, z - I.z) < I.r + 10 && !inRect(x, z, I.dock, 3); };
