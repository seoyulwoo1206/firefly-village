// 건물 설계도: 부품(parts) 목록으로 표현한다. Claude가 만든 맞춤 설계도도 같은 모양이다.
// 부품은 단순한 덩어리(box·cylinder·sphere…)뿐 아니라 박공지붕·창문·문·울타리 같은 "집 부품"도 있어서
// 몇 줄만으로 제대로 된 집 모양이 나온다. 모든 부품은 (x, y, z)가 가운데, +z가 정면.
import * as THREE from '../vendor/three.mjs';
import { mat } from './models.js';
import { tmat, tone } from './textures.js';
import { compact } from './merge.js';

export const MATERIALS = ['나무', '돌', '빛나는 수정', '고대 목재', '이끼'];
export const SHAPES = ['box', 'cylinder', 'cone', 'sphere', 'gable', 'hip', 'dome', 'round_roof', 'window', 'door', 'fence', 'flowers', 'glow', 'stairs', 'arch'];
export const TEXTURES = ['none', 'brick', 'siding', 'stucco', 'stone', 'plank', 'shingle'];

const WHITE = '#fff8ea'; const DARK = '#6b4426'; const WOOD = '#b07a48'; const STONE = '#a9a49b'; const GLASS = '#bfe3ff';
const LEAF = '#3f9a4a'; const LAMP = '#ffe9a8';
const H = Math.PI / 2;
// p(모양, x, y, z, 폭, 높이, 깊이, 색, { tex 무늬, rot 돌리기, c2 보조 색 })
const p = (shape, x, y, z, w, h, d, color, o = {}) => ({ shape, x, y, z, w, h, d, color, rot_y: o.rot ?? 0, tex: o.tex ?? 'none', color2: o.c2 ?? color });
const ring = (n, r, f, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return f(Math.cos(a) * r, Math.sin(a) * r, a, i); });

