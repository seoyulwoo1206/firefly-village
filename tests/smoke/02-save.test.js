// 저장과 불러오기: 이 기기 저장(새로 고침), 옛 저장 읽기, 새 게임, 닉네임 계정으로 다른 기기에서 이어 하기
const test = require('node:test');
const assert = require('node:assert/strict');
const { openGame, openPage, ready } = require('../lib/game.js');
const { fakeCloud } = require('../lib/fake-cloud.js');

const SAVE = 'fv3d_save_v3';
const pick = (page) => page.evaluate(() => { const s = window.__game.save; return { level: s.level, xp: s.xp, coins: s.coins, day: s.day, wood: s.inventory['나무'], apple: s.inventory['사과'] ?? 0, best: s.dun.moss?.best ?? 0, sword: s.tools.sword, str: s.stats.str?.lv, seen: s.isles.seen.join() }; });

test('이 기기 저장', async (t) => {
  const g = await openGame();
  t.after(g.close);
  const { page } = g;
  let before;

  await t.test('놀고 나서 새로 고치면 그대로 이어진다', async () => {
    await page.evaluate(() => {
      const G = window.__game;
      G.gainXp(400); G.addItem('사과', 3); G.addItem('나무', 5); G.save.coins += 123; G.save.tools.sword = 1;
      G.gainStat('str', 60); G.save.isles.seen.push('shroom'); G.save.day = 4;
      G.enterDungeon('moss', 1); G.sim(1);
    });
    before = await pick(page);
    assert.ok(before.level > 1, 'XP를 얻으면 레벨이 올라야 해요');
    await page.reload({ waitUntil: 'load' });
    await ready(page);
    assert.deepEqual(await pick(page), before);
    const hud = await page.evaluate(() => ({ lv: document.getElementById('hLv').textContent, coins: document.getElementById('hCoins').textContent, area: window.__game.P.area }));
    assert.deepEqual(hud, { lv: String(before.level), coins: String(before.coins), area: 'city' });
  });

  await t.test('설정의 "새 게임"을 누르면 처음부터 시작한다', async () => {
    await page.evaluate(() => { document.getElementById('settings').showModal(); document.getElementById('newGameBtn').click(); });
    await page.waitForFunction(() => window.__game && window.__game.save.level === 1, null, { timeout: 120000, polling: 100 });
    const s = await pick(page);
    assert.deepEqual({ level: s.level, coins: s.coins, apple: s.apple, best: s.best, day: s.day }, { level: 1, coins: 30, apple: 0, best: 0, day: 1 });
  });

  await t.test('오류가 없다', () => assert.deepEqual(g.errors, []));
});

test('옛 저장 읽기', async (t) => {
  await t.test('필드가 거의 없는 저장도 빠진 곳을 채워서 읽는다', async () => {
    // quest.idx = 2: 미션을 번호로만 적던 때의 저장. 그때 순서(주민 등록 → 이웃 인사 → …)의 앞 2개를 끝낸 것으로 옮겨져야 한다
    const g = await openGame({ storage: { [SAVE]: JSON.stringify({ v: 3, level: 7, coins: 55, inventory: { 사과: 2 }, quest: { idx: 2, prog: 0 }, parkour: { best: 31.5 } }) } });
    try {
      const s = await g.page.evaluate(() => { const G = window.__game; G.sim(2); G.renderQuests(); const s = G.save; return { level: s.level, coins: s.coins, apple: s.inventory['사과'], questOk: Array.isArray(s.quest.done), npcs: Object.keys(s.npcs).length, pk: s.parkour.bests[1], villa: typeof s.villa.lv, hpOk: s.hp > 0 }; });
      assert.deepEqual(await g.page.evaluate(() => window.__game.save.quest.done.slice(0, 2)), ['hall', 'hello'], '옛 번호 저장의 끝낸 미션이 옮겨져야 해요');
      assert.deepEqual(s, { level: 7, coins: 55, apple: 2, questOk: true, npcs: s.npcs, pk: 31.5, villa: 'number', hpOk: true });
      assert.ok(s.npcs >= 20);
      assert.deepEqual(g.errors, []);
    } finally { await g.close(); }
  });

  await t.test('작은 마을 시절(v2) 저장은 지금 저장으로 옮겨진다', async () => {
    const g = await openGame({ storage: { fv3d_save_v2: JSON.stringify({ v: 2, day: 9, coins: 100, level: 6, inventory: { 나무: 4 }, tools: { axe: 3, sword: 1 }, buildings: [], npcs: {} }) } });
    try {
      const s = await g.page.evaluate(() => { const s = window.__game.save; return { v: s.v, day: s.day, coins: s.coins, level: s.level, wood: s.inventory['나무'], axe: s.tools.axe }; });
      assert.deepEqual(s, { v: 3, day: 9, coins: 120, level: 6, wood: 4, axe: 2 });
      assert.deepEqual(g.errors, []);
    } finally { await g.close(); }
  });

  await t.test('깨진 저장이면 새 게임으로 시작한다', async () => {
    const g = await openGame({ storage: { [SAVE]: '{"v":3,"level":' } });
    try {
      assert.deepEqual(await g.page.evaluate(() => ({ level: window.__game.save.level, coins: window.__game.save.coins })), { level: 1, coins: 30 });
      assert.deepEqual(g.errors, []);
    } finally { await g.close(); }
  });
});

