// 테스트용 정적 서버. 저장소 폴더를 그대로 내준다 (python 없이 node만으로).
//   node tests/lib/server.js [포트=8765] [폴더=저장소]
// /game/... 로 불러도 같은 파일을 준다 (tests/manual의 옛 스크립트가 쓰는 주소).
const http = require('http');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..', '..');
// FV_ROOT=_site npm test 처럼 주면 그 폴더(배포용으로 만든 것)를 대신 내준다
const DEFAULT_ROOT = process.env.FV_ROOT ? path.resolve(process.env.FV_ROOT) : REPO;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.wasm': 'application/wasm',
};

function serve({ root = DEFAULT_ROOT, port = 0, extra = [] } = {}) {
  root = path.resolve(root);
  const roots = [root, ...extra];
  const log = []; // 받은 요청 주소 (테스트가 같은 파일을 두 번 받는지 볼 때 쓴다)
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    log.push(url.pathname + url.search);
    let rel = decodeURIComponent(url.pathname).replace(/^\/game(\/|$)/, '/');
    if (rel.endsWith('/')) rel += 'index.html';
    for (const base of roots) {
      const file = path.join(base, rel);
      if (!file.startsWith(base + path.sep)) continue;
      let st; try { st = fs.statSync(file); } catch { continue; }
      if (!st.isFile()) continue;
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(file).pipe(res);
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found');
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({
      server, log, port: server.address().port, url: `http://127.0.0.1:${server.address().port}`,
      close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }),
    }));
  });
}

module.exports = { serve, REPO, DEFAULT_ROOT };

if (require.main === module) {
  const port = Number(process.argv[2] || 8765);
  const root = path.resolve(process.argv[3] || DEFAULT_ROOT);
  serve({ root, port }).then((s) => console.log(`${root} → ${s.url}/  (Ctrl+C로 끄기)`));
}