export const CATALOG = [
  {
    id: 'hut', name: '오두막', description: '굴뚝과 꽃 창가가 있는 아늑한 나무집 · 잘 수 있어요', sleep: true,
    cost: [{ item: '나무', qty: 6 }, { item: '돌', qty: 2 }],
    parts: [
      p('box', 0, 0.2, 0, 5.0, 0.4, 4.2, STONE, { tex: 'stone' }),
      p('box', 0, 1.7, 0, 4.6, 2.6, 3.8, '#c58b55', { tex: 'plank' }),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => p('cylinder', sx * 2.3, 1.7, sz * 1.9, 0.34, 2.6, 0.34, DARK))),
      p('gable', 0, 3.85, 0, 4.6, 1.7, 3.8, '#cf4638', { c2: '#c58b55' }),
      p('box', 1.35, 4.2, -0.9, 0.7, 2.2, 0.7, STONE, { tex: 'stone' }),
      p('box', 1.35, 5.36, -0.9, 0.9, 0.14, 0.9, '#8d8880'),
      p('door', 0, 1.42, 1.92, 1.0, 2.0, 0.2, '#a8442f', { c2: WHITE }),
      p('window', -1.5, 1.95, 1.92, 0.8, 0.8, 0.2, GLASS, { c2: WHITE }),
      p('window', 1.5, 1.95, 1.92, 0.8, 0.8, 0.2, GLASS, { c2: WHITE }),
      p('window', 2.32, 1.95, 0, 0.8, 0.8, 0.2, GLASS, { c2: WHITE, rot: H }),
      p('window', -2.32, 1.95, 0, 0.8, 0.8, 0.2, GLASS, { c2: WHITE, rot: -H }),
      p('box', -1.5, 1.3, 2.08, 1.0, 0.2, 0.3, DARK), p('flowers', -1.5, 1.4, 2.08, 0.9, 0.3, 0.2, '#ff5f8f', { c2: '#ffd23f' }),
      p('box', 1.5, 1.3, 2.08, 1.0, 0.2, 0.3, DARK), p('flowers', 1.5, 1.4, 2.08, 0.9, 0.3, 0.2, '#ffffff', { c2: '#ff8f2f' }),
      p('stairs', 0, 0.2, 2.45, 1.6, 0.4, 0.7, STONE),
      p('glow', 0.82, 2.6, 2.0, 0.24, 0.3, 0.24, LAMP),
      p('sphere', -2.0, 0.42, 2.5, 1.0, 0.85, 0.9, LEAF), p('sphere', 2.1, 0.36, 2.5, 0.8, 0.7, 0.8, '#4fae58'),
    ],
  },
  {
    id: 'house', name: '벽돌 이층집', description: '파란 지붕 이층 벽돌집 · 잘 수 있어요', sleep: true,
    cost: [{ item: '나무', qty: 12 }, { item: '돌', qty: 8 }],
    parts: [
      p('box', 0, 0.2, 0, 5.6, 0.4, 4.6, STONE, { tex: 'stone' }),
      p('box', 0, 1.75, 0, 5.2, 2.7, 4.2, '#c96a4a', { tex: 'brick' }),
      p('box', 0, 3.18, 0, 5.4, 0.16, 4.4, WHITE),
      p('box', 0, 4.5, 0, 5.2, 2.5, 4.2, '#c96a4a', { tex: 'brick' }),
      p('hip', 0, 6.65, 0, 5.2, 1.8, 4.2, '#3a76d0'),
      p('box', -1.7, 6.9, -0.9, 0.7, 2.0, 0.7, '#a85a3e', { tex: 'brick' }), p('box', -1.7, 7.96, -0.9, 0.9, 0.14, 0.9, '#8d8880'),
      p('door', 0, 1.47, 2.12, 1.1, 2.1, 0.2, '#2f5ea8', { c2: WHITE }),
      p('gable', 0, 2.95, 2.55, 1.9, 0.5, 0.9, '#3a76d0', { c2: WHITE }),
      p('cylinder', -0.82, 1.55, 2.9, 0.14, 2.3, 0.14, WHITE), p('cylinder', 0.82, 1.55, 2.9, 0.14, 2.3, 0.14, WHITE),
      p('stairs', 0, 0.2, 2.75, 1.9, 0.4, 0.9, STONE),
      ...[-1.75, 1.75].map((x) => p('window', x, 1.95, 2.12, 0.9, 1.1, 0.2, GLASS, { c2: WHITE })),
      ...[-1.75, 0, 1.75].map((x) => p('window', x, 4.6, 2.12, 0.9, 1.1, 0.2, GLASS, { c2: WHITE })),
      ...[1.95, 4.6].flatMap((y) => [p('window', 2.62, y, 0, 0.9, 1.1, 0.2, GLASS, { c2: WHITE, rot: H }), p('window', -2.62, y, 0, 0.9, 1.1, 0.2, GLASS, { c2: WHITE, rot: -H })]),
      p('window', 0, 4.6, -2.12, 0.9, 1.1, 0.2, GLASS, { c2: WHITE, rot: Math.PI }),
      p('sphere', -1.9, 0.45, 2.75, 1.1, 0.9, 0.9, LEAF), p('sphere', 1.9, 0.45, 2.75, 1.1, 0.9, 0.9, LEAF),
      p('flowers', -1.9, 0.2, 3.35, 1.2, 0.45, 0.4, '#ff5f8f', { c2: '#ffffff' }), p('flowers', 1.9, 0.2, 3.35, 1.2, 0.45, 0.4, '#ffd23f', { c2: '#ff8f2f' }),
      p('glow', 0.9, 2.45, 2.2, 0.22, 0.3, 0.22, LAMP),
    ],
  },
  {
    id: 'teahouse', name: '찻집', description: '초록 겹지붕에 등불이 걸린 이층 찻집',
    cost: [{ item: '나무', qty: 10 }, { item: '돌', qty: 4 }, { item: '고대 목재', qty: 2 }],
    parts: [
      p('box', 0, 0.2, 0, 6.4, 0.4, 5.2, STONE, { tex: 'stone' }),
      p('box', 0, 1.75, 0, 6.0, 2.7, 4.8, '#f3ead6', { tex: 'stucco' }),
      ...[-3, -1.05, 1.05, 3].map((x) => p('cylinder', x, 1.75, 2.4, 0.26, 2.7, 0.26, DARK)),
      p('cylinder', -3, 1.75, -2.4, 0.26, 2.7, 0.26, DARK), p('cylinder', 3, 1.75, -2.4, 0.26, 2.7, 0.26, DARK),
      p('hip', 0, 3.6, 0, 6.6, 1.0, 5.4, '#2f8a66'),
      p('box', 0, 4.9, 0, 4.2, 2.0, 3.4, '#f3ead6', { tex: 'stucco' }),
      p('hip', 0, 6.7, 0, 4.4, 1.6, 3.6, '#2f8a66'),
      p('sphere', 0, 7.62, 0, 0.34, 0.34, 0.34, '#ffd23f'),
      p('door', 0, 1.5, 2.42, 1.6, 2.2, 0.2, '#8a5a3a', { c2: DARK }),
      p('window', -2.05, 1.9, 2.42, 1.2, 1.0, 0.2, '#ffe9c0', { c2: DARK }), p('window', 2.05, 1.9, 2.42, 1.2, 1.0, 0.2, '#ffe9c0', { c2: DARK }),
      p('window', -1.0, 4.95, 1.72, 0.9, 0.9, 0.2, '#ffe9c0', { c2: DARK }), p('window', 1.0, 4.95, 1.72, 0.9, 0.9, 0.2, '#ffe9c0', { c2: DARK }),
      p('window', 3.02, 1.9, 0, 1.2, 1.0, 0.2, '#ffe9c0', { c2: DARK, rot: H }), p('window', -3.02, 1.9, 0, 1.2, 1.0, 0.2, '#ffe9c0', { c2: DARK, rot: -H }),
      p('glow', -1.15, 2.6, 2.8, 0.34, 0.5, 0.34, '#ff8a5a'), p('glow', 1.15, 2.6, 2.8, 0.34, 0.5, 0.34, '#ff8a5a'),
      p('stairs', 0, 0.2, 2.95, 2.2, 0.4, 0.7, STONE),
      p('cylinder', 2.6, 0.78, 3.6, 1.0, 0.1, 1.0, WOOD), p('cylinder', 2.6, 0.38, 3.6, 0.14, 0.76, 0.14, DARK),
      p('cylinder', 1.9, 0.24, 3.75, 0.42, 0.48, 0.42, '#d9a05a'), p('cylinder', 3.3, 0.24, 3.45, 0.42, 0.48, 0.42, '#d9a05a'),
      p('sphere', 2.6, 0.95, 3.6, 0.3, 0.26, 0.3, '#ffffff'),
      p('cylinder', -2.5, 0.55, 3.4, 0.1, 1.1, 0.1, DARK), p('box', -2.5, 1.2, 3.4, 1.0, 0.6, 0.08, '#e9c27a'),
    ],
  },
  {
    id: 'gazebo', name: '정자', description: '둥근 지붕 아래 쉬어 가는 정자 · 밤에 등불이 켜져요', light: true,
    cost: [{ item: '나무', qty: 8 }, { item: '돌', qty: 4 }, { item: '빛나는 수정', qty: 1 }],
    parts: [
      p('cylinder', 0, 0.2, 0, 5.0, 0.4, 5.0, STONE, { tex: 'stone' }),
      p('stairs', 0, 0.2, 2.7, 1.5, 0.4, 0.6, STONE),
      ...ring(6, 2.1, (x, z) => p('cylinder', x, 1.7, z, 0.22, 2.6, 0.22, WHITE)),
      p('cylinder', 0, 3.08, 0, 4.7, 0.18, 4.7, WHITE),
      p('round_roof', 0, 3.97, 0, 5.0, 1.6, 5.0, '#d9534a'),
      p('glow', 0, 4.95, 0, 0.3, 0.36, 0.3, LAMP),
      p('glow', 0, 2.55, 0, 0.42, 0.52, 0.42, LAMP), p('cylinder', 0, 2.92, 0, 0.04, 0.3, 0.04, DARK),
      ...[30, 150, 210, 270, 330].map((deg) => { const a = (deg * Math.PI) / 180; return p('fence', Math.cos(a) * 1.82, 0.82, Math.sin(a) * 1.82, 2.0, 0.84, 0.1, WHITE, { rot: H - a }); }),
      p('box', 0, 0.85, -1.25, 1.9, 0.12, 0.5, WOOD), p('box', -0.8, 0.6, -1.25, 0.12, 0.4, 0.4, DARK), p('box', 0.8, 0.6, -1.25, 0.12, 0.4, 0.4, DARK),
    ],
  },
  {
    id: 'well', name: '돌 우물', description: '두레박이 달린 맑은 돌 우물',
    cost: [{ item: '돌', qty: 5 }, { item: '나무', qty: 2 }],
    parts: [
      p('cylinder', 0, 0.5, 0, 2.2, 1.0, 2.2, STONE, { tex: 'stone' }),
      p('cylinder', 0, 1.04, 0, 2.45, 0.12, 2.45, '#8d8880'),
      p('cylinder', 0, 1.06, 0, 1.75, 0.1, 1.75, '#4aa3df'),
      p('box', -1.0, 2.0, 0, 0.2, 1.9, 0.2, DARK), p('box', 1.0, 2.0, 0, 0.2, 1.9, 0.2, DARK),
      p('box', 0, 2.55, 0, 2.0, 0.14, 0.14, DARK),
      p('box', 0, 2.1, 0, 0.05, 0.9, 0.05, '#d9c9a0'), p('cylinder', 0, 1.55, 0, 0.46, 0.4, 0.46, WOOD),
      p('gable', 0, 3.4, 0, 2.8, 0.9, 1.7, '#cf4638', { c2: DARK }),
      p('sphere', -1.35, 0.3, 0.75, 0.8, 0.6, 0.7, LEAF), p('flowers', 1.3, 0, 0.8, 0.8, 0.45, 0.6, '#ffd23f', { c2: '#ffffff' }),
    ],
  },
  {
    id: 'fountain', name: '분수', description: '물줄기가 솟는 돌 분수 · 밤에 은은히 빛나요', light: true,
    cost: [{ item: '돌', qty: 8 }, { item: '빛나는 수정', qty: 1 }],
    parts: [
      p('cylinder', 0, 0.35, 0, 4.0, 0.7, 4.0, STONE, { tex: 'stone' }),
      p('cylinder', 0, 0.74, 0, 4.25, 0.12, 4.25, '#d8d2c4'),
      p('cylinder', 0, 0.76, 0, 3.55, 0.1, 3.55, '#59b7ea'),
      p('cylinder', 0, 1.3, 0, 0.5, 1.4, 0.5, '#d8d2c4'),
      p('cylinder', 0, 2.05, 0, 1.7, 0.2, 1.7, '#d8d2c4'), p('cylinder', 0, 2.12, 0, 1.4, 0.1, 1.4, '#59b7ea'),
      p('cylinder', 0, 2.45, 0, 0.3, 0.6, 0.3, '#d8d2c4'), p('sphere', 0, 2.85, 0, 0.5, 0.45, 0.5, '#d8d2c4'),
      p('glow', 0, 3.2, 0, 0.26, 0.4, 0.26, '#aee6ff'),
      ...ring(6, 0.72, (x, z) => p('cylinder', x, 1.45, z, 0.07, 1.3, 0.07, '#bfe9ff')),
    ],
  },
  {
    id: 'garden', name: '꽃밭', description: '울타리를 두른 알록달록 꽃밭',
    cost: [{ item: '나무', qty: 1 }, { item: '이끼', qty: 1 }],
    parts: [
      p('box', 0, 0.12, 0, 3.4, 0.24, 2.4, '#7a5234'),
      p('box', 0, 0.26, 0, 3.0, 0.06, 2.0, '#4f3521'),
      p('flowers', -1.0, 0.28, 0.05, 0.9, 0.5, 1.7, '#ff5f8f', { c2: '#ffffff' }),
      p('flowers', 0, 0.28, 0.05, 0.9, 0.55, 1.7, '#ffd23f', { c2: '#ff8f2f' }),
      p('flowers', 1.0, 0.28, 0.05, 0.9, 0.5, 1.7, '#a78bfa', { c2: '#7fd0ff' }),
      p('fence', 0, 0.5, -1.28, 3.5, 0.8, 0.1, WHITE),
      p('fence', -1.78, 0.5, 0, 2.5, 0.8, 0.1, WHITE, { rot: H }), p('fence', 1.78, 0.5, 0, 2.5, 0.8, 0.1, WHITE, { rot: H }),
      p('sphere', -1.45, 0.5, -0.9, 0.7, 0.6, 0.6, LEAF), p('sphere', 1.45, 0.5, -0.9, 0.7, 0.6, 0.6, LEAF),
    ],
  },
  {
    id: 'bench', name: '벤치', description: '노을 보기 좋은 나무 벤치',
    cost: [{ item: '나무', qty: 2 }],
    parts: [
      ...[-0.22, 0, 0.22].map((z) => p('box', 0, 0.55, z, 2.2, 0.08, 0.19, WOOD)),
      p('box', 0, 0.95, -0.36, 2.2, 0.16, 0.08, WOOD), p('box', 0, 1.2, -0.38, 2.2, 0.16, 0.08, WOOD),
      ...[-1, 1].flatMap((s) => [
        p('box', s * 1.0, 0.27, 0.25, 0.12, 0.54, 0.12, DARK), p('box', s * 1.0, 0.66, -0.36, 0.12, 1.32, 0.12, DARK),
        p('box', s * 1.0, 0.82, -0.05, 0.14, 0.08, 0.74, DARK),
      ]),
    ],
  },
  {
    id: 'lamp', name: '반딧불 등불', description: '밤에 은은하게 빛나는 가로등', light: true,
    cost: [{ item: '나무', qty: 1 }, { item: '빛나는 수정', qty: 1 }],
    parts: [
      p('cylinder', 0, 0.12, 0, 0.6, 0.24, 0.6, '#3d3d45'), p('cylinder', 0, 0.34, 0, 0.36, 0.2, 0.36, '#3d3d45'),
      p('cylinder', 0, 1.6, 0, 0.14, 2.6, 0.14, '#3d3d45'),
      p('cylinder', 0, 2.94, 0, 0.5, 0.08, 0.5, '#3d3d45'),
      p('glow', 0, 3.24, 0, 0.42, 0.52, 0.42, LAMP),
      p('round_roof', 0, 3.68, 0, 0.7, 0.36, 0.7, '#3d3d45'), p('sphere', 0, 3.9, 0, 0.12, 0.12, 0.12, '#3d3d45'),
    ],
  },
  {
    id: 'fence', name: '나무 울타리', description: '마당을 두르는 하얀 울타리 한 칸',
    cost: [{ item: '나무', qty: 1 }],
    parts: [p('fence', 0, 0.5, 0, 3.0, 0.95, 0.1, WHITE)],
  },
  {
    id: 'arch', name: '꽃 아치', description: '꽃 덩굴이 감긴 정원 아치',
    cost: [{ item: '나무', qty: 3 }, { item: '이끼', qty: 1 }],
    parts: [
      p('arch', 0, 1.5, 0, 2.6, 3.0, 0.22, WHITE),
      ...[0.15, 0.5, 0.9, 1.3, 1.75, 2.2, 2.65, 3.0].flatMap((a, i) => {
        const R = 1.2; const x = Math.cos(a) * R; const y = 1.8 + Math.sin(a) * R;
        return [p('sphere', x, y, 0.1, 0.42, 0.36, 0.36, i % 2 ? '#4fae58' : LEAF), p('sphere', x * 1.02, y + 0.08, 0.2, 0.2, 0.18, 0.18, ['#ff5f8f', '#ffffff', '#ffd23f', '#ff8f2f'][i % 4])];
      }),
      p('sphere', -1.2, 1.2, 0.1, 0.4, 0.5, 0.34, LEAF), p('sphere', 1.2, 1.2, 0.1, 0.4, 0.5, 0.34, LEAF),
      p('flowers', -1.2, 0, 0.2, 0.7, 0.45, 0.6, '#ff5f8f', { c2: '#ffffff' }), p('flowers', 1.2, 0, 0.2, 0.7, 0.45, 0.6, '#ffd23f', { c2: '#ff8f2f' }),
    ],
  },
];

