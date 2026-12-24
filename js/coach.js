// v5.32 조작 안내: 처음 온 사람에게 조작을 한꺼번에 보여 주지 않고, 필요한 때에 하나씩 알려 준다.
// 마을에서는 이동 → 말 걸기만. 전투 기술은 첫 던전에서 하나를 해 보면 다음 것을 알려 준다.
// 알려 준 것은 save.tips에 적어 둔다 (전부터 하던 사람은 main.js normalize가 미리 채워 둔다).
export const CITY_TIPS = ['move', 'talk'];
export const FIGHT_TIPS = ['atk', 'roll', 'hold', 'plunge', 'stab'];

// [키, 설명] 을 번갈아 적는다. 키는 <kbd>로 그린다
const TIPS = {
  move: { pc: [['WASD'], '움직이기'], touch: [['🕹️'], '왼쪽 아래 동그라미로 움직이기'] },
  talk: { pc: [['E'], '가까이 가서 말 걸기 · 들어가기'], touch: [['✋'], '가까이 가서 말 걸기 · 들어가기'] },
  atk: { pc: [['클릭'], '공격'], touch: [['⚔️'], '공격'] },
  roll: { pc: [['Q'], '구르기 · 🟥 빨간 바닥은 적의 공격!'], touch: [['💨'], '구르기 · 🟥 빨간 바닥은 적의 공격!'] },
  hold: { pc: [['클릭 꾹'], '모았다가 떼면 크게 베기'], touch: [['⚔️ 꾹'], '모았다가 떼면 크게 베기'] },
  plunge: { pc: [['Space'], '점프한 뒤', ['클릭'], '내려찍기'], touch: [['⤴'], '점프한 뒤', ['⚔️'], '내려찍기'] },
  stab: { pc: [['Q'], '구른 바로 뒤', ['클릭'], '찌르기'], touch: [['💨'], '구른 바로 뒤', ['⚔️'], '찌르기'] },
};
const GAP = 1.4; // 하나를 해내고 다음 것을 알려 주기까지 (초)

export function createCoach({ save, isTouch, persist, sfx, box, layout, zone, quiet, pos }) {
  const node = document.createElement('div');
  node.className = 'toast coach hidden';
  let showing = null; // 지금 떠 있는 안내
  let okT = 0; // "✓" 를 보여 주는 남은 시간
  let wait = 1.2; // 다음 안내까지 남은 시간
  let last = null; let walked = 0;

  const left = (list) => list.find((id) => !save.tips.includes(id)) ?? null;
  const want = () => { const z = zone(); return z === 'city' ? left(CITY_TIPS) : z === 'fight' ? left(FIGHT_TIPS) : null; };
  function draw(id) {
    node.replaceChildren();
    for (const part of TIPS[id][isTouch ? 'touch' : 'pc']) {
      if (Array.isArray(part)) { const k = document.createElement('kbd'); k.textContent = part[0]; node.appendChild(k); } else node.appendChild(document.createTextNode(part));
    }
    node.classList.remove('ok', 'hidden');
    box().prepend(node);
    layout();
  }
  function hide() { node.classList.add('hidden'); node.remove(); showing = null; layout(); }

  return {
    get showing() { return showing; },
    // 플레이어가 그 조작을 해냈다. 지금 알려 주던 것이면 "✓" 를 잠깐 보여 주고 다음으로 넘어간다.
    // 전투 기술은 알려 준 것만 센다 (우연히 먼저 눌러 본 것은 안내를 건너뛰지 않는다).
    did(id) {
      if (save.tips.includes(id)) return;
      if (FIGHT_TIPS.includes(id) && showing !== id) return;
      save.tips.push(id); persist();
      if (showing === id) { node.classList.add('ok'); okT = 0.9; sfx.pickup(); }
      wait = GAP;
    },
    update(dt) {
      // 이동은 걸어 본 거리로 안다 (순간 이동은 세지 않는다)
      const p = pos();
      if (last && zone() === 'city' && !save.tips.includes('move')) {
        const d = Math.hypot(p.x - last.x, p.z - last.z);
        if (d < 1.5) walked += d;
        if (walked > 4) this.did('move');
      }
      last = { x: p.x, z: p.z };
      if (okT > 0) { okT -= dt; if (okT <= 0) hide(); return; }
      const id = quiet() ? want() : null;
      if (showing && showing !== id) hide();
      if (!id) return;
      if (!showing) {
        wait -= dt;
        if (wait > 0) return;
        showing = id; draw(id);
      } else if (node.parentNode !== box() || node.previousSibling) box().prepend(node); // 다른 알림이 떠도 맨 위에
    },
  };
}
