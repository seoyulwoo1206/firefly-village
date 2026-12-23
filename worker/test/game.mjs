// 진짜 게임 화면을 띄워, 중계 서버가 막히거나 고장 났을 때 조용히 체험 모드로 돌아가는지 본다. 진짜 키도 돈도 쓰지 않는다.
//   node worker/test/game.mjs          (7분쯤. playwright와 wrangler가 필요해요. run.mjs의 설명 참고)
//   node worker/test/game.mjs 가 사    (그 상황만)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { startFake } from './fake-claude.mjs';
import { startWorker, W } from './run.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(fileURLToPath(new URL('.', import.meta.url)), '../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0;
const ok = (name, cond, note = '') => { console.log(`  ${cond ? '✓' : '✗'} ${name}${note ? `  (${note})` : ''}`); if (!cond) fail++; };
const title = (t) => console.log(`\n■ ${t}`);
const FAKE_LINE = '가짜 서버';

const web = spawn('python3', ['-m', 'http.server', '8000', '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const fake = await startFake(9911);
const { state } = fake;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// 새 손님 한 명 (저장 기록 없음 = 새 기기)
async function visit(url = `http://localhost:8000/?shared=${encodeURIComponent(W)}`) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const posts = []; const errs = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/v1/messages')) posts.push(r.url()); });
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.addInitScript(() => { window.__toasts = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList?.contains('toast')) window.__toasts.push(n.textContent); }))).observe(document, { childList: true, subtree: true }); });
  await page.goto(url);
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__game.save.story && Array.isArray(window.__game.save.story.steps), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const look = () => page.evaluate(() => ({ badge: document.getElementById('modeBadge').textContent, label: document.getElementById('modeBadge').dataset.label, note: document.getElementById('keyStatus').textContent, story: window.__game.save.story?.by ?? '', toasts: window.__toasts.slice() }));
  const talk = async (wait = 30000) => {
    await page.evaluate(() => {
      const g = window.__game; g.closeDialog?.(); g.setHour(12);
      const n = g.residents.list.find((r) => r.state !== 'inside');
      g.teleport('city', n.x + 0.9, n.z, 0); g.sim(0.3); g.interact();
    });
    const t0 = Date.now();
    await page.waitForFunction(() => { const l = document.getElementById('dLine'); return l && !l.classList.contains('thinking') && l.textContent && !l.textContent.startsWith('💭'); }, null, { timeout: wait + 15000 });
    await page.waitForTimeout(1800);
    const line = await page.evaluate(() => document.getElementById('dLine').textContent);
    await page.evaluate(() => window.__game.closeDialog?.());
    return { line, sec: (Date.now() - t0) / 1000 };
  };
  const design = async () => {
    await page.evaluate(() => { document.getElementById('designInput').value = '파란 지붕 오두막'; document.getElementById('designForm').requestSubmit(); });
    await page.waitForFunction(() => /설계 완료|⚠️/.test(document.getElementById('designStatus').textContent), null, { timeout: 100000 });
    const text = await page.evaluate(() => document.getElementById('designStatus').textContent);
    await page.evaluate(() => window.__game.closePreview?.());
    return text;
  };
  return { page, posts, errs, look, talk, design, close: () => ctx.close() };
}
const isMock = (line) => line.length > 1 && !line.includes(FAKE_LINE) && !line.startsWith('⚠️');
const isClaude = (line) => line.trim().length >= 2 && '안녕! 나는 진짜 Claude(가짜 서버)야.'.startsWith(line.trim());

