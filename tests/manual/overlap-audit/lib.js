// 겹침 점검 도구: 폰·패드 화면에서 게임을 띄우고, 보이는 HUD 상자끼리 겹치는지 잰다

const BASE = process.env.BASE || 'http://127.0.0.1:8765';

async function launch() {
  const { chromium } = require('playwright'); // phone.mjs는 Playwright 없이 COLLECT만 쓴다
  return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}

async function openGame(browser, { w, h, touch = true, page: path = 'index.html', query = '', storage = {}, dsf = 1 }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: dsf });
  await ctx.route('https://api.anthropic.com/**', (r) => r.abort());
  await ctx.addInitScript((st) => {
    try {
      if (!sessionStorage.getItem('__seeded')) {
        for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v);
        sessionStorage.setItem('__seeded', '1');
      }
    } catch (e) { /* 무시 */ }
  }, storage);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${BASE}/${path}${query}`, { waitUntil: 'load' });
  return { ctx, page, errors };
}

// 화면에 보이는 HUD 상자를 모은다. 고정 위치(fixed)로 뜬 것과, 그 안에서 따로 봐야 하는 작은 단추들
const COLLECT = () => {
  const vw = innerWidth; const vh = innerHeight;
  const out = [];
  const vis = (e) => {
    if (!e.getClientRects().length) return false;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) return false;
    return true;
  };
  const name = (e) => e.id ? `#${e.id}` : `.${String(e.className).split(' ').filter(Boolean).slice(0, 2).join('.')}`;
  const skipFull = (r) => r.width >= vw - 2 && r.height >= vh - 2;
  const seen = new Set();
  const add = (e, kind) => {
    if (seen.has(e) || !vis(e)) return;
    // 조상 중에 숨은 게 있으면 뺀다
    for (let p = e.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.visibility === 'hidden' && getComputedStyle(e).visibility !== 'visible') return; if (Number(cs.opacity) < 0.05) return; }
    const r = e.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    if (skipFull(r)) return;
    seen.add(e);
    out.push({ name: name(e), kind, l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), z: getComputedStyle(e).zIndex, text: (e.innerText || '').trim().slice(0, 30).replace(/\n/g, ' ') });
    e.__ai = out.length - 1;
  };
  const all = document.body.querySelectorAll('*');
  for (const e of all) {
    if (e.tagName === 'CANVAS' && e.id === 'scene') continue;
    const cs = getComputedStyle(e);
    if (cs.position === 'fixed') {
      // 자식만 담는 투명한 틀은 건너뛰고 자식을 본다
      const hollow = (cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.backgroundImage === 'none' && cs.borderTopWidth === '0px' && !e.matches('canvas, button, input, .banner, .combo-hud, .boss-bar, .toast'));
      if (hollow && e.children.length) { for (const c of e.children) { const cc = getComputedStyle(c); if (cc.position !== 'fixed') add(c, 'child'); } }
      else add(e, 'fixed');
    } else if (e.tagName === 'DIALOG' && e.open) add(e, 'dialog');
  }
  // 조상-자손 관계 표시
  const els = [...seen];
  const rel = [];
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) if (els[i].contains(els[j]) || els[j].contains(els[i])) rel.push([i, j]);
  // 겹치는 쌍마다 어느 쪽이 위에 그려지는지: 겹친 곳 가운데 점에서 맨 위 요소를 본다
  const pairs = [];
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    if (rel.some(([a, b]) => a === i && b === j)) continue;
    const A = out[i]; const B = out[j];
    const l = Math.max(A.l, B.l); const r = Math.min(A.r, B.r); const t = Math.max(A.t, B.t); const b = Math.min(A.b, B.b);
    if (r - l <= 3 || b - t <= 3) continue;
    const top = document.elementFromPoint(Math.min(vw - 1, Math.max(0, (l + r) / 2)), Math.min(vh - 1, Math.max(0, (t + b) / 2)));
    let who = '?';
    if (top) { if (els[i].contains(top)) who = 'A'; else if (els[j].contains(top)) who = 'B'; }
    pairs.push({ a: A.name, b: B.name, w: r - l, h: b - t, top: who });
  }
  // 화면 밖으로 잘린 것
  const cut = out.filter((o) => o.l < -1 || o.t < -1 || o.r > vw + 1 || o.b > vh + 1).map((o) => ({ name: o.name, l: o.l, t: o.t, r: o.r, b: o.b }));
  return { vw, vh, boxes: out, pairs, cut };
};

async function collect(page) { return page.evaluate(COLLECT); }

module.exports = { launch, openGame, collect, COLLECT, BASE };
