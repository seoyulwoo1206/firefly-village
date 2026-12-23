// 대난투 테스트 공통: 봇 방을 만들어 바로 땅에 선 상태까지 간다
const { chromium } = require('playwright');
exports.open = async (opts = {}) => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: opts.viewport ?? { width: 1280, height: 720 }, hasTouch: !!opts.touch, isMobile: !!opts.touch, deviceScaleFactor: opts.dsf ?? 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  if (!opts.realRaf) await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(`http://127.0.0.1:8765/battle.html?net=local${opts.q ?? ''}`);
  await page.waitForFunction(() => window.__battle);
  await page.click('#createBtn');
  await page.waitForSelector('#botPlus:visible');
  for (let i = 0; i < (opts.bots ?? 1); i++) await page.click('#botPlus');
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__battle.M);
  if (!opts.stay) await page.evaluate(() => { const B = window.__battle; B.skip(4); B.sim(0.2); B.jumpOff(true); B.tp(0, 0); let x = 0; while (B.A.hAt(x, 0) < 1.5 && x < 100) x += 2; B.tp(x, 0); B.sim(1.5); for (const b of B.M.bots) { b.think = 1e9; b.foe = null; b.e.onBal = false; b.e.glide = false; b.e.x = x + 60; b.e.z = 60; b.tx = b.e.x; b.tz = b.e.z; } });
  if (!opts.mobs) await page.evaluate(() => { const B = window.__battle; for (const m of B.M.mobList) { m.alive = false; m.mesh.visible = false; } });
  return { browser, page, errors };
};
