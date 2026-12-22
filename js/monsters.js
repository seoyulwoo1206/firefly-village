// 실감 나는 몬스터: 노이즈로 울퉁불퉁한 몸, 절차적 피부 텍스처, 젖은 눈 반사, 관절 다리 애니메이션.
import * as THREE from '../vendor/three.mjs';
import { skinMonster, animateTripo } from './monskin.js?v=5.24';

// ---------- 노이즈 ----------
function hash(x, y, z) {
  let h = x * 374761393 + y * 668265263 + z * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const lerp = (a, b, t) => a + (b - a) * t;
const fade = (t) => t * t * (3 - 2 * t);
export function noise3(x, y, z) {
  const xi = Math.floor(x); const yi = Math.floor(y); const zi = Math.floor(z);
  const xf = fade(x - xi); const yf = fade(y - yi); const zf = fade(z - zi);
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), xf), lerp(c(0, 1, 0), c(1, 1, 0), xf), yf),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), xf), lerp(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  );
}
function fbm(x, y, z, oct = 3) {
  let s = 0; let a = 0.5; let f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); a *= 0.5; f *= 2; }
  return s;
}

// 표면을 노이즈로 밀어서 유기적인 형태로
function displace(geo, amount, freq, seed = 0) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    const d = (fbm(v.x * freq + seed, v.y * freq, v.z * freq) - 0.5) * 2 * amount;
    v.addScaledVector(n, d);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 절차적 피부/껍질 텍스처 (색 + 범프)
const texCache = new Map();
function skinTextures(key, base, dark, spots = 0) {
  if (texCache.has(key)) return texCache.get(key);
  const S = 256;
  const col = document.createElement('canvas'); col.width = col.height = S;
  const bmp = document.createElement('canvas'); bmp.width = bmp.height = S;
  const cc = col.getContext('2d'); const bc = bmp.getContext('2d');
  const ci = cc.createImageData(S, S); const bi = bc.createImageData(S, S);
  const A = new THREE.Color(base); const B = new THREE.Color(dark); const t = new THREE.Color();
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S * 8; const w = y / S * 8;
      let n = fbm(u, w, key.length, 4);
      const cell = fbm(u * 3, w * 3, 7, 2);
      if (spots) n = n * 0.6 + (cell > 0.62 ? 0.5 : 0);
      t.copy(A).lerp(B, Math.min(1, Math.max(0, (n - 0.3) * 1.6)));
      const i = (y * S + x) * 4;
      ci.data[i] = t.r * 255; ci.data[i + 1] = t.g * 255; ci.data[i + 2] = t.b * 255; ci.data[i + 3] = 255;
      const h = Math.floor(fbm(u * 4, w * 4, 3, 3) * 255);
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = h; bi.data[i + 3] = 255;
    }
  }
  cc.putImageData(ci, 0, 0); bc.putImageData(bi, 0, 0);
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bmp);
  for (const tx of [map, bump]) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; }
  const out = { map, bump };
  texCache.set(key, out);
  return out;
}

function skinMat(key, base, dark, opts = {}) {
  const { map, bump } = skinTextures(key, base, dark, opts.spots);
  return new THREE.MeshStandardMaterial({
    map, bumpMap: bump, bumpScale: opts.bumpScale ?? 3, roughness: opts.roughness ?? 0.75, metalness: opts.metalness ?? 0,
  });
}

function mesh(geo, material, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}

// 젖은 눈: 검은 동공 + 반짝이는 각막 + 하이라이트
function makeEye(size, iris = '#1a1a1a', glow = null) {
  const g = new THREE.Group();
  const ball = mesh(new THREE.SphereGeometry(size, 16, 12), new THREE.MeshPhysicalMaterial({
    color: iris, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02,
    ...(glow ? { emissive: glow, emissiveIntensity: 2.5 } : {}),
  }), false);
  g.add(ball);
  const hl = mesh(new THREE.SphereGeometry(size * 0.25, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), false);
  hl.position.set(size * 0.35, size * 0.4, size * 0.75); g.add(hl);
  return g;
}

