// 대난투: 봇 방에서 내 캐릭터가 서기·뛰기·공격·막기·구르기를 Mixamo 동작으로 하는지 찍는다
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 900, height: 560 } });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text().slice(0, 300)); });
  await page.goto('http://127.0.0.1:8765/game/battle.html?net=local' + (process.argv[2] || ''));
  await page.waitForFunction(() => window.__battle);
  await page.click('#createBtn'); await page.waitForSelector('#botPlus:visible');
  for (let i = 0; i < 3; i++) await page.click('#botPlus');
  await page.click('#startBtn'); await page.waitForFunction(() => window.__battle.M);
  await page.waitForTimeout(2500);
  console.log(await page.evaluate(() => { const B = window.__battle; B.skip(4); B.sim(0.2); B.jumpOff(true); B.tp(0, 0); let x = 0; while (B.A.hAt(x, 0) < 1.5 && x < 100) x += 2; B.tp(x, 0); B.sim(1.5); B.give('sword');
    const e = B.M.ents.get(B.me); const m = e.mesh.userData.skin?.motion; return 'skin ' + !!e.mesh.userData.skin + ' motion ' + (m ? Object.keys(m.set.clips).length : 0); }));
  const frames = [];
  const seq = async (label, code, times, az = 0.9, d = 6) => {
    const urls = await page.evaluate(([code, times, az, d]) => {
      const B = window.__battle; new Function('B', code)(B); const out = []; let t = 0; const cv = document.getElementById('scene');
      for (const T of times) { if (T > t) B.sim(T - t, 1 / 60); t = T;
        const e = B.M.ents.get(B.me); const c = e.mesh.parent; let scene = e.mesh; while (scene.parent) scene = scene.parent;
        const cam = window.__cam2 ?? (window.__cam2 = (() => { let k; scene.traverse((o) => { if (o.isCamera) k = o; }); return k; })());
        B.draw(); out.push(cv.toDataURL('image/jpeg', 0.85)); }
      return out;
    }, [code, times, az, d]);
    urls.forEach((u, i) => frames.push([`${label} ${times[i]}s`, u]));
  };
  await seq('서 있기', '', [0.6]);
  await seq('뛰기', "B.keys.add('w'); B.keys.add('shift');", [0.3, 0.4, 0.5]);
  await seq('점프', 'B.jump();', [0.1, 0.25, 0.4, 0.7]);
  await seq('멈추기', "B.keys.delete('w'); B.keys.delete('shift');", [0.4]);
  await seq('공격', 'B.attack();', [0.04, 0.1, 0.16, 0.3]);
  await seq('공격2', 'B.attack();', [0.04, 0.1, 0.16, 0.3, 0.7]);
  await seq('막기', 'B.guardHold = true;', [0.3]);
  await seq('막기 풀기', 'B.guardHold = false;', [0.3]);
  await seq('구르기', "B.keys.add('w'); B.dash();", [0.05, 0.15, 0.3]);
  await seq('끝', "B.keys.delete('w');", [0.5]);
  const bots = await page.evaluate(() => { const B = window.__battle; const out = []; for (const e of B.M.ents.values()) if (!e.me) out.push({ skin: !!e.mesh.userData.skin, mo: !!e.mesh.userData.skin?.motion, alive: e.alive }); return out; });
  console.log('bots', JSON.stringify(bots));
  const pg = await ctx.newPage(); const cols = 6; const w = 400; const hh = 250;
  await pg.setViewportSize({ width: cols * w, height: Math.ceil(frames.length / cols) * hh });
  await pg.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(' + cols + ',' + w + 'px)">' + frames.map(([n, u]) => `<div style="position:relative;height:${hh}px"><img src="${u}" style="width:${w}px;height:${hh}px"><span style="position:absolute;left:4px;top:3px;font:14px sans-serif;color:#fff;background:#0009;padding:1px 5px">${n}</span></div>`).join(''));
  await pg.screenshot({ path: 'out/game-battle.jpg', type: 'jpeg', quality: 82 });
  console.log('errors:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
