// 온라인 대전 연결: 서버 없이 브라우저끼리 바로 잇는다 (WebRTC, 신호는 공개 nostr 릴레이로 Trystero가 처리).
// 테스트용으로 같은 브라우저 탭끼리만 잇는 방식(?net=local, BroadcastChannel)도 있다.
// vendor/trystero.mjs 만드는 법: trystero@0.27.0을 받아
//   echo "export { joinRoom, getRelaySockets } from 'trystero';" > e.js
//   npx esbuild e.js --bundle --format=esm --minify --target=es2020 --outfile=vendor/trystero.mjs
import { joinRoom, getRelaySockets } from '../../vendor/trystero.mjs?v=2';
import { STUN, probeIce, diagnose } from './netcheck.js?v=1';

// 무기·규칙이 바뀌면 숫자를 올려서 옛 화면을 띄운 사람과 섞이지 않게 한다
const APP_ID = 'seoyulwoo1206.firefly-village.battle.v3';
const params = new URLSearchParams(location.search);
const LOCAL = params.get('net') === 'local';
const RELAY = params.get('relay'); // 테스트용 릴레이 주소
const IS_DEV = ['localhost', '127.0.0.1'].includes(location.hostname);
const STUN_TEST = IS_DEV ? params.get('stun') : null; // 테스트용 STUN 주소 (내 컴퓨터에서만)
// 일부 학교·휴대폰 망에서는 STUN만으로 안 이어진다. 그럴 땐 대신 이어 주는 TURN 서버가 있어야 한다.
// 여기에 { urls, username, credential }을 넣으면 연결에도, 아래 연결 확인에도 함께 쓰인다.
// TURN은 데이터가 그 서버를 거쳐 가서 돈·계정이 필요하고, 비밀번호를 이 파일에 적으면 누구나 볼 수 있으니 주의.
const TURN = [];

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

// 채널 하나 = 같은 이름으로 들어온 사람들끼리 메시지를 주고받는 방
// { id, send(msg, to?), on(fn), onJoin(fn), onLeave(fn), peers(), leave() }
function emitter() {
  const fns = { msg: [], join: [], leave: [], fail: [] };
  return { fns, fire: (k, ...a) => { for (const f of fns[k]) { try { f(...a); } catch (e) { console.error(e); } } } };
}

// ---------- 연결 상태 지켜보기 ----------
// Trystero가 만드는 연결(RTCPeerConnection)을 그대로 쓰되, "상대와 신호를 주고받았는지(tried)"와
// "실제로 이어졌는지(linked)"만 세어 둔다. 신호는 오갔는데 하나도 안 이어지면 네트워크가 직접 연결을 막는 것이다.
const now = () => performance.now() / 1000;
const newStat = () => ({ tried: 0, linked: 0, firstTry: 0 });
const allStat = newStat();
function watchedPeer(stat) {
  return function WatchedPeer(cfg) {
    const pc = new RTCPeerConnection(cfg);
    let tried = false; let linked = false;
    const setRemote = pc.setRemoteDescription.bind(pc);
    pc.setRemoteDescription = (d) => {
      if (!tried) { tried = true; for (const s of [stat, allStat]) { s.tried += 1; s.firstTry ||= now(); } }
      return setRemote(d);
    };
    pc.addEventListener('connectionstatechange', () => {
      if (!linked && pc.connectionState === 'connected') { linked = true; stat.linked += 1; allStat.linked += 1; }
    });
    return pc;
  };
}
const p2pOf = (s) => ({ tried: s.tried, linked: s.linked, wait: s.firstTry ? now() - s.firstTry : 0 });

// 신호 서버(릴레이)가 몇 곳 열려 있는지. 한 곳도 안 열린 채로 흐른 시간(down)도 함께 준다.
const relaySeen = { total: 0, since: 0, polled: 0 };
function relayState() {
  if (LOCAL) return null;
  const t = now();
  if (t - relaySeen.polled > 4) relaySeen.since = 0; // 탭이 뒤에 가 있던 동안은 세지 않는다
  relaySeen.polled = t;
  let socks = [];
  try { socks = Object.values(getRelaySockets()); } catch { /* 아직 준비 전 */ }
  relaySeen.total = Math.max(relaySeen.total, socks.length);
  const open = socks.filter((w) => w?.readyState === 1).length;
  if (!relaySeen.total) return { total: 0, open: 0, down: 0 };
  if (open || !relaySeen.since) relaySeen.since = now();
  return { total: relaySeen.total, open, down: now() - relaySeen.since };
}

