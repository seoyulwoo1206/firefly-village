#!/usr/bin/env node
// 주민 대화 평가 도구. 질문 30개(길·던전·섬·행사·엉뚱한 말)를 주민에게 던져서 사실·말투·비용을 재고, 수정 전후를 견준다.
//
//   node tools/talk-eval/cli.mjs                         키 없이: 체험 모드 답 채점 + Claude에게 보내는 글 재기 (돈 안 듦)
//   node tools/talk-eval/cli.mjs --before <수정 전 폴더>   수정 전 코드도 똑같이 돌려서 견주기 (없으면 baseline.json과 견줌)
//   node tools/talk-eval/cli.mjs --before <폴더> --save-baseline   수정 전 결과를 baseline.json으로 저장
//   node tools/talk-eval/cli.mjs --live --model claude-haiku-5-5   진짜 Claude 답까지 채점 (ANTHROPIC_API_KEY 필요, 돈이 듦)
//   --out <폴더>   report.md와 result.json을 쓸 곳 (기본: tools/talk-eval/out)
//
// 수정 전 폴더는 이렇게 만든다:  git worktree add /tmp/fv-before <커밋>
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { QUESTIONS, CATS, PRICE, GUESS, loadTree, runSet, summarize, guessCost, askClaude, guidePart } from './core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const args = process.argv.slice(2);
const opt = (name, fallback = null) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true; };
const model = opt('model', 'claude-haiku-5-5');
const outDir = resolve(opt('out', resolve(here, 'out')));
const beforeDir = opt('before');
const live = Boolean(opt('live'));
const BASELINE = resolve(here, 'baseline.json');
if (!PRICE[model]) { console.error(`모르는 모델이에요: ${model}\n쓸 수 있는 모델: ${Object.keys(PRICE).join(', ')}`); process.exit(1); }

const url = (dir) => pathToFileURL(resolve(dir)).href;
const after = await loadTree(url(root));
const before = beforeDir && beforeDir !== true ? await loadTree(url(beforeDir)) : null;
let saved = null;
if (!before) { try { saved = JSON.parse(await readFile(BASELINE, 'utf8')); } catch { /* 견줄 것이 없으면 지금 것만 잰다 */ } }

const sets = {};
const run = async (label, tree, savedSet) => {
  const mock = await runSet({ tree, mode: 'mock', saved: savedSet });
  const prompt = await runSet({ tree, mode: 'prompt', model, saved: savedSet });
  sets[label] = { mock, prompt };
};
if (before || saved) await run('before', before, saved);
await run('after', after, null);

// 수정 전 결과 저장 (수정 전 코드가 없는 곳, 예를 들어 브라우저에서도 견줄 수 있게)
if (opt('save-baseline')) {
  if (!before) { console.error('--save-baseline은 --before <폴더>와 같이 써요.'); process.exit(1); }
  const systems = []; const requests = {};
  for (const r of sets.before.prompt) { let i = systems.indexOf(r.req.system); if (i < 0) i = systems.push(r.req.system) - 1; requests[r.id] = { system: i, user: r.req.user }; }
  const base = {
    note: '수정 전(v5.28) 코드가 보내던 글과 체험 모드 답. tools/talk-eval/cli.mjs --save-baseline이 만든다.',
    residents: before.residents.map((r) => ({ id: r.id, name: r.name, kind: r.kind, persona: r.persona, lines: r.lines })),
    systems, requests, schema: sets.before.prompt[0].req.schema,
    mock: Object.fromEntries(sets.before.mock.map((r) => [r.id, r.answer])),
  };
  await writeFile(BASELINE, `${JSON.stringify(base)}\n`);
  console.log(`baseline.json 저장 (${Math.round(JSON.stringify(base).length / 1024)}KB)`);
}

