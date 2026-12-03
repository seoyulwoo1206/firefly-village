// 섬 지형, 하늘, 구름, 풀, 물, 바다
import * as THREE from '../vendor/three.mjs';
import { noise3 } from './monsters.js';

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function fbm2(x, z) { let s = 0; let a = 0.5; let f = 1; for (let i = 0; i < 4; i++) { s += a * noise3(x * f, 0.5, z * f); a *= 0.5; f *= 2; } return s; }
export function distSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax; const vz = bz - az; const L2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2));
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}

export const WORLD_R = 124;
export const SEA_Y = -0.75;
export const POND = { x: 16, z: 47, r: 8.5 };
export const PLAZA_R = 11;
export const CURB = 0.14;
export const CITY = { x1: -51, x2: 51, z1: -29, z2: 29 };
// 인도 블록 (도로 사이의 땅)
export const BLOCKS = [
  { id: 'NA', x1: -45.5, x2: -26.5, z1: -23.5, z2: -3.5 },
  { id: 'NB', x1: -21.5, x2: 21.5, z1: -23.5, z2: -3.5 },
  { id: 'ND', x1: 26.5, x2: 45.5, z1: -23.5, z2: -3.5 },
  { id: 'SA', x1: -45.5, x2: -26.5, z1: 3.5, z2: 23.5 },
  { id: 'SB', x1: -21.5, x2: -3.5, z1: 3.5, z2: 23.5 },
  { id: 'SC', x1: 3.5, x2: 21.5, z1: 3.5, z2: 23.5 },
  { id: 'SD', x1: 26.5, x2: 45.5, z1: 3.5, z2: 23.5, lawn: true },
];
// 내 집터: 여기와 도시 바깥에만 건물을 지을 수 있다
export const LOT = { x1: 27.5, x2: 44.5, z1: 4.5, z2: 22.5 };
export const PIER = { x1: 17.6, x2: 22.4, z1: 107, z2: 133, y: 0.5 };
// 던전 입구 (rot: 입구가 열린 방향)
export const GATES = {
  moss: { x: 0, z: -68, rot: 0 },
  sewer: { x: 39.5, z: 54, rot: -Math.PI / 2 },
  ember: { x: 86, z: -4, rot: -Math.PI / 2 },
  frost: { x: -56, z: -72, rot: 0.1 },
  light: { x: -34, z: 98, rot: 2.25 },
};
// 흙길 (도시 밖으로 나가는 길)
export const TRAILS = [
  [[0, -26], [0, -46], [0, -63]],
  [[-48, -26], [-54, -46], [-55.5, -66]],
  [[48, 0], [66, -2], [81, -4]],
  [[0, 26], [0, 37]],
  [[0, 57], [0, 64], [-12, 80], [-29, 93]],
  [[0, 64], [14, 84], [20, 98]],
  [[24.5, 50], [36, 54]],
  [[-48, 0], [-70, 2], [-92, -4]],
  [[-48, 26], [-60, 40]],
];
const PARK_RING = POND.r + 4.5;
export function trailDist(x, z) {
  let d = Math.abs(Math.hypot(x - POND.x, z - POND.z) - PARK_RING);
  // 공원 입구 ~ 연못 둘레길
  d = Math.min(d, distSeg(x, z, 0, 37, 4, 42));
  d = Math.min(d, distSeg(x, z, 0, 37, 0, 57));
  for (const t of TRAILS) for (let i = 0; i < t.length - 1; i++) d = Math.min(d, distSeg(x, z, t[i][0], t[i][1], t[i + 1][0], t[i + 1][1]));
  return d;
}
export const inRect = (x, z, r, pad = 0) => x > r.x1 - pad && x < r.x2 + pad && z > r.z1 - pad && z < r.z2 + pad;
export const inCity = (x, z, pad = 0) => inRect(x, z, CITY, pad);
export const inPark = (x, z) => x > -30 && x < 50 && z > 29 && z < 64;
export const inFarm = (x, z) => x > -78 && x < -54 && z > 38 && z < 58;

