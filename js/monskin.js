// Tripo AI로 만든 몬스터 모델을 예전 몬스터 자리에 입힌다.
// 모델은 통짜 한 덩어리라서, 처음 읽을 때 "다리·날개·갓" 같은 부위를 위치로 찾아 뼈를 심고 그 뼈를 흔들어 움직인다.
// 변종(불·얼음·그림자…)은 같은 모델에 색만 돌려서 쓴다. 파일을 못 받으면 예전 모습 그대로 나온다.
import * as THREE from '../vendor/three.mjs';
import { cloneSkinned } from '../vendor/three-gltf.mjs';
import { loadModel, skinsOff } from './skin.js';
import { versioned } from './ver.js';

const asset = (f) => versioned(new URL(`../assets/chars/${f}`, import.meta.url).href);
const HIDDEN_LAYER = 31;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const X = new THREE.Vector3(1, 0, 0); const Y = new THREE.Vector3(0, 1, 0); const Z = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion(); const _q2 = new THREE.Quaternion(); const _v = new THREE.Vector3();

// ---------- 색 돌리기 ----------
// 텍스처 색에 3x3 행렬을 곱한다: 색상 돌리기 + 채도 + 밝기 (또는 회색 몸에 색 입히기)
class MonMat extends THREE.MeshStandardMaterial {
  constructor(p) {
    super(p);
    this.tintM = new THREE.Matrix3();
    this.tintS = new THREE.Vector2(0.3, 0.55); // 이만큼 색이 진한 곳만 바꾼다 (흰 눈·크림색 기둥·뿔은 그대로)
    this.onBeforeCompile = (sh) => {
      sh.uniforms.uTintM = { value: this.tintM }; sh.uniforms.uTintS = { value: this.tintS };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform mat3 uTintM; uniform vec2 uTintS;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n\t{ float mx = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ); float mn = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) );\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, clamp( uTintM * diffuseColor.rgb, 0.0, 1.0 ), smoothstep( uTintS.x, uTintS.y, ( mx - mn ) / max( mx, 0.001 ) ) ); }');
    };
  }
  copy(src) { super.copy(src); if (src.tintM && this.tintM) { this.tintM.copy(src.tintM); this.tintS.copy(src.tintS); } return this; }
  customProgramCacheKey() { return 'fv-mon-tint'; }
}
const LW = [0.2126, 0.7152, 0.0722];
const lum = (c) => c.r * LW[0] + c.g * LW[1] + c.b * LW[2];
function hueMat(rad) {
  const c = Math.cos(rad); const s = Math.sin(rad);
  return new THREE.Matrix3().set(
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  );
}
function satMat(k) {
  return new THREE.Matrix3().set(
    0.213 + 0.787 * k, 0.715 - 0.715 * k, 0.072 - 0.072 * k,
    0.213 - 0.213 * k, 0.715 + 0.285 * k, 0.072 - 0.072 * k,
    0.213 - 0.213 * k, 0.715 - 0.715 * k, 0.072 + 0.928 * k,
  );
}
// base: 모델의 대표 색, target: 바꾸고 싶은 색
function tintMatrix(base, target, mode) {
  const B = new THREE.Color(base); const T = new THREE.Color(target);
  if (mode === 'colorize') { // 회색 바위: 밝기는 살리고 색만 입힌다
    const k = 0.8; const lb = Math.max(0.02, lum(B)); const m = new THREE.Matrix3(); const e = m.elements; const t = [T.r, T.g, T.b];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) e[c * 3 + r] = (r === c ? 1 - k : 0) + k * Math.min(2.2, t[r] / lb) * LW[c];
    return m;
  }
  const hb = B.getHSL({}, THREE.SRGBColorSpace); const ht = T.getHSL({}, THREE.SRGBColorSpace);
  const gray = ht.s < 0.08; const h0 = gray ? 0 : (ht.h - hb.h) * Math.PI * 2;
  // 대표 색이 목표 색에 가장 가깝게 가는 조합을 찾는다 (색상 조금, 채도, 밝기)
  const b = [B.r, B.g, B.b]; const tg = [T.r, T.g, T.b].map((v) => v ** 0.45); const lt = lum(T);
  let best = null; let be = Infinity;
  for (let i = gray ? 0 : -8; i <= (gray ? 0 : 8); i++) for (let j = 0; j < 24; j++) {
    const M = satMat(0.08 * 1.17 ** j).multiply(hueMat(h0 + i * 0.09)); const e = M.elements;
    const c = [0, 1, 2].map((r) => e[r] * b[0] + e[3 + r] * b[1] + e[6 + r] * b[2]);
    const kl = Math.min(2.5, Math.max(0.25, lt / Math.max(1e-3, c[0] * LW[0] + c[1] * LW[1] + c[2] * LW[2])));
    let err = i * i * 0.0015;
    for (let r = 0; r < 3; r++) err += (Math.min(1, Math.max(0, c[r] * kl)) ** 0.45 - tg[r]) ** 2;
    if (err < be) { be = err; best = M.multiplyScalar(kl); }
  }
  return best;
}

