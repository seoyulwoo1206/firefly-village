// 반딧불 시 행사 (v5.28)
// 날마다 낮 행사 하나와 밤 행사 하나가 열린다. 시간이 되면 알림이 뜨고, 📅 행사 달력(O)에서 오늘·다가오는 행사와 도장을 본다.
//   낮: 🎈 풍선 대행진 · 🌈 무지개 뜨는 날 · ⛵ 떠돌이 상인 배 · 🐋 고래 오는 날
//   밤: 🏮 소원 등불 축제 · 🌠 유성우의 밤 · 👻 도깨비불 술래잡기
// 행사를 해내면 도장을 하나 받고, 도장이 모이면 꾸밈(축제 풍선·등불 친구)과 선물을 받는다.
// 그 밖에: 오늘의 섬(채집 한 개 더), 새 섬 세 곳의 명물(하루 한 번), 섬 여행 도장.
// main.js와 버전이 엇갈려도 모듈이 두 벌 불리지 않게, three.js 말고는 전부 main.js가 넘겨주는 것(A)만 쓴다.
import * as THREE from '../vendor/three.mjs';

// from·to: 열리는 시각(게임 속 시). 하루는 아침 6시에 시작해 다음 날 6시에 끝난다.
export const EVENTS = [
  { id: 'balloon', icon: '🎈', name: '풍선 대행진', from: 10, to: 16, where: '광장과 큰길', goal: 12, how: '줄지어 떠가는 풍선을 터뜨려요. 높이 뜬 건 뛰어야 닿아요.', reward: { coins: 120, xp: 70, items: { '꿀 도넛': 2 } } },
  { id: 'rainbow', icon: '🌈', name: '무지개 뜨는 날', from: 7, to: 14, where: '무지개 끝', how: '무지개가 땅에 닿는 곳에 보물 단지가 있대요.', reward: { coins: 200, xp: 90, items: { '빛나는 수정': 3 } } },
  { id: 'merchant', icon: '⛵', name: '떠돌이 상인 배', from: 7, to: 19, where: '항구', how: '먼바다 물건을 실은 배가 항구에 들러요. 사거나 팔아 봐요.', reward: { coins: 0, xp: 60 } },
  { id: 'whale', icon: '🐋', name: '고래 오는 날', from: 8, to: 18, where: '먼바다', how: '배를 직접 몰고 나가 고래 가까이 가 봐요.', reward: { coins: 180, xp: 100, items: { 진주: 1 } } },
  { id: 'lantern', icon: '🏮', name: '소원 등불 축제', from: 18, to: 24, where: '가운데 광장', how: '광장 등불 탁자에서 소원 등불을 띄워요.', reward: { coins: 100, xp: 60 } },
  { id: 'meteor', icon: '🌠', name: '유성우의 밤', from: 20, to: 4, where: '반딧불 시 곳곳', goal: 8, how: '별똥 조각이 근처에 떨어져요. 빛기둥을 보고 달려가 주워요.', reward: { coins: 150, xp: 80, items: { '달빛 조각': 1 } } },
  { id: 'wisp', icon: '👻', name: '도깨비불 술래잡기', from: 20, to: 4, where: '달맞이 공원', goal: 5, how: '공원의 장난꾸러기 도깨비불을 다섯 번 붙잡아요.', reward: { coins: 140, xp: 80, items: { '반딧불 병': 2 } } },
];
const BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
const DAY_SET = ['balloon', 'rainbow', 'merchant', 'whale'];
const NIGHT_SET = ['lantern', 'meteor', 'wisp'];
// 그날의 행사: 낮 행사는 2일차부터 나흘, 밤 행사는 1일차부터 사흘마다 돌아온다 (같은 행사가 이틀 연달아 나오지 않는다)
export const eventsOn = (day) => [day >= 2 ? DAY_SET[(day - 2) % DAY_SET.length] : null, NIGHT_SET[(Math.max(1, day) - 1) % NIGHT_SET.length]].filter(Boolean);

// 도장을 모으면 받는 것
const MILES = [
  { n: 3, icon: '🎈', text: '🎈 축제 풍선 (꾸밈)', perk: 'balloon' },
  { n: 7, icon: '🎁', text: '✨700 · 🧪 회복 물약 3개', coins: 700, items: { '회복 물약': 3 } },
  { n: 12, icon: '🏮', text: '🏮 등불 친구 (꾸밈)', perk: 'lantern' },
  { n: 20, icon: '👑', text: '✨2000 · 🌙 달빛 조각 3개', coins: 2000, items: { '달빛 조각': 3 } },
];
const PERKS = {
  balloon: { icon: '🎈', name: '축제 풍선', desc: '어깨 위에 풍선 하나가 둥실 따라와요.' },
  lantern: { icon: '🏮', name: '등불 친구', desc: '작은 등불이 곁을 맴돌며 밤길을 밝혀요.' },
};
// 섬 여행 도장: 가 본 섬 수에 따라
const TRIPS = [
  { n: 3, text: '✨200', coins: 200 },
  { n: 6, text: '✨500 · 🧪 회복 물약 3개', coins: 500, items: { '회복 물약': 3 } },
  { n: 9, text: '✨900 · 🌙 달빛 조각 2개', coins: 900, items: { '달빛 조각': 2 } },
  { n: 11, text: '✨2000 · 🧳 섬 여행 박사', coins: 2000 },
];
// 새 섬 명물 (world.js ISLANDS의 spot 자리, 하루 한 번)
const SPOTS = {
  candy: { label: '🍫 초콜릿 분수 맛보기', done: '🍫 달콤해요! ❤️ ⚡ 기운이 났어요.', heal: [40, 50], items: { 별사탕: 1 } },
  moon: { label: '🍡 달토끼와 떡방아 찧기', done: '🍡 쿵덕쿵덕! 갓 찧은 달떡을 받았어요.', items: { 달떡: 2 } },
  dino: { label: '⛏️ 화석 발굴하기', done: '⛏️ 흙 속에서 호박 화석이 나왔어요!', items: { '호박 화석': 1 }, bonus: ['빛나는 수정', 0.35] },
};
// 오늘의 섬: 채집하면 한 개 더 (채집할 게 있는 섬만)
const ISLE_ROTA = ['shroom', 'candy', 'dune', 'pirate', 'moon', 'wind', 'ice', 'dino', 'volcano'];
// 떠돌이 상인: [물건, 값, 하루에 살 수 있는 수]. 날마다 네 가지를 싣고 온다
const WARES = [['얼음꽃', 45, 3], ['용암 구슬', 60, 3], ['별사탕', 12, 5], ['달떡', 36, 3], ['호박 화석', 54, 3], ['진주', 68, 2], ['달빛 조각', 50, 2], ['해적 금화', 30, 3], ['모래 장미', 22, 3], ['회복 물약', 9, 5], ['귀환 깃털', 11, 3]];
const WANTS = ['빛나는 수정', '이끼', '끈적 젤리', '방울버섯', '은빛 송어', '소라 껍데기', '바람꽃', '무지개 붕어', '고대 목재'];
const WISHES = ['내일도 재미있는 하루가 되게 해 주세요', '이웃들이 모두 건강하게 해 주세요', '맛있는 걸 잔뜩 먹게 해 주세요', '멋진 보물을 찾게 해 주세요', '좋은 친구를 많이 사귀게 해 주세요', '시험을 잘 보게 해 주세요', '반딧불 시가 오래오래 반짝이게 해 주세요'];

