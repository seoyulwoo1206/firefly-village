// 보고서 요약: node summ.js <tag> [vp...]
const fs = require('fs'); const path = require('path');
const tag = process.argv[2] || 'before';
const dir = path.join(__dirname, 'shots', tag);
const files = fs.readdirSync(dir).filter((f) => f.startsWith('report-') && (process.argv.length < 4 || process.argv.slice(3).some((v) => f.includes(v))));
// 큰 창(모달)이 위에 뜬 겹침은 정상이라 뺀다
const MODAL = /^(#placePanel|#statPanel|#buildPanel|#mapPanel|#ferryPanel|#villaPanel|#settings|#loginDlg|\.mini-card|\.pv-card|#help|\.sv|#menuRow|#skillPanel|#petPanel|#treasurePanel|#eventPanel|#eventShopPanel|#eggLetter)/;
for (const f of files) {
  const rep = JSON.parse(fs.readFileSync(path.join(dir, f)));
  console.log(`\n===== ${f}`);
  for (const [name, r] of Object.entries(rep)) {
    if (r.error) { console.log(`  ${name}: ERROR ${r.error}`); continue; }
    const pairs = (r.pairs || []).filter((p) => !((MODAL.test(p.a) && p.top === 'A') || (MODAL.test(p.b) && p.top === 'B')));
    const lines = [];
    for (const p of pairs) lines.push(`    ${p.a} × ${p.b}  ${p.w}x${p.h} top=${p.top}`);
    for (const c of r.cut || []) lines.push(`    CUT ${c.name} [${c.l},${c.t},${c.r},${c.b}]`);
    for (const e of r.errors || []) lines.push(`    JSERR ${e.slice(0, 160)}`);
    if (lines.length) console.log(`  ${name}\n${lines.join('\n')}`);
  }
}
