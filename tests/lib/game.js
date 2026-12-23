// 테스트 공통: 저장소를 내주는 서버를 띄우고, 헤드리스 크롬으로 게임을 연다.
// 바깥 서버(Back4App, Claude, PeerJS 등)로 가는 요청은 모두 막아서 인터넷 없이도 똑같이 돈다.
const { chromium } = require('playwright');
const { serve } = require('./server.js');

const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
// 헤드리스 크롬이 내는, 게임과 상관없는 콘솔 오류
const NOISE = [/net::ERR_FAILED/, /net::ERR_BLOCKED_BY_CLIENT/, /Failed to load resource/, /GPU stall due to ReadPixels/, /Automatic fallback to software WebGL/];

/**
 * @param {object} o
 * @param {string} [o.path]      열 주소 (기본 'index.html')
 * @param {boolean} [o.realRaf]  true면 진짜 화면 그리기 루프를 그대로 둔다. 기본은 멈추고 sim()으로만 시간을 돌린다 (빠르고 결과가 늘 같다)
 * @param {object} [o.storage]   페이지가 뜨기 전에 넣어 둘 localStorage 값
 * @param {object} [o.viewport]  화면 크기
 * @param {boolean} [o.touch]    폰처럼 열기
 * @param {(route, url: URL) => boolean|Promise<boolean>} [o.onExternal]  바깥 요청을 직접 답할 때 (true를 돌려주면 처리한 것)
 * @param {string} [o.root]      내줄 폴더 (기본 저장소)
 */
async function openPage(o = {}) {
  const server = o.server ?? await serve({ root: o.root });
  const browser = o.browser ?? await chromium.launch({ args: GL_ARGS });
  const ctx = await browser.newContext({ viewport: o.viewport ?? { width: 1280, height: 720 }, hasTouch: !!o.touch, isMobile: !!o.touch });
  const blocked = [];
  await ctx.route((u) => !u.href.startsWith(server.url) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'), async (route) => {
    const url = new URL(route.request().url());
    if (o.onExternal && await o.onExternal(route, url)) return;
    blocked.push(url.href);
    await route.abort();
  });
  if (!o.realRaf) await ctx.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  if (o.storage) await ctx.addInitScript((kv) => { if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v); } }, o.storage);
  const page = await ctx.newPage();
  // 화면 그리기 루프(rAF)를 멈춰 두면 Playwright의 기본 기다리기(rAF마다 다시 확인)가 한 번만 확인하고 멈춘다.
  // 그래서 waitForFunction은 늘 0.1초마다 다시 확인하게 한다.
  const waitFn = page.waitForFunction.bind(page);
  page.waitForFunction = (fn, arg, opts = {}) => waitFn(fn, arg, { polling: 100, ...opts });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack || e.message)));
  page.on('console', (m) => { if (m.type() === 'error' && !NOISE.some((re) => re.test(m.text()))) errors.push('console: ' + m.text()); });
  await page.goto(`${server.url}/${o.path ?? 'index.html'}`, { waitUntil: 'load' });
  const close = async () => { await browser.close(); if (!o.server) await server.close(); };
  return { server, browser, ctx, page, errors, blocked, close };
}

// 반딧불 시 본게임을 열고 window.__game 훅이 준비될 때까지 기다린다. 첫 화면 도움말은 닫아 둔다.
async function openGame(o = {}) {
  const t = await openPage({ ...o, storage: { fv_help_seen_v3: '1', ...(o.storage ?? {}) } });
  await ready(t.page);
  return t;
}
async function ready(page) {
  await page.waitForFunction(() => window.__game, null, { timeout: 120000, polling: 100 });
}
// 화면 전환(검게 됐다 밝아짐)이 끝날 때까지 기다린다. fadeTo가 setTimeout을 써서 sim()만으로는 안 넘어간다.
async function waitFor(page, fn, arg, timeout = 30000) {
  return page.waitForFunction(fn, arg, { timeout, polling: 50 });
}

// 대난투: 봇 방을 만들어 경기를 시작한다 (?net=local 이라 서버 없이 이 탭 안에서만 이어진다)
async function openBattle(o = {}) {
  const t = await openPage({ ...o, path: `battle.html?net=local${o.q ?? ''}` });
  const { page } = t;
  await page.waitForFunction(() => window.__battle, null, { timeout: 120000, polling: 100 });
  if (o.lobby) return t;
  await page.click('#createBtn');
  await page.waitForSelector('#botPlus:visible');
  for (let i = 0; i < (o.bots ?? 3); i++) await page.click('#botPlus');
  await page.click('#startBtn');
  await page.waitForFunction(() => window.__battle.M, null, { timeout: 60000, polling: 100 });
  return t;
}

module.exports = { openPage, openGame, openBattle, ready, waitFor, GL_ARGS };
