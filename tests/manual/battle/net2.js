// 두 탭: 몬스터 동기화, 손님이 몬스터 잡기, 막기·받아치기, 레벨 표시
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 650 } });
  const errors = [];
  const mk = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto('http://127.0.0.1:8765/battle.html?net=local'); await p.waitForFunction(() => window.__battle); return p; };
  const a = await mk(); const b = await mk();
  await a.click('.type-seg [data-v="0"], [data-v="0"]'); await a.click('#createBtn'); await a.waitForSelector('#startBtn:visible');
  const code = await a.textContent('#roomCode');
  await b.fill('#codeInput', code); await b.click('#joinBtn');
  await a.waitForFunction(() => window.__battle.people.size === 1); await b.waitForFunction(() => window.__battle.host);
  await a.click('#startBtn'); await b.waitForFunction(() => window.__battle.M);
  const both = async (f, arg) => { await a.evaluate(f, arg); await b.evaluate(f, arg); };
  await both(() => { const B = window.__battle; B.skip(4); B.sim(0.3); B.jumpOff(true); });
  const res = []; const ok = (n, c, d) => { res.push(c); console.log(c ? 'PASS' : 'FAIL', n, d ?? ''); };
  const step = async (s) => { for (let i = 0; i < s / 0.1; i++) { await both(() => { const B = window.__battle; B.P.hp = Math.max(B.P.hp, 1); B.sim(0.1); }); await a.waitForTimeout(12); } };
  // 1) 몬스터 수·자리 같음
  const ca = await a.evaluate(() => window.__battle.M.mobList.map((m) => m.kind + Math.round(m.hx) + ',' + Math.round(m.hz)).join('|'));
  const cb = await b.evaluate(() => window.__battle.M.mobList.map((m) => m.kind + Math.round(m.hx) + ',' + Math.round(m.hz)).join('|'));
  ok('같은 몬스터 배치', ca === cb && ca.length > 100);
  // 2) 손님 B가 슬라임 옆으로 → 방장 쪽 슬라임이 B를 쫓고 B가 맞음
  const s = await a.evaluate(() => { const m = window.__battle.M.mobList.find((m) => m.kind === 'slime'); return { n: m.n, x: m.x, z: m.z, hp: m.hp }; });
  await b.evaluate((s) => { const B = window.__battle; B.tp(s.x + 3, s.z); B.give('sword', 2); B.P.hp = 100; }, s);
  await a.evaluate(() => { const B = window.__battle; B.tp(-150, -150); });
  await step(4);
  const r2 = await b.evaluate((s) => { const B = window.__battle; const m = B.M.mobList[s.n]; return { hp: B.P.hp, d: Math.hypot(m.x - B.P.x, m.z - B.P.z) }; }, s);
  ok('슬라임이 손님을 쫓아와 때림', r2.hp < 100 && r2.d < 5, JSON.stringify(r2));
  // 3) 손님이 실제 클릭으로 슬라임 잡기 → 양쪽에서 죽고 손님이 경험치
  await b.bringToFront(); await b.mouse.move(550, 300);
  const xp0 = await b.evaluate(() => window.__battle.P.xp);
  for (let i = 0; i < 8; i++) { await b.evaluate(() => { window.__battle.P.hp = 100; }); await b.mouse.down(); await b.mouse.up(); await step(0.5); }
  const r3 = { a: await a.evaluate((n) => window.__battle.M.mobList[n].alive, s.n), b: await b.evaluate((n) => window.__battle.M.mobList[n].alive, s.n), xp: (await b.evaluate(() => window.__battle.P.xp)) - xp0 };
  ok('손님이 슬라임을 잡음(양쪽 반영 + 경험치)', !r3.a && !r3.b && r3.xp >= 14, JSON.stringify(r3));
  // 4) 방장 A가 막고, 손님 B가 때림 → 조금만 닳음
  const spot = await a.evaluate(() => { const B = window.__battle; const p = B.A.pois[0]; return { x: p.x, z: p.z }; });
  await a.evaluate((p) => { const B = window.__battle; B.tp(p.x, p.z); B.P.hp = 100; }, spot);
  await b.evaluate((p) => { const B = window.__battle; B.tp(p.x + 2.2, p.z); B.P.hp = 100; }, spot);
  await step(1.2);
  const face = (p) => p.evaluate(() => { const B = window.__battle; const e = [...B.M.ents.values()].find((e) => !e.me); B.cam.yaw = Math.atan2(-(e.x - B.P.x), -(e.z - B.P.z)); B.P.ry = Math.atan2(e.x - B.P.x, e.z - B.P.z); });
  await face(a); await face(b);
  await a.bringToFront(); await a.keyboard.down('x'); await step(0.6);
  const g = await a.evaluate(() => ({ guard: window.__battle.P.guard, hp: window.__battle.P.hp }));
  const gd = await b.evaluate(() => { const e = [...window.__battle.M.ents.values()].find((e) => !e.me); return e.guard ?? e.gd; });
  await b.bringToFront(); await b.mouse.move(550, 300); await b.mouse.down(); await b.mouse.up(); await step(0.6);
  const g2 = await a.evaluate(() => ({ hp: window.__battle.P.hp, st: window.__battle.P.stance }));
  ok('X 키로 막기, 상대 화면에도 보임', g.guard && Boolean(gd), JSON.stringify({ g, gd }));
  ok('막은 채 맞으면 조금만 닳음', g2.hp < 100 && g2.hp >= 88, JSON.stringify(g2));
  await a.bringToFront(); await a.keyboard.up('x'); await step(0.8);
  // 5) 받아치기: A가 막기를 누른 직후 B의 칼이 닿음 → A 피해 0, B 비틀
  await a.evaluate(() => { window.__battle.P.hp = 100; }); await face(a); await face(b);
  await a.bringToFront(); await a.keyboard.down('x'); await a.evaluate(() => window.__battle.sim(0.05));
  await b.evaluate(() => { window.__battle.attack(); }); await a.waitForTimeout(350);
  const p5 = { a: await a.evaluate(() => ({ hp: window.__battle.P.hp, power: window.__battle.P.power })), b: await b.evaluate(() => window.__battle.P.stun) };
  await a.keyboard.up('x'); await step(0.5);
  ok('받아치기(피해 없음, 상대 비틀)', p5.a.hp === 100 && p5.a.power > 0 && p5.b > 0, JSON.stringify(p5));
  // 6) 레벨이 상대에게 보임
  await a.evaluate(() => { window.__battle.gainXp(200); }); await step(1);
  const lv = await b.evaluate(() => [...window.__battle.M.ents.values()].find((e) => !e.me).lv);
  ok('상대 레벨이 보임', lv >= 3, lv);
  // 7) 방장이 보스를 잡으면 손님 화면에서도 죽음
  await a.evaluate(() => { const B = window.__battle; const m = B.M.boss; for (let i = 0; i < 20; i++) B.mobHit(m, 200, 0, 0, B.me); });
  await step(1);
  ok('보스 처치가 손님에게도', await b.evaluate(() => !window.__battle.M.boss.alive));
  console.log('errors', errors);
  console.log(res.every(Boolean) && !errors.length ? 'NET2 OK' : 'NET2 FAIL');
  await browser.close();
})();
