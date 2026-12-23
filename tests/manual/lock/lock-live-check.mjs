import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const B = 'https://seoyulwoo1206.github.io/firefly-village/';
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const browser = await chromium.launch(proxy ? { proxy: { server: proxy } } : {});
let fails = 0;
for (const [name, pageName, vp] of [['pc-index', 'index.html', { width: 1280, height: 760 }], ['pc-battle', 'battle.html', { width: 1280, height: 760 }], ['phone-index', 'index.html', { width: 390, height: 780 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, ignoreHTTPSErrors: false });
  const page = await ctx.newPage();
  const errors = []; let three = 0, checks = 0;
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { const u = r.url(); if (u.includes('/vendor/three')) three++; if (/lock\.js\?t=/.test(u)) checks++; });
  try {
    await page.goto(B + pageName, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(8000);
    const st = await page.evaluate(() => ({ lock: !!document.getElementById('examLock'), csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]'), title: document.title, canvas: document.querySelectorAll('canvas').length, host: location.host }));
    const pass = !st.lock && !st.csp && st.canvas >= 1 && three >= 1;
    if (!pass) fails++;
    console.log(`${pass ? '✓' : '✗'} ${name}: host=${st.host} 공고=${st.lock} 차단=${st.csp} 제목="${st.title}" canvas=${st.canvas} three=${three} 서버확인=${checks} 오류=${errors.length} ${errors.slice(0, 2).join(' | ')}`);
    await page.screenshot({ path: `/tmp/locktest/real-${name}.png` });
  } catch (e) { fails++; console.log(`✗ ${name}: ${String(e).slice(0, 300)}`); }
  await ctx.close();
}
await browser.close();
process.exit(fails ? 1 : 0);
