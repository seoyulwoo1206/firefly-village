// 둥글둥글한 3D 모델 공장: 아바타, 이웃 동물, 나무, 바위, 수정, 이름표.
import * as THREE from '../vendor/three.mjs';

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
function cuteEye(r) {
  const g = new THREE.Group();
  const ball = m(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#1b1410', roughness: 0.1, clearcoat: 1 }), false);
  ball.scale.z = 0.5; g.add(ball);
  const h1 = m(new THREE.SphereGeometry(r * 0.32, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), false);
  h1.position.set(r * 0.3, r * 0.35, r * 0.4); g.add(h1);
  const h2 = m(new THREE.SphereGeometry(r * 0.15, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), false);
  h2.position.set(-r * 0.25, -r * 0.3, r * 0.42); g.add(h2);
  return g;
}
function face(g, y, z, r, spread, cheek = '#ff9aa2') {
  for (const s of [-1, 1]) {
    const e = cuteEye(r); e.position.set(s * spread, y, z); g.add(e);
    const c = m(new THREE.SphereGeometry(r * 0.9, 12, 8), new THREE.MeshStandardMaterial({ color: cheek, transparent: true, opacity: 0.55, roughness: 1 }), false);
    c.scale.set(1, 0.55, 0.3); c.position.set(s * (spread + r * 1.2), y - r * 1.6, z - 0.02); g.add(c);
  }
}

// 플레이어/사람형: 큰 머리의 둥근 꼬마 모험가
export function makeHumanoid({ skin = '#ffd9b8', shirt = '#4f8fd6', pants = '#3b3f58', hair = '#4a2f1f', hat = '#d9a74a', scarf = '#e0574f' } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const torso = capsule(0.42, 0.45, shirt); torso.position.y = 1.25; body.add(torso);
  const belt = m(new THREE.TorusGeometry(0.42, 0.06, 8, 24), mat('#6b4426')); belt.rotation.x = Math.PI / 2; belt.position.y = 1.02; body.add(belt);
  const sc = m(new THREE.TorusGeometry(0.3, 0.1, 8, 20), mat(scarf)); sc.rotation.x = Math.PI / 2; sc.position.y = 1.72; body.add(sc);
  const tail = capsule(0.08, 0.35, scarf); tail.position.set(0.18, 1.5, -0.36); tail.rotation.x = 0.4; body.add(tail);
  const head = new THREE.Group(); head.position.y = 2.25; body.add(head);
  const skull = sphere(0.58, skin); head.add(skull);
  const hairCap = m(new THREE.SphereGeometry(0.61, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(hair)); hairCap.rotation.x = -0.25; head.add(hairCap);
  for (let i = 0; i < 4; i++) { const tuft = sphere(0.16, hair); tuft.position.set(-0.3 + i * 0.2, 0.32, 0.42); tuft.scale.set(1, 0.7, 0.6); head.add(tuft); }
  face(head, -0.02, 0.53, 0.085, 0.2);
  const mouth = m(new THREE.TorusGeometry(0.06, 0.015, 6, 12, Math.PI), mat('#7a3b2e')); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.2, 0.56); head.add(mouth);
  if (hat) {
    const brim = m(new THREE.CylinderGeometry(0.82, 0.82, 0.06, 28), mat(hat)); brim.position.y = 0.38; brim.rotation.x = -0.12; head.add(brim);
    const top = m(new THREE.CylinderGeometry(0.42, 0.5, 0.42, 24), mat(hat)); top.position.y = 0.6; top.rotation.x = -0.12; head.add(top);
    const band = m(new THREE.CylinderGeometry(0.505, 0.505, 0.1, 24), mat('#8a4b2e')); band.position.y = 0.45; band.rotation.x = -0.12; head.add(band);
  }
  const limb = (r, len, color, x, y, foot) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0);
    const l = capsule(r, len, color); l.position.y = -len / 2 - r * 0.4; pivot.add(l);
    if (foot) { const f = sphere(r * 1.25, foot); f.scale.set(1, 0.7, 1.4); f.position.set(0, -len - r * 0.9, 0.08); pivot.add(f); } else { const h = sphere(r * 1.15, skin); h.position.y = -len - r * 0.6; pivot.add(h); }
    body.add(pivot); return pivot;
  };
  const armL = limb(0.13, 0.42, shirt, -0.55, 1.6);
  const armR = limb(0.13, 0.42, shirt, 0.55, 1.6);
  const legL = limb(0.16, 0.38, pants, -0.2, 0.85, '#5a3a22');
  const legR = limb(0.16, 0.38, pants, 0.2, 0.85, '#5a3a22');
  // 오른손 도구 (도끼 겸 검)
  const tool = new THREE.Group();
  const handle = m(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 8), mat('#8b5a2b')); tool.add(handle);
  const blade = m(new THREE.BoxGeometry(0.06, 0.32, 0.42), new THREE.MeshStandardMaterial({ color: '#cfd6de', metalness: 0.8, roughness: 0.25 }));
  blade.position.set(0, 0.32, 0.15); tool.add(blade);
  tool.position.set(0, -0.75, 0.18); tool.rotation.x = Math.PI / 2;
  armR.add(tool);
  g.userData = { body, head, armL, armR, legL, legR, walk: 0, swing: 0, blade, tool };
  return g;
}

