// 공격 예고 (바닥에 빨갛게 그려지는 범위) 와 퍼져 나가는 충격파.
// 예고가 다 차오르는 순간에 그 안에 있으면 맞고, 밖으로 피하면 안 맞는다.
import * as THREE from '../vendor/three.mjs';

const OUT = new THREE.MeshBasicMaterial({ color: '#ff3b2f', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
const EDGE = new THREE.MeshBasicMaterial({ color: '#ff6a4a', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
const FILLM = new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });

function flat(geo) { geo.rotateX(-Math.PI / 2); return geo; }

export function createTelegraphs(parent) {
  const list = [];
  const waves = [];

  // shape: circle {r} · cone {r, half} · line {len, w}
  function add(o) {
    const t = { t: 0, delay: 0, ground: false, ...o, done: false };
    const g = new THREE.Group();
    g.position.set(t.x, 0.06 + list.length * 0.002, t.z);
    g.rotation.y = t.ang ?? 0;
    let area; let edge; let fill;
    if (t.shape === 'circle') {
      area = flat(new THREE.CircleGeometry(t.r, 40));
      edge = flat(new THREE.RingGeometry(t.r - 0.12, t.r, 40));
      fill = flat(new THREE.CircleGeometry(t.r, 40));
    } else if (t.shape === 'cone') {
      const s = -Math.PI / 2 - t.half; const l = t.half * 2;
      area = flat(new THREE.CircleGeometry(t.r, 24, s, l));
      edge = flat(new THREE.RingGeometry(t.r - 0.12, t.r, 24, 1, s, l));
      fill = flat(new THREE.CircleGeometry(t.r, 24, s, l));
    } else {
      area = flat(new THREE.PlaneGeometry(t.w, t.len)).translate(0, 0, t.len / 2);
      edge = flat(new THREE.PlaneGeometry(t.w, 0.14)).translate(0, 0, t.len - 0.07);
      fill = flat(new THREE.PlaneGeometry(t.w, t.len)).translate(0, 0, t.len / 2);
    }
    const am = new THREE.Mesh(area, OUT); const em = new THREE.Mesh(edge, EDGE); const fm = new THREE.Mesh(fill, FILLM);
    fm.position.y = 0.01; em.position.y = 0.02;
    fm.scale.setScalar(0.001);
    g.add(am, em, fm);
    g.visible = t.delay <= 0;
    t.mesh = g; t.fill = fm;
    parent.add(g);
    list.push(t);
    return t;
  }

  function inside(t, px, pz, pad = 0.35) {
    const dx = px - t.x; const dz = pz - t.z;
    if (t.shape === 'circle') return Math.hypot(dx, dz) < t.r + pad;
    const a = t.ang ?? 0; const fx = Math.sin(a); const fz = Math.cos(a);
    const along = dx * fx + dz * fz; const side = Math.abs(dx * fz - dz * fx);
    if (t.shape === 'cone') {
      const d = Math.hypot(dx, dz);
      if (d > t.r + pad) return false;
      if (d < 0.8) return true;
      return Math.acos(Math.max(-1, Math.min(1, along / d))) < t.half + pad / Math.max(1, d);
    }
    return along > -0.5 && along < t.len + pad && side < t.w / 2 + pad;
  }

  function drop(t) {
    t.done = true;
    parent.remove(t.mesh);
    for (const c of t.mesh.children) c.geometry.dispose();
  }

  function cancel(owner) { for (const t of list) if (t.owner === owner && !t.done) drop(t); }

  // 바깥으로 퍼지는 충격파: 땅에 붙어 있으면 맞고, 점프로 넘거나 구르면 피한다.
  function wave(x, z, { speed = 9, maxR = 22, color = '#ffb347', onHit }) {
    const m = new THREE.Mesh(flat(new THREE.RingGeometry(0.4, 1, 64)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.position.set(x, 0.12, z);
    parent.add(m);
    waves.push({ x, z, r: 0.5, speed, maxR, mesh: m, hit: false, onHit });
  }

  function update(dt, px, pz, py, owners) {
    for (let i = list.length - 1; i >= 0; i--) {
      const t = list[i];
      if (t.done || (t.owner && !owners.has(t.owner))) { if (!t.done) drop(t); list.splice(i, 1); continue; }
      if (t.delay > 0) { t.delay -= dt; if (t.delay > 0) continue; t.mesh.visible = true; t.onShow?.(t); }
      if (t.follow) { const p = t.follow(); t.x = p.x; t.z = p.z; t.mesh.position.x = t.x; t.mesh.position.z = t.z; if (p.ang !== undefined) { t.ang = p.ang; t.mesh.rotation.y = p.ang; } }
      t.t += dt;
      const k = Math.min(1, t.t / t.dur);
      t.onTick?.(k, t);
      if (t.shape === 'line') t.fill.scale.set(1, 1, Math.max(0.001, k));
      else t.fill.scale.setScalar(Math.max(0.001, k));
      t.fill.material = FILLM;
      if (k >= 1) {
        const hit = inside(t, px, pz) && !(t.ground && py > 0.55);
        t.fire?.(hit, t);
        drop(t); list.splice(i, 1);
      }
    }
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.r += w.speed * dt;
      const thick = 0.55;
      w.mesh.geometry.dispose();
      w.mesh.geometry = flat(new THREE.RingGeometry(Math.max(0.05, w.r - thick), w.r, 72));
      w.mesh.material.opacity = 0.9 * (1 - w.r / w.maxR) + 0.1;
      const d = Math.hypot(px - w.x, pz - w.z);
      if (!w.hit && Math.abs(d - (w.r - thick / 2)) < 0.55 && py < 0.45) { w.hit = true; w.onHit?.(); }
      if (w.r >= w.maxR) { parent.remove(w.mesh); w.mesh.geometry.dispose(); w.mesh.material.dispose(); waves.splice(i, 1); }
    }
  }

  // 지금 막 터지려는 예고 안에 있나? (아슬아슬 회피 판정)
  function aboutToHit(px, pz, py, within = 0.3) {
    for (const t of list) {
      if (t.done || t.delay > 0) continue;
      if (t.dur - t.t < within && inside(t, px, pz, 0.6) && !(t.ground && py > 0.55)) return true;
    }
    for (const w of waves) { const d = Math.hypot(px - w.x, pz - w.z); if (d - w.r > 0 && d - w.r < w.speed * within + 0.6) return true; }
    return false;
  }

  function clear() {
    for (const t of list) if (!t.done) drop(t);
    list.length = 0;
    for (const w of waves) { parent.remove(w.mesh); w.mesh.geometry.dispose(); w.mesh.material.dispose(); }
    waves.length = 0;
  }

  return { add, cancel, update, clear, wave, aboutToHit, inside, list, waves };
}
