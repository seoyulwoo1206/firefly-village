// 닉네임 + 비밀번호 로그인 + 클라우드 저장 (Back4App / Parse REST API)
// 구글 로그인을 안 써서 패밀리 링크에 안 걸려요. 저장은 내 계정(_User)에만, 나만 읽고 쓸 수 있게 해요.
// 비밀번호는 Back4App이 암호화해서 보관하고, 이 브라우저에는 로그인 표(세션 토큰)만 남아요.
import { cloudConfig } from './cloud-config.js';

const API = 'https://parseapi.back4app.com';
const TOKEN_KEY = 'fv_session';
const USER_KEY = 'fv_user'; // 서버에 못 닿을 때 누구로 로그인했는지 기억해 두는 곳 (아이디·닉네임만)
const ACL_KEY = 'fv_acl_todo'; // 아직 "나만 보기"로 못 바꾼 계정 아이디. 바뀔 때까지 다시 한다
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* 무시 */ } },
};

export class CloudError extends Error {
  constructor(msg, { code = 0, network = false } = {}) { super(msg); this.code = code; this.network = network; }
}
const FRIENDLY = {
  202: '이미 있는 닉네임이에요. 내 닉네임이면 "로그인"을 눌러 주세요.',
  101: '닉네임이나 비밀번호가 맞지 않아요. 처음이면 "처음이에요 (가입)"을 눌러 주세요.',
  209: '로그인이 끝났어요. 다시 로그인해 주세요.',
  155: '너무 여러 번 시도했어요. 잠시 후 다시 해 주세요.',
};

