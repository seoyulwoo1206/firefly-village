// 뼈대가 든 3D 모델(Tripo AI로 만든 GLB)을 지금 아바타에 "입힌다".
// 원래 아바타(관절 인형)는 그대로 두고 보이지 않게 한 뒤, 그 관절이 도는 만큼 새 모델의 뼈를 돌린다.
// 그래서 걷기·공격·구르기 같은 동작 코드와 모자·칼 같은 꾸미기는 하나도 고치지 않아도 된다.
import * as THREE from '../vendor/three.mjs';
import { GLTFLoader, cloneSkinned } from '../vendor/three-gltf.mjs';
import { loadMotions, Motion } from './motion.js';
import { versioned } from './ver.js';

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
  chest: ['spine2', 'chest', 'upperchest'],
  head: ['head'],
  arm: ['arm', 'upperarm'], fore: ['forearm', 'lowerarm'], hand: ['hand'],
  upleg: ['upleg', 'thigh', 'upperleg'], leg: ['leg', 'calf', 'lowerleg', 'shin'], foot: ['foot'],
};
const SIDES = [['left', 'l'], ['right', 'r']];

function findBones(bones) {
  const by = new Map(bones.map((b) => [norm(b.name), b]));
  const pick = (cands) => { for (const c of cands) if (by.has(c)) return by.get(c); return null; };
  const out = { hips: pick(NAMES.hips), spine: pick(NAMES.spine), chest: pick(NAMES.chest), head: pick(NAMES.head), sides: [] };
  for (const pre of SIDES) {
    const side = {};
    for (const key of ['arm', 'fore', 'hand', 'upleg', 'leg', 'foot']) {
      side[key] = pick(NAMES[key].flatMap((n) => pre.flatMap((p) => [p + n, n + p])));
    }
    out.sides.push(side);
  }
  return out;
}


