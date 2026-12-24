// 주민 대화 평가의 공통 부품. Node(cli.mjs)와 브라우저(index.html)가 같이 쓴다.
// 하는 일: ① 게임 코드(js/ai.js)가 Claude에게 실제로 보내는 글을 가로채서 모으고 ② 답을 채점하고(사실·말투) ③ 한 번에 드는 돈을 센다.
import { QUESTIONS, CATS } from './questions.mjs';
import { DUNGEONS, ITEM_SOURCE, RANKS, STATS, RESIDENTS as NOW_RESIDENTS } from '../../js/data.js';
import { GATES, ISLANDS, HARBORS, SKY, REEF } from '../../js/world.js';
import { PLACES } from '../../js/city.js';
import { EVENTS, eventsOn } from '../../js/events.js';

export { QUESTIONS, CATS };

// 100만 토큰당 달러. read: 캐시에서 읽을 때의 배수, 캐시에 쓸 때는 1.25배 (2026-12 기준, 바뀌면 여기만 고친다)
export const PRICE = {
  'claude-haiku-5-5': { name: 'Haiku 5.5 (모두의 Claude)', in: 0.1, out: 0.5, read: 0.1 },
  'claude-sonnet-5-5': { name: 'Sonnet 5.5', in: 2, out: 10, read: 0.05 },
  'claude-opus-5-5': { name: 'Opus 5.5 (내 키 기본)', in: 4, out: 20, read: 0.05 },
  'claude-fable-5-2': { name: 'Fable 5.2', in: 8, out: 40, read: 0.025 },
};
const CACHE_WRITE = 1.25;
// 키 없이 어림할 때 쓰는 값: 한글은 한 글자에 약 1토큰, 답은 생각 포함 약 300토큰으로 본다. 진짜 값은 --live로 잰다
export const GUESS = { tokensPerChar: 1.0, outTokens: 300 };

// ---------- 게임 상황 꾸미기 (main.js의 playerSummary·finderList와 같은 모양) ----------
const timeName = (h) => (h < 6 ? '새벽' : h < 12 ? '아침' : h < 18 ? '낮' : '밤');
const hourText = (h) => `${h % 24 < 6 ? '새벽 ' : h % 24 >= 18 ? '밤 ' : h % 24 >= 12 ? '낮 ' : '아침 '}${h % 24 > 12 ? (h % 24) - 12 : h % 24}시`;
const eventsToday = (day) => eventsOn(day).map((id) => EVENTS.find((E) => E.id === id)).map((E) => `${E.icon} ${E.name} (${hourText(E.from)} ~ ${hourText(E.to)}, ${E.id === 'merchant' ? HARBORS[0].name : E.where})`).join(' / ') || null;

// 지도에서 안내할 수 있는 곳 이름 (게임의 finderList와 같은 차례)
export function allPlaces() {
  const list = [];
  for (const p of Object.values(PLACES)) if (!p.home || p.id === 'home') list.push(p.name);
  list.push('파쿠르 놀이터', '연못 낚시터', '바다 부두', ...HARBORS.map((H) => H.name), SKY.name, REEF.name);
  for (const I of ISLANDS) list.push(I.name, ...I.pois.map((p) => p.name));
  list.push('내 집터', '속삭임 숲', '돌무지 언덕', '내 차', '전차');
  for (const id of [...Object.keys(GATES), SKY.id]) if (DUNGEONS[id]) list.push(DUNGEONS[id].name);
  list.push(...NOW_RESIDENTS.map((r) => r.name), '달맞이 공원 망원경', '꼬리별 쉼터', ...Object.keys(ITEM_SOURCE));
  return [...new Set(list)];
}

export function makeCase(q, residents) {
  const r = residents.find((x) => x.id === q.who);
  const level = q.level ?? 1; const day = q.day ?? 4; const hour = q.hour ?? 14;
  const stat = Math.max(1, Math.round(level * 0.6));
  const player = {
    day, time: `${timeName(hour)} ${hour}시`, level, title: RANKS[Math.min(RANKS.length - 1, Math.floor(level / 5))].name, coins: 40 + level * 25,
    stats: Object.fromEntries(Object.values(STATS).map((S) => [S.name, stat])), sword: level >= 6 ? '강철 검' : '나무 검', where: '반딧불 광장',
    inventory: { 나무: 2, 도토리빵: 1 }, dungeons_cleared: [], buildings: [], main_quest: null, neighbor_requests: [], today_story: null, pet: null,
    treasure: { found: '0/42', rumor: '' }, events: { today: eventsToday(day) },
  };
  return {
    npc: { id: r.id, name: r.name, kind: r.kind, job: r.job, lines: r.lines, persona: r.persona, friendship: 2, history: [], quest: null },
    player, message: q.text, intent: q.intent ?? '', places: allPlaces(), ctx: { lv: level, sea: level >= 3, night: hour >= 20 || hour < 6, avoid: [] },
  };
}