// ---------- 몬스터들 ----------
function makeSlime(pal = {}) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 40, 28);
  const base = geo.attributes.position.array.slice();
  const body = mesh(geo, new THREE.MeshPhysicalMaterial({
    color: pal.color ?? '#59d98a', roughness: 0.08, transmission: 0.6, thickness: 1.4, ior: 1.35,
    clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.4, attenuationColor: pal.atten ?? '#1f8a4c', attenuationDistance: 1.2,
    emissive: pal.emissive ?? '#000000', emissiveIntensity: pal.emissive ? 0.35 : 0,
  }));
  body.position.y = 0.75; g.add(body);
  // 몸 안에 떠 있는 것들 (삼킨 돌멩이, 뼈 조각)
  const insides = [];
  for (let i = 0; i < 5; i++) {
    const bit = mesh(new THREE.DodecahedronGeometry(0.1 + Math.random() * 0.12, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? '#d8d2c4' : '#6b6460', roughness: 0.6 }), false);
    bit.position.set((Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.9);
    g.add(bit); insides.push(bit);
  }
  const core = mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: pal.core ?? '#c6ff7a', emissive: pal.coreGlow ?? '#7dff4a', emissiveIntensity: 1.6 }), false);
  core.position.y = 0.7; g.add(core);
  let crown = null;
  if (pal.crown) {
    crown = new THREE.Group();
    const band = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#ffd23f', metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide })); crown.add(band);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const sp = mesh(new THREE.ConeGeometry(0.09, 0.26, 4), band.material); sp.position.set(Math.cos(a) * 0.42, 0.2, Math.sin(a) * 0.42); crown.add(sp); }
    crown.position.y = 1.5; g.add(crown);
  }
  for (const x of [-0.32, 0.32]) { const e = makeEye(0.14); e.position.set(x, 1.0, 0.78); g.add(e); }
  g.userData = { kind: 'slime', hp: 3, speed: 2.2, dmg: 8, radius: 0.9, body, base, insides, core, crown };
  return g;
}

function legSegment(len, r0, r1, material) {
  const geo = new THREE.CylinderGeometry(r1, r0, len, 8, 3);
  geo.translate(0, len / 2, 0);
  return mesh(geo, material);
}

function makeSpider(pal = {}) {
  const g = new THREE.Group();
  const k = pal.key ?? '';
  const shell = skinMat(`spider${k}`, pal.base ?? '#5b4a3c', pal.dark ?? '#1d1612', { spots: 1, roughness: 0.45, bumpScale: 5 });
  const hairy = skinMat(`spiderleg${k}`, pal.leg ?? '#3d3129', pal.dark ?? '#120e0b', { roughness: 0.9, bumpScale: 6 });
  const abdomen = mesh(displace(new THREE.SphereGeometry(0.85, 36, 24), 0.08, 2.5, 3), shell);
  abdomen.scale.set(1, 0.85, 1.3); abdomen.position.set(0, 1.05, -0.75); g.add(abdomen);
  // 등의 무늬 (붉은 모래시계)
  const mark = mesh(new THREE.ConeGeometry(0.18, 0.45, 3), new THREE.MeshStandardMaterial({ color: pal.mark ?? '#b3261e', emissive: pal.mark ?? '#5a0d08', emissiveIntensity: pal.mark ? 1.2 : 1, roughness: 0.4 }), false);
  mark.position.set(0, 1.72, -0.75); mark.rotation.x = -Math.PI / 2; mark.scale.z = 0.2; g.add(mark);
  const thorax = mesh(displace(new THREE.SphereGeometry(0.5, 28, 18), 0.05, 3, 5), shell);
  thorax.scale.set(1, 0.75, 1.1); thorax.position.set(0, 0.95, 0.35); g.add(thorax);
  // 눈 8개
  const eyes = [[-0.12, 1.12, 0.82, 0.08], [0.12, 1.12, 0.82, 0.08], [-0.26, 1.08, 0.74, 0.05], [0.26, 1.08, 0.74, 0.05],
    [-0.07, 1.22, 0.76, 0.045], [0.07, 1.22, 0.76, 0.045], [-0.2, 1.2, 0.68, 0.04], [0.2, 1.2, 0.68, 0.04]];
  for (const [x, y, z, s] of eyes) { const e = makeEye(s, '#300', pal.eye ?? '#ff2200'); e.position.set(x, y, z); g.add(e); }
  // 송곳니
  for (const x of [-0.1, 0.1]) {
    const f = mesh(new THREE.ConeGeometry(0.05, 0.3, 6), new THREE.MeshPhysicalMaterial({ color: '#e8dccb', roughness: 0.2, clearcoat: 1 }));
    f.position.set(x, 0.78, 0.8); f.rotation.x = Math.PI * 0.9; g.add(f);
  }
  // 다리 8개, 각각 3마디
  const legs = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.38, 0.95, 0.55 - i * 0.28);
      hip.rotation.y = side * (Math.PI / 2) - side * (i - 1.5) * 0.45;
      const coxa = legSegment(0.9, 0.09, 0.07, hairy); coxa.rotation.x = -0.9; hip.add(coxa);
      const knee = new THREE.Group(); knee.position.y = 0.9; coxa.add(knee);
      const femur = legSegment(1.0, 0.07, 0.05, hairy); femur.rotation.x = 2.1; knee.add(femur);
      const ankle = new THREE.Group(); ankle.position.y = 1.0; femur.add(ankle);
      const tarsus = legSegment(0.55, 0.05, 0.015, hairy); tarsus.rotation.x = 0.5; ankle.add(tarsus);
      g.add(hip);
      legs.push({ hip, coxa, femur, phase: (i % 2 === (side > 0 ? 0 : 1)) ? 0 : Math.PI, side });
    }
  }
  // 털
  for (let i = 0; i < 40; i++) {
    const h = mesh(new THREE.CylinderGeometry(0.004, 0.012, 0.18, 3), new THREE.MeshStandardMaterial({ color: '#2a211b' }), false);
    const a = Math.random() * Math.PI * 2; const b = Math.random() * Math.PI * 0.6;
    h.position.set(Math.sin(b) * Math.cos(a) * 0.85, 1.05 + Math.cos(b) * 0.7, -0.75 + Math.sin(b) * Math.sin(a) * 1.1);
    h.lookAt(0, 3, -0.75); h.rotateX(Math.PI / 2);
    g.add(h);
  }
  g.userData = { kind: 'spider', hp: 5, speed: 3.2, dmg: 14, radius: 1.2, legs, abdomen };
  return g;
}

