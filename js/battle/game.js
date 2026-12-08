// 별똥섬 대난투: 친구들과 함께하는 온라인 배틀 (공개 방 / 코드 비공개 방, 파밍, 줄어드는 안개, 관전)
import * as THREE from '../../vendor/three.mjs';
import { makeHumanoid, animateHumanoid, applyWear, makeLabel, mat } from '../models.js?v=4.10';
import { OUTFITS, WEARS, WEAR_SLOTS } from '../data.js?v=4.7';
import { sfx } from '../sfx.js?v=4.5';
import { music } from '../music.js?v=4.9';
import { openChannel, openLobby, makeCode, cleanCode } from './net.js?v=1';
import { buildArena, floorAt, pushOut, blocked, makeChest, makeBalloon, rngOf, ISLE_R, MAP_HALF } from './map.js?v=3';
import { weaponModel, itemModel } from './weapons3d.js?v=1';
import { WEAPONS, USES, USE_ORDER, RARITY, itemIcon, itemName, itemColor, rollWeapon, rollUse, sanitizeItem } from './items.js?v=2';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 무시 */ } } };
const isTouch = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches);
if (isTouch) document.body.classList.add('is-touch');
const params = new URLSearchParams(location.search);

// ================= 내 정보 (이름, 반딧불 시에서 입은 옷) =================
function myLook() {
  try {
    const s = JSON.parse(store.get('fv3d_save_v3') ?? 'null');
    if (!s) return { o: 'default' };
    const w = {}; for (const k of ['hat', 'face', 'neck', 'back', 'top', 'bottom', 'hair']) if (typeof s.wear?.[k] === 'string') w[k] = s.wear[k];
    return { o: typeof s.outfit === 'string' ? s.outfit : 'default', w };
  } catch { return { o: 'default' }; }
}
const WEAR_BY_ID = Object.fromEntries(WEARS.map((w) => [w.id, w]));
const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
function dress(mesh, look) {
  const o = OUTFITS.find((x) => x.id === look?.o) ?? OUTFITS[0];
  const w = look?.w ?? {}; const out = { top: hex(w.top), bottom: hex(w.bottom), hair: hex(w.hair) };
  for (const s of WEAR_SLOTS) { const v = w[s.id]; out[s.id] = v === 'none' ? 'none' : WEAR_BY_ID[v] ? { kind: WEAR_BY_ID[v].kind, color: WEAR_BY_ID[v].color } : null; }
  try { applyWear(mesh, o, out); } catch { /* 모르는 옷은 무시 */ }
}
const cleanName = (s) => String(s ?? '').replace(/[<>]/g, '').trim().slice(0, 10) || '반딧불';
let myName = cleanName(store.get('fv_battle_name') ?? `반딧불${Math.floor(10 + Math.random() * 89)}`);
const look = myLook();
const stats = (() => { try { return { games: 0, wins: 0, kills: 0, ...JSON.parse(store.get('fv_battle') ?? '{}') }; } catch { return { games: 0, wins: 0, kills: 0 }; } })();
const saveStats = () => store.set('fv_battle', JSON.stringify(stats));

// ================= 3D 기본 =================
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.5 : 2));
renderer.shadowMap.enabled = !isTouch;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#cfe8f5', 110, 420);
const camera = new THREE.PerspectiveCamera(isTouch ? 64 : 58, 1, 0.1, 1200);
const hemi = new THREE.HemisphereLight('#e4f3ff', '#6a8a4a', 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#4fa6ea') }, bottom: { value: new THREE.Color('#e3f4ff') } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6 + 0.15, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.8)), 1.0); }',
}));
scene.add(sky);
function resize() { const w = innerWidth; const h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// 대기 화면 뒤에서 천천히 도는 섬
const world = new THREE.Group(); scene.add(world);
let A = null; // 지금 섬
function setArena(seed) {
  if (A) { world.remove(A.root); A.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  A = buildArena(world, seed);
}
setArena(Math.floor(Math.random() * 1e9));

// ================= 화면 전환 =================
const screens = ['lobby', 'room', 'hud'];
function show(id) { for (const s of screens) $(s).classList.toggle('hidden', s !== id); }
let toastT = null;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms); }

// ================= 로비 =================
$('nameInput').value = myName;
$('nameInput').addEventListener('change', () => { myName = cleanName($('nameInput').value); $('nameInput').value = myName; store.set('fv_battle_name', myName); });
function renderStats() { $('myStats').textContent = stats.games ? `내 기록 · ${stats.games}판 · 🏆 ${stats.wins}번 우승 · ⚔️ ${stats.kills}명 쓰러뜨림` : ''; }
renderStats();
let pubPick = true;
for (const b of $('pubSeg').children) b.addEventListener('click', () => { pubPick = b.dataset.v === '1'; for (const x of $('pubSeg').children) x.classList.toggle('on', x === b); });

let lobby = null;
let roomsSig = null;
function renderRooms(list) {
  const sig = JSON.stringify(list.map((r) => [r.code, r.name, r.count, r.max, r.playing]));
  if (sig === roomsSig) return; roomsSig = sig;
  const box = $('roomList'); box.textContent = '';
  $('lobbyStatus').textContent = list.length ? `${list.length}개` : '';
  if (!list.length) { box.append(el('p', 'empty', '아직 열린 공개 방이 없어요. 직접 만들어 보세요!')); return; }
  for (const r of list) {
    const row = el('button', 'room-row'); row.type = 'button';
    row.append(el('b', '', r.name), el('span', '', `${r.playing ? '⚔️ 경기 중' : '⏳ 기다리는 중'} · ${r.count}/${r.max}`));
    row.disabled = r.count >= r.max;
    row.addEventListener('click', () => enterRoom(r.code, false));
    box.append(row);
  }
}
async function startLobby() {
  if (lobby) return;
  try { lobby = await openLobby(renderRooms); setTimeout(() => { if (!lobby?.rooms().length) $('lobbyStatus').textContent = ''; }, 6000); } catch (e) { console.warn(e); $('lobbyStatus').textContent = '목록을 못 불러왔어요'; }
}
startLobby();
$('createBtn').addEventListener('click', () => { sfx.unlock(); enterRoom(makeCode(), true, { pub: pubPick, max: Number($('maxSel').value) }); });
$('joinBtn').addEventListener('click', () => { sfx.unlock(); const c = cleanCode($('codeInput').value); if (c.length !== 5) { $('lobbyMsg').textContent = '코드 5글자를 넣어 주세요.'; return; } enterRoom(c, false); });
$('codeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });

// ================= 방 (대기실 + 경기 공통) =================
let ch = null; // 방 채널
let me = ''; // 내 아이디
const people = new Map(); // id → { name, look }
let info = null; // { code, name, pub, max } 방 설정 (방장이 정함)
let hostId = '';
let botN = 0;
let joinTimer = null;
const amHost = () => hostId === me;
// 방장은 방을 만든 사람. 방장이 나가면 남은 사람 중 아이디가 가장 앞선 사람이 이어받는다.
function pickHost() {
  if (!hostId || hostId === me || people.has(hostId)) return hostId;
  hostId = [me, ...people.keys()].sort()[0];
  if (hostId === me) { toast('👑 방장이 나가서 내가 방장이 됐어요'); if (info) sendRoom(); if (M) setTimeout(checkWin, 300); }
  return hostId;
}

async function enterRoom(code, create, opts = {}) {
  myName = cleanName($('nameInput').value); store.set('fv_battle_name', myName);
  $('lobbyMsg').textContent = '';
  show('room'); $('roomTitle').textContent = '연결하는 중…'; $('roomSub').textContent = ''; $('roomCode').textContent = code; $('peopleList').textContent = ''; $('roomMsg').textContent = '';
  people.clear(); botN = 0; info = create ? { code, name: `${myName}의 방`, pub: opts.pub, max: opts.max } : null;
  try { ch = await openChannel(`room-${code}`, code); } catch (e) { console.warn(e); show('lobby'); $('lobbyMsg').textContent = '연결하지 못했어요. 잠시 후 다시 해 주세요.'; return; }
  me = ch.id; hostId = create ? me : '';
  ch.on(onMsg);
  ch.onJoin((p) => { ch.send({ t: 'hi', name: myName, look }, p); if (amHost() && info) sendRoom(p); });
  ch.onLeave(onLeave);
  if (!create) {
    // 방장을 기다린다. 오래 아무도 없으면 없는 방
    joinTimer = setTimeout(() => { if (!info) { leaveRoom(); $('lobbyMsg').textContent = '그 코드의 방을 찾지 못했어요. 코드를 확인해 주세요.'; } }, 15000);
  }
  renderRoom();
}
function sendRoom(to = null) {
  ch.send({ t: 'room', info, bots: botN, playing: Boolean(M), match: M ? matchSnapshot() : null }, to);
}
function advertise() {
  if (!lobby) return;
  if (amHost() && info?.pub) lobby.advertise({ code: info.code, name: info.name, host: myName, count: people.size + 1, max: info.max, playing: Boolean(M) });
  else lobby.stop();
}
function leaveRoom() {
  clearTimeout(joinTimer);
  if (M) endMatch(true);
  lobby?.stop();
  ch?.leave(); ch = null; people.clear(); info = null;
  show('lobby'); renderStats();
}
$('leaveBtn').addEventListener('click', leaveRoom);
$('copyBtn').addEventListener('click', () => { navigator.clipboard?.writeText($('roomCode').textContent).then(() => toast('📋 코드를 복사했어요')).catch(() => {}); });
$('botPlus').addEventListener('click', () => { botN = Math.min((info?.max ?? 8) - 1 - people.size, botN + 1); sendRoom(); renderRoom(); });
$('botMinus').addEventListener('click', () => { botN = Math.max(0, botN - 1); sendRoom(); renderRoom(); });
$('startBtn').addEventListener('click', () => { if (amHost() && !M) hostStart(); });

function renderRoom() {
  if (!ch) return;
  pickHost();
  const ready = Boolean(info);
  $('roomTitle').textContent = ready ? info.name : '방을 찾는 중…';
  $('roomSub').textContent = ready ? (info.pub ? '🌍 공개 방 · 목록에서 누구나 들어올 수 있어요' : '🔒 비공개 방 · 코드를 아는 친구만 들어와요') : '방장과 연결하고 있어요';
  const list = $('peopleList'); list.textContent = '';
  const all = [[me, { name: myName }], ...people];
  for (const [id, p] of all.sort((a, b) => (a[0] === hostId ? -1 : b[0] === hostId ? 1 : 0))) {
    const li = el('li', '', `${id === hostId ? '👑 ' : ''}${p.name}${id === me ? ' (나)' : ''}`);
    list.append(li);
  }
  for (let i = 0; i < botN; i++) list.append(el('li', 'bot', `🤖 연습 봇 ${i + 1}`));
  $('roomCount').textContent = ready ? `${all.length + botN}/${info.max}` : '';
  $('botRow').classList.toggle('hidden', !amHost() || !ready);
  $('botCount').textContent = botN;
  $('startBtn').classList.toggle('hidden', !amHost() || !ready);
  $('startBtn').disabled = all.length + botN < 2;
  $('roomMsg').textContent = !ready ? '' : M ? '⚔️ 경기 중이에요. 끝나면 같이 할 수 있어요.' : amHost() ? (all.length + botN < 2 ? '친구가 들어오거나 연습 봇을 넣으면 시작할 수 있어요.' : '모두 모이면 시작을 눌러요!') : '방장이 시작하길 기다리는 중…';
  advertise();
}

function onLeave(p) {
  const was = people.get(p); people.delete(p);
  if (was && !M) toast(`👋 ${was.name} 님이 나갔어요`);
  if (M) { const e = M.ents.get(p); if (e?.alive) { killEnt(e, null, true); } }
  const oldHost = hostId; if (oldHost === p && !info) { leaveRoom(); $('lobbyMsg').textContent = '방장이 나갔어요.'; return; }
  pickHost();
  if (M && oldHost === p) { for (const e of M.ents.values()) if (e.bot && e.alive) killEnt(e, null, true); }
  renderRoom();
}

// ================= 메시지 =================
function onMsg(m, from) {
  if (!m || typeof m !== 'object') return;
  switch (m.t) {
    case 'hi': {
      const isNew = !people.has(from);
      people.set(from, { name: cleanName(m.name), look: m.look });
      if (isNew && !M) toast(`🙌 ${cleanName(m.name)} 님이 들어왔어요`);
      if (amHost() && info && people.size + 1 > info.max) { ch.send({ t: 'full' }, from); }
      const e = M?.ents.get(from); if (e && !e.dressed) { dress(e.mesh, m.look); e.dressed = true; }
      renderRoom(); break;
    }
    case 'room': {
      if (hostId && from !== hostId) break;
      hostId = from;
      info = { code: cleanCode(m.info?.code), name: String(m.info?.name ?? '방').slice(0, 16), pub: Boolean(m.info?.pub), max: clamp(Number(m.info?.max) || 8, 2, 20) };
      botN = clamp(Number(m.bots) || 0, 0, 19); clearTimeout(joinTimer);
      if (m.playing && m.match && !M) joinRunning(m.match);
      renderRoom(); break;
    }
    case 'full': if (!info || people.size + 1 > info.max) { leaveRoom(); $('lobbyMsg').textContent = '방이 꽉 찼어요.'; } break;
    case 'start': if (from === hostId && info) startMatch(m); break;
    default: if (M) matchMsg(m, from);
  }
}

// ================= 경기 =================
const BAL_T = 30; // 열기구가 섬을 지나가는 시간(초)
const BAL_Y = 75;
let M = null; // 지금 경기
const P = { x: 0, y: 0, z: 0, vy: 0, face: 0, hp: 100, sh: 0, alive: false, slots: [null, null, null], cur: 0, uses: { bandage: 0, potion: 0, shield: 0 }, cd: 0, dash: 0, dashCd: 0, dx: 0, dz: 0, inv: 0, using: null, onBal: false, glide: false, kills: 0, swing: 0, sk: 1, ground: true, kx: 0, kz: 0, speed: 0, outT: 0 };

function stormPlan(seed) {
  const rng = rngOf(seed ^ 0x5bd1e995);
  const out = [{ cx: 0, cz: 0, r: 280 }];
  const spec = [[60, 95, 130, 1], [125, 155, 78, 2], [180, 205, 42, 4], [225, 245, 17, 7], [260, 280, 0, 12]];
  let prev = out[0];
  const plan = [];
  for (const [w, s, r, dps] of spec) {
    const room = Math.max(0, (prev.r > 200 ? 100 : prev.r) - r);
    let cx; let cz;
    for (let t = 0; t < 20; t++) { const a = rng() * Math.PI * 2; const d = Math.sqrt(rng()) * room * 0.85; cx = (prev.r > 200 ? 0 : prev.cx) + Math.cos(a) * d; cz = (prev.r > 200 ? 0 : prev.cz) + Math.sin(a) * d; if (Math.hypot(cx, cz) < ISLE_R - r * 0.6 - 10) break; }
    const c = { cx, cz, r }; plan.push({ wait: w, end: s, from: prev, to: c, dps }); prev = c;
  }
  return plan;
}
function stormAt(t) {
  const plan = M.storm;
  let cur = plan[0].from; let next = plan[0].to; let dps = 1; let label = '안개가 다가와요'; let left = plan[0].wait - t;
  for (const ph of plan) {
    if (t < ph.wait) { cur = ph.from; next = ph.to; dps = ph.dps; left = ph.wait - t; label = '안개가 줄어들기까지'; break; }
    if (t < ph.end) { const k = (t - ph.wait) / (ph.end - ph.wait); cur = { cx: ph.from.cx + (ph.to.cx - ph.from.cx) * k, cz: ph.from.cz + (ph.to.cz - ph.from.cz) * k, r: ph.from.r + (ph.to.r - ph.from.r) * k }; next = ph.to; dps = ph.dps; left = ph.end - t; label = '안개가 줄어드는 중'; break; }
    cur = ph.to; next = ph.to; dps = ph.dps; left = 0; label = '';
  }
  return { ...cur, next, dps, left, label };
}

// 안개 벽
const stormWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 160, 128, 1, true), new THREE.MeshBasicMaterial({ color: '#8a4dff', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, fog: false }));
stormWall.visible = false; scene.add(stormWall);

