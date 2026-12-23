// ?v= 자동화: 코드에는 손으로 적은 ?v= 가 없고, 배포용 폴더(tools/build.mjs)에서는 모든 파일이 내용 지문이 붙은 주소로 나간다
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { openGame, openBattle } = require('../lib/game.js');
const { REPO, DEFAULT_ROOT } = require('../lib/server.js');

const tool = () => import('../../tools/build.mjs');
const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `fv-${name}-`));
// 서버가 받은 요청을 파일별로 모은다: { 'js/main.js': ['?v=abc', ...] }
function byFile(log) {
  const m = {};
  for (const u of log) { const [p, q = ''] = u.split('?'); (m[p.replace(/^\//, '')] ??= []).push(q); }
  return m;
}
// 본게임(던전까지 들어가 몬스터 모델도 받게)과 대난투를 열어 보고, 받은 요청 목록을 돌려준다
async function loadBoth(root) {
  const g = await openGame({ root });
  await g.page.evaluate(() => { const G = window.__game; G.enterDungeon('moss', 1); G.sim(1); });
  await g.page.waitForFunction(() => performance.getEntriesByType('resource').some((r) => r.name.includes('slime.glb') || r.name.includes('motions.bin')), null, { timeout: 30000, polling: 100 }).catch(() => {});
  await g.page.waitForLoadState('networkidle');
  const game = byFile(g.server.log); const gameErrors = g.errors;
  await g.close();
  const b = await openBattle({ root, bots: 1 });
  await b.page.evaluate(() => window.__battle.sim(1));
  await b.page.waitForLoadState('networkidle');
  const battle = byFile(b.server.log); const battleErrors = b.errors;
  await b.close();
  return { game, battle, errors: [...gameErrors, ...battleErrors] };
}

test('코드에 손으로 적은 ?v= 가 없다', async () => {
  const { findVersions } = await tool();
  const hits = findVersions(REPO).map((h) => `${h.file}:${h.line} ${h.text}`);
  assert.deepEqual(hits, [], '"node tools/build.mjs strip" 으로 지워 주세요. 지문은 배포할 때 자동으로 붙어요.');
});

test('같은 파일을 서로 다른 주소로 두 번 받지 않는다', async () => {
  const { game, battle, errors } = await loadBoth(DEFAULT_ROOT);
  for (const [name, reqs] of [['본게임', game], ['대난투', battle]]) {
    const twice = Object.entries(reqs).filter(([f, qs]) => /\.(js|mjs)$/.test(f) && qs.length > 1).map(([f, qs]) => `${f} ← ${qs.map((q) => q || '(없음)').join(', ')}`);
    assert.deepEqual(twice, [], `${name}이 같은 모듈을 여러 번 받아요`);
    assert.ok(Object.keys(reqs).filter((f) => f.startsWith('js/')).length > 10, `${name}의 모듈 요청이 너무 적어요`);
  }
  assert.deepEqual(errors, []);
});

test('배포용 폴더', async (t) => {
  const { build } = await tool();
  const out = path.join(tmp('site'), 'site');
  t.after(() => fs.rmSync(path.dirname(out), { recursive: true, force: true }));
  const r = build(out, REPO);

  await t.test('테스트·도구·서버 코드는 올리지 않고, 게임 파일은 그대로 복사한다', () => {
    for (const no of ['tests', 'tools', 'worker', '.github', 'node_modules', 'package.json']) assert.ok(!fs.existsSync(path.join(out, no)), `${no} 가 배포 폴더에 들어갔어요`);
    for (const yes of ['index.html', 'battle.html', 'lock.js', 'style.css', 'battle.css', 'js/main.js', 'js/battle/game.js', 'vendor/three.mjs', 'assets/chars/hero.glb', 'assets/anims/motions.bin']) assert.ok(fs.existsSync(path.join(out, yes)), `${yes} 가 빠졌어요`);
    for (const f of ['js/main.js', 'style.css', 'lock.js', 'assets/chars/hero.glb']) assert.ok(fs.readFileSync(path.join(out, f)).equals(fs.readFileSync(path.join(REPO, f))), `${f} 내용이 바뀌었어요`);
  });

  await t.test('두 페이지 모두 지문 표가 모듈보다 먼저 온다', () => {
    for (const pg of ['index.html', 'battle.html']) {
      const html = fs.readFileSync(path.join(out, pg), 'utf8');
      const map = html.indexOf('<script type="importmap">'); const mod = html.indexOf('<script type="module"');
      assert.ok(map > 0 && mod > map, `${pg}: import map이 모듈 스크립트보다 앞에 있어야 해요`);
      const json = JSON.parse(html.slice(map).match(/<script type="importmap">(.*?)<\/script>/s)[1]);
      assert.equal(json.imports['./js/world.js'], `./js/world.js?v=${r.hash['js/world.js']}`);
      // 지문을 넣은 것 말고는 원래 페이지와 같다
      const src = fs.readFileSync(path.join(REPO, pg), 'utf8');
      const back = html.split('\n').filter((l) => !/tools\/build\.mjs가 넣는다|window\.FV_VER=|type="importmap"/.test(l)).join('\n').replace(/\?v=[0-9a-f]{10}"/g, '"');
      assert.equal(back, src, `${pg}: 지문 말고 다른 것이 바뀌었어요`);
    }
  });

  await t.test('게임이 그대로 돌고, 받는 파일마다 맞는 지문이 붙는다', async () => {
    const { game, battle, errors } = await loadBoth(out);
    assert.deepEqual(errors, []);
    for (const [name, reqs] of [['본게임', game], ['대난투', battle]]) {
      const bad = [];
      for (const [f, qs] of Object.entries(reqs)) {
        if (!/\.(js|mjs|css|glb|bin|png)$/.test(f)) continue;
        for (const q of qs) if (q !== `v=${r.hash[f]}`) bad.push(`${f}?${q}`);
        if (/\.(js|mjs)$/.test(f) && qs.length > 1) bad.push(`${f} ×${qs.length}`);
      }
      assert.deepEqual(bad, [], `${name}: 지문이 없거나 틀린 요청`);
    }
    assert.ok(game['assets/chars/hero.glb'], '주인공 모델을 받아야 해요');
    assert.ok(game['assets/anims/motions.bin'], '동작 파일을 받아야 해요');
    assert.ok(battle['js/battle/game.js'] && battle['js/models.js'], '대난투 모듈을 받아야 해요');
  });
});

test('파일 하나를 고치면 그 파일의 지문만 바뀐다', async () => {
  const { build } = await tool();
  const root = tmp('mini');
  try {
    fs.mkdirSync(path.join(root, 'js')); fs.mkdirSync(path.join(root, 'assets'));
    fs.writeFileSync(path.join(root, 'index.html'), '<!doctype html>\n<html>\n<head>\n  <script src="lock.js"></script>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <a href="other.html">x</a>\n  <script type="module" src="js/a.js"></script>\n</body>\n</html>\n');
    for (const [f, c] of [['lock.js', '1'], ['style.css', 'a{}'], ['js/a.js', "import './b.js';"], ['js/b.js', 'export const b = 1;'], ['assets/x.bin', 'xx']]) fs.writeFileSync(path.join(root, f), c);
    const a = build(path.join(root, '_site'), root).hash;
    fs.writeFileSync(path.join(root, 'js/b.js'), 'export const b = 2;');
    const b = build(path.join(root, '_site'), root).hash;
    assert.deepEqual(Object.keys(a).filter((k) => a[k] !== b[k]), ['js/b.js']);
    const html = fs.readFileSync(path.join(root, '_site/index.html'), 'utf8');
    assert.ok(html.includes(`src="lock.js?v=${b['lock.js']}"`) && html.includes(`href="style.css?v=${b['style.css']}"`) && html.includes(`src="js/a.js?v=${b['js/a.js']}"`));
    assert.ok(html.includes('href="other.html"'), '페이지 사이 링크에는 지문을 붙이지 않아요');
    assert.ok(html.includes(`"./js/b.js":"./js/b.js?v=${b['js/b.js']}"`) && html.includes(`"assets/x.bin":"${b['assets/x.bin']}"`));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
