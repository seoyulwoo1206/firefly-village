// 구글 로그인 + 클라우드 저장 (Firebase Auth + Firestore)
import { firebaseConfig } from './firebase-config.js';

let fb = null; let auth = null; let db = null;

export const cloud = {
  get enabled() { return Boolean(firebaseConfig?.apiKey); },
  user: null,

  async init(onUser) {
    if (!this.enabled) return;
    fb = await import('../vendor/firebase.mjs');
    const app = fb.initializeApp(firebaseConfig);
    auth = fb.getAuth(app);
    db = fb.getFirestore(app);
    try { await fb.getRedirectResult(auth); } catch (e) { console.warn('redirect sign-in', e); }
    fb.onAuthStateChanged(auth, (u) => { this.user = u; onUser(u); });
  },

  async signIn() {
    const provider = new fb.GoogleAuthProvider();
    try {
      await fb.signInWithPopup(auth, provider);
    } catch (e) {
      // 팝업이 막히면 페이지 이동 방식으로
      if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') await fb.signInWithRedirect(auth, provider);
      else if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') throw e;
    }
  },

  signOut() { return fb.signOut(auth); },

  async load() {
    if (!this.user) return null;
    const snap = await fb.getDoc(fb.doc(db, 'users', this.user.uid));
    if (!snap.exists()) return null;
    try { return JSON.parse(snap.data().save); } catch { return null; }
  },

  async save(data) {
    if (!this.user) return;
    await fb.setDoc(fb.doc(db, 'users', this.user.uid), { save: JSON.stringify(data), updatedAt: fb.serverTimestamp() });
  },
};