export function setToolLook(g, level) {
  const colors = ['#cfd6de', '#9fb4c8', '#ffd54a', '#9ff0ff'];
  const b = g.userData.blade;
  b.material.color.set(colors[Math.min(level, 3)]);
  b.material.emissive = new THREE.Color(level >= 3 ? '#2fb8ff' : '#000');
  b.material.emissiveIntensity = level >= 3 ? 1.2 : 0;
}

export function animateHumanoid(g, speed, dt, airborne = false) {
  const u = g.userData;
  u.walk += dt * Math.max(speed, 0) * 1.9;
  const s = speed > 0.1 ? Math.sin(u.walk) * 0.8 : 0;
  u.legL.rotation.x = airborne ? -0.5 : s; u.legR.rotation.x = airborne ? 0.3 : -s;
  u.armL.rotation.x = airborne ? -2.4 : -s * 0.8;
  u.armL.rotation.z = airborne ? -0.4 : 0;
  u.body.position.y = speed > 0.1 && !airborne ? Math.abs(Math.cos(u.walk)) * 0.08 : Math.sin(performance.now() / 600) * 0.02;
  u.head.rotation.z = speed > 0.1 ? Math.sin(u.walk) * 0.05 : 0;
  if (u.swing > 0) {
    u.swing = Math.max(0, u.swing - dt * 4);
    const t = 1 - u.swing;
    u.armR.rotation.x = t < 0.3 ? -2.8 * (t / 0.3) : -2.8 + (t - 0.3) / 0.7 * 3.4;
  } else {
    u.armR.rotation.x = airborne ? -2.4 : s * 0.8;
  }
  u.armR.rotation.z = airborne ? 0.4 : 0;
}