function makeBat(pal = {}) {
  const g = new THREE.Group();
  const fur = skinMat(`batfur${pal.key ?? ''}`, pal.base ?? '#4a3a45', pal.dark ?? '#1b1219', { roughness: 1, bumpScale: 8 });
  const body = mesh(displace(new THREE.SphereGeometry(0.32, 24, 16), 0.03, 6, 9), fur);
  body.scale.set(1, 1.2, 1); g.add(body);
  const head = mesh(displace(new THREE.SphereGeometry(0.22, 20, 14), 0.02, 8, 2), fur);
  head.position.set(0, 0.32, 0.12); g.add(head);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.08, 0.28, 8), fur); ear.position.set(s * 0.12, 0.55, 0.08); ear.rotation.z = -s * 0.3; g.add(ear);
    const e = makeEye(0.045, '#2a1800', pal.eye ?? '#ffb000'); e.position.set(s * 0.08, 0.36, 0.3); g.add(e);
  }
  const fangMat = new THREE.MeshPhysicalMaterial({ color: '#f2ead8', roughness: 0.2, clearcoat: 1 });
  for (const s of [-1, 1]) { const f = mesh(new THREE.ConeGeometry(0.018, 0.08, 5), fangMat, false); f.position.set(s * 0.04, 0.22, 0.3); f.rotation.x = Math.PI; g.add(f); }
  // 날개: 뼈대 + 반투명 막
  const membrane = new THREE.MeshStandardMaterial({ color: pal.wing ?? '#5a3b4d', roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.92, emissive: pal.wingGlow ?? '#200810', emissiveIntensity: pal.wingGlow ? 0.9 : 0.4 });
  const boneMat = new THREE.MeshStandardMaterial({ color: '#2b1d26', roughness: 0.7 });
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.2, 0.15, 0);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(0.5, 0.25); shape.lineTo(1.2, 0.1); shape.quadraticCurveTo(1.0, -0.15, 1.1, -0.4);
    shape.quadraticCurveTo(0.8, -0.25, 0.7, -0.5); shape.quadraticCurveTo(0.45, -0.3, 0.3, -0.45); shape.quadraticCurveTo(0.2, -0.2, 0, -0.2); shape.lineTo(0, 0);
    const w = mesh(new THREE.ShapeGeometry(shape, 12), membrane);
    w.rotation.x = -Math.PI / 2; w.scale.x = s; pivot.add(w);
    for (const [x, z] of [[1.2, -0.1], [1.1, 0.4], [0.7, 0.5]]) {
      const len = Math.hypot(x, z);
      const bone = mesh(new THREE.CylinderGeometry(0.012, 0.025, len, 5), boneMat, false);
      bone.position.set((s * x) / 2, 0.01, z / 2); bone.rotation.z = Math.PI / 2; bone.rotation.y = s * Math.atan2(z, x);
      pivot.add(bone);
    }
    g.add(pivot); wings.push(pivot);
  }
  g.userData = { kind: 'bat', hp: 2, speed: 4, dmg: 5, radius: 0.7, wings, fly: true };
  return g;
}

