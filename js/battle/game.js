// 별똥섬 대난투: 친구들과 함께하는 온라인 배틀 (공개 방 / 코드 비공개 방, 파밍, 줄어드는 안개, 관전)
import * as THREE from '../../vendor/three.mjs';
import { makeHumanoid, animateHumanoid, applyWear, makeLabel, mat } from '../models.js?v=5.26';
import { OUTFITS, WEARS, WEAR_SLOTS } from '../data.js?v=4.7';
import { sfx } from '../sfx.js?v=4.5';
import { music } from '../music.js?v=4.9';
import { openChannel, openLobby, makeCode, cleanCode, checkNet, netProblem } from './net.js?v=3';
import { buildArena, floorAt, pushOut, blocked, makeChest, makeBalloon, rngOf, ISLE_R, MAP_HALF } from './map.js?v=5';
import { weaponModel, itemModel, bombModel } from './weapons3d.js?v=2';
import { WEAPONS, USES, USE_ORDER, RARITY, MAX_R, BOMB, SKILL_SHOTS, shotSpec, newUses, dmgOf, itemIcon, itemName, itemColor, rollWeapon, rollUse, sanitizeItem } from './items.js?v=5';
import { PERKS, PERK_BY_ID, CAT_COLOR, LV_XP, MAX_LV, lvProgress, XP, rollPerks } from './perks.js?v=1';
import { MOBS, planMobs, makeMob, animateMob, disposeMob } from './mobs.js?v=3';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 무시 */ } } };
let isTouch = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches);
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
// 판마다 하늘이 바뀐다: 맑은 낮 · 노을 · 달밤
const THEMES = [
  { name: '☀️ 맑은 낮', top: '#4fa6ea', bottom: '#e3f4ff', fog: '#cfe8f5', hemi: ['#e4f3ff', '#6a8a4a', 1.15], sun: ['#fff1d6', 2.3], dir: [40, 80, 25], exp: 1, night: 0 },
  { name: '🌇 노을', top: '#5560c4', bottom: '#ffb58c', fog: '#f1c3a6', hemi: ['#ffd9c4', '#6a5a4a', 0.95], sun: ['#ffa868', 2.5], dir: [75, 36, 18], exp: 1, night: 0 },
  { name: '🌙 달밤', top: '#070c26', bottom: '#3d52a0', fog: '#2e3d78', hemi: ['#a6b8ff', '#3d4a78', 1.25], sun: ['#c8d4ff', 1.75], dir: [-35, 80, 40], exp: 1.3, night: 1 },
];
let theme = THEMES[0];
const stars = (() => {
  const n = 500; const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2; const y = 0.08 + Math.random() * 0.92; const r = Math.sqrt(1 - y * y); pos.set([Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(34, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff8dc', fog: false })); moon.position.set(-260, 520, 300);
  const grp = new THREE.Group(); grp.add(pts, moon); grp.visible = false; scene.add(grp); return grp;
})();
function setTheme(i) {
  theme = THEMES[i] ?? THEMES[0];
  sky.material.uniforms.top.value.set(theme.top); sky.material.uniforms.bottom.value.set(theme.bottom);
  scene.fog.color.set(theme.fog);
  hemi.color.set(theme.hemi[0]); hemi.groundColor.set(theme.hemi[1]); hemi.intensity = theme.hemi[2];
  sun.color.set(theme.sun[0]); sun.intensity = theme.sun[1];
  renderer.toneMappingExposure = theme.exp; stars.visible = Boolean(theme.night);
}
const themeOf = (seed) => { const x = rngOf((seed ^ 0x51ed270b) >>> 0)(); return x < 0.4 ? 0 : x < 0.74 ? 1 : 2; };
function resize() { const w = innerWidth; const h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// 대기 화면 뒤에서 천천히 도는 섬
const world = new THREE.Group(); scene.add(world);
let A = null; // 지금 섬
let mapBase = null; // 미니맵 바탕 그림
function setArena(seed) {
  if (A) { world.remove(A.root); A.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  A = buildArena(world, seed);
  mapBase = null;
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
let netBlock = false; // 온라인 대전을 아예 못 하는 상태 (연결 확인이 정한다)
const emptyRooms = () => (netBlock ? '방 목록을 받아 오지 못하고 있어요.' : '아직 열린 공개 방이 없어요. 직접 만들어 보세요!');
function renderRooms(list) {
  const sig = JSON.stringify(list.map((r) => [r.code, r.name, r.count, r.max, r.playing]));
  if (sig === roomsSig) return; roomsSig = sig;
  const box = $('roomList'); box.textContent = '';
  $('lobbyStatus').textContent = list.length ? `${list.length}개` : '';
  if (!list.length) { box.append(el('p', 'empty', emptyRooms())); return; }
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
  try { lobby = await openLobby(renderRooms); setTimeout(() => { if (!lobby?.rooms().length && !netBlock) $('lobbyStatus').textContent = ''; }, 6000); } catch (e) { console.warn(e); $('lobbyStatus').textContent = '목록을 못 불러왔어요'; }
}
startLobby();

// ================= 연결 확인: 온라인 대전이 안 이어지면 이유를 알려 주고 봇전으로 안내 =================
// 신호 서버에 닿는지, 게임끼리 직접 잇는 길이 열려 있는지 본다 (net.js·netcheck.js). 문제가 없으면 아무것도 안 보인다.
let joinFail = null; // 방에 못 들어갔을 때의 이유 (잠깐 로비에 남겨 둔다)
let joinFailT = null;
let peerFailAt = -1e9; // 들어오려던 사람이 못 이어진 때
let netSig = '';
function setJoinFail(pr) { joinFail = pr; clearTimeout(joinFailT); if (pr) joinFailT = setTimeout(() => { joinFail = null; renderNet(); }, 90000); }
function renderNet() {
  const g = netProblem();
  const pr = joinFail ?? g;
  const block = g?.level === 'block' && g.code !== 'p2pfail';
  if (block !== netBlock) {
    netBlock = block;
    const empty = $('roomList').querySelector('.empty'); if (empty) empty.textContent = emptyRooms();
    if (block) $('lobbyStatus').textContent = '연결 안 됨'; else if ($('lobbyStatus').textContent === '연결 안 됨') $('lobbyStatus').textContent = '';
  }
  const sig = pr ? `${pr.code}|${pr.why}` : '';
  if (sig !== netSig) {
    netSig = sig;
    $('netNote').classList.toggle('hidden', !pr);
    $('netNote').classList.toggle('warn', pr?.level === 'warn');
    if (pr) { $('netTitle').textContent = pr.title; $('netWhy').textContent = pr.why; $('netTip').textContent = pr.tip; $('netDetail').textContent = pr.detail; }
  }
  // 대기실: 방장에게는 "친구가 못 찾는다", 들어오는 중인 사람에게는 "방을 못 찾고 있다"
  let roomTxt = '';
  if (ch && !M && !$('room').classList.contains('hidden')) {
    const c = ch.problem();
    if (c && (c.code === 'offline' || c.code === 'signal' || c.code === 'nortc')) {
      roomTxt = info ? (amHost() ? `${c.title.replace(/^\S+ /, '⚠️ ')}. 지금은 친구가 이 방을 찾지 못해요. 연습 봇을 넣으면 혼자서도 시작할 수 있어요.` : '') : `⚠️ ${c.why}`;
    } else if (info && performance.now() - peerFailAt < 40000) {
      roomTxt = '⚠️ 들어오려던 사람이 연결되지 못했어요. 그 친구나 내 네트워크(학교 와이파이 등)가 게임끼리 직접 잇는 길을 막고 있을 수 있어요.';
    }
  }
  $('roomNet').textContent = roomTxt; $('roomNet').classList.toggle('hidden', !roomTxt);
}
setInterval(renderNet, 1000);
window.addEventListener('online', renderNet); window.addEventListener('offline', renderNet);
checkNet().then(renderNet);
$('netBot').addEventListener('click', () => $('soloBtn').click());
$('netRetry').addEventListener('click', async () => {
  const b = $('netRetry'); b.disabled = true; b.textContent = '확인하는 중…';
  setJoinFail(null);
  await Promise.all([checkNet(true), new Promise((r) => setTimeout(r, 1200))]);
  b.disabled = false; b.textContent = '다시 확인'; renderNet();
  if (!joinFail && !netProblem()) toast('✅ 지금은 연결에 문제가 없어 보여요');
});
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
  people.clear(); botN = 0; info = create ? { code, name: `${myName}의 방`, pub: opts.pub, max: opts.max, diff: 1 } : null;
  setJoinFail(null); peerFailAt = -1e9;
  try { ch = await openChannel(`room-${code}`, code, { solo: Boolean(opts.solo) }); } catch (e) { console.warn(e); show('lobby'); $('lobbyMsg').textContent = netProblem() ? '연결하지 못했어요. 위 안내를 봐 주세요.' : '연결하지 못했어요. 잠시 후 다시 해 주세요.'; renderNet(); return; }
  me = ch.id; hostId = create ? me : '';
  ch.on(onMsg);
  ch.onJoin((p) => { ch.send({ t: 'hi', name: myName, look }, p); if (amHost() && info) sendRoom(p); });
  ch.onLeave(onLeave);
  ch.onFail(() => { peerFailAt = performance.now(); renderNet(); });
  if (!create) {
    // 방장을 기다린다. 오래 아무도 없으면 없는 방
    let more = true;
    const giveUp = () => {
      if (info || !ch) return;
      // 방의 누군가와 신호를 막 주고받기 시작했으면 이어질 때까지 한 번 더 기다려 준다
      const s = ch.p2p();
      if (more && s.tried > 0 && s.linked === 0 && s.wait < 10) { more = false; joinTimer = setTimeout(giveUp, 10000); return; }
      const pr = ch.problem(0); // 이 방에서 왜 못 이어졌는지
      leaveRoom();
      if (pr?.level === 'block') {
        setJoinFail(pr);
        $('lobbyMsg').textContent = pr.code === 'p2pfail' ? '방은 찾았지만 연결이 막혀 들어가지 못했어요. 위 안내를 봐 주세요.' : '방을 찾을 수 없었어요. 위 안내를 봐 주세요.';
        renderNet(); $('netNote').scrollIntoView({ block: 'nearest' });
      } else $('lobbyMsg').textContent = `그 코드의 방을 찾지 못했어요. 코드를 확인해 주세요.${pr ? ' 코드가 맞다면 이 네트워크가 연결을 막고 있을 수 있어요.' : ''}`;
    };
    joinTimer = setTimeout(giveUp, 15000);
  }
  renderRoom(); renderNet();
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
// 봇 난이도 (방장이 고른다)
const diffClean = (v) => { const d = Number(v); return d === 0 || d === 2 ? d : 1; };
for (const b of $('diffSeg').children) b.addEventListener('click', () => { if (!amHost() || !info || M) return; info.diff = diffClean(b.dataset.v); sendRoom(); renderRoom(); });
// 혼자 연습: 봇 일곱과 바로 시작한다
$('soloBtn').addEventListener('click', async () => { sfx.unlock(); await enterRoom(makeCode(), true, { pub: false, max: 8, solo: true }); if (!ch || !amHost() || M) return; botN = 7; renderRoom(); hostStart(); });

function renderRoom() {
  if (!ch) return;
  pickHost();
  const ready = Boolean(info);
  $('roomTitle').textContent = ready ? info.name : '방을 찾는 중…';
  $('roomSub').textContent = ready ? `${info.pub ? '🌍 공개 방 · 목록에서 누구나 들어올 수 있어요' : '🔒 비공개 방 · 코드를 아는 친구만 들어와요'}${botN && !amHost() ? ` · 봇 ${DIFF[info.diff ?? 1].name}` : ''}` : '방장과 연결하고 있어요';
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
  for (const b of $('diffSeg').children) b.classList.toggle('on', Number(b.dataset.v) === (info?.diff ?? 1));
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
      info = { code: cleanCode(m.info?.code), name: String(m.info?.name ?? '방').slice(0, 16), pub: Boolean(m.info?.pub), max: clamp(Number(m.info?.max) || 8, 2, 20), diff: diffClean(m.info?.diff) };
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
const P = { x: 0, y: 0, z: 0, vy: 0, face: 0, hp: 100, sh: 0, alive: false, slots: [null, null, null], cur: 0, uses: newUses(), skCd: [0, 0], skMax: [1, 1], combo: 0, comboAt: 0, chillT: 0, chillK: 0.5, canGlide: false, leap: null, dashHit: null, dashSpd: 24, spin: 0, dmg: 0, cd: 0, dash: 0, dashCd: 0, dx: 0, dz: 0, inv: 0, using: null, onBal: false, glide: false, kills: 0, swing: 0, sk: 1, ground: true, kx: 0, kz: 0, speed: 0, outT: 0, maxHp: 100, xp: 0, lv: 1, perks: {}, pend: 0, offer: null, guard: false, guardT: 0, stance: 100, stun: 0 };
const perk = (id) => P.perks[id] ?? 0;
// 봇 난이도: dmg 주는 피해 · think 생각하는 간격 · slow 공격 사이 뜸 · jit 조준 흔들림 · dodge 맞고 피할 확률 · guard 막을 확률 · parry 쳐낼 확률 · sk 스킬 뜸
const DIFF = [
  { name: '쉬움', dmg: 0.42, think: 0.6, slow: 2.1, jit: 0.34, dodge: 0.15, guard: 0, parry: 0, sk: 2.2 },
  { name: '보통', dmg: 0.6, think: 0.42, slow: 1.5, jit: 0.22, dodge: 0.4, guard: 0.3, parry: 0.06, sk: 1.4 },
  { name: '어려움', dmg: 0.8, think: 0.26, slow: 1.1, jit: 0.11, dodge: 0.65, guard: 0.6, parry: 0.22, sk: 1.05 },
];
const diffOf = () => DIFF[M?.diff ?? 1];
const isMobId = (id) => typeof id === 'string' && id[0] === '#';
const nameOf = (id) => (id ? M?.ents.get(id)?.name ?? M?.mobs.get(id)?.name ?? null : null);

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
  // 막을 때 앞에 뜨는 빛 방패
  const gs = new THREE.Mesh(shieldGeo, shieldMat); gs.add(new THREE.Mesh(shieldRimGeo, shieldRimMat)); gs.position.set(-0.12, 1.2, 0.72); gs.visible = false; mesh.add(gs); u.gs = gs;
}
const shieldGeo = new THREE.CircleGeometry(0.74, 6); const shieldRimGeo = new THREE.RingGeometry(0.66, 0.78, 6);
const shieldMat = new THREE.MeshBasicMaterial({ color: '#7fd6ff', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const shieldRimMat = new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
function setWeaponLook(mesh, w, r) {
  const u = mesh.userData;
  for (const c of [...u.wm.children]) { u.wm.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  if (w === 'fist' || !WEAPONS[w]) return;
  const m = weaponModel(w, r);
  if (w === 'bow') { m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(0, 0.1, 0); }
  if (w === 'spear') m.position.y = -0.25;
  m.scale.setScalar(1.2);
  u.wm.add(m);
}
// 머리 위 체력바 (다른 사람·봇만 보인다)
const barBg = new THREE.SpriteMaterial({ color: '#10131c', transparent: true, opacity: 0.6, depthWrite: false });
function makeBars(mesh) {
  const g = new THREE.Group(); g.position.y = 2.38; mesh.add(g);
  const bg = new THREE.Sprite(barBg); bg.scale.set(1.36, 0.2, 1); bg.renderOrder = 20; g.add(bg);
  const hp = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#58d068', depthWrite: false, transparent: true })); hp.renderOrder = 21; hp.position.y = -0.025; g.add(hp);
  const sh = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#4ab8ff', depthWrite: false, transparent: true })); sh.renderOrder = 21; sh.position.y = 0.05; g.add(sh);
  g.visible = false;
  return { g, hp, sh };
}
function setBar(sp, f, h) { f = clamp(f, 0, 1); sp.visible = f > 0.01; if (!sp.visible) return; sp.scale.set(1.3 * f, h, 1); sp.center.set(0.5 / f, 0.5); }
function makeEnt(id, name, lk, opts = {}) {
  const mesh = makeHumanoid(); dress(mesh, lk); makeWeaponParts(mesh); setWeaponLook(mesh, 'fist', 0);
  mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const label = makeLabel(name, opts.me ? '#ffe68a' : '#ffffff', 'rgba(0,0,0,0.45)'); label.position.y = 2.85; label.scale.set(2.4, 0.6, 1); mesh.add(label);
  if (opts.me) label.visible = false;
  const bars = opts.me ? null : makeBars(mesh);
  world.add(mesh); mesh.visible = false;
  return { id, name, mesh, label, bars, x: 0, y: BAL_Y, z: 0, tx: 0, ty: BAL_Y, tz: 0, ry: 0, tr: 0, s: 0, air: false, hp: 100, sh: 0, alive: true, bot: Boolean(opts.bot), me: Boolean(opts.me), w: 'fist', wr: 0, sw: 0, onBal: true, glide: false, dressed: Boolean(lk), seen: 0, chill: false, max: 100, lv: 1, guard: false };
}

function matchSnapshot() {
  return { seed: M.seed, diff: M.diff, mobsDead: M.mobList.filter((m) => !m.alive).map((m) => m.n), el: matchTime(), roster: [...M.ents.values()].map((e) => ({ id: e.id, name: e.name, bot: e.bot, alive: e.alive })), taken: [...M.taken], drops: [...M.drops.values()].filter((d) => !M.taken.has(d.id)) };
}
const matchTime = () => (M ? (performance.now() - M.t0) / 1000 : 0);

const BOT_NAMES = ['달토끼', '솜사탕', '번개콩', '밤송이', '별사탕', '꼬마곰', '물방울', '도토리', '호두', '감자', '콩떡', '꿀단지', '모찌', '초코', '보리', '단추', '구름이', '반짝이', '깜장콩', '옥수수'];
function hostStart() {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const pool = [...BOT_NAMES].sort(() => Math.random() - 0.5);
  const bots = Array.from({ length: botN }, (_, i) => ({ id: `bot${i}:${me}`, name: `🤖${pool[i % pool.length]}` }));
  const roster = [{ id: me, name: myName }, ...[...people].map(([id, p]) => ({ id, name: p.name })), ...bots.map((b) => ({ ...b, bot: true }))];
  const msg = { t: 'start', seed, delay: 3.5, roster, diff: info?.diff ?? 1 };
  ch.send(msg); startMatch(msg);
}

function setupMatch(seed, roster, diff = 1) {
  setArena(seed); setTheme(themeOf(seed));
  M = { diff: diffClean(diff), mobs: new Map(), mobList: [], mobSendT: 0, mobScan: 0, burns: new Map(), boss: null, seed, t0: 0, stars: [], ents: new Map(), taken: new Set(), drops: new Map(), lootMeshes: new Map(), chestMeshes: new Map(), storm: stormPlan(seed), shots: [], fx: [], bots: [], ended: false, dropN: 0, bal: null, feed: [], place: 0, sendT: 0, botSendT: 0 };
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
  spawnMobs();
  // 별똥별 보급: 정해진 때에 다음 안전 구역 안으로 떨어진다 (씨앗이 같으면 모두 같은 자리)
  const r3 = rngOf((seed ^ 0x2545f491) >>> 0);
  [72, 132, 190].forEach((at, i) => {
    const zone = M.storm[Math.min(i + 1, M.storm.length - 1)].to; let x = zone.cx; let z = zone.cz;
    for (let t = 0; t < 30; t++) { const a = r3() * Math.PI * 2; const d = Math.sqrt(r3()) * Math.max(8, zone.r * 0.75); const px = zone.cx + Math.cos(a) * d; const pz = zone.cz + Math.sin(a) * d; const h = A.hAt(px, pz); if (h > 1.5 && Math.hypot(px, pz) < ISLE_R - 24 && !blocked(A, px, h + 1, pz) && floorAt(A, px, pz, h + 6) - h < 0.1) { x = px; z = pz; break; } }
    const st = { id: `s${i}`, at, x, z, y: A.hAt(x, z), yaw: r3() * 6.28, luck: 2, star: true, warn: false, landed: false, beam: null, ball: null };
    M.stars.push(st); A.chests.push(st);
  });
  // 바닥 물건, 상자
  for (const l of A.loot) addLootMesh(l);
  for (const c of A.chests) { if (c.star) continue; const m = makeChest(); m.position.set(c.x, c.y, c.z); m.rotation.y = c.yaw; world.add(m); M.chestMeshes.set(c.id, m); }
}

function startMatch(m) {
  const roster = Array.isArray(m.roster) ? m.roster.slice(0, 20) : [];
  if (M) endMatch(true);
  setupMatch(Number(m.seed) || 1, roster, m.diff);
  M.t0 = performance.now() + clamp(Number(m.delay) || 3, 0, 6) * 1000;
  const mine = M.ents.get(me);
  Object.assign(P, { hp: 100, sh: 0, alive: Boolean(mine), slots: [null, null, null], cur: 0, uses: newUses(), cd: 0, dash: 0, dashCd: 0, inv: 0, using: null, onBal: true, glide: false, kills: 0, vy: 0, outT: 0, streak: 0, lastKill: -1e9, skCd: [0, 0], skMax: [1, 1], flurry: null, combo: 0, comboAt: 0, chillT: 0, canGlide: false, leap: null, dashHit: null, spin: 0, dmg: 0, kx: 0, kz: 0, swim: false, coyote: 0, ground: true, run: false,
    maxHp: 100, xp: 0, lv: 1, perks: {}, pend: 0, offer: null, guard: false, guardT: 0, guardGap: 9, guardRest: 0, parryOk: false, stance: 100, stun: 0, afterDash: 0, plunge: null, airJump: 0, regenT: 0, phoenix: false, power: 0 });
  P.cur = -1; // 맨손
  clearWants(); atkHold = false; guardHold = false; hitStop = 0;
  M.place = 0;
  startHud();
  renderRoom();
  if (!mine) startSpectate();
}

function joinRunning(snap) {
  // 경기 중에 들어온 사람: 관전부터
  setupMatch(Number(snap.seed) || 1, Array.isArray(snap.roster) ? snap.roster.slice(0, 20) : [], snap.diff);
  for (const n of Array.isArray(snap.mobsDead) ? snap.mobsDead.slice(0, 80) : []) { const mob = M.mobList[Number(n)]; if (mob) applyMobDead(mob, null, [], true); }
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
  for (const st of M.stars) { if (st.beam) world.remove(st.beam); if (st.ball) world.remove(st.ball); }
  world.remove(M.bal.mesh);
  for (const mob of M.mobList) if (mob.alive) { world.remove(mob.mesh); disposeMob(mob.mesh); }
  for (const h of A.houses) h.roof.visible = true;
  M = null; stormWall.visible = false; P.alive = false; P.offer = null; P.guard = false; clearWants(); atkHold = false; guardHold = false; renderOffer(); $('bossBar').classList.add('hidden'); $('stance').classList.add('hidden'); hitStop = 0; resetJoy(); mouseHint(); $('crosshair').classList.add('hidden'); toggleBigMap(false);
  $('vignette').classList.remove('on', 'low', 'chill'); $('skills').classList.add('hidden');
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
  if (l.item.k === 'w' && l.item.r > 0) { const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2 + l.item.r * 0.1, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 3.5; beam.scale.set(1 + l.item.r * 0.25, l.item.r >= 3 ? 1.8 : 1, 1 + l.item.r * 0.25); if (l.item.r >= 3) beam.position.y = 6.3; g.add(beam); }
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
  if (luck >= 2) return [rollWeapon(r, 1, 3), rollWeapon(r, 1, 2), { k: 'u', u: 'shield', n: 2 }, { k: 'u', u: 'potion', n: 1 }, { k: 'u', u: 'bomb', n: 2 }]; // 별똥별 상자
  return [rollWeapon(r, 0.4 + luck), rollUse(r), ...(r() < 0.4 ? [rollUse(r)] : [])];
}
const chestOpen = (c, t = matchTime()) => !c.star || (c.landed && t >= c.at);
function requestTake(id) {
  if (M.taken.has(id) || M.pending === id) return;
  M.pending = id; setTimeout(() => { if (M?.pending === id) M.pending = null; }, 1500);
  if (amHost()) hostTake(id, me); else ch.send({ t: 'take', id }, hostId);
}
function hostTake(id, by) {
  if (!M || M.taken.has(id)) return;
  if (!lootById(id) && !A.chests.some((c) => c.id === id && chestOpen(c))) return;
  ch.send({ t: 'took', id, by }); applyTook(id, by);
}
function applyTook(id, by, quiet = false) {
  if (M.taken.has(id)) return;
  M.taken.add(id);
  const lm = M.lootMeshes.get(id); if (lm) { world.remove(lm); lm.traverse((o) => { if (o.geometry && o.geometry !== beamGeo && o.geometry !== discGeo) o.geometry.dispose(); }); M.lootMeshes.delete(id); if (!quiet) burst(lm.position.clone().setY(lm.position.y + 0.8), '#ffffff', 5, 3); }
  const cm = M.chestMeshes.get(id);
  const chest = A.chests.find((c) => c.id === id);
  if (cm) { cm.userData.lid.rotation.x = -1.9; cm.userData.glow.visible = false; }
  if (chest?.star && chest.beam) { world.remove(chest.beam); chest.beam = null; }
  if (quiet) return;
  if (cm && chest) { burst(new THREE.Vector3(chest.x, chest.y + 1, chest.z), chest.star ? '#c9a8ff' : '#ffd76a', chest.star ? 30 : 14, chest.star ? 9 : 5); if (Math.hypot(chest.x - P.x, chest.z - P.z) < 30) sfx.chest(); }
  if (M.pending === id) M.pending = null;
  // 받은 사람이 나 또는 내 봇이면 가방에 넣는다
  const items = chest ? chestItems(id, chest.luck) : [lootById(id)?.item].filter(Boolean);
  if (by === me && P.alive) {
    const auto = M.autoTake === id; if (auto) M.autoTake = null;
    for (const it of items) giveItem(chest && it.k === 'w' && perk('luck') ? { ...it, r: Math.min(MAX_R, it.r + 1) } : it, { chest: Boolean(chest), auto });
    if (chest) gainXp(chest.star ? XP.star : XP.chest, chest);
  } else { const b = M.bots.find((x) => x.e.id === by); if (b) { for (const it of items) botGive(b, it); if (chest && amHost()) botXp(b, chest.star ? XP.star : XP.chest); } }
}
// 무기: 빈 칸이 있으면 넣는다. 상자에서 나왔는데 칸이 꽉 찼으면 발밑에 떨어뜨려 고르게 하고, 직접 주운 것이면 든 무기와 바꾼다.
function giveItem(it, o = {}) {
  if (it.k === 'u') {
    const u = USES[it.u]; const room = u.max - P.uses[it.u];
    const n = Math.min(room, it.n); P.uses[it.u] += n;
    if (n > 0) { sfx.pickup(); toast(`${u.icon} ${u.name} +${n}`, 1500); }
    if (n < it.n) dropItem({ k: 'u', u: it.u, n: it.n - n });
  } else {
    let slot = P.slots.findIndex((s) => !s);
    if (slot < 0) {
      if (o.chest) { dropItem(it); return; }
      slot = P.cur >= 0 ? P.cur : 0; dropItem(P.slots[slot]);
    }
    const hold = curW();
    P.slots[slot] = it; sfx.pickup();
    if (hold.w === 'fist' || (!o.auto && !o.chest)) P.cur = slot; // 걸어가다 주웠거나 상자에서 나온 건 맨손일 때만 바로 든다
    toast(`${WEAPONS[it.w].icon} ${itemName(it)} · ${RARITY[it.r].name}`, 1600);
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
      const to = String(m.to); const kx = clamp(Number(m.kx) || 0, -2.6, 2.6); const kz = clamp(Number(m.kz) || 0, -2.6, 2.6); const c = clamp(Number(m.c) || 0, 0, 3);
      const o = { m: Boolean(m.m), hv: Boolean(m.hv), raw: Boolean(m.raw) };
      if (to === me) takeHit(Number(m.dmg), kx, kz, from === hostId && m.by ? String(m.by) : from, c, o);
      else if (amHost()) { const b = M.bots.find((x) => x.e.id === to); if (b) botHit(b, Number(m.dmg), kx, kz, from, c, o); else if (isMobId(to)) mobHit(M.mobs.get(to), Number(m.dmg), kx, kz, from, c, o); }
      break;
    }
    case 'shot': if (e) spawnShot({ ...m, by: from === hostId && typeof m.by === 'string' && (m.by.startsWith('bot') || isMobId(m.by)) ? m.by : from, fake: true, dm: 1 }); break;
    case 'swing': {
      const who = m.id && from === hostId ? M.ents.get(String(m.id)) : e;
      if (who && !who.me) { const k = clamp(Number(m.k) || 1, 1, 4); const w = WEAPONS[m.w] ? m.w : 'fist'; who.mesh.userData.swing = 1; who.mesh.userData.swingKind = k; who.mesh.userData.swingSpd = SWING_SPD[w] ?? 4.2; const m0 = M; setTimeout(() => { if (M === m0 && who.alive) swingFx(who.x, who.y, who.z, who.ry, w, clamp(Number(m.r) || 0, 0, MAX_R), k, Boolean(m.f)); }, SWING_DELAY[w] ?? 110); }
      break;
    }
    case 'sk': {
      const who = m.id && from === hostId ? M.ents.get(String(m.id)) : e;
      if (who && !who.me && typeof m.s === 'string') { const n = (v, d = 0) => clamp(Number(v) || d, -MAP_HALF, MAP_HALF); skillFx(m.s, clamp(Number(m.r) || 0, 0, MAX_R), n(m.x), clamp(Number(m.y) || 0, -5, 120), n(m.z), Number(m.f) || 0, n(m.tx), n(m.tz), who); }
      break;
    }
    case 'dead': {
      const id = String(m.id); const v = M.ents.get(id);
      if (v && (id === from || (v.bot && from === hostId))) killEnt(v, m.by ? String(m.by) : null);
      break;
    }
    case 'end': if (from === hostId) showResult(m.win ? String(m.win) : null); break;
    // 몬스터: 방장이 움직임·공격 예고·죽음을 알린다
    case 'mb': if (from === hostId && Array.isArray(m.l)) for (const s of m.l.slice(0, 80)) { const mob = M.mobList[Number(s?.[0])]; if (mob?.alive) { mob.tx = clamp(Number(s[1]) || 0, -MAP_HALF, MAP_HALF); mob.tz = clamp(Number(s[2]) || 0, -MAP_HALF, MAP_HALF); mob.tr = Number(s[3]) || 0; mob.hp = clamp(Number(s[4]) || 0, 0, mob.max); mob.moving = Boolean(s[5]); } } break;
    case 'mw': if (from === hostId) { const mob = M.mobList[Number(m.n)]; if (mob?.alive) mobWindFx(mob, m); } break;
    case 'md': if (from === hostId) { const mob = M.mobList[Number(m.n)]; if (mob) applyMobDead(mob, m.by ? String(m.by) : null, Array.isArray(m.c) ? m.c.map(String) : []); } break;
    // 쳐내기에 당했다
    case 'pr': { const to = String(m.to); if (to === me) gotParried(); else if (amHost()) { const b = M.bots.find((x) => x.e.id === to); if (b) botStun(b, 1); else if (isMobId(to)) mobStagger(M.mobs.get(to), 1.3); } break; }
    case 'ev': if (e || from === hostId) evFx(String(m.k), clamp(Number(m.x) || 0, -MAP_HALF, MAP_HALF), clamp(Number(m.y) || 0, -5, 120), clamp(Number(m.z) || 0, -MAP_HALF, MAP_HALF)); break;
  }
}
function netState(e, s) {
  e.tx = Number(s.x) || 0; e.ty = Number(s.y) || 0; e.tz = Number(s.z) || 0; e.tr = Number(s.r) || 0; e.s = Number(s.s) || 0; e.air = Boolean(s.a);
  e.max = clamp(Number(s.mh) || 100, 100, 400); e.hp = clamp(Number(s.hp) || 0, 0, e.max); e.sh = clamp(Number(s.sh) || 0, 0, 100); e.guard = Boolean(s.gd);
  const lv = clamp(Math.floor(Number(s.lv)) || 1, 1, MAX_LV); if (lv !== e.lv) { e.lv = lv; setLevelTag(e); }
  const w = WEAPONS[s.w] ? s.w : 'fist'; const r = clamp(Number(s.wr) || 0, 0, MAX_R);
  if (w !== e.w || r !== e.wr) { e.w = w; e.wr = r; setWeaponLook(e.mesh, w, r); }
  e.onBal = Boolean(s.b); e.glide = Boolean(s.g); e.chill = Boolean(s.c);
  if (!e.seen) { e.x = e.tx; e.y = e.ty; e.z = e.tz; e.ry = e.tr; }
  e.seen = performance.now();
}

// ---------- 전투 ----------
const curW = () => (P.cur >= 0 && P.slots[P.cur] ? P.slots[P.cur] : { k: 'w', w: 'fist', r: 0 });
// 때릴 수 있는 상대: 사람·봇, 그리고 야생 몬스터 (몬스터끼리는 안 싸운다)
function enemies(byId) {
  const out = []; for (const e of M.ents.values()) if (e.alive && e.id !== byId && !e.onBal) out.push(e);
  if (!isMobId(byId)) for (const m of M.mobList) if (m.alive) out.push(m);
  return out;
}
function entPos(e) { return e.me ? { x: P.x, y: P.y, z: P.z } : { x: e.x, y: e.y, z: e.z }; }
const SWING_SPD = { hammer: 2.6, dagger: 6.5, spear: 4.6, fist: 5 };
const SWING_DELAY = { hammer: 230, dagger: 70, spear: 120 };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function cancelUse() { P.using = null; $('useBar').classList.add('hidden'); }

// 조준: PC는 화면이 보는 쪽(조준점), 폰은 몸이 보는 쪽. 근처 적이 그 방향에 있으면 맞춰 준다.
// 돌려주는 값: { d: 방향, e: 겨눈 적(없으면 null), dist: 그 적까지 거리 }
function aimDir(melee = false, reach = 3) {
  const d = isTouch && !camLock ? V3(Math.sin(P.face), 0, Math.cos(P.face)) : V3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  let best = null; let bestE = null; let bestD = 1e9;
  if (melee) {
    // 근접: 닿을 만큼 가까운 적이면 화면이 어디를 보고 있든 그쪽으로 돌아서 친다 (여럿이면 앞쪽 적 먼저). 조금 먼 적은 앞에 있을 때만 겨눈다.
    let bs = 1e9;
    for (const e of enemies(me)) {
      const q = entPos(e); const dx = q.x - P.x; const dz = q.z - P.z; const dist = Math.max(0.02, Math.hypot(dx, dz) - (e.rad ?? 0));
      if (dist > reach + 3.4 || Math.abs(q.y - P.y) > 2.6) continue;
      const k = (dx * d.x + dz * d.z) / (Math.hypot(dx, dz) || 1); const close = dist < reach + 1.2;
      if (!close && !isTouch && k < 0.1) continue;
      const sc = dist + (1 - k) * 2 + (close ? 0 : 6);
      if (sc < bs) { bs = sc; bestD = dist; best = V3(dx, 0, dz).normalize(); bestE = e; }
    }
    return { d: best ?? d, e: bestE, dist: bestE ? bestD : null };
  }
  let bestK = isTouch ? 0.8 : 0.955;
  for (const e of enemies(me)) {
    const q = entPos(e); const v = V3(q.x - P.x, q.y + 1.1 - (P.y + 1.35), q.z - P.z); const dist = v.length();
    if (dist > 55 || dist < 0.01) continue;
    const k = (v.x * d.x + v.z * d.z) / (Math.hypot(v.x, v.z) || 1);
    if (k > bestK) { bestK = k; bestD = dist; best = v.normalize(); bestE = e; }
  }
  return { d: best ?? d, e: bestE, dist: bestE ? bestD : null };
}
let hitStop = 0; // 맞히는 순간 아주 잠깐 멈칫 (타격감)
let fovKick = 0;
// 조작 함수들이 돌려주는 값: true 했다 · false 지금은 막혔지만 곧 된다(예약해 둔다) · null 안 되는 상황
function attack() {
  if (!M || M.ended || !P.alive || P.onBal || matchTime() < 0 || P.stun > 0 || P.guard) return null;
  if (P.glide || P.cd > 0 || P.dash > 0 || P.plunge) return false;
  if (P.using) cancelUse(); // 회복 중에 공격하면 회복을 멈추고 바로 공격
  const it = curW(); const W = WEAPONS[it.w];
  const quick = 1 - 0.12 * perk('frenzy');
  P.cd = W.cd * quick;
  const melee = W.kind === 'melee'; const reach = W.slam ?? W.range;
  // 공중에서 근접 공격 = 내려찍기: 빠르게 떨어져 주변을 친다. 막기를 깬다.
  if (melee && !P.ground && !P.leap && P.y - floorAt(A, P.x, P.z, P.y) > 1.1) {
    P.plunge = { it, dmg: dmgOf(it) * 1.5 }; P.vy = Math.min(P.vy, -19); P.cd = W.cd * 1.3 * quick; P.coyote = 0;
    const um = meMesh().userData; um.swing = 1; um.swingKind = 3; um.swingSpd = 2.2; sfx.swing(3); ch.send({ t: 'swing', k: 3, w: it.w, r: it.r, f: 0 });
    return true;
  }
  // 구른 직후의 공격은 더 세다 (구르기 베기)
  const ra = P.afterDash > 0; P.afterDash = 0;
  const aim = aimDir(melee, reach); const d = aim.d; P.face = Math.atan2(d.x, d.z);
  const u = M.ents.get(me).mesh.userData; const m0 = M;
  if (melee) {
    // 이어서 치면 콤보: 검·맨손·창은 3번째, 쌍단검은 4번째가 센 마무리
    const now = performance.now();
    P.combo = now - P.comboAt < (W.cd + 0.75) * 1000 ? P.combo + 1 : 1; P.comboAt = now;
    const fin = it.w !== 'hammer' && P.combo % (it.w === 'dagger' ? 4 : 3) === 0;
    const sk = it.w === 'hammer' ? 3 : W.thrust || (ra && !fin) ? 4 : fin ? 3 : ((P.combo - 1) % 2) + 1;
    u.swing = 1; u.swingKind = sk; u.swingSpd = SWING_SPD[it.w] ?? 4.2;
    sfx.swing(sk); if (fin) { sfx.spin(); P.cd = W.cd * 1.3 * quick; } if (ra) sfx.dash();
    ch.send({ t: 'swing', k: sk, w: it.w, r: it.r, f: fin ? 1 : 0 });
    // 공격할 때 몸은 제자리: 겨눈 쪽으로 돌기만 한다
    setTimeout(() => { if (M === m0 && P.alive && !(P.stun > 0)) { swingFx(P.x, P.y, P.z, P.face, it.w, it.r, sk, fin); if (ra && !W.slam) { const R = W.range + 0.9; streakFx(P.x + d.x * 0.6, P.y + 1.15, P.z + d.z * 0.6, P.x + d.x * R, P.y + 1.15, P.z + d.z * R, '#ffffff', 0.35, 0.16); } meleeHit(it, d, fin, ra); } }, SWING_DELAY[it.w] ?? 110);
  } else {
    u.swing = 1; u.swingKind = 4; u.swingSpd = 5;
    fireShot(it, d, ra ? 1.3 : 1);
  }
  return true;
}
function fireShot(it, d, dm = 1) {
  const s = { x: +(P.x + d.x * 0.9).toFixed(2), y: +(P.y + 1.35).toFixed(2), z: +(P.z + d.z * 0.9).toFixed(2), dx: +d.x.toFixed(3), dy: +d.y.toFixed(3), dz: +d.z.toFixed(3), w: it.w, r: it.r };
  ch.send({ t: 'shot', ...s }); spawnShot({ ...s, by: me, dm });
  if (it.w === 'bow') { sfx.swing(3); sfx.jump(); } else if (it.w === 'frost') sfx.magic(); else { sfx.crystal(); sfx.swing(1); burst(V3(s.x, s.y, s.z), '#ffb04a', 6, 3); }
}
function meleeHit(it, d, fin, ra = false) {
  const W = WEAPONS[it.w]; const dmg = dmgOf(it) * (fin ? 1.5 : 1) * (ra ? 1.3 : 1);
  const reach = (W.slam ?? W.range) + 0.9; const cone = W.thrust ? 0.6 : 0.1;
  let n = 0;
  for (const e of enemies(me)) {
    const q = entPos(e); const dx = q.x - P.x; const dz = q.z - P.z; const dist = Math.hypot(dx, dz);
    if (Math.abs(q.y - P.y) > 2.6 || dist - (e.rad ?? 0) > reach) continue;
    if (!W.slam && dist > 1 + (e.rad ?? 0) && (dx * d.x + dz * d.z) / dist < cone) continue;
    sendHit(e, dmg, dx / (dist || 1), dz / (dist || 1), me, { k: fin ? 1.9 : W.slam ? 1.5 : it.w === 'dagger' ? 0.5 : ra ? 1.4 : 1, big: fin || ra, m: 1, hv: W.slam ? 1 : 0 }); n++;
  }
  if (W.slam) { sfx.heavy(); shake = 0.3; }
  if (n) { sfx.hit(it.w === 'fist' ? 0.8 : fin ? 1.6 : 1.3); shake = Math.max(shake, fin ? 0.32 : 0.18); hitMark(); hitStop = fin || W.slam ? 0.1 : 0.05; if (fin) fovKick = 1; }
}
// 베는 궤적: 가운데가 밝고 양 끝이 스르르 사라지는 초승달
const arcGeos = new Map();
function arcGeoOf(r0, r1, a0, len) {
  const key = `${r0}|${r1}|${a0}|${len}`;
  if (!arcGeos.has(key)) {
    const g = new THREE.RingGeometry(r0, r1, 30, 2, a0, len); const p = g.attributes.position; const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)); let t = (a - a0) / len; if (t < 0) t += (Math.PI * 2) / len; const rr = (Math.hypot(p.getX(i), p.getY(i)) - r0) / (r1 - r0); const v = Math.sin(clamp(t, 0, 1) * Math.PI) ** 0.8 * (0.25 + 0.75 * rr); col.set([v, v, v], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); arcGeos.set(key, g);
  }
  return arcGeos.get(key);
}
const arcMat = (color) => new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const streakGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function streakFx(x1, y1, z1, x2, y2, z2, color, width = 1, life = 0.25) {
  if (!M) return;
  const o = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const dx = x2 - x1; const dz = z2 - z1; o.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); o.rotation.y = Math.atan2(dx, dz); o.scale.set(width, 1, Math.hypot(dx, dz) || 0.1);
  world.add(o); M.fx.push({ o, v: null, life, max: life, kind: 'k', w: width });
}
const flashGeo = new THREE.SphereGeometry(0.5, 10, 8);
function flashFx(pos, color, size = 1) {
  if (!M) return;
  const o = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  o.position.copy(pos); world.add(o); M.fx.push({ o, v: null, life: 0.14, max: 0.14, kind: 's', r: size * 1.6 });
}
function swingFx(x, y, z, yaw, w, r, kind = 1, fin = false) {
  if (!M) return;
  const color = w === 'fist' ? '#ffffff' : RARITY[r].color; const W = WEAPONS[w] ?? WEAPONS.fist;
  if (w === 'hammer') {
    const c = V3(x + Math.sin(yaw) * 1.3, y + 0.12, z + Math.cos(yaw) * 1.3);
    ringFx(c, color, W.slam); ringFx(c, '#ffffff', W.slam * 0.6); burst(c, '#c9b089', 14, 6);
    if (r >= 3) burst(c, color, 10, 9);
    return;
  }
  if (W.thrust && !fin) { // 창: 앞으로 쭉 뻗는 빛줄기
    const fx = Math.sin(yaw); const fz = Math.cos(yaw);
    streakFx(x + fx * 0.8, y + 1.2, z + fz * 0.8, x + fx * (W.range + 0.6), y + 1.2, z + fz * (W.range + 0.6), color, 0.5, 0.16);
    streakFx(x + fx * 0.8, y + 1.2, z + fz * 0.8, x + fx * (W.range + 0.6), y + 1.2, z + fz * (W.range + 0.6), '#ffffff', 0.16, 0.12);
    return;
  }
  const R = W.range; const o = new THREE.Mesh(fin ? arcGeoOf(R * 0.45, R + 0.7, -0.5, 2.6) : arcGeoOf(R * 0.55, R + 0.15, -1.05, 2.1), arcMat(color));
  o.rotation.order = 'YXZ';
  if (fin) { o.rotation.set(0, yaw - Math.PI / 2, 0); o.position.set(x, y + 1.0, z); world.add(o); M.fx.push({ o, v: null, life: 0.24, max: 0.24, kind: 'a', ax: 'z', spin: -5.5, yaw }); return; } // 마무리: 위에서 아래로 세로 베기
  o.rotation.set(-Math.PI / 2 + (kind === 2 ? 0.3 : -0.3), yaw - Math.PI / 2, 0); o.position.set(x, y + 1.25, z);
  world.add(o); M.fx.push({ o, v: null, life: 0.2, max: 0.2, kind: 'a', ax: 'y', spin: kind === 2 ? -8 : 8, yaw });
}
let hitMarkT = null;
function hitMark() { const h = $('hitMark'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); clearTimeout(hitMarkT); hitMarkT = setTimeout(() => h.classList.remove('on'), 220); }
// o: { k: 밀려나는 세기, c: 느려지는 시간(초), big: 큰 숫자, m: 근접, hv: 막기를 깨는 묵직한 공격, raw: 능력 효과를 다시 붙이지 않음 }
function sendHit(e, dmg, kx, kz, by = me, o = {}) {
  let crit = false; let back = false;
  if (by === me && !o.raw) { // 내가 고른 능력들
    let k = 1 + 0.12 * perk('sharp');
    if (o.big) k *= 1 + 0.25 * perk('heavy');
    if (perk('execute') && e.hp < (e.max ?? 100) * 0.5) k *= 1.25;
    if (e.mob && perk('giant')) k *= 1.4;
    if (o.m && (kx || kz) && !e.spec?.boss && (kx * Math.sin(e.ry) + kz * Math.cos(e.ry)) / Math.hypot(kx, kz) > 0.45) { back = true; k *= perk('back') ? 1.45 : 1.15; } // 등 뒤에서 쳤다
    if (P.power > 0) { k *= 1.5; P.power = 0; crit = true; } // 쳐낸 뒤의 반격
    else if (perk('crit') && Math.random() < 0.2 * perk('crit')) { k *= 1.8; crit = true; }
    dmg *= k;
  }
  dmg = Math.round(dmg); if (!(dmg > 0)) return;
  const k = o.k ?? 1; kx = +(kx * k).toFixed(2); kz = +(kz * k).toFixed(2); const c = o.c ?? 0;
  const q = entPos(e); const shield = e.sh > 0; const top = q.y + 2.6 + (e.rad ?? 0) * 1.4;
  floatText(V3(q.x, top, q.z), crit ? `${dmg}!` : String(dmg), shield ? '#7fd6ff' : crit ? '#ff6a3a' : back ? '#ffa23f' : dmg >= 30 ? '#ffd23f' : '#ffffff', (0.9 + Math.min(1, dmg / 40)) * (o.big ? 1.3 : 1) * (crit ? 1.25 : 1));
  if (back && by === me) floatText(V3(q.x, top + 0.7, q.z), '뒤를 쳤다', '#ffa23f', 0.75);
  burst(V3(q.x, q.y + 1.2, q.z), shield ? '#7fd6ff' : crit ? '#ffb04a' : '#ffffff', crit ? 14 : 8);
  flashFx(V3(q.x, q.y + 1.2, q.z), shield ? '#7fd6ff' : '#fff6d0', (o.big ? 1.6 : 1) * (crit ? 1.4 : 1));
  if (shield) ringFx(V3(q.x, q.y + 1.1, q.z), '#7fd6ff', 1.6);
  if (c) burst(V3(q.x, q.y + 1, q.z), '#9fe8ff', 6, 3);
  e.pop = 1; e.hurtT = 3;
  if (by === me) {
    P.dmg += dmg;
    if (!o.raw) {
      if (crit) { fovKick = Math.max(fovKick, 0.7); shake = Math.max(shake, 0.3); }
      if (perk('vamp') && P.alive) { P.hp = Math.min(P.maxHp, P.hp + dmg * 0.1 * perk('vamp')); renderBars(); }
      if (perk('burn')) M.burns.set(e.id, { e, left: 3, acc: 0 });
      if (perk('chain') && Math.random() < 0.3) chainZap(e, dmg * 0.45);
    }
  }
  const ex = { m: o.m ? 1 : 0, hv: o.hv ? 1 : 0, raw: o.raw ? 1 : 0 };
  if (e.me) takeHit(dmg, kx, kz, by, c, o);
  else if (e.mob) { if (amHost()) mobHit(e, dmg, kx, kz, by, c, o); else ch.send({ t: 'hit', to: e.id, dmg, kx, kz, c, ...ex }, hostId); }
  else if (e.bot) { if (amHost()) { const b = M.bots.find((x) => x.e === e); if (b) botHit(b, dmg, kx, kz, by, c, o); } else ch.send({ t: 'hit', to: e.id, dmg, kx, kz, c, ...ex }, hostId); }
  else ch.send({ t: 'hit', to: e.id, dmg, kx, kz, c, by, ...ex }, e.id);
}
// 번개 사슬: 맞은 적 옆의 다른 적에게 번개가 튄다
function chainZap(e, dmg) {
  const q = entPos(e); let best = null; let bd = 9;
  for (const o of enemies(me)) { if (o === e) continue; const p = entPos(o); const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd && Math.abs(p.y - q.y) < 4) { bd = d; best = o; } }
  if (!best) return;
  const p = entPos(best); const mx = (q.x + p.x) / 2 + (Math.random() - 0.5) * 1.6; const mz = (q.z + p.z) / 2 + (Math.random() - 0.5) * 1.6; const my = (q.y + p.y) / 2 + 1.9;
  for (const [c, w] of [['#8fd8ff', 0.5], ['#ffffff', 0.18]]) { streakFx(q.x, q.y + 1.3, q.z, mx, my, mz, c, w, 0.22); streakFx(mx, my, mz, p.x, p.y + 1.3, p.z, c, w, 0.22); }
  sfx.magic(); sendHit(best, dmg, (p.x - q.x) / (bd || 1), (p.z - q.z) / (bd || 1), me, { k: 0.4, raw: true });
}
const PARRY_T = 0.2; // 막기를 올리고 이 시간 안에 맞으면 쳐내기
const stanceMax = () => 100 * (perk('wall') ? 1.5 : 1);
function guardBreak() {
  P.guard = false; P.stance = 0; P.stun = 1; P.guardRest = 1.6; clearWants();
  sfx.heavy(); sfx.fail(); shake = Math.max(shake, 0.45);
  floatText(V3(P.x, P.y + 2.9, P.z), '막기가 깨졌다!', '#ff8a8a', 1.1); evSend('brk');
}
// 내 공격이 쳐내졌다: 잠깐 비틀거린다
function gotParried() {
  if (!M || !P.alive) return;
  P.stun = Math.max(P.stun, 0.9); P.cd = Math.max(P.cd, 0.9); P.afterDash = 0; clearWants(); atkHold = false;
  sfx.fail(); shake = Math.max(shake, 0.4); flash();
  floatText(V3(P.x, P.y + 2.9, P.z), '쳐내졌다!', '#ff8a8a', 1.1);
}
// 쳐낸 걸 때린 쪽에 알린다 (봇·몬스터는 방장이 비틀거리게 한다)
function tellParry(by) {
  if (!by || !M) return;
  if (by === me) { gotParried(); return; }
  const b = M.bots.find((x) => x.e.id === by);
  if (b || isMobId(by)) { if (!amHost()) ch.send({ t: 'pr', to: by }, hostId); else if (b) botStun(b, 1); else mobStagger(M.mobs.get(by), 1.3); return; }
  ch.send({ t: 'pr', to: by }, by);
}
// 모두에게 보이는 작은 효과 (lv 레벨업 · pry 쳐내기 · brk 막기 깨짐 · phx 불사조 · blk 막음)
function evSend(k, x = P.x, y = P.y, z = P.z) { ch.send({ t: 'ev', k, x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1) }); evFx(k, x, y, z, true); }
function evFx(k, x, y, z, mine = false) {
  if (!M) return;
  const near = Math.hypot(x - camera.position.x, z - camera.position.z) < 45; const c = V3(x, y + 1.25, z); const g = V3(x, y + 0.15, z);
  if (k === 'lv') { ringFx(g, '#b9a2ff', 3.4); ringFx(g, '#ffffff', 2); burst(c, '#d9c8ff', 22, 7); if (near && !mine) sfx.chargeFull(); }
  else if (k === 'pry') { flashFx(c, '#ffffff', 2.6); ringFx(g, '#ffe68a', 2.8); burst(c, '#ffe68a', 18, 9); if (near && !mine) { sfx.crystal(); sfx.hit(1.6); } }
  else if (k === 'brk') { ringFx(g, '#7fd6ff', 3); burst(c, '#7fd6ff', 20, 8); floatText(V3(x, y + 2.6, z), '💫', '#ffffff', 1.1); if (near && !mine) sfx.heavy(); }
  else if (k === 'phx') { ringFx(g, '#ffb04a', 4.5); ringFx(g, '#fff3c0', 2.6); burst(c, '#ffb04a', 34, 10); flashFx(c, '#ffd27a', 4); if (near) { sfx.magic(); sfx.levelUp(); } }
  else if (k === 'blk') { flashFx(c, '#bfe6ff', 1.2); burst(c, '#7fd6ff', 6, 4); if (near && !mine) sfx.mine(); }
}
function takeHit(dmg, kx, kz, by, chill = 0, o = {}) {
  if (!P.alive || P.onBal || P.inv > 0 || !(dmg > 0)) return;
  dmg = Math.min(dmg, 90);
  // 막기: 앞에서 오는 공격만 막는다. 올린 직후에 맞으면 쳐내기, 묵직한 공격(망치·내려찍기·폭탄)에는 깨진다.
  if (P.guard && (kx || kz) && !o.raw) {
    const front = (-kx * Math.sin(P.face) - kz * Math.cos(P.face)) / Math.hypot(kx, kz) > 0.1;
    if (front && !o.hv && P.parryOk && P.guardT <= PARRY_T * (perk('wall') ? 1.6 : 1)) {
      P.parryOk = false; P.power = 2.5; P.stance = stanceMax(); P.inv = Math.max(P.inv, 0.3);
      sfx.crystal(); sfx.hit(1.7); hitStop = 0.1; shake = Math.max(shake, 0.3); fovKick = 0.8;
      floatText(V3(P.x, P.y + 2.9, P.z), '쳐냈다!', '#ffe68a', 1.3);
      evSend('pry', P.x + Math.sin(P.face) * 0.7, P.y, P.z + Math.cos(P.face) * 0.7); tellParry(by);
      return;
    }
    if (front && o.hv) { guardBreak(); dmg *= 0.6; }
    else if (front) {
      P.stance -= dmg * 1.25; evSend('blk', P.x + Math.sin(P.face) * 0.7, P.y, P.z + Math.cos(P.face) * 0.7); sfx.mine();
      dmg *= 0.25; kx *= 0.3; kz *= 0.3; chill = 0;
      if (P.stance <= 0) guardBreak();
    }
  }
  dmg *= 1 - 0.12 * perk('armor');
  const had = P.sh > 0; const s = Math.min(P.sh, dmg); P.sh -= s; P.hp -= dmg - s;
  if (had && P.sh <= 0) { sfx.crystal(); ringFx(V3(P.x, P.y + 1.1, P.z), '#7fd6ff', 2.6); burst(V3(P.x, P.y + 1.2, P.z), '#7fd6ff', 14, 6); } // 보호막이 깨졌다
  P.kx += kx * 7; P.kz += kz * 7; cancelUse(); P.regenT = 4;
  if (chill > 0) { P.chillT = Math.max(P.chillT, chill); P.chillK = chill > 2 ? 0.4 : 0.6; }
  sfx.hurt(); shake = Math.max(shake, 0.3); flash(); if (kx || kz) hurtDir(-kx, -kz);
  if (P.hp <= 0) {
    if (perk('phoenix') && !P.phoenix) { // 불사조 깃털: 한 번 되살아난다
      P.phoenix = true; P.hp = 50; P.inv = 1.6; P.stun = 0; P.chillT = 0; evSend('phx');
      floatText(V3(P.x, P.y + 3, P.z), '불사조 깃털!', '#ffb04a', 1.4); renderPerks();
    } else { P.hp = 0; dieMe(by); }
  }
  renderBars();
}
function flash() { const v = $('vignette'); v.classList.remove('hurt'); void v.offsetWidth; v.classList.add('hurt'); }
// 어느 쪽에서 맞았는지 화면 가장자리에 붉은 띠로 보여 준다
let hurtDirT = null;
function hurtDir(ax, az) {
  const f = ax * -Math.sin(cam.yaw) + az * -Math.cos(cam.yaw); const r = ax * Math.cos(cam.yaw) + az * -Math.sin(cam.yaw);
  const h = $('hurtDir'); h.style.transform = `rotate(${Math.atan2(r, f).toFixed(2)}rad)`;
  h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); clearTimeout(hurtDirT); hurtDirT = setTimeout(() => h.classList.remove('on'), 900);
}

// ---------- 스킬 (무기마다 Q·R 두 개) ----------
function nearestEnemy(range) { let best = null; let bd = range; for (const e of enemies(me)) { const q = entPos(e); const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < bd && Math.abs(q.y - P.y) < 6) { bd = d; best = e; } } return best; }
// o.done(Set)을 주면 한 번 맞은 적은 다시 안 맞는다 (여러 번 훑는 기술용)
function hitAround(cx, cy, cz, rad, dmg, by, o = {}) {
  let n = 0;
  for (const e of enemies(by)) { if (o.done?.has(e.id)) continue; const q = entPos(e); const dd = Math.hypot(q.x - cx, q.z - cz); if (dd - (e.rad ?? 0) < rad && Math.abs(q.y - cy) < 3.2) { o.done?.add(e.id); sendHit(e, dmg * (o.fall ? 1 - 0.45 * (dd / rad) : 1), (o.dx ?? (q.x - cx) / (dd || 1)), (o.dz ?? (q.z - cz) / (dd || 1)), by, o); n++; } }
  return n;
}
const QUAKE_STEPS = [2.4, 4.8, 7.2, 9.6]; const RAIN_TICKS = [550, 750, 950, 1150, 1350]; const FLURRY_N = 6; const FLURRY_GAP = 95;
function skill(slot = 0) {
  if (!M || M.ended || !P.alive || P.onBal || matchTime() < 0 || P.stun > 0) return null;
  const it = curW(); const W = WEAPONS[it.w]; const S = W.skills?.[slot];
  if (!S) { toast('무기를 주우면 스킬을 쓸 수 있어요', 1400); return null; }
  // 쿨타임이 거의 다 찼으면 예약해 두고, 한참 남았으면 "아직이야" 하고 알려 준다
  if (P.skCd[slot] > 0) { if (P.skCd[slot] <= SK_SOON) return false; denySkill(slot); return null; }
  if (P.glide || P.dash > 0 || P.leap || P.plunge || P.flurry > 0) return false;
  cancelUse(); P.guard = false;
  const melee = W.kind === 'melee' && S.id !== 'wave' && S.id !== 'javelin';
  const aim = aimDir(melee, S.id === 'blink' ? 10 : S.id === 'dash' || S.id === 'quake' ? 6 : 3); const d = aim.d; const hd = V3(d.x, 0, d.z).normalize();
  P.face = Math.atan2(hd.x, hd.z);
  const u = meMesh().userData; const dmg = dmgOf(it); const m0 = M; const myEnt = M.ents.get(me);
  const send = (o = {}) => ch.send({ t: 'sk', s: S.id, r: it.r, x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), f: +P.face.toFixed(2), ...o });
  const landed = (n) => { if (n) { sfx.hit(1.5); hitMark(); hitStop = 0.09; shake = Math.max(shake, 0.3); } };
  const later = (ms, fn) => setTimeout(() => { if (M === m0 && P.alive) fn(); }, ms);
  switch (S.id) {
    case 'dash': {
      P.dx = hd.x; P.dz = hd.z; P.dash = 0.26; P.dashSpd = 36; P.inv = 0.32; P.dashHit = { dmg: dmg * 1.6, done: new Set() };
      u.swing = 1; u.swingKind = 2; u.swingSpd = 3.2;
      const tx = +(P.x + hd.x * 9.4).toFixed(2); const tz = +(P.z + hd.z * 9.4).toFixed(2);
      skillFx('dash', it.r, P.x, P.y, P.z, P.face, tx, tz); send({ tx, tz }); sfx.dash(); sfx.swing(2);
      break;
    }
    case 'wave': case 'javelin': case 'lance': {
      u.swing = 1; u.swingKind = S.id === 'wave' ? 2 : 4; u.swingSpd = S.id === 'wave' ? 3.4 : 4.4;
      const s = { x: +(P.x + hd.x * 0.9).toFixed(2), y: +(P.y + 1.25).toFixed(2), z: +(P.z + hd.z * 0.9).toFixed(2), dx: +d.x.toFixed(3), dy: +clamp(d.y, -0.35, 0.35).toFixed(3), dz: +d.z.toFixed(3), w: S.id, r: it.r };
      ch.send({ t: 'shot', ...s }); spawnShot({ ...s, by: me });
      if (S.id === 'wave') { sfx.spin(); sfx.swing(3); } else if (S.id === 'javelin') { sfx.dash(); sfx.swing(3); } else { sfx.magic(); sfx.crystal(); }
      fovKick = 0.6;
      break;
    }
    case 'blink': {
      const x0 = P.x; const y0 = P.y; const z0 = P.z;
      const e = aim.e ?? nearestEnemy(12);
      const ok = (x, y, z) => !blocked(A, x, y + 1, z) && A.hAt(x, z) > -0.3;
      let tx; let tz; let ty = P.y;
      if (e) {
        const q = entPos(e); ty = q.y; const ry = e.ry ?? 0;
        tx = q.x - Math.sin(ry) * 1.7; tz = q.z - Math.cos(ry) * 1.7; // 등 뒤
        if (!ok(tx, ty, tz)) { const l = Math.hypot(q.x - P.x, q.z - P.z) || 1; tx = q.x - ((q.x - P.x) / l) * 1.7; tz = q.z - ((q.z - P.z) / l) * 1.7; }
      } else { let k = 1; for (; k <= 8; k++) if (!ok(P.x + hd.x * k, P.y, P.z + hd.z * k)) break; tx = P.x + hd.x * (k - 1); tz = P.z + hd.z * (k - 1); }
      P.x = tx; P.z = tz; P.y = Math.max(A.hAt(tx, tz), floorAt(A, tx, tz, ty + 1)); P.vy = 0; P.inv = 0.35; P.kx = P.kz = 0;
      if (e) { const q = entPos(e); P.face = Math.atan2(q.x - P.x, q.z - P.z); u.swing = 1; u.swingKind = 4; u.swingSpd = 6; setTimeout(() => { if (M !== m0 || !P.alive || !e.alive) return; const q2 = entPos(e); const l = Math.hypot(q2.x - P.x, q2.z - P.z) || 1; if (l < 4.2) { sendHit(e, dmg * 2.4, (q2.x - P.x) / l, (q2.z - P.z) / l, me, { k: 1.2, big: true, m: 1 }); swingFx(P.x, P.y, P.z, P.face, 'dagger', it.r, 3, true); landed(1); } }, 120); }
      skillFx('blink', it.r, x0, y0, z0, P.face, tx, tz); send({ x: +x0.toFixed(2), y: +y0.toFixed(2), z: +z0.toFixed(2), tx: +tx.toFixed(2), tz: +tz.toFixed(2) }); sfx.dodge();
      break;
    }
    case 'flurry': {
      // 제자리에서 앞쪽을 여섯 번 벤다. 마지막 한 번은 세게 날린다.
      P.flurry = (FLURRY_N * FLURRY_GAP) / 1000 + 0.1; P.inv = 0.2;
      skillFx('flurry', it.r, P.x, P.y, P.z, P.face, P.x, P.z, myEnt); send();
      for (let i = 0; i < FLURRY_N; i++) later(60 + i * FLURRY_GAP, () => {
        const last = i === FLURRY_N - 1; const foe = nearestEnemy(4.2); if (foe) { const q = entPos(foe); P.face = Math.atan2(q.x - P.x, q.z - P.z); }
        const fx = Math.sin(P.face); const fz = Math.cos(P.face); let n = 0;
        for (const e of enemies(me)) { const q = entPos(e); const dx = q.x - P.x; const dz = q.z - P.z; const dist = Math.hypot(dx, dz); if (dist - (e.rad ?? 0) > 3.7 || Math.abs(q.y - P.y) > 2.6 || (dist > 1 + (e.rad ?? 0) && (dx * fx + dz * fz) / dist < 0)) continue; sendHit(e, dmg * (last ? 1.4 : 0.6), fx, fz, me, { k: last ? 1.9 : 0.12, big: last }); n++; }
        if (n) { sfx.hit(last ? 1.6 : 1); hitMark(); shake = Math.max(shake, last ? 0.3 : 0.12); if (last) { hitStop = 0.1; fovKick = 1; } }
      });
      break;
    }
    case 'spin': {
      u.swing = 1; u.swingKind = 2; u.swingSpd = 2.6; P.spin = 1; P.inv = 0.15;
      skillFx('spin', it.r, P.x, P.y, P.z, P.face); send(); sfx.spin();
      setTimeout(() => { if (M === m0 && P.alive) landed(hitAround(P.x, P.y, P.z, 4.9, dmg * 1.3, me, { k: 2.2, big: true })); }, 130);
      break;
    }
    case 'quake': {
      // 망치로 땅을 내리쳐 충격파가 앞으로 쭉 뻗는다
      u.swing = 1; u.swingKind = 3; u.swingSpd = 2.6; sfx.swing(3);
      const x0 = P.x; const y0 = P.y; const z0 = P.z; const f0 = P.face; const done = new Set();
      later(200, () => { skillFx('quake', it.r, x0, y0, z0, f0); send({ x: +x0.toFixed(2), y: +y0.toFixed(2), z: +z0.toFixed(2), f: +f0.toFixed(2) }); });
      QUAKE_STEPS.forEach((r, i) => later(200 + i * 80, () => landed(hitAround(x0 + hd.x * r, A.hAt(x0 + hd.x * r, z0 + hd.z * r), z0 + hd.z * r, 2.5, dmg * 1.25, me, { k: 1.7, big: true, hv: 1, done, dx: hd.x, dz: hd.z }))));
      break;
    }
    case 'leap': {
      P.vy = 14.5; P.ground = false; P.coyote = 0; P.leap = { dmg: dmg * 1.9, r: it.r, vx: hd.x * 9, vz: hd.z * 9 }; P.inv = 0.2;
      u.swing = 1; u.swingKind = 3; u.swingSpd = 1.15; sfx.jump(); sfx.swing(3);
      break;
    }
    case 'volley': {
      u.swing = 1; u.swingKind = 4; u.swingSpd = 5;
      for (const a of [-0.13, 0, 0.13]) { const c = Math.cos(a); const s = Math.sin(a); fireShot(it, V3(d.x * c + d.z * s, d.y, d.z * c - d.x * s), 0.9); }
      break;
    }
    case 'rain': case 'meteor': {
      let tx = P.x + hd.x * 14; let tz = P.z + hd.z * 14;
      if (aim.e && aim.dist < 34) { const q = entPos(aim.e); tx = q.x; tz = q.z; }
      tx = +tx.toFixed(2); tz = +tz.toFixed(2); const gy = A.hAt(tx, tz);
      u.swing = 1; u.swingKind = S.id === 'rain' ? 4 : 3; u.swingSpd = S.id === 'rain' ? 4 : 2.4;
      skillFx(S.id, it.r, P.x, P.y, P.z, P.face, tx, tz); send({ tx, tz });
      if (S.id === 'meteor') { sfx.magic(); setTimeout(() => { if (M === m0) landed(hitAround(tx, gy, tz, 5.2, dmg * 1.9, me, { k: 1.6, fall: true, big: true, hv: 1 })); }, 950); }
      else { sfx.swing(3); sfx.jump(); for (const ms of RAIN_TICKS) setTimeout(() => { if (M === m0 && hitAround(tx, gy, tz, 4.6, dmg * 0.62, me, { k: 0.25 })) { sfx.hit(1); hitMark(); } }, ms); }
      break;
    }
    case 'flare': {
      u.swing = 1; u.swingKind = 3; u.swingSpd = 3.4; P.inv = 0.15;
      skillFx('flare', it.r, P.x, P.y, P.z, P.face); send();
      landed(hitAround(P.x, P.y, P.z, 4.8, dmg * 1.1, me, { k: 2.6, big: true }));
      break;
    }
    case 'nova': {
      u.swing = 1; u.swingKind = 3; u.swingSpd = 3;
      skillFx('nova', it.r, P.x, P.y, P.z, P.face); send();
      landed(hitAround(P.x, P.y, P.z, 6.2, dmg * 1.3, me, { k: 1.2, c: 2.8 }));
      break;
    }
  }
  const scd = S.cd * (1 - 0.2 * perk('haste'));
  P.skCd[slot] = scd; P.skMax[slot] = scd; P.cd = Math.max(P.cd, S.id === 'flurry' ? P.flurry : 0.3);
  return true;
}
const SK_SOON = 0.55; // 쿨타임이 이만큼 이하로 남았을 때 누르면 끝나자마자 나간다
const denyT = [null, null];
function denySkill(slot) {
  const b = $(`skBtn${slot}`); b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny');
  clearTimeout(denyT[slot]); denyT[slot] = setTimeout(() => b.classList.remove('deny'), 320); sfx.chargeTick(0);
}
// 스킬 모습 (나, 다른 사람, 봇 모두 같은 그림). who: 쓴 사람(남일 때만 소리를 여기서 낸다)
const rainGeo = new THREE.CylinderGeometry(0.06, 0.02, 2.4, 5); const rainMats = new Map();
function skillFx(id, r, x, y, z, f, tx = x, tz = z, who = null) {
  if (!M) return;
  const col = RARITY[r]?.color ?? '#ffffff'; const near = Math.hypot(x - camera.position.x, z - camera.position.z); const m0 = M;
  const other = who && !who.me; const fx = Math.sin(f); const fz = Math.cos(f);
  switch (id) {
    case 'dash': streakFx(x, y + 1.1, z, tx, y + 1.1, tz, col, 1.6, 0.34); streakFx(x, y + 1.15, z, tx, y + 1.15, tz, '#ffffff', 0.4, 0.24); burst(V3(tx, y + 1, tz), col, 10, 5); if (other && near < 40) sfx.dash(); break;
    case 'blink': for (const [px, pz] of [[x, z], [tx, tz]]) { burst(V3(px, y + 1, pz), '#5a3a8a', 14, 4); burst(V3(px, y + 1, pz), '#c9a8ff', 6, 6); ringFx(V3(px, A.hAt(px, pz) + 0.15, pz), '#c9a8ff', 1.8); } if (other && near < 40) sfx.dodge(); break;
    case 'flurry': {
      for (let i = 0; i < FLURRY_N; i++) setTimeout(() => {
        if (M !== m0 || (who && !who.alive)) return;
        const q = who ? entPos(who) : { x, y, z }; const ry = who ? who.ry : f; const last = i === FLURRY_N - 1;
        if (who) { const ud = who.mesh.userData; ud.swing = 1; ud.swingKind = last ? 3 : (i % 2) + 1; ud.swingSpd = last ? 5 : 9; }
        swingFx(q.x, q.y + (last ? 0 : (i % 3) * 0.18 - 0.18), q.z, ry + (last ? 0 : (i % 2 ? 0.35 : -0.35)), 'dagger', r, (i % 2) + 1, last);
        if (Math.hypot(q.x - camera.position.x, q.z - camera.position.z) < 40) { sfx.swing((i % 3) + 1); if (last) sfx.spin(); }
      }, 60 + i * FLURRY_GAP);
      break;
    }
    case 'spin': {
      const o = new THREE.Mesh(arcGeoOf(3.9, 4.9, 0, Math.PI * 1.5), arcMat(col)); o.material.opacity = 0.7; o.rotation.order = 'YXZ'; o.rotation.set(-Math.PI / 2, f, 0); o.position.set(x, y + 1.15, z);
      world.add(o); M.fx.push({ o, v: null, life: 0.36, max: 0.36, kind: 'a', ax: 'y', spin: 16, yaw: f });
      ringFx(V3(x, y + 0.15, z), col, 4.9); if (other) { who.mesh.userData.spinT = 1; if (near < 40) sfx.spin(); }
      break;
    }
    case 'quake': {
      const ex = x + fx * 10.6; const ez = z + fz * 10.6;
      streakFx(x + fx, y + 0.2, z + fz, ex, A.hAt(ex, ez) + 0.2, ez, col, 1.1, 0.5); streakFx(x + fx, y + 0.24, z + fz, ex, A.hAt(ex, ez) + 0.24, ez, '#ffffff', 0.3, 0.36);
      QUAKE_STEPS.forEach((d, i) => setTimeout(() => {
        if (M !== m0) return; const px = x + fx * d; const pz = z + fz * d; const c = V3(px, A.hAt(px, pz) + 0.14, pz);
        ringFx(c, i % 2 ? '#ffffff' : col, 2.5); burst(c, '#c9b089', 12, 7); burst(c, col, 5, 9);
      }, i * 80));
      if (near < 50) { sfx.heavy(); shake = Math.max(shake, 0.45 * (1 - near / 50)); }
      break;
    }
    case 'plunge': { const c = V3(x, y + 0.12, z); ringFx(c, col, 3.3); ringFx(c, '#ffffff', 1.9); burst(c, '#c9b089', 14, 6); if (near < 40) { sfx.heavy(); shake = Math.max(shake, 0.32 * (1 - near / 40)); } break; }
    case 'leap': { const c = V3(x, y + 0.12, z); ringFx(c, col, 5.4); ringFx(c, '#ffffff', 3.2); burst(c, '#c9b089', 22, 8); burst(c, col, 12, 10); flashFx(V3(x, y + 0.8, z), col, 3); if (near < 50) { sfx.heavy(); shake = Math.max(shake, 0.5 * (1 - near / 50)); } break; }
    case 'rain': {
      const gy = A.hAt(tx, tz); const ac = ARROW_C[r] ?? ARROW_C[0]; telegraph(tx, gy, tz, 4.6, 1.4);
      if (!rainMats.has(ac)) rainMats.set(ac, new THREE.MeshBasicMaterial({ color: ac, transparent: true, opacity: 0.9, fog: false }));
      if (other && near < 40) { sfx.swing(3); sfx.jump(); }
      for (const ms of RAIN_TICKS) setTimeout(() => {
        if (M !== m0) return;
        for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283; const rr = Math.sqrt(Math.random()) * 4.4; const px = tx + Math.cos(a) * rr; const pz = tz + Math.sin(a) * rr; const to = V3(px, A.hAt(px, pz) + 0.5, pz); const from = V3(px - 2.2, to.y + 17, pz - 1.2); const o = new THREE.Mesh(rainGeo, rainMats.get(ac)); o.position.copy(from); o.quaternion.setFromUnitVectors(V3(0, 1, 0), to.clone().sub(from).normalize()); const life = 0.2 + Math.random() * 0.12; world.add(o); M.fx.push({ o, v: null, life, max: life, kind: 'm', keep: true, from, to, color: ac, tr: 1e9, end: () => burst(to, i % 3 ? '#c9b089' : ac, 2, 3) }); }
        if (Math.hypot(tx - camera.position.x, tz - camera.position.z) < 40) sfx.land();
      }, ms - 200);
      break;
    }
    case 'flare': { const c = V3(x, y + 0.15, z); const fc = FIRE_C[r] ?? FIRE_C[0]; ringFx(c, fc, 4.8); ringFx(c, '#fff3c0', 2.6); burst(V3(x, y + 1, z), fc, 28, 11); burst(V3(x, y + 0.6, z), '#fff3c0', 10, 6); flashFx(V3(x, y + 1, z), fc, 4.2); if (near < 45) { sfx.heavy(); sfx.crystal(); shake = Math.max(shake, 0.35 * (1 - near / 45)); } break; }
    case 'meteor': { const gy = A.hAt(tx, tz); telegraph(tx, gy, tz, 5.2, 0.95); if (other && near < 40) sfx.magic(); setTimeout(() => { if (M === m0) meteorFall(tx, gy, tz, FIRE_C[r] ?? FIRE_C[0], 5.2, 0.25); }, 700); break; }
    case 'nova': { const c = V3(x, y + 0.15, z); ringFx(c, '#9fe8ff', 6.2); ringFx(c, '#ffffff', 3.5); burst(V3(x, y + 1, z), '#bdf2ff', 26, 9); flashFx(V3(x, y + 1, z), '#9fe8ff', 4); if (near < 40) sfx.crystal(); break; }
  }
}
// 곧 터질 자리를 바닥에 붉게 알려 준다
function telegraph(x, y, z, R, life) {
  if (!M) return;
  const g = new THREE.Group(); g.position.set(x, y + 0.14, z); g.rotation.x = -Math.PI / 2;
  const mk = (geo, op) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  const ring = mk(new THREE.RingGeometry(R - 0.3, R, 40), 0.9); const fill = mk(new THREE.CircleGeometry(R, 32), 0.28); g.add(ring, fill);
  world.add(g); M.fx.push({ o: g, v: null, life, max: life, kind: 'g', fill });
}
function meteorFall(x, y, z, color, R, time, big = false) {
  if (!M) return;
  const o = new THREE.Group(); const s = big ? 2.6 : 1.5;
  const core = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: '#fff3c0', fog: false })); core.scale.setScalar(s * 1.6); o.add(core);
  const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.setScalar(s * 1.6); o.add(halo);
  const from = V3(x + (big ? 60 : 8), y + (big ? 150 : 30), z + (big ? 40 : 6)); o.position.copy(from);
  world.add(o); M.fx.push({ o, v: null, life: time, max: time, kind: 'm', from, to: V3(x, y + 0.4, z), color, tr: 0, end: () => explodeFx(V3(x, y + 0.6, z), color, R, big) });
}
function explodeFx(p, color, R, big = false) {
  if (!M) return;
  burst(p.clone(), color, big ? 40 : 22, big ? 14 : 9); burst(p.clone(), '#fff3c0', 8, 4);
  ringFx(V3(p.x, Math.max(A.hAt(p.x, p.z) + 0.15, p.y - 1), p.z), color, R); if (big) ringFx(V3(p.x, A.hAt(p.x, p.z) + 0.15, p.z), '#ffffff', R * 1.6);
  const o = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.copy(p); world.add(o); M.fx.push({ o, v: null, life: 0.3, max: 0.3, kind: 's', r: R * 1.7 });
  const near = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); const far = big ? 140 : 45;
  if (near < far) { sfx.heavy(); shake = Math.max(shake, (big ? 0.7 : 0.35) * (1 - near / far)); }
}
// 폭탄 던지기 (포물선으로 날아가 닿는 곳에서 터진다)
function throwBomb() {
  if (!M || M.ended || !P.alive || P.onBal || P.uses.bomb <= 0 || matchTime() < 0 || P.stun > 0) return null;
  if (P.glide || P.cd > 0.2 || P.dash > 0) return false;
  P.guard = false;
  P.uses.bomb--; cancelUse(); P.cd = Math.max(P.cd, 0.5); renderSlots();
  const aim = aimDir(false); const hd = V3(aim.d.x, 0, aim.d.z).normalize();
  let dist = 13; let dy;
  if (aim.e && aim.dist < 32) { const q = entPos(aim.e); dist = clamp(Math.hypot(q.x - P.x, q.z - P.z), 3, 30); dy = q.y - P.y - 1.2; } else dy = A.hAt(P.x + hd.x * dist, P.z + hd.z * dist) - P.y - 1.4;
  const T = clamp(dist / 19, 0.45, 1.3); const g = 24;
  const s = { w: 'bomb', r: 0, x: +(P.x + hd.x * 0.6).toFixed(2), y: +(P.y + 1.6).toFixed(2), z: +(P.z + hd.z * 0.6).toFixed(2), vx: +((hd.x * dist) / T).toFixed(2), vy: +clamp(dy / T + 0.5 * g * T, 2, 24).toFixed(2), vz: +((hd.z * dist) / T).toFixed(2) };
  P.face = Math.atan2(hd.x, hd.z); const u = meMesh().userData; u.swing = 1; u.swingKind = 1; u.swingSpd = 4.2;
  ch.send({ t: 'shot', ...s }); spawnShot({ ...s, by: me }); sfx.swing(2);
  return true;
}

