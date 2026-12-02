// 건물 설계도: 도형(부품) 목록으로 표현한다. Claude가 만든 맞춤 설계도도 같은 모양이다.
import * as THREE from '../vendor/three.mjs';
import { mat } from './models.js';

export const MATERIALS = ['나무', '돌', '빛나는 수정', '고대 목재', '이끼'];
const SHAPES = ['box', 'cylinder', 'cone', 'sphere'];

const p = (shape, x, y, z, w, h, d, color, rot_y = 0) => ({ shape, x, y, z, w, h, d, color, rot_y });

export const CATALOG = [
  {
    id: 'hut', name: '오두막', description: '잠잘 수 있는 아늑한 나무 오두막', sleep: true,
    cost: [{ item: '나무', qty: 6 }, { item: '돌', qty: 2 }],
    parts: [
      p('box', 0, 0.15, 0, 4.4, 0.3, 4.4, '#9a9a9a'),
      p('box', 0, 1.5, 0, 4, 2.4, 4, '#c58b55'),
      p('cone', 0, 3.6, 0, 3.6, 1.8, 3.6, '#b5483f', 0.785),
      p('box', 0, 1.1, 2.01, 0.9, 1.6, 0.1, '#6b4426'),
      p('box', 1.2, 1.8, 2.01, 0.7, 0.7, 0.1, '#bfe3ff'),
      p('box', 1.2, 4.0, -0.8, 0.5, 1.4, 0.5, '#8a8a8a'),
    ],
  },
  {
    id: 'bench', name: '벤치', description: '노을 보기 좋은 나무 벤치',
    cost: [{ item: '나무', qty: 2 }],
    parts: [
      p('box', 0, 0.55, 0, 2.2, 0.15, 0.7, '#a8703f'),
      p('box', 0, 1.0, -0.3, 2.2, 0.6, 0.12, '#a8703f'),
      p('box', -0.9, 0.25, 0, 0.15, 0.5, 0.6, '#6b4426'),
      p('box', 0.9, 0.25, 0, 0.15, 0.5, 0.6, '#6b4426'),
    ],
  },
  {
    id: 'lamp', name: '반딧불 등불', description: '밤에 은은하게 빛나는 등불', light: true,
    cost: [{ item: '나무', qty: 1 }, { item: '빛나는 수정', qty: 1 }],
    parts: [
      p('cylinder', 0, 1.2, 0, 0.15, 2.4, 0.15, '#3d3d45'),
      p('box', 0, 2.6, 0, 0.6, 0.6, 0.6, '#ffe9a8'),
      p('cone', 0, 3.1, 0, 0.8, 0.4, 0.8, '#3d3d45', 0.785),
    ],
  },
  {
    id: 'garden', name: '꽃밭', description: '알록달록한 작은 꽃밭',
    cost: [{ item: '나무', qty: 1 }, { item: '이끼', qty: 1 }],
    parts: [
      p('box', 0, 0.1, 0, 3, 0.2, 2, '#6b4a2f'),
      p('sphere', -1, 0.45, -0.5, 0.4, 0.4, 0.4, '#ff6f91'),
      p('sphere', 0, 0.45, 0.4, 0.4, 0.4, 0.4, '#ffd23f'),
      p('sphere', 1, 0.45, -0.3, 0.4, 0.4, 0.4, '#a78bfa'),
      p('sphere', -0.4, 0.45, 0.5, 0.35, 0.35, 0.35, '#ff9f43'),
      p('sphere', 0.6, 0.45, 0.6, 0.35, 0.35, 0.35, '#ffffff'),
    ],
  },
  {
    id: 'well', name: '돌 우물', description: '맑은 물이 솟는 돌 우물',
    cost: [{ item: '돌', qty: 5 }, { item: '나무', qty: 2 }],
    parts: [
      p('cylinder', 0, 0.5, 0, 2.2, 1, 2.2, '#8d8d8d'),
      p('cylinder', 0, 0.98, 0, 1.7, 0.05, 1.7, '#4aa3df'),
      p('box', -1, 1.7, 0, 0.2, 2.2, 0.2, '#7b5234'),
      p('box', 1, 1.7, 0, 0.2, 2.2, 0.2, '#7b5234'),
      p('cone', 0, 3.1, 0, 2.8, 0.8, 1.6, '#b5483f', 0.785),
    ],
  },
  {
    id: 'teahouse', name: '찻집', description: '김이 모락모락 나는 이층 찻집',
    cost: [{ item: '나무', qty: 10 }, { item: '돌', qty: 4 }, { item: '고대 목재', qty: 2 }],
    parts: [
      p('box', 0, 0.15, 0, 6.2, 0.3, 5.2, '#9a9a9a'),
      p('box', 0, 1.6, 0, 5.8, 2.6, 4.8, '#e8d5b0'),
      p('box', 0, 3.1, 0, 6.4, 0.3, 5.4, '#7b5234'),
      p('box', 0, 4.2, 0, 4.4, 1.9, 3.6, '#e8d5b0'),
      p('cone', 0, 6.0, 0, 5, 1.8, 5, '#4f7d5c', 0.785),
      p('box', 0, 1.2, 2.41, 1.2, 1.9, 0.1, '#6b4426'),
      p('box', -1.8, 1.9, 2.41, 1.2, 0.9, 0.1, '#bfe3ff'),
      p('box', 1.8, 1.9, 2.41, 1.2, 0.9, 0.1, '#bfe3ff'),
      p('cylinder', 2.2, 0.6, 3.4, 0.9, 0.1, 0.9, '#a8703f'),
      p('cylinder', 2.2, 0.3, 3.4, 0.12, 0.6, 0.12, '#6b4426'),
    ],
  },
];