function makeGolem(pal = {}) {
  const g = new THREE.Group();
  const k = pal.key ?? '';
  const rock = skinMat(`golem${k}`, pal.rock ?? '#7a756c', pal.rockDark ?? '#2f2c28', { roughness: 0.95, bumpScale: 10 });
  const moss = skinMat(`moss${k}`, pal.moss ?? '#5d9a45', pal.mossDark ?? '#24461b', { roughness: 1, bumpScale: 6 });
  if (pal.mossGlow) { moss.emissive = new THREE.Color(pal.mossGlow); moss.emissiveIntensity = 0.9; }
  const glow = new THREE.MeshStandardMaterial({ color: pal.glowC ?? '#9ff0ff', emissive: pal.glow ?? '#38d0ff', emissiveIntensity: 2.2 });
  const chunk = (r, x, y, z, sx = 1, sy = 1, sz = 1, m = rock, seed = 0) => {
    const c = mesh(displace(new THREE.IcosahedronGeometry(r, 3), r * 0.18, 1.8 / r, seed), m);
    c.position.set(x, y, z); c.scale.set(sx, sy, sz); g.add(c); return c;
  };
  const torso = chunk(1.2, 0, 2.6, 0, 1.15, 1, 0.85, rock, 1);
  chunk(0.75, 0, 3.6, 0.2, 1.3, 0.5, 1.0, moss, 2); // 어깨 이끼
  const head = chunk(0.55, 0, 4.0, 0.55, 1, 0.85, 1, rock, 3);
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.09, 12, 8), glow, false); e.position.set(s * 0.2, 4.05, 1.02); g.add(e); }
  const crack = mesh(new THREE.BoxGeometry(0.08, 0.9, 0.05), glow, false); crack.position.set(0.2, 2.6, 1.0); crack.rotation.z = 0.3; g.add(crack);
  const arms = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(s * 1.5, 3.2, 0); g.add(shoulder);
    const upper = mesh(displace(new THREE.IcosahedronGeometry(0.5, 3), 0.08, 3, s), rock); upper.position.y = -0.6; upper.scale.y = 1.4; shoulder.add(upper);
    const fist = mesh(displace(new THREE.IcosahedronGeometry(0.6, 3), 0.1, 3, s + 4), rock); fist.position.y = -1.7; shoulder.add(fist);
    arms.push(shoulder);
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.6, 1.5, 0); g.add(hip);
    const leg = mesh(displace(new THREE.IcosahedronGeometry(0.55, 3), 0.08, 3, s + 9), rock); leg.position.y = -0.8; leg.scale.y = 1.5; hip.add(leg);
    legs.push(hip);
  }
  const light = new THREE.PointLight(pal.glow ?? '#38d0ff', 2, 8); light.position.set(0, 3, 1.5); g.add(light);
  g.userData = { kind: 'golem', hp: 14, speed: 1.6, dmg: 25, radius: 1.8, arms, legs, torso, head };
  return g;
}

