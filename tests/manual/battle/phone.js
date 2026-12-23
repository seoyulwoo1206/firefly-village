const { open } = require('./lib.js');
const SEL = ['.top-mid', '#feed', '#mapBox', '#bars', '#slots', '#wName', '.sk0 button', '.sk1 button', '#tAtk', '#tJump', '#tDash', '#tGuard', '#joy', '#menuBtn', '#perkPick', '#bossBar', '#announce', '#center', '#stance', '#toast', '#killPop', '#useBar', '#pickBubble'];
(async () => {
  for (const [name, vp] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }], ['small', { width: 360, height: 640 }], ['pc', { width: 1280, height: 720 }], ['pcsmall', { width: 1024, height: 600 }]]) {
    const touch = !name.startsWith('pc');
    const { browser, page, errors } = await open({ bots: 5, viewport: vp, touch, dsf: 1, mobs: true });
    await page.evaluate(() => { const B = __battle; const P = B.P; B.give('sword', 2); const b = B.M.boss; B.tp(b.x + 10, b.z + 2); B.cam.yaw = Math.atan2(P.x - b.x, P.z - b.z); B.mobHit(b, 100, 0, 0, B.me); B.perk('sharp', 2); B.perk('vamp'); B.perk('djump'); B.perk('tough', 2); B.perk('crit'); B.perk('swift', 2); B.perk('haste'); P.uses.bandage = 3; B.renderSlots(); B.guardHold = true; for (let i = 0; i < 10; i++) { P.hp = 120; B.sim(0.05); } B.gainXp(120); B.sim(0.05); B.draw(); document.getElementById('announce').textContent = '☄️ 별똥별이 떨어져요! 지도에서 찾아봐요'; document.getElementById('announce').classList.remove('hidden'); document.getElementById('announce').style.animation = 'none'; });
    await page.waitForTimeout(700); await page.evaluate(() => __battle.draw()); await page.screenshot({ path: `/tmp/bt/p-${name}.png` });
    const pairs = await page.evaluate((SEL) => { const vis = (el) => el && !el.closest('.hidden') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0; const rs = SEL.map((s) => [s, document.querySelector(s)]).filter(([, e]) => vis(e)).map(([s, e]) => [s, e.getBoundingClientRect()]); const out = []; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i][1]; const b = rs[j][1]; const w = Math.min(a.right, b.right) - Math.max(a.left, b.left); const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 2 && h > 2) out.push(`${rs[i][0]} x ${rs[j][0]} (${Math.round(w)}x${Math.round(h)})`); } const cut = rs.filter(([, r]) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(([s]) => s); return { out, cut }; }, SEL);
    console.log(name, JSON.stringify(pairs), errors);
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