const clampNum = (v, lo, hi, d = 0) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const isColor = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);

// Claude가 준 설계도를 안전한 범위로 정리한다.
export function sanitizeBlueprint(bp) {
  const parts = (Array.isArray(bp?.parts) ? bp.parts : []).slice(0, 60).map((q) => {
    const color = isColor(q?.color) ? q.color : '#c58b55';
    return {
      shape: SHAPES.includes(q?.shape) ? q.shape : 'box',
      x: clampNum(q?.x, -4, 4), y: clampNum(q?.y, 0, 9), z: clampNum(q?.z, -4, 4),
      w: clampNum(q?.w, 0.1, 8, 1), h: clampNum(q?.h, 0.05, 8, 1), d: clampNum(q?.d, 0.1, 8, 1),
      rot_y: clampNum(q?.rot_y, -6.3, 6.3),
      color, color2: isColor(q?.color2) ? q.color2 : color,
      tex: TEXTURES.includes(q?.tex) ? q.tex : 'none',
    };
  });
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

// ---------- 재질 ----------
// 창유리와 등불은 밤에 밝아진다. 색마다 하나씩 만들어 두고 setBuildNight로 한꺼번에 밝기를 바꾼다.
const glassMats = new Map(); const glowMats = new Map();
let nightK = 0;
function glassMat(color) {
  let m = glassMats.get(color);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.15, metalness: 0.1, emissive: '#ffc86a', emissiveIntensity: nightK * 1.5 }); glassMats.set(color, m); }
  return m;
}
function glowMat(color) {
  let m = glowMats.get(color);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35 + nightK * 1.2 }); glowMats.set(color, m); }
  return m;
}
export function setBuildNight(n) {
  if (Math.abs(n - nightK) < 0.01) return;
  nightK = n;
  for (const m of glassMats.values()) m.emissiveIntensity = n * 1.5;
  for (const m of glowMats.values()) m.emissiveIntensity = 0.35 + n * 1.2;
}
const brass = () => mat('#ffd23f', { metalness: 0.7, roughness: 0.3 });

