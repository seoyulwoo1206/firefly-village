// node shotgame.js <prefix> : 실제 게임 화면(HUD 포함)을 찍는다
const { chromium } = require('playwright');
(async () => {
  const pre = process.argv[2] || 'out/g';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: +(process.env.DSF || 1) });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.goto('http://localhost:8765/game/index.html' + (process.argv[3] || ''), { waitUntil: 'load' });
  await p.waitForFunction('window.__game', null, { timeout: 90000 });
  await p.waitForFunction('window.__game.player.userData.skin', null, { timeout: 30000 }).catch(() => errs.push('skin not attached'));
  await p.waitForTimeout(800); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  const looks = [
    ['default', {}],
    ['cap', { hat: 'cap_red', face: 'glasses', neck: 'long_red', back: 'cape_navy', bottom: '#5a4a2a', top: '#3f8a4a' }],
    ['band', { hat: 'bond_baram', face: 'stache', neck: 'bond_momo', back: 'bond_deung', bottom: '#f2e2c0', top: '#e63946', hair: '#e8c36a' }],
    ['phones', { hat: 'phones', face: 'shades', neck: 'bond_nari', back: 'bear', bottom: '#ff8fc0', top: '#ffffff', hair: '#4ab8ff' }],
  ];
  for (const [name, w] of looks) {
    await p.evaluate((w) => { const G = window.__game; G.setHour(13); for (const k of Object.keys(G.save.wear)) G.save.wear[k] = null; Object.assign(G.save.wear, w); G.dressPlayer(); G.cam.yaw = (G.cam.yaw ?? 0); }, w);
    await p.waitForTimeout(700);
    // 카메라를 캐릭터 앞쪽으로 돌려 가까이서 본다
    const url = await p.evaluate(() => { const G = window.__game; const c = G.camera.clone(); const pp = G.player.position; const f = G.player.rotation.y; const out = [];
      for (const az of [0.5, 2.6]) { c.position.set(pp.x + Math.sin(f + az) * 5.2, pp.y + 2.3, pp.z + Math.cos(f + az) * 5.2); c.lookAt(pp.x, pp.y + 1.6, pp.z); c.updateMatrixWorld(); G.renderer.render(G.scene, c); out.push(G.renderer.domElement.toDataURL('image/jpeg', 0.9)); } return out; });
    const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1280, height: 400 });
    await pg.setContent('<body style="margin:0;display:flex">' + url.map((u) => `<img src="${u}" style="width:640px;height:400px;object-fit:cover">`).join(''));
    await pg.screenshot({ path: `${pre}-${name}.jpg`, type: 'jpeg', quality: 88 }); await pg.close();
  }
  await p.screenshot({ path: `${pre}-hud.jpg`, type: 'jpeg', quality: 85 });
  console.log(JSON.stringify(await p.evaluate(() => ({ errs: window.__game.errors.slice(0, 5) }))));
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
