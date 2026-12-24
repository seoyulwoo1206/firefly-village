// 폰 화면: 화면에 떠 있는 것들(상태 창·미션·지도·알림·조작 단추·가방·대화창)이 서로 겹치거나 화면 밖으로 나가지 않는지.
// 크기는 실제 폰에서 잰 값이다 (갤럭시 S21 크롬: 가로 725x280, 세로는 주소 줄을 뺀 360x672).
const test = require('node:test');
const assert = require('node:assert/strict');
const { openGame } = require('../lib/game.js');
const { COLLECT } = require('../manual/overlap-audit/lib.js');

// 큰 창이 위에 덮는 것은 겹침이 아니다. 머리 위 말풍선(#prompt)은 3D 자리를 따라다녀서 뺀다
const MODAL = /^(#placePanel|#statPanel|#buildPanel|#mapPanel|#menuRow|#settings|#loginDlg)/;
const pairsOf = (r) => r.pairs.filter((p) => !/#prompt/.test(p.a + p.b) && !((MODAL.test(p.a) && p.top === 'A') || (MODAL.test(p.b) && p.top === 'B'))).map((p) => `${p.a} × ${p.b} (${p.w}x${p.h})`);
const cutOf = (r) => r.cut.map((c) => `${c.name} [${c.l},${c.t},${c.r},${c.b}]`);

async function openPhone(t, viewport) {
  const g = await openGame({ viewport, touch: true });
  t.after(g.close);
  const { page } = g;
  // 알림이 떴다 사라지는 움직임은 멈춰 두고 잰다 (크기가 흔들리지 않게)
  await page.addStyleTag({ content: '.toast, .banner { animation: none !important; }' });
  await page.evaluate(() => {
    const G = window.__game; const $ = (id) => document.getElementById(id);
    window.__lay = () => { G.sim(0.1); G.layoutHud(); G.layoutHud(); };
    window.__toasts = (n) => { for (const m of ['📋 할 일에 추가했어요: 포리 할머니 · 빛나는 수정 3개 구해다 주기', '🪵 나무 +3', '⚡ 기운이 없어요. 뭘 좀 먹거나 자고 와요.'].slice(0, n)) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = m; $('toasts').appendChild(e); } };
    window.__clear = () => { $('toasts').querySelectorAll('.toast:not(.coach)').forEach((e) => e.remove()); $('banner').classList.add('hidden'); };
    // 기술 단추 세 개가 다 보이는, 좀 해 본 사람의 화면
    G.save.level = 14; G.save.coins = 123456; G.save.registered = true; G.save.tips = ['move', 'talk', 'atk', 'roll', 'hold', 'plunge', 'stab'];
    Object.assign(G.save.inventory, { 나무: 120, 돌: 88, 도토리빵: 12, '회복 물약': 6, '꿀 도넛': 3, 꽃다발: 2 });
    window.__lay();
  });
  const measure = async () => { await page.evaluate(() => window.__lay()); return page.evaluate(COLLECT); };
  return { page, measure };
}

// 여러 상태를 차례로 만들며 잰다
async function sweep(t, page, measure, land) {
  const clean = async (what) => { const r = await measure(); assert.deepEqual(pairsOf(r), [], `${what}: 겹침`); assert.deepEqual(cutOf(r), [], `${what}: 화면 밖으로 잘림`); return r; };

  await t.test('폰 전용 배치가 켜진다', async () => {
    const cls = await page.evaluate(() => document.body.className);
    assert.match(cls, /\bph\b/); assert.match(cls, land ? /\bph-land\b/ : /\bph-port\b/);
    await clean('처음 화면');
  });

  await t.test('길 안내 칩 + 알림 세 개 + 큰 알림이 한꺼번에 떠도 겹치지 않는다', async () => {
    await page.evaluate(() => { const G = window.__game; const P = G.PLACES.guild; G.setPin({ x: P.x, z: P.z, name: P.name, emoji: P.emoji }); window.__toasts(3); G.gainXp(99999); });
    const r = await clean('칩 + 알림 + 큰 알림');
    assert.ok(r.boxes.some((b) => b.name === '#banner'), '큰 알림이 보여야 해요');
    assert.ok(r.boxes.some((b) => b.name === '#pinHud'), '길 안내 칩이 보여야 해요');
    await page.evaluate(() => window.__clear());
  });

  await t.test('미션 창을 접어도 겹치지 않는다', async () => {
    await page.evaluate(() => document.getElementById('qToggle').click());
    await clean('미션 접음');
    await page.evaluate(() => document.getElementById('qToggle').click());
  });

  await t.test('가방을 열면 가방이 화면 안에 다 들어오고, 덮이는 조작 단추는 숨는다', async () => {
    await page.evaluate(() => { window.__game.togglePanel('invPanel', true); window.__toasts(2); });
    const r = await clean('가방');
    assert.ok(r.boxes.some((b) => b.name === '#invPanel'), '가방이 보여야 해요');
    assert.ok(!r.boxes.some((b) => b.name === '#tAttack'), '가방이 덮는 공격 단추는 숨어야 해요');
    assert.ok(r.boxes.some((b) => b.name === '#joy'), '조이스틱은 남아야 해요');
    const rows = await page.evaluate(() => { const g = document.getElementById('invGrid'); return Math.floor(g.clientHeight / g.querySelector('.inv-cell').offsetHeight); });
    assert.ok(rows >= 3, `가방에 물건이 ${rows}줄밖에 안 보여요`);
    await page.evaluate(() => { window.__game.togglePanel('invPanel', false); window.__clear(); });
  });

  await t.test('대화 중에는 대화창이 상태 창·알림과 겹치지 않고 화면 안에 들어온다', async () => {
    await page.evaluate(() => { const G = window.__game; const n = G.residents.list[0]; G.teleport('city', n.x + 1.5, n.z + 1.5); G.sim(0.1); G.openDialog(n); G.sim(0.3); window.__toasts(2); G.gainStat('str', 99999); });
    const r = await clean('대화');
    const d = r.boxes.find((b) => b.name === '#dialog');
    assert.ok(d && d.b - d.t >= 150, `대화창이 너무 작아요: ${d && d.b - d.t}`);
    assert.ok(!r.boxes.some((b) => b.name === '.map-wrap.card' || b.name === '#quests'), '대화 중엔 지도와 미션 창이 숨어야 해요');
    await page.evaluate(() => { window.__game.closeDialog(); window.__clear(); });
  });

  await t.test('가게 창이 뜨면 뒤쪽 화면 조각은 숨고, 창은 보이는 화면 안에 들어온다', async () => {
    await page.evaluate(() => { const G = window.__game; G.setHour(12); const P = G.PLACES.smith; G.teleport('city', P.x, P.z); G.sim(0.1); G.openPlace('smith'); window.__toasts(2); });
    const r = await clean('가게');
    assert.deepEqual(r.boxes.filter((b) => /^(#hud|#menuBtn|#joy|#tAttack|#invBtn|#quests)$/.test(b.name)).map((b) => b.name), [], '큰 창 뒤의 화면 조각이 숨어야 해요');
    const p = r.boxes.find((b) => b.name === '#placePanel');
    assert.ok(p && p.t >= 0 && p.b <= r.vh, `가게 창이 화면 밖으로 나가요: ${JSON.stringify(p)}`);
    await page.evaluate(() => { window.__game.togglePanel('placePanel', false); window.__clear(); });
  });

  await t.test('던전에서 보스 체력·연속 타격 숫자·알림이 겹치지 않는다', async () => {
    // 보스 층(3층)에 들어가 보스를 깨워야 보스 체력 막대가 뜬다
    await page.evaluate(() => {
      const G = window.__game; const c = document.getElementById('comboHud');
      G.enterDungeon('sewer', 3); G.sim(0.5);
      G.monsters.find((m) => m.userData.boss).userData.aggro = true;
      G.P.hits = 12; G.P.hitChainT = 30; c.textContent = '12'; c.dataset.big = '2'; c.classList.remove('hidden');
      window.__toasts(2); G.gainXp(99999); // 레벨 업 큰 알림까지 같이
    });
    const r = await clean('던전');
    for (const id of ['#dunHud', '#bossBar', '#comboHud']) assert.ok(r.boxes.some((b) => b.name === id), `${id}이(가) 보여야 해요`);
  });
}

test('가로 폰(725x280)에서 화면 조각이 겹치지 않는다', async (t) => {
  const { page, measure } = await openPhone(t, { width: 725, height: 280 });
  await sweep(t, page, measure, true);
});

test('세로 폰(360x672)에서 화면 조각이 겹치지 않는다', async (t) => {
  const { page, measure } = await openPhone(t, { width: 360, height: 672 });
  await sweep(t, page, measure, false);
});

test('PC 화면은 폰 전용 배치를 쓰지 않는다', async (t) => {
  const g = await openGame();
  t.after(g.close);
  const cls = await g.page.evaluate(() => { window.__game.layoutHud(); return document.body.className; });
  assert.doesNotMatch(cls, /\bph\b/);
  assert.equal(await g.page.evaluate(() => getComputedStyle(document.getElementById('lane')).display), 'contents', '알림 묶음은 PC에서 자리를 차지하지 않아야 해요');
});
