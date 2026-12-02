// 지형, 하늘, 구름, 풀, 물
import * as THREE from '../vendor/three.mjs';
import { noise3 } from './monsters.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function fbm2(x, z) { let s = 0; let a = 0.5; let f = 1; for (let i = 0; i < 4; i++) { s += a * noise3(x * f, 0.5, z * f); a *= 0.5; f *= 2; } return s; }

export const POND = { x: 18, z: 12, r: 7 };
export const CAVE = { x: 0, z: -52 };
export const VILLAGE_R = 66;

// 마을 땅 높이: 가운데는 평평, 바깥은 언덕, 북쪽엔 동굴이 있는 산, 가장자리는 높아져서 그릇 모양
export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  let h = Math.max(0, fbm2(x * 0.035 + 10, z * 0.035) - 0.38) * 14 * smooth(16, 34, r);
  h *= smooth(3, 9, Math.abs(x)) * (z < 6 ? 1 : 0) + (z < 6 ? 0 : 1); // 동굴 가는 길은 평평하게
  if (z >= 6) h *= 1;
  const dp = Math.hypot(x - POND.x, z - POND.z);
  h *= smooth(POND.r + 1, POND.r + 6, dp);
  if (dp < POND.r) h = -0.6 * smooth(POND.r, POND.r - 2.5, dp);
  // 동굴 산
  const dm = Math.hypot(x - CAVE.x, (z - CAVE.z + 9) * 0.8);
  h += 16 * smooth(20, 4, dm);
  if (Math.abs(x) < 5 && z > CAVE.z + 1 && z < CAVE.z + 14) h *= smooth(3.5, 5, Math.abs(x)); // 동굴 입구 앞은 파내기
  h += Math.max(0, r - VILLAGE_R + 4) * 1.1; // 가장자리 벽
  return h;
}

export function createTerrain(parent) {
  const geo = new THREE.PlaneGeometry(220, 220, 180, 180);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const grassA = new THREE.Color('#78c25a'); const grassB = new THREE.Color('#5ea648'); const sand = new THREE.Color('#e3cf98');
  const rock = new THREE.Color('#8f8a80'); const hill = new THREE.Color('#8fcf6a');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); const z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const n = noise3(x * 0.15, 0, z * 0.15);
    c.copy(grassA).lerp(grassB, n);
    if (h > 3) c.lerp(hill, Math.min(1, (h - 3) / 6) * 0.6);
    if (h > 9) c.lerp(rock, Math.min(1, (h - 9) / 5));
    const dp = Math.hypot(x - POND.x, z - POND.z);
    if (dp < POND.r + 1.5) c.copy(sand);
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
  for (let tries = 0; n < count && tries < count * 4; tries++) {
    const a = Math.random() * Math.PI * 2; const d = Math.sqrt(Math.random()) * (VILLAGE_R - 4);
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    if (!isFree(x, z)) continue;
    const h = heightAt(x, z);
    if (h > 9) continue;
    p.set(x, h, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI);
    const k = 0.6 + Math.random() * 0.9;
    s.set(k, k * (0.8 + Math.random() * 0.6), k);
    m4.compose(p, q, s);
    mesh.setMatrixAt(n, m4);
    col.setHSL(0.27 + Math.random() * 0.06, 0.55, 0.35 + Math.random() * 0.15);
    mesh.setColorAt(n, col);
    n++;
  }
  mesh.count = n;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return { mesh, update: (t) => { uniforms.uTime.value = t; } };
}

export function createWater(parent) {
  const geo = new THREE.CircleGeometry(POND.r + 0.3, 48, 0, Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  const base = geo.attributes.position.array.slice();
  const water = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
    color: '#3a9fd8', roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.82,
  }));
  water.position.set(POND.x, -0.12, POND.z);
  parent.add(water);
  // 연잎과 꽃
  for (let i = 0; i < 7; i++) {
    const lily = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16, 0.3, Math.PI * 1.8), new THREE.MeshStandardMaterial({ color: '#3d8b3d', side: THREE.DoubleSide }));
    const a = Math.random() * Math.PI * 2; const d = 1 + Math.random() * (POND.r - 2.5);
    lily.rotation.x = -Math.PI / 2; lily.position.set(POND.x + Math.cos(a) * d, -0.06, POND.z + Math.sin(a) * d);
    parent.add(lily);
    if (i % 3 === 0) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffc0d9' }));
      f.position.copy(lily.position).add(new THREE.Vector3(0, 0.1, 0)); parent.add(f);
    }
  }
  return {
    update(t) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3]; const z = base[i * 3 + 2];
        p.setY(i, Math.sin(t * 1.5 + x * 0.9) * 0.04 + Math.cos(t * 1.2 + z * 1.1) * 0.04);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

// 그라데이션 하늘 + 해 + 별 + 구름
export function createSky(scene) {
  const uniforms = { top: { value: new THREE.Color('#5fb4ee') }, bottom: { value: new THREE.Color('#d9f0ff') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), new THREE.ShaderMaterial({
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
  sunSprite.scale.set(40, 40, 1);
  scene.add(sunSprite);

  const starGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) + 0.05; v.normalize().multiplyScalar(300);
    sp.set([v.x, v.y, v.z], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#fff', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(stars);

  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.95, fog: false });
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(3 + Math.random() * 3, 2), cloudMat);
      s.position.set(j * 3.5 - 7, Math.random() * 2, Math.random() * 3);
      s.scale.y = 0.6;
      c.add(s);
    }
    const a = Math.random() * Math.PI * 2; const d = 60 + Math.random() * 110;
    c.position.set(Math.cos(a) * d, 55 + Math.random() * 25, Math.sin(a) * d);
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
      sunSprite.position.copy(playerPos).addScaledVector(sunDir, 260);
      sunSprite.material.opacity = 1 - night;
      sky.position.copy(playerPos); stars.position.copy(playerPos);
      uniforms.bottom.value.copy(horizon);
      tmpC.set('#3f8fd6').lerp(new THREE.Color('#0a0f26'), night);
      if (clock > 0.58 && clock < 0.74) tmpC.lerp(new THREE.Color('#6b5aa6'), 0.5 * (1 - night));
      uniforms.top.value.copy(tmpC);
      stars.material.opacity = night;
      cloudMat.color.set('#ffffff').lerp(new THREE.Color('#3a4066'), night * 0.85);
      if (clock > 0.6 && clock < 0.75) cloudMat.color.lerp(new THREE.Color('#ffb48a'), 0.4);
      for (const c of clouds.children) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 180) c.position.x = -180;
      }
      return sunDir;
    },
  };
}
