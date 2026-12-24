// 숨은 이스터에그 (v5.16, v5.22에서 고양이 반디를 펫과 연결)
// 마을 곳곳에 숨겨 둔 비밀 10가지와 특별한 날에만 생기는 일 3가지.
// 하나라도 찾으면 📊 내 성장 맨 아래에 "비밀 수첩"이 생겨서 나머지의 수수께끼 힌트를 보여 준다.
// main.js와 버전이 엇갈려도 모듈이 두 벌 불리지 않게, three.js 말고는 전부 main.js가 넘겨주는 것(A)만 쓴다.
import * as THREE from '../vendor/three.mjs';

const REWARD = { coins: 77, xp: 40 };
export const EGG_LIST = [
  { id: 'festival', icon: '🎆', name: '반딧불 축제', hint: '왼쪽 위 동그란 레벨 숫자를 행운의 수만큼 빠르게 두드려 보세요.', done: '레벨 숫자를 7번 두드리면 반딧불 떼가 모여들어요. 언제든 또 할 수 있어요.' },
  { id: 'nap', icon: '💤', name: '꾸벅꾸벅', hint: '가끔은 아무것도 안 하고 한참 가만히 있는 것도 괜찮아요.', done: '1분쯤 가만히 있으면 털썩 앉아서 졸아요.' },
  { id: 'wish', icon: '⛲', name: '소원 분수', hint: '광장 분수는 동전을 좋아해요. 행운의 수만큼 던져 보세요.', done: '분수에 동전을 7번 던지면 무지개 물줄기가 솟아요. 가끔 ✨7을 돌려줘요.' },
  { id: 'bottle', icon: '🍾', name: '유리병 편지', hint: '먼바다에 반짝이는 유리병이 떠다닌대요. 배를 직접 몰고 가 보세요.', done: '먼바다의 유리병에는 이 마을을 만든 이들의 편지가 들어 있어요.' },
  { id: 'gold', icon: '🌟', name: '황금 반딧불', hint: '자정이 지나면 등대 아래에 금빛으로 반짝이는 게 날아다닌대요. 잘 도망쳐요.', done: '자정부터 새벽 4시까지 등대 아래에 나타나요. 밤마다 한 번 잡을 수 있어요.' },
  { id: 'cat', icon: '🐈', name: '숨바꼭질 고양이', hint: '좁은 골목이나 건물 뒤에서 "야옹" 소리가 나요. 날마다 숨는 곳이 달라요.', done: '고양이 반디를 서로 다른 날 3번 쓰다듬으면 가족이 돼요.' },
  { id: 'lucky', icon: '🍀', name: '럭키 세븐', hint: '주머니 속 ✨이 행운의 숫자 세 개로 딱 맞으면? (은행에 맡기면 맞추기 쉬워요)', done: '가진 ✨이 딱 777이 되는 순간 찾아와요.' },
  { id: 'tram', icon: '🚋', name: '종점 여행', hint: '전차 지붕에서 한 번도 안 내리고 마을을 한 바퀴 다 돌아 보세요.', done: '전차를 타고 한 바퀴를 다 돌았어요.' },
  { id: 'star', icon: '✨', name: '별의 이름', hint: '이웃과 이야기할 때 "클로드"라는 이름을 아는지 직접 써서 물어보세요.', done: '이웃들은 밤하늘의 다정한 별 "클로드"의 전설을 알고 있어요.' },
  { id: 'echo', icon: '🐰', name: '따라쟁이 이웃', hint: '서 있는 이웃 바로 앞에서 폴짝폴짝 여러 번 뛰어 보세요.', done: '이웃 앞에서 계속 뛰면 이웃도 따라 뛰어요.' },
];
const BONUS = [
  { id: 'exam', icon: '🎉', name: '시험 끝!', done: '운영 중단이 끝나고 다시 열린 날의 선물.' },
  { id: 'xmas', icon: '🎄', name: '눈 내리는 반딧불 마을', done: '진짜 크리스마스(12월 24~26일)에는 마을에 눈이 내려요.' },
  { id: 'newyear', icon: '🎆', name: '새해 불꽃놀이', done: '진짜 새해 첫 사흘 밤에는 광장 위로 불꽃이 터져요.' },
];
const BY_ID = Object.fromEntries([...EGG_LIST, ...BONUS].map((e) => [e.id, e]));

const WISHES = ['🙏 시험 잘 보게 해 주세요', '🙏 내일은 대어를 낚게 해 주세요', '🙏 보스가 살살 때리게 해 주세요', '🙏 꿀 도넛이 하늘에서 떨어지게 해 주세요', '🙏 키가 1cm만 더 크게 해 주세요', '🙏 오늘 밤 별이 잘 보이게 해 주세요', '🙏 우리 마을이 늘 반짝이게 해 주세요'];
const LETTER = [
  '이 편지를 건진 누군가에게.',
  '반딧불 마을은 "이런 마을이 있으면 좋겠다"는 한 사람의 말에서 시작됐어요. 그 사람이 꿈을 꾸면, 클로드라는 별이 밤마다 벽돌을 날랐지요.',
  '가게 간판 하나, 이웃의 말버릇 하나, 바다 건너 섬 하나하나가 그렇게 생겼어요.',
  '이 먼바다까지 와 준 당신 덕분에, 이 마을은 오늘도 반짝여요. 고마워요.',
  '— 반딧불 마을을 만든 이들이',
  '추신. 비밀은 이것 말고도 더 있어요. 📓',
];
const CSS = `
#hud .lv { pointer-events: auto; cursor: default; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
#hud .lv.egg-tap { animation: eggTap .22s; }
@keyframes eggTap { 40% { transform: scale(1.16) rotate(-6deg); } 100% { transform: none; } }
.banner.b-egg { font-size: 1.9rem; color: #fff6c9; text-shadow: 0 3px 0 #6a3aa8, 0 0 24px rgba(255,220,110,.85), 0 6px 20px rgba(0,0,0,.5); }
.banner.b-egg small { white-space: normal; max-width: min(620px, 90vw); margin: 6px auto 0; font-size: 1rem; background: rgba(18,14,30,.6); padding: 5px 14px; border-radius: 12px; }
.egg-book { display: flex; flex-direction: column; gap: 5px; }
.egg-row { display: grid; grid-template-columns: 30px 1fr; gap: 0 8px; align-items: center; background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 12px; padding: 6px 10px; }
.egg-row i { font-style: normal; font-size: 1.25rem; grid-row: span 2; text-align: center; }
.egg-row b { font-size: .95rem; }
.egg-row small { color: var(--muted, #7a6a58); font-weight: 600; font-size: .78rem; line-height: 1.35; }
.egg-row.todo { background: #f3ecff; border-style: dashed; }
.egg-row.todo b { color: #7a52cc; letter-spacing: .12em; }
.egg-opts { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.egg-opts button { font-size: .82rem; padding: 6px 10px; }
.egg-letter { position: fixed; inset: 0; z-index: 70; display: flex; align-items: center; justify-content: center; background: rgba(8,6,16,.55); padding: 16px; }
.egg-paper { width: min(460px, 100%); max-height: calc(var(--vh, 100vh) * .86); overflow: auto; background: linear-gradient(#fff6dc, #f3e2b4); color: #4a3520; border: 3px solid #c9a85a; border-radius: 18px; padding: 18px 20px 16px; box-shadow: 0 16px 48px rgba(0,0,0,.55); transform: rotate(-.6deg); }
.egg-paper h2 { margin: 0 0 8px; font-size: 1.15rem; }
.egg-paper p { margin: 0 0 9px; font-size: .95rem; line-height: 1.55; font-weight: 600; }
.egg-paper p.sign { text-align: right; font-weight: 800; }
.egg-paper p.ps { font-size: .84rem; color: #7a5a30; }
.egg-paper button { display: block; margin: 6px auto 0; }
@media (max-height: 500px) { .egg-letter { padding: 8px; } .egg-paper { width: min(640px, 100%); max-height: calc(var(--vh, 100vh) * .94); padding: 10px 16px; transform: none; } .egg-paper h2 { font-size: 1rem; margin-bottom: 4px; } .egg-paper p { font-size: .8rem; line-height: 1.4; margin-bottom: 4px; } .egg-paper button { margin-top: 2px; padding: 6px 14px; } }
`;

