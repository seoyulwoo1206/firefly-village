#!/usr/bin/env node
// 배포용 폴더 만들기 + 파일 주소 뒤 ?v= 지문을 자동으로 붙이기.
//
// 예전에는 파일을 고칠 때마다 index.html과 import 줄의 ?v=5.28 같은 숫자를 손으로 올렸다.
// 이제 저장소의 코드에는 ?v=를 적지 않는다. 배포할 때(GitHub Actions) 이 스크립트가
//   1) 올릴 파일만 _site/ 로 복사하고
//   2) 파일 내용으로 지문(해시)을 만들어
//   3) index.html·battle.html에 "이 파일은 이 지문 붙은 주소로 받아라"는 표(import map)를 넣는다.
// 파일 내용이 바뀐 것만 지문이 바뀌므로, 안 바뀐 파일은 브라우저에 남은 것을 그대로 쓴다.
//
//   node tools/build.mjs build [폴더=_site]   배포용 폴더 만들기
//   node tools/build.mjs check                코드에 손으로 적은 ?v= 가 남아 있으면 알려 주고 실패
//   node tools/build.mjs strip                코드에 남은 ?v= 를 지우기 (옛 브랜치를 합친 뒤 한 번)
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 사이트에 올리지 않는 것 (테스트·도구·서버 코드·설정)
const SKIP = new Set(['.git', '.github', '.gitignore', 'node_modules', '_site', 'out', 'tests', 'tools', 'worker', 'package.json', 'package-lock.json']);
const CODE = /\.(js|mjs)$/;
const posix = (p) => p.split(path.sep).join('/');

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (dir === base && SKIP.has(e.name)) continue;
    if (e.name === '.DS_Store') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, base, out); else if (e.isFile()) out.push(posix(path.relative(base, full)));
  }
  return out.sort();
}
const hashOf = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);

// ---- 코드 안의 ?v= 찾기·지우기 ----
// import ... from './x.js?v=1' · import('./x.js?v=1') · asset('hero.glb?v=1') · file: 'slime.glb?v=1'
const JS_VER = /((?:\.\.?\/)?[\w./-]+\.(?:js|mjs|glb|bin|png|jpg|css))\?v=[\w.]+(?=['"`])/g;
// <script src="lock.js?v=2"> · <link href="style.css?v=5.28">
const HTML_VER = /((?:src|href)="[^"#?:]+\.(?:js|mjs|css))\?v=[\w.]+(?=")/g;
function findVersions(root = ROOT) {
  const hits = [];
  for (const rel of walk(root)) {
    const re = CODE.test(rel) && !rel.startsWith('vendor/') ? JS_VER : rel.endsWith('.html') ? HTML_VER : null;
    if (!re) continue;
    const lines = fs.readFileSync(path.join(root, rel), 'utf8').split('\n');
    lines.forEach((line, i) => { for (const m of line.matchAll(re)) hits.push({ file: rel, line: i + 1, text: m[0] }); });
  }
  return hits;
}
function strip(root = ROOT) {
  let n = 0;
  for (const rel of walk(root)) {
    const re = CODE.test(rel) && !rel.startsWith('vendor/') ? JS_VER : rel.endsWith('.html') ? HTML_VER : null;
    if (!re) continue;
    const file = path.join(root, rel);
    const src = fs.readFileSync(file, 'utf8');
    const next = src.replace(re, (all, keep) => { n++; return keep; });
    if (next !== src) fs.writeFileSync(file, next);
  }
  return n;
}

// ---- 배포용 폴더 만들기 ----
function build(out = path.join(ROOT, '_site'), root = ROOT) {
  out = path.resolve(out);
  if (out === root || !path.relative(root, out) || root.startsWith(out + path.sep)) throw new Error(`배포 폴더가 이상해요: ${out}`);
  fs.rmSync(out, { recursive: true, force: true });
  const files = walk(root).filter((rel) => !path.resolve(root, rel).startsWith(out + path.sep));
  const hash = {};
  for (const rel of files) {
    const buf = fs.readFileSync(path.join(root, rel));
    hash[rel] = hashOf(buf);
    fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
    fs.writeFileSync(path.join(out, rel), buf);
  }
  // 모듈(js/, vendor/)은 import map으로, 모델·동작 같은 자료(assets/)는 js/ver.js가 읽는 표로 지문을 붙인다
  const imports = {}; const assets = {};
  for (const rel of files) {
    if (CODE.test(rel) && (rel.startsWith('js/') || rel.startsWith('vendor/'))) imports[`./${rel}`] = `./${rel}?v=${hash[rel]}`;
    else if (rel.startsWith('assets/')) assets[rel] = hash[rel];
  }
  const head = [
    '<!-- 아래 두 줄은 배포할 때 tools/build.mjs가 넣는다 (파일마다 내용 지문을 붙여, 고친 파일만 새로 받게 한다) -->',
    `<script>window.FV_VER=${JSON.stringify(assets)}</script>`,
    `<script type="importmap">${JSON.stringify({ imports })}</script>`,
  ].map((l) => `  ${l}\n`).join('');
  const pages = files.filter((rel) => rel.endsWith('.html'));
  for (const rel of pages) {
    let html = fs.readFileSync(path.join(root, rel), 'utf8');
    const dir = path.posix.dirname(rel);
    // 이 페이지가 직접 부르는 js·css (lock.js, style.css, js/main.js ...)
    html = html.replace(/((?:src|href)=")([^"#?:]+\.(?:js|mjs|css))(?:\?[^"]*)?(")/g, (all, a, url, z) => {
      const target = path.posix.normalize(path.posix.join(dir, url));
      return hash[target] ? `${a}${url}?v=${hash[target]}${z}` : all;
    });
    if (html.includes('type="module"')) {
      const at = html.search(/^[ \t]*<link rel="stylesheet"|^[ \t]*<\/head>/m);
      if (at < 0) throw new Error(`${rel}: <head>에서 넣을 자리를 못 찾았어요`);
      html = html.slice(0, at) + head + html.slice(at);
    }
    fs.writeFileSync(path.join(out, rel), html);
  }
  return { out, files: files.length, modules: Object.keys(imports).length, assets: Object.keys(assets).length, pages, hash };
}

export { build, strip, findVersions, walk, hashOf, ROOT };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd = 'build', arg] = process.argv.slice(2);
  if (cmd === 'build') {
    const r = build(arg ? path.resolve(arg) : undefined);
    console.log(`${path.relative(process.cwd(), r.out) || r.out}/ 에 파일 ${r.files}개 (모듈 ${r.modules}개, 자료 ${r.assets}개에 지문을 붙임, 페이지 ${r.pages.join(' ')})`);
  } else if (cmd === 'check') {
    const hits = findVersions();
    for (const h of hits) console.log(`${h.file}:${h.line}  ${h.text}`);
    if (hits.length) { console.log(`\n손으로 적은 ?v= 가 ${hits.length}곳 남아 있어요. "node tools/build.mjs strip" 으로 지워 주세요 (지문은 배포할 때 자동으로 붙어요).`); process.exit(1); }
    console.log('손으로 적은 ?v= 가 없어요.');
  } else if (cmd === 'strip') {
    console.log(`?v= ${strip()}곳을 지웠어요.`);
  } else { console.log('쓰는 법: node tools/build.mjs build [폴더] | check | strip'); process.exit(2); }
}