// 사람(나, 친구, 봇) 모습
function makeWeaponParts(mesh) {
  const u = mesh.userData;
  u.tool.visible = false; // 원래 도구는 숨기고 손에 대전 무기를 쥔다
  u.wm = new THREE.Group(); (u.handSlot ?? u.tool).add(u.wm);
  // 낙하산 대신 반딧불 우산
  const umb = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), mat('#ffd23f', { side: THREE.DoubleSide, emissive: '#7a5200', emissiveIntensity: 0.4 })); cap.scale.y = 0.6; umb.add(cap);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4), mat('#5a4030')); stick.position.y = -0.7; umb.add(stick);
  umb.position.y = 3.6; umb.visible = false; mesh.add(umb); u.umb = umb;
}
function setWeaponLook(mesh, w, r) {
  const u = mesh.userData;
  for (const c of [...u.wm.children]) { u.wm.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  if (w === 'fist' || !WEAPONS[w]) return;
  const m = weaponModel(w, r);
  if (w === 'bow') { m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(0, 0.1, 0); }
  m.scale.setScalar(1.2);
  u.wm.add(m);
}
function makeEnt(id, name, lk, opts = {}) {
  const mesh = makeHumanoid(); dress(mesh, lk); makeWeaponParts(mesh); setWeaponLook(mesh, 'fist', 0);
  mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const label = makeLabel(name, opts.me ? '#ffe68a' : '#ffffff', 'rgba(0,0,0,0.45)'); label.position.y = 2.75; label.scale.set(2.4, 0.6, 1); mesh.add(label);
  if (opts.me) label.visible = false;
  world.add(mesh); mesh.visible = false;
  return { id, name, mesh, label, x: 0, y: BAL_Y, z: 0, tx: 0, ty: BAL_Y, tz: 0, ry: 0, tr: 0, s: 0, air: false, hp: 100, sh: 0, alive: true, bot: Boolean(opts.bot), me: Boolean(opts.me), w: 'fist', wr: 0, sw: 0, onBal: true, glide: false, dressed: Boolean(lk), seen: 0 };
}

function matchSnapshot() {
  return { seed: M.seed, el: matchTime(), roster: [...M.ents.values()].map((e) => ({ id: e.id, name: e.name, bot: e.bot, alive: e.alive })), taken: [...M.taken], drops: [...M.drops.values()].filter((d) => !M.taken.has(d.id)) };
}
const matchTime = () => (M ? (performance.now() - M.t0) / 1000 : 0);

function hostStart() {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const bots = Array.from({ length: botN }, (_, i) => ({ id: `bot${i}:${me}`, name: `🤖봇${i + 1}` }));
  const roster = [{ id: me, name: myName }, ...[...people].map(([id, p]) => ({ id, name: p.name })), ...bots.map((b) => ({ ...b, bot: true }))];
  const msg = { t: 'start', seed, delay: 3.5, roster };
  ch.send(msg); startMatch(msg);
}

function setupMatch(seed, roster) {
  setArena(seed);
  M = { seed, t0: 0, ents: new Map(), taken: new Set(), drops: new Map(), lootMeshes: new Map(), chestMeshes: new Map(), storm: stormPlan(seed), shots: [], fx: [], bots: [], ended: false, dropN: 0, bal: null, feed: [], place: 0, sendT: 0, botSendT: 0 };
  // 열기구 길
  const r2 = rngOf(seed ^ 0x9e3779b9); const a = r2() * Math.PI * 2; const off = (r2() - 0.5) * 90;
  const nx = Math.cos(a); const nz = Math.sin(a);
  M.bal = { x0: -nx * 240 - nz * off, z0: -nz * 240 + nx * off, x1: nx * 240 - nz * off, z1: nz * 240 + nx * off, mesh: makeBalloon() };
  M.bal.mesh.rotation.y = Math.atan2(nx, nz); world.add(M.bal.mesh);
  for (const r of roster) {
    const id = String(r.id); if (M.ents.has(id)) continue;
    const isMe = id === me;
    const lk = isMe ? look : r.bot ? { o: OUTFITS[(M.ents.size * 3) % OUTFITS.length].id } : people.get(id)?.look;
    const e = makeEnt(id, isMe ? myName : cleanName(r.name), lk, { me: isMe, bot: r.bot });
    if (r.alive === false) e.alive = false;
    M.ents.set(id, e);
    if (r.bot) M.bots.push({ e, ...newBrain(e) });
  }
  // 바닥 물건, 상자
  for (const l of A.loot) addLootMesh(l);
  for (const c of A.chests) { const m = makeChest(); m.position.set(c.x, c.y, c.z); m.rotation.y = c.yaw; world.add(m); M.chestMeshes.set(c.id, m); }
}

function startMatch(m) {
  const roster = Array.isArray(m.roster) ? m.roster.slice(0, 20) : [];
  if (M) endMatch(true);
  setupMatch(Number(m.seed) || 1, roster);
  M.t0 = performance.now() + clamp(Number(m.delay) || 3, 0, 6) * 1000;
  const mine = M.ents.get(me);
  Object.assign(P, { hp: 100, sh: 0, alive: Boolean(mine), slots: [null, null, null], cur: 0, uses: { bandage: 0, potion: 0, shield: 0 }, cd: 0, dash: 0, dashCd: 0, inv: 0, using: null, onBal: true, glide: false, kills: 0, vy: 0, outT: 0, streak: 0, lastKill: -1e9 });
  P.cur = -1; // 맨손
  M.place = 0;
  startHud();
  renderRoom();
  if (!mine) startSpectate();
}

function joinRunning(snap) {
  // 경기 중에 들어온 사람: 관전부터
  setupMatch(Number(snap.seed) || 1, Array.isArray(snap.roster) ? snap.roster.slice(0, 20) : []);
  M.t0 = performance.now() - clamp(Number(snap.el) || 0, 0, 600) * 1000;
  for (const id of snap.taken ?? []) applyTook(String(id), null, true);
  for (const d of snap.drops ?? []) addDrop(d);
  for (const e of M.ents.values()) { e.onBal = matchTime() < BAL_T; if (!e.alive) e.mesh.visible = false; }
  P.alive = false; P.onBal = false;
  startHud(); startSpectate();
}

function endMatch(quiet = false) {
  if (!M) return;
  for (const e of M.ents.values()) world.remove(e.mesh);
  for (const m of M.lootMeshes.values()) world.remove(m);
  for (const m of M.chestMeshes.values()) world.remove(m);
  for (const s of M.shots) world.remove(s.mesh);
  for (const f of M.fx) world.remove(f.o);
  world.remove(M.bal.mesh);
  for (const h of A.houses) h.roof.visible = true;
  M = null; stormWall.visible = false; P.alive = false; $('crosshair').classList.add('hidden'); toggleBigMap(false);
  $('vignette').classList.remove('on');
  if (document.pointerLockElement) document.exitPointerLock();
  if (!quiet) { show('room'); renderRoom(); }
}

// ---------- 물건 ----------
const beamGeo = new THREE.CylinderGeometry(0.1, 0.1, 7, 6, 1, true);
const discGeo = new THREE.CircleGeometry(0.75, 24);
function addLootMesh(l) {
  const g = new THREE.Group(); g.position.set(l.x, l.y, l.z);
  const color = itemColor(l.item);
  const m = itemModel(l.item); const spin = new THREE.Group(); spin.add(m);
  if (l.item.k === 'w') { m.rotation.z = 0.5; m.position.set(0.2, -0.25, 0); spin.scale.setScalar(1.15); spin.position.y = 1.0; } else { spin.scale.setScalar(1.5); spin.position.y = 0.45; }
  g.add(spin);
  const disc = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06; g.add(disc);
  if (l.item.k === 'w' && l.item.r > 0) { const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: l.item.r === 2 ? 0.5 : 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 3.5; g.add(beam); }
  g.userData = { spin, y0: spin.position.y, ph: Math.random() * 6 };
  world.add(g); M.lootMeshes.set(l.id, g);
}
function addDrop(d) {
  const item = sanitizeItem(d.item); if (!item || !d.id || M.drops.has(d.id)) return;
  const x = Number(d.x) || 0; const z = Number(d.z) || 0;
  const l = { id: String(d.id), x, z, y: floorAt(A, x, z, Number(d.y) || 99), item };
  M.drops.set(l.id, l); addLootMesh(l);
}
function lootById(id) { return A.loot.find((l) => l.id === id) ?? M.drops.get(id) ?? null; }
function chestItems(id, luck) {
  let h = M.seed; for (const ch2 of id) h = Math.imul(h ^ ch2.charCodeAt(0), 16777619);
  const r = rngOf(h);
  return [rollWeapon(r, 0.4 + luck), rollUse(r), ...(r() < 0.4 ? [rollUse(r)] : [])];
}
function requestTake(id) {
  if (M.taken.has(id) || M.pending === id) return;
  M.pending = id; setTimeout(() => { if (M?.pending === id) M.pending = null; }, 1500);
  if (amHost()) hostTake(id, me); else ch.send({ t: 'take', id }, hostId);
}
function hostTake(id, by) {
  if (!M || M.taken.has(id)) return;
  if (!lootById(id) && !A.chests.some((c) => c.id === id)) return;
  ch.send({ t: 'took', id, by }); applyTook(id, by);
}
function applyTook(id, by, quiet = false) {
  if (M.taken.has(id)) return;
  M.taken.add(id);
  const lm = M.lootMeshes.get(id); if (lm) { world.remove(lm); lm.traverse((o) => { if (o.geometry && o.geometry !== beamGeo && o.geometry !== discGeo) o.geometry.dispose(); }); M.lootMeshes.delete(id); if (!quiet) burst(lm.position.clone().setY(lm.position.y + 0.8), '#ffffff', 5, 3); }
  const cm = M.chestMeshes.get(id);
  const chest = A.chests.find((c) => c.id === id);
  if (cm) { cm.userData.lid.rotation.x = -1.9; cm.userData.glow.intensity = 0; }
  if (quiet) return;
  if (cm && chest) { burst(new THREE.Vector3(chest.x, chest.y + 1, chest.z), '#ffd76a', 14); if (Math.hypot(chest.x - P.x, chest.z - P.z) < 30) sfx.coin(); }
  if (M.pending === id) M.pending = null;
  // 받은 사람이 나 또는 내 봇이면 가방에 넣는다
  const items = chest ? chestItems(id, chest.luck) : [lootById(id)?.item].filter(Boolean);
  if (by === me && P.alive) {
    if (chest) { // 상자 물건은 발밑에 쏟아 놓고, 무기 하나와 소모품은 바로 줍는다
      for (const it of items) giveItem(it, chest);
    } else for (const it of items) giveItem(it, lootById(id));
  } else { const b = M.bots.find((x) => x.e.id === by); if (b) for (const it of items) botGive(b, it); }
}
function giveItem(it, at) {
  if (it.k === 'u') {
    const u = USES[it.u]; const room = u.max - P.uses[it.u];
    const n = Math.min(room, it.n); P.uses[it.u] += n;
    if (n > 0) { sfx.pickup(); toast(`${u.icon} ${u.name} +${n}`, 1500); }
    if (n < it.n) dropItem({ k: 'u', u: it.u, n: it.n - n });
  } else {
    let slot = P.slots.findIndex((s) => !s);
    if (slot < 0) { slot = P.cur >= 0 ? P.cur : 0; dropItem(P.slots[slot]); }
    P.slots[slot] = it; P.cur = slot; sfx.pickup();
    toast(`${WEAPONS[it.w].icon} ${itemName(it)} (${RARITY[it.r].name})`, 1600);
  }
  renderSlots();
}
function dropItem(it, x = P.x, z = P.z) {
  if (!it) return;
  const a = Math.random() * Math.PI * 2;
  const d = { id: `${me}:${M.dropN++}`, x: x + Math.cos(a) * 1.2, y: P.y + 1, z: z + Math.sin(a) * 1.2, item: it };
  ch.send({ t: 'drop', list: [d] }); addDrop(d);
}

// ---------- 메시지 (경기 중) ----------
function matchMsg(m, from) {
  const e = M.ents.get(from);
  switch (m.t) {
    case 'st': if (e && !e.me && !e.bot) netState(e, m); break;
    case 'bs': if (from === hostId && Array.isArray(m.l)) for (const s of m.l) { const b = M.ents.get(String(s.id)); if (b?.bot) netState(b, s); } break;
    case 'take': if (amHost()) hostTake(String(m.id), from); break;
    case 'took': if (from === hostId) applyTook(String(m.id), String(m.by)); break;
    case 'drop': if (Array.isArray(m.list)) for (const d of m.list.slice(0, 8)) if (String(d.id).startsWith(`${from}:`) || (String(d.id).startsWith('bot') && from === hostId)) addDrop(d); break;
    case 'hit': {
      const to = String(m.to);
      if (to === me) takeHit(Number(m.dmg), Number(m.kx) || 0, Number(m.kz) || 0, from === hostId && m.by ? String(m.by) : from);
      else if (amHost()) { const b = M.bots.find((x) => x.e.id === to); if (b) botHit(b, Number(m.dmg), Number(m.kx) || 0, Number(m.kz) || 0, from); }
      break;
    }
    case 'shot': if (e) spawnShot({ ...m, by: from, fake: true }); break;
    case 'swing': {
      const who = m.id && from === hostId ? M.ents.get(String(m.id)) : e;
      if (who && !who.me) { const k = clamp(Number(m.k) || 1, 1, 4); const w = WEAPONS[m.w] ? m.w : 'fist'; who.mesh.userData.swing = 1; who.mesh.userData.swingKind = k; who.mesh.userData.swingSpd = w === 'hammer' ? 2.6 : 4.2; setTimeout(() => { if (M && who.alive) swingFx(who.x, who.y, who.z, who.ry, w, clamp(Number(m.r) || 0, 0, 2), k); }, w === 'hammer' ? 230 : 110); }
      break;
    }
    case 'dead': {
      const id = String(m.id); const v = M.ents.get(id);
      if (v && (id === from || (v.bot && from === hostId))) killEnt(v, m.by ? String(m.by) : null);
      break;
    }
    case 'end': if (from === hostId) showResult(m.win ? String(m.win) : null); break;
  }
}
function netState(e, s) {
  e.tx = Number(s.x) || 0; e.ty = Number(s.y) || 0; e.tz = Number(s.z) || 0; e.tr = Number(s.r) || 0; e.s = Number(s.s) || 0; e.air = Boolean(s.a);
  e.hp = clamp(Number(s.hp) || 0, 0, 100); e.sh = clamp(Number(s.sh) || 0, 0, 100);
  const w = WEAPONS[s.w] ? s.w : 'fist'; const r = clamp(Number(s.wr) || 0, 0, 2);
  if (w !== e.w || r !== e.wr) { e.w = w; e.wr = r; setWeaponLook(e.mesh, w, r); }
  e.onBal = Boolean(s.b); e.glide = Boolean(s.g);
  if (!e.seen) { e.x = e.tx; e.y = e.ty; e.z = e.tz; e.ry = e.tr; }
  e.seen = performance.now();
}

// ---------- 전투 ----------
const curW = () => (P.cur >= 0 && P.slots[P.cur] ? P.slots[P.cur] : { k: 'w', w: 'fist', r: 0 });
function enemies(byId) { return [...M.ents.values()].filter((e) => e.alive && e.id !== byId && !e.onBal); }
function entPos(e) { return e.me ? { x: P.x, y: P.y, z: P.z } : { x: e.x, y: e.y, z: e.z }; }

// 조준: PC는 화면이 보는 쪽(조준점), 폰은 몸이 보는 쪽. 근처 적이 그 방향에 있으면 맞춰 준다.
function aimDir(melee = false, reach = 3) {
  const d = isTouch && !camLock ? new THREE.Vector3(Math.sin(P.face), 0, Math.cos(P.face)) : new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  let best = null; let bestK = melee ? 0.15 : isTouch ? 0.8 : 0.955; let bestD = 1e9;
  for (const e of enemies(me)) {
    const q = entPos(e); const v = new THREE.Vector3(q.x - P.x, q.y + 1.1 - (P.y + 1.35), q.z - P.z); const dist = v.length();
    if (dist > (melee ? reach + 2.5 : 55) || dist < 0.01) continue;
    const k = (v.x * d.x + v.z * d.z) / (Math.hypot(v.x, v.z) || 1);
    if (melee ? (k > bestK && dist < bestD) : k > bestK) { if (melee) bestD = dist; else bestK = k; best = v.normalize(); }
  }
  if (best && melee) { best.y = 0; best.normalize(); }
  return best ?? d;
}
function attack() {
  if (!M || M.ended || !P.alive || P.onBal || P.glide || P.cd > 0 || matchTime() < 0) return;
  if (P.using) { P.using = null; $('useBar').classList.add('hidden'); } // 회복 중에 공격하면 회복을 멈추고 바로 공격
  const it = curW(); const W = WEAPONS[it.w];
  P.cd = W.cd;
  const melee = W.kind === 'melee';
  const d = aimDir(melee, W.slam ?? W.range); P.face = Math.atan2(d.x, d.z);
  const u = M.ents.get(me).mesh.userData;
  if (melee) {
    P.sk = it.w === 'hammer' ? 3 : (P.sk % 2) + 1;
    u.swing = 1; u.swingKind = P.sk; u.swingSpd = it.w === 'hammer' ? 2.6 : 4.2;
    sfx.swing(P.sk); ch.send({ t: 'swing', k: P.sk, w: it.w, r: it.r });
    if (!W.slam) { P.kx += d.x * 6; P.kz += d.z * 6; } // 한 발 내디디며 벤다
    const delay = it.w === 'hammer' ? 230 : 110;
    setTimeout(() => { if (M && P.alive) { swingFx(P.x, P.y, P.z, P.face, it.w, it.r, P.sk); meleeHit(it, d); } }, delay);
  } else {
    u.swing = 1; u.swingKind = 4; u.swingSpd = 5;
    const s = { x: +(P.x + d.x * 0.9).toFixed(2), y: +(P.y + 1.35).toFixed(2), z: +(P.z + d.z * 0.9).toFixed(2), dx: +d.x.toFixed(3), dy: +d.y.toFixed(3), dz: +d.z.toFixed(3), w: it.w, r: it.r };
    ch.send({ t: 'shot', ...s }); spawnShot({ ...s, by: me });
    if (it.w === 'bow') { sfx.swing(3); sfx.jump(); } else { sfx.crystal(); sfx.swing(1); burst(new THREE.Vector3(s.x, s.y, s.z), '#ffb04a', 6, 3); }
  }
}
function meleeHit(it, d) {
  const W = WEAPONS[it.w]; const dmg = W.dmg[it.r];
  let n = 0;
  for (const e of enemies(me)) {
    const q = entPos(e); const dx = q.x - P.x; const dz = q.z - P.z; const dist = Math.hypot(dx, dz);
    if (Math.abs(q.y - P.y) > 2.4) continue;
    if (dist > (W.slam ?? W.range) + 0.5) continue;
    if (!W.slam && dist > 0.8 && (dx * d.x + dz * d.z) / dist < 0.2) continue;
    sendHit(e, dmg, dx / (dist || 1), dz / (dist || 1)); n++;
  }
  if (W.slam) { sfx.heavy(); shake = 0.3; }
  if (n) { sfx.hit(it.w === 'fist' ? 0.8 : 1.3); shake = Math.max(shake, 0.18); hitMark(); }
}
// 베는 궤적, 망치 충격파
const arcGeo = new THREE.RingGeometry(1.5, 3.1, 28, 1, -1.15, 2.3);
const jabGeo = new THREE.RingGeometry(0.9, 2.2, 20, 1, -0.7, 1.4);
function swingFx(x, y, z, yaw, w, r, kind = 1) {
  if (!M) return;
  const color = w === 'fist' ? '#ffffff' : RARITY[r].color;
  if (w === 'hammer') {
    const c = new THREE.Vector3(x + Math.sin(yaw) * 1.3, y + 0.12, z + Math.cos(yaw) * 1.3);
    ringFx(c, color, WEAPONS.hammer.slam); ringFx(c, '#ffffff', WEAPONS.hammer.slam * 0.6); burst(c, '#c9b089', 14, 6);
    if (r === 2) burst(c, '#fff38a', 10, 9);
    return;
  }
  const o = new THREE.Mesh(w === 'fist' ? jabGeo : arcGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  o.rotation.order = 'YXZ'; o.rotation.set(-Math.PI / 2 + (kind === 2 ? 0.35 : -0.35), yaw - Math.PI / 2, 0); o.position.set(x, y + 1.25, z);
  world.add(o); M.fx.push({ o, v: null, life: 0.2, kind: 'a', dir: kind === 2 ? -1 : 1, yaw });
}
let hitMarkT = null;
function hitMark() { const h = $('hitMark'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); clearTimeout(hitMarkT); hitMarkT = setTimeout(() => h.classList.remove('on'), 220); }
function sendHit(e, dmg, kx, kz, by = me) {
  dmg = Math.round(dmg);
  const q = entPos(e); floatText(new THREE.Vector3(q.x, q.y + 2.4, q.z), String(dmg), e.sh > 0 ? '#7fd6ff' : dmg >= 30 ? '#ffd23f' : '#ffffff', 0.9 + Math.min(1, dmg / 40));
  burst(new THREE.Vector3(q.x, q.y + 1.2, q.z), e.sh > 0 ? '#7fd6ff' : '#ffffff', 8);
  if (e.sh > 0) ringFx(new THREE.Vector3(q.x, q.y + 1.1, q.z), '#7fd6ff', 1.6);
  e.pop = 1;
  if (e.me) takeHit(dmg, kx, kz, by);
  else if (e.bot) { if (amHost()) { const b = M.bots.find((x) => x.e === e); if (b) botHit(b, dmg, kx, kz, by); } else ch.send({ t: 'hit', to: e.id, dmg, kx, kz }, hostId); }
  else ch.send({ t: 'hit', to: e.id, dmg, kx, kz, by }, e.id);
}
function takeHit(dmg, kx, kz, by) {
  if (!P.alive || P.onBal || P.inv > 0 || !(dmg > 0)) return;
  dmg = Math.min(dmg, 60);
  const s = Math.min(P.sh, dmg); P.sh -= s; P.hp -= dmg - s;
  P.kx += kx * 7; P.kz += kz * 7; P.using = null; $('useBar').classList.add('hidden');
  sfx.hurt(); shake = 0.3; flash();
  if (P.hp <= 0) { P.hp = 0; dieMe(by); }
  renderBars();
}
function flash() { const v = $('vignette'); v.classList.remove('hurt'); void v.offsetWidth; v.classList.add('hurt'); }

// 화살과 불덩이
const arrowGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6); const arrowHeadGeo = new THREE.ConeGeometry(0.08, 0.24, 6);
const trailGeo = new THREE.ConeGeometry(0.07, 2.6, 6, 1, true); const ballGeo = new THREE.SphereGeometry(0.3, 14, 10); const haloGeo = new THREE.SphereGeometry(0.55, 12, 8);
const ARROW_C = ['#fff6d0', '#8fd0ff', '#ffd23f']; const FIRE_C = ['#ff8a2a', '#ff5a1a', '#ffd23f'];
function spawnShot(s) {
  const W = WEAPONS[s.w]; if (!W || W.kind !== 'shot' || !M) return;
  const r = clamp(Number(s.r) || 0, 0, 2);
  const d = new THREE.Vector3(Number(s.dx) || 0, clamp(Number(s.dy) || 0, -0.7, 0.7), Number(s.dz) || 0).normalize();
  const mesh = new THREE.Group(); mesh.position.set(Number(s.x) || 0, Number(s.y) || 0, Number(s.z) || 0);
  if (s.w === 'bow') {
    mesh.add(new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: '#8b5a2b' })));
    const head = new THREE.Mesh(arrowHeadGeo, new THREE.MeshBasicMaterial({ color: ARROW_C[r] })); head.position.y = 0.6; mesh.add(head);
    const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ color: ARROW_C[r], transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); trail.position.y = -1.7; trail.rotation.x = Math.PI; mesh.add(trail);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  } else {
    mesh.add(new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: '#fff3c0' })));
    mesh.add(new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: FIRE_C[r], transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })));
    mesh.add(new THREE.PointLight(FIRE_C[r], 4, 10));
  }
  world.add(mesh);
  M.shots.push({ mesh, d, w: s.w, r, by: s.by, fake: Boolean(s.fake), life: s.w === 'bow' ? 1.5 : 2.2, speed: W.speed, tr: 0 });
}
function updateShots(dt) {
  for (let i = M.shots.length - 1; i >= 0; i--) {
    const s = M.shots[i]; const p = s.mesh.position;
    s.life -= dt;
    let hit = null; let wall = false;
    const steps = 4; const len = (s.speed * dt) / steps;
    for (let k = 0; k < steps && !hit && !wall; k++) {
      p.addScaledVector(s.d, len);
      // 완만한 언덕은 타고 넘고, 가파른 벽·건물에는 막힌다
      const gy = A.hAt(p.x, p.z) + 0.55;
      if (p.y < gy) { if (gy - p.y < len * 1.6 + 0.05) p.y = gy; else { wall = true; break; } }
      if (blocked(A, p.x, p.y, p.z)) { wall = true; break; }
      for (const e of M.ents.values()) {
        if (!e.alive || e.id === s.by || e.onBal) continue;
        const q = entPos(e);
        if (Math.hypot(q.x - p.x, q.z - p.z) < 0.85 && p.y > q.y - 0.3 && p.y < q.y + 2.2) { hit = e; break; }
      }
    }
    if (s.w === 'staff') { s.tr -= dt; if (s.tr <= 0) { s.tr = 0.03; burst(p.clone(), FIRE_C[s.r], 1, 1.2); } s.mesh.children[1].scale.setScalar(1 + Math.sin(s.life * 30) * 0.15); }
    if (hit || wall || s.life <= 0) {
      const W = WEAPONS[s.w];
      const bot = String(s.by).startsWith('bot');
      const mine = !s.fake && (s.by === me || (amHost() && bot));
      if (mine) {
        const dmg = W.dmg[s.r] * (bot ? 0.6 : 1);
        if (hit) sendHit(hit, dmg, s.d.x, s.d.z, s.by);
        if (W.splash) for (const e of enemies(s.by)) { if (e === hit) continue; const q = entPos(e); const dd = Math.hypot(q.x - p.x, q.y + 1 - p.y, q.z - p.z); if (dd < W.splash) sendHit(e, dmg * 0.6, (q.x - p.x) / (dd || 1), (q.z - p.z) / (dd || 1), s.by); }
        if (hit && s.by === me) { sfx.hit(1.1); hitMark(); }
      }
      const near = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
      if (W.splash) {
        burst(p.clone(), FIRE_C[s.r], 22, 9); burst(p.clone(), '#fff3c0', 8, 4);
        ringFx(new THREE.Vector3(p.x, Math.max(A.hAt(p.x, p.z) + 0.15, p.y - 1), p.z), FIRE_C[s.r], W.splash);
        const o = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: FIRE_C[s.r], transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.copy(p); world.add(o); M.fx.push({ o, v: null, life: 0.3, kind: 's', r: W.splash * 1.7 });
        if (near < 45) { sfx.heavy(); shake = Math.max(shake, 0.35 * (1 - near / 45)); }
      } else { burst(p.clone(), hit ? '#ffffff' : '#c9b089', hit ? 8 : 4, 4); if (!hit && near < 25) sfx.land(); }
      world.remove(s.mesh); M.shots.splice(i, 1);
    }
  }
}

