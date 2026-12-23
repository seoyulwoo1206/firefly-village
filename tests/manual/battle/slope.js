const { open } = require('./lib.js');
(async () => {
  for (let r = 0; r < 8; r++) {
  const { browser, page, errors } = await open();
  const sim = (s) => page.evaluate((s) => window.__battle.sim(s), s);
  const slope = await page.evaluate(() => { const B = window.__battle; let best = null; for (let x = -150; x < 150; x += 3) for (let z = -150; z < 150; z += 3) { const h = B.A.hAt(x, z); if (h < 2) continue; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const h2 = B.A.hAt(x + dx * 8, z + dz * 8); const s = (h - h2) / 8; if (h2 > 1 && s > 0.25 && s < 0.7 && (!best || s > best.s)) { let ok = true; for (let k = 0; k <= 8; k++) { const hk = B.A.hAt(x + dx * k, z + dz * k); if (Math.abs(hk - (h - s * k)) > 0.6) ok = false; } if (ok) best = { x, z, dx, dz, s }; } } } return best; });
  let air = 0; let frames = 0; let okj = 0; const log = [];
  for (let rep = 0; rep < 6; rep++) {
    await page.evaluate((s) => { const B = window.__battle; B.tp(s.x, s.z); B.cam.yaw = Math.atan2(-s.dx, -s.dz); B.P.vy = 0; }, slope);
    await sim(0.3);
    await page.keyboard.down('w'); await page.keyboard.down('Shift');
    for (let i = 0; i < 2 + rep; i++) { await sim(0.05); frames++; const q = await page.evaluate(() => { const B = window.__battle; const P = B.P; return { g: P.ground, gap: P.y - B.A.hAt(P.x, P.z), vy: P.vy, x: P.x, z: P.z, sp: P.speed, coy: P.coyote }; }); if (!q.g) { air++; log.push(`rep${rep} i${i} gap ${q.gap.toFixed(2)} vy ${q.vy.toFixed(1)} sp ${q.sp.toFixed(1)} coy ${q.coy.toFixed(2)} at ${q.x.toFixed(1)},${q.z.toFixed(1)}`); } }
    await page.keyboard.press(' '); const v = await page.evaluate(() => window.__battle.P.vy); if (v > 5) okj++; else log.push(`rep${rep} jump fail vy ${v}`);
    await page.keyboard.up('w'); await page.keyboard.up('Shift'); await sim(1);
  }
  console.log(`slope ${slope.s.toFixed(2)} at ${slope.x},${slope.z}: air ${air}/${frames}, jump ${okj}/6`, log, errors);
  await browser.close();
  }
})();