// ---------- 종류마다: 크기, 대표 색, 뼈 심는 법 ----------
// 좌표는 모델 원본 단위(가장 긴 쪽이 1, 발바닥이 y=0, 얼굴은 +z). size를 곱하면 게임 크기가 된다.
function kmeansDirs(pts, k, start = 0) {
  let dirs = Array.from({ length: k }, (_, i) => { const a = start + (i / k) * Math.PI * 2; return [Math.sin(a), Math.cos(a)]; });
  for (let it = 0; it < 12; it++) {
    const acc = dirs.map(() => [0, 0, 0]);
    for (const [x, z] of pts) { let b = 0; let bd = -2; dirs.forEach((d, i) => { const dot = d[0] * x + d[1] * z; if (dot > bd) { bd = dot; b = i; } }); acc[b][0] += x; acc[b][1] += z; acc[b][2]++; }
    dirs = acc.filter((a) => a[2] > 0).map((a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; });
  }
  return dirs;
}
const RIGS = {
  // 젤리: 위쪽이 한 박자 늦게 따라오며 출렁인다
  slime() { return { bones: [{ name: 'top', at: [0, 0.08, 0] }], skin: (x, y) => [[1, ss(0.08, 0.6, y) * 0.85]] }; },
  // 거미: 몸통 밖으로 뻗은 다리 여덟 개를 방향으로 나눈다
  spider(raw, n) {
    let cx = 0; let cz = 0; let c = 0;
    for (let i = 0; i < n; i++) if (raw[i * 3 + 1] > 0.38) { cx += raw[i * 3]; cz += raw[i * 3 + 2]; c++; }
    cx /= c || 1; cz /= c || 1;
    const far = [];
    for (let i = 0; i < n; i++) { const x = raw[i * 3] - cx; const z = raw[i * 3 + 2] - cz; const r = Math.hypot(x, z); if (r > 0.33) far.push([x / r, z / r]); }
    const dirs = kmeansDirs(far, 8, Math.PI / 8);
    return {
      bones: dirs.map((d, i) => ({ name: `leg${i}`, at: [cx + d[0] * 0.26, 0.24, cz + d[1] * 0.26], data: { dx: d[0], dz: d[1], phase: (i % 2) * Math.PI + i * 0.4 } })),
      skin: (x, y, z) => {
        const rx = x - cx; const rz = z - cz; const r = Math.hypot(rx, rz); const w = ss(0.275, 0.35, r); if (w <= 0) return [];
        let b = 0; let bd = -2; dirs.forEach((d, i) => { const dot = (d[0] * rx + d[1] * rz) / r; if (dot > bd) { bd = dot; b = i; } });
        return [[1 + b, w]];
      },
    };
  },
  // 박쥐: 몸 양옆 날개
  bat() {
    return {
      bones: [{ name: 'wingR', at: [0.2, 0.36, 0] }, { name: 'wingL', at: [-0.2, 0.36, 0] }],
      skin: (x) => { const w = ss(0.2, 0.27, Math.abs(x)); return w > 0 ? [[x > 0 ? 1 : 2, w]] : []; },
    };
  },
  // 버섯: 갓이 따로 끄덕인다
  shroom() {
    return { bones: [{ name: 'cap', at: [0, 0.42, 0] }], skin: (x, y, z) => [[1, Math.max(ss(0.38, 0.46, y), ss(0.28, 0.34, Math.hypot(x, z)))]] };
  },
  // 딱정벌레: 짧은 다리 여섯 개
  beetle(raw, n) {
    const guess = []; for (const sx of [1, -1]) for (const gz of [-0.33, -0.1, 0.15]) guess.push([sx * 0.22, gz]);
    const cen = guess.map(([gx, gz]) => {
      let ax = 0; let az = 0; let c = 0;
      for (let i = 0; i < n; i++) if (raw[i * 3 + 1] < 0.06 && Math.hypot(raw[i * 3] - gx, raw[i * 3 + 2] - gz) < 0.11) { ax += raw[i * 3]; az += raw[i * 3 + 2]; c++; }
      return c ? [ax / c, az / c] : [gx, gz];
    });
    return {
      bones: cen.map((p, i) => ({ name: `leg${i}`, at: [p[0], 0.15, p[1]], data: { phase: (i % 2 ? Math.PI : 0) + (i >= 3 ? Math.PI : 0) } })),
      skin: (x, y, z) => {
        const wy = ss(0.16, 0.09, y); if (wy <= 0) return [];
        let b = 0; let bd = 9; cen.forEach((p, i) => { const d = Math.hypot(x - p[0], z - p[1]); if (d < bd) { bd = d; b = i; } });
        const w = wy * ss(0.13, 0.08, bd); return w > 0 ? [[1 + b, w]] : [];
      },
    };
  },
  // 도깨비불: 머리 위 불꽃, 아래 꼬리, 양옆 방울
  wisp() {
    return {
      bones: [{ name: 'flame', at: [0, 0.76, 0] }, { name: 'tail', at: [0, 0.2, 0] }, { name: 'orbR', at: [0.3, 0.5, 0] }, { name: 'orbL', at: [-0.3, 0.5, 0] }],
      skin: (x, y) => {
        const out = []; const f = ss(0.74, 0.9, y); const t = ss(0.2, 0.05, y); const o = ss(0.27, 0.33, Math.abs(x)) * (1 - f) * (1 - t);
        if (f > 0) out.push([1, f]); if (t > 0) out.push([2, t]); if (o > 0) out.push([x > 0 ? 3 : 4, o]);
        return out;
      },
    };
  },
};

