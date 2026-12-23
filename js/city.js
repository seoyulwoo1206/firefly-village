// 반딧불 시: 도로, 건물, 소품, 던전 입구, 길 찾기 그래프
import * as THREE from '../vendor/three.mjs';
import { box, mat, makeTree, makeRock, makeBush, makeLabel } from './models.js';
import { mergeStatic } from './merge.js';
import { tmat, tone } from './textures.js';
import { heightAt, BLOCKS, PLAZA_R, CURB, POND, LOT, PIER, GATES, TRAILS, distSeg } from './world.js?v=5.28';

const YAW = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
const rot = (yaw, lx, lz) => [lx * Math.cos(yaw) + lz * Math.sin(yaw), -lx * Math.sin(yaw) + lz * Math.cos(yaw)];

// ================= 건물 목록 =================
// about: 그곳에서 하는 일 한마디. 주민의 길 안내(js/guide.js)에 그대로 들어간다 (파는 물건·여는 시각·기술은 데이터에서 따로 읽는다)
export const BUILDINGS = [
  { id: 'cityhall', name: '시청', about: '주민 등록·칭호 승급', emoji: '🏛️', x: 0, z: -16, w: 15, d: 10, h: 6.6, face: 'S', wall: '#f6ecd4', trim: '#c9a85a', roof: { t: 'dome', c: '#2fa39a' }, open: [9, 18], keeper: 'momo', floors: 2, civic: true, mat: 'stone', arch: true },
  { id: 'bank', name: '도토리 은행', about: '저금', emoji: '🏦', x: -15.5, z: -9.25, w: 9, d: 7.5, h: 5.6, face: 'S', wall: '#e4ecf2', trim: '#3d5a80', roof: { t: 'flat', c: '#3d5a80' }, prop: 'coin', open: [9, 17], keeper: 'daram', floors: 2, civic: true, mat: 'stone' },
  { id: 'guild', name: '모험가 길드', about: '날마다 바뀌는 의뢰', emoji: '⚔️', x: 15.5, z: -9.25, w: 9, d: 7.5, h: 5.6, face: 'S', wall: '#9a4a3a', trim: '#f2d9a8', roof: { t: 'gable', c: '#2f3a5a' }, prop: 'swords', open: [8, 22], keeper: 'byeol', floors: 2, awning: '#2f3a5a', mat: 'brick', upper: '#f3e6c8' },
  { id: 'library', name: '부엉이 도서관', about: '지혜 공부', emoji: '📚', x: -15, z: -18, w: 11, d: 7, h: 6, face: 'N', wall: '#d9b382', trim: '#6b3aa0', roof: { t: 'gable', c: '#6b3aa0', dir: 'x' }, prop: 'book', open: [9, 21], keeper: 'bueong', floors: 2, mat: 'brick', plain: true },
  { id: 'post', name: '반딧불 우체국', about: '소포 배달 알바', emoji: '📮', x: 15, z: -18, w: 11, d: 7, h: 5, face: 'N', wall: '#f7f3e8', trim: '#d6423a', roof: { t: 'flat', c: '#d6423a' }, prop: 'letter', open: [8, 18], keeper: 'kkang', awning: '#d6423a', mat: 'brick' },
  { id: 'gym', name: '튼튼 체육관', about: '힘·체력 운동', emoji: '💪', x: -36, z: -9.25, w: 13, d: 7.5, h: 6, face: 'S', wall: '#ff7a2f', trim: '#2a2a33', roof: { t: 'flat', c: '#2a2a33' }, prop: 'dumbbell', open: [6, 22], keeper: 'teun', floors: 2, mat: 'stucco', plain: true },
  { id: 'dojo', name: '검바람 도장', about: '민첩 수련·훈련장', emoji: '🥋', x: -36, z: -17.75, w: 13, d: 7.5, h: 4.6, face: 'N', wall: '#f7f1e0', trim: '#8a2a22', roof: { t: 'pagoda', c: '#27485c' }, open: [8, 20], keeper: 'baram', floors: 1, mat: 'stucco', plain: true },
  { id: 'smith', name: '쿵쿵 대장간', about: '검·도끼·갑옷', emoji: '⚒️', x: 31.5, z: -9.25, w: 8.5, d: 7.5, h: 5, face: 'S', wall: '#70707c', trim: '#33333a', roof: { t: 'gable', c: '#a3402a' }, prop: 'anvil', chimney: true, open: [9, 19], keeper: 'kung', floors: 1, mat: 'stone' },
  { id: 'tailor', name: '실과 바늘', about: '옷·모자·장신구·염색', emoji: '🧵', x: 40.5, z: -9.25, w: 8.5, d: 7.5, h: 5.6, face: 'S', wall: '#ff8fc0', trim: '#ffffff', roof: { t: 'gable', c: '#7a52cc' }, prop: 'shirt', open: [10, 19], keeper: 'silbi', floors: 2, awning: '#7a52cc', mat: 'siding' },
  { id: 'apt', name: '노을 연립', emoji: '🏢', x: 36, z: -18, w: 17, d: 7, h: 9.6, face: 'N', wall: '#f2b53a', trim: '#ffffff', roof: { t: 'flat', c: '#8a4a2a' }, floors: 3, home: true, mat: 'brick' },
  { id: 'restaurant', name: '달그락 식당', about: '식사·주방 알바', emoji: '🍜', x: -14.5, z: 10, w: 11, d: 8, h: 5.6, face: 'N', wall: '#e24a34', trim: '#fff1cf', roof: { t: 'hip', c: '#27485c' }, prop: 'bowl', chimney: true, open: [10, 22], keeper: 'bogeul', floors: 2, awning: '#fff1cf', mat: 'brick' },
  { id: 'bakery', name: '포리 빵집', about: '빵', emoji: '🥐', x: -15, z: 18, w: 9, d: 7, h: 4.8, face: 'S', wall: '#ffdc94', trim: '#a8602f', roof: { t: 'gable', c: '#c9642f' }, prop: 'bread', chimney: true, open: [7, 18], keeper: 'pori', floors: 1, awning: '#e2533f', mat: 'stucco' },
  { id: 'general', name: '토토 상회', about: '물고기·던전 재료 팔기', emoji: '🛒', x: 14.5, z: 10, w: 10, d: 8, h: 5.6, face: 'N', wall: '#2f9fd6', trim: '#ffffff', roof: { t: 'gable', c: '#f0a02f', dir: 'x' }, prop: 'cart', open: [9, 20], keeper: 'toto', floors: 2, awning: '#f0a02f', mat: 'siding' },
  { id: 'home', name: '새싹 하숙집', about: '내 방', emoji: '🏠', x: 15, z: 18, w: 9, d: 7, h: 5.6, face: 'S', wall: '#8ee09a', trim: '#ffffff', roof: { t: 'gable', c: '#2f8a5a' }, chimney: true, floors: 2, home: true, mine: true, mat: 'siding' },
  { id: 'h1', name: '주택', emoji: '🏡', x: -41, z: 9, w: 7.5, d: 7, h: 4.4, face: 'N', wall: '#ffd0b0', trim: '#ffffff', roof: { t: 'gable', c: '#d6563a' }, chimney: true, floors: 1, home: true, mat: 'siding' },
  { id: 'h2', name: '주택', emoji: '🏡', x: -31.5, z: 9, w: 7.5, d: 7, h: 4.4, face: 'N', wall: '#b9e0ff', trim: '#ffffff', roof: { t: 'hip', c: '#3a6aa8' }, floors: 1, home: true, mat: 'brick' },
  { id: 'h3', name: '주택', emoji: '🏡', x: -41, z: 18, w: 7.5, d: 7, h: 4.4, face: 'S', wall: '#e3d0ff', trim: '#ffffff', roof: { t: 'gable', c: '#7a52cc', dir: 'x' }, floors: 1, home: true, mat: 'siding' },
  { id: 'h4', name: '주택', emoji: '🏡', x: -31.5, z: 18, w: 7.5, d: 7, h: 4.4, face: 'S', wall: '#fff0a8', trim: '#ffffff', roof: { t: 'gable', c: '#3f9a5a' }, chimney: true, floors: 1, home: true, mat: 'stucco' },
  { id: 'fishshop', name: '철썩 낚시점', about: '낚싯대·물고기 비싸게 팔기', emoji: '🎣', x: 2.5, z: 44, w: 5, d: 4, h: 3.4, face: 'E', wall: '#7fd0e8', trim: '#ffffff', roof: { t: 'hip', c: '#2a6a9a' }, open: [6, 21], keeper: 'cheol', floors: 1, small: true, mat: 'siding' },
  { id: 'barn', name: '보리네 헛간', emoji: '🌾', x: -70, z: 46, w: 9, d: 7, h: 5, face: 'E', wall: '#c9402f', trim: '#ffffff', roof: { t: 'gable', c: '#5a3a2a', dir: 'x' }, floors: 1, home: true, door: '#f2e2c0', mat: 'plank' },
];

export const PLACES = {};
for (const b of BUILDINGS) {
  const yaw = YAW[b.face];
  const [dx, dz] = rot(yaw, 0, b.d / 2 + 1.5);
  const [kx, kz] = rot(yaw, Math.min(b.w / 2 - 0.9, 2.6), b.d / 2 + 1.0);
  PLACES[b.id] = { id: b.id, name: b.name, emoji: b.emoji, x: b.x + dx, z: b.z + dz, yaw, open: b.open ?? null, keeper: b.keeper ?? null, kx: b.x + kx, kz: b.z + kz, home: Boolean(b.home), bx: b.x, bz: b.z, about: b.about ?? '' };
}
// 건물이 아닌 장소 (노점, 등대)
PLACES.flower = { id: 'flower', name: '나리 꽃수레', about: '선물하기 좋은 꽃', emoji: '💐', x: -6.3, z: -6.0, yaw: 0.8, open: [8, 19], keeper: 'nari', kx: -7.8, kz: -7.6, stall: true };
PLACES.skewer = { id: 'skewer', name: '꽥꽥 꼬치', about: '밤늦게까지 하는 노점', emoji: '🍢', x: 6.3, z: -6.0, yaw: -0.8, open: [10, 23], keeper: 'kkwaek', kx: 7.8, kz: -7.6, stall: true };
PLACES.lighthouse = { id: 'lighthouse', name: '등대', emoji: '🗼', x: GATES.light.x + Math.sin(GATES.light.rot) * 4.8, z: GATES.light.z + Math.cos(GATES.light.rot) * 4.8, yaw: GATES.light.rot, open: null, keeper: null, kx: -28.5, kz: 93, home: true };

// 밖에서 머무는 자리 (주민 일과용). f: 바라보는 방향
export const SPOTS = {
  plaza_bench1: { x: 6.3, z: 6.5, f: -2.37, sit: true },
  plaza_bench2: { x: 8.9, z: -2.6, f: -1.86, sit: true },
  plaza_bench3: { x: -8.9, z: -2.6, f: 1.86, sit: true },
  plaza_s: { x: -2.5, z: 5, f: 0.5 },
  plaza_e: { x: 4.5, z: 1.5, f: -1.2 },
  plaza_n: { x: 1.5, z: -6, f: 0 },
  terrace1: { x: -5.2, z: 8.4, f: -Math.PI / 2, sit: true },
  terrace2: { x: -7.9, z: 8.4, f: Math.PI / 2, sit: true },
  terrace3: { x: -5.2, z: 12.2, f: -Math.PI / 2, sit: true },
  terrace4: { x: -7.9, z: 12.2, f: Math.PI / 2, sit: true },
  park_bench1: { x: 1.5, z: 51, f: Math.PI / 2, sit: true },
  park_bench2: { x: 31, z: 43.5, f: -1.9, sit: true },
  gazebo1: { x: -14, z: 45.5, f: 0.6 },
  gazebo2: { x: -12.2, z: 47.2, f: -2.2 },
  pond_fish1: { x: 6.4, z: 46, f: Math.PI / 2 },
  pond_fish2: { x: 17, z: 36.6, f: 0 },
  park_play: { x: -6, z: 40, f: 0 },
  farm_field: { x: -63, z: 50, f: 1.2 },
  forest_edge: { x: -62, z: 3.5, f: -1.6 },
  quarry: { x: 68, z: -3.5, f: 1.2 },
  beach1: { x: -8, z: 92, f: 0.4 },
  pier_end: { x: 20.8, z: 130.5, f: 0 },
  cave_front: { x: 1.6, z: -57, f: 0 },
  workbench: { x: 30, z: 7.6, f: Math.PI },
  lot_view: { x: 25, z: 13, f: Math.PI / 2 },
  street_w: { x: -36, z: 2.2, f: 0 },
  street_e: { x: 36, z: -2.2, f: 0 },
  light_front: { x: -28.5, z: 93, f: -2.2 },
  mine_front: { x: 79, z: -2, f: Math.PI / 2 },
};

