// 가짜 Claude + 가짜 Back4App. 진짜 키도 돈도 쓰지 않고 중계 서버를 시험할 때 쓴다.
// 혼자 켜기: node worker/test/fake-claude.mjs  (9911번, GET /_mode?m=500 으로 답하는 방식을 바꾼다)
// mode: ok · 401 · 403 · credit400 · billing402 · 429 · 500 · 529 · drop(끊기) · hang(답 없음) · garbage(JSON 아님) · max_tokens · refusal
import http from 'node:http';
import { pathToFileURL } from 'node:url';

const ERR = {
  401: ['authentication_error', 'invalid x-api-key'],
  403: ['permission_error', 'Your API key does not have permission to use the specified resource.'],
  credit400: ['invalid_request_error', 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.', 400],
  billing402: ['billing_error', 'Your credit balance is too low to access the Anthropic API.', 402],
  429: ['rate_limit_error', 'This request would exceed your rate limit.'],
  500: ['api_error', 'Internal server error'],
  529: ['overloaded_error', 'Overloaded'],
};

// 게임이 보낸 답 형식(schema)에 맞는 가짜 답
function answer(body) {
  const props = body.output_config?.format?.schema?.properties ?? {};
  if (props.line) return { line: '안녕! 나는 진짜 Claude(가짜 서버)야.', choices: ['반가워요', '장난칠래요', '또 올게요!'], friendship_delta: 1, quest: { active: false, kind: '', description: '', item: '', target: '', thing: '', qty: 0, reward_coins: 0 }, complete_quest: false, gift: { item: '', qty: 0 }, guide_to: '' };
  if (props.parts) return { name: '공용 설계 집', description: '가짜 서버가 그린 집', sleep: true, light: false, cost: [{ item: '나무', qty: 2 }], parts: Array.from({ length: 12 }, (_, i) => ({ shape: 'box', x: 0, y: 0.5 + i * 0.2, z: 0, w: 2, h: 0.2, d: 2, rot_y: 0, color: '#ffcc88', color2: '#ffcc88', tex: 'none' })) };
  if (props.steps) return { title: '가짜 이야기', giver: props.giver?.enum?.[0] ?? '', intro: '도와줘!', steps: [0, 1, 2].map((i) => ({ objective: props.steps.items.properties.objective.enum[i * 3], count: 1, text: `걸음 ${i + 1}` })), outro: '고마워!' };
  return Object.fromEntries(Object.keys(props).map((k) => [k, props[k].type === 'string' ? '가짜' : props[k].type === 'number' || props[k].type === 'integer' ? 1 : props[k].type === 'boolean' ? false : props[k].type === 'array' ? [] : {}]));
}

export function startFake(port = 9911) {
  const state = { mode: 'ok', delay: 0, usage: { input_tokens: 4000, output_tokens: 400, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }, log: [], hanging: new Set() };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', async () => {
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/_mode') { state.mode = url.searchParams.get('m') ?? 'ok'; res.end(state.mode); return; }
      if (url.pathname === '/_log') { res.end(JSON.stringify(state.log)); return; }
      if (url.pathname === '/users/me') {
        const t = req.headers['x-parse-session-token'];
        state.log.push({ url: url.pathname, t });
        if (t === 'r:good') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ objectId: 'User123abc', username: 'tester' })); } else { res.statusCode = 400; res.end(JSON.stringify({ code: 209 })); }
        return;
      }
      let body = {};
      try { body = JSON.parse(raw || '{}'); } catch { /* 그대로 둔다 */ }
      state.log.push({ url: url.pathname, mode: state.mode, key: req.headers['x-api-key'], ver: req.headers['anthropic-version'], model: body.model, max: body.max_tokens, effort: body.output_config?.effort, cached: Boolean(body.system?.[0]?.cache_control), keys: Object.keys(body) });
      const mode = state.mode;
      if (state.delay) await new Promise((r) => setTimeout(r, state.delay));
      if (mode === 'drop') { req.socket.destroy(); return; }
      if (mode === 'hang') { state.hanging.add(res); return; }
      if (ERR[mode]) {
        const [type, message, status] = ERR[mode];
        res.statusCode = status ?? Number(mode); res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ type: 'error', error: { type, message }, request_id: 'req_fake' })); return;
      }
      if (mode === 'garbage') { res.setHeader('content-type', 'text/html'); res.end('<html>502 Bad Gateway</html>'); return; }
      const msg = { id: 'msg_fake', type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text: JSON.stringify(answer(body)) }], stop_reason: 'end_turn', usage: state.usage };
      if (mode === 'max_tokens') { msg.stop_reason = 'max_tokens'; msg.content[0].text = msg.content[0].text.slice(0, 20); }
      if (mode === 'refusal') { msg.stop_reason = 'refusal'; msg.content = []; msg.stop_details = { type: 'refusal', category: null, explanation: null }; }
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(msg));
    });
  });
  const release = () => { for (const r of state.hanging) r.socket?.destroy(); state.hanging.clear(); };
  return new Promise((resolve) => server.listen(port, () => resolve({ state, server, release, calls: () => state.log.filter((l) => l.url === '/v1/messages').length, close: () => { release(); server.closeAllConnections?.(); server.close(); } })));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await startFake(Number(process.env.PORT ?? 9911));
  console.log('가짜 Claude가 9911번에서 기다려요. /_mode?m=500 처럼 바꿔요.');
}
