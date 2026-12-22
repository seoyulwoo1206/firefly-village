// Mixamo에서 받은 동작(FBX, Without Skin)을 우리 캐릭터 뼈대(assets/chars/hero.glb)에 맞게 옮겨
// assets/anims/motions.bin 한 파일로 굽는다. 게임은 이 파일만 읽는다 (js/motion.js).
//
// 준비: 빈 폴더에서 `npm i three@0.187` 한 뒤, 이 파일을 그 폴더에 복사해서 실행 (저장소에는 node_modules가 없어서)
//   node bake.mjs <FBX 폴더> <저장소>/assets/chars/hero.glb <저장소>/assets/anims/motions.bin
// FBX 폴더에는 T-Pose.fbx(기준 자세)와 아래 CLIPS의 file 이름들이 있어야 한다.
// Mixamo(mixamo.com)에서 동작을 고르고 Download → FBX Binary · Without Skin · 30fps로 받는다. 자세한 건 옆의 README.md.
//
// 옮기는 법: 뼈마다 "기준 자세(T)에서 얼마나 돌았는지"를 세계 좌표로 구해 우리 뼈대의 기준 자세에 곱한다.
// 두 뼈대의 기준 자세가 조금 달라도(팔이 살짝 내려가 있거나 발끝이 벌어져 있거나) 뼈가 향하는 방향을 맞춰서 보정한다.
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import fs from 'node:fs';
import path from 'node:path';

const [, , FBX_DIR, HERO_GLB, OUT] = process.argv;
if (!FBX_DIR || !HERO_GLB || !OUT) { console.error('usage: node bake.mjs <fbxDir> <hero.glb> <out.bin>'); process.exit(1); }

// name: 게임에서 부르는 이름 · fps: 굽는 프레임 수 · loop · mirror: 좌우를 뒤집는다(게임의 칼 든 손은 +x 쪽이라서)
// root: 'loop' 제자리걸음으로(앞으로 간 거리는 speed로 적어 둔다) · 'air' 허리 높이 고정 · 'keep' 그대로 · 'spot' 높이만 남기고 제자리에(게임이 캐릭터를 옮긴다) · lift: 머리 공 반지름(키의 비율), 구를 때 머리가 땅에 묻히지 않게
// upright: 몸 전체가 앞으로 쏠린 만큼을 이 비율로 세운다 (Mixamo의 낙하 자세는 거의 엎드려 있어서) · maxMove: 허리가 제자리에서 벗어나는 거리 한도(키의 비율)
// meta: 게임이 쓰는 값을 그대로 적어 둔다 (구르기는 a~b초 구간만 쓴다)
const CLIPS = [
  { name: 'idle', file: 'Breathing Idle', fps: 15, loop: true, root: 'keep' },
  { name: 'walk', file: 'Walking', fps: 30, loop: true, root: 'loop' },
  { name: 'run', file: 'Running', fps: 30, loop: true, root: 'loop' },
  { name: 'sprint', file: 'Fast Run', fps: 30, loop: true, root: 'loop', optional: true },
  { name: 'jump', file: 'Jumping Up', fps: 30, root: 'air', cut: 'rise', upright: 0.6 },
  { name: 'fall', file: 'Falling Idle', fps: 30, loop: true, root: 'air', upright: 0.75 },
  { name: 'land', file: 'Falling To Landing', fps: 30, root: 'keep', cut: 'land' },
  { name: 'roll', file: 'Sprinting Forward Roll', fps: 30, root: 'spot', lift: 0.15, meta: { a: 0.2, b: 0.95 } },
  { name: 'slash1', file: 'Stable Sword Inward Slash', fps: 30, root: 'keep', mirror: true, attack: true, maxMove: 0.1 },
  { name: 'slash2', file: 'Stable Sword Outward Slash', fps: 30, root: 'keep', mirror: true, attack: true, maxMove: 0.1 },
  { name: 'chop', file: 'Standing Melee Attack Downward', fps: 30, root: 'keep', mirror: true, attack: true, maxMove: 0.1 },
  { name: 'stab', file: 'Standing Torch Melee Attack Stab', fps: 30, root: 'keep', mirror: true, attack: true, maxMove: 0.1 },
  { name: 'sit', file: 'Sitting Idle', fps: 15, loop: true, root: 'keep', optional: true },
  { name: 'wave', file: 'Waving', fps: 30, loop: true, root: 'keep', optional: true },
];

