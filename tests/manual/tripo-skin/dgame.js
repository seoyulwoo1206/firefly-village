// 던전에 들어가서 몬스터를 가까이에서 찍고, 맞음·예고·죽음을 확인한다
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1100, height: 640 } });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto('http://localhost:8765/game/index.html', { waitUntil: 'load' });
  await p.waitForFunction('window.__game', null, { timeout: 90000 });
  await p.waitForTimeout(4000);
  const ids = (process.argv[2] || 'moss').split(',');
  for (const id of ids) {
    const info = await p.evaluate(async (id) => {
      const G = window.__game; const [did, fl] = id.split('@'); G.enterDungeon(did, +(fl || 1)); await new Promise((r) => setTimeout(r, 300)); G.sim(0.4);
      const cam = G.camera.clone(); const out = { shots: [], mons: G.monsters.map((m) => `${m.userData.spec}${m.userData.tripo ? '' : '(old)'}`) };
      const shotAt = (m, d = 6, az = 0.5) => { const pp = m.getWorldPosition(new cam.position.constructor()); const f = m.rotation.y; cam.position.set(pp.x + Math.sin(f + az) * d, pp.y + 2.2 + d * 0.15, pp.z + Math.cos(f + az) * d); cam.lookAt(pp.x, pp.y + m.userData.barY * 0.4, pp.z); cam.updateMatrixWorld(); G.renderer.render(G.scene, cam); return G.renderer.domElement.toDataURL('image/jpeg', 0.88); };
      const seen = new Set();
      for (const m of G.monsters) { if (seen.has(m.userData.spec)) continue; seen.add(m.userData.spec); out.shots.push([m.userData.spec, shotAt(m, 4 + m.userData.radius * 3)]); }
      // 맞았을 때 흰 번쩍
      const m0 = G.monsters[0]; const hp0 = m0.userData.hp; G.damageMonster(m0, 1, null); G.sim(0.05);
      out.flash = { glow: m0.userData.glow.length, mode: m0.userData.glowMode, hp: [hp0, m0.userData.hp] };
      out.shots.push(['hit-' + m0.userData.spec, shotAt(m0, 4 + m0.userData.radius * 3)]);
      // 죽이기
      const n0 = G.monsters.length; G.damageMonster(m0, 99999, null); G.sim(1.5); out.killed = [n0, G.monsters.length];
      out.errors = G.errors.slice(0, 5);
      return out;
    }, id);
    info.shots.forEach(([n, url]) => fs.writeFileSync(`out/dun-${id.replace('@','_')}-${n.replace(':', '_')}.jpg`, Buffer.from(url.split(',')[1], 'base64')));
    delete info.shots; console.log(id, JSON.stringify(info));
  }
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
