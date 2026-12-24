// 처음 온 사람 (v5.32): 첫 화면 "바로 시작", 조작 안내를 하나씩, 첫 전투까지 가는 길, 가입 권유 한 번,
// 그리고 이미 로그인한 사람 · 로그인 없이 하던 사람 · 처음 온 사람 · 로그아웃한 기기의 기록이 사라지지 않는지
const test = require('node:test');
const assert = require('node:assert/strict');
const { openGame, openPage, ready, waitFor } = require('../lib/game.js');
const { fakeCloud } = require('../lib/fake-cloud.js');

const SAVE = 'fv3d_save_v3';
// 기록의 지문: 이게 같으면 잃은 것이 없다
const fpOf = (s) => JSON.stringify({ lv: s.level, xp: s.xp, coins: s.coins, bank: s.bank, day: s.day, inv: s.inventory, done: s.quest.done, reg: s.registered, met: s.met, skills: s.skills, tools: s.tools, name: s.name, dun: s.dun });
const fp = (page) => page.evaluate(() => { const s = window.__game.save; return JSON.stringify({ lv: s.level, xp: s.xp, coins: s.coins, bank: s.bank, day: s.day, inv: s.inventory, done: s.quest.done, reg: s.registered, met: s.met, skills: s.skills, tools: s.tools, name: s.name, dun: s.dun }); });
const ui = (page) => page.evaluate(() => ({
  open: document.getElementById('loginDlg').open,
  step: ['lgStart', 'loginForm', 'lgPick', 'nameForm', 'lgJoin'].find((id) => !document.getElementById(id).classList.contains('hidden')),
  must: document.getElementById('loginDlg').classList.contains('gate'),
  fresh: !document.getElementById('lgFresh').classList.contains('hidden'),
}));
const coachText = (page) => page.evaluate(() => document.querySelector('.toast.coach:not(.ok)')?.textContent ?? '');
// 날짜에 따라 주는 선물(시험 끝·크리스마스)은 이미 받은 것으로 해 둔다. 테스트 결과가 날짜를 타지 않게
const noGifts = () => ({ found: {}, wish: 0, days: { exam: 1, xmas: new Date().getFullYear(), newyear: new Date().getFullYear() }, opt: {} });

// 시험에 쓸 저장을 게임에서 직접 만든다 (빈 저장 → 필요한 값만 바꿈)
let baseSave;
async function seed(over) {
  if (!baseSave) { const g = await openGame(); baseSave = await g.page.evaluate(() => JSON.stringify(window.__game.save)); await g.close(); }
  const s = JSON.parse(baseSave);
  delete s.tips; delete s.played; // v5.31까지의 저장에는 없던 칸
  return { ...s, eggs: noGifts(), savedAt: 1700000000000, ...over };
}
const guestSave = () => seed({ level: 1, xp: 25, coins: 95, day: 2, registered: true, met: ['momo', 'haru', 'lumi'], quest: { idx: 2, prog: 0, done: ['hall', 'hello'], progs: {}, pick: null } });
const vetSave = () => seed({ name: '민준', level: 7, xp: 40, coins: 1234, bank: 300, day: 9, registered: true, met: ['momo', 'haru', 'lumi'], inventory: { 나무: 12, '회복 물약': 3 }, dun: { moss: { best: 2, cleared: false } }, quest: { idx: 4, prog: 0, done: ['hall', 'hello', 'cave', 'slime'], progs: {}, pick: null } });

