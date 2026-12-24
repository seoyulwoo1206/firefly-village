import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const page = await ctx.newPage();
await page.addInitScript(() => { window.__toasts = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList?.contains('toast')) window.__toasts.push(n.textContent); }))).observe(document, { childList: true, subtree: true }); });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
let fail = 0; const ok = (n, c, note = '') => { console.log(`${c ? '✓' : '✗'} ${n} ${note}`); if (!c) fail++; };
const SH = process.env.SHARED ?? 'http://localhost:8787';
await page.goto(`http://localhost:8000/?shared=${encodeURIComponent(SH)}`);
await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
await page.waitForTimeout(8000);
const badge = () => page.evaluate(() => ({ t: document.getElementById('modeBadge').textContent, label: document.getElementById('modeBadge').dataset.label, title: document.getElementById('modeBadge').title, ks: document.getElementById('keyStatus').textContent }));
let b = await badge();
ok('배지가 모두의 Claude', b.t === '✨' && b.label === '모두의 Claude', JSON.stringify(b));
const story = await page.evaluate(() => window.__game.save.story && { title: window.__game.save.story.title, by: window.__game.save.story.by });
ok('오늘의 이야기가 생김', Boolean(story), JSON.stringify(story));

// 주민에게 말 걸기
const talk = async () => {
  await page.evaluate(() => {
    const g = window.__game; g.setHour(12);
    const n = g.residents.list.find((r) => r.state !== 'inside');
    g.teleport('city', n.x + 0.9, n.z, 0); g.sim(0.3); g.interact();
  });
  await page.waitForFunction(() => { const l = document.getElementById('dLine'); return l && !l.classList.contains('thinking') && l.textContent && !l.textContent.startsWith('💭'); }, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  return page.evaluate(() => document.getElementById('dLine').textContent);
};
let line = await talk();
ok('주민 대사가 공용 Claude에서 옴', line.includes('가짜 서버') || '안녕! 나는 진짜 Claude(가짜 서버)야.'.startsWith(line), line);
b = await badge();
ok('남은 횟수가 줄어듦', /오늘 \d+번 남음/.test(b.title), b.title);
await page.screenshot({ path: '/tmp/fvtest/shots/1-talk.png' });
await page.keyboard.press('Escape');

// 설정 창
await page.evaluate(() => document.getElementById('settingsBtn').click());
await page.waitForTimeout(500);
b = await badge(); console.log('  설정 문구:', b.ks);
await page.screenshot({ path: '/tmp/fvtest/shots/2-settings.png' });
await page.evaluate(() => document.getElementById('settings').close());

// 건물 설계
await page.evaluate(() => { document.getElementById('designInput').value = '파란 지붕 오두막'; document.getElementById('designForm').requestSubmit(); });
await page.waitForFunction(() => /설계 완료|⚠️/.test(document.getElementById('designStatus').textContent), null, { timeout: 30000 });
const ds = await page.evaluate(() => document.getElementById('designStatus').textContent);
ok('건물 설계가 공용 Claude에서 옴', ds.includes('공용 설계 집'), ds);
await page.evaluate(() => window.__game.closePreview?.());

// 한도를 다 쓰면 체험 모드로
if (process.env.DRAIN) {
  const n = await page.evaluate(async (SH) => {
    const dev = localStorage.getItem('fv_device'); let n = 0;
    for (let i = 0; i < 40; i++) {
      const r = await fetch(`${SH}/v1/messages`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-fv-device': dev, 'x-fv-kind': 'npc' }, body: JSON.stringify({ system: '반딧불 마을', output_config: { format: { type: 'json_schema', schema: { type: 'object' } } }, messages: [{ role: 'user', content: 'x' }] }) });
      if (r.status === 429) break; n++;
    }
    return n;
  }, SH);
  console.log('  남은 횟수 태움:', n);
  await page.evaluate(() => { document.getElementById('closeDialog')?.click(); });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  line = await talk();
  const toasts = await page.evaluate(() => window.__toasts);
  b = await badge();
  ok('횟수를 다 쓰면 체험 모드 대사로', !line.includes('가짜 서버') && line.length > 0, line);
  ok('알림과 배지가 체험 모드로', b.t === '🧪' && toasts.some((t) => t.includes('횟수를 다 썼어요')), JSON.stringify({ b: b.t, toasts }));
  console.log('  설정 문구:', b.ks);
  await page.screenshot({ path: '/tmp/fvtest/shots/3-limit.png' });
}
ok('오류 없음', errs.filter((e) => !/429|Failed to load resource/.test(e)).length === 0, errs.slice(0, 5).join(' | '));
await browser.close();
process.exit(fail ? 1 : 0);