// 굽는 뼈 (손가락은 뺀다). 순서는 부모가 먼저.
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
// 뼈가 향하는 방향을 재는 자식 뼈
const AIM = { Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head',
  LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase' };
const TORSO = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];
const norm = (n) => n.replace(/^mixamorig\d*[:_]?/i, '');
const swap = (n) => n.startsWith('Left') ? 'Right' + n.slice(4) : n.startsWith('Right') ? 'Left' + n.slice(5) : n;

// ---------- 우리 뼈대 (GLB의 노드만 읽는다) ----------
function loadGlbSkeleton(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  const objs = j.nodes.map((nd) => {
    const o = new THREE.Object3D(); o.name = nd.name ?? '';
    if (nd.translation) o.position.fromArray(nd.translation);
    if (nd.rotation) o.quaternion.fromArray(nd.rotation);
    if (nd.scale) o.scale.fromArray(nd.scale);
    return o;
  });
  j.nodes.forEach((nd, i) => (nd.children ?? []).forEach((c) => objs[i].add(objs[c])));
  const root = new THREE.Group();
  for (const i of j.scenes[j.scene ?? 0].nodes) root.add(objs[i]);
  root.updateMatrixWorld(true);
  const by = new Map(); root.traverse((o) => { if (/mixamorig/i.test(o.name)) by.set(norm(o.name), o); });
  // 키: 발끝에서 머리 끝까지 (뼈 기준)
  return { root, by };
}
function loadFbx(file) {
  const buf = fs.readFileSync(file);
  const obj = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const by = new Map(); obj.traverse((o) => { if (o.isBone) by.set(norm(o.name), o); });
  return { obj, by, clip: obj.animations[0] };
}
const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());
const wp = (o) => o.getWorldPosition(new THREE.Vector3());
const mirQ = (q) => new THREE.Quaternion(q.x, -q.y, -q.z, q.w);

const tgt = loadGlbSkeleton(HERO_GLB);
const tRest = {}; const tRestLocal = {};
for (const b of BONES) { const o = tgt.by.get(b); if (!o) throw new Error('hero.glb에 뼈가 없어요: ' + b); tRest[b] = { q: wq(o), p: wp(o) }; tRestLocal[b] = o.quaternion.clone(); }
const tHeadTop = tgt.by.get('HeadTop_End') ? wp(tgt.by.get('HeadTop_End')).y : tRest.Head.p.y;
const tFootY = Math.min(tRest.LeftToeBase.p.y, tRest.RightToeBase.p.y);
const tHeight = tHeadTop - tFootY; // 뼈로 잰 키 (대략)
console.log('hero: hips y', tRest.Hips.p.y.toFixed(3), 'bone height', tHeight.toFixed(3), 'left arm x', tRest.LeftArm.p.x.toFixed(3));

// ---------- 기준 자세 (Mixamo T-Pose) ----------
const tp = loadFbx(path.join(FBX_DIR, 'T-Pose.fbx'));
{ const mx = new THREE.AnimationMixer(tp.obj); mx.clipAction(tp.clip).play(); mx.setTime(0); tp.obj.updateMatrixWorld(true); }
const sRest = {};
for (const b of BONES) { const o = tp.by.get(b); if (!o) throw new Error('T-Pose에 뼈가 없어요: ' + b); sRest[b] = { q: wq(o), p: wp(o) }; }
console.log('mixamo: hips y', sRest.Hips.p.y.toFixed(3), 'left arm x', sRest.LeftArm.p.x.toFixed(3));
if (Math.sign(sRest.LeftArm.p.x) !== Math.sign(tRest.LeftArm.p.x)) throw new Error('두 뼈대의 왼쪽·오른쪽이 반대예요');
const K = tRest.Hips.p.y / sRest.Hips.p.y; // 길이 비율 (허리 높이 기준)

