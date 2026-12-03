// 파쿠르 놀이터: 발판을 밟고 뛰어서 탑 꼭대기까지 오르는 코스.
// 발판(platforms)은 main.js가 "딛고 설 수 있는 바닥"으로 쓴다.
import * as THREE from '../vendor/three.mjs';
import { box, mat, makeLabel } from './models.js';

export const PARKOUR = { x: -40, z: 50, r: 19, name: '파쿠르 놀이터', emoji: '🏃' };
const O = PARKOUR;

const mesh = (geo, color, opts) => { const m = new THREE.Mesh(geo, mat(color, opts)); m.castShadow = true; m.receiveShadow = true; return m; };
const cyl = (rt, rb, h, color, seg = 18, opts) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color, opts);
const lighten = (c, k) => `#${new THREE.Color(c).lerp(new THREE.Color('#ffffff'), k).getHexString()}`;

export function buildParkour(parent, heightAt) {
  const root = new THREE.Group(); parent.add(root);
  const platforms = []; const colliders = [];
  const gy = heightAt(O.x, O.z);
  const W = (lx, lz) => [O.x + lx, O.z + lz];

  // 네모 발판. solid면 땅까지 막힌 덩어리, 아니면 기둥 위에 뜬 판
  function pad(lx, lz, w, d, top, color, { solid = false, thick = 0.5, pole = true, extra = {} } = {}) {
    const [x, z] = W(lx, lz);
    const g = new THREE.Group(); g.position.set(x, gy, z); root.add(g);
    const bot = solid ? 0 : top - thick;
    const body = mesh(new THREE.BoxGeometry(w, top - bot, d), color); body.position.y = (top + bot) / 2; g.add(body);
    const cap = mesh(new THREE.BoxGeometry(w - 0.24, 0.08, d - 0.24), lighten(color, 0.22)); cap.position.y = top + 0.03; cap.castShadow = false; g.add(cap);
    for (const s of [-1, 1]) {
      const a = box(w + 0.1, 0.14, 0.14, '#ffd23f'); a.position.set(0, top - 0.05, s * (d / 2)); g.add(a);
      const b = box(0.14, 0.14, d + 0.1, '#ffd23f'); b.position.set(s * (w / 2), top - 0.05, 0); g.add(b);
    }
    if (!solid && pole) {
      const p = cyl(0.2, 0.26, bot, '#3a3a48', 10, { metalness: 0.5, roughness: 0.5 }); p.position.y = bot / 2; g.add(p);
      const base = cyl(0.6, 0.7, 0.2, '#55556a', 12); base.position.y = 0.1; g.add(base);
      colliders.push({ x, z, r: 0.34, h: bot });
    }
    const P = { x, z, hw: w / 2, hd: d / 2, top: gy + top, bot: gy + bot, g, ...extra };
    platforms.push(P);
    return P;
  }
  // 둥근 기둥 발판
  function pillar(lx, lz, r, top, color) {
    const [x, z] = W(lx, lz);
    const g = new THREE.Group(); g.position.set(x, gy, z); root.add(g);
    const body = cyl(r * 0.92, r * 0.8, top, color, 20); body.position.y = top / 2; g.add(body);
    const cap = cyl(r, r, 0.22, lighten(color, 0.2), 22); cap.position.y = top - 0.11; g.add(cap);
    const ring = mesh(new THREE.TorusGeometry(r, 0.07, 6, 24), '#ffd23f'); ring.rotation.x = Math.PI / 2; ring.position.y = top - 0.02; g.add(ring);
    const P = { x, z, r, top: gy + top, bot: gy, g };
    platforms.push(P);
    return P;
  }
  function flag(P, text, color) {
    const pole = cyl(0.06, 0.06, 2.6, '#f4f0e4', 8); pole.position.set(P.hw - 0.35, P.top - gy + 1.3, -P.hd + 0.35); P.g.add(pole);
    const f = box(1.0, 0.6, 0.05, color); f.position.set(P.hw - 0.9, P.top - gy + 2.25, -P.hd + 0.35); P.g.add(f);
    const l = makeLabel(text, '#2a1a00', '#ffd23f', true); l.scale.set(2.4, 0.6, 1); l.position.set(0, P.top - gy + 3.3, 0); P.g.add(l);
  }

  // ---- 출발선 ----
  const [sx, sz] = W(-10, -10.5);
  {
    const g = new THREE.Group(); g.position.set(sx, gy, sz); root.add(g);
    const ring = mesh(new THREE.CylinderGeometry(1.9, 2.0, 0.12, 28), '#2fa39a'); ring.position.y = 0.06; ring.castShadow = false; g.add(ring);
    const inner = mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.14, 28), '#fff8e8'); inner.position.y = 0.07; inner.castShadow = false; g.add(inner);
    for (const s of [-1, 1]) { const p = cyl(0.16, 0.2, 3.6, '#e2533f', 10); p.position.set(s * 2.4, 1.8, 1.9); g.add(p); const b = mesh(new THREE.SphereGeometry(0.26, 12, 10), '#ffd23f', { metalness: 0.5, roughness: 0.4 }); b.position.set(s * 2.4, 3.7, 1.9); g.add(b); colliders.push({ x: sx + s * 2.4, z: sz + 1.9, r: 0.3, h: 3.6 }); }
    const bar = box(5.2, 0.7, 0.16, '#2a2233'); bar.position.set(0, 3.2, 1.9); g.add(bar);
    for (let i = 0; i < 8; i++) { const c = box(0.3, 0.3, 0.18, i % 2 ? '#ffffff' : '#ffd23f'); c.position.set(-2.3 + i * 0.66, 3.2 + (i % 2 ? 0.17 : -0.17), 1.9); g.add(c); }
    const l = makeLabel('🏁 파쿠르 출발', '#2a1a00', '#ffd23f', true); l.position.set(0, 4.5, 1.9); g.add(l);
  }

  // ---- 코스 ----
  pad(-10, -6, 2.6, 2.6, 0.9, '#2fa39a', { solid: true });
  pad(-10, -2, 2.6, 2.6, 1.8, '#2fa39a', { solid: true });
  pad(-10, 2, 2.6, 2.6, 2.7, '#2fa39a', { solid: true });
  pillar(-9.5, 6.2, 1.1, 3.2, '#f0a02f');
  pillar(-6.6, 8.6, 1.1, 3.7, '#f0a02f');
  pillar(-3.2, 9.5, 1.1, 4.2, '#f0a02f');
  const c1 = pad(1.5, 9.5, 4, 4, 4.2, '#7a52cc', { extra: { cp: 1 } });
  flag(c1, '1', '#7a52cc');
  const beam = pad(7, 9.5, 7, 0.8, 4.2, '#b9773f', { thick: 0.3, pole: false });
  for (const s of [-1, 1]) { const p = cyl(0.14, 0.18, 3.9, '#3a3a48', 8); p.position.set(s * 2.2, 1.95, 0); beam.g.add(p); colliders.push({ x: beam.x + s * 2.2, z: beam.z, r: 0.28, h: 3.9 }); }
  pad(12, 9.5, 3, 3, 4.2, '#7a52cc');
  // 움직이는 발판: 남북으로 오간다
  const mover = pad(12, 2.6, 2.6, 2.6, 4.2, '#ff7a2f', { pole: false, extra: { move: { z0: O.z + 2.6, amp: 3.0, speed: 0.9 }, dx: 0, dz: 0 } });
  for (const s of [-1, 1]) { const ar = mesh(new THREE.ConeGeometry(0.3, 0.6, 3), '#ffffff'); ar.rotation.x = s * Math.PI / 2; ar.position.set(0, 4.3, s * 0.6); ar.scale.y = 0.9; ar.castShadow = false; mover.g.add(ar); }
  { const [rx, rz] = W(12, 2.6); const rail = box(0.16, 0.16, 9.4, '#3a3a48', { metalness: 0.5 }); rail.position.set(rx, gy + 3.55, rz); root.add(rail); for (const s of [-1, 1]) { const p = cyl(0.16, 0.2, 3.5, '#3a3a48', 8); p.position.set(rx, gy + 1.75, rz + s * 4.6); root.add(p); colliders.push({ x: rx, z: rz + s * 4.6, r: 0.3, h: 3.5 }); } }
  const c2 = pad(12, -5.5, 4, 4, 4.8, '#7a52cc', { extra: { cp: 2 } });
  flag(c2, '2', '#7a52cc');
  pad(8, -8.5, 2.2, 2.2, 5.5, '#e2533f');
  pad(4.6, -5.4, 2.2, 2.2, 6.2, '#e2533f');
  pad(1.2, -8.5, 2.2, 2.2, 6.9, '#e2533f');
  pad(-2.2, -5.4, 2.2, 2.2, 7.6, '#e2533f');
  // 통통 발판: 밟으면 높이 튀어 오른다
  const bouncer = pad(-5.8, -8.5, 2.6, 2.6, 7.6, '#2f6fd6', { extra: { bounce: 17 } });
  { const t = mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 24), '#e2533f'); t.rotation.x = Math.PI / 2; t.position.y = 7.7; bouncer.g.add(t);
    const d = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 24), '#ffffff'); d.position.y = 7.68; d.castShadow = false; bouncer.g.add(d); bouncer.disc = d; }
  // 도착 탑
  const fin = pad(-5.8, -1.0, 6, 6, 11.4, '#ffd23f', { thick: 0.6, pole: false, extra: { finish: true } });
  { const col = cyl(1.0, 1.3, 10.8, '#f4efe2', 16); col.position.y = 5.4; fin.g.add(col); colliders.push({ x: fin.x, z: fin.z, r: 1.3, h: 10.8 });
    for (let i = 0; i < 5; i++) { const band = cyl(1.16 - i * 0.03, 1.2 - i * 0.03, 0.5, i % 2 ? '#e2533f' : '#2f9fd6', 16); band.position.y = 1.2 + i * 2.1; fin.g.add(band); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const br = box(0.18, 3.6, 0.18, '#3a3a48'); br.position.set(s * 1.9, 9.4, t * 1.9); br.rotation.z = s * 0.62; br.rotation.x = -t * 0.62; fin.g.add(br); }
    // 꼭대기 장식: 트로피와 깃발
    const cup = cyl(0.55, 0.25, 0.8, '#ffcf3f', 16, { metalness: 0.75, roughness: 0.25 }); cup.position.set(0, 12.6, 0); fin.g.add(cup);
    const stem = cyl(0.12, 0.12, 0.5, '#ffcf3f', 10, { metalness: 0.75, roughness: 0.25 }); stem.position.set(0, 12.0, 0); fin.g.add(stem);
    const foot = cyl(0.5, 0.6, 0.3, '#6b4426', 14); foot.position.set(0, 11.6, 0); fin.g.add(foot);
    for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 14), '#ffcf3f', { metalness: 0.75, roughness: 0.25 }); h.position.set(s * 0.6, 12.6, 0); fin.g.add(h); }
    const l = makeLabel('🏆 도착', '#2a1a00', '#ffd23f', true); l.position.set(0, 14.2, 0); fin.g.add(l);
    for (const s of [-1, 1]) { const p = cyl(0.07, 0.07, 3, '#f4f0e4', 8); p.position.set(s * 2.6, 12.9, -2.6); fin.g.add(p); const f = box(1.1, 0.7, 0.05, s > 0 ? '#e2533f' : '#2f9fd6'); f.position.set(s * 2.6 + 0.6, 14.0, -2.6); fin.g.add(f); }
  }
  // 꾸밈: 둘레 깃발 줄
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2; const x = O.x + Math.cos(a) * 16.5; const z = O.z + Math.sin(a) * 16.5;
    const p = cyl(0.09, 0.11, 2.4, '#f4f0e4', 8); p.position.set(x, heightAt(x, z) + 1.2, z); root.add(p);
    const f = mesh(new THREE.ConeGeometry(0.34, 0.7, 3), ['#e2533f', '#ffd23f', '#2f9fd6', '#7a52cc', '#2fa39a'][i % 5]); f.rotation.z = -Math.PI / 2; f.scale.z = 0.2; f.position.set(x + 0.4, heightAt(x, z) + 2.15, z); root.add(f);
  }

  const cps = [{ x: sx, z: sz, top: gy }, { x: c1.x, z: c1.z, top: c1.top }, { x: c2.x, z: c2.z, top: c2.top }];
  return {
    root, platforms, colliders, start: { x: sx, z: sz }, checkpoints: cps, finish: fin,
    update(t) {
      const m = mover.move; const nz = m.z0 + Math.sin(t * m.speed) * m.amp;
      mover.dz = nz - mover.z; mover.z = nz; mover.g.position.z = nz;
      if (bouncer.squash > 0) { bouncer.squash = Math.max(0, bouncer.squash - 0.06); }
      bouncer.disc.position.y = 7.68 - (bouncer.squash ?? 0) * 0.25;
    },
  };
}