// ================= 길 찾기 그래프 =================
const nodes = []; // [x, z]
const edges = []; // [a, b]
const nodeKey = new Map();
function node(x, z) {
  const k = `${x},${z}`;
  if (!nodeKey.has(k)) { nodeKey.set(k, nodes.length); nodes.push([x, z]); }
  return nodeKey.get(k);
}
function edge(a, b) { edges.push([a, b]); }
(function buildGraph() {
  const xs = [-48, -24, 0, 24, 48];
  const PW = node(-8, 0); const PN = node(0, -8); const PE = node(8, 0); const PS = node(0, 8);
  for (const z of [-26, 26]) for (let i = 0; i < xs.length - 1; i++) edge(node(xs[i], z), node(xs[i + 1], z));
  edge(node(-48, 0), node(-24, 0)); edge(node(-24, 0), PW); edge(PE, node(24, 0)); edge(node(24, 0), node(48, 0));
  for (const x of [-48, -24, 24, 48]) { edge(node(x, -26), node(x, 0)); edge(node(x, 0), node(x, 26)); }
  edge(PS, node(0, 26));
  edge(PW, PN); edge(PN, PE); edge(PE, PS); edge(PS, PW);
  for (const t of TRAILS) for (let i = 0; i < t.length - 1; i++) edge(node(t[i][0], t[i][1]), node(t[i + 1][0], t[i + 1][1]));
  // 공원: 곧은 길 + 연못 둘레길
  edge(node(0, 37), node(0, 47)); edge(node(0, 47), node(0, 57));
  const ring = [];
  for (let k = 0; k < 8; k++) ring.push(node(Math.round((POND.x + Math.cos(k * Math.PI / 4) * (POND.r + 4.5)) * 10) / 10, Math.round((POND.z + Math.sin(k * Math.PI / 4) * (POND.r + 4.5)) * 10) / 10));
  for (let k = 0; k < 8; k++) edge(ring[k], ring[(k + 1) % 8]);
  edge(node(0, 47), ring[4]); edge(node(0, 37), ring[5]); edge(node(0, 57), ring[3]); edge(ring[0], node(36, 54));
  edge(node(0, 37), node(-12, 44)); // 정자 가는 길
  edge(node(-60, 40), node(-64, 46));
})();
const NN = nodes.length;
const distM = Array.from({ length: NN }, () => new Float32Array(NN).fill(Infinity));
const nextM = Array.from({ length: NN }, () => new Int16Array(NN).fill(-1));
for (let i = 0; i < NN; i++) { distM[i][i] = 0; nextM[i][i] = i; }
for (const [a, b] of edges) {
  const d = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
  distM[a][b] = distM[b][a] = d; nextM[a][b] = b; nextM[b][a] = a;
}
for (let k = 0; k < NN; k++) for (let i = 0; i < NN; i++) for (let j = 0; j < NN; j++) {
  const d = distM[i][k] + distM[k][j];
  if (d < distM[i][j]) { distM[i][j] = d; nextM[i][j] = nextM[i][k]; }
}
export const ROAD_NODES = nodes;
export const PARK_LOOP = ['ring'];

function nearestEdge(x, z) {
  let best = null; let bd = Infinity;
  for (const [a, b] of edges) {
    const A = nodes[a]; const B = nodes[b];
    const vx = B[0] - A[0]; const vz = B[1] - A[1]; const L2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - A[0]) * vx + (z - A[1]) * vz) / L2));
    const px = A[0] + vx * t; const pz = A[1] + vz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < bd) { bd = d; best = { a, b, t, px, pz, d }; }
  }
  return best;
}
// (ax,az) → (bx,bz) 로 가는 길을 점 목록으로. 도로망을 따라간다.
export function findPath(ax, az, bx, bz) {
  const A = nearestEdge(ax, az); const B = nearestEdge(bx, bz);
  const pts = [];
  if (A.d > 0.6) pts.push([A.px, A.pz]);
  if (!((A.a === B.a && A.b === B.b) || (A.a === B.b && A.b === B.a))) {
    let best = Infinity; let pick = null;
    for (const s of [A.a, A.b]) for (const e of [B.a, B.b]) {
      const d = Math.hypot(A.px - nodes[s][0], A.pz - nodes[s][1]) + distM[s][e] + Math.hypot(B.px - nodes[e][0], B.pz - nodes[e][1]);
      if (d < best) { best = d; pick = [s, e]; }
    }
    if (pick && best < Infinity) {
      let c = pick[0];
      pts.push([nodes[c][0], nodes[c][1]]);
      let guard = 0;
      while (c !== pick[1] && guard++ < 80) { c = nextM[c][pick[1]]; pts.push([nodes[c][0], nodes[c][1]]); }
    }
  }
  if (B.d > 0.6) pts.push([B.px, B.pz]);
  pts.push([bx, bz]);
  return pts;
}
export function ringPoint(k) { return [POND.x + Math.cos(k * Math.PI / 4) * (POND.r + 4.5), POND.z + Math.sin(k * Math.PI / 4) * (POND.r + 4.5)]; }

// ================= 도형 도우미 =================
function cyl(rt, rb, h, color, seg = 14, opts) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, opts)); m.castShadow = true; m.receiveShadow = true; return m; }
function ball(r, color, opts, seg = 14) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat(color, opts)); m.castShadow = true; m.receiveShadow = true; return m; }
function put(parent, obj, x, y, z, ry = 0) { obj.position.set(x, y, z); if (ry) obj.rotation.y = ry; parent.add(obj); return obj; }

function signBoard(text, bg, fg, w, h) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * (h / w));
  const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, c.width - 8, c.height - 8, 22); g.fill();
  g.strokeStyle = fg; g.lineWidth = 6; g.beginPath(); g.roundRect(10, 10, c.width - 20, c.height - 20, 18); g.stroke();
  let size = Math.round(c.height * 0.56);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  do { g.font = `900 ${size}px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`; size -= 4; } while (g.measureText(text).width > c.width - 50 && size > 20);
  g.fillStyle = fg; g.fillText(text, c.width / 2, c.height / 2 + 3);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.25, roughness: 0.6 }));
  m.userData.keep = true; m.userData.sign = true;
  return m;
}

// 지붕 위 큰 간판 장식
function roofProp(kind) {
  const g = new THREE.Group();
  if (kind === 'coin') {
    const c = cyl(1.1, 1.1, 0.3, '#ffcf3f', 24, { metalness: 0.7, roughness: 0.3 }); c.rotation.x = Math.PI / 2; c.position.y = 1.3; g.add(c);
    const i = cyl(0.75, 0.75, 0.34, '#f2a93b', 24, { metalness: 0.7, roughness: 0.3 }); i.rotation.x = Math.PI / 2; i.position.y = 1.3; g.add(i);
    put(g, box(0.5, 0.3, 0.5, '#3d5a80'), 0, 0.15, 0);
  } else if (kind === 'swords') {
    for (const s of [-1, 1]) {
      const sw = new THREE.Group();
      put(sw, box(0.18, 2.2, 0.08, '#dfe6ee', { metalness: 0.8, roughness: 0.25 }), 0, 0.5, 0);
      put(sw, box(0.7, 0.14, 0.14, '#c9a227'), 0, -0.55, 0);
      put(sw, box(0.14, 0.5, 0.12, '#6b4426'), 0, -0.85, 0);
      sw.rotation.z = s * 0.7; sw.position.set(0, 1.3, s * 0.05); g.add(sw);
    }
    const sh = cyl(0.6, 0.6, 0.16, '#2f3a5a', 18); sh.rotation.x = Math.PI / 2; sh.position.set(0, 1.2, 0.12); g.add(sh);
    const st = cyl(0.25, 0.25, 0.2, '#ffd23f', 5); st.rotation.x = Math.PI / 2; st.position.set(0, 1.2, 0.16); g.add(st);
  } else if (kind === 'book') {
    for (const s of [-1, 1]) { const p = box(1.3, 0.16, 1.6, '#fff8e8'); p.position.set(s * 0.62, 0.9, 0); p.rotation.z = s * 0.25; g.add(p); const cv = box(1.4, 0.1, 1.7, '#6b3aa0'); cv.position.set(s * 0.64, 0.78, 0); cv.rotation.z = s * 0.25; g.add(cv); }
    put(g, box(0.3, 0.6, 0.3, '#5a422c'), 0, 0.3, 0);
  } else if (kind === 'letter') {
    put(g, box(2.2, 1.4, 0.2, '#ffffff'), 0, 1.1, 0);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.8, 3), mat('#d6423a')); fl.rotation.set(0, 0, Math.PI); fl.scale.z = 0.12; fl.position.set(0, 1.4, 0.12); fl.castShadow = true; g.add(fl);
    put(g, box(0.2, 0.5, 0.2, '#8a8a8a'), 0, 0.25, 0);
  } else if (kind === 'dumbbell') {
    const bar = cyl(0.12, 0.12, 2.6, '#c9c9d2', 10, { metalness: 0.8, roughness: 0.3 }); bar.rotation.z = Math.PI / 2; bar.position.y = 1.0; g.add(bar);
    for (const s of [-1, 1]) for (const [dx, r] of [[1.0, 0.7], [1.35, 0.5]]) { const w = cyl(r, r, 0.3, dx > 1.1 ? '#2a2a33' : '#ffd23f', 18); w.rotation.z = Math.PI / 2; w.position.set(s * dx, 1.0, 0); g.add(w); }
    for (const s of [-1, 1]) put(g, box(0.16, 1.0, 0.16, '#555'), s * 0.5, 0.4, 0);
  } else if (kind === 'anvil') {
    put(g, box(1.0, 0.5, 0.7, '#2f2f36', { metalness: 0.6, roughness: 0.4 }), 0, 0.25, 0);
    put(g, box(0.6, 0.5, 0.5, '#2f2f36', { metalness: 0.6, roughness: 0.4 }), 0, 0.75, 0);
    put(g, box(2.0, 0.45, 0.8, '#3a3a44', { metalness: 0.6, roughness: 0.4 }), 0.15, 1.2, 0);
    const hm = new THREE.Group(); put(hm, box(0.14, 1.4, 0.14, '#8b5a2b'), 0, 0, 0); put(hm, box(0.7, 0.4, 0.4, '#9aa0aa', { metalness: 0.7 }), 0, 0.7, 0);
    hm.position.set(-0.3, 2.0, 0); hm.rotation.z = 0.9; g.add(hm);
  } else if (kind === 'shirt') {
    put(g, box(1.3, 1.5, 0.25, '#ffffff'), 0, 1.25, 0);
    for (const s of [-1, 1]) { const sl = box(0.7, 0.5, 0.25, '#ffffff'); sl.position.set(s * 0.9, 1.75, 0); sl.rotation.z = s * -0.5; g.add(sl); }
    put(g, box(0.5, 0.2, 0.28, '#ff5a8a'), 0, 1.95, 0);
    put(g, box(0.12, 0.5, 0.12, '#8a8a8a'), 0, 0.25, 0);
  } else if (kind === 'bowl') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#fff8e8')); b.position.y = 1.5; b.castShadow = true; g.add(b);
    put(g, cyl(1.18, 1.18, 0.08, '#f2c14e', 20), 0, 1.5, 0);
    put(g, cyl(0.5, 0.6, 0.3, '#e24a34', 14), 0, 0.35, 0);
    for (const s of [-1, 1]) { const ch = cyl(0.04, 0.04, 2.2, '#5a3a22', 6); ch.position.set(0.5 + s * 0.12, 2.1, 0); ch.rotation.z = -0.5; g.add(ch); }
    put(g, ball(0.25, '#ffffff', {}, 10), -0.3, 1.65, 0.2); put(g, ball(0.2, '#3fae4a', {}, 10), 0.2, 1.62, -0.3);
  } else if (kind === 'bread') {
    const l = ball(0.8, '#d98a3a'); l.scale.set(1.9, 0.9, 1); l.position.y = 0.9; g.add(l);
    for (let i = -1; i <= 1; i++) { const s = box(0.14, 0.2, 1.0, '#f2c98a'); s.position.set(i * 0.6, 1.5, 0); s.rotation.y = 0.5; g.add(s); }
  } else if (kind === 'cart') {
    put(g, box(1.8, 0.9, 1.1, '#f0a02f'), 0, 1.0, 0);
    put(g, box(0.1, 0.9, 0.1, '#888'), -1.1, 1.5, 0);
    for (const s of [-1, 1]) { const w = cyl(0.3, 0.3, 0.14, '#2a2a33', 14); w.rotation.x = Math.PI / 2; w.position.set(s * 0.6, 0.3, 0.55); g.add(w); }
    put(g, ball(0.3, '#e63946', {}, 10), -0.3, 1.6, 0); put(g, ball(0.3, '#8ac926', {}, 10), 0.3, 1.6, 0.1);
  }
  return g;
}

