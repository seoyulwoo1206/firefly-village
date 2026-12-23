// 보여 줄 화면 사진: 기술마다 가장 보기 좋은 순간
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('fv_help_seen_v3', '1'); } catch (e) {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + String(e)));
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.skills, null, { timeout: 120000 });
  await page.evaluate(() => {
    const G = window.__game;
    G.save.skills.push('spin', 'guard', 'wave', 'flurry', 'flash', 'quake', 'bolt', 'heal', 'frost', 'orbit', 'chain', 'meteor', 'roar', 'iron');
    for (const k of Object.keys(G.save.stats)) G.save.stats[k].lv = 6;
    G.save.level = 30; G.save.xp = 0;
    document.getElementById('quests').classList.add('closed');
    window.requestAnimationFrame = () => 0; // 실시간 루프를 멈추고 sim으로만 돌린다
  });
  const T = { guard: 0.06, wave: 0.16, flurry: 0.5, flash: 0.1, quake: 0.26, heal: 0.3, frost: 0.3, orbit: 1.0, chain: 0.12, meteor: 0.74, roar: 0.16, iron: 0.6 };
  for (const [id, t] of Object.entries(T)) {
    await page.evaluate(({ id, t }) => {
      const G = window.__game; const S = G.skills; const P = G.P;
      G.enterDungeon('frost', 1);
      S.equip(id, 0); S.equip('bolt', 1); S.equip('spin', 2);
      G.save.energy = 100; G.save.hp = 80;
      const px = G.player.position.x - G.dunX; const pz = G.player.position.z;
      P.facing = Math.PI;
      const ms = G.monsters.slice(0, 5);
      const spots = id === 'wave' || id === 'flash' || id === 'quake' ? [[0, -3.5], [0.6, -6], [-0.5, -8.5], [2.5, -5], [-3, -7]] : [[-1.8, -3], [1.6, -3.4], [0, -5.2], [3.4, -1], [-3.6, -1.4]];
      ms.forEach((m, i) => { m.position.x = px + spots[i][0]; m.position.z = pz + spots[i][1]; m.userData.state = 'stun'; m.userData.timer = 3; m.userData.aggro = true; m.userData.maxHp *= 6; m.userData.hp = m.userData.maxHp; m.rotation.y = 0; });
      for (const m of G.monsters.slice(5)) { m.position.x = px + 40; m.position.z = pz - 40; }
      for (const k of Object.keys(P.cd)) P.cd[k] = 0;
      G.cam.yaw = Math.PI + 0.5; G.cam.pitch = 0.5; G.cam.dist = 12; P.snapCam = true;
      G.sim(0.1);
      if (id === 'guard') { G.useSkill(id); G.sim(0.25); G.hurt(20, G.player.position.clone().add({ x: 0, y: 0, z: -2 })); }
      else G.useSkill(id);
      G.sim(t, 0.02);
      G.layoutHud();
      G.renderer.render(G.scene, G.camera);
    }, { id, t });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `/tmp/skilltest/shots/fx-${id}.png` });
  }
  console.log('ERRORS', errors.slice(0, 5));
  await browser.close();
})();
