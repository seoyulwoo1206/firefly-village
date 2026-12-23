const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.skills, null, { timeout: 120000 });
  await page.evaluate(() => { localStorage.setItem('fv_help_seen_v3', '1'); document.getElementById('help')?.classList.add('hidden'); });
  const r = await page.evaluate(() => {
    const G = window.__game; const S = G.skills; const out = {};
    out.loadout0 = JSON.stringify(S.loadout());
    G.save.skills.push('bolt', 'spin');
    G.save.loadout = undefined;
    out.loadoutOld = JSON.stringify(S.loadout());
    for (const k of Object.keys(G.save.stats)) G.save.stats[k].lv = 10;
    G.save.coins = 5000; G.save.hp = 60;
    return out;
  });
  console.log(r);
  const ids = ['guard', 'wave', 'flurry', 'flash', 'quake', 'heal', 'frost', 'orbit', 'chain', 'meteor', 'roar', 'iron'];
  for (const id of ids) {
    const res = await page.evaluate((id) => {
      const G = window.__game; const S = G.skills; const P = G.P;
      if (!G.save.skills.includes(id)) G.save.skills.push(id);
      G.enterDungeon('moss', 1);
      S.equip(id, 0);
      G.save.energy = 100; G.save.hp = 60;
      // 몬스터 넷을 내 앞에 모아 세운다
      const ms = G.monsters.slice(0, 4);
      const px = G.player.position.x - G.dunX; const pz = G.player.position.z;
      P.facing = Math.PI; // -z 쪽
      ms.forEach((m, i) => { m.position.x = px + (i - 1.5) * 1.6; m.position.z = pz - 3 - (i % 2) * 2.5; m.userData.stun = 0; m.userData.state = 'stun'; m.userData.timer = 3; m.userData.aggro = true; });
      for (const m of G.monsters.slice(4)) { m.position.x = px + 40; m.position.z = pz - 40; }
      const hp0 = ms.map((m) => m.userData.hp);
      const pos0 = G.player.position.clone();
      for (const k of Object.keys(P.cd)) P.cd[k] = 0;
      if (id === 'guard') { G.useSkill(id); G.sim(0.2); G.hurt(20, G.player.position.clone().add({ x: 0, y: 0, z: -2 })); }
      else G.useSkill(id);
      const cd = P.cd[id];
      G.sim(0.15);
      const effN = S.effs.length;
      return { id, cd, effN, hp0, ms: ms.map((m) => m.id), pos0: [pos0.x, pos0.z] };
    }, id);
    await page.evaluate(() => { const G = window.__game; G.renderer.render(G.scene, G.camera); });
    await page.screenshot({ path: `/tmp/skilltest/shots/${id}-a.jpg`, type: 'jpeg', quality: 70 });
    const res2 = await page.evaluate(({ id, hp0, pos0 }) => {
      const G = window.__game; const S = G.skills;
      G.sim(1.2);
      const ms = G.monsters;
      const alive = ms.slice(0, 4).map((m) => `${m.userData.hp}/${m.userData.maxHp}:${m.userData.state}`);
      const r = { n: ms.length, alive, hp: G.save.hp, st: JSON.stringify(S.st), moved: Math.hypot(G.player.position.x - pos0[0], G.player.position.z - pos0[1]).toFixed(2), effs: S.effs.length, energy: G.save.energy };
      G.sim(10);
      r.effsEnd = S.effs.length; r.stEnd = JSON.stringify(S.st);
      return r;
    }, res);
    console.log(id, JSON.stringify(res), JSON.stringify(res2));
  }
  console.log('ERRORS', errors.slice(0, 10));
  await browser.close();
})();
