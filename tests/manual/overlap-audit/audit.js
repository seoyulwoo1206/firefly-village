// 사용법: node audit.js <tag> <w>x<h>[,<w>x<h>...] [scenarioFilter]
const fs = require('fs');
const path = require('path');
const { launch, openGame, collect } = require('./lib');

const tag = process.argv[2] || 'before';
const vps = (process.argv[3] || '390x844').split(',').map((s) => s.split('x').map(Number));
const filter = process.argv[4] ? new RegExp(process.argv[4]) : null;
const OUT = path.join(__dirname, 'shots', tag);

const { S, HELPERS, sleep } = require('./scenes');

(async () => {
  const b = await launch();
  const report = {};
  for (const [w, h] of vps) {
    const vp = `${w}x${h}`; const dir = path.join(OUT, vp); fs.mkdirSync(dir, { recursive: true });
    report[vp] = {};
    let cur = null; let richNext = false;
    const fresh = async () => {
      if (cur) await cur.ctx.close();
      cur = await openGame(b, { w, h });
      await cur.page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
      await cur.page.evaluate(HELPERS);
      if (richNext) await cur.page.evaluate(() => { __t.rich(); __t.closeAll(); });
      richNext = true;
    };
    await fresh();
    let needReload = false;
    for (const s of S) {
      if (filter && !filter.test(s.name)) continue;
      try {
        if (needReload || s.fresh2) { await fresh(); needReload = false; }
        await s.fn(cur.page);
        await sleep(250);
        await cur.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const r = await collect(cur.page);
        await cur.page.screenshot({ path: path.join(dir, `${s.name}.png`) });
        report[vp][s.name] = { pairs: r.pairs, cut: r.cut, boxes: r.boxes };
        if (s.after) await s.after(cur.page);
        if (s.reload) needReload = true;
      } catch (e) {
        report[vp][s.name] = { error: String(e).slice(0, 300) };
        needReload = true;
      }
      if (cur.errors.length) { report[vp][s.name] = { ...(report[vp][s.name] || {}), errors: cur.errors.splice(0) }; }
    }
    if (cur) await cur.ctx.close();
    fs.writeFileSync(path.join(OUT, `report-${vp}.json`), JSON.stringify(report[vp], null, 1));
    console.log('done', vp);
  }
  await b.close();
})();
