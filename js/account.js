// 첫 입장 로그인 + 클라우드 저장 (Back4App): 첫 화면 "바로 시작", 로그인·가입, 이 기기 기록과 계정 기록 맞추기, 가입 권유
// 서버와 말하는 것은 js/cloud.js, 이 기기 저장은 js/save.js. 게임 쪽에서 필요한 것은 G로만 받는다
import { $, el, isTouch } from './dom.js';
import { sfx } from './sfx.js';
import { cloud } from './cloud.js';
import { cleanName, callName } from './names.js';
import { SAVE_KEY, OLD_SAVE_KEY, store, save, loadedAt, migrateV2, persist, sync } from './save.js';

// 이 기기 저장(SAVE_KEY)이 누구 것인지 OWNER_KEY에 적어 둔다. 없으면 로그인 없이 하던 기록이다.
// 로그인하면 그 기록이 계정으로 이어지고, 다른 사람이 같은 기기에서 로그인하면 따로 보관해 섞이지 않게 한다.
const OWNER_KEY = 'fv_save_owner';
const SYNC_KEY = 'fv_sync_at'; // 마지막으로 서버와 맞춘 저장의 시각 ("아이디:savedAt")
export const FORCE_KEY = 'fv_force_local'; // 새 게임: 서버 기록보다 이 기기의 새 저장을 쓴다
const PENDING_KEY = 'fv_sync_pending'; // 로그인은 했는데 기록 맞추기가 아직 안 끝났다
const BACKUP_KEY = 'fv_save_backup'; // 고르지 않아 덮어쓰게 된 계정 기록을 한 벌 남겨 둔다
const JOIN_KEY = 'fv_join_asked'; // v5.32: 가입 권유는 이 기기에서 한 번만
const JOIN_AFTER = 20 * 60; // 로그인 없이 이만큼(초) 하면 가입을 권한다
const stashKey = (id) => `fv_save_stash_${id}`;