// 방향 보정: 우리 뼈가 기준 자세에서 Mixamo 뼈와 같은 쪽을 보게 돌린 뒤의 세계 방향
const tBase = {};
for (const b of BONES) {
  const q = tRest[b].q.clone();
  const c = AIM[b];
  if (c) {
    const ds = sRest[c].p.clone().sub(sRest[b].p).normalize();
    const dt = tRest[c].p.clone().sub(tRest[b].p).normalize();
    q.premultiply(new THREE.Quaternion().setFromUnitVectors(dt, ds));
  }
  tBase[b] = q;
}
const parentOf = {}; for (const b of BONES) { const p = tgt.by.get(b).parent; parentOf[b] = p && BONES.includes(norm(p.name)) ? norm(p.name) : null; }
const hipsParentQ = wq(tgt.by.get('Hips').parent); const hipsParentInv = tgt.by.get('Hips').parent.matrixWorld.clone().invert();

// ---------- 굽기 ----------
function bake(def) {
  const file = path.join(FBX_DIR, def.file + '.fbx');
  if (!fs.existsSync(file)) { if (def.optional) return null; throw new Error('파일이 없어요: ' + file); }
  const src = loadFbx(file);
  const mx = new THREE.AnimationMixer(src.obj); mx.clipAction(src.clip).play();
  const dur = src.clip.duration; const srcN = Math.round(dur * 30) + 1;
  // 1) 원본 프레임(30fps)마다 세계 자세를 읽는다
  const frames = [];
  for (let i = 0; i < srcN; i++) {
    mx.setTime(Math.min(dur - 1e-5, i / 30)); src.obj.updateMatrixWorld(true);
    const f = { q: {}, hip: wp(src.by.get('Hips')), feet: {}, hand: null };
    for (const b of BONES) f.q[b] = wq(src.by.get(b));
    for (const b of ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase', 'RightHand', 'Head']) f.feet[b] = wp(src.by.get(b));
    frames.push(f);
  }
  // 2) 뿌리 움직임 정리
  const hip0 = sRest.Hips.p;
  let speed = 0; const first = frames[0].hip.clone(); const last = frames[srcN - 1].hip.clone();
  const net = last.clone().sub(first); net.y = 0;
  if (def.root === 'spot') frames.forEach((f) => { f.hip.x = 0; f.hip.z = 0; });
  else if (def.root === 'loop') {
    speed = net.length() / dur * K / tHeight; // 키 하나만큼을 1로 본 속도 (게임에서 키를 곱한다)
    frames.forEach((f, i) => { const k = i / (srcN - 1); f.hip.x -= first.x + net.x * k; f.hip.z -= first.z + net.z * k; });
    { const mxz = frames.reduce((a, f) => a.add(f.hip), new THREE.Vector3()).multiplyScalar(1 / srcN); frames.forEach((f) => { f.hip.x -= mxz.x; f.hip.z -= mxz.z; }); }
  } else if (def.root === 'air') {
    frames.forEach((f) => { f.rawY = f.hip.y; f.hip.set(0, hip0.y * 0.985, 0); });
  } else { frames.forEach((f) => { f.hip.x -= first.x; f.hip.z -= first.z; }); }
  // 3) 필요한 구간만 자른다
  let a = 0; let z = srcN - 1; const meta = { ...(def.meta ?? {}) };
  if (def.maxMove) { // 공격 때 몸이 너무 멀리 나가지 않게 (게임에서 캐릭터 자리는 그대로라서)
    const far = Math.max(...frames.map((f) => Math.hypot(f.hip.x, f.hip.z))) / hip0.y; const lim = def.maxMove * (tHeight / tRest.Hips.p.y);
    if (far > lim) frames.forEach((f) => { f.hip.x *= lim / far; f.hip.z *= lim / far; });
  }
  const footY = (f) => Math.min(f.feet.LeftToeBase.y, f.feet.RightToeBase.y, f.feet.LeftFoot.y, f.feet.RightFoot.y);
  const ground = Math.min(...frames.map(footY));
  if (def.cut === 'rise') { // 발이 땅을 떠나는 순간부터 가장 높은 순간까지
    let top = 0; frames.forEach((f, i) => { if (f.rawY > frames[top].rawY) top = i; });
    let off = top; while (off > 0 && footY(frames[off]) - ground > 0.02 * hip0.y) off--;
    a = off; z = top; meta.note = `takeoff ${off} apex ${top} of ${srcN}`;
  } else if (def.cut === 'land') { // 발이 땅에 닿는 순간부터
    let hit = 0; while (hit < srcN - 1 && footY(frames[hit]) - ground > 0.03 * hip0.y) hit++;
    a = Math.max(0, hit - 1); meta.note = `contact ${hit} of ${srcN}`;
  }
  if (def.attack) { // 칼 든 손이 가장 빠른 순간(= 베는 순간)과 그 앞뒤를 적어 둔다
    const sp = frames.map((f, i) => i === 0 ? 0 : f.feet.RightHand.distanceTo(frames[i - 1].feet.RightHand) * 30);
    let pk = 0; sp.forEach((v, i) => { if (v > sp[pk]) pk = i; });
    let s0 = pk; while (s0 > 0 && sp[s0] > sp[pk] * 0.3) s0--;
    let s1 = pk; while (s1 < srcN - 1 && sp[s1] > sp[pk] * 0.3) s1++;
    meta.hit = +(pk / 30).toFixed(3); meta.t0 = +(s0 / 30).toFixed(3); meta.t1 = +(s1 / 30).toFixed(3);
    const fwd = Math.max(...frames.map((f) => Math.hypot(f.hip.x, f.hip.z))) * K;
    meta.note = `peak ${pk} strike ${s0}~${s1} of ${srcN}, hips move ${fwd.toFixed(3)}`;
  }
  if (def.loop && (def.root === 'loop')) { // 왼발이 가장 앞에 나온 순간을 0으로 삼는다 (걷기와 달리기 발을 맞추려고)
    let best = 0; let bv = -1e9; frames.forEach((f, i) => { const v = f.feet.LeftFoot.z - f.feet.RightFoot.z; if (v > bv) { bv = v; best = i; } });
    meta.phase = +(best / (srcN - 1)).toFixed(4);
  }
  if (def.lift) { // 머리가 큰 캐릭터라 구를 때 머리가 땅에 묻힌다. 머리 공(반지름 = 키 × lift)이 땅에 닿지 않을 만큼 몸을 든다
    const R = def.lift * tHeight / K; const up = new THREE.Vector3();
    let raw = frames.map((f) => { up.set(0, 1, 0).applyQuaternion(f.q.Head.clone().multiply(sRest.Head.q.clone().invert())); return Math.max(0, R - (f.feet.Head.y - ground) - up.y * R); });
    raw = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - 2), i + 3)));
    for (let k = 0; k < 3; k++) raw = raw.map((x, i) => (raw[Math.max(0, i - 1)] + 2 * x + raw[Math.min(srcN - 1, i + 1)]) / 4);
    frames.forEach((f, i) => { f.hip.y += raw[i]; }); meta.note = `lift up to ${(Math.max(...raw) * K).toFixed(3)}`;
  }
  // 4) 우리 뼈대로 옮기고, 원하는 fps로 다시 뽑는다
  const step = 30 / def.fps; const outN = Math.floor((z - a) / step) + 1;
  const Q = new Float32Array(outN * BONES.length * 4); const P = new Float32Array(outN * 3);
  const world = {}; const tmp = new THREE.Quaternion(); const v = new THREE.Vector3();
  for (let i = 0; i < outN; i++) {
    const f = frames[Math.min(z, Math.round(a + i * step))];
    // 기준 자세에서 돈 만큼 (세계 좌표). 좌우를 뒤집을 때는 반대쪽 뼈의 값을 거울에 비춘다
    const Dw = {};
    for (const b of BONES) { const sb = def.mirror ? swap(b) : b; const D = f.q[sb].clone().multiply(sRest[sb].q.clone().invert()); Dw[b] = def.mirror ? mirQ(D) : D; }
    if (def.upright) { // 몸통을 세우고, 팔은 가슴을 따라, 다리는 허리를 따라 같이 세운다
      const I = new THREE.Quaternion(); const fix = {};
      for (const b of TORSO) { const D2 = I.clone().slerp(Dw[b], 1 - def.upright); fix[b] = D2.clone().multiply(Dw[b].clone().invert()); Dw[b] = D2; }
      for (const b of BONES) if (!TORSO.includes(b)) Dw[b].premultiply(/Leg|Foot|Toe/.test(b) ? fix.Hips : fix.Spine2);
    }
    for (let bi = 0; bi < BONES.length; bi++) {
      const b = BONES[bi];
      world[b] = Dw[b].multiply(tBase[b]);
      const pq = parentOf[b] ? world[parentOf[b]] : hipsParentQ;
      tmp.copy(pq).invert().multiply(world[b]).normalize();
      if (i > 0) { // 앞 프레임과 같은 쪽 부호로 (사이를 곧게 섞을 수 있게)
        const o = ((i - 1) * BONES.length + bi) * 4;
        if (Q[o] * tmp.x + Q[o + 1] * tmp.y + Q[o + 2] * tmp.z + Q[o + 3] * tmp.w < 0) tmp.set(-tmp.x, -tmp.y, -tmp.z, -tmp.w);
      }
      tmp.toArray(Q, (i * BONES.length + bi) * 4);
    }
    v.set((def.mirror ? -1 : 1) * f.hip.x * K, tRest.Hips.p.y + (f.hip.y - hip0.y) * K, f.hip.z * K).applyMatrix4(hipsParentInv);
    v.toArray(P, i * 3);
  }
  return { name: def.name, fps: def.fps, n: outN, loop: Boolean(def.loop), dur: +((def.loop ? outN : outN - 1) / def.fps).toFixed(4), speed: +speed.toFixed(4), ...meta, Q, P };
}