const DEFS = {
  slime: { file: 'slime.glb', size: 2.3, base: '#59d8c1', key: 'color', crownY: 1.38 },
  spider: { file: 'spider.glb', size: 2.9, base: '#3c247f', key: 'base' },
  bat: { file: 'bat.glb', size: 2.3, base: '#773038', key: 'base', fly: true },
  golem: { file: 'golem.glb', height: 4.3, base: '#797868', key: 'rock', mode: 'colorize', rigged: true },
  shroom: { file: 'shroom.glb', size: 2.1, base: '#079a7e', key: 'cap', def: '#d9443a' },
  beetle: { file: 'beetle.glb', size: 2.3, base: '#d98b25', key: 'shell', def: '#3a6a8a' },
  wisp: { file: 'wisp.glb', size: 1.7, base: '#97eeca', key: 'color', def: '#c9a0ff', fly: true, glow: 0.3, crownY: 1.0 },
};
export const MONSTER_KINDS = Object.keys(DEFS);

// ---------- 모델 준비 (종류마다 한 번) ----------
const PREP = {}; const LOADING = {};
function prepStatic(def, kind, scene) {
  let src = null; scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isMesh && !src) src = o; });
  if (!src) return null;
  const g0 = src.geometry; const P0 = g0.attributes.position; const n = P0.count;
  const raw = new Float32Array(n * 3); const bb = new THREE.Box3();
  for (let i = 0; i < n; i++) { _v.fromBufferAttribute(P0, i).applyMatrix4(src.matrixWorld); raw[i * 3] = _v.x; raw[i * 3 + 1] = _v.y; raw[i * 3 + 2] = _v.z; bb.expandByPoint(_v); }
  const cx = (bb.min.x + bb.max.x) / 2; const cz = (bb.min.z + bb.max.z) / 2; const h = bb.max.y - bb.min.y;
  for (let i = 0; i < n; i++) { raw[i * 3] -= cx; raw[i * 3 + 1] -= bb.min.y; raw[i * 3 + 2] -= cz; }
  const s = def.size; const yOff = def.fly ? -h * s / 2 : 0;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = raw[i * 3] * s; pos[i * 3 + 1] = raw[i * 3 + 1] * s + yOff; pos[i * 3 + 2] = raw[i * 3 + 2] * s; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const N0 = g0.attributes.normal;
  if (N0) { const nm = new THREE.Matrix3().getNormalMatrix(src.matrixWorld); const nr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { _v.fromBufferAttribute(N0, i).applyMatrix3(nm).normalize(); nr[i * 3] = _v.x; nr[i * 3 + 1] = _v.y; nr[i * 3 + 2] = _v.z; } geo.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); }
  if (g0.attributes.uv) geo.setAttribute('uv', g0.attributes.uv);
  geo.setIndex(g0.index);
  if (!N0) geo.computeVertexNormals();
  // 뼈 심기
  const rig = RIGS[kind](raw, n);
  const si = new Uint16Array(n * 4); const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const ws = rig.skin(raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]).filter((p) => p[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 3);
    let sum = 0; for (const p of ws) sum += p[1];
    if (sum > 1) { for (const p of ws) p[1] /= sum; sum = 1; }
    si[i * 4] = 0; sw[i * 4] = 1 - sum;
    ws.forEach((p, k) => { si[i * 4 + 1 + k] = p[0]; sw[i * 4 + 1 + k] = p[1]; });
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.userData.shared = true; // 몬스터가 사라져도 지우지 않는다 (같은 종류가 다 같이 쓴다)
  const root = new THREE.Bone(); root.name = 'root';
  const bones = [root];
  for (const b of rig.bones) { const bone = new THREE.Bone(); bone.name = b.name; bone.position.set(b.at[0] * s, b.at[1] * s + yOff, b.at[2] * s); bone.userData = { ...(b.data ?? {}) }; root.add(bone); bones.push(bone); }
  const mat = new MonMat().copy(src.material); mat.metalness = 0; mat.roughness = Math.max(0.55, mat.roughness ?? 0.7);
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.name = 'monMesh'; mesh.castShadow = true;
  const holder = new THREE.Group(); holder.name = 'tripo'; holder.add(root); holder.add(mesh);
  holder.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.35; geo.computeBoundingBox();
  return { holder, mat, top: h * s + yOff, mats: {} };
}
function prepRigged(def, kind, scene) {
  const model = cloneSkinned(scene); const holder = new THREE.Group(); holder.name = 'tripo'; holder.add(model); holder.updateMatrixWorld(true);
  const meshes = []; model.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  if (!meshes.length) return null;
  const bb = new THREE.Box3();
  for (const o of meshes) { o.computeBoundingBox(); bb.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); o.geometry.userData.shared = true; } // 뼈가 적용된 실제 크기
  const s = def.height / Math.max(0.001, bb.max.y - bb.min.y);
  model.scale.multiplyScalar(s); model.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s, -(bb.min.z + bb.max.z) / 2 * s);
  const mat = new MonMat().copy(meshes[0].material); mat.metalness = 0; mat.roughness = Math.max(0.6, mat.roughness ?? 0.8);
  for (const o of meshes) { o.material = mat; o.castShadow = true; o.frustumCulled = false; o.name = 'monMesh'; }
  holder.updateMatrixWorld(true);
  return { holder, mat, top: def.height, mats: {} };
}
function load(kind) {
  const def = DEFS[kind];
  if (!def || skinsOff) return Promise.resolve(null);
  if (PREP[kind] !== undefined) return Promise.resolve(PREP[kind]);
  LOADING[kind] ??= loadModel(asset(def.file)).then((scene) => {
    let p = null;
    try { p = scene ? (def.rigged ? prepRigged : prepStatic)(def, kind, scene) : null; } catch (e) { console.warn('[monskin]', kind, e); }
    PREP[kind] = p; return p;
  });
  return LOADING[kind];
}
// 던전에 들어가기 전에 미리 받아 둔다
export function preloadMonsters(kinds = MONSTER_KINDS) { return Promise.all(kinds.map(load)); }

