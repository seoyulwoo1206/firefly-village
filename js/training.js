// 스킬 훈련장: 검바람 도장 안의 수련장 방을 기술 하나만 집중해서 익히는 곳으로 꾸민다.
// 허수아비·과녁은 몬스터 목록에 넣어서 내 공격(콤보·모아 베기·회오리·반딧불 탄)이 그대로 맞는다.
// 맞아도 체력은 줄지 않고 '맞은 횟수'만 센다. 목표를 다 채우면 별(⭐)과 능력치를 받고 저절로 밖으로 나간다.
import * as THREE from '../vendor/three.mjs';

export const TRAINS = {
  sword: {
    name: '검술 훈련장', emoji: '🗡️', color: '#ffd23f', stat: 'str', floor: '#d8b878',
    desc: '3단 콤보 · 모아 베기 · 내려찍기 · 구르며 찌르기',
    goals: [
      { ev: 'combo3', need: 3, icon: '⚔⚔⚔', text: '3단 콤보 마무리', hint: '공격을 세 번 이어서' },
      { ev: 'chargeFull', need: 2, icon: '⚔⏳', text: '끝까지 모아 베기', hint: '꾹 눌러서 하얗게 빛나면 놓기' },
      { ev: 'plunge', need: 2, icon: '⤴⚔', text: '점프 내려찍기', hint: '점프한 채로 공격' },
      { ev: 'dashStab', need: 2, icon: '💨⚔', text: '구르며 찌르기', hint: '구르고 바로 공격' },
    ],
    stars: { by: 'time', s3: 70, s2: 120 },
  },
  dodge: {
    name: '회피 훈련장', emoji: '💨', color: '#7fe0ff', stat: 'agi', floor: '#9cc4c8',
    desc: '빨간 예고를 보고 구르기 · 충격파는 점프',
    goals: [
      { ev: 'dodge', need: 5, icon: '💨✨', text: '닿기 직전에 구르기', hint: '빨간 범위가 다 차오를 때 💨' },
      { ev: 'jumpWave', need: 2, icon: '⤴〰', text: '충격파 뛰어넘기', hint: '퍼지는 고리는 점프로 넘기' },
      { ev: 'counter', need: 3, icon: '✨⚔', text: '피한 뒤 반격', hint: '피하고 바로 가운데 허수아비 치기' },
    ],
    stars: { by: 'hits', s3: 1, s2: 4 },
  },
  spin: {
    name: '회오리 훈련장', emoji: '🌀', color: '#ffb347', stat: 'str', floor: '#c9a070', skill: 'spin',
    desc: '몰려오는 짚 인형을 한 번에 여럿 베기',
    goals: [
      { ev: 'spin3', need: 3, icon: '🌀×3', text: '회오리로 3개 이상', hint: '모일 때까지 기다렸다가 🌀' },
      { ev: 'charge3', need: 2, icon: '⏳×3', text: '모아 베기로 3개 이상', hint: '꾹 모았다가 한가운데서 놓기' },
    ],
    stars: { by: 'time', s3: 55, s2: 95 },
  },
  bolt: {
    name: '반딧불 사격장', emoji: '✨', color: '#fff38a', stat: 'int', floor: '#a8a0c8', skill: 'bolt',
    desc: '멀리 있는 과녁을 반딧불 탄으로 맞히기',
    goals: [
      { ev: 'bolt', need: 6, icon: '✨🎯', text: '과녁 맞히기', hint: '과녁 쪽을 보고 ✨' },
      { ev: 'boltMove', need: 3, icon: '✨↔', text: '움직이는 과녁', hint: '방향을 바꿀 때 쏘면 잘 맞아요' },
    ],
    stars: { by: 'time', s3: 50, s2: 90 },
  },
};
export const TRAIN_ORDER = ['sword', 'dodge', 'spin', 'bolt'];

const mats = new Map();
function m(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }));
  return mats.get(k);
}
function mesh(geo, mt, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.castShadow = true; return o; }