// 직접 연결 길 확인은 한 번만 해 두고 돌려쓴다 (다시 확인을 누르면 새로 한다)
let iceP = null;
let iceRes = null;
function checkIce(force = false) {
  if (LOCAL) return Promise.resolve(null);
  if (force || !iceP) {
    iceRes = null;
    const p = probeIce({ stun: STUN_TEST ? [STUN_TEST] : STUN, turn: TURN }).then((r) => { if (iceP === p) iceRes = r; return r; });
    iceP = p;
  }
  return iceP;
}

// 지금 온라인 대전이 왜 안 되는지. 문제가 없으면 null.
// stat을 주면 그 방(채널)에서 상대와 이어졌는지도 본다. p2pWait는 상대를 찾고 나서 기다려 줄 시간(초).
// 방 밖(로비)에서는 내 쪽 길이 막힌 게 확인됐을 때만 "못 이어졌다"를 따진다. 상대 쪽 네트워크 탓일 수도 있어서다.
export function netProblem(stat = null, p2pWait = undefined) {
  if (LOCAL) return null;
  const mineBad = iceRes && (iceRes.udp === 'blocked' || iceRes.udp === 'strict');
  const p2p = stat ? p2pOf(stat) : mineBad ? p2pOf(allStat) : null;
  return diagnose({ online: navigator.onLine, relay: relayState(), ice: iceRes, p2p, turn: TURN.length, p2pWait });
}
// 연결 확인을 시작한다(또는 다시 한다). 끝나면 결과를 돌려준다.
export async function checkNet(force = false) {
  if (force) { relaySeen.since = now(); for (const k of Object.keys(allStat)) allStat[k] = 0; }
  await checkIce(force);
  return netProblem();
}

async function p2pChannel(name, password) {
  const stat = newStat();
  const cfg = { appId: APP_ID, identity: 'none' };
  if (password) cfg.password = password;
  if (RELAY) cfg.relayConfig = { urls: [RELAY], redundancy: 1 };
  if (TURN.length) cfg.turnConfig = TURN;
  if (STUN_TEST) cfg.rtcConfig = { iceServers: [{ urls: STUN_TEST }] };
  if (typeof RTCPeerConnection === 'function') cfg.rtcPolyfill = watchedPeer(stat);
  const room = joinRoom(cfg, name);
  const { fns, fire } = emitter();
  const peers = new Set();
  const failed = new Set(); // 신호는 주고받았지만 끝내 못 이어진 상대
  const act = room.makeAction('m');
  act.onMessage((d, ctx) => fire('msg', d, ctx.peerId));
  room.onPeerJoin(({ peerId }) => { peers.add(peerId); failed.delete(peerId); fire('join', peerId); });
  room.onPeerLeave(({ peerId }) => { peers.delete(peerId); fire('leave', peerId); });
  room.onError((e) => {
    if (e.code === 'peer-connect-failed') { if (!peers.has(e.peerId)) { failed.add(e.peerId); fire('fail', e.peerId); } return; }
    if (e.code !== 'relay-failed') console.warn('[대전 연결]', e.code, e.message);
  });
  const self = await room.getSelf();
  return {
    id: self.peerId,
    send(msg, to = null) { if (!peers.size) return; act.send(msg, to ? { target: to } : undefined).catch(() => {}); },
    on(f) { fns.msg.push(f); },
    onJoin(f) { fns.join.push(f); },
    onLeave(f) { fns.leave.push(f); },
    onFail(f) { fns.fail.push(f); },
    peers: () => [...peers],
    failed: () => failed.size,
    p2p: () => p2pOf(stat),
    problem: (p2pWait) => netProblem(stat, p2pWait),
    leave() { fns.msg.length = fns.join.length = fns.leave.length = fns.fail.length = 0; room.leave().catch(() => {}); },
  };
}

