// 진짜 폰에서 겹침 점검: USB 디버깅으로 꽂은 안드로이드 폰의 크롬에 게임을 띄우고, audit.js와 같은 장면을 돌려 HUD 상자를 잰다.
// Playwright도 npm install도 필요 없다 (Node 22 이상의 fetch·WebSocket만 쓴다).
//
// 준비 (PC에서):
//   node tests/lib/server.js 8765                                   ← 게임 서버
//   adb reverse tcp:8765 tcp:8765                                   ← 폰의 localhost:8765 가 PC로 오게
//   adb forward tcp:9222 localabstract:chrome_devtools_remote       ← 폰 크롬을 PC에서 조종 (크롬이 폰 화면 맨 앞에 떠 있어야 한다)
// 사용법:
//   node tests/manual/overlap-audit/phone.mjs <tag> [장면 정규식] [--url http://localhost:8765/index.html] [--port 9222]
// 결과: shots/<tag>/<가로>x<세로>/<장면>.jpg 와 shots/<tag>/report-<가로>x<세로>.json  →  node summ.js <tag> 로 요약
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { S, HELPERS, sleep } = require('./scenes.js');
const { COLLECT } = require('./lib.js');
const HERE = path.dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
const URL0 = opt('url', 'http://localhost:8765/index.html');
const PORT = opt('port', '9222');
const tag = args[0] || 'phone';
const filter = args[1] ? new RegExp(args[1]) : null;
const CDP = `http://127.0.0.1:${PORT}`;

// 게임 탭을 찾는다. 없으면 새 탭으로 연다 (다른 탭은 건드리지 않는다)
async function findTab() {
  const list = await (await fetch(`${CDP}/json/list`)).json();
  const hit = list.find((t) => t.type === 'page' && t.url.startsWith(URL0.replace(/index\.html$/, '')));
  if (hit) return hit;
  return (await fetch(`${CDP}/json/new?${URL0}`, { method: 'PUT' })).json();
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl); let id = 0; const wait = new Map();
    ws.onopen = () => resolve({
      send(method, params = {}) { return new Promise((res, rej) => { const n = ++id; wait.set(n, { res, rej }); ws.send(JSON.stringify({ id: n, method, params })); }); },
      close() { ws.close(); },
    });
    ws.onerror = (e) => reject(new Error(`폰 크롬에 못 붙었어요: ${e.message ?? e.type}`));
    ws.onmessage = (m) => { const d = JSON.parse(m.data); const w = wait.get(d.id); if (!w) return; wait.delete(d.id); if (d.error) w.rej(new Error(d.error.message)); else w.res(d.result); };
  });
}

const tab = await findTab();
const cdp = await connect(tab.webSocketDebuggerUrl);
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Page.bringToFront');

// Playwright의 page.evaluate(fn, arg) 흉내: 장면 함수를 글로 바꿔 폰에서 부른다
async function evaluate(fn, arg) {
  const expression = typeof fn === 'string' ? fn : `(${fn.toString()})(${arg === undefined ? '' : JSON.stringify(arg)})`;
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
const page = { evaluate };
async function ready() {
  for (let i = 0; i < 300; i++) { if (await evaluate('Boolean(window.__game) && !document.getElementById("loading")').catch(() => false)) return; await sleep(200); }
  throw new Error('게임이 뜨지 않았어요 (window.__game 없음)');
}
let richNext = false;
async function fresh() {
  await cdp.send('Page.navigate', { url: URL0 });
  await sleep(500); await ready();
  await evaluate(HELPERS);
  if (richNext) await evaluate(() => { __t.rich(); __t.closeAll(); });
  richNext = true;
}

await fresh();
const size = await evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, vh100: (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;height:100vh;width:0'; document.body.appendChild(d); const h = d.offsetHeight; d.remove(); return h; })(), body: document.body.className }));
const vp = `${size.w}x${size.h}`;
console.log(`폰 화면 ${vp} (배율 ${size.dpr}, 100vh=${size.vh100}) · ${size.body}`);
const dir = path.join(HERE, 'shots', tag, vp); fs.mkdirSync(dir, { recursive: true });
const report = {};
let needReload = false;
for (const s of S) {
  if (filter && !filter.test(s.name)) continue;
  try {
    if (needReload || s.fresh2) { await fresh(); needReload = false; }
    await s.fn(page);
    await sleep(450);
    await evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const r = await evaluate(COLLECT);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 72 });
    fs.writeFileSync(path.join(dir, `${s.name}.jpg`), Buffer.from(shot.data, 'base64'));
    report[s.name] = { pairs: r.pairs, cut: r.cut, boxes: r.boxes };
    if (s.after) await s.after(page);
    if (s.reload) needReload = true;
  } catch (e) {
    report[s.name] = { error: String(e).slice(0, 300) };
    needReload = true;
  }
  const n = report[s.name];
  console.log(`${s.name}: ${n.error ? `오류 ${n.error}` : `겹침 ${n.pairs.length} · 잘림 ${n.cut.length}`}`);
}
fs.writeFileSync(path.join(HERE, 'shots', tag, `report-${vp}.json`), JSON.stringify(report, null, 1));
console.log(`끝. 요약: node ${path.relative(process.cwd(), path.join(HERE, 'summ.js'))} ${tag}`);
cdp.close();
