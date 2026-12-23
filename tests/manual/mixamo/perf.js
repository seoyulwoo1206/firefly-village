const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const q of ['?nomotion=1', '', '?nomotion=1', '']) {
    const p = await (await b.newContext({ viewport: { width: 640, height: 400 } })).newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
    await p.goto('http://localhost:8765/game/index.html' + q); await p.waitForFunction('window.__game'); await p.waitForFunction('window.__game.player.userData.skin', null, { timeout: 30000 });
    await p.waitForTimeout(1500); await p.keyboard.press('Enter');
    const r = await p.evaluate(() => { const G = window.__game; G.setHour(12); G.teleport('city', 0, 8, Math.PI); G.sim(1, 1 / 30);
      // 동작 계산만: 게임 걸음 + 뼈 맞추기(updateMatrixWorld)를 300번
      let t0 = performance.now(); for (let i = 0; i < 300; i++) { G.sim(1 / 60, 1 / 60); } const tSim = (performance.now() - t0) / 300;
      t0 = performance.now(); for (let i = 0; i < 300; i++) { G.scene.updateMatrixWorld(); } const tMat = (performance.now() - t0) / 300;
      return { sim: +tSim.toFixed(3), mat: +tMat.toFixed(3), motion: !!G.player.userData.skin?.motion }; });
    console.log(q || '(기본)', JSON.stringify(r), errs.join('|'));
    await p.close();
  }
  await b.close();
})();