function dieMe(by) {
  if (!P.alive) return;
  P.alive = false;
  const alive = [...M.ents.values()].filter((e) => e.alive).length;
  M.place = alive;
  // 가진 물건을 그 자리에 떨어뜨린다
  const list = [];
  for (const it of P.slots) if (it) list.push(it);
  for (const k of USE_ORDER) if (P.uses[k] > 0) list.push({ k: 'u', u: k, n: P.uses[k] });
  const drops = list.map((it, i) => { const a = (i / Math.max(1, list.length)) * Math.PI * 2; return { id: `${me}:${M.dropN++}`, x: P.x + Math.cos(a) * 1.4, y: P.y + 1, z: P.z + Math.sin(a) * 1.4, item: it }; });
  if (drops.length) { ch.send({ t: 'drop', list: drops }); for (const d of drops) addDrop(d); }
  P.slots = [null, null, null]; P.uses = { bandage: 0, potion: 0, shield: 0 };
  ch.send({ t: 'dead', id: me, by });
  killEnt(M.ents.get(me), by);
  stats.games++; saveStats();
  const kn = by ? M.ents.get(by)?.name : null;
  const d = $('downed'); d.innerHTML = ''; d.append(el('b', '', '쓰러졌어요'), el('span', '', `${kn ? `${kn}에게 · ` : ''}${M.place}등`)); d.classList.remove('hidden', 'show'); void d.offsetWidth; d.classList.add('show');
  setTimeout(() => { d.classList.add('hidden'); if (M && !M.ended) startSpectate(); }, 2400);
}
function killEnt(e, by, left = false) {
  if (!e || !e.alive) return;
  e.alive = false;
  const q = entPos(e);
  elimFx(q.x, q.y, q.z);
  e.mesh.visible = false;
  const killer = by ? M.ents.get(by) : null;
  addFeed(left ? { text: `🚪 ${e.name} 나감` } : killer ? { a: killer.name, icon: WEAPONS[killer.w]?.icon ?? '⚔️', b: e.name, mine: by === me, me: e.id === me } : { icon: '🌀', b: e.name, me: e.id === me });
  if (by === me && e.id !== me) {
    P.kills++; stats.kills++; saveStats();
    const now = performance.now(); P.streak = now - (P.lastKill ?? -1e9) < 12000 ? (P.streak ?? 1) + 1 : 1; P.lastKill = now;
    killPop(e.name, P.kills, P.streak); sfx.crystal(); sfx.coin(); setTimeout(() => sfx.chargeFull(), 120);
    M.slow = 0.35; shake = Math.max(shake, 0.3);
  }
  const left2 = [...M.ents.values()].filter((x) => x.alive).length;
  if ([10, 5, 3, 2].includes(left2) && M.ents.size > left2) announce(left2 === 2 ? '⚡ 마지막 승부! 단둘이 남았어요' : `🔥 ${left2}명 남았어요`);
  const pill = $('aliveN').parentElement; pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
  if (spec.id === e.id) setTimeout(() => nextSpec(1), 1200);
  if (amHost()) setTimeout(checkWin, 300);
}
// 쓰러지면 빛기둥이 솟고 몸이 반딧불이 되어 날아오른다
const pillarGeo = new THREE.CylinderGeometry(0.6, 0.6, 1, 20, 1, true);
function elimFx(x, y, z) {
  if (!M) return;
  const pos = new THREE.Vector3(x, y, z);
  const o = new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  o.position.copy(pos); world.add(o); M.fx.push({ o, v: null, life: 1.1, kind: 'b' });
  ringFx(pos.clone().setY(y + 0.12), '#ffe68a', 4); ringFx(pos.clone().setY(y + 0.12), '#ffffff', 2.2);
  burst(pos.clone().setY(y + 1), '#ffe68a', 18, 7);
  const m = new THREE.MeshBasicMaterial({ color: '#fff38a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 26; i++) { const f = new THREE.Mesh(partGeo, m); f.scale.setScalar(1.6); f.position.set(x + (Math.random() - 0.5) * 0.9, y + Math.random() * 1.9, z + (Math.random() - 0.5) * 0.9); world.add(f); M.fx.push({ o: f, v: new THREE.Vector3((Math.random() - 0.5) * 1.6, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 1.6), life: 1.2 + Math.random() * 0.8, kind: 'f', ph: Math.random() * 6 }); }
  if (Math.hypot(x - camera.position.x, z - camera.position.z) < 50) sfx.heavy();
}
let killPopT = null;
function killPop(name, n, streak) {
  const k = $('killPop');
  k.innerHTML = ''; k.append(el('small', '', streak >= 2 ? `연속 처치 ×${streak}` : '처치!'), el('b', '', name), el('span', 'kn', `⚔️ ${n}`));
  k.classList.toggle('streak', streak >= 2);
  k.classList.remove('hidden', 'show'); void k.offsetWidth; k.classList.add('show');
  clearTimeout(killPopT); killPopT = setTimeout(() => k.classList.add('hidden'), 2600);
}
let annT = null;
function announce(text) { const a = $('announce'); a.textContent = text; a.classList.remove('hidden', 'show'); void a.offsetWidth; a.classList.add('show'); clearTimeout(annT); annT = setTimeout(() => a.classList.add('hidden'), 2600); }
function checkWin() {
  if (!M || M.ended || !amHost() || matchTime() < 1) return;
  const alive = [...M.ents.values()].filter((e) => e.alive);
  if (alive.length <= 1) { const win = alive[0]?.id ?? null; ch.send({ t: 'end', win }); showResult(win); }
}
function showResult(win) {
  if (!M || M.ended) return;
  $('hud').classList.add('ended');
  M.ended = true; M.endT = 0; M.win = win; M.slow = 1.6; M.fireT = 0;
  const w = win ? M.ents.get(win) : null;
  const iWon = win === me;
  if (iWon) { stats.games++; stats.wins++; saveStats(); }
  const place = iWon ? 1 : M.place || 2;
  const secs = Math.max(0, Math.floor(matchTime())); const total = M.ents.size;
  const r = $('result'); r.classList.toggle('win', iWon);
  $('resRank').textContent = iWon ? '1' : String(place);
  $('resTitle').textContent = iWon ? '마지막 반딧불!' : w ? `${w.name}의 승리` : '경기 끝';
  $('resSub').textContent = iWon ? '별똥섬에서 끝까지 살아남았어요' : `${total}명 중 ${place}등으로 마쳤어요`;
  const chips = $('resChips'); chips.textContent = '';
  for (const [ic, label, val] of [['⚔️', '처치', P.kills], ['👥', '참가', `${total}명`], ['⏱️', '경기 시간', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`]]) { const c = el('div', 'chip'); c.append(el('span', '', ic), el('b', '', String(val)), el('small', '', label)); chips.append(c); }
  const conf = $('confetti'); conf.textContent = '';
  if (iWon) for (let i = 0; i < 60; i++) { const c = el('i'); c.style.cssText = `left:${Math.random() * 100}%;background:${['#ffd23f', '#ff5a5f', '#4ab8ff', '#7ad36a', '#c9a0ff', '#fff'][i % 6]};animation-delay:${(Math.random() * 2.5).toFixed(2)}s;animation-duration:${(2.6 + Math.random() * 2).toFixed(2)}s;transform:rotate(${Math.random() * 360}deg)`; conf.append(c); }
  // 우승자를 비추며 카메라가 돈다
  if (w) { spec.id = w.id; cam.pitch = 0.22; cam.dist = 7.5; }
  $('spectate').classList.add('hidden'); $('center').classList.add('hidden'); toggleBigMap(false);
  if (document.pointerLockElement) document.exitPointerLock();
  setTimeout(() => {
    if (!M?.ended) return;
    r.classList.remove('hidden', 'show'); void r.offsetWidth; r.classList.add('show');
    if (iWon) { sfx.levelUp(); setTimeout(() => sfx.build(), 350); setTimeout(() => sfx.levelUp(), 900); } else sfx.chargeFull();
  }, 900);
}
// 경기가 끝난 뒤: 우승자 주위를 돌고, 폭죽이 터지고, 우승자가 폴짝폴짝 뛴다
function tickEnd(dt) {
  M.endT += dt;
  const w = M.win ? M.ents.get(M.win) : null;
  cam.yaw += dt * 0.45;
  if (!w) return;
  const q = entPos(w);
  const hop = Math.abs(Math.sin(M.endT * 5.5)) * 0.55;
  w.mesh.visible = true; w.mesh.position.set(q.x, q.y + hop, q.z); w.mesh.userData.umb.visible = false;
  animateHumanoid(w.mesh, 0, dt, hop > 0.12);
  M.fireT -= dt;
  if (M.fireT <= 0) {
    M.fireT = 0.28 + Math.random() * 0.3;
    const a = Math.random() * Math.PI * 2; const d = 5 + Math.random() * 9;
    const p = new THREE.Vector3(q.x + Math.cos(a) * d, q.y + 6 + Math.random() * 7, q.z + Math.sin(a) * d);
    const c = ['#ffd23f', '#ff5a5f', '#4ab8ff', '#7ad36a', '#c9a0ff', '#ff8ad0'][Math.floor(Math.random() * 6)];
    burst(p, c, 26, 11); burst(p, '#ffffff', 8, 5);
    if (M.endT < 6) sfx.crystal();
  }
}
$('resBack').addEventListener('click', () => { $('result').classList.add('hidden'); $('confetti').textContent = ''; endMatch(); });

// ---------- 봇 (방장 화면에서 움직인다) ----------
function newBrain(e) { return { jumpAt: 3 + Math.random() * (BAL_T - 6), goal: null, cd: 1, slot: null, uses: 0, think: 0, tx: 0, tz: 0, vy: 0, hp: 100, sh: 0, aimJit: 0, kx: 0, kz: 0, strafe: Math.random() < 0.5 ? 1 : -1 }; }
function botGive(b, it) {
  if (it.k === 'w') { if (!b.slot || WEAPONS[it.w].dmg[it.r] > WEAPONS[b.slot.w].dmg[b.slot.r]) { b.slot = it; b.e.w = it.w; b.e.wr = it.r; setWeaponLook(b.e.mesh, it.w, it.r); } }
  else if (it.u === 'shield') b.sh = Math.min(100, b.sh + 50 * it.n);
  else b.uses += it.n;
}
function botHit(b, dmg, kx, kz, by) {
  if (!b.e.alive || b.e.onBal || !(dmg > 0)) return;
  dmg = Math.min(dmg, 60);
  const s = Math.min(b.sh, dmg); b.sh -= s; b.hp -= dmg - s; b.kx += kx * 7; b.kz += kz * 7;
  b.e.hp = b.hp; b.e.sh = b.sh; b.hurtBy = by;
  if (b.hp <= 0) {
    const list = [b.slot, b.uses ? { k: 'u', u: 'bandage', n: Math.min(8, b.uses) } : null].filter(Boolean);
    const drops = list.map((it, i) => ({ id: `${b.e.id}:${M.dropN++}`, x: b.e.x + (i ? 1.2 : -1.2), y: b.e.y + 1, z: b.e.z, item: it }));
    if (drops.length) { ch.send({ t: 'drop', list: drops }); for (const d of drops) addDrop(d); }
    ch.send({ t: 'dead', id: b.e.id, by }); killEnt(b.e, by);
  }
}
function updateBots(dt, t) {
  const st = stormAt(t);
  for (const b of M.bots) {
    const e = b.e; if (!e.alive) continue;
    if (e.onBal) { if (t > b.jumpAt || t > BAL_T) { e.onBal = false; e.glide = true; const bp = balPos(t); e.x = bp.x; e.z = bp.z; e.y = BAL_Y - 3; const poi = A.pois[Math.floor(Math.random() * A.pois.length)]; b.tx = poi.x + (Math.random() - 0.5) * 20; b.tz = poi.z + (Math.random() - 0.5) * 20; } else continue; }
    b.cd -= dt; b.think -= dt;
    // 생각: 적이 가까우면 싸우고, 무기가 없으면 줍고, 안개 밖이면 안으로
    let mx = 0; let mz = 0; let foe = null; let fd = 1e9;
    if (!e.glide && b.think <= 0) {
      b.think = 0.4 + Math.random() * 0.3;
      for (const o of enemies(e.id)) { const q = entPos(o); const d = Math.hypot(q.x - e.x, q.z - e.z); if (d < fd) { fd = d; foe = o; } }
      b.foe = fd < (b.slot ? 26 : 12) ? foe : null;
      if (!b.foe) {
        const outside = Math.hypot(e.x - st.next.cx, e.z - st.next.cz) > st.next.r * 0.85;
        if (outside && st.next.r < 200) { b.tx = st.next.cx + (Math.random() - 0.5) * st.next.r * 0.6; b.tz = st.next.cz + (Math.random() - 0.5) * st.next.r * 0.6; b.goal = null; }
        else if (!b.goal || M.taken.has(b.goal)) {
          let best = null; let bd = 45;
          for (const l of [...A.loot, ...M.drops.values()]) { if (M.taken.has(l.id) || (b.slot && l.item.k === 'w' && l.item.r <= b.slot.r)) continue; const d = Math.hypot(l.x - e.x, l.z - e.z); if (d < bd) { bd = d; best = l; } }
          for (const c of A.chests) { if (M.taken.has(c.id)) continue; const d = Math.hypot(c.x - e.x, c.z - e.z) - 6; if (d < bd) { bd = d; best = c; } }
          if (best) { b.goal = best.id; b.tx = best.x; b.tz = best.z; } else if (Math.hypot(b.tx - e.x, b.tz - e.z) < 3) { b.tx = st.next.cx + (Math.random() - 0.5) * 50; b.tz = st.next.cz + (Math.random() - 0.5) * 50; }
        }
      }
    }
    if (b.foe?.alive) {
      const q = entPos(b.foe); const dx = q.x - e.x; const dz = q.z - e.z; const d = Math.hypot(dx, dz) || 1;
      const W = WEAPONS[b.slot?.w ?? 'fist']; const want = W.kind === 'shot' ? 12 : W.range * 0.7;
      const f = d > want ? 1 : -0.4; mx = (dx / d) * f + (-dz / d) * 0.45 * b.strafe; mz = (dz / d) * f + (dx / d) * 0.45 * b.strafe;
      if (Math.random() < dt * 0.4) b.strafe *= -1;
      e.tr = Math.atan2(dx, dz);
      if (b.cd <= 0 && d < (W.kind === 'shot' ? 28 : W.range + 0.3)) {
        b.cd = W.cd * (1.5 + Math.random());
        const it = b.slot ?? { w: 'fist', r: 0 };
        if (W.kind === 'melee') { const sk = it.w === 'hammer' ? 3 : 1; e.mesh.userData.swing = 1; e.mesh.userData.swingKind = sk; e.mesh.userData.swingSpd = it.w === 'hammer' ? 2.6 : 4.2; ch.send({ t: 'swing', k: sk, id: e.id, w: it.w, r: it.r }); setTimeout(() => { if (M && b.e.alive) swingFx(e.x, e.y, e.z, e.tr, it.w, it.r, sk); if (M && b.e.alive && b.foe?.alive) { const q2 = entPos(b.foe); const d2 = Math.hypot(q2.x - e.x, q2.z - e.z); if (d2 < W.range + 0.6) sendHit(b.foe, W.dmg[it.r] * 0.6, (q2.x - e.x) / d2, (q2.z - e.z) / d2, e.id); } }, 200); }
        else { const jit = (Math.random() - 0.5) * 0.22; const ax = Math.sin(e.tr + jit); const az = Math.cos(e.tr + jit); const dy = (q.y + 1.1 - (e.y + 1.35)) / d; const s = { x: e.x + ax, y: e.y + 1.35, z: e.z + az, dx: ax, dy, dz: az, w: it.w, r: it.r, id: Math.floor(Math.random() * 1e9) }; spawnShot({ ...s, by: e.id }); ch.send({ t: 'shot', ...s, by: e.id }); }
      }
    } else {
      const dx = b.tx - e.x; const dz = b.tz - e.z; const d = Math.hypot(dx, dz);
      if (d > 1.2) { mx = dx / d; mz = dz / d; e.tr = Math.atan2(dx, dz); }
      if (b.goal && d < 2.2 && !e.glide) { hostTake(b.goal, e.id); b.goal = null; }
    }
    if (b.hp < 60 && b.uses > 0 && !b.foe && Math.random() < dt) { b.uses--; b.hp = Math.min(100, b.hp + 20); e.hp = b.hp; }
    // 안개 데미지
    if (Math.hypot(e.x - st.cx, e.z - st.cz) > st.r && !e.glide) { b.stormT = (b.stormT ?? 0) + dt; if (b.stormT >= 1) { b.stormT = 0; botHit(b, st.dps, 0, 0, null); if (!e.alive) continue; } }
    moveBody(e, b, mx, mz, e.glide ? 13 : 7, dt);
    e.s = Math.hypot(mx, mz) * 7;
  }
}
function moveBody(e, b, mx, mz, spd, dt) {
  const prevY = e.y;
  e.x += (mx * spd + b.kx) * dt; e.z += (mz * spd + b.kz) * dt; b.kx *= Math.exp(-dt * 6); b.kz *= Math.exp(-dt * 6);
  if (e.glide) { e.y -= (e.y - A.hAt(e.x, e.z) > 30 ? 16 : 6) * dt; }
  else { b.vy -= 30 * dt; e.y += b.vy * dt; }
  const p = { x: e.x, y: e.y, z: e.z }; pushOut(A, p); e.x = clamp(p.x, -MAP_HALF + 5, MAP_HALF - 5); e.z = clamp(p.z, -MAP_HALF + 5, MAP_HALF - 5);
  const g = floorAt(A, e.x, e.z, Math.max(prevY, e.y));
  if (e.y <= g) { e.y = g; b.vy = 0; e.glide = false; if (Math.random() < dt * 0.3 && !e.glide) b.vy = 9; }
  e.air = e.y > g + 0.05;
  e.tx = e.x; e.ty = e.y; e.tz = e.z;
}

// ---------- 열기구 ----------
function balPos(t) { const k = clamp(t / BAL_T, 0, 1); const b = M.bal; return { x: b.x0 + (b.x1 - b.x0) * k, z: b.z0 + (b.z1 - b.z0) * k }; }
function jumpOff() {
  if (!M || !P.onBal || matchTime() < 0) return;
  P.onBal = false; P.glide = true; const b = balPos(matchTime()); P.x = b.x; P.z = b.z; P.y = BAL_Y - 3; P.vy = 0;
  $('dropBtn').classList.add('hidden'); sfx.jump();
}
$('dropBtn').addEventListener('click', jumpOff);

// ---------- 회복 ----------
function useItem(k) {
  if (!P.alive || P.onBal || P.using || P.uses[k] <= 0) return;
  const u = USES[k];
  if (u.heal && P.hp >= (u.cap ?? 100)) { toast(u.cap < 100 ? `🩹 붕대는 체력 ${u.cap}까지만 채워요` : '체력이 가득해요', 1500); return; }
  if (u.shield && P.sh >= 100) { toast('보호막이 가득해요', 1500); return; }
  P.using = { k, t: 0, need: u.time };
  $('useBar').classList.remove('hidden'); $('useText').textContent = `${u.icon} ${u.name} 쓰는 중…`;
}
function finishUse() {
  const k = P.using.k; const u = USES[k]; P.using = null; $('useBar').classList.add('hidden');
  if (P.uses[k] <= 0) return;
  P.uses[k]--;
  if (u.heal) P.hp = Math.min(u.cap ?? 100, P.hp + u.heal);
  if (u.shield) P.sh = Math.min(100, P.sh + u.shield);
  sfx.coin(); renderSlots(); renderBars();
}

// ================= 화면 (HUD) =================
function startHud() {
  $('hud').classList.remove('ended'); $('killPop').classList.add('hidden'); $('announce').classList.add('hidden'); $('downed').classList.add('hidden');
  document.activeElement?.blur?.(); keys.clear(); atkHold = false;
  show('hud'); $('result').classList.add('hidden'); $('menu').classList.add('hidden');
  $('touch').classList.toggle('hidden', !isTouch); $('keysHelp').classList.toggle('hidden', isTouch);
  $('feed').textContent = ''; $('spectate').classList.add('hidden');
  $('dropBtn').classList.toggle('hidden', !P.alive);
  renderSlots(); renderBars();
}
function renderBars() {
  $('hpFill').style.width = `${P.hp}%`; $('hpText').textContent = Math.ceil(P.hp);
  $('shFill').style.width = `${P.sh}%`; $('shText').textContent = Math.ceil(P.sh);
  $('bars').classList.toggle('hidden', !P.alive);
}
function renderSlots() {
  const box = $('slots'); box.textContent = '';
  box.classList.toggle('hidden', !P.alive);
  P.slots.forEach((it, i) => {
    const b = el('button', `slot${P.cur === i ? ' on' : ''}${it ? '' : ' empty'}`); b.type = 'button';
    b.style.setProperty('--rc', it ? RARITY[it.r].color : 'transparent');
    b.append(el('span', 'ic', it ? WEAPONS[it.w].icon : ''), el('small', 'k', String(i + 1)));
    b.title = it ? `${itemName(it)} · ${WEAPONS[it.w].tip}` : '빈 칸';
    b.append(el('i', 'cd'));
    b.addEventListener('click', () => selectSlot(i));
    box.append(b);
  });
  const cw = curW(); const wn = $('wName');
  wn.textContent = P.alive ? `${WEAPONS[cw.w].icon} ${itemName(cw)}${cw.w === 'fist' ? '' : ` · 공격 ${WEAPONS[cw.w].dmg[cw.r]}`}` : ''; wn.style.color = cw.w === 'fist' ? '#fff' : RARITY[cw.r].color;
  USE_ORDER.forEach((k, i) => {
    const u = USES[k]; const b = el('button', `slot use${P.uses[k] ? '' : ' empty'}`); b.type = 'button';
    b.append(el('span', 'ic', u.icon), el('b', 'n', String(P.uses[k])), el('small', 'k', String(i + 4)));
    b.title = `${u.name} · ${u.tip}`;
    b.addEventListener('click', () => useItem(k));
    box.append(b);
  });
}
function selectSlot(i) { if (!P.alive || !P.slots[i]) return; P.cur = i; sfx.pickup(); P.using = null; $('useBar').classList.add('hidden'); renderSlots(); }
function addFeed(o) {
  const f = $('feed'); const row = el('div', `feed-row${o.mine ? ' mine' : ''}${o.me ? ' me' : ''}`);
  if (o.text) row.textContent = o.text;
  else { if (o.a) row.append(el('b', 'fa', o.a)); row.append(el('span', 'fi', o.icon), el('b', 'fb', o.b)); }
  f.prepend(row);
  while (f.children.length > 5) f.lastChild.remove();
  setTimeout(() => row.remove(), 8000);
}

// 미니맵·큰 지도
const mm = $('minimap').getContext('2d');
let mapBase = null;
function buildMapBase() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const x = (i / 256) * MAP_HALF * 2 - MAP_HALF; const z = (j / 256) * MAP_HALF * 2 - MAP_HALF; const h = A.hAt(x, z);
    const k = (j * 256 + i) * 4;
    const [r, gg, b] = h < 0 ? [58, 155, 208] : h < 0.9 ? [232, 211, 154] : h > 9 ? [150, 150, 140] : [90 + h * 4, 175 - h * 3, 80];
    const shade = clamp(1 + (A.hAt(x - 1, z - 1) - h) * 0.25, 0.75, 1.25);
    img.data[k] = r * shade; img.data[k + 1] = gg * shade; img.data[k + 2] = b * shade; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(80,60,40,.75)';
  for (const b of A.cols) { const s = 256 / (MAP_HALF * 2); g.fillRect((b.x1 + MAP_HALF) * s, (b.z1 + MAP_HALF) * s, Math.max(1, (b.x2 - b.x1) * s), Math.max(1, (b.z2 - b.z1) * s)); }
  mapBase = c; mapBase.seed = M?.seed;
}
function drawMap(g, W, zoom, cx, cz, big) {
  const s = (W / (MAP_HALF * 2)) * zoom;
  const tx = (x) => W / 2 + (x - cx) * s; const tz = (z) => W / 2 + (z - cz) * s;
  g.clearRect(0, 0, W, W);
  g.drawImage(mapBase, tx(-MAP_HALF), tz(-MAP_HALF), MAP_HALF * 2 * s, MAP_HALF * 2 * s);
  if (big) { g.font = `bold ${Math.round(W / 34)}px sans-serif`; g.textAlign = 'center'; for (const p of A.pois) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(p.name, tx(p.x) + 1, tz(p.z) + 1); g.fillStyle = '#fff'; g.fillText(p.name, tx(p.x), tz(p.z)); } }
  const t = matchTime();
  if (t > 0 && M) {
    const st = stormAt(t);
    g.save(); g.fillStyle = 'rgba(110,50,220,.35)'; g.beginPath(); g.rect(0, 0, W, W); g.arc(tx(st.cx), tz(st.cz), st.r * s, 0, Math.PI * 2, true); g.fill('evenodd'); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.arc(tx(st.next.cx), tz(st.next.cz), st.next.r * s, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  }
  if (M && t < BAL_T) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx(M.bal.x0), tz(M.bal.z0)); g.lineTo(tx(M.bal.x1), tz(M.bal.z1)); g.stroke(); const b = balPos(t); g.font = `${Math.round(W / 18)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🎈', tx(b.x), tz(b.z)); }
  const view = viewPos();
  g.save(); g.translate(tx(view.x), tz(view.z)); g.rotate(-view.ry + Math.PI);
  g.fillStyle = P.alive ? '#ffd23f' : '#9fd8ff'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function viewPos() {
  if (P.alive) return P.onBal && M ? { ...balPos(matchTime()), ry: P.face } : { x: P.x, z: P.z, ry: P.face };
  const e = M?.ents.get(spec.id); return e ? { x: e.x, z: e.z, ry: e.ry } : { x: 0, z: 0, ry: 0 };
}
function drawMinimap() { if (!mapBase || mapBase.seed !== M?.seed) buildMapBase(); const v = viewPos(); drawMap(mm, 220, 4.4, v.x, v.z, false); }
function toggleBigMap(on = $('bigMap').classList.contains('hidden')) {
  $('bigMap').classList.toggle('hidden', !on);
  if (on) { if (!mapBase || mapBase.seed !== M?.seed) buildMapBase(); drawMap($('bigCanvas').getContext('2d'), 900, 1, 0, 0, true); }
}
$('mapBox').addEventListener('click', () => toggleBigMap(true));
$('bigMap').addEventListener('click', () => toggleBigMap(false));

// 관전
const spec = { id: null };
function startSpectate() {
  if (!M) return;
  $('spectate').classList.remove('hidden'); renderSlots(); renderBars(); $('dropBtn').classList.add('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  nextSpec(0);
}
function nextSpec(dir) {
  if (!M) return;
  const list = [...M.ents.values()].filter((e) => e.alive && !e.me);
  if (!list.length) { $('specName').textContent = '-'; return; }
  let i = list.findIndex((e) => e.id === spec.id);
  i = i < 0 ? 0 : (i + dir + list.length) % list.length;
  spec.id = list[i].id; $('specName').textContent = list[i].name;
}
$('specPrev').addEventListener('click', () => nextSpec(-1));
$('specNext').addEventListener('click', () => nextSpec(1));
$('specLeave').addEventListener('click', () => endMatch());
$('menuBtn').addEventListener('click', () => { $('menu').classList.remove('hidden'); if (document.pointerLockElement) document.exitPointerLock(); });
$('menuStay').addEventListener('click', () => $('menu').classList.add('hidden'));
$('menuQuit').addEventListener('click', () => { $('menu').classList.add('hidden'); if (P.alive && M) dieMe(null); endMatch(); });

// ================= 효과 =================
const partGeo = new THREE.SphereGeometry(0.09, 6, 4);
function burst(pos, color, n = 10, speed = 5) {
  if (!M) return;
  const m = new THREE.MeshBasicMaterial({ color, transparent: true });
  for (let i = 0; i < n; i++) { const o = new THREE.Mesh(partGeo, m); o.position.copy(pos); world.add(o); M.fx.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed, (Math.random() - 0.5) * speed), life: 0.7, kind: 'p' }); }
}
function floatText(pos, text, color, size = 1) {
  if (!M) return;
  const s = makeLabel(text, color, 'rgba(0,0,0,0)', false); s.position.copy(pos); s.scale.set(3.2 * size, 0.8 * size, 1); world.add(s);
  M.fx.push({ o: s, v: new THREE.Vector3((Math.random() - 0.5) * 1.2, 2.2, 0), life: 0.9, kind: 't' });
}
function ringFx(pos, color, r) {
  if (!M) return;
  const o = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  o.rotation.x = -Math.PI / 2; o.position.copy(pos); world.add(o); M.fx.push({ o, v: null, life: 0.45, kind: 'r', r });
}
let shake = 0;
function updateFx(dt) {
  for (let i = M.fx.length - 1; i >= 0; i--) {
    const f = M.fx[i]; f.life -= dt;
    if (f.kind === 'p') { f.v.y -= 12 * dt; f.o.position.addScaledVector(f.v, dt); f.o.material.opacity = Math.max(0, f.life / 0.7); }
    else if (f.kind === 't') { f.o.position.addScaledVector(f.v, dt); f.o.material.opacity = Math.min(1, f.life * 2); }
    else if (f.kind === 'r') { const k = 1 - f.life / 0.45; f.o.scale.setScalar(0.5 + k * f.r); f.o.material.opacity = 1 - k; }
    else if (f.kind === 'a') { const k = 1 - f.life / 0.2; f.o.rotation.y = f.yaw - Math.PI / 2 + (k - 0.5) * 1.6 * f.dir; f.o.material.opacity = 0.85 * (1 - k); f.o.scale.setScalar(0.9 + k * 0.25); }
    else if (f.kind === 'b') { const k = 1 - f.life / 1.1; f.o.scale.set(1 - k * 0.7, 2 + k * 60, 1 - k * 0.7); f.o.position.y += dt * 14; f.o.material.opacity = 0.4 * (1 - k); }
    else if (f.kind === 'f') { f.ph += dt * 6; f.o.position.addScaledVector(f.v, dt); f.o.position.x += Math.sin(f.ph) * dt * 1.2; f.o.material.opacity = Math.min(1, f.life); }
    else if (f.kind === 's') { const k = 1 - f.life / 0.3; f.o.scale.setScalar(0.4 + k * f.r); f.o.material.opacity = 0.8 * (1 - k); }
    if (f.life <= 0) { world.remove(f.o); if (f.kind === 'r') f.o.geometry.dispose(); if (f.kind !== 'p' && f.kind !== 'f') f.o.material.dispose(); if (f.kind === 't') f.o.material.map?.dispose(); M.fx.splice(i, 1); }
  }
}

// ================= 조작 =================
const keys = new Set();
// 경기 중에는 로비의 입력칸·선택칸에 초점이 남아 있어도 키가 먹어야 한다
const typing = () => !M && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
// 한글 입력 상태에서도 WASD·F가 듣도록 글자 대신 자판 위치(code)로 읽는다
function keyOf(e) {
  const c = e.code || '';
  if (c.startsWith('Key')) return c.slice(3).toLowerCase();
  if (c.startsWith('Digit')) return c.slice(5);
  if (c.startsWith('Numpad') && /\d$/.test(c)) return c.slice(-1);
  if (c === 'Space') return ' ';
  if (c.startsWith('Shift')) return 'shift';
  return (e.key || '').toLowerCase();
}
let atkHold = false; // 공격 단추·마우스·F를 누르고 있으면 계속 공격
const cam = { yaw: 0, pitch: 0.35, dist: isTouch ? 9 : 8.5 };
let camLock = false;
addEventListener('keydown', (e) => {
  if (typing() || !M) return;
  const k = keyOf(e); keys.add(k);
  if (document.activeElement && document.activeElement !== document.body && document.activeElement.tagName !== 'CANVAS') document.activeElement.blur?.();
  if (e.repeat) return;
  sfx.unlock();
  if (k === ' ') { e.preventDefault(); if (P.onBal) jumpOff(); else jump(); }
  else if (k === 'f') attack();
  else if (k === 'e') tryPick();
  else if (k === 'q') dash();
  else if (/^[1-3]$/.test(k)) selectSlot(Number(k) - 1);
  else if (/^[4-6]$/.test(k)) useItem(USE_ORDER[Number(k) - 4]);
  else if (k === 'm' || k === 'tab') { e.preventDefault(); toggleBigMap(); }
  else if (k === 'c') { if (document.pointerLockElement) document.exitPointerLock(); else canvas.requestPointerLock?.(); }
  else if (k === 'escape') toggleBigMap(false);
  else if (!P.alive && (k === 'arrowright' || k === 'arrowleft')) nextSpec(k === 'arrowright' ? 1 : -1);
});
addEventListener('keyup', (e) => keys.delete(keyOf(e)));
addEventListener('blur', () => keys.clear());
document.addEventListener('pointerlockchange', () => { camLock = document.pointerLockElement === canvas; });
document.addEventListener('mousemove', (e) => { if (!camLock) return; cam.yaw -= e.movementX * 0.0035; cam.pitch = clamp(cam.pitch + e.movementY * 0.0025, -0.35, 1.2); });
const pointers = new Map();
canvas.addEventListener('pointerdown', (e) => { sfx.unlock(); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }); canvas.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse' && e.button === 0) { atkHold = true; attack(); } });
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId); if (!p || camLock) return;
  const dx = e.clientX - p.x; const dy = e.clientY - p.y; p.moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY; if (p.moved > 40) atkHold = false; // 화면을 끌어 돌리는 중이면 연속 공격은 멈춘다
  const sens = e.pointerType === 'touch' ? 0.009 : 0.0065;
  cam.yaw -= dx * sens; cam.pitch = clamp(cam.pitch + dy * sens * 0.6, -0.35, 1.2);
});
const endPointer = (e) => { pointers.delete(e.pointerId); if (e.pointerType === 'mouse') atkHold = false; };
addEventListener('mouseup', () => { atkHold = false; }); addEventListener('blur', () => { atkHold = false; });
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { cam.dist = clamp(cam.dist * (e.deltaY > 0 ? 1.1 : 0.9), 4, 16); }, { passive: true });

// 폰: 왼쪽 조이스틱 + 오른쪽 단추
const joy = { x: 0, y: 0, id: null };
$('joy').addEventListener('pointerdown', (e) => { joy.id = e.pointerId; $('joy').setPointerCapture(e.pointerId); moveJoy(e); });
$('joy').addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) moveJoy(e); });
const endJoy = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; $('joyKnob').style.transform = ''; };
$('joy').addEventListener('pointerup', endJoy); $('joy').addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  const r = $('joy').getBoundingClientRect(); const R = r.width / 2;
  let x = (e.clientX - r.left - R) / R; let y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  joy.x = x; joy.y = y; $('joyKnob').style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
}
const tap = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); fn(); });
tap('tAtk', () => { atkHold = true; attack(); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('tAtk').addEventListener(ev, () => { atkHold = false; }); tap('tJump', () => (P.onBal ? jumpOff() : jump())); tap('tDash', () => dash());
$('pickBubble').addEventListener('click', () => tryPick());

function jump() { if (!M || !P.alive || P.onBal || !P.ground) return; P.vy = 10.5; P.ground = false; sfx.jump(); }
function dash() {
  if (!M || !P.alive || P.onBal || P.glide || P.dashCd > 0) return;
  const mv = moveInput(); let dx = mv.x; let dz = mv.z;
  if (!dx && !dz) { dx = Math.sin(P.face); dz = Math.cos(P.face); }
  const l = Math.hypot(dx, dz); P.dx = dx / l; P.dz = dz / l; P.dash = 0.22; P.dashCd = 1.1; P.inv = 0.2;
  P.face = Math.atan2(P.dx, P.dz); P.using = null; $('useBar').classList.add('hidden');
  sfx.swing(1);
}
function moveInput() {
  let f = 0; let s = 0;
  if (keys.has('w') || keys.has('arrowup')) f += 1; if (keys.has('s') || keys.has('arrowdown')) f -= 1;
  if (keys.has('d') || keys.has('arrowright')) s += 1; if (keys.has('a') || keys.has('arrowleft')) s -= 1;
  if (joy.id != null) { f = -joy.y; s = joy.x; }
  const fx = -Math.sin(cam.yaw); const fz = -Math.cos(cam.yaw);
  const x = fx * f - fz * s; const z = fz * f + fx * s;
  const l = Math.hypot(x, z);
  return l > 1 ? { x: x / l, z: z / l, l: 1 } : { x, z, l };
}

// 줍기: 가장 가까운 물건이나 상자
let nearPick = null;
function findPick() {
  nearPick = null; if (!P.alive || P.onBal || !M) return;
  let bd = 2.6;
  for (const c of A.chests) { if (M.taken.has(c.id)) continue; const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd && Math.abs(c.y - P.y) < 1.6) { bd = d; nearPick = { id: c.id, x: c.x, y: c.y + 1.3, z: c.z, text: '📦 상자 열기' }; } }
  for (const l of [...A.loot, ...M.drops.values()]) {
    if (M.taken.has(l.id)) continue; const d = Math.hypot(l.x - P.x, l.z - P.z);
    if (d < bd && Math.abs(l.y - P.y) < 1.6) {
      // 소모품은 자리가 있으면 걸어가기만 해도 줍는다
      if (l.item.k === 'u' && P.uses[l.item.u] < USES[l.item.u].max && d < 1.4) { requestTake(l.id); continue; }
      bd = d; nearPick = { id: l.id, x: l.x, y: l.y + 1.6, z: l.z, text: `${itemIcon(l.item)} ${itemName(l.item)}`, color: itemColor(l.item), tip: l.item.k === 'w' ? weaponTip(l.item) : USES[l.item.u].tip };
    }
  }
}
function weaponTip(it) {
  const W = WEAPONS[it.w]; const dmg = W.dmg[it.r];
  const full = P.slots.every(Boolean); const cw = curW(); const cd = WEAPONS[cw.w].dmg[cw.r];
  const cmp = full ? (dmg > cd ? ` ▲ 지금 든 ${itemName(cw)}와 바꿈` : ` ▼ 지금 든 ${itemName(cw)}와 바꿈`) : '';
  return `${RARITY[it.r].name} · 공격 ${dmg} · ${W.tip}${cmp}`;
}
function tryPick() { if (nearPick) requestTake(nearPick.id); }
const _v = new THREE.Vector3();
function placeBubble() {
  const b = $('pickBubble');
  if (!nearPick) { b.classList.add('hidden'); return; }
  _v.set(nearPick.x, nearPick.y, nearPick.z).project(camera);
  if (_v.z > 1) { b.classList.add('hidden'); return; }
  b.classList.remove('hidden');
  const html = `<kbd>${isTouch ? '✋' : 'E'}</kbd> ${nearPick.text}${nearPick.tip ? `<small>${nearPick.tip}</small>` : ''}`;
  if (b.dataset.h !== html) { b.innerHTML = html; b.dataset.h = html; }
  b.style.borderColor = nearPick.color ?? '#ffd23f';
  b.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px, ${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
}

// ================= 한 프레임 =================
const meMesh = () => M?.ents.get(me)?.mesh;
function stepMe(dt, t) {
  const e = M.ents.get(me); if (!e) return;
  if (P.onBal) {
    const b = balPos(t); P.x = b.x; P.z = b.z; P.y = BAL_Y + 1;
    if (t >= BAL_T) jumpOff();
    e.mesh.visible = false; return;
  }
  P.cd = Math.max(0, P.cd - dt); P.dashCd = Math.max(0, P.dashCd - dt); P.inv = Math.max(0, P.inv - dt);
  const mv = moveInput();
  const run = keys.has('shift') || (joy.id != null && mv.l > 0.85);
  const spd = P.glide ? 14 : (run ? 10.5 : 7) * (P.using ? 0.45 : 1);
  if ((atkHold || keys.has('f')) && P.cd <= 0) attack();
  let vx = mv.x * spd; let vz = mv.z * spd;
  if (P.dash > 0) { P.dash -= dt; vx = P.dx * 24; vz = P.dz * 24; }
  vx += P.kx; vz += P.kz; P.kx *= Math.exp(-dt * 6); P.kz *= Math.exp(-dt * 6);
  if (mv.l > 0.05 && P.dash <= 0) { const want = Math.atan2(mv.x, mv.z); let d = want - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * Math.min(1, dt * 14); }
  const prevY = P.y;
  P.x += vx * dt; P.z += vz * dt;
  if (P.glide) { P.y -= (P.y - A.hAt(P.x, P.z) > 30 ? 16 : 5.5) * dt; }
  else { P.vy -= 30 * dt; P.y += P.vy * dt; }
  const p = { x: P.x, y: P.y, z: P.z }; pushOut(A, p); P.x = clamp(p.x, -MAP_HALF + 4, MAP_HALF - 4); P.z = clamp(p.z, -MAP_HALF + 4, MAP_HALF - 4);
  const g = floorAt(A, P.x, P.z, Math.max(prevY, P.y));
  if (P.y <= g) { if (!P.ground && P.vy < -12) e.mesh.userData.land = 1; if (P.glide) { e.mesh.userData.land = 1; sfx.land(); } P.y = g; P.vy = 0; P.ground = true; P.glide = false; }
  else P.ground = P.y < g + 0.05;
  if (P.y < -2) { P.y = -2; } // 바다에 빠지면 천천히 헤엄
  P.speed = Math.hypot(vx, vz);
  if (P.using) { P.using.t += dt; $('useFill').style.width = `${(P.using.t / P.using.need) * 100}%`; if (P.using.t >= P.using.need) finishUse(); }
  // 안개
  const st = stormAt(t);
  const out = Math.hypot(P.x - st.cx, P.z - st.cz) > st.r;
  $('vignette').classList.toggle('on', out);
  if (out && !P.glide) { P.outT += dt; if (P.outT >= 1) { P.outT = 0; P.hp -= st.dps; flash(); sfx.hurt(); if (P.hp <= 0) { P.hp = 0; dieMe(null); } renderBars(); } } else P.outT = 0;
  // 몸
  e.mesh.visible = true; e.x = P.x; e.y = P.y; e.z = P.z; e.ry = P.face; e.hp = P.hp; e.sh = P.sh;
  const it = curW(); if (it.w !== e.w || it.r !== e.wr) { e.w = it.w; e.wr = it.r; setWeaponLook(e.mesh, it.w, it.r); }
  e.glide = P.glide; e.air = !P.ground;
  e.mesh.position.set(P.x, P.y, P.z); e.mesh.rotation.y = P.face;
  e.mesh.userData.umb.visible = P.glide;
  animateHumanoid(e.mesh, P.glide ? 0 : P.speed, dt, !P.ground && !P.glide);
  if (P.dash > 0) e.mesh.rotation.x = 0; // 구르는 대신 짧게 미끄러진다
}
function stepOthers(dt) {
  for (const e of M.ents.values()) {
    if (e.me) continue;
    if (!e.alive || e.onBal) { e.mesh.visible = false; continue; }
    e.mesh.visible = true;
    const k = e.bot && amHost() ? 1 : Math.min(1, dt * (people.size > 9 ? 9 : 14));
    e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; e.z += (e.tz - e.z) * k;
    let d = e.tr - e.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); e.ry += d * Math.min(1, dt * 12);
    e.mesh.position.set(e.x, e.y, e.z); e.mesh.rotation.y = e.ry;
    if (e.pop > 0) { e.pop = Math.max(0, e.pop - dt * 6); e.mesh.scale.set(1 + e.pop * 0.14, 1 - e.pop * 0.1, 1 + e.pop * 0.14); }
    e.mesh.userData.umb.visible = e.glide;
    animateHumanoid(e.mesh, e.glide ? 0 : e.s, dt, e.air && !e.glide);
    const dist = Math.hypot(e.x - camera.position.x, e.z - camera.position.z);
    e.label.visible = dist < 45;
  }
}
function sendState(dt) {
  M.sendT -= dt;
  if (M.sendT > 0) return;
  M.sendT = people.size > 9 ? 1 / 7 : people.size > 5 ? 1 / 9 : 1 / 12; // 사람이 많으면 덜 자주 보내서 부담을 줄인다
  if (P.alive && M.ents.has(me)) { const it = curW(); ch.send({ t: 'st', x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), r: +P.face.toFixed(2), s: +P.speed.toFixed(1), a: P.ground ? 0 : 1, w: it.w, wr: it.r, hp: Math.ceil(P.hp), sh: Math.ceil(P.sh), b: P.onBal ? 1 : 0, g: P.glide ? 1 : 0 }); }
  if (amHost() && M.bots.length) ch.send({ t: 'bs', l: M.bots.filter((b) => b.e.alive).map((b) => ({ id: b.e.id, x: +b.e.x.toFixed(2), y: +b.e.y.toFixed(2), z: +b.e.z.toFixed(2), r: +b.e.tr.toFixed(2), s: b.e.s, a: b.e.air ? 1 : 0, w: b.e.w, wr: b.e.wr, hp: Math.ceil(b.hp), sh: Math.ceil(b.sh), b: b.e.onBal ? 1 : 0, g: b.e.glide ? 1 : 0 })) });
}

