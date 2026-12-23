const { open } = require('./lib.js');
(async () => {
  let bad = 0;
  for (let round = 0; round < 3; round++) {
    const { browser, page, errors } = await open({ bots: 7, stay: true });
    await page.evaluate(() => { window.addEventListener('unhandledrejection', (e) => console.error('unhandled', String(e.reason))); });
    const keys = ['w', 'a', 's', 'd', 'Shift', ' ', 'f', 'q', 'r', 'v', 'e', 'g', '1', '2', '3', '4', '5', '6', 'ArrowLeft', 'ArrowRight', 'm', 'Tab'];
    const W = ['sword', 'dagger', 'spear', 'hammer', 'bow', 'staff', 'frost'];
    let rnd = 1234 + round; const R = () => { rnd = (rnd * 1664525 + 1013904223) >>> 0; return rnd / 2 ** 32; };
    await page.evaluate(() => { const B = window.__battle; B.skip(4); B.sim(3); });
    await page.keyboard.press(' '); // 뛰어내리기 (바다 위면 안내만)
    let dead = false; let stuck = 0;
    for (let i = 0; i < 900 && !dead; i++) {
      const k = keys[Math.floor(R() * keys.length)];
      if (R() < 0.5) await page.keyboard.down(k); else await page.keyboard.up(k);
      if (R() < 0.15) await page.mouse.down({ button: R() < 0.7 ? 'left' : 'right' }); if (R() < 0.15) { await page.mouse.up({ button: 'left' }); await page.mouse.up({ button: 'right' }); }
      if (R() < 0.1) await page.mouse.move(300 + R() * 600, 200 + R() * 300);
      const s = await page.evaluate(([w, r, heal]) => { const B = window.__battle; if (!B.M) return { gone: true }; if (w) B.give(w, r); if (heal && B.P.alive) { B.P.hp = 100; B.P.uses.bomb = 3; B.P.uses.bandage = 3; } document.getElementById('bigMap').classList.add('hidden'); B.sim(0.3); const P = B.P; return { alive: P.alive, t: B.matchTime(), ended: B.M?.ended, n: [...B.M.ents.values()].filter((e) => e.alive).length, nan: !Number.isFinite(P.x + P.y + P.z + P.vy + P.cd), fx: B.M.fx.length, shots: B.M.shots.length, y: P.y, onBal: P.onBal }; }, [R() < 0.08 ? W[Math.floor(R() * W.length)] : null, Math.floor(R() * 5), round < 2]);
      if (s.gone) break; if (s.nan) { console.log('NaN!', s); bad++; break; }
      if (s.ended || !s.alive) { console.log(`  round ${round}: t=${s.t.toFixed(0)} alive=${s.alive} ended=${s.ended} left=${s.n} fx=${s.fx}`); dead = true; }
      if (i % 150 === 0) console.log(`  round ${round} i=${i} t=${s.t.toFixed(0)} left=${s.n} fx=${s.fx} shots=${s.shots} y=${s.y.toFixed(1)} bal=${s.onBal}`);
    }
    for (const k of keys) await page.keyboard.up(k); await page.mouse.up({ button: 'left' }); await page.mouse.up({ button: 'right' });
    // 끝난 뒤: 결과 화면·관전·방으로 돌아가기·다시 시작까지
    const after = await page.evaluate(async () => { const B = window.__battle; const out = {}; if (B.M && !B.M.ended) { for (const e of B.M.ents.values()) if (e.bot && e.alive && B.P.alive) { const b = B.M.bots.find((x) => x.e === e); b.hp = 1; } } B.sim(1); out.ended = B.M?.ended; out.alive = B.P.alive; return out; });
    await page.waitForTimeout(1200);
    const vis = await page.evaluate(() => ({ result: !document.getElementById('result').classList.contains('hidden'), spec: !document.getElementById('spectate').classList.contains('hidden'), lock: Boolean(document.pointerLockElement) }));
    console.log(`  after`, after, vis);
    if (vis.result) { await page.click('#resBack'); } else { await page.evaluate(() => document.getElementById('specLeave').click()); }
    await page.waitForTimeout(300);
    const room = await page.evaluate(() => ({ room: !document.getElementById('room').classList.contains('hidden'), M: Boolean(window.__battle.M) }));
    // 다시 시작해서 첫 조작이 바로 먹는지
    await page.click('#startBtn'); await page.waitForFunction(() => window.__battle.M);
    const again = await page.evaluate(() => { const B = window.__battle; B.skip(4); B.sim(0.5); B.jumpOff(true); B.tp(0, 0); let x = 0; while (B.A.hAt(x, 0) < 1.5 && x < 100) x += 2; B.tp(x, 0); B.sim(1); const c0 = B.P.comboAt; B.press('atk'); B.sim(0.2); return { attacked: B.P.comboAt !== c0, want: { ...B.want }, hp: B.P.hp, cd: B.P.cd, cur: B.P.cur, slots: B.P.slots.filter(Boolean).length }; });
    console.log('  room', room, 'again', JSON.stringify(again));
    console.log('  errors', errors); if (errors.length || !room.room || !again.attacked) bad++;
    await browser.close();
  }
  console.log(bad ? `BAD ${bad}` : 'SOAK OK');
})();