async function call(method, path, body, session, keepalive = false) {
  const headers = { 'X-Parse-Application-Id': cloudConfig.appId, 'X-Parse-Javascript-Key': cloudConfig.jsKey, 'Content-Type': 'application/json' };
  if (session) headers['X-Parse-Session-Token'] = session;
  let res;
  try { res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined, keepalive }); } catch { throw new CloudError('서버에 연결하지 못했어요. 잠시 후 다시 해 주세요.', { network: true }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CloudError(FRIENDLY[data.code] ?? '서버에서 문제가 생겼어요. 잠시 후 다시 해 주세요.', { code: data.code ?? 0, network: res.status >= 500 || res.status === 429 });
  return data;
}
const parseSave = (raw) => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
const ownAcl = (id) => ({ [id]: { read: true, write: true } }); // 나만 읽고 쓰기
const openToAll = (acl) => Boolean(acl?.['*']?.read || acl?.['*']?.write);
const LOCK_WAITS = [5000, 20000, 80000];
let lockTimer = 0;

export const cloud = {
  get enabled() { return Boolean(cloudConfig?.appId && cloudConfig?.jsKey); },
  get hasToken() { return Boolean(ls.get(TOKEN_KEY)); },
  user: null, // { id, displayName, token, offline? }
  remote: undefined, // 로그인할 때 같이 받아 온 클라우드 저장 (한 번 쓰면 비운다)

  // 저장해 둔 로그인 표가 아직 쓸 만한지 확인한다. 반환: 'in' | 'offline' | 'expired' | 'none'
  async init() {
    if (!this.enabled) return 'none';
    const t = ls.get(TOKEN_KEY);
    if (!t) return 'none';
    try {
      const u = await call('GET', '/users/me', null, t);
      this.setUser(u, t);
      return 'in';
    } catch (e) {
      // 서버에 못 닿은 것뿐이면 로그인은 그대로 둔다 (이 기기 저장으로 계속하고, 닿으면 올린다)
      const known = parseSave(ls.get(USER_KEY));
      if (e.network && known?.id) { this.user = { ...known, token: t, offline: true }; this.remote = undefined; return 'offline'; }
      ls.set(TOKEN_KEY, null);
      return 'expired';
    }
  },

  setUser(u, token) {
    ls.set(TOKEN_KEY, token);
    this.user = { id: u.objectId, displayName: u.username, token };
    ls.set(USER_KEY, JSON.stringify({ id: this.user.id, displayName: this.user.displayName }));
    this.remote = parseSave(u.fvSave);
    // 서버가 "누구나 읽기"라고 알려 주면(예전에 바꾸다 실패한 계정) 여기서 고친다
    if (openToAll(u.ACL)) ls.set(ACL_KEY, this.user.id);
    if (ls.get(ACL_KEY) === this.user.id) this.lock();
  },

  // 내 계정을 "나만 보기"로 바꾼다. 실패하면 표시를 남겨 두고 다시 한다:
  // 연결 문제면 5초·20초·80초 뒤에, 그래도 안 되면 저장을 올릴 때와 다음에 들어올 때.
  async lock(attempt = 0) {
    const u = this.user;
    clearTimeout(lockTimer);
    if (!u || ls.get(ACL_KEY) !== u.id) return true;
    try {
      await call('PUT', `/users/${u.id}`, { ACL: ownAcl(u.id) }, u.token);
      if (ls.get(ACL_KEY) === u.id) ls.set(ACL_KEY, null);
      return true;
    } catch (e) {
      console.warn('acl', e);
      if (e.network && attempt < LOCK_WAITS.length && this.user?.id === u.id) lockTimer = setTimeout(() => this.lock(attempt + 1), LOCK_WAITS[attempt]);
      return false;
    }
  },

  async signUp(nick, password) {
    const username = nick.trim();
    if (username.length < 2 || username.length > 10) throw new CloudError('닉네임은 2~10자로 해 주세요.');
    if (password.length < 8) throw new CloudError('비밀번호는 8자 이상으로 해 주세요.');
    // 내 정보는 나만 보이게: 빈 권한표를 같이 보내면 서버가 만들 때부터 "나만"으로 만든다.
    // 그래도 한 번 더 확인해서 바꾸고(setUser → lock), 그게 실패하면 될 때까지 다시 한다.
    const u = await call('POST', '/users', { username, password, ACL: {} });
    ls.set(ACL_KEY, u.objectId);
    this.setUser({ ...u, username }, u.sessionToken);
  },

  async signIn(nick, password) {
    const u = await call('POST', '/login', { username: nick.trim(), password });
    this.setUser(u, u.sessionToken);
  },

  async signOut() {
    if (this.user && !this.user.offline) { try { await call('POST', '/logout', {}, this.user.token); } catch { /* 이미 끊김 */ } }
    ls.set(TOKEN_KEY, null); ls.set(USER_KEY, null);
    clearTimeout(lockTimer);
    this.user = null; this.remote = undefined;
  },

  // 클라우드 저장을 읽는다. 로그인하면서 받아 둔 게 있으면 그걸 쓴다 (요청 한 번 아끼기).
  async load() {
    if (!this.user) return null;
    if (this.remote !== undefined) { const r = this.remote; this.remote = undefined; return r; }
    const u = await call('GET', '/users/me', null, this.user.token);
    this.user.offline = false;
    return parseSave(u.fvSave);
  },

  // closing: 창을 닫는 중에도 끝까지 보내게 한다 (브라우저가 64KB까지만 허락해서 그보다 크면 평소대로)
  async save(data, closing = false) {
    if (!this.user) return;
    const { id, token } = this.user;
    const body = { fvSave: JSON.stringify(data) };
    const keepalive = closing && body.fvSave.length < 20000;
    let sent = false;
    // "나만 보기"가 아직이면 저장과 한 요청으로 같이 바꾼다 (기록이 누구나 읽는 채로 올라가지 않게)
    if (ls.get(ACL_KEY) === id) {
      try {
        await call('PUT', `/users/${id}`, { ...body, ACL: ownAcl(id) }, token, keepalive);
        clearTimeout(lockTimer);
        if (ls.get(ACL_KEY) === id) ls.set(ACL_KEY, null);
        sent = true;
      } catch (e) {
        if (e.network) throw e;
        console.warn('acl', e); // 권한표 때문에 저장까지 막히면 안 되니 저장만 다시 보낸다
      }
    }
    if (!sent) await call('PUT', `/users/${id}`, body, token, keepalive);
    if (this.user?.id === id) this.user.offline = false;
  },
};