function localChannel(name) {
  const bc = new BroadcastChannel(`fvb:${name}`);
  const id = `L${Math.random().toString(36).slice(2, 10)}`;
  const { fns, fire } = emitter();
  const seen = new Map();
  const post = (o) => bc.postMessage({ ...o, f: id });
  const add = (p) => { const isNew = !seen.has(p); seen.set(p, performance.now()); if (isNew) fire('join', p); };
  bc.onmessage = ({ data: o }) => {
    if (o.f === id || (o.to && o.to !== id)) return;
    if (o.sys === 'join') { add(o.f); post({ sys: 'here', to: o.f }); return; }
    if (o.sys === 'here' || o.sys === 'hb') { add(o.f); return; }
    if (o.sys === 'bye') { if (seen.delete(o.f)) fire('leave', o.f); return; }
    if (!seen.has(o.f)) add(o.f);
    seen.set(o.f, performance.now());
    fire('msg', o.d, o.f);
  };
  const hb = setInterval(() => {
    post({ sys: 'hb' });
    const now = performance.now();
    for (const [p, t] of seen) if (now - t > 5000) { seen.delete(p); fire('leave', p); }
  }, 1000);
  post({ sys: 'join' });
  const bye = () => post({ sys: 'bye' });
  window.addEventListener('beforeunload', bye);
  return {
    id,
    send(msg, to = null) { post({ d: msg, to }); },
    on(f) { fns.msg.push(f); },
    onJoin(f) { fns.join.push(f); },
    onLeave(f) { fns.leave.push(f); },
    onFail() {},
    peers: () => [...seen.keys()],
    failed: () => 0,
    p2p: () => ({ tried: 0, linked: 0, wait: 0 }),
    problem: () => null,
    leave() { clearInterval(hb); bye(); window.removeEventListener('beforeunload', bye); fns.msg.length = fns.join.length = fns.leave.length = 0; bc.close(); },
  };
}

// solo(봇전)는 인터넷이 막혀 있어도 되어야 하니, 연결을 못 만들면 이 탭 안에서만 도는 채널로 바꾼다
export async function openChannel(name, password = null, { solo = false } = {}) {
  if (LOCAL) return localChannel(name);
  if (!solo) return p2pChannel(name, password);
  // 연결 준비가 늦으면 기다리지 않는다. 뒤늦게 만들어진 연결은 바로 닫는다.
  let late = false;
  const p = p2pChannel(name, password);
  p.then((c) => { if (late) c.leave(); }, () => {});
  try {
    return await Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('연결 준비가 늦어요')), 2500))]);
  } catch (e) { late = true; console.warn('[대전 연결] 봇전은 연결 없이 시작해요:', e?.message ?? e); return localChannel(name); }
}

// 공개 방 목록: 모두가 같은 로비 채널에 들어가고, 공개 방의 방장이 2초마다 방 정보를 알린다.
export async function openLobby(onRooms) {
  const ch = await openChannel('lobby');
  const ads = new Map();
  let mine = null;
  const list = () => [...ads.values()].filter((a) => performance.now() - a.at < 7000).sort((a, b) => b.count - a.count);
  ch.on((m, from) => {
    if (m?.t === 'ad' && typeof m.code === 'string') ads.set(m.code, { code: cleanCode(m.code), name: String(m.name ?? '').slice(0, 16), host: String(m.host ?? '').slice(0, 10), count: Number(m.count) || 1, max: Number(m.max) || 8, playing: Boolean(m.playing), from, at: performance.now() });
    else if (m?.t === 'unad') ads.delete(m.code);
    else return;
    onRooms(list());
  });
  ch.onJoin((p) => { if (mine) ch.send({ t: 'ad', ...mine }, p); });
  ch.onLeave((p) => { for (const [k, a] of ads) if (a.from === p) ads.delete(k); onRooms(list()); });
  const tick = setInterval(() => { if (mine) ch.send({ t: 'ad', ...mine }); onRooms(list()); }, 2000);
  return {
    advertise(ad) { mine = ad; ch.send({ t: 'ad', ...ad }); },
    stop() { if (mine) ch.send({ t: 'unad', code: mine.code }); mine = null; },
    close() { this.stop(); clearInterval(tick); ch.leave(); },
    rooms: list,
  };
}