function matFor(prep, def, spec, pal) {
  if (prep.mats[spec]) return prep.mats[spec];
  const m = prep.mat.clone();
  const target = pal[def.key] ?? def.def ?? null;
  if (target) m.tintM.copy(tintMatrix(def.base, target, def.mode));
  if (def.mode === 'colorize') m.tintS.set(-2, -1);
  if (def.glow) { m.emissive.set(target ?? def.base); m.emissiveIntensity = def.glow; }
  else if (pal.emissive || pal.capGlow || pal.hornGlow || pal.wingGlow || pal.mossGlow) { m.emissive.set(pal.emissive ?? pal.capGlow ?? pal.hornGlow ?? pal.wingGlow ?? pal.mossGlow); m.emissiveIntensity = 0.14; }
  prep.mats[spec] = m; return m;
}

function attach(g, prep, pal) {
  const u = g.userData; const def = DEFS[u.kind];
  if (u.tripo || u.gone) return;
  const keep = new Set();
  for (const k of [u.crown, u.kind === 'wisp' ? u.halo : null]) k?.traverse((o) => keep.add(o));
  g.traverse((o) => { if (o.isMesh && o.userData.old && !keep.has(o)) o.layers.set(HIDDEN_LAYER); });
  const holder = cloneSkinned(prep.holder);
  const meshes = []; const B = {};
  holder.traverse((o) => { if (o.isSkinnedMesh) { meshes.push(o); o.material = matFor(prep, def, u.spec ?? u.kind, pal); } if (o.isBone) B[o.name.replace(/^mixamorig\d*[:_]?/i, '')] = o; });
  g.add(holder);
  if (u.crown && def.crownY) u.crown.position.y = def.crownY;
  const T = { holder, meshes, B, def };
  if (def.rigged) { // 사람 뼈대(골렘): 뼈마다 "가만히 선 자세"를 기억해 둔다
    holder.updateMatrixWorld(true);
    const hq = holder.getWorldQuaternion(new THREE.Quaternion()).invert();
    const J = (b) => { if (!b) return null; const wb = b.getWorldQuaternion(new THREE.Quaternion()).premultiply(hq); return { bone: b, bl: b.quaternion.clone(), wb, wbi: wb.clone().invert() }; };
    const wx = (b) => b.getWorldPosition(new THREE.Vector3()).applyQuaternion(hq).x;
    const byX = (a, b) => (a && b ? (wx(a) > wx(b) ? [a, b] : [b, a]) : [a, b]); // [+x 쪽, -x 쪽]
    const arms = byX(B.LeftArm, B.RightArm); const legs = byX(B.LeftUpLeg, B.RightUpLeg);
    T.J = { spine: J(B.Spine), head: J(B.Head), armR: J(arms[0]), armL: J(arms[1]), legR: J(legs[0]), legL: J(legs[1]) };
  } else {
    T.legs = Object.keys(B).filter((k) => k.startsWith('leg')).map((k) => B[k]);
  }
  u.tripo = T;
  // 이미 던전에 나와 있는 몬스터면, 번쩍임(맞음·공격 예고) 목록에도 넣는다
  if (u.glow) for (const o of meshes) { o.material = o.material.clone(); u.glow.push({ o, em: o.material.emissive.clone(), ei: o.material.emissiveIntensity }); }
}

