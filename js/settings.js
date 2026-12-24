// 설정 창(⚙️): Claude 키 확인·모델 고르기·화질·배경음악·새 게임, 그리고 오른쪽 위 Claude 모드 표시(renderBadge).
// main.js에서 떼어 냈다. 게임 쪽에서 필요한 것은 G로 받는다: 늘 같은 것은 이름으로 꺼내 쓰고,
// 바뀌는 값(apiKey, model, hq)은 쓸 때마다 G.이름으로 읽고 쓴다.
import { checkKey, GameAIError } from './ai.js';
import { music } from './music.js';
import { cloud } from './cloud.js';
import { keyStore } from './keystore.js';
import { $ } from './dom.js';
import { SAVE_KEY, OLD_SAVE_KEY, store, save, freshSave, sync } from './save.js';
import { FORCE_KEY } from './account.js';

export function createSettings(G) {
  const {
    MODEL_KEY, HQ_KEY, sharedInfo, SHARED_WHY, aiShared, refreshShared, applyQuality, setText, toast, ensureStory,
  } = G;
  // ================= 설정 =================
  // 키 상태: ''(확인 전) · checking · ok · bad
  let keyState = ''; let keyNote = '';
  function renderBadge() {
    const b = $('modeBadge');
    const shared = Boolean(aiShared());
    const leftText = sharedInfo.left != null ? `오늘 ${sharedInfo.left}번 남음` : '';
    b.textContent = shared ? '✨' : !G.apiKey ? '🧪' : keyState === 'bad' ? '⚠️' : '🤖';
    b.title = shared ? `모두의 Claude · 키 없이도 Claude가 대화·부탁·오늘의 이야기·건물 설계를 해요${leftText ? ` (${leftText})` : ''}`
      : !G.apiKey ? '체험 모드 (설정에서 API 키를 넣으면 Claude가 대화·부탁·오늘의 이야기·건물 설계를 해요)' : keyState === 'bad' ? `Claude 연결 문제: ${keyNote}` : `Claude · ${G.model.replace('claude-', '')} · 대화·부탁·오늘의 이야기·건물 설계를 내 키로`;
    b.dataset.label = shared ? '모두의 Claude' : !G.apiKey ? '체험 모드' : keyState === 'bad' ? 'Claude 연결 문제' : keyState === 'checking' ? 'Claude 확인 중…' : 'Claude 연결됨';
    b.classList.toggle('live', shared || (Boolean(G.apiKey) && keyState !== 'bad'));
    const ks = $('keyStatus');
    const sharedNote = shared ? `✨ 키가 없어도 모두의 Claude로 이야기해요.${leftText ? ` ${leftText}${sharedInfo.limit ? ` (하루 ${sharedInfo.limit}번${sharedInfo.user || !cloud.enabled ? '' : ', 로그인하면 더 많이'})` : ''}.` : ''}${sharedInfo.pool != null && sharedInfo.pool <= 20 ? ` 모두의 크레딧이 ${sharedInfo.pool}%쯤 남았어요.` : ''}`
      : SHARED_WHY[sharedInfo.state] ? `🧪 ${SHARED_WHY[sharedInfo.state]} 지금은 체험 모드예요.` : '🧪 지금은 체험 모드예요.';
    ks.textContent = !G.apiKey ? sharedNote : keyState === 'checking' ? '⏳ 키를 확인하는 중…' : keyState === 'ok' ? `✅ 연결됨 · ${keyNote}` : keyState === 'bad' ? `⚠️ ${keyNote}` : '';
    ks.className = `hint key-status ${G.apiKey ? keyState : shared ? 'ok' : ''}`;
  }
  // 키와 모델이 맞는지 확인 (토큰을 쓰지 않는 요청). loud: 결과를 알림으로도 보여 준다
  async function verifyKey(loud = true) {
    if (!G.apiKey) { keyState = ''; keyNote = ''; renderBadge(); refreshShared(); return false; }
    const key0 = G.apiKey; const model0 = G.model;
    keyState = 'checking'; renderBadge();
    try {
      const r = await checkKey({ apiKey: key0, model: model0 });
      if (key0 !== G.apiKey || model0 !== G.model) return false;
      keyState = 'ok'; keyNote = r.name;
      if (loud) toast(`🤖 Claude 연결 완료 (${r.name})! 주민 대화·이웃의 부탁·오늘의 이야기·건물 설계를 이제 이 키로 해요.`);
    } catch (err) {
      if (key0 !== G.apiKey || model0 !== G.model) return false;
      console.error(err);
      keyState = 'bad'; keyNote = err instanceof GameAIError ? err.message : '확인하지 못했어요. 잠시 후 다시 해 주세요.';
      toast(`⚠️ Claude: ${keyNote}`);
    }
    renderBadge();
    return keyState === 'ok';
  }
  function openSettings(showKeys = false) {
    $('keyInput').value = G.apiKey;
    $('rememberKey').checked = keyStore.kept;
    $('modelSelect').value = G.model;
    $('hqCheck').checked = G.hq;
    $('musicCheck').checked = music.on; $('musicVol').value = Math.round(music.volume * 100); showMusicNow();
    $('keysBox').open = showKeys;
    $('settings').showModal();
    if (showKeys) $('keysBox').scrollIntoView({ block: 'nearest' });
  }
  $('settingsBtn').addEventListener('click', () => openSettings(false));
  // 배경음악은 고르는 대로 바로 들리게 (저장 단추를 기다리지 않는다)
  function showMusicNow() { setText('musicNow', music.on && music.volume > 0 ? (music.title ? `♪ ${music.title}` : '') : '꺼짐'); }
  $('musicCheck').addEventListener('change', () => { music.setOn($('musicCheck').checked); showMusicNow(); });
  $('musicVol').addEventListener('input', () => { music.setVolume($('musicVol').value / 100); showMusicNow(); });
  $('saveSettingsBtn').addEventListener('click', () => {
    const changed = $('keyInput').value.trim() !== G.apiKey || $('modelSelect').value !== G.model;
    G.apiKey = $('keyInput').value.trim();
    G.model = $('modelSelect').value;
    store.set(MODEL_KEY, G.model);
    if ($('hqCheck').checked !== G.hq) { G.hq = $('hqCheck').checked; applyQuality(); }
    store.set(HQ_KEY, G.hq ? '1' : '0');
    keyStore.save(G.apiKey, $('rememberKey').checked);
    renderBadge();
    if (changed || keyState === 'bad') verifyKey(true).then((ok) => {
      // 키가 생겼으니, 아직 시작 안 한 이야기책 이야기는 Claude가 새로 써 준다
      const st = save.story;
      if (ok && st && st.by !== 'claude' && !st.done && st.step === 0 && !(save.quest.progs.story > 0)) { save.story = null; ensureStory(true); }
    });
  });
  $('clearKeyBtn').addEventListener('click', () => { G.apiKey = ''; keyState = ''; keyNote = ''; $('keyInput').value = ''; keyStore.clear(); renderBadge(); refreshShared(); });
  $('newGameBtn').addEventListener('click', () => {
    // 이름은 남기고 처음부터. 로그인 중이면 계정 기록보다 이 새 저장을 쓰게 표시해 둔다
    const f = freshSave(); f.name = save.name; f.savedAt = Date.now();
    sync.reloading = true;
    store.set(SAVE_KEY, JSON.stringify(f)); store.del(OLD_SAVE_KEY);
    if (cloud.user) store.set(FORCE_KEY, cloud.user.id);
    location.reload();
  });
  return {
    renderBadge, verifyKey, openSettings,
    get keyState() { return keyState; },
  };
}