const clampNum = (v, lo, hi, d = 0) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const isColor = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);

// Claude가 준 설계도를 안전한 범위로 정리한다.
export function sanitizeBlueprint(bp) {
  const parts = (Array.isArray(bp?.parts) ? bp.parts : []).slice(0, 40).map((q) => ({
    shape: SHAPES.includes(q?.shape) ? q.shape : 'box',
    x: clampNum(q?.x, -4, 4), y: clampNum(q?.y, 0, 9), z: clampNum(q?.z, -4, 4),
    w: clampNum(q?.w, 0.1, 8, 1), h: clampNum(q?.h, 0.05, 8, 1), d: clampNum(q?.d, 0.1, 8, 1),
    rot_y: clampNum(q?.rot_y, -6.3, 6.3),
    color: isColor(q?.color) ? q.color : '#c58b55',
  }));
  const costMap = new Map();
  for (const c of Array.isArray(bp?.cost) ? bp.cost : []) {
    if (MATERIALS.includes(c?.item)) costMap.set(c.item, clampNum(Math.round(c.qty), 1, 20, 1));
  }
  if (!costMap.size) costMap.set('나무', 3);
  return {
    id: `custom-${Date.now().toString(36)}`,
    name: String(bp?.name ?? '맞춤 건물').slice(0, 20),
    description: String(bp?.description ?? '').slice(0, 80),
    sleep: Boolean(bp?.sleep),
    light: Boolean(bp?.light),
    cost: [...costMap].map(([item, qty]) => ({ item, qty })),
    parts: parts.length ? parts : CATALOG[0].parts,
  };
}

export function buildMesh(bp, ghost = false) {
  const g = new THREE.Group();
  let r = 1;
  for (const q of bp.parts) {
    let geo;
    if (q.shape === 'box') geo = new THREE.BoxGeometry(q.w, q.h, q.d);
    else if (q.shape === 'cylinder') geo = new THREE.CylinderGeometry(q.w / 2, q.w / 2, q.h, 14);
    else if (q.shape === 'cone') geo = new THREE.ConeGeometry(q.w / 2, q.h, 4);
    else geo = new THREE.SphereGeometry(0.5, 16, 12);
    const material = ghost
      ? new THREE.MeshBasicMaterial({ color: '#7fdcff', transparent: true, opacity: 0.35, depthWrite: false })
      : mat(q.color, q.color === '#ffe9a8' || q.color === '#bfe3ff' ? { emissive: q.color, emissiveIntensity: 0.25 } : {});
    const m = new THREE.Mesh(geo, material);
    if (q.shape === 'sphere') m.scale.set(q.w, q.h, q.d);
    if (q.shape === 'cone') m.scale.z = q.d / q.w;
    m.position.set(q.x, q.y, q.z);
    m.rotation.y = q.rot_y;
    m.castShadow = !ghost; m.receiveShadow = !ghost;
    g.add(m);
    r = Math.max(r, Math.hypot(q.x, q.z) + Math.max(q.w, q.d) / 2);
  }
  if (bp.light && !ghost) {
    const l = new THREE.PointLight('#ffd27a', 0, 12);
    l.position.y = 2.8; l.userData.nightLight = true;
    g.add(l);
  }
  g.userData.radius = Math.min(r * 0.8, 5);
  return g;
}