// ================= 건물 짓기 =================
// 실제 건물처럼: 돌 기단, 벽돌·판자·회벽 질감, 모서리 돌, 창틀과 창턱, 덧문, 처마가 나온 지붕, 굴뚝, 현관
const mesh = (geo, material, cast = true) => { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; return m; };
const tbox = (w, h, d, material, cast = true) => mesh(new THREE.BoxGeometry(w, h, d), material, cast);
const det = (w, h, d, color, opts) => { const m = box(w, h, d, color, opts); m.castShadow = false; return m; }; // 그림자를 만들지 않는 작은 장식
const dball = (r, color, opts) => { const m = ball(r, color, opts, 8); m.castShadow = false; return m; };
function prismM(w, h, d, material) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); geo.translate(0, 0, -d / 2);
  return mesh(geo, material);
}
// 모임지붕(네 면이 기운 지붕). 면마다 각이 살아 있게 만든다.
function hipGeo(w, d, rh) {
  const rx = Math.max(0, (w - d) / 2); const rz = Math.max(0, (d - w) / 2);
  const c = [[-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, 0, d / 2], [-w / 2, 0, d / 2]];
  const top = (p) => [Math.sign(p[0]) * rx, rh, Math.sign(p[2]) * rz];
  const v = [];
  for (const [a, b] of [[3, 2], [2, 1], [1, 0], [0, 3]]) {
    const p0 = c[a]; const p1 = c[b]; const p2 = top(c[b]); const p3 = top(c[a]);
    v.push(...p0, ...p1, ...p2);
    if (Math.hypot(p2[0] - p3[0], p2[2] - p3[2]) > 0.001) v.push(...p0, ...p2, ...p3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
  return geo;
}
const halfDisc = (r, depth, material) => { const m = mesh(new THREE.CylinderGeometry(r, r, depth, 16, 1, false, Math.PI / 2, Math.PI), material, false); m.rotation.x = Math.PI / 2; return m; };

function addWindow(g, x, y, z, ry, ww, wh, o) {
  const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.y = ry; g.add(k);
  const trim = o.trim;
  for (const s of [-1, 1]) { put(k, det(0.14, wh + 0.28, 0.2, trim), s * (ww / 2 + 0.07), 0, 0.04); put(k, det(ww, 0.14, 0.2, trim), 0, s * (wh / 2 + 0.07), 0.04); }
  put(k, mesh(new THREE.BoxGeometry(ww, wh, 0.12), o.glass, false), 0, 0, 0);
  const nv = ww > 1.5 ? 2 : 1;
  for (let i = 1; i <= nv; i++) put(k, det(0.06, wh, 0.05, trim), -ww / 2 + (i * ww) / (nv + 1), 0, 0.08);
  put(k, det(ww, 0.06, 0.05, trim), 0, o.arch ? wh * 0.22 : 0, 0.08);
  put(k, det(ww + 0.5, 0.12, 0.38, o.sill ?? trim), 0, -wh / 2 - 0.2, 0.13);
  if (o.arch) {
    const r = ww / 2;
    put(k, halfDisc(r + 0.14, 0.2, mat(trim)), 0, wh / 2, 0.04);
    put(k, halfDisc(r, 0.12, o.glass), 0, wh / 2, 0.1);
    put(k, det(0.06, r, 0.05, trim), 0, wh / 2 + r / 2, 0.17);
    put(k, det(0.24, 0.32, 0.26, o.sill ?? trim), 0, wh / 2 + r + 0.1, 0.06);
  } else put(k, det(ww + 0.46, 0.2, 0.28, o.lintel ?? trim), 0, wh / 2 + 0.22, 0.08);
  if (o.shutter) for (const s of [-1, 1]) {
    put(k, det(0.42, wh + 0.14, 0.08, o.shutter), s * (ww / 2 + 0.37), 0, 0.05);
    for (const t of [-1, 0, 1]) put(k, det(0.3, 0.05, 0.1, tone(o.shutter, -0.12)), s * (ww / 2 + 0.37), t * wh * 0.28, 0.06);
  }
  if (o.flowers) {
    put(k, det(ww + 0.34, 0.26, 0.38, '#8a5a34'), 0, -wh / 2 - 0.42, 0.3);
    const cols = ['#ff5f8f', '#ffd23f', '#ffffff', '#ff8f2f', '#c08cff'];
    for (let i = 0; i < 5; i++) { put(k, dball(0.14, cols[(i + o.flowers) % 5]), -ww / 2 + 0.1 + (i * (ww - 0.2)) / 4, -wh / 2 - 0.2, 0.36); put(k, dball(0.16, '#3f9a3a'), -ww / 2 + 0.25 + (i * (ww - 0.5)) / 4, -wh / 2 - 0.28, 0.26); }
  }
}
// 가게 진열창: 아래 턱, 큰 유리, 세로 살
function addDisplay(g, x0, x1, fz, o) {
  const len = x1 - x0; const cx = (x0 + x1) / 2;
  put(g, det(len, 0.5, 0.2, o.accent), cx, 0.72, fz + 0.06);
  put(g, det(len - 0.3, 0.3, 0.04, tone(o.accent, 0.1)), cx, 0.72, fz + 0.17);
  put(g, det(len + 0.14, 0.1, 0.34, o.trim), cx, 1.0, fz + 0.1);
  put(g, mesh(new THREE.BoxGeometry(len - 0.16, 1.62, 0.12), o.glass, false), cx, 1.85, fz);
  put(g, det(len, 0.14, 0.22, o.trim), cx, 2.72, fz + 0.05);
  for (const s of [-1, 1]) put(g, det(0.14, 1.76, 0.22, o.trim), cx + s * (len / 2 - 0.07), 1.86, fz + 0.05);
  const n = Math.max(1, Math.round(len / 1.2));
  for (let i = 1; i < n; i++) put(g, det(0.08, 1.62, 0.08, o.trim), x0 + (i * len) / n, 1.85, fz + 0.09);
  put(g, det(len - 0.16, 0.07, 0.08, o.trim), cx, 2.32, fz + 0.09);
}
function addDoor(g, fz, dw, def, o) {
  const trim = o.trim; const dc = def.door ?? (def.civic ? '#4a3524' : o.door);
  for (const s of [-1, 1]) put(g, det(0.2, 2.92, 0.26, trim), s * (dw / 2 + 0.1), 1.46, fz + 0.05);
  put(g, det(dw + 0.4, 0.2, 0.3, trim), 0, 2.84, fz + 0.06);
  put(g, det(dw, 0.08, 0.2, trim), 0, 2.45, fz + 0.04);
  put(g, mesh(new THREE.BoxGeometry(dw, 0.3, 0.1), o.glass, false), 0, 2.62, fz);
  const n = def.civic || dw > 1.9 ? 2 : 1; const lw = dw / n;
  for (let i = 0; i < n; i++) {
    const x = -dw / 2 + (i + 0.5) * lw;
    put(g, det(lw - 0.03, 2.4, 0.14, dc), x, 1.2, fz);
    put(g, det(lw - 0.32, 0.72, 0.04, tone(dc, 0.09)), x, 0.62, fz + 0.075);
    if (o.shop) put(g, mesh(new THREE.BoxGeometry(lw - 0.32, 0.95, 0.05), o.glass, false), x, 1.65, fz + 0.075);
    else { put(g, det(lw - 0.32, 0.95, 0.04, tone(dc, 0.09)), x, 1.65, fz + 0.075); if (def.id === 'barn') for (const r of [-1, 1]) { const br = det(0.1, 2.2, 0.05, trim); br.rotation.z = r * Math.atan2(lw - 0.2, 2.3); put(g, br, x, 1.2, fz + 0.1); } }
    const hx = n === 2 ? x + (i === 0 ? 1 : -1) * (lw / 2 - 0.16) : x + lw / 2 - 0.2;
    put(g, dball(0.07, '#ffd23f', { metalness: 0.7, roughness: 0.3 }), hx, 1.15, fz + 0.13);
  }
  // 문 옆 등
  if (!o.noLantern) for (const s of [-1, 1]) {
    const lx = s * (dw / 2 + 0.56);
    put(g, det(0.07, 0.07, 0.24, '#2c2c36'), lx, 2.36, fz + 0.12);
    put(g, det(0.24, 0.05, 0.24, '#2c2c36'), lx, 2.3, fz + 0.24);
    put(g, mesh(new THREE.SphereGeometry(0.11, 10, 8), o.bulb, false), lx, 2.17, fz + 0.24);
    put(g, det(0.18, 0.05, 0.18, '#2c2c36'), lx, 2.04, fz + 0.24);
  }
}
// 박공지붕. 폭(pw) 방향이 세모로 보이고 길이(pl) 방향으로 용마루가 놓인다.
function gableRoof(pw, pl, h, roofM, wallM, trim, win, { vent = true, e = 0.62, over = 0.5 } = {}) {
  const g = new THREE.Group();
  const rh = Math.max(1.6, pw * 0.32); const a = pw / 2; const th = Math.atan2(rh, a);
  const gw = prismM(pw, rh, pl, wallM); gw.position.y = h; g.add(gw);
  const L = Math.hypot(a, rh) + e; const t = 0.2; const len = pl + over * 2;
  for (const s of [-1, 1]) {
    const cx = s * (L / 2) * Math.cos(th); const cy = h + rh - (L / 2) * Math.sin(th);
    const nx = s * Math.sin(th); const ny = Math.cos(th);
    const slab = tbox(L, t, len, roofM); slab.position.set(cx + nx * (t / 2 - 0.02), cy + ny * (t / 2 - 0.02), 0); slab.rotation.z = -s * th; g.add(slab);
    for (const z of [-1, 1]) { const bb = det(L, 0.26, 0.1, trim); bb.position.set(cx - nx * 0.12, cy - ny * 0.12, z * (len / 2 - 0.05)); bb.rotation.z = -s * th; g.add(bb); }
    put(g, det(0.12, 0.26, len, trim), s * L * Math.cos(th), h + rh - L * Math.sin(th) + 0.02, 0);
  }
  const cap = det(0.3, 0.3, len + 0.06, roofM.userData.capColor ?? '#444'); cap.rotation.z = Math.PI / 4; cap.position.y = h + rh + t * 0.62; g.add(cap);
  if (vent) for (const z of [-1, 1]) {
    const fr = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 16), mat(trim), false); fr.rotation.x = Math.PI / 2; put(g, fr, 0, h + rh * 0.4, z * (pl / 2 + 0.01));
    const gl = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.18, 16), win.b, false); gl.rotation.x = Math.PI / 2; put(g, gl, 0, h + rh * 0.4, z * (pl / 2 + 0.01));
    put(g, det(0.68, 0.05, 0.2, trim), 0, h + rh * 0.4, z * (pl / 2 + 0.01)); put(g, det(0.05, 0.68, 0.2, trim), 0, h + rh * 0.4, z * (pl / 2 + 0.01));
  }
  return { g, rh };
}

