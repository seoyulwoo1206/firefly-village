// node snap.js out.png url [w h]
const { chromium } = require('playwright');
(async () => {
  const [out, url, w = 1600, h = 760] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await p.goto(url); await p.waitForFunction('window.done', null, { timeout: 60000 });
  await p.screenshot({ path: out }); await b.close();
})();