// 화살, 불덩이, 얼음 조각, 폭탄
const arrowGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6); const arrowHeadGeo = new THREE.ConeGeometry(0.08, 0.24, 6);
const trailGeo = new THREE.ConeGeometry(0.07, 2.6, 6, 1, true); const ballGeo = new THREE.SphereGeometry(0.3, 14, 10); const haloGeo = new THREE.SphereGeometry(0.55, 12, 8); const iceGeo = new THREE.OctahedronGeometry(0.22, 0);
const ARROW_C = ['#fff6d0', '#b6f0a8', '#8fd0ff', '#d6b0ff', '#ffd23f']; const FIRE_C = ['#ff8a2a', '#ff7a2a', '#ff5a1a', '#ff4a6a', '#ffd23f'];
function spawnShot(s) {
  const spec = shotSpec(s.w); if (!spec || !M) return;
  const r = clamp(Number(s.r) || 0, 0, MAX_R);
  const mesh = new THREE.Group(); mesh.position.set(Number(s.x) || 0, Number(s.y) || 0, Number(s.z) || 0);
  let v; let g = 0; let own = null;
  if (s.w === 'orb') { // 도깨비불이 쏘는 느린 불덩이
    const d = V3(Number(s.dx) || 0, clamp(Number(s.dy) || 0, -0.7, 0.7), Number(s.dz) || 0).normalize(); v = d.multiplyScalar(spec.speed);
    const core = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: '#f4e8ff' })); core.scale.setScalar(1.2); mesh.add(core);
    const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: '#b06aff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(1.3); mesh.add(halo);
  } else if (spec.kind === 'lob') {
    v = V3(Number(s.vx) || 0, Number(s.vy) || 0, Number(s.vz) || 0); if (v.length() > 36) v.setLength(36); g = 24;
    const b = bombModel(); b.scale.setScalar(1.3); b.position.y = -0.3; mesh.add(b);
  } else {
    const d = V3(Number(s.dx) || 0, clamp(Number(s.dy) || 0, -0.7, 0.7), Number(s.dz) || 0).normalize(); v = d.clone().multiplyScalar(spec.speed);
    if (s.w === 'wave') { // 초승달 검기: 바닥과 나란히 누운 초승달이 날아간다
      const col = RARITY[r].color; mesh.rotation.y = Math.atan2(d.x, d.z);
      mesh.scale.setScalar(1.25); for (const [c, r0, r1, op] of [[col, 1.1, 2.15, 1], [col, 1.1, 2.15, 1], ['#ffffff', 1.75, 2.05, 1]]) { const a = new THREE.Mesh(arcGeoOf(r0, r1, -1.05, 2.1), arcMat(c)); a.material.opacity = op; a.rotation.order = 'YXZ'; a.rotation.set(-Math.PI / 2, -Math.PI / 2, 0); a.position.z = -1.5; mesh.add(a); }
    } else if (s.w === 'javelin') {
      own = weaponModel('spear', r); own.scale.setScalar(1.7); own.position.y = -0.9; mesh.add(own);
      const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ color: '#fff2a0', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); trail.position.y = -2.2; trail.rotation.x = Math.PI; trail.scale.set(2.4, 1.5, 2.4); mesh.add(trail);
      const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: '#ffe24a', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.y = 1.2; mesh.add(halo);
      mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), d);
    } else if (s.w === 'lance') {
      const ice = new THREE.Mesh(iceGeo, new THREE.MeshBasicMaterial({ color: '#e8fbff' })); ice.scale.set(1.5, 6.5, 1.5); mesh.add(ice);
      const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: '#59d0ff', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(1.1, 2.6, 1.1); mesh.add(halo);
      mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), d);
    } else if (s.w === 'bow') {
      mesh.add(new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: '#8b5a2b' })));
      const head = new THREE.Mesh(arrowHeadGeo, new THREE.MeshBasicMaterial({ color: ARROW_C[r] })); head.position.y = 0.6; mesh.add(head);
      const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ color: ARROW_C[r], transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); trail.position.y = -1.7; trail.rotation.x = Math.PI; mesh.add(trail);
      mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), d);
    } else if (s.w === 'frost') {
      const ice = new THREE.Mesh(iceGeo, new THREE.MeshBasicMaterial({ color: '#e8fbff' })); ice.scale.y = 2; mesh.add(ice);
      mesh.add(new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: '#59d0ff', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })));
      mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), d);
    } else {
      mesh.add(new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: '#fff3c0' })));
      mesh.add(new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: FIRE_C[r], transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })));
      if (!isTouch) mesh.add(new THREE.PointLight(FIRE_C[r], 4, 10));
    }
  }
  if (s.w === 'javelin' || s.w === 'lance') { const p0 = mesh.position; const n = v.clone().normalize(); const c = s.w === 'lance' ? '#9fe8ff' : '#ffe24a'; streakFx(p0.x, p0.y, p0.z, p0.x + n.x * 15, p0.y + n.y * 15, p0.z + n.z * 15, c, 0.55, 0.32); streakFx(p0.x, p0.y + 0.03, p0.z, p0.x + n.x * 15, p0.y + n.y * 15 + 0.03, p0.z + n.z * 15, '#ffffff', 0.16, 0.24); }
  world.add(mesh);
  M.shots.push({ mesh, v, g, w: s.w, r, by: s.by, fake: Boolean(s.fake), life: spec.life ?? (s.w === 'bow' ? 1.5 : s.w === 'bomb' ? 4 : 2.2), tr: 0, dm: clamp(Number(s.dm) || 1, 0.1, 2), own, done: spec.pierce ? new Set() : null });
}
function updateShots(dt) {
  for (let i = M.shots.length - 1; i >= 0; i--) {
    const s = M.shots[i]; const p = s.mesh.position; const spec = shotSpec(s.w); const bomb = s.w === 'bomb';
    const bot = String(s.by).startsWith('bot'); const byMob = isMobId(s.by);
    const mine = !s.fake && (s.by === me || (amHost() && (bot || byMob)));
    const dmg = (spec.dmg ?? (bomb ? BOMB.dmg : spec.base ? dmgOf({ w: spec.base, r: s.r }) * spec.mul : dmgOf({ w: s.w, r: s.r }))) * (bot ? M.bots.find((x) => x.e.id === s.by)?.mul ?? 0.6 : 1) * s.dm;
    const rad = spec.rad ?? 0.85;
    s.life -= dt;
    let hit = null; let wall = false;
    const steps = 4; const h = dt / steps;
    for (let k = 0; k < steps && !hit && !wall; k++) {
      if (s.g) s.v.y -= s.g * h;
      p.addScaledVector(s.v, h);
      // 완만한 언덕은 타고 넘고, 가파른 벽·건물에는 막힌다 (폭탄은 닿으면 터진다)
      const gy = A.hAt(p.x, p.z) + (s.g ? 0.25 : 0.55); const len = s.v.length() * h;
      if (p.y < gy) { if (!s.g && gy - p.y < len * 1.6 + 0.05) p.y = gy; else { if (s.g) p.y = gy; wall = true; break; } }
      if (blocked(A, p.x, p.y, p.z)) { wall = true; break; }
      for (const e of enemies(s.by)) {
        if (s.done?.has(e.id)) continue;
        const q = entPos(e); const er = e.rad ?? 0;
        if (Math.hypot(q.x - p.x, q.z - p.z) < rad + er && p.y > q.y - 0.3 && p.y < q.y + 2.2 + er * 2.4) {
          if (!s.done) { hit = e; break; }
          // 뚫고 지나가는 탄: 한 사람을 한 번씩만 맞히고 계속 날아간다
          s.done.add(e.id);
          if (mine) { const hv = Math.hypot(s.v.x, s.v.z) || 1; sendHit(e, dmg, s.v.x / hv, s.v.z / hv, s.by, { c: spec.chill ?? 0, k: spec.k ?? 1, big: true }); if (s.by === me) { sfx.hit(1.4); hitMark(); hitStop = 0.06; shake = Math.max(shake, 0.22); } }
          else burst(V3(q.x, q.y + 1.2, q.z), '#ffffff', 6, 4);
        }
      }
    }
    if (s.g) s.mesh.rotation.x += dt * 9;
    else if (s.w === 'staff') { s.tr -= dt; if (s.tr <= 0) { s.tr = 0.03; burst(p.clone(), FIRE_C[s.r], 1, 1.2); } s.mesh.children[1].scale.setScalar(1 + Math.sin(s.life * 30) * 0.15); }
    else if (s.w === 'orb') { s.tr -= dt; if (s.tr <= 0) { s.tr = 0.05; burst(p.clone(), '#c9a8ff', 1, 0.8); } }
    else if (s.w === 'frost' || s.w === 'lance') { s.tr -= dt; if (s.tr <= 0) { s.tr = s.w === 'lance' ? 0.025 : 0.05; burst(p.clone(), '#bdf2ff', 1, s.w === 'lance' ? 1.6 : 0.8); } }
    else if (s.w === 'javelin') { s.tr -= dt; if (s.tr <= 0) { s.tr = 0.03; burst(p.clone(), '#ffe24a', 1, 1.6); } }
    else if (s.w === 'wave') { const k = clamp(s.life / 0.25, 0, 1); for (const c of s.mesh.children) c.material.opacity = 0.95 * k; s.mesh.scale.setScalar(1.25 + (1 - clamp(s.life / spec.life, 0, 1)) * 0.3); s.tr -= dt; if (s.tr <= 0) { s.tr = 0.03; burst(V3(p.x + (Math.random() - 0.5) * 2.4, p.y, p.z + (Math.random() - 0.5) * 2.4), RARITY[s.r].color, 1, 1.5); } }
    if (hit || wall || s.life <= 0) {
      if (mine && !s.done) {
        const hv = Math.hypot(s.v.x, s.v.z) || 1; let n = 0;
        if (hit) { sendHit(hit, dmg, s.v.x / hv, s.v.z / hv, s.by, { c: spec.chill ?? 0, k: bomb ? 1.8 : 1, hv: bomb ? 1 : 0 }); n++; }
        if (spec.splash) for (const e of enemies(s.by)) { if (e === hit) continue; const q = entPos(e); const dd = Math.hypot(q.x - p.x, q.y + 1 - p.y, q.z - p.z); if (dd - (e.rad ?? 0) < spec.splash) { sendHit(e, dmg * (bomb ? 0.75 : 0.6), (q.x - p.x) / (dd || 1), (q.z - p.z) / (dd || 1), s.by, { k: bomb ? 1.8 : 1, hv: bomb ? 1 : 0 }); n++; } }
        if (n && s.by === me) { sfx.hit(1.1); hitMark(); }
      }
      const near = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
      if (s.done) { if (wall) { burst(p.clone(), s.w === 'lance' ? '#bdf2ff' : s.w === 'javelin' ? '#ffe24a' : RARITY[s.r].color, 10, 6); if (near < 30) sfx.land(); } }
      else if (spec.splash) explodeFx(p.clone(), bomb ? '#ff9a4a' : FIRE_C[s.r], spec.splash);
      else if (s.w === 'frost') { burst(p.clone(), '#bdf2ff', hit ? 10 : 5, 4); if (hit) ringFx(V3(p.x, p.y - 0.8, p.z), '#9fe8ff', 1.4); }
      else if (s.w === 'orb') { burst(p.clone(), '#c9a8ff', hit ? 12 : 6, 4); flashFx(p.clone(), '#b06aff', 1.4); if (near < 25) sfx.land(); }
      else { burst(p.clone(), hit ? '#ffffff' : '#c9b089', hit ? 8 : 4, 4); if (!hit && near < 25) sfx.land(); }
      world.remove(s.mesh); if (bomb) s.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); s.own?.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); if (s.w === 'wave') for (const c of s.mesh.children) c.material.dispose();
      M.shots.splice(i, 1);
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
  P.slots = [null, null, null]; P.uses = newUses(); P.offer = null; P.pend = 0; P.guard = false; renderOffer(); $('stance').classList.add('hidden');
  ch.send({ t: 'dead', id: me, by });
  killEnt(M.ents.get(me), by);
  stats.games++; saveStats();
  const kn = nameOf(by);
  const d = $('downed'); d.innerHTML = ''; d.append(el('b', '', '쓰러졌어요'), el('span', '', `${kn ? `${kn}에게 · ` : ''}${M.place}등`)); d.classList.remove('hidden', 'show'); void d.offsetWidth; d.classList.add('show');
  setTimeout(() => { d.classList.add('hidden'); if (M && !M.ended) startSpectate(); }, 2400);
}
function killEnt(e, by, left = false) {
  if (!e || !e.alive) return;
  e.alive = false;
  const q = entPos(e);
  elimFx(q.x, q.y, q.z);
  e.mesh.visible = false;
  const killer = by ? M.ents.get(by) ?? M.mobs.get(by) : null;
  addFeed(left ? { text: `🚪 ${e.name} 나감` } : killer ? { a: killer.name, icon: killer.mob ? killer.spec.icon || '👾' : WEAPONS[killer.w]?.icon ?? '⚔️', b: e.name, mine: by === me, me: e.id === me } : { icon: '🌀', b: e.name, me: e.id === me });
  M.burns.delete(e.id);
  if (by === me && e.id !== me) {
    P.kills++; stats.kills++; saveStats();
    const now = performance.now(); P.streak = now - (P.lastKill ?? -1e9) < 12000 ? (P.streak ?? 1) + 1 : 1; P.lastKill = now;
    killPop(e.name, P.kills, P.streak); sfx.crystal(); sfx.coin(); setTimeout(() => sfx.chargeFull(), 120);
    M.slow = 0.18; shake = Math.max(shake, 0.3);
    gainXp(XP.kill + XP.killPerLv * ((e.lv ?? 1) - 1), q);
    if (perk('bounty')) { P.hp = Math.min(P.maxHp, P.hp + 30); P.sh = Math.min(100, P.sh + 30); renderBars(); }
  }
  if (amHost() && by && !left) { const kb = M.bots.find((x) => x.e.id === by); if (kb) botXp(kb, XP.kill + XP.killPerLv * ((e.lv ?? 1) - 1)); }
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
  for (const [ic, label, val] of [['⚔️', '처치', P.kills], ['⭐', '레벨', P.lv], ['💥', '준 피해', Math.round(P.dmg)], ['👥', '참가', `${total}명`], ['⏱️', '경기 시간', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`]]) { const c = el('div', 'chip'); c.append(el('span', '', ic), el('b', '', String(val)), el('small', '', label)); chips.append(c); }
  const pk = $('resPerks'); pk.textContent = ''; for (const p of PERKS) { const n = perk(p.id); if (!n) continue; const c = el('span', 'perk-chip', p.icon); c.title = p.name; c.style.setProperty('--pc', CAT_COLOR[p.cat]); if (n > 1) c.append(el('b', '', String(n))); pk.append(c); }
  P.offer = null; renderOffer(); $('stance').classList.add('hidden'); $('bossBar').classList.add('hidden');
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
function newBrain(e) { return { jumpAt: 3 + Math.random() * (BAL_T - 6), goal: null, cd: 1, slot: null, uses: 0, think: 0, tx: 0, tz: 0, vy: 0, hp: 100, sh: 0, aimJit: 0, kx: 0, kz: 0, strafe: Math.random() < 0.5 ? 1 : -1, skCd: [4 + Math.random() * 5, 9 + Math.random() * 8], dodgeCd: 0, chillT: 0, max: 100, xp: 0, guardT: 0, stun: 0, mul: 0.6, xpT: 0 }; }
// 봇도 판 안에서 큰다: 레벨마다 조금 더 세고 튼튼해진다
function botXp(b, n) {
  if (!b.e.alive || !(n > 0)) return; b.xp += n; let up = false;
  while (b.e.lv < MAX_LV && b.xp >= LV_XP[b.e.lv]) { b.e.lv++; b.max += 12; b.hp = Math.min(b.max, b.hp + 22); up = true; }
  if (up) { b.e.max = b.max; b.e.hp = b.hp; setLevelTag(b.e); ch.send({ t: 'ev', k: 'lv', x: +b.e.x.toFixed(1), y: +b.e.y.toFixed(1), z: +b.e.z.toFixed(1) }); evFx('lv', b.e.x, b.e.y, b.e.z); }
}
function botStun(b, sec) { if (!b?.e.alive) return; b.stun = Math.max(b.stun, sec); b.guardT = 0; b.cd = Math.max(b.cd, sec); const e = b.e; ch.send({ t: 'ev', k: 'brk', x: +e.x.toFixed(1), y: +e.y.toFixed(1), z: +e.z.toFixed(1) }); evFx('brk', e.x, e.y, e.z); }
function botGive(b, it) {
  if (it.k === 'w') { if (!b.slot || dmgOf(it) > dmgOf(b.slot)) { b.slot = it; b.e.w = it.w; b.e.wr = it.r; setWeaponLook(b.e.mesh, it.w, it.r); } }
  else if (it.u === 'shield') { b.sh = Math.min(100, b.sh + 50 * it.n); b.e.sh = b.sh; }
  else if (it.u !== 'bomb') b.uses += it.n;
}
function botHit(b, dmg, kx, kz, by, chill = 0, o = {}) {
  if (!b.e.alive || b.e.onBal || !(dmg > 0)) return;
  dmg = Math.min(dmg, 90);
  // 봇의 막기: 앞에서 온 공격을 줄이고, 어려운 봇은 가끔 쳐낸다. 묵직한 공격에는 깨진다.
  if (b.guardT > 0 && (kx || kz) && !o.raw && (-kx * Math.sin(b.e.tr) - kz * Math.cos(b.e.tr)) / Math.hypot(kx, kz) > 0.1) {
    const ex = b.e.x + Math.sin(b.e.tr) * 0.7; const ez = b.e.z + Math.cos(b.e.tr) * 0.7; const ev = (k) => { ch.send({ t: 'ev', k, x: +ex.toFixed(1), y: +b.e.y.toFixed(1), z: +ez.toFixed(1) }); evFx(k, ex, b.e.y, ez); };
    if (o.hv) { botStun(b, 0.9); dmg *= 0.6; }
    else if (Math.random() < diffOf().parry) { ev('pry'); b.guardT = 0; b.cd = Math.min(b.cd, 0.25); tellParry(by); return; }
    else { ev('blk'); dmg *= 0.3; kx *= 0.3; kz *= 0.3; chill = 0; }
  }
  const s = Math.min(b.sh, dmg); b.sh -= s; b.hp -= dmg - s; b.kx += kx * 7; b.kz += kz * 7;
  if (chill > 0) b.chillT = Math.max(b.chillT, chill);
  b.e.hp = b.hp; b.e.sh = b.sh; b.hurtBy = by; b.e.hurtT = 3;
  // 맞으면 가끔 옆으로 휙 피한다
  if (b.hp > 0 && b.dodgeCd <= 0 && !(b.stun > 0) && (kx || kz) && Math.random() < diffOf().dodge) { const l = Math.hypot(kx, kz) || 1; const side = Math.random() < 0.5 ? 1 : -1; b.kx += (-kz / l) * 20 * side; b.kz += (kx / l) * 20 * side; b.dodgeCd = 2.2; b.strafe = side; }
  if (b.hp <= 0) {
    const list = [b.slot, b.uses ? { k: 'u', u: 'bandage', n: Math.min(8, b.uses) } : null].filter(Boolean);
    const drops = list.map((it, i) => ({ id: `${b.e.id}:${M.dropN++}`, x: b.e.x + (i ? 1.2 : -1.2), y: b.e.y + 1, z: b.e.z, item: it }));
    if (drops.length) { ch.send({ t: 'drop', list: drops }); for (const d of drops) addDrop(d); }
    ch.send({ t: 'dead', id: b.e.id, by }); killEnt(b.e, by);
  }
}
// 봇의 스킬: 모습은 사람과 같고, 맞았는지는 방장이 정한다
const BOT_SK_RANGE = { dash: 7.5, wave: 15, blink: 11, flurry: 3.4, spin: 4.4, javelin: 24, quake: 8.5, leap: 8, volley: 24, rain: 24, flare: 4.4, meteor: 24, lance: 20, nova: 5.6 };
function botSkill(b, foe, slot) {
  const e = b.e; const it = b.slot; const S = WEAPONS[it.w].skills?.[slot]; if (!S) return;
  const q = entPos(foe); const dx = q.x - e.x; const dz = q.z - e.z; const d = Math.hypot(dx, dz) || 1; const nx = dx / d; const nz = dz / d;
  const dmg = dmgOf(it) * b.mul; const m0 = M;
  const show = (o = {}) => { const m = { t: 'sk', id: e.id, s: S.id, r: it.r, x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2), f: +e.tr.toFixed(2), ...o }; ch.send(m); skillFx(S.id, it.r, m.x, m.y, m.z, m.f, m.tx, m.tz, e); };
  const later = (ms, fn) => setTimeout(() => { if (M === m0 && e.alive) fn(); }, ms);
  const swing = (k, spd) => { e.mesh.userData.swing = 1; e.mesh.userData.swingKind = k; e.mesh.userData.swingSpd = spd; ch.send({ t: 'swing', k, id: e.id, w: 'fist', r: 0 }); };
  switch (S.id) {
    case 'dash': show({ tx: +(e.x + nx * 9).toFixed(2), tz: +(e.z + nz * 9).toFixed(2) }); b.kx += nx * 46; b.kz += nz * 46; later(170, () => hitAround(e.x, e.y, e.z, 3.2, dmg * 1.6, e.id, { k: 1.4, big: true })); break;
    case 'wave': case 'javelin': case 'lance': { swing(S.id === 'wave' ? 2 : 4, 4); const s = { x: +(e.x + nx).toFixed(2), y: +(e.y + 1.25).toFixed(2), z: +(e.z + nz).toFixed(2), dx: +nx.toFixed(3), dy: +clamp((q.y - e.y) / d, -0.35, 0.35).toFixed(3), dz: +nz.toFixed(3), w: S.id, r: it.r }; spawnShot({ ...s, by: e.id }); ch.send({ t: 'shot', ...s, by: e.id }); break; }
    case 'blink': { const tx = +(q.x - nx * 1.7).toFixed(2); const tz = +(q.z - nz * 1.7).toFixed(2); show({ tx, tz }); e.x = tx; e.z = tz; e.y = Math.max(A.hAt(tx, tz), floorAt(A, tx, tz, q.y + 1)); later(260, () => hitAround(e.x, e.y, e.z, 3, dmg * 2.2, e.id, { k: 1.2, big: true })); break; }
    case 'flurry': show(); for (let i = 0; i < FLURRY_N; i++) later(60 + i * FLURRY_GAP, () => { const last = i === FLURRY_N - 1; hitAround(e.x, e.y, e.z, 3.2, dmg * (last ? 1.4 : 0.6), e.id, { k: last ? 1.9 : 0.12, big: last }); }); break;
    case 'spin': show(); later(200, () => hitAround(e.x, e.y, e.z, 4.9, dmg * 1.3, e.id, { k: 2.2, big: true })); break;
    case 'quake': { swing(3, 2.6); const x0 = e.x; const z0 = e.z; const done = new Set(); later(200, () => show()); QUAKE_STEPS.forEach((r, i) => later(200 + i * 80, () => hitAround(x0 + nx * r, A.hAt(x0 + nx * r, z0 + nz * r), z0 + nz * r, 2.5, dmg * 1.25, e.id, { k: 1.7, big: true, hv: 1, done, dx: nx, dz: nz }))); break; }
    case 'leap': b.vy = 13; b.kx += nx * Math.min(d, 8) * 6; b.kz += nz * Math.min(d, 8) * 6; swing(3, 1.2); later(860, () => { show(); hitAround(e.x, e.y, e.z, 5.4, dmg * 1.9, e.id, { k: 1.9, big: true, hv: 1 }); }); break;
    case 'volley': for (const a of [-0.14, 0, 0.14]) { const ax = Math.sin(e.tr + a); const az = Math.cos(e.tr + a); const s = { x: +(e.x + ax).toFixed(2), y: +(e.y + 1.35).toFixed(2), z: +(e.z + az).toFixed(2), dx: +ax.toFixed(3), dy: +((q.y - e.y) / d).toFixed(3), dz: +az.toFixed(3), w: it.w, r: it.r }; spawnShot({ ...s, by: e.id, dm: 0.9 }); ch.send({ t: 'shot', ...s, by: e.id }); } break;
    case 'rain': { const tx = +q.x.toFixed(2); const tz = +q.z.toFixed(2); const gy = A.hAt(tx, tz); show({ tx, tz }); swing(4, 4); for (const ms of RAIN_TICKS) later(ms, () => hitAround(tx, gy, tz, 4.6, dmg * 0.62, e.id, { k: 0.25 })); break; }
    case 'flare': show(); swing(3, 3.4); hitAround(e.x, e.y, e.z, 4.8, dmg * 1.1, e.id, { k: 2.6, big: true }); break;
    case 'meteor': { const tx = +q.x.toFixed(2); const tz = +q.z.toFixed(2); show({ tx, tz }); swing(3, 2.4); later(950, () => hitAround(tx, A.hAt(tx, tz), tz, 5.2, dmg * 1.9, e.id, { k: 1.6, fall: true, big: true, hv: 1 })); break; }
    case 'nova': show(); swing(3, 3); hitAround(e.x, e.y, e.z, 6.2, dmg * 1.3, e.id, { k: 1.2, c: 2.8 }); break;
  }
}
function updateBots(dt, t) {
  const st = stormAt(t);
  for (const b of M.bots) {
    const e = b.e; if (!e.alive) continue;
    if (e.onBal) { if (t > b.jumpAt || t > BAL_T) { e.onBal = false; e.glide = true; const bp = balPos(t); e.x = bp.x; e.z = bp.z; e.y = BAL_Y - 3; const poi = A.pois[Math.floor(Math.random() * A.pois.length)]; b.tx = poi.x + (Math.random() - 0.5) * 20; b.tz = poi.z + (Math.random() - 0.5) * 20; } else continue; }
    b.cd -= dt; b.think -= dt; b.skCd[0] -= dt; b.skCd[1] -= dt; b.dodgeCd -= dt; b.chillT = Math.max(0, b.chillT - dt); e.chill = b.chillT > 0;
    const D = diffOf(); b.mul = D.dmg * (1 + 0.08 * (e.lv - 1)); b.guardT = Math.max(0, b.guardT - dt); b.stun = Math.max(0, b.stun - dt); e.guard = b.guardT > 0; e.max = b.max;
    if (!e.glide) { b.xpT += dt; if (b.xpT >= 3) { b.xpT = 0; botXp(b, 1); } }
    // 생각: 적이 가까우면 싸우고, 무기가 없으면 줍고, 안개 밖이면 안으로
    let mx = 0; let mz = 0; let foe = null; let fd = 1e9;
    if (!e.glide && b.think <= 0) {
      b.think = D.think * (1 + Math.random() * 0.7);
      // 사람·봇이 먼저. 몬스터는 가까이 있을 때만 잡고, 골렘·보스는 나를 노릴 때만 맞선다.
      for (const o of enemies(e.id)) { if (o.mob && (o.spec.elite || o.spec.boss) && o.target !== e) continue; const q = entPos(o); const d = Math.hypot(q.x - e.x, q.z - e.z) - (o.rad ?? 0) + (o.mob ? (b.slot ? 15 : 60) : 0); if (d < fd) { fd = d; foe = o; } }
      b.foe = fd < (b.slot ? 26 : 12) ? foe : null;
      if (b.hp < 35 && b.uses > 0 && b.foe && fd > 7) b.foe = null; // 많이 다쳤으면 물러나서 붕대부터
      if (!b.foe) {
        const outside = Math.hypot(e.x - st.next.cx, e.z - st.next.cz) > st.next.r * 0.85;
        if (outside && st.next.r < 200) { b.tx = st.next.cx + (Math.random() - 0.5) * st.next.r * 0.6; b.tz = st.next.cz + (Math.random() - 0.5) * st.next.r * 0.6; b.goal = null; }
        else if (!b.goal || M.taken.has(b.goal)) {
          let best = null; let bd = 45;
          for (const l of [...A.loot, ...M.drops.values()]) { if (M.taken.has(l.id) || (b.slot && l.item.k === 'w' && dmgOf(l.item) <= dmgOf(b.slot)) || (l.item.k === 'u' && l.item.u === 'bomb')) continue; const d = Math.hypot(l.x - e.x, l.z - e.z); if (d < bd) { bd = d; best = l; } }
          for (const c of A.chests) { if (M.taken.has(c.id) || !chestOpen(c, t)) continue; const d = Math.hypot(c.x - e.x, c.z - e.z) - (c.star ? 30 : 6); if (d < bd) { bd = d; best = c; } }
          if (best) { b.goal = best.id; b.tx = best.x; b.tz = best.z; } else if (Math.hypot(b.tx - e.x, b.tz - e.z) < 3) { b.tx = st.next.cx + (Math.random() - 0.5) * 50; b.tz = st.next.cz + (Math.random() - 0.5) * 50; }
        }
      }
    }
    if (b.stun > 0) { /* 비틀거리는 중 */ }
    else if (b.foe?.alive) {
      const q = entPos(b.foe); const dx = q.x - e.x; const dz = q.z - e.z; const d = Math.max(0.5, Math.hypot(dx, dz) - (b.foe.rad ?? 0));
      const it = b.slot ?? { w: 'fist', r: 0 }; const W = WEAPONS[it.w]; const reach = W.slam ?? W.range; const want = W.kind === 'shot' ? 12 : reach * 0.7;
      const dl = Math.hypot(dx, dz) || 1; const f = (d > want ? 1 : -0.4) * (b.guardT > 0 ? 0.4 : 1); mx = (dx / dl) * f + (-dz / dl) * 0.45 * b.strafe; mz = (dz / dl) * f + (dx / dl) * 0.45 * b.strafe;
      // 상대가 코앞이고 내 공격이 아직이면 가끔 막기를 올린다
      if (b.guardT <= 0 && !b.foe.mob && d < 4.5 && b.cd > 0.35 && !e.air && Math.random() < D.guard * dt * 1.6) b.guardT = 0.5 + Math.random() * 0.6;
      if (Math.random() < dt * 0.4) b.strafe *= -1;
      e.tr = Math.atan2(dx, dz);
      const sl = !b.slot || b.cd > 0.3 || e.air || b.guardT > 0 ? -1 : [1, 0].find((i) => b.skCd[i] <= 0 && d < BOT_SK_RANGE[W.skills[i].id]) ?? -1; // 큰 기술(R)부터
      if (sl >= 0) { b.skCd[sl] = W.skills[sl].cd * (D.sk + Math.random()); b.skCd[1 - sl] = Math.max(b.skCd[1 - sl], 2); b.cd = W.skills[sl].id === 'flurry' ? 1 : 0.7; botSkill(b, b.foe, sl); }
      else if (b.cd <= 0 && b.guardT <= 0 && d < (W.kind === 'shot' ? 28 : reach + 0.3)) {
        b.cd = W.cd * (D.slow + Math.random() * 0.8);
        if (W.kind === 'melee') { const sk = it.w === 'hammer' ? 3 : W.thrust ? 4 : Math.random() < 0.5 ? 1 : 2; e.mesh.userData.swing = 1; e.mesh.userData.swingKind = sk; e.mesh.userData.swingSpd = SWING_SPD[it.w] ?? 4.2; ch.send({ t: 'swing', k: sk, id: e.id, w: it.w, r: it.r }); const m0 = M; setTimeout(() => { if (M !== m0 || !b.e.alive) return; swingFx(e.x, e.y, e.z, e.tr, it.w, it.r, sk); if (b.foe?.alive && !(b.stun > 0)) { const q2 = entPos(b.foe); const d2 = Math.hypot(q2.x - e.x, q2.z - e.z); if (d2 - (b.foe.rad ?? 0) < reach + 0.6) sendHit(b.foe, dmgOf(it) * b.mul, (q2.x - e.x) / (d2 || 1), (q2.z - e.z) / (d2 || 1), e.id, { k: W.slam ? 1.5 : 1, m: 1, hv: W.slam ? 1 : 0 }); } }, 200); }
        else { const jit = (Math.random() - 0.5) * D.jit; const ax = Math.sin(e.tr + jit); const az = Math.cos(e.tr + jit); const dy = (q.y + 1.1 - (e.y + 1.35)) / dl; const s = { x: e.x + ax, y: e.y + 1.35, z: e.z + az, dx: ax, dy, dz: az, w: it.w, r: it.r, id: Math.floor(Math.random() * 1e9) }; spawnShot({ ...s, by: e.id }); ch.send({ t: 'shot', ...s, by: e.id }); }
      }
    } else {
      const dx = b.tx - e.x; const dz = b.tz - e.z; const d = Math.hypot(dx, dz);
      if (d > 1.2) { mx = dx / d; mz = dz / d; e.tr = Math.atan2(dx, dz); }
      if (b.goal && d < 2.2 && !e.glide) { hostTake(b.goal, e.id); b.goal = null; }
    }
    if (b.hp < b.max * 0.6 && b.uses > 0 && !b.foe && Math.random() < dt) { b.uses--; b.hp = Math.min(b.max, b.hp + 25); e.hp = b.hp; }
    // 안개 데미지
    if (Math.hypot(e.x - st.cx, e.z - st.cz) > st.r && !e.glide) { b.stormT = (b.stormT ?? 0) + dt; if (b.stormT >= 1) { b.stormT = 0; botHit(b, st.dps, 0, 0, null); if (!e.alive) continue; } }
    const spd = (e.glide ? 13 : 7) * (b.chillT > 0 ? 0.55 : 1) * (b.guardT > 0 ? 0.5 : 1);
    moveBody(e, b, mx, mz, spd, dt);
    e.s = Math.hypot(mx, mz) * spd;
  }
}
function moveBody(e, b, mx, mz, spd, dt) {
  const prevY = e.y;
  e.x += (mx * spd + b.kx) * dt; e.z += (mz * spd + b.kz) * dt; b.kx *= Math.exp(-dt * 6); b.kz *= Math.exp(-dt * 6);
  if (e.glide) { e.y -= (e.y - A.hAt(e.x, e.z) > 30 ? 16 : 6) * dt; }
  else { b.vy -= 30 * dt; e.y += b.vy * dt; }
  const p = { x: e.x, y: e.y, z: e.z }; pushOut(A, p); e.x = clamp(p.x, -MAP_HALF + 5, MAP_HALF - 5); e.z = clamp(p.z, -MAP_HALF + 5, MAP_HALF - 5);
  const g = floorAt(A, e.x, e.z, Math.max(prevY, e.y));
  if (e.y <= g) { e.y = g; b.vy = 0; e.glide = false; if (Math.random() < dt * 0.3) b.vy = 9; }
  else if (!e.air && !e.glide && b.vy <= 0 && e.y - g < 0.6) { e.y = g; b.vy = 0; } // 내리막에서는 발이 땅에 붙는다 (떠 있는 걸로 치면 스킬을 못 쓴다)
  e.air = e.y > g + 0.05;
  e.tx = e.x; e.ty = e.y; e.tz = e.z;
}

// ---------- 야생 몬스터 (슬라임 무리 · 도깨비불 · 바위 골렘 · 분화구의 별똥 골렘) ----------
// 자리는 씨앗으로 정해져 모두 같고, 움직임·체력·공격은 방장이 정해서 알려 준다. 맞는 판정은 봇과 같다(때린 쪽이 방장에게 알림).
function spawnMobs() {
  const n = Math.max(1, M.ents.size); const t0 = performance.now();
  for (const s of planMobs(A, M.seed)) {
    const spec = MOBS[s.kind]; const mesh = makeMob(s.kind, s.biome); const u = mesh.userData;
    const max = Math.round(spec.hp * (spec.boss ? Math.min(2.2, 0.7 + n * 0.1) : 1)); // 보스는 사람이 많을수록 튼튼하다
    const bars = makeBars(mesh); bars.g.position.y = u.barY; bars.g.scale.setScalar(spec.boss ? 2.8 : spec.elite ? 1.8 : 1); bars.hp.material.color.set('#ff6a5a');
    const lk = spec.boss ? 2.2 : spec.elite ? 1.5 : 1;
    const label = makeLabel(spec.icon ? `${spec.icon} ${spec.name}` : spec.name, spec.boss ? '#ffd76a' : spec.elite ? '#ffc0a8' : '#ffffff', 'rgba(0,0,0,0.45)'); label.position.y = u.barY + 0.5 * lk; label.scale.set(2.4 * lk, 0.6 * lk, 1); label.visible = false; mesh.add(label);
    const y = A.hAt(s.x, s.z); const ry = (s.n * 2.4) % 6.28; mesh.position.set(s.x, y, s.z); mesh.rotation.y = ry; world.add(mesh);
    const m = { id: s.id, n: s.n, mob: true, kind: s.kind, spec, name: spec.name, mesh, bars, label, x: s.x, y, z: s.z, tx: s.x, tz: s.z, hx: s.x, hz: s.z, ry, tr: ry, hp: max, max, sh: 0, alive: true, onBal: false, rad: spec.rad,
      st: 0, stT: 0, cdT: 1 + Math.random(), think: Math.random() * 0.3, target: null, hate: null, hateT: 0, kx: 0, kz: 0, chillT: 0, stagT: 0, dmgBy: new Set(), awake: 0, near: false, outT: 0, atk: null, moving: false, side: s.n % 2 ? 1 : -1, windN: 0 };
    M.mobs.set(m.id, m); M.mobList.push(m); if (spec.boss) M.boss = m;
  }
  M.mobMs = performance.now() - t0;
}
function updateMobs(dt, t) {
  const st = stormAt(t);
  M.mobScan -= dt; const scan = M.mobScan <= 0; if (scan) M.mobScan = 0.5;
  const ents = []; for (const e of M.ents.values()) if (e.alive && !e.onBal && !e.glide) ents.push(e);
  const active = [];
  for (const m of M.mobList) {
    if (!m.alive) continue;
    if (scan) {
      // 안개에 잠기면 조용히 사라진다
      if (Math.hypot(m.x - st.cx, m.z - st.cz) > st.r + 2) { m.outT += 0.5; if (m.outT > 4) { mobDie(m, null); continue; } } else m.outT = 0;
      m.near = false; for (const e of ents) { const q = entPos(e); if (Math.abs(q.x - m.x) < 46 && Math.abs(q.z - m.z) < 46) { m.near = true; break; } }
    }
    if (!m.near && m.st === 0 && !m.target && Math.hypot(m.x - m.hx, m.z - m.hz) < 1.6) { m.moving = false; continue; } // 근처에 아무도 없으면 쉰다
    const S = m.spec;
    m.cdT -= dt; m.hateT -= dt; m.chillT = Math.max(0, m.chillT - dt); m.stagT = Math.max(0, m.stagT - dt); m.think -= dt;
    if (m.think <= 0) {
      m.think = 0.3; let best = null; let bd = 1e9;
      for (const e of ents) {
        const q = entPos(e); const d = Math.hypot(q.x - m.x, q.z - m.z); const hated = m.hateT > 0 && m.hate === e.id;
        if (Math.hypot(q.x - m.hx, q.z - m.hz) > S.leash * (hated ? 1.6 : 1) || Math.abs(q.y - m.y) > 6 || d > (hated ? S.leash * 1.6 : S.aggro)) continue;
        const sc = d - (hated ? 8 : 0); if (sc < bd) { bd = sc; best = e; }
      }
      m.target = best;
    }
    let mx = 0; let mz = 0; const tg = m.target?.alive ? m.target : null;
    if (m.st === 2) { // 공격 준비가 끝나면 친다
      m.stT -= dt; if (m.stT <= 0) { m.st = 0; m.cdT = S.cool * (S.boss && m.hp < m.max * 0.4 ? 0.6 : 1); mobStrike(m); if (!m.alive) continue; }
    } else if (m.stagT > 0) { /* 비틀거리는 중 */ }
    else if (tg) {
      const q = entPos(tg); const dx = q.x - m.x; const dz = q.z - m.z; const d = Math.hypot(dx, dz) || 1;
      m.tr = Math.atan2(dx, dz);
      if (S.keep) { if (d > S.range * 0.85) { mx = dx / d; mz = dz / d; } else if (d < S.keep) { mx = -dx / d; mz = -dz / d; } else { mx = (-dz / d) * 0.5 * m.side; mz = (dx / d) * 0.5 * m.side; } }
      else if (d > S.range * 0.8) { mx = dx / d; mz = dz / d; }
      if (m.cdT <= 0 && d < (S.boss ? 30 : S.elite ? 16 : S.range)) mobWindup(m, tg, d);
    } else { // 노릴 사람이 없으면 집으로 돌아가며 기운을 되찾는다
      const dx = m.hx - m.x; const dz = m.hz - m.z; const d = Math.hypot(dx, dz);
      if (d > 1.5) { mx = dx / d; mz = dz / d; m.tr = Math.atan2(dx, dz); }
      if (m.hp < m.max) m.hp = Math.min(m.max, m.hp + m.max * 0.08 * dt);
    }
    if (m.st === 2) { mx = 0; mz = 0; }
    const spd = S.spd * (m.chillT > 0 ? 0.55 : 1);
    const nx = m.x + (mx * spd + m.kx) * dt; const nz = m.z + (mz * spd + m.kz) * dt; m.kx *= Math.exp(-dt * 6); m.kz *= Math.exp(-dt * 6);
    if (A.hAt(nx, nz) > 0.4) { const p = { x: nx, y: m.y, z: nz }; pushOut(A, p, 0.5 + S.rad * 0.5); m.x = p.x; m.z = p.z; }
    m.y = A.hAt(m.x, m.z); m.moving = Math.hypot(mx, mz) > 0.1; m.tx = m.x; m.tz = m.z; m.awake = 1;
    active.push(m);
  }
  // 서로 겹치지 않게 살짝 민다
  for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
    const a = active[i]; const b = active[j]; const dx = b.x - a.x; const dz = b.z - a.z; const need = 1.1 + a.rad + b.rad; if (Math.abs(dx) > need || Math.abs(dz) > need) continue;
    const d = Math.hypot(dx, dz) || 0.01; if (d >= need) continue; const k = ((need - d) / d) * 0.5 * Math.min(1, dt * 8);
    if (!a.spec.boss) { a.x -= dx * k; a.z -= dz * k; } if (!b.spec.boss) { b.x += dx * k; b.z += dz * k; }
  }
  M.mobSendT -= dt;
  if (M.mobSendT <= 0) {
    M.mobSendT = 1 / 6; const l = [];
    for (const m of M.mobList) if (m.alive && m.awake > 0) { m.awake -= 1 / 6; l.push([m.n, +m.x.toFixed(1), +m.z.toFixed(1), +m.tr.toFixed(2), Math.ceil(m.hp), m.moving ? 1 : 0]); }
    if (l.length) ch.send({ t: 'mb', l });
  }
}
// 공격 준비: 무엇을 어디에 할지 정하고 모두에게 예고한다 (바닥의 붉은 원을 보고 피하거나 막는다)
function mobWindup(m, tg, d) {
  const S = m.spec; const q = entPos(tg); const f = m.tr; let a;
  const r1 = (v) => +v.toFixed(1);
  if (m.kind === 'slime') a = { k: 'bump', x: r1(m.x + Math.sin(f) * 1.3), z: r1(m.z + Math.cos(f) * 1.3), r: S.hit, d: S.wind };
  else if (m.kind === 'wisp') a = { k: 'orb', r: 0, d: S.wind };
  else if (d <= S.range + 0.6) a = { k: 'slam', x: r1(m.x + Math.sin(f) * S.slam * 0.42), z: r1(m.z + Math.cos(f) * S.slam * 0.42), r: S.slam, d: S.wind };
  else if (S.boss) { // 별똥 쏟아붓기: 가까운 사람들 발밑과 그 둘레
    const near = []; for (const e of M.ents.values()) { if (!e.alive || e.onBal || e.glide) continue; const p = entPos(e); const dd = Math.hypot(p.x - m.x, p.z - m.z); if (dd < 34) near.push([dd, p]); }
    near.sort((x, y) => x[0] - y[0]); const pts = near.slice(0, 4).map(([, p]) => [r1(p.x), r1(p.z)]);
    for (let i = 0; i < 2; i++) { const an = Math.random() * 6.28; const rr = 6 + Math.random() * 12; pts.push([r1(m.x + Math.cos(an) * rr), r1(m.z + Math.sin(an) * rr)]); }
    a = { k: 'rain', pts, r: 3.8, d: 1.25 };
  } else a = { k: 'rock', x: r1(q.x), z: r1(q.z), r: 3.3, d: 1.1 };
  m.atk = a; ch.send({ t: 'mw', n: m.n, f: +f.toFixed(2), ...a }); mobWindFx(m, a);
}
function mobWindFx(m, a) {
  if (!M) return;
  const k = String(a.k); const n = ++m.windN; const m0 = M;
  if (k === 'x') { m.st = 0; m.stT = 0; return; } // 준비 동작이 끊겼다
  const d = clamp(Number(a.d) || 0.6, 0.2, 2); m.st = 2; m.stT = d; if (a.f != null && !amHost()) m.tr = Number(a.f) || 0;
  const near = Math.hypot(m.x - camera.position.x, m.z - camera.position.z);
  const R = clamp(Number(a.r) || 0, 0, 9); const cl = (v) => clamp(Number(v) || 0, -MAP_HALF, MAP_HALF);
  const boom = (x, z, col, big) => setTimeout(() => {
    if (M !== m0 || m.windN !== n || !m.alive) return;
    const c = V3(x, A.hAt(x, z) + 0.14, z); ringFx(c, col, R); if (big) { ringFx(c, '#ffffff', R * 0.6); burst(c, '#c9b089', 22, 8); } else burst(c, '#ffffff', 6, 4);
    const nr = Math.hypot(x - camera.position.x, z - camera.position.z); if (big && nr < 45) { sfx.heavy(); shake = Math.max(shake, 0.45 * (1 - nr / 45)); } else if (nr < 20) sfx.land();
  }, d * 1000);
  if (k === 'bump') { const x = cl(a.x); const z = cl(a.z); telegraph(x, A.hAt(x, z), z, R, d); boom(x, z, '#ffffff', false); }
  else if (k === 'slam') { const x = cl(a.x); const z = cl(a.z); telegraph(x, A.hAt(x, z), z, R, d); boom(x, z, '#ffb04a', true); if (near < 40) sfx.swing(3); }
  else if (k === 'rock' || k === 'rain') {
    const pts = k === 'rain' ? (Array.isArray(a.pts) ? a.pts.slice(0, 8) : []) : [[a.x, a.z]];
    for (const p of pts) { const x = cl(p?.[0]); const z = cl(p?.[1]); const gy = A.hAt(x, z); telegraph(x, gy, z, R, d); setTimeout(() => { if (M === m0 && m.alive && m.windN === n) meteorFall(x, gy, z, k === 'rain' ? '#b9a2ff' : '#c9b089', R, 0.3); }, Math.max(0, d - 0.3) * 1000); }
    if (near < 50) sfx.magic();
  } else if (k === 'orb' && near < 30) sfx.chargeTick(0.8);
}
// 예고가 끝난 순간: 그 자리에 아직 있는 사람이 맞는다 (방장만)
function mobStrike(m) {
  const a = m.atk; m.atk = null; if (!a) return; const S = m.spec;
  const hitAt = (x, z, r, dmg, o) => {
    const gy = A.hAt(x, z);
    for (const e of [...M.ents.values()]) { if (!e.alive || e.onBal || e.glide) continue; const q = entPos(e); if (Math.hypot(q.x - x, q.z - z) > r + 0.3 || Math.abs(q.y - gy) > 4) continue; const l = Math.hypot(q.x - m.x, q.z - m.z) || 1; sendHit(e, dmg, (q.x - m.x) / l, (q.z - m.z) / l, m.id, o); }
  };
  if (a.k === 'bump') hitAt(a.x, a.z, a.r, S.dmg, { k: 1.2, m: 1 });
  else if (a.k === 'slam') hitAt(a.x, a.z, a.r, S.dmg, { k: 2, m: 1, hv: 1, big: true });
  else if (a.k === 'rock') hitAt(a.x, a.z, a.r, S.dmg * 0.7, { k: 1.4, hv: 1 });
  else if (a.k === 'rain') for (const [x, z] of a.pts) hitAt(x, z, a.r, S.dmg * 0.8, { k: 1.4, hv: 1 });
  else if (a.k === 'orb' && m.target?.alive) {
    const q = entPos(m.target); const y0 = m.y + 1.7; const v = V3(q.x - m.x, q.y + 1.1 - y0, q.z - m.z).normalize();
    const s = { x: +(m.x + v.x * 0.8).toFixed(2), y: +y0.toFixed(2), z: +(m.z + v.z * 0.8).toFixed(2), dx: +v.x.toFixed(3), dy: +v.y.toFixed(3), dz: +v.z.toFixed(3), w: 'orb', r: 0 };
    spawnShot({ ...s, by: m.id }); ch.send({ t: 'shot', ...s, by: m.id });
  }
}
function mobHit(m, dmg, kx, kz, by, chill = 0, o = {}) {
  if (!m?.alive || !(dmg > 0)) return;
  m.hp -= Math.min(dmg, 200); m.near = true; m.awake = 1;
  if (by && !isMobId(by)) { m.hate = by; m.hateT = 7; m.dmgBy.add(by); m.think = 0; }
  m.kx += kx * 5 * m.spec.push; m.kz += kz * 5 * m.spec.push;
  if (chill > 0) m.chillT = Math.max(m.chillT, chill);
  // 작은 몬스터는 센 공격을 맞으면 준비 동작이 끊긴다
  if (m.st === 2 && m.spec.push >= 1 && (o.big || dmg >= 18)) { m.atk = null; m.cdT = 0.7; m.stagT = 0.45; ch.send({ t: 'mw', n: m.n, k: 'x' }); mobWindFx(m, { k: 'x' }); }
  if (m.hp <= 0) mobDie(m, by);
}
function mobStagger(m, sec) {
  if (!m?.alive || m.spec.boss) return;
  m.stagT = sec * (m.spec.elite ? 0.6 : 1); m.cdT = Math.max(m.cdT, m.stagT);
  if (m.st === 2) { m.atk = null; ch.send({ t: 'mw', n: m.n, k: 'x' }); mobWindFx(m, { k: 'x' }); }
  ch.send({ t: 'ev', k: 'brk', x: +m.x.toFixed(1), y: +m.y.toFixed(1), z: +m.z.toFixed(1) }); evFx('brk', m.x, m.y, m.z);
}
// 쓰러뜨리면 물건을 떨어뜨린다 (by가 없으면 안개에 잠겨 사라진 것)
function mobDie(m, by) {
  if (!m.alive) return; const S = m.spec; const r = Math.random; let list = [];
  if (by) list = S.boss ? [rollWeapon(r, 1, 4), rollWeapon(r, 1, 3), { k: 'u', u: 'shield', n: 2 }, { k: 'u', u: 'potion', n: 2 }]
    : S.elite ? [rollWeapon(r, 0.6, 2), rollUse(r)]
    : r() < 0.3 ? [m.kind === 'wisp' ? { k: 'u', u: r() < 0.5 ? 'shield' : 'bomb', n: 1 } : { k: 'u', u: 'bandage', n: 2 }] : [];
  const drops = list.map((it, i) => { const an = i * 2.1 + m.n; return { id: `${me}:${M.dropN++}`, x: m.x + Math.cos(an) * (1.3 + S.rad), y: m.y + 1, z: m.z + Math.sin(an) * (1.3 + S.rad), item: it }; });
  if (drops.length) { ch.send({ t: 'drop', list: drops }); for (const d of drops) addDrop(d); }
  const c = by ? [...m.dmgBy].slice(0, 12) : [];
  ch.send({ t: 'md', n: m.n, by, c }); applyMobDead(m, by, c);
}
function applyMobDead(m, by, c = [], quiet = false) {
  if (!m.alive) return;
  m.alive = false; m.hp = 0; m.target = null; world.remove(m.mesh); disposeMob(m.mesh); m.label.material.map?.dispose(); M.burns.delete(m.id);
  if (quiet) return;
  const S = m.spec; const p = V3(m.x, m.y + 1 + S.rad, m.z); const who = nameOf(by);
  if (!by) { burst(p, '#8a4dff', 8, 3); return; }
  burst(p, '#ffffff', 14 + S.rad * 10, 6 + S.rad * 2); burst(p, '#b9a2ff', 10, 4); ringFx(V3(m.x, m.y + 0.15, m.z), '#ffffff', 1.6 + S.rad * 2);
  if (Math.hypot(m.x - camera.position.x, m.z - camera.position.z) < 45) sfx.kill();
  if (S.boss) { explodeFx(p, '#b9a2ff', 9, true); elimFx(m.x, m.y, m.z); announce(`☄️ ${who ?? '누군가'} 님이 별똥 골렘을 쓰러뜨렸어요!`); }
  if (S.boss || S.elite) addFeed({ a: who ?? '?', icon: S.icon, b: S.name, mine: by === me });
  const xp = S.xp * (perk('giant') ? 1.3 : 1);
  if (by === me) {
    gainXp(xp, m);
    if (S.boss) { P.hp = P.maxHp; P.sh = 100; renderBars(); toast('☄️ 별의 축복! 체력과 보호막이 가득 찼어요', 2600); }
  } else if (c.includes(me) && (S.elite || S.boss)) gainXp(xp * 0.5, m);
  if (amHost()) { const b = M.bots.find((x) => x.e.id === by); if (b) botXp(b, S.xp); }
}
// 모든 화면: 몬스터를 제자리에 그리고 움직인다
function stepMobs(dt) {
  const host = amHost(); const cx = camera.position.x; const cz = camera.position.z;
  for (const m of M.mobList) {
    if (!m.alive) continue;
    if (!host) { const k = Math.min(1, dt * 10); m.x += (m.tx - m.x) * k; m.z += (m.tz - m.z) * k; m.y = A.hAt(m.x, m.z); if (m.st === 2) { m.stT -= dt; if (m.stT <= 0) m.st = 0; } }
    const dist = Math.hypot(m.x - cx, m.z - cz);
    m.mesh.visible = dist < 140; if (!m.mesh.visible) continue;
    let d = m.tr - m.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); m.ry += d * Math.min(1, dt * 10);
    m.mesh.position.set(m.x, m.y, m.z); m.mesh.rotation.y = m.ry;
    m.pop = Math.max(0, (m.pop ?? 0) - dt * 6); m.mesh.scale.set(1 + m.pop * 0.14, 1 - m.pop * 0.1, 1 + m.pop * 0.14);
    m.hurtT = Math.max(0, (m.hurtT ?? 0) - dt);
    const big = m.spec.elite || m.spec.boss;
    const showBar = (dist < 24 && (m.hp < m.max || big)) || (m.hurtT > 0 && dist < 60);
    m.bars.g.visible = showBar; m.label.visible = dist < (m.spec.boss ? 70 : m.spec.elite ? 45 : 14);
    if (showBar) { setBar(m.bars.hp, m.hp / m.max, 0.11); m.bars.sh.visible = false; }
    animateMob(m.mesh, dt, m.st === 2 ? 2 : m.moving ? 1 : 0, dist < 50);
  }
}

// ---------- 열기구 ----------
function balPos(t) { const k = clamp(t / BAL_T, 0, 1); const b = M.bal; return { x: b.x0 + (b.x1 - b.x0) * k, z: b.z0 + (b.z1 - b.z0) * k }; }
// 열기구가 지금 섬 위에 있나 (바다에 떨어지면 한참 헤엄쳐야 하니까 섬 위에서만 뛰게 한다)
function overLand(t = matchTime()) { const b = balPos(t); return A.hAt(b.x, b.z) > 0.2 || Math.hypot(b.x, b.z) < ISLE_R * 0.75; }
function jumpOff(force = false) {
  if (!M || !P.onBal || matchTime() < 0) return;
  if (!force && !overLand()) { toast(matchTime() < BAL_T / 2 ? '🌊 아직 바다 위예요. 섬 위에서 뛰어요!' : '🌊 바다 위예요!', 1400); return; }
  P.onBal = false; P.glide = true; const b = balPos(matchTime()); P.x = b.x; P.z = b.z; P.y = BAL_Y - 3; P.vy = 0;
  $('dropBtn').classList.add('hidden'); sfx.jump();
}
$('dropBtn').addEventListener('click', () => jumpOff());

// ---------- 회복 ----------
function useItem(k) {
  if (!P.alive || P.onBal || P.using || P.uses[k] <= 0) return;
  const u = USES[k];
  if (u.throw) { press('bomb'); return; }
  if (P.stun > 0) return;
  if (u.heal && P.hp >= P.maxHp) { toast('체력이 가득해요', 1500); return; }
  if (u.shield && P.sh >= 100) { toast('보호막이 가득해요', 1500); return; }
  P.using = { k, t: 0, need: u.time }; P.guard = false;
  $('useBar').classList.remove('hidden'); $('useText').textContent = `${u.icon} ${u.name} 쓰는 중…`;
}
function finishUse() {
  const k = P.using.k; const u = USES[k]; P.using = null; $('useBar').classList.add('hidden');
  if (P.uses[k] <= 0) return;
  P.uses[k]--;
  if (u.heal) P.hp = Math.min(P.maxHp, P.hp + u.heal);
  if (u.shield) P.sh = Math.min(100, P.sh + u.shield);
  sfx.coin(); renderSlots(); renderBars();
}

// ---------- 경험치 · 레벨업 · 능력 고르기 ----------
function gainXp(n, pos = null) {
  if (!M || M.ended || !P.alive || !(n > 0)) return;
  P.xp += n;
  if (pos && n >= 5) floatText(V3(pos.x, pos.y + 2.3 + (pos.rad ?? 0), pos.z), `+${Math.round(n)} XP`, '#c9b8ff', 0.8);
  let up = false;
  while (P.lv < MAX_LV && P.xp >= LV_XP[P.lv]) { P.lv++; P.pend++; up = true; }
  if (up) {
    sfx.levelUp(); P.hp = Math.min(P.maxHp, P.hp + 15); renderBars();
    floatText(V3(P.x, P.y + 3.1, P.z), `레벨 ${P.lv}!`, '#ffe68a', 1.4); evSend('lv');
    if (!P.offer) openOffer(); else renderOffer();
  }
  renderXp();
}
function openOffer() {
  const list = rollPerks(P.perks);
  if (!list.length) { P.pend = 0; P.offer = null; } else P.offer = list;
  renderOffer();
}
function pickPerk(i) {
  if (!M || M.ended || !P.alive || !P.offer?.[i]) return null;
  const id = P.offer[i]; const pk = PERK_BY_ID[id];
  P.perks[id] = perk(id) + 1; P.pend = Math.max(0, P.pend - 1); P.offer = null;
  if (id === 'tough') { P.maxHp += 25; P.hp = Math.min(P.maxHp, P.hp + 25); }
  if (id === 'wall') P.stance = stanceMax();
  sfx.quest(); toast(`${pk.icon} ${pk.name} · ${pk.tip}`, 2200);
  burst(V3(P.x, P.y + 1.4, P.z), CAT_COLOR[pk.cat], 16, 6);
  if (P.pend > 0) openOffer(); else renderOffer();
  renderPerks(); renderBars();
  return true;
}
function renderXp() {
  $('lvText').textContent = P.lv >= MAX_LV ? `Lv.${P.lv} 최고` : `Lv.${P.lv}`;
  $('xpFill').style.width = `${(lvProgress(P.xp, P.lv) * 100).toFixed(1)}%`;
}
function perkChip(p, n) { const c = el('span', 'perk-chip', p.icon); c.title = `${p.name} · ${p.tip}`; c.style.setProperty('--pc', CAT_COLOR[p.cat]); if (n > 1) c.append(el('b', '', String(n))); return c; }
function renderPerks() {
  const row = $('perkRow'); row.textContent = '';
  for (const p of PERKS) { const n = perk(p.id); if (n) { const c = perkChip(p, n); if (p.id === 'phoenix' && P.phoenix) c.classList.add('used'); row.append(c); } }
}
const PERK_KEYS = ['T', 'Y', 'U'];
// 레벨이 오르면 화면 위쪽에 카드 세 장이 뜬다. 경기는 멈추지 않는다 (PC는 T·Y·U, 폰은 눌러서 고른다)
function renderOffer() {
  const box = $('perkPick'); box.textContent = '';
  const on = Boolean(M) && !M.ended && P.alive && Boolean(P.offer);
  box.classList.toggle('hidden', !on); $('hud').classList.toggle('picking', on); if (!on) return;
  box.append(el('p', 'perk-head', `⬆️ 레벨 ${P.lv - P.pend + 1}! 능력을 하나 골라요${P.pend > 1 ? ` (${P.pend}번)` : ''}`));
  const row = el('div', 'perk-cards');
  P.offer.forEach((id, i) => {
    const p = PERK_BY_ID[id]; const n = perk(id);
    const b = el('button', 'perk-card'); b.type = 'button'; b.style.setProperty('--pc', CAT_COLOR[p.cat]);
    const head = el('span', 'top'); head.append(el('kbd', '', PERK_KEYS[i]), el('span', 'ic', p.icon));
    b.append(head, el('b', '', p.name), el('small', '', p.tip));
    if (p.max > 1) b.append(el('i', 'dots', '●'.repeat(n + 1) + '○'.repeat(p.max - n - 1)));
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); sfx.unlock(); pickPerk(i); });
    row.append(b);
  });
  box.append(row);
}

// ================= 화면 (HUD) =================
function startHud() {
  $('hud').classList.remove('ended'); $('killPop').classList.add('hidden'); $('announce').classList.add('hidden'); $('downed').classList.add('hidden');
  document.activeElement?.blur?.(); keys.clear(); atkHold = false; clearWants(); resetJoy();
  show('hud'); $('result').classList.add('hidden'); $('menu').classList.add('hidden');
  $('touch').classList.toggle('hidden', !isTouch); $('keysHelp').classList.toggle('hidden', isTouch);
  $('feed').textContent = ''; $('spectate').classList.add('hidden'); $('hurtDir').classList.remove('on');
  $('keysHelp').textContent = `${theme.name} · WASD 이동 · Shift 달리기 · Space 점프 · 클릭/F 공격 · 우클릭/X 막기 · V 구르기 · Q·R 스킬 · E 줍기 · G 폭탄 · M 지도`;
  renderXp(); renderPerks(); renderOffer();
  $('dropBtn').classList.toggle('hidden', !P.alive);
  renderSlots(); renderBars();
}
function renderBars() {
  $('hpFill').style.width = `${clamp((P.hp / P.maxHp) * 100, 0, 100)}%`; $('hpText').textContent = P.maxHp > 100 ? `${Math.ceil(P.hp)} / ${P.maxHp}` : Math.ceil(P.hp);
  $('shFill').style.width = `${P.sh}%`; $('shText').textContent = Math.ceil(P.sh);
  $('bars').classList.toggle('hidden', !P.alive); $('perkRow').classList.toggle('hidden', !P.alive);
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
  wn.textContent = P.alive ? `${WEAPONS[cw.w].icon} ${itemName(cw)}${cw.w === 'fist' ? '' : ` · 공격 ${dmgOf(cw)}`}` : ''; wn.style.color = cw.w === 'fist' ? '#fff' : RARITY[cw.r].color;
  USE_ORDER.forEach((k, i) => {
    const u = USES[k]; const b = el('button', `slot use${P.uses[k] ? '' : ' empty'}`); b.type = 'button';
    b.append(el('span', 'ic', u.icon), el('b', 'n', String(P.uses[k])), el('small', 'k', k === 'bomb' ? 'G' : String(i + 4)));
    b.title = `${u.name} · ${u.tip}`;
    b.addEventListener('click', () => useItem(k));
    box.append(b);
  });
  // 스킬 단추 두 개 (Q, R)
  const SK = WEAPONS[cw.w].skills; const box2 = $('skills');
  box2.classList.toggle('hidden', !P.alive || !SK);
  if (SK) { box2.style.setProperty('--rc', RARITY[cw.r].color); SK.forEach((S, i) => { const b = $(`skBtn${i}`); b.querySelector('.ic').textContent = S.icon; b.title = `${S.name} · ${S.tip}`; $(`skName${i}`).textContent = S.name; }); }
}
function selectSlot(i) { if (!P.alive || !P.slots[i] || P.cur === i) return; P.cur = i; P.combo = 0; P.cd = Math.min(P.cd, 0.2); sfx.pickup(); cancelUse(); renderSlots(); } // 무기를 바꾸면 느린 무기의 쿨타임을 끌고 가지 않는다
function addFeed(o) {
  const f = $('feed'); const row = el('div', `feed-row${o.mine ? ' mine' : ''}${o.me ? ' me' : ''}`);
  if (o.text) row.textContent = o.text;
  else { if (o.a) row.append(el('b', 'fa', o.a)); row.append(el('span', 'fi', o.icon), el('b', 'fb', o.b)); }
  f.prepend(row);
  while (f.children.length > (isTouch ? 3 : 5)) f.lastChild.remove();
  setTimeout(() => row.remove(), 8000);
}

// 미니맵·큰 지도
const mm = $('minimap').getContext('2d');
const _mc = new THREE.Color();
function buildMapBase() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const x = (i / 256) * MAP_HALF * 2 - MAP_HALF; const z = (j / 256) * MAP_HALF * 2 - MAP_HALF; const h = A.hAt(x, z);
    const k = (j * 256 + i) * 4;
    let r; let gg; let b; if (h < 0) [r, gg, b] = [58, 155, 208]; else { A.colorAt(x, z, h, _mc); r = _mc.r * 255; gg = _mc.g * 255; b = _mc.b * 255; }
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
  if (big) { g.fillStyle = '#ff5a8a'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; for (const q of A.pads) { g.beginPath(); g.arc(tx(q.x), tz(q.z), W / 150, 0, Math.PI * 2); g.fill(); g.stroke(); } }
  if (big) { g.font = `bold ${Math.round(W / 34)}px sans-serif`; g.textAlign = 'center'; for (const p of A.pois) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(p.name, tx(p.x) + 1, tz(p.z) + 1); g.fillStyle = '#fff'; g.fillText(p.name, tx(p.x), tz(p.z)); } }
  const t = matchTime();
  if (t > 0 && M) {
    const st = stormAt(t);
    g.save(); g.fillStyle = 'rgba(110,50,220,.35)'; g.beginPath(); g.rect(0, 0, W, W); g.arc(tx(st.cx), tz(st.cz), st.r * s, 0, Math.PI * 2, true); g.fill('evenodd'); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.arc(tx(st.next.cx), tz(st.next.cz), st.next.r * s, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  }
  if (M && t < BAL_T) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx(M.bal.x0), tz(M.bal.z0)); g.lineTo(tx(M.bal.x1), tz(M.bal.z1)); g.stroke(); const b = balPos(t); g.font = `${Math.round(W / 18)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🎈', tx(b.x), tz(b.z)); }
  if (M) for (const st of M.stars) if (st.warn && !M.taken.has(st.id)) { g.font = `${Math.round(W / (big ? 22 : 11))}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const ex = clamp(tx(st.x), 12, W - 12); const ez = clamp(tz(st.z), 12, W - 12); g.fillText('☄️', ex, ez); }
  if (M) for (const m of M.mobList) { if (!m.alive || !(m.spec.boss || (big && m.spec.elite))) continue; const px = tx(m.x); const pz = tz(m.z); if (px < 0 || pz < 0 || px > W || pz > W) continue; g.font = `${Math.round(W / (big ? (m.spec.boss ? 20 : 30) : 9))}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.spec.boss ? '👹' : '🗿', px, pz); }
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
    else if (f.kind === 'a') { const k = 1 - f.life / f.max; f.o.rotation[f.ax] += f.spin * dt; f.op ??= f.o.material.opacity; f.o.material.opacity = f.op * (1 - k * k); f.o.scale.setScalar(0.92 + k * 0.2); }
    else if (f.kind === 'k') { const k = 1 - f.life / f.max; f.o.material.opacity = 0.8 * (1 - k); f.o.scale.x = f.w * (1 - k * 0.7); }
    else if (f.kind === 'g') { const k = 1 - f.life / f.max; f.fill.scale.setScalar(Math.max(0.02, k)); f.fill.material.opacity = 0.2 + k * 0.35; }
    else if (f.kind === 'm') { const k = 1 - Math.max(0, f.life) / f.max; f.o.position.lerpVectors(f.from, f.to, k); f.tr -= dt; if (f.tr <= 0) { f.tr = 0.02; burst(f.o.position.clone(), f.color, 2, 2); } }
    else if (f.kind === 'b') { const k = 1 - f.life / 1.1; f.o.scale.set(1 - k * 0.7, 2 + k * 60, 1 - k * 0.7); f.o.position.y += dt * 14; f.o.material.opacity = 0.4 * (1 - k); }
    else if (f.kind === 'f') { f.ph += dt * 6; f.o.position.addScaledVector(f.v, dt); f.o.position.x += Math.sin(f.ph) * dt * 1.2; f.o.material.opacity = Math.min(1, f.life); }
    else if (f.kind === 's') { const k = 1 - f.life / (f.max ?? 0.3); f.o.scale.setScalar(0.4 + k * f.r); f.o.material.opacity = 0.8 * (1 - k); }
    if (f.life <= 0) { world.remove(f.o); if (f.keep) { /* 같이 쓰는 모양·재질 */ } else if (f.kind === 'r') f.o.geometry.dispose(); if (f.keep) { /* 그대로 */ } else if (f.kind === 'g' || f.kind === 'm') f.o.traverse((c) => { if (f.kind === 'g') c.geometry?.dispose(); c.material?.dispose(); }); else if (f.kind !== 'p' && f.kind !== 'f') f.o.material.dispose(); if (f.kind === 't') f.o.material.map?.dispose(); M.fx.splice(i, 1); f.end?.(); }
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
  if (e.ctrlKey || e.metaKey) return; // Ctrl+R 같은 브라우저 단축키는 그대로 둔다
  touchOff();
  const k = keyOf(e); keys.add(k);
  if (document.activeElement && document.activeElement !== document.body && document.activeElement.tagName !== 'CANVAS') document.activeElement.blur?.();
  // 브라우저가 가로채면 그 뒤로 키가 안 먹는 것들을 막는다 (Alt = 메뉴로 초점 이동, Tab = 단추로 초점 이동, 방향키·Space = 화면 밀기, ' / = 빠른 찾기)
  if (k === 'alt' || k === 'tab' || k === ' ' || k === 'f10' || k === "'" || k === '/' || k.startsWith('arrow')) e.preventDefault();
  if (e.repeat) return;
  sfx.unlock();
  if (k === ' ') { if (P.onBal) jumpOff(); else press('jump'); }
  else if (k === 'f') press('atk');
  else if (k === 'q') press('sk0');
  else if (k === 'r') press('sk1');
  else if (k === 'g' || k === '7') useItem('bomb');
  else if (k === 'e') press('pick');
  else if (k === 'v') press('dash');
  else if (P.offer && (k === 't' || k === 'y' || k === 'u')) pickPerk('tyu'.indexOf(k));
  else if (/^[1-3]$/.test(k)) selectSlot(Number(k) - 1);
  else if (/^[4-6]$/.test(k)) useItem(USE_ORDER[Number(k) - 4]);
  else if (k === 'm' || k === 'tab') toggleBigMap();
  else if (k === 'c') toggleFreeMouse();
  else if (k === 'escape') toggleBigMap(false);
  else if (!P.alive && (k === 'arrowright' || k === 'arrowleft')) nextSpec(k === 'arrowright' ? 1 : -1);
});
addEventListener('keyup', (e) => { const k = keyOf(e); keys.delete(k); if (k === 'alt' && M) e.preventDefault(); });
addEventListener('blur', () => { keys.clear(); atkHold = false; guardHold = false; clearWants(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); atkHold = false; clearWants(); } });
// 경기 중에는 오른쪽 클릭 메뉴가 어디서도 뜨지 않게 (뜨면 키가 메뉴로 가 버린다)
document.addEventListener('contextmenu', (e) => { if (M) e.preventDefault(); });

// ---------- 마우스: 경기 중 화면을 누르면 마우스가 잠겨서, 움직이기만 해도 둘러본다 (Esc로 풀기, C로 끌어서 보기 방식과 바꾸기) ----------
let freeMouse = store.get('fv_battle_free') === '1';
let lockFailAt = -1e9;
function wantLock() {
  if (freeMouse || isTouch || camLock || !M || M.ended || !P.alive || !canvas.requestPointerLock) return;
  try { const r = canvas.requestPointerLock(); r?.catch?.(() => { lockFailAt = performance.now(); }); } catch { lockFailAt = performance.now(); }
}
function toggleFreeMouse() {
  if (isTouch) return;
  freeMouse = !freeMouse; store.set('fv_battle_free', freeMouse ? '1' : '0');
  if (freeMouse) { if (document.pointerLockElement) document.exitPointerLock(); toast('🖱️ 끌어서 둘러보기로 바꿨어요 (C로 되돌리기)', 2200); }
  else { wantLock(); toast('🔒 마우스를 움직이면 둘러봐요 (Esc로 마우스 풀기)', 2200); }
  mouseHint();
}
function mouseHint() {
  const h = $('mouseHint'); if (!h) return;
  const on = Boolean(M) && !M.ended && P.alive && !isTouch && !camLock && !freeMouse && matchTime() >= 0;
  h.classList.toggle('hidden', !on);
}
let lockTold = false;
document.addEventListener('pointerlockchange', () => {
  camLock = document.pointerLockElement === canvas; if (!camLock) { atkHold = false; guardHold = false; } mouseHint();
  if (camLock && !lockTold) { lockTold = true; toast('🔒 마우스를 움직이면 둘러봐요 · Esc로 마우스 풀기', 3200); } // 처음 한 번만 알려 준다
});
document.addEventListener('mousemove', (e) => {
  if (!camLock) return;
  const mx = clamp(e.movementX, -160, 160); const my = clamp(e.movementY, -160, 160); // 가끔 튀는 값은 잘라 낸다
  cam.yaw -= mx * 0.0035; cam.pitch = clamp(cam.pitch + my * 0.0025, -0.35, 1.2);
});
const pointers = new Map();
let lastTouchAt = -1e9; let holdMoved = 0;
canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (e.pointerType !== 'mouse') {
    lastTouchAt = performance.now(); if (e.pointerType === 'touch') touchOn();
    e.preventDefault(); // 손가락 뒤에 따라오는 가짜 마우스 클릭을 막는다
    // 화면 왼쪽 아래 어디를 눌러도 그 자리가 조이스틱이 된다
    if (isTouch && M && P.alive && joy.id == null && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.35) { startJoy(e, true); try { canvas.setPointerCapture(e.pointerId); } catch { /* 무시 */ } return; }
  } else touchOff();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
});
// 마우스 단추는 mousedown으로 받는다: pointerdown은 다른 단추를 누르고 있는 동안에는 새 단추를 알려 주지 않아서,
// 오른쪽으로 화면을 돌리며 왼쪽 클릭(공격)을 하거나 공격을 누른 채 오른쪽 클릭(구르기)을 하면 씹혔다.
canvas.addEventListener('mousedown', (e) => {
  if (performance.now() - lastTouchAt < 700) return;
  touchOff(); sfx.unlock();
  if (!M) return;
  if (e.button === 0) { wantLock(); atkHold = true; holdMoved = 0; press('atk'); }
  else if (e.button === 2) guardHold = true; // 오른쪽 단추를 누르고 있는 동안 막는다
  else if (e.button === 1) press('dash');
  if (e.button !== 0) e.preventDefault(); // 가운데 단추 자동 스크롤, 뒤로·앞으로 단추
});
addEventListener('mouseup', (e) => { if (e.button === 0) atkHold = false; if (e.button === 2) guardHold = false; if (M && (e.button === 3 || e.button === 4)) e.preventDefault(); });
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === joy.id) { moveJoy(e); return; }
  const p = pointers.get(e.pointerId); if (!p || camLock) return;
  const dx = e.clientX - p.x; const dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  // 왼쪽 단추만으로 화면을 끌어 돌리는 중이면 연속 공격은 멈춘다
  if (atkHold && e.pointerType === 'mouse') { holdMoved += Math.abs(dx) + Math.abs(dy); if (holdMoved > 40) atkHold = false; }
  const sens = e.pointerType === 'touch' ? 0.009 : 0.0065;
  cam.yaw -= dx * sens; cam.pitch = clamp(cam.pitch + dy * sens * 0.6, -0.35, 1.2);
});
const endPointer = (e) => { if (e.pointerId === joy.id) endJoy(e); pointers.delete(e.pointerId); if (e.pointerType !== 'mouse') lastTouchAt = performance.now(); };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', (e) => { if (e.pointerId === joy.id) endJoy(e); pointers.delete(e.pointerId); });
canvas.addEventListener('wheel', (e) => { cam.dist = clamp(cam.dist * (e.deltaY > 0 ? 1.1 : 0.9), 4, 16); }, { passive: true });

