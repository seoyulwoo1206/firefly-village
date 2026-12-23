// 게임을 실제로 띄워서 주인공을 여러 각도·동작으로 찍는다
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1100, height: 640 } });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto('http://localhost:8765/game/index.html' + (process.argv[2] || ''), { waitUntil: 'load' });
  await p.waitForFunction('window.__game', null, { timeout: 90000 });
  await p.waitForFunction('window.__game.player.userData.skin || window.__noSkin', null, { timeout: 20000 }).catch(() => errs.push('skin not attached'));
  const shot = async (name, code) => {
    const url = await p.evaluate(async (code) => {
      const G = window.__game; const THREE_cam = G.camera.clone();
      const view = (az, d = 7, h = 2.4) => { const pp = G.player.position; const f = G.player.rotation.y; THREE_cam.position.set(pp.x + Math.sin(f + az) * d, pp.y + h, pp.z + Math.cos(f + az) * d); THREE_cam.lookAt(pp.x, pp.y + 1.5, pp.z); THREE_cam.updateMatrixWorld(); };
      const fn = new Function('G', 'view', 'return (async () => {' + code + '})()'); await fn(G, view);
      G.renderer.render(G.scene, THREE_cam);
      return G.renderer.domElement.toDataURL('image/jpeg', 0.9);
    }, code);
    fs.writeFileSync(`out/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  };
  const steps = JSON.parse(fs.readFileSync(process.argv[3] || 'steps.json', 'utf8'));
  for (const [name, code] of steps) { try { await shot(name, code); } catch (e) { errs.push(name + ': ' + String(e).slice(0, 300)); } }
  console.log(JSON.stringify(await p.evaluate(() => ({ skin: !!window.__game.player.userData.skin, errs: window.__game.errors.slice(0, 5), tris: window.__game.renderer.info.render.triangles }))));
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