test('처음 온 사람: 바로 시작해서 첫 전투까지', async (t) => {
  const cloud = fakeCloud();
  const g = await openPage({ path: 'index.html?login=1', onExternal: cloud.handle });
  t.after(g.close);
  const { page } = g;
  await ready(page);
  const G = (fn, arg) => page.evaluate(fn, arg);

  await t.test('첫 화면: 가장 큰 단추는 "바로 시작", 로그인은 작은 단추', async () => {
    const u = await ui(page);
    assert.deepEqual({ open: u.open, step: u.step }, { open: true, step: 'lgStart' });
    const sz = await G(() => { const a = document.getElementById('startBtn').getBoundingClientRect(); const b = document.getElementById('startLogin').getBoundingClientRect(); return { big: a.width * a.height, small: b.width * b.height, text: document.getElementById('startBtn').textContent, focus: document.activeElement.id }; });
    assert.match(sz.text, /바로 시작/);
    assert.ok(sz.big > sz.small * 3, '바로 시작 단추가 로그인 단추보다 훨씬 커야 해요');
    assert.equal(sz.focus, 'startBtn', 'Enter만 눌러도 시작되게 바로 시작 단추에 초점이 있어야 해요');
    assert.equal(await G(() => document.getElementById('help')), null, '조작 9칸 카드는 없어야 해요');
  });

  await t.test('작은 단추로 로그인 창에 갔다가 뒤로 돌아올 수 있다', async () => {
    await page.click('#startLogin');
    assert.equal((await ui(page)).step, 'loginForm');
    assert.equal(await G(() => document.getElementById('loginCancel').textContent), '← 뒤로');
    await page.click('#loginCancel');
    assert.equal((await ui(page)).step, 'lgStart');
  });

  await t.test('바로 시작을 누르면 로그인·이름·도움말 없이 곧장 움직일 수 있다', async () => {
    await G(() => { window.__game.save.eggs = { ...(window.__game.save.eggs ?? {}), days: { exam: 1, xmas: new Date().getFullYear(), newyear: new Date().getFullYear() } }; });
    await page.click('#startBtn');
    assert.equal((await ui(page)).open, false);
    const moved = await G(() => { const g2 = window.__game; const z0 = g2.player.position.z; g2.keys.add('w'); g2.sim(0.4); g2.keys.delete('w'); return Math.abs(g2.player.position.z - z0); });
    assert.ok(moved > 1, 'W를 누르면 바로 걸어야 해요');
  });

  await t.test('새 게임은 아침 9시라 첫 미션인 마을 회관이 열려 있다', async () => {
    const h = await G(() => 6 + window.__game.save.clock * 24);
    assert.ok(h >= 9 && h < 9.5, `시작 시각이 ${h.toFixed(2)}시예요`);
  });

  await t.test('조작 안내: 이동 먼저, 해 보면 말 걸기를 알려 준다', async () => {
    await G(() => { const g2 = window.__game; g2.teleport('city', 0, 8, Math.PI); g2.save.tips.length = 0; g2.sim(2); });
    assert.match(await coachText(page), /WASD.*움직이기/);
    await G(() => { const g2 = window.__game; g2.keys.add('w'); g2.sim(0.8); g2.keys.delete('w'); g2.sim(3); });
    assert.match(await coachText(page), /E.*말 걸기/);
    assert.deepEqual(await G(() => window.__game.save.tips), ['move']);
    // 마을 회관 문 앞에서 E
    await G(() => { const g2 = window.__game; const p = g2.PLACES.cityhall; g2.closeDialog(); g2.teleport('city', p.x, p.z + 1.2, Math.PI); g2.sim(0.3); });
    await page.keyboard.press('e');
    assert.deepEqual(await G(() => window.__game.save.tips), ['move', 'talk']);
    await G(() => { window.__game.closeDialog(); window.__game.togglePanel('placePanel', false); window.__game.sim(4); });
    assert.equal(await coachText(page), '', '마을에서는 이동과 말 걸기만 알려 줘요');
  });

  await t.test('첫 미션 줄은 주민 등록 → 이끼 동굴 → 슬라임 3마리', async () => {
    const ids = await G(() => window.__game.mainOpen().map((q) => q.id));
    assert.deepEqual(ids, ['hall', 'cave', 'slime']);
  });

  await t.test('처음 들어간 이끼 동굴 1층은 입구 쪽에 슬라임 3마리만 (동굴 모양이 달라도)', async () => {
    const rows = await G(() => {
      const g2 = window.__game; const out = [];
      for (let i = 0; i < 40; i++) { // 바위·광석이 입구 쪽 자리를 가리는 동굴은 열에 하나쯤이라 넉넉히 지어 본다
        delete g2.save.dun.moss;
        g2.enterDungeon('moss', 1);
        let edge = 0; while (g2.D.pit.inPit(0, edge)) edge += 0.5;
        const px = g2.player.position.x - g2.dunX; const pz = g2.player.position.z;
        out.push({ specs: g2.monsters.map((m) => m.userData.spec).join(), near: g2.monsters.every((m) => m.position.z > edge + 1.5), far: Math.max(...g2.monsters.map((m) => Math.hypot(m.position.x - px, m.position.z - pz))), need: g2.D.needKills });
      }
      return out;
    });
    for (const r of rows) {
      assert.equal(r.specs, 'slime,slime,slime');
      assert.ok(r.near, '슬라임이 낭떠러지를 건너기 전 자리에 있어야 해요');
      assert.ok(r.far < 25, `슬라임이 너무 멀어요 (${r.far.toFixed(0)}칸)`);
      assert.equal(r.need, 3);
    }
  });

  await t.test('전투 기술은 하나를 해 보면 다음 것을 알려 준다 (공격 → 구르기 → 모아 베기 → 내려찍기 → 찌르기)', async () => {
    const seen = [];
    const show = async () => { await G(() => window.__game.sim(3)); seen.push(await coachText(page)); };
    // 안내만 보려고 슬라임은 잠깐 멀리. 광석 옆에서는 클릭이 캐기라서 광석도 잠깐 치워 둔다
    await G(() => { const g2 = window.__game; for (const m of g2.monsters) m.position.z -= 60; window.__ores = g2.nodes.filter((n) => n.alive && n.area === 'dungeon'); for (const n of window.__ores) { n.alive = false; n.respawn = Infinity; } g2.sim(1.5); });
    await show();
    // 아직 안 알려 준 것을 먼저 눌러 봐도 안내를 건너뛰지 않는다
    await G(() => { window.__game.useSkill('dash'); window.__game.sim(1); });
    assert.deepEqual(await G(() => window.__game.save.tips), ['move', 'talk']);
    await G(() => { const g2 = window.__game; g2.attack(); g2.sim(0.6); }); await show();
    await G(() => { const g2 = window.__game; g2.useSkill('dash'); g2.sim(1); }); await show();
    await G(() => { const g2 = window.__game; g2.startHold(); g2.sim(1.2); g2.releaseHold(); g2.sim(0.8); }); await show();
    await G(() => { const g2 = window.__game; g2.jump(); g2.sim(0.25); g2.attack(); g2.sim(1.5); }); await show();
    await G(() => { const g2 = window.__game; g2.useSkill('dash'); g2.sim(0.1); g2.attack(); g2.sim(1); }); await show();
    assert.match(seen[0], /공격/); assert.match(seen[1], /구르기/); assert.match(seen[2], /크게 베기/); assert.match(seen[3], /내려찍기/); assert.match(seen[4], /찌르기/);
    assert.equal(seen[5], '');
    assert.deepEqual(await G(() => window.__game.save.tips), ['move', 'talk', 'atk', 'roll', 'hold', 'plunge', 'stab']);
  });

  await t.test('슬라임이 바로 옆에 있으면 광석 옆에서도 클릭은 캐기가 아니라 공격', async (st) => {
    const r = await G(() => {
      const g2 = window.__game;
      for (const n of window.__ores) n.alive = true;
      const n = window.__ores[0]; if (!n) return null;
      const m = g2.monsters[0];
      g2.player.position.set(n.x + g2.dunX, 0, n.z + n.col.r + 1.2);
      g2.sim(0.05);
      const prompt = document.getElementById('promptText').textContent;
      m.position.set(n.x + 1.5, m.position.y, n.z + n.col.r + 1.2);
      const hp0 = m.userData.hp; const ore0 = n.hp;
      g2.P.attackCd = 0; g2.attack(); g2.sim(0.5);
      return { prompt, hp0, hp: m.userData.hp, ore0, ore: n.hp };
    });
    if (!r) { st.skip('이번 동굴 모양에는 광석이 없어요'); return; }
    assert.match(r.prompt, /캐기/, '광석 바로 옆에 서 있어야 해요');
    assert.ok(r.hp < r.hp0, `슬라임이 맞아야 해요 (${r.hp0} → ${r.hp})`);
    assert.equal(r.ore, r.ore0, '광석은 안 캐져야 해요');
  });

  await t.test('슬라임 3마리를 잡으면 전투 미션이 끝나고, 나오면 가입 권유가 한 번 뜬다', async () => {
    await G(() => { const g2 = window.__game; g2.save.registered = true; g2.questEvent('do', 'register'); g2.sim(2); for (const m of [...g2.monsters]) g2.damageMonster(m, 9999); g2.sim(3); });
    const done = await G(() => window.__game.save.quest.done);
    for (const id of ['hall', 'cave', 'slime']) assert.ok(done.includes(id), `${id} 미션이 끝나 있어야 해요 (${done})`);
    assert.equal((await ui(page)).open, false, '던전 안에서는 권유하지 않아요');
    await G(() => window.__game.leaveDungeon());
    await waitFor(page, () => window.__game.P.area === 'city');
    await page.waitForTimeout(300);
    await G(() => window.__game.sim(1));
    const u = await ui(page);
    assert.deepEqual({ open: u.open, step: u.step, must: u.must }, { open: true, step: 'lgJoin', must: false });
    await page.keyboard.press('Escape');
    assert.equal((await ui(page)).open, false, 'Esc로 닫을 수 있어야 해요');
    await G(() => { window.__game.save.played = 99999; window.__game.sim(3); });
    assert.equal((await ui(page)).open, false, '가입 권유는 한 번만');
  });

  await t.test('새로 고치면 첫 화면 없이 하던 기록 그대로 이어진다', async () => {
    await G(() => window.dispatchEvent(new Event('pagehide')));
    const before = await fp(page);
    await page.reload({ waitUntil: 'load' });
    await ready(page);
    assert.equal(await fp(page), before);
    assert.equal((await ui(page)).open, false);
  });

  await t.test('나중에 가입하면 그 기록이 계정으로 이어지고, 다른 기기에서 로그인하면 그대로 온다', async () => {
    const before = JSON.parse(await fp(page));
    await G(() => document.getElementById('accountBtn').click());
    await page.fill('#loginNick', '새별'); await page.fill('#loginPw', 'firefly-1234');
    await page.click('#signUpBtn');
    await page.waitForSelector('#nameForm:not(.hidden)');
    await page.fill('#nameInput', '새별'); await page.click('#nameOk');
    await page.waitForFunction(() => !document.getElementById('loginDlg').open);
    const want = JSON.stringify({ ...before, name: '새별' });
    assert.equal(await fp(page), want, '가입해도 하던 기록이 그대로여야 해요');
    await page.waitForFunction(() => (localStorage.getItem('fv_sync_at') ?? '').endsWith(String(window.__game.save.savedAt)), null, { polling: 50 });
    const u = cloud.user('새별');
    assert.equal(fpOf(JSON.parse(u.fvSave)), want, '계정에 같은 기록이 올라가야 해요');
    assert.equal(await G(() => localStorage.getItem('fv_save_owner')), u.objectId);
    // 다른 기기
    const d2 = await openPage({ path: 'index.html?login=1', onExternal: cloud.handle, server: g.server, browser: g.browser });
    await ready(d2.page);
    await d2.page.click('#startLogin');
    await d2.page.fill('#loginNick', '새별'); await d2.page.fill('#loginPw', 'firefly-1234');
    await d2.page.click('#signInBtn');
    await d2.page.waitForFunction((n) => window.__game && window.__game.save.quest.done.length === n && !document.getElementById('loginDlg').open, before.done.length, { timeout: 120000 });
    assert.equal(await fp(d2.page), want);
    assert.deepEqual(d2.errors, []);
    await d2.ctx.close();
  });

  await t.test('오류가 없다', () => assert.deepEqual(g.errors, []));
});

