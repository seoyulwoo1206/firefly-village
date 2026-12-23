// 가짜 Anthropic + 가짜 Back4App
import http from 'node:http';
const log = [];
http.createServer((req, res) => {
  let b = '';
  req.on('data', (c) => (b += c));
  req.on('end', () => {
    if (req.url === '/_log') { res.end(JSON.stringify(log)); return; }
    if (req.url === '/users/me') {
      const t = req.headers['x-parse-session-token'];
      log.push({ url: req.url, t });
      if (t === 'r:good') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ objectId: 'User123abc', username: 'tester' })); } else { res.statusCode = 400; res.end(JSON.stringify({ code: 209 })); }
      return;
    }
    const body = JSON.parse(b || '{}');
    log.push({ url: req.url, key: req.headers['x-api-key'], ver: req.headers['anthropic-version'], model: body.model, max: body.max_tokens, effort: body.output_config?.effort, sysLen: body.system?.[0]?.text?.length, userLen: body.messages?.[0]?.content?.length, keys: Object.keys(body) });
    if (process.env.FAIL === 'credit') { res.statusCode = 400; res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } })); return; }
    const props = body.output_config?.format?.schema?.properties ?? {};
    let out;
    if (props.line) out = { line: '안녕! 나는 진짜 Claude(가짜 서버)야.', choices: ['반가워요', '장난칠래요', '또 올게요!'], friendship_delta: 1, quest: { active: false, kind: '', description: '', item: '', target: '', thing: '', qty: 0, reward_coins: 0 }, complete_quest: false, gift: { item: '', qty: 0 }, guide_to: '' };
    else if (props.parts) out = { name: '공용 설계 집', description: '가짜 서버가 그린 집', sleep: true, light: false, cost: [{ item: '나무', qty: 2 }], parts: Array.from({ length: 12 }, (_, i) => ({ shape: 'box', x: 0, y: 0.5 + i * 0.2, z: 0, w: 2, h: 0.2, d: 2, rot_y: 0, color: '#ffcc88', color2: '#ffcc88', tex: 'none' })) };
    else out = { title: '가짜 이야기', giver: props.giver?.enum?.[0] ?? '', intro: '도와줘!', steps: (props.steps ? [0, 1, 2] : []).map((i) => ({ objective: props.steps.items.properties.objective.enum[i * 3], count: 1, text: `걸음 ${i + 1}` })), outro: '고마워!' };
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ id: 'msg_test', type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text: JSON.stringify(out) }], stop_reason: 'end_turn', usage: { input_tokens: Number(process.env.IN ?? 4000), output_tokens: 400, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } }));
  });
}).listen(9911, () => console.log('mock upstream on 9911'));