const clips = [];
for (const def of CLIPS) {
  const c = bake(def); if (!c) { console.log('  (없음, 건너뜀)', def.file); continue; }
  // 반복 동작은 마지막 프레임이 첫 프레임과 같아서 하나 뺀다
  if (c.loop && c.n > 2) { c.n -= 1; c.Q = c.Q.subarray(0, c.n * BONES.length * 4); c.P = c.P.subarray(0, c.n * 3); c.dur = +(c.n / c.fps).toFixed(4); }
  clips.push(c);
  console.log(`${c.name.padEnd(7)} ${String(c.n).padStart(4)}f @${c.fps} ${c.dur}s speed ${c.speed}${c.phase != null ? ' phase ' + c.phase : ''}${c.hit != null ? ` hit ${c.hit} (${c.t0}~${c.t1})` : ''} ${c.note ?? ''}`);
}

// ---------- 파일로 ----------
// [uint32 머리말 길이][머리말 JSON][4바이트 맞춤][Int16 회전값 …][4바이트 맞춤][Float32 허리 위치 …]
let qOff = 0; let pOff = 0;
const head = { v: 1, bones: BONES, height: +tHeight.toFixed(4), restHip: tgt.by.get('Hips').position.toArray().map((x) => +x.toFixed(5)), clips: [] };
for (const c of clips) { const { Q, P, note, ...m } = c; head.clips.push({ ...m, q: qOff, p: pOff }); qOff += Q.length; pOff += P.length; }
const qAll = new Int16Array(qOff); const pAll = new Float32Array(pOff);
{ let qo = 0; let po = 0; for (const c of clips) { for (let i = 0; i < c.Q.length; i++) qAll[qo + i] = Math.round(Math.max(-1, Math.min(1, c.Q[i])) * 32767); qo += c.Q.length; pAll.set(c.P, po); po += c.P.length; } }
head.qLen = qOff; head.pLen = pOff;
let hj = Buffer.from(JSON.stringify(head), 'utf8'); const padH = (4 - ((4 + hj.length) % 4)) % 4; hj = Buffer.concat([hj, Buffer.alloc(padH, 0x20)]);
const qb = Buffer.from(qAll.buffer); const padQ = (4 - (qb.length % 4)) % 4;
const len = Buffer.alloc(4); len.writeUInt32LE(hj.length, 0);
const out = Buffer.concat([len, hj, qb, Buffer.alloc(padQ), Buffer.from(pAll.buffer)]);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out);
console.log('→', OUT, (out.length / 1024).toFixed(1) + ' KB,', clips.length, 'clips');
