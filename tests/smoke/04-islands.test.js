// 섬 이동: 부두에서 배를 타고 모든 섬에 갔다가 큰 섬으로 돌아온다
const test = require('node:test');
const assert = require('node:assert/strict');
const { openGame, waitFor } = require('../lib/game.js');

// 배가 도착할 때까지 게임 시간을 돌린다 (끝의 화면 전환은 진짜 시간으로 기다린다)
async function sailUntilLanded(page) {
  const r = await page.evaluate(() => { const G = window.__game; let n = 0; while (G.voyage && !G.voyage.arriving && n++ < 2000) G.sim(0.5); return { n, arriving: G.voyage?.arriving }; });
  assert.ok(r.arriving, '배가 도착하지 못했어요');
  await waitFor(page, () => !window.__game.voyage);
  await waitFor(page, () => !document.getElementById('fade').classList.contains('on'));
  return page.evaluate(() => { const G = window.__game; G.sim(0.5); const p = G.player.position; return { x: p.x, y: p.y, z: p.z, ride: G.P.ride, seen: G.save.isles.seen.slice() }; });
}

test('섬 이동', async (t) => {
  const g = await openGame();
  t.after(g.close);
  const { page } = g;
  const islands = await page.evaluate(() => window.__game.ISLANDS.map((I) => ({ id: I.id, name: I.name, x: I.x, z: I.z, r: I.r, land: I.land })));
  assert.ok(islands.length >= 9, `섬이 ${islands.length}곳뿐이에요`);

  await t.test('부두에서 E를 누르면 배 타는 창이 뜨고, 섬을 고르면 떠난다', async () => {
    await page.evaluate(() => { const G = window.__game; const H = G.HARBORS[0]; G.teleport('city', H.land.x, H.land.z); G.sim(0.3); G.interact(); });
    await page.waitForSelector('#ferryPanel:not(.hidden)');
    const rows = await page.locator('#ferryBody .item-row, #ferryBody button').count();
    assert.ok(rows >= islands.length, `배 타는 창에 갈 곳이 ${rows}줄뿐이에요`);
    await page.locator('#ferryBody').getByText(islands[0].name).first().click();
    const st = await page.evaluate(() => ({ ride: window.__game.P.ride, to: window.__game.voyage?.to.id, panel: document.getElementById('ferryPanel').classList.contains('hidden') }));
    assert.deepEqual(st, { ride: 'boat', to: islands[0].id, panel: true });
    const at = await sailUntilLanded(page);
    assert.equal(at.ride, null);
    assert.ok(Math.hypot(at.x - islands[0].land.x, at.z - islands[0].land.z) < 3, '첫 섬 부두에 내려야 해요');
    assert.ok(at.seen.includes(islands[0].id), '새 섬 발견이 적혀야 해요');
  });

  for (const I of islands.slice(1)) {
    await t.test(`${I.id}: 앞 섬에서 배로 건너간다`, async () => {
      const prev = islands[islands.indexOf(I) - 1];
      await page.evaluate(([a, b]) => { const G = window.__game; const by = (id) => G.ISLANDS.find((x) => x.id === id); G.startVoyage(by(a), by(b)); }, [prev.id, I.id]);
      assert.equal(await page.evaluate(() => window.__game.P.ride), 'boat');
      const at = await sailUntilLanded(page);
      assert.ok(Math.hypot(at.x - I.land.x, at.z - I.land.z) < 3, `${I.name} 부두에 내려야 해요`);
      assert.ok(at.y > -1, `땅 위에 서 있어야 해요 (y=${at.y})`);
      assert.ok(at.seen.includes(I.id));
      await page.evaluate(() => { const G = window.__game; G.renderer.render(G.scene, G.camera); }); // 섬이 실제로 그려지는지
    });
  }

  await t.test('마지막 섬에서 큰 섬 항구로 돌아온다', async () => {
    const last = islands[islands.length - 1];
    await page.evaluate((id) => { const G = window.__game; G.startVoyage(G.ISLANDS.find((x) => x.id === id), G.HARBORS[0]); }, last.id);
    const at = await sailUntilLanded(page);
    const H = await page.evaluate(() => window.__game.HARBORS[0].land);
    assert.ok(Math.hypot(at.x - H.x, at.z - H.z) < 3, '반딧불 항구에 내려야 해요');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fv3d_save_v3')).isles.seen.length);
    assert.equal(saved, islands.length, '가 본 섬이 모두 저장돼야 해요');
  });

  await t.test('오류가 없다', () => assert.deepEqual(g.errors, []));
});
