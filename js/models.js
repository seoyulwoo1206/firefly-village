// 둥글둥글한 3D 모델 공장: 아바타, 이웃 동물, 나무, 바위, 수정, 이름표.
import * as THREE from '../vendor/three.mjs';
import { skinHumanoid } from './skin.js?v=5.28';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts }));
  return matCache.get(key);
}
function m(geo, material, shadow = true) {
  const x = new THREE.Mesh(geo, material);
  x.castShadow = shadow; x.receiveShadow = shadow;
  return x;
}
export function box(w, h, d, color, opts) { return m(new THREE.BoxGeometry(w, h, d), mat(color, opts)); }
const capsule = (r, len, color, opts) => m(new THREE.CapsuleGeometry(r, len, 8, 16), mat(color, opts));
const sphere = (r, color, opts, seg = 24) => m(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat(color, opts));

// 반짝이는 눈 (흰자 없이 큰 검은 눈 + 하이라이트 두 개: 귀여운 느낌)
const EYE_MAT = new THREE.MeshPhysicalMaterial({ color: '#1b1410', roughness: 0.1, clearcoat: 1 });
const HL_MAT = new THREE.MeshBasicMaterial({ color: '#fff' });
const cheekMats = new Map();
function cuteEye(r) {
  const g = new THREE.Group();
  const ball = m(new THREE.SphereGeometry(r, 16, 12), EYE_MAT, false);
  ball.scale.z = 0.5; g.add(ball);
  const h1 = m(new THREE.SphereGeometry(r * 0.32, 8, 6), HL_MAT, false);
  h1.position.set(r * 0.3, r * 0.35, r * 0.4); g.add(h1);
  const h2 = m(new THREE.SphereGeometry(r * 0.15, 8, 6), HL_MAT, false);
  h2.position.set(-r * 0.25, -r * 0.3, r * 0.42); g.add(h2);
  return g;
}
function face(g, y, z, r, spread, cheek = '#ff9aa2') {
  if (!cheekMats.has(cheek)) cheekMats.set(cheek, new THREE.MeshStandardMaterial({ color: cheek, transparent: true, opacity: 0.55, roughness: 1 }));
  for (const s of [-1, 1]) {
    const e = cuteEye(r); e.position.set(s * spread, y, z); g.add(e);
    const c = m(new THREE.SphereGeometry(r * 0.9, 12, 8), cheekMats.get(cheek), false);
    c.scale.set(1, 0.55, 0.3); c.position.set(s * (spread + r * 1.2), y - r * 1.6, z - 0.02); g.add(c);
  }
}

