const { chromium } = require('playwright');
(async () => {
  const [url, expr] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 400)));
  await p.goto(url); await p.waitForFunction('window.done', null, { timeout: 60000 });
  console.log(await p.evaluate(expr || 'window.result')); await b.close();
})();
