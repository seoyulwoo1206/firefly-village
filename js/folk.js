// 주민: 주인공과 같은 몸(Tripo 모델)에 옷·머리색·소품만 다르게 입혀서 만든다.
// 머리색은 원래 동물의 털 색을 물려받고, 소품은 주민마다 쓰던 것(안경·모자·목도리…)과 단짝 선물을 그대로 쓴다.
import * as THREE from '../vendor/three.mjs';
import { makeHumanoid, animateHumanoid, applyWear, SPECIES } from './models.js?v=5.31';
import { skinHumanoid, skinsOff } from './skin.js?v=5.31';
import { WEARS } from './data.js?v=5.31';

export const folkOn = !skinsOff;
const PANTS = ['#3b3f58', '#5a4a2a', '#2f4f8a', '#4a4a55', '#3f6a4a', '#7a2a3a', '#8a5a34', '#2a2a33'];
const HAIR = { fairy: '#bfeee0', sheep: '#f4efe6', rabbit: '#f1ece4', cow: '#3a302c', duck: '#f2d98a', penguin: '#2d3445', frog: '#3f9a45', turtle: '#cfd4d0' };
const ELDER = { pori: '#d9d2c8', deung: '#e6e6e0', haru: '#b8b4ac' }; // 할머니·할아버지는 흰머리

function wearOf(def) {
  const w = {};
  const bond = WEARS.find((x) => x.bond === def.id);
  if (bond) w[bond.slot] = { kind: bond.kind, color: bond.color };
  for (const a of def.acc ?? []) {
    const [k, c] = a.split(':');
    if (k === 'glasses' || k === 'goggles') w.face = { kind: k };
    else if (k === 'cap') w.hat = { kind: 'cap', color: c ?? def.cloth };
    else if (k === 'straw') w.hat = { kind: 'straw' };
    else if (k === 'chef') w.hat = { kind: 'chef', color: '#ffffff' };
    else if (k === 'flower') w.hat = { kind: 'flower' };
    else if (k === 'headband') w.hat = { kind: 'band', color: c ?? '#ffffff' };
    else if (k === 'bow') w.hat = { kind: 'ribbon', color: c ?? '#ff8fc0' };
    else if (k === 'scarf') w.neck = { kind: 'long', color: c ?? '#e0574f' };
    else if (k === 'sash') w.neck = { kind: 'sash', color: c ?? '#ffd23f' };
    else if (k === 'bag') w.back = { kind: 'satchel', color: '#8a5a2c' };
  }
  if (def.kind === 'cat' && !w.hat) w.hat = { kind: 'ears' };
  w.hair = ELDER[def.id] ?? HAIR[def.kind] ?? SPECIES[def.kind]?.body ?? '#3d2819';
  return w;
}

export function makeFolk(def, idx = 0) {
  const g = makeHumanoid();
  const u = g.userData;
  u.backSlot.visible = false; u.handSlot.visible = false; u.tool.visible = false; // 주민은 칼을 안 찬다
  applyWear(g, { shirt: def.cloth, pants: PANTS[idx % PANTS.length] }, wearOf(def));
  skinHumanoid(g, 'folk');
  const sc = (SPECIES[def.kind]?.scale ?? 1) * 0.9;
  g.scale.setScalar(sc);
  u.folk = { b: 0 }; u.float = Boolean(SPECIES[def.kind]?.float); u.fixed = new THREE.Group(); u.height = 2.95 * sc; u.walkT = Math.random() * 6;
  return g;
}

// mode: idle · walk · work · wave · exercise · sweep · sit (예전 주민과 같은 이름)
export function animateFolk(g, mode, speed, dt, t) {
  const u = g.userData; const f = u.folk;
  animateHumanoid(g, mode === 'walk' ? Math.max(1.6, speed * 1.5) : 0, dt);
  const pose = mode !== 'walk' && mode !== 'idle';
  f.b += ((pose ? 1 : 0) - f.b) * Math.min(1, dt * 8);
  if (pose) f.mode = mode;
  if (f.b < 0.01) return;
  const b = f.b; const set = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * b; };
  const m = f.mode;
  if (m === 'work') { set(u.armR, 'x', -1.5 + Math.sin(t * 7) * 0.8); set(u.elbowR, 'x', -0.7); }
  else if (m === 'wave') { set(u.armR, 'x', -2.7); set(u.armR, 'z', 0.25 + Math.sin(t * 9) * 0.35); set(u.elbowR, 'x', -0.35); }
  else if (m === 'exercise') {
    const a = -2.5 + Math.sin(t * 4) * 0.5; set(u.armL, 'x', a); set(u.armR, 'x', a); set(u.elbowL, 'x', -0.3); set(u.elbowR, 'x', -0.3);
    const q = (0.5 - Math.sin(t * 4) * 0.5) * 0.5; set(u.legL, 'x', -q); set(u.legR, 'x', -q); set(u.kneeL, 'x', q * 2); set(u.kneeR, 'x', q * 2);
    u.body.position.y -= Math.abs(u.kneeL.position.y) * (1 - Math.cos(q)) * 2 * b;
  } else if (m === 'sweep') {
    const s = Math.sin(t * 3); set(u.armL, 'x', -0.9 + s * 0.3); set(u.armR, 'x', -0.9 - s * 0.3); set(u.elbowL, 'x', -0.5); set(u.elbowR, 'x', -0.5); set(u.torso, 'y', s * 0.18);
  } else if (m === 'sit') {
    set(u.legL, 'x', -1.5); set(u.legR, 'x', -1.5); set(u.kneeL, 'x', 1.5); set(u.kneeR, 'x', 1.5);
    set(u.armL, 'x', -0.5); set(u.armR, 'x', -0.5); set(u.elbowL, 'x', -0.5); set(u.elbowR, 'x', -0.5);
    u.body.position.y -= Math.abs(u.kneeL.position.y) * 0.8 * b;
  }
}