function makeShroom(pal = {}) {
  const g = new THREE.Group();
  const stemM = new THREE.MeshStandardMaterial({ color: pal.stem ?? '#f1e6cf', roughness: 0.8 });
  const stem = mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.1, 16), stemM); stem.position.y = 0.6; g.add(stem);
  const capM = new THREE.MeshStandardMaterial({ color: pal.cap ?? '#d9443a', roughness: 0.5, emissive: pal.capGlow ?? '#000000', emissiveIntensity: pal.capGlow ? 0.7 : 0 });
  const cap = new THREE.Group(); cap.position.y = 1.15; g.add(cap);
  const dome = mesh(new THREE.SphereGeometry(1.05, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), capM); dome.scale.y = 0.75; cap.add(dome);
  const under = mesh(new THREE.CylinderGeometry(1.05, 0.5, 0.18, 24), new THREE.MeshStandardMaterial({ color: '#e9d2b0', roughness: 0.9 })); under.position.y = -0.06; cap.add(under);
  const dotM = new THREE.MeshStandardMaterial({ color: pal.dot ?? '#ffffff', emissive: pal.dot ?? '#000000', emissiveIntensity: pal.dot ? 1.2 : 0 });
  for (let i = 0; i < 7; i++) { const a = i * 0.9; const b = 0.35 + (i % 3) * 0.3; const d = mesh(new THREE.SphereGeometry(0.14, 8, 6), dotM, false); d.scale.y = 0.4; d.position.set(Math.sin(b) * Math.cos(a) * 1.02, Math.cos(b) * 0.78, Math.sin(b) * Math.sin(a) * 1.02); cap.add(d); }
  for (const x of [-0.2, 0.2]) { const e = makeEye(0.09, '#1a1a1a', pal.eye ?? null); e.position.set(x, 0.75, 0.5); g.add(e); }
  const feet = [];
  for (const x of [-0.3, 0.3]) { const f = mesh(new THREE.SphereGeometry(0.22, 10, 8), stemM); f.scale.set(1, 0.6, 1.3); f.position.set(x, 0.12, 0.1); g.add(f); feet.push(f); }
  g.userData = { kind: 'shroom', radius: 1.0, cap, feet };
  return g;
}

function makeBeetle(pal = {}) {
  const g = new THREE.Group();
  const shellM = new THREE.MeshPhysicalMaterial({ color: pal.shell ?? '#1f6a6a', roughness: 0.25, metalness: 0.6, clearcoat: 1 });
  const darkM = new THREE.MeshStandardMaterial({ color: '#14181c', roughness: 0.5 });
  const body = new THREE.Group(); body.position.y = 0.75; g.add(body);
  const shell = mesh(new THREE.SphereGeometry(0.9, 24, 16), shellM); shell.scale.set(1, 0.72, 1.35); body.add(shell);
  const seam = mesh(new THREE.BoxGeometry(0.04, 0.5, 2.2), darkM, false); seam.position.y = 0.42; body.add(seam);
  const head = mesh(new THREE.SphereGeometry(0.5, 16, 12), darkM); head.scale.set(1.1, 0.8, 1); head.position.set(0, -0.1, 1.2); body.add(head);
  const horn = mesh(new THREE.ConeGeometry(0.16, 1.2, 8), new THREE.MeshStandardMaterial({ color: pal.horn ?? '#e9d9a0', roughness: 0.3, emissive: pal.hornGlow ?? '#000000', emissiveIntensity: pal.hornGlow ? 1 : 0 }));
  horn.position.set(0, 0.25, 1.75); horn.rotation.x = 1.0; body.add(horn);
  for (const x of [-0.25, 0.25]) { const e = makeEye(0.08, '#300', '#ff5a1a'); e.position.set(x, 0.05, 1.6); body.add(e); }
  const legs = [];
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.7, 0.55, 0.7 - i * 0.7); hip.rotation.z = sx * -0.9;
    const leg = legSegment(0.8, 0.07, 0.04, darkM); leg.rotation.z = sx * 2.2; hip.add(leg);
    g.add(hip); legs.push({ hip, phase: (i + (sx > 0 ? 0 : 1)) % 2 ? 0 : Math.PI, sx });
  }
  g.userData = { kind: 'beetle', radius: 1.1, legs, body };
  return g;
}

