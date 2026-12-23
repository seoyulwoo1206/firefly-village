const { chromium } = require('playwright');
(async () => {
  const [url, out] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1800, height: 520 } });
  p.on('console', (m) => { if (true) console.log('[' + m.type() + ']', m.text().slice(0, 400)); });
  p.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 600)));
  await p.goto(url);
  await p.waitForFunction('window.done', null, { timeout: 60000 }).catch((e) => console.log('timeout'));
  await p.screenshot({ path: out });
  await b.close();
})();
