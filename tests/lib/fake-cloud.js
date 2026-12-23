// 가짜 Back4App(Parse REST) 서버. 테스트 안에서만 쓰는 닉네임 로그인·저장 서버다.
// openPage({ onExternal: cloud.handle }) 로 붙이면 parseapi.back4app.com으로 가는 요청을 대신 답한다.
function fakeCloud() {
  const users = new Map(); // objectId → { objectId, username, password, sessionToken, fvSave, ACL }
  const calls = [];
  let n = 0;
  const pub = (u) => { const { password, ...rest } = u; return rest; };
  const bySession = (req) => [...users.values()].find((u) => u.sessionToken === req.headers()['x-parse-session-token']);
  const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });

  async function handle(route, url) {
    if (url.hostname !== 'parseapi.back4app.com') return false;
    const req = route.request(); const m = req.method(); const p = url.pathname;
    if (m === 'OPTIONS') { await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } }); return true; }
    const body = req.postData() ? JSON.parse(req.postData()) : {};
    calls.push({ m, p, body });
    if (state.down) { await route.abort(); return true; }
    if (m === 'POST' && p === '/users') {
      if ([...users.values()].some((u) => u.username === body.username)) { await json(route, 400, { code: 202, error: 'taken' }); return true; }
      const u = { objectId: `u${++n}`, username: body.username, password: body.password, sessionToken: `r:tok${n}` };
      users.set(u.objectId, u);
      await json(route, 201, { objectId: u.objectId, sessionToken: u.sessionToken, createdAt: new Date().toISOString() });
    } else if (m === 'POST' && p === '/login') {
      const u = [...users.values()].find((x) => x.username === body.username && x.password === body.password);
      if (!u) await json(route, 404, { code: 101, error: 'Invalid username/password.' }); else await json(route, 200, pub(u));
    } else if (m === 'GET' && p === '/users/me') {
      const u = bySession(req);
      if (!u) await json(route, 400, { code: 209, error: 'Invalid session token' }); else await json(route, 200, pub(u));
    } else if (m === 'PUT' && p.startsWith('/users/')) {
      const u = bySession(req);
      if (!u || u.objectId !== p.split('/')[2]) await json(route, 400, { code: 206, error: 'insufficient auth' });
      else { Object.assign(u, body); await json(route, 200, { updatedAt: new Date().toISOString() }); }
    } else if (m === 'POST' && p === '/logout') await json(route, 200, {});
    else await json(route, 404, { code: 1, error: 'no such route in fake cloud' });
    return true;
  }
  const state = { users, calls, handle, down: false, user: (name) => [...users.values()].find((u) => u.username === name) };
  return state;
}
module.exports = { fakeCloud };