function makeWisp(pal = {}) {
  const g = new THREE.Group();
  const c = pal.color ?? '#b98cff';
  const coreM = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: c, emissiveIntensity: 2.4 });
  const core = mesh(new THREE.SphereGeometry(0.42, 18, 14), coreM, false); g.add(core);
  const halo = mesh(new THREE.SphereGeometry(0.75, 18, 14), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }), false); g.add(halo);
  const tail = mesh(new THREE.ConeGeometry(0.4, 1.1, 12), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }), false);
  tail.position.y = 0.7; g.add(tail);
  for (const x of [-0.15, 0.15]) { const e = mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#1a1026' }), false); e.scale.y = 1.5; e.position.set(x, 0.05, 0.38); g.add(e); }
  const orbit = [];
  for (let i = 0; i < 3; i++) { const o = mesh(new THREE.SphereGeometry(0.12, 8, 6), coreM, false); g.add(o); orbit.push(o); }
  let ring = null;
  if (pal.crown) { ring = mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 24), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb000', emissiveIntensity: 1.2 }), false); ring.rotation.x = Math.PI / 2; ring.position.y = 0.6; g.add(ring); }
  const light = new THREE.PointLight(c, 1.6, 7); g.add(light);
  g.userData = { kind: 'wisp', radius: 0.7, fly: true, orbit, tail, halo, crown: ring };
  return g;
}

const PALETTES = {
  'slime:toxic': { color: '#a8e04a', atten: '#3a6a10', core: '#e0a0ff', coreGlow: '#b04aff' },
  'slime:fire': { color: '#ff8a3a', atten: '#a02a00', core: '#fff07a', coreGlow: '#ffb000', emissive: '#ff4a00' },
  'slime:ice': { color: '#a8e6ff', atten: '#2a6aa8', core: '#ffffff', coreGlow: '#7fd8ff' },
  'slime:king': { crown: true, scale: 2.6 },
  'spider:ember': { key: 'E', base: '#7a3a2a', dark: '#2a0d08', leg: '#4a1f14', mark: '#ff7a2a', eye: '#ffb000' },
  'spider:ice': { key: 'I', base: '#a8cfe8', dark: '#3a5a7a', leg: '#6a8aa8', mark: '#dff6ff', eye: '#7fd8ff' },
  'spider:shadow': { key: 'S', base: '#3a2f4a', dark: '#0d0a14', leg: '#241c33', mark: '#c9a0ff', eye: '#c9a0ff' },
  'spider:queen': { key: 'I', base: '#a8cfe8', dark: '#3a5a7a', leg: '#6a8aa8', mark: '#dff6ff', eye: '#7fd8ff', scale: 2.1 },
  'spider:mini': { key: 'I', base: '#a8cfe8', dark: '#3a5a7a', leg: '#6a8aa8', mark: '#dff6ff', eye: '#7fd8ff', scale: 0.55 },
  'bat:fire': { key: 'F', base: '#8a3a2a', dark: '#2a0d08', eye: '#ffd000', wing: '#a8402a', wingGlow: '#ff4a00' },
  'bat:ice': { key: 'I', base: '#8aa8c4', dark: '#2a3a5a', eye: '#7fd8ff', wing: '#a8cfe8', wingGlow: '#2a6aa8' },
  'bat:shadow': { key: 'S', base: '#3a2f4a', dark: '#0d0a14', eye: '#c9a0ff', wing: '#2a2038', wingGlow: '#3a1a5a' },
  'shroom:glow': { cap: '#2fb5a3', capGlow: '#1fe0c8', dot: '#e0fff8', eye: '#bfffff' },
  'shroom:king': { cap: '#8f3aff', capGlow: '#b04aff', dot: '#ffe0ff', eye: '#ffd0ff', scale: 2.4 },
  'beetle:sand': { shell: '#c9984a' },
  'beetle:gold': { shell: '#e0b030', scale: 2.3 },
  'bat:wind': { key: 'W', base: '#7ab8a8', dark: '#2a4a44', eye: '#e0fff8', wing: '#a8e6d6', wingGlow: '#2a8a78' },
  'wisp:wind': { color: '#a8ffd8' },
  'wisp:boo': { color: '#eef2ff', crown: true, scale: 2.2 },
  'golem:sky': { key: 'K', rock: '#f0f4ff', rockDark: '#6a78b8', moss: '#ffe27a', mossDark: '#c89a2a', mossGlow: '#fff0a0', glowC: '#fffbe0', glow: '#ffd23f' },
  'golem:wind': { key: 'W', rock: '#b8ccd6', rockDark: '#4a5a66', moss: '#9af0d0', mossDark: '#2a8a78', mossGlow: '#5fffe0', glowC: '#e0fff8', glow: '#7fffe0' },
  'golem:magma': { key: 'M', rock: '#4a3a36', rockDark: '#141010', moss: '#ff8a3a', mossDark: '#a02a00', mossGlow: '#ff4a00', glowC: '#ffd27a', glow: '#ff5a1a' },
  'shroom:shadow': { cap: '#4a2f7a', capGlow: '#6a3aa0', dot: '#c9a0ff', stem: '#cfc4e0', eye: '#c9a0ff' },
  'wisp:ice': { color: '#7fd8ff' },
  'wisp:keeper': { color: '#ffd27a', crown: true, scale: 2.4 },
  // v5.16 새 던전 몬스터
  'beetle:leaf': { shell: '#4f9a3a' },
  'beetle:stag': { shell: '#5a2f1a', horn: '#ffe9a8', hornGlow: '#ff9a2a', scale: 2.3 },
  'spider:moss': { key: 'G', base: '#5a7a4a', dark: '#1a2a14', leg: '#3a4a2a', mark: '#b8ff7a', eye: '#d8ff9a' },
  'slime:sea': { color: '#4ac8e0', atten: '#0a5a8a', core: '#fff0a0', coreGlow: '#ffd23f' },
  'slime:captain': { color: '#3aa8d8', atten: '#0a3a7a', core: '#ffe27a', coreGlow: '#ffb000', crown: true, scale: 2.6 },
  'beetle:crab': { shell: '#e0603a', horn: '#fff0e0' },
  'wisp:ghost': { color: '#9ff0d0' },
  'slime:crystal': { color: '#b8a8ff', atten: '#3a2a9a', core: '#ffffff', coreGlow: '#8fd8ff', emissive: '#5a4aff' },
  'spider:crystal': { key: 'C', base: '#7a6ac8', dark: '#1e1a4a', leg: '#4a3f8a', mark: '#8fd8ff', eye: '#bfeaff' },
  'wisp:star': { color: '#fff3a8' },
  'golem:crystal': { key: 'C', rock: '#6a62a8', rockDark: '#221e4a', moss: '#8fd8ff', mossDark: '#3a6ac8', mossGlow: '#5fc8ff', glowC: '#e8f6ff', glow: '#8fd8ff' },
  'wisp:aurora': { color: '#8fffd8', crown: true, scale: 2.5 },
  'beetle:lava': { shell: '#3a2420', horn: '#ffb060', hornGlow: '#ff4a00' },
  'spider:lava': { key: 'L', base: '#5a2a20', dark: '#1a0806', leg: '#3a1810', mark: '#ff6a1a', eye: '#ffd000', scale: 2.2 },
};