const CSS = `
#eventPanel .panel-head, #eventShopPanel .panel-head { background: linear-gradient(#e2604a, #b23a2c); }
#eventPanel .panel-head h2 small { font-size: .9rem; font-weight: 800; opacity: .9; margin-left: 6px; }
.ev-sec { display: flex; align-items: center; gap: 6px; margin: 13px 0 6px; flex-wrap: wrap; }
.ev-sec:first-child { margin-top: 2px; }
.ev-sec b { font-size: 1rem; }
.ev-sec i { font-style: normal; font-weight: 800; font-size: .82rem; color: var(--muted, #7a6a58); }
.ev-card { display: grid; grid-template-columns: 40px 1fr auto; gap: 2px 9px; align-items: center; background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 14px; padding: 8px 10px; margin-bottom: 6px; }
.ev-card > i { font-style: normal; font-size: 1.7rem; grid-row: span 3; text-align: center; }
.ev-card b { font-size: .98rem; grid-column: 2; }
.ev-card small { font-size: .78rem; font-weight: 700; color: var(--muted, #7a6a58); grid-column: 2; line-height: 1.35; }
.ev-card p { margin: 0; font-size: .84rem; font-weight: 600; line-height: 1.4; grid-column: 2 / -1; }
.ev-card span.tag { grid-column: 3; grid-row: 1; font-size: .72rem; font-weight: 800; padding: 3px 8px; border-radius: 10px; background: #f1e4c4; color: #6a4a12; white-space: nowrap; }
.ev-card.live { border-color: #e2604a; background: #fff1e4; box-shadow: 0 3px 0 #e2604a; }
.ev-card.live span.tag { background: #e2604a; color: #fff; }
.ev-card.done span.tag { background: #7fc96a; color: #123d08; }
.ev-card.over { filter: saturate(.5); opacity: .8; }
.ev-card button { grid-column: 3; grid-row: 2 / span 2; align-self: end; font-size: .8rem; padding: 6px 10px; white-space: nowrap; }
.ev-next { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 12px; padding: 8px 11px; font-size: .84rem; font-weight: 700; }
.ev-next span:nth-child(odd) { color: var(--muted, #7a6a58); white-space: nowrap; }
.ev-isle { background: #eaf7ff; border: 2px solid #9cd0ee; border-radius: 12px; padding: 8px 11px; font-size: .86rem; font-weight: 700; line-height: 1.5; }
.ev-isle small { display: block; font-size: .78rem; font-weight: 700; color: #40708a; }
.ev-stamps { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; }
.ev-stamp { display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 5px 0 4px; border: 2px solid var(--line, #e6d3aa); border-radius: 11px; background: #fff8e8; font-size: 1.3rem; line-height: 1.1; }
.ev-stamp small { font-size: .7rem; font-weight: 900; color: #b23a2c; }
.ev-stamp.zero { filter: grayscale(1); opacity: .55; border-style: dashed; }
.ev-stamp.zero small { color: var(--muted, #7a6a58); }
.ev-bar { height: 10px; border-radius: 6px; background: rgba(0,0,0,.12); overflow: hidden; margin: 7px 0 6px; }
.ev-bar div { height: 100%; border-radius: 6px; background: linear-gradient(90deg, #ffb13f, #e2604a); }
.ev-miles { display: flex; flex-direction: column; gap: 4px; }
.ev-mile { display: flex; align-items: center; gap: 8px; font-size: .84rem; font-weight: 700; background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 11px; padding: 5px 10px; }
.ev-mile b { min-width: 3.4em; color: #b23a2c; }
.ev-mile.got { background: #eaf7dc; border-color: #9fcf86; }
.ev-mile.got b { color: #2f7a1c; }
.ev-mile button { margin-left: auto; font-size: .76rem; padding: 4px 9px; }
.ev-trip { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; margin-bottom: 6px; }
.ev-trip div { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; aspect-ratio: 1 / .9; border: 2px solid #9cd0ee; border-radius: 11px; background: #eaf7ff; font-size: 1.35rem; line-height: 1.1; }
.ev-trip div small { font-size: .56rem; font-weight: 800; text-align: center; word-break: keep-all; line-height: 1.1; color: #1f5270; padding: 0 2px; }
.ev-trip div.todo { background: #e9e4dc; border: 2px dashed #b8ad9c; filter: grayscale(1); opacity: .6; }
.ev-shop-top { background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 14px; padding: 9px 12px; margin-bottom: 8px; font-size: .86rem; font-weight: 600; line-height: 1.45; }
.ev-ware { display: grid; grid-template-columns: 34px 1fr auto; gap: 0 9px; align-items: center; background: #fff8e8; border: 2px solid var(--line, #e6d3aa); border-radius: 13px; padding: 7px 10px; margin-bottom: 5px; }
.ev-ware > i { font-style: normal; font-size: 1.45rem; grid-row: span 2; text-align: center; }
.ev-ware b { font-size: .94rem; }
.ev-ware small { font-size: .76rem; font-weight: 700; color: var(--muted, #7a6a58); grid-column: 2; }
.ev-ware button { grid-column: 3; grid-row: 1 / span 2; font-size: .84rem; padding: 6px 11px; white-space: nowrap; }
.ev-ware.want { background: #eaf7dc; border-color: #9fcf86; }
#evHud { display: flex; align-items: center; gap: 6px; max-width: 100%; font-size: .84rem; font-weight: 800; padding: 6px 11px; border-radius: 14px; border: 2px solid #ffd9a8; background: rgba(178, 58, 44, .92); color: #fff6e0; box-shadow: 0 3px 0 rgba(0,0,0,.25); cursor: pointer; pointer-events: auto; white-space: nowrap; }
#evHud.hidden { display: none; }
#evHud b { font-weight: 900; color: #ffe27a; }
.banner.b-ev { font-size: 1.9rem; color: #fff1d8; text-shadow: 0 3px 0 #8a2a1c, 0 0 24px rgba(255,150,90,.85), 0 6px 20px rgba(0,0,0,.5); }
.banner.b-ev small { font-size: .95rem; }
@media (max-width: 720px), (max-height: 520px) { .ev-stamp { font-size: 1.1rem; } .ev-trip div { font-size: 1.15rem; } #evHud { font-size: .76rem; padding: 4px 9px; } }
`;

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const hourText = (h) => `${h % 24 < 6 ? '새벽 ' : h % 24 >= 18 ? '밤 ' : h % 24 >= 12 ? '낮 ' : '아침 '}${h % 24 > 12 ? h % 24 - 12 : h % 24}시`;
const clockOf = (h) => ((((h - 6) / 24) % 1) + 1) % 1; // 하루 중 얼마나 지났는지 (아침 6시 = 0)