// 짚 허수아비 (small: 작게 걸어오는 짚 인형)
function makeDummy(small = false) {
  const g = new THREE.Group();
  const straw = m('#d9b860'); const sack = m('#b89a6a'); const wood = m('#6a4a2a'); const rope = m('#8a5a2a');
  const s = small ? 0.62 : 1;
  if (!small) g.add(mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.2, 8), wood, 0, 0.6, 0));
  else for (const x of [-0.18, 0.18]) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.7, 8), straw, x, 0.35, 0));
  const body = mesh(new THREE.CapsuleGeometry(0.42 * s, 0.75 * s, 4, 12), straw, 0, (small ? 1.05 : 1.75) * 1, 0);
  g.add(body);
  const belt = mesh(new THREE.TorusGeometry(0.43 * s, 0.05, 6, 20), rope, 0, body.position.y - 0.15 * s, 0);
  belt.rotation.x = Math.PI / 2; g.add(belt);
  const head = mesh(new THREE.SphereGeometry(0.34 * s, 14, 10), sack, 0, body.position.y + 0.78 * s, 0);
  g.add(head);
  const arm = mesh(new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 1.7 * s, 6), wood, 0, body.position.y + 0.3 * s, 0);
  arm.rotation.z = Math.PI / 2; g.add(arm);
  // 가슴 과녁
  const tgt = mesh(new THREE.CircleGeometry(0.22 * s, 18), m('#e2533f', { emissive: '#5a1008' }), 0, body.position.y + 0.1 * s, 0.43 * s);
  g.add(tgt);
  const eyeM = m('#2a1a10');
  for (const x of [-0.11, 0.11]) g.add(mesh(new THREE.SphereGeometry(0.04 * s, 6, 5), eyeM, x * s, head.position.y + 0.05 * s, 0.31 * s));
  g.userData = { kind: 'dummy', spec: 'dummy', sc: 1, radius: small ? 0.55 : 0.75, barY: small ? 2.1 : 3.0, body, head };
  return g;
}
// 과녁 (기둥 위 둥근 판)
function makeTarget(moving) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.6, 8), m('#6a4a2a'), 0, 0.8, 0));
  const board = new THREE.Group(); board.position.y = 2.2; g.add(board);
  const rings = moving ? ['#7fe0ff', '#ffffff', '#2f9fd6', '#ffffff', '#ffd23f'] : ['#e2533f', '#ffffff', '#e2533f', '#ffffff', '#ffd23f'];
  rings.forEach((c, i) => { const r = 0.95 - i * 0.19; const d = mesh(new THREE.CylinderGeometry(r, r, 0.12, 28), m(c, { emissive: i === 4 ? c : '#000000', emissiveIntensity: 0.6 }), 0, 0, 0.01 * i); d.rotation.x = Math.PI / 2; board.add(d); });
  g.userData = { kind: 'dummy', spec: 'dummy', sc: 1, radius: 1.0, barY: 3.4, board };
  return g;
}
// 회피 훈련장 돌기둥 (눈이 빛나며 공격을 예고한다)
function makeTotem(color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.75, 0.95, 3.2, 8), m('#6a6a78', { flatShading: true }), 0, 1.6, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 8), m('#4a4a58', { flatShading: true }), 0, 3.3, 0));
  const eye = mesh(new THREE.SphereGeometry(0.26, 12, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 }), 0, 2.4, 0.72);
  g.add(eye);
  g.userData.eye = eye;
  return g;
}