// 플레이어/사람형: 어깨가 넓고 팔다리에 관절이 있는 부드러운 윤곽의 모험가
const lathe = (pts, color, seg = 24) => m(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat(color));
const taper = (rt, rb, len, color) => m(new THREE.CylinderGeometry(rt, rb, len, 14), mat(color));
function humanEye(irisColor) {
  const g = new THREE.Group();
  const white = m(new THREE.SphereGeometry(0.058, 14, 10), mat('#fbf7f0', { roughness: 0.35 }), false); white.scale.set(1, 1.12, 0.45); g.add(white);
  const iris = m(new THREE.SphereGeometry(0.036, 12, 8), mat(irisColor, { roughness: 0.25 }), false); iris.scale.z = 0.4; iris.position.set(0, -0.004, 0.02); g.add(iris);
  const pupil = m(new THREE.SphereGeometry(0.019, 10, 8), EYE_MAT, false); pupil.scale.z = 0.4; pupil.position.set(0, -0.004, 0.032); g.add(pupil);
  const hl = m(new THREE.SphereGeometry(0.011, 8, 6), HL_MAT, false); hl.position.set(0.014, 0.016, 0.04); g.add(hl);
  return g;
}
export function makeHumanoid({ skin = '#f0c29c', shirt = '#4f8fd6', pants = '#3b3f58', hair = '#3d2819', hat = '#d9a74a', scarf = '#e0574f', eyes = '#3f6fa8' } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const role = (mesh, r) => { mesh.userData.role = r; return mesh; };
  const leather = '#6b4426'; const bootC = '#4a2f1c';

  // ---- 골반과 다리 (허벅지 → 무릎 → 정강이 → 부츠) ----
  const pelvis = role(sphere(0.34, pants), 'pants'); pelvis.scale.set(1, 0.6, 0.76); pelvis.position.y = 1.34; body.add(pelvis);
  const leg = (sx) => {
    const hip = new THREE.Group(); hip.position.set(sx * 0.18, 1.34, 0);
    const thigh = role(taper(0.165, 0.135, 0.56, pants), 'pants'); thigh.position.y = -0.3; hip.add(thigh);
    const kneeBall = role(sphere(0.137, pants, {}, 14), 'pants'); kneeBall.position.y = -0.6; hip.add(kneeBall);
    const knee = new THREE.Group(); knee.position.y = -0.6; hip.add(knee);
    const pad = sphere(0.105, leather, {}, 12); pad.scale.set(1, 1.15, 0.55); pad.position.set(0, 0, 0.1); knee.add(pad);
    const shin = role(taper(0.13, 0.108, 0.44, pants), 'pants'); shin.position.y = -0.24; knee.add(shin);
    const cuff = taper(0.148, 0.135, 0.22, bootC); cuff.position.y = -0.47; knee.add(cuff);
    const cuffTop = m(new THREE.TorusGeometry(0.142, 0.026, 8, 16), mat(leather)); cuffTop.rotation.x = Math.PI / 2; cuffTop.position.y = -0.375; knee.add(cuffTop);
    const foot = sphere(0.155, bootC, {}, 16); foot.scale.set(0.95, 0.6, 1.7); foot.position.set(0, -0.61, 0.1); knee.add(foot);
    const sole = m(new THREE.BoxGeometry(0.25, 0.05, 0.48), mat('#2a1c12')); sole.position.set(0, -0.69, 0.1); knee.add(sole);
    body.add(hip);
    return [hip, knee];
  };
  const [legL, kneeL] = leg(-1); const [legR, kneeR] = leg(1);

  // ---- 몸통 (허리가 들어가고 가슴과 어깨가 넓은 곡선) ----
  const torso = new THREE.Group(); torso.position.y = 1.4; body.add(torso);
  const chest = role(lathe([[0, -0.06], [0.2, -0.05], [0.245, 0.02], [0.25, 0.14], [0.285, 0.32], [0.33, 0.5], [0.34, 0.6], [0.3, 0.7], [0.2, 0.775], [0.1, 0.81], [0, 0.82]], shirt), 'shirt');
  chest.scale.set(1.26, 1, 0.76); torso.add(chest);
  const belt = m(new THREE.TorusGeometry(0.245, 0.042, 8, 24), mat(leather)); belt.rotation.x = Math.PI / 2; belt.scale.set(1.27, 0.77, 1); belt.position.y = 0.02; torso.add(belt);
  const buckle = m(new THREE.BoxGeometry(0.1, 0.085, 0.03), mat('#ffd23f', { metalness: 0.7, roughness: 0.3 })); buckle.position.set(0, 0.02, 0.215); torso.add(buckle);
  const pouch = m(new THREE.BoxGeometry(0.13, 0.15, 0.09), mat(leather)); pouch.position.set(0.28, -0.04, 0.1); pouch.rotation.y = 0.5; torso.add(pouch);
  const part = (mesh, p) => { mesh.userData.part = p; return mesh; };
  const strap = m(new THREE.BoxGeometry(0.07, 0.86, 0.02), mat(leather)); strap.position.set(0, 0.36, 0.225); strap.rotation.z = 0.62; strap.rotation.x = -0.06; torso.add(part(strap, 'pack'));
  const strapB = m(new THREE.BoxGeometry(0.07, 0.86, 0.02), mat(leather)); strapB.position.set(0, 0.36, -0.225); strapB.rotation.z = -0.62; torso.add(part(strapB, 'pack'));
  const pack = sphere(0.2, leather, {}, 16); pack.scale.set(1.05, 1.2, 0.6); pack.position.set(0, 0.4, -0.3); torso.add(part(pack, 'pack'));
  const flap = sphere(0.19, '#8a5a34', {}, 14); flap.scale.set(1.08, 0.55, 0.62); flap.position.set(0, 0.54, -0.31); torso.add(part(flap, 'pack'));
  // 목과 목수건
  const neck = taper(0.1, 0.115, 0.16, skin); neck.position.y = 0.86; torso.add(neck);
  const ker = role(m(new THREE.TorusGeometry(0.15, 0.06, 10, 20), mat(scarf)), 'scarf'); ker.rotation.x = Math.PI / 2; ker.scale.set(1.15, 0.98, 1); ker.position.y = 0.81; torso.add(part(ker, 'scarf0'));
  const knot = role(m(new THREE.ConeGeometry(0.11, 0.2, 10), mat(scarf)), 'scarf'); knot.rotation.x = Math.PI; knot.scale.z = 0.5; knot.position.set(0, 0.69, 0.2); torso.add(part(knot, 'scarf0'));

  // ---- 머리 (턱이 갸름한 얼굴, 눈·눈썹·코·귀, 덩어리진 머리카락) ----
  const head = new THREE.Group(); head.position.y = 1.23; head.scale.setScalar(1.2); torso.add(head);
  const skull = sphere(0.255, skin); skull.scale.set(0.96, 1.06, 1); head.add(skull);
  const jaw = sphere(0.2, skin, {}, 18); jaw.scale.set(0.9, 0.82, 0.92); jaw.position.set(0, -0.13, 0.035); head.add(jaw);
  for (const s of [-1, 1]) {
    const ear = sphere(0.055, skin, {}, 10); ear.scale.set(0.5, 1, 0.8); ear.position.set(s * 0.245, -0.03, -0.01); head.add(ear);
    const e = humanEye(eyes); e.position.set(s * 0.098, -0.005, 0.222); e.rotation.y = s * 0.18; head.add(e);
    const brow = role(m(new THREE.CapsuleGeometry(0.014, 0.075, 4, 8), mat(hair)), 'hair'); brow.rotation.z = Math.PI / 2 + s * 0.16; brow.position.set(s * 0.1, 0.082, 0.236); head.add(brow);
  }
  const nose = sphere(0.04, skin, {}, 10); nose.scale.set(0.75, 0.85, 1); nose.position.set(0, -0.065, 0.252); head.add(nose);
  const mouth = m(new THREE.TorusGeometry(0.042, 0.01, 6, 12, Math.PI), mat('#8a4433')); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.15, 0.218); head.add(mouth);
  const hairG = new THREE.Group(); head.add(hairG);
  const cap = role(m(new THREE.SphereGeometry(0.272, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), mat(hair)), 'hair'); cap.rotation.x = -0.32; cap.scale.set(0.98, 1.06, 1.02); hairG.add(cap);
  const back = role(sphere(0.24, hair, {}, 16), 'hair'); back.scale.set(1, 0.95, 0.8); back.position.set(0, -0.07, -0.085); hairG.add(back);
  for (const [x, y, z, sx, rz] of [[-0.15, 0.2, 0.17, 1.0, 0.5], [-0.05, 0.235, 0.2, 1.15, 0.25], [0.07, 0.23, 0.19, 1.2, -0.1], [0.17, 0.17, 0.14, 0.95, -0.55], [0.0, 0.3, 0.06, 1.3, 0.1]]) {
    const lock = part(role(sphere(0.085, hair, {}, 12), 'hair'), 'locks'); lock.scale.set(sx * 1.25, 0.62, 0.95); lock.rotation.z = rz; lock.position.set(x, y, z); hairG.add(lock);
  }
  for (const s of [-1, 1]) { const side = role(sphere(0.07, hair, {}, 10), 'hair'); side.scale.set(0.5, 1.5, 1); side.position.set(s * 0.235, 0.03, 0.06); hairG.add(side); }
  // 모자 (챙이 넓은 모험가 모자)
  const hatG = new THREE.Group(); hatG.position.y = 0.17; hatG.rotation.x = -0.16; head.add(hatG);
  const brim = role(m(new THREE.CylinderGeometry(0.47, 0.5, 0.035, 28), mat(hat || '#d9a74a')), 'hat'); hatG.add(brim);
  const crown = role(lathe([[0.275, 0], [0.27, 0.12], [0.24, 0.22], [0.16, 0.265], [0, 0.275]], hat || '#d9a74a', 22), 'hat'); crown.position.y = 0.01; hatG.add(crown);
  const band = role(m(new THREE.CylinderGeometry(0.281, 0.285, 0.07, 22), mat('#8a4b2e')), 'band'); band.position.y = 0.055; hatG.add(band);
  hatG.visible = Boolean(hat);

  // ---- 팔 (어깨 → 팔꿈치 → 손) ----
  const arm = (sx) => {
    const sh = new THREE.Group(); sh.position.set(sx * 0.47, 0.66, 0);
    const delt = role(sphere(0.155, shirt, {}, 14), 'shirt'); delt.scale.set(1.05, 1, 1); sh.add(delt);
    const upper = role(taper(0.128, 0.11, 0.38, shirt), 'shirt'); upper.position.y = -0.22; sh.add(upper);
    const elbowBall = role(sphere(0.112, shirt, {}, 12), 'shirt'); elbowBall.position.y = -0.42; sh.add(elbowBall);
    const elbow = new THREE.Group(); elbow.position.y = -0.42; sh.add(elbow);
    const fore = taper(0.108, 0.088, 0.34, skin); fore.position.y = -0.18; elbow.add(fore);
    const wrist = m(new THREE.CylinderGeometry(0.1, 0.094, 0.11, 12), mat(leather)); wrist.position.y = -0.32; elbow.add(wrist);
    const hand = sphere(0.108, skin, {}, 12); hand.scale.set(0.8, 1.1, 1); hand.position.y = -0.44; elbow.add(hand);
    const thumb = sphere(0.042, skin, {}, 8); thumb.position.set(-sx * 0.065, -0.4, 0.07); elbow.add(thumb);
    torso.add(sh);
    return [sh, elbow];
  };
  const [armL, elbowL] = arm(-1); const [armR, elbowR] = arm(1);
  // 오른손 도끼 (나무·돌 캘 때만 꺼낸다)
  const tool = new THREE.Group();
  const handle = m(new THREE.CylinderGeometry(0.03, 0.036, 0.72, 8), mat('#8b5a2b')); tool.add(handle);
  const axeHead = m(new THREE.BoxGeometry(0.05, 0.2, 0.26), new THREE.MeshStandardMaterial({ color: '#9aa2ac', metalness: 0.8, roughness: 0.3 }));
  axeHead.position.set(0, 0.28, 0.1); tool.add(axeHead);
  const axeEdge = m(new THREE.CylinderGeometry(0.13, 0.13, 0.052, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#dfe6ee', metalness: 0.85, roughness: 0.2 }));
  axeEdge.rotation.z = Math.PI / 2; axeEdge.rotation.y = Math.PI / 2; axeEdge.position.set(0, 0.28, 0.2); tool.add(axeEdge);
  tool.position.set(0, -0.45, 0.22); tool.rotation.x = Math.PI / 2;
  tool.visible = false;
  elbowR.add(tool);
  // 칼 자리: 등(오른쪽 어깨 위로 손잡이가 나온다)과 오른손
  const backSlot = new THREE.Group(); backSlot.position.set(0.05, 0.38, -0.3); backSlot.rotation.set(0.12, 0, Math.PI + 0.62); torso.add(backSlot);
  const handSlot = new THREE.Group(); handSlot.position.set(0, -0.45, 0.04); handSlot.rotation.x = Math.PI / 2; elbowR.add(handSlot);
  g.userData = { body, torso, head, armL, armR, elbowL, elbowR, legL, legR, kneeL, kneeR, walk: 0, swing: 0, blade: axeHead, tool, backSlot, handSlot, sword: null, sheath: null, drawn: false, hatG, hairG, hair0: hair, wearG: {}, cape: null, wings: null };
  g.traverse((o) => { if (o.isMesh) o.userData.avatar = true; }); // 새 모델을 입힐 때 숨길 원래 몸 (나중에 붙는 칼·꾸미기·짐은 그대로 보인다)
  equipSword(g, 0, 0);
  skinHumanoid(g); // Tripo로 만든 모델을 입힌다 (파일을 못 받으면 원래 모습 그대로)
  return g;
}

// 옷 갈아입기: 셔츠·바지·모자·목도리 색을 바꾼다 (hat이 null이면 모자 벗기)
export function applyOutfit(g, o) {
  g.traverse((c) => {
    const r = c.userData?.role;
    if (!c.isMesh || !r) return;
    if (r === 'shirt' && o.shirt) c.material = mat(o.shirt);
    if (r === 'pants' && o.pants) c.material = mat(o.pants);
    if (r === 'scarf' && o.scarf) c.material = mat(o.scarf);
    if (r === 'hat' && o.hat) c.material = mat(o.hat);
    if (r === 'band' && o.band) c.material = mat(o.band);
  });
  g.userData.hatG.visible = Boolean(o.hat);
  setLook(g, { shirt: o.shirt, pants: o.pants });
}
// 새 모델(js/skin.js)을 입었을 때도 같은 색이 들어가도록 고른 색을 기억해 둔다
function setLook(g, part) {
  const u = g.userData; u.look = { ...(u.look ?? {}) };
  for (const [k, v] of Object.entries(part)) if (v !== undefined) u.look[k] = v;
  u.skin?.applyLook(u.look);
}


// ================= 꾸미기 (모자·얼굴·목·등 장신구와 염색) =================
const glow = (color, k = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
const gold = { metalness: 0.75, roughness: 0.28 };
const ringXZ = (r, tube, color, opts) => { const t = m(new THREE.TorusGeometry(r, tube, 8, 28), mat(color, opts)); t.rotation.x = Math.PI / 2; return t; };
// 머리에 얹는 것 (머리 그룹 기준 좌표: 정수리가 y≈0.28)
const HATS = {
  cap(c = '#e63946') { // 야구 모자
    const g = new THREE.Group(); g.rotation.x = -0.1;
    const dome = m(new THREE.SphereGeometry(0.295, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(c)); dome.scale.set(1, 0.98, 1.04); dome.position.y = 0.035; g.add(dome);
    const visor = sphere(0.2, c, {}, 18); visor.scale.set(1.05, 0.1, 1.1); visor.position.set(0, 0.06, 0.31); visor.rotation.x = 0.12; g.add(visor);
    const front = sphere(0.1, '#ffffff', {}, 12); front.scale.set(1, 0.9, 0.3); front.position.set(0, 0.17, 0.262); g.add(front);
    const btn = sphere(0.035, '#ffffff', {}, 10); btn.position.y = 0.325; g.add(btn);
    return g;
  },
  // v5.23 단짝이 된 주민이 주는 것들
  chef() { // 요리사 모자
    const g = new THREE.Group(); g.rotation.x = -0.1;
    const band = m(new THREE.CylinderGeometry(0.2, 0.215, 0.22, 20), mat('#ffffff', { roughness: 0.9 })); band.position.y = 0.3; g.add(band);
    for (const [x, z] of [[0, 0], [0.13, 0.06], [-0.13, 0.06], [0.08, -0.12], [-0.08, -0.12], [0, 0.14]]) { const p = sphere(0.15, '#ffffff', { roughness: 0.9 }, 14); p.position.set(x, 0.47, z); g.add(p); }
    return g;
  },
  band(c = '#e2533f') { // 이마에 두르는 머리띠 (뒤로 매듭 끈이 늘어진다)
    const g = new THREE.Group(); g.position.y = 0.12; g.rotation.x = -0.1;
    const b = ringXZ(0.272, 0.03, c, { roughness: 0.9 }); b.scale.set(1, 1.04, 1.9); g.add(b);
    const knot = sphere(0.045, c, { roughness: 0.9 }, 10); knot.position.set(0, 0, -0.3); g.add(knot);
    for (const s of [-1, 1]) { const t = m(new THREE.BoxGeometry(0.055, 0.22, 0.015), mat(c, { roughness: 0.9 })); t.position.set(s * 0.05, -0.11, -0.31); t.rotation.z = s * 0.28; t.rotation.x = 0.3; g.add(t); }
    return g;
  },
  ribbon(c = '#ff8fc0') { // 머리 위 큰 리본
    const g = new THREE.Group(); g.position.set(0.12, 0.3, 0.06); g.rotation.z = -0.3;
    for (const s of [-1, 1]) { const w = m(new THREE.ConeGeometry(0.115, 0.2, 12), mat(c)); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.115; w.scale.z = 0.5; g.add(w); }
    g.add(sphere(0.052, c, {}, 10));
    return g;
  },
  beanie(c = '#4ab8ff') { // 방울 털모자
    const g = new THREE.Group(); g.rotation.x = -0.14;
    const dome = m(new THREE.SphereGeometry(0.3, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(c, { roughness: 0.95 })); dome.scale.set(1, 1.12, 1.04); dome.position.y = 0.04; g.add(dome);
    const fold = ringXZ(0.285, 0.055, '#ffffff', { roughness: 0.95 }); fold.scale.set(1.02, 1.06, 1); fold.position.y = 0.06; g.add(fold);
    const pom = sphere(0.095, '#ffffff', { roughness: 1 }, 14); pom.position.y = 0.42; g.add(pom);
    return g;
  },
  straw() { // 밀짚모자
    const g = new THREE.Group(); g.position.y = 0.16; g.rotation.x = -0.14;
    const brim = m(new THREE.CylinderGeometry(0.6, 0.62, 0.03, 32), mat('#f0d488', { roughness: 0.95 })); g.add(brim);
    const edge = ringXZ(0.61, 0.02, '#d6b560'); g.add(edge);
    const crown = lathe([[0.28, 0], [0.285, 0.1], [0.26, 0.2], [0.17, 0.255], [0, 0.265]], '#f0d488', 24); g.add(crown);
    const band = m(new THREE.CylinderGeometry(0.29, 0.292, 0.07, 24), mat('#e2533f')); band.position.y = 0.05; g.add(band);
    const bow = sphere(0.06, '#e2533f', {}, 10); bow.scale.set(1.6, 0.8, 0.6); bow.position.set(0.2, 0.05, 0.21); g.add(bow);
    return g;
  },
  crown() { // 반짝 왕관
    const g = new THREE.Group(); g.position.y = 0.24; g.rotation.x = -0.16;
    const base = m(new THREE.CylinderGeometry(0.2, 0.19, 0.1, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#ffd23f', side: THREE.DoubleSide, ...gold })); base.position.y = 0.05; g.add(base);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = m(new THREE.ConeGeometry(0.05, 0.13, 4), mat('#ffd23f', gold)); sp.position.set(Math.sin(a) * 0.19, 0.16, Math.cos(a) * 0.19); sp.rotation.y = a; g.add(sp);
      const gem = m(new THREE.SphereGeometry(0.026, 8, 6), glow(['#ff4a6a', '#4ab8ff', '#7dff9a'][i % 3], 0.9), false); gem.position.set(Math.sin(a) * 0.2, 0.06, Math.cos(a) * 0.2); g.add(gem);
    }
    return g;
  },
  ears() { // 고양이 귀 머리띠
    const g = new THREE.Group();
    const band = m(new THREE.TorusGeometry(0.278, 0.024, 8, 24, Math.PI), mat('#ffffff')); band.position.y = 0.02; g.add(band);
    for (const s of [-1, 1]) {
      const ear = m(new THREE.ConeGeometry(0.095, 0.18, 4), mat('#ffffff')); ear.position.set(s * 0.155, 0.335, 0.02); ear.rotation.set(0, Math.PI / 4, -s * 0.28); ear.scale.z = 0.6; g.add(ear);
      const inn = m(new THREE.ConeGeometry(0.055, 0.11, 4), mat('#ff8fb8')); inn.position.set(s * 0.155, 0.322, 0.055); inn.rotation.set(0, Math.PI / 4, -s * 0.28); inn.scale.z = 0.5; g.add(inn);
    }
    return g;
  },
  flower() { // 꽃 화관
    const g = new THREE.Group(); g.position.y = 0.19; g.rotation.x = -0.2;
    g.add(ringXZ(0.268, 0.025, '#4f9a4a'));
    const cs = ['#ff7aa8', '#ffd23f', '#ffffff', '#ff9f1a', '#c79bff', '#ff7aa8', '#ffffff', '#ffd23f'];
    cs.forEach((c, i) => {
      const a = (i / cs.length) * Math.PI * 2;
      const f = sphere(0.055, c, {}, 10); f.scale.y = 0.7; f.position.set(Math.sin(a) * 0.272, 0.02, Math.cos(a) * 0.272); g.add(f);
      const mid = sphere(0.022, '#ffb300', {}, 8); mid.position.set(Math.sin(a) * 0.305, 0.03, Math.cos(a) * 0.305); g.add(mid);
    });
    return g;
  },
  phones() { // 헤드폰
    const g = new THREE.Group();
    const band = m(new THREE.TorusGeometry(0.285, 0.026, 8, 24, Math.PI), mat('#2a2a33')); band.position.y = 0.0; g.add(band);
    for (const s of [-1, 1]) {
      const cup = m(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 18), mat('#ff5fa2')); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.275, -0.03, 0); g.add(cup);
      const pad = m(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), mat('#2a2a33')); pad.rotation.z = Math.PI / 2; pad.position.set(s * 0.315, -0.03, 0); g.add(pad);
    }
    return g;
  },
  bolt() { // 번개 머리띠 (파쿠르 완주 선물)
    const g = new THREE.Group(); g.position.y = 0.13; g.rotation.x = -0.16;
    g.add(ringXZ(0.272, 0.03, '#ff7a2f'));
    const zig = new THREE.Group(); zig.position.set(0.17, 0.17, 0.21); zig.rotation.set(0.16, 0.65, -0.15); zig.scale.setScalar(1.7);
    const bm2 = glow('#ffe14a', 1.5);
    const a = m(new THREE.BoxGeometry(0.05, 0.13, 0.03), bm2, false); a.position.set(0.028, 0.075, 0); a.rotation.z = -0.55; zig.add(a);
    const mid = m(new THREE.BoxGeometry(0.11, 0.04, 0.03), bm2, false); mid.position.set(0, 0.012, 0); zig.add(mid);
    const b = m(new THREE.BoxGeometry(0.05, 0.14, 0.03), bm2, false); b.position.set(-0.03, -0.055, 0); b.rotation.z = -0.55; zig.add(b);
    const tip = m(new THREE.ConeGeometry(0.03, 0.07, 4), bm2, false); tip.position.set(-0.068, -0.125, 0); tip.rotation.z = Math.PI - 0.55; zig.add(tip);
    g.add(zig);
    return g;
  },
};
const FACES = {
  glasses() { // 동글 안경
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const rim = m(new THREE.TorusGeometry(0.066, 0.011, 8, 20), mat('#2a2a33')); rim.position.set(s * 0.1, -0.005, 0.262); rim.rotation.y = s * 0.16; g.add(rim);
      const arm = m(new THREE.BoxGeometry(0.012, 0.012, 0.24), mat('#2a2a33')); arm.position.set(s * 0.2, 0.0, 0.14); arm.rotation.y = s * 0.28; g.add(arm);
    }
    const br = m(new THREE.BoxGeometry(0.07, 0.012, 0.012), mat('#2a2a33')); br.position.set(0, 0.0, 0.272); g.add(br);
    return g;
  },
  shades() { // 선글라스
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const lens = sphere(0.078, '#16161e', { roughness: 0.12, metalness: 0.6 }, 16); lens.scale.set(1.05, 0.78, 0.22); lens.position.set(s * 0.1, -0.005, 0.258); lens.rotation.y = s * 0.16; g.add(lens);
      const arm = m(new THREE.BoxGeometry(0.014, 0.018, 0.24), mat('#16161e')); arm.position.set(s * 0.2, 0.01, 0.14); arm.rotation.y = s * 0.28; g.add(arm);
    }
    const br = m(new THREE.BoxGeometry(0.08, 0.02, 0.014), mat('#16161e')); br.position.set(0, 0.015, 0.272); g.add(br);
    return g;
  },
  stache() { // 멋쟁이 콧수염
    const g = new THREE.Group();
    for (const s of [-1, 1]) { const h = m(new THREE.CapsuleGeometry(0.02, 0.07, 4, 8), mat('#3d2819')); h.rotation.z = Math.PI / 2 + s * 0.35; h.position.set(s * 0.05, -0.115, 0.24); g.add(h); }
    return g;
  },
  goggles() { // 탐험가 고글 (던전 정복 선물): 이마에 걸친다
    const g = new THREE.Group(); g.position.y = 0.12; g.rotation.x = -0.12;
    const strap = ringXZ(0.262, 0.022, '#6b4426'); strap.scale.set(1, 1.04, 1); g.add(strap);
    for (const s of [-1, 1]) {
      const fr = m(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16), mat('#c9a227', gold)); fr.rotation.x = Math.PI / 2; fr.position.set(s * 0.095, 0, 0.245); fr.rotation.z = -s * 0.2; g.add(fr);
      const gl = m(new THREE.CylinderGeometry(0.058, 0.058, 0.064, 16), glow('#7fe8ff', 0.7), false); gl.rotation.x = Math.PI / 2; gl.position.set(s * 0.095, 0, 0.25); g.add(gl);
    }
    return g;
  },
};
// 목에 두르는 것 (몸통 그룹 기준: 목이 y≈0.82)
const NECKS = {
  long(c = '#e63946') { // 긴 목도리
    const g = new THREE.Group();
    const wrap = ringXZ(0.155, 0.075, c, { roughness: 0.95 }); wrap.scale.set(1.15, 1, 1); wrap.position.y = 0.81; g.add(wrap);
    for (const [x, len, rz] of [[0.09, 0.42, 0.08], [-0.02, 0.3, -0.06]]) {
      const tail = m(new THREE.BoxGeometry(0.13, len, 0.05), mat(c, { roughness: 0.95 })); tail.position.set(x, 0.76 - len / 2, 0.245); tail.rotation.z = rz; tail.rotation.x = -0.08; g.add(tail);
      const tip = m(new THREE.BoxGeometry(0.135, 0.06, 0.055), mat('#ffffff', { roughness: 0.95 })); tip.position.set(x - rz * len * 0.5, 0.76 - len, 0.262); tip.rotation.z = rz; g.add(tip);
    }
    return g;
  },
  bow(c = '#ff5fa2') { // 나비넥타이
    const g = new THREE.Group(); g.position.set(0, 0.74, 0.215);
    for (const s of [-1, 1]) { const w = m(new THREE.ConeGeometry(0.075, 0.13, 10), mat(c)); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.075; w.scale.z = 0.5; g.add(w); }
    const k = sphere(0.035, c, {}, 10); g.add(k);
    return g;
  },
  sash(c = '#ffd23f') { // 어깨띠: 어깨에서 반대쪽 허리로
    const g = new THREE.Group();
    for (const s of [1, -1]) { const b = m(new THREE.BoxGeometry(0.14, 0.9, 0.022), mat(c, { roughness: 0.75 })); b.position.set(0, 0.36, s * 0.238); b.rotation.z = s * 0.62; g.add(b); }
    const pin = m(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 14), mat('#fff6d0', gold)); pin.rotation.x = Math.PI / 2; pin.position.set(0.2, 0.08, 0.24); g.add(pin);
    return g;
  },
  lei(c = '#ff9ec4') { // 꽃목걸이
    const g = new THREE.Group(); // 어깨에 걸쳐 가슴 앞으로 늘어진다
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const front = (Math.cos(a) + 1) / 2; const f = sphere(0.068, i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? c : '#ffd23f', { roughness: 0.9 }, 10); f.position.set(Math.sin(a) * 0.27, 0.8 - front * 0.2, -0.17 + front * 0.43); g.add(f); }
    return g;
  },
  lamp(c) { // 반딧불 목걸이 (c를 주면 그 색으로 빛난다)
    const g = new THREE.Group();
    const chain = m(new THREE.TorusGeometry(0.2, 0.012, 6, 28), mat('#c9a227', gold)); chain.rotation.x = Math.PI / 2 - 0.55; chain.scale.set(1.1, 1, 1); chain.position.set(0, 0.72, 0.06); g.add(chain);
    const bulb = m(new THREE.SphereGeometry(c ? 0.06 : 0.05, 12, 10), glow(c ?? '#fff27a', c ? 1.3 : 2.2), false); bulb.position.set(0, 0.6, 0.25); g.add(bulb);
    const capm = m(new THREE.CylinderGeometry(0.025, 0.03, 0.03, 8), mat('#c9a227', gold)); capm.position.set(0, 0.652, 0.245); g.add(capm);
    return g;
  },
};
// 등에 메는 것
const BACKS = {
  cape(c = '#e63946', u) { // 펄럭이는 망토
    const g = new THREE.Group();
    const pivot = new THREE.Group(); pivot.position.set(0, 0.76, -0.3); g.add(pivot);
    const geo = new THREE.PlaneGeometry(0.86, 1.2, 8, 8); const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); const t = (0.6 - pos.getY(i)) / 1.2; // 0: 어깨, 1: 끝자락
      pos.setX(i, x * (0.78 + t * 0.5));
      pos.setZ(i, x * x * 0.9 * (1 - t * 0.6) - t * 0.1 + Math.sin(x * 9) * 0.015 * t); // 어깨를 감싸고 아래로 갈수록 뒤로 퍼진다
    }
    geo.translate(0, -0.6, 0); geo.computeVertexNormals();
    const cloth = m(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, side: THREE.DoubleSide })); pivot.add(cloth);
    const collar = m(new THREE.TorusGeometry(0.17, 0.045, 8, 20, Math.PI * 1.3), mat(c)); collar.rotation.set(Math.PI / 2, 0, Math.PI * 0.85); collar.position.set(0, 0.8, 0); collar.scale.set(1.15, 1, 1); g.add(collar);
    const clasp = m(new THREE.SphereGeometry(0.04, 10, 8), mat('#ffd23f', gold)); clasp.position.set(0, 0.76, 0.2); g.add(clasp);
    u.cape = pivot;
    return g;
  },
  wings(c, u) { // 반딧불 날개 (c를 주면 그 빛깔)
    const g = new THREE.Group(); const ws = [];
    const wm = new THREE.MeshStandardMaterial({ color: c ?? '#eaffb0', emissive: c ?? '#d8ff6a', emissiveIntensity: 1.1, transparent: true, opacity: 0.85, side: THREE.DoubleSide, roughness: 0.3, depthWrite: false });
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group(); hinge.position.set(s * 0.07, 0.52, -0.26);
      const up = m(new THREE.CircleGeometry(0.34, 20), wm, false); up.scale.set(1.5, 0.64, 1); up.position.set(s * 0.46, 0.16, 0); up.rotation.z = s * 0.42; hinge.add(up);
      const low = m(new THREE.CircleGeometry(0.22, 18), wm, false); low.scale.set(1.3, 0.6, 1); low.position.set(s * 0.28, -0.12, 0); low.rotation.z = -s * 0.35; hinge.add(low);
      hinge.rotation.y = s * 0.55; g.add(hinge); ws.push(hinge);
    }
    const tail = m(new THREE.SphereGeometry(0.07, 12, 10), glow('#f4ff7a', 2.4), false); tail.position.set(0, 0.24, -0.27); g.add(tail);
    u.wings = ws;
    return g;
  },
  shell(c = '#6fae5a') { // 거북 등딱지 가방
    const g = new THREE.Group(); g.position.set(0, 0.4, -0.3);
    const rim = sphere(0.3, '#e9e2b0', { roughness: 0.9 }, 18); rim.scale.set(1.1, 1.25, 0.34); g.add(rim);
    const dome = sphere(0.27, c, { roughness: 0.8 }, 18); dome.scale.set(1.08, 1.22, 0.62); dome.position.z = -0.03; g.add(dome);
    for (const [x, y] of [[0, 0], [0.14, 0.15], [-0.14, 0.15], [0.14, -0.15], [-0.14, -0.15]]) { const sp = sphere(0.075, '#3f7a3a', { roughness: 0.8 }, 10); sp.scale.set(1, 1, 0.4); sp.position.set(x, y, -0.19 + Math.abs(x) * 0.25); g.add(sp); }
    return g;
  },
  satchel(c = '#d6423a') { // 메는 가방
    const g = new THREE.Group();
    const bag = m(new THREE.BoxGeometry(0.4, 0.3, 0.15), mat(c, { roughness: 0.85 })); bag.position.set(0, 0.36, -0.31); g.add(bag);
    const flap = m(new THREE.BoxGeometry(0.42, 0.15, 0.17), mat('#f7f3e8', { roughness: 0.85 })); flap.position.set(0, 0.45, -0.31); g.add(flap);
    const clasp = m(new THREE.BoxGeometry(0.07, 0.07, 0.03), mat('#ffd23f', gold)); clasp.position.set(0, 0.37, -0.4); g.add(clasp);
    for (const s of [1, -1]) { const st = m(new THREE.BoxGeometry(0.06, 0.86, 0.022), mat(c, { roughness: 0.85 })); st.position.set(0, 0.36, s * 0.232); st.rotation.z = s * 0.62; g.add(st); }
    return g;
  },
  bear() { // 곰돌이 가방
    const g = new THREE.Group(); g.position.set(0, 0.42, -0.31);
    const b = sphere(0.21, '#b97a45', { roughness: 0.95 }, 18); b.scale.set(1.05, 1.1, 0.7); g.add(b);
    for (const s of [-1, 1]) { const e = sphere(0.075, '#b97a45', { roughness: 0.95 }, 12); e.position.set(s * 0.15, 0.2, -0.02); e.scale.z = 0.6; g.add(e); const ey = sphere(0.022, '#1b1410', {}, 8); ey.position.set(s * 0.07, 0.04, -0.14); g.add(ey); }
    const mz = sphere(0.07, '#f2d9b0', {}, 12); mz.scale.set(1.1, 0.8, 0.6); mz.position.set(0, -0.03, -0.13); g.add(mz);
    const ns = sphere(0.022, '#1b1410', {}, 8); ns.position.set(0, -0.01, -0.175); g.add(ns);
    for (const s of [-1, 1]) { const st = m(new THREE.BoxGeometry(0.06, 0.6, 0.02), mat('#8a5a34')); st.position.set(s * 0.2, 0.0, 0.52); g.add(st); }
    return g;
  },
};
const WEAR_MAKERS = { hat: HATS, face: FACES, neck: NECKS, back: BACKS };