// 폰: 왼쪽 조이스틱 + 오른쪽 단추. PC로 알았는데 화면을 손가락으로 누르면 그때 폰 단추를 켠다 (터치 되는 노트북·태블릿)
let touchDyn = false;
function touchOn() { if (isTouch) return; isTouch = true; touchDyn = true; document.body.classList.add('is-touch'); if (document.pointerLockElement) document.exitPointerLock(); if (M) { $('touch').classList.remove('hidden'); $('keysHelp').classList.add('hidden'); } mouseHint(); }
// 그러다 다시 마우스·키보드를 쓰면 PC 화면으로 돌아온다
function touchOff() { if (!touchDyn) return; isTouch = false; touchDyn = false; document.body.classList.remove('is-touch'); resetJoy(); if (M) { $('touch').classList.add('hidden'); $('keysHelp').classList.remove('hidden'); } mouseHint(); }
const joy = { x: 0, y: 0, id: null, cx: 0, cy: 0, R: 56 };
// float: 조이스틱 동그라미 밖(화면 왼쪽 아래)을 눌렀을 때. 누른 자리로 동그라미가 옮겨 온다.
function startJoy(e, float = false) {
  const el2 = $('joy'); const r = el2.getBoundingClientRect(); joy.R = r.width / 2 || 56;
  if (float) { joy.cx = clamp(e.clientX, joy.R + 4, innerWidth - joy.R - 4); joy.cy = clamp(e.clientY, joy.R + 4, innerHeight - joy.R - 4); el2.style.left = `${joy.cx - joy.R}px`; el2.style.top = `${joy.cy - joy.R}px`; el2.style.bottom = 'auto'; }
  else { joy.cx = r.left + joy.R; joy.cy = r.top + joy.R; }
  joy.id = e.pointerId; el2.classList.add('on'); moveJoy(e);
}
function resetJoy() { joy.id = null; joy.x = joy.y = 0; const el2 = $('joy'); el2.classList.remove('on'); el2.style.left = el2.style.top = el2.style.bottom = ''; $('joyKnob').style.transform = ''; }
function endJoy(e) { if (e.pointerId === joy.id) resetJoy(); }
function moveJoy(e) {
  const R = joy.R; let x = (e.clientX - joy.cx) / R; let y = (e.clientY - joy.cy) / R; const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  // 가운데 조금은 쉬는 구간, 그 밖은 바로 끝까지 가도록 살짝 키운다 (엄지를 끝까지 안 밀어도 달린다)
  const m = Math.min(1, l); const k = m < 0.14 ? 0 : Math.min(1, (m - 0.14) / 0.7) / (m || 1);
  joy.x = x * k; joy.y = y * k; $('joyKnob').style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
}
$('joy').addEventListener('pointerdown', (e) => { e.preventDefault(); lastTouchAt = performance.now(); try { $('joy').setPointerCapture(e.pointerId); } catch { /* 무시 */ } startJoy(e); });
$('joy').addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) moveJoy(e); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('joy').addEventListener(ev, endJoy);
// 단추는 누르는 순간 바로 듣는다 (떼는 순간이 아니라). 손가락이 닿은 채로 미끄러져도 놓치지 않게 붙잡아 둔다.
const tap = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.pointerType !== 'mouse') lastTouchAt = performance.now(); try { $(id).setPointerCapture(e.pointerId); } catch { /* 무시 */ } sfx.unlock(); fn(); });
tap('tAtk', () => { atkHold = true; press('atk'); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('tAtk').addEventListener(ev, () => { atkHold = false; });
tap('tJump', () => (P.onBal ? jumpOff() : press('jump'))); tap('tDash', () => press('dash')); tap('skBtn0', () => press('sk0')); tap('skBtn1', () => press('sk1'));
tap('pickBubble', () => press('pick'));
tap('tGuard', () => { guardHold = true; }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('tGuard').addEventListener(ev, () => { guardHold = false; });

function jump() {
  if (!M || M.ended || !P.alive || P.onBal || matchTime() < 0) return null;
  // 통통 버섯으로 높이 떴을 때 한 번 더 누르면 우산을 편다
  if (!P.ground && P.canGlide && !P.glide && P.y - floorAt(A, P.x, P.z, P.y) > 4) { P.glide = true; P.canGlide = false; P.leap = null; sfx.dodge(); return true; }
  if (P.glide || P.leap || P.plunge || P.stun > 0) return null;
  // 발이 땅에서 막 떨어진 직후(coyote)에도 뛸 수 있고, 착지 직전에 미리 눌러도 닿자마자 뛴다
  if (!P.ground && !(P.coyote > 0)) {
    if (!perk('djump') || P.airJump <= 0 || P.swim) return false;
    P.airJump--; P.vy = 10; sfx.jump(); sfx.dodge(); ringFx(V3(P.x, P.y + 0.1, P.z), '#ffffff', 1.6); burst(V3(P.x, P.y + 0.2, P.z), '#dff4ff', 8, 3); // 이단 점프
    return true;
  }
  P.guard = false; P.vy = 10.5; P.ground = false; P.coyote = 0; sfx.jump();
  return true;
}
function dash() {
  if (!M || M.ended || !P.alive || P.onBal || P.glide || matchTime() < 0 || P.stun > 0) return null;
  if (P.dashCd > 0 || P.leap || P.plunge) return P.dashCd <= 0.4 ? false : null;
  const mv = moveInput(); let dx = mv.x; let dz = mv.z;
  if (!dx && !dz) { dx = Math.sin(P.face); dz = Math.cos(P.face); }
  const l = Math.hypot(dx, dz); P.dx = dx / l; P.dz = dz / l; P.dash = 0.22; P.dashCd = perk('roll') ? 0.5 : 0.9; P.inv = 0.2; P.guard = false;
  P.face = Math.atan2(P.dx, P.dz); P.dashSpd = 24; P.dashHit = null; cancelUse();
  sfx.swing(1);
  return true;
}

// ---------- 입력 예약 ----------
// 누른 순간에 못 쓰는 상태(쿨타임이 조금 남음 · 구르는 중 · 아직 공중)여도 버리지 않고 잠깐 기억했다가, 되는 순간 바로 쓴다.
// 그래서 "눌렀는데 안 나감"이 없다. 값은 남은 기억 시간(초).
const want = { jump: 0, dash: 0, sk0: 0, sk1: 0, bomb: 0, atk: 0, pick: 0 };
const WANT_T = { jump: 0.18, dash: 0.45, sk0: 0.75, sk1: 0.75, bomb: 0.5, atk: 0.4, pick: 0.35 };
const ACTS = { jump: () => jump(), dash: () => dash(), sk0: () => skill(0), sk1: () => skill(1), bomb: () => throwBomb(), atk: () => attack(), pick: () => tryPick() };
function press(a) { const r = ACTS[a](); want[a] = r === false ? WANT_T[a] : 0; return r; }
function runWants(dt) { for (const a in want) if (want[a] > 0) { const r = ACTS[a](); want[a] = r === false ? want[a] - dt : 0; } }
function clearWants() { for (const a in want) want[a] = 0; }
function moveInput() {
  let f = 0; let s = 0;
  if (keys.has('w') || keys.has('arrowup')) f += 1; if (keys.has('s') || keys.has('arrowdown')) f -= 1;
  if (keys.has('d')) s += 1; if (keys.has('a')) s -= 1; // ←→ 방향키는 화면 돌리기 (마우스 없이도 둘러볼 수 있게)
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
  for (const c of A.chests) { if (M.taken.has(c.id) || !chestOpen(c)) continue; const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd && Math.abs(c.y - P.y) < 1.6) { bd = d; nearPick = { id: c.id, x: c.x, y: c.y + 1.3, z: c.z, text: c.star ? '☄️ 별똥별 상자 열기' : '📦 상자 열기', color: c.star ? '#c07bff' : null }; } }
  for (const l of [...A.loot, ...M.drops.values()]) {
    if (M.taken.has(l.id)) continue; const d = Math.hypot(l.x - P.x, l.z - P.z);
    if (d < bd && Math.abs(l.y - P.y) < 1.6) {
      // 소모품은 자리가 있으면 걸어가기만 해도 줍는다
      if (l.item.k === 'u' && P.uses[l.item.u] < USES[l.item.u].max && d < 1.4) { requestTake(l.id); continue; }
      // 무기도 빈 칸이 있으면 걸어가기만 해도 줍는다 (방금 내가 버린 건 빼고)
      if (l.item.k === 'w' && d < 1.3 && P.slots.some((x) => !x) && !String(l.id).startsWith(`${me}:`)) { if (!M.taken.has(l.id) && M.pending !== l.id) M.autoTake = l.id; requestTake(l.id); continue; }
      bd = d; nearPick = { id: l.id, x: l.x, y: l.y + 1.6, z: l.z, text: `${itemIcon(l.item)} ${itemName(l.item)}`, color: itemColor(l.item), tip: l.item.k === 'w' ? weaponTip(l.item) : USES[l.item.u].tip };
    }
  }
}
function weaponTip(it) {
  const W = WEAPONS[it.w]; const dmg = dmgOf(it);
  const full = P.slots.every(Boolean); const cw = curW(); const cd = dmgOf(cw);
  const cmp = full ? (dmg > cd ? ` ▲ 지금 든 ${itemName(cw)}와 바꿈` : ` ▼ 지금 든 ${itemName(cw)}와 바꿈`) : '';
  return `${RARITY[it.r].name} · 공격 ${dmg} · ${W.skills[0].icon} ${W.skills[0].name} ${W.skills[1].icon} ${W.skills[1].name}${cmp}`;
}
function tryPick() { if (!M || !P.alive || P.onBal) return null; if (!nearPick) return false; requestTake(nearPick.id); return true; }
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

// ---------- 막기 ----------
let guardHold = false; // 오른쪽 단추 · X · 폰의 방패 단추를 누르고 있는 동안
function stepGuard(dt) {
  const can = !P.glide && P.ground && !(P.stun > 0) && P.dash <= 0 && !P.leap && !P.plunge && !(P.flurry > 0) && !P.swim && !P.using && P.stance > 0;
  const wantG = (guardHold || keys.has('x')) && can;
  if (P.wasGuard && !P.guard) { P.guardGap = 0; P.guardRest = Math.max(P.guardRest, 0.7); } // 막기를 내렸다 (스킬·구르기로 풀린 것도)
  if (wantG && !P.guard) { P.guard = true; P.guardT = 0; P.parryOk = P.guardGap > 0.45; sfx.sheathe(); } // 막기를 연달아 눌러 대면 쳐내기는 안 된다
  else if (!wantG && P.guard) { P.guard = false; P.guardGap = 0; P.guardRest = Math.max(P.guardRest, 0.7); }
  P.wasGuard = P.guard;
  if (P.guard) {
    P.guardT += dt;
    // 막는 쪽: PC는 화면이 보는 쪽, 폰은 가까운 적 쪽
    if (!isTouch || camLock) P.face = Math.atan2(-Math.sin(cam.yaw), -Math.cos(cam.yaw));
    else { const f = nearestEnemy(9); if (f) { const q = entPos(f); P.face = Math.atan2(q.x - P.x, q.z - P.z); } }
  } else { P.guardGap += dt; P.guardRest = Math.max(0, P.guardRest - dt); if (P.guardRest <= 0) P.stance = Math.min(stanceMax(), P.stance + 28 * dt); }
}
// 막는 자세: 왼팔을 들고 앞에 빛나는 방패가 뜬다 (나·남·봇 모두)
function guardPose(e, dt, stunned) {
  const u = e.mesh.userData; if (!u.gs) return;
  u.gk = (u.gk ?? 0) + ((e.guard ? 1 : 0) - (u.gk ?? 0)) * Math.min(1, dt * 18);
  u.gs.visible = u.gk > 0.05;
  if (u.gs.visible) { const k = u.gk; u.gs.scale.setScalar(0.55 + k * 0.45); u.armL.rotation.x += (-1.4 - u.armL.rotation.x) * k; u.armL.rotation.z += (0.25 - u.armL.rotation.z) * k; u.elbowL.rotation.x += (-1.2 - u.elbowL.rotation.x) * k; }
  if (stunned) { const w = performance.now() / 70; u.head.rotation.z = Math.sin(w) * 0.28; u.torso.rotation.x = 0.3; u.torso.rotation.z = Math.sin(w * 0.5) * 0.12; }
}
// 이름표에 레벨을 붙인다
function setLevelTag(e) {
  if (e.me || !e.label || !e.mesh) return;
  const old = e.label; const lab = makeLabel(e.lv > 1 ? `${e.name} Lv.${e.lv}` : e.name, e.lv >= 5 ? '#ffe68a' : '#ffffff', 'rgba(0,0,0,0.45)');
  lab.position.copy(old.position); lab.scale.copy(old.scale); lab.visible = old.visible;
  e.mesh.remove(old); old.material.map?.dispose(); old.material.dispose(); e.mesh.add(lab); e.label = lab;
}

// ================= 한 프레임 =================
const meMesh = () => M?.ents.get(me)?.mesh;
function stepMe(dt, t) {
  const e = M.ents.get(me); if (!e) return;
  if (P.onBal) {
    const b = balPos(t); P.x = b.x; P.z = b.z; P.y = BAL_Y + 1;
    if (t >= BAL_T || (t > BAL_T / 2 && !overLand(t + 1.2))) jumpOff(true); // 끝까지 안 뛰면 섬 끝자락에서 저절로 뛴다
    e.mesh.visible = false; return;
  }
  P.cd = Math.max(0, P.cd - dt); P.dashCd = Math.max(0, P.dashCd - dt); P.inv = Math.max(0, P.inv - dt); P.skCd[0] = Math.max(0, P.skCd[0] - dt); P.skCd[1] = Math.max(0, P.skCd[1] - dt); P.flurry = Math.max(0, (P.flurry || 0) - dt); P.chillT = Math.max(0, P.chillT - dt);
  P.stun = Math.max(0, P.stun - dt); P.afterDash = Math.max(0, P.afterDash - dt); P.power = Math.max(0, P.power - dt); P.regenT = Math.max(0, P.regenT - dt);
  stepGuard(dt);
  runWants(dt); // 예약해 둔 조작을 되는 순간 바로 쓴다
  const mv = moveInput();
  const st0 = stormAt(t); const inMist = Math.hypot(P.x - st0.cx, P.z - st0.cz) > st0.r;
  const run = (keys.has('shift') || (joy.id != null && mv.l > 0.85)) && !P.guard;
  const spd = P.glide ? 14 : (run ? 10.5 : 7) * (P.using ? 0.45 : 1) * (P.chillT > 0 ? P.chillK : 1) * (P.flurry > 0 ? 0.3 : 1) * (P.swim ? 0.8 : 1) * (1 + 0.1 * perk('swift')) * (P.guard ? 0.45 : 1) * (P.stun > 0 ? 0.25 : 1) * (inMist && perk('mist') ? 1.2 : 1);
  P.run = run && mv.l > 0.1 && !P.glide;
  if ((atkHold || keys.has('f')) && P.cd <= 0 && !want.sk0 && !want.sk1) attack();
  // 숨 고르기 · 살아 있는 동안 조금씩 쌓이는 경험치 · 불씨
  if (perk('regen') && P.regenT <= 0 && P.hp < P.maxHp) { P.hp = Math.min(P.maxHp, P.hp + 3 * dt); P.barT = (P.barT ?? 0) - dt; if (P.barT <= 0) { P.barT = 0.3; renderBars(); } }
  if (!P.glide) { P.xpT = (P.xpT ?? 0) + dt; if (P.xpT >= 3) { P.xpT = 0; gainXp(XP.alive * 3); } }
  for (const [id, b] of M.burns) { if (!b.e.alive) { M.burns.delete(id); continue; } b.left -= dt; b.acc += dt; if (b.acc >= 0.75) { b.acc = 0; const q = entPos(b.e); burst(V3(q.x, q.y + 1, q.z), '#ff8a2a', 5, 3); sendHit(b.e, 4, 0, 0, me, { raw: true }); } if (b.left <= 0) M.burns.delete(id); }
  let vx = mv.x * spd; let vz = mv.z * spd;
  if (P.dash > 0) {
    P.dash -= dt; vx = P.dx * P.dashSpd; vz = P.dz * P.dashSpd; if (P.dash <= 0) P.afterDash = 0.42;
    // 돌진 베기: 지나가는 길에 있는 적을 한 번씩 벤다
    if (P.dashHit) for (const o of enemies(me)) { if (P.dashHit.done.has(o.id)) continue; const q = entPos(o); if (Math.hypot(q.x - P.x, q.z - P.z) - (o.rad ?? 0) < 2.5 && Math.abs(q.y - P.y) < 2.6) { P.dashHit.done.add(o.id); sendHit(o, P.dashHit.dmg, P.dx, P.dz, me, { k: 1.4, big: true, m: 1 }); sfx.hit(1.5); hitMark(); hitStop = 0.07; shake = Math.max(shake, 0.25); } }
  } else if (P.dashHit) P.dashHit = null;
  if (P.leap) { vx = P.leap.vx; vz = P.leap.vz; }
  vx += P.kx; vz += P.kz; P.kx *= Math.exp(-dt * 6); P.kz *= Math.exp(-dt * 6);
  if (mv.l > 0.05 && P.dash <= 0 && !P.leap && !(P.flurry > 0) && !P.guard) { const want = Math.atan2(mv.x, mv.z); let d = want - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * Math.min(1, dt * 14); }
  const prevY = P.y; const wasGround = P.ground;
  P.x += vx * dt; P.z += vz * dt;
  if (P.glide && P.vy <= 0) { P.y -= (P.y - A.hAt(P.x, P.z) > 30 ? 16 : 5.5) * dt; }
  else { P.y += P.vy * dt - 15 * dt * dt; P.vy -= 30 * dt; } // 화면이 느려도 점프 높이가 같다
  const p = { x: P.x, y: P.y, z: P.z }; pushOut(A, p); P.x = clamp(p.x, -MAP_HALF + 4, MAP_HALF - 4); P.z = clamp(p.z, -MAP_HALF + 4, MAP_HALF - 4);
  const g = floorAt(A, P.x, P.z, Math.max(prevY, P.y));
  if (P.y <= g) {
    if (!P.ground && P.vy < -12) e.mesh.userData.land = 1; if (P.glide) { e.mesh.userData.land = 1; sfx.land(); }
    P.y = g; P.vy = 0; P.ground = true; P.glide = false; P.canGlide = false; P.airJump = 1;
    if (P.plunge) { // 내려찍기 착지: 주변을 치고 막기를 깬다
      const L = P.plunge; P.plunge = null; e.mesh.userData.land = 1;
      skillFx('plunge', L.it.r, P.x, P.y, P.z, P.face); ch.send({ t: 'sk', s: 'plunge', r: L.it.r, x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), f: +P.face.toFixed(2) });
      if (hitAround(P.x, P.y, P.z, 3.3, L.dmg, me, { k: 1.6, big: true, hv: 1, m: 1 })) { sfx.hit(1.6); hitMark(); hitStop = 0.09; fovKick = 0.8; }
    }
    if (P.leap) { // 도약 내려찍기 착지
      const L = P.leap; P.leap = null;
      skillFx('leap', L.r, P.x, P.y, P.z, P.face); ch.send({ t: 'sk', s: 'leap', r: L.r, x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), f: +P.face.toFixed(2) });
      if (hitAround(P.x, P.y, P.z, 5.4, L.dmg, me, { k: 1.9, big: true, hv: 1 })) { sfx.hit(1.6); hitMark(); hitStop = 0.1; }
    }
  } else if (wasGround && P.vy <= 0 && P.y - g < 0.6 && !P.glide) { P.y = g; P.vy = 0; P.ground = true; } // 내리막·낮은 턱은 발이 땅에 붙어서 내려간다 (전에는 떠 있는 걸로 쳐서 점프가 안 됐다)
  else P.ground = P.y < g + 0.05;
  if (P.ground) P.coyote = 0.12; else P.coyote = Math.max(0, (P.coyote || 0) - dt);
  // 통통 버섯: 밟으면 높이 튀어 오르고, 공중에서 점프를 누르면 우산을 편다
  if (P.vy <= 0.1) for (const pad of A.pads) { if (Math.abs(P.x - pad.x) > 2 || Math.abs(P.z - pad.z) > 2 || P.y > pad.y + 1.6 || Math.hypot(P.x - pad.x, P.z - pad.z) > 1.85) continue; P.y = pad.y + 0.9; P.vy = 31; P.ground = false; P.coyote = 0; P.glide = false; P.canGlide = true; P.leap = null; P.plunge = null; P.airJump = 1; pad.mesh.userData.squash = 1; sfx.boing(); burst(V3(pad.x, pad.y + 1, pad.z), '#ffd9e4', 10, 5); break; }
  P.swim = P.y <= -2 && g < -2;
  if (P.swim) { if (P.glide) { sfx.splash(); burst(V3(P.x, -1.2, P.z), '#dff4ff', 14, 5); } P.y = -2; P.vy = 0; P.glide = false; P.canGlide = false; P.leap = null; P.plunge = null; P.ground = true; } // 바다에 빠지면 우산을 접고 헤엄친다
  P.speed = Math.hypot(vx, vz);
  if (P.using) { P.using.t += dt; $('useFill').style.width = `${(P.using.t / P.using.need) * 100}%`; if (P.using.t >= P.using.need) finishUse(); }
  // 안개
  const st = st0;
  const out = inMist;
  $('vignette').classList.toggle('on', out);
  if (out && !P.glide) { P.outT += dt; if (P.outT >= 1) { P.outT = 0; P.hp -= st.dps * (perk('mist') ? 0.5 : 1); P.regenT = 4; flash(); sfx.hurt(); if (P.hp <= 0) { P.hp = 0; dieMe(null); } renderBars(); } } else P.outT = 0;
  // 몸
  e.onBal = false; // 내 몸도 "내렸다"고 적어 둔다 (전에는 이게 빠져서, 방장 화면에서 도는 봇들이 방장을 아예 적으로 안 봤다)
  e.mesh.visible = true; e.x = P.x; e.y = P.y; e.z = P.z; e.ry = P.face; e.hp = P.hp; e.sh = P.sh; e.max = P.maxHp; e.lv = P.lv; e.guard = P.guard; e.chill = P.chillT > 0;
  const it = curW(); if (it.w !== e.w || it.r !== e.wr) { e.w = it.w; e.wr = it.r; setWeaponLook(e.mesh, it.w, it.r); }
  e.glide = P.glide; e.air = !P.ground;
  if (P.spin > 0) P.spin = Math.max(0, P.spin - dt * 2.9);
  e.mesh.position.set(P.x, P.y, P.z); e.mesh.rotation.y = P.face + (P.spin > 0 ? (1 - P.spin) * Math.PI * 2 : 0);
  e.mesh.userData.umb.visible = P.glide;
  animateHumanoid(e.mesh, P.glide ? 0 : P.speed, dt, !P.ground && !P.glide);
  if (P.dash > 0) e.mesh.rotation.x = 0; // 구르는 대신 짧게 미끄러진다
  guardPose(e, dt, P.stun > 0);
  chillFx(e, dt);
}
// 얼어서 느려진 사람 발밑에 얼음 가루
function chillFx(e, dt) { if (!e.chill) return; e.chT = (e.chT ?? 0) - dt; if (e.chT <= 0) { e.chT = 0.12; burst(V3(e.x + (Math.random() - 0.5), e.y + 0.3 + Math.random() * 1.4, e.z + (Math.random() - 0.5)), '#9fe8ff', 1, 1); } }
function stepOthers(dt) {
  for (const e of M.ents.values()) {
    if (e.me) continue;
    if (!e.alive || e.onBal) { e.mesh.visible = false; continue; }
    e.mesh.visible = true;
    const k = e.bot && amHost() ? 1 : Math.min(1, dt * (people.size > 9 ? 9 : 14));
    e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; e.z += (e.tz - e.z) * k;
    let d = e.tr - e.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); e.ry += d * Math.min(1, dt * 12);
    const ud = e.mesh.userData; if (ud.spinT > 0) ud.spinT = Math.max(0, ud.spinT - dt * 2.9);
    e.mesh.position.set(e.x, e.y, e.z); e.mesh.rotation.y = e.ry + (ud.spinT > 0 ? (1 - ud.spinT) * Math.PI * 2 : 0);
    if (e.pop > 0) { e.pop = Math.max(0, e.pop - dt * 6); e.mesh.scale.set(1 + e.pop * 0.14, 1 - e.pop * 0.1, 1 + e.pop * 0.14); }
    ud.umb.visible = e.glide;
    animateHumanoid(e.mesh, e.glide ? 0 : e.s, dt, e.air && !e.glide);
    guardPose(e, dt, false);
    const dist = Math.hypot(e.x - camera.position.x, e.z - camera.position.z);
    e.label.visible = dist < 45;
    // 체력바: 가까이 있거나 방금 맞은 사람만
    e.hurtT = Math.max(0, (e.hurtT ?? 0) - dt);
    const showBar = !e.glide && (dist < 26 || (e.hurtT > 0 && dist < 60));
    e.bars.g.visible = showBar;
    if (showBar) { const hf = e.hp / (e.max || 100); setBar(e.bars.hp, hf, 0.11); e.bars.hp.material.color.set(hf > 0.5 ? '#58d068' : hf > 0.25 ? '#ffc23d' : '#ff5a5f'); setBar(e.bars.sh, e.sh / 100, 0.06); }
    chillFx(e, dt);
  }
}
// ---------- 별똥별 보급 ----------
function makeStarChest() {
  const g = makeChest(); g.scale.setScalar(1.3);
  g.userData.glow.material.color.set('#c07bff'); g.userData.glow.scale.set(2.2, 1.6, 1.8);
  const rockM = new THREE.MeshStandardMaterial({ color: '#3a3148', roughness: 0.85, flatShading: true }); const glowM = new THREE.MeshStandardMaterial({ color: '#c9a8ff', emissive: '#7a4dff', emissiveIntensity: 1.6, flatShading: true });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const big = i % 2 === 0; const r = new THREE.Mesh(new THREE.OctahedronGeometry(big ? 0.5 : 0.3, 0), big ? rockM : glowM); r.position.set(Math.cos(a) * 1.5, 0.15, Math.sin(a) * 1.5); r.scale.y = big ? 0.8 : 2; r.rotation.set(a, a * 2, 0); g.add(r); }
  return g;
}
function updateStars(t) {
  for (const st of M.stars) {
    if (M.taken.has(st.id)) continue;
    const left = st.at - t;
    if (!st.warn && left < 14) {
      st.warn = true;
      const g = new THREE.Group(); g.position.set(st.x, st.y, st.z);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 150, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#c07bff', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); beam.position.y = 75; g.add(beam);
      const ring = new THREE.Mesh(new THREE.RingGeometry(5.4, 6, 40), new THREE.MeshBasicMaterial({ color: '#ff5a8a', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.16; g.add(ring);
      g.userData = { ring }; world.add(g); st.beam = g;
      if (left > 0) { announce('☄️ 별똥별이 떨어져요! 지도에서 찾아봐요'); sfx.bell(); }
    }
    if (st.beam) { st.beam.userData.ring.visible = !st.landed; st.beam.userData.ring.scale.setScalar(1 + Math.sin(t * 8) * 0.04); st.beam.children[0].material.opacity = 0.28 + Math.sin(t * 3) * 0.08; }
    if (st.warn && !st.fall && !st.landed && left < 1.6 && left > 0) { st.fall = true; meteorFall(st.x, st.y, st.z, '#c07bff', 6, Math.max(0.1, left), true); }
    if (!st.landed && left <= 0) {
      st.landed = true;
      const m = makeStarChest(); m.position.set(st.x, st.y, st.z); m.rotation.y = st.yaw; world.add(m); M.chestMeshes.set(st.id, m);
      if (left > -3) { // 방금 떨어졌다: 가까이 있으면 다친다
        if (!st.fall) explodeFx(V3(st.x, st.y + 0.6, st.z), '#c07bff', 6, true);
        const hurt = (x, z) => Math.hypot(x - st.x, z - st.z) < 6;
        if (P.alive && !P.onBal && !P.glide && hurt(P.x, P.z)) { const l = Math.hypot(P.x - st.x, P.z - st.z) || 1; takeHit(35, ((P.x - st.x) / l) * 2.2, ((P.z - st.z) / l) * 2.2, null); }
        if (amHost()) for (const b of M.bots) if (b.e.alive && !b.e.onBal && !b.e.glide && hurt(b.e.x, b.e.z)) botHit(b, 35, 0, 0, null);
      }
    }
  }
}
function sendState(dt) {
  M.sendT -= dt;
  if (M.sendT > 0) return;
  M.sendT = people.size > 9 ? 1 / 7 : people.size > 5 ? 1 / 9 : 1 / 12; // 사람이 많으면 덜 자주 보내서 부담을 줄인다
  if (P.alive && M.ents.has(me)) { const it = curW(); ch.send({ t: 'st', x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), r: +P.face.toFixed(2), s: +P.speed.toFixed(1), a: P.ground ? 0 : 1, w: it.w, wr: it.r, hp: Math.ceil(P.hp), sh: Math.ceil(P.sh), b: P.onBal ? 1 : 0, g: P.glide ? 1 : 0, c: P.chillT > 0 ? 1 : 0, mh: P.maxHp, lv: P.lv, gd: P.guard ? 1 : 0 }); }
  if (amHost() && M.bots.length) ch.send({ t: 'bs', l: M.bots.filter((b) => b.e.alive).map((b) => ({ id: b.e.id, x: +b.e.x.toFixed(2), y: +b.e.y.toFixed(2), z: +b.e.z.toFixed(2), r: +b.e.tr.toFixed(2), s: b.e.s, a: b.e.air ? 1 : 0, w: b.e.w, wr: b.e.wr, hp: Math.ceil(b.hp), sh: Math.ceil(b.sh), b: b.e.onBal ? 1 : 0, g: b.e.glide ? 1 : 0, c: b.chillT > 0 ? 1 : 0, mh: b.max, lv: b.e.lv, gd: b.guardT > 0 ? 1 : 0 })) });
}

const tmp = new THREE.Vector3();
let camK = 1;
// 카메라는 벽·건물에만 막힌다 (언덕은 위로 넘어가고, 나무는 그냥 지나친다)
function camBlocked(x, y, z) { for (const o of A.near(x, z)) if (o.box && x > o.x1 - 0.2 && x < o.x2 + 0.2 && z > o.z1 - 0.2 && z < o.z2 + 0.2 && y > o.y0 && y < o.y1) return true; return false; }
const FOV0 = isTouch ? 64 : 58;
function updateCamera(dt, t) {
  // ←→ 방향키로 화면 돌리기 (마우스 없이도 둘러볼 수 있게)
  if (M && !M.ended && P.alive) { const turn = (keys.has('arrowleft') ? 1 : 0) - (keys.has('arrowright') ? 1 : 0); if (turn) cam.yaw += turn * Math.min(dt, 0.05) * 2.3; }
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
    for (let i = 2; i <= 10; i++) { const q = i / 10; const x = fx + (cx - fx) * q; const y = fy + (cy - fy) * q; const z = fz + (cz - fz) * q; if (camBlocked(x, y - 0.25, z)) { k = Math.max(0.12, (i - 1) / 10); break; } }
    camK += (k - camK) * (k < camK ? 1 : Math.min(1, dt * 5));
    cx = fx + (cx - fx) * camK; cy = fy + (cy - fy) * camK; cz = fz + (cz - fz) * camK;
  }
  if (A) cy = Math.max(cy, A.hAt(cx, cz) + 0.9);
  // 카메라가 몸에 바짝 붙으면 내 몸이 화면을 가리지 않게 숨긴다
  if (M && P.alive && !P.onBal) { const mm0 = meMesh(); if (mm0) mm0.visible = Math.hypot(cx - fx, cy - fy, cz - fz) > 1.7; }
  const sx = (Math.random() - 0.5) * shake; const sy = (Math.random() - 0.5) * shake;
  camera.position.set(cx + sx, cy + sy, cz);
  // 어깨 너머로 살짝 오른쪽을 본다 (조준점이 몸에 가리지 않게)
  tmp.set(fx + Math.cos(cam.yaw) * 0.9 * (P.alive && !P.onBal ? 1 : 0), fy, fz - Math.sin(cam.yaw) * 0.9 * (P.alive && !P.onBal ? 1 : 0));
  camera.lookAt(tmp);
  shake = Math.max(0, shake - dt * 1.5);
  sun.position.set(fx + theme.dir[0], fy + theme.dir[1], fz + theme.dir[2]); sun.target.position.set(fx, fy, fz);
  fovKick = Math.max(0, fovKick - dt * 4);
  const fov = FOV0 + (P.alive && P.run ? 5 : 0) + (P.alive && P.dash > 0 ? 8 : 0) + fovKick * 6;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
  // 집 안에 들어가면 지붕을 숨긴다
  if (A) for (const h of A.houses) h.roof.visible = !(fx > h.x1 && fx < h.x2 && fz > h.z1 && fz < h.z2);
}

function updateHud(t) {
  const alive = [...M.ents.values()].filter((e) => e.alive).length;
  $('aliveN').textContent = alive; $('killN').textContent = P.kills;
  const sl = $('slots').children[P.cur]; if (sl && P.alive) sl.style.setProperty('--cd', (P.cd / WEAPONS[curW().w].cd).toFixed(2));
  $('dropBtn').classList.toggle('hidden', !(P.alive && P.onBal && t >= 0 && overLand(t)));
  $('crosshair').classList.toggle('hidden', isTouch || !P.alive || P.onBal);
  for (let i = 0; i < 2; i++) { const b = $(`skBtn${i}`); const c = P.skCd[i]; b.style.setProperty('--cd', c > 0 ? (c / P.skMax[i]).toFixed(3) : '0'); b.classList.toggle('ready', c <= 0); const tx = c > 0 ? String(Math.ceil(c)) : ''; const em = b.querySelector('em'); if (em.textContent !== tx) em.textContent = tx; }
  $('hud').classList.toggle('dead', !P.alive); mouseHint();
  const sg = $('stance'); const sMax = stanceMax(); const showS = P.alive && !P.onBal && t >= 0 && (P.guard || P.stance < sMax - 0.5);
  sg.classList.toggle('hidden', !showS); if (showS) { sg.firstElementChild.style.width = `${clamp((P.stance / sMax) * 100, 0, 100).toFixed(0)}%`; sg.classList.toggle('on', P.guard); sg.classList.toggle('low', P.stance < sMax * 0.3); }
  $('tGuard').classList.toggle('on', P.guard);
  const boss = M.boss; const vp = viewPos(); const bd = boss?.alive ? Math.hypot(boss.x - vp.x, boss.z - vp.z) : 1e9; const showB = t >= 0 && (bd < 28 || (bd < 60 && boss.hp < boss.max));
  $('bossBar').classList.toggle('hidden', !showB); if (showB) { $('bossFill').style.width = `${((boss.hp / boss.max) * 100).toFixed(1)}%`; $('bossBar').classList.toggle('rage', boss.hp < boss.max * 0.4); }
  const vg = $('vignette'); vg.classList.toggle('low', P.alive && P.hp > 0 && P.hp <= 30); vg.classList.toggle('chill', P.alive && P.chillT > 0);
  if (t < 0) { $('center').classList.remove('hidden'); $('center').textContent = `${Math.ceil(-t)}`; $('center').dataset.h = ''; $('stormT').textContent = '-'; return; }
  const st = stormAt(t);
  if (t < BAL_T && P.onBal) { $('center').classList.remove('hidden'); const h = overLand(t) ? `🎈 원하는 곳 위에서 뛰어내려요! <b>${Math.ceil(BAL_T - t)}</b>` : '🎈 곧 섬 위예요…'; if ($('center').dataset.h !== h) { $('center').innerHTML = h; $('center').dataset.h = h; } }
  else if (P.alive && P.canGlide && !P.ground && !P.glide) { $('center').classList.remove('hidden'); $('center').innerHTML = isTouch ? '🪂 <b>⬆</b> 눌러서 우산 펴기' : '🪂 <b>Space</b> 우산 펴기'; $('center').dataset.h = ''; }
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
  timer.update(); const raw = timer.getDelta(); perfWatch(raw);
  // 화면이 느린 컴퓨터(초당 20장 아래)에서도 게임 속 시간이 느려지지 않게, 한 장에 두세 번 나눠서 계산한다
  let dt = Math.min(0.15, raw); const steps = Math.max(1, Math.ceil(dt / 0.05));
  if (M?.slow > 0) { M.slow -= dt; dt *= 0.35; } // 처치·우승 순간은 잠깐 느리게
  if (hitStop > 0) { hitStop -= dt * 2; dt *= 0.3; } // 맞히는 순간 멈칫 (내 조작까지 멈추니까 아주 짧게만)
  if (!M) {
    // 대기 화면: 섬 위를 천천히 돈다
    const a = performance.now() / 20000;
    camera.position.set(Math.sin(a) * 210, 95, Math.cos(a) * 210); camera.lookAt(0, 0, 0);
    renderer.render(scene, camera); return;
  }
  tick(dt, steps);
  renderer.render(scene, camera);
}
// 느린 컴퓨터: 화면이 버벅이면 키도 늦게 먹으니까, 그림 품질을 스스로 낮춰서 속도를 지킨다 (해상도 → 그림자 순서로)
const QUALITY = [1, 0.8, 0.64, 0.5];
const perf = { acc: 0, n: 0, level: 0, before: 0, done: false };
function perfWatch(raw) {
  if (perf.done || !M || M.ended || document.hidden || raw > 0.3 || matchTime() < 1) { perf.acc = 0; perf.n = 0; return; } // 창이 가려졌거나 잠깐 멈춘 건 세지 않는다
  perf.acc += raw; perf.n++;
  if (perf.acc < 2.5) return;
  const fps = perf.n / perf.acc; perf.acc = 0; perf.n = 0;
  // 품질을 낮췄는데도 빨라지지 않았으면 그림 탓이 아니다(절전 모드·30Hz 화면 등): 되돌리고 그만둔다
  if (perf.before && fps < perf.before * 1.12) { setQuality(perf.level - 1); perf.done = true; return; }
  perf.before = 0;
  if (fps < 38 && perf.level < QUALITY.length - 1) { perf.before = fps; setQuality(perf.level + 1); }
}
function setQuality(l) {
  perf.level = l;
  renderer.setPixelRatio(Math.max(0.6, Math.min(window.devicePixelRatio, isTouch ? 1.5 : 2) * QUALITY[l])); resize();
  sun.castShadow = l < 2 && renderer.shadowMap.enabled;
}
function tick(dt, steps = 1) {
  const t = matchTime(); const h = dt / steps;
  for (let i = 0; i < steps && M; i++) {
    if (t >= 0 && !M.ended) {
      if (P.alive) stepMe(h, t);
      if (amHost()) { updateBots(h, t); updateMobs(h, t); }
      sendState(h);
    }
    stepOthers(h); stepMobs(h); updateShots(h); updateFx(h);
  }
  if (!M) return;
  if (t >= 0 && !M.ended) updateStars(t);
  for (const pad of A.pads) { const u = pad.mesh.userData; if (u.squash > 0) { u.squash = Math.max(0, u.squash - dt * 3); u.cap.scale.y = 1 - Math.sin(u.squash * Math.PI) * 0.45; u.cap.position.y = 0.7 - Math.sin(u.squash * Math.PI) * 0.2; } }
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
  attack, skill, throwBomb, jump, jumpOff, overLand, touchOn, touchOff, useItem, selectSlot, tryPick, dash, requestTake, stormAt: (t) => stormAt(t), matchTime, setTheme, renderSlots,
  give(w, r = 0) { const i = P.slots.findIndex((x) => !x); const k = i < 0 ? 0 : i; P.slots[k] = { k: 'w', w, r }; P.cur = k; renderSlots(); },
  skip(sec) { if (M) M.t0 -= sec * 1000; },
  sim(sec, dt = 0.05) { for (let i = 0; i < Math.round(sec / dt) && M; i++) { M.t0 -= dt * 1000; tick(dt); } },
  press, want, perf, setQuality, pickPerk, gainXp, mobHit, DIFF, PERKS, get guardHold() { return guardHold; }, set guardHold(v) { guardHold = Boolean(v); }, takeHit, sendHit,
  perk(id, n = 1) { P.perks[id] = n; if (id === 'tough') P.maxHp = 100 + 25 * n; renderPerks(); renderBars(); }, get camLock() { return camLock; }, get isTouch() { return isTouch; }, joy,
  draw() { renderer.render(scene, camera); },
  tp(x, z) { P.x = x; P.z = z; P.y = A.hAt(x, z) + 1; P.glide = false; P.onBal = false; },
};