// ---------- 게임 코드 불러오기 ----------
// base: 게임 폴더(또는 주소). 수정 전 폴더를 주면 수정 전 코드가 그대로 돈다
export async function loadTree(base) {
  const [ai, data] = await Promise.all([import(`${base}/js/ai.js`), import(`${base}/js/data.js`)]);
  const guide = await import(`${base}/js/guide.js?v=${/guide\.js\?v=([\d.]+)/.exec(String(await readText(`${base}/js/ai.js`)))?.[1] ?? ''}`).catch(() => null); // 수정 전 코드에는 없다
  return { base, npcTalk: ai.npcTalk, residents: data.RESIDENTS, guideText: guide?.guideText ?? null };
}
// 파일이든 주소든 글로 읽기 (Node와 브라우저 둘 다)
async function readText(url) {
  if (url.startsWith('file:')) { const { readFile } = await import('node:fs/promises'); return readFile(new URL(url), 'utf8'); }
  return (await fetch(url)).text();
}
// 보내는 글에서 [마을 안내] 부분만 (수정 전에는 뒤에 규칙이 이어졌고, 지금은 맨 끝에 있다. 이름을 바꾸기 전 baseline은 [도시 안내])
export const guidePart = (system) => { const i = system.search(/\[(마을|도시) 안내\]/); if (i < 0) return ''; const j = system.indexOf('\n\n', i); return system.slice(i, j < 0 ? undefined : j); };

// 정해진 씨앗으로 도는 난수 (체험 모드 답이 돌릴 때마다 같게)
function seeded(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
async function withRandom(seed, fn) { const keep = Math.random; Math.random = seeded(seed); try { return await fn(); } finally { Math.random = keep; } }

// 체험 모드(키 없음)의 답
export async function mockAnswer(tree, q, i = 0) {
  const c = makeCase(q, tree.residents);
  return withRandom(1000 + i, () => tree.npcTalk({ ...c }));
}

// Claude에게 보내는 글을 가로챈다: 가짜 키로 부르고, 나가는 요청을 붙잡아 몸통만 돌려준다 (밖으로는 아무것도 안 나간다)
export async function captureRequest(tree, q, model = 'claude-haiku-5-5') {
  const c = makeCase(q, tree.residents);
  const keep = globalThis.fetch; let body = null;
  globalThis.fetch = async (url, init) => {
    body = JSON.parse(typeof init?.body === 'string' ? init.body : await new Response(init?.body).text());
    const fake = { id: 'msg_eval', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: '{"line":""}' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } };
    return new Response(JSON.stringify(fake), { status: 200, headers: { 'content-type': 'application/json', 'request-id': 'req_eval' } });
  };
  try { await tree.npcTalk({ ...c, apiKey: 'eval-offline-not-a-key', model }); } finally { globalThis.fetch = keep; }
  if (!body) throw new Error('요청을 붙잡지 못했어요');
  const system = (Array.isArray(body.system) ? body.system : [{ text: body.system }]).map((b) => b.text).join('\n\n');
  return { system, user: body.messages[0].content, schema: body.output_config?.format?.schema ?? null };
}