function makeBuilding(def, win, bulb) {
  const g = new THREE.Group();
  const { w, d, h } = def; const fz = d / 2;
  const trim = def.trim ?? '#ffffff';
  const kind = def.mat ?? 'stucco';
  const R = def.roof;
  const wallM = tmat(def.wall, kind);
  const gableM = def.upper ? tmat(def.upper, 'stucco') : wallM;
  const stoneM = tmat('#8f897e', 'stone');
  const roofM = tmat(R.c, 'shingle'); roofM.userData.capColor = tone(R.c, -0.12);
  const accent = def.awning ?? R.c;
  const floors = def.floors ?? 1; const fh = h / floors;
  const shop = Boolean(def.open) && !def.civic;
  const hasSign = Boolean(def.open || def.mine || def.id === 'apt' || def.id === 'barn');
  const plain = Boolean(def.plain);
  const o = { trim, glass: win.a, bulb, accent, shop, noLantern: Boolean(def.home && !hasSign), door: kind === 'siding' || kind === 'plank' ? tone(R.c, -0.08) : '#6b4426' };

  // ---- 기단과 벽 ----
  put(g, tbox(w + 0.36, 0.56, d + 0.36, stoneM), 0, 0.28, 0);
  put(g, det(w + 0.46, 0.1, d + 0.46, '#a39c8f'), 0, 0.58, 0);
  if (def.upper) { // 1층은 벽돌, 2층은 회벽에 나무 뼈대 (살짝 튀어나온다)
    put(g, tbox(w, fh, d, wallM), 0, fh / 2, 0);
    put(g, tbox(w + 0.24, h - fh, d + 0.24, tmat(def.upper, 'stucco')), 0, fh + (h - fh) / 2, 0);
    const tc = def.timber ?? '#4a3222'; const uh = h - fh; const uw = w + 0.24; const ud = d + 0.24;
    for (const y of [fh + 0.14, h - 0.14]) { for (const s of [-1, 1]) { put(g, det(uw + 0.1, 0.28, 0.1, tc), 0, y, s * (ud / 2)); put(g, det(0.1, 0.28, ud + 0.1, tc), s * (uw / 2), y, 0); } }
    const posts = (n, span, place) => { for (let i = 0; i <= n; i++) { const u = -span / 2 + (i * span) / n; const [x, z, ry] = place(u); put(g, det(0.24, uh, 0.1, tc), x, fh + uh / 2, z, ry); if (i < n) { const [bx, bz] = place(u + span / n / 2); put(g, det(span / n, 0.16, 0.09, tc), bx, fh + 0.62, bz, ry); put(g, det(0.16, 0.5, 0.09, tc), bx, fh + 0.36, bz, ry); } } };
    const nF = Math.max(2, Math.floor((w - 1) / 2.4)); const nS = Math.max(1, Math.floor((d - 1) / 2.6));
    posts(nF, uw - 0.2, (u) => [u, ud / 2, 0]); posts(nF, uw - 0.2, (u) => [u, -ud / 2, Math.PI]);
    posts(nS, ud - 0.2, (u) => [uw / 2, u, Math.PI / 2]); posts(nS, ud - 0.2, (u) => [-uw / 2, u, -Math.PI / 2]);
  } else {
    put(g, tbox(w, h, d, wallM), 0, h / 2, 0);
    for (let f = 1; f < floors; f++) put(g, det(w + 0.2, 0.24, d + 0.2, trim), 0, f * fh, 0);
    if (kind === 'brick' || kind === 'stone') { // 모서리 돌
      const qc = kind === 'stone' ? tone(def.wall, -0.1) : trim;
      for (const s of [-1, 1]) for (const t of [-1, 1]) for (let k = 0; 0.86 + k * 0.5 < h - 0.5; k++) {
        const lx = k % 2 ? 0.66 : 0.42; const lz = k % 2 ? 0.42 : 0.66;
        put(g, det(lx, 0.38, lz, qc), s * (w / 2 - lx / 2 + 0.06), 0.86 + k * 0.5, t * (fz - lz / 2 + 0.06));
      }
    } else for (const s of [-1, 1]) for (const t of [-1, 1]) put(g, det(0.32, h, 0.32, trim), s * (w / 2 - 0.06), h / 2, t * (fz - 0.06));
  }
  // 처마 돌림띠
  const flatTop = R.t === 'flat' || R.t === 'dome';
  put(g, det(w + (def.upper ? 0.54 : 0.3), 0.3, d + (def.upper ? 0.54 : 0.3), flatTop ? R.c : trim), 0, h - 0.15, 0);
  if (kind === 'brick' || kind === 'stone' || def.civic) {
    put(g, det(w + 0.5, 0.12, d + 0.5, flatTop ? tone(R.c, 0.08) : trim), 0, h + 0.03, 0);
    for (let x = -w / 2 + 0.3; x <= w / 2 - 0.2; x += 0.5) for (const s of [-1, 1]) put(g, det(0.2, 0.16, 0.14, trim), x, h - 0.4, s * (fz + 0.1));
    for (let z = -fz + 0.3; z <= fz - 0.2; z += 0.5) for (const s of [-1, 1]) put(g, det(0.14, 0.16, 0.2, trim), s * (w / 2 + 0.1), h - 0.4, z);
  }

  // ---- 문 ----
  const dw = def.civic ? 2.2 : def.small ? 1.2 : def.id === 'barn' ? 2.4 : 1.5;
  addDoor(g, fz, dw, def, o);
  put(g, tbox(dw + 1.5, 0.16, 1.15, stoneM, false), 0, 0.08, fz + 0.57);
  if (def.civic) { // 기둥이 선 현관
    const ch = Math.min(h - 0.5, 4.6); const xs = [-(dw / 2 + 2.8), -(dw / 2 + 1.0), dw / 2 + 1.0, dw / 2 + 2.8]; const W = xs[3] * 2 + 1.2;
    put(g, tbox(W + 0.5, 0.16, 1.7, stoneM, false), 0, 0.08, fz + 0.85);
    for (const x of xs) {
      put(g, box(0.82, 0.2, 0.82, '#e9e2d0'), x, 0.26, fz + 0.8);
      put(g, cyl(0.27, 0.33, ch - 0.6, '#fffaf0', 14), x, 0.36 + (ch - 0.6) / 2, fz + 0.8);
      put(g, box(0.78, 0.24, 0.78, '#e9e2d0'), x, ch - 0.12, fz + 0.8);
    }
    put(g, box(W, 0.5, 1.5, trim), 0, ch + 0.25, fz + 0.68);
    put(g, det(W + 0.2, 0.12, 1.66, '#fffaf0'), 0, ch + 0.56, fz + 0.7);
    if (def.id === 'cityhall') {
      const ped = prismM(W, 1.35, 1.44, tmat(def.wall, kind)); put(g, ped, 0, ch + 0.62, fz + 0.7);
      const th = Math.atan2(1.35, W / 2); const L = Math.hypot(W / 2, 1.35) + 0.3;
      for (const s of [-1, 1]) { const rk = det(L, 0.16, 1.66, trim); rk.rotation.z = -s * th; put(g, rk, s * (L / 2 - 0.1) * Math.cos(th), ch + 0.62 + 1.35 - (L / 2 - 0.1) * Math.sin(th) + 0.06, fz + 0.7); }
      const em = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 18), mat('#ffd23f', { metalness: 0.6, roughness: 0.35 }), false); em.rotation.x = Math.PI / 2; put(g, em, 0, ch + 1.12, fz + 1.44);
    }
  } else if (def.home && !hasSign) { // 주택 현관 지붕
    for (const s of [-1, 1]) { put(g, box(0.16, 2.72, 0.16, trim), s * (dw / 2 + 0.5), 1.36, fz + 1.0); put(g, det(0.3, 0.12, 0.3, trim), s * (dw / 2 + 0.5), 0.22, fz + 1.0); }
    put(g, det(dw + 1.3, 0.16, 1.2, trim), 0, 2.78, fz + 0.56);
    put(g, mesh(new THREE.SphereGeometry(0.13, 10, 8), bulb, false), 0, 2.58, fz + 0.7); put(g, det(0.04, 0.2, 0.04, '#2c2c36'), 0, 2.74, fz + 0.7);
    const pr = gableRoof(dw + 1.2, 1.25, 2.86, roofM, wallM, trim, win, { vent: false, e: 0.4, over: 0.12 }); pr.g.scale.y = 0.55; pr.g.position.set(0, 2.86 * 0.45, fz + 0.6); g.add(pr.g);
  } else if (def.home && def.id !== 'barn') { // 문 위 작은 차양
    put(g, det(dw + 1.2, 0.1, 1.0, accent), 0, 2.98, fz + 0.5).rotation.x = 0.12;
    for (const s of [-1, 1]) { const br = det(0.08, 0.08, 0.8, trim); br.rotation.x = -0.7; put(g, br, s * (dw / 2 + 0.3), 2.72, fz + 0.3); }
  }

  // ---- 창문 ----
  const homey = def.home && floors <= 2 && def.id !== 'barn';
  let wi = 0;
  const glassOf = () => (wi++ % 3 === 1 ? win.b : win.a);
  for (let f = 0; f < floors; f++) {
    const upperF = f > 0;
    const arch = Boolean(def.arch && upperF && fh >= 3);
    const wh = arch ? 0.8 : upperF ? 1.25 : 1.35; const ww = arch ? 0.95 : 1.05;
    const y = arch ? Math.min(f * fh + fh * 0.6, (f + 1) * fh - 1.75) : f * fh + (upperF ? fh * 0.6 : Math.min(fh * 0.56, 1.95));
    const nF = Math.max(2, Math.floor((w - 1) / 2.4)); const nS = Math.max(1, Math.floor((d - 1) / 2.6));
    const fx = upperF && def.upper ? 0.12 : 0;
    const opt = (front) => ({ trim, glass: glassOf(), arch, sill: kind === 'brick' ? '#e9e2d0' : undefined, lintel: kind === 'brick' && !def.arch ? '#e9e2d0' : undefined, shutter: homey ? accent : undefined, flowers: front && homey && !upperF ? 1 + wi : 0 });
    const us = []; for (let i = 0; i < nF; i++) us.push(-(w - 1) / 2 + (i + 0.5) * ((w - 1) / nF));
    if (f === 0 && shop && !plain) {
      const x0 = dw / 2 + 0.95; const x1 = w / 2 - 0.85;
      if (x1 - x0 > 1.0) for (const s of [-1, 1]) addDisplay(g, s > 0 ? x0 : -x1, s > 0 ? x1 : -x0, fz, { ...o, glass: glassOf() });
    } else {
      let fr = f === 0 ? us.filter((u) => Math.abs(u) >= dw / 2 + (homey ? 1.35 : 0.9)) : us;
      if (f === 0 && homey && !fr.length) fr = [-(w / 2 - 1.5), w / 2 - 1.5];
      for (const u of fr) addWindow(g, u, y, fz + fx, 0, ww, wh, opt(true));
    }
    for (const u of us) addWindow(g, u, y, -fz - fx, Math.PI, ww, wh, opt(false));
    for (let i = 0; i < nS; i++) { const u = -(d - 1) / 2 + (i + 0.5) * ((d - 1) / nS); addWindow(g, w / 2 + fx, y, u, Math.PI / 2, ww, wh, opt(false)); }
    for (let i = 0; i < nS; i++) { const u = -(d - 1) / 2 + (i + 0.5) * ((d - 1) / nS); addWindow(g, -w / 2 - fx, y, u, -Math.PI / 2, ww, wh, opt(false)); }
    // 발코니 (연립)
    if (def.id === 'apt' && upperF) for (const s of [-1, 1]) {
      const sp = (w - 1) / nF; const bx = s * sp * 2; const by = f * fh + 0.5; const bl = sp * 2 - 0.3;
      put(g, box(bl, 0.14, 1.0, '#e9e2d0'), bx, by, fz + 0.5);
      put(g, det(bl, 0.07, 0.07, '#2c2c36'), bx, by + 0.95, fz + 0.96);
      for (const t of [-1, 1]) put(g, det(0.07, 0.07, 0.95, '#2c2c36'), bx + t * (bl / 2 - 0.04), by + 0.95, fz + 0.5);
      for (let x = -bl / 2 + 0.04; x <= bl / 2; x += 0.33) put(g, det(0.05, 0.9, 0.05, '#2c2c36'), bx + x, by + 0.5, fz + 0.96);
    }
  }
  // 차양
  if (def.awning) {
    const aw = Math.min(w - 1, 6.5); const n = Math.round(aw / 0.65);
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? '#ffffff' : def.awning; const x = -aw / 2 + (i + 0.5) * (aw / n);
      const s = box(aw / n, 0.08, 1.5, c); s.position.set(x, 2.98, fz + 0.7); s.rotation.x = 0.28; g.add(s);
      put(g, det(aw / n, 0.24, 0.05, c), x, 2.98 - Math.sin(0.28) * 0.75 - 0.1, fz + 0.7 + Math.cos(0.28) * 0.75);
    }
    for (const s of [-1, 1]) { const rod = det(0.05, 0.05, 1.5, '#2c2c36'); rod.rotation.x = -0.5; put(g, rod, s * (aw / 2 - 0.05), 2.5, fz + 0.66); }
  }

  // ---- 지붕 ----
  let top = h; let gslope = 0;
  if (R.t === 'gable') {
    const alongX = R.dir === 'x';
    const gr = gableRoof(alongX ? d : w, alongX ? w : d, h, roofM, gableM, trim, win);
    if (alongX) gr.g.rotation.y = Math.PI / 2;
    g.add(gr.g); top = h + gr.rh; gslope = gr.rh / (d / 2);
    if (alongX && def.id !== 'barn') { // 지붕창
      const slope = gslope;
      for (const x of w >= 10 ? [-w / 4, w / 4] : [0]) {
        put(g, tbox(1.4, 1.2, 1.9, wallM), x, h + 0.55 * slope + 0.55, fz - 0.55 - 0.95);
        addWindow(g, x, h + 0.55 * slope + 0.6, fz - 0.55, 0, 0.8, 0.75, { trim, glass: win.b });
        const dr = gableRoof(1.5, 2.0, 0, roofM, wallM, trim, win, { vent: false, e: 0.32, over: 0.16 }); dr.g.scale.set(1, 0.42, 1); dr.g.position.set(x, h + 0.55 * slope + 1.15, fz - 0.55 - 0.9); g.add(dr.g);
      }
    }
  } else if (R.t === 'hip') {
    const rh = Math.max(1.8, Math.min(w, d) * 0.34);
    put(g, det(w + 1.0, 0.16, d + 1.0, trim), 0, h + 0.08, 0);
    put(g, mesh(hipGeo(w + 1.16, d + 1.16, rh), roofM), 0, h + 0.16, 0);
    const rl = Math.abs(w - d);
    if (rl > 0.4) { const cap = det(w > d ? rl + 0.3 : 0.26, 0.2, w > d ? 0.26 : rl + 0.3, roofM.userData.capColor); put(g, cap, 0, h + 0.16 + rh, 0); }
    else put(g, dball(0.22, '#ffd23f', { metalness: 0.6, roughness: 0.35 }), 0, h + 0.2 + rh, 0);
    top = h + rh;
  } else if (R.t === 'pagoda') {
    const dark = tone(R.c, -0.1);
    put(g, det(w + 2.5, 0.14, d + 2.5, dark), 0, h + 0.07, 0);
    put(g, mesh(hipGeo(w + 2.7, d + 2.7, 1.35), roofM), 0, h + 0.14, 0);
    put(g, tbox(w * 0.55, 1.3, d * 0.55, wallM), 0, h + 1.5, 0);
    put(g, det(w * 0.55 + 2.3, 0.12, d * 0.55 + 2.3, dark), 0, h + 2.2, 0);
    put(g, mesh(hipGeo(w * 0.55 + 2.5, d * 0.55 + 2.5, 1.55), roofM), 0, h + 2.26, 0);
    put(g, det(w * 0.55 - d * 0.55 + 0.6, 0.24, 0.3, dark), 0, h + 3.86, 0);
    for (const s of [-1, 1]) put(g, dball(0.2, '#ffd23f', { metalness: 0.7, roughness: 0.3 }), s * ((w * 0.55 - d * 0.55) / 2 + 0.3), h + 4.02, 0);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const tip = mesh(new THREE.ConeGeometry(0.16, 0.6, 6), mat('#ffd23f', { metalness: 0.6, roughness: 0.35 }), false); tip.rotation.z = -s * 0.9; put(g, tip, s * (w / 2 + 1.35), h + 0.32, t * (d / 2 + 1.35)); }
    for (const s of [-1, 1]) { put(g, cyl(0.2, 0.24, h, '#8a2a22', 10), s * (w / 2 + 0.7), h / 2, fz + 0.9); put(g, det(0.6, 0.16, 0.6, '#5a4a40'), s * (w / 2 + 0.7), 0.1, fz + 0.9); }
    { const nB = Math.max(2, Math.floor((w - 1) / 2.4)); for (const s of [-1, 1]) for (let i = 0; i <= nB; i++) put(g, det(0.2, h - 0.6, 0.1, '#5a3a2a'), -(w - 1) / 2 + (i * (w - 1)) / nB, h / 2 + 0.3, s * (fz + 0.03)); }
    top = h + 3.6;
  } else {
    // 평지붕: 난간벽과 옥상 설비
    for (const s of [-1, 1]) {
      put(g, tbox(w + 0.1, 0.62, 0.3, wallM), 0, h + 0.4, s * (d / 2 - 0.1)); put(g, tbox(0.3, 0.62, d + 0.1, wallM), s * (w / 2 - 0.1), h + 0.4, 0);
      put(g, det(w + 0.3, 0.12, 0.46, R.c), 0, h + 0.77, s * (d / 2 - 0.1)); put(g, det(0.46, 0.12, d + 0.3, R.c), s * (w / 2 - 0.1), h + 0.77, 0);
    }
    put(g, tbox(w - 0.3, 0.1, d - 0.3, tmat('#7d7a80', 'asphalt'), false), 0, h + 0.14, 0);
    if (R.t === 'dome') {
      const r = Math.min(w, d) * 0.3;
      put(g, cyl(r + 0.4, r + 0.5, 0.9, trim, 24), 0, h + 0.55, 0);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(g, det(0.34, 0.5, 0.12, '#fffaf0'), Math.sin(a) * (r + 0.46), h + 0.55, Math.cos(a) * (r + 0.46), a); }
      const dome = mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(R.c, { metalness: 0.35, roughness: 0.38 })); dome.position.y = h + 1.0; g.add(dome);
      for (let i = 0; i < 8; i++) { const rib = mesh(new THREE.TorusGeometry(r + 0.02, 0.05, 6, 16, Math.PI), mat(tone(R.c, 0.1), { metalness: 0.35, roughness: 0.4 }), false); rib.rotation.y = (i / 8) * Math.PI; put(g, rib, 0, h + 1.0, 0); }
      put(g, cyl(0.42, 0.5, 0.5, '#fffaf0', 12), 0, h + 1.0 + r + 0.15, 0);
      put(g, dball(0.3, '#ffd23f', { metalness: 0.7, roughness: 0.3 }), 0, h + 1.0 + r + 0.6, 0);
      put(g, cyl(0.06, 0.06, 1.5, '#c9a85a', 6), 0, h + 1.0 + r + 1.3, 0);
      put(g, det(1.0, 0.6, 0.05, '#ffd23f'), 0.55, h + 1.0 + r + 1.7, 0);
      top = h + 1.0 + r;
    } else {
      const ax = -w / 2 + 1.7; const az = -d / 2 + 1.5;
      put(g, box(1.3, 0.8, 1.0, '#c9c9d2'), ax, h + 0.65, az); put(g, det(1.4, 0.06, 1.1, '#9a9aa6'), ax, h + 1.08, az);
      const fan = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 14), mat('#55555f'), false); put(g, fan, ax, h + 1.14, az);
      for (const s of [-1, 1]) put(g, det(0.1, 0.25, 1.0, '#66666f'), ax + s * 0.5, h + 0.25, az);
      const tx = w / 2 - 1.7; const tz = -d / 2 + 1.6;
      put(g, cyl(0.7, 0.7, 1.3, '#9a6a44', 14), tx, h + 1.55, tz); put(g, mesh(new THREE.ConeGeometry(0.82, 0.5, 14), mat('#5a4a40')), tx, h + 2.45, tz);
      for (const yy of [1.2, 1.9]) put(g, mesh(new THREE.TorusGeometry(0.71, 0.03, 6, 18), mat('#3a3a44'), false), tx, h + yy, tz).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) for (const t of [-1, 1]) put(g, det(0.1, 0.8, 0.1, '#3a3a44'), tx + s * 0.45, h + 0.55, tz + t * 0.45);
      if (floors >= 3) { // 옥상 계단실
        put(g, tbox(2.4, 2.1, 2.6, wallM), 0, h + 1.2, -d / 2 + 1.8); put(g, det(2.7, 0.14, 2.9, R.c), 0, h + 2.3, -d / 2 + 1.8);
        put(g, det(0.9, 1.7, 0.08, '#6b4426'), 0, h + 1.05, -d / 2 + 3.12);
      }
      put(g, cyl(0.03, 0.03, 2.2, '#3a3a44', 5), w / 2 - 0.8, h + 1.8, d / 2 - 0.9);
      top = h + 0.8;
    }
  }
  if (def.chimney) {
    const cx = w / 2 - 1.4; const cz = -d / 4; const cm = tmat('#9a5a4a', 'brick');
    put(g, tbox(0.86, 3.1, 0.86, cm), cx, h + 0.95, cz);
    put(g, box(1.08, 0.2, 1.08, '#b8b0a2'), cx, h + 2.55, cz);
    put(g, det(0.96, 0.12, 0.96, '#8f897e'), cx, h + 2.36, cz);
    for (const s of [-1, 1]) put(g, cyl(0.13, 0.16, 0.36, '#b5633c', 10), cx + s * 0.2, h + 2.82, cz);
    g.userData.smoke = [cx, h + 3.0, cz];
  }
  if (def.prop) {
    const pr = roofProp(def.prop); pr.scale.setScalar(def.small ? 0.7 : 1);
    const y = R.t === 'gable' && R.dir !== 'x' ? top + 0.05 : R.t === 'gable' ? h + 1.2 * gslope + 0.05 : R.t === 'hip' ? top + 0.1 : h + 0.8;
    const z = R.t === 'gable' && R.dir !== 'x' ? fz - 0.4 : R.t === 'gable' ? fz - 1.2 : R.t === 'hip' ? 0 : fz - 1.1;
    put(g, pr, 0, y, z);
  }
  // 간판
  if (hasSign) {
    const sw = Math.min(w - 1.6, 6.4); const sh = Math.min(0.95, sw * 0.22);
    const sg = signBoard(`${def.emoji} ${def.name}`, def.signBg ?? '#2a2233', '#fff6d6', sw, sh);
    const sy = def.small ? h + 0.55 : Math.min(h - 0.6, 3.5);
    const sz = def.small ? fz + 0.45 : fz;
    put(g, det(sw + 0.25, sh + 0.25, 0.14, trim), 0, sy, sz + 0.07);
    put(g, sg, 0, sy, sz + 0.16);
  }
  return g;
}

