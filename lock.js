// 시험 기간 운영 중단 잠금.
// 모든 페이지의 <head> 맨 앞에서 불러요. 여는 시각 전이면 게임을 아예 불러오지 않고
// "운영 중단 공고"만 보여 주고, 여는 시각이 되면 저절로 새로 고쳐서 게임이 열려요.
// 잠금을 풀거나 날짜를 바꾸려면 아래 OPEN_AT 한 줄만 고치면 돼요.
//
// 게임을 이미 켜 둔 화면도 1분마다 서버에 있는 이 파일을 다시 읽어 봐요. 그래서 나중에 OPEN_AT을
// 앞날로 바꿔 배포하면, 새로 고치지 않고 놀던 사람도 1분쯤 안에 공고 화면으로 바뀌어요.
// (이 확인은 이 파일이 들어 있는 화면에서만 돼요. 이 파일이 생기기 전에 켜 둔 화면은 못 막아요.)
(function () {
  'use strict';

  var OPEN_AT = Date.parse('2026-12-18T13:00:00+09:00'); // 다시 여는 시각 (한국 시간)
  var NOTICE_DATE = '2026년 12월 8일';                    // 공고 날짜
  var RELOAD_ALL = 1; // 이 숫자를 올려서 배포하면, 켜 둔 게임 화면이 모두 1분쯤 안에 저절로 새로 고쳐져요 (급한 수정을 바로 퍼뜨릴 때)
  var CHECK_MS = 60 * 1000;                               // 서버를 다시 확인하는 간격

  // 이 파일의 주소. document.currentScript는 처음 실행될 때만 읽을 수 있어서 미리 적어 둬요.
  var SELF = (document.currentScript && document.currentScript.src) || 'lock.js';

  var host = location.hostname;
  var isDev = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '';
  // 개발용 주소에서는 잠그지도, 서버를 확인하지도 않아요. 잠금 화면을 시험해 보려면 주소 끝에 ?lock=1 (시각을 바꿔 보려면 ?lock=2026-12-18T12:59:50+09:00)
  var testParam = isDev ? new URLSearchParams(location.search).get('lock') : null;
  if (isDev && !testParam) return;

  var SKEW_KEY = 'fv_lock_skew';
  var REMOTE_KEY = 'fv_lock_remote';     // "내가 가진 OPEN_AT:서버에서 읽은 OPEN_AT"
  var SEEN_KEY = 'fv_lock_reload_seen';  // 이미 따라서 새로 고친 RELOAD_ALL 숫자
  var LOOP_KEY = 'fv_lock_reload_at';    // 마지막으로 스스로 새로 고친 때 (이 탭만)
  function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function save(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* 저장 못 해도 괜찮아요 */ } }
  function drop(key) { try { localStorage.removeItem(key); } catch (e) { /* 괜찮아요 */ } }

  // 기기 시계를 앞으로 돌려서 들어오는 것을 막으려고, 서버가 알려 준 시각과의 차이를 기억해 둬요.
  var skew = Number(load(SKEW_KEY)) || 0;
  var fakeTime = false;
  if (testParam && testParam !== '1') {
    var fake = Date.parse(testParam);
    if (!isNaN(fake)) { skew = fake - Date.now(); fakeTime = true; }
  }
  function now() { return Date.now() + skew; }

  // 브라우저에 잠깐(10분쯤) 남아 있는 옛 lock.js로 켜졌을 수도 있어요. 지난번에 서버에서 읽은 여는 시각이
  // 이 파일과 달랐다면 서버 쪽을 믿어요. 파일이 새것으로 바뀌면 이 기록은 저절로 안 쓰여요.
  var openAt = OPEN_AT;
  var remembered = (load(REMOTE_KEY) || '').split(':');
  if (!fakeTime && remembered.length === 2 && remembered[0] === String(OPEN_AT) && Number(remembered[1]) > 0) openAt = Number(remembered[1]);
  var reloadSeen = Math.max(RELOAD_ALL, Number(load(SEEN_KEY)) || 0);

  var locked = now() < openAt;
  var reloading = false;
  var checking = false;
  var lastCheck = 0;

  var CSS = [
    'html,body{margin:0;height:100%;background:#0b1026;}',
    'body>*:not(#examLock){display:none!important;}',
    '#examLock{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;',
    ' padding:20px;box-sizing:border-box;overflow:auto;color:#2b2a33;word-break:keep-all;touch-action:auto;',
    ' font-family:"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;',
    ' background:radial-gradient(1200px 700px at 50% 0%,#27306b 0%,#131a44 45%,#0b1026 100%);}',
    '#examLock .el-star{position:absolute;border-radius:50%;background:#fff6c9;box-shadow:0 0 8px 2px rgba(255,236,150,.55);',
    ' animation:elTwinkle 3.2s ease-in-out infinite;}',
    '@keyframes elTwinkle{0%,100%{opacity:.25;transform:scale(.8)}50%{opacity:1;transform:scale(1.15)}}',
    '#examLock .el-paper{position:relative;width:100%;max-width:440px;margin:auto;background:#fffdf5;border-radius:14px;',
    ' padding:26px 26px 22px;box-sizing:border-box;box-shadow:0 18px 50px rgba(0,0,0,.45);border-top:8px solid #f2b63d;}',
    '#examLock .el-tag{display:inline-block;font-size:13px;font-weight:700;letter-spacing:.12em;color:#8a5a00;',
    ' background:#ffe9b0;border-radius:999px;padding:4px 12px;}',
    '#examLock h1{margin:12px 0 4px;font-size:25px;line-height:1.3;color:#1d1c2b;}',
    '#examLock .el-sub{margin:0 0 16px;font-size:14px;color:#6c6a7c;}',
    '#examLock .el-body{margin:0 0 16px;font-size:15.5px;line-height:1.7;}',
    '#examLock dl{margin:0 0 16px;padding:12px 14px;background:#f6f1e1;border-radius:10px;font-size:14.5px;line-height:1.6;}',
    '#examLock dl div{display:flex;gap:10px;}',
    '#examLock dt{flex:0 0 78px;font-weight:700;color:#6b5a2e;}',
    '#examLock dd{margin:0;flex:1;}',
    '#examLock .el-count{text-align:center;background:#1b2250;color:#fff;border-radius:12px;padding:12px 10px 14px;}',
    '#examLock .el-count small{display:block;font-size:12.5px;opacity:.8;margin-bottom:4px;}',
    '#examLock .el-count b{font-size:25px;font-variant-numeric:tabular-nums;letter-spacing:.02em;color:#ffe28a;}',
    '#examLock .el-sign{margin:16px 0 0;text-align:right;font-size:13.5px;color:#6c6a7c;line-height:1.6;}',
    '#examLock .el-sign b{color:#2b2a33;}',
    '@media (max-width:420px){#examLock .el-paper{padding:20px 18px 18px}#examLock h1{font-size:21px}#examLock .el-count b{font-size:21px}}',
    '@media (max-height:520px){#examLock{align-items:flex-start}#examLock .el-body{margin-bottom:10px}#examLock dl{margin-bottom:10px}}'
  ].join('\n');

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  // 여는 시각을 한국 시간 글자로 ("12월 18일(금) 오후 1시")
  function openText() {
    var k = new Date(openAt + 9 * 3600 * 1000);
    var h = k.getUTCHours(), m = k.getUTCMinutes();
    var ampm = h < 12 ? '오전' : '오후';
    if (h === 0) ampm = '밤';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return (k.getUTCMonth() + 1) + '월 ' + k.getUTCDate() + '일(' + '일월화수목금토'.charAt(k.getUTCDay()) + ') ' +
      ampm + ' ' + h12 + '시' + (m ? ' ' + m + '분' : '');
  }

  function remainText(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    function two(n) { return n < 10 ? '0' + n : '' + n; }
    return (d ? d + '일 ' : '') + two(h) + '시간 ' + two(m) + '분 ' + two(s) + '초';
  }

  function show() {
    if (document.getElementById('examLock')) return;
    if (!document.body) return; // 본문이 아직 없으면 DOMContentLoaded 때 다시 불려요
    document.title = '운영 중단 안내 · 반딧불 마을';

    var wrap = el('div');
    wrap.id = 'examLock';
    wrap.setAttribute('role', 'alertdialog');
    wrap.setAttribute('aria-label', '시험 기간 운영 중단 공고');
    for (var i = 0; i < 26; i++) {
      var star = el('i', 'el-star');
      var size = 2 + (i * 7) % 4;
      star.style.cssText = 'left:' + ((i * 37 + 11) % 100) + '%;top:' + ((i * 53 + 7) % 100) + '%;width:' + size +
        'px;height:' + size + 'px;animation-delay:' + ((i * 0.37) % 3.2).toFixed(2) + 's';
      wrap.appendChild(star);
    }

    var paper = el('div', 'el-paper');
    paper.appendChild(el('span', 'el-tag', '📢 공고'));
    paper.appendChild(el('h1', '', '시험 기간 운영 중단 안내'));
    paper.appendChild(el('p', 'el-sub', '반딧불 마을 · 별똥섬 대난투'));
    paper.appendChild(el('p', 'el-body',
      '안녕하세요, 반딧불 마을 주민 여러분. 운영자의 시험 기간 동안 반딧불 마을과 별똥섬 대난투의 운영을 잠시 중단합니다. ' +
      '이 기간에는 누구도 접속할 수 없으며, 아래 시각이 되면 자동으로 다시 열립니다.'));

    var dl = el('dl');
    function row(k, v) {
      var div = el('div');
      div.appendChild(el('dt', '', k));
      var dd = el('dd', '', v);
      div.appendChild(dd);
      dl.appendChild(div);
      return dd;
    }
    var period = row('중단 기간', openText() + '까지 (한국 시간)');
    row('중단 대상', '반딧불 마을 전체, 별똥섬 대난투(온라인 대전)');
    row('저장 기록', '그대로 남아 있으며, 다시 열리면 이어서 할 수 있습니다.');
    paper.appendChild(dl);

    var count = el('div', 'el-count');
    count.appendChild(el('small', '', '다시 열리기까지'));
    var left = el('b', '', remainText(openAt - now()));
    count.appendChild(left);
    paper.appendChild(count);

    var sign = el('p', 'el-sign');
    sign.appendChild(document.createTextNode(NOTICE_DATE));
    sign.appendChild(el('br'));
    sign.appendChild(el('b', '', '반딧불 마을 운영자'));
    paper.appendChild(sign);
    wrap.appendChild(paper);
    document.body.appendChild(wrap);

    function tick() {
      var ms = openAt - now();
      period.textContent = openText() + '까지 (한국 시간)';
      if (ms <= 0) {
        left.textContent = '지금 여는 중…';
        if (!reloading) {
          reloading = true;
          if (testParam) location.replace(location.pathname); else location.reload();
        }
        return;
      }
      left.textContent = remainText(ms);
    }
    setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
  }


  // 게임 화면을 가리고 공고를 띄워요. 가리는 스타일은 게임 화면 조각이 잠깐이라도 비치지 않게 본문을 읽기 전에 먼저 넣어요.
  function cover() {
    locked = true;
    if (!document.getElementById('examLockStyle')) {
      var style = el('style');
      style.id = 'examLockStyle';
      style.textContent = CSS;
      (document.head || document.documentElement).appendChild(style);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
  }

  // 스스로 새로 고치기. 같은 탭에서 20초 안에 또 새로 고치려 하면(무언가 꼬였다는 뜻) 새로 고치지 않고,
  // 잠가야 하는 경우라면 그 자리에서 공고로 덮어요.
  function selfReload(mustLock) {
    if (reloading) return;
    var ok = false;
    try {
      var last = Number(sessionStorage.getItem(LOOP_KEY)) || 0;
      if (Date.now() - last >= 20 * 1000) { sessionStorage.setItem(LOOP_KEY, String(Date.now())); ok = true; }
    } catch (e) { /* 기록을 못 하면 새로 고치지 않아요 */ }
    if (!ok) { if (mustLock) cover(); return; }
    reloading = true;
    // 브라우저에 남아 있는 옛 lock.js를 새것으로 바꿔 놓은 다음 새로 고쳐요.
    var went = false;
    var go = function () { if (!went) { went = true; location.reload(); } };
    try { fetch(SELF, { cache: 'reload' }).then(go, go); } catch (e) { go(); }
    setTimeout(go, 4000);
  }

  // 서버에 있는 지금의 lock.js를 읽어서 (1) 서버 시각 (2) 여는 시각 (3) "모두 새로 고침" 숫자를 확인해요.
  function check() {
    if (fakeTime || reloading || checking || !window.fetch) return;
    checking = true;
    lastCheck = Date.now();
    var asked = lastCheck;
    fetch(SELF.split('?')[0] + '?t=' + asked, { cache: 'no-store' }).then(function (res) {
      var server = Date.parse(res.headers.get('Date') || '');
      if (!isNaN(server)) {
        var fresh = server - (asked + Date.now()) / 2;
        if (Math.abs(fresh) < 90 * 1000) fresh = 0; // 1~2분 차이는 그냥 기기 시계를 믿어요
        skew = fresh;
        save(SKEW_KEY, String(fresh));
      }
      return res.ok ? res.text() : '';
    }).then(function (text) {
      checking = false;
      var m = /OPEN_AT\s*=\s*Date\.parse\(\s*['"]([^'"]+)['"]/.exec(text);
      var remote = m ? Date.parse(m[1]) : NaN;
      if (!isNaN(remote)) {
        openAt = remote;
        if (remote === OPEN_AT) drop(REMOTE_KEY); else save(REMOTE_KEY, OPEN_AT + ':' + remote);
      }
      var r = /RELOAD_ALL\s*=\s*(\d+)/.exec(text);
      var wanted = r ? Number(r[1]) : 0;
      var shouldLock = now() < openAt;
      if (shouldLock !== locked) { selfReload(shouldLock); return; }
      if (wanted > reloadSeen) {
        reloadSeen = wanted;
        save(SEEN_KEY, String(wanted));
        if (!locked) selfReload(false); // 공고 화면은 새로 고칠 필요가 없어요
      }
    }).catch(function () { checking = false; /* 인터넷이 없으면 기기 시계대로 */ });
  }

  // 처음 한 번, 그리고 화면이 보이는 동안 1분마다. 다른 탭에 갔다 오거나 인터넷이 다시 이어져도 바로 확인해요.
  function soon() { if (!document.hidden && Date.now() - lastCheck > 10 * 1000) check(); }
  setTimeout(check, 0);
  setInterval(function () { if (!document.hidden) check(); }, CHECK_MS);
  document.addEventListener('visibilitychange', soon);
  window.addEventListener('pageshow', soon);
  window.addEventListener('online', soon);

  if (!locked) return; // 열려 있으면 게임은 그대로 켜지고, 위의 확인만 뒤에서 계속 돌아요

  // ───────── 여기부터 잠금 ─────────
  // 이 뒤에 나오는 스크립트(게임 본체)를 브라우저가 내려받지도, 실행하지도 못하게 막아요.
  // (페이지 읽기를 통째로 멈추는 window.stop()은 크롬에서 화면이 안 그려져서 쓰지 않아요.)
  var CSP = "script-src 'none'";
  try { document.write('<meta http-equiv="Content-Security-Policy" content="' + CSP + '">'); } catch (e) { /* 아래에서 한 번 더 */ }
  if (!document.querySelector('meta[http-equiv="Content-Security-Policy"]')) {
    var csp = document.createElement('meta');
    csp.httpEquiv = 'Content-Security-Policy';
    csp.content = CSP;
    (document.head || document.documentElement).appendChild(csp);
  }
  cover();
})();