// ---------- 채점 ----------
const clean = (line) => String(line ?? '').replace(/"[^"]*"|“[^”]*”|\([^)]*\)/g, ' ');
const sentences = (line) => clean(line).split(/[.!?…~]+/).map((s) => s.trim()).filter((s) => [...s].length >= 3);
const POLITE = /(요|니다|세요|지요|죠|랍니다|니까요|군요|네요|데요)$/;
// 높임말을 쓰는 주민인지 (성격 설명에 적혀 있거나 준비된 대사가 주로 "~요"로 끝난다)
export function politeResident(r) {
  if (/존댓말|랍니다"|니까요"/.test(r.persona ?? '')) return true;
  const ls = r.lines ?? [];
  return ls.length > 0 && ls.filter((l) => POLITE.test(l.replace(/[.!?~… ]+$/, ''))).length * 2 > ls.length;
}
// 성격 설명에 따옴표로 적힌 입버릇 ("~구나", "헤헤", "쿵!" …)
export const habits = (r) => [...(r.persona ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/^~/, '').replace(/[!.?…]+$/, '')).filter((w) => w.length >= 2 && !/내 집터|언니|형|모험가님/.test(w));
const KIND_KO = { hedgehog: '고슴도치', otter: '수달', raccoon: '너구리', bear: '곰', squirrel: '다람쥐', frog: '개구리', badger: '오소리', sheep: '양', tiger: '호랑이', owl: '부엉이', fox: '여우', rabbit: '토끼', cat: '고양이', deer: '사슴', duck: '오리', penguin: '펭귄', cow: '젖소', chick: '병아리', turtle: '거북' };
const LONG = 100; // 대사는 보통 50자, 길어도 90자까지라고 시켰다

export function grade(q, answer, resident, places) {
  const line = String(answer?.line ?? ''); const guide = String(answer?.guide_to ?? '');
  const hay = `${line} ${guide}`;
  const why = [];
  // 사실
  for (const group of q.need ?? []) if (!group.some((w) => hay.includes(w))) why.push(`"${group.slice(0, 3).join('" 또는 "')}"이(가) 없음`);
  for (const w of q.ban ?? []) if (line.includes(w)) why.push(`틀린 말 "${w}"`);
  if (guide && !places.includes(guide)) why.push(`없는 곳으로 안내 "${guide}"`);
  if (q.guide && !q.guide.includes(guide)) why.push(`안내하면 안 되는데 "${guide}"(으)로 안내`);
  const fact = why.length === 0;
  // 말투
  const tw = [];
  const ss = sentences(line); const pol = ss.filter((s) => POLITE.test(s)).length / (ss.length || 1);
  const wantPolite = politeResident(resident);
  if (ss.length && wantPolite && pol < 0.5) tw.push('높임말을 써야 하는데 반말');
  if (ss.length && !wantPolite && pol > 0.5) tw.push('반말(편한 말)을 써야 하는데 높임말');
  if ([...line].length > LONG) tw.push(`너무 김(${[...line].length}자)`);
  if (!line.trim()) tw.push('빈 대사');
  const animal = KIND_KO[resident.kind];
  if (animal && new RegExp(`(나는|난|저는|전|우리) [^.!?]{0,8}${animal}|${animal}(인 |이라서|라서|답게|니까)`).test(line)) tw.push(`동물(${animal})인 척함`);
  const hb = habits(resident);
  return { fact, why, tone: tw.length === 0, toneWhy: tw, habit: hb.length ? hb.some((w) => line.includes(w)) : null, chars: [...line].length };
}

// 프롬프트에 그 답을 할 사실이 들어 있는지 (플레이어가 한 말 자체는 빼고 본다)
export function promptKnows(q, req) {
  if (!q.know?.length) return null;
  const text = `${req.system}\n${req.user.replace(/\[플레이어가 한 말\][\s\S]*$/, '')}`;
  return q.know.every((re) => re.test(text));
}

// ---------- 돈 ----------
const usd = (tokens, perM) => (tokens * perM) / 1e6;
// 글자 수로 어림한 값. first: 처음 한 마디(시스템 프롬프트를 캐시에 씀), next: 5분 안에 이어지는 마디(캐시에서 읽음)
export function guessCost(req, model) {
  const p = PRICE[model]; const t = (s) => Math.round([...s].length * GUESS.tokensPerChar);
  const sys = t(req.system); const rest = t(req.user) + t(JSON.stringify(req.schema ?? {}));
  const out = usd(GUESS.outTokens, p.out);
  return { sysTokens: sys, restTokens: rest, first: usd(sys, p.in * CACHE_WRITE) + usd(rest, p.in) + out, next: usd(sys, p.in * p.read) + usd(rest, p.in) + out, plain: usd(sys + rest, p.in) + out };
}
// 진짜 사용량(usage)으로 센 값
export function realCost(usage, model) {
  const p = PRICE[model] ?? PRICE['claude-fable-5-2']; const u = usage ?? {};
  return usd(u.input_tokens ?? 0, p.in) + usd(u.cache_creation_input_tokens ?? 0, p.in * CACHE_WRITE) + usd(u.cache_read_input_tokens ?? 0, p.in * p.read) + usd(u.output_tokens ?? 0, p.out);
}