// ================= 새 몸(Tripo 모델)에 맞춘 꾸미기 =================
// 새 몸은 머리카락이 풍성한 큰 머리에 몸통이 작아서, 예전 인형 치수로 만든 꾸미기는 머리 위에 뜨거나 몸에서 떨어져 보인다.
// 그래서 새 몸을 입은 아바타에게는 아래 치수로 다시 만든 것을 준다 (없는 종류는 예전 것을 FIT 값만큼 옮기고 줄여서 쓴다).
//   머리 그룹 좌표: 머리카락 덩어리는 x ±0.335, 위 0.28, 앞 0.23, 뒤 -0.31 / 눈 y -0.12 · z 0.2 / 입 y -0.225 / 귀 x ±0.3 · y -0.17
//   몸통 그룹 좌표: 목 y 0.56 / 어깨 y 0.52 · x ±0.25 / 가슴 앞 z 0.2~0.25, 등 z -0.17 / 허리띠 y 0
const HC = -0.035; // 머리카락 덩어리의 앞뒤 가운데
const ellRing = (rx, rz, tube, color, opts) => { const r = (rx + rz) / 2; const t = m(new THREE.TorusGeometry(r, tube, 8, 32), mat(color, opts)); t.rotation.x = Math.PI / 2; t.scale.set(rx / r, rz / r, 1); return t; };
const dome = (rx, ry, rz, color, opts) => { const d = m(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(color, opts)); d.scale.set(rx, ry, rz); return d; };
// 몸통을 비스듬히 한 바퀴 감는 띠 (어깨띠·가방끈): top 어깨 쪽 [x, y], bot 반대쪽 허리 [x, y]
function bodyLoop(width, color, opts, { top = [-0.15, 0.535], bot = [0.25, 0.0], zc = 0.035, rz = 0.24 } = {}) {
  const cx = (top[0] + bot[0]) / 2; const cy = (top[1] + bot[1]) / 2; const ax = (top[0] - bot[0]) / 2; const ay = (top[1] - bot[1]) / 2;
  const L = Math.hypot(ax, ay); const nx = (-ay / L) * width / 2; const ny = (ax / L) * width / 2; const N = 40;
  const pos = []; const idx = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2; const x = cx + ax * Math.cos(a); const y = cy + ay * Math.cos(a); const z = zc + rz * Math.sin(a);
    pos.push(x + nx, y + ny, z, x - nx, y - ny, z);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const band = m(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide, ...opts }));
  band.userData.at = (a) => new THREE.Vector3(cx + ax * Math.cos(a), cy + ay * Math.cos(a), zc + rz * Math.sin(a));
  return band;
}
const HATS_S = {
  cap(c = '#e63946') { // 야구 모자: 머리카락 덩어리를 덮어 쓰고 앞머리와 옆머리는 아래로 나온다
    const g = new THREE.Group(); g.position.set(0, 0.015, HC); g.rotation.x = -0.07;
    g.add(dome(0.352, 0.3, 0.312, c));
    const visor = sphere(0.17, c, {}, 18); visor.scale.set(1.2, 0.1, 1.0); visor.position.set(0, 0.035, 0.315); visor.rotation.x = 0.06; g.add(visor);
    const front = sphere(0.09, '#ffffff', {}, 12); front.scale.set(1, 0.9, 0.15); front.position.set(0, 0.15, 0.262); front.rotation.x = -0.5; g.add(front);
    const btn = sphere(0.035, '#ffffff', {}, 10); btn.position.y = 0.3; g.add(btn);
    return g;
  },
  chef() {
    const g = new THREE.Group(); g.position.set(0, 0, HC + 0.01); g.rotation.x = -0.08;
    const band = m(new THREE.CylinderGeometry(0.272, 0.292, 0.2, 24), mat('#ffffff', { roughness: 0.9 })); band.position.y = 0.19; g.add(band);
    for (const [x, z] of [[0, 0], [0.165, 0.08], [-0.165, 0.08], [0.1, -0.155], [-0.1, -0.155], [0, 0.18]]) { const p = sphere(0.185, '#ffffff', { roughness: 0.9 }, 14); p.position.set(x, 0.37, z); g.add(p); }
    return g;
  },
  band(c = '#e2533f') { // 머리띠: 앞머리 위로 두르고 뒤통수에서 묶는다
    const g = new THREE.Group(); g.position.set(0, 0.075, HC); g.rotation.x = -0.1;
    const b = ellRing(0.338, 0.287, 0.03, c, { roughness: 0.9 }); b.scale.z = 1.8; g.add(b);
    const knot = sphere(0.045, c, { roughness: 0.9 }, 10); knot.position.set(0, 0, -0.31); g.add(knot);
    for (const s of [-1, 1]) { const t = m(new THREE.BoxGeometry(0.055, 0.2, 0.015), mat(c, { roughness: 0.9 })); t.position.set(s * 0.045, -0.1, -0.318); t.rotation.z = s * 0.26; t.rotation.x = 0.04; g.add(t); }
    return g;
  },
  beanie(c = '#4ab8ff') {
    const g = new THREE.Group(); g.position.set(0, 0.02, HC); g.rotation.x = -0.1;
    g.add(dome(0.354, 0.34, 0.314, c, { roughness: 0.95 }));
    const fold = ellRing(0.352, 0.312, 0.05, '#ffffff', { roughness: 0.95 }); fold.position.y = 0.02; g.add(fold);
    const pom = sphere(0.085, '#ffffff', { roughness: 1 }, 14); pom.position.y = 0.39; g.add(pom);
    return g;
  },
  straw() {
    const g = new THREE.Group(); g.position.set(0, 0.09, HC + 0.01); g.rotation.x = -0.1;
    const brim = m(new THREE.CylinderGeometry(0.58, 0.6, 0.03, 32), mat('#f0d488', { roughness: 0.95 })); g.add(brim);
    g.add(ringXZ(0.59, 0.02, '#d6b560'));
    const crown = lathe([[0.3, 0], [0.3, 0.1], [0.275, 0.19], [0.18, 0.245], [0, 0.255]], '#f0d488', 24); crown.scale.z = 0.92; g.add(crown);
    const band = m(new THREE.CylinderGeometry(0.306, 0.308, 0.07, 24), mat('#e2533f')); band.scale.z = 0.92; band.position.y = 0.05; g.add(band);
    const bow = sphere(0.06, '#e2533f', {}, 10); bow.scale.set(1.6, 0.8, 0.6); bow.position.set(0.21, 0.05, 0.2); g.add(bow);
    return g;
  },
  flower() { // 꽃 화관: 머리카락 위에 얹는다
    const g = new THREE.Group(); g.position.set(0, 0.15, -0.012); g.rotation.x = -0.14;
    g.add(ellRing(0.27, 0.228, 0.025, '#4f9a4a'));
    const cs = ['#ff7aa8', '#ffd23f', '#ffffff', '#ff9f1a', '#c79bff', '#ff7aa8', '#ffffff', '#ffd23f'];
    cs.forEach((c, i) => {
      const a = (i / cs.length) * Math.PI * 2; const sx = Math.sin(a); const cz = Math.cos(a);
      const f = sphere(0.058, c, {}, 10); f.scale.y = 0.7; f.position.set(sx * 0.276, 0.02, cz * 0.234); g.add(f);
      const mid = sphere(0.022, '#ffb300', {}, 8); mid.position.set(sx * 0.31, 0.03, cz * 0.268); g.add(mid);
    });
    return g;
  },
  phones() { // 헤드폰: 귀를 덮고 띠는 머리카락 위로 넘어간다
    const g = new THREE.Group(); g.position.set(0, -0.16, -0.015);
    const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; const cx = Math.cos(a); const sy = Math.sin(a); const k = (Math.abs(cx) ** 3 + sy ** 3) ** (-1 / 3); pts.push(new THREE.Vector3(cx * k * 0.358, sy * k * 0.462, 0)); } // 머리카락 윤곽을 따라가는 둥근 네모
    g.add(m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.026, 8), mat('#2a2a33')));
    for (const s of [-1, 1]) {
      const cup = m(new THREE.CylinderGeometry(0.105, 0.105, 0.075, 18), mat('#ff5fa2')); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.348, -0.01, 0); g.add(cup);
      const pad = m(new THREE.CylinderGeometry(0.082, 0.082, 0.03, 16), mat('#2a2a33')); pad.rotation.z = Math.PI / 2; pad.position.set(s * 0.392, -0.01, 0); g.add(pad);
    }
    return g;
  },
  bolt() {
    const g = new THREE.Group(); g.position.set(0, 0.08, HC); g.rotation.x = -0.12;
    g.add(ellRing(0.338, 0.287, 0.03, '#ff7a2f'));
    const zig = HATS.bolt().children[1]; zig.position.set(0.215, 0.17, 0.2); g.add(zig);
    return g;
  },
};
const FACES_S = {
  glasses() {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const rim = m(new THREE.TorusGeometry(0.072, 0.011, 8, 22), mat('#2a2a33')); rim.position.set(s * 0.102, -0.12, 0.218); rim.rotation.y = s * 0.2; g.add(rim);
      const arm = m(new THREE.BoxGeometry(0.012, 0.012, 0.168), mat('#2a2a33')); arm.position.set(s * 0.2075, -0.113, 0.134); arm.rotation.y = -s * 0.397; g.add(arm);
    }
    const br = m(new THREE.BoxGeometry(0.066, 0.012, 0.012), mat('#2a2a33')); br.position.set(0, -0.112, 0.23); g.add(br);
    return g;
  },
  shades() {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const lens = sphere(0.084, '#16161e', { roughness: 0.12, metalness: 0.6 }, 16); lens.scale.set(1.05, 0.8, 0.2); lens.position.set(s * 0.102, -0.12, 0.218); lens.rotation.y = s * 0.2; g.add(lens);
      const arm = m(new THREE.BoxGeometry(0.014, 0.018, 0.168), mat('#16161e')); arm.position.set(s * 0.2075, -0.108, 0.134); arm.rotation.y = -s * 0.397; g.add(arm);
    }
    const br = m(new THREE.BoxGeometry(0.07, 0.02, 0.014), mat('#16161e')); br.position.set(0, -0.102, 0.232); g.add(br);
    return g;
  },
  goggles() { // 앞머리 위에 걸친다
    const g = new THREE.Group(); g.position.set(0, 0.075, HC); g.rotation.x = -0.1;
    g.add(ellRing(0.336, 0.283, 0.022, '#6b4426'));
    for (const s of [-1, 1]) {
      const fr = m(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16), mat('#c9a227', gold)); fr.rotation.x = Math.PI / 2; fr.position.set(s * 0.095, 0, 0.272); fr.rotation.z = -s * 0.2; g.add(fr);
      const gl = m(new THREE.CylinderGeometry(0.058, 0.058, 0.064, 16), glow('#7fe8ff', 0.7), false); gl.rotation.x = Math.PI / 2; gl.position.set(s * 0.095, 0, 0.277); g.add(gl);
    }
    return g;
  },
};
const NECKS_S = {
  long(c = '#e63946') { // 긴 목도리: 목에 감고 가슴 앞으로 두 가닥
    const g = new THREE.Group();
    const wrap = ellRing(0.14, 0.125, 0.06, c, { roughness: 0.95 }); wrap.position.set(0, 0.56, 0.01); g.add(wrap);
    for (const [x, len, rz] of [[0.075, 0.31, 0.09], [-0.035, 0.21, -0.07]]) {
      const t = new THREE.Group(); t.position.set(x, 0.535, 0.135); t.rotation.set(-0.36, 0, rz); g.add(t);
      const tail = m(new THREE.BoxGeometry(0.105, len, 0.04), mat(c, { roughness: 0.95 })); tail.position.y = -len / 2; t.add(tail);
      const tip = m(new THREE.BoxGeometry(0.109, 0.045, 0.044), mat('#ffffff', { roughness: 0.95 })); tip.position.y = -len; t.add(tip);
    }
    return g;
  },
  sash(c = '#ffd23f') { // 어깨띠: 어깨에서 반대쪽 허리로 몸에 붙여 두른다
    const g = new THREE.Group();
    const band = bodyLoop(0.105, c); g.add(band);
    const pin = m(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 14), mat('#fff6d0', gold)); pin.rotation.set(Math.PI / 2, 0, 0); pin.position.copy(band.userData.at(Math.PI * 0.72)); pin.position.z += 0.012; pin.rotation.z = -0.45; g.add(pin);
    return g;
  },
  lei(c = '#ff9ec4') { // 꽃목걸이: 어깨에 걸쳐 가슴 앞으로 늘어진다
    const g = new THREE.Group();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const front = (Math.cos(a) + 1) / 2; const f = sphere(0.056, i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? c : '#ffd23f', { roughness: 0.9 }, 10); f.position.set(Math.sin(a) * 0.19, 0.578 - 0.165 * front ** 1.5, -0.1 + front * 0.335); g.add(f); }
    return g;
  },
  lamp(c) {
    const g = new THREE.Group();
    const chain = m(new THREE.TorusGeometry(0.17, 0.011, 6, 28), mat('#c9a227', gold)); chain.rotation.x = Math.PI / 2 - 0.5; chain.scale.set(0.8, 1, 1); chain.position.set(0, 0.475, 0.065); g.add(chain);
    const bulb = m(new THREE.SphereGeometry(c ? 0.052 : 0.045, 12, 10), glow(c ?? '#fff27a', c ? 1.3 : 2.2), false); bulb.position.set(0, 0.34, 0.245); g.add(bulb);
    const capm = m(new THREE.CylinderGeometry(0.022, 0.026, 0.028, 8), mat('#c9a227', gold)); capm.position.set(0, 0.385, 0.232); g.add(capm);
    return g;
  },
};
const BACKS_S = {
  cape(c = '#e63946', u) {
    const g = new THREE.Group(); const H = 0.95;
    const pivot = new THREE.Group(); pivot.position.set(0, 0.515, -0.185); g.add(pivot);
    const geo = new THREE.PlaneGeometry(0.62, H, 8, 8); const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); const t = (H / 2 - pos.getY(i)) / H; // 0: 어깨, 1: 끝자락
      pos.setX(i, x * (0.8 + t * 0.5));
      pos.setZ(i, x * x * 0.7 * (1 - t * 0.6) - t * 0.06 + Math.sin(x * 12) * 0.012 * t);
    }
    geo.translate(0, -H / 2, 0); geo.computeVertexNormals();
    pivot.add(m(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, side: THREE.DoubleSide })));
    const collar = m(new THREE.TorusGeometry(0.135, 0.04, 8, 20, Math.PI * 1.3), mat(c)); collar.rotation.set(Math.PI / 2, 0, Math.PI * 0.85); collar.position.set(0, 0.545, 0.0); collar.scale.set(1.12, 1, 1); g.add(collar);
    const clasp = m(new THREE.SphereGeometry(0.034, 10, 8), mat('#ffd23f', gold)); clasp.position.set(0, 0.52, 0.14); g.add(clasp);
    u.cape = pivot;
    return g;
  },
  satchel(c = '#d6423a') { // 메는 가방: 끈을 몸에 붙여 두르고 가방은 등에
    const g = new THREE.Group();
    g.add(bodyLoop(0.05, c, {}, { zc: 0.03, rz: 0.245 }));
    const bag = m(new THREE.BoxGeometry(0.31, 0.23, 0.12), mat(c, { roughness: 0.85 })); bag.position.set(0.03, 0.2, -0.26); g.add(bag);
    const flap = m(new THREE.BoxGeometry(0.325, 0.115, 0.135), mat('#f7f3e8', { roughness: 0.85 })); flap.position.set(0.03, 0.27, -0.26); g.add(flap);
    const clasp = m(new THREE.BoxGeometry(0.055, 0.055, 0.03), mat('#ffd23f', gold)); clasp.position.set(0.03, 0.21, -0.33); g.add(clasp);
    return g;
  },
  bear() {
    const g = new THREE.Group();
    const b = BACKS.bear(); for (const c of [...b.children]) if (c.geometry?.type === 'BoxGeometry') b.remove(c); // 끈은 새 몸에 맞게 다시 단다
    b.position.set(0, 0.3, -0.24); b.scale.setScalar(0.8); g.add(b);
    for (const s of [-1, 1]) { const st = m(new THREE.BoxGeometry(0.045, 0.3, 0.018), mat('#8a5a34')); st.position.set(s * 0.135, 0.36, 0.178); st.rotation.x = -0.295; g.add(st); }
    return g;
  },
};
const SLIM_MAKERS = { hat: HATS_S, face: FACES_S, neck: NECKS_S, back: BACKS_S };
// 예전 것을 그대로 쓰되 자리만 맞추는 종류: [옮기기 x, y, z, 크기 x, y, z]
const SLIM_FIT = {
  hat: { ribbon: [0.012, -0.07, -0.04, 1.15, 1.15, 1.15], crown: [0, -0.1, -0.02, 1.1, 1.1, 1.1], ears: [0, -0.03, -0.03, 1.24, 1.06, 1.1] },
  face: { stache: [0, -0.075, 0.004, 1, 1, 1] },
  neck: { bow: [0, -0.154, 0.022, 0.85, 0.85, 0.85] },
  back: { wings: [0, -0.076, 0.038, 0.8, 0.8, 0.8], shell: [0, -0.05, 0.02, 0.78, 0.78, 0.78] },
};
function makeWear(slot, it, u) {
  if (u.skinKey) { // 새 몸을 입는 아바타
    const mk = SLIM_MAKERS[slot][it.kind];
    if (mk) return mk(it.color, u);
    const f = SLIM_FIT[slot][it.kind];
    if (f) { const w = new THREE.Group(); w.position.set(f[0], f[1], f[2]); w.scale.set(f[3], f[4], f[5]); w.add(WEAR_MAKERS[slot][it.kind](it.color, u)); return w; }
  }
  return WEAR_MAKERS[slot][it.kind](it.color, u);
}
const WEAR_PARENT = { hat: 'head', face: 'head', neck: 'torso', back: 'torso' };
// 옷 세트(o)의 색을 입힌 뒤, 부위별 꾸미기(w)를 덧입힌다.
// w = { hat, face, neck, back: { kind, color } | 'none' | null(세트 그대로), top, bottom, hair: 색 | null }
export function applyWear(g, o, w = {}) {
  const u = g.userData; u.rewear = () => applyWear(g, o, w);
  applyOutfit(g, { ...o, shirt: w.top || o.shirt, pants: w.bottom || o.pants });
  const hairC = w.hair || u.hair0;
  for (const slot of Object.keys(WEAR_MAKERS)) {
    const old = u.wearG[slot];
    if (old) { old.parent.remove(old); old.traverse((c) => { if (c.isMesh) c.geometry.dispose(); }); u.wearG[slot] = null; }
    if (slot === 'back') { u.cape = null; u.wings = null; }
    const it = w[slot];
    if (it && it !== 'none' && WEAR_MAKERS[slot][it.kind]) {
      const mesh = makeWear(slot, it, u);
      mesh.traverse((c) => { if (c.isMesh) { c.castShadow = true; } });
      u[WEAR_PARENT[slot]].add(mesh); u.wearG[slot] = mesh;
    }
  }
  const hatOn = Boolean(w.hat && w.hat !== 'none'); const fullHat = hatOn && ['cap', 'beanie', 'straw'].includes(w.hat.kind);
  u.hatG.visible = !w.hat && Boolean(o.hat);
  g.traverse((c) => {
    const p = c.userData?.part; const r = c.userData?.role;
    if (r === 'hair' && c.isMesh) c.material = mat(hairC);
    if (p === 'locks') c.visible = !fullHat;
    if (p === 'pack') c.visible = !w.back;
    if (p === 'scarf0') c.visible = !w.neck;
  });
  setLook(g, { hair: w.hair || null });
}

