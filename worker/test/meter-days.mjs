// 날짜가 바뀌면 횟수와 하루 돈이 다시 채워지고, 전체 예산은 그대로 남는지 확인한다.
// 서버를 켜지 않고 Meter(횟수·돈 세는 곳)만 Node의 SQLite 위에서 돌린다: node worker/test/meter-days.mjs
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const src = readFileSync(join(here, '../src/index.js'), 'utf8').replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
const tmp = join(mkdtempSync(join(tmpdir(), 'fv-meter-')), 'index.mjs');
writeFileSync(tmp, src);
const { Meter } = await import(pathToFileURL(tmp).href);

const db = new DatabaseSync(':memory:');
const sql = { exec(q, ...p) { const st = db.prepare(q); if (/^\s*select/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } st.run(...p); return { toArray: () => [] }; } };
const newMeter = () => new Meter({ storage: { sql } }, {});
let m = newMeter();

let fail = 0;
const ok = (name, cond, note = '') => { console.log(`${cond ? '✓' : '✗'} ${name} ${note}`); if (!cond) fail++; };
const L = { device: 3, user: 5, ip: 100, design: 2, daily: 0.05, total: 0.2 };
const use = (day, who = 'd:aaa', kind = 'npc') => m.begin({ day, who, ipk: 'i:1', kind, limit: L.device, L });
const D1 = '2026-12-23'; const D2 = '2026-12-24'; const D3 = '2026-12-25';

ok('첫날 3번 통과', [1, 2, 3].every(() => use(D1).ok));
let r = use(D1); ok('첫날 4번째는 내 횟수 끝(limit)', !r.ok && r.why === 'limit', JSON.stringify(r));
r = use(D2); ok('다음 날 0시가 지나면 다시 통과', r.ok && r.left === 2, JSON.stringify(r));
ok('옛 날짜 횟수 기록은 지워짐', db.prepare('SELECT COUNT(*) n FROM c WHERE day < ?').get(D2).n === 0);

m.charge(D2, 0.06);
r = use(D2, 'd:bbb'); ok('하루 돈(0.05)을 넘기면 그날은 모두 멈춤(busy)', !r.ok && r.why === 'busy', JSON.stringify(r));
r = use(D3, 'd:bbb'); ok('그다음 날에는 하루 돈이 다시 0에서 시작', r.ok, JSON.stringify(r));
ok('전체 쓴 돈은 날이 바뀌어도 남음', Math.abs(m.spent('total') - 0.06) < 1e-9, String(m.spent('total')));
ok('옛 하루 돈 기록은 지워짐', db.prepare("SELECT COUNT(*) n FROM spend WHERE k LIKE 'day:%' AND k < ?").get(`day:${D3}`).n === 0);

m.charge(D3, 0.04); m.charge('2026-12-26', 0.04); m.charge('2026-12-27', 0.04); m.charge('2026-12-28', 0.04);
ok('여러 날에 걸쳐 쌓여 전체 예산(0.2)에 닿음', m.spent('total') >= L.total, String(m.spent('total')));
r = use('2026-12-29', 'd:ccc'); ok('전체 예산을 다 쓰면 날이 바뀌어도 멈춤(budget)', !r.ok && r.why === 'budget', JSON.stringify(r));
m = newMeter(); // 서버를 새로 올린 것처럼 (저장된 표는 그대로)
r = use('2026-12-30', 'd:ddd'); ok('서버를 새로 올려도 전체 예산 기록은 남음', !r.ok && r.why === 'budget', JSON.stringify(r));
const s = m.peek({ day: '2026-12-30', who: 'd:ddd', ipk: 'i:1', limit: L.device, L });
ok('상태: 크레딧 0%', s.why === 'budget' && s.pool === 0, JSON.stringify(s));
const L2 = { ...L, total: 1 }; // 크레딧을 더 넣고 TOTAL_USD를 올리면
r = m.begin({ day: '2026-12-30', who: 'd:ddd', ipk: 'i:1', kind: 'npc', limit: L2.device, L: L2 });
ok('TOTAL_USD를 올리면 다시 켜짐', r.ok, JSON.stringify(r));

// 잡아 두기와 정산
m.sql.exec('DELETE FROM spend'); m.sql.exec('DELETE FROM c');
const D9 = '2027-01-05'; const L3 = { ...L, daily: 0.05, total: 1 };
const hold = (who) => m.begin({ day: D9, who, ipk: 'i:9', kind: 'npc', limit: 3, L: L3, hold: 0.02 });
ok('잡아 둔 값이 하루 돈에 닿으면 다음 사람은 기다림 (0.02 × 3 ≥ 0.05)', hold('d:h1').ok && hold('d:h2').ok && hold('d:h3').ok && hold('d:h4').why === 'busy');
m.settle({ day: D9, who: 'd:h1', kind: 'npc', hold: 0.02, usd: 0.001 }); m.settle({ day: D9, who: 'd:h2', kind: 'npc', hold: 0.02, usd: 0.001 }); m.settle({ day: D9, who: 'd:h3', kind: 'npc', hold: 0.02, usd: 0, back: true });
ok('정산하면 진짜 쓴 값만 남음 (0.002)', Math.abs(m.spent('total') - 0.002) < 1e-9 && Math.abs(m.spent(`day:${D9}`) - 0.002) < 1e-9, String(m.spent('total')));
ok('실패해서 돌려받은 사람은 횟수가 그대로 (3번 남음)', m.peek({ day: D9, who: 'd:h3', ipk: 'i:x', limit: 3, L: L3 }).left === 3);
ok('성공한 사람은 2번 남음', m.peek({ day: D9, who: 'd:h1', ipk: 'i:x', limit: 3, L: L3 }).left === 2);

// 키·크레딧 문제로 꺼 두기 (10분)
const realNow = Date.now; let shift = 0; Date.now = () => realNow() + shift;
m.trip('off');
r = hold('d:t1'); ok('키 문제로 거절당하면 바로 꺼짐(off)', !r.ok && r.why === 'off', JSON.stringify(r));
shift = 9 * 60e3; ok('9분 뒤에도 꺼져 있음', hold('d:t1').why === 'off');
shift = 11 * 60e3; r = hold('d:t1'); ok('10분이 지나면 한 번 다시 물어봄', r.ok, JSON.stringify(r));
m.trip('budget'); ok('크레딧 문제면 budget으로 꺼짐', hold('d:t2').why === 'budget');
m.settle({ day: D9, who: 'd:t1', kind: 'npc', hold: 0.02, usd: 0.001, good: true });
ok('답이 잘 오면 꺼 둔 표시가 지워짐', hold('d:t2').ok);
Date.now = realNow;

console.log(fail ? `\n실패 ${fail}개` : '\n모두 통과');
process.exit(fail ? 1 : 0);
