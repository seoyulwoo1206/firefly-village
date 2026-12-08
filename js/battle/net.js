// 온라인 대전 연결: 서버 없이 브라우저끼리 바로 잇는다 (WebRTC, 신호는 공개 nostr 릴레이로 Trystero가 처리).
// 테스트용으로 같은 브라우저 탭끼리만 잇는 방식(?net=local, BroadcastChannel)도 있다.
import { joinRoom } from '../../vendor/trystero.mjs';

// 무기·규칙이 바뀌면 숫자를 올려서 옛 화면을 띄운 사람과 섞이지 않게 한다
const APP_ID = 'seoyulwoo1206.firefly-village.battle.v2';
const params = new URLSearchParams(location.search);
const LOCAL = params.get('net') === 'local';
const RELAY = params.get('relay'); // 테스트용 릴레이 주소
// 일부 학교·휴대폰 망에서는 STUN만으로 안 이어질 수 있다. 그럴 땐 TURN 서버 주소를 여기에 넣으면 된다.
const TURN = [];

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

// 채널 하나 = 같은 이름으로 들어온 사람들끼리 메시지를 주고받는 방
// { id, send(msg, to?), on(fn), onJoin(fn), onLeave(fn), peers(), leave() }
function emitter() {
  const fns = { msg: [], join: [], leave: [] };
  return { fns, fire: (k, ...a) => { for (const f of fns[k]) { try { f(...a); } catch (e) { console.error(e); } } } };
}

async function p2pChannel(name, password) {
  const cfg = { appId: APP_ID, identity: 'none' };
  if (password) cfg.password = password;
  if (RELAY) cfg.relayConfig = { urls: [RELAY], redundancy: 1 };
  if (TURN.length) cfg.turnConfig = TURN;
  const room = joinRoom(cfg, name);
  const { fns, fire } = emitter();
  const peers = new Set();
  const act = room.makeAction('m');
  act.onMessage((d, ctx) => fire('msg', d, ctx.peerId));
  room.onPeerJoin(({ peerId }) => { peers.add(peerId); fire('join', peerId); });
  room.onPeerLeave(({ peerId }) => { peers.delete(peerId); fire('leave', peerId); });
  room.onError((e) => { if (e.code !== 'relay-failed') console.warn('[대전 연결]', e.code, e.message); else fire('msg', { t: '_relayFail' }, null); });
  const self = await room.getSelf();
  return {
    id: self.peerId,
    send(msg, to = null) { if (!peers.size) return; act.send(msg, to ? { target: to } : undefined).catch(() => {}); },
    on(f) { fns.msg.push(f); },
    onJoin(f) { fns.join.push(f); },
    onLeave(f) { fns.leave.push(f); },
    peers: () => [...peers],
    leave() { fns.msg.length = fns.join.length = fns.leave.length = 0; room.leave().catch(() => {}); },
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
    peers: () => [...seen.keys()],
    leave() { clearInterval(hb); bye(); window.removeEventListener('beforeunload', bye); fns.msg.length = fns.join.length = fns.leave.length = 0; bc.close(); },
  };
}

export function openChannel(name, password = null) {
  return LOCAL ? Promise.resolve(localChannel(name)) : p2pChannel(name, password);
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
