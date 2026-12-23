// 주민: 하루 일과에 따라 출근하고, 밥 먹고, 산책하고, 집에 간다.
import * as THREE from '../vendor/three.mjs';
import { makeCritter, animateCritter, makeLabel, SPECIES } from './models.js?v=5.31';
import { compact } from './merge.js';
import { folkOn, makeFolk, animateFolk } from './folk.js?v=5.31';
import { heightAt } from './world.js?v=5.31';
import { PLACES, SPOTS, findPath, ringPoint } from './city.js?v=5.31';
import { RESIDENTS, LOOPS } from './data.js?v=5.31';

const IDLE_BUBBLES = { sit: ['☕', '😊', '💬', '🎵', '😌'], work: ['💦', '🔨', '💪'], wave: ['👋', '😊', '어서 와요!'], exercise: ['💪', '하나! 둘!', '🔥'], sweep: ['🧹', '🎵'], idle: ['💬', '😊', '🎵', '🤔', '✨'] };

function entryAt(def, hour) {
  let best = null; let last = null;
  for (const e of def.sched) { if (!last || e[0] > last[0]) last = e; if (e[0] <= hour && (!best || e[0] > best[0])) best = e; }
  return best ?? last;
}

export function createResidents(parent, colliders) {
  const list = RESIDENTS.map((def, idx) => {
    // 새 모습: 주인공과 같은 몸에 옷·머리색·소품만 다르게 (주소에 ?classic=1 이면 예전 동물 모습)
    const mesh = folkOn ? makeFolk(def, idx) : makeCritter(def.kind, { cloth: def.cloth, acc: def.acc });
    const sc = folkOn ? mesh.scale.x : SPECIES[def.kind]?.scale ?? 1;
    const up = folkOn ? 0.55 : 0; // 키가 커진 만큼 이름표·말풍선을 올린다
    if (!folkOn) { compact(mesh.userData.fixed); compact(mesh.userData.head); }
    mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const label = makeLabel(def.name, '#ffffff', 'rgba(18,14,30,0.72)', true); label.position.y = 3.05 + up; label.scale.set(2.6 / sc, 0.65 / sc, 1); mesh.add(label);
    const mark = makeLabel('❗', '#ffd23f', 'rgba(0,0,0,0)'); mark.scale.set(2 / sc, 0.5 / sc, 1); mark.position.y = 3.7 + up; mark.visible = false; mesh.add(mark);
    parent.add(mesh);
    const col = { x: 0, z: 0, r: 0.75, off: false };
    colliders.push(col);
    return { ...def, idx, mesh, label, mark, col, sc, up, x: 0, z: 0, yaw: 0, state: 'stay', path: [], pi: 0, act: null, anim: 'idle', stayAnim: 'idle', sit: false,
      bubble: null, bubbleT: 0, greetT: 5 + Math.random() * 10, idleT: 4 + Math.random() * 10, loopI: Math.floor(Math.random() * 8), waitT: 0, lane: 1.2 + (idx % 4) * 0.3, talking: false, speedMul: 1 };
  });
  const byId = Object.fromEntries(list.map((r) => [r.id, r]));

  function say(r, text, dur = 2.6) {
    if (r.bubble) { r.mesh.remove(r.bubble); r.bubble.material.map.dispose(); r.bubble.material.dispose(); }
    const b = makeLabel(text, '#2a1a00', 'rgba(255,255,255,0.94)');
    const wide = [...text].length > 2;
    b.scale.set((wide ? 3.0 : 2.2) / r.sc, (wide ? 0.75 : 0.55) / r.sc, 1);
    b.position.y = 3.75 + r.up; b.renderOrder = 11;
    r.mesh.add(b); r.bubble = b; r.bubbleT = dur;
  }

  function target(r, e) {
    if (e[1] === 'home') {
      const p = PLACES[r.home];
      return p ? { x: p.x, z: p.z, f: p.yaw + Math.PI, inside: true } : null;
    }
    if (e[1] === 'work') {
      const p = PLACES[r.work];
      return p ? { x: p.kx, z: p.kz, f: p.stall ? p.yaw : p.yaw, anim: r.workAnim ?? 'idle' } : null;
    }
    if (e[1] === 'spot') {
      const s = SPOTS[e[2]];
      return s ? { x: s.x, z: s.z, f: s.f, anim: e[3] ?? (s.sit ? 'sit' : 'idle'), sit: s.sit } : null;
    }
    return null;
  }
  function loopTarget(r, L) {
    if (L.ring) { r.loopI = (r.loopI + 1) % 8; const [x, z] = ringPoint(r.loopI); return { x, z, direct: r.onRing, ring: true }; }
    const arr = L.spots ?? L.doors;
    r.loopI = L.random ? Math.floor(Math.random() * arr.length) : (r.loopI + 1) % arr.length;
    const id = arr[r.loopI];
    const p = L.spots ? SPOTS[id] : PLACES[id];
    return { x: p.x, z: p.z, f: L.spots ? p.f : p.yaw + Math.PI, wait: L.wait, bubble: L.bubble };
  }
  function goTo(r, t) {
    r.goal = t;
    let pts;
    if (t.direct) pts = [[t.x, t.z]];
    else pts = findPath(r.x, r.z, t.x, t.z);
    // 길 오른쪽으로 걷기
    const out = []; let px = r.x; let pz = r.z;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      if (i === pts.length - 1 && !t.ring) { out.push([x, z]); break; }
      const dx = x - px; const dz = z - pz; const L = Math.hypot(dx, dz) || 1;
      out.push([x - (dz / L) * r.lane, z + (dx / L) * r.lane]);
      px = x; pz = z;
    }
    r.path = out; r.pi = 0; r.state = 'walk'; r.sit = false;
    if (r.mesh.visible === false || r.col.off) { r.mesh.visible = true; r.col.off = false; }
  }
  function arrive(r) {
    const t = r.goal;
    if (!t) { r.state = 'stay'; return; }
    if (t.ring) { r.onRing = true; goTo(r, loopTarget(r, LOOPS[r.act[2]])); return; }
    if (t.f !== undefined) r.yaw = t.f;
    if (t.inside) { r.state = 'inside'; r.mesh.visible = false; r.col.off = true; return; }
    r.state = 'stay'; r.stayAnim = t.anim ?? 'idle'; r.sit = Boolean(t.sit);
    if (t.wait) { r.waitT = t.wait; if (t.bubble) say(r, t.bubble, 2); }
  }
  function place(r, hour) {
    // 처음 시작할 때: 지금 일과의 자리에 바로 세워 둔다
    const e = entryAt(r, hour); r.act = e; r.onRing = false;
    if (e[1] === 'loop') {
      const L = LOOPS[e[2]]; const t = loopTarget(r, L);
      r.x = t.x; r.z = t.z; r.onRing = Boolean(L.ring); r.goal = t; r.state = 'stay'; r.waitT = 1;
      return;
    }
    const t = target(r, e) ?? { x: 0, z: 6, f: 0 };
    r.x = t.x; r.z = t.z; r.goal = t; arrive(r);
  }

  return {
    list, byId, say,
    init(hour) { for (const r of list) { place(r, hour); r.mesh.position.set(r.x, heightAt(r.x, r.z), r.z); r.mesh.rotation.y = r.yaw; } },
    update(dt, hour, t, player, onGreet, camPos) {
      for (const r of list) {
        const e = entryAt(r, hour);
        if (e !== r.act && !r.talking) {
          r.act = e; r.onRing = false; r.waitT = 0;
          if (e[1] === 'loop') goTo(r, loopTarget(r, LOOPS[e[2]]));
          else { const tg = target(r, e); if (tg) goTo(r, tg); }
        }
        const pd = Math.hypot(player.x - r.x, player.z - r.z);
        let anim = r.stayAnim; let moving = 0;
        if (r.talking) {
          r.yaw = Math.atan2(player.x - r.x, player.z - r.z); anim = 'idle';
        } else if (r.state === 'walk') {
          const p = r.path[r.pi];
          if (!p) arrive(r);
          else {
            const dx = p[0] - r.x; const dz = p[1] - r.z; const d = Math.hypot(dx, dz);
            const sp = (r.goal?.ring ? LOOPS.jog.speed : (r.speed ?? 2.5));
            if (d < 0.25) { r.pi++; if (r.pi >= r.path.length) arrive(r); }
            else {
              // 플레이어가 바로 앞을 막으면 잠깐 멈췄다가 옆으로 돌아서 간다
              const qx = player.x - r.x; const qz = player.z - r.z;
              const blocked = pd < 1.6 && (dx * qx + dz * qz) > 0;
              if (blocked && Math.hypot(p[0] - player.x, p[1] - player.z) < 1.9) { r.pi++; if (r.pi >= r.path.length) arrive(r); } // 플레이어가 길목에 서 있으면 그 지점은 건너뛴다
              else if (!blocked) { r.blockT = 0; const st = Math.min(d, sp * dt); r.x += (dx / d) * st; r.z += (dz / d) * st; moving = sp; r.yaw = Math.atan2(dx, dz); }
              else {
                r.blockT = (r.blockT ?? 0) + dt;
                if (r.blockT > 0.5) {
                  const pl = pd || 1; let tx = -qz / pl; let tz = qx / pl;
                  if (tx * dx + tz * dz < -0.05 * d) { tx = -tx; tz = -tz; }
                  const mx = tx - (qx / pl) * 0.35; const mz = tz - (qz / pl) * 0.35; const ml = Math.hypot(mx, mz) || 1;
                  r.x += (mx / ml) * sp * 0.8 * dt; r.z += (mz / ml) * sp * 0.8 * dt; moving = sp * 0.8; r.yaw = Math.atan2(mx, mz);
                } else r.yaw = Math.atan2(dx, dz);
              }
            }
            anim = moving ? 'walk' : 'idle';
          }
        } else if (r.state === 'stay') {
          if (r.act?.[1] === 'loop') {
            r.waitT -= dt;
            if (r.waitT <= 0) goTo(r, loopTarget(r, LOOPS[r.act[2]]));
          }
          // 가까이 오면 쳐다보기 (앉아 있거나 일하는 중이 아니면)
          if (pd < 4 && anim === 'idle') r.yaw = Math.atan2(player.x - r.x, player.z - r.z);
          r.idleT -= dt;
          if (r.idleT <= 0 && pd < 40) { r.idleT = 9 + Math.random() * 14; const arr = IDLE_BUBBLES[anim] ?? IDLE_BUBBLES.idle; say(r, arr[Math.floor(Math.random() * arr.length)], 2.2); }
        }
        // 인사
        r.greetT -= dt;
        if (r.state !== 'inside' && !r.talking && pd < 3.4 && r.greetT <= 0) { r.greetT = 50 + Math.random() * 40; onGreet?.(r); }
        // 말풍선
        if (r.bubble) { r.bubbleT -= dt; if (r.bubbleT <= 0) { r.mesh.remove(r.bubble); r.bubble.material.map.dispose(); r.bubble.material.dispose(); r.bubble = null; } }
        if (r.state === 'inside') { r.col.off = true; continue; }
        const far = pd > 120;
        r.mesh.visible = !far;
        r.col.x = r.x; r.col.z = r.z;
        if (far) continue;
        const float = r.mesh.userData.float ? 0.6 + Math.sin(t * 2 + r.idx) * 0.25 : 0;
        r.mesh.position.set(r.x, heightAt(r.x, r.z) + float, r.z);
        let diff = r.yaw - r.mesh.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        r.mesh.rotation.y += diff * Math.min(1, dt * 8);
        r.anim = anim;
        (folkOn ? animateFolk : animateCritter)(r.mesh, anim, moving, dt, t + r.idx);
        r.label.visible = pd < 26 && (!camPos || Math.hypot(camPos.x - r.x, camPos.z - r.z) > 4.2);
        r.mark.position.y = 3.7 + r.up + Math.sin(t * 4) * 0.12;
        const head = r.mesh.userData.head;
        if (!r.talking && anim !== 'walk') head.rotation.y = Math.sin(t * 0.7 + r.idx) * 0.3; else head.rotation.y *= 0.8;
      }
    },
  };
}
