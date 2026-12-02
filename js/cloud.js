// 구글 로그인 + 클라우드 저장 (Appwrite). 저장은 계정 환경설정(prefs)에 넣어서 따로 DB가 필요 없어요.
import { appwriteConfig } from './appwrite-config.js';

let aw = null; let account = null;

export const cloud = {
  get enabled() { return Boolean(appwriteConfig?.endpoint && appwriteConfig?.projectId); },
  user: null,

  async init(onUser) {
    if (!this.enabled) return;
    aw = await import('../vendor/appwrite.mjs');
    const client = new aw.Client().setEndpoint(appwriteConfig.endpoint).setProject(appwriteConfig.projectId);
    account = new aw.Account(client);
    // 구글에서 돌아오면 주소에 userId·secret이 붙어 와요 → 세션 만들고 주소 정리
    const q = new URLSearchParams(location.search);
    if (q.get('userId') && q.get('secret')) {
      try { await account.createSession(q.get('userId'), q.get('secret')); } catch (e) { console.warn('session', e); }
      history.replaceState(null, '', location.pathname);
    }
    try {
      const u = await account.get();
      this.user = { id: u.$id, displayName: u.name || u.email || '나' };
    } catch { this.user = null; }
    onUser(this.user);
  },

  signIn() {
    const back = location.origin + location.pathname;
    account.createOAuth2Token(aw.OAuthProvider.Google, back, back);
  },

  async signOut() {
    await account.deleteSession('current');
    this.user = null;
  },

  async load() {
    if (!this.user) return null;
    const prefs = await account.getPrefs();
    try { return prefs.fvSave ? JSON.parse(prefs.fvSave) : null; } catch { return null; }
  },

  async save(data) {
    if (!this.user) return;
    let json = JSON.stringify(data);
    if (json.length > 60000) { // prefs 한도(64KB) 넘지 않게 대화 기록 줄이기
      const slim = JSON.parse(json);
      Object.values(slim.npcs ?? {}).forEach((n) => { n.history = (n.history ?? []).slice(-4); });
      json = JSON.stringify(slim);
    }
    await account.updatePrefs({ fvSave: json });
  },
};