const tmp = new THREE.Vector3();
let camK = 1;
function updateCamera(dt, t) {
  let fx; let fy; let fz;
  if (M?.ended && M.win && M.ents.get(M.win)) { const q = entPos(M.ents.get(M.win)); fx = q.x; fy = q.y + 1.5; fz = q.z; }
  else if (P.alive) {
    if (P.onBal) { const b = balPos(Math.max(0, t)); fx = b.x; fy = BAL_Y + 2; fz = b.z; }
    else { fx = P.x; fy = P.y + 1.7; fz = P.z; }
  } else {
    const e = M?.ents.get(spec.id); if (e) { fx = e.x; fy = e.y + 1.7; fz = e.z; } else { fx = 0; fy = 30; fz = 0; }
  }
  const dist = P.alive && P.onBal ? 34 : cam.dist;
  let cx = fx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist; let cz = fz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist;
  let cy = fy + Math.sin(cam.pitch) * dist;
  if (A && M && !(P.alive && P.onBal)) {
    // 벽이나 언덕이 가리면 카메라를 당긴다
    let k = 1;
    for (let i = 2; i <= 10; i++) { const q = i / 10; const x = fx + (cx - fx) * q; const y = fy + (cy - fy) * q; const z = fz + (cz - fz) * q; if (blocked(A, x, y - 0.25, z)) { k = Math.max(0.12, (i - 1) / 10); break; } }
    camK += (k - camK) * (k < camK ? 1 : Math.min(1, dt * 5));
    cx = fx + (cx - fx) * camK; cy = fy + (cy - fy) * camK; cz = fz + (cz - fz) * camK;
  }
  if (A) cy = Math.max(cy, A.hAt(cx, cz) + 0.6);
  const sx = (Math.random() - 0.5) * shake; const sy = (Math.random() - 0.5) * shake;
  camera.position.set(cx + sx, cy + sy, cz);
  // 어깨 너머로 살짝 오른쪽을 본다 (조준점이 몸에 가리지 않게)
  tmp.set(fx + Math.cos(cam.yaw) * 0.9 * (P.alive && !P.onBal ? 1 : 0), fy, fz - Math.sin(cam.yaw) * 0.9 * (P.alive && !P.onBal ? 1 : 0));
  camera.lookAt(tmp);
  shake = Math.max(0, shake - dt * 1.5);
  sun.position.set(fx + 40, fy + 80, fz + 25); sun.target.position.set(fx, fy, fz);
  // 집 안에 들어가면 지붕을 숨긴다
  if (A) for (const h of A.houses) h.roof.visible = !(fx > h.x1 && fx < h.x2 && fz > h.z1 && fz < h.z2);
}

