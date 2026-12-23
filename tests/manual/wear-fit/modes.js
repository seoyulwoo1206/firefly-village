const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, q, block] of [['classic', '?classic=1', false], ['nomotion', '?nomotion=1', false], ['glb-fail', '', true], ['normal', '', false]]) {
    const ctx = await b.newContext({ viewport: { width: 900, height: 560 } });
    await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
    if (block) await ctx.route('**/assets/chars/*.glb*', (r) => r.abort());
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 300)));
    p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
    await p.goto('http://localhost:8765/game/index.html' + q, { waitUntil: 'load' });
    await p.waitForFunction('window.__game', null, { timeout: 90000 });
    await p.waitForTimeout(2500); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const G = window.__game; Object.assign(G.save.wear, { hat: 'cap_red', face: 'glasses', neck: 'bond_momo', back: 'cape_red' }); G.dressPlayer(); G.sim(1, 1 / 30);
      const u = G.player.userData; const hat = u.wearG.hat; let domeX = 0; hat.traverse((o) => { if (o.isMesh && o.geometry.type === 'SphereGeometry' && !domeX) domeX = +(o.geometry.parameters.radius * o.scale.x).toFixed(3); });
      const c = G.camera.clone(); const pp = G.player.position; c.position.set(pp.x + 2.5, pp.y + 2.4, pp.z + 4.2); c.lookAt(pp.x, pp.y + 1.6, pp.z); c.updateMatrixWorld(); G.renderer.render(G.scene, c);
      return { skin: !!u.skin, skinKey: u.skinKey ?? null, capDomeRx: domeX, folkSkin: G.residents.list.filter((x) => x.mesh.userData.skin).length, errs: G.errors.slice(0, 3), img: G.renderer.domElement.toDataURL('image/jpeg', 0.85) }; });
    require('fs').writeFileSync(`out/mode-${name}.jpg`, Buffer.from(r.img.split(',')[1], 'base64')); delete r.img;
    console.log(name, JSON.stringify(r), 'errors:', errs.length ? errs.join(' | ') : 'none');
    await ctx.close();
  }
  await b.close();
})();