export function setToolLook(g, level, plus = 0) { equipSword(g, level, plus); }

// ex: { vy 세로 속도, turn 돌아야 할 각도(라디안), roll 구르기 진행 0~1 (없으면 null) } — 안 줘도 된다
export function animateHumanoid(g, speed, dt, airborne = false, ex = {}) {
  const u = g.userData;
  const moving = speed > 0.1;
  const run = Math.min(1, Math.max(0, speed) / 10);
  u.walk += dt * Math.max(speed, 0) * (1.55 - run * 0.2);
  const ph = u.walk; const s = moving ? Math.sin(ph) : 0; const c = moving ? Math.cos(ph) : 0;
  const amp = moving ? 0.55 + run * 0.6 : 0;
  const t = performance.now() / 1000;
  const k = Math.min(1, dt * 16);
  const to = (obj, ax, v, kk = k) => { obj.rotation[ax] += (v - obj.rotation[ax]) * kk; };
  // 속도가 붙을 때는 앞으로 쏠리고, 멈출 때는 뒤로 버틴다 (관성)
  const acc = dt > 0 ? (speed - (u.prevSpd ?? 0)) / dt : 0; u.prevSpd = speed;
  u.accLean = (u.accLean ?? 0) + (Math.max(-0.3, Math.min(0.24, acc * 0.012)) - (u.accLean ?? 0)) * Math.min(1, dt * 7);
  // 방향을 틀 때는 도는 쪽으로 몸이 기운다
  const turn = Math.max(-1, Math.min(1, (ex.turn ?? 0) * 1.2)) * (0.25 + run * 0.75);
  u.bank = (u.bank ?? 0) + (turn * 0.3 - (u.bank ?? 0)) * Math.min(1, dt * 9);
  const vy = ex.vy ?? 0;
  if (ex.roll != null) {
    // 구르기: 몸을 말고 앞으로 한 바퀴
    to(u.legL, 'x', -1.9, 1); to(u.legR, 'x', -1.7, 1); to(u.kneeL, 'x', 2.1, 1); to(u.kneeR, 'x', 2.0, 1);
    to(u.armL, 'x', -1.5); to(u.armL, 'z', -0.3); to(u.elbowL, 'x', -1.6);
    to(u.torso, 'x', 0.75); to(u.torso, 'y', 0);
  } else if (airborne) {
    if (vy > 2) { // 뛰어오르는 중: 몸을 쭉 펴고 한쪽 무릎을 올린다
      to(u.legL, 'x', -1.05); to(u.kneeL, 'x', 1.5); to(u.legR, 'x', 0.45); to(u.kneeR, 'x', 0.2);
      to(u.armL, 'x', -2.6); to(u.armL, 'z', -0.3); to(u.elbowL, 'x', -0.25);
      to(u.torso, 'x', -0.06 + run * 0.12);
    } else { // 떨어지는 중: 다리를 모으고 팔을 벌려 균형
      to(u.legL, 'x', -0.5); to(u.kneeL, 'x', 0.95); to(u.legR, 'x', -0.25); to(u.kneeR, 'x', 0.75);
      to(u.armL, 'x', -0.9); to(u.armL, 'z', -1.15); to(u.elbowL, 'x', -0.5);
      to(u.torso, 'x', 0.2 + run * 0.1);
    }
    to(u.torso, 'y', 0);
  } else {
    // 다리: 보폭이 크고, 뒤로 찰 때 무릎이 깊게 접힌다
    to(u.legL, 'x', s * amp - run * 0.12); to(u.legR, 'x', -s * amp - run * 0.12);
    to(u.kneeL, 'x', moving ? 0.12 + Math.max(0, -c) * (1.15 + run * 0.55) * amp : 0.04);
    to(u.kneeR, 'x', moving ? 0.12 + Math.max(0, c) * (1.15 + run * 0.55) * amp : 0.04);
    // 팔: 다리와 반대로 크게 흔들고, 달릴수록 팔꿈치를 접는다
    to(u.armL, 'x', moving ? -s * amp * 1.1 : Math.sin(t * 1.6) * 0.04);
    to(u.armL, 'z', -0.07 - run * 0.14 + (moving ? 0 : Math.sin(t * 0.8) * 0.02));
    to(u.elbowL, 'x', moving ? -(0.35 + run * 1.15) - Math.max(0, s) * 0.3 : -0.16);
    to(u.torso, 'x', (moving ? 0.07 + run * 0.3 : 0) + u.accLean);
    to(u.torso, 'y', s * amp * 0.28);
  }
  to(u.torso, 'z', -u.bank * 0.5 + (moving && !airborne ? c * 0.035 * run : 0));
  // 몸 전체: 걸음마다 통통, 틀 때 기울기, 숨쉬기와 무게 옮기기
  u.body.rotation.z += (-u.bank - u.body.rotation.z) * Math.min(1, dt * 10);
  u.body.position.x = !moving && !airborne ? Math.sin(t * 0.8) * 0.012 : 0;
  u.body.position.z = 0;
  u.body.position.y = moving && !airborne ? Math.abs(c) * (0.05 + run * 0.09) - run * 0.05 : Math.sin(t * 1.7) * 0.014;
  u.torso.scale.y = 1 + (moving ? 0 : Math.sin(t * 1.7) * 0.014);
  // 뛰어오를 땐 길쭉하게, 착지하면 납작하게 눌렸다 돌아온다
  const stretch = ex.roll != null ? 0 : airborne ? Math.max(-0.04, Math.min(0.07, vy * 0.006)) : 0;
  u.stretch = (u.stretch ?? 0) + (stretch - (u.stretch ?? 0)) * Math.min(1, dt * 14);
  if (u.land > 0) {
    u.land = Math.max(0, u.land - dt * 5.5);
    const L = Math.sin(Math.min(1, u.land) * Math.PI) * Math.min(1.4, Math.max(1, u.land + 0.4));
    u.body.position.y -= L * 0.2;
    to(u.kneeL, 'x', 1.25 * L, 1); to(u.kneeR, 'x', 1.25 * L, 1); to(u.legL, 'x', -0.6 * L, 1); to(u.legR, 'x', -0.6 * L, 1);
    to(u.torso, 'x', 0.35 * L); to(u.armL, 'z', -0.5 * L); to(u.armL, 'x', 0.3 * L);
    u.stretch = -0.07 * L;
  }
  u.body.scale.set(1 - u.stretch * 0.5, 1 + u.stretch, 1 - u.stretch * 0.5);
  if (ex.roll != null) { // 허리 높이를 중심으로 한 바퀴 돈다
    const a = ex.roll * Math.PI * 2; const R = 0.82;
    u.body.rotation.x = a; u.rolling = true;
    const y0 = R - Math.cos(a) * R; const yHead = y0 + 1.45 * Math.cos(a); // 발 쪽 끝과 머리 쪽 끝 높이
    u.body.position.y = y0 - (Math.min(y0, yHead) - 0.3) * Math.sin(ex.roll * Math.PI); // 낮은 쪽이 늘 땅 바로 위에 오게: 땅에 붙어 구른다
    u.body.scale.setScalar(0.86);
    u.body.position.z = -Math.sin(a) * R;
  } else if (u.rolling) { u.rolling = false; u.body.rotation.x = 0; }
  u.head.rotation.x += ((moving ? -run * 0.22 : 0) - u.accLean * 0.5 - u.head.rotation.x) * k;
  u.head.rotation.z = (moving ? s * 0.035 : 0) + u.bank * 0.5;
  u.head.rotation.y += ((moving ? -u.torso.rotation.y * 0.6 - u.bank * 0.8 : Math.sin(t * 0.45) * 0.14) - u.head.rotation.y) * k;
  if (u.swing > 0) {
    // 휘두르기 (1: 오른쪽에서 · 2: 되돌려 베기 · 3: 위에서 내려찍기 · 4: 찌르기)
    u.swing = Math.max(0, u.swing - dt * (u.swingSpd ?? 4));
    const p = 1 - u.swing; const kind = u.swingKind ?? 1;
    const wind = p < 0.22 ? p / 0.22 : 1; const hit = p < 0.22 ? 0 : Math.min(1, (p - 0.22) / 0.35);
    if (kind === 2) {
      u.armR.rotation.x = -1.6 * wind + hit * 0.6; u.armR.rotation.z = -0.9 * wind + hit * 2.0;
      u.elbowR.rotation.x = -0.8 * wind + hit * 0.6; u.torso.rotation.y = -0.6 * wind + hit * 1.2;
    } else if (kind === 3) {
      u.armR.rotation.x = -3.1 * wind + hit * 4.0; u.armR.rotation.z = 0.1;
      u.elbowR.rotation.x = -0.6 * wind + hit * 0.6; u.torso.rotation.y = 0.1 * wind;
      u.torso.rotation.x = -0.25 * wind + hit * 0.6;
    } else if (kind === 4) {
      u.armR.rotation.x = -0.6 * wind - hit * 1.0; u.armR.rotation.z = 0.05;
      u.elbowR.rotation.x = -1.2 * wind + hit * 1.2; u.torso.rotation.y = 0.5 * wind - hit * 0.6;
      u.torso.rotation.x = hit * 0.3;
    } else {
      u.armR.rotation.x = -2.7 * wind + hit * 3.2; u.armR.rotation.z = 0.25 * wind - hit * 0.45;
      u.elbowR.rotation.x = -1.0 * wind + hit * 0.85; u.torso.rotation.y = 0.6 * wind - hit * 1.25;
    }
    // 온몸으로 휘두른다: 한 발 내딛고, 허리를 숙이고, 왼팔은 뒤로 젖혀 균형
    const lunge = Math.sin(Math.min(1, p / 0.7) * Math.PI);
    if (!airborne && ex.roll == null) {
      if (!moving) { u.legL.rotation.x = -0.6 * lunge; u.kneeL.rotation.x = 0.55 * lunge; u.legR.rotation.x = 0.5 * lunge; u.kneeR.rotation.x = 0.25 * lunge; }
      u.body.position.y -= 0.11 * lunge;
      if (kind === 1 || kind === 2) u.torso.rotation.x = (moving ? 0.07 + run * 0.3 : 0) + 0.3 * hit - 0.1 * (1 - hit) * wind;
    }
    u.armL.rotation.x = 0.7 * lunge; u.armL.rotation.z = -0.55 * lunge; u.elbowL.rotation.x = -0.5 * lunge;
    u.head.rotation.y = -u.torso.rotation.y * 0.7; // 눈은 계속 앞을 본다
  } else if (u.chargePose > 0) {
    // 모으기: 칼을 뒤로 젖히고 몸을 비튼다
    const c = u.chargePose;
    to(u.armR, 'x', -1.6 - c * 0.9); to(u.armR, 'z', 0.35); to(u.elbowR, 'x', -0.9);
    u.torso.rotation.y += (0.8 * c - u.torso.rotation.y) * k; u.body.position.y = -0.08 * c;
  } else {
    const up = airborne && vy > 2; const tuck = ex.roll != null;
    to(u.armR, 'x', tuck ? -1.5 : airborne ? (up ? -2.6 : -0.9) : moving ? s * amp * 1.1 : -Math.sin(t * 1.6) * 0.04);
    to(u.armR, 'z', tuck ? 0.3 : airborne ? (up ? 0.3 : 1.15) : 0.07 + run * 0.14);
    to(u.elbowR, 'x', tuck ? -1.6 : airborne ? (up ? -0.25 : -0.5) : moving ? -(0.35 + run * 1.15) - Math.max(0, -s) * 0.3 : -0.16);
  }
  // 망토는 달리면 뒤로 날리고, 날개는 파닥인다
  if (u.cape) to(u.cape, 'x', airborne ? 0.75 : 0.1 + run * 0.7 + Math.sin(t * 2.2) * 0.04 + (moving ? Math.sin(ph * 2) * 0.05 : 0));
  if (u.wings) { const f = Math.sin(t * (airborne ? 34 : moving ? 22 : 5)) * (airborne ? 0.5 : moving ? 0.32 : 0.12); u.wings[0].rotation.y = 0.55 + f; u.wings[1].rotation.y = -0.55 - f; }
  // Tripo 모델을 입고 있으면 Mixamo 동작(js/motion.js)이 위 자세를 대신한다. 위 값들은 모자·칼 신호와, 동작 파일을 못 받았을 때를 위해 그대로 둔다
  u.skin?.drive?.(speed, dt, airborne, ex);
}

