// node sheet.js out.png "query1" "query2" ...  → 여러 장을 세로로 붙인 한 장
const { chromium } = require('playwright');
(async () => {
  const [out, ...qs] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const shots = [];
  for (const q of qs) {
    const p = await b.newPage({ viewport: { width: 1800, height: 520 } });
    p.on('console', (m) => { const t = m.text(); if (!/ReadPixels/.test(t)) console.log('[' + m.type() + ']', t.slice(0, 300)); });
    p.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 600)));
    await p.goto('http://localhost:8765/motion.html?' + q);
    await p.waitForFunction('window.done', null, { timeout: 90000 }).catch(() => console.log('timeout', q));
    shots.push((await p.screenshot({ clip: { x: 0, y: 110, width: 1800, height: 290 }, type: 'jpeg', quality: 85 })).toString('base64'));
    await p.close();
  }
  const p = await b.newPage({ viewport: { width: 1800, height: 290 * shots.length } });
  await p.setContent('<body style="margin:0">' + shots.map((s, i) => `<div style="position:relative;height:290px"><img src="data:image/jpeg;base64,${s}"><span style="position:absolute;left:6px;top:4px;font:16px sans-serif;color:#fff;background:#0008;padding:2px 6px">${qs[i]}</span></div>`).join(''));
  await p.screenshot({ path: out, type: 'jpeg', quality: 80 });
  await b.close();
})();
