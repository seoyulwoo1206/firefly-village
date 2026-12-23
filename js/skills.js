// 기술 늘리기 + 골라 끼우기 (v5.27)
// 기술이 14가지로 늘었다(검술 6 · 마법 6 · 체술 2). 배운 기술 중 세 개만 칸(R·T·V, 폰은 오른쪽 단추 세 개)에 끼워서 쓴다.
// 구르기(Q)는 언제나 따로 쓸 수 있다. 던전 안에서는 끼운 기술을 못 바꾼다(들어가기 전에 고른다). 훈련장은 예외.
// 회오리 베기·반딧불 탄은 원래대로 main.js에 있고, 새 기술 12가지의 동작·이펙트와 ✨ 기술 창이 이 파일에 있다.
// three.js와 기술 표 말고는 전부 main.js가 넘겨주는 것(A)만 쓴다.
import * as THREE from '../vendor/three.mjs';
import { SKILLS as BASE } from './data.js?v=5.25';

export const SLOTS = 3;
export const SLOT_KEYS = ['R', 'T', 'V'];
// at: 배우는 곳, req: 필요한 능력치, cd: 쿨타임(초), en: 드는 기운
export const SKILLS = {
  dash: BASE.dash,
  // ---------- 검술 (도장) ----------
  spin: { ...BASE.spin, key: null },
  guard: { name: '받아치기', icon: '🛡️', cd: 6, en: 5, at: 'dojo', price: 90, req: { agi: 3 }, desc: '잠깐 자세를 잡아요. 그때 맞으면 안 다치고 크게 되받아쳐요' },
  wave: { name: '검기 날리기', icon: '🌙', cd: 5, en: 7, at: 'dojo', price: 100, req: { str: 5 }, desc: '앞으로 날아가며 줄지은 적을 모두 베요' },
  flurry: { name: '연속 베기', icon: '🗡️', cd: 7, en: 9, at: 'dojo', price: 120, req: { agi: 4 }, desc: '눈 깜짝할 새 여섯 번 베요. 구르면 멈춰요' },
  flash: { name: '섬광 베기', icon: '💫', cd: 6, en: 8, at: 'dojo', price: 160, req: { agi: 6 }, desc: '번쩍 앞으로 지나가며 길 위의 적을 베요' },
  quake: { name: '땅 가르기', icon: '💥', cd: 9, en: 12, at: 'dojo', price: 220, req: { str: 8 }, desc: '땅을 내리쳐 앞쪽 적을 띄우고 잠깐 멈춰 세워요' },
  // ---------- 마법 (도서관) ----------
  bolt: { ...BASE.bolt, key: null },
  heal: { name: '치유의 빛', icon: '💚', cd: 18, en: 14, at: 'library', price: 100, req: { int: 4 }, desc: '체력을 꽤 많이 채워요' },
  frost: { name: '얼음 고리', icon: '❄️', cd: 10, en: 10, at: 'library', price: 130, req: { int: 5 }, desc: '둘레의 적을 얼려 잠깐 멈춰 세워요' },
  orbit: { name: '반딧불 수호', icon: '🔆', cd: 18, en: 12, at: 'library', price: 160, req: { int: 6 }, desc: '빛 세 개가 곁을 돌며 닿는 적을 때려요' },
  chain: { name: '번개 사슬', icon: '🌩️', cd: 7, en: 10, at: 'library', price: 200, req: { int: 7 }, desc: '번개가 가까운 적들 사이를 옮겨 다녀요' },
  meteor: { name: '별똥별', icon: '☄️', cd: 14, en: 16, at: 'library', price: 300, req: { int: 10 }, desc: '하늘에서 별이 떨어져 넓게 크게 터져요' },
  // ---------- 체술 (체육관) ----------
  roar: { name: '기합', icon: '💢', cd: 20, en: 10, at: 'gym', price: 110, req: { vit: 4 }, desc: '둘레의 적을 밀쳐 내고 한동안 공격이 세져요' },
  iron: { name: '무쇠 몸', icon: '🪨', cd: 20, en: 10, at: 'gym', price: 150, req: { vit: 6 }, desc: '한동안 덜 아프고 맞아도 안 밀려요' },
};
export const SCHOOLS = [
  { at: 'dojo', icon: '⚔️', name: '검술', where: '🥋 도장' },
  { at: 'library', icon: '✨', name: '마법', where: '📚 도서관' },
  { at: 'gym', icon: '💪', name: '체술', where: '🏋️ 체육관' },
];
export const LEARNABLE = Object.keys(SKILLS).filter((id) => id !== 'dash');
export const skillsAt = (place) => LEARNABLE.filter((id) => SKILLS[id].at === place);
const WHERE = Object.fromEntries(SCHOOLS.map((s) => [s.at, s.where]));
export const learnAt = (id) => WHERE[SKILLS[id].at];

const ROAR_ATK = 0.3; // 기합: 공격 +30%
const IRON_CUT = 0.4; // 무쇠 몸: 받는 피해 ×0.4