// G: toast · banner · setText · autoCamLock · refreshShared (main.js의 함수 그대로)
//    joinDue() 첫 던전을 끝냈나 · idle() 지금 한가한가(마을에서 서 있고 창이 없다) · stopMoving() 걷던 것을 멈춘다
export function createAccount(G) {
  const { toast, banner, setText, autoCamLock, refreshShared } = G;
  const qs = new URLSearchParams(location.search);
  // 테스트하기 쉽게 localhost에서는 첫 화면·로그인 화면·가입 권유를 건너뛴다 (보려면 ?login=1)
  const gateOn = cloud.enabled && (!['localhost', '127.0.0.1'].includes(location.hostname) || qs.has('login'));
  let gateFree = !gateOn; // 로그인 없이 하고 있는 상태 ("바로 시작", 서버가 안 될 때 "이번만" 포함)
  const parseSave = (raw) => { try { const o = JSON.parse(raw); return o && o.v === 3 ? o : null; } catch { return null; } };
  const progressOf = (x) => (x?.level ?? 1) * 10000 + (x?.quest?.done?.length ?? x?.quest?.idx ?? 0) * 100 + (x?.day ?? 1);
  const hasProgress = (x) => Boolean(x) && (progressOf(x) > 10001 || (x.xp ?? 0) > 0 || (x.met?.length ?? 0) > 0 || x.registered === true);
  const recText = (x) => `Lv ${x.level ?? 1} · ${x.day ?? 1}일차 · ✨${x.coins ?? 0} · 미션 ${x.quest?.done?.length ?? x.quest?.idx ?? 0}개`;
  const syncedAt = (id) => { const [u, t] = (store.get(SYNC_KEY) ?? '').split(':'); return u === id ? Number(t) : null; };
  const markSynced = (id, at) => store.set(SYNC_KEY, `${id}:${at ?? 0}`);

  async function pushCloud(closing = false) {
    if (!cloud.user || !sync.dirty || sync.reloading || store.get(OWNER_KEY) !== cloud.user.id) return;
    sync.dirty = false;
    const at = save.savedAt;
    try { await cloud.save(save, closing); markSynced(cloud.user.id, at); } catch (e) { console.warn('cloud save', e); sync.dirty = true; }
  }
  // 무료 서버라 요청 수를 아낀다: 3분마다 + 화면을 떠날 때 + 로그아웃할 때
  setInterval(pushCloud, 180000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); pushCloud(true); } });
  window.addEventListener('pagehide', () => { persist(); pushCloud(true); });

  // ----- 첫 화면·로그인 창 (바로 시작 | 로그인 → 기록 고르기 → 이름 | 가입 권유) -----
  // v5.32: 처음 온 사람은 로그인 없이 "바로 시작"한다. 기록은 이 기기에 저장되고(OWNER_KEY 없음),
  // 나중에 가입·로그인하면 syncAccount가 그 기록을 계정으로 잇는다.
  const lg = $('loginDlg');
  let lgMust = false; // 닫을 수 없는 상태 (뒤의 게임이 멈춰 있다)
  let lgFrom = ''; // 로그인 창을 어디서 열었나 ('start'면 닫기 = 첫 화면으로)
  function lgShow(step, must) {
    lgMust = must;
    for (const id of ['lgStart', 'loginForm', 'lgPick', 'nameForm', 'lgJoin']) $(id).classList.toggle('hidden', id !== step);
    lg.classList.toggle('gate', must);
    if (!lg.open) lg.showModal();
    autoCamLock();
  }
  function lgClose() { lgMust = false; lgFrom = ''; if (lg.open) lg.close(); renderAccount(); }
  lg.addEventListener('cancel', (e) => { if (lgMust) e.preventDefault(); });
  // 처음 온 사람의 첫 화면: 큰 "바로 시작", 작은 "로그인"
  function openStart() {
    lgFrom = '';
    lgShow('lgStart', true);
    $('startBtn').focus();
  }
  function startFree() {
    gateFree = true;
    sfx.unlock();
    lgClose();
  }
  $('startBtn').addEventListener('click', startFree);
  $('startLogin').addEventListener('click', () => openLogin(true, '', 'start'));
  // from: 'start' = 첫 화면에서 열었다 (닫기 → 첫 화면), 'lock' = 이 기기 기록이 어떤 계정 것이라 로그인부터 (다른 사람은 새로 시작할 수 있다)
  function openLogin(must, msg = '', from = '') {
    lgFrom = from;
    $('loginCancel').classList.toggle('hidden', must && from !== 'start');
    setText('loginCancel', from === 'start' ? '← 뒤로' : '닫기');
    $('lgFresh').classList.toggle('hidden', from !== 'lock');
    $('lgOffline').classList.add('hidden');
    const keep = !store.get(OWNER_KEY) && hasProgress(save);
    $('lgKeep').classList.toggle('hidden', !keep);
    if (keep) setText('lgKeep', `💾 이 기기에서 하던 기록(${recText(save)})은 로그인하면 내 계정으로 그대로 이어져요.`);
    const m = $('loginMsg'); m.classList.remove('ok'); m.textContent = msg;
    lgShow('loginForm', must);
    if (!isTouch) $('loginNick').focus();
  }
  // 두 기록 가운데 하나를 고르게 한다. 반환: 'a' | 'b'
  function askRecord({ title, hint, a, b }) {
    return new Promise((done) => {
      setText('lgPickTitle', title); setText('lgPickHint', hint);
      for (const [id, o, v] of [['lgPickA', a, 'a'], ['lgPickB', b, 'b']]) {
        const e = $(id);
        e.replaceChildren(el('b', null, o.label), el('small', null, o.sub));
        e.onclick = () => done(v);
      }
      lgShow('lgPick', true);
    });
  }
  function openName(account) {
    setText('nameTitle', account ? `☁️ ${cloud.user?.displayName ?? ''} 님의 계정` : '👋 뭐라고 부를까요?');
    setText('nameHint', account ? '주민들이 부르는 이름을 바꿀 수 있어요. 기록은 이 계정에 저장되고 있어요.' : '주민들이 대화할 때, 미션 알림이 올 때 이 이름으로 불러 줘요. 별명도 좋아요.');
    $('nameInput').value = save.name || cleanName(cloud.user?.displayName ?? '');
    $('logoutBtn').classList.toggle('hidden', !account);
    $('nameClose').classList.toggle('hidden', !account);
    setText('nameOk', account ? '저장' : '시작하기');
    $('nameMsg').textContent = '';
    lgShow('nameForm', !account);
    if (!isTouch) $('nameInput').select();
  }
  $('nameForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = cleanName($('nameInput').value);
    if (!n) { $('nameMsg').textContent = '⚠️ 글자나 숫자로 1~8자를 적어 주세요.'; return; }
    const first = !save.name; const changed = save.name !== n;
    save.name = n; persist(); pushCloud();
    lgClose();
    if (first) banner(`🌙 어서 와요, ${callName(n)}!`, '이제 주민들이 이름을 불러 줄 거예요', 'quest');
    else if (changed) toast(`이제 "${n}"(이)라고 불러 줄게요.`);
  });
  $('nameClose').addEventListener('click', lgClose);
  $('logoutBtn').addEventListener('click', async () => {
    $('logoutBtn').disabled = true;
    persist();
    await pushCloud();
    await cloud.signOut();
    $('logoutBtn').disabled = false;
    renderAccount();
    refreshShared(); // 모두의 Claude 횟수는 로그인 계정·기기마다 따로 센다
    if (gateOn) { gateFree = false; openLogin(true, '로그아웃했어요. 기록은 계정에 저장돼 있어요.', 'lock'); $('loginMsg').classList.add('ok'); } else { lgClose(); toast('로그아웃했어요. 이제 이 기기에만 저장돼요.'); }
  });
  // 이름까지 다 정해졌는지 보고, 아니면 묻는다
  function settle() {
    renderAccount();
    if (gateOn && !save.name) { openName(false); return; }
    lgClose();
  }
  function renderAccount() {
    const b = $('accountBtn');
    b.classList.toggle('hidden', !cloud.enabled);
    b.classList.toggle('in', Boolean(cloud.user));
    b.textContent = cloud.user ? '☁️' : '🔑';
    b.title = cloud.user ? `${cloud.user.displayName} 님 · 이름 바꾸기·로그아웃` : '닉네임으로 로그인';
  }
  $('accountBtn').addEventListener('click', () => { if (cloud.user) openName(true); else openLogin(false); });

  // 로그인한 뒤: 이 기기 기록과 계정 기록을 맞춘다.
  // fresh: 방금 로그인 창에서 로그인했다 (false면 전부터 로그인돼 있던 기기)
  async function syncAccount(fresh) {
    const u = cloud.user;
    if (!u) return;
    if (store.get(PENDING_KEY) === u.id) fresh = true; // 지난번에 맞추다 끊겼으면 처음부터 다시
    let remote = null;
    try { remote = await cloud.load(); } catch (e) { console.warn('cloud load', e); if (!e.network) throw e; u.offline = true; }
    if (u.offline) return; // 서버에 못 닿으면 이 기기 기록으로 계속하고, 다음에 닿을 때 맞춘다
    // 예전(v2, 작은 마을 시절) 저장만 계정에 있으면 지금 저장으로 옮겨서 본다
    if (remote?.v === 2) { remote = migrateV2(remote); remote.savedAt = 1; } else if (remote?.v !== 3) remote = null;
    let owner = store.get(OWNER_KEY);
    if (!owner && !fresh) { owner = u.id; store.set(OWNER_KEY, owner); } // 이번 판 전부터 로그인해 둔 기기: 이 기록은 이미 이 계정 것
    // 이 기기에 있는 것 가운데 내 것(mine)과 주인 없는 것(guest)을 가린다
    let mine = null; let guest = null; let guestStashed = false;
    if (owner === u.id) mine = save;
    else if (!owner) { if (hasProgress(save)) guest = save; } else store.set(stashKey(owner), JSON.stringify(save)); // 다른 사람 기록은 따로 보관
    if (!mine) mine = parseSave(store.get(stashKey(u.id)));
    if (!guest && fresh) { guest = parseSave(store.get(stashKey('guest'))); guestStashed = Boolean(guest); }
    // 내 것끼리: 서버가 그대로면 이 기기가 최신, 이 기기가 그대로면 서버가 최신, 둘 다 바뀌었으면 더 많이 한 쪽
    let pick = mine;
    if (remote && mine) {
      const base = syncedAt(u.id);
      // 방금 로그인했으면(진행이 같을 때) 계정 기록을 믿는다: 로그아웃할 때 이미 올려 뒀고, 그 사이 다른 기기에서 했을 수 있다
      const mineAt = mine === save ? (fresh ? 0 : loadedAt) : mine.savedAt ?? 0;
      const remoteAt = remote.savedAt ?? 0;
      let remoteWins;
      if (store.get(FORCE_KEY) === u.id || remoteAt === base) remoteWins = false;
      else if (base !== null && mineAt === base) remoteWins = true;
      else remoteWins = progressOf(remote) > progressOf(mine) || (progressOf(remote) === progressOf(mine) && remoteAt > mineAt + 2000);
      if (remoteWins) pick = remote;
    } else if (remote) pick = remote;
    store.del(FORCE_KEY);
    if (!pick && !owner && !hasProgress(save)) pick = save; // 막 시작한 새 기기: 지금 것 그대로 계정에 올린다 (다시 열 필요 없음)
    // 로그인 없이 하던 기록 이어받기
    if (guest) {
      const same = pick && progressOf(pick) === progressOf(guest) && pick.coins === guest.coins;
      if (same) { if (!guestStashed) pick = guest; else { store.del(stashKey('guest')); guest = null; } } // 같은 기록이면 묻지 않는다
      else if (!hasProgress(pick) && !guestStashed) pick = guest; // 계정이 비어 있으면 묻지 않고 그대로 잇는다
      else {
        const empty = !hasProgress(pick);
        const ans = await askRecord({
          title: empty ? '이 기기에 남은 기록이 있어요' : '어느 기록으로 이어 할까요?',
          hint: empty ? '전에 로그인 없이 하던 기록이에요. 이 계정으로 이어 할까요?' : '이 기기에서 로그인 없이 하던 기록과 계정에 저장된 기록이 둘 다 있어요. 고르지 않은 쪽도 이 기기에 보관해 둬요.',
          a: { label: '💾 이 기기에서 하던 기록', sub: recText(guest) },
          b: empty ? { label: '🌱 새로 시작하기', sub: '남은 기록은 그대로 보관해 둬요' } : { label: `☁️ ${u.displayName} 계정의 기록`, sub: recText(pick) },
        });
        if (ans === 'a') {
          if (hasProgress(remote)) store.set(BACKUP_KEY, JSON.stringify({ user: u.displayName, at: Date.now(), save: remote }));
          pick = guest;
        }
      }
      if (guest && guest === pick) { if (guestStashed) store.del(stashKey('guest')); } else if (guest && !guestStashed) store.set(stashKey('guest'), JSON.stringify(guest)); // 고르지 않은 기록은 보관
    }
    store.set(OWNER_KEY, u.id);
    store.del(stashKey(u.id));
    if (remote) markSynced(u.id, remote.savedAt ?? 0); // 이 서버 기록은 봤다. 다음부터는 이 기기 것이 최신
    store.del(PENDING_KEY);
    if (pick === save) { // 지금 하던 그대로 계정에 올린다
      persist();
      await pushCloud();
      return;
    }
    // 다른 기록(계정·보관해 둔 것·새 게임)으로 바꿔서 다시 연다
    sync.reloading = true;
    if (pick) store.set(SAVE_KEY, JSON.stringify(pick)); else { store.del(SAVE_KEY); store.del(OLD_SAVE_KEY); }
    if (lg.open) {
      lgShow('loginForm', true);
      const m = $('loginMsg'); m.classList.add('ok'); m.textContent = '☁️ 기록을 불러오는 중...';
      $('signInBtn').disabled = true; $('signUpBtn').disabled = true;
    } else toast('☁️ 계정에 저장된 기록을 불러오는 중...');
    await new Promise(() => { setTimeout(() => location.reload(), 600); });
  }
  async function doLogin(isNew) {
    const nick = $('loginNick').value; const pw = $('loginPw').value;
    const msg = $('loginMsg');
    msg.classList.remove('ok'); msg.textContent = '잠깐만요...';
    $('signInBtn').disabled = true; $('signUpBtn').disabled = true;
    try {
      persist();
      if (isNew) await cloud.signUp(nick, pw); else await cloud.signIn(nick, pw);
      store.set(PENDING_KEY, cloud.user.id);
      refreshShared();
      $('loginPw').value = '';
      await syncAccount(true);
      toast(`☁️ ${cloud.user.displayName} 님, 기록이 계정에 저장돼요!`);
      settle();
    } catch (e) {
      console.warn('login', e);
      msg.textContent = `⚠️ ${e.message}`;
      if (e.network && lgMust) $('lgOffline').classList.remove('hidden');
      if (cloud.user && !$('loginForm').classList.contains('hidden')) { /* 로그인은 됐는데 맞추다 실패: 이 기기 기록으로 계속 */ settle(); }
    } finally {
      if (!sync.reloading) { $('signInBtn').disabled = false; $('signUpBtn').disabled = false; }
    }
  }
  $('loginForm').addEventListener('submit', (e) => { e.preventDefault(); doLogin(false); });
  $('signUpBtn').addEventListener('click', () => { if ($('loginForm').reportValidity()) doLogin(true); });
  $('loginCancel').addEventListener('click', () => { if (lgFrom === 'start') openStart(); else lgClose(); });
  $('lgOffline').addEventListener('click', () => { gateFree = true; toast('이번에는 이 기기에만 저장해요. 다음에 들어올 때 다시 로그인해 주세요.'); settle(); });
  // 이 기기에 남은 기록이 어떤 계정 것인데 로그인하지 않고 하려는 사람(같은 기기를 쓰는 다른 사람):
  // 그 기록은 그 계정 몫으로 보관해 두고(그 계정으로 로그인하면 돌아온다) 새 기록으로 바로 시작한다
  $('lgFresh').addEventListener('click', () => {
    const owner = store.get(OWNER_KEY);
    if (!owner) { startFree(); return; } // 주인 없는 기록이면 그대로 이어서 한다
    persist();
    store.set(stashKey(owner), JSON.stringify(save));
    if (parseSave(store.get(stashKey(owner)))?.savedAt !== save.savedAt) { $('loginMsg').textContent = '⚠️ 이 기기에 기록을 보관할 자리가 없어요. 로그인해 주세요.'; return; } // 보관을 못 했으면 지우지 않는다
    sync.reloading = true;
    store.del(OWNER_KEY); store.del(SAVE_KEY); store.del(OLD_SAVE_KEY);
    location.reload();
  });
  // 가입 권유: 로그인 없이 하는 사람에게, 첫 던전을 끝냈거나 20분쯤 했을 때 한 번만. 닫을 수 있다
  function joinTick() {
    if (!gateOn || !gateFree || cloud.user || cloud.hasToken || lg.open || store.get(JOIN_KEY)) return;
    if (!(G.joinDue() || save.played >= JOIN_AFTER)) return;
    if (!G.idle()) return; // 한가할 때만
    store.set(JOIN_KEY, '1');
    setText('joinHint', `지금 기록(${recText(save)})은 이 기기에만 있어요. 가입하면 그대로 계정에 저장돼서 폰이랑 컴퓨터 어디서든 이어 할 수 있어요.`);
    G.stopMoving(); // 걷던 중이면 멈춘다 (창이 뜨면 손을 떼는 신호를 못 받을 수 있다)
    lgShow('lgJoin', false);
  }
  $('joinLater').addEventListener('click', () => { lgClose(); toast('💾 가입은 언제든 ☰ 메뉴의 🔑에서 할 수 있어요.'); });
  $('joinYes').addEventListener('click', () => openLogin(false));
  // 첫 화면·로그인 화면이 떠 있는 동안에는 게임 시간을 멈춘다
  const gatePaused = () => lgMust && lg.open;

  renderAccount();
  if (gateOn && !cloud.hasToken) {
    if (store.get(OWNER_KEY)) openLogin(true, '', 'lock'); // 이 기기 기록이 어떤 계정 것: 로그인부터 (전과 같다)
    else if (hasProgress(save)) gateFree = true; // 로그인 없이 하던 사람: 묻지 않고 하던 기록 그대로
    else openStart(); // 처음 온 사람: 바로 시작
  }
  cloud.init().then(async (state) => {
    renderAccount();
    if (state === 'in' || state === 'offline') {
      refreshShared();
      try { await syncAccount(false); } catch (e) { console.error(e); toast('⚠️ 클라우드 저장을 불러오지 못했어요.'); }
      if (state === 'offline') toast('🔌 서버에 닿지 않아요. 지금은 이 기기에 저장하고, 연결되면 계정에 올릴게요.');
      else if (save.name) toast(`🌙 어서 와요, ${callName(save.name)}!`);
      settle();
    } else if (state === 'expired' && gateOn) { gateFree = false; openLogin(true, '⚠️ 로그인이 끝났어요. 다시 로그인해 주세요.', 'lock'); }
  }).catch((e) => console.error('cloud init', e));
  return { joinTick, gatePaused };
}
