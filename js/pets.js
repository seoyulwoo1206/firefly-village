// 펫 키우기 (v5.22)
// 달맞이 공원의 "꼬리별 쉼터"에서 동물 친구를 입양해 이름을 지어 주고, 쓰다듬기·먹이·공 던지기로 친해진다.
// 하트가 오르면 선물을 물어 오고 던전에서 응원해 준다. 이스터에그 고양이 "반디"도 같이 살게 되면 여기서 돌본다.
// eggs.js처럼 three.js 말고는 전부 main.js가 넘겨주는 것(A)만 쓴다 (모듈 ?v가 엇갈려 두 벌 불리는 것 방지).
import * as THREE from '../vendor/three.mjs';

export const PET_KINDS = [
  { id: 'dog', icon: '🐶', name: '강아지', price: 250, lv: 1, trait: '킁킁 탐정', desc: '같이 걷다 보면 땅에 묻힌 ✨을 찾아 줘요', fav: ['꼬치', '도토리빵'], finds: [['✨', 12, 5], ['✨', 22, 2], ['소라 껍데기', 1, 1]], names: ['초코', '보리', '콩이', '두부', '호두', '밤이'] },
  { id: 'rabbit', icon: '🐰', name: '토끼', price: 250, lv: 1, trait: '먹보 채집꾼', desc: '당근이나 버섯 같은 먹을거리를 물어 와요', fav: ['당근', '방울버섯'], finds: [['당근', 1, 5], ['방울버섯', 1, 2], ['바람꽃', 1, 1]], names: ['솜이', '모찌', '구름', '토리', '눈꽃', '보들'] },
  { id: 'duck', icon: '🐥', name: '오리', price: 300, lv: 1, swim: true, trait: '꼬마 어부', desc: '헤엄을 칠 줄 알고, 물고기를 물어 와요', fav: ['통통 새우', '도토리빵'], finds: [['은빛 송어', 1, 5], ['통통 새우', 1, 2], ['소라 껍데기', 1, 2]], names: ['꽥꽥이', '단무지', '노랑이', '오동이', '삐약이'] },
  { id: 'fox', icon: '🦊', name: '여우', price: 600, lv: 5, trait: '재료 사냥꾼', desc: '나무·돌·수정 같은 재료를 찾아 줘요', fav: ['꼬치', '방울버섯'], finds: [['나무', 2, 4], ['돌', 2, 4], ['빛나는 수정', 1, 2], ['고대 목재', 1, 1]], names: ['단풍', '여울', '귤이', '노을', '살구'] },
  { id: 'penguin', icon: '🐧', name: '펭귄', price: 900, lv: 1, isle: 'ice', swim: true, trait: '바다 잠수부', desc: '헤엄을 잘 치고, 귀한 물고기와 가끔 진주를 물어 와요', fav: ['은빛 송어', '통통 새우', '무지개 붕어'], finds: [['무지개 붕어', 1, 4], ['달빛 메기', 1, 2], ['서리 결정', 1, 1], ['진주', 1, 0.6]], names: ['뽀송', '얼음이', '펭이', '눈송이', '빙수'] },
  { id: 'dragon', icon: '🐲', name: '아기 용', price: 2000, lv: 12, fire: true, trait: '꼬마 불꽃', desc: '던전에서 작은 불꽃으로 몬스터를 같이 공격해요', fav: ['꿀 도넛', '꼬치'], finds: [['불씨 광석', 1, 4], ['빛나는 수정', 1, 3], ['용암 구슬', 1, 0.6]], names: ['불씨', '콩불', '루비', '화롱이', '모락'] },
  { id: 'cat', icon: '🐈', name: '고양이', special: true, trait: '행운의 길고양이', desc: '숨바꼭질 끝에 가족이 된 고양이. 가끔 행운의 ✨을 물어 와요', fav: ['은빛 송어', '무지개 붕어'], finds: [['✨', 7, 4], ['✨', 77, 0.4], ['은빛 송어', 1, 2]], names: ['반디'] },
];
const KIND = Object.fromEntries(PET_KINDS.map((k) => [k.id, k]));
const HEARTS = [0, 20, 60, 130, 240]; // 이만큼 친해지면 하트가 하나씩 는다
const PERKS = { 2: '선물을 물어 와요', 3: '던전에서 응원해 줘요 (❤️ 조금씩 회복)', 4: '선물을 더 자주 물어 와요', 5: '단짝! 아침마다 깜짝 선물을 줘요' };
const SNACK = '펫 간식'; const SNACK_PRICE = 4;
const COLLARS = ['#e2533f', '#2f9be0', '#5fae5a', '#ffb62e', '#b06ae0', '#ff7fb0'];
const SH = { x: -24.5, z: 56.8 }; // 꼬리별 쉼터 오두막 (달맞이 공원 서쪽 잔디밭)
export const PET_SHELTER = { name: '꼬리별 쉼터', where: '달맞이 공원 서쪽', x: SH.x, z: SH.z }; // 주민의 길 안내(js/guide.js)도 이 이름과 자리를 쓴다
const DOOR = { x: SH.x + 3.3, z: SH.z };
const YARD = { x1: -28.5, x2: -17.5, z1: 59.6, z2: 63.7, gate: [-20.4, -18.6] }; // 울타리 마당 (북쪽에 들어가는 틈)
const DAY_SECONDS = 720;

const CSS = `
#petPanel { border-color: #b0406a; }
#petPanel .panel-head { background: linear-gradient(#ff86ab, #d9507c); }
@media (max-height: 520px) and (orientation: landscape) { #petPanel { width: min(560px, calc(100vw - 150px)); } }
.pet-card { background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 14px; padding: 10px 12px; margin-bottom: 8px; color: var(--ink, #3d2f22); }
.pet-top { display: flex; align-items: center; gap: 10px; }
.pet-top .ico { font-size: 2.1rem; line-height: 1; }
.pet-top b { font-size: 1.12rem; }
.pet-top small { display: block; color: var(--muted, #8b7964); font-weight: 700; font-size: .78rem; }
.pet-hearts { margin-left: auto; font-size: 1rem; letter-spacing: 1px; color: #ff5f86; white-space: nowrap; }
.pet-hearts i { font-style: normal; color: #d9c9ae; }
.pet-bar { display: grid; grid-template-columns: 22px 1fr 44px; align-items: center; gap: 6px; margin-top: 6px; font-size: .78rem; font-weight: 800; }
.pet-bar .track { height: 10px; border-radius: 99px; background: #eadcc0; overflow: hidden; }
.pet-bar .track div { height: 100%; border-radius: 99px; transition: width .25s; }
.pet-bar .love div { background: linear-gradient(#ff9bb5, #ff5f86); }
.pet-bar .food div { background: linear-gradient(#ffd77a, #f2a03b); }
.pet-bar .food.low div { background: linear-gradient(#ff9a8a, #e0503f); }
.pet-mood { margin: 7px 0 0; font-size: .86rem; font-weight: 700; }
.pet-mood small { display: block; color: var(--muted, #8b7964); font-weight: 700; margin-top: 2px; }
.pet-acts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 9px; }
.pet-acts button { padding: 8px 2px 6px; font-size: 1.25rem; line-height: 1.1; display: flex; flex-direction: column; align-items: center; gap: 2px; }
.pet-acts button span { font-size: .72rem; font-weight: 800; }
.pet-sub { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; align-items: center; }
.pet-sub button { font-size: .8rem; padding: 6px 10px; }
.pet-food { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 8px; }
.pet-food button { font-size: .8rem; padding: 5px 9px; background: #fff; color: var(--ink, #3d2f22); border: 2px solid var(--line, #e6d3aa); box-shadow: none; border-radius: 99px; }
.pet-food button.fav { border-color: #ff7fa0; background: #fff0f4; }
.pet-swatch { display: flex; gap: 5px; align-items: center; margin-left: auto; }
.pet-swatch button { width: 22px; height: 22px; min-width: 0; padding: 0; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 2px var(--line, #e6d3aa); }
.pet-swatch button.on { box-shadow: 0 0 0 2px #3d2f22; }
.pet-row { display: flex; align-items: center; gap: 8px; background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 12px; padding: 6px 10px; margin-bottom: 5px; color: var(--ink, #3d2f22); }
.pet-row .ico { font-size: 1.5rem; }
.pet-row .txt { flex: 1; min-width: 0; }
.pet-row .txt b { display: block; font-size: .95rem; }
.pet-row .txt small { display: block; color: var(--muted, #8b7964); font-weight: 600; font-size: .76rem; line-height: 1.3; }
.pet-row button { font-size: .82rem; padding: 6px 10px; white-space: nowrap; }
.pet-row.locked { border-style: dashed; opacity: .82; }
.pet-row .price { color: #9a5200; font-weight: 900; white-space: nowrap; }
.pet-name { display: grid; gap: 6px; background: #fff0f4; border: 2px solid #ffb3c6; border-radius: 12px; padding: 8px 10px; margin: -2px 0 8px; }
.pet-name .pet-line { display: flex; gap: 6px; }
.pet-name input { flex: 1; min-width: 0; }
.pet-name .pet-ideas { display: flex; gap: 5px; flex-wrap: wrap; }
.pet-name .pet-ideas button { font-size: .78rem; padding: 3px 9px; background: #fff; color: var(--ink, #3d2f22); border: 2px solid #ffb3c6; box-shadow: none; border-radius: 99px; }
.pet-diary { background: linear-gradient(#fff6dc, #f6e7bd); border: 2px solid #d9bd7a; border-radius: 12px; padding: 8px 12px; margin-top: 8px; font-size: .88rem; line-height: 1.5; font-weight: 600; color: #4a3520; }
.pet-diary b { display: block; font-size: .8rem; color: #8a6a30; margin-bottom: 2px; }
.banner.b-pet { color: #fff0f4; text-shadow: 0 3px 0 #b0406a, 0 0 22px rgba(255,150,180,.8), 0 6px 20px rgba(0,0,0,.5); }
.banner.b-pet small { white-space: normal; max-width: min(620px, 90vw); margin: 6px auto 0; font-size: 1rem; background: rgba(30,14,24,.6); padding: 5px 14px; border-radius: 12px; }
@media (max-height: 500px) { .pet-acts button { padding: 5px 2px 4px; font-size: 1.05rem; } .pet-card { padding: 7px 10px; } }
`;

