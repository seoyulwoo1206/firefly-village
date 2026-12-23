const { launch, openGame, collect } = require('./lib');
(async () => {
  const b = await launch();
  const t0 = Date.now();
  const { page, errors } = await openGame(b, { w: 390, h: 844 });
  await page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
  console.log('loaded in', Date.now() - t0);
  console.log(await page.evaluate(() => ({ touch: document.body.className, keys: Object.keys(window.__game).length, ls: Object.keys(localStorage) })));
  await page.screenshot({ path: 'probe1.png' });
  const r = await collect(page);
  console.log(JSON.stringify(r, null, 1).slice(0, 4000));
  console.log(errors);
  await b.close();
})();
