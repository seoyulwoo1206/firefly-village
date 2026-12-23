import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fail = 0; const ok = (n, c, note = '') => { console.log(`${c ? '✓' : '✗'} ${n} ${note}`); if (!c) fail++; };
const NPC = { line: '내 키로 온 대사야.', choices: ['a', 'b', 'c'], friendship_delta: 0, quest: { active: false, kind: '', description: '', item: '', target: '', thing: '', qty: 0, reward_coins: 0 }, complete_quest: false, gift: { item: '', qty: 0 }, guide_to: '' };
async function run(name, { url, key, check }) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  const reqs = []; const errs = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:8000')) reqs.push(`${r.method()} ${r.url()}`); });
  page.on('pageerror', (e) => errs.push(String(e)));
  await ctx.route('https://api.anthropic.com/**', (route) => {
    const u = route.request().url();
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    if (u.includes('/v1/models/')) return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', type: 'model' }) });
    return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: JSON.stringify(NPC) }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }) });
  });
  if (key) await page.addInitScript(() => localStorage.setItem('fv_api_key', 'sk-ant-test-fake'));
  await page.goto(url);
  await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
  await page.waitForTimeout(7000);
  await page.evaluate(() => { const g = window.__game; g.setHour(12); const n = g.residents.list.find((r) => r.state !== 'inside'); g.teleport('city', n.x + 0.9, n.z, 0); g.sim(0.3); g.interact(); });
  await page.waitForFunction(() => { const l = document.getElementById('dLine'); return l && !l.classList.contains('thinking') && l.textContent && !l.textContent.startsWith('💭'); }, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => ({ line: document.getElementById('dLine').textContent, badge: document.getElementById('modeBadge').textContent, ks: document.getElementById('keyStatus').textContent, story: window.__game.save.story?.by }));
  console.log(`== ${name}`, JSON.stringify(st));
  check(st, reqs); ok('  오류 없음', errs.length === 0, errs.join('|'));
  await ctx.close();
}
await run('주소가 비어 있으면 전과 똑같이 체험 모드', { url: 'http://localhost:8000/', check: (st, reqs) => { ok('  체험 모드', st.badge === '🧪' && st.ks === '🧪 지금은 체험 모드예요.' && st.story === 'book'); ok('  밖으로 나가는 Claude 요청 없음', !reqs.some((r) => /8787|anthropic/.test(r)), reqs.filter((r) => /8787|anthropic/.test(r)).join(',')); } });
await run('내 키가 있으면 내 키로 (공용 서버 안 씀)', { url: 'http://localhost:8000/?shared=http://localhost:8787', key: true, check: (st, reqs) => { ok('  내 키 대사', st.line.startsWith('내 키') && st.badge === '🤖', st.line); ok('  공용 서버 요청 없음', !reqs.some((r) => r.includes('8787')), reqs.filter((r) => r.includes('8787')).join(',')); ok('  Anthropic으로 직접', reqs.some((r) => r.includes('api.anthropic.com/v1/messages'))); } });
await run('공용 서버가 죽어 있으면 체험 모드', { url: 'http://localhost:8000/?shared=http://localhost:8799', check: (st) => { ok('  체험 모드', st.badge === '🧪' && st.line.length > 0 && st.story === 'book', st.ks); } });
await browser.close(); process.exit(fail ? 1 : 0);