// 진짜 Claude
if (live) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) { console.error('--live는 ANTHROPIC_API_KEY 환경 변수가 있어야 해요. (키는 파일이나 채팅에 적지 마세요)'); process.exit(1); }
  const { default: Anthropic } = await import(url(resolve(root, 'vendor/anthropic-sdk.mjs')));
  const n = QUESTIONS.length * (sets.before ? 2 : 1);
  const est = sets.after.prompt.reduce((a, r) => a + guessCost(r.req, model).first, 0) * (sets.before ? 2 : 1);
  console.log(`진짜 Claude(${model})에게 ${n}번 물어요. 어림값 $${est.toFixed(4)}`);
  const ask = ({ model: m, req }) => askClaude(Anthropic, { apiKey, model: m, req });
  const step = (label) => (i, total, row) => process.stdout.write(`\r${label} ${i}/${total} ${row.fact ? '✓' : '✗'} `);
  if (sets.before) sets.before.live = await runSet({ tree: before, mode: 'live', model, saved, live: ask, onStep: step('수정 전') });
  sets.after.live = await runSet({ tree: after, mode: 'live', model, live: ask, onStep: step('수정 후') });
  process.stdout.write('\n');
}

// ---------- 보고서 ----------
const S = Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([m, rows]) => [m, summarize(rows)]))]));
const has = Boolean(sets.before);
const money = (x) => `$${x.toFixed(x < 0.01 ? 5 : 4)}`;
const cell = (label, f) => `| ${label} | ${has ? `${f(S.before)} | ` : ''}${f(S.after)} |`;
const head = (title) => [`| ${title} | ${has ? '수정 전 | ' : ''}수정 후 |`, `|---|${has ? '---|' : ''}---|`];
const L = [];
L.push('# 주민 대화 평가 결과', '', `질문 ${QUESTIONS.length}개 (${CATS.map((c) => `${c} ${QUESTIONS.filter((q) => q.cat === c).length}`).join(' · ')}).`, '');
L.push('## 1. 체험 모드 주민 (키 없이 하는 사람이 듣는 답)', '', ...head('항목'));
L.push(cell('사실이 맞은 답', (s) => `${s.mock.all.fact}/${s.mock.all.n}`));
for (const c of CATS) L.push(cell(`· ${c}`, (s) => `${s.mock.cats[c].fact}/${s.mock.cats[c].n}`));
L.push(cell('말투가 맞은 답 (높임말·반말, 길이)', (s) => `${s.mock.all.tone}/${s.mock.all.n}`));
L.push('', '## 2. Claude에게 보내는 글 (진짜 Claude가 답할 때의 재료와 비용)', '', ...head('항목'));
L.push(cell('답에 필요한 사실이 글에 들어 있는 질문', (s) => `${s.prompt.all.knows}/${s.prompt.all.knowsN}`));
for (const c of CATS.filter((x) => S.after.prompt.cats[x].knowsN)) L.push(cell(`· ${c}`, (s) => `${s.prompt.cats[c].knows}/${s.prompt.cats[c].knowsN}`));
L.push(cell('시스템 프롬프트 길이 (캐시되는 부분)', (s) => `${s.prompt.all.system.toLocaleString()}자`));
L.push(cell('그때그때 보내는 글 길이', (s) => `${s.prompt.all.user.toLocaleString()}자`));
L.push(cell('답 모양 설명(스키마) 길이', (s) => `${s.prompt.all.schema.toLocaleString()}자`));
if (after.guideText) {
  const len = (t) => `${[...t].length.toLocaleString()}자`;
  L.push('', '### [마을 안내] 길이 (레벨에 맞는 곳만 넣은 효과)', '', '| 무엇 | 길이 |', '|---|---|');
  if (has) L.push(`| 수정 전 (손으로 적은 안내) | ${len(guidePart(sets.before.prompt[0].req.system))} |`);
  for (const lv of [1, 5, 10, 15, 20]) L.push(`| 수정 후 Lv ${lv} | ${len(after.guideText(lv))} |`);
  L.push(`| 수정 후, 레벨로 거르지 않고 다 적으면 | ${len(after.guideText(1, true))} |`);
}
L.push('', `### 한 번 말할 때 드는 돈 (어림값: 한글 1자를 ${GUESS.tokensPerChar}토큰, 답을 ${GUESS.outTokens}토큰으로 봄)`, '', `| 모델 | ${has ? '수정 전 첫 마디 | 수정 전 이어지는 마디 | ' : ''}수정 후 첫 마디 | 수정 후 이어지는 마디 |`, `|---|${has ? '---|---|' : ''}---|---|`);
for (const m of Object.keys(PRICE)) {
  const avg = (rows, k) => rows.reduce((a, r) => a + guessCost(r.req, m)[k], 0) / rows.length;
  L.push(`| ${PRICE[m].name} | ${has ? `${money(avg(sets.before.prompt, 'first'))} | ${money(avg(sets.before.prompt, 'next'))} | ` : ''}${money(avg(sets.after.prompt, 'first'))} | ${money(avg(sets.after.prompt, 'next'))} |`);
}
L.push('', '첫 마디는 시스템 프롬프트를 캐시에 쓰는 값(1.25배), 이어지는 마디는 5분 안에 다시 말해서 캐시에서 읽는 값이에요. 진짜 토큰 수는 `--live`로 재요.');
if (sets.after.live) {
  L.push('', `## 3. 진짜 Claude의 답 (${PRICE[model].name})`, '', ...head('항목'));
  L.push(cell('사실이 맞은 답', (s) => `${s.live.all.fact}/${s.live.all.n}`));
  for (const c of CATS) L.push(cell(`· ${c}`, (s) => `${s.live.cats[c].fact}/${s.live.cats[c].n}`));
  L.push(cell('말투가 맞은 답', (s) => `${s.live.all.tone}/${s.live.all.n}`));
  L.push(cell('입버릇이 들어간 답', (s) => `${s.live.all.habit}/${s.live.all.habitN}`));
  L.push(cell('한 번에 든 돈 (진짜 사용량)', (s) => money(s.live.all.cost)));
  L.push(cell(`${QUESTIONS.length}번에 든 돈`, (s) => money(s.live.all.costAll)));
}
const table = (title, key, kind) => {
  L.push('', `## ${title}`, '', `| 질문 | 주민 (Lv) | ${has ? '수정 전 | ' : ''}수정 후 |`, `|---|---|${has ? '---|' : ''}---|`);
  const show = (r) => (kind === 'knows' ? (r.knows === null ? '–' : r.knows ? '✓ 있음' : '✗ 없음') : `${r.fact ? '✓' : '✗'}${r.tone ? '' : ' (말투 ✗)'} ${r.answer.line.replace(/\|/g, '/')}${r.answer.guide_to ? ` → 📍${r.answer.guide_to}` : ''}${r.why.length || r.toneWhy.length ? ` _(${[...r.why, ...r.toneWhy].join(', ')})_` : ''}`);
  sets.after[key].forEach((r, i) => L.push(`| ${r.text} | ${r.who} (${r.level}) | ${has ? `${show(sets.before[key][i])} | ` : ''}${show(r)} |`));
};
table('체험 모드 답 하나하나', 'mock', 'answer');
table('보내는 글에 사실이 있는지 하나하나', 'prompt', 'knows');
if (sets.after.live) table('진짜 Claude 답 하나하나', 'live', 'answer');

await mkdir(outDir, { recursive: true });
const strip = (rows) => rows.map(({ req, ...r }) => r);
await writeFile(resolve(outDir, 'report.md'), `${L.join('\n')}\n`);
await writeFile(resolve(outDir, 'result.json'), JSON.stringify(Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([m, rows]) => [m, strip(rows)]))])), null, 1));
console.log(L.slice(0, L.findIndex((l) => l.startsWith('## 체험 모드 답 하나하나'))).join('\n'));
console.log(`\n자세한 결과: ${resolve(outDir, 'report.md')}`);