// ================= 주민 (둥근 동물 친구들) =================
export const SPECIES = {
  hedgehog: { body: '#b48a62', belly: '#f3dfc1', ears: 'none', extras: ['spines'] },
  otter: { body: '#8a5d3b', belly: '#d9b48c', ears: 'round', tail: 'long' },
  fairy: { body: '#dff9f1', belly: '#ffffff', ears: 'none', extras: ['wings', 'antenna'], float: true },
  raccoon: { body: '#8d9097', belly: '#ece7de', ears: 'point', tail: 'ring', extras: ['mask'] },
  bear: { body: '#8a5a34', belly: '#d9b98c', ears: 'bear', tail: 'bob', scale: 1.18 },
  squirrel: { body: '#c9783a', belly: '#f6e3c8', ears: 'point', tail: 'bushy', scale: 0.9 },
  frog: { body: '#58b84e', belly: '#e3f5b8', ears: 'none', muzzle: 'none', extras: ['frogeyes'] },
  badger: { body: '#5d5f66', belly: '#e9e6df', ears: 'round', tail: 'bob', extras: ['whiteface'], scale: 1.08 },
  sheep: { body: '#f4efe6', belly: '#ffffff', ears: 'cow', face: '#4a3d42', extras: ['wool'] },
  tiger: { body: '#f08c2e', belly: '#fff1d6', ears: 'round', tail: 'long', extras: ['stripes'], scale: 1.12 },
  owl: { body: '#8a6a4a', belly: '#e9d9bd', ears: 'tuft', muzzle: 'beak' },
  fox: { body: '#e8722c', belly: '#fff4e4', ears: 'point', tail: 'bushy', tailTip: '#ffffff' },
  rabbit: { body: '#f1ece4', belly: '#ffffff', ears: 'long', tail: 'bob', earInner: '#ffb3c1' },
  cat: { body: '#3d3a45', belly: '#f4f1ea', ears: 'point', tail: 'long', earInner: '#ffb3c1' },
  deer: { body: '#c08a52', belly: '#f3e2c4', ears: 'cow', tail: 'bob', extras: ['antlers'] },
  duck: { body: '#fff7d6', belly: '#ffffff', ears: 'none', muzzle: 'bill', tail: 'flat' },
  penguin: { body: '#2d3445', belly: '#ffffff', ears: 'none', muzzle: 'beak', extras: ['bigbelly'] },
  cow: { body: '#fbf7f0', belly: '#ffd9d0', ears: 'cow', tail: 'long', muzzle: 'snout', extras: ['horns', 'patches'] },
  chick: { body: '#ffe14a', belly: '#fff3a8', ears: 'none', muzzle: 'beak', extras: ['crest'], scale: 0.72 },
  turtle: { body: '#6fae5a', belly: '#e9e2b0', ears: 'none', muzzle: 'none', extras: ['shell'] },
};

