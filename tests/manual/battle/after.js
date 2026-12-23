const { open } = require('./lib.js');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); if (!c) fails++; };
(async () => {
  const { browser, page, errors } = await open();
  const sim = (s, dt) => page.evaluate(([s, dt]) => window.__battle.sim(s, dt), [s, dt ?? 0.05]);
  const st = () => page.evaluate(() => { const B = window.__battle; const P = B.P; return { x: P.x, y: P.y, z: P.z, cd: P.cd, ground: P.ground, vy: P.vy, dash: P.dash, dashCd: P.dashCd, glide: P.glide, sk: [...P.skCd], comboAt: P.comboAt, yaw: B.cam.yaw, lock: B.camLock, uses: { ...P.uses } }; });
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => { window.__battle.give('sword', 1); });
  console.log('A. 공격 연타');
  { let n = 0; let last = (await st()).comboAt;
    for (let i = 0; i < 60; i++) { if (i % 3 === 1) { await page.keyboard.down('f'); await page.keyboard.up('f'); } await sim(0.05); const c = (await st()).comboAt; if (c !== last) { n++; last = c; } }
    ok(n >= 6, `F를 0.15초마다 3초 연타 → ${n}번 휘두름 (쿨 0.44초면 최대 7번)`); }
  await sim(2);
  console.log('B. 예약');
  { await page.keyboard.press('v'); await sim(0.1); await page.keyboard.press('q'); await sim(0.3); const s = await st(); ok(s.sk[0] > 5, `구르는 중 Q → 구르기 끝나자마자 나감 (쿨 ${s.sk[0].toFixed(1)})`); }
  { await ev(() => { window.__battle.P.skCd[1] = 0.4; }); await page.keyboard.press('r'); const s0 = await st(); await sim(0.6); const s = await st(); ok(s0.sk[1] > 0 && s.sk[1] > 10, `쿨타임 0.4초 남았을 때 R → 끝나자마자 나감 (쿨 ${s.sk[1].toFixed(1)})`); }
  { await ev(() => { window.__battle.P.skCd[0] = 4; }); await page.keyboard.press('q'); const deny = await ev(() => document.getElementById('skBtn0').classList.contains('deny')); await sim(1); const s = await st(); ok(deny && s.sk[0] < 4 && s.sk[0] > 2.5, `쿨타임 4초 남았을 때 Q → 안 나가고 단추가 흔들림`); }
  { await ev(() => { const P = window.__battle.P; P.dashCd = 0.3; P.dash = 0; }); await page.keyboard.press('v'); await sim(0.4); const s = await st(); ok(s.dashCd > 0.5, `구르기 쿨 0.3초 남았을 때 V → 끝나자마자 구름`); }
  { await sim(1.5); await ev(() => { const P = window.__battle.P; P.cd = 0.25; }); await page.mouse.move(640, 300); const c0 = (await st()).comboAt; await page.mouse.down(); await page.mouse.up(); await sim(0.35); ok((await st()).comboAt !== c0, '공격 쿨 0.25초 남았을 때 딱 한 번 클릭 → 끝나자마자 공격'); }
  console.log('C. 점프');
  { await sim(1); await page.keyboard.press(' '); await sim(0.05); let s = await st(); ok(s.vy > 5, '평지 점프');
    // 착지 직전 미리 누르기
    let t = 0; while (t < 2) { await sim(0.05); t += 0.05; s = await st(); if (s.vy < 0 && s.y - (await ev(() => { const B = window.__battle; return B.A.hAt(B.P.x, B.P.z); })) < 0.9) break; }
    await page.keyboard.press(' '); const pre = await st(); await sim(0.15); s = await st(); ok(!pre.ground && s.vy > 3, `착지 0.1초쯤 전에 Space → 닿자마자 다시 뜀 (vy ${s.vy.toFixed(1)})`); await sim(1.5); }
  { // 상자 끝에서 걸어 나간 직후 점프 (coyote)
    const box = await ev(() => { const B = window.__battle; const c = B.A.cols.filter((o) => o.y1 - B.A.hAt((o.x1 + o.x2) / 2, o.z2 + 1.5) > 1.2 && o.y1 - B.A.hAt((o.x1 + o.x2) / 2, o.z2 + 1.5) < 6 && o.z2 - o.z1 > 1.5)[0]; return c ? { x: (c.x1 + c.x2) / 2, z: c.z2 - 0.3, y: c.y1 } : null; });
    if (box) { await ev((b) => { const B = window.__battle; const P = B.P; P.x = b.x; P.z = b.z; P.y = b.y; P.vy = 0; P.ground = true; B.cam.yaw = Math.PI; }, box); await sim(0.05);
      await page.keyboard.down('w'); let s; let n = 0; do { await sim(0.05); s = await st(); n++; } while (s.ground && n < 30); await sim(0.05); await page.keyboard.press(' '); s = await st(); await page.keyboard.up('w'); ok(s.vy > 5, `턱에서 발이 떨어진 0.1초 뒤 Space → 점프됨 (vy ${s.vy.toFixed(1)})`); await sim(1.5); }
    else console.log('  (상자 못 찾음)'); }
  { // 점프 높이: 화면이 빠르든 느리든 같다
    const peak = async (dt) => { await ev(() => { const B = window.__battle; B.tp(B.P.x, B.P.z); }); await sim(1, 0.05); const y0 = (await st()).y; await page.keyboard.press(' '); let m = 0; for (let i = 0; i < Math.round(0.9 / dt); i++) { await sim(dt, dt); m = Math.max(m, (await st()).y - y0); } await sim(0.6); return m; };
    const a = await peak(0.05); const b = await peak(1 / 60); ok(Math.abs(a - b) < 0.12, `점프 높이 20fps ${a.toFixed(2)} / 60fps ${b.toFixed(2)}`); }
  console.log('D. 마우스');
  { await sim(1.5); const c0 = (await st()).comboAt; await page.mouse.down({ button: 'right' }); await sim(1.3); await page.mouse.down({ button: 'left' }); await sim(0.1); ok((await st()).comboAt === c0 && await ev(() => window.__battle.P.guard), '오른쪽(막기) 누른 채 왼쪽 클릭 → 막는 중엔 공격 안 함'); await page.mouse.up({ button: 'right' }); await sim(0.3); ok((await st()).comboAt !== c0, '막기를 떼면 꾹 누르던 공격이 바로 나감'); await page.mouse.up({ button: 'left' }); }
  { await sim(1.5); await page.mouse.down({ button: 'left' }); await sim(0.1); await page.mouse.down({ button: 'right' }); await sim(0.05); ok(await ev(() => window.__battle.P.guard), '왼쪽 누른 채 오른쪽 클릭 → 막기'); await page.mouse.up({ button: 'right' }); await sim(0.05); ok(!(await ev(() => window.__battle.P.guard)), '오른쪽을 떼면 막기를 내림'); await page.mouse.down({ button: 'middle' }); await page.mouse.up({ button: 'middle' }); await sim(0.05); ok((await st()).dash > 0, '휠 클릭 → 구르기'); await sim(0.5); const c1 = (await st()).comboAt; await sim(0.6); ok((await st()).comboAt !== c1, '오른쪽을 떼도 왼쪽 꾹 누르기 연속 공격은 계속'); await page.mouse.up({ button: 'left' }); }
  { const s = await st(); console.log('  pointer lock after click:', s.lock, await ev(() => Boolean(document.pointerLockElement)), 'hint hidden:', await ev(() => document.getElementById('mouseHint').classList.contains('hidden'))); }
  console.log('E. 키');
  { const y0 = (await st()).yaw; await page.keyboard.down('ArrowLeft'); await sim(0.5); await page.keyboard.up('ArrowLeft'); const y1 = (await st()).yaw; await page.keyboard.down('ArrowRight'); await sim(0.25); await page.keyboard.up('ArrowRight'); const y2 = (await st()).yaw; ok(y1 - y0 > 1 && y2 < y1, `←→ 방향키로 화면 돌리기 (${(y1 - y0).toFixed(2)} rad)`); }
  { const r = await ev(() => { const out = {}; for (const [code, key] of [['AltLeft', 'Alt'], ['Tab', 'Tab'], ['Space', ' '], ['KeyW', 'ㅈ']]) { const e = new KeyboardEvent('keydown', { code, key, cancelable: true, bubbles: true }); window.dispatchEvent(e); out[code] = e.defaultPrevented; window.dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true })); } return out; }); ok(r.AltLeft && r.Tab && r.Space, `Alt·Tab·Space를 브라우저가 가로채지 않음 ${JSON.stringify(r)}`); await ev(() => document.getElementById('bigMap').classList.add('hidden')); }
  { // 한글 상태 + 단추에 초점이 가 있어도 키가 먹는다
    await ev(() => { document.querySelector('#slots button').focus(); }); const x0 = await st(); await ev(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'ㅈ', bubbles: true }))); await sim(0.3); await ev(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'ㅈ', bubbles: true }))); const x1 = await st(); ok(Math.hypot(x1.x - x0.x, x1.z - x0.z) > 1.5, '한글 입력 상태 + 단추에 초점이 있어도 W로 이동'); }
  { await ev(() => { const P = window.__battle.P; P.uses.bomb = 2; P.cd = 0.4; window.__battle.renderSlots(); }); await page.keyboard.press('g'); await sim(0.4); ok((await st()).uses.bomb === 1, '공격 직후 G → 조금 뒤 폭탄이 나감'); }
  console.log('errors', errors); if (errors.length) fails++;
  console.log(fails ? `FAILS ${fails}` : 'ALL OK');
  await browser.close();
})();