// makeMonster가 부른다: 모델이 준비돼 있으면 바로, 아니면 받는 대로 입힌다
export function skinMonster(g, pal = {}) {
  const kind = g.userData.kind;
  if (!DEFS[kind] || skinsOff) return;
  g.traverse((o) => { if (o.isMesh) o.userData.old = true; });
  if (PREP[kind]) { attach(g, PREP[kind], pal); return; }
  if (PREP[kind] === null) return;
  load(kind).then((p) => { if (p) attach(g, p, pal); });
}

// ---------- 움직임 ----------
function poseJ(j, q) { if (j) j.bone.quaternion.copy(j.bl).multiply(j.wbi).multiply(q).multiply(j.wb); }
const ANIM = {
  slime(T, u, m, t, moving) {
    const hop = moving ? Math.abs(Math.sin(t * 5)) : 0.2 + Math.sin(t * 2) * 0.05;
    const sy = 0.84 + hop * 0.24 + Math.sin(t * 6) * 0.015; const sx = 1 + (1 - hop) * 0.1;
    T.holder.scale.set(sx, sy, sx);
    T.B.top.rotation.set(Math.sin(t * 4) * 0.07 - (moving ? 0.1 : 0), 0, Math.sin(t * 3.1) * 0.06);
    m.position.y = moving ? hop * 0.45 : 0;
  },
  spider(T, u, m, t, moving) {
    const sp = moving ? 16 : 2; const amp = moving ? 1 : 0.1;
    for (const b of T.legs) {
      const d = b.userData; const ph = t * sp + d.phase;
      _v.set(-d.dz, 0, d.dx);
      b.quaternion.setFromAxisAngle(Y, Math.sin(ph) * 0.3 * amp).multiply(_q.setFromAxisAngle(_v, Math.max(0, Math.cos(ph)) * 0.38 * amp));
    }
    T.holder.scale.y = 1 + Math.sin(t * 3) * 0.02; // 숨쉬기
    T.holder.rotation.x = u.state === 'tele' ? -0.16 : 0;
    m.position.y = moving ? Math.abs(Math.sin(t * 16)) * 0.05 : 0;
  },
  bat(T, u, m, t) {
    const f = Math.sin(t * 16);
    T.B.wingR.rotation.set(0, -0.15 - f * 0.1, f * 0.75); T.B.wingL.rotation.set(0, 0.15 + f * 0.1, -f * 0.75);
    T.holder.rotation.x = u.state === 'dash' ? 0.55 : u.state === 'tele' ? -0.25 : 0.08;
    m.position.y = 2.2 + Math.sin(t * 3) * 0.4 + f * 0.08;
    if (u.state === 'tele') m.position.y = 1.6;
    else if (u.state === 'dash') m.position.y = 1.0;
  },
  shroom(T, u, m, t, moving) {
    const w = moving ? Math.sin(t * 7) : 0;
    m.rotation.z = w * 0.12;
    T.B.cap.rotation.set(Math.sin(t * 1.7) * 0.04, 0, Math.sin(t * 2.2) * 0.06 - w * 0.1);
    T.B.cap.scale.y = 1 + Math.sin(t * 3) * 0.05;
    T.holder.scale.y = 1 + (moving ? Math.abs(w) * 0.05 : Math.sin(t * 3) * 0.015);
    m.position.y = moving ? Math.abs(w) * 0.1 : 0;
  },
  beetle(T, u, m, t, moving) {
    const sp = moving ? (u.state === 'dash' ? 30 : 14) : 2; const amp = moving ? 1 : 0.08;
    for (const b of T.legs) b.rotation.x = Math.sin(t * sp + b.userData.phase) * 0.7 * amp;
    T.holder.rotation.x = u.state === 'dash' ? 0.22 : u.state === 'tele' ? -0.2 : 0;
    T.holder.rotation.z = moving ? Math.sin(t * sp * 0.5) * 0.05 : 0;
    m.position.y = moving ? Math.abs(Math.sin(t * sp * 0.5)) * 0.05 : 0;
  },
  wisp(T, u, m, t) {
    m.position.y = 1.7 * (u.sc ?? 1) + Math.sin(t * 2.4) * 0.3;
    T.B.flame.rotation.set(Math.sin(t * 3.7) * 0.18, 0, Math.sin(t * 5) * 0.28);
    T.B.flame.scale.y = 1 + Math.sin(t * 9) * 0.12;
    T.B.tail.rotation.set(Math.sin(t * 3.1 + 1) * 0.2, 0, Math.sin(t * 4 + 1) * 0.35);
    for (const [b, ph] of [[T.B.orbR, 0], [T.B.orbL, 2.1]]) { b.userData.y0 ??= b.position.y; b.position.y = b.userData.y0 + Math.sin(t * 2.6 + ph) * 0.07; }
    T.holder.rotation.set(Math.sin(t * 1.9) * 0.08, Math.sin(t * 1.3) * 0.2, 0);
    if (u.halo) u.halo.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
  },
  golem(T, u, m, t, moving) {
    const s = moving ? Math.sin(t * 3) : 0; const J = T.J; const up = u.state === 'tele' || u.state === 'roar';
    poseJ(J.legR, _q.setFromAxisAngle(X, s * 0.4)); poseJ(J.legL, _q.setFromAxisAngle(X, -s * 0.4));
    const down = up ? 0.35 : 1.18; const br = Math.sin(t * 1.6) * 0.03;
    poseJ(J.armR, _q.setFromAxisAngle(X, up ? -2.5 : -s * 0.3).multiply(_q2.setFromAxisAngle(Z, -down - br)));
    poseJ(J.armL, _q.setFromAxisAngle(X, up ? -2.5 : s * 0.3).multiply(_q2.setFromAxisAngle(Z, down + br)));
    poseJ(J.spine, _q.setFromAxisAngle(Y, s * 0.08).multiply(_q2.setFromAxisAngle(X, up ? -0.12 : 0.04)));
    poseJ(J.head, _q.setFromAxisAngle(Y, Math.sin(t * 0.7) * 0.3));
    m.position.y = Math.abs(s) * 0.1;
  },
};
// animateMonster가 부른다. 새 모델이 붙어 있으면 움직이고 true를 돌려준다
export function animateTripo(m, t, moving) {
  const u = m.userData; const T = u.tripo;
  if (!T) return false;
  ANIM[u.kind]?.(T, u, m, t, moving);
  return true;
}
