const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('fv_help_seen_v3', '1'); } catch (e) {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.skills, null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const G = window.__game; const S = G.skills; const P = G.P; const out = {};
    const ALL = ['spin', 'guard', 'wave', 'flurry', 'flash', 'quake', 'bolt', 'heal', 'frost', 'orbit', 'chain', 'meteor', 'roar', 'iron'];
    G.save.skills.push(...ALL);
    for (const k of Object.keys(G.save.stats)) G.save.stats[k].lv = 8;
    const reset = () => { for (const k of Object.keys(P.cd)) P.cd[k] = 0; G.save.energy = 100; P.hurtCd = 0; P.attackCd = 0; };
    const park = (keep = []) => { for (const m of G.monsters) if (!keep.includes(m)) { m.position.x = 60; m.position.z = -60; m.userData.state = 'stun'; m.userData.timer = 99; } };
    const lp = () => ({ x: G.player.position.x - G.dunX, z: G.player.position.z });
    // --- 낭떠러지 앞 섬광 베기 ---
    G.enterDungeon('moss', 1);
    const pit = G.D.pit;
    out.pit = pit ? { z0: pit.z0, hw: pit.hw } : null;
    if (pit) {
      park();
      // 낭떠러지 북쪽(입구 쪽) 가장자리 1.5칸 앞에서 낭떠러지를 향해
      const edge = pit.hw; // |z| < hw 가 낭떠러지
      G.teleport('dungeon', 0, edge + 2.0, Math.PI); G.sim(0.1); reset();
      P.facing = Math.PI; P.inDir = null;
      const z0 = lp().z;
      G.useSkill('flash'); G.sim(0.6);
      out.flashPit = { z0, z1: lp().z, y: G.player.position.y, inPit: pit.inPit(lp().x, lp().z) };
      // 반대쪽(낭떠러지에서 멀어지는 쪽)으로는 7칸 다 간다
      G.teleport('dungeon', 0, edge + 2.0, 0); G.sim(0.1); reset(); P.facing = 0;
      const z2 = lp().z; G.useSkill('flash'); G.sim(0.6);
      out.flashFree = { z0: z2, z1: lp().z };
    }
    // --- 받아치기: 맞으면 막고, from 없는 피해(떨어짐)는 못 막는다 ---
    G.teleport('dungeon', 0, (pit ? pit.hw : 0) + 6, Math.PI); G.sim(0.1); reset(); park();
    G.save.hp = 100;
    G.useSkill('guard'); G.sim(0.1);
    G.hurt(30, G.player.position.clone().add({ x: 0, y: 0, z: -2 }));
    out.guardBlock = { hp: G.save.hp, cd: +P.cd.guard.toFixed(2) };
    reset(); G.sim(1); reset(); G.save.hp = 100;
    G.useSkill('guard'); G.sim(0.1); G.hurt(30, null);
    out.guardNoFrom = { hp: G.save.hp };
    G.sim(1.2); reset(); G.save.hp = 100;
    G.useSkill('guard'); G.sim(1.0); G.hurt(30, G.player.position.clone().add({ x: 0, y: 0, z: -2 }));
    out.guardLate = { hp: G.save.hp };
    // --- 무쇠 몸 ---
    G.sim(1); reset(); G.save.hp = 100;
    const p0 = G.player.position.clone();
    G.useSkill('iron'); G.sim(0.1); G.hurt(30, G.player.position.clone().add({ x: 0, y: 0, z: -2 }));
    G.sim(0.3);
    out.iron = { hp: G.save.hp, moved: +G.player.position.distanceTo(p0).toFixed(2) };
    G.sim(7); reset(); G.save.hp = 100;
    const p1 = G.player.position.clone();
    G.hurt(30, G.player.position.clone().add({ x: 0, y: 0, z: -2 })); G.sim(0.3);
    out.noIron = { hp: G.save.hp, moved: +G.player.position.distanceTo(p1).toFixed(2) };
    // --- 헛쓰기 막기 ---
    reset(); G.save.hp = 9999; G.sim(0.1); const e0 = G.save.energy;
    G.useSkill('heal'); out.healFull = { cd: P.cd.heal, used: e0 - G.save.energy, hp: G.save.hp };
    G.useSkill('chain'); out.chainNoTarget = { cd: P.cd.chain, used: e0 - G.save.energy };
    // --- 기합 배수 ---
    G.save.hp = 100;
    const m = G.monsters[0]; const here = lp();
    m.position.x = here.x; m.position.z = here.z - 2.5; m.userData.maxHp = 1e6; m.userData.hp = 1e6;
    const avg = () => { let t = 0; for (let i = 0; i < 300; i++) { const h = m.userData.hp; G.damageMonster(m, 0, null); t += 0; } return t; };
    // rollDamage는 밖에 안 나와 있어서 회오리로 잰다
    const spinDmg = () => { let sum = 0; for (let i = 0; i < 40; i++) { reset(); P.counter = 0; const h = m.userData.hp; m.position.x = here.x; m.position.z = here.z - 2.5; G.useSkill('spin'); sum += h - m.userData.hp; } return sum / 40; };
    const base = spinDmg();
    reset(); G.useSkill('roar'); m.position.x = here.x; m.position.z = here.z - 2.5;
    const buffed = spinDmg();
    out.roar = { base: +base.toFixed(1), buffed: +buffed.toFixed(1), ratio: +(buffed / base).toFixed(2) };
    // --- 얼음 고리: 보스는 느려지기만 ---
    G.sim(9);
    G.enterDungeon('moss', 3);
    const boss = G.monsters.find((x) => x.userData.boss);
    out.hasBoss = Boolean(boss);
    if (boss) {
      const bx = boss.position.x; const bz = boss.position.z;
      G.teleport('dungeon', bx, bz + 4, Math.PI); reset();
      const st0 = boss.userData.state;
      G.useSkill('frost');
      out.frostBoss = { st0, st: boss.userData.state, slowT: boss.userData.slowT, dmg: boss.userData.maxHp - boss.userData.hp };
    }
    // --- 검기: 벽에 막힌다 ---
    G.enterDungeon('moss', 1); park(); reset();
    const before = S.effs.length;
    const D = G.D; const wall = D.colliders.find((c) => !c.ref && c.h > 2.4 && c.hw !== undefined);
    out.wall = wall ? { x: wall.x, z: wall.z, hw: wall.hw, hd: wall.hd } : null;
    // --- 쓰러지면/나가면 이펙트 정리 ---
    G.useSkill('orbit'); G.useSkill('roar'); G.useSkill('meteor'); G.sim(0.2);
    out.active = { effs: S.effs.length, st: { ...S.st } };
    G.enterDungeon('moss', 2);
    out.cleared = { effs: S.effs.length, st: { ...S.st } };
    // --- 파쿠르 발판 위에서는 막힘 ---
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('ERRORS', errors.slice(0, 10));
  await browser.close();
})();