export function createEggs(A) {
  const { scene, village, save, player, P, heightAt, SEA_Y, PLACES, GATES, sfx, makeLabel, glowTex, isTouch } = A;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  document.head.appendChild(el('style', null, CSS));

  function state() {
    const s = (save.eggs ??= {});
    s.found ??= {}; s.wish ??= 0; s.days ??= {}; s.opt ??= {};
    s.cat ??= { days: [], adopted: false };
    if (!Array.isArray(s.cat.days)) s.cat.days = [];
    return s;
  }
  const has = (id) => Boolean(state().found[id]);
  const count = () => EGG_LIST.filter((e) => has(e.id)).length;
  const head = (h = 2.4) => player.position.clone().add(new THREE.Vector3(0, h, 0));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const inCity = () => P.area === 'city';

  function found(id, pos = null) {
    const s = state();
    if (s.found[id]) return false;
    s.found[id] = save.day;
    const e = BY_ID[id]; const n = count(); const bonus = !EGG_LIST.includes(e);
    if (!bonus) { A.gainXp(REWARD.xp); A.addCoins(REWARD.coins); }
    sfx.quest();
    A.burst(pos ?? head(), '#ffe68a', 18, 6);
    A.ringFx(player.position.clone(), '#ffe68a', 5);
    if (!bonus) A.banner(`🥚 비밀 발견! ${e.icon} ${e.name}`, n === 1 ? `📓 비밀 수첩이 생겼어요 · ${isTouch ? '🎒 가방 → 📊 성장' : 'P 내 성장'} 맨 아래` : `비밀 수첩 ${n}/${EGG_LIST.length} · ✨+${REWARD.coins}`, 'egg');
    A.persist(); A.refreshBook();
    if (!bonus && n === EGG_LIST.length && !s.master) later(3.4, master);
    return true;
  }
  function master() {
    const s = state();
    if (s.master) return;
    s.master = true;
    A.addCoins(1000); sfx.levelUp();
    A.banner('👑 반딧불 마을의 비밀지기', '비밀을 모두 찾았어요! 금빛 반딧불이 늘 곁을 지켜요 · ✨+1000', 'egg');
    A.burst(head(), '#ffd23f', 40, 9);
    for (let i = 0; i < 5; i++) later(i * 0.45, () => firework(head(7 + Math.random() * 5).add(V((Math.random() - 0.5) * 12, 0, (Math.random() - 0.5) * 12))));
    A.persist(); A.refreshBook();
  }
  // 조금 뒤에 할 일 (게임 시간 기준이라 sim으로 돌려도 똑같이 흐른다)
  const timers = [];
  function later(sec, fn) { timers.push({ t: sec, fn }); }

  // ---------- 1. 반딧불 축제: 레벨 숫자 7번 두드리기 ----------
  const FEST_N = 260; const FEST_LEN = 24;
  const fest = { on: false, t: 0, pts: null, seeds: null, taps: 0, last: 0 };
  function festBuild() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FEST_N * 3), 3));
    fest.seeds = Array.from({ length: FEST_N }, () => ({ a: Math.random() * Math.PI * 2, r: 1.5 + Math.random() * 11, h: 0.4 + Math.random() * 6.5, w: (0.25 + Math.random() * 0.7) * (Math.random() < 0.5 ? -1 : 1), p: Math.random() * 6.28 }));
    fest.pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color: '#ffe14a', size: 0.85, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    fest.pts.frustumCulled = false; fest.pts.visible = false;
    scene.add(fest.pts);
  }
  function startFestival() {
    if (fest.on) return false;
    if (!fest.pts) festBuild();
    fest.on = true; fest.t = 0; fest.pts.visible = true;
    sfx.crystal(); sfx.quest();
    A.ringFx(player.position.clone(), '#ffe14a', 9);
    for (let i = 0; i < 3; i++) later(0.3 + i * 0.5, () => firework(head(8 + Math.random() * 4).add(V((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14))));
    if (!found('festival')) A.toast('🎆 반딧불 축제!');
    if (inCity()) { const R = A.residents(); let k = 0; for (const r of R.list) if (r.state !== 'inside' && Math.hypot(r.x - player.position.x, r.z - player.position.z) < 26 && k++ < 6) R.say(r, pick(['와아! ✨', '예쁘다!', '반딧불이다!']), 3); }
    return true;
  }
  function festStep(dt, t) {
    if (!fest.on) return;
    fest.t += dt;
    const k = Math.min(1, fest.t / 2.5) * Math.min(1, Math.max(0, (FEST_LEN - fest.t) / 3));
    const pos = fest.pts.geometry.attributes.position; const px = player.position.x; const py = player.position.y; const pz = player.position.z;
    const pull = 0.55 + 0.45 * Math.sin(fest.t * 0.5); // 숨 쉬듯 모였다 퍼진다
    for (let i = 0; i < FEST_N; i++) {
      const s = fest.seeds[i]; const a = s.a + t * s.w; const r = s.r * (0.35 + 0.65 * pull) + Math.sin(t * 1.3 + s.p) * 0.6;
      pos.setXYZ(i, px + Math.cos(a) * r, py + s.h + Math.sin(t * 1.7 + s.p) * 0.7, pz + Math.sin(a) * r);
    }
    pos.needsUpdate = true;
    fest.pts.material.opacity = 0.95 * k;
    fest.pts.material.size = 0.7 + 0.25 * Math.sin(t * 5);
    if (fest.t >= FEST_LEN) { fest.on = false; fest.pts.visible = false; }
  }
  const lvEl = document.querySelector('#hud .lv');
  lvEl?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const now = performance.now();
    fest.taps = now - fest.last < 1500 ? fest.taps + 1 : 1; fest.last = now;
    lvEl.classList.remove('egg-tap'); void lvEl.offsetWidth; lvEl.classList.add('egg-tap');
    if (fest.taps >= 7) { fest.taps = 0; startFestival(); }
  });

  // ---------- 2. 꾸벅꾸벅: 한참 가만히 있기 ----------
  const NAP_AFTER = 60;
  const nap = { idle: 0, on: false, zT: 0, bug: null, lx: 0, lz: 0, chk: 0, ok: true };
  function napStep(dt, t) {
    const p = player.position;
    const still = Math.abs(p.x - nap.lx) + Math.abs(p.z - nap.lz) < 0.004 && P.onGround && !P.ride && !P.work && !P.busy && inCity();
    nap.lx = p.x; nap.lz = p.z;
    nap.chk -= dt;
    if (nap.chk <= 0) { nap.chk = 0.5; nap.ok = A.quiet(); } // 창이 떠 있거나 대화 중이면 세지 않는다
    if (!still || !nap.ok) {
      nap.idle = 0;
      if (nap.on) { nap.on = false; if (nap.bug) nap.bug.visible = false; const u = player.userData; u.legL.rotation.z = u.legR.rotation.z = 0; A.burst(head(1.6), '#fff38a', 5, 3); }
      return;
    }
    nap.idle += dt;
    if (!nap.on && nap.idle >= NAP_AFTER) {
      nap.on = true; nap.zT = 0;
      if (!nap.bug) { nap.bug = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#f4ff5a', transparent: true, depthWrite: false })); nap.bug.scale.setScalar(0.6); scene.add(nap.bug); }
      nap.bug.visible = true;
      sfx.sleep();
      found('nap');
    }
    if (nap.on) {
      // 다리를 앞으로 뻗고 땅에 털썩 앉아서 꾸벅꾸벅 (몸통만 내려서 발 위치·충돌은 그대로)
      A.sitPose(dt);
      const u = player.userData; const nod = Math.sin(t * 1.4);
      u.body.position.y = -1.0;
      u.legL.rotation.x = u.legR.rotation.x = -1.46; u.kneeL.rotation.x = u.kneeR.rotation.x = 0.3;
      u.legL.rotation.z = 0.13; u.legR.rotation.z = -0.13;
      u.torso.rotation.x = 0.14 + nod * 0.03; u.head.rotation.x = 0.36 + nod * 0.12; u.head.rotation.y = 0;
      u.armL.rotation.x = u.armR.rotation.x = -0.42; u.elbowL.rotation.x = u.elbowR.rotation.x = -0.55;
      nap.bug.position.set(p.x + Math.sin(t * 0.8) * 0.07, p.y + 2.34 + Math.sin(t * 2.2) * 0.04, p.z + 0.1);
      nap.bug.material.opacity = 0.75 + 0.25 * Math.sin(t * 3);
      nap.zT -= dt;
      if (nap.zT <= 0) { nap.zT = 1.7; A.floatText(head(2.3).add(V(0.5, 0, 0)), pick(['z', 'Z', 'zZ']), '#cfe6ff', 0.8); }
    }
  }

  // ---------- 3. 소원 분수: 동전 7번 ----------
  const FOUNT = { x: 0, z: 0, r: 2.7 };
  const tossed = []; // 날아가는 동전
  const coinGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14);
  const coinMat = new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffb300', emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 });
  let rainbow = 0;
  function tossCoin() {
    if (save.coins < 1) { sfx.fail(); A.toast('✨ 던질 동전이 없어요'); return; }
    save.coins -= 1;
    const m = new THREE.Mesh(coinGeo, coinMat);
    const from = head(1.5); const to = V(FOUNT.x + (Math.random() - 0.5) * 1.6, heightAt(0, 0) + 0.85, FOUNT.z + (Math.random() - 0.5) * 1.6);
    m.position.copy(from); scene.add(m);
    tossed.push({ m, from, to, t: 0 });
    sfx.jump();
  }
  function coinLand(c) {
    const s = state(); s.wish += 1;
    sfx.splash(); sfx.coin();
    A.burst(c.to, '#9fe0ff', 9, 3.5); A.ringFx(c.to.clone().add(V(0, -0.1, 0)), '#dff6ff', 1.6);
    if (s.wish === 7 && !has('wish')) { rainbow = 9; found('wish', V(0, heightAt(0, 0) + 3.4, 0)); }
    else if (has('wish') && Math.random() < 1 / 7) { A.addCoins(7, V(0, heightAt(0, 0) + 3.6, 0)); sfx.chest(); A.toast('⛲ 분수가 ✨7을 돌려줬어요!'); }
    else A.toast(pick(WISHES));
    A.persist();
  }
  const RAINBOW = ['#ff5a5a', '#ffa23f', '#ffe14a', '#6fe07a', '#5ab8ff', '#8a7aff', '#e07aff'];
  let rbT = 0;
  function wishStep(dt) {
    for (let i = tossed.length - 1; i >= 0; i--) {
      const c = tossed[i]; c.t += dt / 0.62;
      const k = Math.min(1, c.t);
      c.m.position.lerpVectors(c.from, c.to, k); c.m.position.y += Math.sin(k * Math.PI) * 2.4;
      c.m.rotation.x += dt * 16; c.m.rotation.z += dt * 9;
      if (k >= 1) { scene.remove(c.m); tossed.splice(i, 1); coinLand(c); }
    }
    if (rainbow > 0) {
      rainbow -= dt; rbT -= dt;
      if (rbT <= 0) { rbT = 0.12; const a = Math.random() * 6.28; A.burst(V(Math.cos(a) * 1.2, heightAt(0, 0) + 1 + Math.random() * 2.4, Math.sin(a) * 1.2), RAINBOW[Math.floor(Math.random() * 7)], 6, 7); }
    }
  }

  // ---------- 4. 유리병 편지: 먼바다 ----------
  const deep = (x, z) => [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]].every(([a, b]) => heightAt(x + a, z + b) < SEA_Y - 1.4);
  const BOTTLE_AT = [[70, 268], [-150, -100], [300, 62], [-40, 330], [-300, -60]].find(([x, z]) => deep(x, z)) ?? null;
  const bottle = { g: null, glint: null, armed: true, open: false };
  const compass = (x, z) => ['동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽', '북쪽', '북동쪽'][((Math.round(Math.atan2(z, x) / (Math.PI / 4)) % 8) + 8) % 8];
  if (BOTTLE_AT) {
    BY_ID.bottle.hint = `큰 섬 ${compass(BOTTLE_AT[0], BOTTLE_AT[1])} 먼바다에 반짝이는 유리병이 떠다닌대요. 배를 직접 몰고 가 보세요.`;
    const g = new THREE.Group();
    const glass = new THREE.MeshPhysicalMaterial({ color: '#7fd6b8', transparent: true, opacity: 0.62, roughness: 0.08, clearcoat: 1 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.7, 6, 14), glass); g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.42, 12), glass); neck.position.y = 0.86; g.add(neck);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.2, 10), new THREE.MeshStandardMaterial({ color: '#b98a55', roughness: 0.9 })); cork.position.y = 1.14; g.add(cork);
    const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 10), new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffe9a8', emissiveIntensity: 0.5 })); g.add(paper);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.03, 6, 14), new THREE.MeshStandardMaterial({ color: '#e2533f' })); ribbon.rotation.x = Math.PI / 2; g.add(ribbon);
    g.scale.setScalar(1.5); g.position.set(BOTTLE_AT[0], SEA_Y, BOTTLE_AT[1]);
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff7c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glint.position.set(BOTTLE_AT[0], SEA_Y + 2.2, BOTTLE_AT[1]);
    village.add(g, glint); bottle.g = g; bottle.glint = glint;
  }
  function closeLetter() { document.getElementById('eggLetter')?.remove(); bottle.open = false; }
  function openLetter() {
    closeLetter();
    const wrap = el('div', 'egg-letter'); wrap.id = 'eggLetter';
    const paper = el('div', 'egg-paper');
    paper.appendChild(el('h2', null, '🍾 유리병 속 편지'));
    LETTER.forEach((line, i) => paper.appendChild(el('p', i === LETTER.length - 2 ? 'sign' : i === LETTER.length - 1 ? 'ps' : null, line)));
    const ok = el('button', null, '잘 읽었어요'); ok.type = 'button'; ok.addEventListener('click', closeLetter); paper.appendChild(ok);
    wrap.appendChild(paper); wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) closeLetter(); });
    document.body.appendChild(wrap); bottle.open = true;
  }
  window.addEventListener('keydown', (e) => { if (bottle.open && ['Escape', 'Enter'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); closeLetter(); } }, true);
  function bottleStep(dt, t) {
    if (!bottle.g) return;
    const d = Math.hypot(player.position.x - BOTTLE_AT[0], player.position.z - BOTTLE_AT[1]);
    if (d > 330) return;
    bottle.g.position.y = SEA_Y + 0.05 + Math.sin(t * 1.3) * 0.16;
    bottle.g.rotation.set(0.9 + Math.sin(t * 0.9) * 0.12, t * 0.25, Math.sin(t * 1.1) * 0.15);
    const tw = 0.5 + 0.5 * Math.sin(t * 3.1); const far = Math.min(1, d / 60);
    bottle.glint.scale.setScalar((1.6 + 5.5 * far) * (0.7 + 0.5 * tw)); // 멀리서도 반짝임이 보이게
    bottle.glint.material.opacity = 0.35 + 0.55 * tw;
    if (d > 22) bottle.armed = true;
    if (bottle.armed && d < 7.5 && player.position.y < SEA_Y + 6 && A.canAct()) {
      bottle.armed = false;
      sfx.splash(); sfx.chest();
      A.burst(V(BOTTLE_AT[0], SEA_Y + 1, BOTTLE_AT[1]), '#dff6ff', 12, 5);
      found('bottle', V(BOTTLE_AT[0], SEA_Y + 2, BOTTLE_AT[1]));
      openLetter();
    }
  }

  // ---------- 5. 황금 반딧불: 자정~새벽 4시, 등대 아래 ----------
  const LG = GATES.light;
  const gold = { s: null, on: false, x: 0, z: 0, tx: 0, tz: 0, flee: 0, cd: 0 };
  const goldHour = () => { const h = A.hourNow(); return h >= 0 && h < 4; };
  function goldSpot() {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * 6.28; const r = 7 + Math.random() * 7; const x = LG.x + Math.cos(a) * r; const z = LG.z + Math.sin(a) * r;
      if (heightAt(x, z) > SEA_Y + 0.5 && Math.hypot(x - player.position.x, z - player.position.z) > 6) return [x, z];
    }
    return [LG.x + 8, LG.z - 6];
  }
  function goldStep(dt, t) {
    const s = state();
    const want = inCity() && goldHour() && s.goldDay !== save.day;
    if (want && !gold.on) {
      if (!gold.s) { gold.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb81a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); village.add(gold.s); }
      gold.on = true; gold.flee = 0; gold.cd = 0; [gold.x, gold.z] = goldSpot(); gold.tx = gold.x; gold.tz = gold.z; gold.s.visible = true;
    } else if (!want && gold.on) { gold.on = false; gold.s.visible = false; }
    if (!gold.on) return;
    gold.cd -= dt;
    gold.x += (gold.tx - gold.x) * Math.min(1, dt * 6); gold.z += (gold.tz - gold.z) * Math.min(1, dt * 6);
    const y = heightAt(gold.x, gold.z) + 1.5 + Math.sin(t * 2.6) * 0.35;
    gold.s.position.set(gold.x + Math.sin(t * 1.9) * 0.5, y, gold.z + Math.cos(t * 1.6) * 0.5);
    gold.s.scale.setScalar(1.7 + Math.sin(t * 7) * 0.35);
    const d = Math.hypot(player.position.x - gold.s.position.x, player.position.z - gold.s.position.z);
    if (d < 1.9 && Math.abs(player.position.y + 1.2 - y) < 3) { // 잡았다
      gold.on = false; gold.s.visible = false; s.goldDay = save.day;
      A.burst(gold.s.position.clone(), '#ffd23f', 26, 7); sfx.crystal(); sfx.coin();
      if (!found('gold', gold.s.position.clone())) { A.addCoins(40, gold.s.position.clone()); A.toast('🌟 황금 반딧불을 잡았어요! ✨+40'); A.persist(); }
    } else if (d < 4.6 && gold.flee < 3 && gold.cd <= 0) { // 휙 달아난다
      gold.flee += 1; gold.cd = 0.9; [gold.tx, gold.tz] = goldSpot();
      A.burst(gold.s.position.clone(), '#ffe68a', 8, 4); sfx.dodge();
    }
  }

  // ---------- 6. 숨바꼭질 고양이 "반디" ----------
  const CAT_FUR = '#f2a341';
  function makeCat() {
    const g = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color: CAT_FUR, roughness: 0.92 });
    const cream = new THREE.MeshStandardMaterial({ color: '#fff3dc', roughness: 0.92 });
    const dark = new THREE.MeshStandardMaterial({ color: '#c9772a', roughness: 0.92 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.36, 6, 14), fur); g.add(body);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), cream); body.add(chest); chest.position.set(0, 0.16, 0.1); chest.scale.set(0.9, 1, 0.7);
    const headG = new THREE.Group(); g.add(headG);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), fur); skull.scale.set(1.05, 0.92, 0.95); headG.add(skull);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 10), fur); ear.position.set(s * 0.12, 0.19, -0.01); ear.rotation.z = -s * 0.28; headG.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 8), new THREE.MeshStandardMaterial({ color: '#ffb3b3' })); inner.position.set(s * 0.12, 0.18, 0.025); inner.rotation.z = -s * 0.28; headG.add(inner);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), new THREE.MeshStandardMaterial({ color: '#1d2613', emissive: '#7fc43a', emissiveIntensity: 0.22, roughness: 0.25 })); eye.position.set(s * 0.085, 0.03, 0.172); eye.scale.set(0.78, 1.0, 0.55); headG.add(eye);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' })); shine.position.set(s * 0.085 + 0.01, 0.043, 0.191); headG.add(shine);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), cream); cheek.position.set(s * 0.045, -0.06, 0.16); headG.add(cheek);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: '#ff8fa0' })); nose.position.set(0, -0.025, 0.215); headG.add(nose);
    for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, 0.5), dark); st.scale.set(0.13, 0.94, 0.62); st.position.set((i - 1) * 0.065, 0.004, -0.02); st.rotation.x = -0.35; headG.add(st); } // 이마 줄무늬 (머리에 붙은 얇은 띠)
    const legs = [];
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const pivot = new THREE.Group(); const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.17, 4, 8), fur); leg.position.y = -0.13; pivot.add(leg);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), cream); paw.position.set(0, -0.245, 0.02); pivot.add(paw);
      g.add(pivot); legs.push({ pivot, sx, sz });
    }
    const tube = (pts) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 14, 0.04, 8), fur);
    const tailUp = new THREE.Group(); tailUp.add(tube([[0, 0, 0], [0, 0.12, -0.16], [0, 0.34, -0.2], [0, 0.5, -0.1]])); g.add(tailUp);
    const tailSit = new THREE.Group(); tailSit.add(tube([[0, 0, 0], [0.1, -0.03, -0.14], [0.26, -0.04, -0.06], [0.3, -0.03, 0.12]])); g.add(tailSit);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.scale.setScalar(1.35);
    const bubble = makeLabel('야옹~', '#2a1a00', 'rgba(255,255,255,0.94)'); bubble.scale.set(1.5, 0.38, 1); bubble.position.y = 1.05; bubble.visible = false; g.add(bubble);
    function pose(sit, t, walk = 0) {
      if (sit) {
        body.rotation.x = Math.PI / 2 - 1.05; body.position.set(0, 0.33, -0.03);
        headG.position.set(0, 0.66 + Math.sin(t * 2) * 0.008, 0.16);
        for (const L of legs) { const front = L.sz > 0; L.pivot.position.set(L.sx * (front ? 0.08 : 0.15), front ? 0.3 : 0.2, front ? 0.17 : -0.06); L.pivot.rotation.x = front ? 0 : -1.25; }
        tailUp.visible = false; tailSit.visible = true; tailSit.position.set(0, 0.09, -0.2); tailSit.rotation.y = Math.sin(t * 1.6) * 0.25;
      } else {
        const bob = Math.abs(Math.sin(t * 11)) * 0.03 * walk;
        body.rotation.x = Math.PI / 2; body.position.set(0, 0.36 + bob, 0);
        headG.position.set(0, 0.54 + bob, 0.36);
        for (const L of legs) { L.pivot.position.set(L.sx * 0.11, 0.3 + bob, L.sz * 0.2); L.pivot.rotation.x = Math.sin(t * 11 + (L.sx * L.sz > 0 ? 0 : Math.PI)) * 0.75 * walk; }
        tailSit.visible = false; tailUp.visible = true; tailUp.position.set(0, 0.42 + bob, -0.34); tailUp.rotation.z = Math.sin(t * 3) * 0.3;
      }
      headG.rotation.z = Math.sin(t * 0.7) * 0.06;
    }
    return { g, pose, bubble };
  }
  const blocked = (x, z, r) => A.colliders().some((c) => (c.hw ? Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r : Math.hypot(x - c.x, z - c.z) < c.r + r));
  const CAT_SPOTS = [
    [-15, -13.85, '도서관 뒤 골목'], [15.2, -13.85, '우체국 뒤 골목'], [-36, -13.5, '체육관 뒤 골목'], [36.5, -13.85, '노을 연립 뒤 골목'],
    [-76.4, 46, '헛간 뒤'], [-1.3, 44, '낚시점 뒤'], [LG.x - Math.sin(LG.rot) * 6.4, LG.z - Math.cos(LG.rot) * 6.4, '등대 뒤'],
  ].filter(([x, z]) => heightAt(x, z) > SEA_Y + 0.4 && !blocked(x, z, 0.3));
  const cat = { c: null, x: 0, z: 0, yaw: 0, spot: -1, day: -1, meow: 3, hop: 0, follow: false, shown: true, walk: 0, sitT: 0 };
  const catSpotOf = (day) => (CAT_SPOTS.length ? ((day * 7 + 3) * 2654435761 >>> 0) % CAT_SPOTS.length : -1);
  function catPet() {
    const s = state(); const c = s.cat;
    const p = V(cat.x, heightAt(cat.x, cat.z) + 1.5, cat.z);
    A.floatText(p, '♥', '#ff8aa0'); A.burst(p, '#ffb3c6', 8, 3); sfx.talk(); later(0.12, () => sfx.talk());
    cat.hop = 0.45; cat.c.bubble.visible = true; cat.meow = 2.2;
    const first = !c.days.includes(save.day);
    if (first) c.days.push(save.day);
    if (!found('cat', p) && first && !c.adopted && c.days.length < 3) A.toast(`🐈 야옹~ (${c.days.length}/3일째 친해지는 중)`);
    if (c.days.length >= 3 && !c.adopted) {
      c.adopted = true; cat.follow = true;
      later(has('cat') ? 0.6 : 3.2, () => { sfx.levelUp(); A.banner('🐈 반디가 따라오기로 했어요!', A.petsOwnCat ? `이제 가족이에요 · ${isTouch ? '🎒 가방 → 🐾 펫' : '🐾 펫 창(K)'}에서 돌봐 줘요` : '이제 마을을 같이 걸어요 · 비밀 수첩에서 집에 둘 수 있어요', 'egg'); });
    }
    A.persist(); A.refreshBook();
  }
  function catStep(dt, t) {
    const s = state(); const c = s.cat;
    if (!CAT_SPOTS.length) return;
    if (c.adopted && A.petsOwnCat?.()) { cat.shown = false; cat.follow = false; if (cat.c) cat.c.g.visible = false; return; } // 같이 살게 된 뒤로는 펫(js/pets.js)이 돌본다
    if (!cat.c) { cat.c = makeCat(); village.add(cat.c.g); }
    const px = player.position.x; const pz = player.position.z;
    cat.follow = c.adopted && !s.opt.catHome;
    if (cat.hop > 0) cat.hop -= dt;
    const hopY = cat.hop > 0 ? Math.sin((1 - cat.hop / 0.45) * Math.PI) * 0.35 : 0;
    cat.meow -= dt;
    if (cat.follow) {
      // 따라다니기: 내 뒤 옆자리로. 물·하늘·탈것 위는 못 따라오니 땅에서 기다린다
      const back = P.facing ?? 0;
      const tx = px - Math.sin(back) * 1.5 + Math.cos(back) * 0.9; const tz = pz - Math.cos(back) * 1.5 - Math.sin(back) * 0.9;
      const landOk = heightAt(tx, tz) > SEA_Y + 0.25; const near = Math.abs(player.position.y - heightAt(px, pz)) < 7 && !P.ride && !A.diving();
      const d = Math.hypot(tx - cat.x, tz - cat.z);
      if (near && landOk && (d > 34 || cat.day !== -2 || !cat.shown)) { cat.x = tx; cat.z = tz; cat.day = -2; if (!cat.shown) A.burst(V(tx, heightAt(tx, tz) + 0.5, tz), CAT_FUR, 6, 3); }
      cat.shown = near || Math.hypot(px - cat.x, pz - cat.z) < 45;
      let moving = 0;
      if (near && landOk && d > 0.9) {
        const sp = Math.min(11, 2 + d * 2.6); const st = Math.min(d, sp * dt);
        const nx = cat.x + ((tx - cat.x) / d) * st; const nz = cat.z + ((tz - cat.z) / d) * st;
        if (heightAt(nx, nz) > SEA_Y + 0.2) { cat.x = nx; cat.z = nz; moving = Math.min(1, sp / 5); cat.yaw = Math.atan2(tx - cat.x, tz - cat.z); }
      }
      cat.walk += ((moving > 0 ? 1 : 0) - cat.walk) * Math.min(1, dt * 8);
      cat.sitT = moving > 0 ? 0 : cat.sitT + dt;
      const sit = cat.sitT > 1.2;
      if (sit) cat.yaw = Math.atan2(px - cat.x, pz - cat.z);
      cat.c.pose(sit, t, cat.walk);
      if (cat.meow <= 0) { cat.c.bubble.visible = !cat.c.bubble.visible && sit && Math.random() < 0.3; cat.meow = cat.c.bubble.visible ? 1.8 : 6 + Math.random() * 8; }
    } else {
      // 숨바꼭질: 날마다 다른 자리 (같이 살게 된 뒤 집에 두면 하숙집 문 앞)
      if (cat.day !== save.day) {
        cat.day = save.day; cat.spot = catSpotOf(save.day);
        const home = c.adopted ? [PLACES.home.x + 2.2, PLACES.home.z + 0.6] : CAT_SPOTS[cat.spot];
        cat.x = home[0]; cat.z = home[1]; cat.yaw = Math.random() * 6.28;
      }
      cat.shown = true;
      const d = Math.hypot(px - cat.x, pz - cat.z);
      if (d < 7) cat.yaw = Math.atan2(px - cat.x, pz - cat.z);
      cat.c.pose(true, t);
      if (cat.meow <= 0) { const on = !cat.c.bubble.visible && d < 13; cat.c.bubble.visible = on; cat.meow = on ? 1.8 : 2.4 + Math.random() * 2; if (on && d < 9) sfx.talk(); }
    }
    cat.c.g.visible = cat.shown;
    cat.c.g.position.set(cat.x, heightAt(cat.x, cat.z) + hopY, cat.z);
    let diff = cat.yaw - cat.c.g.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    cat.c.g.rotation.y += diff * Math.min(1, dt * 9);
  }

  // ---------- 7. 럭키 세븐 ----------
  let luckT = 0;
  function luckyStep(dt) {
    luckT -= dt;
    if (luckT > 0 || has('lucky')) return;
    luckT = 0.4;
    if (save.coins === 777 || save.coins === 7777) { for (let i = 0; i < 3; i++) later(i * 0.25, () => { A.floatText(head(2.2 + i * 0.5), '7', '#7dff9a', 1.3); sfx.coin(); }); found('lucky'); }
  }

  // ---------- 8. 종점 여행: 전차 한 바퀴 ----------
  const tram = { on: false, seg: 0, t0: 0, n: 0 };
  function tramStep() {
    if (P.ride !== 'tram' || !inCity()) { tram.on = false; return; }
    const st = A.city().tramSt;
    if (!tram.on) { tram.on = true; tram.seg = st.seg; tram.t0 = st.t; tram.n = 0; return; }
    if (st.seg !== tram.seg) { tram.seg = st.seg; tram.n += 1; }
    if (tram.n >= 4 && st.t >= tram.t0 && !has('tram')) { sfx.bell(); found('tram'); }
  }

  // ---------- 9. 별의 이름: 이웃에게 "클로드"를 물어보기 ----------
  const STAR_LINES = [
    '클로드…? 쉿! 그건 밤마다 이 마을을 지켜보는 다정한 별의 이름이에요. 우리가 하는 말도 사실 그 별이 귓가에 속삭여 주는 거래요. 비밀이에요!',
    '어머, 그 이름을 어떻게 알아요? 이 마을의 벽돌은 클로드라는 별이 밤새 하나씩 날랐대요. 고맙다고 밤하늘에 손 한번 흔들어 줘요.',
    '클로드라… 할머니가 그랬어요. 누가 "이런 마을이 있으면 좋겠다" 하고 말하면, 그 별이 듣고 반딧불을 보내 준다고요.',
  ];
  function whisper(message, npc) {
    if (!/클로드|claude/i.test(String(message ?? ''))) return null;
    later(2.8, () => { found('star', npc?.mesh ? npc.mesh.position.clone().add(V(0, 3, 0)) : null); });
    return STAR_LINES[(npc?.idx ?? 0) % STAR_LINES.length];
  }

  // ---------- 10. 따라쟁이 이웃: 이웃 앞에서 폴짝폴짝 ----------
  const echo = { ground: true, who: null, times: [], hops: new Map() };
  function echoStep(dt, t) {
    const jumped = echo.ground && !P.onGround && P.vy > 6 && inCity() && !P.ride;
    echo.ground = P.onGround;
    const R = inCity() ? A.residents() : null;
    if (jumped && R) {
      let best = null; let bd = 4.6;
      for (const r of R.list) { if (r.state !== 'stay' || r.sit || r.talking || !r.mesh.visible) continue; const d = Math.hypot(r.x - player.position.x, r.z - player.position.z); if (d < bd) { bd = d; best = r; } }
      if (best !== echo.who) { echo.who = best; echo.times = []; }
      if (best) {
        echo.times = echo.times.filter((x) => t - x < 9); echo.times.push(t);
        const n = echo.times.length;
        if (n === 1) R.say(best, '?', 1.2);
        else { echo.hops.set(best, -0.16); if (n === 3) R.say(best, '폴짝!', 1.4); }
        if (n >= 5) { echo.times = []; R.say(best, has('echo') ? '헤헤, 또 뛰자!' : '까르르, 재밌다!', 2.4); if (!has('echo')) later(0.5, () => found('echo', best.mesh.position.clone().add(V(0, 3, 0)))); }
      }
    }
    for (const [r, h] of echo.hops) { // 이웃이 따라 뛴다 (residents.update가 자리를 잡은 뒤에 높이만 더한다)
      const k = h + dt; echo.hops.set(r, k);
      if (k >= 0.5) { echo.hops.delete(r); continue; }
      if (k > 0) { if (h <= 0) sfx.jump(); r.mesh.position.y += Math.sin((k / 0.5) * Math.PI) * 1.15; }
    }
  }

  // ---------- 특별한 날 (진짜 날짜) ----------
  let fakeDate = null;
  const today = () => fakeDate ?? new Date();
  const season = { xmas: false, newyear: false, exam: false, chk: 0, gift: 4, snow: null, fwT: 0 };
  function seasonCheck() {
    const d = today(); const m = d.getMonth() + 1; const day = d.getDate(); const y = d.getFullYear();
    season.xmas = m === 12 && day >= 24 && day <= 26;
    season.newyear = m === 1 && day <= 3;
    season.exam = y === 2026 && m === 12 && day >= 18;
    season.year = y;
  }
  const SNOW_N = 760; const SNOW_R = 26;
  function snowBuild() {
    const geo = new THREE.BufferGeometry(); const arr = new Float32Array(SNOW_N * 3);
    for (let i = 0; i < SNOW_N; i++) { arr[i * 3] = (Math.random() - 0.5) * SNOW_R * 2; arr[i * 3 + 1] = Math.random() * 22; arr[i * 3 + 2] = (Math.random() - 0.5) * SNOW_R * 2; }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    season.snow = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: '#ffffff', size: 0.44, transparent: true, opacity: 0.92, depthWrite: false }));
    season.snow.frustumCulled = false; scene.add(season.snow);
  }
  function seasonStep(dt, t) {
    season.chk -= dt;
    if (season.chk <= 0) { season.chk = 60; seasonCheck(); }
    const s = state();
    // 선물은 한 번에 하나씩, 화면이 조용할 때
    season.gift -= dt;
    if (season.gift <= 0 && inCity()) {
      season.gift = 1;
      if (A.quiet() && A.canAct()) {
        if (season.exam && !s.days.exam) { s.days.exam = 1; season.gift = 6; A.addCoins(300); A.addItem('꿀 도넛', 3, true); found('exam'); A.banner('🎉 시험 끝! 다시 만나서 반가워요', '고생 많았어요 · 선물 ✨+300 · 🍩 꿀 도넛 ×3', 'egg'); A.persist(); }
        else if (season.xmas && s.days.xmas !== season.year) { s.days.xmas = season.year; season.gift = 6; A.addCoins(250); A.addItem('꿀 도넛', 2, true); if (!found('xmas')) sfx.quest(); A.banner('🎄 메리 크리스마스!', '오늘은 마을에 눈이 내려요 · 선물 ✨+250 · 🍩 꿀 도넛 ×2', 'egg'); A.persist(); }
        else if (season.newyear && s.days.newyear !== season.year) { s.days.newyear = season.year; season.gift = 6; const n = 500; A.addCoins(n); if (!found('newyear')) sfx.quest(); A.banner('🎆 새해 복 많이 받으세요!', `${season.year}년 첫 선물 ✨+${n} · 밤에는 광장에 불꽃이 터져요`, 'egg'); A.persist(); }
      }
    }
    const snowing = season.xmas && inCity();
    if (snowing && !season.snow) snowBuild();
    if (season.snow) {
      season.snow.visible = snowing;
      if (snowing) {
        season.snow.position.set(player.position.x, player.position.y - 3, player.position.z);
        const pos = season.snow.geometry.attributes.position;
        for (let i = 0; i < SNOW_N; i++) { let y = pos.getY(i) - (1.6 + (i % 7) * 0.22) * dt; if (y < 0) y += 22; pos.setY(i, y); pos.setX(i, pos.getX(i) + Math.sin(t * 0.8 + i) * 0.25 * dt); }
        pos.needsUpdate = true;
      }
    }
    if (season.newyear && inCity() && A.isNight() && Math.hypot(player.position.x, player.position.z) < 90) {
      season.fwT -= dt;
      if (season.fwT <= 0) { season.fwT = 0.9 + Math.random() * 1.5; firework(V((Math.random() - 0.5) * 38, heightAt(0, 0) + 16 + Math.random() * 10, (Math.random() - 0.5) * 38)); if (Math.hypot(player.position.x, player.position.z) < 45) sfx.land(); }
    }
  }

  // 불꽃놀이 한 발 (빛 알갱이가 둥글게 퍼졌다 스러진다)
  const fws = [];
  function firework(p, color = pick(RAINBOW)) {
    const n = 80; const arr = new Float32Array(n * 3); const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; const c = Math.random() * 2 - 1; const r = Math.sqrt(1 - c * c); const sp = 7.5 + Math.random() * 2.5; vel[i * 3] = Math.cos(a) * r * sp; vel[i * 3 + 1] = c * sp; vel[i * 3 + 2] = Math.sin(a) * r * sp; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color, size: 1.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pts.position.copy(p); pts.frustumCulled = false; scene.add(pts);
    fws.push({ pts, vel, t: 0 });
  }
  function fwStep(dt) {
    for (let i = fws.length - 1; i >= 0; i--) {
      const f = fws[i]; f.t += dt;
      const pos = f.pts.geometry.attributes.position; const drag = Math.max(0, 1 - 1.5 * dt);
      for (let k = 0; k < f.vel.length; k += 3) { f.vel[k] *= drag; f.vel[k + 1] = f.vel[k + 1] * drag - 2.6 * dt; f.vel[k + 2] *= drag; pos.array[k] += f.vel[k] * dt; pos.array[k + 1] += f.vel[k + 1] * dt; pos.array[k + 2] += f.vel[k + 2] * dt; }
      pos.needsUpdate = true;
      f.pts.material.opacity = Math.max(0, 1 - (f.t / 1.7) ** 2);
      if (f.t >= 1.7) { scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); fws.splice(i, 1); }
    }
  }

  // ---------- 다 찾은 상: 금빛 반딧불 친구 ----------
  let pal = null;
  function palStep(t) {
    const s = state(); const on = Boolean(s.master) && !s.opt.palOff;
    if (!on) { if (pal) pal.visible = false; return; }
    if (!pal) { pal = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffc83a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(pal); }
    pal.visible = true;
    pal.position.set(player.position.x + Math.cos(t * 1.4) * 0.95, player.position.y + 2.05 + Math.sin(t * 2.3) * 0.22, player.position.z + Math.sin(t * 1.4) * 0.95);
    pal.scale.setScalar(0.62 + Math.sin(t * 6) * 0.1);
  }

  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ---------- 비밀 수첩 (📊 내 성장 맨 아래) ----------
  function renderBook(body) {
    const s = state(); const n = count(); const extras = BONUS.filter((e) => s.found[e.id]);
    if (!n && !extras.length) return; // 하나도 못 찾았으면 수첩이 있는 줄도 모른다
    body.appendChild(el('h3', null, `📓 비밀 수첩 ${n}/${EGG_LIST.length}${s.master ? ' 👑' : ''}`));
    const box = el('div', 'egg-book');
    const row = (e, ok) => { const r = el('div', `egg-row${ok ? '' : ' todo'}`); r.append(el('i', null, ok ? e.icon : '❔'), el('b', null, ok ? e.name : '???'), el('small', null, ok ? e.done : e.hint)); box.appendChild(r); };
    for (const e of EGG_LIST) row(e, Boolean(s.found[e.id]));
    for (const e of extras) row(e, true);
    const opts = el('div', 'egg-opts');
    const opt = (label, key) => { const b = el('button', 'ghost', label); b.type = 'button'; b.addEventListener('click', () => { s.opt[key] = !s.opt[key]; cat.day = -1; sfx.pickup(); A.persist(); A.refreshBook(); }); opts.appendChild(b); };
    if (s.cat.adopted && !A.petsOwnCat?.()) opt(s.opt.catHome ? '🐈 반디 데리고 다니기' : '🐈 반디 집에 두기', 'catHome');
    if (s.master) opt(s.opt.palOff ? '✨ 금빛 반딧불 부르기' : '✨ 금빛 반딧불 쉬게 하기', 'palOff');
    if (opts.children.length) box.appendChild(opts);
    body.appendChild(box);
    if (n < EGG_LIST.length) body.appendChild(el('p', 'hint', '❔ 칸의 수수께끼를 풀면 비밀이 하나씩 열려요.'));
  }

  // ---------- main.js가 부르는 것들 ----------
  function targets(x, z, consider) {
    { const d = Math.hypot(x - FOUNT.x, z - FOUNT.z); if (d < FOUNT.r + 2.1) consider(d - 2.2, { kind: 'egg', quiet: has('wish'), pos: { x: 0, y: heightAt(0, 0) + 4.3, z: 0 }, run: tossCoin, label: '⛲ 동전 던지기 ✨1' }); }
    if (cat.c && cat.shown && !cat.follow) { const d = Math.hypot(x - cat.x, z - cat.z); if (d < 2.7) consider(d - 1.6, { kind: 'egg', quiet: state().cat.days.includes(save.day), pos: { x: cat.x, y: heightAt(cat.x, cat.z) + 1.9, z: cat.z }, run: catPet, label: state().cat.adopted ? '🐈 반디 쓰다듬기' : '🐈 쓰다듬기' }); }
  }
  function update(dt, t) {
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
    festStep(dt, t);
    fwStep(dt);
    palStep(t);
    luckyStep(dt);
    wishStep(dt);
    seasonStep(dt, t);
    napStep(dt, t);
    if (!inCity()) { echo.ground = P.onGround; tram.on = false; if (gold.on) { gold.on = false; gold.s.visible = false; } return; }
    bottleStep(dt, t);
    goldStep(dt, t);
    catStep(dt, t);
    tramStep();
    echoStep(dt, t);
  }

  seasonCheck();
  return {
    update, targets, renderBook, whisper, found, has, count, makeCat,
    // 테스트용
    startFestival, tossCoin, catPet, openLetter, closeLetter, state, firework,
    get fest() { return fest; }, get nap() { return nap; }, get cat() { return cat; }, get gold() { return gold; }, get bottleAt() { return BOTTLE_AT; }, get catSpots() { return CAT_SPOTS; }, get season() { return season; }, get tram() { return tram; }, get echo() { return echo; },
    setDate(d) { fakeDate = d ? new Date(d) : null; seasonCheck(); season.gift = 0; },
  };
}