function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// 네 면이 경사진 지붕 (네모 바닥 W×D, 높이 h). 길쭉하면 용마루가 생긴다.
function hipGeometry(W, D, h) {
  const rx = Math.max(0, (W - D) / 2); const rz = Math.max(0, (D - W) / 2);
  const a = [-W / 2, 0, D / 2]; const b = [W / 2, 0, D / 2]; const c = [W / 2, 0, -D / 2]; const d = [-W / 2, 0, -D / 2];
  const t1 = [-rx, h, rz]; const t2 = [rx, h, rz]; const t3 = [rx, h, -rz]; const t4 = [-rx, h, -rz];
  const tris = [
    a, b, t2, a, t2, t1, // 앞
    b, c, t3, b, t3, t2, // 오른쪽
    c, d, t4, c, t4, t3, // 뒤
    d, a, t1, d, t1, t4, // 왼쪽
    a, d, c, a, c, b, // 바닥
  ];
  const pos = [];
  for (let i = 0; i < tris.length; i += 3) {
    const [A, B, C] = [tris[i], tris[i + 1], tris[i + 2]];
    const ux = B[0] - A[0]; const uy = B[1] - A[1]; const uz = B[2] - A[2]; const vx = C[0] - A[0]; const vy = C[1] - A[1]; const vz = C[2] - A[2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-6) continue; // 넓이 없는 세모는 뺀다
    pos.push(...A, ...B, ...C);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// ---------- 부품 하나를 그린다 ----------
// k: 부품 자리(가운데)에 놓인 그룹. M(색, 무늬): 재질 (설치 미리보기일 때는 전부 반투명 한 가지).
const BUILD = {
  box(k, q, M) { k.add(new THREE.Mesh(new THREE.BoxGeometry(q.w, q.h, q.d), M(q.color, q.tex, q))); },
  cylinder(k, q, M) { k.add(new THREE.Mesh(new THREE.CylinderGeometry(q.w / 2, q.w / 2, q.h, q.w > 1.5 ? 28 : 16), M(q.color, q.tex, q))); },
  cone(k, q, M) {
    const roofy = q.w >= 1.5 && q.y > 1.2 && q.tex === 'none';
    const m = new THREE.Mesh(new THREE.ConeGeometry(q.w / 2, q.h, 4), M(q.color, roofy ? 'shingle' : q.tex));
    m.scale.z = q.d / q.w; k.add(m);
  },
  sphere(k, q, M) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), M(q.color, q.tex, q)); m.scale.set(q.w, q.h, q.d); k.add(m); },
  glow(k, q, M) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), M(q.color, 'glow')); m.scale.set(q.w, q.h, q.d); k.add(m); },
  dome(k, q, M) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(q.color, q.tex));
    m.scale.set(q.w, q.h * 2, q.d); m.position.y = -q.h / 2; k.add(m);
  },
  round_roof(k, q, M) {
    const big = Math.max(q.w, q.d) >= 1.5; const over = big ? 0.25 : 0;
    // 면을 각지게 해야 기와 무늬가 면마다 제대로 펴진다
    let geo = new THREE.ConeGeometry(q.w / 2 + over, q.h, big ? 12 : 16);
    if (big) { const flat = geo.toNonIndexed(); geo.dispose(); flat.computeVertexNormals(); geo = flat; }
    const m = new THREE.Mesh(geo, M(q.color, big && q.tex === 'none' ? 'shingle' : q.tex));
    m.scale.z = q.d / q.w; k.add(m);
    if (big) { const e = new THREE.Mesh(new THREE.CylinderGeometry(q.w / 2 + over, q.w / 2 + over, 0.1, 12), M(tone(q.color, -0.14))); e.scale.z = q.d / q.w; e.position.y = -q.h / 2 - 0.04; k.add(e); }
  },
  hip(k, q, M) {
    const big = Math.max(q.w, q.d) >= 1.5; const over = big ? 0.3 : 0;
    const m = new THREE.Mesh(hipGeometry(q.w + over * 2, q.d + over * 2, q.h), M(q.color, big && q.tex === 'none' ? 'shingle' : q.tex));
    m.position.y = -q.h / 2; k.add(m);
    if (big) { const e = new THREE.Mesh(new THREE.BoxGeometry(q.w + over * 2, 0.12, q.d + over * 2), M(tone(q.color, -0.14))); e.position.y = -q.h / 2 - 0.05; k.add(e); }
  },
  // 박공지붕: 용마루가 x 방향. 세모난 벽(color2) 위에 지붕 판 두 장(color)
  gable(k, q, M) {
    const big = Math.max(q.w, q.d) >= 1.5; const over = big ? 0.32 : 0.12; const t = big ? 0.16 : 0.08;
    const a = q.d / 2; const rh = q.h; const th = Math.atan2(rh, a);
    const s = new THREE.Shape(); s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(0, rh); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: q.w, bevelEnabled: false }); geo.translate(0, -rh / 2, -q.w / 2); geo.rotateY(H);
    k.add(new THREE.Mesh(geo, M(q.color2 === q.color ? tone(q.color, 0.2, -0.2) : q.color2)));
    const L = Math.hypot(a, rh) + over; const len = q.w + over * 2;
    const roof = M(q.color, big && q.tex === 'none' ? 'shingle' : q.tex);
    for (const sd of [-1, 1]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(len, t, L), roof);
      slab.position.set(0, rh / 2 - (L / 2) * Math.sin(th) + t * 0.6, sd * (L / 2) * Math.cos(th)); slab.rotation.x = sd * th; k.add(slab);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(t * 0.75, t * 0.75, len + 0.06, 10), M(tone(q.color, -0.14)));
    cap.rotation.z = H; cap.position.y = rh / 2 + t * 0.75; k.add(cap);
  },
  // 창문: +z를 보는 틀(color2) + 유리(color) + 창살 + 창턱
  window(k, q, M) {
    const { w, h } = q; const frame = M(q.color2 === q.color ? WHITE : q.color2);
    const add = (bw, bh, bd, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); b.position.set(x, y, z); k.add(b); };
    add(w + 0.24, h + 0.24, 0.1, frame);
    add(w, h, 0.14, M(q.color, 'glass'), 0, 0, 0.01);
    add(0.06, h, 0.18, frame, 0, 0, 0.01);
    if (h > 0.6) add(w, 0.06, 0.18, frame, 0, 0, 0.01);
    add(w + 0.44, 0.09, 0.28, frame, 0, -h / 2 - 0.16, 0.09);
  },
  // 문: +z를 보는 틀(color2) + 문짝(color) + 작은 창 + 손잡이
  door(k, q, M) {
    const { w, h } = q; const frame = M(q.color2 === q.color ? WHITE : q.color2);
    const add = (bw, bh, bd, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); b.position.set(x, y, z); k.add(b); };
    add(w + 0.3, h + 0.16, 0.12, frame, 0, 0.08, 0);
    add(w, h, 0.18, M(q.color), 0, 0, 0.01);
    const n = w > 1.4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const cx = n === 2 ? (i ? 1 : -1) * w / 4 : 0; const lw = w / n;
      if (h > 1.4) add(lw - 0.3, h * 0.26, 0.22, M(GLASS, 'glass'), cx, h * 0.24, 0.01);
      add(lw - 0.3, h * 0.34, 0.22, M(tone(q.color, 0.1)), cx, -h * 0.2, 0.01);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M('#ffd23f', 'brass')); knob.position.set(n === 2 ? (i ? 0.12 : -0.12) : w / 2 - 0.18, -0.02, 0.13); k.add(knob);
    }
    if (n === 2) add(0.05, h, 0.2, frame, 0, 0, 0.01);
  },
  // 울타리: x 방향으로 길이 w, 높이 h
  fence(k, q, M) {
    const { w, h } = q; const m = M(q.color, q.tex);
    const n = Math.max(1, Math.round(w / 0.75));
    for (let i = 0; i <= n; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, h, 0.11), m); post.position.x = -w / 2 + (w * i) / n; k.add(post);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 4), m); tip.rotation.y = Math.PI / 4; tip.position.set(-w / 2 + (w * i) / n, h / 2 + 0.07, 0); k.add(tip);
    }
    for (const yy of [h * 0.28, -h * 0.18]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, 0.06), m); r.position.y = yy; k.add(r); }
  },
  // 꽃 무더기: y가 바닥. w×d 안에 꽃(color, color2)이 줄기 위에 핀다
  flowers(k, q, M) {
    const R = seeded(Math.round((q.x * 31 + q.z * 17 + q.w * 7 + q.y * 3) * 100) + 11);
    const n = Math.max(3, Math.min(22, Math.round(q.w * q.d * 5 + 2)));
    const stem = M('#3f8f3f'); const leaf = M(LEAF); const petals = [M(q.color), M(q.color2 === q.color ? '#ffffff' : q.color2)]; const eye = M('#ffd23f');
    for (let i = 0; i < n; i++) {
      const x = (R() - 0.5) * q.w * 0.9; const z = (R() - 0.5) * q.d * 0.9; const hh = q.h * (0.7 + R() * 0.45);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, hh, 5), stem); s.position.set(x, hh / 2, z); k.add(s);
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), petals[i % 2]); f.scale.y = 0.6; f.position.set(x, hh, z); k.add(f);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), eye); e.position.set(x, hh + 0.06, z); k.add(e);
      if (i % 2 === 0) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 5), leaf); l.scale.y = 0.5; l.position.set(x + 0.08, hh * 0.35, z + 0.05); k.add(l); }
    }
  },
  // 계단: 뒤(-z)로 갈수록 높아진다
  stairs(k, q, M) {
    const n = Math.max(2, Math.min(12, Math.round(q.h / 0.2))); const m = M(q.color, q.tex === 'none' ? 'plain' : q.tex);
    for (let i = 0; i < n; i++) {
      const sh = ((i + 1) * q.h) / n; const sd = q.d / n;
      const b = new THREE.Mesh(new THREE.BoxGeometry(q.w, sh, sd), m); b.position.set(0, -q.h / 2 + sh / 2, q.d / 2 - (i + 0.5) * sd); k.add(b);
    }
  },
  // 아치: xy 평면에 선 반원 + 두 다리. w 폭, h 전체 높이, d 굵기
  arch(k, q, M) {
    const t = Math.min(q.d, q.w * 0.3) / 2; const R = q.w / 2 - t; const leg = Math.max(0.05, q.h - R - t); const m = M(q.color, q.tex);
    const top = new THREE.Mesh(new THREE.TorusGeometry(R, t, 8, 18, Math.PI), m); top.position.y = -q.h / 2 + leg; k.add(top);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(t, t, leg, 10), m); l.position.set(s * R, -q.h / 2 + leg / 2, 0); k.add(l); }
  },
};
const FLAT = new Set(['window', 'door', 'fence', 'arch']); // 얇은 부품: 자리 차지는 폭만