export function createEvents(A) {
  const { scene, village, save, player, P, heightAt, SEA_Y, HARBORS, ISLANDS, sfx, makeLabel, glowTex, isTouch, ICON, SELL } = A;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  document.head.appendChild(el('style', null, CSS));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
  const mesh = (geo, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); return m; };
  const rngOf = (salt) => { let s = (hash(`${salt}:${save.day}`) % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
  const pp = () => player.position;
  const inCity = () => P.area === 'city';

  // ---------- 저장 ----------
  function state() {
    const s = (save.events ??= {});
    s.stamps ??= {}; s.miles ??= {}; s.opt ??= {}; s.spots ??= {}; s.trips ??= {};
    if (s.day !== save.day) { s.day = save.day; s.done = {}; s.prog = {}; s.told = {}; s.shop = { bought: {}, sold: 0 }; }
    s.done ??= {}; s.prog ??= {}; s.told ??= {}; s.shop ??= { bought: {}, sold: 0 };
    return s;
  }
  const total = () => Object.values(state().stamps).reduce((a, b) => a + b, 0);
  const perk = (id) => Boolean(state().miles[MILES.find((m) => m.perk === id).n]);
  const perkOn = (id) => perk(id) && state().opt[id] !== false;
  const today = () => eventsOn(save.day).map((id) => BY_ID[id]);
  const inWindow = (E) => { const c = save.clock; const a = clockOf(E.from); const b = E.to === E.from ? a : clockOf(E.to) || 1; return c >= a && c < b; };
  const overToday = (E) => save.clock >= (clockOf(E.to) || 1);
  const prog = (id) => state().prog[id] ?? 0;

  // 조금 뒤에 할 일 (게임 시간 기준)
  const timers = [];
  const later = (sec, fn) => timers.push({ t: sec, fn });

  // ---------- 자리 찾기 ----------
  const blocked = (x, z, pad = 0.8) => A.colliders().some((c) => !c.off && !(c.ref && !c.ref.alive) && (c.hw !== undefined ? Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad : Math.hypot(x - c.x, z - c.z) < c.r + pad));
  // 큰 섬에서 걸어서 갈 수 있는 땅 (연못·바다·건물·나무 빼고)
  const walkable = (x, z, pad = 0.8) => { const h = heightAt(x, z); return h > -0.02 && h < 7 && Math.hypot(x, z) < 108 && !blocked(x, z, pad); };
  const onMain = () => Math.hypot(pp().x, pp().z) < 132;

  // ---------- 보상 ----------
  function complete(id) {
    const st = state(); const E = BY_ID[id];
    if (st.done[id]) return false;
    st.done[id] = true; st.stamps[id] = (st.stamps[id] ?? 0) + 1;
    const R = E.reward; const got = [];
    if (R.coins) { A.addCoins(R.coins); got.push(`✨+${R.coins}`); }
    if (R.xp) A.gainXp(R.xp);
    for (const [name, qty] of Object.entries(R.items ?? {})) { A.addItem(name, qty, true); got.push(`${ICON[name] ?? '🎁'}${name} ×${qty}`); }
    sfx.quest();
    A.banner(`${E.icon} ${E.name} 성공!`, `${got.join(' · ')}${got.length ? ' · ' : ''}📅 도장 ${total()}개`, 'ev');
    A.burst(pp().clone().add(V(0, 2.4, 0)), '#ffb13f', 26, 7); A.ringFx(pp().clone(), '#ffb13f', 6);
    A.questEvent?.('event', id);
    later(3.2, checkMiles);
    A.persist(); refresh(); hud();
    return true;
  }
  function checkMiles() {
    const st = state(); const n = total();
    const m = MILES.find((x) => n >= x.n && !st.miles[x.n]);
    if (!m) return;
    st.miles[m.n] = save.day;
    if (m.coins) A.addCoins(m.coins);
    for (const [name, qty] of Object.entries(m.items ?? {})) A.addItem(name, qty, true);
    sfx.levelUp();
    A.banner(`📅 행사 도장 ${m.n}개!`, m.text, 'ev');
    if (m.perk) later(2.9, () => A.toast(`${PERKS[m.perk].icon} ${PERKS[m.perk].name}: ${PERKS[m.perk].desc} (행사 달력에서 켜고 꺼요)`));
    later(3.4, checkMiles);
    A.persist(); refresh();
  }
  // 섬 여행 도장: 새 섬에 처음 닿으면 채워지고, 수에 따라 선물
  const tripCount = () => ISLANDS.filter((I) => save.isles?.seen?.includes(I.id)).length;
  function checkTrips() {
    const st = state(); const n = tripCount();
    const t = TRIPS.find((x) => n >= x.n && !st.trips[x.n]);
    if (!t || !A.canAct() || !A.quiet() || P.ride) return;
    st.trips[t.n] = save.day;
    if (t.coins) A.addCoins(t.coins);
    for (const [name, qty] of Object.entries(t.items ?? {})) A.addItem(name, qty, true);
    sfx.levelUp();
    A.banner(`🧳 섬 여행 도장 ${t.n}곳!`, t.text, 'ev');
    A.persist(); refresh();
  }

  // ---------- 화면 왼쪽 알림 칩 ----------
  const chip = el('button', 'hidden'); chip.id = 'evHud'; chip.type = 'button'; chip.title = '행사 달력 열기';
  chip.addEventListener('click', () => toggle(true));
  document.getElementById('chips')?.appendChild(chip);
  let chipText = '';
  function hud() {
    const st = state();
    const E = inCity() ? today().find((e) => inWindow(e) && !st.done[e.id]) : null;
    const text = E ? `${E.icon} ${E.name}${E.goal ? ` ${prog(E.id)}/${E.goal}` : ''}` : '';
    if (text === chipText) return;
    chipText = text;
    chip.classList.toggle('hidden', !E);
    if (E) { chip.replaceChildren(document.createTextNode(`${E.icon} ${E.name} `)); if (E.goal) chip.appendChild(el('b', null, `${prog(E.id)}/${E.goal}`)); }
  }

  // =====================================================================
  // 행사마다: start() 차림, update(dt, t), stop() 치움, targets(x, z, consider) E로 할 일, where() 길 안내 자리
  // =====================================================================
  const H = {};
  const run = {}; // 지금 열려 있는 행사의 물건들
  let runDay = save.day; // 행사를 연 날 (날이 바뀌면 물건·자리를 새로 정하게 닫는다)

  // ---------- 🎈 풍선 대행진 ----------
  {
    // 행진 길: 큰길을 따라 광장 북쪽을 돌아 동쪽 길 → 남쪽 길 → 서쪽 길로 한 바퀴
    const ROUTE = [[-24, 0], [-9, 0], [-5, -6.5], [5, -6.5], [9, 0], [24, 0], [24, 26.2], [-24, 26.2]];
    const segs = []; let LEN = 0;
    ROUTE.forEach((a, i) => { const b = ROUTE[(i + 1) % ROUTE.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, l, s: LEN }); LEN += l; });
    const at = (s) => { s = ((s % LEN) + LEN) % LEN; const g = segs.find((q) => s < q.s + q.l) ?? segs[0]; const u = (s - g.s) / g.l; const nx = -(g.b[1] - g.a[1]) / g.l; const nz = (g.b[0] - g.a[0]) / g.l; return { x: g.a[0] + (g.b[0] - g.a[0]) * u, z: g.a[1] + (g.b[1] - g.a[1]) * u, nx, nz }; };
    const COLORS = ['#ff5f7a', '#5fa8ff', '#5fe08a', '#ffb13f', '#c79aff', '#ff8fd0'];
    const geo = new THREE.SphereGeometry(0.42, 14, 10); const knot = new THREE.ConeGeometry(0.09, 0.14, 6); const str = new THREE.CylinderGeometry(0.012, 0.012, 1.1, 4);
    const mats = COLORS.map((c) => M(c, { roughness: 0.25, emissive: c, emissiveIntensity: 0.25 }));
    const gold = M('#ffd23f', { roughness: 0.2, metalness: 0.6, emissive: '#ffb000', emissiveIntensity: 0.6 }); const strM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const N = 16;
    H.balloon = {
      start() {
        const R = { list: [] };
        for (let i = 0; i < N; i++) {
          const isGold = i % 8 === 3; const g = new THREE.Group();
          const b = mesh(geo, isGold ? gold : mats[i % mats.length]); b.scale.y = 1.2; g.add(b); g.add(mesh(knot, b.material, 0, -0.55, 0)); g.add(mesh(str, strM, 0, -1.15, 0));
          village.add(g);
          R.list.push({ g, s: (i / N) * LEN + (i % 3) * 1.3, off: ((i * 7) % 5 - 2) * 0.55, h: 2.1 + (i % 4) * 0.4, ph: i * 1.7, gold: isGold, dead: 0, color: isGold ? '#ffd23f' : COLORS[i % COLORS.length] });
        }
        return R;
      },
      update(R, dt, t) {
        const p = pp();
        for (const b of R.list) {
          b.s += dt * 1.3;
          if (b.dead > 0) { b.dead -= dt; if (b.dead <= 0) { b.g.visible = true; b.g.scale.setScalar(0.01); } else continue; }
          if (b.g.scale.x < 1) b.g.scale.setScalar(Math.min(1, b.g.scale.x + dt * 2));
          const q = at(b.s); const x = q.x + q.nx * b.off; const z = q.z + q.nz * b.off;
          const y = heightAt(x, z) + b.h + Math.sin(t * 1.3 + b.ph) * 0.16;
          b.g.position.set(x, y, z); b.g.rotation.z = Math.sin(t * 1.1 + b.ph) * 0.12;
          // 닿으면 터진다 (손을 뻗으면 닿는 높이까지. 더 높은 건 뛰어야 한다)
          if (inCity() && !P.ride && Math.hypot(x - p.x, z - p.z) < 0.95 && y > p.y + 0.5 && y < p.y + 2.75 && b.g.scale.x > 0.9) pop(b);
        }
      },
      stop(R) { for (const b of R.list) village.remove(b.g); },
      where: () => ({ x: -9, z: 0 }),
    };
    function pop(b) {
      b.dead = 7; b.g.visible = false;
      const st = state(); const n = b.gold ? 3 : 1; const c = b.gold ? 15 : 5;
      sfx.boing(); A.burst(b.g.position.clone(), b.color, 16, 6); A.addCoins(c, b.g.position.clone());
      st.prog.balloon = prog('balloon') + n;
      if (b.gold) A.toast('🎈 황금 풍선! 세 개로 쳐 줘요.');
      if (!st.done.balloon && st.prog.balloon >= BY_ID.balloon.goal) complete('balloon');
      hud(); refresh();
    }
  }

  // ---------- 🌈 무지개 뜨는 날 ----------
  {
    const SPOTS_R = [[-70, 28], [60, 60], [-30, 82], [84, -34], [-58, -52], [36, -58], [78, 22], [-92, -18], [-12, 70], [64, -8]];
    const BANDS = ['#ff5f5f', '#ffa94a', '#ffe14a', '#6fdc6a', '#5fa8ff', '#a77bff'];
    const spotOf = () => { const r = rngOf('rainbow'); const i0 = Math.floor(r() * SPOTS_R.length); for (let k = 0; k < SPOTS_R.length; k++) { const [x, z] = SPOTS_R[(i0 + k) % SPOTS_R.length]; if (walkable(x, z, 1.4)) return { x, z, r }; } return { x: 0, z: 14, r }; };
    H.rainbow = {
      start() {
        const S = spotOf(); const y = heightAt(S.x, S.z);
        // 무지개: 단지에서 시작해 섬 안쪽을 넘어가는 큰 활
        const a = Math.atan2(-S.z, -S.x) + (S.r() - 0.5) * 1.6; const RAD = 40; const cx = S.x + Math.cos(a) * RAD; const cz = S.z + Math.sin(a) * RAD;
        const arc = new THREE.Group();
        BANDS.forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(RAD + 2.2 - i * 0.9, 0.5, 5, 56, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.scale.z = 0.3; m.renderOrder = 4; arc.add(m); });
        arc.position.set(cx, y - 1.5, cz); arc.rotation.y = -a; village.add(arc);
        // 보물 단지
        const pot = new THREE.Group(); const iron = M('#2a2a33', { roughness: 0.5, metalness: 0.5 }); const goldM = M('#ffd23f', { metalness: 0.7, roughness: 0.25, emissive: '#ffb000', emissiveIntensity: 0.6 });
        const body = mesh(new THREE.SphereGeometry(0.62, 16, 12), iron, 0, 0.5, 0); body.scale.y = 0.85; body.castShadow = true; pot.add(body);
        const rim = mesh(new THREE.TorusGeometry(0.5, 0.09, 8, 20), iron, 0, 0.95, 0); rim.rotation.x = Math.PI / 2; pot.add(rim);
        const heap = mesh(new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), goldM, 0, 0.92, 0); heap.scale.y = 0.6; pot.add(heap);
        for (let i = 0; i < 5; i++) { const c = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 10), goldM, Math.cos(i * 1.4) * 0.85, 0.03, Math.sin(i * 1.4) * 0.85); pot.add(c); }
        const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff3b0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glint.position.y = 1.6; glint.scale.setScalar(1.6); pot.add(glint);
        pot.position.set(S.x, y, S.z); village.add(pot);
        const col = { x: S.x, z: S.z, r: 0.6 }; A.colliders().push(col);
        return { S, y, arc, pot, glint, col };
      },
      update(R, dt, t) {
        const done = state().done.rainbow;
        R.pot.visible = !done; R.col.off = done;
        R.glint.material.opacity = 0.55 + Math.sin(t * 3) * 0.3;
        for (const m of R.arc.children) m.material.opacity = (done ? 0.28 : 0.5) + Math.sin(t * 0.8) * 0.05;
      },
      stop(R) { village.remove(R.arc, R.pot); R.col.off = true; R.arc.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); },
      targets(R, x, z, consider) {
        if (state().done.rainbow) return;
        const d = Math.hypot(R.S.x - x, R.S.z - z);
        if (d < 2.8) consider(d - 1.6, { kind: 'event', pos: { x: R.S.x, y: R.y + 1.8, z: R.S.z }, label: '🌈 무지개 끝 단지 열기', run: () => { sfx.chest(); A.burst(V(R.S.x, R.y + 1, R.S.z), '#ffd23f', 30, 7); complete('rainbow'); } });
      },
      where: (R) => (R ? { x: R.S.x + 3, z: R.S.z + 3 } : spotPin(spotOf())),
    };
    const spotPin = (S) => ({ x: S.x + 3, z: S.z + 3 });
  }

  // ---------- ⛵ 떠돌이 상인 배 ----------
  const shop = { stock: [], want: null };
  {
    // 남쪽 반딧불 항구는 부두에 보물과 비행기 자리가 있어 비좁다. 상인은 동·서·북 항구만 돈다 (상인 날은 4일마다라 날짜를 4로 나눈 몫으로 고른다)
    const PORTS = HARBORS.filter((h) => h.id !== 'main');
    const harborOf = () => PORTS[Math.floor(save.day / 4) % PORTS.length];
    const placeOf = (D) => { // 배 타는 곳 맞은편 뱃전
      const d = D.dock; const cx = (d.x1 + d.x2) / 2; const cz = (d.z1 + d.z2) / 2; const ew = d.x2 - d.x1 >= d.z2 - d.z1;
      let bx = ew ? D.boat.x : 2 * cx - D.boat.x; let bz = ew ? 2 * cz - D.boat.z : D.boat.z;
      const sp = A.planeSpot?.(D); const gap = (x, z) => Math.hypot(sp.x - x, sp.z - z);
      if (sp && gap(bx, bz) < 10) { // 비행기가 내리는 자리와 겹치면 부두를 따라 비켜 선다
        let best = null;
        for (const o of [-10, -8, -6, 6, 8, 10]) {
          const x = ew ? bx + o : bx; const z = ew ? bz : bz + o;
          const along = ew ? x : z; if (along < (ew ? d.x1 : d.z1) + 1 || along > (ew ? d.x2 : d.z2) + 1) continue; // 부두 옆을 벗어나지 않게
          if (heightAt(x, z) > SEA_Y - 0.5 || Math.hypot(x, z) > 124) continue; // 얕은 물과, 걸어서 못 가는 부두 끝(큰 섬 반지름 128 밖)은 뺀다
          if (!best || gap(x, z) > gap(best.x, best.z)) best = { x, z };
        }
        if (best) { bx = best.x; bz = best.z; }
      }
      const side = ew ? Math.sign(bz - cz) : Math.sign(bx - cx);
      const mx = ew ? bx : cx + side * ((d.x2 - d.x1) / 2 - 0.75); const mz = ew ? cz + side * ((d.z2 - d.z1) / 2 - 0.75) : bz;
      return { bx, bz, mx, mz, face: ew ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2), yaw: D.boat.yaw };
    };
    function rollStock() {
      const r = rngOf('wares'); const pool = [...WARES]; shop.stock = [];
      while (shop.stock.length < 4) shop.stock.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      const wants = WANTS.filter((w) => SELL[w]); shop.want = wants[Math.floor(r() * wants.length)];
    }
    H.merchant = {
      start() {
        rollStock();
        const D = harborOf(); const Q = placeOf(D);
        // 알록달록한 상인 배: 통통한 선체에 줄무늬 천막과 등불
        const boat = new THREE.Group(); const wood = M('#7a5232'); const woodL = M('#b98248'); const cloth = [M('#e2533f'), M('#fff1d0')];
        const hull = mesh(new THREE.CylinderGeometry(1.5, 1.5, 6.2, 14, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2).rotateY(Math.PI / 2), wood, 0, 0.75, 0); hull.material.side = THREE.DoubleSide; boat.add(hull);
        for (const s of [-1, 1]) { const tip = mesh(new THREE.ConeGeometry(1.5, 2.0, 14, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2).rotateY(Math.PI / 2 * s), wood, 0, 0.75, s * 4.1); if (s < 0) tip.rotation.z = Math.PI; boat.add(tip); }
        boat.add(mesh(new THREE.BoxGeometry(2.9, 0.16, 6.2), woodL, 0, 0.72, 0));
        for (const [x, z] of [[-1.2, -1.9], [1.2, -1.9], [-1.2, 1.9], [1.2, 1.9]]) boat.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 6), wood, x, 1.8, z));
        for (let i = 0; i < 6; i++) boat.add(mesh(new THREE.BoxGeometry(2.8, 0.08, 0.72), cloth[i % 2], 0, 2.86 + (i === 0 || i === 5 ? -0.08 : 0), -1.8 + i * 0.72));
        const glowM = M('#fff2b0', { emissive: '#ffb84a', emissiveIntensity: 1.4 });
        for (const [x, z] of [[-1.3, -2.3], [1.3, -2.3], [-1.3, 2.3], [1.3, 2.3]]) boat.add(mesh(new THREE.SphereGeometry(0.17, 8, 6), glowM, x, 2.45, z));
        for (const [x, z, c] of [[-0.7, -0.9, '#8a5a32'], [0.6, -1.2, '#a8703f'], [0.1, 0.4, '#6f8fcf'], [-0.8, 1.2, '#c9523f'], [0.8, 1.3, '#5f9f5a']]) boat.add(mesh(new THREE.BoxGeometry(0.75, 0.6, 0.75), M(c), x, 1.1, z));
        boat.position.set(Q.bx, SEA_Y + 0.05, Q.bz); boat.rotation.y = Q.yaw; boat.traverse((o) => { if (o.isMesh) o.castShadow = true; }); village.add(boat);
        // 상인: 줄무늬 옷을 입은 통통한 수달
        const m = new THREE.Group(); const fur = M('#9a6a44'); const belly = M('#f1dcb8');
        m.add(mesh(new THREE.SphereGeometry(0.42, 14, 10), cloth[0], 0, 0.55, 0)); const bl = mesh(new THREE.SphereGeometry(0.3, 12, 8), belly, 0, 0.55, 0.2); m.add(bl);
        m.add(mesh(new THREE.SphereGeometry(0.33, 14, 10), fur, 0, 1.18, 0.02)); m.add(mesh(new THREE.SphereGeometry(0.17, 10, 8), belly, 0, 1.1, 0.27));
        m.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), M('#2a1a12'), 0, 1.17, 0.42));
        for (const s of [-1, 1]) { m.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), fur, s * 0.25, 1.45, 0)); m.add(mesh(new THREE.SphereGeometry(0.04, 6, 5), M('#1a1a1e'), s * 0.13, 1.25, 0.3)); m.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), fur, s * 0.2, 0.1, 0.1)); }
        const hat = mesh(new THREE.ConeGeometry(0.48, 0.3, 14), M('#e6c45a'), 0, 1.55, 0); m.add(hat);
        m.position.set(Q.mx, heightAt(Q.mx, Q.mz), Q.mz); m.rotation.y = Q.face; m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); village.add(m);
        const label = makeLabel('🛍️ 떠돌이 상인', '#fff6c8', 'rgba(110,40,20,0.7)'); label.scale.set(3.0, 0.75, 1); label.position.set(Q.mx, heightAt(Q.mx, Q.mz) + 2.5, Q.mz); village.add(label);
        const col = { x: Q.mx, z: Q.mz, r: 0.45 }; A.colliders().push(col);
        return { D, Q, boat, m, label, col };
      },
      update(R, dt, t) {
        R.boat.position.y = SEA_Y + 0.05 + Math.sin(t * 1.3) * 0.07; R.boat.rotation.z = Math.sin(t * 1.0) * 0.025;
        R.m.position.y = heightAt(R.Q.mx, R.Q.mz) + Math.abs(Math.sin(t * 2.2)) * 0.05;
        const p = pp(); R.label.visible = Math.hypot(p.x - R.Q.mx, p.z - R.Q.mz) < 40;
      },
      stop(R) { village.remove(R.boat, R.m, R.label); R.col.off = true; R.label.material.map?.dispose(); if (shopOpen()) A.togglePanel('eventShopPanel', false); },
      targets(R, x, z, consider) {
        const d = Math.hypot(R.Q.mx - x, R.Q.mz - z);
        if (d < 3.2) consider(d - 1.8, { kind: 'event', pos: { x: R.Q.mx, y: heightAt(R.Q.mx, R.Q.mz) + 2.2, z: R.Q.mz }, label: '🛍️ 떠돌이 상인과 거래하기', run: () => { sfx.door(); A.togglePanel('eventShopPanel', true); renderShop(); } });
      },
      where: (R) => { const D = R ? R.D : harborOf(); return { x: D.land.x, z: D.land.z, name: D.name }; },
      near: (R) => Math.hypot(pp().x - R.Q.mx, pp().z - R.Q.mz) < 7,
      harbor: harborOf, placeOf,
    };
  }
  // 상인 가게 창
  const shopPanel = el('aside', 'panel side-panel hidden'); shopPanel.id = 'eventShopPanel';
  const shopBody = el('div');
  {
    const head = el('div', 'panel-head'); const x = el('button', 'x', '✕'); x.type = 'button'; x.addEventListener('click', () => A.togglePanel('eventShopPanel', false));
    head.append(el('h2', null, '🛍️ 떠돌이 상인'), x); shopPanel.append(head, shopBody); document.body.appendChild(shopPanel);
  }
  const shopOpen = () => !shopPanel.classList.contains('hidden');
  function trade() { if (!state().done.merchant) later(0.6, () => complete('merchant')); }
  function renderShop() {
    const st = state(); shopBody.replaceChildren();
    const top = el('div', 'ev-shop-top'); top.append(document.createTextNode('먼바다를 돌며 모은 물건이에요. 오늘 해 질 때까지만 있다가 떠나요. '), el('b', null, `가진 돈 ✨${save.coins}`)); shopBody.appendChild(top);
    for (const [name, price, cap] of shop.stock) {
      const left = cap - (st.shop.bought[name] ?? 0); const row = el('div', 'ev-ware');
      row.append(el('i', null, ICON[name] ?? '📦'), el('b', null, name), el('small', null, left > 0 ? `오늘 ${left}개 남음` : '다 팔렸어요'));
      const b = el('button', null, `✨${price}`); b.type = 'button'; b.disabled = left <= 0 || save.coins < price;
      b.addEventListener('click', () => { if (save.coins < price || left <= 0) return; A.addCoins(-price); st.shop.bought[name] = (st.shop.bought[name] ?? 0) + 1; A.addItem(name, 1); sfx.coin(); trade(); A.persist(); renderShop(); });
      row.appendChild(b); shopBody.appendChild(row);
    }
    if (shop.want) {
      const name = shop.want; const price = SELL[name] * 2; const have = save.inventory[name] ?? 0; const left = 12 - st.shop.sold; const row = el('div', 'ev-ware want');
      row.append(el('i', null, ICON[name] ?? '📦'), el('b', null, `${name} 삽니다 (두 배 값!)`), el('small', null, left > 0 ? `가진 것 ${have}개 · 오늘 ${left}개까지` : '오늘은 충분히 샀어요'));
      const b = el('button', null, `팔기 ✨+${price}`); b.type = 'button'; b.disabled = have <= 0 || left <= 0;
      b.addEventListener('click', () => { if ((save.inventory[name] ?? 0) <= 0 || st.shop.sold >= 12) return; A.addItem(name, -1, true); A.addCoins(price); st.shop.sold += 1; sfx.coin(); trade(); A.persist(); renderShop(); });
      row.appendChild(b); shopBody.appendChild(row);
    }
  }

  // ---------- 🐋 고래 오는 날 ----------
  {
    const SEAS = [[-185, -45], [10, 196], [185, 45], [95, -140], [-150, 120], [-70, -175]];
    const deep = (x, z) => { for (let a = 0; a < 6.28; a += 0.52) for (const d of [0, 10, 20]) if (heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > SEA_Y - 2) return false; return true; };
    const seaOf = () => { const i0 = hash(`whale:${save.day}`) % SEAS.length; for (let k = 0; k < SEAS.length; k++) { const [x, z] = SEAS[(i0 + k) % SEAS.length]; if (deep(x, z)) return { x, z }; } return { x: -185, z: -45 }; };
    H.whale = {
      start() {
        const S = seaOf(); const g = new THREE.Group(); const blue = M('#3f6fae', { roughness: 0.45 }); const white = M('#e3edf6', { roughness: 0.5 });
        const body = mesh(new THREE.SphereGeometry(1.6, 20, 14), blue); body.scale.set(1.25, 1.0, 3.3); g.add(body);
        const belly = mesh(new THREE.SphereGeometry(1.5, 18, 12), white, 0, -0.35, 0.4); belly.scale.set(1.15, 0.8, 2.9); g.add(belly);
        const tail = new THREE.Group(); tail.position.set(0, 0.1, -4.9); g.add(tail);
        const stem = mesh(new THREE.ConeGeometry(0.7, 2.6, 10), blue, 0, 0, -0.6); stem.rotation.x = -Math.PI / 2; tail.add(stem);
        for (const s of [-1, 1]) { const fl = mesh(new THREE.SphereGeometry(0.9, 10, 8), blue, s * 0.95, 0, -1.9); fl.scale.set(1.3, 0.16, 0.7); fl.rotation.y = s * 0.5; tail.add(fl); const fin = mesh(new THREE.SphereGeometry(0.8, 10, 8), blue, s * 1.95, -0.5, 1.6); fin.scale.set(1.2, 0.14, 0.55); fin.rotation.set(0, -s * 0.5, -s * 0.5); g.add(fin); const eye = mesh(new THREE.SphereGeometry(0.13, 8, 6), M('#14141a'), s * 1.55, 0.15, 3.3); g.add(eye); }
        g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); village.add(g);
        return { S, g, tail, a: 0, jump: 0, spout: 2, met: false };
      },
      update(R, dt, t) {
        const done = state().done.whale;
        R.a += dt * 0.16; const rad = 14; const x = R.S.x + Math.cos(R.a) * rad; const z = R.S.z + Math.sin(R.a) * rad;
        // 숨 쉬러 올라왔다 내려가고, 가끔 크게 뛰어오른다
        const swim = Math.sin(t * 0.55); if (R.jump > 0) R.jump = Math.max(0, R.jump - dt / 2.4);
        const j = R.jump > 0 ? Math.sin((1 - R.jump) * Math.PI) : 0;
        R.g.position.set(x, SEA_Y - 1.15 + swim * 0.55 + j * 4.2, z);
        R.g.rotation.set(-swim * 0.08 - (R.jump > 0 ? Math.cos((1 - R.jump) * Math.PI) * 0.75 : 0), -R.a, 0, 'YXZ');
        R.tail.rotation.x = Math.sin(t * 1.7) * 0.3;
        const p = pp(); const d = Math.hypot(p.x - x, p.z - z);
        R.spout -= dt;
        if (R.spout <= 0 && d < 90) { R.spout = 3.2 + Math.random() * 2; if (swim > 0.2 || j > 0) A.burst(V(x, SEA_Y + 1.0 + j * 4, z), '#e8f6ff', 14, 6); }
        if (!done && !R.met && inCity() && d < 24) { R.met = true; R.jump = 1; sfx.splash(); later(1.3, () => { A.burst(V(R.g.position.x, SEA_Y + 0.4, R.g.position.z), '#ffffff', 40, 9); sfx.splash(); complete('whale'); }); }
        if (done && R.jump <= 0 && d < 40 && Math.random() < dt * 0.07) { R.jump = 1; sfx.splash(); }
      },
      stop(R) { village.remove(R.g); },
      where: (R) => (R ? { x: R.S.x, z: R.S.z } : seaOf()),
    };
  }

  // ---------- 🏮 소원 등불 축제 ----------
  {
    const paper = M('#ffd9a0', { emissive: '#ff8a2a', emissiveIntensity: 1.5, roughness: 0.6 }); const frame = M('#8a3a22');
    const lGeo = new THREE.CylinderGeometry(0.3, 0.22, 0.6, 8); const capGeo = new THREE.CylinderGeometry(0.24, 0.31, 0.06, 8);
    const lantern = (k = 1) => { const g = new THREE.Group(); g.add(mesh(lGeo, paper)); g.add(mesh(capGeo, frame, 0, 0.32, 0)); g.add(mesh(capGeo, frame, 0, -0.32, 0)); g.scale.setScalar(k); return g; };
    const standSpot = () => { for (const [x, z] of [[6.5, 5.5], [-6.5, 5.5], [6.5, -5.5], [-6.5, -5.5], [0, 8], [8, 0]]) if (!blocked(x, z, 1.2)) return { x, z }; return { x: 6.5, z: 5.5 }; };
    H.lantern = {
      start() {
        const S = standSpot(); const y = heightAt(S.x, S.z); const R = { S, y, sky: [], mine: [], used: prog('lantern') };
        // 등불 탁자
        const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(1.9, 0.12, 0.95), M('#b98248'), 0, 0.85, 0));
        for (const [x, z] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6), M('#7a5232'), x, 0.42, z));
        g.add(mesh(new THREE.BoxGeometry(1.95, 0.5, 0.02), M('#e2533f'), 0, 0.6, 0.48));
        for (const x of [-0.6, 0, 0.6]) { const l = lantern(0.7); l.position.set(x, 1.15, 0); g.add(l); }
        for (const s of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 6), M('#7a5232'), s * 1.15, 1.3, 0)); const l = lantern(0.8); l.position.set(s * 1.15, 2.75, 0); g.add(l); }
        g.position.set(S.x, y, S.z); g.rotation.y = Math.atan2(-S.x, -S.z); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); village.add(g); R.g = g;
        R.label = makeLabel('🏮 소원 등불', '#fff6c8', 'rgba(110,40,20,0.7)'); R.label.scale.set(2.6, 0.65, 1); R.label.position.set(S.x, y + 3.6, S.z); village.add(R.label);
        R.col = { x: S.x, z: S.z, r: 1.0 }; A.colliders().push(R.col);
        // 하늘로 떠오르는 등불들 (광장 둘레)
        for (let i = 0; i < 26; i++) { const l = lantern(0.9 + (i % 3) * 0.25); const a = i * 2.4; const d = 6 + (i * 37 % 30); l.userData = { x: Math.cos(a) * d, z: Math.sin(a) * d, y: (i * 53) % 44, v: 0.8 + (i % 4) * 0.2, ph: i }; village.add(l); R.sky.push(l); }
        return R;
      },
      update(R, dt, t) {
        for (const l of R.sky) { const u = l.userData; u.y += dt * u.v; if (u.y > 46) u.y = 0; l.position.set(u.x + Math.sin(t * 0.4 + u.ph) * 1.2, 2.5 + u.y, u.z + Math.cos(t * 0.33 + u.ph) * 1.2); l.rotation.y = t * 0.3 + u.ph; l.visible = u.y > 0.3; }
        for (let i = R.mine.length - 1; i >= 0; i--) { const l = R.mine[i]; l.userData.t += dt; l.position.y += dt * (0.5 + Math.min(1, l.userData.t / 3) * 0.9); l.position.x += Math.sin(t * 0.7 + i) * dt * 0.3; l.rotation.y += dt * 0.4; if (l.userData.t > 45) { village.remove(l); R.mine.splice(i, 1); } }
      },
      stop(R) { village.remove(R.g, R.label, ...R.sky, ...R.mine); R.col.off = true; R.label.material.map?.dispose(); },
      targets(R, x, z, consider) {
        const d = Math.hypot(R.S.x - x, R.S.z - z); const n = prog('lantern');
        if (d < 3.2 && n < 3) consider(d - 2.0, { kind: 'event', pos: { x: R.S.x, y: R.y + 2.4, z: R.S.z }, label: `🏮 소원 등불 띄우기 (${n}/3)`, run: () => release(R) });
      },
      where: (R) => (R ? { x: R.S.x, z: R.S.z + 2 } : { x: 0, z: 8 }),
    };
    function release(R) {
      const st = state(); const n = prog('lantern'); if (n >= 3) return;
      st.prog.lantern = n + 1;
      const p = pp(); const l = lantern(1.1); l.position.set(p.x + Math.sin(P.facing) * 0.8, p.y + 1.5, p.z + Math.cos(P.facing) * 0.8); l.userData = { t: 0 }; village.add(l); R.mine.push(l);
      sfx.magic(); A.burst(l.position.clone(), '#ffb84a', 12, 3);
      A.toast(`🏮 "${WISHES[(hash(`wish:${save.day}`) + n) % WISHES.length]}"`);
      if (n === 0) { // 첫 등불: 반나절 동안 경험치가 조금 더 붙는다
        const now = save.day + save.clock; const b = save.buffs?.xp;
        if (save.buffs && !(b && b.until > now && b.val >= 0.1)) save.buffs.xp = { id: 'xp', name: '경험치 +10%', icon: '🏮', val: 0.1, until: now + 0.5 };
        later(1.6, () => complete('lantern'));
      }
      A.persist(); refresh();
    }
  }

  // ---------- 🌠 유성우의 밤 ----------
  {
    const starM = new THREE.MeshBasicMaterial({ color: '#fff6c8', fog: false });
    const tailM = new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const fragM = M('#fff3a0', { emissive: '#ffcf33', emissiveIntensity: 2.2, roughness: 0.3 });
    const beamM = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const tailGeo = new THREE.CylinderGeometry(0.03, 0.22, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5); // 머리가 +z, 꼬리가 뒤로
    const headGeo = new THREE.SphereGeometry(0.3, 10, 8); const fragGeo = new THREE.OctahedronGeometry(0.34, 0); const beamGeo = new THREE.CylinderGeometry(0.25, 0.6, 16, 10, 1, true);
    const landing = () => { // 내 둘레의 걸어갈 수 있는 자리 (큰 섬 밖이면 광장 둘레)
      const p = onMain() ? pp() : { x: 0, z: 0 };
      for (let k = 0; k < 40; k++) { const a = Math.random() * 6.283; const d = 16 + Math.random() * 36; const x = p.x + Math.cos(a) * d; const z = p.z + Math.sin(a) * d; if (walkable(x, z, 1.2)) return { x, z }; }
      return null;
    };
    H.meteor = {
      start() { return { sky: [], falls: [], frags: [], next: 2.5, skyNext: 0.5 }; },
      update(R, dt, t) {
        const p = pp(); const done = state().done.meteor;
        // 하늘을 가로지르는 별똥별
        R.skyNext -= dt;
        if (R.skyNext <= 0 && R.sky.length < 7) {
          R.skyNext = 0.35 + Math.random() * 0.9;
          const g = new THREE.Group(); g.add(mesh(headGeo, starM)); const tl = mesh(tailGeo, tailM); tl.scale.set(2.2, 2.2, 26); g.add(tl);
          const a = Math.random() * 6.283; const d = 60 + Math.random() * 130; g.position.set(p.x + Math.cos(a) * d, 70 + Math.random() * 60, p.z + Math.sin(a) * d);
          const v = V(-70 - Math.random() * 30, -24 - Math.random() * 14, 40 + (Math.random() - 0.5) * 50); g.lookAt(g.position.clone().add(v)); g.userData = { v, life: 1.1 + Math.random() * 0.7 }; scene.add(g); R.sky.push(g);
        }
        for (let i = R.sky.length - 1; i >= 0; i--) { const g = R.sky[i]; g.position.addScaledVector(g.userData.v, dt); g.userData.life -= dt; if (g.userData.life <= 0) { scene.remove(g); R.sky.splice(i, 1); } }
        // 근처에 떨어지는 별똥 조각
        R.next -= dt;
        if (R.next <= 0 && inCity()) {
          R.next = done ? 9 + Math.random() * 5 : 3.2 + Math.random() * 2.6;
          const S = R.frags.length + R.falls.length < 6 ? landing() : null;
          if (S) { const y = heightAt(S.x, S.z); const g = new THREE.Group(); g.add(mesh(headGeo, starM)); const tl = mesh(tailGeo, tailM); tl.scale.set(1.6, 1.6, 9); g.add(tl); const from = V(S.x + 26, y + 46, S.z - 14); g.position.copy(from); g.lookAt(S.x, y, S.z); scene.add(g); R.falls.push({ g, from, to: V(S.x, y + 0.4, S.z), k: 0 }); }
        }
        for (let i = R.falls.length - 1; i >= 0; i--) {
          const f = R.falls[i]; f.k += dt / 1.15; f.g.position.lerpVectors(f.from, f.to, Math.min(1, f.k));
          if (f.k < 1) continue;
          scene.remove(f.g); R.falls.splice(i, 1);
          const near = Math.hypot(f.to.x - p.x, f.to.z - p.z) < 60;
          A.burst(f.to.clone(), '#ffe27a', near ? 22 : 6, 7); if (near) { A.ringFx(f.to.clone(), '#ffe27a', 4); sfx.crystal(); }
          const g = new THREE.Group(); const gem = mesh(fragGeo, fragM, 0, 0.5, 0); gem.scale.y = 1.4; g.add(gem); g.add(mesh(beamGeo, beamM, 0, 8, 0));
          g.position.set(f.to.x, f.to.y - 0.4, f.to.z); village.add(g); R.frags.push({ g, gem, x: f.to.x, z: f.to.z, y: f.to.y - 0.4, life: 80 });
        }
        for (let i = R.frags.length - 1; i >= 0; i--) {
          const f = R.frags[i]; f.life -= dt; f.gem.rotation.y += dt * 2; f.gem.position.y = 0.5 + Math.sin(t * 3 + f.x) * 0.1;
          const got = inCity() && Math.hypot(f.x - p.x, f.z - p.z) < 1.7 && Math.abs(p.y - f.y) < 3;
          if (got) pick(f);
          if (got || f.life <= 0) { village.remove(f.g); R.frags.splice(i, 1); } else if (f.life < 6) f.g.scale.setScalar(Math.max(0.05, f.life / 6));
        }
      },
      stop(R) { for (const g of R.sky) scene.remove(g); for (const f of R.falls) scene.remove(f.g); for (const f of R.frags) village.remove(f.g); },
      where: () => null,
    };
    function pick(f) {
      const st = state(); const pos = V(f.x, f.y + 1.2, f.z);
      sfx.coin(); A.burst(pos, '#fff3a0', 14, 5); A.addCoins(st.done.meteor ? 6 : 10, pos);
      st.prog.meteor = prog('meteor') + 1;
      if (!st.done.meteor && st.prog.meteor >= BY_ID.meteor.goal) complete('meteor');
      hud(); refresh();
    }
  }

  // ---------- 👻 도깨비불 술래잡기 ----------
  {
    const HOME = { x: 6, z: 46, r: 24 };
    const tex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
      const g = x.createRadialGradient(48, 52, 2, 48, 52, 46); g.addColorStop(0, 'rgba(240,255,250,1)'); g.addColorStop(0.35, 'rgba(120,255,220,.9)'); g.addColorStop(1, 'rgba(60,220,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96);
      x.fillStyle = '#123a44'; for (const ex of [38, 58]) { x.beginPath(); x.ellipse(ex, 48, 4, 6, 0, 0, Math.PI * 2); x.fill(); }
      x.strokeStyle = '#123a44'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.arc(48, 56, 8, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const ok = (x, z) => Math.hypot(x - HOME.x, z - HOME.z) < HOME.r && walkable(x, z, 0.5);
    const hop = (R, far = true) => { // 다른 자리로 훌쩍 (플레이어에게서 멀리)
      const p = pp();
      for (let k = 0; k < 60; k++) { const a = Math.random() * 6.283; const d = Math.sqrt(Math.random()) * HOME.r; const x = HOME.x + Math.cos(a) * d; const z = HOME.z + Math.sin(a) * d; if (ok(x, z) && (!far || Math.hypot(x - p.x, z - p.z) > 13)) { R.x = x; R.z = z; return; } }
    };
    H.wisp = {
      start() {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); sp.scale.setScalar(1.7); sp.renderOrder = 7; village.add(sp);
        const R = { sp, x: HOME.x, z: HOME.z, dir: 0, run: 0, rest: 0, turn: 0, hint: 0 }; hop(R, false); return R;
      },
      update(R, dt, t) {
        const st = state(); const done = st.done.wisp; const p = pp(); const n = prog('wisp');
        const dx = R.x - p.x; const dz = R.z - p.z; const d = Math.hypot(dx, dz);
        const speed = 4.0 + Math.min(4, n) * 0.35;
        // 가까이 오면 달아나다가, 4초쯤 달아나면 숨이 차서 잠깐 쉰다
        if (R.rest > 0) R.rest -= dt;
        else if (inCity() && d < 8.5 && !done) { R.run += dt; R.dir = Math.atan2(dx, dz) + Math.sin(t * 2.3) * 0.7; move(R, speed * dt); if (R.run > 4) { R.run = 0; R.rest = 1.6; } }
        else { R.run = Math.max(0, R.run - dt); R.turn -= dt; if (R.turn <= 0) { R.turn = 1.5 + Math.random() * 2; R.dir = Math.random() * 6.283; } move(R, 0.9 * dt); }
        const y = heightAt(R.x, R.z) + 1.25 + Math.sin(t * 2.6) * 0.22 - (R.rest > 0 ? 0.35 : 0);
        R.sp.position.set(R.x, y, R.z); R.sp.material.rotation = Math.sin(t * 3) * 0.15; R.sp.scale.setScalar(1.7 + Math.sin(t * 5) * 0.1);
        if (!done && inCity() && !P.ride && d < 1.5 && Math.abs(p.y - (y - 1.25)) < 2.5) {
          st.prog.wisp = n + 1; sfx.pickup(); A.burst(V(R.x, y, R.z), '#8fffe0', 20, 6); A.floatText(V(R.x, y + 0.8, R.z), `잡았다! ${n + 1}/${BY_ID.wisp.goal}`, '#bffff0');
          if (st.prog.wisp >= BY_ID.wisp.goal) complete('wisp'); else { hop(R); R.rest = 0; R.run = 0; if (n === 0) A.toast('👻 "히히, 또 잡아 봐!" 도깨비불이 다른 곳으로 달아났어요.'); }
          hud(); refresh();
        }
        if (!done && inCity() && d > 30 && d < 90) { R.hint -= dt; if (R.hint <= 0) { R.hint = 14; A.burst(V(R.x, y + 1.5, R.z), '#8fffe0', 6, 3); } }
      },
      stop(R) { village.remove(R.sp); },
      where: (R) => (R ? { x: R.x, z: R.z } : { x: HOME.x, z: HOME.z }),
    };
    function move(R, step) {
      for (const da of [0, 0.6, -0.6, 1.3, -1.3, 2.2, -2.2, Math.PI]) { const a = R.dir + da; const x = R.x + Math.sin(a) * step; const z = R.z + Math.cos(a) * step; if (ok(x, z)) { R.x = x; R.z = z; if (da) R.dir = a; return; } }
    }
  }

  // =====================================================================
  // 행사 열고 닫기
  // =====================================================================
  function open(E) {
    if (run[E.id]) return;
    run[E.id] = H[E.id].start();
    const st = state();
    if (!st.told[E.id] && !st.done[E.id]) {
      if (A.introduced?.() === false) return; // v5.30 행사 소개 미션이 열리기 전에는 조용히 열어만 둔다
      st.told[E.id] = true; sfx.bell();
      A.banner(`${E.icon} ${E.name} 시작!`, `${E.where} · ${isTouch ? '왼쪽 위 빨간 단추' : 'O 키'}로 자세히`, 'ev');
    }
  }
  function close(E, quiet = false) {
    const R = run[E.id]; if (!R) return;
    H[E.id].stop(R); delete run[E.id];
    if (!quiet && !state().done[E.id] && inCity() && A.introduced?.() !== false) A.toast(`${E.icon} ${E.name}${'이가'.charAt(hasBatchim(E.name) ? 0 : 1)} 끝났어요. 또 열리는 날은 📅 행사 달력에서 봐요.`);
  }
  const hasBatchim = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };

  // ---------- 섬 명물·오늘의 섬 ----------
  const isleToday = () => ISLE_ROTA[(save.day * 5 + 1) % ISLE_ROTA.length];
  function useSpot(I) {
    const st = state(); const S = SPOTS[I.id];
    if (st.spots[I.id] === save.day) { sfx.fail(); A.toast('오늘은 이미 했어요. 내일 또 와요.'); return; }
    st.spots[I.id] = save.day;
    P.facing = Math.atan2(I.spot.x - pp().x, I.spot.z - pp().z);
    sfx.pickup(); A.burst(V(I.spot.x, heightAt(I.spot.x, I.spot.z) + 1.4, I.spot.z), '#ffe9a0', 18, 5);
    for (const [name, qty] of Object.entries(S.items ?? {})) A.addItem(name, qty);
    if (S.bonus && Math.random() < S.bonus[1]) A.addItem(S.bonus[0], 1);
    if (S.heal) A.heal(S.heal[0], S.heal[1]);
    A.gainXp(12); A.toast(S.done);
    A.persist(); refresh();
  }
  // 채집할 때 main.js가 묻는다: 오늘의 섬이면 한 개 더
  function forageBonus(x, z) {
    const I = ISLANDS.find((q) => q.id === isleToday());
    return I && Math.hypot(x - I.x, z - I.z) < I.r + 12 ? 1 : 0;
  }

  // E 안내
  function targets(x, z, consider) {
    for (const id of Object.keys(run)) H[id].targets?.(run[id], x, z, consider);
    for (const I of ISLANDS) {
      if (!I.spot || !SPOTS[I.id] || Math.hypot(I.x - x, I.z - z) > I.r + 10) continue;
      const d = Math.hypot(I.spot.x - x, I.spot.z - z);
      if (d < I.spot.reach && state().spots[I.id] !== save.day) consider(d - I.spot.reach + 1, { kind: 'event', pos: { x: I.spot.x, y: heightAt(I.spot.x, I.spot.z) + 2.2, z: I.spot.z }, label: SPOTS[I.id].label, run: () => useSpot(I) });
    }
  }

  // ---------- 도장 꾸밈: 축제 풍선, 등불 친구 ----------
  const deco = { balloon: null, lantern: null };
  function decoStep(dt, t) {
    const vis = player.visible !== false && !A.diving();
    const onB = perkOn('balloon');
    if (onB && !deco.balloon) {
      const g = new THREE.Group(); const m = M('#ff5f7a', { roughness: 0.25, emissive: '#ff5f7a', emissiveIntensity: 0.25 });
      const b = mesh(new THREE.SphereGeometry(0.3, 14, 10), m); b.scale.y = 1.2; g.add(b); g.add(mesh(new THREE.ConeGeometry(0.06, 0.1, 6), m, 0, -0.4, 0));
      const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: '#ffffff' })); line.frustumCulled = false; scene.add(line);
      scene.add(g); deco.balloon = { g, line, pos: pp().clone().add(V(0, 3, 0)) };
    }
    if (deco.balloon) {
      const B = deco.balloon; B.g.visible = B.line.visible = onB && vis;
      if (onB) {
        const p = pp(); const hand = V(p.x - Math.cos(P.facing) * 0.35, p.y + 1.25, p.z + Math.sin(P.facing) * 0.35);
        const want = V(hand.x - Math.sin(P.facing) * 0.35, p.y + 3.0 + Math.sin(t * 1.6) * 0.08, hand.z - Math.cos(P.facing) * 0.35);
        if (B.pos.distanceTo(want) > 12) B.pos.copy(want); else B.pos.lerp(want, Math.min(1, dt * 4.5));
        B.g.position.copy(B.pos); B.g.rotation.z = (B.pos.x - want.x) * 0.5;
        const a = B.line.geometry.attributes.position; a.setXYZ(0, hand.x, hand.y, hand.z); a.setXYZ(1, B.pos.x, B.pos.y - 0.42, B.pos.z); a.needsUpdate = true;
      }
    }
    const onL = perkOn('lantern');
    if (onL && !deco.lantern) {
      const g = new THREE.Group(); const paper = M('#ffd9a0', { emissive: '#ff8a2a', emissiveIntensity: 1.6 }); const fr = M('#8a3a22');
      g.add(mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.3, 8), paper)); g.add(mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.04, 8), fr, 0, 0.17, 0)); g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 8), fr, 0, -0.17, 0));
      const light = new THREE.PointLight('#ffb060', 0, 9, 1.6); g.add(light); scene.add(g); deco.lantern = { g, light };
    }
    if (deco.lantern) {
      const L = deco.lantern; L.g.visible = onL && vis;
      if (onL) { const p = pp(); const a = t * 0.9; L.g.position.set(p.x + Math.cos(a) * 0.95, p.y + 1.7 + Math.sin(t * 1.8) * 0.14, p.z + Math.sin(a) * 0.95); L.g.rotation.y = -a; L.light.intensity = A.isNight() ? 7 : 0; }
    }
  }

  // ---------- 매 프레임 ----------
  let slow = 0;
  function update(dt, tm) {
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
    decoStep(dt, tm);
    const st = state();
    // 날이 바뀌었으면 어제 행사는 조용히 치운다
    for (const id of Object.keys(run)) if (runDay !== save.day || !eventsOn(save.day).includes(id)) close(BY_ID[id], true);
    runDay = save.day;
    for (const E of today()) {
      const on = inWindow(E);
      if (on && !run[E.id]) { if (inCity() && (st.told[E.id] || st.done[E.id] || (A.canAct() && A.quiet()))) open(E); }
      else if (!on && run[E.id]) close(E);
      if (run[E.id]) H[E.id].update(run[E.id], dt, tm);
    }
    slow -= dt;
    if (slow <= 0) { slow = 1; hud(); if (inCity()) checkTrips(); if (shopOpen() && !(run.merchant && H.merchant.near(run.merchant))) A.togglePanel('eventShopPanel', false); }
  }

  // ---------- 📅 행사 달력 ----------
  const panel = el('aside', 'panel side-panel hidden'); panel.id = 'eventPanel';
  const body = el('div'); const cnt = el('small');
  {
    const head = el('div', 'panel-head'); const h2 = el('h2', null, '📅 행사 달력'); h2.appendChild(cnt);
    const x = el('button', 'x', '✕'); x.type = 'button'; x.addEventListener('click', () => toggle(false));
    head.append(h2, x); panel.append(head, body); document.body.appendChild(panel);
    const menu = document.querySelector('#invPanel .inv-menu');
    if (menu) {
      const b = el('button', 'mbtn', '📅'); b.type = 'button'; b.id = 'eventBtn'; b.appendChild(el('span', null, '행사 달력'));
      b.addEventListener('click', () => toggle());
      const after = document.getElementById('treasureBtn') ?? document.getElementById('mapBtn');
      if (after) after.after(b); else menu.appendChild(b);
    }
  }
  const isOpen = () => !panel.classList.contains('hidden');
  function toggle(show) { A.togglePanel('eventPanel', show); if (isOpen()) render(); }
  function refresh() { if (isOpen()) render(); if (shopOpen()) renderShop(); }
  const timeOf = (E) => `${hourText(E.from)} ~ ${hourText(E.to)}`;
  function guide(E) {
    const w = H[E.id].where(run[E.id]);
    if (!w) { A.toast(`${E.icon} ${E.how}`); return; }
    A.setPin({ name: w.name ?? E.name, emoji: E.icon, x: w.x, z: w.z });
    toggle(false);
  }
  function render() {
    const st = state(); body.replaceChildren(); cnt.textContent = `${save.day}일차`;
    // 오늘의 행사
    const sec = (title, sub) => { const d = el('div', 'ev-sec'); d.append(el('b', null, title)); if (sub) d.append(el('i', null, sub)); body.appendChild(d); };
    sec('🎉 오늘의 행사');
    const list = today();
    if (!list.length) body.appendChild(el('div', 'ev-next', '오늘은 행사가 없어요.'));
    for (const E of list) {
      const live = inWindow(E); const done = st.done[E.id]; const over = !live && overToday(E);
      const card = el('div', `ev-card${done ? ' done' : live ? ' live' : over ? ' over' : ''}`);
      card.append(el('i', null, E.icon), el('b', null, E.name), el('span', 'tag', done ? '✅ 도장 받음' : live ? (E.goal ? `진행 중 ${prog(E.id)}/${E.goal}` : '지금 열렸어요') : over ? '끝났어요' : `${hourText(E.from)}부터`));
      card.append(el('small', null, `🕒 ${timeOf(E)} · 📍 ${E.id === 'merchant' ? H.merchant.harbor().name : E.where}`), el('p', null, E.how));
      if (live && !done) { const b = el('button', null, '📍 길 안내'); b.type = 'button'; b.addEventListener('click', () => guide(E)); card.appendChild(b); }
      body.appendChild(card);
    }
    // 다가오는 행사
    sec('🗓️ 다가오는 행사');
    const next = el('div', 'ev-next');
    for (let d = 1; d <= 4; d++) { const day = save.day + d; next.append(el('span', null, d === 1 ? `내일 (${day}일차)` : `${day}일차`), el('span', null, eventsOn(day).map((id) => `${BY_ID[id].icon} ${BY_ID[id].name}`).join(' · '))); }
    body.appendChild(next);
    // 오늘의 섬
    sec('🏝️ 오늘의 섬');
    const I = ISLANDS.find((q) => q.id === isleToday());
    const isle = el('div', 'ev-isle');
    if (I) isle.append(document.createTextNode(`${I.emoji} ${I.name}: 오늘 여기서 채집하면 한 개씩 더 나와요.`));
    const perks = ISLANDS.filter((q) => q.spot && SPOTS[q.id]);
    isle.appendChild(el('small', null, `섬 명물(하루 한 번): ${perks.map((q) => `${st.spots[q.id] === save.day ? '✅' : '▫️'} ${q.emoji} ${SPOTS[q.id].label.replace(/^\S+\s/, '')}`).join(' · ')}`));
    body.appendChild(isle);
    // 도장
    const n = total();
    sec('📅 행사 도장', `${n}개`);
    const grid = el('div', 'ev-stamps');
    for (const E of EVENTS) { const c = st.stamps[E.id] ?? 0; const d = el('div', `ev-stamp${c ? '' : ' zero'}`, E.icon); d.title = E.name; d.appendChild(el('small', null, c ? `×${c}` : '0')); grid.appendChild(d); }
    body.appendChild(grid);
    const nextMile = MILES.find((m) => !st.miles[m.n]);
    const bar = el('div', 'ev-bar'); const f = el('div'); f.style.width = `${Math.min(100, (n / (nextMile?.n ?? MILES[MILES.length - 1].n)) * 100)}%`; bar.appendChild(f); body.appendChild(bar);
    const miles = el('div', 'ev-miles');
    for (const m of MILES) {
      const got = Boolean(st.miles[m.n]); const row = el('div', `ev-mile${got ? ' got' : ''}`);
      row.append(el('b', null, got ? '✅' : `${m.n}개`), el('span', null, m.text));
      if (got && m.perk) { const on = st.opt[m.perk] !== false; const b = el('button', on ? null : 'ghost', on ? '켜짐' : '꺼짐'); b.type = 'button'; b.addEventListener('click', () => { st.opt[m.perk] = !on; A.persist(); render(); }); row.appendChild(b); }
      miles.appendChild(row);
    }
    body.appendChild(miles);
    // 섬 여행 도장
    const seen = tripCount();
    sec('🧳 섬 여행 도장', `${seen}/${ISLANDS.length}곳`);
    const trip = el('div', 'ev-trip');
    for (const q of ISLANDS) { const ok = save.isles?.seen?.includes(q.id); const d = el('div', ok ? null : 'todo', ok ? q.emoji : '❔'); d.appendChild(el('small', null, q.name)); trip.appendChild(d); }
    body.appendChild(trip);
    const tm = el('div', 'ev-miles');
    for (const t of TRIPS) { const got = Boolean(st.trips[t.n]); const row = el('div', `ev-mile${got ? ' got' : ''}`); row.append(el('b', null, got ? '✅' : `${t.n}곳`), el('span', null, t.text)); tm.appendChild(row); }
    body.appendChild(tm);
  }

  // 이웃에게 알려 줄 오늘의 행사 (Claude 대화·체험 모드)
  const summary = () => ({ today: today().map((E) => `${E.icon} ${E.name} (${timeOf(E)}, ${E.id === 'merchant' ? H.merchant.harbor().name : E.where}${state().done[E.id] ? ', 플레이어는 이미 해냄' : ''})`).join(' / ') || null });

  return {
    update, targets, toggle, forageBonus, summary, render,
    // 테스트·확인용
    EVENTS, eventsOn, state, run, today, total, complete, checkMiles, checkTrips, isleToday, useSpot, shop, renderShop, H,
    open: (id) => open(BY_ID[id]), close: (id) => close(BY_ID[id], true),
  };
}
