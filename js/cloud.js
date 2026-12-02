// 닉네임 + 비밀번호 로그인 + 클라우드 저장 (Back4App / Parse REST API)
// 구글 로그인을 안 써서 패밀리 링크에 안 걸려요. 저장은 내 계정(_User)에만, 나만 읽고 쓸 수 있게 해요.
import { cloudConfig } from './cloud-config.js';

const API = 'https://parseapi.back4app.com';
const TOKEN_KEY = 'fv_session';
const tokenStore = {
  get() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set(v) { try { if (v) localStorage.setItem(TOKEN_KEY, v); else localStorage.removeItem(TOKEN_KEY); } catch { /* 무시 */ } },
};

export class CloudError extends Error {}
const FRIENDLY = {
  202: '이미 있는 닉네임이에요. 로그인을 눌러 주세요.',
  101: '닉네임이나 비밀번호가 맞지 않아요.',
  209: '로그인이 끝났어요. 다시 로그인해 주세요.',
  155: '너무 여러 번 시도했어요. 잠시 후 다시 해 주세요.',
};

async function call(method, path, body, session) {
  const headers = { 'X-Parse-Application-Id': cloudConfig.appId, 'X-Parse-Javascript-Key': cloudConfig.jsKey, 'Content-Type': 'application/json' };
  if (session) headers['X-Parse-Session-Token'] = session;
  let res;
  try { res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined }); } catch { throw new CloudError('서버에 연결하지 못했어요. 잠시 후 다시 해 주세요.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CloudError(FRIENDLY[data.code] ?? '서버에서 문제가 생겼어요. 잠시 후 다시 해 주세요.');
  return data;
}

export const cloud = {
  get enabled() { return Boolean(cloudConfig?.appId && cloudConfig?.jsKey); },
  user: null,

  async init(onUser) {
    if (!this.enabled) return;
    this.onUser = onUser;
    const t = tokenStore.get();
    if (t) {
      try { const u = await call('GET', '/users/me', null, t); this.user = { id: u.objectId, displayName: u.username, token: t }; } catch { tokenStore.set(null); }
    }
    onUser(this.user);
  },

  setUser(u, token) {
    tokenStore.set(token);
    this.user = { id: u.objectId, displayName: u.username, token };
    this.onUser?.(this.user);
  },

  async signUp(nick, password) {
    const username = nick.trim();
    if (username.length < 2 || username.length > 10) throw new CloudError('닉네임은 2~10자로 해 주세요.');
    if (password.length < 8) throw new CloudError('비밀번호는 8자 이상으로 해 주세요.');
    const u = await call('POST', '/users', { username, password });
    // 내 정보는 나만 보이게
    await call('PUT', `/users/${u.objectId}`, { ACL: { [u.objectId]: { read: true, write: true } } }, u.sessionToken);
    this.setUser({ ...u, username }, u.sessionToken);
  },

  async signIn(nick, password) {
    const u = await call('POST', '/login', { username: nick.trim(), password });
    this.setUser(u, u.sessionToken);
  },

  async signOut() {
    if (this.user) { try { await call('POST', '/logout', {}, this.user.token); } catch { /* 이미 끊김 */ } }
    tokenStore.set(null);
    this.user = null;
  },

  async load() {
    if (!this.user) return null;
    const u = await call('GET', '/users/me', null, this.user.token);
    try { return u.fvSave ? JSON.parse(u.fvSave) : null; } catch { return null; }
  },

  async save(data) {
    if (!this.user) return;
    await call('PUT', `/users/${this.user.id}`, { fvSave: JSON.stringify(data) }, this.user.token);
  },
};