// ================= 소품 =================
function lamp(root, x, z, ry, st) {
  const g = new THREE.Group();
  put(g, cyl(0.16, 0.2, 0.4, '#2c2c36', 8), 0, 0.2, 0);
  put(g, cyl(0.07, 0.09, 4.2, '#2c2c36', 8), 0, 2.3, 0);
  put(g, box(0.9, 0.08, 0.08, '#2c2c36'), 0.4, 4.3, 0);
  put(g, cyl(0.28, 0.16, 0.22, '#2c2c36', 10), 0.8, 4.22, 0);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), st.bulb); bulb.position.set(0.8, 4.02, 0); g.add(bulb);
  const y = heightAt(x, z);
  put(root, g, x, y, z, ry);
  const [ox, oz] = rot(ry, 0.8, 0);
  st.pools.push([x + ox, y + 0.05, z + oz]);
  st.colliders.push({ x, z, r: 0.25 });
}
function bench(root, x, z, ry, st) {
  const g = new THREE.Group();
  put(g, box(2.2, 0.14, 0.7, '#b9773f'), 0, 0.5, 0);
  put(g, box(2.2, 0.55, 0.12, '#b9773f'), 0, 0.95, -0.3);
  for (const s of [-1, 1]) put(g, box(0.14, 0.5, 0.6, '#2c2c36'), s * 0.9, 0.25, 0);
  put(root, g, x, heightAt(x, z), z, ry);
  if (st) st.colliders.push({ x, z, r: 0.8, soft: true });
}
function planter(root, x, z, rng, st) {
  const g = new THREE.Group();
  put(g, box(1.3, 0.6, 1.3, '#c9b48a'), 0, 0.3, 0);
  const b = makeBush(rng); b.position.y = 0.45; b.scale.setScalar(1.1); g.add(b);
  put(root, g, x, heightAt(x, z), z);
  st.colliders.push({ x, z, r: 0.75 });
}
// 거리 나무: 숲 나무와 똑같이 벨 수 있도록 main.js가 심는다 (여기서는 자리만 모은다)
function cityTree(root, x, z, rng, st, kind = null, s = 1) {
  st.trees.push({ x, z, y: heightAt(x, z) - 0.05, kind, s, rot: rng() * 6, seed: 1 + Math.floor(rng() * 2147483000), r: 0.5 });
}
function stall(root, x, z, ry, color, goods, st) {
  const g = new THREE.Group();
  put(g, box(3.0, 1.0, 1.2, '#b9773f'), 0, 0.5, 0);
  put(g, box(3.2, 0.1, 1.4, '#e9d2a8'), 0, 1.05, 0);
  for (const s of [-1, 1]) put(g, box(0.12, 2.9, 0.12, '#6b4426'), s * 1.45, 1.45, -0.5);
  for (const s of [-1, 1]) put(g, box(0.12, 2.5, 0.12, '#6b4426'), s * 1.45, 1.25, 0.6);
  for (let i = 0; i < 6; i++) { const s = box(0.56, 0.1, 1.9, i % 2 ? '#ffffff' : color); s.position.set(-1.4 + i * 0.56, 2.72, 0.05); s.rotation.x = 0.2; g.add(s); }
  goods(g);
  put(root, g, x, heightAt(x, z), z, ry);
  st.colliders.push({ x, z, r: 1.5 });
}
function tableSet(root, x, z, color, st) {
  const g = new THREE.Group();
  put(g, cyl(0.75, 0.75, 0.08, '#fff8e8', 16), 0, 0.85, 0);
  put(g, cyl(0.07, 0.07, 0.85, '#6b4426', 8), 0, 0.42, 0);
  put(g, cyl(0.05, 0.05, 2.0, '#6b4426', 6), 0, 1.9, 0);
  const um = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 8), mat(color)); um.position.y = 2.9; um.castShadow = true; g.add(um);
  for (const s of [-1, 1]) put(g, cyl(0.3, 0.3, 0.5, '#b9773f', 10), s * 1.3, 0.25, 0);
  put(root, g, x, heightAt(x, z), z);
  st.colliders.push({ x, z, r: 0.85 });
}
function fenceLine(root, x1, z1, x2, z2, color = '#f4efe2') {
  const len = Math.hypot(x2 - x1, z2 - z1); const n = Math.max(1, Math.round(len / 1.6));
  const ry = Math.atan2(x2 - x1, z2 - z1);
  for (let i = 0; i <= n; i++) { const t = i / n; const x = x1 + (x2 - x1) * t; const z = z1 + (z2 - z1) * t; put(root, box(0.16, 0.9, 0.16, color), x, heightAt(x, z) + 0.45, z); }
  for (const yy of [0.35, 0.7]) { const r = box(0.08, 0.1, len, color); put(root, r, (x1 + x2) / 2, heightAt((x1 + x2) / 2, (z1 + z2) / 2) + yy, (z1 + z2) / 2, ry); }
}
function signpost(root, x, z, ry, text, st) {
  const g = new THREE.Group();
  put(g, cyl(0.08, 0.1, 1.96, '#6b4426', 8), 0, 0.98, 0); // 기둥은 판 아래까지만 (판을 뚫고 올라오면 글자가 갈라져 보인다)
  const sg = signBoard(text, '#fff1cf', '#4a2f14', 2.6, 0.6);
  put(g, box(2.7, 0.7, 0.1, '#6b4426'), 0, 2.25, 0);
  put(g, sg, 0, 2.25, 0.07);
  const back = signBoard(text, '#fff1cf', '#4a2f14', 2.6, 0.6); back.rotation.y = Math.PI; put(g, back, 0, 2.25, -0.07);
  put(root, g, x, heightAt(x, z), z, ry);
  st.colliders.push({ x, z, r: 0.3 });
}
function gateArch(root, id, st, rng) {
  const G = GATES[id];
  const g = new THREE.Group();
  const hole = new THREE.Mesh(new THREE.CircleGeometry(3.3, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#030305' }));
  hole.position.set(0, 0.02, -0.3); g.add(hole);
  if (id !== 'sewer' && id !== 'light') {
    const col = { moss: '#6a6660', frost: '#bfe6ff', ember: '#5a4038', root: '#6a5238', crystal: '#4f4a78' }[id];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      const r = makeRock(rng, col); r.scale.setScalar(1.8);
      r.position.set(Math.cos(a) * 3.6, Math.sin(a) * 4, 0); g.add(r);
    }
    if (id === 'frost') for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mat('#bff0ff', { emissive: '#4fc0ff', emissiveIntensity: 1.2, roughness: 0.1 })); c.scale.y = 2.6; c.position.set(-4.5 + i * 1.5, 0.9 + (i % 2) * 3.5, 0.8 + (i % 3) * 0.3); c.rotation.z = (i - 3) * 0.2; g.add(c); }
    if (id === 'ember') {
      for (const s of [-1, 1]) put(g, box(0.5, 4.4, 0.5, '#6b4426'), s * 2.9, 2.2, 0.9);
      put(g, box(6.6, 0.5, 0.6, '#6b4426'), 0, 4.5, 0.9);
      for (let i = 0; i < 5; i++) put(g, box(0.25, 0.12, 1.6, '#4a3020'), 0, 0.08, 2 + i * 1.3);
      for (const s of [-1, 1]) put(g, box(0.12, 0.14, 7, '#8a8a92', { metalness: 0.7 }), s * 0.6, 0.16, 4.6);
      const cart = new THREE.Group(); put(cart, box(1.5, 0.9, 1.9, '#5a5a66'), 0, 0.75, 0); put(cart, ball(0.5, '#ff7a2a', { emissive: '#ff4a00', emissiveIntensity: 1.5 }, 8), 0, 1.3, 0);
      put(g, cart, 0, 0.15, 6.2);
    }
    if (id === 'root') { // 굴을 감싼 굵은 뿌리와 잎
      for (let i = 0; i < 6; i++) {
        const s = i % 2 ? 1 : -1; const k = Math.floor(i / 2);
        const pts = [new THREE.Vector3(s * (1.2 + k * 0.5), 5.6 + k * 0.3, -0.6), new THREE.Vector3(s * (3.4 + k * 0.5), 4.4, 0.5 + k * 0.4), new THREE.Vector3(s * (4.6 + k * 0.7), 2.2, 1.2 + k * 0.6), new THREE.Vector3(s * (5.2 + k * 0.9), -0.2, 2 + k * 0.8)];
        const r = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.42 - k * 0.08, 7), mat('#7a5632', { roughness: 0.95 })); r.castShadow = true; g.add(r);
      }
      for (let i = 0; i < 9; i++) { const lf = ball(0.9 + (i % 3) * 0.3, i % 2 ? '#4f9a3a' : '#6ab84a', {}, 8); lf.scale.y = 0.6; put(g, lf, -4 + i, 5.2 + Math.sin(i * 1.3) * 0.7, -0.4 + (i % 3) * 0.5); }
      for (let i = 0; i < 5; i++) put(g, ball(0.16, '#eaffb0', { emissive: '#9dff6a', emissiveIntensity: 2 }, 8), -3 + i * 1.5, 3.2 + (i % 2) * 1.2, 1 + (i % 3) * 0.3);
    }
    if (id === 'crystal') { // 여러 빛깔 수정 기둥
      const cc = ['#8fd8ff', '#c9a0ff', '#ff9ad0', '#9dffd8', '#fff3a8'];
      for (let i = 0; i < 11; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat(cc[i % 5], { emissive: cc[i % 5], emissiveIntensity: 1.1, roughness: 0.1 })); c.scale.y = 2.2 + (i % 3) * 0.8; c.position.set(-5 + i, 0.8 + (i % 2 ? 3.4 - Math.abs(i - 5) * 0.3 : 0.2), 0.9 + (i % 3) * 0.35); c.rotation.z = (i - 5) * 0.13; g.add(c); }
    }
    const lc = { moss: '#ffb030', frost: '#7fd8ff', ember: '#ff6a20', root: '#9dff6a', crystal: '#b8c8ff' }[id];
    for (const s of [-1, 1]) {
      put(g, box(0.25, 2.2, 0.25, '#6b4426'), s * 4.8, 1.1, 2);
      put(g, ball(0.3, '#ffe9a8', { emissive: lc, emissiveIntensity: 2 }, 10), s * 4.8, 2.4, 2);
    }
  } else if (id === 'sewer') {
    for (const s of [-1, 1]) put(g, box(1.2, 4.2, 1.6, '#8a8f8a'), s * 3.4, 2.1, 0.2);
    put(g, box(8, 1.2, 1.8, '#8a8f8a'), 0, 4.6, 0.2);
    put(g, box(8.4, 0.3, 2.0, '#6a6f6a'), 0, 5.3, 0.2);
    for (let i = -2; i <= 2; i++) put(g, cyl(0.07, 0.07, 1.6, '#3a3a40', 6, { metalness: 0.7 }), i * 1.1, 3.3, 0.5);
    put(g, box(3.2, 0.06, 5, '#3fa7a0', { roughness: 0.1 }), 0, 0.05, 2.8);
    put(g, ball(0.28, '#b8ffb0', { emissive: '#4aff6a', emissiveIntensity: 1.6 }, 10), 2.4, 3.6, 1.2);
  }
  const y = heightAt(G.x, G.z);
  put(root, g, G.x, y, G.z, G.rot);
  if (id !== 'light') {
    for (const [lx, lz, r] of [[-4.2, 0, 1.6], [4.2, 0, 1.6], [0, -2.6, 3]]) { const [ox, oz] = rot(G.rot, lx, lz); st.colliders.push({ x: G.x + ox, z: G.z + oz, r }); }
  }
}

