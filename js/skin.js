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
const asset = (f) => new URL(`../assets/chars/${f}`, import.meta.url).href;
export const SKINS = {
  hero: { url: asset('hero.glb?v=1'), mask: asset('hero.mask.png?v=1'), ref: [0.1981, 0.0219, 0.0366], keepParts: ['hat0', 'scarf0'] },
  // 주민용: 같은 몸을 더 가볍게 줄인 것 (여러 명이 한 화면에 나온다)
  folk: { url: asset('folk.glb?v=1'), mask: asset('hero.mask.png?v=1'), ref: [0.1981, 0.0219, 0.0366], keepParts: [], cull: true },
};
// 예전 모습으로 보고 싶을 때: 주소에 ?classic=1 또는 localStorage fv_classic=1
export const skinsOff = (() => { try { return new URLSearchParams(location.search).has('classic') || localStorage.getItem('fv_classic') === '1'; } catch { return false; } })();

// 아바타에 새 모델을 입힌다 (파일을 다 받으면 바뀐다. 못 받으면 원래 모습 그대로)
export function skinHumanoid(g, key = 'hero', extra = {}) {
  const def = SKINS[key];
  if (!def || skinsOff) return Promise.resolve(null);
  g.userData.skinKey = key;
  // 모델과 염색 마스크를 둘 다 받은 뒤에 입힌다 (잠깐 기본 색으로 보이지 않게)
  return Promise.all([loadModel(def.url), def.mask ? loadMask(def.mask).userData.ready : null]).then(([src]) => {
    if (!src || g.userData.skinKey !== key) return null;
    const sk = attachSkin(g, src, { ...def, ...extra });
    if (sk && g.userData.look) sk.applyLook(g.userData.look);
    return sk;
  });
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
  const tk = Math.min(1.2, Math.max(0.45, (pHead.y - pSpine.y) / 0.9)) * (opts.torsoScale ?? 1); // 몸통 길이 비율 (원래 아바타의 목 높이 0.9)
  if (u.backSlot) { save(u.backSlot); u.backSlot.position.set(0.05 * tk, 0.38 * tk, -(opts.backDepth ?? 0.3 * tk)); }
  keep.scaled = [];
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
  const rows = order.map((b) => ({ bone: b, pair: pairs.get(b) ?? null, parent: b.parent?.isBone ? order.indexOf(b.parent) : -1, base: b.parent?.isBone ? null : wq(b.parent), w: new THREE.Quaternion() }));

  root.sync = () => {
    for (const r of rows) {
      const pq = r.parent >= 0 ? rows[r.parent].w : r.base;
      if (r.pair) {
        _q.identity(); for (const j of r.pair.chain) _q.multiply(j.quaternion);
        r.w.copy(_q).multiply(r.pair.ref);
        r.bone.quaternion.copy(_q2.copy(pq).invert()).multiply(r.w);
      } else r.w.copy(pq).multiply(r.bone.quaternion);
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
  // 목에 거는 꾸미기(목도리·나비넥타이…)는 새 몸통 길이에 맞춰 줄인다. 꾸미기를 갈아입을 때마다 다시 부른다
  const fitWear = () => { const n = u.wearG?.neck; if (n && !n.userData.fit) { n.userData.fit = true; n.userData.fit0 = n.scale.clone(); const w = opts.neckWide ?? 1.3; n.scale.set(n.scale.x * w, n.scale.y * tk, n.scale.z * w); n.position.y += opts.neckUp ?? 0; } };
  fitWear();
  u.body.add(root);
  if (opts.cull) { // 화면 밖이면 안 그린다 (뼈가 적용된 크기로 넉넉하게)
    root.updateMatrixWorld(true);
    for (const o of meshes) { o.computeBoundingSphere(); o.boundingSphere.radius *= 1.4; o.frustumCulled = true; }
  }
  u.skin = { root, model, meshes, bones: B, hidden, keep, opts, applyLook, fitWear, tk };
  return u.skin;
}

export function detachSkin(g) {
  const u = g.userData; const sk = u.skin;
  if (!sk) return;
  sk.root.parent?.remove(sk.root);
  for (const o of sk.hidden) o.layers.set(0);
  for (const [o, p] of sk.keep.list) o.position.copy(p);
  for (const [o, sc] of sk.keep.scaled ?? []) o.scale.copy(sc);
  const n = u.wearG?.neck; if (n?.userData.fit) { n.userData.fit = false; n.scale.copy(n.userData.fit0); n.position.y -= sk.opts.neckUp ?? 0; }
  for (const o of sk.meshes) if (o.material.userData.tint) o.material.dispose();
  u.head.scale.setScalar(sk.keep.headS);
  u.skin = null;
}