// ---- 옷·머리 염색: 마스크 그림(R=셔츠, G=바지, B=머리)이 가리키는 자리만 고른 색으로 바꾼다 ----
const texLoader = new THREE.TextureLoader();
const maskCache = new Map();
function loadMask(url) {
  if (!maskCache.has(url)) {
    let done; const ready = new Promise((r) => { done = r; });
    const t = texLoader.load(url, done, undefined, done); t.userData.ready = ready; t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    maskCache.set(url, t);
  }
  return maskCache.get(url);
}
function tintMaterial(base, mask, ref) {
  const m = base.clone();
  const U = { uMask: { value: mask }, uShirt: { value: new THREE.Color('#4f8fd6') }, uPants: { value: new THREE.Color('#3b3f58') }, uHair: { value: new THREE.Color('#3d2819') },
    uRef: { value: new THREE.Vector3(...ref) }, uOn: { value: new THREE.Vector3(0, 0, 0) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMask; uniform vec3 uShirt; uniform vec3 uPants; uniform vec3 uHair; uniform vec3 uRef; uniform vec3 uOn;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec3 mk = texture2D( uMask, vMapUv ).rgb * uOn;
        float lum = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
        vec3 sh3 = clamp( pow( vec3( lum ) / uRef, vec3( 0.75 ) ), 0.3, 1.7 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uShirt * sh3.x, mk.r );
        diffuseColor.rgb = mix( diffuseColor.rgb, uPants * sh3.y, mk.g );
        diffuseColor.rgb = mix( diffuseColor.rgb, uHair * sh3.z, mk.b );
      }`);
  };
  m.customProgramCacheKey = () => 'fv-skin-tint';
  m.userData.tint = U;
  return m;
}

// 게임에서 쓰는 모델 목록. tint: 염색 마스크와 부위별 기준 밝기(tools/tripo/mask.mjs가 알려 준 값)
const asset = (f) => versioned(new URL(`../assets/chars/${f}`, import.meta.url).href);
export const SKINS = {
  // hat0: 세트 모자를 새 머리에 맞춰 놓는 자리 [x, y, z, 기울기, 크기 x, y, z]
  hero: { url: asset('hero.glb'), mask: asset('hero.mask.png'), ref: [0.1966, 0.0211, 0.0347], keepParts: ['hat0', 'scarf0'], gripTwist: -1.1, backDepth: 0.2, hat0: [0, 0.09, -0.025, -0.1, 1.05, 1, 1.02] },
  // 주민용: 같은 몸을 더 가볍게 줄인 것 (여러 명이 한 화면에 나온다)
  folk: { url: asset('folk.glb'), mask: asset('hero.mask.png'), ref: [0.1966, 0.0211, 0.0347], keepParts: [], cull: true, gripTwist: -1.1, backDepth: 0.2 },
};
// 예전 모습으로 보고 싶을 때: 주소에 ?classic=1 또는 localStorage fv_classic=1
export const skinsOff = (() => { try { return new URLSearchParams(location.search).has('classic') || localStorage.getItem('fv_classic') === '1'; } catch { return false; } })();

// 아바타에 새 모델을 입힌다 (파일을 다 받으면 바뀐다. 못 받으면 원래 모습 그대로)
export function skinHumanoid(g, key = 'hero', extra = {}) {
  const def = SKINS[key];
  if (!def || skinsOff) return Promise.resolve(null);
  g.userData.skinKey = key;
  // 모델과 염색 마스크를 둘 다 받은 뒤에 입힌다 (잠깐 기본 색으로 보이지 않게)
  return Promise.all([loadModel(def.url), def.mask ? loadMask(def.mask).userData.ready : null, loadMotions()]).then(([src, , motions]) => {
    if (!src) { if (g.userData.skinKey === key) { g.userData.skinKey = null; g.userData.rewear?.(); } return null; } // 모델을 못 받았으면 꾸미기도 예전 몸 치수로 다시 입힌다
    if (g.userData.skinKey !== key) return null;
    const sk = attachSkin(g, src, { motions, ...def, ...extra });
    if (sk && g.userData.look) sk.applyLook(g.userData.look);
    return sk;
  });
}

const DOWN = new THREE.Vector3(0, -1, 0);
const _v = new THREE.Vector3(); const _q = new THREE.Quaternion(); const _q2 = new THREE.Quaternion(); const _q3 = new THREE.Quaternion();
const HIDDEN_MASK = (1 << HIDDEN_LAYER) >>> 0;

// 관절 인형을 따라 뼈를 돌리는 묶음. 화면을 그리기 직전(행렬을 새로 셈할 때)에 한 번씩 맞춘다.
// 뼈 자세가 정해진 뒤에는 거꾸로, 모자·칼·꾸미기가 붙은 인형 관절을 뼈 자리로 옮긴다 (after).
class SkinRoot extends THREE.Group {
  constructor() { super(); this.sync = null; this.after = null; }
  updateMatrixWorld(force) { if (this.sync) this.sync(); super.updateMatrixWorld(force); if (this.after) this.after(); }
}
// 인형 관절 아래에서 실제로 보이는 것들(칼·모자·꾸미기)의 자리만 다시 셈한다. 숨긴 몸과, 따로 옮기는 관절은 건너뛴다
function refreshChildren(o) {
  for (const c of o.children) {
    if (c.userData.fvFollow) continue;
    if (c.isMesh && c.userData.avatar && c.layers.mask === HIDDEN_MASK) continue;
    c.updateMatrixWorld(true);
  }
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
  const tk = Math.min(1.2, Math.max(0.45, (pHead.y - pSpine.y) / 0.9)) * (opts.torsoScale ?? 1); // 몸통 길이 비율 (원래 아바타의 목 높이 0.9)
  if (u.backSlot) { save(u.backSlot); u.backSlot.position.set(0.05 * tk, 0.38 * tk, -(opts.backDepth ?? 0.3 * tk)); }
  keep.scaled = [];
  if (opts.hat0 && u.hatG) { const h = u.hatG; const f = opts.hat0; keep.hat = [h, h.position.clone(), h.rotation.x, h.scale.clone()]; h.position.set(f[0], f[1], f[2]); h.rotation.x = f[3]; h.scale.set(f[4], f[5], f[6]); }
  for (const c of u.torso.children) if (c.isMesh && c.userData.part && keepParts.includes(c.userData.part)) { save(c); keep.scaled.push([c, c.scale.clone()]); c.position.multiplyScalar(tk); c.scale.multiplyScalar(tk); }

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
  // Mixamo 동작(js/motion.js): 뼈 이름으로 동작 파일의 뼈 번호를 찾는다. 파일을 못 받았으면 예전처럼 인형 동작만 쓴다
  const ms = opts.motions ?? null;
  const motion = ms && B.hips && ['hips', 'spine', 'head', 'leftupleg', 'rightupleg'].every((n) => bones.some((b) => norm(b.name) === n)) ? new Motion(ms, height) : null;
  const lowBones = new Set(); if (B.hips) { lowBones.add(B.hips); for (const sd of B.sides) sd.upleg?.traverse((o) => lowBones.add(o)); }
  let rows = order.map((b) => ({ bone: b, pair: pairs.get(b) ?? null, parent: b.parent?.isBone ? order.indexOf(b.parent) : -1, base: b.parent?.isBone ? null : wq(b.parent), w: new THREE.Quaternion(),
    rest: b.quaternion.clone(), mi: motion ? ms.bones.indexOf(norm(b.name)) : -1, low: lowBones.has(b), head: b === B.head, grip: b === sides[1].fore || b === sides[1].hand, used: false }));
  // 손가락처럼 아무도 돌리지 않는 뼈는 매번 셈할 필요가 없다
  for (let i = rows.length - 1; i >= 0; i--) { const r = rows[i]; if (r.pair || r.mi >= 0) r.used = true; if (r.used && r.parent >= 0) rows[r.parent].used = true; }
  { const keepIdx = new Map(); const kept = rows.filter((r, i) => { if (r.used) keepIdx.set(i, keepIdx.size); return r.used; }); for (const r of kept) r.parent = r.parent >= 0 ? keepIdx.get(r.parent) : -1; rows = kept; }
  const hipRow = motion && B.hips ? rows.find((r) => r.bone === B.hips) : null;
  const hipRest = B.hips ? B.hips.position.clone() : null;
  const headRef = pairs.get(B.head).ref; const headRefInv = headRef.clone().invert();
  // 칼을 든 손: Mixamo의 편한 자세는 손등이 앞을 봐서 칼이 몸 앞을 가로지른다. 칼을 들고 있을 때는 아래팔과 손목을 돌려 칼끝이 앞을 보게 한다
  const gripQ = new THREE.Quaternion().setFromAxisAngle(_v.set(0, 1, 0), (opts.gripTwist ?? 0) / 2);

  // 다른 코드가 인형의 팔다리를 직접 잡았는지 알아내려고, 동작을 돌린 직후의 관절 값을 적어 둔다
  const upJ = [u.torso, u.armL, u.armR, u.elbowL, u.elbowR]; const lowJ = [u.legL, u.legR, u.kneeL, u.kneeR];
  const snap = new Float32Array((upJ.length + lowJ.length) * 4); let snapped = false; let lastSync = 0;
  const takeSnap = () => { let i = 0; for (const j of upJ) { j.quaternion.toArray(snap, i); i += 4; } for (const j of lowJ) { j.quaternion.toArray(snap, i); i += 4; } snapped = true; };
  const moved = (list, off) => { for (let i = 0; i < list.length; i++) { const q = list[i].quaternion; const o = (off + i) * 4; if (Math.abs(q.x * snap[o] + q.y * snap[o + 1] + q.z * snap[o + 2] + q.w * snap[o + 3]) < 0.99999) return true; } return false; };

  root.sync = () => {
    let wU = 0; let wL = 0; const mq = motion?.q;
    if (motion && motion.on && snapped) {
      const now = performance.now(); const dt = Math.min(0.05, Math.max(0, (now - lastSync) / 1000)); lastSync = now;
      const k = Math.min(1, dt * 14);
      motion.ovUp += ((motion.poseUp || moved(upJ, 0) ? 1 : 0) - motion.ovUp) * k;
      motion.ovLow += ((moved(lowJ, upJ.length) ? 1 : 0) - motion.ovLow) * k;
      wU = 1 - motion.ovUp; wL = 1 - motion.ovLow;
      if (wU > 0.999) wU = 1; else if (wU < 0.001) wU = 0;
      if (wL > 0.999) wL = 1; else if (wL < 0.001) wL = 0;
    }
    for (const r of rows) {
      const pq = r.parent >= 0 ? rows[r.parent].w : r.base;
      const w = r.mi >= 0 ? (r.low ? wL : wU) : 0;
      const bq = r.bone.quaternion;
      if (w < 1) {
        if (r.pair) { // 인형 관절이 돈 만큼 (예전 방식)
          _q.identity(); for (const j of r.pair.chain) _q.multiply(j.quaternion);
          r.w.copy(_q).multiply(r.pair.ref);
          bq.copy(_q2.copy(pq).invert()).multiply(r.w);
        } else bq.copy(r.rest);
      }
      if (w > 0) { // Mixamo 동작
        const o = r.mi * 4; _q3.set(mq[o], mq[o + 1], mq[o + 2], mq[o + 3]);
        if (r.head && motion.headMix > 0.001) { // 두리번거리기·바라보기는 동작 위에 얹는다
          _q.copy(headRefInv).multiply(u.head.quaternion).multiply(headRef);
          if (motion.headMix < 0.999) _q.slerp(_q2.identity(), 1 - motion.headMix);
          _q3.multiply(_q);
        }
        if (r.grip && motion.grip > 0.001) { if (motion.grip > 0.999) _q3.multiply(gripQ); else _q3.multiply(_q.identity().slerp(gripQ, motion.grip)); }
        if (w >= 1) bq.copy(_q3); else bq.slerp(_q3, w);
      }
      r.w.copy(pq).multiply(bq);
    }
    if (hipRow) {
      const hp = B.hips.position;
      if (wL > 0) { const p = motion.p; hp.set(hipRest.x + (p[0] - hipRest.x) * wL, hipRest.y + (p[1] - hipRest.y) * wL, hipRest.z + (p[2] - hipRest.z) * wL); } else hp.copy(hipRest);
    }
  };

  // ---- 원래 아바타의 몸은 숨기고 (그림자도), 칼·꾸미기만 남긴다 ----
  const hidden = [];
  const skip = new Set([u.backSlot, u.handSlot, u.tool, ...Object.values(u.wearG ?? {}).filter(Boolean)]);
  const walk = (o, inHat) => {
    if (skip.has(o) || o === root) return;
    const hat = inHat || o === u.hatG;
    if (o.isMesh && o.userData.avatar) {
      const part = o.userData.part ?? (hat ? 'hat0' : null);
      if (!(part && keepParts.includes(part))) { hidden.push(o); o.layers.set(HIDDEN_LAYER); }
    }
    for (const c of o.children) walk(c, hat);
  };
  walk(u.body, false);

  // 염색: 마스크가 있으면 이 아바타만의 재질을 만들어 색을 넣는다
  let tint = null;
  if (opts.mask && opts.ref) { for (const o of meshes) { o.material = tintMaterial(o.material, loadMask(opts.mask), opts.ref); } tint = meshes.map((o) => o.material.userData.tint); }
  const applyLook = (look = {}) => {
    if (!tint) return;
    for (const U of tint) {
      if (look.shirt) U.uShirt.value.set(look.shirt); if (look.pants) U.uPants.value.set(look.pants); if (look.hair) U.uHair.value.set(look.hair);
      U.uOn.value.set(look.shirt ? 1 : 0, look.pants ? 1 : 0, look.hair ? 1 : 0);
    }
  };
  u.body.add(root);

  // ---- 인형 관절이 뼈를 따라다니게 한다: 모자는 머리뼈, 칼은 손뼈, 등짐·목도리는 가슴뼈에 붙어 움직인다 ----
  // 관절의 회전값(동작 코드가 쓰는 값)은 건드리지 않고, 화면에 놓이는 자리(matrixWorld)만 뼈에서 가져온다.
  const followers = [];
  const follow = (obj, bone) => { if (obj && bone) followers.push({ obj, bone, off: new THREE.Matrix4() }); };
  follow(u.torso, B.chest ?? B.spine); follow(u.head, B.head);
  for (let i = 0; i < 2; i++) {
    const [arm, elbow, leg, knee] = dJ[i]; const a = sides[i]; const l = legSides[i];
    follow(arm, a.arm); follow(elbow, a.fore); follow(leg, l.upleg); follow(knee, l.leg);
    if (a.hand) for (const c of elbow.children) if (c === u.handSlot || c === u.tool) follow(c, a.hand);
  }
  { // 붙는 자리는 "인형도 뼈도 차렷 자세"일 때를 기준으로 잰다
    const joints = [u.torso, u.head, ...dJ.flat()]; const saved = joints.map((j) => j.quaternion.clone());
    for (const j of joints) j.quaternion.identity();
    u.body.updateMatrixWorld(true);
    for (const f of followers) f.off.copy(f.bone.matrixWorld).invert().multiply(f.obj.matrixWorld);
    joints.forEach((j, i) => j.quaternion.copy(saved[i]));
    for (const f of followers) { f.obj.userData.fvFollow = true; f.obj.matrixWorldAutoUpdate = false; }
  }
  root.after = () => {
    for (const f of followers) { f.obj.matrixWorld.multiplyMatrices(f.bone.matrixWorld, f.off); refreshChildren(f.obj); }
  };
  // animateHumanoid가 끝날 때 부른다: Mixamo 동작을 한 걸음 돌리고, 인형 쪽의 통통 튀기·구르기 회전은 그만큼 덜어 낸다
  const drive = motion ? (speed, dt, airborne, ex) => {
    motion.holding = Boolean(u.handSlot?.visible && (u.drawn || u.wm?.children.length));
    motion.drive(u, speed, dt, airborne, ex);
    const wl = 1 - motion.ovLow; const b = u.body;
    b.position.y *= 1 - wl; b.position.x *= 1 - wl;
    if (ex.roll != null) { const k = 1 - wl * motion.rollW; b.rotation.x *= k; b.position.z *= k; b.scale.lerp(_v.set(1, 1, 1), 1 - k); }
    takeSnap();
  } : null;
  if (opts.cull) { // 화면 밖이면 안 그린다 (뼈가 적용된 크기로 넉넉하게)
    root.updateMatrixWorld(true);
    for (const o of meshes) { o.computeBoundingSphere(); o.boundingSphere.radius *= 1.4; o.frustumCulled = true; }
  }
  u.skin = { root, model, meshes, bones: B, hidden, keep, opts, applyLook, tk, followers, motion, drive };
  return u.skin;
}

export function detachSkin(g) {
  const u = g.userData; const sk = u.skin;
  if (!sk) return;
  sk.root.parent?.remove(sk.root);
  for (const f of sk.followers ?? []) { f.obj.userData.fvFollow = false; f.obj.matrixWorldAutoUpdate = true; }
  for (const o of sk.hidden) o.layers.set(0);
  for (const [o, p] of sk.keep.list) o.position.copy(p);
  for (const [o, sc] of sk.keep.scaled ?? []) o.scale.copy(sc);
  if (sk.keep.hat) { const [h, p, rx, sc] = sk.keep.hat; h.position.copy(p); h.rotation.x = rx; h.scale.copy(sc); }
  for (const o of sk.meshes) if (o.material.userData.tint) o.material.dispose();
  u.head.scale.setScalar(sk.keep.headS);
  u.skin = null;
}