// 설계도 → 3D 모양. ghost면 놓을 자리를 보여 주는 반투명 모양.
export function buildMesh(bp, ghost = false) {
  const g = new THREE.Group();
  const ghostMat = ghost ? new THREE.MeshLambertMaterial({ color: '#7fdcff', emissive: '#2a6f9a', transparent: true, opacity: 0.62 }) : null;
  const M = (color, tex = 'none') => {
    if (ghost) return ghostMat;
    if (tex === 'glass') return glassMat(color);
    if (tex === 'glow') return glowMat(color);
    if (tex === 'brass') return brass();
    if (tex && tex !== 'none' && tex !== 'plain') return tmat(color, tex);
    // 예전 설계도: 이 두 색은 창과 등불로 썼다
    if (color === '#bfe3ff') return glassMat(color);
    if (color === '#ffe9a8') return glowMat(color);
    return mat(color);
  };
  let r = 1; let top = 0; let lampY = 0;
  for (const q of bp.parts) {
    const k = new THREE.Group();
    k.position.set(q.x, q.y, q.z); k.rotation.y = q.rot_y ?? 0;
    (BUILD[q.shape] ?? BUILD.box)(k, { tex: 'none', color2: q.color, ...q }, M);
    k.traverse((o) => { if (o.isMesh) { o.castShadow = !ghost; o.receiveShadow = !ghost; } });
    g.add(k);
    r = Math.max(r, Math.hypot(q.x, q.z) + (FLAT.has(q.shape) ? q.w : Math.max(q.w, q.d)) / 2);
    top = Math.max(top, q.y + (q.shape === 'flowers' ? q.h : q.h / 2));
    if (q.shape === 'glow' || q.color === '#ffe9a8') lampY = Math.max(lampY, q.y);
  }
  compact(g);
  if (bp.light && !ghost) {
    const l = new THREE.PointLight('#ffd27a', 0, 12);
    l.position.y = lampY || 2.8; l.userData.nightLight = true;
    g.add(l);
  }
  g.userData.radius = Math.min(r * 0.8, 5);
  g.userData.top = top;
  return g;
}
