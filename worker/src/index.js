// 반딧불 시 "모두의 Claude" 중계 서버 (Cloudflare Worker)
//
// 게임(공개 사이트)에는 API 키를 둘 수 없어서, 키는 이 서버의 비밀 값(ANTHROPIC_API_KEY)에만 둔다.
// 게임은 키 없이 이 서버로 요청을 보내고, 서버가 키를 붙여 Claude에 대신 물어본다.
// 크레딧이 금방 바닥나지 않게 지키는 것들:
//   · 허용한 사이트(ALLOWED_ORIGINS)에서 온 요청만 받는다
//   · 모델·최대 길이·생각 깊이는 서버가 정한다 (보낸 쪽이 못 바꾼다)
//   · 반딧불 시의 요청 모양(시스템 글 + 한 마디 + 답 형식)만 받는다
//   · 사람(기기 또는 로그인 계정)마다, 인터넷 주소(IP)마다 하루 횟수 제한
//   · 하루에 쓸 돈(DAILY_USD)과 전체 예산(TOTAL_USD)을 넘으면 멈춘다
// 한도 숫자는 wrangler.jsonc의 vars에서 바꾼다.
import { DurableObject } from 'cloudflare:workers';

// 100만 토큰당 달러 [입력, 출력]. 모르는 모델은 가장 비싼 값으로 넉넉히 센다.
const PRICE = {
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-sonnet-5-5': [2, 10],
  'claude-opus-5-5': [4, 20],
  'claude-fable-5-2': [8, 40],
};
const priceOf = (model) => PRICE[Object.keys(PRICE).find((k) => String(model).startsWith(k))] ?? PRICE['claude-fable-5-2'];

// 요청 종류마다 서버가 정하는 값. design(건물 설계)은 답이 길어서 따로 센다.
const KINDS = {
  npc: { effort: 'low', max_tokens: 3000 },
  story: { effort: 'low', max_tokens: 3000 },
  design: { effort: 'medium', max_tokens: 10000 },
};
const MAX_SYSTEM = 24000; // 글자 수
const MAX_USER = 12000;
const MAX_SCHEMA = 16000;
const MARK = '반딧불 시'; // 게임이 보내는 시스템 글에는 꼭 들어 있다

const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : d);
function limits(env) {
  return {
    device: num(env.PER_DEVICE_DAY, 30), user: num(env.PER_USER_DAY, 50), ip: num(env.PER_IP_DAY, 200),
    design: num(env.DESIGN_PER_DAY, 5), daily: num(env.DAILY_USD, 0.6), total: num(env.TOTAL_USD, 19),
  };
}
// 한국 시간 기준 날짜 (자정에 횟수가 다시 채워진다)
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// IP는 그대로 저장하지 않고 날짜와 섞어 지문만 남긴다. IPv6는 앞 64비트(한 집·한 학교)로 묶는다.
async function ipKey(request, day) {
  let ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (ip.includes(':')) ip = ip.split(':').slice(0, 4).join(':');
  return `i:${(await sha(`${ip}|${day}`)).slice(0, 20)}`;
}

