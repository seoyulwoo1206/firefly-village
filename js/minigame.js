// 미니게임: 타이밍 맞추기(운동·요리·낚시)와 순서 외우기(공부)
const $ = (id) => document.getElementById(id);
let active = null;

function open(title, hint) {
  $('miniTitle').textContent = title;
  $('miniHint').textContent = hint;
  $('miniBody').replaceChildren();
  $('miniDots').replaceChildren();
  $('miniFeedback').textContent = '';
  $('mini').classList.remove('hidden');
}
function close() { $('mini').classList.add('hidden'); active = null; }
function dots(n, results) {
  const el = $('miniDots'); el.replaceChildren();
  for (let i = 0; i < n; i++) { const d = document.createElement('span'); d.className = `mini-dot ${results[i] ?? ''}`; d.textContent = results[i] === 'perfect' ? '★' : results[i] === 'good' ? '●' : results[i] === 'miss' ? '✕' : '○'; el.appendChild(d); }
}
function feedback(text, cls) { const f = $('miniFeedback'); f.textContent = text; f.className = `mini-feedback ${cls}`; void f.offsetWidth; f.classList.add('show'); }

// 움직이는 표시가 초록 칸에 왔을 때 누르기. 결과: 0~1 점수
export function timingGame({ title, hint = '표시가 초록 칸에 오면 누르세요!', rounds = 3, speed = 1, zone = 0.2, sfx }) {
  return new Promise((resolve) => {
    open(title, hint);
    const bar = document.createElement('div'); bar.className = 'mini-bar';
    const zoneEl = document.createElement('div'); zoneEl.className = 'mini-zone';
    const sweet = document.createElement('div'); sweet.className = 'mini-sweet';
    const cur = document.createElement('div'); cur.className = 'mini-cursor';
    zoneEl.appendChild(sweet); bar.append(zoneEl, cur);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mini-btn'; btn.textContent = '지금!';
    $('miniBody').append(bar, btn);
    const results = []; let round = 0; let pos = 0; let dir = 1; let zc = 0.5; let locked = false; let last = performance.now(); let raf = 0;
    const setup = () => { zc = 0.2 + Math.random() * 0.6; zoneEl.style.left = `${(zc - zone / 2) * 100}%`; zoneEl.style.width = `${zone * 100}%`; pos = Math.random() < 0.5 ? 0 : 1; dir = pos ? -1 : 1; dots(rounds, results); };
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!locked) {
        pos += dir * dt * (0.75 + round * 0.18) * speed;
        if (pos > 1) { pos = 1; dir = -1; } else if (pos < 0) { pos = 0; dir = 1; }
        cur.style.left = `${pos * 100}%`;
      }
      raf = requestAnimationFrame(tick);
    };
    const press = () => {
      if (locked) return;
      locked = true;
      const d = Math.abs(pos - zc);
      const res = d < zone * 0.2 ? 'perfect' : d < zone * 0.5 ? 'good' : 'miss';
      results.push(res);
      feedback(res === 'perfect' ? '완벽해요! ★' : res === 'good' ? '좋아요!' : '아쉬워요...', res);
      sfx?.(res);
      dots(rounds, results);
      round += 1;
      setTimeout(() => {
        if (round >= rounds) {
          cancelAnimationFrame(raf); close();
          resolve(results.reduce((s, r) => s + (r === 'perfect' ? 1 : r === 'good' ? 0.65 : 0.15), 0) / rounds);
        } else { setup(); locked = false; }
      }, 620);
    };
    active = { press };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
    setup(); raf = requestAnimationFrame(tick);
  });
}

// 그림 순서를 보고 그대로 누르기. 결과: 0~1 점수
export function memoryGame({ title, hint = '순서를 잘 보고 그대로 눌러요!', len = 4, pool = ['📕', '🔭', '🧪', '🖋️', '🌙', '🗝️'], sfx }) {
  return new Promise((resolve) => {
    open(title, hint);
    const show = document.createElement('div'); show.className = 'mini-show';
    const grid = document.createElement('div'); grid.className = 'mini-grid';
    $('miniBody').append(show, grid);
    const seq = Array.from({ length: len }, () => pool[Math.floor(Math.random() * pool.length)]);
    const results = []; let i = 0; let input = 0; let ready = false;
    dots(len, results);
    const finish = () => { setTimeout(() => { close(); resolve(results.filter((r) => r === 'perfect').length / len); }, 700); };
    const pick = (em) => {
      if (!ready) return;
      const ok = seq[input] === em;
      results.push(ok ? 'perfect' : 'miss'); dots(len, results);
      sfx?.(ok ? 'perfect' : 'miss');
      if (!ok) { ready = false; feedback(`아쉬워요! 정답은 ${seq.join(' ')}`, 'miss'); while (results.length < len) results.push('miss'); finish(); return; }
      input += 1;
      if (input >= len) { ready = false; feedback('전부 맞혔어요! ★', 'perfect'); finish(); }
    };
    pool.forEach((em, k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mini-pick'; b.textContent = em; b.dataset.k = k + 1; b.addEventListener('click', () => pick(em)); grid.appendChild(b); });
    grid.classList.add('wait');
    const step = () => {
      if (i >= seq.length) { show.textContent = '❓'; grid.classList.remove('wait'); ready = true; $('miniHint').textContent = '이제 순서대로 눌러요! (숫자 키도 돼요)'; return; }
      show.textContent = seq[i]; show.classList.remove('pop'); void show.offsetWidth; show.classList.add('pop');
      sfx?.('good');
      i += 1; setTimeout(step, 720);
    };
    active = { press: () => {}, key: (k) => { const n = Number(k); if (n >= 1 && n <= pool.length) pick(pool[n - 1]); } };
    setTimeout(step, 500);
  });
}

// 별 보기처럼 화면을 다 덮는 놀이가 열려 있는 동안 미니게임 중인 것으로 친다 (돌려받은 함수를 부르면 끝)
export function holdMini() { const mine = { press: () => {} }; active = mine; return () => { if (active === mine) active = null; }; }

export const minigame = {
  get active() { return Boolean(active); },
  key(k) { if (!active) return false; if (active.key && /^[1-9]$/.test(k)) active.key(k); else if ([' ', 'e', 'f', 'enter'].includes(k)) active.press(); return true; },
};