export function makeCritter(kind, { cloth = '#e88fa5', acc = [], scale = 1 } = {}) {
  const S = SPECIES[kind] ?? SPECIES.bear;
  const has = (e) => (S.extras ?? []).includes(e);
  const g = new THREE.Group();
  const torso = new THREE.Group(); g.add(torso);
  const fixed = new THREE.Group(); torso.add(fixed); // 합쳐서 그릴 몸통 부품
  const faceCol = S.face ?? S.body;
  const body = sphere(0.62, S.body); body.scale.set(1, 1.1, 0.95); body.position.y = 0.8; fixed.add(body);
  const belly = sphere(0.45, S.belly); belly.scale.set(has('bigbelly') ? 1.2 : 1, has('bigbelly') ? 1.35 : 1.1, 0.6); belly.position.set(0, has('bigbelly') ? 0.8 : 0.72, 0.32); fixed.add(belly);
  if (!acc.includes('nocloth')) {
    const apron = m(new THREE.CylinderGeometry(0.55, 0.66, 0.5, 20, 1, true), new THREE.MeshStandardMaterial({ color: cloth, side: THREE.DoubleSide, roughness: 0.9 }));
    apron.position.y = 0.55; fixed.add(apron);
  }
  const head = new THREE.Group(); head.position.y = 1.75; torso.add(head);
  const skull = sphere(0.55, faceCol); head.add(skull);
  const mz = S.muzzle ?? 'round';
  if (mz === 'round' || mz === 'snout') {
    const muzzle = sphere(0.25, S.belly); muzzle.scale.set(mz === 'snout' ? 1.5 : 1.2, 0.85, 0.9); muzzle.position.set(0, -0.12, 0.45); head.add(muzzle);
    const nose = sphere(0.08, mz === 'snout' ? '#d98a8a' : '#2a1d17', { roughness: 0.2 }); nose.position.set(0, -0.04, 0.68); head.add(nose);
  } else if (mz === 'beak') {
    const beak = m(new THREE.ConeGeometry(0.13, 0.3, 10), mat('#f2a13a')); beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.08, 0.62); head.add(beak);
  } else if (mz === 'bill') {
    const bill = sphere(0.2, '#f2a13a'); bill.scale.set(1.3, 0.45, 1.3); bill.position.set(0, -0.12, 0.55); head.add(bill);
  } else {
    const mouth = m(new THREE.TorusGeometry(0.16, 0.02, 6, 14, Math.PI), mat('#3a5a2a')); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.12, 0.5); head.add(mouth);
  }
  if (has('frogeyes')) {
    for (const s of [-1, 1]) { const b = sphere(0.2, S.body); b.position.set(s * 0.28, 0.45, 0.15); head.add(b); const e = cuteEye(0.1); e.position.set(s * 0.28, 0.48, 0.32); head.add(e); }
  } else face(head, 0.08, 0.48, 0.075, 0.2);
  // 귀
  const inner = S.earInner ?? S.belly;
  for (const s of [-1, 1]) {
    if (S.ears === 'round') { const ear = sphere(0.13, S.body); ear.position.set(s * 0.4, 0.38, 0); head.add(ear); }
    else if (S.ears === 'bear') { const ear = sphere(0.19, S.body); ear.position.set(s * 0.4, 0.42, 0); head.add(ear); const i2 = sphere(0.1, inner); i2.position.set(s * 0.4, 0.42, 0.12); head.add(i2); }
    else if (S.ears === 'point') { const ear = m(new THREE.ConeGeometry(0.16, 0.34, 10), mat(S.body)); ear.position.set(s * 0.33, 0.52, 0); ear.rotation.z = -s * 0.2; head.add(ear); const i2 = m(new THREE.ConeGeometry(0.08, 0.2, 8), mat(inner)); i2.position.set(s * 0.33, 0.5, 0.08); i2.rotation.z = -s * 0.2; head.add(i2); }
    else if (S.ears === 'long') { const ear = capsule(0.1, 0.55, S.body); ear.position.set(s * 0.22, 0.85, -0.05); ear.rotation.z = -s * 0.15; head.add(ear); const i2 = capsule(0.05, 0.4, inner); i2.position.set(s * 0.22, 0.85, 0.05); i2.rotation.z = -s * 0.15; head.add(i2); }
    else if (S.ears === 'cow') { const ear = sphere(0.14, faceCol); ear.scale.set(1.6, 0.6, 0.8); ear.position.set(s * 0.6, 0.18, 0); ear.rotation.z = s * 0.4; head.add(ear); }
    else if (S.ears === 'tuft') { const ear = m(new THREE.ConeGeometry(0.1, 0.32, 8), mat('#5a422c')); ear.position.set(s * 0.36, 0.5, 0.05); ear.rotation.z = -s * 0.5; head.add(ear); }
  }
  // 팔다리 (걸을 때 흔들린다)
  const limb = (s, isArm) => {
    const pv = new THREE.Group();
    if (isArm) {
      pv.position.set(s * 0.58, 1.12, 0.08);
      const a = capsule(0.1, 0.3, S.body); a.position.y = -0.2; a.rotation.z = s * 0.35; pv.add(a);
      torso.add(pv);
    } else {
      pv.position.set(s * 0.25, 0.12, 0.08);
      const f = sphere(0.18, mz === 'beak' || mz === 'bill' ? '#f2a13a' : S.body); f.scale.set(1, 0.6, 1.3); pv.add(f);
      g.add(pv);
    }
    return pv;
  };
  const armL = limb(-1, true); const armR = limb(1, true);
  const footL = limb(-1, false); const footR = limb(1, false);
  // 꼬리
  if (S.tail === 'long') { const t = capsule(0.11, 0.7, S.body); t.position.set(0, 0.38, -0.66); t.rotation.x = 1.15; fixed.add(t); }
  else if (S.tail === 'bob') { const t = sphere(0.17, S.tailTip ?? S.belly); t.position.set(0, 0.5, -0.6); fixed.add(t); }
  else if (S.tail === 'flat') { const t = sphere(0.2, S.body); t.scale.set(1, 0.4, 1.2); t.position.set(0, 0.6, -0.62); t.rotation.x = -0.5; fixed.add(t); }
  else if (S.tail === 'bushy') {
    const t = sphere(0.34, S.body); t.scale.set(0.85, 1.5, 0.85); t.position.set(0, 0.95, -0.72); t.rotation.x = -0.35; fixed.add(t);
    const tip = sphere(0.2, S.tailTip ?? S.belly); tip.position.set(0, 1.42, -0.86); fixed.add(tip);
  } else if (S.tail === 'ring') {
    const tg = new THREE.Group(); tg.position.set(0, 0.5, -0.55); tg.rotation.x = -1.0;
    for (let i = 0; i < 5; i++) { const r = sphere(0.2 - i * 0.015, i % 2 ? '#2d2d33' : S.body); r.position.y = i * 0.2; tg.add(r); }
    fixed.add(tg);
  }
  // 종마다 다른 특징
  if (has('spines')) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2; const b = Math.random() * Math.PI * 0.55 + 0.2;
      const sp = m(new THREE.ConeGeometry(0.07, 0.38, 5), mat('#5a3d26'));
      const dir = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.cos(b), -Math.abs(Math.sin(b) * Math.sin(a)) - 0.2).normalize();
      sp.position.copy(dir.clone().multiplyScalar(0.55)).add(new THREE.Vector3(0, -0.15, -0.05));
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      head.add(sp);
    }
  }
  if (has('wings')) {
    for (const s of [-1, 1]) for (const [sy, sc] of [[0.2, 1], [-0.3, 0.7]]) {
      const wing = m(new THREE.CircleGeometry(0.55 * sc, 20), new THREE.MeshPhysicalMaterial({ color: '#e8fbff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, emissive: '#8ff', emissiveIntensity: 0.6, iridescence: 1 }), false);
      wing.scale.set(1, 1.5, 1); wing.position.set(s * 0.55, 1.2 + sy, -0.45); wing.rotation.y = s * 0.7; wing.rotation.z = s * 0.4;
      fixed.add(wing);
    }
  }
  if (has('antenna')) { const an = sphere(0.08, '#fff38a', { emissive: '#ffe066', emissiveIntensity: 2 }); an.position.set(0, 0.75, 0); head.add(an); }
  if (has('mask')) { const mask = sphere(0.36, '#2d2d33'); mask.scale.set(1.5, 0.45, 0.6); mask.position.set(0, 0.08, 0.3); head.add(mask); }
  if (has('whiteface')) { const st = sphere(0.3, '#f4f1ea'); st.scale.set(0.5, 1.5, 1.2); st.position.set(0, 0.15, 0.25); head.add(st); }
  if (has('stripes')) {
    for (let i = 0; i < 3; i++) { const st = box(0.34 - i * 0.06, 0.06, 0.12, '#3a2414'); st.position.set(0, 0.5 - i * 0.02, 0.1 + i * 0.14); st.rotation.x = -0.5 - i * 0.3; head.add(st); }
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const st = box(0.08, 0.3, 0.3, '#3a2414'); st.position.set(s * 0.6, 0.95 - i * 0.3, -0.05); fixed.add(st); }
  }
  if (has('wool')) {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const w = sphere(0.24, S.body, { roughness: 1 }, 12); w.position.set(Math.cos(a) * 0.42, 0.25 + Math.sin(a) * 0.28, -0.12 + Math.abs(Math.sin(a)) * -0.1); head.add(w); }
    const top = sphere(0.3, S.body, { roughness: 1 }, 12); top.position.set(0, 0.5, 0.05); head.add(top);
  }
  if (has('antlers')) {
    for (const s of [-1, 1]) {
      const a1 = capsule(0.035, 0.42, '#7a5a3a'); a1.position.set(s * 0.26, 0.72, -0.05); a1.rotation.z = -s * 0.35; head.add(a1);
      const a2 = capsule(0.03, 0.2, '#7a5a3a'); a2.position.set(s * 0.4, 0.82, -0.05); a2.rotation.z = -s * 1.1; head.add(a2);
    }
  }
  if (has('horns')) for (const s of [-1, 1]) { const h = m(new THREE.ConeGeometry(0.07, 0.22, 8), mat('#e9e2cf')); h.position.set(s * 0.3, 0.55, 0); h.rotation.z = -s * 0.4; head.add(h); }
  if (has('patches')) {
    const p1 = sphere(0.24, '#3d3338'); p1.scale.set(1, 0.9, 0.5); p1.position.set(0.28, 0.2, 0.3); head.add(p1);
    const p2 = sphere(0.3, '#3d3338'); p2.scale.set(0.5, 1, 1); p2.position.set(-0.5, 0.9, -0.15); fixed.add(p2);
  }
  if (has('crest')) for (let i = 0; i < 3; i++) { const c = sphere(0.09, '#ff8a3a', {}, 8); c.position.set(0, 0.58 + (i === 1 ? 0.06 : 0), -0.08 + i * 0.1); head.add(c); }
  if (has('shell')) {
    const sh = sphere(0.72, '#4a7a3a'); sh.scale.set(1, 1.05, 0.7); sh.position.set(0, 0.85, -0.3); fixed.add(sh);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const sp = sphere(0.16, '#7ab85a', {}, 8); sp.scale.z = 0.4; sp.position.set(Math.cos(a) * 0.38, 0.85 + Math.sin(a) * 0.4, -0.78); fixed.add(sp); }
  }
  // 직업 소품
  for (const a of acc) {
    if (a === 'chef') {
      const base = m(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 16), mat('#ffffff')); base.position.y = 0.6; head.add(base);
      const puff = sphere(0.36, '#ffffff'); puff.scale.y = 0.7; puff.position.y = 0.85; head.add(puff);
    } else if (a === 'glasses') {
      for (const s of [-1, 1]) { const gl = m(new THREE.TorusGeometry(0.11, 0.02, 6, 16), mat('#c9a227', { metalness: 0.8, roughness: 0.3 })); gl.position.set(s * 0.2, 0.08, 0.53); head.add(gl); }
    } else if (a === 'goggles') {
      const band = m(new THREE.TorusGeometry(0.55, 0.04, 6, 24), mat('#3a2a1c')); band.rotation.x = Math.PI / 2; band.position.y = 0.3; head.add(band);
      for (const s of [-1, 1]) { const gl = m(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14), mat('#8fd8ff', { metalness: 0.5, roughness: 0.1 })); gl.rotation.x = Math.PI / 2; gl.position.set(s * 0.18, 0.36, 0.48); head.add(gl); }
    } else if (a.startsWith('cap')) {
      const col = a.split(':')[1] ?? '#3b6fd6';
      const dome = m(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(col)); dome.position.y = 0.22; head.add(dome);
      const visor = box(0.5, 0.05, 0.36, col); visor.position.set(0, 0.26, 0.55); head.add(visor);
    } else if (a === 'straw') {
      const brim = m(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 22), mat('#e3c26a')); brim.position.y = 0.4; head.add(brim);
      const top = m(new THREE.CylinderGeometry(0.4, 0.48, 0.3, 18), mat('#e3c26a')); top.position.y = 0.56; head.add(top);
    } else if (a.startsWith('bow')) {
      const col = a.split(':')[1] ?? '#ff5a8a';
      for (const s of [-1, 1]) { const w = m(new THREE.ConeGeometry(0.14, 0.26, 4), mat(col)); w.rotation.z = s * Math.PI / 2; w.position.set(s * 0.14 + 0.25, 0.5, 0.15); head.add(w); }
    } else if (a.startsWith('headband')) {
      const band = m(new THREE.TorusGeometry(0.54, 0.05, 6, 24), mat(a.split(':')[1] ?? '#e63946')); band.rotation.x = Math.PI / 2; band.position.y = 0.2; head.add(band);
    } else if (a.startsWith('sash')) {
      const sash = m(new THREE.TorusGeometry(0.6, 0.07, 6, 24), mat(a.split(':')[1] ?? '#ffd23f')); sash.rotation.set(Math.PI / 2, 0.75, 0); sash.position.y = 0.95; sash.scale.set(1, 1, 1.25); fixed.add(sash);
    } else if (a.startsWith('scarf')) {
      const sc = m(new THREE.TorusGeometry(0.42, 0.1, 8, 20), mat(a.split(':')[1] ?? '#e0574f')); sc.rotation.x = Math.PI / 2; sc.position.y = 1.32; fixed.add(sc);
    } else if (a === 'bag') {
      const bag = box(0.4, 0.34, 0.2, '#8a5a2c'); bag.position.set(-0.6, 0.75, 0.2); fixed.add(bag);
      const strap = m(new THREE.TorusGeometry(0.6, 0.03, 6, 20), mat('#5a3a1c')); strap.rotation.set(Math.PI / 2, -0.8, 0); strap.position.y = 0.98; fixed.add(strap);
    } else if (a === 'flower') {
      const f = sphere(0.1, '#ff6f91', {}, 8); f.position.set(0.32, 0.45, 0.25); head.add(f);
      const c = sphere(0.05, '#ffd23f', {}, 8); c.position.set(0.32, 0.45, 0.34); head.add(c);
    } else if (a === 'hammer') {
      const hammer = new THREE.Group();
      const hh = m(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), mat('#7b5234')); hammer.add(hh);
      const hd = box(0.25, 0.14, 0.14, '#777', { metalness: 0.7 }); hd.position.y = 0.3; hammer.add(hd);
      hammer.position.set(0.12, -0.4, 0.15); hammer.rotation.x = 1.2; armR.add(hammer);
    } else if (a === 'whistle') {
      const w = sphere(0.06, '#ffd23f', { metalness: 0.6 }, 8); w.position.set(0, 1.15, 0.6); fixed.add(w);
    }
  }
  if (S.float) { const glow = new THREE.PointLight('#9ff', 1.5, 7); glow.position.y = 2.6; g.add(glow); }
  const sc = (S.scale ?? 1) * scale;
  g.scale.setScalar(sc);
  g.userData = { head, torso, fixed, armL, armR, footL, footR, float: Boolean(S.float), walkT: Math.random() * 6, height: 2.4 * sc };
  return g;
}

