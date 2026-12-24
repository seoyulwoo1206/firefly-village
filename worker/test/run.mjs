// "모두의 Claude" 중계 서버를 켜기 전에 가짜 Claude로 확인하는 시험. 진짜 키도 돈도 쓰지 않는다.
//   node worker/test/run.mjs            하루 한도 · 전체 예산 · 오류 (2분쯤)
//   node worker/test/run.mjs --slow     + Claude가 답이 없을 때 끊는지 (30초 더)
// wrangler가 필요하다: 처음 한 번 `npm i --prefix /tmp/wr wrangler` 뒤 WRANGLER=/tmp/wr/node_modules/.bin/wrangler 로 알려 주거나, 없으면 npx가 받아 온다.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startFake } from './fake-claude.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
export const W = 'http://localhost:8787';
export const O = 'http://localhost:8000';
const FAKE = 'http://localhost:9911';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 중계 서버를 내 컴퓨터에서 켠다. vars로 한도 숫자를 바꾸고, dir가 같으면 세어 둔 횟수·돈이 이어진다.
export async function startWorker(vars = {}, { dir = mkdtempSync(join(tmpdir(), 'fv-worker-')), key = true } = {}) {
  if (await fetch(`${W}/`).then(() => true, () => false)) throw new Error('8787번에 이미 다른 서버가 켜져 있어요. 먼저 꺼 주세요.');
  const all = { UPSTREAM: FAKE, PARSE_URL: FAKE, ALLOWED_ORIGINS: O, ...(key ? { ANTHROPIC_API_KEY: 'test-key-not-real' } : {}), ...vars };
  const args = ['dev', '--config', join(here, '../wrangler.jsonc'), '--port', '8787', '--inspector-port', '0', '--persist-to', dir, '--show-interactive-dev-session=false', ...Object.entries(all).flatMap(([k, v]) => ['--var', `${k}:${v}`])];
  const bin = process.env.WRANGLER;
  const child = spawn(bin ?? 'npx', bin ? args : ['wrangler', ...args], { cwd: join(here, '..'), stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let out = '';
  child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (out += d));
  for (let i = 0; i < 240; i++) {
    await sleep(250);
    if (child.exitCode != null) throw new Error(`wrangler가 꺼졌어요:\n${out}`);
    try { if ((await fetch(`${W}/`)).ok) break; } catch { /* 아직 */ }
    if (i === 239) throw new Error(`wrangler가 안 켜져요:\n${out}`);
  }
  const stop = async ({ keep = false } = {}) => {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { /* 이미 꺼짐 */ }
    for (let i = 0; i < 40 && child.exitCode == null && child.signalCode == null; i++) await sleep(100);
    for (let i = 0; i < 40; i++) { try { await fetch(`${W}/`); await sleep(100); } catch { break; } }
    if (!keep) rmSync(dir, { recursive: true, force: true });
  };
  return { dir, stop, log: () => out };
}

const sys = '"반딧불 마을"은 바다 위 작은 섬에 있는 마을이다.';
const schema = { type: 'object', properties: { line: { type: 'string' } }, required: ['line'], additionalProperties: false };
export const good = (extra = {}) => ({ model: 'claude-opus-5-5', max_tokens: 100000, system: [{ type: 'text', text: sys }], output_config: { effort: 'max', format: { type: 'json_schema', schema } }, messages: [{ role: 'user', content: '안녕' }], ...extra });
let seq = 0;
export const newDevice = () => `t-${Date.now().toString(36)}-${String(++seq).padStart(4, '0')}`;
export const call = (h = {}, body = good()) => fetch(`${W}/v1/messages`, { method: 'POST', headers: { origin: O, 'content-type': 'application/json', 'x-fv-device': newDevice(), 'x-fv-kind': 'npc', ...h }, body: JSON.stringify(body) });
export const status = async (h = {}) => (await fetch(`${W}/status`, { headers: { origin: O, 'x-fv-device': newDevice(), ...h } })).json();
const why = async (r) => { try { return (await r.json()).error?.type; } catch { return ''; } };

let fail = 0; const notes = [];
const ok = (name, cond, note = '') => { console.log(`  ${cond ? '✓' : '✗'} ${name}${note ? `  (${note})` : ''}`); if (!cond) fail++; };
const title = (t) => console.log(`\n■ ${t}`);

async function main() {
  const slow = process.argv.includes('--slow');
  const fake = await startFake(9911);
  const { state } = fake;
  let w;
  try {
    // ───────────── 1. 기본 숫자 그대로 (wrangler.jsonc) ─────────────
    title('1. 사람마다 하루 횟수 (wrangler.jsonc의 숫자 그대로: 기기 30 · 계정 50 · 설계 5)');
    w = await startWorker();
    let r = await call({ origin: '' }); ok('출처 없으면 403', r.status === 403);
    r = await call({ origin: 'https://evil.example' }); ok('다른 사이트면 403', r.status === 403);
    r = await fetch(`${W}/v1/messages`, { method: 'OPTIONS', headers: { origin: O, 'access-control-request-headers': 'x-fv-device,x-stainless-os' } });
    ok('사전 요청 204 + 헤더 허용', r.status === 204 && r.headers.get('access-control-allow-headers').includes('x-stainless-os'));
    r = await call({}, good({ system: '다른 글' })); ok('게임의 시스템 글이 아니면 400', r.status === 400 && await why(r) === 'fv_bad');
    r = await call({}, good({ messages: [{ role: 'user', content: '1' }, { role: 'assistant', content: '2' }, { role: 'user', content: '3' }] })); ok('여러 마디면 400', r.status === 400);
    r = await call({}, good({ tools: [{ name: 'x' }], output_config: {} })); ok('답 형식 없으면 400', r.status === 400);
    r = await call({ 'x-fv-kind': 'zzz' }); ok('종류 없으면 400', r.status === 400);
    r = await call({ 'x-fv-device': 'x' }); ok('기기 번호 이상하면 400', r.status === 400);
    r = await call({}, good({ messages: [{ role: 'user', content: 'ㄱ'.repeat(13000) }] })); ok('너무 긴 말이면 400', r.status === 400);
    ok('막힌 요청은 Claude로 안 감', fake.calls() === 0, `Claude 호출 ${fake.calls()}번`);

    const d1 = newDevice();
    r = await call({ 'x-fv-device': d1 }, good({ tools: [{ name: 'x' }], thinking: { type: 'adaptive' } }));
    const j = await r.json(); let last = state.log.at(-1);
    ok('정상 요청 200', r.status === 200 && j.content?.[0]?.text.includes('line'));
    ok('남은 횟수 헤더 29', r.headers.get('x-fv-left') === '29', r.headers.get('x-fv-left'));
    ok('모델·길이·생각 깊이는 서버가 정함', last.model === 'claude-haiku-5-5' && last.max === 3000 && last.effort === 'low', `${last.model} · ${last.max} · ${last.effort}`);
    ok('키는 서버가 붙이고 다른 항목은 버림', last.key === 'test-key-not-real' && !last.keys.includes('tools') && !last.keys.includes('thinking'), last.keys.join(','));
    ok('API 버전 2026-10-21 · 시스템 글 캐시 표시', last.ver === '2026-10-21' && last.cached);

    const d2 = newDevice(); let codes = [];
    for (let i = 0; i < 6; i++) { r = await call({ 'x-fv-device': d2, 'x-fv-kind': 'design' }); codes.push(r.status); }
    ok('건물 설계 5번 통과, 6번째는 429 fv_design', codes.slice(0, 5).every((c) => c === 200) && r.status === 429 && await why(r) === 'fv_design' && r.headers.get('x-should-retry') === 'false', codes.join(','));
    last = state.log.at(-1); ok('설계는 medium · 10000', last.effort === 'medium' && last.max === 10000);
    codes = [];
    for (let i = 0; i < 26; i++) { r = await call({ 'x-fv-device': d2 }); codes.push(r.status); }
    ok('기기 30번째까지 통과, 31번째는 429 fv_limit', codes.slice(0, 25).every((c) => c === 200) && codes[25] === 429 && await why(r) === 'fv_limit', `마지막 ${codes.slice(-3).join(',')}`);
    let s = await status({ 'x-fv-device': d2 });
    ok('상태: 다 쓴 기기는 꺼짐(limit)', s.on === false && s.why === 'limit' && s.left === 0);
    s = await status();
    ok('상태: 새 기기는 30번 · 설계 5번', s.on === true && s.left === 30 && s.design_left === 5 && s.pool === 100, JSON.stringify(s));

    const v0 = state.log.filter((l) => l.url === '/users/me').length;
    r = await call({ 'x-fv-device': d2, 'x-fv-session': 'r:good' });
    ok('로그인하면 계정으로 세서 다시 통과 (50번 중 49번 남음)', r.status === 200 && r.headers.get('x-fv-left') === '49', r.headers.get('x-fv-left'));
    r = await call({ 'x-fv-session': 'r:good' });
    ok('기기를 바꿔도 같은 계정이면 이어서 셈', r.headers.get('x-fv-left') === '48', r.headers.get('x-fv-left'));
    ok('로그인 확인은 한 번만 물어봄', state.log.filter((l) => l.url === '/users/me').length === v0 + 1);
    r = await call({ 'x-fv-session': 'r:fake' });
    ok('가짜 로그인은 기기로 셈', r.status === 200 && r.headers.get('x-fv-left') === '29', r.headers.get('x-fv-left'));
    await w.stop();

    title('1-2. 같은 인터넷 주소 하루 횟수 (시험용 숫자: IP 8번)');
    w = await startWorker({ PER_IP_DAY: 8 });
    codes = [];
    for (let i = 0; i < 9; i++) { r = await call(); codes.push(r.status); }
    ok('기기를 바꿔 가며 불러도 같은 주소에서 9번째는 429 fv_limit', codes.slice(0, 8).every((c) => c === 200) && codes[8] === 429 && await why(r) === 'fv_limit', codes.join(','));
    s = await status(); ok('상태: 새 기기도 0번 남음', s.on === false && s.why === 'limit' && s.left === 0, JSON.stringify(s));
    await w.stop();

    // ───────────── 2. 하루에 쓰는 돈 ─────────────
    title('2. 하루에 쓰는 돈 (시험용 숫자: 하루 0.05달러, 한 번에 0.02달러가 들게 함)');
    state.usage = { input_tokens: 100000, output_tokens: 20000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }; // Haiku 5.5: 0.01 + 0.01 = 0.02달러
    w = await startWorker({ DAILY_USD: 0.05, TOTAL_USD: 1 });
    codes = []; let before = fake.calls();
    for (let i = 0; i < 4; i++) { r = await call(); codes.push(r.status); await sleep(150); }
    ok('0.02 × 3 = 0.06달러로 한도를 넘긴 뒤 4번째는 429 fv_busy', codes.join() === '200,200,200,429' && await why(r) === 'fv_busy', codes.join(','));
    ok('막힌 요청은 Claude로 안 감 (돈이 더 안 나감)', fake.calls() === before + 3, `Claude 호출 ${fake.calls() - before}번`);
    s = await status(); ok('상태: 모두에게 꺼짐(busy), 크레딧은 94% 남음으로 계산', s.on === false && s.why === 'busy' && s.pool === 94, JSON.stringify(s));
    await w.stop({ keep: true });
    w = await startWorker({ DAILY_USD: 0.05, TOTAL_USD: 1 }, { dir: w.dir });
    r = await call(); ok('서버를 새로 올려도 오늘 쓴 돈을 기억함', r.status === 429 && await why(r) === 'fv_busy');
    await w.stop();

    title('2-2. 돈 계산 (캐시 쓰기 1.25배 · 캐시 읽기 0.1배)');
    state.usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 80000, cache_read_input_tokens: 1000000 }; // 0.01 + 0.01 = 0.02달러
    w = await startWorker({ DAILY_USD: 10, TOTAL_USD: 1 });
    await call(); await sleep(200);
    s = await status(); ok('캐시 토큰도 값에 맞게 셈 (0.02달러 → 98% 남음)', s.pool === 98, `pool ${s.pool}`);
    state.usage = { input_tokens: 4500, output_tokens: 700, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    await w.stop();

    // ───────────── 3. 전체 예산 ─────────────
    title('3. 전체 예산 (시험용 숫자: 전체 0.05달러, 한 번에 0.02달러)');
    state.usage = { input_tokens: 100000, output_tokens: 20000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    w = await startWorker({ DAILY_USD: 10, TOTAL_USD: 0.05 });
    codes = []; before = fake.calls();
    for (let i = 0; i < 4; i++) { r = await call(); codes.push(r.status); await sleep(150); }
    ok('예산을 넘긴 뒤 4번째는 503 fv_budget', codes.join() === '200,200,200,503' && await why(r) === 'fv_budget' && r.headers.get('x-should-retry') === 'false', codes.join(','));
    ok('막힌 요청은 Claude로 안 감', fake.calls() === before + 3);
    s = await status(); ok('상태: 꺼짐(budget), 크레딧 0%', s.on === false && s.why === 'budget' && s.pool === 0, JSON.stringify(s));
    await w.stop({ keep: true });
    w = await startWorker({ DAILY_USD: 10, TOTAL_USD: 0.05 }, { dir: w.dir });
    r = await call(); ok('서버를 새로 올려도 전체 쓴 돈을 기억함', r.status === 503 && await why(r) === 'fv_budget');
    await w.stop({ keep: true });
    w = await startWorker({ DAILY_USD: 10, TOTAL_USD: 1 }, { dir: w.dir });
    r = await call(); ok('크레딧을 더 넣고 TOTAL_USD를 올리면 다시 켜짐', r.status === 200);
    await w.stop();

    title('3-2. 한꺼번에 몰릴 때 예산을 넘지 않는지 (전체 0.005달러, 20명이 동시에, 한 번에 0.0016달러쯤)');
    state.delay = 400; state.usage = { input_tokens: 600, output_tokens: 3000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }; // 답을 끝까지 채운 가장 비싼 경우
    w = await startWorker({ DAILY_USD: 10, TOTAL_USD: 0.005 });
    const burst = await Promise.all(Array.from({ length: 20 }, () => call().then((x) => x.status)));
    await sleep(300);
    const passed = burst.filter((c) => c === 200).length;
    notes.push(`동시에 20명이 오면 ${passed}명만 통과해 ${(passed * 0.00156).toFixed(4)}달러를 씀 (예산 0.005달러, 넘는 양은 요청 한 번 값보다 작음)`);
    ok('동시에 와도 예산에서 멈춤 (넘는 양이 요청 한 번 값 이하)', passed >= 3 && passed <= 4, `${passed}명 통과`);
    r = await call(); ok('그 뒤에는 503 fv_budget', r.status === 503 && await why(r) === 'fv_budget');
    state.delay = 0; state.usage = { input_tokens: 4500, output_tokens: 700, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    await w.stop();

    title('3-3. 잡아 둔 값은 답이 오면 진짜 쓴 값으로 돌아오는지 (전체 1달러)');
    state.usage = { input_tokens: 100000, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }; // 정확히 0.01달러
    w = await startWorker({ DAILY_USD: 10, TOTAL_USD: 1 });
    for (let i = 0; i < 5; i++) await call();
    await sleep(300);
    s = await status(); ok('0.01달러 × 5번 = 0.05달러만 남음 (95%)', s.pool === 95, `pool ${s.pool}`);
    state.mode = '500'; for (let i = 0; i < 5; i++) await call(); state.mode = 'ok';
    await sleep(300);
    s = await status(); ok('실패한 요청은 돈을 세지 않음 (그대로 95%)', s.pool === 95, `pool ${s.pool}`);
    state.usage = { input_tokens: 4500, output_tokens: 700, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    await w.stop();

    // ───────────── 4. 오류 ─────────────
    title('4. Claude 쪽의 잠깐 문제 → 게임은 이번만 체험 모드 답 (fv_bad), 내 횟수는 돌려줌');
    w = await startWorker();
    const dErr = newDevice();
    for (const [mode, name, st] of [['429', 'Claude 속도 제한', 429], ['529', 'Claude 과부하', 429], ['500', 'Claude 서버 오류', 502], ['drop', '연결이 끊김', 502], ['garbage', 'JSON이 아닌 답', 502]]) {
      state.mode = mode; r = await call({ 'x-fv-device': dErr }); const t = await why(r);
      ok(`${name} → ${st} fv_bad`, r.status === st && t === 'fv_bad' && r.headers.get('x-should-retry') === 'false' && r.headers.get('access-control-allow-origin') === O && r.headers.get('x-fv-left') === '30', `${r.status} ${t}, 남은 횟수 ${r.headers.get('x-fv-left')}`);
    }
    state.mode = 'ok'; await sleep(200);
    s = await status({ 'x-fv-device': dErr });
    ok('답을 못 받은 5번은 내 하루 횟수에서 빼지 않음', s.left === 30 && s.on === true, `남은 횟수 ${s.left}`);
    r = await call({ 'x-fv-device': dErr }); ok('문제가 지나가면 바로 다시 됨', r.status === 200 && r.headers.get('x-fv-left') === '29');
    await w.stop();

    title('4-1. 같은 인터넷 주소 횟수는 실패해도 돌려주지 않음 (끝없이 두드리는 것 막기, 시험용 숫자: IP 5번)');
    w = await startWorker({ PER_IP_DAY: 5 });
    state.mode = '500'; codes = []; before = fake.calls();
    for (let i = 0; i < 7; i++) { r = await call({ 'x-fv-device': dErr }); codes.push(r.status); }
    state.mode = 'ok';
    ok('Claude가 계속 실패해도 6번째부터는 429 fv_limit, Claude로 안 감', codes.join() === '502,502,502,502,502,429,429' && fake.calls() === before + 5, codes.join(','));
    await w.stop();

    title('4-2. 키·크레딧 문제 → 꺼짐으로 알리고 10분 동안 꺼 둠 (게임은 처음부터 체험 모드)');
    for (const [mode, name, type] of [['401', '키가 틀림', 'off'], ['403', '키 권한 없음', 'off'], ['credit400', '크레딧 바닥 (400)', 'budget'], ['billing402', '크레딧 바닥 (402 billing_error)', 'budget']]) {
      w = await startWorker();
      state.mode = mode; before = fake.calls();
      r = await call(); const t = await why(r);
      await sleep(200);
      s = await status();
      const r2 = await call(); const t2 = await why(r2);
      ok(`${name} → 503 fv_${type}, 상태도 꺼짐(${type}), 다음 요청은 Claude로 안 감`, r.status === 503 && t === `fv_${type}` && s.on === false && s.why === type && r2.status === 503 && t2 === `fv_${type}` && fake.calls() === before + 1, `${r.status} ${t} · 상태 ${s.why} · Claude 호출 ${fake.calls() - before}번`);
      state.mode = 'ok';
      await w.stop();
    }

    title('4-3. 서버에 키를 아직 안 넣었을 때');
    w = await startWorker({}, { key: false });
    s = await status(); ok('상태: 꺼짐(off)', s.on === false && s.why === 'off', JSON.stringify(s));
    before = fake.calls(); r = await call(); ok('요청은 503 fv_off, Claude로 안 감', r.status === 503 && await why(r) === 'fv_off' && fake.calls() === before);
    await w.stop();

    if (slow) {
      title('4-4. Claude가 답이 없을 때 (30초 기다린 뒤 끊는지)');
      w = await startWorker();
      state.mode = 'hang'; const t0 = Date.now();
      r = await call(); const sec = (Date.now() - t0) / 1000;
      ok('30초쯤에 끊고 504 fv_bad, 횟수는 돌려줌', r.status === 504 && await why(r) === 'fv_bad' && sec > 25 && sec < 40 && r.headers.get('x-fv-left') === '30', `${sec.toFixed(1)}초, ${r.status}`);
      fake.release(); state.mode = 'ok';
      await w.stop();
    }
  } finally {
    await w?.stop().catch(() => {});
    fake.close();
  }
  if (notes.length) console.log(`\n참고\n${notes.map((n) => `  · ${n}`).join('\n')}`);
  console.log(fail ? `\n실패 ${fail}개` : '\n모두 통과');
  process.exit(fail ? 1 : 0);
}
if (import.meta.url === new URL(process.argv[1], 'file://').href) await main();