function rawHeight(x, z) {
  const r = Math.hypot(x, z);
  const dx = Math.max(0, Math.abs(x) - 54); const dz = z < -32 ? -32 - z : z > 64 ? z - 64 : 0;
  const out = smooth(2, 26, Math.hypot(dx, dz));
  let h = Math.max(0, fbm2(x * 0.03 + 10, z * 0.03) - 0.36) * 15 * out;
  h += fbm2(x * 0.012 + 40, z * 0.012 + 7) * 2.4 * out;
  // 북쪽 산맥 (동굴들이 있는 곳)
  h += 27 * smooth(40, 6, distSeg(x, z, -85, -102, 75, -102));
  // 동쪽 광산 언덕
  h += 14 * smooth(22, 4, Math.hypot(x - 101, z + 4));
  // 농장은 평평하게
  if (inFarm(x, z)) h *= 0.15;
  // 길은 평평하게
  h *= smooth(2.2, 7.5, trailDist(x, z));
  // 수로 입구가 있는 공원 언덕, 등대 바위
  h += 4.5 * smooth(8.5, 2.5, Math.hypot(x - 46.5, z - 54));
  h += 2.2 * smooth(13, 6, Math.hypot(x - GATES.light.x, z - GATES.light.z));
  // 연못
  const dp = Math.hypot(x - POND.x, z - POND.z);
  if (dp < POND.r) h = -0.7 * smooth(POND.r, POND.r - 2.5, dp);
  // 바닷가: 낮아지다가 물속으로
  const cr = r + (fbm2(x * 0.02 + 3, z * 0.02 + 9) - 0.5) * 12;
  h *= 1 - smooth(WORLD_R - 36, WORLD_R - 12, cr) * 0.9;
  const coast = smooth(WORLD_R - 12, WORLD_R + 5, cr);
  h = h * (1 - coast) - 3.2 * coast + smooth(WORLD_R - 20, WORLD_R - 12, cr) * 0.25 * (1 - coast);
  return h;
}
const inPlaza = (x, z) => x * x + z * z < PLAZA_R * PLAZA_R;
// 걸어 다니는 높이: 인도 턱과 부두 포함
export function heightAt(x, z) {
  if (inRect(x, z, PIER)) return PIER.y;
  if (inRect(x, z, CITY)) {
    if (inPlaza(x, z)) return CURB;
    for (const b of BLOCKS) if (inRect(x, z, b)) return CURB;
    return 0;
  }
  return rawHeight(x, z);
}
// 바닷가 모래인지 (나무·풀 배치용)
export function isBeach(x, z) {
  const r = Math.hypot(x, z);
  return r > WORLD_R - 22 && rawHeight(x, z) < 1.3;
}

export function createTerrain(parent) {
  const SIZE = 310; const SEG = 210;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grassA = new THREE.Color('#63b54a'); const grassB = new THREE.Color('#4a9a3c'); const sand = new THREE.Color('#ecd9a0');
  const rock = new THREE.Color('#8a857c'); const hill = new THREE.Color('#7cc25a'); const snow = new THREE.Color('#f4f8ff');
  const dirt = new THREE.Color('#c9a56a'); const pave = new THREE.Color('#b9b3a6'); const park = new THREE.Color('#6cc552');
  const forest = new THREE.Color('#3f8a3a'); const soil = new THREE.Color('#8a5f3a'); const seabed = new THREE.Color('#c9c08a');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); const z = pos.getZ(i);
    const h = rawHeight(x, z);
    pos.setY(i, inCity(x, z) ? -0.02 : h);
    const n = noise3(x * 0.15, 0, z * 0.15);
    c.copy(grassA).lerp(grassB, n);
    if (x < -56 && Math.abs(z) < 50) c.lerp(forest, 0.55 * smooth(-56, -68, x));
    if (inPark(x, z)) c.lerp(park, 0.7);
    if (h > 3) c.lerp(hill, Math.min(1, (h - 3) / 6) * 0.6);
    if (h > 9) c.lerp(rock, Math.min(1, (h - 9) / 5));
    if (h > 19) c.lerp(snow, Math.min(1, (h - 19) / 3));
    if (Math.hypot(x - 101, z + 4) < 24) c.lerp(rock, 0.6 * smooth(24, 12, Math.hypot(x - 101, z + 4)));
    if (inFarm(x, z)) c.lerp(soil, 0.25);
    const td = trailDist(x, z);
    if (td < 3 && !inCity(x, z)) c.lerp(dirt, smooth(3, 1.4, td));
    const r = Math.hypot(x, z);
    if (r > WORLD_R - 24 && h < 1.6) c.lerp(sand, smooth(1.6, 0.7, h));
    if (h < SEA_Y) c.lerp(seabed, 0.6);
    const dp = Math.hypot(x - POND.x, z - POND.z);
    if (dp < POND.r + 1.6) c.copy(sand);
    if (inCity(x, z, 1.5)) c.copy(pave);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true;
  ground.userData.ground = true;
  parent.add(ground);
  return ground;
}