// mode: idle | walk | sit | work | wave | exercise | sweep
export function animateCritter(g, mode, speed, dt, t) {
  const u = g.userData;
  const k = Math.min(1, dt * 10);
  let ax = 0; let bx = 0; let fz = 0; let bob = 0; let roll = 0; let armZ = 0;
  if (mode === 'walk') {
    u.walkT += dt * (3.2 + speed * 1.6);
    const s = Math.sin(u.walkT);
    ax = s * 0.95; bx = -s * 0.95; fz = s * 0.28; bob = Math.abs(Math.cos(u.walkT)) * 0.11; roll = s * 0.1;
  } else if (mode === 'work') { bx = -1.6 + Math.sin(t * 7) * 0.9; bob = Math.sin(t * 7) * 0.02; }
  else if (mode === 'wave') { bx = -2.7; armZ = Math.sin(t * 9) * 0.35; bob = Math.sin(t * 3) * 0.02; }
  else if (mode === 'exercise') { bob = -0.12 + Math.sin(t * 4) * 0.14; ax = -2.4 + Math.sin(t * 4) * 0.5; bx = ax; }
  else if (mode === 'sweep') { ax = -0.9 + Math.sin(t * 3) * 0.3; bx = -0.9 - Math.sin(t * 3) * 0.3; roll = Math.sin(t * 3) * 0.05; }
  else if (mode === 'sit') { bob = -0.22; }
  else bob = Math.sin(t * 2.2 + u.walkT) * 0.015;
  u.armL.rotation.x += (ax - u.armL.rotation.x) * k;
  u.armR.rotation.x += (bx - u.armR.rotation.x) * k;
  u.armR.rotation.z = armZ;
  u.footL.position.z = 0.08 + fz; u.footR.position.z = 0.08 - fz;
  u.footL.position.y = 0.12 + Math.max(0, fz) * 0.5; u.footR.position.y = 0.12 + Math.max(0, -fz) * 0.5;
  u.torso.position.y += (bob - u.torso.position.y) * Math.min(1, dt * 14);
  u.torso.rotation.z = roll;
  u.torso.rotation.x += ((mode === 'walk' ? 0.08 + Math.min(0.1, speed * 0.03) : 0) - u.torso.rotation.x) * k; // 걸을 땐 살짝 앞으로
}