// api: { root(), tele, monsters, addDummy(mesh,x,z,hp), fireShot(x,y,z,dx,dz,o), hit(dmg,x,z), local(), py(), float(x,y,z,text,color,size), banner, sfx, onDone(id, stars, time, hits) }
export function createTraining(api) {
  let T = null;
  const hud = document.createElement('div');
  hud.id = 'trainHud'; hud.className = 'train-hud hidden';
  document.body.appendChild(hud);

  function renderHud() {
    if (!T) { hud.classList.add('hidden'); return; }
    const D = TRAINS[T.id];
    hud.replaceChildren();
    const h = document.createElement('b'); h.textContent = `${D.emoji} ${D.name}`; hud.appendChild(h);
    D.goals.forEach((g, i) => {
      const row = document.createElement('div');
      const n = Math.min(g.need, T.prog[i]);
      row.className = `tg${n >= g.need ? ' done' : ''}${i === T.step ? ' now' : ''}`;
      row.textContent = `${n >= g.need ? '✓' : g.icon} ${g.text} ${n}/${g.need}`;
      hud.appendChild(row);
      if (i === T.step && !T.done) { const hn = document.createElement('small'); hn.textContent = g.hint; hud.appendChild(hn); }
    });
    if (D.stars.by === 'hits') { const r = document.createElement('div'); r.className = 'tg hits'; r.textContent = `💥 맞음 ${T.hits}`; hud.appendChild(r); }
    hud.classList.remove('hidden');
  }

  function start(id) {
    const D = TRAINS[id];
    T = { id, t: 0, hits: 0, step: 0, prog: D.goals.map(() => 0), done: false, atkT: 2.2, spawnT: 0.5, props: [], movers: [], waveSeen: new Set() };
    const root = api.root();
    // 바닥 무늬로 훈련장마다 다른 색
    const pad = new THREE.Mesh(new THREE.CircleGeometry(10.5, 48), new THREE.MeshStandardMaterial({ color: D.floor, roughness: 0.95 }));
    pad.rotation.x = -Math.PI / 2; pad.position.y = 0.03; pad.receiveShadow = true; root.add(pad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(10.3, 10.7, 64), new THREE.MeshBasicMaterial({ color: D.color, transparent: true, opacity: 0.7 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.045; root.add(ring);
    if (id === 'sword') {
      for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; addDummy(Math.sin(a) * 6.5, -Math.cos(a) * 6.5 + 2); }
    } else if (id === 'dodge') {
      addDummy(0, -1.5);
      T.totems = [];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const t = makeTotem(D.color); t.position.set(Math.sin(a) * 13.2, 0, Math.cos(a) * 13.2); t.rotation.y = a + Math.PI;
        root.add(t); T.totems.push(t);
      }
    }
    renderHud();
    const g = D.goals[0];
    api.banner(`${D.emoji} ${D.name}`, `${g.icon} ${g.hint}`);
  }

  function addDummy(x, z, small = false, hp = 999) {
    const mm = makeDummy(small);
    const mon = api.addDummy(mm, x, z, hp);
    mon.userData.dummy = small ? walker : post;
    mon.userData.small = small;
    return mon;
  }
  // 서 있는 허수아비: 맞으면 흔들리고 체력은 다시 찬다
  function post(mon, dt) {
    const u = mon.userData;
    u.wob = (u.wob ?? 0) + dt;
    if (u.flash > 0.12) u.sway = 0.35;
    u.sway = (u.sway ?? 0) * Math.max(0, 1 - dt * 5);
    mon.rotation.z = Math.sin(u.wob * 14) * u.sway;
    u.hp = u.maxHp;
    u.kb.set(0, 0, 0); u.liftV = 0; u.lift = 0;
    return [0, 0, 0];
  }
  // 걸어오는 짚 인형: 천천히 다가와서 내 주변에 모인다
  function walker(mon, dt, dx, dz, d) {
    const u = mon.userData;
    u.wob = (u.wob ?? Math.random() * 6) + dt;
    mon.position.y = Math.abs(Math.sin(u.wob * 7)) * 0.18;
    mon.rotation.y = Math.atan2(dx, dz);
    if (d < 1.9) return [0, 0, 0];
    return [dx / d, dz / d, 1.9];
  }
  function addTarget(x, z, moving) {
    const mm = makeTarget(moving);
    const mon = api.addDummy(mm, x, z, 1);
    const u = mon.userData;
    u.dummy = target; u.moving = moving; u.baseX = x; u.ph = Math.random() * 6; u.life = moving ? 7 : 6; u.pop = 0;
    mm.scale.setScalar(0.01);
    return mon;
  }
  function target(mon, dt, dx, dz) {
    const u = mon.userData;
    u.pop = Math.min(1, u.pop + dt * 4);
    mon.scale.setScalar(Math.max(0.01, u.pop));
    mon.rotation.y = Math.atan2(dx, dz);
    u.life -= dt;
    if (u.life <= 0) { u.gone = true; return [0, 0, 0]; }
    if (u.moving) { u.ph += dt * 0.9; mon.position.x = u.baseX + Math.sin(u.ph) * 4; }
    u.kb.set(0, 0, 0);
    return [0, 0, 0];
  }

  function event(ev, n = 1) {
    if (!T || T.done) return;
    const D = TRAINS[T.id];
    const i = D.goals.findIndex((g, k) => g.ev === ev && T.prog[k] < g.need);
    if (i < 0) return;
    T.prog[i] += n;
    api.sfx.coin();
    const p = api.local();
    if (T.prog[i] >= D.goals[i].need) {
      api.float(p.x, 3.2, p.z, `✓ ${D.goals[i].text}`, '#9fffa0', 1.1);
      T.step = T.prog.findIndex((v, k) => v < D.goals[k].need);
      if (T.step < 0) { finish(); return; }
      api.sfx.quest();
      api.banner(`✓ ${D.goals[i].text}`, `다음: ${D.goals[T.step].icon} ${D.goals[T.step].hint}`);
    } else api.float(p.x, 3.0, p.z, `${D.goals[i].icon} ${T.prog[i]}/${D.goals[i].need}`, '#ffffff', 0.9);
    renderHud();
  }
  function finish() {
    T.done = true;
    const S = TRAINS[T.id].stars;
    const v = S.by === 'hits' ? T.hits : T.t;
    const stars = v <= S.s3 ? 3 : v <= S.s2 ? 2 : 1;
    for (const mon of [...api.monsters]) if (mon.userData.dummy && mon.userData.dummy !== post) api.removeDummy(mon);
    renderHud();
    api.onDone(T.id, stars, T.t, T.hits);
  }
  // 맞았을 때 (체력 대신 횟수만)
  function onHurt() {
    if (!T) return false;
    T.hits += 1;
    renderHud();
    return true;
  }

  function tick(dt) {
    if (!T) return;
    if (!T.done) T.t += dt;
    const D = TRAINS[T.id];
    // 사라진 과녁 치우기
    for (const mon of [...api.monsters]) if (mon.userData.gone) api.removeDummy(mon);
    if (T.done) return;
    const p = api.local();
    if (T.id === 'dodge') dodgeTick(dt, p, D);
    else if (T.id === 'spin') {
      const walkers = api.monsters.filter((mm) => mm.userData.small).length;
      T.spawnT -= dt;
      if (walkers < 2 && T.spawnT <= 0) {
        T.spawnT = 2.5;
        const n = 6; const a0 = Math.random() * Math.PI;
        for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; addDummy(Math.sin(a) * 11, Math.cos(a) * 11, true, 1); }
      }
    } else if (T.id === 'bolt') {
      const tg = api.monsters.filter((mm) => mm.userData.dummy === target);
      T.spawnT -= dt;
      if (tg.length < 2 && T.spawnT <= 0) {
        T.spawnT = 0.8;
        const moving = T.step === 1 || (T.prog[0] >= 3 && Math.random() < 0.3);
        const a = (Math.random() - 0.5) * 2.2 + Math.atan2(p.x, p.z) + Math.PI; // 내 맞은편 쪽
        const r = 11 + Math.random() * 3.5;
        addTarget(Math.sin(a) * r, Math.cos(a) * r, moving);
      }
    }
  }

  function dodgeTick(dt, p, D) {
    const tele = api.tele; const py = api.py();
    // 충격파를 점프로 넘었나
    for (const w of tele.waves) {
      if (!w.train || T.waveSeen.has(w)) continue;
      const d = Math.hypot(p.x - w.x, p.z - w.z);
      if (w.r - 0.55 > d) { T.waveSeen.add(w); if (!w.hit) event('jumpWave'); }
    }
    for (const t of T.totems) t.userData.eye.material.emissiveIntensity = Math.max(0.6, t.userData.eye.material.emissiveIntensity - dt * 4);
    T.atkT -= dt;
    const busy = tele.list.filter((t) => !t.done).length;
    if (T.atkT > 0 || busy >= 2) return;
    const ramp = Math.min(1, T.t / 60);
    T.atkT = 1.7 - ramp * 0.6 + Math.random() * 0.4;
    const tot = T.totems[Math.floor(Math.random() * T.totems.length)];
    tot.userData.eye.material.emissiveIntensity = 4;
    const hit = (x, z) => (h) => { if (h) api.hit(x, z); };
    // 지금 할 목표에 맞는 공격을 자주 보낸다
    const r = Math.random();
    const wantWave = T.step === 1 ? 0.55 : 0.15;
    const dur = 0.95 - ramp * 0.2;
    if (r < wantWave) {
      tele.wave(0, -1.5, { speed: 8.5, maxR: 16, color: D.color, onHit: () => api.hit(0, -1.5) });
      tele.waves[tele.waves.length - 1].train = true;
      api.sfx.heavy();
    } else if (r < wantWave + 0.4) {
      tele.add({ shape: 'circle', x: p.x, z: p.z, r: 1.9, dur, fire: hit(p.x, p.z) });
    } else if (r < wantWave + 0.7) {
      const ang = Math.atan2(p.x - tot.position.x, p.z - tot.position.z);
      tele.add({ shape: 'line', x: tot.position.x, z: tot.position.z, ang, len: 30, w: 1.7, dur, fire: hit(tot.position.x, tot.position.z) });
    } else {
      const ang = Math.atan2(p.x - tot.position.x, p.z - tot.position.z);
      tele.add({ shape: 'line', x: tot.position.x, z: tot.position.z, ang, len: 26, w: 0.8, dur: 0.55, fire: () => { for (const o of [-0.18, 0, 0.18]) api.fireShot(tot.position.x, 1.4, tot.position.z, Math.sin(ang + o), Math.cos(ang + o), { speed: 13, dmg: 1, color: D.color, life: 2.2 }); } });
    }
  }

  function end() {
    T = null;
    renderHud();
  }

  return {
    start, tick, event, onHurt, end,
    get id() { return T?.id ?? null; },
    get done() { return Boolean(T?.done); },
    title() { return T ? `${TRAINS[T.id].emoji} ${T.done ? '완료!' : `${Math.floor(T.t)}초`}` : ''; },
    // 훈련장에서는 아직 안 배운 기술도 체험할 수 있고, 쿨타임이 짧고 기력이 들지 않는다
    allows(skill) { return T && TRAINS[T.id].skill === skill; },
    cdMul(skill) { return T && TRAINS[T.id].skill === skill ? 0.25 : 1; },
  };
}