test('닉네임 계정 저장 (가짜 서버)', async (t) => {
  const cloud = fakeCloud();
  let shared; // 두 "기기"가 같은 서버와 브라우저를 쓴다
  const device = async () => { const g = await openPage({ path: 'index.html?login=1', onExternal: cloud.handle, server: shared?.server, browser: shared?.browser }); shared ??= g; await ready(g.page); return g; };
  t.after(async () => { await shared?.browser.close(); await shared?.server.close(); });
  const closeName = async (page, name) => { await page.waitForSelector('#nameForm:not(.hidden)'); await page.fill('#nameInput', name); await page.click('#nameOk'); await page.waitForFunction(() => !document.getElementById('loginDlg').open); };
  let saved;

  // v5.32부터 처음 온 사람의 첫 화면은 "바로 시작"이고, 로그인은 그 화면의 작은 단추로 들어간다 (자세한 흐름은 07-first-start)
  const toLogin = async (page) => { await page.waitForFunction(() => document.getElementById('loginDlg').open); await page.click('#startLogin'); };

  await t.test('첫 입장: 첫 화면에서 로그인 창으로 가서 가입하면 기록이 계정에 올라간다', async () => {
    const g = await device(); const { page } = g;
    await toLogin(page);
    assert.ok(await page.isVisible('#loginForm'));
    await page.fill('#loginNick', '반디'); await page.fill('#loginPw', 'firefly-1234');
    await page.click('#signUpBtn');
    await closeName(page, '서율');
    await page.evaluate(() => { const G = window.__game; G.gainXp(700); G.addItem('사과', 4); G.save.coins += 500; G.sim(1); });
    saved = await pick(page);
    // 화면을 떠날 때 계정에 올린다
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForFunction(() => (localStorage.getItem('fv_sync_at') ?? '').endsWith(String(window.__game.save.savedAt)), null, { polling: 50 });
    const u = cloud.user('반디');
    assert.ok(u, '서버에 계정이 생겨야 해요');
    const remote = JSON.parse(u.fvSave);
    assert.deepEqual({ level: remote.level, coins: remote.coins, name: remote.name }, { level: saved.level, coins: saved.coins, name: '서율' });
    assert.deepEqual(u.ACL, { [u.objectId]: { read: true, write: true } }, '계정은 "나만 보기"여야 해요');
    assert.deepEqual(g.errors, []);
    await g.ctx.close();
  });

  await t.test('다른 기기에서 로그인하면 하던 기록이 그대로 온다', async () => {
    const g = await device(); const { page } = g;
    await toLogin(page);
    await page.fill('#loginNick', '반디'); await page.fill('#loginPw', 'firefly-1234');
    await page.click('#signInBtn');
    // 계정 기록을 받으면 그 기록으로 다시 열린다
    await page.waitForFunction((lv) => window.__game && window.__game.save.level === lv && !document.getElementById('loginDlg').open, saved.level, { timeout: 120000, polling: 100 });
    assert.deepEqual(await pick(page), saved);
    assert.equal(await page.evaluate(() => window.__game.save.name), '서율');
    assert.deepEqual(g.errors, []);
    await g.ctx.close();
  });

  await t.test('비밀번호가 틀리면 들어가지 못하고 이유를 알려 준다', async () => {
    const g = await device(); const { page } = g;
    await toLogin(page);
    await page.fill('#loginNick', '반디'); await page.fill('#loginPw', 'wrong-password');
    await page.click('#signInBtn');
    await page.waitForFunction(() => document.getElementById('loginMsg').textContent.includes('맞지 않아요'));
    assert.ok(await page.evaluate(() => document.getElementById('loginDlg').open), '로그인 화면이 그대로 있어야 해요');
    await g.ctx.close();
  });
});