function updateHud(t) {
  const alive = [...M.ents.values()].filter((e) => e.alive).length;
  $('aliveN').textContent = alive; $('killN').textContent = P.kills;
  const sl = $('slots').children[P.cur]; if (sl && P.alive) sl.style.setProperty('--cd', (P.cd / WEAPONS[curW().w].cd).toFixed(2));
  $('dropBtn').classList.toggle('hidden', !(P.alive && P.onBal && t >= 0));
  $('crosshair').classList.toggle('hidden', isTouch || !P.alive || P.onBal);
  if (t < 0) { $('center').classList.remove('hidden'); $('center').textContent = `${Math.ceil(-t)}`; $('stormT').textContent = '-'; return; }
  const st = stormAt(t);
  if (t < BAL_T && P.onBal) { $('center').classList.remove('hidden'); $('center').innerHTML = `🎈 원하는 곳 위에서 뛰어내려요! <b>${Math.ceil(BAL_T - t)}</b>`; }
  else $('center').classList.add('hidden');
  const mm2 = Math.floor(st.left / 60); const ss = Math.floor(st.left % 60);
  $('stormT').textContent = st.left > 0 ? `${mm2}:${String(ss).padStart(2, '0')}` : '마지막!';
  $('stormPill').title = st.label;
  $('stormPill').classList.toggle('shrink', st.label === '안개가 줄어드는 중');
  stormWall.visible = true; stormWall.position.set(st.cx, 40, st.cz); stormWall.scale.set(Math.max(0.1, st.r), 1, Math.max(0.1, st.r));
}