const only = process.argv.slice(2);
const run = (k) => !only.length || only.includes(k);
let w; let v; let s; let t; let d; let n; let calls;
try {
  if (run('가')) {
  title('가. 켜져 있을 때, 그리고 Claude 쪽에 잠깐 문제가 생겼을 때');
  w = await startWorker();
  v = await visit();
  s = await v.look();
  ok('배지가 ✨ 모두의 Claude, 오늘의 이야기도 Claude가 씀', s.badge === '✨' && s.label === '모두의 Claude' && s.story === 'claude', `${s.badge} ${s.label} · 이야기 ${s.story}`);
  t = await v.talk(); ok('주민 대사가 Claude에서 옴', isClaude(t.line), t.line);
  for (const [mode, name] of [['500', 'Claude 서버 오류'], ['529', 'Claude 과부하'], ['429', 'Claude 속도 제한'], ['drop', '연결 끊김'], ['garbage', '깨진 답'], ['max_tokens', '답이 중간에 끊김'], ['refusal', 'Claude가 거절']]) {
    state.mode = mode; t = await v.talk(); s = await v.look();
    ok(`${name} → 그 대화만 체험 모드 대사, 배지는 ✨ 그대로`, isMock(t.line) && s.badge === '✨', `"${t.line.slice(0, 30)}" ${s.badge}`);
  }
  state.mode = '500';
  d = await v.design(); s = await v.look();
  ok('건물 설계도 체험 모드 설계로 대신 그리고 알려 줌', /설계 완료/.test(d) && !d.includes('공용 설계 집') && s.toasts.some((x) => x.includes('체험 모드 설계')), d);
  state.mode = 'ok';
  t = await v.talk(); ok('문제가 지나가면 다시 Claude 대사', isClaude(t.line), t.line);
  d = await v.design(); ok('건물 설계도 다시 Claude가', d.includes('공용 설계 집'), d);
  state.mode = 'hang';
  t = await v.talk(40000); s = await v.look();
  ok('Claude가 답이 없으면 30초쯤 뒤 체험 모드 대사', isMock(t.line) && t.sec > 25 && t.sec < 45 && s.badge === '✨', `${t.sec.toFixed(0)}초, "${t.line.slice(0, 30)}"`);
  fake.release(); state.mode = 'ok';
  ok('화면 오류 없음', v.errs.length === 0, v.errs.slice(0, 3).join(' | '));
  await v.close(); await w.stop(); w = null;
  }

  if (run('나')) {
  title('나. 놀던 중에 중계 서버가 죽었을 때');
  w = await startWorker();
  v = await visit();
  await w.stop(); w = null;
  t = await v.talk(); s = await v.look();
  ok('체험 모드 대사로 이어짐, 화면 오류 없음', isMock(t.line) && v.errs.length === 0, `"${t.line.slice(0, 30)}"`);
  await v.close();
  v = await visit(); s = await v.look();
  ok('서버가 죽어 있을 때 들어온 사람은 처음부터 🧪 체험 모드 (이야기는 이야기책)', s.badge === '🧪' && s.story === 'book' && v.posts.length === 0, `${s.badge} · 이야기 ${s.story}`);
  t = await v.talk(); ok('대화도 체험 모드', isMock(t.line) && v.posts.length === 0);
  await v.close();
  }

  if (run('다')) {
  title('다. 키가 틀렸을 때 (오빠가 키를 잘못 넣었거나 지웠을 때)');
  w = await startWorker();
  v = await visit();
  state.mode = '401';
  t = await v.talk(); s = await v.look();
  ok('체험 모드 대사 + 알림 + 배지 🧪', isMock(t.line) && s.badge === '🧪' && s.toasts.some((x) => x.includes('체험 모드')), `${s.badge} · ${s.toasts.at(-1)}`);
  n = v.posts.length; t = await v.talk();
  ok('그 뒤로는 서버에 묻지 않고 체험 모드', isMock(t.line) && v.posts.length === n);
  await v.close();
  calls = fake.calls();
  v = await visit(); s = await v.look();
  ok('새로 들어온 사람은 처음부터 🧪 (알림 없이 조용히, Claude 호출 0번)', s.badge === '🧪' && s.toasts.every((x) => !x.includes('Claude')) && fake.calls() === calls, `${s.badge} · ${s.note}`);
  await v.close(); state.mode = 'ok'; await w.stop(); w = null;
  }

  if (run('라')) {
  title('라. 진짜 크레딧이 바닥났을 때 (Claude가 "크레딧 없음"으로 거절)');
  w = await startWorker();
  v = await visit();
  state.mode = 'billing402';
  t = await v.talk(); s = await v.look();
  ok('체험 모드 대사 + "크레딧이 다 떨어졌어요" 알림 + 배지 🧪', isMock(t.line) && s.badge === '🧪' && s.toasts.some((x) => x.includes('크레딧이 다 떨어졌어요')), `${s.badge} · ${s.toasts.at(-1)}`);
  await v.close();
  v = await visit(); s = await v.look();
  ok('새로 들어온 사람은 처음부터 🧪, 설정에 까닭이 보임', s.badge === '🧪' && s.note.includes('크레딧'), s.note);
  await v.close(); state.mode = 'ok'; await w.stop(); w = null;
  }

  if (run('마')) {
  title('마. 하루에 쓰는 돈을 다 썼을 때 (시험용 숫자: 하루 0.0001달러)');
  w = await startWorker({ DAILY_USD: 0.0001 });
  v = await visit(); // 들어올 때 오늘의 이야기 한 번으로 하루 돈을 넘긴다
  await sleep(500);
  t = await v.talk(); s = await v.look();
  ok('체험 모드 대사 + "분량이 다 나갔어요" 알림 + 배지 🧪', isMock(t.line) && s.badge === '🧪' && s.toasts.some((x) => x.includes('분량이 다 나갔어요')), `${s.badge} · ${s.toasts.at(-1)}`);
  await v.close();
  calls = fake.calls(); v = await visit(); s = await v.look();
  ok('새로 들어온 사람은 처음부터 🧪, 설정에 "내일 다시 채워져요"', s.badge === '🧪' && s.note.includes('내일 다시') && fake.calls() === calls, s.note);
  await v.close(); await w.stop(); w = null;
  }

  if (run('바')) {
  title('바. 전체 예산을 다 썼을 때 (시험용 숫자: 전체 0.0001달러)');
  w = await startWorker({ TOTAL_USD: 0.0001 });
  v = await visit(); await sleep(500);
  t = await v.talk(); s = await v.look();
  ok('체험 모드 대사 + "크레딧이 다 떨어졌어요" 알림 + 배지 🧪', isMock(t.line) && s.badge === '🧪' && s.toasts.some((x) => x.includes('크레딧이 다 떨어졌어요')), `${s.badge} · ${s.toasts.at(-1)}`);
  await v.close();
  calls = fake.calls(); v = await visit(); s = await v.look();
  ok('새로 들어온 사람은 처음부터 🧪, Claude 호출 0번', s.badge === '🧪' && s.note.includes('크레딧') && fake.calls() === calls, s.note);
  await v.close(); await w.stop(); w = null;
  }

  if (run('사')) {
  title('사. 내 하루 횟수를 다 썼을 때, 그리고 다음 날 (시험용 숫자: 기기 2번)');
  w = await startWorker({ PER_DEVICE_DAY: 2 });
  v = await visit(); // 오늘의 이야기 1번
  t = await v.talk(); ok('2번째(대화)까지는 Claude', isClaude(t.line), t.line);
  t = await v.talk(); s = await v.look();
  ok('3번째는 체험 모드 대사 + "횟수를 다 썼어요" 알림 + 배지 🧪', isMock(t.line) && s.badge === '🧪' && s.toasts.some((x) => x.includes('횟수를 다 썼어요')), `${s.badge} · ${s.toasts.at(-1)}`);
  await w.stop(); w = await startWorker({ PER_DEVICE_DAY: 2 }); // 자정이 지나 횟수가 다시 채워진 것처럼
  await v.page.evaluate(() => { const now = Date.now; Date.now = () => now() + 11 * 60e3; document.dispatchEvent(new Event('visibilitychange')); });
  await v.page.waitForTimeout(1500);
  s = await v.look(); ok('다음 날 화면으로 돌아오면 다시 ✨', s.badge === '✨', `${s.badge} · ${s.note}`);
  t = await v.talk(); ok('다시 Claude 대사', isClaude(t.line), t.line);
  ok('화면 오류 없음', v.errs.length === 0, v.errs.slice(0, 3).join(' | '));
  await v.close(); await w.stop(); w = null;
  }

  if (run('아')) {
  title('아. 서버에 키를 아직 안 넣었을 때');
  w = await startWorker({}, { key: false });
  calls = fake.calls(); v = await visit(); s = await v.look();
  t = await v.talk();
  ok('처음부터 🧪 체험 모드, Claude 호출 0번', s.badge === '🧪' && isMock(t.line) && fake.calls() === calls && v.posts.length === 0, `${s.badge} · ${s.note}`);
  await v.close(); await w.stop(); w = null;
  }
} finally {
  await w?.stop().catch(() => {});
  await browser.close(); fake.close(); web.kill();
}
console.log(fail ? `\n실패 ${fail}개` : '\n모두 통과');
process.exit(fail ? 1 : 0);
