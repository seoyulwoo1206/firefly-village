// 대난투: 봇 방을 만들어 땅에 서고, 주인공·봇·몬스터가 새 모델로 나오는지 본다
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 640 } })).newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  await page.goto('http://127.0.0.1:8765/game/battle.html?net=local');
  await page.waitForFunction(() => window.__battle);
  await page.click('#createBtn'); await page.waitForSelector('#botPlus:visible');
  for (let i = 0; i < 3; i++) await page.click('#botPlus');
  await page.click('#startBtn'); await page.waitForFunction(() => window.__battle.M);
  await page.waitForTimeout(2500);
  const r = await page.evaluate(() => {
    const B = window.__battle; B.skip(4); B.sim(0.2); B.jumpOff(true); B.tp(0, 0); let x = 0; while (B.A.hAt(x, 0) < 1.5 && x < 100) x += 2; B.tp(x, 0); B.sim(1.5);
    const out = { keys: Object.keys(B.M).slice(0, 40), mobs: (B.M.mobList || []).length };
    const mobs = (B.M.mobList || []).map((m) => ({ kind: m.kind, tripo: !!(m.mesh && m.mesh.userData.inner && m.mesh.userData.inner.userData.tripo), x: m.x, z: m.z }));
    out.kinds = {}; for (const m of mobs) { const k = m.kind + (m.tripo ? '' : '(old)'); out.kinds[k] = (out.kinds[k] || 0) + 1; }
    return out;
  });
  console.log(JSON.stringify(r));
  console.log('errors:', errors.length ? errors.join('\n') : 'none');
  for (const [name, kind] of [['bt-slime', 'slime'], ['bt-wisp', 'wisp'], ['bt-golem', 'golem'], ['bt-boss', 'boss']]) {
    await page.evaluate((kind) => { const B = window.__battle; const m = B.M.mobList.find((q) => q.kind === kind && q.alive !== false); if (m) { B.tp(m.x + 3.5, m.z + 3.5); B.cam.yaw = Math.atan2(-3.5, -3.5) + Math.PI; } }, kind);
    await page.waitForTimeout(2600);
    await page.screenshot({ path: `out/${name}.png` });
  }
  await browser.close();
})();
