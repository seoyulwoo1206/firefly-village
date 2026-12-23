// 두 탭(같은 브라우저, ?net=local)으로 실제 클릭·키 입력이 상대에게 전해지는지
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 650 } });
  const errors = [];
  const mk = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto('http://127.0.0.1:8765/battle.html?net=local'); await p.waitForFunction(() => window.__battle); return p; };
  const a = await mk(); const b = await mk();
  await a.click('[data-v="0"]'); await a.click('#createBtn'); await a.waitForSelector('#startBtn:visible');
  const code = await a.textContent('#roomCode');
  await b.fill('#codeInput', code); await b.click('#joinBtn');
  await a.waitForFunction(() => window.__battle.people.size === 1); await b.waitForFunction(() => window.__battle.host);
  await a.click('#startBtn'); await b.waitForFunction(() => window.__battle.M);
  const both = async (f, arg) => { await a.evaluate(f, arg); await b.evaluate(f, arg); };
  await both(() => { const B = window.__battle; B.skip(4); B.sim(0.3); B.jumpOff(true); });
  const x = await a.evaluate(() => { const B = window.__battle; let x = 0; while (B.A.hAt(x, 0) < 1.5 && x < 100) x += 2; return x; });
  await a.evaluate((x) => { const B = window.__battle; B.tp(x, 0); B.give('sword', 2); }, x); await b.evaluate((x) => { const B = window.__battle; B.tp(x + 2, 0); B.give('bow', 1); B.P.face = B.P.ry = -Math.PI / 2; }, x);
  await a.evaluate(() => { for (const m of window.__battle.M.mobList) { m.alive = false; m.mesh.visible = false; } }); // 몬스터는 재워 둔다 (뒤에서 때리면 더 아프니 B는 A를 보게)
  const step = async (s) => { for (let i = 0; i < s / 0.1; i++) { await both(() => window.__battle.sim(0.1)); await a.waitForTimeout(15); } };
  await step(1.5);
  const hp = async (p) => p.evaluate(() => window.__battle.P.hp);
  // A: 실제 클릭으로 공격 3번
  await a.bringToFront(); await a.mouse.move(550, 300);
  for (let i = 0; i < 3; i++) { await a.mouse.down(); await a.mouse.up(); await step(0.5); }
  const h1 = await hp(b); console.log('A가 클릭 3번 → B 체력', h1);
  // A: Q 스킬(돌진 베기) 키로
  await a.keyboard.press('q'); await step(0.8); const h2 = await hp(b); console.log('A가 Q → B 체력', h2);
  // B: F 키로 활 (A 쪽으로 몸을 돌려서)
  await b.bringToFront(); await b.evaluate(() => { const B = window.__battle; const e = [...B.M.ents.values()].find((e) => !e.me); B.cam.yaw = Math.atan2(-(e.x - B.P.x), -(e.z - B.P.z)); });
  const ha0 = await hp(a); await b.keyboard.press('f'); await step(0.8); await b.keyboard.press('r'); await step(2); const ha1 = await hp(a); console.log('B가 F·R → A 체력', ha0, '→', ha1);
  console.log('errors', errors);
  console.log(h1 < 100 && h2 < h1 && ha1 < ha0 && !errors.length ? 'TWO OK' : 'TWO FAIL');
  await browser.close();
})();
