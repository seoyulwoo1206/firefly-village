// 블록형 3D 모델 공장: 아바타, 이웃 동물, 몬스터, 나무, 바위 등.
import * as THREE from '../vendor/three.mjs';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts }));
  }
  return matCache.get(key);
}

export function box(w, h, d, color, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function part(geo, color, opts) {
  const m = new THREE.Mesh(geo, mat(color, opts));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// 사람형 블록 캐릭터. limbs를 흔들어 걷는 애니메이션을 한다.
export function makeHumanoid({ skin = '#f2c9a0', shirt = '#4f8fd6', pants = '#3b3f58', hair = '#4a2f1f', hat = null } = {}) {
  const g = new THREE.Group();
  const torso = box(0.9, 1.0, 0.5, shirt); torso.position.y = 1.55; g.add(torso);
  const head = box(0.7, 0.7, 0.7, skin); head.position.y = 2.45; g.add(head);
  const hairTop = box(0.74, 0.22, 0.74, hair); hairTop.position.y = 2.75; g.add(hairTop);
  const hairBack = box(0.74, 0.5, 0.12, hair); hairBack.position.set(0, 2.5, -0.33); g.add(hairBack);
  // 눈
  for (const x of [-0.16, 0.16]) {
    const eye = box(0.1, 0.12, 0.02, '#222'); eye.position.set(x, 2.48, 0.36); eye.castShadow = false; g.add(eye);
  }
  const mkLimb = (w, h, color, x, y) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0);
    const l = box(w, h, w, color); l.position.y = -h / 2; pivot.add(l);
    g.add(pivot); return pivot;
  };
  const armL = mkLimb(0.3, 0.95, shirt, -0.62, 2.0);
  const armR = mkLimb(0.3, 0.95, shirt, 0.62, 2.0);
  const legL = mkLimb(0.38, 1.05, pants, -0.22, 1.05);
  const legR = mkLimb(0.38, 1.05, pants, 0.22, 1.05);
  // 손
  for (const a of [armL, armR]) { const h = box(0.28, 0.2, 0.28, skin); h.position.y = -1.0; a.add(h); }
  if (hat) {
    const brim = box(0.95, 0.08, 0.95, hat); brim.position.y = 2.88; g.add(brim);
    const top = box(0.6, 0.35, 0.6, hat); top.position.y = 3.08; g.add(top);
  }
  // 오른손 도구 (공격·채집 때 보임)
  const tool = new THREE.Group();
  const handle = box(0.1, 0.9, 0.1, '#8b5a2b'); handle.position.y = -0.2; tool.add(handle);
  const blade = box(0.08, 0.3, 0.45, '#c9d1d9', { metalness: 0.6, roughness: 0.3 }); blade.position.set(0, 0.15, 0.15); tool.add(blade);
  tool.position.set(0, -1.05, 0.2); tool.rotation.x = Math.PI / 2;
  armR.add(tool);

  g.userData = { armL, armR, legL, legR, walk: 0, swing: 0 };
  return g;
}

export function animateHumanoid(g, speed, dt) {
  const u = g.userData;
  u.walk += dt * speed * 2.2;
  const s = speed > 0.1 ? Math.sin(u.walk) * 0.7 : 0;
  u.legL.rotation.x = s; u.legR.rotation.x = -s;
  u.armL.rotation.x = -s * 0.8;
  if (u.swing > 0) {
    u.swing = Math.max(0, u.swing - dt * 4);
    u.armR.rotation.x = -Math.sin(u.swing * Math.PI) * 2.2;
  } else {
    u.armR.rotation.x = s * 0.8;
  }
}

