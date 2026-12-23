// 대난투 봇전: 방을 만들어 봇과 한 판을 끝까지. (?net=local 이라 서버 없이 돈다)
const test = require('node:test');
const assert = require('node:assert/strict');
const { openBattle } = require('../lib/game.js');

test('봇전: 열기구에서 뛰어내려 봇을 모두 잡으면 1등 화면이 뜬다', async (t) => {
  const g = await openBattle({ bots: 3 });
  t.after(g.close);
  const { page } = g;

  await t.test('방을 만들고 봇 셋을 넣어 시작하면 모두 열기구에 탄다', async () => {
    const s = await page.evaluate(() => { const B = window.__battle; return { n: B.M.ents.size, bots: B.M.bots.length, onBal: B.P.onBal, alive: B.P.alive, host: B.host === B.me, hud: !document.getElementById('hud').classList.contains('hidden') }; });
    assert.deepEqual(s, { n: 4, bots: 3, onBal: true, alive: true, host: true, hud: true });
  });

  await t.test('뛰어내리면 우산을 펴고 내려와 섬에 선다', async () => {
    const s = await page.evaluate(() => {
      const B = window.__battle;
      B.skip(4); B.sim(0.2); // 시작 카운트다운 넘기기
      B.jumpOff(true);
      const gliding = B.P.glide;
      B.tp(0, 0); let x = 0; while (B.A.hAt(x, 0) < 1.5 && x < 100) x += 2; // 물이 아닌 땅을 찾아 선다
      B.tp(x, 0); B.sim(1.5); B.draw();
      return { gliding, onBal: B.P.onBal, ground: B.P.ground, y: B.P.y, floor: B.A.hAt(B.P.x, B.P.z), hp: B.P.hp };
    });
    assert.ok(s.gliding, '뛰어내리면 우산을 펴야 해요');
    assert.equal(s.onBal, false);
    assert.ok(Math.abs(s.y - s.floor) < 1.5, `땅 위에 서 있어야 해요 (y=${s.y}, 땅=${s.floor})`);
    assert.equal(s.hp, 100);
  });

  await t.test('무기를 들고 치면 봇이 맞고, 셋을 다 잡으면 이긴다', async () => {
    const fight = await page.evaluate(async () => {
      const B = window.__battle;
      for (const m of B.M.mobList) { m.alive = false; m.mesh.visible = false; } // 몬스터는 재워 둔다 (봇전만 본다)
      B.give('sword', 3);
      const log = [];
      for (const b of B.M.bots) {
        // 봇을 내 바로 앞에 세워 놓고 쓰러질 때까지 친다
        const hp0 = b.e.hp; let swings = 0;
        while (b.e.alive && swings < 80) {
          b.think = 1e9; b.foe = null; b.e.onBal = false; b.e.glide = false;
          b.e.x = B.P.x + Math.sin(B.P.face) * 1.6; b.e.z = B.P.z + Math.cos(B.P.face) * 1.6; b.e.y = B.P.y; b.tx = b.e.x; b.tz = b.e.z;
          B.P.hp = 100; B.attack(); swings++; B.sim(0.1);
          await new Promise((r) => setTimeout(r, 140)); // 칼이 닿는 순간은 진짜 시간 타이머다
          B.sim(0.5);
        }
        log.push({ hp0, alive: b.e.alive, swings });
      }
      return { log, kills: B.P.kills, alive: B.P.alive };
    });
    for (const b of fight.log) assert.equal(b.alive, false, `봇이 안 쓰러졌어요: ${JSON.stringify(b)}`);
    assert.equal(fight.kills, 3);
    assert.ok(fight.alive, '나는 살아 있어야 해요');
    // 이긴 사람 확인은 0.3초 뒤에 한다 (진짜 시간)
    await page.waitForFunction(() => window.__battle.M.ended && !document.getElementById('result').classList.contains('hidden'), null, { timeout: 15000, polling: 50 });
    const res = await page.evaluate(() => { const B = window.__battle; return { win: B.M.win === B.me, shown: !document.getElementById('result').classList.contains('hidden'), rank: document.getElementById('resRank').textContent, title: document.getElementById('resTitle').textContent }; });
    assert.deepEqual(res, { win: true, shown: true, rank: '1', title: '마지막 반딧불!' });
  });

  await t.test('결과 화면에서 돌아가면 방으로 나온다', async () => {
    await page.evaluate(() => { window.__battle.sim(3); document.getElementById('resBack').click(); });
    await page.waitForFunction(() => !window.__battle.M && document.getElementById('result').classList.contains('hidden'), null, { timeout: 15000, polling: 50 });
    assert.ok(await page.isVisible('#room') || await page.isVisible('#lobby'), '방이나 대기실 화면으로 돌아와야 해요');
  });

  await t.test('오류가 없다', () => assert.deepEqual(g.errors, []));
});

test('봇전: 봇끼리 두어도 안개가 줄어들며 경기가 끝난다', async (t) => {
  const g = await openBattle({ bots: 5 });
  t.after(g.close);
  const { page } = g;
  // 나는 가만히 있고 12분어치 게임 시간을 돌린다. 승자 확인이 진짜 시간 타이머라서 조금씩 끊어 돌린다.
  let s;
  for (let i = 0; i < 72; i++) {
    s = await page.evaluate(() => { const B = window.__battle; B.sim(10); B.draw(); return { ended: B.M.ended, t: B.matchTime(), alive: [...B.M.ents.values()].filter((e) => e.alive).length }; });
    await page.waitForTimeout(350);
    if (await page.evaluate(() => window.__battle.M.ended)) break;
  }
  assert.ok(s.ended || await page.evaluate(() => window.__battle.M.ended), `경기가 끝나지 않았어요: ${JSON.stringify(s)}`);
  await page.waitForFunction(() => !document.getElementById('result').classList.contains('hidden'), null, { timeout: 15000, polling: 50 });
  const end = await page.evaluate(() => { const B = window.__battle; return { ended: B.M.ended, alive: [...B.M.ents.values()].filter((e) => e.alive).length, shown: !document.getElementById('result').classList.contains('hidden'), rank: Number(document.getElementById('resRank').textContent) }; });
  assert.ok(end.alive <= 1);
  assert.ok(end.shown && end.rank >= 1 && end.rank <= 6, `결과 화면이 이상해요: ${JSON.stringify(end)}`);
  assert.deepEqual(g.errors, []);
});
