// lock.js 지킴이 시험: 가짜 주소(https://fv.test/)에 저장소 파일을 내주면서 lock.js 내용만 중간에 바꿔 본다.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2];
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
const PAST = '2026-12-01T13:00:00+09:00';
const FUTURE = '2027-03-01T13:00:00+09:00';
const src = fs.readFileSync(path.join(ROOT, 'lock.js'), 'utf8');
const lockText = ({ openAt, reloadAll = 1, fast = true }) => {
  let t = src.replace(/OPEN_AT = Date\.parse\('[^']+'\)/, `OPEN_AT = Date.parse('${openAt}')`).replace(/RELOAD_ALL = \d+/, `RELOAD_ALL = ${reloadAll}`);
  if (fast) t = t.replace('var CHECK_MS = 60 * 1000', 'var CHECK_MS = 2 * 1000');
  return t;
};

const browser = await chromium.launch();
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) fails++; };

// server: { baked: 캐시된(페이지가 싣는) lock.js, fresh: 서버의 최신 lock.js } — 둘이 다르면 "옛 캐시" 상황
async function open(server, pageName = 'index.html', opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
  const page = await ctx.newPage();
  const stat = { docLoads: 0, mainLoads: 0, runs: 0, checks: 0, refresh: 0, errors: [] };
  page.on('pageerror', (e) => stat.errors.push(String(e)));
  await ctx.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'fv.test') return route.abort();
    let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
    if (p === '/lock.js') {
      const isCheck = url.searchParams.has('t');
      const isRefresh = !isCheck && route.request().resourceType() === 'fetch';
      if (isCheck) stat.checks++;
      if (isRefresh) stat.refresh++;
      if (server.offline && isCheck) return route.abort();
      const body = lockText(isCheck || (isRefresh && !server.refreshFails) ? server.fresh : server.baked);
      if (isRefresh && !server.refreshFails) server.baked = server.fresh; // cache:'reload'가 캐시를 새것으로 바꾼 셈
      return route.fulfill({ status: 200, contentType: TYPES['.js'], headers: { date: new Date(Date.now() + (server.clockOff ?? 0)).toUTCString() }, body });
    }
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'nope' });
    if (p.endsWith('.html')) stat.docLoads++;
    if (p === '/js/main.js' || p === '/js/battle/game.js') stat.mainLoads++;
    if (p === '/vendor/three.mjs') stat.runs++; // 게임 본체가 실제로 실행돼야 받는 파일
    return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file) });
  });
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(`https://fv.test/${pageName}`, { waitUntil: opts.waitUntil ?? 'load' });
  return { ctx, page, stat };
}
const isLocked = (page) => page.evaluate(() => Boolean(document.getElementById('examLock')));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return true; } catch { /* 새로 고치는 중 */ } await wait(200); } return false; };

if (!ONLY || ONLY.includes('1')) {
console.log('1) 열려 있던 게임 → 서버에서 잠그면 저절로 공고로 (index.html)');
  const server = { baked: { openAt: PAST }, fresh: { openAt: PAST } };
  const { ctx, page, stat } = await open(server);
  await wait(1500);
  ok(!(await isLocked(page)) && stat.runs === 1, '처음에는 게임이 켜짐');
  await page.evaluate(() => { window.__old = true; });
  server.fresh = { openAt: FUTURE }; // 배포: 잠금. 브라우저 캐시 새로 받기는 잘 되는 경우
  ok(await until(() => isLocked(page)), '몇 초 안에 공고 화면으로 바뀜');
  ok(await page.evaluate(() => !window.__old), '페이지가 실제로 새로 고쳐짐');
  await wait(5000);
  ok(stat.docLoads === 2 && stat.runs === 1, `새로 고침은 한 번뿐, 게임 본체는 다시 실행 안 됨 (문서 ${stat.docLoads}번)`);
  ok((await page.textContent('#examLock dl')).includes('3월 1일'), '공고에 새 여는 시각이 보임');
  ok(stat.errors.length === 0, `오류 없음 ${stat.errors.join(' | ')}`);
  await ctx.close();
}

if (!ONLY || ONLY.includes('2')) {
console.log('2) 같은 상황인데 브라우저가 옛 lock.js를 계속 쥐고 있는 경우 (캐시 새로 받기 실패)');
  const server = { baked: { openAt: PAST }, fresh: { openAt: PAST }, refreshFails: true };
  const { ctx, page, stat } = await open(server, 'battle.html');
  await wait(1500);
  ok(!(await isLocked(page)), '처음에는 대난투가 켜짐');
  server.fresh = { openAt: FUTURE };
  ok(await until(() => isLocked(page)), '공고 화면으로 바뀜');
  await wait(6000);
  ok(stat.docLoads === 2, `새로 고침 한 번으로 끝남, 되풀이 없음 (문서 ${stat.docLoads}번)`);
  ok(await isLocked(page), '계속 잠겨 있음');
  // 같은 브라우저에서 주소를 다시 쳐서 들어와도 (옛 캐시인데도) 잠김
  await page.goto('https://fv.test/index.html', { waitUntil: 'load' });
  ok(await isLocked(page), '다시 들어와도 바로 잠김');
  await wait(1000);
  ok(stat.runs === 1, '게임 본체가 실행되지 않음');
  await ctx.close();
}