test('전부터 하던 사람의 기록', async (t) => {
  await t.test('로그인 없이 하던 사람: 창 없이 바로 이어 하고, 20분쯤에 가입 권유 한 번, 가입하면 계정으로 이어진다', async () => {
    const cloud = fakeCloud(); const sv = await guestSave();
    const g = await openPage({ path: 'index.html?login=1', onExternal: cloud.handle, storage: { [SAVE]: JSON.stringify(sv) } });
    try {
      const { page } = g; await ready(page);
      assert.equal((await ui(page)).open, false, '하던 사람에게는 첫 화면을 띄우지 않아요');
      assert.equal(await fp(page), fpOf(sv));
      assert.deepEqual(await page.evaluate(() => window.__game.save.tips), ['move', 'talk'], '마을 조작은 아는 것으로, 전투 안내는 첫 던전에서');
      assert.equal(await page.evaluate(() => window.__game.mainOpen()[0]?.id), 'cave', '다음 미션은 이끼 동굴');
      await page.evaluate(() => { window.__game.save.played = 1190; window.__game.sim(2); });
      assert.equal((await ui(page)).open, false, '20분 전에는 권유하지 않아요');
      await page.evaluate(() => window.__game.sim(12));
      assert.equal((await ui(page)).step, 'lgJoin');
      await page.click('#joinYes');
      assert.match(await page.evaluate(() => document.getElementById('lgKeep').textContent), /이 기기에서 하던 기록/);
      await page.fill('#loginNick', '하늘'); await page.fill('#loginPw', 'firefly-1234');
      await page.click('#signUpBtn');
      await page.waitForSelector('#nameForm:not(.hidden)');
      await page.fill('#nameInput', '하늘'); await page.click('#nameOk');
      await page.waitForFunction(() => !document.getElementById('loginDlg').open);
      const want = fpOf({ ...sv, name: '하늘' });
      assert.equal(await fp(page), want);
      await page.waitForFunction(() => (localStorage.getItem('fv_sync_at') ?? '').endsWith(String(window.__game.save.savedAt)), null, { polling: 50 });
      assert.equal(fpOf(JSON.parse(cloud.user('하늘').fvSave)), want);
      assert.deepEqual(g.errors, []);
    } finally { await g.close(); }
  });

  await t.test('이미 로그인한 사람: 아무 창도 안 뜨고 기록 그대로, 가입 권유도 없다', async () => {
    const cloud = fakeCloud(); const sv = await vetSave();
    cloud.users.set('u9', { objectId: 'u9', username: '민준', password: 'firefly-1234', sessionToken: 'r:tok9', fvSave: JSON.stringify(sv) });
    const g = await openPage({ path: 'index.html?login=1', onExternal: cloud.handle, storage: { [SAVE]: JSON.stringify(sv), fv_session: 'r:tok9', fv_user: JSON.stringify({ id: 'u9', displayName: '민준' }), fv_save_owner: 'u9', fv_sync_at: `u9:${sv.savedAt}` } });
    try {
      const { page } = g; await ready(page);
      await page.waitForFunction(() => document.getElementById('accountBtn').textContent === '☁️');
      await page.waitForTimeout(300);
      assert.equal((await ui(page)).open, false);
      assert.equal(await fp(page), fpOf(sv));
      assert.equal(await page.evaluate(() => window.__game.save.tips.length), 7, '전투까지 해 본 사람에게는 조작 안내를 다시 하지 않아요');
      await page.evaluate(() => { window.__game.save.played = 99999; window.__game.sim(3); });
      assert.equal((await ui(page)).open, false);
      assert.deepEqual(g.errors, []);
    } finally { await g.close(); }
  });

  await t.test('로그아웃한 기기: 로그인 창이 먼저 뜨고, 다른 사람이 새로 시작해도 남은 기록은 보관돼 주인이 로그인하면 돌아온다', async () => {
    const cloud = fakeCloud(); const sv = await vetSave();
    cloud.users.set('u9', { objectId: 'u9', username: '민준', password: 'firefly-1234', sessionToken: 'r:tok9', fvSave: JSON.stringify(sv) });
    const g = await openPage({ path: 'index.html?login=1', onExternal: cloud.handle, storage: { [SAVE]: JSON.stringify(sv), fv_save_owner: 'u9', fv_sync_at: `u9:${sv.savedAt}` } });
    try {
      const { page } = g; await ready(page);
      const u = await ui(page);
      assert.deepEqual(u, { open: true, step: 'loginForm', must: true, fresh: true });
      await page.click('#lgFresh');
      await page.waitForFunction(() => window.__game && window.__game.save.level === 1 && !document.getElementById('lgStart').classList.contains('hidden'), null, { timeout: 120000 });
      const st = await page.evaluate(() => ({ owner: localStorage.getItem('fv_save_owner'), stash: localStorage.getItem('fv_save_stash_u9') }));
      assert.equal(st.owner, null);
      assert.equal(fpOf(JSON.parse(st.stash)), fpOf(sv), '계정 주인의 기록이 이 기기에 보관돼야 해요');
      await page.click('#startBtn');
      // 주인이 돌아와 로그인 (새로 시작한 쪽은 한 게 없으니 묻지 않고 계정 기록으로)
      await page.evaluate(() => document.getElementById('accountBtn').click());
      await page.fill('#loginNick', '민준'); await page.fill('#loginPw', 'firefly-1234');
      await page.click('#signInBtn');
      await page.waitForFunction(() => window.__game && window.__game.save.level === 7 && !document.getElementById('loginDlg').open, null, { timeout: 120000 });
      assert.equal(await fp(page), fpOf(sv));
      assert.deepEqual(g.errors, []);
    } finally { await g.close(); }
  });
});
