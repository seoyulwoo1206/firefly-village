const { chromium } = require('playwright');
const mode = process.argv[2] || 'pc';
const VP = { pc: { w: 1280, h: 760, touch: false }, land: { w: 800, h: 360, touch: true }, port: { w: 390, h: 800, touch: true }, pad: { w: 1024, h: 768, touch: true } }[mode];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: VP.w, height: VP.h }, hasTouch: VP.touch, isMobile: VP.touch, deviceScaleFactor: VP.touch ? 2 : 1 });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('fv_help_seen_v3', '1'); } catch (e) {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.skills, null, { timeout: 120000 });
  await page.evaluate(() => { document.getElementById('help')?.classList.add('hidden'); });
  const shot = async (name) => { await page.evaluate(() => { const G = window.__game; G.sim(0.1); G.layoutHud(); G.renderer.render(G.scene, G.camera); }); await page.waitForTimeout(250); await page.screenshot({ path: `/tmp/skilltest/shots/${mode}-${name}.png` }); };
  const log = (...a) => console.log(mode, ...a);
  // 1) 아무것도 안 배운 상태
  await page.evaluate(() => { const G = window.__game; G.skills.toggle(true); });
  await shot('1-empty');
  // 2) 몇 개 배운 상태 (능력치 6)
  await page.evaluate(() => {
    const G = window.__game;
    for (const k of Object.keys(G.save.stats)) G.save.stats[k].lv = 6;
    G.save.coins = 700;
    G.save.skills.push('spin', 'bolt');
    G.skills.refresh();
  });
  log('old-save loadout', await page.evaluate(() => JSON.stringify(window.__game.skills.loadout())));
  // 도장에서 배우기
  await page.evaluate(() => { const G = window.__game; const p = G.PLACES.dojo; G.teleport('city', p.x + Math.sin(p.yaw) * 3, p.z + Math.cos(p.yaw) * 3); G.sim(0.2); G.openPlace('dojo'); });
  await shot('2-dojo');
  // 실제 단추로 배우기: '기술: 검기 날리기'
  for (const name of ['기술: 검기 날리기', '기술: 받아치기']) {
    const row = page.locator('#placePanel button', { hasText: name }).first();
    if (VP.touch) await row.tap(); else await row.click();
    await page.evaluate(() => window.__game.sim(0.1));
  }
  log('after learn', await page.evaluate(() => JSON.stringify({ sk: window.__game.save.skills, L: window.__game.skills.loadout(), coins: window.__game.save.coins })));
  await page.evaluate(() => { const G = window.__game; G.skills.toggle(true); });
  await shot('3-panel-full');
  // 꽉 찬 상태에서 안 끼운 기술 누르기 → 안내, 칸 고르고 누르기 → 바뀜
  const tapRow = async (name) => { const row = page.locator('#skillPanel .skp-row', { hasText: name }).first(); await row.scrollIntoViewIfNeeded(); if (VP.touch) await row.tap(); else await row.click(); };
  await tapRow('받아치기');
  log('full click', await page.evaluate(() => JSON.stringify(window.__game.skills.loadout())));
  const slot = page.locator('#skillPanel .skp-slot:not(.fixed)').nth(1);
  if (VP.touch) await slot.tap(); else await slot.click();
  await shot('4-slot-selected');
  await tapRow('받아치기');
  log('swap into slot 2', await page.evaluate(() => JSON.stringify(window.__game.skills.loadout())));
  await tapRow('회오리 베기');
  log('unequip spin', await page.evaluate(() => JSON.stringify(window.__game.skills.loadout())));
  await tapRow('반딧불 탄');
  log('equip bolt to empty', await page.evaluate(() => JSON.stringify(window.__game.skills.loadout())));
  await shot('5-panel-after');
  // 던전 안: 못 바꿈
  await page.evaluate(() => { const G = window.__game; G.togglePanel('skillPanel', false); G.enterDungeon('moss', 1); G.sim(0.3); });
  await shot('6-dungeon-hud');
  await page.evaluate(() => { const G = window.__game; G.skills.toggle(true); });
  await tapRow('회오리 베기');
  log('in dungeon click (no change expected)', await page.evaluate(() => JSON.stringify(window.__game.skills.loadout())));
  await shot('7-dungeon-locked');
  await page.evaluate(() => { const G = window.__game; G.togglePanel('skillPanel', false); });
  // 키/단추로 쓰기
  if (!VP.touch) {
    await page.evaluate(() => { for (const k of Object.keys(window.__game.P.cd)) window.__game.P.cd[k] = 0; });
    for (const k of ['r', 't', 'v']) { await page.keyboard.press(k); await page.evaluate(() => window.__game.sim(0.05)); }
    log('cd after R,T,V', await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(window.__game.P.cd).filter(([, v]) => v > 0).map(([k, v]) => [k, +v.toFixed(1)])))));
    await page.keyboard.press('n'); await page.evaluate(() => window.__game.sim(0.05));
    log('N opens', await page.evaluate(() => window.__game.skills.isOpen()));
    await page.keyboard.press('n');
  } else {
    await page.evaluate(() => { for (const k of Object.keys(window.__game.P.cd)) window.__game.P.cd[k] = 0; });
    for (const id of ['tSpin', 'tBolt', 'tSk3']) { await page.locator('#' + id).tap(); await page.evaluate(() => window.__game.sim(0.05)); }
    log('cd after 3 taps', await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(window.__game.P.cd).filter(([, v]) => v > 0).map(([k, v]) => [k, +v.toFixed(1)])))));
    await shot('8-touch-cooldown');
    log('rects', await page.evaluate(() => JSON.stringify(['tSpin', 'tBolt', 'tSk3', 'tDash', 'tCam', 'tInteract', 'joy', 'invBtn', 'quests', 'dunHud'].map((id) => { const e = document.getElementById(id); const r = e.getBoundingClientRect(); return [id, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }))));
  }
  // 훈련장 체험: 회오리를 뺀 상태에서 회오리 훈련장
  await page.evaluate(() => { const G = window.__game; G.enterDungeon('arena', 1, { train: 'spin' }); G.sim(0.3); });
  log('trial slot0', await page.evaluate(() => JSON.stringify([0, 1, 2].map((i) => window.__game.skills.slotSkill(i)))));
  await shot('9-training');
  await page.evaluate(() => { const G = window.__game; G.leaveDungeon(); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const G = window.__game; G.sim(1); G.togglePanel('statPanel', true); });
  await shot('10-stat');
  log('ERRORS', JSON.stringify(errors.slice(0, 8)));
  await browser.close();
})();
