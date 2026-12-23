// Claude API 키를 두는 곳.
// localStorage는 같은 github.io 주소에 올린 다른 앱도 읽을 수 있어서, 키는 기본으로 sessionStorage(이 탭을 닫으면 사라짐)에만 둔다.
// 설정에서 "이 브라우저에 키 기억하기"를 직접 켠 사람만 localStorage(KEEP_KEY)에 남긴다.
// 예전 판이 localStorage 'fv_api_key'에 넣어 둔 키는 들어올 때마다 sessionStorage로 옮기고 지운다.
const KEY = 'fv_api_key';
const KEEP_KEY = 'fv_api_key_keep';
const box = (pick) => ({
  get(k) { try { return pick().getItem(k); } catch { return null; } },
  set(k, v) { try { pick().setItem(k, v); return true; } catch { return false; } },
  del(k) { try { pick().removeItem(k); } catch { /* 무시 */ } },
});

export function createKeyStore(local = box(() => localStorage), tab = box(() => sessionStorage)) {
  let held = ''; // sessionStorage를 못 쓰는 브라우저에서는 이번 방문 동안만 여기에 들고 있는다
  return {
    // 저장해 둔 키를 읽는다 (없으면 ''). 예전 자리에 남은 키는 여기서 옮기고 지운다.
    load() {
      const old = local.get(KEY);
      if (old !== null) {
        if (old && !tab.get(KEY)) { tab.set(KEY, old); held = old; }
        local.del(KEY);
      }
      held = local.get(KEEP_KEY) || tab.get(KEY) || held;
      return held;
    },
    // "기억하기"를 켜 둔 상태인지
    get kept() { return Boolean(local.get(KEEP_KEY)); },
    // keep: "이 브라우저에 키 기억하기"를 켰을 때만 true
    save(key, keep = false) {
      held = key || '';
      if (!held) { this.clear(); return; }
      tab.set(KEY, held);
      if (keep) local.set(KEEP_KEY, held); else local.del(KEEP_KEY);
      local.del(KEY);
    },
    clear() { held = ''; tab.del(KEY); local.del(KEEP_KEY); local.del(KEY); },
  };
}
export const keyStore = createKeyStore();
