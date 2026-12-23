// 실제 게임을 띄워 Mixamo 동작을 찍는다: node mgame.js [쿼리] [장면: city,dungeon,folk]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const want = (process.argv[3] || 'city,dungeon,folk').split(',');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 560 } });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.goto('http://localhost:8765/game/index.html' + (process.argv[2] || ''), { waitUntil: 'load' });
  await p.waitForFunction('window.__game', null, { timeout: 90000 });
  await p.waitForFunction('window.__game.player.userData.skin', null, { timeout: 30000 }).catch(() => errs.push('skin not attached'));
  console.log('motion:', await p.evaluate(() => { const m = window.__game.player.userData.skin?.motion; return m ? Object.keys(m.set.clips).join(',') : 'none'; }));
  await p.waitForTimeout(800); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  const frames = [];
  const shot = async (name, az = 1.2, d = 7, h = 2.2) => {
    const url = await p.evaluate(([az, d, h]) => {
      const G = window.__game; const c = G.camera.clone(); const pp = G.player.position; const f = G.player.rotation.y;
      c.position.set(pp.x + Math.sin(f + az) * d, pp.y + h, pp.z + Math.cos(f + az) * d); c.lookAt(pp.x, pp.y + 1.4, pp.z); c.updateMatrixWorld();
      G.renderer.render(G.scene, c); return G.renderer.domElement.toDataURL('image/jpeg', 0.85);
    }, [az, d, h]);
    frames.push([name, url]);
  };
  const sim = (s, dt = 1 / 60) => p.evaluate(([s, dt]) => window.__game.sim(s, dt), [s, dt]);
  const info = () => p.evaluate(() => { const G = window.__game; const m = G.player.userData.skin?.motion; return m ? { sv: +m.sv.toFixed(2), move: +m.move.toFixed(2), air: +m.air.toFixed(2), ovUp: +m.ovUp.toFixed(2), ovLow: +m.ovLow.toFixed(2), atk: m.atk?.c.name ?? null, grip: +m.grip.toFixed(2) } : null; });
  const flush = async (file) => {
    const pg = await ctx.newPage(); const cols = +(process.env.COLS||4); const w = +(process.env.TW||450); const hh = Math.round(w*280/450);
    await pg.setViewportSize({ width: cols * w, height: Math.ceil(frames.length / cols) * hh });
    await pg.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(' + cols + ',' + w + 'px)">' + frames.map(([n, u]) => `<div style="position:relative;height:${hh}px"><img src="${u}" style="width:${w}px;height:${hh}px"><span style="position:absolute;left:4px;top:3px;font:14px sans-serif;color:#fff;background:#0009;padding:1px 5px">${n}</span></div>`).join(''));
    await pg.screenshot({ path: file, type: 'jpeg', quality: 82 }); await pg.close(); frames.length = 0;
  };
  // 한 번의 실행 안에서: 준비 코드 → (시간만큼 돌리고 찍기)를 되풀이. 그 사이에 게임의 실시간 루프가 끼어들지 않는다
  const seq = async (label, code, times, az = 1.2, d = 7, h = 2.2) => {
    const urls = await p.evaluate(([code, times, az, d, h]) => {
      const G = window.__game; new Function('G', code)(G); const out = []; let t = 0;
      for (const T of times) {
        if (T > t) G.sim(T - t, 1 / 60); t = T;
        const c = G.camera.clone(); const pp = G.player.position; const f = G.player.rotation.y;
        c.position.set(pp.x + Math.sin(f + az) * d, pp.y + h, pp.z + Math.cos(f + az) * d); c.lookAt(pp.x, pp.y + 1.4, pp.z); c.updateMatrixWorld();
        G.renderer.render(G.scene, c); out.push(G.renderer.domElement.toDataURL('image/jpeg', 0.85));
      }
      return out;
    }, [code, times, az, d, h]);
    urls.forEach((u, i) => frames.push([`${label} ${times[i]}s`, u]));
  };
  const key = (k, down = true) => `window.dispatchEvent(new KeyboardEvent('${down ? 'keydown' : 'keyup'}', { key: '${k}' }));`;
  if (want.includes('city')) {
    await p.evaluate(() => window.__game.setHour(13));
    await seq('서 있기', '', [0.5], 0.5, 6);
    await seq('출발', key('w'), [0.05, 0.12, 0.25, 0.4, 0.5, 0.6]);
    await seq('달리기', key('shift'), [0.3, 0.38]);
    await seq('점프', 'G.P.vy = 0;' + key(' '), [0.06, 0.18, 0.3, 0.42, 0.5, 0.58, 0.7]);
    await seq('멈추기', key('w', false) + key('shift', false), [0.05, 0.15, 0.4], 0.8, 6);
    await seq('구르기', key('q'), [0.03, 0.08, 0.13, 0.18, 0.23, 0.28, 0.34, 0.45]);
    await flush('out/game-city.jpg');
  }
  if (want.includes('dungeon')) {
    await p.evaluate(() => window.__game.enterDungeon('moss')); await p.waitForTimeout(1500);
    await seq('던전', '', [0.5], +(process.env.AZ||-0.7), +(process.env.D||4.6), 1.9);
    await seq('1타', 'G.attack();', [0.03, 0.08, 0.13, 0.2, 0.3], +(process.env.AZ||-0.7), +(process.env.D||4.6), 1.9);
    await seq('2타', 'G.attack();', [0.03, 0.08, 0.13, 0.2, 0.3], +(process.env.AZ||-0.7), +(process.env.D||4.6), 1.9);
    await seq('3타', 'G.attack();', [0.03, 0.08, 0.13, 0.2, 0.3, 0.6], +(process.env.AZ||-0.7), +(process.env.D||4.6), 1.9);
    await seq('칼 들고 서기', '', [1.0], +(process.env.AZ||-0.7), +(process.env.D||4.6), 1.9);
    await seq('칼 들고 뛰기', key('w'), [0.4, 0.5], 1.3, 7);
    await seq('뛰며 베기', 'G.attack();', [0.05, 0.12, 0.25], 1.3, 7);
    await seq('구르기', key('q'), [0.1, 0.2, 0.32], 1.3, 7);
    await seq('점프 내려찍기', key('w', false) + key(' ') + 'G.sim(0.2, 1/60); G.attack();', [0.03, 0.1, 0.3, 0.6], 0.8, 7);
    await seq('모으기', key('f'), [0.5, 0.9], +(process.env.AZ||-0.7), +(process.env.D||4.6), 1.9);
    await seq('모아 베기', key('f', false), [0.05, 0.15, 0.5], +(process.env.AZ||-0.7), +(process.env.D||4.6), 1.9);
    console.log('hold', JSON.stringify(await info()));
    await flush('out/game-dungeon.jpg');
    await p.evaluate(() => window.__game.leaveDungeon && window.__game.leaveDungeon()); await p.waitForTimeout(1200);
  }
  if (want.includes('folk')) {
    await p.evaluate(() => { const G = window.__game; G.setHour(12); G.sim(3, 0.05); });
    const names = await p.evaluate(() => { const G = window.__game; const rs = (G.residents.list ?? G.residents.all ?? []); return rs.length; });
    console.log('residents', names);
    const picks = await p.evaluate(() => { const G = window.__game; const rs = (G.residents.list ?? G.residents.all ?? []); const seen = {}; const out = []; rs.forEach((r, i) => { const k = r.anim + (r.sit ? '-sit' : ''); seen[k] = (seen[k] || 0) + 1; if (seen[k] <= 2) out.push(i); }); return out; });
    for (const i of picks) {
      const urls = await p.evaluate((i) => { const G = window.__game; const rs = (G.residents.list ?? G.residents.all ?? []); const r = rs[i]; G.teleport('city', r.x - 9, r.z - 9, 0); const out = [];
        for (let k = 0; k < 3; k++) { G.sim(k ? 0.2 : 0.8, 1 / 60); const c = G.camera.clone(); c.position.set(r.x + 3.2, r.mesh.position.y + 2.0, r.z + 3.2); c.lookAt(r.x, r.mesh.position.y + 1.3, r.z); c.updateMatrixWorld(); G.renderer.render(G.scene, c); out.push([r.anim + (r.sit ? ' sit ' : ' ') + (r.def?.id ?? r.id ?? ''), G.renderer.domElement.toDataURL('image/jpeg', 0.85)]); }
        return out; }, i);
      urls.forEach((u) => frames.push(['주민 ' + u[0], u[1]]));
    }
    await flush('out/game-folk.jpg');
  }
  console.log(JSON.stringify(await p.evaluate(() => ({ errs: window.__game.errors.slice(0, 5) }))));
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