// spec: 'slime' 또는 'slime:fire' 처럼 종류:변종
export function makeMonster(spec) {
  const kind = spec.split(':')[0];
  const pal = PALETTES[spec] ?? {};
  const make = { slime: makeSlime, spider: makeSpider, bat: makeBat, golem: makeGolem, shroom: makeShroom, beetle: makeBeetle, wisp: makeWisp }[kind] ?? makeSlime;
  const g = make(pal);
  const sc = pal.scale ?? 1;
  g.scale.setScalar(sc);
  g.userData.spec = spec; g.userData.kind = kind; g.userData.sc = sc;
  g.userData.radius *= sc;
  g.userData.barY = ({ bat: 0.9, golem: 5.2, wisp: 1.3, shroom: 2.4, beetle: 2.0 }[kind] ?? 2.2);
  skinMonster(g, pal); // Tripo로 만든 모델을 입힌다 (파일을 못 받으면 위에서 만든 모습 그대로)
  return g;
}

export function animateMonster(m, t, moving) {
  const u = m.userData;
  if (animateTripo(m, t, moving)) return; // 새 모델이 붙어 있으면 그쪽을 움직인다
  if (u.kind === 'slime') {
    // 말랑말랑 출렁이는 몸
    const pos = u.body.geometry.attributes.position;
    const hop = moving ? Math.abs(Math.sin(t * 5)) : 0.2 + Math.sin(t * 2) * 0.05;
    for (let i = 0; i < pos.count; i++) {
      const x = u.base[i * 3]; const y = u.base[i * 3 + 1]; const z = u.base[i * 3 + 2];
      const wob = 1 + Math.sin(t * 4 + x * 3 + z * 2) * 0.04 + Math.sin(t * 6 + y * 4) * 0.03;
      const flatY = y < -0.6 ? -0.6 + (y + 0.6) * 0.2 : y; // 바닥은 납작하게
      const spread = 1 + (1 - hop) * 0.15;
      pos.setXYZ(i, x * wob * spread, flatY * wob * (0.72 + hop * 0.15), z * wob * spread);
    }
    pos.needsUpdate = true;
    u.body.geometry.computeVertexNormals();
    m.position.y = moving ? hop * 0.45 : 0;
    u.insides.forEach((b, i) => { b.rotation.x = t * (0.5 + i * 0.2); b.position.y += Math.sin(t * 2 + i) * 0.002; });
    u.core.material.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.5;
  } else if (u.kind === 'spider') {
    const sp = moving ? 16 : 2;
    const amp = moving ? 1 : 0.08;
    u.legs.forEach((l) => {
      const ph = t * sp + l.phase;
      l.hip.rotation.x = Math.sin(ph) * 0.35 * amp;
      l.coxa.rotation.x = -0.9 + Math.max(0, Math.cos(ph)) * 0.35 * amp;
      l.femur.rotation.x = 2.1 - Math.max(0, Math.cos(ph)) * 0.25 * amp;
    });
    u.abdomen.scale.y = 0.85 + Math.sin(t * 3) * 0.025; // 숨쉬기
    m.position.y = moving ? Math.abs(Math.sin(t * 16)) * 0.05 : 0;
  } else if (u.kind === 'bat') {
    const f = Math.sin(t * 16);
    u.wings[0].rotation.z = -f * 0.9; u.wings[1].rotation.z = f * 0.9;
    u.wings[0].rotation.y = 0.2; u.wings[1].rotation.y = -0.2;
    m.position.y = 2.2 + Math.sin(t * 3) * 0.4 + f * 0.08;
    if (u.state === 'tele') m.position.y = 1.6;
    else if (u.state === 'dash') m.position.y = 1.0;
  } else if (u.kind === 'shroom') {
    const w = moving ? Math.sin(t * 7) : 0;
    m.rotation.z = w * 0.12;
    u.cap.rotation.z = Math.sin(t * 2.2) * 0.06 - w * 0.08;
    u.cap.scale.y = 1 + Math.sin(t * 3) * 0.04;
    u.feet[0].position.z = 0.1 + w * 0.2; u.feet[1].position.z = 0.1 - w * 0.2;
    m.position.y = moving ? Math.abs(w) * 0.08 : 0;
  } else if (u.kind === 'beetle') {
    const sp = moving ? (u.state === 'dash' ? 30 : 14) : 2; const amp = moving ? 1 : 0.1;
    u.legs.forEach((l) => { l.hip.rotation.y = Math.sin(t * sp + l.phase) * 0.5 * amp; });
    u.body.rotation.x = u.state === 'dash' ? 0.25 : u.state === 'tele' ? -0.2 : 0;
    m.position.y = 0;
  } else if (u.kind === 'wisp') {
    m.position.y = 1.7 * (u.sc ?? 1) + Math.sin(t * 2.4) * 0.3;
    u.orbit.forEach((o, i) => { const a = t * 2.6 + i * 2.1; o.position.set(Math.cos(a) * 0.85, Math.sin(a * 1.3) * 0.3, Math.sin(a) * 0.85); });
    u.tail.scale.y = 1 + Math.sin(t * 9) * 0.15;
    u.halo.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
  } else if (u.kind === 'golem') {
    const s = moving ? Math.sin(t * 3) : 0;
    u.legs[0].rotation.x = s * 0.4; u.legs[1].rotation.x = -s * 0.4;
    u.arms[0].rotation.x = -s * 0.3; u.arms[1].rotation.x = s * 0.3;
    if (u.state === 'tele' || u.state === 'roar') { u.arms[0].rotation.x = -2.6; u.arms[1].rotation.x = -2.6; }
    u.torso.rotation.y = s * 0.08;
    m.position.y = Math.abs(s) * 0.1;
    u.head.rotation.y = Math.sin(t * 0.7) * 0.3;
  }
}