function allowedOrigin(request, env) {
  const origin = request.headers.get('origin') ?? '';
  const list = String(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.includes(origin) ? origin : '';
}
function cors(origin, request) {
  return {
    'access-control-allow-origin': origin,
    vary: 'Origin',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': request.headers.get('access-control-request-headers') ?? 'content-type',
    'access-control-expose-headers': 'x-fv-left, x-fv-design-left, x-should-retry, request-id',
    'access-control-max-age': '86400',
  };
}
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
// Anthropic 오류와 같은 모양으로 돌려준다(게임 쪽 SDK가 그대로 읽는다). why: off·budget·busy·limit·design·bad
const refuse = (status, why, message, headers) => json({ type: 'error', error: { type: `fv_${why}`, message } }, status, { 'x-should-retry': 'false', ...headers });

const WHY_TEXT = {
  off: '모두의 Claude가 아직 준비되지 않았어요.',
  budget: '모두의 Claude 크레딧을 다 썼어요.',
  busy: '오늘 모두의 Claude 분량을 다 썼어요. 내일 다시 채워져요.',
  limit: '오늘 내 횟수를 다 썼어요. 내일 다시 채워져요.',
  design: '오늘 건물 설계 횟수를 다 썼어요. 내일 다시 채워져요.',
};
const WHY_STATUS = { off: 503, budget: 503, busy: 429, limit: 429, design: 429 };

// 로그인한 사람은 계정 기준으로 센다(기기를 바꾸거나 저장을 지워도 같은 횟수). 로그인 확인은 Back4App에 물어본다.
async function whoIs(request, env, meter, day, ipk) {
  const dev = request.headers.get('x-fv-device') ?? '';
  if (!/^[A-Za-z0-9-]{8,64}$/.test(dev)) return null;
  const device = `d:${dev}`;
  const token = request.headers.get('x-fv-session') ?? '';
  if (!token || token.length > 200 || !env.PARSE_APP_ID || !env.PARSE_JS_KEY) return { id: device, user: false };
  const h = (await sha(token)).slice(0, 32);
  const seen = await meter.session(h, day, ipk);
  if (seen.known) return seen.uid ? { id: `u:${seen.uid}`, user: true } : { id: device, user: false };
  if (!seen.check) return { id: device, user: false };
  let uid = '';
  try {
    const res = await fetch(`${env.PARSE_URL ?? 'https://parseapi.back4app.com'}/users/me`, {
      headers: { 'X-Parse-Application-Id': env.PARSE_APP_ID, 'X-Parse-Javascript-Key': env.PARSE_JS_KEY, 'X-Parse-Session-Token': token },
    });
    if (res.ok) uid = String((await res.json()).objectId ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
    else if (res.status >= 500) return { id: device, user: false }; // 서버 문제면 기억하지 않는다
  } catch { return { id: device, user: false }; }
  await meter.remember(h, uid);
  return uid ? { id: `u:${uid}`, user: true } : { id: device, user: false };
}

// 게임이 보낸 몸통에서 필요한 것만 골라 새로 만든다. 모양이 다르면 null.
function cleanBody(body, kind, model) {
  const sys = typeof body?.system === 'string' ? body.system : Array.isArray(body?.system) && body.system.length === 1 && body.system[0]?.type === 'text' ? body.system[0].text : null;
  if (typeof sys !== 'string' || sys.length > MAX_SYSTEM || !sys.includes(MARK)) return null;
  const m = Array.isArray(body.messages) && body.messages.length === 1 ? body.messages[0] : null;
  if (!m || m.role !== 'user' || typeof m.content !== 'string' || !m.content || m.content.length > MAX_USER) return null;
  const fmt = body.output_config?.format;
  if (fmt?.type !== 'json_schema' || typeof fmt.schema !== 'object' || !fmt.schema || JSON.stringify(fmt.schema).length > MAX_SCHEMA) return null;
  const k = KINDS[kind];
  return {
    model,
    max_tokens: k.max_tokens,
    system: [{ type: 'text', text: sys, cache_control: { type: 'ephemeral' } }],
    output_config: { effort: k.effort, format: { type: 'json_schema', schema: fmt.schema } },
    messages: [{ role: 'user', content: m.content }],
  };
}

function costOf(model, usage) {
  const [pin, pout] = priceOf(model);
  const u = usage ?? {};
  const input = (u.input_tokens ?? 0) + 1.25 * (u.cache_creation_input_tokens ?? 0) + 0.1 * (u.cache_read_input_tokens ?? 0);
  return (input * pin + (u.output_tokens ?? 0) * pout) / 1e6;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = allowedOrigin(request, env);
    if (request.method === 'OPTIONS') return origin ? new Response(null, { status: 204, headers: cors(origin, request) }) : new Response(null, { status: 403 });
    if (url.pathname === '/' && request.method === 'GET') return new Response('반딧불 시 · 모두의 Claude 중계 서버예요. 게임 안에서만 쓸 수 있어요.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (!origin) return refuse(403, 'bad', '반딧불 시 게임 안에서만 쓸 수 있어요.');
    const H = cors(origin, request);
    const L = limits(env);
    const model = env.MODEL || 'claude-haiku-5-5';
    const meter = env.METER.getByName('main');
    const day = today();

    if (url.pathname === '/status' && request.method === 'GET') {
      if (!env.ANTHROPIC_API_KEY) return json({ on: false, why: 'off' }, 200, H);
      const ipk = await ipKey(request, day);
      const who = await whoIs(request, env, meter, day, ipk);
      if (!who) return refuse(400, 'bad', '기기 번호가 없어요.', H);
      const s = await meter.peek({ day, who: who.id, ipk, limit: who.user ? L.user : L.device, L });
      return json({ on: !s.why, why: s.why ?? '', left: s.left, limit: who.user ? L.user : L.device, design_left: s.designLeft, user: who.user, pool: s.pool, model }, 200, H);
    }

    if (url.pathname !== '/v1/messages' || request.method !== 'POST') return refuse(404, 'bad', '없는 주소예요.', H);
    if (!env.ANTHROPIC_API_KEY) return refuse(503, 'off', WHY_TEXT.off, H);
    const kind = request.headers.get('x-fv-kind') ?? '';
    if (!KINDS[kind]) return refuse(400, 'bad', '요청 종류가 없어요.', H);
    if (Number(request.headers.get('content-length') ?? 0) > 120000) return refuse(413, 'bad', '요청이 너무 커요.', H);
    let raw;
    try { raw = await request.text(); } catch { return refuse(400, 'bad', '요청을 읽지 못했어요.', H); }
    if (raw.length > 120000) return refuse(413, 'bad', '요청이 너무 커요.', H);
    let parsed;
    try { parsed = JSON.parse(raw); } catch { return refuse(400, 'bad', '요청을 읽지 못했어요.', H); }
    const body = cleanBody(parsed, kind, model);
    if (!body) return refuse(400, 'bad', '반딧불 시의 요청 모양이 아니에요.', H);

    const ipk = await ipKey(request, day);
    const who = await whoIs(request, env, meter, day, ipk);
    if (!who) return refuse(400, 'bad', '기기 번호가 없어요.', H);
    const limit = who.user ? L.user : L.device;
    const pass = await meter.begin({ day, who: who.id, ipk, kind, limit, L });
    if (!pass.ok) return refuse(WHY_STATUS[pass.why], pass.why, WHY_TEXT[pass.why], H);
    const HL = { ...H, 'x-fv-left': String(pass.left), 'x-fv-design-left': String(pass.designLeft) };

    let up;
    try {
      up = await fetch(`${env.UPSTREAM || 'https://api.anthropic.com'}/v1/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2026-10-21' },
        body: JSON.stringify(body),
      });
    } catch {
      return refuse(502, 'bad', 'Claude에 연결하지 못했어요.', HL);
    }
    const text = await up.text();
    if (up.ok) {
      let usd = 0;
      try { const msg = JSON.parse(text); usd = costOf(msg.model ?? model, msg.usage); } catch { usd = costOf(model, { input_tokens: 8000, output_tokens: KINDS[kind].max_tokens }); }
      ctx.waitUntil(meter.charge(day, usd));
      return new Response(text, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...HL } });
    }
    // 키가 틀렸거나 크레딧이 떨어졌으면 게임이 조용히 체험 모드로 돌아가게 "꺼짐"으로 알린다 (자세한 내용은 로그에만)
    console.log('upstream', up.status, text.slice(0, 300));
    if (up.status === 401 || up.status === 403 || (up.status === 400 && /credit balance/i.test(text))) return refuse(503, up.status === 400 ? 'budget' : 'off', up.status === 400 ? WHY_TEXT.budget : WHY_TEXT.off, HL);
    return refuse(up.status === 429 || up.status === 529 ? 429 : 502, 'bad', 'Claude가 지금 바빠요. 잠깐 뒤에 다시 해 주세요.', HL);
  },
};

// 횟수와 쓴 돈을 세는 곳. 하나뿐이라 여러 요청이 동시에 와도 숫자가 꼬이지 않는다.
export class Meter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS c (day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, k))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS spend (k TEXT PRIMARY KEY, v REAL NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sess (h TEXT PRIMARY KEY, uid TEXT NOT NULL, exp INTEGER NOT NULL)');
    this.cleaned = '';
  }

  count(day, k) { return this.sql.exec('SELECT n FROM c WHERE day = ? AND k = ?', day, k).toArray()[0]?.n ?? 0; }
  bump(day, k) { this.sql.exec('INSERT INTO c (day, k, n) VALUES (?, ?, 1) ON CONFLICT (day, k) DO UPDATE SET n = n + 1', day, k); }
  spent(k) { return this.sql.exec('SELECT v FROM spend WHERE k = ?', k).toArray()[0]?.v ?? 0; }

  // 지금 쓸 수 있는지와 남은 횟수 (세지는 않는다)
  peek({ day, who, ipk, limit, L, kind = '' }) {
    const total = this.spent('total');
    const pool = Math.max(0, Math.round(100 * (1 - total / L.total)));
    const used = this.count(day, who);
    const left = Math.max(0, Math.min(limit - used, L.ip - this.count(day, ipk)));
    const designLeft = Math.max(0, Math.min(left, L.design - this.count(day, `x:${who}`)));
    let why;
    if (total >= L.total) why = 'budget';
    else if (this.spent(`day:${day}`) >= L.daily) why = 'busy';
    else if (left <= 0) why = 'limit';
    else if (kind === 'design' && designLeft <= 0) why = 'design';
    return { why, left, designLeft, pool };
  }

  // 한 번 쓰기: 한도 안이면 세고 통과
  begin({ day, who, ipk, kind, limit, L }) {
    if (this.cleaned !== day) { // 하루에 한 번 옛 기록 지우기
      this.cleaned = day;
      this.sql.exec('DELETE FROM c WHERE day < ?', day);
      this.sql.exec("DELETE FROM spend WHERE k LIKE 'day:%' AND k < ?", `day:${day}`);
      this.sql.exec('DELETE FROM sess WHERE exp < ?', Date.now());
    }
    const s = this.peek({ day, who, ipk, limit, L, kind });
    if (s.why) return { ok: false, why: s.why };
    this.bump(day, who); this.bump(day, ipk);
    if (kind === 'design') this.bump(day, `x:${who}`);
    return { ok: true, left: s.left - 1, designLeft: Math.max(0, Math.min(s.left - 1, s.designLeft - (kind === 'design' ? 1 : 0))) };
  }

  charge(day, usd) {
    if (!(usd > 0)) return;
    for (const k of ['total', `day:${day}`]) this.sql.exec('INSERT INTO spend (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = v + excluded.v', k, usd);
  }

  // 로그인 확인 기억 (하루 동안). 처음 보는 토큰은 IP마다 하루 20번까지만 Back4App에 물어본다.
  session(h, day, ipk) {
    const row = this.sql.exec('SELECT uid, exp FROM sess WHERE h = ?', h).toArray()[0];
    if (row && row.exp > Date.now()) return { known: true, uid: row.uid };
    const vk = `v:${ipk}`;
    if (this.count(day, vk) >= 20) return { known: false, check: false };
    this.bump(day, vk);
    return { known: false, check: true };
  }
  remember(h, uid) {
    this.sql.exec('INSERT INTO sess (h, uid, exp) VALUES (?, ?, ?) ON CONFLICT (h) DO UPDATE SET uid = excluded.uid, exp = excluded.exp', h, uid, Date.now() + (uid ? 24 : 1) * 3600e3);
  }
}
