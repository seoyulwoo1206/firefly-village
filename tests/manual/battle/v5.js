const { open } = require('./lib.js');
const out = []; const ok = (name, cond, extra = '') => { out.push(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
(async () => {
  const { browser, page, errors } = await open({ bots: 3, mobs: true });
  const ev = (fn, a) => page.evaluate(fn, a);
  // 1. XP → level → offer → pick
  let r = await ev(() => { const B = __battle; B.gainXp(40); B.sim(0.1); return { lv: B.P.lv, offer: B.P.offer, shown: !document.getElementById('perkPick').classList.contains('hidden'), cards: document.querySelectorAll('.perk-card').length }; });
  ok('levelup offer', r.lv === 2 && r.offer?.length === 3 && r.shown && r.cards === 3, JSON.stringify(r));
  await page.keyboard.press('KeyY');
  r = await ev(() => { const B = __battle; return { perks: B.P.perks, offer: B.P.offer, chips: document.querySelectorAll('#perkRow .perk-chip').length }; });
  ok('pick with Y', Object.keys(r.perks).length === 1 && !r.offer && r.chips === 1, JSON.stringify(r));
  // multi level
  r = await ev(() => { const B = __battle; B.gainXp(300); B.sim(0.1); const a = B.P.pend; B.pickPerk(0); B.pickPerk(0); B.pickPerk(0); B.pickPerk(0); return { lv: B.P.lv, pendBefore: a, pend: B.P.pend, n: Object.values(B.P.perks).reduce((x, y) => x + y, 0) }; });
  ok('multi level', r.lv >= 5 && r.pend === 0 && r.n === r.lv - 1, JSON.stringify(r));
  // 2. slime fight: teleport near a slime camp, let it attack
  r = await ev(() => { const B = __battle; const P = B.P; P.perks = {}; P.maxHp = 100; P.hp = 100; const s = B.M.mobList.find((m) => m.kind === 'slime'); B.tp(s.x + 5, s.z); B.sim(0.2); const hp0 = P.hp; let wind = 0; for (let i = 0; i < 120; i++) { B.sim(0.05); if (s.st === 2) wind++; } return { hp0, hp: P.hp, wind, target: !!s.target, dist: Math.hypot(s.x - P.x, s.z - P.z), sx: s.x, hx: s.hx }; });
  ok('slime attacks', r.hp < r.hp0 && r.wind > 0, JSON.stringify(r));
  await ev(() => { __battle.give('sword', 2); __battle.P.hp = 100; });
  await page.waitForTimeout(400);
  r = await ev(async () => { const B = __battle; const P = B.P; P.hp = 100; const xp0 = P.xp; const s = B.M.mobList.filter((m) => m.kind === 'slime' && m.alive).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; const hp0 = s.hp; for (let i = 0; i < 60 && s.alive; i++) { P.hp = 100; B.attack(); B.sim(0.1); await new Promise((r) => setTimeout(r, 130)); B.sim(0.4); } return { alive: s.alive, hp0, hp: s.hp, xp: P.xp - xp0, d: Math.hypot(s.x - P.x, s.z - P.z) }; });
  ok('kill slime', !r.alive && r.xp >= 14, JSON.stringify(r));
  // 3. guard: block frontal hit
  r = await ev(() => { const B = __battle; const P = B.P; P.hp = 100; P.sh = 0; P.inv = 0; const v = B.A.pois[0]; B.tp(v.x, v.z); B.sim(0.6); B.guardHold = true; B.sim(0.5); const g = P.guard; const f = P.face; const kx = -Math.sin(f); const kz = -Math.cos(f); B.takeHit(20, kx, kz, null, 0, { m: true }); const hpBlock = P.hp; const st = P.stance; P.inv = 0; B.takeHit(20, -kx, -kz, null, 0, { m: true }); const hpBack = P.hp; P.inv = 0; B.takeHit(20, kx, kz, null, 0, { hv: true }); return { g, hpBlock, st, hpBack, afterHv: P.hp, stun: P.stun, guard: P.guard }; });
  ok('guard blocks front', r.g && r.hpBlock === 95 && r.st === 75, JSON.stringify(r));
  ok('guard not from behind', r.hpBack === 75, '');
  ok('heavy breaks guard', r.stun > 0.5 && !r.guard && r.afterHv === 63, '');
  // parry
  r = await ev(() => { const B = __battle; const P = B.P; B.guardHold = false; B.sim(2.5); P.hp = 100; P.inv = 0; B.guardHold = true; B.sim(0.1); const f = P.face; B.takeHit(30, -Math.sin(f), -Math.cos(f), null, 0, { m: true }); const a = { hp: P.hp, power: P.power, guard: P.guard, gT: P.guardT, ok: P.parryOk }; B.guardHold = false; B.sim(0.1); return a; });
  ok('parry', r.hp === 100 && r.power > 0, JSON.stringify(r));
  // 4. plunge
  r = await ev(() => { const B = __battle; const P = B.P; P.stun = 0; P.cd = 0; B.sim(0.5); B.jump(); B.sim(0.3); const y = P.y; const a = B.attack(); const pl = !!P.plunge; B.sim(0.6); return { a, pl, y, ground: P.ground, plAfter: !!P.plunge }; });
  ok('plunge', r.a === true && r.pl && r.ground && !r.plAfter, JSON.stringify(r));
  // 5. double jump perk
  r = await ev(() => { const B = __battle; const P = B.P; B.perk('djump'); B.sim(1); B.jump(); B.sim(0.35); const vy0 = P.vy; const j2 = B.jump(); const vy1 = P.vy; const j3 = B.jump(); B.sim(1.5); return { vy0, j2, vy1, j3 }; });
  ok('double jump', r.j2 === true && r.vy1 > 5 && r.j3 === false, JSON.stringify(r));
  // 6. golem + boss
  r = await ev(async () => { const B = __battle; const P = B.P; const g = B.M.mobList.find((m) => m.kind === 'golem'); B.tp(g.x + 4, g.z); P.perks = {}; let kinds = {}; let minHp = 100; for (let i = 0; i < 160; i++) { P.hp = Math.max(P.hp, 60); B.sim(0.05); if (g.atk) kinds[g.atk.k] = 1; minHp = Math.min(minHp, P.hp); if (i === 60) { B.tp(g.x + 11, g.z); } } return { kinds, minHp, ghp: g.hp, st: g.st }; });
  ok('golem attacks', r.kinds.slam && r.kinds.rock, JSON.stringify(r));
  r = await ev(async () => { const B = __battle; const P = B.P; const b = B.M.boss; B.tp(b.x + 12, b.z); let kinds = {}; for (let i = 0; i < 200; i++) { P.hp = 100; B.sim(0.05); if (b.atk) kinds[b.atk.k] = 1; if (i === 100) B.tp(b.x + 5, b.z); } const bar = !document.getElementById('bossBar').classList.contains('hidden'); for (let i = 0; i < 12 && b.alive; i++) B.mobHit(b, 200, 0, 0, B.me); B.sim(0.2); return { kinds, bar, alive: b.alive, lv: P.lv, drops: B.M.drops.size, hp: P.hp, sh: P.sh }; });
  ok('boss', r.kinds.rain && r.kinds.slam && r.bar && !r.alive && r.sh === 100, JSON.stringify(r));
  await page.waitForTimeout(300);
  // 7. bots level over time and fight
  r = await ev(() => { const B = __battle; for (const b of B.M.bots) { b.think = 0; } B.P.hp = 100; B.tp(0, 0); for (let i = 0; i < 900; i++) { B.P.hp = 100; B.P.inv = 9; B.sim(0.1); } return { bots: B.M.bots.map((b) => ({ lv: b.e.lv, hp: Math.round(b.hp), alive: b.e.alive, w: b.e.w })), mobsAlive: B.M.mobList.filter((m) => m.alive).length, t: B.matchTime() }; });
  ok('bots progress', r.bots.some((b) => b.lv > 1), JSON.stringify(r));
  console.log(out.join('\n')); console.log('errors', errors);
  await browser.close();
})().catch((e) => { console.log(out.join('\n')); console.error(e); process.exit(1); });