// 이웃 동물들 (블록형). kind별로 귀·꼬리 모양을 바꾼다.
export function makeAnimal(kind) {
  const g = new THREE.Group();
  const P = {
    hedgehog: { body: '#a07850', face: '#f0d9b5', apron: '#e88fa5' },
    otter: { body: '#7a5236', face: '#c9a27c', apron: '#5c88b8' },
    fairy: { body: '#b9f2e2', face: '#fff2f8', apron: '#c59bff' },
    raccoon: { body: '#8a8d93', face: '#e6e1d8', apron: '#d9a74a' },
  }[kind];
  const body = box(1.0, 1.1, 0.8, P.body); body.position.y = 0.85; g.add(body);
  const apron = box(0.8, 0.7, 0.05, P.apron); apron.position.set(0, 0.8, 0.42); g.add(apron);
  const head = box(0.95, 0.85, 0.85, P.body); head.position.y = 1.85; g.add(head);
  const snout = box(0.45, 0.35, 0.3, P.face); snout.position.set(0, 1.72, 0.52); g.add(snout);
  const nose = box(0.14, 0.12, 0.06, '#2a1d17'); nose.position.set(0, 1.82, 0.69); g.add(nose);
  for (const x of [-0.22, 0.22]) {
    const eye = box(0.11, 0.13, 0.03, '#1b1b1b'); eye.position.set(x, 2.0, 0.44); g.add(eye);
    const foot = box(0.3, 0.3, 0.4, P.body); foot.position.set(x, 0.15, 0.05); g.add(foot);
  }
  if (kind === 'hedgehog') {
    for (let i = 0; i < 14; i++) {
      const spike = part(new THREE.ConeGeometry(0.12, 0.5, 4), '#5a3d26');
      const a = (i / 14) * Math.PI - Math.PI / 2;
      spike.position.set(Math.sin(a) * 0.45, 1.9 + Math.cos(a) * 0.4, -0.35);
      spike.rotation.x = -1.2; spike.rotation.z = -a * 0.6;
      g.add(spike);
    }
  } else if (kind === 'otter') {
    for (const x of [-0.35, 0.35]) { const ear = box(0.2, 0.15, 0.15, P.body); ear.position.set(x, 2.32, 0); g.add(ear); }
    const tail = box(0.3, 0.2, 0.9, P.body); tail.position.set(0, 0.4, -0.75); g.add(tail);
  } else if (kind === 'fairy') {
    for (const x of [-1, 1]) {
      const wing = part(new THREE.PlaneGeometry(0.9, 1.2), '#e8fbff', { transparent: true, opacity: 0.55, side: THREE.DoubleSide, emissive: '#8ff', emissiveIntensity: 0.3 });
      wing.position.set(x * 0.55, 1.5, -0.45); wing.rotation.y = x * 0.6;
      g.add(wing);
    }
    const glow = new THREE.PointLight('#9ff', 1.2, 6); glow.position.y = 2.6; g.add(glow);
    g.userData.float = true;
  } else if (kind === 'raccoon') {
    const mask = box(0.97, 0.22, 0.05, '#2d2d33'); mask.position.set(0, 2.0, 0.43); g.add(mask);
    for (const x of [-0.32, 0.32]) { const ear = part(new THREE.ConeGeometry(0.16, 0.3, 4), P.body); ear.position.set(x, 2.42, 0); g.add(ear); }
    const tail = box(0.28, 0.28, 1.0, '#6c6f75'); tail.position.set(0, 0.5, -0.8); g.add(tail);
    for (let i = 0; i < 3; i++) { const r = box(0.3, 0.3, 0.1, '#2d2d33'); r.position.set(0, 0.5, -0.5 - i * 0.3); g.add(r); }
  }
  return g;
}

// 몬스터들. 조금 더 실감 나도록 반투명·광택 재질과 다리 애니메이션을 준다.
export function makeMonster(kind) {
  const g = new THREE.Group();
  if (kind === 'slime') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 24, 16),
      new THREE.MeshPhysicalMaterial({ color: '#5fd38a', roughness: 0.15, transmission: 0.35, thickness: 1, clearcoat: 1, transparent: true, opacity: 0.88 }),
    );
    body.scale.y = 0.75; body.position.y = 0.68; body.castShadow = true; g.add(body);
    const core = part(new THREE.SphereGeometry(0.3, 12, 8), '#2f7d4c'); core.position.y = 0.6; g.add(core);
    for (const x of [-0.28, 0.28]) {
      const eye = part(new THREE.SphereGeometry(0.12, 10, 8), '#111'); eye.position.set(x, 0.95, 0.72); g.add(eye);
    }
    g.userData = { kind, hp: 3, speed: 2.2, dmg: 8, radius: 0.9, body };
  } else if (kind === 'spider') {
    const abdomen = part(new THREE.SphereGeometry(0.75, 18, 12), '#4a4038', { roughness: 0.55 });
    abdomen.scale.set(1, 0.8, 1.25); abdomen.position.set(0, 0.95, -0.6); g.add(abdomen);
    const thorax = part(new THREE.SphereGeometry(0.45, 14, 10), '#5a4e44', { roughness: 0.6 });
    thorax.position.set(0, 0.85, 0.35); g.add(thorax);
    for (let i = 0; i < 4; i++) {
      const eye = part(new THREE.SphereGeometry(0.07, 8, 6), '#ff3b2f', { emissive: '#ff2200', emissiveIntensity: 1.2 });
      eye.position.set((i - 1.5) * 0.13, 1.0, 0.75); g.add(eye);
    }
    const legs = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.35, 0.85, 0.5 - i * 0.3);
        const upper = part(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 6), '#3a312b');
        upper.rotation.z = side * -1.0; upper.position.set(side * 0.42, 0.25, 0); pivot.add(upper);
        const lower = part(new THREE.CylinderGeometry(0.03, 0.06, 1.2, 6), '#2e2722');
        lower.rotation.z = side * 0.35; lower.position.set(side * 1.0, -0.3, 0); pivot.add(lower);
        pivot.rotation.y = side * (i - 1.5) * 0.25;
        g.add(pivot); legs.push(pivot);
      }
    }
    g.userData = { kind, hp: 5, speed: 3.2, dmg: 14, radius: 1.2, legs };
  } else if (kind === 'bat') {
    const body = part(new THREE.SphereGeometry(0.35, 12, 10), '#3b2c3d'); g.add(body);
    const wings = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.x = side * 0.25;
      const w = part(new THREE.ConeGeometry(0.5, 1.3, 3), '#2a1f2c', { side: THREE.DoubleSide });
      w.rotation.z = side * Math.PI / 2; w.scale.z = 0.12; w.position.x = side * 0.6; pivot.add(w);
      g.add(pivot); wings.push(pivot);
    }
    for (const x of [-0.12, 0.12]) {
      const eye = part(new THREE.SphereGeometry(0.06, 6, 6), '#ffd23f', { emissive: '#ffb000', emissiveIntensity: 1 });
      eye.position.set(x, 0.08, 0.32); g.add(eye);
    }
    g.userData = { kind, hp: 2, speed: 4, dmg: 5, radius: 0.7, wings, fly: true };
  }
  g.userData.maxHp = g.userData.hp;
  return g;
}

