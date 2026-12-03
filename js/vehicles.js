// 탈것: 지붕 없는 꼬마 자동차. 앞이 +z.
import * as THREE from '../vendor/three.mjs';
import { box, mat } from './models.js';

const mesh = (geo, material) => { const m = new THREE.Mesh(geo, material); m.castShadow = true; m.receiveShadow = true; return m; };

// 옆에서 본 윤곽을 둥글게 밀어내서 차체를 만든다
function bodyGeo(pts, width, bevel = 0.14) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 8 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // 윤곽의 가로축 → 차의 앞뒤(z)
  return g;
}

export function makeCar(color = '#e2533f', bulbMat = null) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const paint = mat(color, { roughness: 0.35, metalness: 0.25 });
  const dark = mat('#2a2a33', { roughness: 0.6 });
  const chrome = mat('#d8dde6', { metalness: 0.85, roughness: 0.22 });
  // 아래 차체 (보닛이 낮고 뒤가 살짝 올라간 꼴)
  const lower = mesh(bodyGeo([[-2.0, 0.42], [-2.08, 0.82], [-1.86, 1.1], [-0.95, 1.16], [0.55, 1.12], [1.5, 0.98], [2.02, 0.8], [2.08, 0.5], [1.9, 0.42]], 1.86), paint);
  body.add(lower);
  // 흰 줄무늬
  for (const [z, len, y] of [[1.25, 1.5, 1.07], [-1.4, 0.9, 1.15]]) { const st = box(0.34, 0.03, len, '#ffffff'); st.position.set(0, y, z); st.rotation.x = z > 0 ? 0.105 : -0.03; st.castShadow = false; body.add(st); }
  // 좌석과 등받이
  const seatM = mat('#5a3a2a', { roughness: 0.8 });
  const tub = box(1.42, 0.1, 1.36, '#3a2a22'); tub.position.set(0, 1.17, -0.22); tub.castShadow = false; body.add(tub);
  for (const s of [-1, 1]) {
    const back = mesh(new THREE.CapsuleGeometry(0.3, 0.42, 6, 12), seatM); back.scale.set(1, 1, 0.42); back.position.set(s * 0.38, 1.62, -0.86); back.rotation.x = -0.16; body.add(back);
    const cush = mesh(new THREE.CapsuleGeometry(0.2, 0.3, 6, 10), seatM); cush.rotation.x = Math.PI / 2; cush.scale.set(1.5, 1, 0.5); cush.position.set(s * 0.38, 1.24, -0.4); body.add(cush);
  }
  // 앞유리 틀
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.62, 0.05), new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.38, roughness: 0.1, metalness: 0.3 }));
  glass.position.set(0, 1.5, 0.62); glass.rotation.x = -0.42; body.add(glass);
  for (const s of [-1, 1]) { const p = box(0.07, 0.72, 0.07, '#d8dde6', { metalness: 0.85, roughness: 0.22 }); p.position.set(s * 0.77, 1.5, 0.62); p.rotation.x = -0.42; body.add(p); }
  { const top = box(1.6, 0.07, 0.07, '#d8dde6', { metalness: 0.85, roughness: 0.22 }); top.position.set(0, 1.79, 0.49); body.add(top); }
  // 운전대
  const wheel = mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 18), dark); wheel.position.set(0.38, 1.42, 0.2); wheel.rotation.x = -0.9; body.add(wheel);
  { const col = box(0.06, 0.06, 0.36, '#2a2a33'); col.position.set(0.38, 1.32, 0.36); col.rotation.x = 0.65; body.add(col); }
  // 뒤쪽 보호대
  { const bar = mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 20, Math.PI), chrome); bar.position.set(0, 1.18, -1.12); body.add(bar); }
  // 범퍼, 그릴, 번호판
  for (const [z, y] of [[2.12, 0.5], [-2.12, 0.55]]) { const b = mesh(new THREE.CapsuleGeometry(0.1, 1.5, 6, 10), chrome); b.rotation.z = Math.PI / 2; b.position.set(0, y, z); body.add(b); }
  for (let i = -2; i <= 2; i++) { const bar = box(0.07, 0.24, 0.05, '#2a2a33'); bar.position.set(i * 0.16, 0.72, 2.1); bar.castShadow = false; body.add(bar); }
  { const pl = box(0.62, 0.2, 0.04, '#fff8e8'); pl.position.set(0, 0.66, -2.12); pl.castShadow = false; body.add(pl); }
  // 등: 앞은 밤에 켜지는 재질을 같이 쓴다
  const lampM = bulbMat ?? new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffc04a', emissiveIntensity: 0.4 });
  for (const s of [-1, 1]) {
    const rim = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 16), chrome); rim.rotation.x = Math.PI / 2; rim.position.set(s * 0.62, 0.84, 2.02); body.add(rim);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), lampM); hl.scale.z = 0.5; hl.position.set(s * 0.62, 0.84, 2.07); body.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: '#ff3a3a', emissive: '#ff2020', emissiveIntensity: 0.6 })); tl.position.set(s * 0.64, 0.88, -2.1); body.add(tl);
    const mir = mesh(new THREE.SphereGeometry(0.1, 10, 8), paint); mir.scale.set(1.4, 1, 0.6); mir.position.set(s * 1.0, 1.26, 0.52); body.add(mir);
  }
  // 바퀴 (흙받기 포함)
  const wheels = [];
  const tire = new THREE.CylinderGeometry(0.44, 0.44, 0.32, 20); tire.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 14); hub.rotateZ(Math.PI / 2);
  for (const [x, z] of [[-0.98, 1.3], [0.98, 1.3], [-0.98, -1.3], [0.98, -1.3]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.44, z); g.add(pivot);
    const spin = new THREE.Group(); pivot.add(spin);
    spin.add(mesh(tire, dark)); spin.add(mesh(hub, chrome));
    for (let i = 0; i < 4; i++) { const nut = box(0.36, 0.08, 0.08, '#8a8f99'); nut.rotation.x = (i * Math.PI) / 4; spin.add(nut); }
    const fender = mesh(new THREE.TorusGeometry(0.56, 0.11, 8, 16, Math.PI), paint); fender.rotation.y = Math.PI / 2; fender.scale.z = 1.9; fender.position.set(x * 0.98, 0.5, z); body.add(fender);
    wheels.push({ pivot, spin, front: z > 0 });
  }
  g.userData = { body, wheels, steer: wheel, lamp: lampM };
  return g;
}