// ---------- 모델 ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
const sph = (r, mat, ws = 14, hs = 10) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);
const cap = (r, l, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), mat);
const cone = (r, h, mat, seg = 10) => new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
const tube = (pts, r, mat) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 14, r, 8), mat);
function eyesOn(h, x, y, z, r) {
  const dark = M('#1c1a22', { roughness: 0.2 }); const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const s of [-1, 1]) {
    const e = sph(r, dark, 10, 8); e.position.set(s * x, y, z); e.scale.set(0.82, 1, 0.55); h.add(e);
    const sh = sph(r * 0.3, white, 6, 5); sh.position.set(s * x + r * 0.25, y + r * 0.32, z + r * 0.5); h.add(sh);
  }
}
function blush(h, x, y, z, r) { const m = M('#ff9aa8'); for (const s of [-1, 1]) { const c = sph(r, m, 8, 6); c.scale.set(1, 0.62, 0.4); c.position.set(s * x, y, z); h.add(c); } }
function collarOn(parent, r, y, z, color, tilt = 0) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 20), M(color, { roughness: 0.6 })); ring.rotation.x = Math.PI / 2; g.add(ring);
  const bell = sph(0.045, M('#ffd23f', { metalness: 0.6, roughness: 0.3, emissive: '#b07a00', emissiveIntensity: 0.35 }), 8, 6); bell.position.set(0, -0.045, r); g.add(bell);
  g.position.set(0, y, z); g.rotation.x = tilt; parent.add(g);
  return ring;
}

const QUADS = {
  dog: { fur: '#eaa455', belly: '#fff1d6', dark: '#b46a32', R: 0.2, L: 0.34, leg: 0.3, HR: 0.215, snout: { r: 0.1, len: 0.07 }, ear: 'flop', tail: 'curl', scale: 1.42, gait: 11, top: 1.4 },
  fox: { fur: '#f2762b', belly: '#fff6ea', dark: '#3b2a24', socks: true, R: 0.17, L: 0.38, leg: 0.3, HR: 0.2, snout: { r: 0.078, len: 0.1 }, ear: 'point', tail: 'bush', scale: 1.4, gait: 12, top: 1.5 },
  rabbit: { fur: '#f7f2ec', belly: '#ffffff', dark: '#e9ded2', R: 0.19, L: 0.2, leg: 0.2, HR: 0.2, snout: { r: 0.075, len: 0.02 }, nose: '#ff8fa0', noseR: 0.024, ear: 'long', tail: 'pom', scale: 1.3, gait: 9, hop: true, top: 1.45 },
  dragon: { fur: '#45c486', belly: '#ffe9a0', dark: '#2a8f62', R: 0.22, L: 0.3, leg: 0.26, HR: 0.225, snout: { r: 0.115, len: 0.08, fur: true }, nose: '#1f6a48', noseR: 0.02, ear: 'horn', tail: 'dragon', wings: '#ffa63f', scale: 1.42, gait: 10, top: 1.5 },
};
function quad(o, collar) {
  const g = new THREE.Group();
  const fur = M(o.fur); const belly = M(o.belly); const dark = M(o.dark); const legM = o.socks ? dark : fur;
  const R = o.R; const L = o.L; const LEG = o.leg; const HR = o.HR; const lr = 0.055;
  const body = cap(R, L, fur); g.add(body);
  const tum = sph(R * 0.92, belly); tum.scale.set(0.8, 1 + L * 1.2, 0.6); tum.position.set(0, L * 0.1, R * 0.46); body.add(tum);
  const head = new THREE.Group(); g.add(head);
  const skull = sph(HR, fur, 18, 14); skull.scale.set(1.06, 0.94, 0.98); head.add(skull);
  const sn = o.snout; let noseZ;
  if (sn.cone) { const mz = cone(sn.r, sn.len * 2.2, belly, 14); mz.rotation.x = Math.PI / 2; mz.position.set(0, -HR * 0.2, HR * 0.5 + sn.len * 0.6); head.add(mz); noseZ = HR * 0.5 + sn.len * 1.6; }
  else { const mz = sph(sn.r, sn.fur ? fur : belly, 14, 10); mz.scale.set(1.2, 0.85, 1 + sn.len / sn.r); mz.position.set(0, -HR * 0.24, HR * 0.7); head.add(mz); noseZ = HR * 0.7 + sn.r + sn.len - 0.012; }
  if (o.ear === 'horn') { for (const s of [-1, 1]) { const n = sph(o.noseR, M(o.nose), 6, 5); n.position.set(s * 0.04, -HR * 0.16, noseZ - 0.01); head.add(n); } }
  else { const nose = sph(o.noseR ?? 0.034, M(o.nose ?? '#2a1c1c', { roughness: 0.3 }), 8, 6); nose.position.set(0, -HR * 0.2 + (sn.cone ? 0 : 0.025), noseZ); head.add(nose); }
  const ears = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    if (o.ear === 'flop') { const m = sph(HR * 0.5, dark); m.scale.set(0.42, 1, 0.7); m.position.y = -HR * 0.42; e.add(m); e.position.set(s * HR * 0.86, HR * 0.52, -HR * 0.05); e.rotation.z = s * 0.3; }
    else if (o.ear === 'point') {
      const m = cone(HR * 0.42, HR, fur, 12); m.position.y = HR * 0.42; e.add(m);
      const tip = cone(HR * 0.21, HR * 0.47, dark, 12); tip.position.y = HR * 0.69; e.add(tip);
      const inn = cone(HR * 0.22, HR * 0.55, M('#ffd9c9'), 10); inn.position.set(0, HR * 0.3, HR * 0.16); e.add(inn);
      e.position.set(s * HR * 0.56, HR * 0.6, -HR * 0.05); e.rotation.z = -s * 0.3;
    } else if (o.ear === 'long') {
      const m = cap(HR * 0.24, HR * 1.25, fur); m.position.y = HR * 0.85; m.scale.z = 0.6; e.add(m);
      const inn = cap(HR * 0.13, HR * 1.0, M('#ffb3c0')); inn.position.set(0, HR * 0.85, HR * 0.1); inn.scale.z = 0.5; e.add(inn);
      e.position.set(s * HR * 0.36, HR * 0.7, -HR * 0.1); e.rotation.z = -s * 0.16;
    } else {
      const m = cone(HR * 0.17, HR * 0.6, M('#fff3c9', { roughness: 0.5 }), 10); m.position.y = HR * 0.3; e.add(m);
      const fin = sph(HR * 0.34, dark); fin.scale.set(0.25, 0.8, 1); fin.position.set(s * HR * 0.42, -HR * 0.3, -HR * 0.1); e.add(fin);
      e.position.set(s * HR * 0.42, HR * 0.78, -HR * 0.22); e.rotation.set(-0.45, 0, -s * 0.25);
    }
    head.add(e); ears.push({ e, s, z0: e.rotation.z });
  }
  eyesOn(head, HR * 0.42, HR * 0.1, HR * 0.84, HR * 0.165);
  blush(head, HR * 0.66, -HR * 0.2, HR * 0.6, HR * 0.17);
  const ring = collar ? collarOn(head, HR * 0.8, -HR * 0.74, -HR * 0.1, collar, 0.3) : null;
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const pivot = new THREE.Group(); const leg = cap(lr, LEG * 0.55, legM); leg.position.y = -LEG * 0.43; pivot.add(leg);
    const paw = sph(lr * 1.15, o.socks ? dark : belly, 8, 6); paw.position.set(0, -LEG * 0.8, 0.02); pivot.add(paw);
    g.add(pivot); legs.push({ pivot, sx, sz });
  }
  const tail = new THREE.Group(); g.add(tail);
  if (o.tail === 'curl') tail.add(tube([[0, 0, 0], [0, 0.12, -0.1], [0, 0.27, -0.08], [0, 0.33, 0.03]], 0.045, fur));
  else if (o.tail === 'bush') { const t1 = cap(0.1, 0.26, fur); t1.position.set(0, 0.13, -0.19); t1.rotation.x = -0.95; tail.add(t1); const tip = sph(0.108, belly); tip.position.set(0, 0.235, -0.335); tail.add(tip); }
  else if (o.tail === 'pom') { const t1 = sph(0.085, belly); t1.position.set(0, 0.02, -0.03); tail.add(t1); }
  else { tail.add(tube([[0, 0, 0], [0, -0.02, -0.18], [0, 0.03, -0.36], [0, 0.12, -0.5]], 0.055, fur)); const sp = cone(0.075, 0.15, dark, 4); sp.position.set(0, 0.17, -0.55); sp.rotation.x = -0.9; tail.add(sp); }
  let wings = null;
  if (o.wings) {
    wings = [];
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.44, 0.28); sh.quadraticCurveTo(0.37, 0.1, 0.31, -0.02); sh.quadraticCurveTo(0.25, 0.07, 0.19, -0.06); sh.quadraticCurveTo(0.12, 0.03, 0.06, -0.08); sh.lineTo(0, 0);
    const wg = new THREE.ShapeGeometry(sh); const wm = M(o.wings, { side: THREE.DoubleSide, roughness: 0.7 });
    for (const s of [-1, 1]) { const w = new THREE.Group(); const m = new THREE.Mesh(wg, wm); m.scale.x = s; w.add(m); g.add(w); wings.push({ w, s }); }
    for (let i = 0; i < 3; i++) { const sp = cone(0.035, 0.09, dark, 6); body.add(sp); sp.position.set(0, (i - 1) * L * 0.42, -R * 0.98); sp.rotation.x = -Math.PI / 2; }
  }
  g.scale.setScalar(o.scale);
  function pose(mode, t, walk = 0, mood = 0) {
    const sit = mode !== 'walk'; const gait = o.gait;
    if (sit) {
      body.rotation.x = Math.PI / 2 - 1.05; body.position.set(0, LEG * 0.6 + R * 0.8, -0.03);
      head.position.set(0, LEG + L * 0.55 + R * 0.85 + Math.sin(t * 2) * 0.008, R * 0.85);
      for (const Lg of legs) { const f = Lg.sz > 0; Lg.pivot.position.set(Lg.sx * R * (f ? 0.42 : 0.8), f ? LEG : LEG * 0.67, f ? R * 0.9 : -0.06); Lg.pivot.rotation.x = f ? 0 : -1.25; }
      tail.position.set(0, 0.1, -(R + 0.04)); tail.rotation.x = o.tail === 'bush' ? -0.6 : 0;
      if (wings) for (const W of wings) { W.w.position.set(W.s * R * 0.5, LEG + L * 0.45 + R * 0.5, -R * 0.55); W.w.rotation.set(0, W.s * 0.9, W.s * (0.25 + Math.sin(t * 2.4) * 0.12 + mood * Math.abs(Math.sin(t * 15)) * 0.8)); }
    } else {
      const ph = Math.sin(t * gait); const bob = (o.hop ? Math.max(0, ph) * 0.13 : Math.abs(ph) * 0.03) * walk;
      body.rotation.x = Math.PI / 2 - (o.hop ? ph * 0.12 * walk : 0); body.position.set(0, LEG + 0.06 + bob, 0);
      head.position.set(0, LEG + R * 1.25 + bob, L / 2 + R * 0.95);
      for (const Lg of legs) { Lg.pivot.position.set(Lg.sx * R * 0.58, LEG + bob, Lg.sz * (L / 2 + 0.02)); Lg.pivot.rotation.x = Math.sin(t * gait + (o.hop ? (Lg.sz > 0 ? 0.6 : 0) : Lg.sx * Lg.sz > 0 ? 0 : Math.PI)) * 0.75 * walk; }
      tail.position.set(0, LEG + R * 0.63 + bob, -(L / 2 + R * 0.84)); tail.rotation.x = 0;
      if (wings) for (const W of wings) { W.w.position.set(W.s * R * 0.5, LEG + R * 1.0 + bob, -L * 0.05); W.w.rotation.set(0, W.s * 0.9, W.s * (0.3 + Math.abs(Math.sin(t * 9)) * 0.45 * walk + mood * Math.abs(Math.sin(t * 15)) * 0.8)); }
    }
    const wag = (o.tail === 'curl' ? 0.25 + mood * 0.5 : 0.22) * Math.sin(t * (o.tail === 'curl' ? 9 + mood * 9 : 2.2));
    if (o.tail === 'curl') { tail.rotation.z = wag; tail.rotation.y = 0; } else { tail.rotation.y = wag; tail.rotation.z = 0; }
    head.rotation.z = Math.sin(t * 0.7) * 0.06 + mood * Math.sin(t * 12) * 0.08;
    for (const E of ears) {
      if (o.ear === 'flop') E.e.rotation.z = E.z0 + E.s * Math.abs(Math.sin(t * gait)) * 0.3 * (sit ? 0 : walk);
      else if (o.ear === 'long') E.e.rotation.x = -0.12 - (sit ? 0 : Math.max(0, Math.sin(t * gait)) * 0.3 * walk) + Math.sin(t * 1.3 + E.s) * 0.04;
      else if (o.ear === 'point') E.e.rotation.z = E.z0 + Math.sin(t * 0.9 + E.s * 2) * 0.05;
    }
  }
  return { g, pose, ring, top: o.top };
}
const BIRDS = {
  duck: { fur: '#ffd84a', belly: '#fff1a8', beak: '#ff8a1f', scale: 1.5, top: 1.2 },
  penguin: { penguin: true, fur: '#2c3e63', belly: '#ffffff', beak: '#ff9a2e', scale: 1.45, top: 1.4 },
};
function bird(o, collar) {
  const g = new THREE.Group(); const root = new THREE.Group(); g.add(root);
  const fur = M(o.fur); const belly = M(o.belly); const org = M(o.beak, { roughness: 0.6 });
  const head = new THREE.Group(); const wings = []; const feet = [];
  if (o.penguin) {
    const body = cap(0.19, 0.2, fur); body.position.y = 0.34; root.add(body);
    const tum = sph(0.175, belly); tum.scale.set(0.86, 1.3, 0.66); tum.position.set(0, 0.31, 0.115); root.add(tum);
    const tl = cone(0.07, 0.14, fur, 8); tl.position.set(0, 0.12, -0.19); tl.rotation.x = -1.9; root.add(tl);
    head.position.set(0, 0.68, 0.015);
    head.add(sph(0.175, fur, 18, 14));
    const face = sph(0.13, belly); face.scale.set(1.05, 0.86, 0.5); face.position.set(0, -0.015, 0.105); head.add(face);
    const bk = cone(0.042, 0.11, org, 10); bk.rotation.x = Math.PI / 2; bk.position.set(0, -0.03, 0.2); head.add(bk);
    eyesOn(head, 0.068, 0.02, 0.16, 0.028); blush(head, 0.108, -0.045, 0.135, 0.03);
    for (const s of [-1, 1]) { const w = new THREE.Group(); const m = cap(0.04, 0.2, fur); m.scale.set(0.55, 1, 1.25); m.position.y = -0.13; w.add(m); w.position.set(s * 0.2, 0.47, 0); root.add(w); wings.push({ w, s }); }
  } else {
    const body = sph(0.2, fur, 16, 12); body.scale.set(0.95, 0.9, 1.25); body.position.y = 0.28; root.add(body);
    const tum = sph(0.16, belly); tum.scale.set(0.8, 0.7, 1.0); tum.position.set(0, 0.22, 0.07); root.add(tum);
    const tl = cone(0.07, 0.16, fur, 8); tl.position.set(0, 0.36, -0.25); tl.rotation.x = -0.8; root.add(tl);
    head.position.set(0, 0.56, 0.14);
    head.add(sph(0.155, fur, 18, 14));
    const tuft = cone(0.022, 0.08, fur, 6); tuft.position.set(0, 0.17, -0.02); tuft.rotation.x = -0.5; head.add(tuft);
    const bk = sph(0.072, org, 12, 8); bk.scale.set(1.15, 0.42, 1.3); bk.position.set(0, -0.035, 0.15); head.add(bk);
    eyesOn(head, 0.07, 0.03, 0.125, 0.027); blush(head, 0.1, -0.03, 0.105, 0.028);
    for (const s of [-1, 1]) { const w = new THREE.Group(); const m = sph(0.115, fur); m.scale.set(0.32, 0.72, 1.1); m.position.y = -0.06; w.add(m); w.position.set(s * 0.185, 0.36, -0.02); root.add(w); wings.push({ w, s }); }
  }
  root.add(head);
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 6), org); lg.position.y = 0.05; f.add(lg);
    const ft = sph(0.062, org, 10, 6); ft.scale.set(1, 0.26, 1.45); ft.position.set(0, 0.014, 0.035); f.add(ft);
    f.position.set(s * 0.085, 0, 0.02); g.add(f); feet.push({ f, s });
  }
  const ring = collar ? collarOn(root, o.penguin ? 0.165 : 0.11, o.penguin ? 0.545 : 0.445, o.penguin ? 0.01 : 0.12, collar, 0) : null;
  g.scale.setScalar(o.scale);
  function pose(mode, t, walk = 0, mood = 0) {
    const sit = mode === 'sit'; const sw = mode === 'swim';
    const wad = Math.sin(t * 9) * (sit || sw ? 0 : walk);
    root.rotation.z = wad * 0.16 + (sw ? Math.sin(t * 1.7) * 0.05 : 0);
    root.position.y = sit ? -0.06 : sw ? -0.08 : Math.abs(wad) * 0.02;
    for (const F of feet) { F.f.visible = !sw; F.f.position.z = 0.02 + F.s * wad * 0.07 + (sit ? 0.08 : 0); F.f.position.y = Math.max(0, F.s * wad) * 0.05; }
    for (const W of wings) W.w.rotation.z = W.s * (0.12 + Math.abs(wad) * 0.35 + mood * Math.abs(Math.sin(t * 15)) * 1.0 + (sw ? Math.abs(Math.sin(t * 3)) * 0.12 : 0));
    head.rotation.z = Math.sin(t * 0.7) * 0.07 + mood * Math.sin(t * 12) * 0.08; head.rotation.x = wad * 0.05;
  }
  return { g, pose, ring, top: o.top };
}