// ---------- 진짜 Claude에게 보내기 (--live) ----------
// 게임의 callClaude와 같은 설정으로, 붙잡아 둔 글을 그대로 보낸다. Anthropic: 게임에 든 SDK(vendor/anthropic-sdk.mjs)
const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-opus-5-5', 'claude-sonnet-5-5']);
export async function askClaude(Anthropic, { apiKey, model, req }) {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const res = await client.beta.messages.create({
    model, max_tokens: 12000,
    ...(FALLBACK_MODELS.has(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
    system: [{ type: 'text', text: req.system, cache_control: { type: 'ephemeral' } }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: req.schema } },
    messages: [{ role: 'user', content: req.user }],
  });
  let answer = { line: '' };
  if (res.stop_reason === 'end_turn') { try { answer = JSON.parse(res.content.find((b) => b.type === 'text')?.text ?? ''); } catch { /* 못 읽은 답은 빈 대사로 채점된다 */ } }
  return { answer, usage: res.usage, stop: res.stop_reason };
}

// ---------- 한 벌 돌리기 ----------
// mode: 'mock'(체험 모드 답을 채점) | 'prompt'(보내는 글만 재기) | 'live'(진짜 Claude 답을 채점)
// requests: 미리 붙잡아 둔 글이 있으면 그걸 쓴다(수정 전 코드가 없을 때)
export async function runSet({ tree = null, mode, model = 'claude-haiku-5-5', saved = null, live = null, onStep = null }) {
  const rows = [];
  const places = allPlaces();
  for (let i = 0; i < QUESTIONS.length; i++) {
    const q = QUESTIONS[i];
    const resident = (tree?.residents ?? saved?.residents ?? NOW_RESIDENTS).find((r) => r.id === q.who);
    const row = { id: q.id, cat: q.cat, who: resident.name, level: q.level, text: q.text };
    if (mode === 'mock') {
      const answer = tree ? await mockAnswer(tree, q, i) : saved.mock[q.id];
      Object.assign(row, { answer: { line: answer.line, guide_to: answer.guide_to ?? '' }, ...grade(q, answer, resident, places) });
    } else {
      const req = tree ? await captureRequest(tree, q, model) : { system: saved.systems[saved.requests[q.id].system], user: saved.requests[q.id].user, schema: saved.schema };
      row.req = req; row.knows = promptKnows(q, req); row.size = { system: [...req.system].length, user: [...req.user].length, schema: JSON.stringify(req.schema ?? {}).length };
      row.guess = guessCost(req, model);
      if (mode === 'live') {
        const out = await live({ model, req });
        Object.assign(row, { answer: { line: out.answer.line ?? '', guide_to: out.answer.guide_to ?? '' }, usage: out.usage, cost: realCost(out.usage, model), ...grade(q, out.answer, resident, places) });
      }
    }
    rows.push(row); onStep?.(i + 1, QUESTIONS.length, row);
  }
  return rows;
}

// 요약: 전체와 갈래별 점수
export function summarize(rows) {
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const one = (rs) => {
    const s = { n: rs.length };
    if (rs[0]?.fact !== undefined) {
      s.fact = rs.filter((r) => r.fact).length; s.tone = rs.filter((r) => r.tone).length;
      const hb = rs.filter((r) => r.habit !== null); s.habit = hb.filter((r) => r.habit).length; s.habitN = hb.length;
    }
    if (rs[0]?.knows !== undefined) { const k = rs.filter((r) => r.knows !== null); s.knows = k.filter((r) => r.knows).length; s.knowsN = k.length; }
    if (rs[0]?.size) {
      const avg = (f) => Math.round(rs.reduce((a, r) => a + f(r), 0) / rs.length);
      s.system = avg((r) => r.size.system); s.user = avg((r) => r.size.user); s.schema = avg((r) => r.size.schema);
      const avgF = (f) => rs.reduce((a, r) => a + f(r), 0) / rs.length;
      s.first = avgF((r) => r.guess.first); s.next = avgF((r) => r.guess.next);
    }
    if (rs[0]?.cost !== undefined) { s.cost = rs.reduce((a, r) => a + r.cost, 0) / rs.length; s.costAll = rs.reduce((a, r) => a + r.cost, 0); }
    return s;
  };
  return { all: one(rows), cats: Object.fromEntries(CATS.map((c) => [c, one(rows.filter((r) => r.cat === c))])), pct };
}
