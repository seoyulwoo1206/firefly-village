// 시작: 본게임과 대난투 첫 화면이 오류 없이 뜨고, 진짜 화면 그리기 루프와 키보드 조작이 살아 있는지
const test = require('node:test');
const assert = require('node:assert/strict');
const { openPage, ready } = require('../lib/game.js');

test('본게임이 켜진다', async (t) => {
  const g = await openPage({ realRaf: true });
  t.after(g.close);
  const { page } = g;
  await ready(page);

  await t.test('불러오는 중 화면이 사라지고 상태 창이 보인다', async () => {
    await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 15000 });
    const hud = await page.evaluate(() => ({
      lv: document.getElementById('hLv').textContent, coins: document.getElementById('hCoins').textContent,
      hudShown: getComputedStyle(document.getElementById('hud')).display !== 'none',
      canvas: [document.getElementById('scene').width, document.getElementById('scene').height],
    }));
    assert.equal(hud.lv, '1');
    assert.equal(hud.coins, '30');
    assert.ok(hud.hudShown, '상태 창이 보여야 해요');
    assert.ok(hud.canvas[0] > 300 && hud.canvas[1] > 200, `3D 화면 크기가 이상해요: ${hud.canvas}`);
  });

  await t.test('새 게임은 광장에서 Lv 1로 시작한다', async () => {
    const s = await page.evaluate(() => { const G = window.__game; return { area: G.P.area, level: G.save.level, day: G.save.day, hp: G.save.hp, v: G.save.v, residents: G.residents.list.length }; });
    assert.deepEqual({ area: s.area, level: s.level, day: s.day, hp: s.hp, v: s.v }, { area: 'city', level: 1, day: 1, hp: 100, v: 3 });
    assert.ok(s.residents >= 20, `주민이 ${s.residents}명뿐이에요`);
  });

  await t.test('화면이 실제로 그려지고 게임 시간이 흐른다', async () => {
    const a = await page.evaluate(() => ({ frame: window.__game.renderer.info.render.frame, clock: window.__game.save.clock }));
    await page.waitForFunction((f) => window.__game.renderer.info.render.frame >= f + 3, a.frame, { timeout: 60000, polling: 100 });
    const b = await page.evaluate(() => window.__game.save.clock);
    assert.ok(b > a.clock, '게임 시계가 움직여야 해요');
    // 3D 화면을 한 장 그려서 읽는다. 색이 몇 가지 없으면 아무것도 안 그려진 것
    // (page.screenshot은 느린 컴퓨터에서 화면 그리기 루프와 겹쳐 멈출 수 있어서 캔버스를 직접 읽는다)
    const colors = await page.evaluate(async () => {
      const G = window.__game; G.renderer.render(G.scene, G.camera);
      const img = new Image(); img.src = G.renderer.domElement.toDataURL('image/png'); await img.decode();
      const c = document.createElement('canvas'); c.width = 320; c.height = 180;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 320, 180);
      const d = x.getImageData(0, 0, 320, 180).data; const set = new Set();
      for (let i = 0; i < d.length; i += 4) set.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4));
      return set.size;
    });
    assert.ok(colors > 8, `화면에 색이 ${colors}가지뿐이에요 (빈 화면?)`);
  });

  await t.test('W 키를 누르면 걸어간다', async () => {
    const p0 = await page.evaluate(() => window.__game.player.position.toArray());
    await page.keyboard.down('w');
    await page.waitForFunction(([x, , z]) => { const p = window.__game.player.position; return Math.hypot(p.x - x, p.z - z) > 0.4; }, p0, { timeout: 60000, polling: 100 });
    await page.keyboard.up('w');
  });

  await t.test('오류가 없다', () => assert.deepEqual(g.errors, []));
});

// 미션 창을 접으면 'fv_q_closed'가 저장된다. 예전에는 이 값이 있으면 시작 코드가 중간에 멈춰 검은 화면만 보였다.
test('미션 창을 접어 둔 채로 다시 열어도 게임이 켜진다', async (t) => {
  const g = await openPage({ realRaf: true, storage: { fv_q_closed: '1' } });
  t.after(g.close);
  const { page } = g;
  await ready(page);
  const frames = await page.evaluate(async () => {
    const G = window.__game; const before = G.renderer.info.render.frame;
    await new Promise((r) => setTimeout(r, 1500));
    return G.renderer.info.render.frame - before;
  });
  assert.ok(frames > 0, '화면이 한 장도 안 그려졌어요');
  assert.ok(await page.evaluate(() => document.getElementById('quests').classList.contains('closed')), '미션 창은 접힌 채로 있어야 해요');
  assert.deepEqual(g.errors, []);
});

test('대난투 첫 화면이 켜진다', async (t) => {
  const g = await openPage({ path: 'battle.html?net=local', realRaf: true });
  t.after(g.close);
  const { page } = g;
  await page.waitForFunction(() => window.__battle, null, { timeout: 120000, polling: 100 });
  assert.ok(await page.isVisible('#lobby'), '대기실 화면이 보여야 해요');
  assert.ok(await page.isVisible('#createBtn'), '"방 만들기" 단추가 보여야 해요');
  await page.click('#createBtn');
  await page.waitForSelector('#room:visible');
  assert.deepEqual(g.errors, []);
});
