const { open } = require('./lib.js');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); if (!c) fails++; };
(async () => {
  for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    console.log(`폰 ${vp.width}x${vp.height}`);
    const { browser, page, errors } = await open({ touch: true, viewport: vp });
    const cdp = await page.context().newCDPSession(page);
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 8, radiusY: 8, force: 1 })) });
    const sim = (s) => page.evaluate((s) => window.__battle.sim(s), s);
    const st = () => page.evaluate(() => { const B = window.__battle; const P = B.P; return { x: P.x, z: P.z, vy: P.vy, dash: P.dash, sk: [...P.skCd], comboAt: P.comboAt, yaw: B.cam.yaw, joy: { ...B.joy }, isTouch: B.isTouch, run: P.run }; });
    const mid = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, sel);
    await page.evaluate(() => window.__battle.give('sword', 1)); await sim(0.2);
    ok((await st()).isTouch, '폰 화면으로 뜸');
    // 조이스틱 동그라미 밖(왼쪽 아래 빈 곳)을 눌러 민다 + 동시에 공격 단추
    const a = { x: vp.width * 0.3, y: vp.height * 0.62, id: 1 };
    const s0 = await st();
    await T('touchStart', [a]); await T('touchMove', [{ ...a, y: a.y - 50 }]); await sim(0.5);
    const s1 = await st(); ok(s1.joy.id != null && Math.hypot(s1.x - s0.x, s1.z - s0.z) > 2.5, `왼쪽 아래 아무 데나 눌러 밀면 이동 (${Math.hypot(s1.x - s0.x, s1.z - s0.z).toFixed(1)}칸, 달리기 ${s1.run})`);
    const jr = await mid('#joy'); ok(Math.abs(jr.x - a.x) < 3 && Math.abs(jr.y - a.y) < 3, '조이스틱이 누른 자리로 따라옴');
    const atk = await mid('#tAtk'); const b = { x: atk.x, y: atk.y, id: 2 };
    await T('touchStart', [{ ...a, y: a.y - 50 }, b]); await sim(0.1); const s2 = await st(); ok(s2.comboAt !== s1.comboAt, '움직이면서 공격 단추 → 바로 공격');
    await sim(1.2); const s3 = await st(); ok(s3.comboAt !== s2.comboAt, '공격 단추 꾹 → 연속 공격');
    // 공격 단추에서 손가락이 조금 미끄러져도 계속
    await T('touchMove', [{ ...a, y: a.y - 50 }, { ...b, x: b.x - 60, y: b.y - 50 }]); await sim(0.9); const s4 = await st(); ok(s4.comboAt !== s3.comboAt, '손가락이 단추 밖으로 미끄러져도 연속 공격 유지');
    await T('touchEnd', [{ ...b, x: b.x - 60, y: b.y - 50 }]); await sim(0.3); const c5 = (await st()).comboAt; await sim(0.8); ok((await st()).comboAt === c5, '공격 손가락만 떼면 공격 멈춤'); ok((await st()).joy.id != null, '그동안 조이스틱은 그대로 잡혀 있음'); await T('touchEnd', [{ ...a, y: a.y - 50 }]);
    const jump = await mid('#tJump'); await T('touchStart', [{ ...a, y: a.y - 50 }, { x: jump.x, y: jump.y, id: 3 }]); await sim(0.05); ok((await st()).vy > 5, '점프 단추'); await T('touchEnd', [{ ...a, y: a.y - 50 }]); await sim(1.2);
    const dash = await mid('#tDash'); await T('touchStart', [{ ...a, y: a.y - 50 }, { x: dash.x, y: dash.y, id: 4 }]); await sim(0.05); ok((await st()).dash > 0, '구르기 단추'); await T('touchEnd', [{ ...a, y: a.y - 50 }]);
    await sim(0.1); const sk = await mid('#skBtn0'); await T('touchStart', [{ ...a, y: a.y - 50 }, { x: sk.x, y: sk.y, id: 5 }]); await sim(0.4); ok((await st()).sk[0] > 5, '구르는 중 스킬 단추 → 끝나자마자 나감'); await T('touchEnd', [{ ...a, y: a.y - 50 }]);
    await T('touchEnd', []); await sim(0.2); const s6 = await st(); ok(s6.joy.id == null && s6.joy.x === 0, '손을 떼면 조이스틱 제자리');
    const jr2 = await mid('#joy'); ok(jr2.x < 100, `조이스틱 원래 자리로 (${Math.round(jr2.x)}, ${Math.round(jr2.y)})`);
    // 오른쪽 화면 끌기 = 둘러보기, 공격은 안 나감
    const c = { x: vp.width * 0.7, y: vp.height * 0.3, id: 6 }; const y0 = (await st()).yaw; const c0 = (await st()).comboAt;
    await T('touchStart', [c]); await T('touchMove', [{ ...c, x: c.x - 80 }]); await T('touchEnd', []); await sim(0.3); const s7 = await st();
    ok(Math.abs(s7.yaw - y0) > 0.3 && s7.comboAt === c0, '오른쪽 화면 끌기 → 둘러보기만 (공격 안 나감)');
    // 원래 조이스틱 동그라미도 그대로 된다
    const j0 = await mid('#joy'); const p0 = await st(); await T('touchStart', [{ x: j0.x, y: j0.y, id: 7 }]); await T('touchMove', [{ x: j0.x + 40, y: j0.y, id: 7 }]); await sim(0.4); const p1 = await st(); ok(Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1.5, '원래 조이스틱 동그라미로도 이동'); await T('touchEnd', []);
    await page.screenshot({ path: `/tmp/bt/touch-${vp.width}.png` });
    console.log('  errors', errors); if (errors.length) fails++;
    await browser.close();
  }
  console.log(fails ? `FAILS ${fails}` : 'ALL OK');
})();