// 흔들리는 풀 (인스턴싱 + 셰이더 바람)
export function createGrass(parent, isFree, count = 7000) {
  const blade = new THREE.ConeGeometry(0.07, 0.55, 3);
  blade.translate(0, 0.27, 0);
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const uniforms = { uTime: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float sway = sin(uTime * 1.8 + wp.x * 0.35 + wp.z * 0.27) * 0.18 + sin(uTime * 3.1 + wp.x) * 0.05;
      transformed.x += sway * position.y * 1.6;
      transformed.z += sway * position.y * 0.6;`,
    );
  };
  const mesh = new THREE.InstancedMesh(blade, material, count);
  const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s = new THREE.Vector3(); const p = new THREE.Vector3();
  const col = new THREE.Color();
  let n = 0;
  for (let tries = 0; n < count && tries < count * 5; tries++) {
    let x; let z;
    if (tries % 2) { // 절반은 사람이 많이 다니는 도시 둘레와 공원에
      x = (Math.random() - 0.5) * 150; z = -50 + Math.random() * 125;
    } else {
      const a = Math.random() * Math.PI * 2; const d = Math.sqrt(Math.random()) * (WORLD_R - 14);
      x = Math.cos(a) * d; z = Math.sin(a) * d;
    }
    if (!isFree(x, z)) continue;
    const h = heightAt(x, z);
    if (h > 9 || h < 0.05) continue;
    p.set(x, h, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI);
    const k = 0.6 + Math.random() * 0.9;
    s.set(k, k * (0.8 + Math.random() * 0.6), k);
    m4.compose(p, q, s);
    mesh.setMatrixAt(n, m4);
    col.setHSL(0.27 + Math.random() * 0.06, 0.6, 0.3 + Math.random() * 0.14);
    mesh.setColorAt(n, col);
    n++;
  }
  mesh.count = n;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return { mesh, update: (t) => { uniforms.uTime.value = t; } };
}

export function createWater(parent) {
  const geo = new THREE.CircleGeometry(POND.r + 0.3, 48, 0, Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  const base = geo.attributes.position.array.slice();
  const water = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
    color: '#2f9fe0', roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.84,
  }));
  water.position.set(POND.x, -0.12, POND.z);
  parent.add(water);
  // 연잎과 꽃
  for (let i = 0; i < 9; i++) {
    const lily = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16, 0.3, Math.PI * 1.8), new THREE.MeshStandardMaterial({ color: '#2f8b3d', side: THREE.DoubleSide }));
    const a = Math.random() * Math.PI * 2; const d = 1 + Math.random() * (POND.r - 2.5);
    lily.rotation.x = -Math.PI / 2; lily.position.set(POND.x + Math.cos(a) * d, -0.06, POND.z + Math.sin(a) * d);
    parent.add(lily);
    if (i % 3 === 0) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff9ac4' }));
      f.position.copy(lily.position).add(new THREE.Vector3(0, 0.1, 0)); parent.add(f);
    }
  }
  // 바다
  const seaGeo = new THREE.RingGeometry(WORLD_R - 30, 420, 72, 1);
  seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshPhysicalMaterial({ color: '#1f8fd6', roughness: 0.12, metalness: 0.15, clearcoat: 1, transparent: true, opacity: 0.86 }));
  sea.position.y = SEA_Y;
  parent.add(sea);
  // 파도 거품 띠
  const foamGeo = new THREE.RingGeometry(WORLD_R - 9.5, WORLD_R - 7, 96, 1);
  foamGeo.rotateX(-Math.PI / 2);
  const foam = new THREE.Mesh(foamGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
  foam.position.y = SEA_Y + 0.03;
  parent.add(foam);
  return {
    update(t) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3]; const z = base[i * 3 + 2];
        p.setY(i, Math.sin(t * 1.5 + x * 0.9) * 0.04 + Math.cos(t * 1.2 + z * 1.1) * 0.04);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
      sea.position.y = SEA_Y + Math.sin(t * 0.7) * 0.06;
      const k = 1 + Math.sin(t * 0.9) * 0.012;
      foam.scale.set(k, 1, k);
      foam.material.opacity = 0.25 + Math.sin(t * 0.9) * 0.12;
    },
  };
}

// 그라데이션 하늘 + 해 + 별 + 구름
export function createSky(scene) {
  const uniforms = { top: { value: new THREE.Color('#5fb4ee') }, bottom: { value: new THREE.Color('#d9f0ff') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 16), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6 + 0.15, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.8)), 1.0); }',
  }));
  sky.renderOrder = -10;
  scene.add(sky);

  const sunTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,0.9)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true }));
  sunSprite.scale.set(60, 60, 1);
  scene.add(sunSprite);

  const starGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) + 0.05; v.normalize().multiplyScalar(480);
    sp.set([v.x, v.y, v.z], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#fff', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(stars);

  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.95, fog: false });
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + Math.random() * 4, 2), cloudMat);
      s.position.set(j * 4.5 - 9, Math.random() * 2, Math.random() * 4);
      s.scale.y = 0.6;
      c.add(s);
    }
    const a = Math.random() * Math.PI * 2; const d = 80 + Math.random() * 190;
    c.position.set(Math.cos(a) * d, 70 + Math.random() * 30, Math.sin(a) * d);
    c.userData.speed = 0.6 + Math.random();
    clouds.add(c);
  }
  scene.add(clouds);

  const tmpC = new THREE.Color();
  return {
    sky, stars, clouds,
    set visible(v) { sky.visible = v; sunSprite.visible = v; stars.visible = v; clouds.visible = v; },
    update(dt, clock, night, playerPos, horizon) {
      // clock: 0~1 하루. 해는 동쪽에서 떠서 서쪽으로
      const ang = (clock - 0.02) * Math.PI * 1.35;
      const sunDir = new THREE.Vector3(Math.cos(ang), Math.sin(ang) * 0.9 + 0.1, -0.35).normalize();
      sunSprite.position.copy(playerPos).addScaledVector(sunDir, 420);
      sunSprite.material.opacity = 1 - night;
      sky.position.copy(playerPos); stars.position.copy(playerPos);
      uniforms.bottom.value.copy(horizon);
      tmpC.set('#2f86dc').lerp(new THREE.Color('#0a0f26'), night);
      if (clock > 0.58 && clock < 0.74) tmpC.lerp(new THREE.Color('#6b5aa6'), 0.5 * (1 - night));
      uniforms.top.value.copy(tmpC);
      stars.material.opacity = night;
      cloudMat.color.set('#ffffff').lerp(new THREE.Color('#3a4066'), night * 0.85);
      if (clock > 0.6 && clock < 0.75) cloudMat.color.lerp(new THREE.Color('#ffb48a'), 0.4);
      for (const c of clouds.children) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 280) c.position.x = -280;
      }
      return sunDir;
    },
  };
}
