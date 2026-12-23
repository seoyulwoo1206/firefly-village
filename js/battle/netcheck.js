// 온라인 대전이 왜 안 이어지는지 가려내기.
// 대난투는 ① 신호 서버(공개 nostr 릴레이, wss)로 서로를 찾고 ② 브라우저끼리 직접(WebRTC, 주로 UDP) 잇는다.
// 학교·학원 와이파이는 ①이나 ②를 막아 둘 때가 많다. 어느 쪽이 막혔는지 알아내서 알려 주고 봇전으로 안내한다.

// 직접 연결 길 찾기에 쓰는 주소 확인 서버(STUN). Trystero가 기본으로 쓰는 것과 같은 곳이라 새로 닿는 서버는 없다.
export const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];

const SIGNAL_WAIT = 8; // 신호 서버가 이만큼(초) 하나도 안 열리면 막힌 것으로 본다
const P2P_WAIT = 15; // 상대를 찾고도 이만큼(초) 한 명도 안 이어지면 막힌 것으로 본다

// 후보(candidate) 한 줄에서 필요한 것만 꺼낸다
function parseCand(c) {
  const s = String(c?.candidate ?? '');
  const m = /^(?:candidate:)?\S+ \d+ (\S+) \d+ (\S+) (\d+) typ (\S+)/i.exec(s);
  if (!m) return null;
  return { proto: m[1].toLowerCase(), addr: m[2], port: Number(m[3]), type: m[4].toLowerCase() };
}

// 모은 후보로 "직접 연결 길"이 어떤지 판단한다
//  ok     : 바깥에서 보이는 내 주소를 알아냄 → 직접 연결할 수 있다
//  strict : 주소는 알아냈지만 보낼 때마다 포트가 바뀜(대칭 NAT) → 상대에 따라 안 이어진다
//  blocked: 주소 확인 서버의 답이 없음(UDP 차단) → 다른 네트워크의 친구와는 못 잇는다
export function judgeIce(cands) {
  const list = cands.map(parseCand).filter(Boolean);
  const udp = list.filter((c) => c.proto === 'udp');
  const hosts = udp.filter((c) => c.type === 'host').length;
  const srflx = udp.filter((c) => c.type === 'srflx');
  const relay = list.some((c) => c.type === 'relay');
  const ports = new Map();
  for (const c of srflx) { if (!ports.has(c.addr)) ports.set(c.addr, new Set()); ports.get(c.addr).add(c.port); }
  const strict = [...ports.values()].some((p) => p.size > Math.max(1, hosts));
  const udpState = relay ? 'ok' : !srflx.length ? 'blocked' : strict ? 'strict' : 'ok';
  return { rtc: true, udp: udpState, relay, hosts, srflx: srflx.length, any: list.length };
}

// 실제로 길 찾기를 한 번 해 본다 (3~4초). 아무 데도 연결하지는 않는다.
export async function probeIce({ stun = STUN, turn = [], ms = 4000 } = {}) {
  if (typeof RTCPeerConnection !== 'function') return { rtc: false, udp: 'none', relay: false, hosts: 0, srflx: 0, any: 0 };
  let pc = null;
  try {
    pc = new RTCPeerConnection({ iceServers: [...stun.map((urls) => ({ urls })), ...turn] });
    const cands = [];
    const done = new Promise((res) => {
      let extra = null;
      const t = setTimeout(res, ms);
      pc.addEventListener('icecandidate', (e) => {
        if (!e.candidate) { clearTimeout(t); res(); return; }
        cands.push(e.candidate);
        // 바깥 주소를 하나 알아냈으면 다른 서버의 답을 조금만 더 기다리고 끝낸다
        const c = parseCand(e.candidate);
        if (c && (c.type === 'srflx' || c.type === 'relay') && !extra) extra = setTimeout(() => { clearTimeout(t); res(); }, 700);
      });
    });
    pc.createDataChannel('probe');
    await pc.setLocalDescription(await pc.createOffer());
    await done;
    return judgeIce(cands);
  } catch (e) {
    console.warn('[대전 연결 확인]', e);
    return { rtc: false, udp: 'none', relay: false, hosts: 0, srflx: 0, any: 0 };
  } finally {
    try { pc?.close(); } catch { /* 이미 닫힘 */ }
  }
}