const timer = new THREE.Timer();
let mapT = 0;
// 배경음악: 기다릴 때는 느긋하게, 경기 중에는 신나게, 셋만 남으면 더 몰아친다
let musicNext = 0;
function musicTick() {
  const now = performance.now(); if (now < musicNext) return; musicNext = now + 250;
  if (!M || M.ended || matchTime() < 0) { music.scene('battle_lobby'); return; }
  let alive = 0; for (const e of M.ents.values()) if (e.alive) alive++;
  music.scene('battle', { intensity: alive <= 3 ? 1 : 0 });
}
function loop() {
  requestAnimationFrame(loop);
  musicTick();
  timer.update(); let dt = Math.min(0.05, timer.getDelta());
  if (M?.slow > 0) { M.slow -= dt; dt *= 0.35; } // 처치·우승 순간은 잠깐 느리게
  if (!M) {
    // 대기 화면: 섬 위를 천천히 돈다
    const a = performance.now() / 20000;
    camera.position.set(Math.sin(a) * 210, 95, Math.cos(a) * 210); camera.lookAt(0, 0, 0);
    renderer.render(scene, camera); return;
  }
  tick(dt);
  renderer.render(scene, camera);
}
function tick(dt) {
  const t = matchTime();
  if (t >= 0 && !M.ended) {
    if (P.alive) stepMe(dt, t);
    if (amHost()) updateBots(dt, t);
    sendState(dt);
  }
  stepOthers(dt); updateShots(dt); updateFx(dt);
  if (M.ended) tickEnd(dt);
  M.bal.mesh.visible = t < BAL_T + 3;
  const b = balPos(Math.max(0, t)); M.bal.mesh.position.set(b.x + (t > BAL_T ? (t - BAL_T) * 12 : 0), BAL_Y - 2, b.z);
  for (const [, g] of M.lootMeshes) { const u = g.userData; u.ph += dt * 2; u.spin.position.y = u.y0 + Math.sin(u.ph) * 0.1; u.spin.rotation.y = u.ph * 0.8; }
  updateCamera(dt, t);
  findPick(); placeBubble();
  updateHud(t);
  mapT -= dt; if (mapT <= 0) { mapT = 0.15; drawMinimap(); if (!$('bigMap').classList.contains('hidden')) toggleBigMap(true); }
}
loop();

// 테스트용
window.__battle = {
  get M() { return M; }, P, get me() { return me; }, get host() { return hostId; }, get people() { return people; }, get A() { return A; }, cam, keys,
  attack, jumpOff, useItem, selectSlot, tryPick, dash, requestTake, stormAt: (t) => stormAt(t), matchTime,
  skip(sec) { if (M) M.t0 -= sec * 1000; },
  sim(sec) { for (let i = 0; i < sec * 20 && M; i++) { M.t0 -= 50; tick(0.05); } },
  tp(x, z) { P.x = x; P.z = z; P.y = A.hAt(x, z) + 1; P.glide = false; P.onBal = false; },
};
