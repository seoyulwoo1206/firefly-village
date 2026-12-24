// 화면에 겹쳐 그리는 것들: 알림(toast)·배너, 물건·돈 얻기, HUD 숫자, 물건 설명, 가방과 단축 칸,
// 창 여닫기(togglePanel), 가게 물건 칩, 그리고 화면 크기에 맞춰 HUD 자리를 잡는 layoutHud.
// main.js에서 떼어 냈다. 게임 쪽에서 필요한 것은 G로 받는다: 늘 같은 것은 이름으로 꺼내 쓰고,
// 게임 도중에 바뀌는 것은 쓸 때마다 G.이름으로 읽는다.
import { minigame } from './minigame.js';
import { ICON, EDIBLE, SELL, GIFTABLE, GIFT_POWER, NPC_QUEST_ITEMS, RANKS, SWORDS, AXES, ARMORS, RODS } from './data.js';
import { CATALOG } from './buildings.js';
import { sfx } from './sfx.js';
import { VILLA_LEVELS, VILLA_DECOS } from './villa.js';
import { $, el, isTouch } from './dom.js';
import { save } from './save.js';

export function createScreen(G) {
  const {
    hourNow, nowT, timeName, outfitOf, perk, maxHp, maxEn, atkPower, armorDef, swordName, sellMul, xpNeed, P, lp, above, floatText, renderStats,
    updatePowerHud, renderPlace, renderFerry, renderFinder, leaveDungeon, renderBuildList, renderVilla,
  } = G;
  // ================= UI 도우미 =================
  function setText(id, t) { const e = $(id); if (e.textContent !== String(t)) e.textContent = t; }
  function toast(msg) {
    const e = el('div', 'toast', msg);
    $('toasts').appendChild(e);
    setTimeout(() => e.remove(), 3300);
    const olds = () => [...$('toasts').children].filter((c) => !c.classList.contains('coach')); // 조작 안내 줄은 밀어내지 않는다
    while (olds().length > 4) olds()[0].remove();
  }
  function banner(title, sub = '', kind = '', ms = 2600) {
    const b = $('banner');
    b.classList.add('hidden'); void b.offsetWidth;
    b.className = `banner hidden${kind ? ` b-${kind}` : ''}`;
    b.replaceChildren(document.createTextNode(title));
    if (sub) b.appendChild(el('small', null, sub));
    b.classList.remove('hidden');
    // 큰 알림은 대화창 위쪽으로, 좁은 화면에서는 미션 창 아래로 (글자끼리 겹치지 않게)
    b.style.top = '';
    if (document.body.classList.contains('ph')) { clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), ms); queueLayout(); return; } // 폰은 알림 줄 안에서 차례로 놓인다
    const bw = b.offsetWidth; const bh = b.offsetHeight; const bx = innerWidth / 2 - bw / 2; const by = b.offsetTop;
    const hits = (e) => { if (!shown(e)) return null; const r = e.getBoundingClientRect(); return r.left < bx + bw - 2 && r.right > bx + 2 && r.top < by + bh && r.bottom > by ? r : null; };
    const d = hits($('dialog')); const qr = d ? null : hits($('quests'));
    if (d && d.top - bh - 6 >= 4) b.style.top = `${Math.round(d.top - bh - 6)}px`;
    else if (qr && qr.bottom + 8 + bh < innerHeight * 0.72) b.style.top = `${Math.round(qr.bottom + 8)}px`;
    clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), ms);
  }
  let lastPop = null;
  function addItem(name, qty, quiet = false) {
    save.inventory[name] = (save.inventory[name] ?? 0) + qty;
    if (save.inventory[name] <= 0) delete save.inventory[name];
    if (qty > 0) {
      lastPop = name;
      if (!save.seen.includes(name)) { save.seen.push(name); if (!quiet) toast(`${ICON[name] ?? '📦'} ${name}: ${itemInfo(name).lines[0]}`); }
      if (!quiet) floatText(above(), `${ICON[name] ?? '📦'} +${qty}`, '#fff3a0');
      G.questEvent('gather', name, qty);
      // 이웃이 부탁한 물건을 방금 다 모았으면 알려 준다
      if (G.residents) for (const n of G.residents.list) { const q = save.npcs[n.id].quest; if (q && G.questKind(q) === 'fetch' && q.item === name && save.inventory[name] >= q.qty && save.inventory[name] - qty < q.qty) toast(`✅ ${n.name}의 부탁 물건을 다 모았어요! 가져다주러 가요.`); }
    }
    renderHotbar();
    G.renderQuests();
    if (!$('invPanel').classList.contains('hidden')) renderInventory();
  }
  const has = (name, qty) => (save.inventory[name] ?? 0) >= qty;
  const canAfford = (cost) => cost.every((c) => has(c.item, c.qty));
  function addCoins(n, pos = null) { save.coins += n; if (pos) floatText(pos, `✨+${n}`, '#ffe68a'); }

  function updateHud() {
    const mh = maxHp(); const me = maxEn();
    if (save.hp > mh) save.hp = mh;
    if (save.energy > me) save.energy = me;
    const h = hourNow();
    setText('hLv', save.level);
    setText('hDay', `${save.day}일차`);
    setText('hTime', `${timeName(h)} ${Math.floor(h)}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`);
    setText('hTimeIcon', h >= 5 && h < 17 ? '☀️' : h >= 17 && h < 20 ? '🌇' : '🌙');
    setText('hHp', `${Math.round(save.hp)}/${mh}`);
    setText('hEn', `${Math.round(save.energy)}/${me}`);
    setText('hCoins', save.coins);
    setText('hRank', `🏅 ${RANKS[save.rank].name}`);
    setText('hBuffs', Object.values(save.buffs).filter((b) => b.until > nowT()).map((b) => b.icon).join(''));
    $('mHp').style.width = `${(save.hp / mh) * 100}%`;
    $('mEn').style.width = `${(save.energy / me) * 100}%`;
    $('mXp').style.width = `${Math.min(1, save.xp / xpNeed()) * 100}%`;
    updatePowerHud();
  }

  // ================= 물건 설명 =================
  // 물건마다 "어디에 쓰는지"를 데이터에서 뽑아 한 줄씩 만든다
  const CRAFT_USE = {};
  for (const list of [SWORDS, AXES, ARMORS, RODS]) for (const g of list) for (const k of Object.keys(g.mats ?? {})) (CRAFT_USE[k] ??= []).push(g.name);
  const BUILD_USE = new Set(CATALOG.flatMap((b) => b.cost.map((c) => c.item)));
  const VILLA_USE = new Set([...VILLA_LEVELS, ...VILLA_DECOS].flatMap((b) => Object.keys(b.mats ?? {})));
  const TAG_CLASS = { 먹기: 'eat', 쓰기: 'eat', 재료: 'mat', 선물: 'gift', 팔기: 'sell' };
  function itemInfo(name) {
    const lines = []; let tag = '';
    const e = EDIBLE[name];
    if (name === '귀환 깃털') { tag = '쓰기'; lines.push('던전 안에서 쓰면 바로 밖으로 나와요'); }
    if (e) { tag = '먹기'; lines.push(`먹으면 ❤️+${e.hp} ⚡+${e.en}`); }
    if (BUILD_USE.has(name)) { tag ||= '재료'; lines.push('내 집터에서 건물 지을 때 써요'); }
    if (VILLA_USE.has(name)) { tag ||= '재료'; lines.push('무인도 별장을 짓고 꾸밀 때 써요'); }
    if (CRAFT_USE[name]) { tag ||= '재료'; lines.push(`${CRAFT_USE[name].slice(0, 2).join(', ')} 만들 때 써요`); }
    if (GIFT_POWER[name]) { tag ||= '선물'; lines.push(`주민에게 선물하면 ♥+${GIFT_POWER[name]}`); }
    else if (GIFTABLE.includes(name)) lines.push('주민에게 선물할 수 있어요');
    if (SELL[name]) { tag ||= '팔기'; lines.push(`토토 상회에서 ✨${Math.max(1, Math.round(SELL[name] * sellMul()))}에 팔아요`); }
    if (NPC_QUEST_ITEMS.includes(name)) lines.push('주민이 부탁할 때가 있어요');
    if (!lines.length) lines.push('모아 두면 쓸 데가 생겨요');
    return { tag: tag || '재료', lines };
  }

  // ================= 가방 =================
  const usable = (n) => Boolean(EDIBLE[n]) || n === '귀환 깃털';
  function useItem(name) {
    if (!has(name, 1) || minigame.active || save.hp <= 0) return;
    if (name === '귀환 깃털') {
      if (P.area !== 'dungeon') { toast('🪶 귀환 깃털은 던전 안에서 써요.'); return; }
      addItem(name, -1); sfx.magic();
      toast('🪶 깃털이 빛나며 밖으로 데려다줘요!');
      leaveDungeon();
      return;
    }
    const e = EDIBLE[name];
    if (!e) return;
    addItem(name, -1);
    const fm = 1 + perk('food'); const fhp = Math.round(e.hp * fm); const fen = Math.round(e.en * fm);
    save.energy = Math.min(maxEn(), save.energy + fen); save.hp = Math.min(maxHp(), save.hp + fhp);
    sfx.pickup();
    floatText(above(3), `❤️+${fhp} ⚡+${fen}`, '#9be89a');
    toast(name === '회복 물약' ? '🧪 물약을 마셨어요!' : `${ICON[name] ?? ''} ${name}을(를) 먹었어요!`);
  }
  const invEntries = () => Object.entries(save.inventory).filter(([, q]) => q > 0).sort((a, b) => Number(usable(b[0])) - Number(usable(a[0])));

  // 아이템 칸은 가방 안으로 옮겼다. 가방이 열려 있으면 내용만 새로 그린다
  function renderHotbar() { if (panelOpen('invPanel')) renderInventory(); }
  // 숫자 키 1~8: 가방의 그 차례 물건 쓰기
  function useSlot(i) {
    const [name] = invEntries()[i] ?? [];
    if (!name) return;
    if (usable(name)) useItem(name); else toast(`${ICON[name] ?? '📦'} ${name}: ${itemInfo(name).lines[0]}`);
  }
  let invOpenRow = null;
  function renderInventory() {
    const grid = $('invGrid');
    grid.replaceChildren();
    const entries = invEntries();
    if (!entries.length) grid.appendChild(el('p', 'hint', '아직 비어 있어요. 나무를 베거나 낚시해 봐요!'));
    let slotNo = 0;
    for (const [name, qty] of entries) {
      const d = el('div', 'inv-cell'); slotNo += 1;
      if (!isTouch && slotNo <= 8 && usable(name)) d.appendChild(el('i', 'num', slotNo));
      const info = itemInfo(name);
      const desc = info.lines.join(' · ');
      d.title = desc;
      d.append(el('span', 'e', ICON[name] ?? '📦'), el('b', null, `${name} × ${qty}`), el('span', `tag ${TAG_CLASS[info.tag]}`, usable(name) ? `눌러서 ${info.tag}` : info.tag), el('small', null, desc));
      if (invOpenRow === name) d.classList.add('open');
      // 쓸 수 있는 물건은 눌러서 쓰고, 나머지는 눌러서 설명을 펼친다
      if (usable(name)) { d.classList.add('usable'); d.addEventListener('click', () => { useItem(name); renderInventory(); }); }
      else d.addEventListener('click', () => { invOpenRow = invOpenRow === name ? null : name; renderInventory(); });
      grid.appendChild(d);
    }
    const ti = $('toolInfo'); ti.replaceChildren();
    for (const t of gearTexts()) ti.appendChild(el('span', null, t));
  }
  const gearTexts = () => [
    `🗡️ ${swordName()} (공격 ${Math.round(atkPower())})`,
    `🛡️ ${ARMORS[save.tools.armor].name} ${save.armorPlus ? ` +${save.armorPlus}` : ''} (피해 -${Math.round(armorDef() * 100)}%)`,
    `🪓 ${AXES[save.tools.axe].name} (채집 ×${AXES[save.tools.axe].power})`,
    `🎣 ${RODS[save.tools.rod].name}`,
    `👕 ${outfitOf().name}`,
  ];

  const SLOT_BTN = ['skS0', 'skS1', 'skS2']; // PC 기술 칸 (R·T·V)
  const SLOT_TBTN = ['tSpin', 'tBolt', 'tSk3']; // 폰 기술 단추 (첫째·둘째·셋째 칸)
  const cdShown = [-1, -1, -1];
  const PANELS = ['invPanel', 'buildPanel', 'placePanel', 'statPanel', 'mapPanel', 'ferryPanel', 'villaPanel'];

  function togglePanel(id, show) {
    const e = $(id);
    const on = show ?? e.classList.contains('hidden');
    PANELS.forEach((p) => $(p).classList.add('hidden'));
    if (on) {
      e.classList.remove('hidden');
      if (id === 'buildPanel') renderBuildList();
      if (id === 'invPanel') renderInventory();
      if (id === 'placePanel') renderPlace();
      if (id === 'ferryPanel') renderFerry();
      if (id === 'villaPanel') renderVilla();
      if (id === 'statPanel') renderStats();
      if (id === 'mapPanel') { $('mapSearch').value = ''; renderFinder(); if (G.mapView.zoom > 1 && P.area === 'city') { const p = lp(); G.mapView.cx = p.x; G.mapView.cz = p.z; } G.drawBigMap(); requestAnimationFrame(G.drawBigMap); }
    }
  }
  const panelOpen = (id) => !$(id).classList.contains('hidden');
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));
  // 왼쪽 알림 칩(길 안내·화면 고정·파쿠르·배달)은 언제나 상태 창 바로 아래에 둔다. 상태 창 높이가 화면마다 달라서 직접 잰다.
  let layoutQueued = false;
  function placeChips() {
    if (document.body.classList.contains('ph')) { queueLayout(); return; } // 폰은 layoutHud가 왼쪽 줄을 한꺼번에 정한다
    const r = $('hud').getBoundingClientRect();
    if (!r.height) return;
    $('chips').style.top = `${Math.round(r.bottom + 6)}px`;
    $('chips').style.left = `${Math.round(r.left)}px`;
  }
  if (window.ResizeObserver) new ResizeObserver(placeChips).observe($('hud'));
  window.addEventListener('resize', placeChips);
  placeChips();

  // ================= v5.3 화면 자리 정리: HUD끼리 겹치지 않게 =================
  // 미션 창·가방·던전 표시는 크기가 그때그때 달라서, 서로 닿으면 자리를 비켜 준다.
  const hitBox = (a, b, pad = 2) => a.width > 0 && b.width > 0 && a.left < b.right - pad && a.right > b.left + pad && a.top < b.bottom - pad && a.bottom > b.top + pad;
  const shown = (e) => e && !e.classList.contains('hidden') && e.getClientRects().length > 0;
  function queueLayout() { if (layoutQueued) return; layoutQueued = true; requestAnimationFrame(() => { layoutQueued = false; layoutHud(); }); }
  // 폰 전용: 화면이 좁아서 CSS 고정 자리로는 서로 닿는다. 보이는 것들을 직접 재서 왼쪽 줄·오른쪽 줄·알림 줄로 나눠 놓는다.
  const PHONE_OWN = ['left', 'right', 'top', 'bottom', 'width', 'maxWidth', 'maxHeight', 'transform'];
  const clearBox = (e) => { if (e) for (const k of PHONE_OWN) e.style[k] = ''; };
  const px = (n) => `${Math.round(n)}px`;
  const phoneBoxes = () => [$('quests'), $('dunHud'), $('bossBar'), $('trainHud'), $('chips'), $('lane'), $('comboHud'), $('buildHint'), $('toasts'), $('dialog'), $('invPanel')];
  function layoutPhone(vw, vh) {
    const B = document.body; const land = vw > vh;
    B.classList.toggle('ph-land', land); B.classList.toggle('ph-port', !land);
    const hud = $('hud'); const q = $('quests'); const qb = $('qBody'); const tb = document.querySelector('.tbtns'); const joyE = $('joy');
    const dlg = $('dialog'); const bag = $('invPanel'); const dh = $('dunHud'); const bb = $('bossBar'); const th = $('trainHud');
    const chips = $('chips'); const lane = $('lane'); const combo = $('comboHud'); const hint = $('buildHint'); const ts = $('toasts');
    const mapE = document.querySelector('.map-wrap'); const menuB = $('menuBtn');
    for (const e of phoneBoxes()) clearBox(e);
    qb.style.maxHeight = ''; q.classList.remove('squeezed', 'tucked'); ts.style.minWidth = ''; ts.classList.remove('few');
    chips.classList.remove('row'); lane.classList.remove('tight', 'tiny');
    const modal = B.classList.contains('modal-open'); const talking = shown(dlg); const bagOpen = shown(bag);
    if (modal) { lane.style.top = 'auto'; lane.style.bottom = '6px'; return; } // 큰 창 아래 한 줄
    const hudR = hud.getBoundingClientRect(); const menuR = menuB.getBoundingClientRect();
    const joyR = shown(joyE) ? joyE.getBoundingClientRect() : null; const tbR = shown(tb) ? tb.getBoundingClientRect() : null;
    // --- 왼쪽 줄: 상태 창 → (세로) 던전 표시 → 훈련 목표 → 알림 칩
    let ly = hudR.bottom + 6;
    if (!talking) {
      // 세로: 옆에 지도·미션 창이 내려와 있으면 그 왼쪽까지만 (글이 길면 줄을 바꾼다)
      const fit = (e) => {
        const r0 = e.getBoundingClientRect(); let lim = vw - 8;
        for (const o of [mapE, q]) { if (!shown(o)) continue; const r = o.getBoundingClientRect(); if (r.top < r0.bottom + 30 && r.bottom > r0.top) lim = Math.min(lim, r.left - 6); }
        e.style.maxWidth = px(Math.max(120, lim - r0.left));
      };
      if (!land && shown(dh)) { dh.style.top = px(ly); dh.style.left = px(hudR.left); ly = dh.getBoundingClientRect().bottom + 6; }
      if (!land && shown(th)) { th.style.top = px(ly); th.style.left = px(hudR.left); fit(th); ly = th.getBoundingClientRect().bottom + 6; }
      chips.style.top = px(ly); chips.style.left = px(hudR.left);
      if (!land && chips.getBoundingClientRect().height > 2) fit(chips);
      const cr = chips.getBoundingClientRect();
      if (cr.height > 2) ly = cr.bottom + 6;
    }
    const leftBottom = ly - 6;
    const colRight = () => bag.getBoundingClientRect().left;
    let laneTop; let laneL = 8; let laneR = 8;
    if (land) {
      // --- 가로: 상태 창 오른쪽이 가운데 줄 (미션 줄 → 던전 표시 → 보스 체력 → 알림)
      let colL = hudR.right + 8; let colR = vw - 8;
      let y = 6;
      if (!talking) {
        // 가방은 오른쪽에 위아래로 꽉 차게 뜬다 (☰·지도·미션 줄·조작 단추는 그동안 숨는다)
        if (bagOpen) { bag.style.bottom = '8px'; bag.style.right = '8px'; bag.style.maxHeight = px(vh - 14); }
        colR = (bagOpen ? bag.getBoundingClientRect().left : Math.min(menuR.left, mapE.getBoundingClientRect().left)) - 8;
        if (shown(q) && !bagOpen) {
          if (!q.classList.contains('closed')) {
            q.style.left = px(colL); q.style.right = px(vw - menuR.left + 8);
            if (q.getBoundingClientRect().bottom > mapE.getBoundingClientRect().top - 2) q.style.right = px(vw - colR); // 두 줄이 되면 지도 왼쪽까지만
          } else q.style.left = px(colL);
          y = q.getBoundingClientRect().bottom + 6;
        }
        // 알림 칩이 조이스틱까지 내려오면 가운데 줄로 올려 가로로 늘어놓는다
        if (joyR && chips.getBoundingClientRect().height > 2 && chips.getBoundingClientRect().bottom > joyR.top - 4) {
          chips.classList.add('row'); chips.style.top = px(y); chips.style.left = px(colL); chips.style.maxWidth = px(colR - colL);
          y = chips.getBoundingClientRect().bottom + 6;
        }
        // 훈련 목표는 가운데 줄 왼쪽에 세우고, 나머지는 그 오른쪽에
        if (shown(th)) { th.style.top = px(y); th.style.left = px(colL); colL = th.getBoundingClientRect().right + 8; }
        if (shown(dh)) { dh.style.top = px(y); dh.style.left = px((colL + colR) / 2); y = dh.getBoundingClientRect().bottom + 6; }
        if (shown(bb)) { bb.style.top = px(y); bb.style.left = px(colL); bb.style.width = px(colR - colL); bb.style.transform = 'none'; y = bb.getBoundingClientRect().bottom + 6; }
      } else {
        // 대화창은 상태 창 오른쪽에. 위에 알림 한 줄 자리는 남긴다 (자리는 아래에서 알림 높이에 맞춘다)
        dlg.style.left = px(colL); dlg.style.right = '8px';
      }
      laneTop = y; laneL = colL; laneR = vw - colR;
    } else {
      // --- 세로: 오른쪽 줄은 ☰ → 지도 → 미션. 그 아래가 보스 체력과 알림 줄
      if (talking) {
        // 대화 중엔 상태 창만 남는다. 알림은 상태 창 오른쪽, 대화창은 상태 창 아래까지만
        laneTop = hudR.top; laneL = hudR.right + 8;
      } else {
        let rb = mapE.getBoundingClientRect().bottom;
        if (shown(q) && !bagOpen) {
          // 미션 창이 조작 단추까지 내려오면 창 안에서 스크롤
          const lim = (tbR ? tbR.top : vh) - 8 - 80;
          const room = Math.round(lim - qb.getBoundingClientRect().top - 10);
          if (!q.classList.contains('closed')) { if (room < 60) q.classList.add('squeezed'); else qb.style.maxHeight = px(room); }
          rb = q.getBoundingClientRect().bottom;
        }
        let stack = Math.max(leftBottom, rb);
        if (shown(bb)) { bb.style.top = px(stack + 6); bb.style.left = '12px'; bb.style.width = px(vw - 24); bb.style.transform = 'none'; stack = bb.getBoundingClientRect().bottom; }
        laneTop = stack + 6;
      }
    }
    lane.style.top = px(laneTop); lane.style.left = px(laneL); lane.style.right = px(laneR);
    // 가로: 알림 줄이 길어져 오른쪽 조작 단추까지 내려오면 단추 왼쪽으로 좁히고, 그래도 가방 단추에 닿으면 가장 새 알림 하나만
    const laneBox = () => lane.getBoundingClientRect();
    if (talking) {
      // 대화 중: 알림은 가장 새 것 하나만 작게. 대화창은 알림(세로는 상태 창도) 아래까지만 커지고, 넘치면 안에서 스크롤
      lane.classList.add('tight');
      const lb = laneBox(); const top = Math.max(land ? 34 : hudR.bottom, lb.height > 2 ? lb.bottom : 0);
      dlg.style.maxHeight = px(vh - 8 - top - 8);
    } else if (land && bagOpen) {
      // 가로 + 가방: 알림은 조이스틱과 가방 사이 아래쪽에 하나만
      lane.classList.add('tight'); lane.style.top = 'auto'; lane.style.bottom = '8px';
      lane.style.left = px((joyR ? joyR.right : 0) + 8); lane.style.right = px(vw - colRight() + 8);
    } else {
      // 알림 줄이 길어져 조작 단추(세로는 가방 단추)까지 내려오면 그 옆으로 좁히고, 그래도 닿으면 가장 새 알림 하나만
      const hits = (e, pad = 4) => { if (!shown(e)) return false; const a = laneBox(); const b = e.getBoundingClientRect(); return a.height > 2 && a.left < b.right && a.right > b.left && a.bottom > b.top - pad && a.top < b.bottom; };
      const inv = $('invBtn');
      if (land) { if (hits(tb) && tbR.left - 8 - laneBox().left >= 180) lane.style.right = px(vw - tbR.left + 8); }
      else if (hits(inv)) lane.style.left = px(inv.getBoundingClientRect().right + 8);
      if (hits(inv) || hits(tb) || hits(joyE)) lane.classList.add('tight');
      if (hits(inv) || hits(tb) || hits(joyE)) lane.classList.add('tiny'); // 그래도 닿으면 큰 알림은 제목만
      // 그 뒤에 알림이 더 길어져도 아래 단추를 덮지 못하게 높이를 막아 둔다 (넘치면 오래된 알림부터 잘린다)
      const lb = laneBox(); let cap = vh - 6 - lb.top;
      for (const e of [inv, tb, joyE]) { if (!shown(e)) continue; const r = e.getBoundingClientRect(); if (lb.left < r.right && lb.right > r.left && r.bottom > lb.top) cap = Math.min(cap, r.top - 6 - lb.top); }
      lane.style.maxHeight = px(Math.max(30, cap));
    }
    // --- 가방: 가로는 오른쪽 서랍(위에서 잡음), 세로는 알림 두 줄 자리 아래 오른쪽 구석(조이스틱은 안 가린다)
    if (bagOpen && !land) {
      bag.style.bottom = '8px'; bag.style.right = '8px';
      bag.style.width = px(Math.max(200, Math.min(270, vw - 16, vw - 8 - ((joyR ? joyR.right : 0) + 8))));
      const lh = lane.getBoundingClientRect().height; // 알림 두 줄 자리는 늘 비워 두고, 큰 알림이 뜨면 그만큼 더 비킨다
      bag.style.maxHeight = px(Math.max(170, vh - 8 - (laneTop + Math.max(64, lh + 6))));
    }
    // --- 연속 타격 숫자: 세로는 오른쪽 가장자리, 가로는 조작 단추 바로 왼쪽. 알림 줄 아래
    if (shown(combo)) {
      const lb = laneBox(); const laneBottom = lb.height > 2 && lane.style.top !== 'auto' ? lb.bottom : laneTop;
      const limit = (land ? vh : (tbR ? tbR.top : vh)) - 8 - combo.offsetHeight;
      combo.style.top = px(Math.max(40, Math.min(limit, Math.max(vh * (land ? 0.34 : 0.4), laneBottom + 6))));
      if (land && tbR) combo.style.right = px(vw - tbR.left + 14);
      // 알림 줄이 거기까지 내려와 있으면 알림 줄을 숫자 왼쪽까지만
      const c = combo.getBoundingClientRect(); const l = laneBox();
      if (l.height > 2 && l.left < c.right && l.right > c.left && l.top < c.bottom && l.bottom > c.top && c.left - 6 - l.left >= 150) lane.style.right = px(vw - c.left + 6);
    }
    // --- 건물 놓기 안내: 조이스틱과 단추 사이에 들어가면 거기, 아니면 그 위
    if (shown(hint)) {
      const gapL = joyR ? joyR.right + 8 : 8; const gapR = tbR ? tbR.left - 8 : vw - 8;
      hint.style.left = px((gapL + gapR) / 2);
      if (gapR - gapL < 150) { hint.style.left = '50%'; hint.style.bottom = px(vh - Math.min(joyR ? joyR.top : vh, tbR ? tbR.top : vh) + 8); }
      else hint.style.maxWidth = px(gapR - gapL);
      if (hint.getBoundingClientRect().height > 150) { hint.style.left = '50%'; hint.style.maxWidth = ''; hint.style.bottom = px(vh - Math.min(joyR ? joyR.top : vh, tbR ? tbR.top : vh) + 8); }
    }
  }
  let wasPhone = false;
  function layoutHud() {
    const vw = window.innerWidth; const vh = window.innerHeight;
    const phone = isTouch && (vh <= 500 || vw <= 640);
    document.body.classList.toggle('ph', phone);
    if (phone) { wasPhone = true; layoutPhone(vw, vh); return; }
    if (wasPhone) { wasPhone = false; document.body.classList.remove('ph-land', 'ph-port'); for (const e of phoneBoxes()) clearBox(e); placeChips(); }
    const q = $('quests'); const qb = $('qBody'); const tb = document.querySelector('.tbtns');
    const dlg = $('dialog'); const bag = $('invPanel'); const dh = $('dunHud');
    const hudR = $('hud').getBoundingClientRect(); const mapR = document.querySelector('.map-wrap').getBoundingClientRect(); const menuR = $('menuBtn').getBoundingClientRect();
    // 0) 가로 폰: 미션 줄은 상태 창과 ☰ 단추 사이를 꽉 채운다 (두 줄이 되면 지도 왼쪽까지만)
    const bar = isTouch && vh <= 500;
    if (bar && shown(q) && !q.classList.contains('closed')) {
      q.style.left = `${Math.round(hudR.right + 8)}px`;
      q.style.right = `${Math.round(vw - menuR.left + 8)}px`;
      if (q.getBoundingClientRect().bottom > mapR.top - 2) q.style.right = `${Math.round(vw - Math.min(menuR.left, mapR.left) + 8)}px`;
    } else { q.style.left = ''; q.style.right = ''; }
    // 1) 미션 창: 화면 아래로 넘치거나 폰 조작 버튼·대화창을 덮지 않게, 넘치면 창 안에서 스크롤
    q.classList.remove('squeezed', 'tucked');
    if (shown(q) && !q.classList.contains('closed')) {
      const qr = q.getBoundingClientRect();
      let limit = vh - 12;
      for (const e of [isTouch ? tb : null, dlg]) {
        if (!shown(e)) continue;
        const t = e.getBoundingClientRect();
        if (t.left < qr.right - 2 && t.right > qr.left + 2 && t.bottom > qr.top + 30) limit = Math.min(limit, t.top - 8);
      }
      const room = Math.round(limit - qb.getBoundingClientRect().top - 10);
      if (room < 70) { // 자리가 없으면 잠깐 제목 줄만, 그래도 대화창에 걸치면 대화하는 동안 숨긴다
        q.classList.add('squeezed'); qb.style.maxHeight = '';
        if (shown(dlg)) { const a = q.getBoundingClientRect(); const d = dlg.getBoundingClientRect(); if (a.left < d.right - 2 && a.right > d.left + 2 && a.top < d.bottom - 2 && a.bottom > d.top + 2) q.classList.add('tucked'); }
      }
      else qb.style.maxHeight = `${room}px`;
    } else qb.style.maxHeight = '';
    // 2) 가방: PC·패드는 미션 창·지도 왼쪽으로 비키고, 폰은 ☰ 단추와 미션 창 아래까지만 커진다
    if (shown(bag)) {
      bag.style.right = ''; bag.style.bottom = ''; bag.style.maxHeight = '';
      const col = [q, document.querySelector('.map-wrap')].filter(shown).map((e) => e.getBoundingClientRect());
      const br = bag.getBoundingClientRect();
      if (!phone) {
        const hit = [...col, ...(isTouch && shown(tb) ? [tb.getBoundingClientRect()] : [])].filter((r) => hitBox(br, r));
        if (hit.length) {
          bag.style.right = `${Math.round(vw - Math.min(...hit.map((r) => r.left)) + 8)}px`;
          // 비킨 자리에 가방 단추·기술 칸이 있으면 그 위로 올린다
          const b2 = bag.getBoundingClientRect();
          const low = [$('invBtn'), $('skillbar')].filter(shown).map((e) => e.getBoundingClientRect()).filter((r) => hitBox(b2, r));
          if (low.length) { const up = Math.round(vh - Math.min(...low.map((r) => r.top)) + 8); bag.style.bottom = `${up}px`; bag.style.maxHeight = `${Math.max(150, Math.min(b2.height, vh - up - 58))}px`; } // 맨 위 알림 한 줄 자리는 남긴다
        }
      } else {
        let top = $('menuBtn').getBoundingClientRect().bottom + 6;
        if (vw <= 640) for (const r of col) if (r.left < br.right && r.right > br.left) top = Math.max(top, r.bottom + 6); // 세로 폰: 지도·미션 아래
        bag.style.maxHeight = `${Math.max(150, Math.round(br.bottom - top))}px`;
      }
    }
    // 3) 위쪽 가운데에 뜨는 것들(던전 표시 → 보스 체력 → 알림): 상태 창·미션 창에 닿으면 그 아래로, 서로도 차례로
    const ts = $('toasts');
    ts.style.left = ''; ts.style.width = ''; ts.style.minWidth = ''; ts.style.top = ''; ts.style.bottom = '';
    const ts0 = ts.getBoundingClientRect(); const tsTop = ts0.top < vh - ts0.bottom; // 좁은 화면의 알림은 아래쪽에 따로 뜬다
    if (tsTop) {
      const l = hudR.right + 8; let r2 = (shown(q) && !bar ? Math.min(mapR.left, q.getBoundingClientRect().left) : mapR.left) - 8;
      if (phone && shown(bag)) r2 = Math.min(r2, bag.getBoundingClientRect().left - 8);
      ts.style.left = `${Math.round((l + r2) / 2)}px`; ts.style.width = `${Math.round(Math.max(phone ? 130 : 200, Math.min(440, r2 - l)))}px`; ts.style.minWidth = '0';
    }
    let few = false;
    if (!tsTop && isTouch) { // 세로 폰: 알림은 가방 단추(열려 있으면 가방 창) 바로 위에
      const tops = [$('invBtn'), bag].filter(shown).map((e) => e.getBoundingClientRect().top);
      if (tops.length) ts.style.bottom = `${Math.round(vh - Math.min(...tops) + 8)}px`;
      if (shown(q)) { // 미션 창이 거기까지 내려와 있으면 그 왼쪽 빈자리로 좁힌다
        const qr = q.getBoundingClientRect(); const bot = ts.getBoundingClientRect().bottom; const w = Math.round(qr.left - 16);
        if (qr.bottom > bot - 150 && qr.top < bot && w >= 120) { ts.style.left = `${8 + w / 2}px`; ts.style.width = `${w}px`; ts.style.minWidth = '0'; few = true; }
      }
    }
    ts.classList.toggle('few', few); // 좁은 빈자리에서는 최근 알림 두 개만
    const fixedTop = [$('hud'), q, $('chips')];
    const stack = [];
    for (const e of [dh, $('bossBar'), ts]) {
      if (e !== ts && !shown(e)) continue;
      if (e === ts && !tsTop) continue;
      e.style.top = '';
      const r = e.getBoundingClientRect(); const h = e === ts ? Math.max(34, ts.querySelector('.coach')?.offsetHeight ?? 0) : r.height; let top = r.top; // 조작 안내 줄은 보통 알림보다 조금 크다
      for (let pass = 0; pass < 3; pass++) for (const o of [...fixedTop.filter(shown).map((x) => x.getBoundingClientRect()), ...stack]) if (o.width > 0 && o.left < r.right - 2 && o.right > r.left + 2 && o.top < top + h && o.bottom > top) top = o.bottom + 6;
      if (Math.abs(top - r.top) > 1) e.style.top = `${Math.round(top)}px`;
      if (e !== ts) stack.push({ left: r.left, right: r.right, top, bottom: top + h, width: r.width });
    }
    // 4) 가방이 위로 길어져 던전 표시·보스 체력에 닿으면 그 아래까지만
    if (shown(bag)) for (const e of [dh, $('bossBar')]) {
      if (!shown(e)) continue;
      const b = bag.getBoundingClientRect(); const o = e.getBoundingClientRect();
      if (hitBox(b, o)) bag.style.maxHeight = `${Math.max(150, Math.round(b.bottom - o.bottom - 8))}px`;
    }
  }
  if (window.ResizeObserver) { const ro = new ResizeObserver(queueLayout); for (const e of [$('quests'), $('qBody'), $('hud'), $('chips'), $('invPanel'), $('dunHud'), $('bossBar'), $('dialog'), $('lane'), $('toasts'), $('banner'), $('comboHud'), $('buildHint'), document.querySelector('.tbtns'), document.querySelector('.map-wrap')]) if (e) ro.observe(e); }
  window.addEventListener('resize', queueLayout);
  queueLayout();
  return {
    setText, toast, banner, addItem, has, canAfford, addCoins, updateHud, itemInfo, renderHotbar, useSlot, gearTexts, SLOT_BTN, SLOT_TBTN, cdShown, PANELS,
    togglePanel, panelOpen, shown, queueLayout, layoutHud,
  };
}