// 이웃 동물들 (둥근 몸)
export function makeAnimal(kind) {
  const g = new THREE.Group();
  const P = {
    hedgehog: { body: '#b48a62', belly: '#f3dfc1', cloth: '#e88fa5' },
    otter: { body: '#8a5d3b', belly: '#d9b48c', cloth: '#5c88b8' },
    fairy: { body: '#dff9f1', belly: '#ffffff', cloth: '#c59bff' },
    raccoon: { body: '#8d9097', belly: '#ece7de', cloth: '#d9a74a' },
  }[kind];
  const body = sphere(0.62, P.body); body.scale.set(1, 1.1, 0.95); body.position.y = 0.8; g.add(body);
  const belly = sphere(0.45, P.belly); belly.scale.set(1, 1.1, 0.6); belly.position.set(0, 0.72, 0.32); g.add(belly);
  const apron = m(new THREE.CylinderGeometry(0.55, 0.66, 0.5, 24, 1, true), new THREE.MeshStandardMaterial({ color: P.cloth, side: THREE.DoubleSide, roughness: 0.9 }));
  apron.position.y = 0.55; g.add(apron);
  const head = new THREE.Group(); head.position.y = 1.75; g.add(head);
  const skull = sphere(0.55, P.body); head.add(skull);
  const muzzle = sphere(0.25, P.belly); muzzle.scale.set(1.2, 0.85, 0.9); muzzle.position.set(0, -0.12, 0.45); head.add(muzzle);
  const nose = sphere(0.08, '#2a1d17', { roughness: 0.2 }); nose.position.set(0, -0.04, 0.68); head.add(nose);
  face(head, 0.08, 0.48, 0.075, 0.2);
  for (const s of [-1, 1]) {
    const foot = sphere(0.18, P.body); foot.scale.set(1, 0.6, 1.3); foot.position.set(s * 0.25, 0.1, 0.1); g.add(foot);
    const arm = capsule(0.1, 0.3, P.body); arm.position.set(s * 0.6, 0.95, 0.1); arm.rotation.z = s * 0.5; g.add(arm);
  }
  if (kind === 'hedgehog') {
    const spines = new THREE.Group();
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2; const b = Math.random() * Math.PI * 0.55 + 0.2;
      const sp = m(new THREE.ConeGeometry(0.07, 0.38, 6), mat('#5a3d26'));
      const dir = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.cos(b), -Math.abs(Math.sin(b) * Math.sin(a)) - 0.2).normalize();
      sp.position.copy(dir.clone().multiplyScalar(0.55)).add(new THREE.Vector3(0, 1.6, -0.05));
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      spines.add(sp);
    }
    g.add(spines);
    const glasses = m(new THREE.TorusGeometry(0.1, 0.018, 6, 16), mat('#c9a227', { metalness: 0.8, roughness: 0.3 }));
    for (const s of [-1, 1]) { const gl = glasses.clone(); gl.position.set(s * 0.2, 0.08, 0.53); head.add(gl); }
  } else if (kind === 'otter') {
    for (const s of [-1, 1]) { const ear = sphere(0.11, P.body); ear.position.set(s * 0.38, 0.35, 0); head.add(ear); }
    const tail = capsule(0.13, 0.7, P.body); tail.position.set(0, 0.35, -0.65); tail.rotation.x = 1.2; g.add(tail);
    const hammer = new THREE.Group();
    const hh = m(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), mat('#7b5234')); hammer.add(hh);
    const hd = box(0.25, 0.12, 0.12, '#888', { metalness: 0.7 }); hd.position.y = 0.3; hammer.add(hd);
    hammer.position.set(0.75, 0.75, 0.25); hammer.rotation.z = -0.4; g.add(hammer);
  } else if (kind === 'fairy') {
    for (const s of [-1, 1]) {
      for (const [sy, sc] of [[0.2, 1], [-0.3, 0.7]]) {
        const wing = m(new THREE.CircleGeometry(0.55 * sc, 24), new THREE.MeshPhysicalMaterial({ color: '#e8fbff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, emissive: '#8ff', emissiveIntensity: 0.6, iridescence: 1 }), false);
        wing.scale.set(1, 1.5, 1); wing.position.set(s * 0.55, 1.2 + sy, -0.45); wing.rotation.y = s * 0.7; wing.rotation.z = s * 0.4;
        g.add(wing);
      }
    }
    const antenna = sphere(0.08, '#fff38a', { emissive: '#ffe066', emissiveIntensity: 2 }); antenna.position.set(0, 0.75, 0); head.add(antenna);
    const glow = new THREE.PointLight('#9ff', 1.5, 7); glow.position.y = 2.6; g.add(glow);
    g.userData.float = true;
  } else if (kind === 'raccoon') {
    const mask = sphere(0.36, '#2d2d33'); mask.scale.set(1.5, 0.45, 0.6); mask.position.set(0, 0.08, 0.3); head.add(mask);
    for (const s of [-1, 1]) { const ear = m(new THREE.ConeGeometry(0.15, 0.3, 12), mat(P.body)); ear.position.set(s * 0.32, 0.5, 0); head.add(ear); }
    const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.55); tail.rotation.x = -1.0;
    for (let i = 0; i < 5; i++) { const r = sphere(0.2 - i * 0.015, i % 2 ? '#2d2d33' : '#8d9097'); r.position.y = i * 0.2; tail.add(r); }
    g.add(tail);
  }
  g.userData.head = head;
  return g;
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
export function makeLabel(text, color = '#ffffff', bg = 'rgba(0,0,0,0.45)') {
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
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(3.2, 0.8, 1);
  s.renderOrder = 10;
  return s;
}
