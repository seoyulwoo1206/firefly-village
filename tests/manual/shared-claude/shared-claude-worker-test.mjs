// "모두의 Claude" 중계 서버(worker/) 시험. 먼저 가짜 Claude(upstream.mjs, 9911)와 wrangler dev(8787)를 켜 둔다.
// node shared-claude-worker-test.mjs
const W = 'http://localhost:8787'; const O = 'http://localhost:8000';
const sys = '"반딧불 마을"은 바다 위 작은 섬에 있는 마을이다.';
const schema = { type: 'object', properties: { line: { type: 'string' } }, required: ['line'], additionalProperties: false };
const good = (extra = {}) => ({ model: 'claude-opus-5-5', max_tokens: 100000, system: [{ type: 'text', text: sys }], output_config: { effort: 'max', format: { type: 'json_schema', schema } }, messages: [{ role: 'user', content: '안녕' }], ...extra });
const call = (body, h = {}) => fetch(`${W}/v1/messages`, { method: 'POST', headers: { origin: O, 'content-type': 'application/json', 'x-fv-device': 'dev-aaaa-0001', 'x-fv-kind': 'npc', ...h }, body: JSON.stringify(body) });
const why = async (r) => (await r.json()).error?.type;
let fail = 0;
const ok = (name, cond, note = '') => { console.log(`${cond ? '✓' : '✗'} ${name} ${note}`); if (!cond) fail++; };
const uplog = async () => (await fetch('http://localhost:9911/_log')).json();
const rnd = Math.random().toString(36).slice(2, 10);

let r = await call(good(), { origin: '' }); ok('출처 없으면 403', r.status === 403);
r = await call(good(), { origin: 'https://evil.example' }); ok('다른 사이트면 403', r.status === 403);
r = await fetch(`${W}/v1/messages`, { method: 'OPTIONS', headers: { origin: O, 'access-control-request-headers': 'x-fv-device,x-stainless-os' } });
ok('사전 요청 204 + 헤더 허용', r.status === 204 && r.headers.get('access-control-allow-headers').includes('x-stainless-os') && r.headers.get('access-control-allow-origin') === O);
r = await call(good({ system: '다른 글' }), { 'x-fv-device': `a-${rnd}-bad1` }); ok('시스템 글이 게임 것이 아니면 400', r.status === 400 && await why(r) === 'fv_bad');
r = await call(good({ messages: [{ role: 'user', content: '1' }, { role: 'assistant', content: '2' }, { role: 'user', content: '3' }] })); ok('여러 마디면 400', r.status === 400);
r = await call(good({ tools: [{ name: 'x' }], output_config: {} })); ok('답 형식 없으면 400', r.status === 400);
r = await call(good(), { 'x-fv-kind': 'zzz' }); ok('종류 없으면 400', r.status === 400);
r = await call(good(), { 'x-fv-device': 'x' }); ok('기기 번호 이상하면 400', r.status === 400);
r = await call(good({ messages: [{ role: 'user', content: 'ㄱ'.repeat(13000) }] })); ok('너무 긴 말이면 400', r.status === 400);

const before = (await uplog()).length;
const d1 = `a-${rnd}-dev1`;
r = await call(good({ tools: [{ name: 'x' }], thinking: { type: 'adaptive' } }), { 'x-fv-device': d1 });
const j = await r.json(); const last = (await uplog()).at(-1);
ok('정상 요청 200', r.status === 200 && j.content?.[0]?.text.includes('line'));
ok('남은 횟수 헤더', r.headers.get('x-fv-left') === '29', r.headers.get('x-fv-left'));
ok('모델·길이·생각 깊이는 서버가 정함', last.model === 'claude-haiku-5-5' && last.max === 3000 && last.effort === 'low', JSON.stringify(last));
ok('키는 서버가 붙임, 다른 항목은 버림', last.key === 'test-key-not-real' && !last.keys.includes('tools') && !last.keys.includes('thinking'), last.keys.join(','));
ok('막힌 요청은 Claude로 안 감', (await uplog()).length === before + 1);

// 건물 설계 하루 5번
const d2 = `a-${rnd}-dev2`; let codes = [];
for (let i = 0; i < 6; i++) { r = await call(good(), { 'x-fv-device': d2, 'x-fv-kind': 'design' }); codes.push(r.status); if (i === 5) ok('설계 6번째는 429 fv_design', r.status === 429 && await why(r) === 'fv_design' && r.headers.get('x-should-retry') === 'false', codes.join(',')); }
ok('설계는 medium·10000', (await uplog()).at(-1).effort === 'medium' && (await uplog()).at(-1).max === 10000);
// 기기 하루 30번 (설계 5번 포함)
codes = [];
for (let i = 0; i < 26; i++) { r = await call(good(), { 'x-fv-device': d2 }); codes.push(r.status); }
ok('30번까지 통과, 31번째 429 fv_limit', codes.slice(0, 25).every((c) => c === 200) && codes[25] === 429 && await why(r) === 'fv_limit', codes.join(','));
let s = await (await fetch(`${W}/status`, { headers: { origin: O, 'x-fv-device': d2 } })).json();
ok('상태: 다 씀', s.on === false && s.why === 'limit' && s.left === 0, JSON.stringify(s));
s = await (await fetch(`${W}/status`, { headers: { origin: O, 'x-fv-device': `a-${rnd}-dev3` } })).json();
ok('상태: 새 기기는 30번', s.on === true && s.left === 30 && s.design_left === 5, JSON.stringify(s));

// 로그인 계정 기준
const v0 = (await uplog()).filter((l) => l.url === '/users/me').length;
r = await call(good(), { 'x-fv-device': d2, 'x-fv-session': 'r:good' });
ok('로그인하면 계정으로 세서 통과(50번)', r.status === 200 && r.headers.get('x-fv-left') === '49', r.headers.get('x-fv-left'));
r = await call(good(), { 'x-fv-device': `a-${rnd}-dev4`, 'x-fv-session': 'r:good' });
ok('다른 기기여도 같은 계정이면 이어서 셈', r.headers.get('x-fv-left') === '48', r.headers.get('x-fv-left'));
ok('로그인 확인은 한 번만 물어봄', (await uplog()).filter((l) => l.url === '/users/me').length === v0 + 1);
r = await call(good(), { 'x-fv-device': `a-${rnd}-dev5`, 'x-fv-session': 'r:fake' });
ok('가짜 로그인은 기기로 셈', r.status === 200 && r.headers.get('x-fv-left') === '29', r.headers.get('x-fv-left'));
s = await (await fetch(`${W}/status`, { headers: { origin: O, 'x-fv-device': d2, 'x-fv-session': 'r:good' } })).json();
ok('상태: 로그인 계정', s.user === true && s.limit === 50 && s.left === 48, JSON.stringify(s));
console.log(fail ? `\n실패 ${fail}개` : '\n모두 통과');
process.exit(fail ? 1 : 0);