// 둥근 나무: 부드러운 잎 덩어리 여러 개
export function makeTree(rng = Math.random, kind = null) {
  const g = new THREE.Group();
  const t = kind ?? (rng() < 0.25 ? 'pine' : rng() < 0.15 ? 'blossom' : 'round');
  const h = 1.8 + rng() * 1.4;
  const trunk = m(new THREE.CylinderGeometry(0.22, 0.36, h, 10), mat('#7b5234', { roughness: 0.95 }));
  trunk.position.y = h / 2; g.add(trunk);
  if (t === 'pine') {
    for (let i = 0; i < 4; i++) {
      const c = m(new THREE.ConeGeometry(1.5 - i * 0.3, 1.5, 12), mat(i % 2 ? '#2f6e45' : '#367d4e'));
      c.position.y = h + i * 0.85; g.add(c);
    }
  } else {
    const greens = t === 'blossom' ? ['#ffb7c9', '#ffc9d6', '#f7a1b8'] : ['#5aad55', '#4f9a4a', '#6bbf5f', '#479447'];
    for (let i = 0; i < 6; i++) {
      const r = 0.7 + rng() * 0.6;
      const leaf = m(new THREE.IcosahedronGeometry(r, 2), mat(greens[Math.floor(rng() * greens.length)], { roughness: 0.85 }));
      leaf.position.set((rng() - 0.5) * 1.6, h + 0.4 + rng() * 1.2, (rng() - 0.5) * 1.6);
      g.add(leaf);
    }
    if (t === 'round' && rng() < 0.35) {
      for (let i = 0; i < 4; i++) {
        const apple = sphere(0.12, '#e0443a', {}, 10);
        apple.position.set((rng() - 0.5) * 2, h + 0.3 + rng(), (rng() - 0.5) * 2);
        g.add(apple);
      }
    }
  }
  g.userData.treeKind = t;
  return g;
}

export function makeRock(rng = Math.random, color = '#9a9a9a') {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(0.9 + rng() * 0.4, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + rng() * 0.3;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const r = m(geo, mat(color, { roughness: 0.95, flatShading: true }));
  r.position.y = 0.35; r.rotation.y = rng() * 3;
  g.add(r);
  if (rng() < 0.4) { const moss = m(new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#5d9a45', { roughness: 1 })); moss.position.y = 0.6; moss.scale.set(1, 0.3, 1); g.add(moss); }
  return g;
}

export function makeBush(rng = Math.random) {
  const g = new THREE.Group();
  const c = rng() < 0.3 ? '#3f8a46' : '#4f9a4a';
  for (let i = 0; i < 3; i++) {
    const b = m(new THREE.IcosahedronGeometry(0.45 + rng() * 0.25, 2), mat(c));
    b.position.set((rng() - 0.5) * 0.8, 0.35, (rng() - 0.5) * 0.8); g.add(b);
  }
  if (rng() < 0.5) for (let i = 0; i < 5; i++) { const berry = sphere(0.07, rng() < 0.5 ? '#3b5bdb' : '#e64980', {}, 8); berry.position.set((rng() - 0.5) * 1, 0.4 + rng() * 0.4, (rng() - 0.5) * 1); g.add(berry); }
  return g;
}

export function makeCrystal() {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const c = m(new THREE.OctahedronGeometry(0.3 + Math.random() * 0.25, 0), new THREE.MeshPhysicalMaterial({ color: '#8fd8ff', emissive: '#3fa9ff', emissiveIntensity: 1.1, roughness: 0.1, clearcoat: 1 }));
    c.scale.y = 2.4; c.position.set((Math.random() - 0.5) * 0.8, 0.6, (Math.random() - 0.5) * 0.8);
    c.rotation.z = (Math.random() - 0.5) * 0.6; c.rotation.x = (Math.random() - 0.5) * 0.4;
    g.add(c);
  }
  const light = new THREE.PointLight('#5bc0ff', 2.5, 8); light.position.y = 1.2; g.add(light);
  return g;
}

// 이름표 / 말풍선 스프라이트
export function makeLabel(text, color = '#ffffff', bg = 'rgba(0,0,0,0.45)', depthTest = false) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 54px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = bg;
  const w = Math.min(500, ctx.measureText(text).width + 44);
  ctx.beginPath(); ctx.roundRect(256 - w / 2, 22, w, 84, 42); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest, transparent: true }));
  s.scale.set(3.2, 0.8, 1);
  s.renderOrder = 10;
  return s;
}

// ================= 칼 (등에 차고 있다가 공격할 때 뽑는다) =================
// tier: 칼 종류 0~4 (나무·강철·반딧불·불꽃·달그림자), plus: 강화 단계 0~10.
// 종류가 오를수록 칼날 모양·손잡이·코등이가 화려해지고, 강화할수록 금장식·보석·빛이 붙는다.
const SWORD_LOOK = [
  { len: 0.78, w: 0.075, blade: '#b98a52', edge: null, guard: '#6b4426', grip: '#4a2f1a', pommel: '#6b4426', shape: 'wood', metal: 0 },
  { len: 0.92, w: 0.07, blade: '#e6ebf2', edge: null, guard: '#a8adb6', grip: '#5a3a22', pommel: '#a8adb6', shape: 'straight', metal: 0.5 },
  { len: 1.0, w: 0.074, blade: '#dff6ff', edge: '#3fd0ff', guard: '#e0b54a', grip: '#2a4a6a', pommel: '#e0b54a', shape: 'leaf', metal: 0.5, gem: '#5fe0ff' },
  { len: 1.06, w: 0.085, blade: '#ffd0a8', edge: '#ff6a1a', guard: '#3a2a26', grip: '#6a1a12', pommel: '#c9a227', shape: 'flame', metal: 0.45, gem: '#ff8a2a', wings: true },
  { len: 1.16, w: 0.072, blade: '#e8dcff', edge: '#9a5aff', guard: '#2a2240', grip: '#1a1428', pommel: '#c9b8ff', shape: 'moon', metal: 0.5, gem: '#c9a0ff', wings: true, rune: true },
];
function bladeShape(L, len, w) {
  const s = new THREE.Shape();
  if (L.shape === 'wood') { s.moveTo(-w, 0); s.lineTo(-w, len * 0.9); s.quadraticCurveTo(0, len * 1.02, w, len * 0.9); s.lineTo(w, 0); }
  else if (L.shape === 'leaf') { s.moveTo(-w * 0.8, 0); s.quadraticCurveTo(-w * 1.5, len * 0.55, -w * 0.4, len * 0.9); s.lineTo(0, len); s.lineTo(w * 0.4, len * 0.9); s.quadraticCurveTo(w * 1.5, len * 0.55, w * 0.8, 0); }
  else if (L.shape === 'flame') {
    s.moveTo(-w, 0);
    for (let i = 1; i <= 5; i++) s.quadraticCurveTo(-w * (i % 2 ? 1.5 : 0.6), len * (i - 0.5) / 6, -w * (1 - i * 0.12), len * i / 6);
    s.lineTo(0, len);
    for (let i = 5; i >= 1; i--) s.lineTo(w * (1 - i * 0.12), len * i / 6), s.quadraticCurveTo(w * (i % 2 ? 1.5 : 0.6), len * (i - 0.5) / 6, w * (1 - (i - 1) * 0.12), len * (i - 1) / 6);
    s.lineTo(w, 0);
  } else if (L.shape === 'moon') { s.moveTo(-w, 0); s.quadraticCurveTo(-w * 1.2, len * 0.6, -w * 2.2, len); s.quadraticCurveTo(w * 0.2, len * 0.75, w, len * 0.55); s.lineTo(w, 0); }
  else { s.moveTo(-w, 0); s.lineTo(-w, len * 0.85); s.lineTo(0, len); s.lineTo(w, len * 0.85); s.lineTo(w, 0); }
  return s;
}
export function makeSword(tier = 0, plus = 0) {
  const L = SWORD_LOOK[Math.max(0, Math.min(4, tier))];
  const g = new THREE.Group();
  const len = L.len * (1 + plus * 0.012);
  const gold = mat('#ffd23f', { metalness: 0.85, roughness: 0.25 });
  // 칼날 (얇게 밀어낸 모양 + 모서리를 둥글게)
  const geo = new THREE.ExtrudeGeometry(bladeShape(L, len, L.w), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.014, bevelSegments: 2, curveSegments: 6 });
  geo.translate(0, 0, -0.011);
  const glow = L.edge ? 0.5 + plus * 0.12 : plus >= 6 ? 0.25 : 0;
  const bladeMat = new THREE.MeshStandardMaterial({ color: L.blade, metalness: L.metal, roughness: L.metal ? 0.22 : 0.75, emissive: L.edge ?? (plus >= 6 ? '#ffd23f' : '#000000'), emissiveIntensity: glow });
  const blade = m(geo, bladeMat); blade.position.y = 0.1; g.add(blade);
  // 가운데 홈(풀러): 강철부터. 강화 3단계부터 금빛 줄
  if (tier >= 1) {
    const ful = m(new THREE.BoxGeometry(L.w * 0.35, len * 0.6, 0.05), plus >= 3 ? gold : mat('#8a929c', { metalness: 0.9, roughness: 0.3 }));
    ful.position.y = 0.1 + len * 0.38; g.add(ful);
  }
  // 코등이
  const gw = 0.2 + tier * 0.04 + (plus >= 4 ? 0.05 : 0);
  const guard = m(new THREE.CapsuleGeometry(0.03 + tier * 0.004, gw, 4, 10), tier >= 2 || plus >= 2 ? gold : mat(L.guard, { metalness: L.metal * 0.8, roughness: 0.4 }));
  guard.rotation.z = Math.PI / 2; guard.position.y = 0.09; g.add(guard);
  if (L.wings || plus >= 8) for (const s of [-1, 1]) {
    const wing = m(new THREE.ConeGeometry(0.035, 0.16, 8), gold); wing.position.set(s * (gw / 2 + 0.06), 0.14, 0); wing.rotation.z = -s * 0.9; g.add(wing);
  }
  // 손잡이 (감은 끈)
  const grip = m(new THREE.CylinderGeometry(0.026, 0.03, 0.2, 10), mat(L.grip, { roughness: 0.9 })); grip.position.y = -0.03; g.add(grip);
  for (let i = 0; i < 3; i++) { const r = m(new THREE.TorusGeometry(0.03, 0.007, 5, 12), plus >= 1 ? gold : mat('#2a1a10')); r.rotation.x = Math.PI / 2; r.position.y = -0.1 + i * 0.065; g.add(r); }
  // 손잡이 끝 (보석은 반딧불 검부터, 또는 강화 5단계부터)
  const pom = m(new THREE.SphereGeometry(0.04 + tier * 0.004, 12, 8), mat(L.pommel, { metalness: 0.7, roughness: 0.3 })); pom.position.y = -0.15; g.add(pom);
  const gemC = L.gem ?? (plus >= 5 ? '#ff4a6a' : null);
  if (gemC) {
    const gemMat = new THREE.MeshStandardMaterial({ color: gemC, emissive: gemC, emissiveIntensity: 0.8 + plus * 0.08, roughness: 0.15 });
    const gem = m(new THREE.OctahedronGeometry(0.04), gemMat); gem.position.set(0, 0.09, 0.03); g.add(gem);
    const gem2 = m(new THREE.OctahedronGeometry(0.028), gemMat); gem2.position.y = -0.18; g.add(gem2);
  }
  // 최고 단계 장식: 칼날을 감싸는 빛 고리
  if (L.rune || plus >= 10) {
    const ring = m(new THREE.TorusGeometry(0.11, 0.008, 6, 24), new THREE.MeshBasicMaterial({ color: L.edge ?? '#ffd23f', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), false);
    ring.position.y = 0.1 + len * 0.55; ring.rotation.x = Math.PI / 2; g.add(ring); g.userData.ring = ring;
  }
  g.userData.blade = blade; g.userData.len = len;
  return g;
}
// 칼집 (등): 칼을 꽂았을 때 칼날을 감싼다
function makeSheath(len, tier) {
  const g = new THREE.Group();
  const body = m(new THREE.CylinderGeometry(0.05, 0.075, len + 0.06, 10), mat(['#6b4426', '#4a3a2a', '#2a3a5a', '#5a1a12', '#241c38'][tier] ?? '#4a3a2a', { roughness: 0.6 }));
  body.scale.z = 0.45; body.position.y = 0.1 + len / 2; g.add(body);
  const tip = m(new THREE.SphereGeometry(0.06, 10, 8), mat('#c9a227', { metalness: 0.7, roughness: 0.3 })); tip.scale.set(1, 1.3, 0.5); tip.position.y = 0.13 + len; g.add(tip);
  const mouth = m(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), mat('#c9a227', { metalness: 0.7, roughness: 0.3 })); mouth.scale.z = 0.5; mouth.position.y = 0.12; g.add(mouth);
  return g;
}
// 아바타에 칼을 달거나 바꾼다
export function equipSword(g, tier, plus = 0) {
  const u = g.userData;
  if (u.sword) { u.sword.removeFromParent(); u.sword.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
  if (u.sheath) { u.sheath.removeFromParent(); u.sheath.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
  u.sword = makeSword(tier, plus);
  u.sheath = makeSheath(u.sword.userData.len, Math.max(0, Math.min(4, tier)));
  u.backSlot.add(u.sheath);
  (u.drawn ? u.handSlot : u.backSlot).add(u.sword);
  u.sword.rotation.y = u.drawn ? Math.PI / 2 : 0;
  u.sword.scale.setScalar(1.25); u.sheath.scale.setScalar(1.25);
  u.blade = u.sword.userData.blade;
}
export function drawSword(g, on) {
  const u = g.userData;
  if (!u.sword || u.drawn === on) return false;
  u.drawn = on;
  (on ? u.handSlot : u.backSlot).add(u.sword);
  u.sword.rotation.y = on ? Math.PI / 2 : 0; // 손에 들면 칼날이 세로로 서게
  return true;
}