const TIP_MOVE = '집 와이파이나 휴대폰 데이터(핫스팟)로 바꾸면 될 수 있어요.';
const TIP_BOT = '지금은 봇과 겨루는 봇전을 해 보세요. 봇전은 인터넷이 막혀 있어도 돼요.';

// 모은 사실로 플레이어에게 보여 줄 안내를 정한다. 문제가 없으면 null.
// facts = { online, relay: { total, open, down(초) } | null, ice: probeIce() 결과 | null, p2p: { tried, linked, wait(초) } | null, turn: TURN 서버 수, p2pWait? }
// level: 'block'(온라인 대전을 못 함) | 'warn'(안 이어질 수 있음)
export function diagnose(f) {
  if (f.online === false) {
    return { code: 'offline', level: 'block', title: '📡 인터넷이 끊겨 있어요', why: '온라인 대전은 인터넷이 이어져 있어야 해요.', tip: TIP_BOT, detail: 'navigator.onLine = false' };
  }
  if (f.ice && f.ice.rtc === false) {
    return { code: 'nortc', level: 'block', title: '🚧 이 브라우저에서는 온라인 대전을 할 수 없어요', why: '브라우저끼리 직접 잇는 기능(WebRTC)이 꺼져 있거나 없어요.', tip: `크롬·엣지·사파리 최신 버전으로 열어 보세요. ${TIP_BOT}`, detail: 'RTCPeerConnection 없음' };
  }
  const r = f.relay;
  if (r && r.total > 0 && r.open === 0 && r.down >= SIGNAL_WAIT) {
    return {
      code: 'signal', level: 'block', title: '🚧 이 네트워크에서는 온라인 대전이 안 이어져요',
      why: `방을 찾아 주는 신호 서버 ${r.total}곳에 한 곳도 닿지 못했어요. 학교·학원 와이파이가 이런 연결을 막아 둘 때가 많아요.`,
      tip: `${TIP_MOVE} ${TIP_BOT}`, detail: `신호 서버(wss) 0/${r.total} 연결`,
    };
  }
  const turnNote = f.turn ? '' : ' 대난투에는 대신 이어 주는 중계 서버(TURN)가 아직 없어서 돌아갈 길이 없어요.';
  const iceBad = f.ice && (f.ice.udp === 'blocked' || f.ice.udp === 'strict');
  const iceWhy = !f.ice ? '' : f.ice.udp === 'blocked' ? 'UDP 차단(STUN 응답 없음)' : f.ice.udp === 'strict' ? '대칭 NAT(포트가 매번 바뀜)' : 'STUN 응답 있음';
  const p = f.p2p;
  if (p && p.tried > 0 && p.linked === 0 && p.wait >= (f.p2pWait ?? P2P_WAIT)) {
    return {
      code: 'p2pfail', level: 'block', title: '🚧 상대를 찾았지만 연결이 막혔어요',
      why: (iceBad ? '이 네트워크가 게임끼리 직접 잇는 길을 막고 있어요. 학교·학원 와이파이에서 자주 그래요.' : '나나 상대 쪽 네트워크(학교 와이파이, 일부 휴대폰 데이터)가 게임끼리 직접 잇는 길을 막는 것 같아요.') + turnNote,
      tip: `${TIP_MOVE} ${TIP_BOT}`, detail: `신호는 주고받음, 직접 연결 0/${p.tried}${iceWhy ? `, ${iceWhy}` : ''}, TURN ${f.turn ? '있음' : '없음'}`,
    };
  }
  if (iceBad) {
    return {
      code: f.ice.udp === 'blocked' ? 'udp' : 'strict', level: 'warn', title: '⚠️ 이 네트워크에서는 친구와 안 이어질 수 있어요',
      why: (f.ice.udp === 'blocked' ? '이 네트워크가 게임끼리 직접 잇는 길(UDP)을 막고 있어요. 학교·학원 와이파이에서 자주 그래요.' : '이 네트워크는 바깥 주소를 자꾸 바꿔서(대칭 NAT) 게임끼리 직접 잇기 어려워요.') + turnNote,
      tip: `같은 와이파이에 있는 친구끼리는 될 수도 있어요. 안 되면 ${TIP_MOVE} ${TIP_BOT}`, detail: `${iceWhy}, TURN ${f.turn ? '있음' : '없음'}`,
    };
  }
  return null;
}
