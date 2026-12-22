// 뼈대가 든 3D 모델(Tripo AI로 만든 GLB)을 지금 아바타에 "입힌다".
// 원래 아바타(관절 인형)는 그대로 두고 보이지 않게 한 뒤, 그 관절이 도는 만큼 새 모델의 뼈를 돌린다.
// 그래서 걷기·공격·구르기 같은 동작 코드와 모자·칼 같은 꾸미기는 하나도 고치지 않아도 된다.
import * as THREE from '../vendor/three.mjs';
import { GLTFLoader, cloneSkinned } from '../vendor/three-gltf.mjs';

const HIDDEN_LAYER = 31;
const cache = new Map();
let loader = null;

// 같은 파일은 한 번만 받는다. 못 받으면 null (그러면 원래 아바타가 그대로 보인다).
export function loadModel(url) {
  if (!cache.has(url)) {
    loader ??= new GLTFLoader();
    cache.set(url, loader.loadAsync(url).then((gltf) => gltf.scene).catch((err) => { console.warn('[skin] 모델을 못 불러왔어요:', url, err?.message ?? err); return null; }));
  }
  return cache.get(url);
}

const norm = (name) => name.replace(/^mixamorig\d*[:_]?/i, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
// 뼈 이름 (Mixamo 규격 기준, 다른 규격도 조금 받아 준다)
const NAMES = {
  hips: ['hips', 'pelvis', 'hip', 'root'],
  spine: ['spine', 'spine1', 'spine01', 'waist'],
  head: ['head'],
  arm: ['arm', 'upperarm'], fore: ['forearm', 'lowerarm'], hand: ['hand'],
  upleg: ['upleg', 'thigh', 'upperleg'], leg: ['leg', 'calf', 'lowerleg', 'shin'], foot: ['foot'],
};
const SIDES = [['left', 'l'], ['right', 'r']];

function findBones(bones) {
  const by = new Map(bones.map((b) => [norm(b.name), b]));
  const pick = (cands) => { for (const c of cands) if (by.has(c)) return by.get(c); return null; };
  const out = { hips: pick(NAMES.hips), spine: pick(NAMES.spine), head: pick(NAMES.head), sides: [] };
  for (const pre of SIDES) {
    const side = {};
    for (const key of ['arm', 'fore', 'hand', 'upleg', 'leg', 'foot']) {
      side[key] = pick(NAMES[key].flatMap((n) => pre.flatMap((p) => [p + n, n + p])));
    }
    out.sides.push(side);
  }
  return out;
}

const DOWN = new THREE.Vector3(0, -1, 0);
const _v = new THREE.Vector3(); const _q = new THREE.Quaternion(); const _q2 = new THREE.Quaternion();

// 관절 인형을 따라 뼈를 돌리는 묶음. 화면을 그리기 직전(행렬을 새로 셈할 때)에 한 번씩 맞춘다.
class SkinRoot extends THREE.Group {
  constructor() { super(); this.sync = null; }
  updateMatrixWorld(force) { if (this.sync) this.sync(); super.updateMatrixWorld(force); }
}

// g: makeHumanoid()로 만든 아바타, src: loadModel()이 준 모델.
// opts: height 키, yaw 모델이 보는 방향 보정, keepParts 원래 아바타에서 남겨 둘 부품(part 이름)
export function attachSkin(g, src, opts = {}) {
  const u = g.userData;
  if (!src || !u.body) return null;
  detachSkin(g);
  const { height = 2.95, yaw = 0, keepParts = [] } = opts;
  const model = cloneSkinned(src);
  const root = new SkinRoot(); root.name = 'skinRoot';
  model.rotation.y = yaw; root.add(model);
  root.updateMatrixWorld(true);

  const meshes = []; const bones = [];
  model.traverse((o) => {
    if (o.isSkinnedMesh) { meshes.push(o); for (const b of o.skeleton.bones) if (!bones.includes(b)) bones.push(b); }
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; }
  });
  if (!meshes.length) return null;
  const B = findBones(bones);
  if (!B.spine || !B.head || B.sides.some((s) => !s.arm || !s.fore || !s.upleg || !s.leg)) { console.warn('[skin] 뼈 이름을 못 알아봤어요:', bones.map((b) => b.name).join(', ')); return null; }

  // 키와 발 위치를 아바타에 맞춘다
  const bb = new THREE.Box3();
  for (const o of meshes) { o.computeBoundingBox(); bb.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); }
  const s = height / Math.max(0.001, bb.max.y - bb.min.y);
  model.scale.multiplyScalar(s);
  model.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s, -(bb.min.z + bb.max.z) / 2 * s);
  if (opts.offsetZ) model.position.z += opts.offsetZ;
  root.updateMatrixWorld(true);

  const pos = (b) => b.getWorldPosition(new THREE.Vector3());
  const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());
  // 모델의 왼쪽·오른쪽 이름과 상관없이, 화면에서 -x 쪽에 있는 팔다리를 아바타의 L(-x)에 잇는다
  const sides = [...B.sides].sort((a, b) => pos(a.arm).x - pos(b.arm).x);
  const legSides = [...B.sides].sort((a, b) => pos(a.upleg).x - pos(b.upleg).x);
  const dJ = [[u.armL, u.elbowL, u.legL, u.kneeL], [u.armR, u.elbowR, u.legR, u.kneeR]];

  // ---- 관절 인형의 뼈 길이를 모델에 맞춘다 (모자·칼이 제자리에 붙도록) ----
  const keep = { torso: u.torso.position.clone(), head: u.head.position.clone(), headS: u.head.scale.x, list: [] };
  const save = (o) => keep.list.push([o, o.position.clone()]);
  const pSpine = pos(B.spine); const pHead = pos(B.head); const top = height;
  save(u.torso); u.torso.position.set(0, pSpine.y, pSpine.z);
  const headC = (pHead.y + top) / 2 + (opts.headUp ?? 0);
  const headS = Math.max(0.6, ((top - pHead.y) / 2) / 0.29) * (opts.headScale ?? 1);
  save(u.head); u.head.position.set(0, headC - pSpine.y, pHead.z - pSpine.z + (opts.headZ ?? 0)); u.head.scale.setScalar(headS);
  for (let i = 0; i < 2; i++) {
    const [arm, elbow, leg, knee] = dJ[i]; const a = sides[i]; const l = legSides[i];
    const pa = pos(a.arm); const pf = pos(a.fore); const ph = a.hand ? pos(a.hand) : pf.clone().add(pf.clone().sub(pa));
    save(arm); arm.position.set(pa.x, pa.y - pSpine.y, pa.z - pSpine.z);
    save(elbow); elbow.position.set(0, -pa.distanceTo(pf), 0);
    const foreLen = pf.distanceTo(ph);
    for (const c of elbow.children) if (c === u.handSlot || c === u.tool) { save(c); c.position.y = -(foreLen + 0.1 * headS); }
    const pu = pos(l.upleg); const pl = pos(l.leg);
    save(leg); leg.position.set(pu.x, pu.y, pu.z);
    save(knee); knee.position.set(0, -pu.distanceTo(pl), 0);
  }
  if (u.backSlot) { save(u.backSlot); u.backSlot.position.set(0.05, (pHead.y - pSpine.y) * 0.45, -(opts.backDepth ?? 0.3)); }

  // ---- 뼈마다 "관절이 0일 때의 방향"을 정한다: 팔다리는 아래로 늘어뜨린 자세가 기준 ----
  const pairs = new Map();
  const add = (joint, bone, child, chain) => {
    const bind = wq(bone);
    if (child) { _v.copy(pos(child)).sub(pos(bone)).normalize(); bind.premultiply(_q.setFromUnitVectors(_v, DOWN)); }
    pairs.set(bone, { ref: bind, chain });
  };
  add(u.torso, B.spine, null, [u.torso]);
  add(u.head, B.head, null, [u.torso, u.head]);
  for (let i = 0; i < 2; i++) {
    const [arm, elbow, leg, knee] = dJ[i]; const a = sides[i]; const l = legSides[i];
    add(arm, a.arm, a.fore, [u.torso, arm]);
    add(elbow, a.fore, a.hand ?? null, [u.torso, arm, elbow]);
    add(leg, l.upleg, l.leg, [leg]);
    add(knee, l.leg, l.foot ?? null, [leg, knee]);
  }
  // 손목이 없는 모델이면 아래팔은 위팔과 같은 보정을 쓴다
  for (const sd of B.sides) if (!sd.hand) pairs.get(sd.fore).ref = wq(sd.fore).premultiply(_q.setFromUnitVectors(_v.copy(pos(sd.fore)).sub(pos(sd.arm)).normalize(), DOWN));

  // 부모가 먼저 오도록 뼈를 줄 세운다
  const order = []; const seen = new Set();
  const visit = (b) => { if (seen.has(b)) return; seen.add(b); if (b.parent?.isBone) visit(b.parent); order.push(b); };
  bones.forEach(visit);
  const rows = order.map((b) => ({ bone: b, pair: pairs.get(b) ?? null, parent: b.parent?.isBone ? order.indexOf(b.parent) : -1, base: b.parent?.isBone ? null : wq(b.parent), w: new THREE.Quaternion() }));
  const stretch = u.torso.scale;

  root.sync = () => {
    for (const r of rows) {
      const pq = r.parent >= 0 ? rows[r.parent].w : r.base;
      if (r.pair) {
        _q.identity(); for (const j of r.pair.chain) _q.multiply(j.quaternion);
        r.w.copy(_q).multiply(r.pair.ref);
        r.bone.quaternion.copy(_q2.copy(pq).invert()).multiply(r.w);
      } else r.w.copy(pq).multiply(r.bone.quaternion);
    }
    void stretch;
  };

  // ---- 원래 아바타의 몸은 숨기고 (그림자도), 칼·꾸미기만 남긴다 ----
  const hidden = [];
  const skip = new Set([u.backSlot, u.handSlot, u.tool, ...Object.values(u.wearG ?? {}).filter(Boolean)]);
  const walk = (o, inHat) => {
    if (skip.has(o) || o === root) return;
    const hat = inHat || o === u.hatG;
    if (o.isMesh && o.userData.base !== false) {
      const part = o.userData.part ?? (hat ? 'hat0' : null);
      if (!(part && keepParts.includes(part))) { hidden.push(o); o.layers.set(HIDDEN_LAYER); }
    }
    for (const c of o.children) walk(c, hat);
  };
  walk(u.body, false);

  u.body.add(root);
  u.skin = { root, model, meshes, bones: B, hidden, keep, mats: meshes.map((o) => o.material), opts };
  return u.skin;
}

export function detachSkin(g) {
  const u = g.userData; const sk = u.skin;
  if (!sk) return;
  sk.root.parent?.remove(sk.root);
  for (const o of sk.hidden) o.layers.set(0);
  for (const [o, p] of sk.keep.list) o.position.copy(p);
  u.head.scale.setScalar(sk.keep.headS);
  u.skin = null;
}