if (!ONLY || ONLY.includes('3')) {
console.log('3) 공고를 보고 있는 화면 → 서버에서 일찍 풀면 저절로 게임으로');
  const server = { baked: { openAt: FUTURE }, fresh: { openAt: FUTURE }, refreshFails: true };
  const { ctx, page, stat } = await open(server);
  await wait(1500);
  ok(await isLocked(page) && stat.runs === 0, '처음에는 잠겨 있고 게임 본체가 실행되지 않음');
  server.fresh = { openAt: PAST };
  ok(await until(async () => !(await isLocked(page)) && stat.runs === 1), '저절로 게임이 열림');
  await wait(5000);
  ok(stat.docLoads === 2 && !(await isLocked(page)), `한 번만 새로 고침 (문서 ${stat.docLoads}번)`);
  await ctx.close();
}

if (!ONLY || ONLY.includes('4')) {
console.log('4) RELOAD_ALL 숫자를 올리면 켜 둔 화면이 한 번만 새로 고쳐짐');
  const server = { baked: { openAt: PAST }, fresh: { openAt: PAST }, refreshFails: true };
  const { ctx, page, stat } = await open(server);
  await wait(4500);
  ok(stat.docLoads === 1 && stat.checks >= 2, `그냥 두면 새로 고치지 않고 확인만 함 (확인 ${stat.checks}번)`);
  server.fresh = { openAt: PAST, reloadAll: 2 };
  ok(await until(() => stat.docLoads === 2), '숫자를 올리니 새로 고쳐짐');
  await wait(6000);
  ok(stat.docLoads === 2 && !(await isLocked(page)), `한 번뿐이고 게임은 그대로 열림 (문서 ${stat.docLoads}번)`);
  await ctx.close();
}

if (!ONLY || ONLY.includes('5')) {
console.log('5) 원래 간격(1분) 그대로: 다른 탭에 갔다 오면 바로 확인');
  const server = { baked: { openAt: PAST, fast: false }, fresh: { openAt: PAST, fast: false } };
  const { ctx, page, stat } = await open(server);
  await wait(11000);
  ok(stat.checks === 1 && stat.docLoads === 1, `11초 동안 확인은 처음 한 번뿐 (확인 ${stat.checks}번)`);
  server.fresh = { openAt: FUTURE, fast: false };
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok(await until(() => isLocked(page), 6000), '돌아오자마자 확인해서 공고로 바뀜');
  await ctx.close();
}

if (!ONLY || ONLY.includes('6')) {
console.log('6) 저장소(localStorage·sessionStorage)를 못 쓰는 브라우저: 새로 고침 되풀이 없이 그 자리에서 가림');
  const server = { baked: { openAt: PAST }, fresh: { openAt: PAST }, refreshFails: true };
  const init = () => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new Error('막힘'); } }); };
  const { ctx, page, stat } = await open(server, 'index.html', { init });
  await wait(1500);
  server.fresh = { openAt: FUTURE };
  ok(await until(() => isLocked(page)), '공고로 가려짐');
  await wait(5000);
  ok(stat.docLoads === 1, `새로 고침을 되풀이하지 않음 (문서 ${stat.docLoads}번)`);
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('game') ?? document.querySelector('canvas')).display === 'none'), '게임 화면은 안 보임');
  await ctx.close();
}

if (!ONLY || ONLY.includes('7')) {
console.log('7) 인터넷이 끊겨 확인을 못 하면 그대로 둠 / 기기 시계를 앞으로 돌려도 잠김');
  const server = { baked: { openAt: PAST }, fresh: { openAt: FUTURE }, offline: true };
  const { ctx, page, stat } = await open(server);
  await wait(5000);
  ok(!(await isLocked(page)) && stat.docLoads === 1 && stat.errors.length === 0, '확인 실패는 조용히 넘어감');
  await ctx.close();
  // 서버 시계가 기기보다 400일 느린 것처럼(= 기기 시계를 400일 앞으로 돌린 것처럼) 보이게 한다
  const s2 = { baked: { openAt: FUTURE }, fresh: { openAt: FUTURE }, clockOff: 0 };
  const o2 = await open(s2, 'index.html', { init: () => { const off = 400 * 86400 * 1000; const RealNow = Date.now.bind(Date); Date.now = () => RealNow() + off; } });
  s2.clockOff = 0;
  ok(await until(() => isLocked(o2.page)), '시계를 돌려도 서버 시각으로 다시 잠김');
  await wait(4000);
  ok(await isLocked(o2.page) && o2.stat.docLoads <= 2, `되풀이 없음 (문서 ${o2.stat.docLoads}번)`);
  await o2.ctx.close();
}

await browser.close();
console.log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
process.exit(fails ? 1 : 0);
