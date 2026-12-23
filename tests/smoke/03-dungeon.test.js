// 던전 입장과 나가기: 모든 던전에 들어갔다 나오고, 이끼 동굴은 1층 → 계단 → 2층 → 걸어 나오기까지
const test = require('node:test');
const assert = require('node:assert/strict');
const { openGame, waitFor } = require('../lib/game.js');

test('던전', async (t) => {
  const g = await openGame();
  t.after(g.close);
  const { page } = g;
  const ids = await page.evaluate(async () => Object.keys((await import(new URL('js/data.js', document.baseURI).href)).DUNGEONS));
  assert.ok(ids.length >= 10, `던전이 ${ids.length}곳뿐이에요`);

  for (const id of ids) {
    await t.test(`${id}: 들어갔다 나온다`, async () => {
      const inside = await page.evaluate((id) => {
        const G = window.__game;
        G.save.level = 30; // 레벨 제한과 상관없이 모든 던전을 본다
        G.enterDungeon(id, 1);
        G.sim(3);
        G.renderer.render(G.scene, G.camera); // 던전 재질·모델이 실제로 그려지는지 (셰이더 오류 잡기)
        return { area: G.P.area, built: Boolean(G.D), monsters: G.monsters.length, hud: !document.getElementById('dunHud').classList.contains('hidden'), body: document.body.classList.contains('in-dungeon'), best: G.save.dun[id]?.best };
      }, id);
      assert.equal(inside.area, 'dungeon');
      assert.ok(inside.built, '던전이 지어져야 해요');
      assert.ok(inside.hud && inside.body, '던전 화면 표시가 켜져야 해요');
      if (id !== 'arena') { assert.ok(inside.monsters > 0, '몬스터가 있어야 해요'); assert.equal(inside.best, 1); }
      await page.evaluate(() => window.__game.leaveDungeon());
      await waitFor(page, () => window.__game.P.area === 'city');
      const out = await page.evaluate(() => { const G = window.__game; G.sim(1); return { built: Boolean(G.D), monsters: G.monsters.length, hud: !document.getElementById('dunHud').classList.contains('hidden'), y: G.player.position.y, x: G.player.position.x }; });
      assert.deepEqual({ built: out.built, monsters: out.monsters, hud: out.hud }, { built: false, monsters: 0, hud: false });
      assert.ok(Math.abs(out.x) < 500 && out.y > -5, `나온 자리가 이상해요: ${out.x}, ${out.y}`);
      await waitFor(page, () => !document.getElementById('fade').classList.contains('on'));
    });
  }

  await t.test('이끼 동굴: 몬스터를 잡으면 계단이 열리고, 2층으로 내려갔다가 걸어 나온다', async () => {
    const f1 = await page.evaluate(() => {
      const G = window.__game;
      G.enterDungeon('moss', 1);
      G.sim(0.5);
      const locked = !G.D.stairs.open;
      let guard = 0;
      while (!G.D.stairs.open && G.monsters.length && guard++ < 200) { const m = G.monsters[0]; G.damageMonster(m, 99999, { x: 0, z: -1 }); G.sim(0.3); }
      return { locked, open: G.D.stairs.open, floor: G.D && document.getElementById('dunHud').textContent };
    });
    assert.ok(f1.locked, '처음에는 계단이 잠겨 있어야 해요');
    assert.ok(f1.open, '몬스터를 잡으면 계단이 열려야 해요');
    // 계단 앞에 서서 E
    await page.evaluate(() => { const G = window.__game; G.teleport('dungeon', G.D.stairs.x, G.D.stairs.z + 1.5); G.sim(0.2); G.interact(); });
    await waitFor(page, () => window.__game.save.dun.moss.best === 2);
    await waitFor(page, () => !document.getElementById('fade').classList.contains('on'));
    // 2층 입구로 돌아가 E로 나가기
    await page.evaluate(() => { const G = window.__game; G.sim(0.5); G.teleport('dungeon', G.D.exit.x, G.D.exit.z - 1.5); G.sim(0.2); G.interact(); });
    await waitFor(page, () => window.__game.P.area === 'city');
    const s = await page.evaluate(() => { const G = window.__game; G.sim(1); return { best: G.save.dun.moss.best, saved: JSON.parse(localStorage.getItem('fv3d_save_v3')).dun.moss.best, hp: G.save.hp }; });
    assert.equal(s.best, 2);
    assert.equal(s.saved, 2, '던전 기록이 저장돼야 해요');
  });

  await t.test('오류가 없다', () => assert.deepEqual(g.errors, []));
});
