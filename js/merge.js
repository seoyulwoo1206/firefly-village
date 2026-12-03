// 여러 도형을 재질별로 한 덩어리로 합쳐서 그리는 횟수를 줄인다 (도시 전체, 나무, 주민 몸통 등).
import * as THREE from '../vendor/three.mjs';

const _m = new THREE.Matrix4();
const _n = new THREE.Matrix3();
const _v = new THREE.Vector3();

function relMatrix(o, root) {
  o.updateMatrix();
  const m = o.matrix.clone();
  let p = o.parent;
  while (p && p !== root) { p.updateMatrix(); m.premultiply(p.matrix); p = p.parent; }
  return m;
}

function pushGeometry(bucket, geo, matrix) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position; const nor = g.attributes.normal;
  _n.getNormalMatrix(matrix);
  const flip = matrix.determinant() < 0;
  const P = new Float32Array(pos.count * 3); const N = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
    P[i * 3] = _v.x; P[i * 3 + 1] = _v.y; P[i * 3 + 2] = _v.z;
    if (nor) { _v.fromBufferAttribute(nor, i).applyMatrix3(_n).normalize(); N[i * 3] = _v.x; N[i * 3 + 1] = _v.y; N[i * 3 + 2] = _v.z; }
  }
  if (flip) {
    for (let i = 0; i < pos.count; i += 3) {
      for (const A of [P, N]) for (let k = 0; k < 3; k++) { const t = A[(i + 1) * 3 + k]; A[(i + 1) * 3 + k] = A[(i + 2) * 3 + k]; A[(i + 2) * 3 + k] = t; }
    }
  }
  bucket.P.push(P); bucket.N.push(N); bucket.count += pos.count;
  // 무늬 재질: 월드 좌표를 면 방향에 맞춰 펴서 UV로 쓴다 (지붕은 경사를 따라 편다)
  const tri = bucket.material.userData?.tri;
  if (tri) {
    const U = new Float32Array(pos.count * 2); const k = 1 / tri; const slope = bucket.material.userData.slope;
    for (let i = 0; i < pos.count; i++) {
      const x = P[i * 3]; const y = P[i * 3 + 1]; const z = P[i * 3 + 2];
      const nx = N[i * 3]; const ny = N[i * 3 + 1]; const nz = N[i * 3 + 2];
      const ax = Math.abs(nx); const ay = Math.abs(ny); const az = Math.abs(nz);
      let u; let v;
      if (slope && ay > 0.25 && ay < 0.985) { const hl = Math.hypot(nx, nz); const dx = nx / hl; const dz = nz / hl; u = z * dx - x * dz; v = -(x * dx + z * dz) / ay; }
      else if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
      U[i * 2] = u * k; U[i * 2 + 1] = v * k;
    }
    (bucket.U ??= []).push(U);
  }
  if (g !== geo) g.dispose();
}

function bucketMesh(b) {
  const P = new Float32Array(b.count * 3); const N = new Float32Array(b.count * 3);
  let o = 0;
  for (let i = 0; i < b.P.length; i++) { P.set(b.P[i], o); N.set(b.N[i], o); o += b.P[i].length; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (b.U) {
    const U = new Float32Array(b.count * 2); let q = 0;
    for (const u of b.U) { U.set(u, q); q += u.length; }
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  }
  const mesh = new THREE.Mesh(geo, b.material);
  mesh.castShadow = b.cast; mesh.receiveShadow = b.receive;
  return mesh;
}

const isKeep = (o) => o.userData.keep || o.isSprite || o.isLight || o.isPoints || o.isInstancedMesh || o.isLine;

// 움직이는 물체의 한 부분(group)을 재질별 메시 몇 개로 줄인다. keep 표시된 자식은 그대로 둔다.
export function compact(group) {
  const buckets = new Map();
  const meshes = [];
  const walk = (o) => {
    if (o !== group && isKeep(o)) return;
    if (o.isMesh) meshes.push(o);
    for (const c of o.children) walk(c);
  };
  walk(group);
  if (meshes.length < 2) return group;
  for (const o of meshes) {
    let b = buckets.get(o.material);
    if (!b) { b = { material: o.material, P: [], N: [], count: 0, cast: false, receive: false }; buckets.set(o.material, b); }
    b.cast = b.cast || o.castShadow; b.receive = b.receive || o.receiveShadow;
    pushGeometry(b, o.geometry, relMatrix(o, group));
  }
  for (const o of meshes) { o.parent.remove(o); o.geometry.dispose(); }
  // 빈 그룹 정리
  const prune = (o) => { for (const c of [...o.children]) { prune(c); if (c.isGroup && !c.children.length && !c.userData.keep) o.remove(c); } };
  prune(group);
  for (const b of buckets.values()) group.add(bucketMesh(b));
  return group;
}

// 움직이지 않는 큰 묶음(도시)을 구역×재질별로 합친다. 간판·불빛처럼 keep 표시된 것은 그대로 옮긴다.
export function mergeStatic(root, cell = 70) {
  root.updateMatrixWorld(true);
  const out = new THREE.Group();
  const buckets = new Map();
  const keeps = [];
  const walk = (o) => {
    if (isKeep(o)) { keeps.push(o); return; }
    if (o.isMesh) {
      _v.setFromMatrixPosition(o.matrixWorld);
      const key = `${o.material.uuid}|${Math.floor(_v.x / cell)}|${Math.floor(_v.z / cell)}|${o.castShadow ? 1 : 0}`;
      let b = buckets.get(key);
      if (!b) { b = { material: o.material, P: [], N: [], count: 0, cast: o.castShadow, receive: o.receiveShadow }; buckets.set(key, b); }
      pushGeometry(b, o.geometry, o.matrixWorld);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  for (const b of buckets.values()) { const m = bucketMesh(b); m.geometry.computeBoundingSphere(); out.add(m); }
  for (const o of keeps) {
    _m.copy(o.matrixWorld);
    o.removeFromParent();
    _m.decompose(o.position, o.quaternion, o.scale);
    out.add(o);
  }
  return out;
}

export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.isSprite && o.material) { o.material.map?.dispose(); o.material.dispose(); }
  });
}