const CSS = `
#skillPanel { border-color: #3a3f8a; }
#skillPanel .panel-head { background: linear-gradient(#5b62d6, #363b9a); }
#skillPanel .panel-head h2 small { font-size: .9rem; font-weight: 800; opacity: .9; margin-left: 6px; }
.skp-top { background: #eef0ff; border: 2px solid #b9bdf0; border-radius: 14px; padding: 9px 10px 8px; margin-bottom: 4px; }
.skp-top p { margin: 6px 0 0; font-size: .8rem; font-weight: 700; line-height: 1.4; color: #343a7a; text-align: center; }
.skp-top p.lock { color: #a3341f; }
.skp-slots { display: flex; justify-content: center; align-items: flex-end; gap: 12px; }
.skp-slot { position: relative; width: 62px; height: 62px; border-radius: 50%; padding: 0; font-size: 1.7rem; line-height: 1; background: #fff; color: #1d2030; border: 3px solid #7fe0ff; box-shadow: 0 3px 0 #5aa9c4; cursor: pointer; }
.skp-slot.empty { border-style: dashed; border-color: #a9acd0; box-shadow: none; color: #a9acd0; font-size: 1.3rem; }
.skp-slot.sel { border-color: #ffb300; box-shadow: 0 0 0 4px rgba(255,179,0,.35), 0 3px 0 #b87d00; }
.skp-slot.fixed { width: 46px; height: 46px; font-size: 1.2rem; border-color: #b9bdf0; box-shadow: none; opacity: .85; cursor: default; }
.skp-slot kbd, .skp-row .on kbd { position: absolute; right: -6px; bottom: -5px; min-width: 20px; padding: 1px 4px; border-radius: 7px; font-size: .68rem; font-weight: 900; background: #363b9a; color: #fff; border: 0; box-shadow: none; }
.skp-slots.wiggle .skp-slot:not(.fixed) { animation: skpWig .45s; }
@keyframes skpWig { 20% { transform: translateY(-5px); } 50% { transform: translateY(2px); } 80% { transform: translateY(-2px); } }
.skp-set { display: flex; align-items: baseline; gap: 8px; margin: 12px 0 6px; padding-left: 8px; border-left: 5px solid #b9bdf0; }
.skp-set b { font-size: 1rem; font-weight: 900; }
.skp-set i { font-style: normal; font-size: .78rem; font-weight: 700; opacity: .7; }
.skp-row { display: grid; grid-template-columns: 44px 1fr auto; align-items: center; gap: 9px; width: 100%; text-align: left; padding: 7px 9px; margin: 0 0 6px; border-radius: 13px; background: #fff; color: #1d2030; border: 2px solid #d5d7ee; box-shadow: none; cursor: pointer; font: inherit; }
.skp-row .ic { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; font-size: 1.45rem; background: #eef0ff; border: 2px solid #b9bdf0; }
.skp-row .tx b { display: block; font-size: .95rem; font-weight: 900; }
.skp-row .tx span { display: block; font-size: .76rem; font-weight: 600; line-height: 1.35; opacity: .85; }
.skp-row .tx small { display: block; font-size: .7rem; font-weight: 800; color: #5b62d6; margin-top: 1px; }
.skp-row .st { position: relative; font-size: .78rem; font-weight: 900; white-space: nowrap; padding: 5px 10px; border-radius: 99px; background: #eef0ff; color: #363b9a; }
.skp-row.eq { border-color: #ffb300; background: #fff8e0; }
.skp-row.eq .ic { border-color: #ffb300; background: #ffe9a8; }
.skp-row.eq .st { background: #ffd23f; color: #4a3200; }
.skp-row.lock { background: #f1f1f5; border-style: dashed; cursor: pointer; }
.skp-row.lock .ic { filter: grayscale(1); opacity: .55; }
.skp-row.lock .tx b { opacity: .7; }
.skp-row.lock .st { background: #e2e2ea; color: #5a5a6a; white-space: normal; text-align: center; max-width: 104px; line-height: 1.3; font-size: .7rem; border-radius: 10px; }
.skp-row.lock.ok .st { background: #d8f5d0; color: #1f6a2a; }
.skp-row.lock .st span { display: block; }
@media (max-height: 520px) and (orientation: landscape) { #skillPanel { width: min(600px, calc(100vw - 150px)); } .skp-list { display: grid; grid-template-columns: 1fr 1fr; gap: 0 8px; } .skp-set { grid-column: 1 / 3; margin-top: 8px; } .skp-slot { width: 52px; height: 52px; font-size: 1.4rem; } }
`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function createSkills(A) {
  const { scene, player, P, save, sfx, isTouch, monsters } = A;
  const DX = A.DUNGEON_X;
  const st = { guard: 0, roar: 0, iron: 0, flurry: null };
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);

  // ================= 끼운 기술 =================
  const owned = (id) => Boolean(SKILLS[id]) && id !== 'dash' && save.skills.includes(id);
  // 저장된 칸을 매번 다듬는다 (모르는 기술·안 배운 기술·겹친 것은 비운다). 예전 저장은 원래 키 그대로: 회오리 = R, 반딧불 탄 = T
  function loadout() {
    let L = save.loadout;
    if (!Array.isArray(L)) L = ['spin', 'bolt', null].map((id) => (id && owned(id) ? id : null));
    const out = []; let same = Array.isArray(save.loadout) && L.length === SLOTS;
    for (let i = 0; i < SLOTS; i++) {
      const id = owned(L[i]) && !out.includes(L[i]) ? L[i] : null;
      if (id !== (L[i] ?? null)) same = false;
      out.push(id);
    }
    if (!same) save.loadout = out;
    return save.loadout;
  }
  // 훈련장에서는 그 훈련의 기술을 안 끼웠어도 원래 자리(회오리 = 첫째 칸, 반딧불 탄 = 둘째 칸)에서 써 볼 수 있다
  function slotSkill(i) {
    const L = loadout(); const tr = A.trialSkill();
    if (tr && !L.includes(tr) && i === (tr === 'bolt' ? 1 : 0)) return tr;
    return L[i];
  }
  const slotOf = (id) => loadout().indexOf(id);
  const keyOf = (i) => (isTouch ? '' : SLOT_KEYS[i]); // 폰은 단추에 기술 그림이 바로 보여서 글자를 안 붙인다
  const canEdit = () => !A.inDungeon() || A.training();
  function equip(id, slot) {
    const L = loadout();
    if (!owned(id) || slot < 0 || slot >= SLOTS) return false;
    const from = L.indexOf(id);
    if (from === slot) return true;
    if (from >= 0) L[from] = L[slot]; // 이미 다른 칸에 있으면 서로 바꾼다
    L[slot] = id;
    changed(); return true;
  }
  function unequip(id) { const L = loadout(); const i = L.indexOf(id); if (i < 0) return false; L[i] = null; changed(); return true; }
  function changed() { A.onLoadout(); A.persist(); refresh(); }
  // 새로 배운 기술: 빈칸이 있으면 바로 끼워 준다. 끼운 칸 번호(없으면 -1)
  function learned(id) {
    const L = loadout(); const i = L.indexOf(null);
    if (i >= 0 && !L.includes(id)) { L[i] = id; A.onLoadout(); }
    refresh();
    return L.indexOf(id);
  }

  // ================= 이펙트 도우미 =================
  const effs = [];
  // tick(k, dt, e): 매 프레임(k는 0→1) · done: 시간이 다 됐을 때 한 번 · dispose: 끝나거나 치울 때 항상
  function eff(dur, o = {}) { const e = { t: 0, dur, ...o }; effs.push(e); return e; }
  const later = (sec, fn) => eff(sec, { done: fn });
  const add = (o) => { scene.add(o); return o; };
  function free(o) {
    scene.remove(o);
    o.traverse((c) => { c.geometry?.dispose(); if (c.material) for (const m of Array.isArray(c.material) ? c.material : [c.material]) m.dispose(); });
  }
  const glow = (color, opacity = 0.9) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flat = (geo, m) => { const s = new THREE.Mesh(geo, m); s.rotation.x = -Math.PI / 2; return s; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const fwd = () => ({ x: Math.sin(P.facing), z: Math.cos(P.facing) });
  const mpos = (m, y = 0) => V(m.position.x + DX, y, m.position.z);
  const mid = (m) => mpos(m, m.userData.fly ? m.position.y : 1.2 * m.userData.sc);
  const alive = (m) => m.userData.hp > 0 && !m.userData.falling && monsters.includes(m);
  const feet = (y = 0.1) => player.position.clone().setY(player.position.y + y);
  function hit(m, mult, dir, kb, opt) {
    const { dmg, crit } = A.rollDamage(mult);
    A.damageMonster(m, dmg, dir, crit, kb, opt);
  }
  // 가장 가까운 적 쪽으로 몸을 돌린다 (반딧불 탄과 같은 방식). 적이 없으면 보던 쪽 그대로
  function aim(range) {
    const t = A.nearestMonster(range);
    if (t) { const to = A.toLocal(t); if (to.lengthSq() > 0.0001) P.facing = Math.atan2(to.x, to.z); }
    return t;
  }
  function swing(kind, spd) { const u = player.userData; u.swing = 1; u.swingKind = kind; u.swingSpd = spd; }
  // 땅 위로 퍼지는 고리
  function ring(pos, color, r0, r1, dur, width = 0.16, opacity = 0.9) {
    const m = flat(new THREE.RingGeometry(1 - width, 1, 48), glow(color, opacity));
    m.position.copy(pos); add(m);
    eff(dur, { tick: (k) => { const r = r0 + (r1 - r0) * (1 - (1 - k) ** 2); m.scale.set(r, r, r); m.material.opacity = opacity * (1 - k * k); }, dispose: () => free(m) });
    return m;
  }

  // ================= 검술 =================
  // 🌙 검기 날리기: 초승달 모양 검기가 앞으로 날아가며 닿는 적을 모두 벤다 (벽에 막힌다)
  function castWave() {
    aim(15); A.unsheathe(); swing(2, 5);
    const d = fwd(); const col = A.swordColor();
    const g = new THREE.Group();
    const arc = flat(new THREE.RingGeometry(1.45, 2.15, 28, 1, -0.95, 1.9), glow('#6fb4ff', 0.7)); // 달빛 파랑 (흰색은 블룸에 뭉개진다)
    const core = flat(new THREE.RingGeometry(1.78, 1.94, 28, 1, -0.8, 1.6), glow(col, 0.55));
    g.add(arc, core); g.rotation.y = P.facing - Math.PI / 2;
    g.position.set(player.position.x + d.x * 0.4, player.position.y + 1.15, player.position.z + d.z * 0.4);
    add(g);
    sfx.swing(3); sfx.magic();
    A.slashFx(col, true, false, 1);
    const done = new Set(); const speed = 24; const range = 15; let n = 0;
    const e = eff(range / speed, {
      tick: (k, dt) => {
        g.position.x += d.x * speed * dt; g.position.z += d.z * speed * dt;
        g.scale.setScalar(1 + k * 0.35); arc.material.opacity = 0.7 * (1 - k * k * 0.7);
        if (Math.random() < 0.35) A.burst(g.position.clone(), '#9fd0ff', 1, 1.5);
        if (A.wallAt(g.position.x - DX, g.position.z)) { e.t = e.dur; A.burst(g.position.clone(), '#ffffff', 10, 5); return; }
        for (const m of [...monsters]) {
          if (done.has(m) || !alive(m)) continue;
          const dx = m.position.x + DX - g.position.x; const dz = m.position.z - g.position.z;
          if (Math.abs(dx * d.x + dz * d.z) > 1.3 + m.userData.radius * 0.5 || Math.abs(dx * d.z - dz * d.x) > 2.0 + m.userData.radius * 0.5) continue;
          done.add(m); n += 1;
          hit(m, 1.35, V(d.x, 0, d.z), 8, { power: 1.35 });
          A.landHit(1, 0.04, 0.18, 1, 'hit');
        }
      },
      dispose: () => free(g),
    });
  }
  // 🗡️ 연속 베기: 다섯 번 빠르게 벤 뒤 크게 한 번. 구르면 멈춘다
  function castFlurry() {
    A.unsheathe(); A.faceTarget();
    P.attackCd = Math.max(P.attackCd, 0.82); P.combo = 0;
    st.flurry = { i: 0, t: 0 };
  }
  function flurryStep(dt) {
    const F = st.flurry; if (!F) return;
    if (!A.canAct() || P.ride || P.dashT > 0) { st.flurry = null; return; }
    F.t -= dt;
    if (F.t > 0) return;
    const col = A.swordColor();
    A.faceTarget();
    if (F.i < 5) {
      swing(1 + (F.i % 2), 10); sfx.swing(1 + (F.i % 3));
      A.slashFx(col, false, false, F.i % 2);
      A.strike({ range: 3.2, dot: 0.1, mult: 0.55, kb: 1.5, stop: 0.02, shake: 0.1 });
      F.i += 1; F.t = F.i < 5 ? 0.1 : 0.17;
    } else {
      swing(3, 4.2); sfx.swing(3);
      A.slashFx(col, true, false, 2);
      const d = fwd();
      ring(feet().add(V(d.x * 1.6, 0, d.z * 1.6)), col, 0.4, 3.6, 0.35);
      A.strike({ range: 3.8, dot: -0.3, mult: 1.6, kb: 15, stop: 0.12, shake: 0.42, launch: 6, fov: 4, sound: 'heavy' });
      st.flurry = null;
    }
  }
  // 🛡️ 받아치기: 0.9초 동안 자세를 잡는다. 그때 맞으면 피해 없이 둘레를 크게 벤다
  const GUARD_T = 0.9;
  let shield = null;
  function castGuard() {
    A.unsheathe();
    st.guard = GUARD_T;
    sfx.draw(); sfx.chargeTick(0.2);
    if (!shield) {
      shield = new THREE.Mesh(new THREE.SphereGeometry(1.55, 20, 12), glow('#8fd8ff', 0.22));
      shield.add(flat(new THREE.RingGeometry(1.5, 1.7, 40), glow('#cdf1ff', 0.7)));
      shield.children[0].position.y = -1.15;
      add(shield);
    }
    shield.visible = true;
  }
  function guardCounter(from) {
    st.guard = 0;
    P.hurtCd = Math.max(P.hurtCd, 0.9);
    P.cd.guard = Math.min(P.cd.guard, SKILLS.guard.cd * 0.4); // 성공하면 금방 다시 쓴다
    const col = A.swordColor();
    if (from) { const to = from.clone().sub(player.position); if (to.lengthSq() > 0.01) P.facing = Math.atan2(to.x, to.z); }
    swing(1, 3); P.spinT = 0.3;
    A.slashFx(col, false, true);
    ring(feet(), '#cdf1ff', 0.5, 4.8, 0.4, 0.22);
    A.sparkFx(feet(1.3), '#8fd8ff');
    A.floatText(feet(3.3), '🛡️ 받아침!', '#cdf1ff', 1.25);
    sfx.chargeFull();
    let n = 0;
    for (const m of [...monsters]) {
      const to = A.toLocal(m); const d = to.length();
      if (d > 4.6 + m.userData.radius * 0.6) continue;
      hit(m, 2.3, d > 0.01 ? to.normalize() : null, 13, { power: 2.3 });
      if (alive(m)) A.stun(m, 1.0, 1.5);
      n += 1;
    }
    if (n) A.landHit(n, 0.12, 0.45, 4, 'heavy'); else A.kick(0.25, 0.06, 2);
  }
  // 💫 섬광 베기: 번쩍 앞으로 지나가고, 지나간 길 위의 적이 한 박자 뒤에 베인다. 낭떠러지 앞에서는 멈춘다
  function castFlash() {
    A.unsheathe();
    const t = aim(8.5);
    let d = fwd();
    if (!t && P.inDir && A.now() - P.inDir.t < 0.12) { d = { x: P.inDir.x, z: P.inDir.z }; P.facing = Math.atan2(d.x, d.z); }
    const p0 = player.position.clone(); let len = 7;
    for (let s = 0.5; s <= 7; s += 0.5) if (A.pitAt(p0.x - DX + d.x * s, p0.z + d.z * s)) { len = Math.max(0, s - 0.9); break; }
    const col = A.swordColor();
    A.afterImage();
    if (len > 0.3) P.lunge = { vx: (d.x * len) / 0.15, vz: (d.z * len) / 0.15, t: 0.15 };
    P.dashT = 0; P.hurtCd = Math.max(P.hurtCd, 0.5); P.attackCd = Math.max(P.attackCd, 0.32); P.combo = 0;
    swing(4, 5); sfx.dash(); sfx.dodge();
    A.slashFx(col, true, false, 3);
    const victims = [];
    for (const m of monsters) {
      const to = A.toLocal(m); const along = to.x * d.x + to.z * d.z; const side = Math.abs(to.x * d.z - to.z * d.x);
      if (along > -0.6 && along < len + 1.8 && side < 1.7 + m.userData.radius * 0.5) victims.push(m);
    }
    // 지나간 자리에 남는 빛줄기
    const L = Math.max(1.2, len + 1);
    const streak = flat(new THREE.PlaneGeometry(0.4, L), glow('#ffe27a', 0.7));
    streak.position.set(p0.x + d.x * L * 0.5, p0.y + 1.2, p0.z + d.z * L * 0.5); streak.rotation.z = P.facing; add(streak);
    eff(0.32, { tick: (k) => { streak.material.opacity = 0.7 * (1 - k); streak.scale.x = 1 - k * 0.8; }, dispose: () => free(streak) });
    later(0.2, () => {
      let n = 0;
      for (const m of victims) {
        if (!alive(m)) continue;
        hit(m, 1.9, V(d.x, 0, d.z), 7, { power: 1.9 });
        n += 1;
      }
      if (n) A.landHit(n, 0.1, 0.36, 3, 'hit');
    });
  }
  // 💥 땅 가르기: 앞으로 바위가 줄지어 솟는다. 맞은 적은 떠오르고 잠깐 멈춘다
  const rockGeo = new THREE.ConeGeometry(0.55, 2.2, 5);
  function castQuake() {
    aim(9.5); A.unsheathe(); swing(3, 3);
    const d = fwd(); const o = player.position.clone();
    const done = new Set();
    sfx.heavy();
    A.slashFx(A.swordColor(), true, false, 2);
    A.kick(0.3, 0.05, 3);
    let blocked = false;
    for (let i = 0; i < 5; i++) {
      const dist = 1.9 + i * 1.8;
      const x = o.x + d.x * dist; const z = o.z + d.z * dist;
      if (blocked || A.wallAt(x - DX, z)) { blocked = true; break; }
      later(i * 0.06, () => {
        const g = new THREE.Group(); g.position.set(x, o.y, z);
        const rm = new THREE.MeshStandardMaterial({ color: '#8a6f55', roughness: 0.9, flatShading: true, emissive: '#ff8a2a', emissiveIntensity: 0.5 });
        for (let j = 0; j < 4; j++) {
          const r = new THREE.Mesh(rockGeo, rm); const a = (j / 4) * Math.PI * 2 + i;
          r.position.set(Math.cos(a) * 0.55 * (j ? 1 : 0), 0, Math.sin(a) * 0.55 * (j ? 1 : 0));
          r.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.5);
          r.scale.setScalar(j ? 0.6 + Math.random() * 0.3 : 1.15);
          g.add(r);
        }
        add(g);
        eff(0.7, {
          tick: (k) => { const up = k < 0.18 ? k / 0.18 : 1 - Math.max(0, (k - 0.55) / 0.45); g.position.y = o.y - 2.2 + up * 2.9; },
          dispose: () => { scene.remove(g); rm.dispose(); },
        });
        ring(V(x, o.y + 0.1, z), '#ffb347', 0.3, 2.6, 0.35);
        A.burst(V(x, o.y + 0.4, z), '#d8c9a8', 8, 6);
        let n = 0;
        for (const m of [...monsters]) {
          if (done.has(m) || !alive(m)) continue;
          if (Math.hypot(m.position.x + DX - x, m.position.z - z) > 2.1 + m.userData.radius * 0.5) continue;
          done.add(m); n += 1;
          hit(m, 2.1, V(d.x, 0, d.z), 9, { launch: 6, power: 2.1 });
          if (alive(m)) A.stun(m, 0.9, 1.5);
        }
        if (n) A.landHit(n, 0.07, 0.4, 3, 'heavy');
      });
    }
  }

  // ================= 마법 =================
  // 💚 치유의 빛
  const healAmount = () => Math.round(A.maxHp() * 0.2 + 4 * A.stat('int'));
  function castHeal() {
    const before = save.hp; A.heal(healAmount());
    const n = Math.round(save.hp - before);
    swing(1, 4); sfx.pickup(); sfx.bell();
    A.floatText(feet(3.3), `💚 +${n}`, '#9fffa0', 1.3);
    ring(feet(), '#9fffa0', 0.4, 3.2, 0.6, 0.2);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1, 24, 1, true), glow('#7dff9a', 0.4));
    add(tube);
    eff(0.8, { tick: (k) => { tube.position.copy(player.position); tube.position.y += 0.2 + k * 1.6; tube.scale.set(1 - k * 0.3, 0.6 + k * 2.6, 1 - k * 0.3); tube.material.opacity = 0.4 * (1 - k); }, dispose: () => free(tube) });
    for (let i = 0; i < 3; i++) later(i * 0.15, () => A.burst(feet(0.4 + i * 0.6), '#9fffa0', 6, 2.5));
  }
  // ❄️ 얼음 고리: 둘레의 적을 얼린다 (보스와 큰 공격을 준비 중인 무거운 적은 느려지기만 한다)
  const iceGeo = new THREE.IcosahedronGeometry(1, 0);
  function castFrost() {
    swing(1, 4); sfx.crystal(); sfx.splash();
    const R = 6.5; const c = feet();
    ring(c, '#bfefff', 0.6, R, 0.4, 0.2);
    ring(c, '#ffffff', 0.3, R * 0.8, 0.5, 0.08, 0.7);
    A.burst(feet(1), '#dff6ff', 16, 7);
    A.kick(0.2, 0.04, 2);
    const mult = 0.7 + 0.06 * A.stat('int');
    for (const m of [...monsters]) {
      const to = A.toLocal(m); const d = to.length();
      if (d > R + m.userData.radius * 0.5) continue;
      hit(m, mult, d > 0.01 ? to.normalize() : null, 2, { power: 1 });
      if (!alive(m)) continue;
      const frozen = A.stun(m, 2.6, 4);
      A.floatText(mid(m).add(V(0, 1.6, 0)), frozen ? '❄️' : '🐢', '#bfefff', 0.9);
      if (!frozen) continue;
      const u = m.userData;
      const ice = new THREE.Mesh(iceGeo, new THREE.MeshBasicMaterial({ color: '#9fe2ff', transparent: true, opacity: 0.5, depthWrite: false }));
      const s = Math.max(1.1, u.radius * 1.35); ice.scale.set(s, s * 1.25, s); ice.rotation.y = Math.random() * 3;
      add(ice);
      const e = eff(2.6, {
        tick: (k) => {
          if (!alive(m) || m.userData.state !== 'stun') { e.t = e.dur; return; }
          ice.position.copy(mid(m)); ice.material.opacity = k > 0.8 ? 0.5 * (1 - (k - 0.8) / 0.2) + 0.1 : 0.5;
        },
        dispose: () => { A.burst(ice.position.clone(), '#dff6ff', 8, 4); scene.remove(ice); ice.material.dispose(); },
      });
    }
  }
  // 🔆 반딧불 수호: 빛 세 개가 9초 동안 곁을 돌며 닿는 적을 때린다
  const orbGeo = new THREE.SphereGeometry(0.3, 12, 8);
  function castOrbit() {
    swing(1, 4); sfx.chargeFull();
    for (const e of effs) if (e.orbit) e.t = e.dur; // 다시 쓰면 새로 돈다
    const g = new THREE.Group(); const orbs = [];
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: '#fff38a' }));
      o.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), glow('#ffe36a', 0.35)));
      g.add(o); orbs.push(o);
    }
    add(g);
    const last = new Map(); const DUR = 9; const R = 2.6; let ang = 0; let clock = 0;
    const mult = 0.45 + 0.04 * A.stat('int');
    eff(DUR, {
      orbit: true,
      tick: (k, dt) => {
        ang += dt * 3.8; clock += dt;
        g.position.copy(player.position);
        const fade = k > 0.9 ? (1 - k) / 0.1 : Math.min(1, k * 12);
        orbs.forEach((o, i) => {
          const a = ang + (i / 3) * Math.PI * 2;
          o.position.set(Math.sin(a) * R, 1.25 + Math.sin(ang * 1.3 + i * 2) * 0.25, Math.cos(a) * R);
          o.scale.setScalar(0.4 + fade * 0.6);
          if (!fade) return;
          const wx = g.position.x + o.position.x; const wz = g.position.z + o.position.z;
          for (const m of [...monsters]) {
            if (!alive(m) || clock - (last.get(m) ?? -9) < 0.55) continue;
            const dx = m.position.x + DX - wx; const dz = m.position.z - wz;
            if (Math.hypot(dx, dz) > 0.75 + m.userData.radius * 0.6) continue;
            last.set(m, clock);
            const out = A.toLocal(m); if (out.lengthSq() > 0.01) out.normalize();
            hit(m, mult, out, 5, { power: 0.5 });
            sfx.chargeTick(0.9); A.kick(0.08, 0, 0);
          }
        });
      },
      dispose: () => { A.burst(g.position.clone().add(V(0, 1.2, 0)), '#fff38a', 8, 3); free(g); },
    });
  }
  // 🌩️ 번개 사슬: 가까운 적부터 차례로 다섯까지 옮겨 붙는다 (옮길 때마다 조금씩 약해진다)
  const boltGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 5, 1, true);
  function lightning(a, b, color = '#bfe3ff') {
    const g = new THREE.Group(); const m1 = glow(color, 1); const m2 = glow('#ffffff', 1);
    const n = Math.max(3, Math.round(a.distanceTo(b) / 1.3)); const pts = [a];
    for (let i = 1; i < n; i++) pts.push(a.clone().lerp(b, i / n).add(V((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9)));
    pts.push(b);
    const up = V(0, 1, 0);
    for (let i = 0; i < pts.length - 1; i++) {
      const d = pts[i + 1].clone().sub(pts[i]); const len = d.length();
      for (const [mat, w] of [[m1, 2.2], [m2, 0.9]]) {
        const s = new THREE.Mesh(boltGeo, mat); s.scale.set(w, len, w);
        s.position.copy(pts[i]).addScaledVector(d, 0.5); s.quaternion.setFromUnitVectors(up, d.normalize());
        g.add(s);
      }
    }
    add(g);
    eff(0.22, { tick: (k) => { m1.opacity = (1 - k) * (Math.random() < 0.25 ? 0.3 : 1); m2.opacity = 1 - k; }, dispose: () => { scene.remove(g); m1.dispose(); m2.dispose(); } });
  }
  function castChain() {
    const first = aim(13);
    swing(1, 4); sfx.magic();
    if (!first) return;
    const list = [first];
    while (list.length < 5) {
      const from = list[list.length - 1]; let best = null; let bd = 8;
      for (const m of monsters) {
        if (list.includes(m) || !alive(m)) continue;
        const d = Math.hypot(m.position.x - from.position.x, m.position.z - from.position.z);
        if (d < bd) { bd = d; best = m; }
      }
      if (!best) break;
      list.push(best);
    }
    const base = 1.15 + 0.1 * A.stat('int');
    let prev = feet(1.5).add(V(Math.sin(P.facing) * 0.6, 0, Math.cos(P.facing) * 0.6));
    list.forEach((m, i) => later(i * 0.09, () => {
      if (!alive(m)) return;
      const to = mid(m);
      lightning(prev, to); prev = to;
      A.sparkFx(to, '#bfe3ff');
      sfx.shoot(); sfx.mine();
      hit(m, base * 0.85 ** i, null, 0, { power: 1.2 });
      if (alive(m)) A.stun(m, 0.35, 0.8);
      A.kick(0.16, i ? 0 : 0.05, i ? 0 : 2);
    }));
  }
  // ☄️ 별똥별: 가장 가까운 적(없으면 앞쪽)에 표시가 뜨고, 조금 뒤 별이 떨어져 넓게 터진다
  function castMeteor() {
    const t = aim(16);
    swing(1, 3); sfx.magic(); sfx.chargeTick(1);
    const d = fwd(); const R = 4.2;
    const c = t ? mpos(t, player.position.y) : V(player.position.x + d.x * 7, player.position.y, player.position.z + d.z * 7);
    const mark = new THREE.Group(); mark.position.copy(c).setY(c.y + 0.08);
    const edge = flat(new THREE.RingGeometry(R - 0.14, R, 48), glow('#ffd23f', 0.9));
    const fill = flat(new THREE.CircleGeometry(R, 40), glow('#ffb347', 0.2));
    mark.add(edge, fill); add(mark);
    const star = new THREE.Group();
    star.add(new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffc46a' })));
    star.add(new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), glow('#ff8a2a', 0.3)));
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.7, 6, 10, 1, true), glow('#ff9a3f', 0.35));
    tail.position.set(0, 3, 0); star.add(tail);
    const from = c.clone().add(V(7, 24, 4)); star.position.copy(from);
    star.quaternion.setFromUnitVectors(V(0, 1, 0), from.clone().sub(c).normalize());
    add(star);
    const mult = 3.0 + 0.2 * A.stat('int');
    eff(0.85, {
      tick: (k) => { fill.scale.setScalar(Math.max(0.01, k)); edge.material.opacity = 0.6 + Math.sin(k * 40) * 0.3; star.position.lerpVectors(from, c, k * k); },
      done: () => {
        ring(c.clone().setY(c.y + 0.1), '#ffd23f', 0.5, R + 1.4, 0.5, 0.22);
        ring(c.clone().setY(c.y + 0.12), '#ffffff', 0.3, R, 0.35, 0.1);
        A.burst(c.clone().setY(c.y + 0.5), '#ffb347', 26, 9); A.burst(c.clone().setY(c.y + 0.5), '#fff3c0', 12, 6);
        A.sparkFx(c.clone().setY(c.y + 1), '#ffd23f');
        const scorch = flat(new THREE.CircleGeometry(R * 0.8, 32), new THREE.MeshBasicMaterial({ color: '#2a1a10', transparent: true, opacity: 0.45, depthWrite: false }));
        scorch.position.copy(c).setY(c.y + 0.06); add(scorch);
        eff(1.6, { tick: (k) => { scorch.material.opacity = 0.45 * (1 - k); }, dispose: () => free(scorch) });
        let n = 0;
        for (const m of [...monsters]) {
          if (!alive(m)) continue;
          const dx = m.position.x + DX - c.x; const dz = m.position.z - c.z; const dd = Math.hypot(dx, dz);
          if (dd > R + m.userData.radius * 0.5) continue;
          hit(m, mult, dd > 0.01 ? V(dx / dd, 0, dz / dd) : null, 12, { launch: 8, power: 3 });
          n += 1;
        }
        if (n) A.landHit(n, 0.12, 0.6, 6, 'heavy'); else { sfx.heavy(); A.kick(0.4, 0, 3); }
      },
      dispose: () => { free(mark); free(star); },
    });
  }

  // ================= 체술 =================
  // 💢 기합: 둘레의 적을 밀쳐 내고 8초 동안 공격 +30%
  let aura = null;
  function castRoar() {
    st.roar = 8;
    P.spinT = 0; swing(3, 3);
    sfx.spin(); sfx.heavy();
    ring(feet(), '#ff7a3a', 0.6, 6, 0.45, 0.14, 0.8);
    ring(feet(), '#ffd23f', 0.4, 4.4, 0.55, 0.08, 0.7);
    A.burst(feet(1.2), '#ff9a5a', 18, 8);
    A.floatText(feet(3.3), `💢 공격 +${Math.round(ROAR_ATK * 100)}%`, '#ffb38a', 1.2);
    A.kick(0.4, 0.06, 4);
    for (const m of [...monsters]) {
      const to = A.toLocal(m); const d = to.length();
      if (d > 5.6 + m.userData.radius * 0.5) continue;
      hit(m, 0.5, d > 0.01 ? to.normalize() : null, 22, { power: 1 });
      if (alive(m)) A.stun(m, 0.7, 1.2);
    }
    if (!aura) { aura = flat(new THREE.RingGeometry(0.95, 1.2, 40), glow('#ff7a3a', 0.6)); add(aura); }
  }
  // 🪨 무쇠 몸: 6초 동안 받는 피해가 크게 줄고 맞아도 안 밀린다
  let shell = null;
  function castIron() {
    st.iron = 6;
    sfx.mine(); sfx.land();
    ring(feet(), '#c8d0dc', 2.6, 0.9, 0.35, 0.2);
    A.burst(feet(1.2), '#c8d0dc', 12, 4);
    A.floatText(feet(3.3), '🪨 무쇠 몸', '#dfe6f0', 1.2);
    if (!shell) { shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 1), new THREE.MeshBasicMaterial({ color: '#aeb8c8', transparent: true, opacity: 0.22, depthWrite: false, wireframe: true })); add(shell); }
  }

  const CAST = { wave: castWave, flurry: castFlurry, guard: castGuard, flash: castFlash, quake: castQuake, heal: castHeal, frost: castFrost, orbit: castOrbit, chain: castChain, meteor: castMeteor, roar: castRoar, iron: castIron };
  function cast(id) { if (!CAST[id]) return false; P.work = null; CAST[id](); return true; }
  // 지금 쓰면 헛되는 기술은 기운·쿨타임을 쓰기 전에 알려 준다
  function blocked(id) {
    if (id === 'heal' && save.hp >= A.maxHp()) return '❤️ 체력이 가득해요';
    if (id === 'chain' && !A.nearestMonster(13)) return '🌩️ 가까이에 적이 없어요';
    return null;
  }
  // 맞았을 때: 받아치기 자세면 막고 되받아친다. 무쇠 몸이면 덜 아프고 안 밀린다
  function onHurt(from) {
    if (st.guard > 0 && from) { guardCounter(from); return { block: true, mul: 0, firm: true }; }
    if (st.iron > 0) { A.sparkFx(feet(1.3), '#c8d0dc'); return { block: false, mul: IRON_CUT, firm: true }; }
    return { block: false, mul: 1, firm: false };
  }
  const atkMul = () => (st.roar > 0 ? 1 + ROAR_ATK : 1);

  function update(dt, elapsed) {
    for (let i = effs.length - 1; i >= 0; i--) {
      const e = effs[i];
      e.t += dt;
      e.tick?.(Math.min(1, e.t / e.dur), dt, e);
      if (e.t >= e.dur) { effs.splice(effs.indexOf(e), 1); if (!e.cut) e.done?.(); e.dispose?.(); }
    }
    flurryStep(dt);
    st.guard = Math.max(0, st.guard - dt); st.roar = Math.max(0, st.roar - dt); st.iron = Math.max(0, st.iron - dt);
    if (shield) {
      shield.visible = st.guard > 0;
      if (shield.visible) { shield.position.copy(player.position).setY(player.position.y + 1.2); const k = st.guard / GUARD_T; shield.material.opacity = 0.12 + k * 0.2; shield.scale.setScalar(1 + Math.sin(elapsed * 22) * 0.03); }
    }
    if (aura) {
      aura.visible = st.roar > 0;
      if (aura.visible) { aura.position.copy(player.position).setY(player.position.y + 0.07); aura.rotation.z += dt * 2; aura.material.opacity = Math.min(0.6, st.roar) * (0.75 + Math.sin(elapsed * 9) * 0.25); if (Math.random() < dt * 5) A.burst(feet(0.3), '#ff9a5a', 1, 2.5); }
    }
    if (shell) {
      shell.visible = st.iron > 0;
      if (shell.visible) { shell.position.copy(player.position).setY(player.position.y + 1.25); shell.rotation.y += dt * 0.8; shell.material.opacity = Math.min(0.22, st.iron * 0.3); }
    }
  }
  // 던전을 드나들거나 쓰러졌을 때: 남은 이펙트·버프를 모두 치운다 (늦게 터질 피해도 취소)
  function clear() {
    for (const e of effs.splice(0)) { e.cut = true; e.dispose?.(); }
    st.guard = 0; st.roar = 0; st.iron = 0; st.flurry = null;
    for (const o of [shield, aura, shell]) if (o) o.visible = false;
  }

  // ================= ✨ 기술 창 =================
  let sel = null; // 바꿀 칸으로 고른 칸
  const panel = el('aside', 'panel side-panel hidden'); panel.id = 'skillPanel';
  const head = el('div', 'panel-head'); const h2 = el('h2', null, '✨ 기술'); const cnt = el('small'); h2.appendChild(cnt);
  const xBtn = el('button', 'x', '✕'); xBtn.type = 'button'; xBtn.addEventListener('click', () => toggle(false));
  head.append(h2, xBtn); const body = el('div'); panel.append(head, body);
  document.body.appendChild(panel);
  A.PANELS.push('skillPanel');
  const menu = document.querySelector('#invPanel .inv-menu');
  if (menu) {
    const b = el('button', 'mbtn', '✨'); b.type = 'button'; b.id = 'skillBtn'; b.title = isTouch ? '기술' : '기술 (N)'; b.appendChild(el('span', null, '기술'));
    b.addEventListener('click', () => toggle());
    const after = document.getElementById('statBtn');
    if (after) after.after(b); else menu.appendChild(b);
  }
  const isOpen = () => !panel.classList.contains('hidden');
  function toggle(show) { A.togglePanel('skillPanel', show); if (isOpen()) { sel = null; render(); } }
  function refresh() { if (isOpen()) render(); }
  const reqText = (S) => { const [k, v] = Object.entries(S.req)[0]; return `${A.STATS[k].name} Lv ${v}`; };
  const reqOk = (S) => { const [k, v] = Object.entries(S.req)[0]; return save.stats[k].lv >= v; };
  function pick(id, slotsRow) {
    if (!canEdit()) { A.toast('🔒 던전 안에서는 기술을 못 바꿔요. 밖에서 골라 와요.'); return; }
    const L = loadout();
    if (L.includes(id)) { if (sel != null && L[sel] !== id) equip(id, sel); else unequip(id); sel = null; sfx.sheathe(); render(); return; }
    const slot = sel ?? L.indexOf(null);
    if (slot < 0) { // 칸이 꽉 찼다: 바꿀 칸을 먼저 고르게 한다
      A.toast('칸이 꽉 찼어요. 위에서 바꿀 칸을 먼저 눌러요.');
      slotsRow.classList.remove('wiggle'); void slotsRow.offsetWidth; slotsRow.classList.add('wiggle');
      return;
    }
    equip(id, slot); sel = null; sfx.pickup(); render();
  }
  function render() {
    const L = loadout(); const edit = canEdit();
    const have = LEARNABLE.filter(owned).length;
    cnt.textContent = `${have}/${LEARNABLE.length}`;
    body.replaceChildren();
    const top = el('div', 'skp-top');
    const slots = el('div', 'skp-slots');
    const dash = el('div', 'skp-slot fixed', SKILLS.dash.icon); dash.title = '구르기는 언제나 쓸 수 있어요';
    if (!isTouch) dash.appendChild(el('kbd', null, 'Q'));
    slots.appendChild(dash);
    for (let i = 0; i < SLOTS; i++) {
      const id = L[i];
      const b = el('button', `skp-slot${id ? '' : ' empty'}${sel === i ? ' sel' : ''}`, id ? SKILLS[id].icon : '＋'); b.type = 'button';
      b.title = id ? SKILLS[id].name : '빈칸';
      if (keyOf(i)) b.appendChild(el('kbd', null, keyOf(i)));
      b.addEventListener('click', () => {
        if (!edit) { A.toast('🔒 던전 안에서는 기술을 못 바꿔요. 밖에서 골라 와요.'); return; }
        sel = sel === i ? null : i; render();
      });
      slots.appendChild(b);
    }
    top.appendChild(slots);
    const msg = !edit ? '🔒 던전 안에서는 못 바꿔요. 들어오기 전에 골라요.'
      : sel != null ? `${keyOf(sel) || '고른'} 칸에 넣을 기술을 아래에서 골라요.`
        : have === 0 ? '도장·도서관·체육관에서 기술을 배우면 여기에 끼울 수 있어요.'
          : `배운 기술 중 ${SLOTS}개만 골라 써요. 아래에서 눌러 끼우고 빼요.`;
    top.appendChild(el('p', edit ? null : 'lock', msg));
    body.appendChild(top);
    const list = el('div', 'skp-list');
    for (const C of SCHOOLS) {
      const ids = skillsAt(C.at);
      const hd = el('div', 'skp-set');
      hd.append(el('b', null, `${C.icon} ${C.name}`), el('i', null, `${C.where}에서 배워요 · ${ids.filter(owned).length}/${ids.length}`));
      list.appendChild(hd);
      for (const id of ids) {
        const S = SKILLS[id]; const own = owned(id); const slot = L.indexOf(id);
        const row = el('button', `skp-row${slot >= 0 ? ' eq' : ''}${own ? '' : ` lock${reqOk(S) ? ' ok' : ''}`}`); row.type = 'button';
        const tx = el('div', 'tx');
        tx.append(el('b', null, S.name), el('span', null, S.desc), el('small', null, `⏱ ${S.cd}초 · ⚡ ${S.en}`));
        const state = el('div', `st${slot >= 0 ? ' on' : ''}`, own ? (slot >= 0 ? `끼움 ${keyOf(slot)}`.trim() : '끼우기') : `🔒 ${reqText(S)}`);
        if (!own) state.appendChild(el('span', null, `✨ ${S.price}`));
        row.append(el('div', 'ic', S.icon), tx, state);
        row.addEventListener('click', () => { if (own) pick(id, slots); else A.guide(S.at, `${S.icon} ${S.name}: ${C.where}에서 배워요 (${reqText(S)})`); });
        list.appendChild(row);
      }
    }
    body.appendChild(list);
  }

  return {
    cast, blocked, update, clear, onHurt, atkMul,
    loadout, slotSkill, slotOf, keyOf, equip, unequip, learned, canEdit, toggle, refresh, isOpen,
    // 성장 창에 보여 줄 한 줄짜리 꼬리표들
    tags() {
      const L = loadout();
      const t = [`${SKILLS.dash.icon} ${SKILLS.dash.name}${isTouch ? '' : ' (Q)'}`];
      L.forEach((id, i) => t.push(id ? `${SKILLS[id].icon} ${SKILLS[id].name}${isTouch ? '' : ` (${SLOT_KEYS[i]})`}` : `＋ 빈칸${isTouch ? '' : ` (${SLOT_KEYS[i]})`}`));
      t.push(`배운 기술 ${LEARNABLE.filter(owned).length}/${LEARNABLE.length}`);
      return t;
    },
    // 테스트·확인용
    st, effs, healAmount,
  };
}