export function buildCity(parent, rng) {
  const root = new THREE.Group();
  const win = {
    a: new THREE.MeshStandardMaterial({ color: '#8fc8ff', roughness: 0.15, metalness: 0.35, emissive: '#ffcf70', emissiveIntensity: 0 }),
    b: new THREE.MeshStandardMaterial({ color: '#7fb8f0', roughness: 0.15, metalness: 0.35, emissive: '#ffe2a0', emissiveIntensity: 0 }),
  };
  const st = {
    colliders: [], pools: [], smokes: [], dynamic: [], trees: [],
    bulb: new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffc04a', emissiveIntensity: 0 }),
  };

  // ---- 도로 ----
  const roadMat = tmat('#6f6c7c', 'asphalt', { roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const lineMat = new THREE.MeshStandardMaterial({ color: '#f2e6b8', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const railMat = mat('#3a3a44', { metalness: 0.7, roughness: 0.35 });
  const flat = (w, d, m, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; root.add(p); return p; };
  const H = [[-51, 51, -26, 5], [-51, 51, 0, 7], [-51, 51, 26, 5]];
  const V = [[-48, -28.5, 28.5, 5], [-24, -26, 26, 5], [24, -26, 26, 5], [48, -28.5, 28.5, 5], [0, 0, 28.5, 7]];
  for (const [x1, x2, z, w] of H) {
    flat(x2 - x1, w, roadMat, (x1 + x2) / 2, 0.03, z);
    for (let x = x1 + 2; x < x2; x += 4) if (Math.hypot(x, z) > PLAZA_R + 1) flat(1.6, 0.16, lineMat, x, 0.05, z + (z === 0 ? 0 : 1.6 * Math.sign(z)));
  }
  for (const [x, z1, z2, w] of V) {
    flat(w, z2 - z1, roadMat, x, 0.034, (z1 + z2) / 2);
    for (let z = z1 + 2; z < z2; z += 4) if (Math.hypot(x, z) > PLAZA_R + 1) flat(0.16, 1.6, lineMat, x + (x === 0 ? 0 : 1.6 * Math.sign(x)), 0.052, z);
  }
  // 전차 선로 (바깥 순환로)
  for (const o of [-0.55, 0.55]) {
    for (const z of [-26, 26]) put(root, new THREE.Mesh(new THREE.BoxGeometry(96, 0.06, 0.12), railMat), 0, 0.07, z + o);
    for (const x of [-48, 48]) put(root, new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 52), railMat), x + o, 0.07, 0);
  }
  // 횡단보도
  for (const [cx, cz, dir, rw] of [[-13.5, 0, 'x', 7], [13.5, 0, 'x', 7], [-36, 0, 'x', 7], [36, 0, 'x', 7], [-12, -26, 'x', 5], [12, 26, 'x', 5], [-36, 26, 'x', 5], [36, -26, 'x', 5], [-24, 13, 'z', 5], [24, -13, 'z', 5], [0, 17, 'z', 7], [-48, -13, 'z', 5], [48, 13, 'z', 5]]) {
    for (let k = -rw / 2 + 0.6; k < rw / 2; k += 1.0) {
      if (dir === 'x') flat(2.6, 0.5, lineMat, cx, 0.056, cz + k); else flat(0.5, 2.6, lineMat, cx + k, 0.056, cz);
    }
  }
  // ---- 인도 블록 ----
  for (const b of BLOCKS) {
    const w = b.x2 - b.x1; const d = b.z2 - b.z1;
    put(root, b.lawn ? box(w, CURB + 0.3, d, '#5fbf4a') : tbox(w, CURB + 0.3, d, tmat('#c6bca4', 'paver')), (b.x1 + b.x2) / 2, CURB - (CURB + 0.3) / 2, (b.z1 + b.z2) / 2).castShadow = false;
    put(root, box(w + 0.3, CURB + 0.24, d + 0.3, '#a9a294'), (b.x1 + b.x2) / 2, CURB - 0.03 - (CURB + 0.24) / 2, (b.z1 + b.z2) / 2).castShadow = false;
  }
  // ---- 광장 ----
  const pz = (r, hgt, color, y, kind) => { const c = kind ? mesh(new THREE.CylinderGeometry(r, r, hgt, 48), tmat(color, kind), false) : cyl(r, r, hgt, color, 48); c.castShadow = false; put(root, c, 0, y, 0); };
  pz(PLAZA_R, 0.3, '#d8c9a2', CURB - 0.15 + 0.004, 'paver');
  pz(8.2, 0.3, '#c99a5a', CURB - 0.15 + 0.008);
  pz(7.8, 0.3, '#e4d6b0', CURB - 0.15 + 0.012, 'paver');
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const t = box(1.1, 0.3, 1.1, i % 2 ? '#2fa39a' : '#e2533f'); t.castShadow = false; put(root, t, Math.cos(a) * 5.6, CURB - 0.15 + 0.016, Math.sin(a) * 5.6, a + Math.PI / 4); }
  // 분수
  const fount = new THREE.Group();
  put(fount, cyl(2.4, 2.6, 0.7, '#cfc8b8', 28), 0, 0.35, 0);
  const fw = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.05, 28), new THREE.MeshPhysicalMaterial({ color: '#4fb7ee', roughness: 0.05, clearcoat: 1 })); fw.position.y = 0.66; fount.add(fw);
  put(fount, cyl(0.3, 0.42, 1.5, '#cfc8b8', 14), 0, 1.2, 0);
  put(fount, cyl(1.1, 0.3, 0.3, '#cfc8b8', 20), 0, 2.0, 0);
  const fw2 = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.05, 20), fw.material); fw2.position.y = 2.14; fount.add(fw2);
  put(fount, cyl(0.16, 0.22, 0.9, '#cfc8b8', 10), 0, 2.6, 0);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), new THREE.MeshStandardMaterial({ color: '#fff7b0', emissive: '#ffd84a', emissiveIntensity: 1.6 })); orb.position.y = 3.3; fount.add(orb);
  fount.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  put(root, fount, 0, CURB, 0);
  st.colliders.push({ x: 0, z: 0, r: 2.7 });

  // ---- 건물 ----
  for (const def of BUILDINGS) {
    const b = makeBuilding(def, win, st.bulb);
    const y = heightAt(def.x, def.z);
    put(root, b, def.x, y, def.z, YAW[def.face]);
    const side = def.face === 'E' || def.face === 'W';
    st.colliders.push({ x: def.x, z: def.z, hw: (side ? def.d : def.w) / 2 + 0.1, hd: (side ? def.w : def.d) / 2 + 0.1, h: def.h + 1.5 });
    if (b.userData.smoke) { const [sx, sy, sz] = b.userData.smoke; const [ox, oz] = rot(YAW[def.face], sx, sz); st.smokes.push([def.x + ox, y + sy, def.z + oz]); }
  }

  // ---- 광장·거리 소품 (주민 자리와 문 앞은 비워 둔다) ----
  const reserved = [];
  for (const p of Object.values(PLACES)) { reserved.push([p.x, p.z, 1.9]); reserved.push([p.kx, p.kz, 1.3]); }
  for (const sp of Object.values(SPOTS)) reserved.push([sp.x, sp.z, 1.2]);
  const isFree = (x, z, r) => {
    for (const [rx, rz, rr] of reserved) if (Math.hypot(x - rx, z - rz) < r + rr) return false;
    for (const c of st.colliders) {
      if (c.hw) { if (Math.abs(x - c.x) < c.hw + r + 0.2 && Math.abs(z - c.z) < c.hd + r + 0.2) return false; }
      else if (Math.hypot(x - c.x, z - c.z) < c.r + r + 0.2) return false;
    }
    return true;
  };
  bench(root, 6.3, 6.5, -2.37 + Math.PI, st); bench(root, 8.9, -2.6, -1.86 + Math.PI, st); bench(root, -8.9, -2.6, 1.86 + Math.PI, st);
  stall(root, -7.2, -7.0, 0.8, '#ff6f91', (g) => { for (let i = 0; i < 7; i++) { put(g, cyl(0.16, 0.12, 0.3, '#c9703a', 8), -1.2 + i * 0.4, 1.25, 0.2); put(g, ball(0.2, ['#ff6f91', '#ffd23f', '#a78bfa', '#ffffff', '#ff9f43'][i % 5], {}, 8), -1.2 + i * 0.4, 1.55, 0.2); } }, st);
  stall(root, 7.2, -7.0, -0.8, '#f0a02f', (g) => { put(g, box(1.6, 0.25, 0.7, '#3a3a40'), -0.4, 1.22, 0.1); for (let i = 0; i < 5; i++) { const sk = cyl(0.03, 0.03, 0.8, '#e3c26a', 5); sk.rotation.x = Math.PI / 2; put(g, sk, -1 + i * 0.3, 1.42, 0.1); put(g, ball(0.1, i % 2 ? '#c9502f' : '#e9b04a', {}, 6), -1 + i * 0.3, 1.42, 0.25); } put(g, ball(0.12, '#ff7a2a', { emissive: '#ff4a00', emissiveIntensity: 1.2 }, 6), 0.9, 1.3, 0); }, st);
  tableSet(root, -6.55, 8.4, '#e24a34', st); tableSet(root, -6.55, 12.2, '#f0a02f', st);
  stall(root, -8.3, 19.5, -Math.PI / 2, '#e2533f', (g) => { for (let i = 0; i < 5; i++) { const br = ball(0.2, '#d98a3a', {}, 8); br.scale.set(1.5, 0.8, 1); put(g, br, -1 + i * 0.5, 1.25, 0.1); } }, st);
  { const g = new THREE.Group(); put(g, box(0.7, 1.1, 0.6, '#d6423a'), 0, 0.9, 0); put(g, box(0.16, 0.5, 0.16, '#333'), 0, 0.25, 0); put(root, g, 20.3, CURB, -22.6); st.colliders.push({ x: 20.3, z: -22.6, r: 0.5 }); }
  // 가로등: 블록 모서리마다
  for (const b of BLOCKS) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = (sx < 0 ? b.x1 + 0.6 : b.x2 - 0.6); const z = (sz < 0 ? b.z1 + 0.6 : b.z2 - 0.6);
    if (Math.hypot(x, z) < PLAZA_R + 1.5) continue;
    lamp(root, x, z, Math.atan2(-sz, sx), st);
  }
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; if (isFree(Math.cos(a) * 10.3, Math.sin(a) * 10.3, 0.3)) lamp(root, Math.cos(a) * 10.3, Math.sin(a) * 10.3, Math.PI - a, st); }
  for (const [x, z] of [[2.6, 41], [2.6, 54], [9, 33.5], [28, 38.5], [30, 56], [-11, 40], [2.6, -36], [2.6, -50], [58, 1.6], [-58, 3.6], [-4, 73], [10, 77], [-50, -38], [70, 0.6]]) lamp(root, x, z, Math.PI, st);
  // 인도 가장자리를 따라 화분·나무·소화전
  let pi = 0;
  for (const b of BLOCKS) {
    if (b.lawn) continue;
    const edgePts = [];
    for (let x = b.x1 + 4.2; x < b.x2 - 3; x += 4.4) { edgePts.push([x, b.z1 + 0.95]); edgePts.push([x, b.z2 - 0.95]); }
    for (let z = b.z1 + 4.2; z < b.z2 - 3; z += 4.4) { edgePts.push([b.x1 + 0.95, z]); edgePts.push([b.x2 - 0.95, z]); }
    for (const [x, z] of edgePts) {
      pi++;
      if (Math.hypot(x, z) < PLAZA_R + 1.2 || !isFree(x, z, 0.8)) continue;
      const k = pi % 5;
      if (k === 0 || k === 3) planter(root, x, z, rng, st);
      else if (k === 1) cityTree(root, x, z, rng, st, pi % 2 ? 'blossom' : null, 0.8);
      else if (k === 2 && pi % 4 === 2) { const g = new THREE.Group(); put(g, cyl(0.2, 0.24, 0.7, '#e2533f', 10), 0, 0.35, 0); put(g, ball(0.22, '#e2533f', {}, 8), 0, 0.75, 0); put(root, g, x, CURB, z); st.colliders.push({ x, z, r: 0.35 }); }
    }
  }
  // 건물 사이 뒷마당 나무
  for (const [x, z, k, s] of [[-36, -13.6, null, 0.8], [-9.5, -14, 'blossom', 0.9], [9.5, -14, 'blossom', 0.9], [36, -13.6, 'pine', 0.8], [-36.2, 13.5, 'blossom', 0.9], [-24.5 + 0, 13.5, null, 0], [-5.5, 17.5, null, 0.8], [5.5, 14.2, 'blossom', 0.8]]) if (s && isFree(x, z, 0.7)) cityTree(root, x, z, rng, st, k, s);
  // 내 집터: 울타리와 목수 작업대
  fenceLine(root, LOT.x1, LOT.z1, LOT.x2, LOT.z1); fenceLine(root, LOT.x2, LOT.z1, LOT.x2, LOT.z2); fenceLine(root, LOT.x2, LOT.z2, LOT.x1, LOT.z2);
  fenceLine(root, LOT.x1, LOT.z2, LOT.x1, 16); fenceLine(root, LOT.x1, 11, LOT.x1, LOT.z1);
  { const g = new THREE.Group(); put(g, box(2.2, 0.16, 1.0, '#c9914f'), 0, 0.9, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) put(g, box(0.14, 0.9, 0.14, '#8b5a2b'), s * 0.95, 0.45, t * 0.38); put(g, box(1.2, 0.12, 0.2, '#e9d2a8'), 0.2, 1.05, 0.1, 0.3); for (let i = 0; i < 3; i++) { const l = cyl(0.2, 0.2, 2.2, '#8b5a2b', 8); l.rotation.z = Math.PI / 2; put(g, l, 2.4, 0.2 + (i === 2 ? 0.36 : 0), i === 2 ? 0 : (i - 0.5) * 0.42); } put(root, g, 30, CURB, 6.2); st.colliders.push({ x: 30, z: 6.2, r: 1.2 }); }
  // 집터 팻말 (표지판)
  signpost(root, 27, 13.5, Math.PI / 2, '🔨 내 집터', st);
  signpost(root, 2.6, -29.5, 0, '⬆ 이끼 동굴', st);
  signpost(root, -45, -29.5, 0.3, '⬆ 서리 굴', st);
  signpost(root, 52, 2.6, -Math.PI / 2, '➡ 불씨 광산', st);
  signpost(root, 2.6, 30.5, Math.PI, '⬇ 달맞이 공원', st);
  signpost(root, -52, 2.6, Math.PI / 2, '⬅ 속삭임 숲', st);
  signpost(root, 2.4, 66, Math.PI, '↙ 등대 · 부두 ↘', st);
  signpost(root, 25, 52, -Math.PI / 2, '➡ 옛 수로', st);
  signpost(root, -52, 28, 2.4, '↙ 새벽 농장', st);

  // ---- 공원 ----
  bench(root, 0.2, 51, Math.PI / 2, st); bench(root, 32.2, 43.9, -1.9, st);
  for (const [x, z, k, s] of [[-4, 33, 'blossom', 1.1], [8, 31.5, null, 1], [22, 32, 'blossom', 1.1], [34, 34, null, 1.2], [-18, 34, null, 1.1], [-22, 50, 'blossom', 1.2], [-8, 58, null, 1.1], [30, 60.5, 'blossom', 1], [44, 40, 'pine', 1.2], [-26, 40, 'pine', 1.1], [12, 62.5, null, 1], [-3.5, 46, 'blossom', 0.9]]) cityTree(root, x, z, rng, st, k, s);
  // 정자
  { const g = new THREE.Group(); put(g, cyl(3.4, 3.6, 0.4, '#e9d2a8', 8), 0, 0.2, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; put(g, cyl(0.14, 0.14, 3, '#ffffff', 8), Math.cos(a) * 2.9, 1.9, Math.sin(a) * 2.9); st.colliders.push({ x: -13 + Math.cos(a) * 2.9, z: 46.5 + Math.sin(a) * 2.9, r: 0.25 }); } const rf = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.8, 6), mat('#e2533f')); rf.position.y = 4.3; rf.castShadow = true; g.add(rf); put(g, ball(0.25, '#ffd23f', { metalness: 0.6 }, 8), 0, 5.3, 0); put(root, g, -13, heightAt(-13, 46.5), 46.5); }
  // 꽃밭
  const flowerCols = ['#ff5f8f', '#ffd23f', '#a070ff', '#ffffff', '#ff8f2f'];
  for (const [x, z, w, d] of [[-8, 36, 5, 2], [9, 59, 5, 2], [26, 33.5, 6, 2], [-20, 44, 2, 5]]) {
    put(root, box(w, 0.25, d, '#6b4a2f'), x, heightAt(x, z) + 0.1, z);
    for (let i = 0; i < w * d * 1.6; i++) put(root, ball(0.17, flowerCols[i % 5], {}, 6), x + (rng() - 0.5) * (w - 0.5), heightAt(x, z) + 0.36, z + (rng() - 0.5) * (d - 0.5));
  }
  // 놀이터 미끄럼틀
  { const g = new THREE.Group(); put(g, box(1.4, 0.14, 1.4, '#f0a02f'), 0, 1.7, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) put(g, cyl(0.08, 0.08, 1.7, '#2f9fd6', 6), s * 0.6, 0.85, t * 0.6); const sl = box(1.1, 0.1, 3.2, '#e2533f'); sl.rotation.x = 0.55; put(g, sl, 0, 0.9, 2.0); for (let i = 0; i < 4; i++) put(g, box(1.0, 0.08, 0.2, '#2f9fd6'), 0, 0.35 + i * 0.4, -0.8 - i * 0.1); put(root, g, -7, heightAt(-7, 41), 41, 0.4); st.colliders.push({ x: -7, z: 41, r: 1.1 }); }

  // ---- 농장 ----
  for (let r = 0; r < 4; r++) {
    put(root, box(12, 0.3, 1.6, '#7a4f2f'), -64, heightAt(-64, 50) + 0.1, 49 + r * 2.4);
    for (let i = 0; i < 9; i++) { const x = -69.4 + i * 1.35; const z = 49 + r * 2.4; const y = heightAt(x, z) + 0.3; if (r % 2) put(root, ball(0.3, '#f08a2f', {}, 8), x, y + 0.05, z); put(root, ball(0.26, r % 2 ? '#3f9a3a' : '#7ad05a', {}, 6), x, y + (r % 2 ? 0.35 : 0.1), z).scale.y = r % 2 ? 1 : 1.6; }
  }
  fenceLine(root, -72, 47, -57, 47, '#c9914f'); fenceLine(root, -57, 47, -57, 58, '#c9914f'); fenceLine(root, -57, 58, -72, 58, '#c9914f');
  { // 허수아비
    const g = new THREE.Group(); put(g, cyl(0.08, 0.08, 2.4, '#8b5a2b', 6), 0, 1.2, 0); put(g, box(2, 0.14, 0.14, '#8b5a2b'), 0, 1.8, 0); put(g, box(0.9, 0.9, 0.4, '#e2533f'), 0, 1.6, 0); put(g, ball(0.38, '#f2d9a8', {}, 10), 0, 2.5, 0); const hat = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.6, 10), mat('#e3c26a')); hat.position.y = 2.95; hat.castShadow = true; g.add(hat);
    put(root, g, -60, heightAt(-60, 53.5), 53.5, -0.6);
  }
  // 풍차 (날개는 돈다)
  const mill = new THREE.Group();
  { const tw = cyl(1.4, 2.2, 7, '#f4efe2', 10); put(mill, tw, 0, 3.5, 0); const cap = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.6, 10), mat('#c9402f')); cap.position.y = 7.8; cap.castShadow = true; mill.add(cap); put(mill, box(0.9, 1.6, 0.2, '#6b4426'), 0, 0.8, 2.15); }
  const mx = -72.5; const mz = 36;
  put(root, mill, mx, heightAt(mx, mz), mz, 0.7);
  st.colliders.push({ x: mx, z: mz, r: 2.4 });
  const rotor = new THREE.Group(); rotor.userData.keep = true;
  for (let i = 0; i < 4; i++) { const bl = new THREE.Group(); const arm = box(0.16, 4.4, 0.1, '#6b4426'); arm.position.y = 2.2; bl.add(arm); const sail = box(1.1, 3.4, 0.05, '#fff8e8'); sail.position.set(0.6, 2.6, 0); bl.add(sail); bl.rotation.z = i * Math.PI / 2; rotor.add(bl); }
  { const [ox, oz] = rot(0.7, 0, 1.75); rotor.position.set(mx + ox, heightAt(mx, mz) + 6.6, mz + oz); rotor.rotation.y = 0.7; root.add(rotor); }

  // ---- 바닷가: 부두, 배, 파라솔, 등대 ----
  put(root, box(PIER.x2 - PIER.x1, 0.3, PIER.z2 - PIER.z1, '#b98a55'), (PIER.x1 + PIER.x2) / 2, PIER.y - 0.15, (PIER.z1 + PIER.z2) / 2);
  for (let z = PIER.z1 + 1; z < PIER.z2; z += 4) for (const x of [PIER.x1 + 0.2, PIER.x2 - 0.2]) put(root, cyl(0.2, 0.2, 3.2, '#6b4426', 8), x, PIER.y - 0.9, z);
  { const boat = new THREE.Group(); const hull = ball(1, '#e2533f'); hull.scale.set(1.3, 0.7, 3); hull.position.y = 0.1; boat.add(hull); put(boat, box(1.8, 0.2, 4.4, '#fff8e8'), 0, 0.5, 0); put(boat, cyl(0.08, 0.08, 3.4, '#6b4426', 6), 0, 2.2, 0.3); const sail = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 3), mat('#ffffff')); sail.scale.z = 0.08; sail.position.set(0, 2.5, -0.5); sail.castShadow = true; boat.add(sail); boat.userData.keep = true; boat.userData.bob = true; boat.position.set(27.5, -0.75, 126); boat.rotation.y = 0.4; root.add(boat); st.boat = boat; }
  for (const [x, z, c] of [[-4, 96, '#e2533f'], [6, 99, '#2f9fd6'], [-16, 99, '#f0a02f']]) { const g = new THREE.Group(); put(g, cyl(0.06, 0.06, 2.6, '#fff', 6), 0, 1.3, 0); const um = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.7, 10), mat(c)); um.position.y = 2.7; um.castShadow = true; g.add(um); put(g, box(0.8, 0.12, 1.8, '#fff8e8'), 1.2, 0.3, 0, 0.3); put(root, g, x, heightAt(x, z), z); }
  // 등대
  const LG = GATES.light; const ly = heightAt(LG.x, LG.z);
  { const g = new THREE.Group();
    put(g, cyl(4.2, 4.8, 1.2, '#8a857c', 14), 0, 0.2, 0);
    for (let i = 0; i < 5; i++) put(g, cyl(2.9 - i * 0.28, 3.2 - i * 0.28, 3.2, i % 2 ? '#ffffff' : '#e2533f', 16), 0, 2.4 + i * 3.2, 0);
    put(g, cyl(2.4, 2.4, 0.3, '#33333a', 16), 0, 17, 0);
    const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 1.8, 12), new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd84a', emissiveIntensity: 1.2, transparent: true, opacity: 0.9 })); lampRoom.position.y = 18; g.add(lampRoom);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2, 1.6, 12), mat('#e2533f')); cap.position.y = 19.7; cap.castShadow = true; g.add(cap);
    const door = box(1.5, 2.4, 0.3, '#4a3524'); const [dx, dz] = [Math.sin(LG.rot) * 3.05, Math.cos(LG.rot) * 3.05]; door.position.set(dx, 2.0, dz); door.rotation.y = LG.rot; g.add(door);
    const hole = box(1.2, 2.1, 0.32, '#050308'); hole.position.set(dx * 1.01, 1.95, dz * 1.01); hole.rotation.y = LG.rot; g.add(hole);
    put(root, g, LG.x, ly, LG.z);
    st.colliders.push({ x: LG.x, z: LG.z, r: 4.3 });
  }
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.5, 46, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.geometry.translate(0, -23, 0); beam.rotation.z = Math.PI / 2 - 0.08;
  const beamPivot = new THREE.Group(); beamPivot.add(beam); beamPivot.position.set(LG.x, ly + 18, LG.z); beamPivot.userData.keep = true; root.add(beamPivot);

  // ---- 던전 입구 ----
  for (const id of ['moss', 'sewer', 'ember', 'frost']) gateArch(root, id, st, rng);
  { let sd = 5161; const rng2 = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646; for (const id of ['root', 'crystal']) gateArch(root, id, st, rng2); } // 새 입구는 따로 난수를 써서 예전 도시 배치가 그대로

  // ---- 합치기 ----
  const merged = mergeStatic(root);
  parent.add(merged);

  // 밤에 켜지는 가로등 불빛 웅덩이
  const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,210,120,.9)'); g.addColorStop(0.5, 'rgba(255,190,90,.35)'); g.addColorStop(1, 'rgba(255,180,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), poolMat, st.pools.length);
  const m4 = new THREE.Matrix4();
  st.pools.forEach(([x, y, z], i) => { m4.makeTranslation(x, y + 0.04, z); pools.setMatrixAt(i, m4); });
  pools.frustumCulled = false; pools.renderOrder = 2;
  parent.add(pools);

  // 굴뚝 연기
  const SM = st.smokes.length * 5;
  const smokeGeo = new THREE.BufferGeometry(); const smokePos = new Float32Array(SM * 3);
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ map: smokeTex, size: 2.6, transparent: true, opacity: 0.5, depthWrite: false, color: '#f2f2f2' }));
  smoke.frustumCulled = false; parent.add(smoke);

  // 간판 재질 모으기
  const signs = [];
  merged.traverse((o) => { if (o.userData.sign) signs.push(o.material); });

  // ---- 전차 ----
  const tram = new THREE.Group();
  { put(tram, box(2.2, 2.2, 6.4, '#ffcf3f'), 0, 1.6, 0); put(tram, box(2.3, 0.5, 6.5, '#e2533f'), 0, 0.75, 0); put(tram, box(2.4, 0.25, 6.8, '#fff8e8'), 0, 2.85, 0);
    for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.9), win.a); w.position.set(s * 1.12, 1.9, i * 1.2); tram.add(w); }
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 0.08), win.a); w.position.set(0, 1.9, s * 3.22); tram.add(w); const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), st.bulb); l.position.set(0, 0.95, s * 3.3); tram.add(l); }
    for (const z of [-2, 2]) for (const s of [-1, 1]) { const w = cyl(0.36, 0.36, 0.2, '#2a2a33', 12); w.rotation.z = Math.PI / 2; w.position.set(s * 1.0, 0.36, z); tram.add(w); }
    put(tram, cyl(0.04, 0.04, 1.4, '#333', 5), 0, 3.6, 0);
    // 지붕 위 자리 (내가 탈 수 있다): 긴 의자와 난간
    put(tram, box(1.7, 0.16, 0.62, '#a8703f'), 0, 3.38, -1.25); put(tram, box(1.7, 0.6, 0.12, '#a8703f'), 0, 3.72, -1.58);
    for (const s of [-1, 1]) { put(tram, box(0.1, 0.42, 0.5, '#5a3a2a'), s * 0.75, 3.18, -1.25); }
    for (const s of [-1, 1]) { put(tram, box(0.07, 0.07, 6.2, '#fff8e8'), s * 1.12, 3.5, 0); for (let i = -3; i <= 3; i++) put(tram, box(0.07, 0.55, 0.07, '#fff8e8'), s * 1.12, 3.24, i * 1.0); }
    for (const s of [-1, 1]) put(tram, box(2.3, 0.07, 0.07, '#fff8e8'), 0, 3.5, s * 3.1);
    tram.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  parent.add(tram);
  const loop = [[-48, -26], [48, -26], [48, 26], [-48, 26]];
  const tramSt = { seg: 0, t: 0.3, wait: 0, col: { x: 0, z: 0, r: 2.3 }, stopped: false };
  st.colliders.push(tramSt.col);
  const STOPS = [0.5];

  return {
    colliders: st.colliders, trees: st.trees, win, tram, tramSt,
    update(dt, t, night, playerPos, onBell) {
      const lit = Math.min(1, night * 1.6);
      win.a.emissiveIntensity = lit * 1.5; win.b.emissiveIntensity = night > 0.5 ? lit * 1.1 : 0;
      st.bulb.emissiveIntensity = lit * 3;
      poolMat.opacity = lit * 0.55;
      for (const s of signs) s.emissiveIntensity = 0.22 + lit * 0.75;
      rotor.rotation.z += dt * 0.7;
      beamPivot.rotation.y += dt * 0.5; beam.material.opacity = night * 0.16;
      if (st.boat) { st.boat.position.y = -0.72 + Math.sin(t * 1.1) * 0.08; st.boat.rotation.z = Math.sin(t * 0.8) * 0.05; }
      orb.material.emissiveIntensity = 1.4 + Math.sin(t * 2) * 0.4 + lit;
      // 연기
      for (let i = 0; i < SM; i++) {
        const [sx, sy, sz] = st.smokes[Math.floor(i / 5)];
        const ph = ((t * 0.22 + i * 0.2) % 1);
        smokePos[i * 3] = sx + Math.sin(ph * 5 + i) * 0.5 * ph + ph * 1.2;
        smokePos[i * 3 + 1] = sy + ph * 4.5;
        smokePos[i * 3 + 2] = sz + Math.cos(ph * 4 + i) * 0.4 * ph;
      }
      smokeGeo.attributes.position.needsUpdate = true;
      // 전차: 순환로를 돌고, 사람이 앞에 있으면 멈춰서 종을 울린다
      const A = loop[tramSt.seg]; const B = loop[(tramSt.seg + 1) % 4];
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const dirx = (B[0] - A[0]) / len; const dirz = (B[1] - A[1]) / len;
      const tx = A[0] + (B[0] - A[0]) * tramSt.t; const tz = A[1] + (B[1] - A[1]) * tramSt.t;
      let blocked = false;
      if (playerPos) {
        const rx = playerPos.x - tx; const rz = playerPos.z - tz;
        const ahead = rx * dirx + rz * dirz; const side = Math.abs(rx * dirz - rz * dirx);
        blocked = ahead > 0 && ahead < 8.5 && side < 2.4;
      }
      if (blocked && !tramSt.stopped) onBell?.();
      tramSt.stopped = blocked;
      if (tramSt.wait > 0) tramSt.wait -= dt;
      else if (!blocked) {
        const before = tramSt.t;
        tramSt.t += (5.5 * (tramSt.boost ?? 1) * dt) / len; // 내가 타면 조금 빨라진다
        for (const s of STOPS) if (before < s && tramSt.t >= s) tramSt.wait = 4;
        if (tramSt.t >= 1) { tramSt.t = 0; tramSt.seg = (tramSt.seg + 1) % 4; }
      }
      tram.position.set(tx, 0.06, tz);
      tram.rotation.y = Math.atan2(dirx, dirz);
      tramSt.col.x = tx; tramSt.col.z = tz;
    },
  };
}
