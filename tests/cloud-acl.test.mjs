// 가입한 계정이 "나만 보기"가 되는지, 실패하면 다시 하는지 확인한다 (js/cloud.js).
// 서버는 Parse(Back4App)가 하는 대로 흉내 낸 가짜를 쓴다. 돌리기: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

// ----- 가짜 Parse 서버: 권한표를 안 보내면 예전 서버처럼 "누구나 읽기"로 만든다 -----
const users = new Map(); const sessions = new Map(); const log = [];
let seq = 0; let failAcl = 0; let failKind = 'net';
const reply = (status, data) => new Response(JSON.stringify(data), { status });
globalThis.fetch = async (url, init = {}) => {
  const path = String(url).replace('https://parseapi.back4app.com', '');
  const body = init.body ? JSON.parse(init.body) : null;
  const who = sessions.get(init.headers['X-Parse-Session-Token']);
  log.push(`${init.method} ${path}${body ? ` {${Object.keys(body).join(',')}}` : ''}`);
  if (init.method === 'PUT' && body && 'ACL' in body && failAcl > 0) {
    failAcl--;
    if (failKind === 'net') throw new TypeError('fetch failed');
    return reply(400, { code: 119, error: 'Permission denied' });
  }
  if (init.method === 'POST' && path === '/users') {
    const id = `u${++seq}`; const token = `r:${id}`;
    const acl = body.ACL ?? { '*': { read: true } };
    users.set(id, { objectId: id, username: body.username, password: body.password, ACL: { ...acl, [id]: { read: true, write: true } } });
    sessions.set(token, id);
    return reply(201, { objectId: id, createdAt: 'now', sessionToken: token });
  }
  if (init.method === 'POST' && path === '/login') {
    const u = [...users.values()].find((x) => x.username === body.username && x.password === body.password);
    if (!u) return reply(404, { code: 101 });
    const token = `r:${u.objectId}:${++seq}`; sessions.set(token, u.objectId);
    const { password, ...pub } = u;
    return reply(200, { ...pub, sessionToken: token });
  }
  if (init.method === 'POST' && path === '/logout') { sessions.delete(init.headers['X-Parse-Session-Token']); return reply(200, {}); }
  if (!who) return reply(400, { code: 209 });
  if (init.method === 'GET' && path === '/users/me') { const { password, ...pub } = users.get(who); return reply(200, pub); }
  if (init.method === 'PUT' && path === `/users/${who}`) { Object.assign(users.get(who), body); return reply(200, { updatedAt: 'now' }); }
  return reply(400, { code: 206 });
};
const { cloud } = await import('../js/cloud.js');
const mine = (id) => ({ [id]: { read: true, write: true } });
const tick = () => new Promise((r) => setImmediate(r));
const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
const quiet = (t) => t.mock.method(console, 'warn', () => {});

test('가입하면 처음부터 나만 보기로 만들어진다', async () => {
  await cloud.signUp('민준', 'password1'); await settle();
  const id = cloud.user.id;
  assert.equal(log[0], 'POST /users {username,password,ACL}');
  assert.deepEqual(users.get(id).ACL, mine(id));
  assert.equal(mem.has('fv_acl_todo'), false);
  log.length = 0;
  await cloud.save({ v: 3, level: 2 });
  assert.deepEqual(log, [`PUT /users/${id} {fvSave}`]); // 다 됐으면 권한표를 또 보내지 않는다
  await cloud.signOut();
});

test('나만 보기 요청이 끊기면 표시를 남기고 5초 뒤에 다시 한다', async (t) => {
  quiet(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  failAcl = 2; failKind = 'net';
  await cloud.signUp('서연', 'password1'); await settle();
  const id = cloud.user.id;
  assert.equal(mem.get('fv_acl_todo'), id); // 가입은 됐고, 할 일로 남았다
  log.length = 0;
  t.mock.timers.tick(5000); await settle(); // 두 번째도 실패
  assert.equal(mem.get('fv_acl_todo'), id);
  t.mock.timers.tick(20000); await settle(); // 세 번째에 성공
  assert.deepEqual(log, [`PUT /users/${id} {ACL}`, `PUT /users/${id} {ACL}`]);
  assert.equal(mem.has('fv_acl_todo'), false);
  assert.deepEqual(users.get(id).ACL, mine(id));
  await cloud.signOut();
});

test('아직 못 바꿨으면 저장을 올릴 때 한 요청으로 같이 바꾼다', async (t) => {
  quiet(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  failAcl = 1; failKind = 'net';
  await cloud.signUp('지호', 'password1'); await settle();
  const id = cloud.user.id;
  users.get(id).ACL = { '*': { read: true }, ...mine(id) }; // 예전 서버라 "누구나 읽기"로 만들어졌다고 치고
  log.length = 0;
  await cloud.save({ v: 3, level: 5 });
  assert.deepEqual(log, [`PUT /users/${id} {fvSave,ACL}`]);
  assert.deepEqual(users.get(id).ACL, mine(id));
  assert.equal(users.get(id).fvSave, '{"v":3,"level":5}');
  assert.equal(mem.has('fv_acl_todo'), false);
  await cloud.signOut();
});

test('서버가 권한표를 거절해도 저장은 올라가고, 다음에 다시 한다', async (t) => {
  quiet(t);
  await cloud.signIn('지호', 'password1'); await settle();
  const id = cloud.user.id;
  mem.set('fv_acl_todo', id); failAcl = 1; failKind = 'deny'; log.length = 0;
  await cloud.save({ v: 3, level: 6 });
  assert.deepEqual(log, [`PUT /users/${id} {fvSave,ACL}`, `PUT /users/${id} {fvSave}`]);
  assert.equal(users.get(id).fvSave, '{"v":3,"level":6}');
  assert.equal(mem.get('fv_acl_todo'), id);
  await cloud.save({ v: 3, level: 7 });
  assert.equal(mem.has('fv_acl_todo'), false);
  await cloud.signOut();
});

test('예전에 실패해서 "누구나 읽기"로 남은 계정은 로그인하면 고쳐진다', async () => {
  const id = [...users.values()].find((u) => u.username === '민준').objectId;
  users.get(id).ACL = { '*': { read: true }, ...mine(id) };
  log.length = 0;
  await cloud.signIn('민준', 'password1'); await settle();
  assert.deepEqual(log, ['POST /login {username,password}', `PUT /users/${id} {ACL}`]);
  assert.deepEqual(users.get(id).ACL, mine(id));
  assert.equal((await cloud.load()).level, 2); // 기록은 그대로
});

test('다시 들어올 때도 고치고, 멀쩡하면 요청을 더 보내지 않는다', async () => {
  const id = cloud.user.id;
  users.get(id).ACL = { '*': { read: true }, ...mine(id) };
  cloud.user = null; log.length = 0;
  assert.equal(await cloud.init(), 'in'); await settle();
  assert.deepEqual(log, ['GET /users/me', `PUT /users/${id} {ACL}`]);
  assert.deepEqual(users.get(id).ACL, mine(id));
  cloud.user = null; log.length = 0;
  assert.equal(await cloud.init(), 'in'); await settle();
  assert.deepEqual(log, ['GET /users/me']);
  await cloud.signOut();
});
