// node compose.js out.png "라벨=파일" ... : 그림을 세로로 붙이고 라벨을 단다
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [out, ...items] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1800, height: 100 } });
  const html = items.map((it) => { const [label, file] = it.split('='); const u = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'); return `<div style="position:relative;margin-bottom:6px"><img src="${u}" style="display:block;width:1800px"><span style="position:absolute;left:16px;top:14px;font:700 34px sans-serif;color:#fff;background:#1e2430;padding:6px 18px;border-radius:12px">${label}</span></div>`; }).join('');
  await p.setContent(`<body style="margin:0;background:#fff">${html}</body>`); await p.screenshot({ path: out, fullPage: true }); await b.close();
})();