export function createPets(A) {
  const { scene, village, save, player, P, heightAt, SEA_Y, PLACES, sfx, makeLabel, isTouch, ICON, EDIBLE } = A;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  document.head.appendChild(el('style', null, CSS));
  ICON[SNACK] ??= '🦴';

  // ---------- 저장 ----------
  function state() {
    const s = (save.pets ??= {});
    if (!Array.isArray(s.list)) s.list = [];
    s.active ??= null;
    for (const p of s.list) { p.bond ??= 0; p.full ??= 80; p.collar ??= COLLARS[0]; if (!p.day || p.day.d !== save.day) p.day = { d: save.day, pet: 0, feed: 0, play: 0, walk: 0, find: 0, m: 0, fed: [], gifts: [], dun: false }; }
    return s;
  }
  const byId = (id) => state().list.find((p) => p.id === id) ?? null;
  const active = () => byId(state().active);
  const hearts = (p) => HEARTS.filter((h) => p.bond >= h).length;
  const owns = (kind) => state().list.some((p) => p.kind === kind);
  const iga = (name) => { const c = (name.charCodeAt(name.length - 1) - 0xac00); return c >= 0 && c <= 11171 && c % 28 !== 0 ? '이' : '가'; };
  const eul = (name) => { const c = (name.charCodeAt(name.length - 1) - 0xac00); return c >= 0 && c <= 11171 && c % 28 !== 0 ? '을' : '를'; };
  const cleanName = (v) => String(v ?? '').replace(/[<>\s]+/g, ' ').trim().slice(0, 8);

  // ---------- 배우: 화면에 보이는 동물 한 마리 ----------
  function makeActor(kind, collar = null) {
    let m;
    if (kind === 'cat') { const c = A.eggs.makeCat(); c.bubble.visible = false; m = { g: c.g, pose: (mode, t, walk) => c.pose(mode !== 'walk', t, walk), ring: null, top: 1.25 }; }
    else m = QUADS[kind] ? quad(QUADS[kind], collar) : bird(BIRDS[kind], collar);
    m.g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const holder = new THREE.Group(); holder.add(m.g);
    return { kind, holder, m, x: 0, y: 0, z: 0, yaw: 0, walk: 0, sitT: 9, hop: 0, shown: false, tight: false, ty: 0, labels: new Map(), label: null, labelT: 0 };
  }
  function bubble(a, text, sec = 1.8) {
    if (a.label) a.label.visible = false;
    if (!text) { a.label = null; return; }
    let s = a.labels.get(text);
    if (!s) { s = makeLabel(text, '#d6336c', 'rgba(255,255,255,0.94)', true); s.scale.set(1.9, 0.48, 1); s.position.y = a.m.top + 0.42; a.holder.add(s); a.labels.set(text, s); }
    s.visible = true; a.label = s; a.labelT = sec;
  }
  function place(a, t, mode, dt, mood = 0) {
    if (a.hop > 0) a.hop -= dt;
    const hopY = a.hop > 0 ? Math.sin((1 - a.hop / 0.45) * Math.PI) * 0.4 : 0;
    a.m.pose(mode, t, a.walk, a.hop > 0 ? 1 : mood);
    a.holder.position.set(a.x, a.y + hopY, a.z);
    let d = a.yaw - a.holder.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    a.holder.rotation.y += d * Math.min(1, dt * 9);
    if (a.label) { a.labelT -= dt; if (a.labelT <= 0) bubble(a, null); }
  }
  const landAt = (x, z) => heightAt(x, z) > SEA_Y + 0.25;
  const above = (a, h = 0.4) => V(a.x, a.y + a.m.top + h, a.z);
  const poof = (a, color = '#fff3d6') => A.burst(V(a.x, a.y + 0.5, a.z), color, 7, 3);

  // ---------- 꼬리별 쉼터 ----------
  const yardPets = []; // 아직 입양 안 한 동물들이 마당에서 논다
  function buildShelter() {
    const g = new THREE.Group(); const y0 = heightAt(SH.x, SH.z);
    const cream = M('#fff3dc', { roughness: 0.85 }); const wood = M('#b98a55'); const roofM = M('#ff7466', { roughness: 0.7 }); const white = M('#ffffff', { roughness: 0.7 });
    const hut = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.35, 2.5, 28), cream); hut.position.set(SH.x, y0 + 1.25, SH.z); g.add(hut);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 0.3, 28), M('#c9b79c')); base.position.set(SH.x, y0 + 0.15, SH.z); g.add(base);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 2.0, 28), roofM); roof.position.set(SH.x, y0 + 3.45, SH.z); g.add(roof);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.92, 0.12, 8, 32), white); rim.rotation.x = Math.PI / 2; rim.position.set(SH.x, y0 + 2.5, SH.z); g.add(rim);
    const knob = sph(0.26, M('#ffd23f', { roughness: 0.4, metalness: 0.3 })); knob.position.set(SH.x, y0 + 4.55, SH.z); g.add(knob);
    // 문과 창 (동쪽을 본다)
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.0), wood); door.position.set(SH.x + 2.22, y0 + 1.05, SH.z); g.add(door);
    const arch = sph(0.5, wood, 18, 12); arch.scale.set(0.16, 1, 1); arch.position.set(SH.x + 2.22, y0 + 1.8, SH.z); g.add(arch);
    const handle = sph(0.07, M('#ffd23f', { metalness: 0.5, roughness: 0.3 })); handle.position.set(SH.x + 2.33, y0 + 1.05, SH.z + 0.3); g.add(handle);
    const glassM = M('#bfe6ff', { emissive: '#ffd98a', emissiveIntensity: 0, roughness: 0.2 });
    for (const a of [0.95, -0.95]) {
      const wx = SH.x + Math.cos(a) * 2.24; const wz = SH.z + Math.sin(a) * 2.24;
      const fr = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 8, 20), white); fr.position.set(wx, y0 + 1.55, wz); fr.rotation.y = Math.PI / 2 - a; g.add(fr);
      const gl = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), glassM); gl.position.set(wx, y0 + 1.55, wz); gl.rotation.y = Math.PI / 2 - a; g.add(gl);
    }
    // 발바닥 간판
    const sign = new THREE.Group(); sign.position.set(SH.x + 2.45, y0 + 3.05, SH.z); sign.rotation.y = Math.PI / 2;
    const board = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 28), white); board.rotation.x = Math.PI / 2; sign.add(board);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 8, 28), wood); sign.add(brim);
    const pink = M('#ff6f91', { roughness: 0.6 });
    const pad = sph(0.27, pink); pad.scale.set(1.15, 0.9, 0.3); pad.position.set(0, -0.16, 0.06); sign.add(pad);
    for (const [px, py] of [[-0.33, 0.12], [-0.12, 0.33], [0.12, 0.33], [0.33, 0.12]]) { const toe = sph(0.115, pink); toe.scale.set(1, 1.15, 0.3); toe.position.set(px, py, 0.06); sign.add(toe); }
    g.add(sign);
    const name = makeLabel('🐾 꼬리별 쉼터', '#ffffff', 'rgba(60,30,50,0.78)', true); name.scale.set(3.6, 0.9, 1); name.position.set(SH.x + 1.2, y0 + 5.4, SH.z); g.add(name);
    // 울타리 마당
    const postGeo = new THREE.CapsuleGeometry(0.075, 0.62, 4, 8); const posts = [];
    const side = (x1, z1, x2, z2) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 0.95)); for (let i = 0; i <= n; i++) posts.push([x1 + ((x2 - x1) * i) / n, z1 + ((z2 - z1) * i) / n]); for (const h of [0.3, 0.62]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, Math.hypot(x2 - x1, z2 - z1), 6), white); r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(z2 - z1, x2 - x1); r.position.set((x1 + x2) / 2, y0 + h, (z1 + z2) / 2); g.add(r); } A.colliders().push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, hw: Math.abs(x2 - x1) / 2 + 0.08, hd: Math.abs(z2 - z1) / 2 + 0.08, h: 0.8, top: y0 + 0.8 }); };
    side(YARD.x1, YARD.z1, YARD.gate[0], YARD.z1); side(YARD.gate[1], YARD.z1, YARD.x2, YARD.z1);
    side(YARD.x2, YARD.z1, YARD.x2, YARD.z2); side(YARD.x2, YARD.z2, YARD.x1, YARD.z2); side(YARD.x1, YARD.z2, YARD.x1, YARD.z1);
    const pm = new THREE.InstancedMesh(postGeo, white, posts.length); const mt = new THREE.Matrix4();
    posts.forEach(([x, z], i) => { mt.makeTranslation(x, y0 + 0.38, z); pm.setMatrixAt(i, mt); }); pm.castShadow = true; g.add(pm);
    const straw = new THREE.Mesh(new THREE.PlaneGeometry(YARD.x2 - YARD.x1 - 0.3, YARD.z2 - YARD.z1 - 0.3), M('#f1dfa6', { roughness: 1 })); straw.rotation.x = -Math.PI / 2; straw.position.set((YARD.x1 + YARD.x2) / 2, y0 + 0.03, (YARD.z1 + YARD.z2) / 2); straw.receiveShadow = true; g.add(straw);
    // 밥그릇·방석·공
    for (const [bx, bz, c] of [[YARD.x1 + 1.0, YARD.z1 + 0.9, '#5ab8ff'], [YARD.x1 + 1.8, YARD.z1 + 0.8, '#ff8fb0']]) { const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.16, 16), M(c, { roughness: 0.5 })); bowl.position.set(bx, y0 + 0.11, bz); g.add(bowl); const food = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14), M('#b9773a')); food.position.set(bx, y0 + 0.19, bz); g.add(food); }
    const cushion = sph(0.6, M('#b9a0ff', { roughness: 1 }), 18, 10); cushion.scale.set(1, 0.22, 1); cushion.position.set(YARD.x2 - 1.3, y0 + 0.13, YARD.z2 - 1.2); g.add(cushion);
    const ball0 = sph(0.17, M('#ff5a5a', { roughness: 0.5 })); ball0.position.set(YARD.x1 + 3.4, y0 + 0.2, YARD.z2 - 1.0); g.add(ball0);
    g.traverse((o) => { if (o.isMesh && o !== straw) { o.castShadow = true; o.receiveShadow = true; } });
    village.add(g);
    A.colliders().push({ x: SH.x, z: SH.z, r: 2.5, h: 4 });
    return { glass: glassM, name };
  }
  const shelter = buildShelter();
  function syncYard() {
    const want = PET_KINDS.filter((k) => !k.special && !owns(k.id)).map((k) => k.id);
    for (let i = yardPets.length - 1; i >= 0; i--) if (!want.includes(yardPets[i].kind)) { village.remove(yardPets[i].holder); yardPets.splice(i, 1); }
    for (const id of want) {
      if (yardPets.some((a) => a.kind === id)) continue;
      const a = makeActor(id); a.x = YARD.x1 + 1 + Math.random() * (YARD.x2 - YARD.x1 - 2); a.z = YARD.z1 + 1 + Math.random() * (YARD.z2 - YARD.z1 - 2); a.y = heightAt(a.x, a.z);
      a.tx = a.x; a.tz = a.z; a.wait = Math.random() * 3; a.yaw = Math.random() * 6.28; a.holder.rotation.y = a.yaw;
      village.add(a.holder); yardPets.push(a);
    }
  }
  function yardStep(dt, t) {
    const px = player.position.x; const pz = player.position.z;
    const near = P.area === 'city' && Math.hypot(px - SH.x, pz - (SH.z + 4)) < 85;
    for (const a of yardPets) a.holder.visible = near;
    if (!near) return;
    for (const a of yardPets) {
      const d = Math.hypot(a.tx - a.x, a.tz - a.z); const pd = Math.hypot(px - a.x, pz - a.z);
      if (d > 0.25) {
        const st = Math.min(d, (KIND[a.kind].swim ? 1.3 : 2.1) * dt); a.x += ((a.tx - a.x) / d) * st; a.z += ((a.tz - a.z) / d) * st;
        a.yaw = Math.atan2(a.tx - a.x, a.tz - a.z); a.walk += (1 - a.walk) * Math.min(1, dt * 8); a.sitT = 0;
      } else {
        a.walk += (0 - a.walk) * Math.min(1, dt * 8); a.sitT += dt; a.wait -= dt;
        if (pd < 4.5) { a.yaw = Math.atan2(px - a.x, pz - a.z); if (a.hop <= 0 && Math.random() < dt * 0.35) { a.hop = 0.45; if (pd < 3 && Math.random() < 0.5) bubble(a, pick(['♥', '!', '🎵']), 1.2); } }
        if (a.wait <= 0) { a.wait = 2 + Math.random() * 5; a.tx = YARD.x1 + 0.8 + Math.random() * (YARD.x2 - YARD.x1 - 1.6); a.tz = YARD.z1 + 0.8 + Math.random() * (YARD.z2 - YARD.z1 - 1.6); }
      }
      place(a, t + a.kind.length, a.sitT > 0.8 ? 'sit' : 'walk', dt);
    }
  }

  // ---------- 함께 다니는 펫 ----------
  let act = null; // { id, a: 배우 }
  const errand = { type: null, phase: '', tx: 0, tz: 0, t: 0 };
  const ball = sph(0.16, M('#ff5a5a', { roughness: 0.5 })); ball.visible = false; ball.castShadow = true; scene.add(ball);
  const toss = { on: false, t: 0, from: V(0, 0, 0), to: V(0, 0, 0) };
  let walkLast = null; let cheerT = 0; let fireT = 0; let hungryT = 20; let introT = 7;
  const bolts = [];
  function syncActive() {
    const s = state(); const p = active();
    if (!p) { s.active = null; if (act) { scene.remove(act.a.holder); act = null; } return; }
    if (act && act.id === p.id && act.collar === p.collar) return;
    const old = act?.a;
    if (old) scene.remove(old.holder);
    const a = makeActor(p.kind, p.collar);
    if (old && act.id === p.id) { a.x = old.x; a.y = old.y; a.z = old.z; a.yaw = old.yaw; a.shown = old.shown; a.holder.rotation.y = old.holder.rotation.y; }
    scene.add(a.holder); a.holder.visible = false;
    act = { id: p.id, collar: p.collar, a };
    errand.type = null; ball.visible = false; toss.on = false;
  }
  function addBond(p, n, pos = null) {
    const h0 = hearts(p); p.bond = Math.min(HEARTS[4] + 60, p.bond + n);
    const h1 = hearts(p);
    if (h1 > h0) {
      sfx.levelUp();
      A.banner(`💕 ${p.name}${iga(p.name)} 더 좋아해요! ${'♥'.repeat(h1)}`, PERKS[h1] ? `이제 ${PERKS[h1]}` : '', 'pet');
      if (act?.id === p.id) { A.ringFx(V(act.a.x, act.a.y, act.a.z), '#ff8aa8', 3.5); A.burst(above(act.a, 0), '#ff9bb5', 16, 5); }
    }
    if (pos && n > 0) A.floatText(pos, `♥+${n}`, '#ff8aa0', 0.9);
    A.persist(); refresh();
  }
  const fullness = (p) => Math.max(0, Math.min(100, p.full));
  const hungry = (p) => p.full < 25;

  function followStep(dt, t) {
    const p = active(); if (!act || !p) return;
    const a = act.a; const pp = player.position; const dun = P.area !== 'city';
    const hide = Boolean(P.ride) || A.diving() || save.hp <= 0;
    if (hide) { if (a.shown) { a.shown = false; errand.type = null; ball.visible = false; toss.on = false; } a.holder.visible = false; walkLast = null; return; }
    const gy = dun ? 0 : heightAt(pp.x, pp.z);
    a.tight = dun || (P.onGround ? pp.y > gy + 1.2 || (gy < SEA_Y + 0.25 && pp.y > SEA_Y + 0.3) : a.tight); // 발판·지붕·부두 위에서는 바짝 붙어 내 높이로 따라온다
    if (P.onGround || !a.shown) a.ty = pp.y;
    const kind = KIND[p.kind]; const back = P.facing ?? 0;
    let tx; let tz; let goal = false;
    if (errand.type && !a.tight && (errand.phase === 'go' || errand.phase === 'dig')) { tx = errand.tx; tz = errand.tz; goal = true; }
    else if (a.tight) { tx = pp.x - Math.sin(back) * 1.15; tz = pp.z - Math.cos(back) * 1.15; }
    else { tx = pp.x - Math.sin(back) * 1.5 - Math.cos(back) * 0.9; tz = pp.z - Math.cos(back) * 1.5 + Math.sin(back) * 0.9; }
    if (a.tight && errand.type) { errand.type = null; ball.visible = false; toss.on = false; }
    const ok = a.tight || kind.swim || landAt(tx, tz);
    let d = Math.hypot(tx - a.x, tz - a.z);
    const pd = Math.hypot(pp.x - a.x, pp.z - a.z);
    if (!a.shown || (a.tight ? pd > 6 : pd > 34) || (a.tight && Math.abs(a.y - a.ty) > 5)) {
      // 다시 나타나거나 너무 멀어졌으면 곁으로 폴짝
      const land = a.tight || kind.swim || landAt(pp.x, pp.z);
      if (ok || land) {
        if (ok) { a.x = tx; a.z = tz; } else { a.x = pp.x; a.z = pp.z; }
        a.y = a.tight ? a.ty : Math.max(heightAt(a.x, a.z), SEA_Y - 0.1);
        a.yaw = back; a.holder.rotation.y = back; a.shown = true; a.sitT = 0; poof(a); d = 0;
        if (errand.type) { errand.type = null; ball.visible = false; toss.on = false; }
      }
    }
    a.holder.visible = a.shown;
    if (!a.shown) return;
    let moving = 0;
    const stopAt = goal ? 0.5 : a.tight ? 0.45 : 0.9;
    if (ok && d > stopAt) {
      const sp = goal ? 12.5 : Math.min(a.tight ? 16 : 14, 2.5 + d * (a.tight ? 4 : 2.6)); const st = Math.min(d, sp * dt);
      const nx = a.x + ((tx - a.x) / d) * st; const nz = a.z + ((tz - a.z) / d) * st;
      if (a.tight || kind.swim || landAt(nx, nz)) { a.x = nx; a.z = nz; moving = Math.min(1, sp / 5); a.yaw = Math.atan2(tx - a.x, tz - a.z); if (a.tight && !dun && a.hop <= 0 && d > 1.6) a.hop = 0.45; }
    }
    const water = !a.tight && !dun && heightAt(a.x, a.z) < SEA_Y - 0.05;
    const wantY = a.tight ? a.ty : water ? SEA_Y - 0.12 + Math.sin(t * 2) * 0.03 : heightAt(a.x, a.z);
    a.y += (wantY - a.y) * Math.min(1, dt * (a.tight ? 12 : 30));
    a.walk += ((moving > 0 ? 1 : 0) - a.walk) * Math.min(1, dt * 8);
    a.sitT = moving > 0 || errand.phase === 'dig' ? 0 : a.sitT + dt;
    const sit = a.sitT > 1.2;
    if (sit && !errand.type) a.yaw = Math.atan2(pp.x - a.x, pp.z - a.z);
    if (errand.phase === 'dig') a.walk = 1;
    place(a, t, water ? 'swim' : sit ? 'sit' : 'walk', dt);
    if (ball.visible && !toss.on) ball.position.copy(above(a, -0.55)).add(V(Math.sin(a.holder.rotation.y) * 0.5, 0, Math.cos(a.holder.rotation.y) * 0.5));

    // 같이 걸은 거리: 친해지고, 선물을 찾을 기회가 된다
    if (walkLast && !dun) {
      const step = Math.hypot(pp.x - walkLast.x, pp.z - walkLast.z);
      if (step < 2) {
        p.day.m += step; p.walkAcc = (p.walkAcc ?? 0) + step; p.findM = (p.findM ?? 0) + step;
        if (p.walkAcc >= 120) { p.walkAcc = 0; if (p.day.walk < 8) { p.day.walk += 1; addBond(p, 1); } }
      }
    }
    walkLast = { x: pp.x, z: pp.z };
    // 배고픔: 함께 다니는 동안에만 천천히 줄어든다
    p.full = Math.max(0, p.full - (dt / DAY_SECONDS) * 62);
    hungryT -= dt;
    if (hungry(p) && hungryT <= 0 && sit) { hungryT = 22; bubble(a, '🍖…', 2.4); if (!p.day.told) { p.day.told = true; A.toast(`🍖 ${p.name}${iga(p.name)} 배고파해요. 🐾 펫 창에서 먹이를 줘요.`); } }
    errandStep(dt, t, p, a, pd);
    if (dun) dungeonHelp(dt, p, a); else { cheerT = 0; fireT = 0; }
  }

  // 심부름: 공 물어 오기 · 선물 찾아오기
  function errandStep(dt, t, p, a, pd) {
    if (toss.on) {
      toss.t += dt / 0.7; const k = Math.min(1, toss.t);
      ball.position.lerpVectors(toss.from, toss.to, k); ball.position.y += Math.sin(k * Math.PI) * 3.2; ball.rotation.x += dt * 12;
      if (k >= 1) { toss.on = false; sfx.land(); }
    }
    if (!errand.type) {
      // 선물 찾기를 시작할 때인지
      const h = hearts(p); const need = h >= 4 ? 160 : 240; const cap = h >= 4 ? 9 : 6;
      if (h >= 2 && !hungry(p) && P.area === 'city' && !a.tight && P.onGround && (p.findM ?? 0) >= need && p.day.find < cap && A.quiet() && A.canAct()) {
        for (let i = 0; i < 8; i++) {
          const ang = Math.random() * 6.28; const r = 3.5 + Math.random() * 2.5; const x = player.position.x + Math.cos(ang) * r; const z = player.position.z + Math.sin(ang) * r;
          if (landAt(x, z) && Math.abs(heightAt(x, z) - a.y) < 1.5 && !blocked(x, z, 0.4)) { errand.type = 'find'; errand.phase = 'go'; errand.tx = x; errand.tz = z; errand.t = 0; p.findM = 0; bubble(a, '❗', 1.4); sfx.talk(); break; }
        }
        if (!errand.type) p.findM = need - 30; // 자리가 마땅치 않으면 조금 뒤에 다시
      }
      return;
    }
    errand.t += dt;
    const at = Math.hypot(errand.tx - a.x, errand.tz - a.z) < 0.7;
    if (errand.phase === 'go' && (at || errand.t > 5)) {
      if (errand.type === 'fetch') { if (toss.on) return; errand.phase = 'back'; errand.t = 0; ball.visible = true; sfx.pickup(); a.hop = 0.3; }
      else { errand.phase = 'dig'; errand.t = 0; }
    } else if (errand.phase === 'dig') {
      if (Math.floor(errand.t / 0.22) !== Math.floor((errand.t - dt) / 0.22)) { A.burst(V(a.x, a.y + 0.15, a.z), '#c9a26a', 4, 2.6); sfx.step(); }
      if (errand.t > 1.15) { errand.phase = 'back'; errand.t = 0; bubble(a, '🎁', 2); }
    } else if (errand.phase === 'back' && (pd < 3.1 || errand.t > 6)) { // 따라오는 자리(내 뒤 1.8m)에서 0.9m 안에 멈추니 2.7m까지는 다 온 것이다
      const type = errand.type; errand.type = null; errand.phase = '';
      a.hop = 0.45;
      if (type === 'fetch') {
        ball.visible = false; sfx.coin(); bubble(a, '♥', 1.6);
        if (p.day.play < 3) { p.day.play += 1; addBond(p, 4, above(a)); } else A.floatText(above(a), '♥', '#ff8aa0');
      } else giveFind(p, a);
    }
  }
  function rollFind(p) {
    const list = KIND[p.kind].finds; let r = Math.random() * list.reduce((s, f) => s + f[2], 0);
    for (const f of list) { r -= f[2]; if (r <= 0) return f; }
    return list[0];
  }
  function giveFind(p, a, quiet = false) {
    const [item, qty] = rollFind(p);
    p.day.find += 1; sfx.chest();
    A.burst(above(a, 0), '#ffe68a', 10, 4);
    if (item === '✨') { A.addCoins(qty, above(a)); if (!quiet) A.toast(`${KIND[p.kind].icon} ${p.name}${iga(p.name)} 땅에서 ✨${qty} 찾아 왔어요!`); p.day.gifts.push(`별조각 ${qty}`); }
    else { A.addItem(item, qty, true); A.floatText(above(a), `${ICON[item] ?? '📦'} +${qty}`, '#fff3a0'); if (!quiet) A.toast(`${KIND[p.kind].icon} ${p.name}${iga(p.name)} ${ICON[item] ?? ''} ${item}${eul(item)} 물어 왔어요!`); p.day.gifts.push(item); }
    A.persist();
    return [item, qty];
  }
  function throwBall() {
    const p = active(); const a = act?.a;
    if (!p || !a?.shown || P.area !== 'city' || a.tight || errand.type || !A.canAct()) { A.toast('🎾 지금은 공놀이를 할 수 없어요. 넓은 땅에서 해 봐요.'); sfx.fail(); return false; }
    const f = P.facing ?? 0; let r = 10; let x = 0; let z = 0;
    for (; r >= 3; r -= 1) { x = player.position.x + Math.sin(f) * r; z = player.position.z + Math.cos(f) * r; if (landAt(x, z) && Math.abs(heightAt(x, z) - player.position.y) < 2.5 && !blocked(x, z, 0.3)) break; }
    if (r < 3) { A.toast('🎾 여기는 좁아요. 넓은 곳에서 던져요.'); sfx.fail(); return false; }
    toss.on = true; toss.t = 0; toss.from.copy(player.position).add(V(0, 2.2, 0)); toss.to.set(x, heightAt(x, z) + 0.16, z);
    ball.visible = true; ball.position.copy(toss.from);
    errand.type = 'fetch'; errand.phase = 'go'; errand.tx = x; errand.tz = z; errand.t = 0;
    bubble(a, '🎾!', 1.2); sfx.jump();
    return true;
  }
  const blocked = (x, z, r) => A.colliders().some((c) => !c.off && (!c.ref || c.ref.alive) && (c.hw !== undefined ? Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r : Math.hypot(x - c.x, z - c.z) < c.r + r));

  // 던전에서 거들기: 하트 3부터 응원(회복), 아기 용은 불꽃
  function dungeonHelp(dt, p, a) {
    if (A.training() || save.hp <= 0) return;
    p.day.dun = true;
    const h = hearts(p);
    if (h >= 3 && !hungry(p)) {
      cheerT += dt;
      if (cheerT > 14 && save.hp < A.maxHp() - 0.5) {
        cheerT = 0; const n = Math.max(1, Math.round(A.maxHp() * (h >= 5 ? 0.06 : 0.04)));
        A.heal(n); a.hop = 0.45; bubble(a, '♥ 힘내!', 1.6); sfx.pickup();
        A.floatText(player.position.clone().add(V(0, 3, 0)), `❤️+${n}`, '#ff9bb5', 0.95);
      }
    }
    if (KIND[p.kind].fire && !hungry(p)) {
      fireT += dt;
      if (fireT > 3.2) {
        let best = null; let bd = 11;
        for (const m of A.monsters()) { const u = m.userData; if (!(u.hp > 0) || u.dummy) continue; const d = Math.hypot(m.position.x + A.DUNGEON_X - a.x, m.position.z - a.z); if (d < bd) { bd = d; best = m; } }
        if (best) {
          fireT = 0; a.hop = 0.3; a.yaw = Math.atan2(best.position.x + A.DUNGEON_X - a.x, best.position.z - a.z);
          const s = sph(0.22, new THREE.MeshBasicMaterial({ color: '#ffb23a' }), 10, 8); s.position.set(a.x, a.y + 0.9, a.z); scene.add(s);
          bolts.push({ s, m: best, t: 0, from: s.position.clone(), k: 0.2 + 0.05 * h }); sfx.shoot?.();
        } else fireT = 2.4;
      }
    }
  }
  function boltStep(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i]; b.t += dt / 0.28; const k = Math.min(1, b.t);
      const to = V(b.m.position.x + A.DUNGEON_X, (b.m.userData.fly ? b.m.position.y : 1.1), b.m.position.z);
      b.s.position.lerpVectors(b.from, to, k); b.s.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.5);
      if (k >= 1 || P.area !== 'dungeon') { scene.remove(b.s); b.s.geometry.dispose(); b.s.material.dispose(); bolts.splice(i, 1); if (k >= 1 && P.area === 'dungeon' && b.m.userData.hp > 0) { A.burst(to, '#ff8a2a', 8, 4); A.petHit(b.m, b.k); } }
    }
  }

  // ---------- 집에서 기다리는 펫 ----------
  const homePets = new Map(); // id → 배우
  function homeSlot(i) {
    const h = PLACES.home; const side = i % 2 ? -1 : 1; const k = Math.floor(i / 2);
    const rx = Math.cos(h.yaw); const rz = -Math.sin(h.yaw); const off = side * (2.1 + 1.15 * k);
    return [h.x + rx * off - Math.sin(h.yaw) * 0.5, h.z + rz * off - Math.cos(h.yaw) * 0.5];
  }
  function syncHome() {
    const s = state(); const stay = s.list.filter((p) => p.id !== s.active);
    for (const [id, a] of homePets) if (!stay.some((p) => p.id === id && p.collar === a.collar)) { village.remove(a.holder); homePets.delete(id); }
    stay.forEach((p, i) => {
      let a = homePets.get(p.id);
      if (!a) { a = makeActor(p.kind, p.collar); a.collar = p.collar; village.add(a.holder); homePets.set(p.id, a); a.meow = 3 + Math.random() * 5; }
      [a.x, a.z] = homeSlot(i); a.y = heightAt(a.x, a.z); a.pet = p;
    });
  }
  function homeStep(dt, t) {
    if (!homePets.size) return;
    const h = PLACES.home; const px = player.position.x; const pz = player.position.z;
    const near = P.area === 'city' && Math.hypot(px - h.x, pz - h.z) < 80;
    let i = 0;
    for (const a of homePets.values()) {
      a.holder.visible = near; i += 1;
      if (!near) continue;
      const d = Math.hypot(px - a.x, pz - a.z);
      a.yaw = d < 8 ? Math.atan2(px - a.x, pz - a.z) : PLACES.home.yaw;
      a.meow -= dt;
      if (a.meow <= 0) { a.meow = 5 + Math.random() * 8; if (d < 7) { bubble(a, pick(['♥', '🎵', '!']), 1.5); a.hop = 0.45; } }
      place(a, t + i * 1.7, 'sit', dt);
    }
  }

  // ---------- 돌보기 ----------
  const seen = (id) => { const a = act?.id === id ? act.a : homePets.get(id); return a?.holder.visible ? a : null; }; // 지금 화면에 나와 있는 그 펫
  function doPet(id = state().active) {
    const p = byId(id); if (!p) return;
    const a = seen(id);
    if (a) { a.hop = 0.45; bubble(a, '♥', 1.6); A.burst(above(a, 0), '#ffb3c6', 8, 3); a.yaw = Math.atan2(player.position.x - a.x, player.position.z - a.z); }
    sfx.talk(); setTimeout(() => sfx.talk(), 120);
    const pos = a ? above(a) : null;
    if (p.day.pet < 3) { p.day.pet += 1; addBond(p, 3, pos); } else if (pos) A.floatText(pos, '♥', '#ff8aa0');
    if (hungry(p) && !isOpen()) A.toast(`🍖 ${p.name}${iga(p.name)} 배고파해요. ${isTouch ? '🎒 가방 → 🐾 펫' : 'K 키(🐾 펫 창)'}에서 먹이를 줘요.`);
    refresh();
  }
  function foods() { return Object.keys(save.inventory).filter((n) => save.inventory[n] > 0 && (n === SNACK || (EDIBLE[n] && n !== '회복 물약'))); }
  function feed(name, id = state().active) {
    const p = byId(id); if (!p || !(save.inventory[name] > 0)) return false;
    if (p.full >= 95) { A.toast(`${p.name}${iga(p.name)} 배불러서 고개를 저어요.`); sfx.fail(); return false; }
    const fav = KIND[p.kind].fav.includes(name);
    const e = EDIBLE[name]; const v = name === SNACK ? 34 : Math.max(14, Math.round((e.en + e.hp) / 1.2));
    A.addItem(name, -1, true);
    p.full = Math.min(100, p.full + v * (fav ? 1.5 : 1)); p.day.fed.push(name); p.day.told = false;
    const a = seen(id);
    if (a) { a.hop = 0.45; bubble(a, fav ? '😋 ♥' : '냠냠', 1.8); A.burst(above(a, 0), fav ? '#ff9bb5' : '#ffe68a', 8, 3); }
    sfx.pickup();
    if (p.day.feed < 3) { p.day.feed += 1; addBond(p, fav ? 8 : 5, a ? above(a) : null); }
    if (fav) A.toast(`😋 ${p.name}${iga(p.name)} 제일 좋아하는 ${ICON[name] ?? ''} ${name}이에요!`);
    A.persist(); refresh();
    return true;
  }
  function setActive(id) {
    const s = state(); const old = active(); const p = id ? byId(id) : null;
    s.active = p ? p.id : null;
    syncActive(); syncHome();
    sfx.pickup();
    if (p) A.toast(`${KIND[p.kind].icon} ${p.name}${iga(p.name)} 따라나서요!`); else if (old) A.toast(`🏠 ${old.name}${iga(old.name)} 집에서 기다려요.`);
    A.persist(); refresh();
  }
  function canAdopt(k) {
    if (k.special) return '공원 쉼터에서는 만날 수 없어요';
    if (owns(k.id)) return '이미 가족이에요';
    if (save.level < k.lv) return `Lv ${k.lv}부터 만날 수 있어요`;
    if (k.isle && !save.isles?.seen?.includes(k.isle)) return '🧊 얼음꽃 빙하섬에 다녀오면 만날 수 있어요';
    if (save.coins < k.price) return `✨이 ${k.price - save.coins} 모자라요`;
    return '';
  }
  function adopt(kindId, name, free = false) {
    const k = KIND[kindId]; const s = state();
    if (!k || owns(kindId)) return null;
    if (!free) { if (canAdopt(k)) return null; save.coins -= k.price; }
    s.seq = (s.seq ?? 0) + 1;
    const p = { id: kindId === 'cat' ? 'cat' : `p${s.seq}`, kind: kindId, name: cleanName(name) || pick(k.names), bond: kindId === 'cat' ? 60 : 0, full: 80, collar: pick(COLLARS), born: save.day };
    s.list.push(p); state();
    const first = !s.active;
    if (first || !free) s.active = p.id;
    syncYard(); syncActive(); syncHome();
    if (!free) {
      sfx.levelUp();
      A.banner(`🐾 ${p.name}${iga(p.name)} 가족이 됐어요!`, `${k.icon} ${k.name} · ${k.desc}`, 'pet');
      if (s.list.length === 1) timers.push({ t: 3.6, fn: () => A.toast(`🐾 곁에 앉으면 쓰다듬고, ${isTouch ? '🎒 가방 → 🐾 펫' : 'K 키(🐾 펫 창)'}에서 먹이를 주고 공놀이를 해요.`) });
      if (act?.a) { const a = act.a; a.x = DOOR.x + 0.6; a.z = DOOR.z + 1.2; a.y = heightAt(a.x, a.z); a.shown = true; a.hop = 0.45; A.ringFx(V(a.x, a.y, a.z), '#ff8aa8', 3.5); A.burst(above(a, 0), '#ffb3c6', 18, 5); }
    }
    A.persist(); refresh();
    return p;
  }
  // 이스터에그 고양이 "반디": 같이 살게 되면 펫 목록에 들어온다 (eggs.js가 숨바꼭질까지만 맡고, 그 뒤는 여기서 돌본다)
  function adoptCat() {
    const eg = save.eggs;
    if (!eg?.cat?.adopted || owns('cat')) return;
    const s = state(); const had = Boolean(s.active);
    const p = adopt('cat', '반디', true);
    if (p && !had && eg.opt?.catHome) { s.active = null; syncActive(); syncHome(); }
    if (p && had) A.toast('🐈 반디는 집에서 기다려요. 🐾 펫 창에서 데리고 나올 수 있어요.');
  }

  // ---------- 펫 창 ----------
  const panel = el('aside', 'panel side-panel hidden'); panel.id = 'petPanel';
  const headEl = el('div', 'panel-head'); headEl.append(el('h2', null, '🐾 펫'), btn('x', '✕', () => panel.classList.add('hidden')));
  const bodyEl = el('div'); bodyEl.id = 'petBody';
  panel.append(headEl, bodyEl); document.body.appendChild(panel);
  A.PANELS.push('petPanel');
  const ui = { naming: null, feeding: false, renaming: false, ideas: {}, busy: false, diaryBusy: false, note: '' };
  const atShelter = () => P.area === 'city' && Math.hypot(player.position.x - DOOR.x, player.position.z - DOOR.z) < 7.5;
  const isOpen = () => !panel.classList.contains('hidden');
  function open() { A.togglePanel('petPanel', true); ui.naming = null; ui.feeding = false; ui.renaming = false; ui.note = ''; render(); }
  function toggle() { if (isOpen()) panel.classList.add('hidden'); else open(); }
  function refresh() { if (isOpen()) render(); }
  function heartsEl(p) { const h = hearts(p); const e = el('span', 'pet-hearts', '♥'.repeat(h)); e.appendChild(el('i', null, '♥'.repeat(5 - h))); return e; }
  function bar(icon, cls, pct, text) { const r = el('div', 'pet-bar'); const tr = el('div', `track ${cls}`); const f = el('div'); f.style.width = `${Math.round(pct)}%`; tr.appendChild(f); r.append(el('span', null, icon), tr, el('span', null, text)); return r; }
  function moodOf(p) {
    if (hungry(p)) return ['🍖 배고파요…', '먹이를 주면 다시 선물도 찾고 응원도 해 줘요'];
    const h = hearts(p);
    const line = h >= 5 ? '세상에서 제일 좋은 단짝!' : h >= 4 ? '꼬리가 떨어질 듯이 반가워해요' : h >= 3 ? '곁에 꼭 붙어 다녀요' : h >= 2 ? '조금씩 마음을 열고 있어요' : '아직은 조금 낯설어해요';
    return [`${p.full > 70 ? '😊' : '🙂'} ${line}`, h < 5 ? `♥${h + 1}이 되면: ${PERKS[h + 1]}` : '아침마다 깜짝 선물을 줘요'];
  }
  function nameForm(kindId, current, onOk, okText) {
    const k = KIND[kindId]; const box = el('div', 'pet-name');
    const line = el('div', 'pet-line'); const input = el('input'); input.type = 'text'; input.maxLength = 8; input.placeholder = '이름 (8자까지)'; input.value = current ?? ''; input.autocomplete = 'off';
    const ok = btn(null, okText, () => onOk(cleanName(input.value) || pick(k.names)));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } e.stopPropagation(); });
    line.append(input, ok); box.appendChild(line);
    const chips = el('div', 'pet-ideas');
    const fill = () => { chips.replaceChildren(); for (const n of (ui.ideas[kindId] ?? k.names).slice(0, 6)) chips.appendChild(btn(null, n, () => { input.value = n; input.focus(); })); if (A.hasKey() && !ui.ideas[kindId]) chips.appendChild(btn(null, ui.busy ? '✨ 생각 중…' : '✨ Claude에게 추천받기', askNames)); };
    async function askNames() {
      if (ui.busy) return; ui.busy = true; fill();
      try { const names = (await A.ai.names({ kind: k.name, trait: k.trait })).map(cleanName).filter(Boolean); if (names.length) ui.ideas[kindId] = names.slice(0, 6); }
      catch (e) { A.toast(`⚠️ ${e?.message ?? '이름을 추천받지 못했어요.'}`); }
      ui.busy = false; if (box.isConnected) fill();
    }
    fill(); box.appendChild(chips);
    setTimeout(() => { if (!isTouch && input.isConnected) input.focus(); }, 30);
    return box;
  }
  function diaryMock(p) {
    const d = p.day; const k = KIND[p.kind]; const out = [];
    out.push(d.m > 300 ? `오늘은 ${Math.round(d.m)}걸음쯤 같이 걸었다. 다리가 좀 아프지만 신났다.` : d.m > 40 ? '오늘은 같이 동네를 조금 걸었다.' : '오늘은 느긋하게 쉬었다.');
    if (d.fed.length) out.push(`${d.fed[d.fed.length - 1]}${eul(d.fed[d.fed.length - 1])} 먹었다. ${k.fav.includes(d.fed[d.fed.length - 1]) ? '세상에서 제일 맛있었다!' : '맛있었다.'}`); else if (hungry(p)) out.push('배가 꼬르륵거린다. 밥 생각뿐이다…');
    if (d.gifts.length) out.push(`${d.gifts[0]}${eul(d.gifts[0])} 찾아서 가져다줬더니 칭찬받았다. 으쓱.`);
    if (d.dun) out.push('어두운 던전은 좀 무서웠지만 열심히 응원했다.');
    if (d.play) out.push('공놀이는 몇 번을 해도 재밌다.');
    out.push(d.pet ? '머리를 쓰다듬어 줘서 기분이 좋았다. 내일도 같이 있어야지.' : '내일은 머리를 쓰다듬어 주면 좋겠다.');
    return out.slice(0, 4).join(' ');
  }
  async function writeDiary(p) {
    if (ui.diaryBusy) return;
    if (!A.hasKey()) { p.diary = { day: save.day, text: diaryMock(p) }; sfx.pickup(); A.persist(); render(); return; }
    ui.diaryBusy = true; render();
    try {
      const d = p.day; const k = KIND[p.kind];
      const text = await A.ai.diary({ pet: { name: p.name, kind: k.name, trait: k.trait, hearts: hearts(p), hungry: hungry(p), favorite_foods: k.fav, days_together: Math.max(1, save.day - (p.born ?? save.day) + 1) }, today: { walked_m: Math.round(d.m), petted: d.pet, ate: d.fed, played_fetch: d.play, brought: d.gifts, went_dungeon: d.dun, time: A.timeText() } });
      p.diary = { day: save.day, text: String(text ?? '').slice(0, 300) || diaryMock(p) };
    } catch (e) { A.toast(`⚠️ ${e?.message ?? '일기를 쓰지 못했어요.'}`); p.diary = { day: save.day, text: diaryMock(p) }; }
    ui.diaryBusy = false; sfx.pickup(); A.persist(); refresh();
  }
  function render() {
    const s = state(); const p = active(); const body = bodyEl; body.replaceChildren();
    const shop = atShelter();
    if (p) {
      const k = KIND[p.kind]; const card = el('div', 'pet-card');
      const top = el('div', 'pet-top'); const txt = el('div'); txt.append(el('b', null, p.name), el('small', null, `${k.name} · ${k.trait}`)); top.append(el('span', 'ico', k.icon), txt, heartsEl(p)); card.appendChild(top);
      const h = hearts(p); const lo = HEARTS[h - 1]; const hi = HEARTS[h] ?? null;
      card.appendChild(bar('💗', 'love', hi ? ((p.bond - lo) / (hi - lo)) * 100 : 100, hi ? `${Math.floor(p.bond - lo)}/${hi - lo}` : 'MAX'));
      card.appendChild(bar('🍖', `food${hungry(p) ? ' low' : ''}`, fullness(p), `${Math.round(fullness(p))}%`));
      const [m1, m2] = moodOf(p); const mood = el('p', 'pet-mood', m1); mood.appendChild(el('small', null, m2)); card.appendChild(mood);
      const acts = el('div', 'pet-acts');
      const act3 = (icon, label, fn, on = false) => { const b = btn(on ? '' : 'ghost', icon, fn); b.appendChild(el('span', null, label)); acts.appendChild(b); return b; };
      act3('🤚', p.day.pet < 3 ? `쓰다듬기 ${p.day.pet}/3` : '쓰다듬기', () => doPet());
      act3('🍖', '먹이 주기', () => { ui.feeding = !ui.feeding; ui.renaming = false; render(); }, ui.feeding);
      act3('🎾', p.day.play < 3 ? `공 던지기 ${p.day.play}/3` : '공 던지기', () => { if (throwBall()) panel.classList.add('hidden'); });
      card.appendChild(acts);
      if (ui.feeding) {
        const box = el('div', 'pet-food'); const list = foods().sort((a, b) => Number(k.fav.includes(b)) - Number(k.fav.includes(a)));
        for (const n of list) { const fav = k.fav.includes(n); box.appendChild(btn(fav ? 'fav' : '', `${ICON[n] ?? '📦'} ${n} ×${save.inventory[n]}${fav ? ' ♥' : ''}`, () => feed(n))); }
        if (!list.length) box.appendChild(el('p', 'hint', `가방에 먹을 것이 없어요. ${k.fav.join('·')}${eul(k.fav[k.fav.length - 1])} 제일 좋아하고, 쉼터에서 🦴 펫 간식도 팔아요.`));
        card.appendChild(box);
      }
      const sub = el('div', 'pet-sub');
      sub.appendChild(btn('ghost', '✏️ 이름', () => { ui.renaming = !ui.renaming; ui.feeding = false; render(); }));
      sub.appendChild(btn('ghost', '🏠 집에 두기', () => setActive(null)));
      sub.appendChild(btn('ghost', ui.diaryBusy ? '📔 쓰는 중…' : p.diary?.day === save.day ? '📔 오늘 일기 ✓' : '📔 오늘 일기', () => { if (p.diary?.day !== save.day) writeDiary(p); }));
      if (p.kind !== 'cat') { const sw = el('div', 'pet-swatch'); for (const c of COLLARS) { const b = btn(c === p.collar ? 'on' : '', '', () => { p.collar = c; syncActive(); sfx.pickup(); A.persist(); render(); }); b.style.background = c; b.title = '목줄 색'; b.setAttribute('aria-label', '목줄 색'); sw.appendChild(b); } sub.appendChild(sw); }
      card.appendChild(sub);
      if (ui.renaming) card.appendChild(nameForm(p.kind, p.name, (n) => { p.name = n; ui.renaming = false; sfx.pickup(); A.persist(); render(); }, '바꾸기'));
      if (p.diary?.text) { const dg = el('div', 'pet-diary'); dg.append(el('b', null, `📔 ${p.name}의 일기 · ${p.diary.day}일차${A.hasKey() ? ' · Claude가 받아 적음' : ''}`), document.createTextNode(p.diary.text)); card.appendChild(dg); }
      body.appendChild(card);
    }
    const rest = s.list.filter((x) => x.id !== s.active);
    if (rest.length) {
      body.appendChild(el('h3', null, '🏠 집에서 기다리는 친구'));
      for (const x of rest) { const k = KIND[x.kind]; const r = el('div', 'pet-row'); const t = el('div', 'txt'); t.append(el('b', null, `${x.name} ${'♥'.repeat(hearts(x))}`), el('small', null, `${k.name} · ${k.trait}`)); r.append(el('span', 'ico', k.icon), t, btn(null, '데려가기', () => setActive(x.id))); body.appendChild(r); }
    }
    if (!s.list.length) body.appendChild(el('p', 'hint', shop ? '마당에서 노는 친구들 가운데 마음에 드는 친구를 골라 이름을 지어 주세요. 한 번에 한 마리가 따라다니고, 나머지는 집에서 기다려요.' : '아직 함께하는 친구가 없어요. 달맞이 공원 서쪽의 🐾 꼬리별 쉼터에서 만날 수 있어요.'));
    if (shop) {
      body.appendChild(el('h3', null, '🐾 꼬리별 쉼터 · 가족을 기다리는 친구들'));
      for (const k of PET_KINDS) {
        if (k.special || owns(k.id)) continue;
        const why = canAdopt(k); const r = el('div', `pet-row${why ? ' locked' : ''}`); const t = el('div', 'txt');
        t.append(el('b', null, `${k.name} · ${k.trait}`), el('small', null, why && !why.startsWith('✨') ? `🔒 ${why}` : k.desc));
        const b = btn(null, `입양 ✨${k.price}`, () => { ui.naming = ui.naming === k.id ? null : k.id; render(); }); b.disabled = Boolean(why); if (why.startsWith('✨')) b.title = why;
        r.append(el('span', 'ico', k.icon), t, b); body.appendChild(r);
        if (ui.naming === k.id && !why) body.appendChild(nameForm(k.id, '', (n) => { ui.naming = null; adopt(k.id, n); }, `이 이름으로 ✨${k.price}`));
      }
      if (PET_KINDS.every((k) => k.special || owns(k.id))) body.appendChild(el('p', 'hint', '쉼터 친구들이 모두 가족을 찾았어요. 고마워요!'));
      const r = el('div', 'pet-row'); const t = el('div', 'txt'); t.append(el('b', null, `${SNACK} (가진 것 ${save.inventory[SNACK] ?? 0})`), el('small', null, '어느 친구나 잘 먹는 간식이에요'));
      const b = btn(null, `사기 ✨${SNACK_PRICE}`, () => { if (save.coins < SNACK_PRICE) { sfx.fail(); return; } save.coins -= SNACK_PRICE; A.addItem(SNACK, 1, true); sfx.coin(); A.persist(); render(); }); b.disabled = save.coins < SNACK_PRICE;
      r.append(el('span', 'ico', '🦴'), t, b); body.appendChild(r);
    } else {
      const r = el('div', 'pet-sub'); r.appendChild(btn('ghost', '📍 꼬리별 쉼터 길 안내', () => { A.setPin(finder()); panel.classList.add('hidden'); }));
      body.appendChild(r);
      if (s.list.length) body.appendChild(el('p', 'hint', '쉼터에 가면 새 친구를 입양하고 🦴 펫 간식을 살 수 있어요.'));
    }
    if (!save.eggs?.cat?.adopted && s.list.length) body.appendChild(el('p', 'hint', '도시 어딘가에는 사람을 가리는 길고양이도 산대요…'));
  }

  // 가방 메뉴에 🐾 펫 단추
  const menu = document.querySelector('#invPanel .inv-menu');
  if (menu) { const b = btn('mbtn', '🐾', open); b.id = 'petBtn'; b.title = isTouch ? '펫' : '펫 (K)'; b.appendChild(el('span', null, '펫')); menu.insertBefore(b, menu.children[2] ?? null); }

  // ---------- main.js가 부르는 것들 ----------
  const finder = () => ({ cat: '가게·시설', name: PET_SHELTER.name, emoji: '🐾', x: DOOR.x, z: DOOR.z, sub: `펫 입양 · ${PET_SHELTER.where}` });
  function targets(x, z, consider) {
    { const d = Math.hypot(x - DOOR.x, z - DOOR.z); if (d < 2.9) consider(d - 0.6, { kind: 'pet', pos: { x: DOOR.x - 0.6, y: heightAt(DOOR.x, DOOR.z) + 2.6, z: DOOR.z }, run: open, label: '🐾 꼬리별 쉼터 구경하기' }); }
    if (act?.a.shown && !errand.type && act.a.sitT > 1.2) { const a = act.a; const d = Math.hypot(x - a.x, z - a.z); if (d < 2.3) consider(d + 0.4, { kind: 'pet', quiet: true, pos: { x: a.x, y: a.y + a.m.top + 0.5, z: a.z }, run: () => doPet(), label: `🤚 ${active()?.name ?? ''} 쓰다듬기` }); }
    for (const a of homePets.values()) { const d = Math.hypot(x - a.x, z - a.z); if (d < 2.2 && a.holder.visible) consider(d - 0.2, { kind: 'pet', quiet: true, pos: { x: a.x, y: a.y + a.m.top + 0.5, z: a.z }, run: () => { doPet(a.pet.id); }, label: `🤚 ${a.pet.name} 쓰다듬기` }); }
  }
  function dunTarget(x, z, consider) { // 던전 안: 곁에 앉은 펫
    if (act?.a.shown && act.a.sitT > 1.2) { const a = act.a; const d = Math.hypot(x + A.DUNGEON_X - a.x, z - a.z); if (d < 2.1) consider(d + 1.5, { kind: 'pet', quiet: true, pos: { x: a.x, y: a.y + a.m.top + 0.5, z: a.z }, run: () => doPet(), label: `🤚 ${active()?.name ?? ''} 쓰다듬기` }); }
  }
  let lastDay = save.day; let seenCat = false;
  function newDay() {
    const p = active();
    state(); // 하루 기록을 새로 만든다
    if (p && act?.a.shown) { addBond(p, 2); if (hearts(p) >= 5 && !hungry(p)) timers.push({ t: 4.5, fn: () => { if (active() !== p || !act?.a.shown) return; const [item, qty] = giveFind(p, act.a, true); A.addCoins(30, above(act.a, 0.6)); A.toast(`🎁 ${p.name}의 아침 깜짝 선물! ${item === '✨' ? `✨${qty + 30}` : `${ICON[item] ?? ''} ${item} · ✨30`}`); act.a.hop = 0.45; bubble(act.a, '🎁 ♥', 2); } }); }
    refresh();
  }
  const timers = [];
  function update(dt, t) {
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
    if (save.day !== lastDay) { lastDay = save.day; newDay(); }
    if (!seenCat && save.eggs?.cat?.adopted) { seenCat = true; adoptCat(); }
    if ((act?.id ?? null) !== state().active || (act && act.collar !== active()?.collar)) { syncActive(); syncHome(); }
    followStep(dt, t);
    boltStep(dt);
    if (P.area === 'city') { yardStep(dt, t); homeStep(dt, t); shelter.glass.emissiveIntensity = A.isNight() ? 1.6 : 0; }
    if (introT > 0 && A.selfIntro !== false && !state().intro && !state().list.length) { introT -= dt; if (introT <= 0) { if (P.area === 'city' && A.quiet() && A.canAct()) { state().intro = 1; A.toast('🐾 달맞이 공원에 꼬리별 쉼터가 생겼어요! 동물 친구를 만나 보세요.'); A.persist(); } else introT = 5; } }
    if (isOpen() && ui.shop !== atShelter()) { ui.shop = atShelter(); render(); }
  }
  function drawMap(g) { // 지도에 쉼터 지붕과 마당
    g.fillStyle = '#f1dfa6'; g.fillRect(YARD.x1, YARD.z1, YARD.x2 - YARD.x1, YARD.z2 - YARD.z1);
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.3; g.strokeRect(YARD.x1, YARD.z1, YARD.x2 - YARD.x1, YARD.z2 - YARD.z1);
    g.fillStyle = '#ff7466'; g.beginPath(); g.arc(SH.x, SH.z, 2.9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(SH.x, SH.z, 0.5, 0, Math.PI * 2); g.fill();
  }
  // 주민과 이야기할 때 곁에 있는 펫 (Claude에게 넘기는 플레이어 상황에 들어간다)
  const summary = () => { const p = active(); return p ? `${KIND[p.kind].name} "${p.name}" (친밀도 하트 ${hearts(p)}/5)` : null; };

  state(); adoptCat(); seenCat = Boolean(save.eggs?.cat?.adopted);
  syncYard(); syncActive(); syncHome();
  return {
    update, targets, dunTarget, finder, drawMap, summary, open, toggle, isOpen,
    ownsCat: () => owns('cat'),
    // 테스트용
    state, adopt, setActive, doPet, feed, throwBall, giveFind, writeDiary, hearts, active, byId, KINDS: PET_KINDS, SH, DOOR, YARD,
    get act() { return act; }, get errand() { return errand; }, get yard() { return yardPets; }, get home() { return homePets; },
    preview(kind, collar = '#e2533f') { return makeActor(kind, collar); },
  };
}