export function animateMonster(m, t, moving) {
  const u = m.userData;
  if (u.kind === 'slime') {
    const b = Math.abs(Math.sin(t * 5));
    u.body.scale.set(1 + (1 - b) * 0.15, 0.75 + b * 0.15, 1 + (1 - b) * 0.15);
    m.position.y = moving ? b * 0.4 : 0;
  } else if (u.kind === 'spider') {
    u.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t * 14 + i * 1.3) * 0.35 : 0; });
  } else if (u.kind === 'bat') {
    u.wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 18) * 0.7 * (i ? 1 : -1); });
    m.position.y = 2.2 + Math.sin(t * 3) * 0.4;
  }
}

export function makeTree(rng = Math.random) {
  const g = new THREE.Group();
  const h = 2 + rng() * 1.5;
  const trunk = part(new THREE.CylinderGeometry(0.28, 0.38, h, 7), '#7b5234'); trunk.position.y = h / 2; g.add(trunk);
  const greens = ['#4f9a4a', '#5aad55', '#3f8a46', '#6bb85f'];
  for (let i = 0; i < 3; i++) {
    const leaf = part(new THREE.IcosahedronGeometry(1.4 - i * 0.3, 0), greens[(i + Math.floor(rng() * 4)) % 4], { flatShading: true });
    leaf.position.y = h + 0.5 + i * 0.9; leaf.rotation.y = rng() * 3;
    g.add(leaf);
  }
  return g;
}

export function makeRock(rng = Math.random, color = '#9a9a9a') {
  const r = part(new THREE.DodecahedronGeometry(0.8 + rng() * 0.5, 0), color, { flatShading: true });
  r.scale.y = 0.7; r.position.y = 0.4; r.rotation.y = rng() * 3;
  const g = new THREE.Group(); g.add(r);
  return g;
}

export function makeCrystal() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const c = part(new THREE.OctahedronGeometry(0.35 + Math.random() * 0.25, 0), '#8fd8ff', { emissive: '#3fa9ff', emissiveIntensity: 0.9, roughness: 0.2 });
    c.scale.y = 2.2; c.position.set((Math.random() - 0.5) * 0.8, 0.6, (Math.random() - 0.5) * 0.8);
    c.rotation.z = (Math.random() - 0.5) * 0.5;
    g.add(c);
  }
  const light = new THREE.PointLight('#5bc0ff', 2, 7); light.position.y = 1.2; g.add(light);
  return g;
}

// 이름표 (머리 위에 뜨는 글씨)
export function makeLabel(text, color = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 54px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const w = Math.min(500, ctx.measureText(text).width + 40);
  ctx.beginPath(); ctx.roundRect(256 - w / 2, 24, w, 80, 40); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(3.2, 0.8, 1);
  s.renderOrder = 10;
  return s;
}
