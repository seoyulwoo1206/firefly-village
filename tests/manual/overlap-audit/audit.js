// 사용법: node audit.js <tag> <w>x<h>[,<w>x<h>...] [scenarioFilter]
const fs = require('fs');
const path = require('path');
const { launch, openGame, collect } = require('./lib');

const tag = process.argv[2] || 'before';
const vps = (process.argv[3] || '390x844').split(',').map((s) => s.split('x').map(Number));
const filter = process.argv[4] ? new RegExp(process.argv[4]) : null;
const OUT = path.join(__dirname, 'shots', tag);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 페이지 안에서 쓰는 도우미
const HELPERS = () => {
  const g = window.__game; const s = g.save; const $ = (id) => document.getElementById(id);
  window.__t = {
    rich() {
      $('help')?.classList.add('hidden');
      s.level = 14; s.coins = 123456; s.registered = true; s.skills = ['spin', 'bolt']; s.xp = 40; s.day = 12; s.hp = 180; s.energy = 120;
      Object.assign(s.inventory, { 나무: 120, 돌: 88, '빛나는 수정': 14, '고대 목재': 9, 이끼: 21, '끈적 젤리': 33, '낡은 톱니': 12, '불씨 광석': 7, '서리 결정': 5, '은빛 송어': 4, '무지개 붕어': 2, '회복 물약': 6, 도토리빵: 12, '꿀 도넛': 3, 꼬치: 2, 꽃다발: 2, '귀환 깃털': 1, 당근: 5, 방울버섯: 8, 진주: 3 });
      s.buffs = { atk: { id: 'atk', val: 0.2, until: s.day + 5, icon: '💪' }, xp: { id: 'xp', val: 0.2, until: s.day + 5, icon: '📖' } };
      for (const k of Object.keys(s.stats)) s.stats[k].lv = 6;
      s.intro = { ...(s.intro || {}), pet: true, event: true, treasure: true, stars: true }; // 새 재미(펫·행사·보물)도 열린 상태로
      s.tools.sword = 2; s.tools.axe = 1; s.tools.armor = 1;
      // 이웃 부탁 3개
      const ids = Object.keys(s.npcs);
      s.npcs[ids[0]].quest = { kind: 'fetch', item: '빛나는 수정', qty: 3, reward_coins: 30 };
      s.npcs[ids[1]].quest = { kind: 'deliver', to: ids[3], thing: '손으로 쓴 편지', qty: 1, reward_coins: 18 };
      s.npcs[ids[2]].quest = { kind: 'fetch', item: '무지개 붕어', qty: 4, reward_coins: 40 };
      try { g.ensureBounties(); } catch (e) { console.error('bounty', e); }
      g.sim(0.2); g.renderQuests(); g.layoutHud();
      // 폰 기술 단추 잠금 풀기 반영
      for (const [id, sk] of [['tSpin', 'spin'], ['tBolt', 'bolt']]) $(id)?.classList.remove('locked');
    },
    closeAll() {
      for (const id of ['invPanel', 'buildPanel', 'placePanel', 'ferryPanel', 'villaPanel', 'statPanel', 'mapPanel']) $(id).classList.add('hidden');
      if (!$('dialog').classList.contains('hidden')) $('dClose').click();
      if ($('settings').open) $('settings').close();
      if ($('loginDlg').open) $('loginDlg').close();
      if ($('menuRow').classList.contains('open')) $('menuBtn').click();
      try { g.cancelGhost(); } catch (e) { /* */ }
      try { if (g.pv.open) g.closePreview(); } catch (e) { /* */ }
      $('help')?.classList.add('hidden');
      $('toasts').replaceChildren(); $('banner').classList.add('hidden');
      g.sim(0.1); g.layoutHud();
    },
    toasts(n = 3) {
      const msgs = ['📋 할 일에 추가했어요: 포리 할머니 · 빛나는 수정 3개 구해다 주기', '🪵 나무 +3', '⚡ 기운이 없어요. 뭘 좀 먹거나 자고 와요.', '🏃 계속 달리기 켬'];
      for (let i = 0; i < n; i++) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = msgs[i % msgs.length]; e.style.animation = 'none'; $('toasts').appendChild(e); }
      g.layoutHud();
    },
  };
};

// 장면: [이름, 준비 함수(page)]
const S = [];
const sc = (name, fn, opts = {}) => S.push({ name, fn, ...opts });
const ev = (page, f, a) => page.evaluate(f, a);

sc('01-city-new', async (p) => { /* 처음 켠 화면 (도움말 포함) */ }, { fresh: true });
sc('02-city-rich', async (p) => { await ev(p, () => { __t.rich(); __t.closeAll(); }); });
sc('03-city-chips-toasts', async (p) => {
  await ev(p, () => { const g = __game; __t.closeAll(); g.setPin({ x: g.PLACES.guild.x, z: g.PLACES.guild.z, name: g.PLACES.guild.name, emoji: g.PLACES.guild.emoji }); if (!g.camLock) g.toggleCamLock(); g.sim(0.2); __t.toasts(3); });
});
sc('04-city-banner', async (p) => { await ev(p, () => { __t.closeAll(); __game.gainXp(99999); __game.sim(0.05); __t.toasts(2); }); });
sc('05-quests-closed', async (p) => { await ev(p, () => { __t.closeAll(); document.getElementById('qToggle').click(); __game.layoutHud(); }); }, { after: (p) => ev(p, () => { document.getElementById('qToggle').click(); }) });
sc('06-bag', async (p) => { await ev(p, () => { __t.closeAll(); __game.togglePanel('invPanel', true); __game.sim(0.1); __game.layoutHud(); }); });
sc('07-bag-toasts', async (p) => { await ev(p, () => { __t.toasts(3); }); });
sc('08-menu', async (p) => { await ev(p, () => { __t.closeAll(); document.getElementById('menuBtn').click(); __game.sim(0.1); }); });
sc('09-shop-smith', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); g.setHour(12); const P = g.PLACES.smith; g.teleport('city', P.x, P.z); g.sim(0.1); g.openPlace('smith'); g.sim(0.1); }); });
sc('10-shop-clothes', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); const id = 'tailor'; const P = g.PLACES[id]; g.teleport('city', P.x, P.z); g.sim(0.1); g.openPlace(id); g.sim(0.1); }); });
sc('11-shop-guild', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); const P = g.PLACES.guild; g.teleport('city', P.x, P.z); g.sim(0.1); g.openPlace('guild'); g.sim(0.1); }); });
sc('12-stat', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); g.togglePanel('statPanel', true); g.sim(0.1); }); });
sc('13-build-list', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); g.togglePanel('buildPanel', true); g.sim(0.1); }); });
sc('14-map', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); g.togglePanel('mapPanel', true); g.sim(0.1); }); });
sc('15-dialog', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); const n = g.residents.list[0]; g.teleport('city', n.x + 1.5, n.z + 1.5); g.sim(0.1); g.openDialog(n); g.sim(0.3); }); await sleep(1500); await ev(p, () => { __game.sim(0.2); __game.layoutHud(); }); });
sc('16-dialog-toast-banner', async (p) => { await ev(p, () => { __t.toasts(2); __game.gainStat('str', 99999); __game.sim(0.05); }); });
sc('17-dialog-type', async (p) => { await ev(p, () => { document.getElementById('toasts').replaceChildren(); document.getElementById('banner').classList.add('hidden'); document.getElementById('dTypeBtn').click(); __game.sim(0.1); }); });
sc('18-settings', async (p) => { await ev(p, () => { __t.closeAll(); document.getElementById('settingsBtn').click(); document.getElementById('keysBox').open = true; }); });
sc('19-login', async (p) => { await ev(p, () => { __t.closeAll(); document.getElementById('loginDlg').showModal(); }); });
sc('20-help', async (p) => { await ev(p, () => { __t.closeAll(); document.getElementById('help')?.classList.remove('hidden'); }); });
sc('21-night-quests', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); g.teleport('city', 0, 2); g.setHour(22); g.sim(0.2); g.renderQuests(); g.layoutHud(); }); });
sc('22-preview', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); g.setHour(12); document.getElementById('buildBtn').click(); g.sim(0.1); const b = document.querySelector('#buildList .build-item'); b && b.click(); g.sim(0.1); }); await sleep(600); });
sc('23-build-ghost', async (p) => { await ev(p, () => { const g = __game; if (g.pv.open) g.closePreview(true); g.sim(0.2); g.layoutHud(); }); await sleep(300); });
sc('24-parkour', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); g.teleport('city', g.parkour.start.x, g.parkour.start.z); g.sim(0.1); g.pk.on = true; g.pk.t = 83.4; g.pk.cp = 3; g.sim(0.1); __t.toasts(1); }); }, { after: (p) => ev(p, () => { __game.pk.on = false; document.getElementById('pkHud').classList.add('hidden'); }) });
sc('25-car', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); g.teleport('city', g.car.x + 2, g.car.z); g.sim(0.1); g.startRide('car'); g.sim(0.3); }); }, { after: (p) => ev(p, () => { try { __game.endRide(); } catch (e) { /* */ } __game.sim(0.1); }) });
sc('26-minigame', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); const P = g.PLACES.gym || Object.values(g.PLACES)[0]; g.teleport('city', P.x, P.z); g.sim(0.1); g.openPlace(P.id); g.sim(0.1); const b = [...document.querySelectorAll('#placeBody .shop-item')].find((x) => !x.disabled); b && b.click(); g.sim(0.1); }); await sleep(500); }, { reload: true });

// 던전
sc('30-dungeon', async (p) => { await ev(p, () => { __t.rich(); __t.closeAll(); const g = __game; g.enterDungeon(Object.keys(g.save.dun)[0] || 'sewer', 1); g.sim(0.5); g.layoutHud(); }); await sleep(400); await ev(p, () => { __game.sim(0.3); __t.toasts(2); }); }, { fresh2: true });
sc('31-dungeon-bag', async (p) => { await ev(p, () => { __game.togglePanel('invPanel', true); __game.sim(0.1); __game.layoutHud(); }); });
sc('32-dungeon-combo-boss', async (p) => { await ev(p, () => { const g = __game; __t.closeAll(); const $ = (id) => document.getElementById(id); $('bossBar').classList.remove('hidden'); $('bossName').textContent = '👑 불씨 광산의 주인 이글이글 대장'; $('comboHud').classList.remove('hidden'); $('comboHud').textContent = '12'; g.layoutHud(); __t.toasts(2); }); }, { after: (p) => ev(p, () => { document.getElementById('bossBar').classList.add('hidden'); document.getElementById('comboHud').classList.add('hidden'); }), reload: true });
sc('33-training', async (p) => { await ev(p, () => { __t.rich(); __t.closeAll(); const g = __game; g.enterDungeon('arena', 1, { train: 'sword' }); g.sim(0.5); g.layoutHud(); }); await sleep(400); await ev(p, () => { __game.sim(0.5); __t.toasts(1); }); }, { reload: true });

// 탈것·섬
sc('40-ferry-panel', async (p) => { await ev(p, () => { __t.rich(); __t.closeAll(); const g = __game; const D = g.ALL_DOCKS.find((d) => d.id === 'main') || g.ALL_DOCKS[0]; g.teleport('city', D.x ?? D.boat.x, D.z ?? D.boat.z); g.sim(0.1); g.openFerry(D); g.sim(0.1); }); });
sc('41-sail', async (p) => { await ev(p, () => { const g = __game; const D = g.ALL_DOCKS.find((d) => d.id === 'main') || g.ALL_DOCKS[0]; g.startSail(D); g.sim(0.5); __t.toasts(1); g.layoutHud(); }); await sleep(300); });
sc('42-sail-race', async (p) => { await ev(p, () => { const g = __game; g.seaRace.on = true; g.seaRace.t = 42.1; g.seaRace.next = 3; g.sim(0.1); g.layoutHud(); }); }, { reload: true });
sc('43-plane', async (p) => { await ev(p, () => { __t.rich(); __t.closeAll(); const g = __game; const D = g.ALL_DOCKS.find((d) => d.id === 'main') || g.ALL_DOCKS[0]; g.startPlane(D); g.keys && (g.keys.w = true); g.sim(6); __t.toasts(1); g.layoutHud(); }); await sleep(300); }, { reload: true });
sc('44-voyage', async (p) => { await ev(p, () => { __t.rich(); __t.closeAll(); const g = __game; const D = g.ALL_DOCKS.find((d) => d.id === 'main') || g.ALL_DOCKS[0]; const T = g.ALL_DOCKS.find((d) => d.id !== D.id); g.startVoyage(D, T); g.sim(1.5); g.layoutHud(); }); await sleep(300); }, { reload: true });
sc('45-villa-panel', async (p) => { await ev(p, () => { __t.rich(); __t.closeAll(); const g = __game; const d = g.villa.doorPos; g.teleport('city', d.x, d.z + 1.5); g.sim(0.1); g.togglePanel('villaPanel', true); g.sim(0.1); }); }, { reload: true });
sc('46-starview', async (p) => { await ev(p, () => { __t.closeAll(); const g = __game; g.setHour(22); g.sim(0.1); g.stargaze(); }); await sleep(1500); });

sc('47-dive', async (p) => { await ev(p, () => { __t.closeAll(); const g = __game; g.setHour(12); const D = g.ALL_DOCKS.find((d) => d.id === 'main') || g.ALL_DOCKS[0]; g.startSail(D); g.sim(0.3); g.sail.x = g.REEF.x; g.sail.z = g.REEF.z; g.sim(0.2); g.startDive(); }); await sleep(1800); await ev(p, () => { __game.sim(0.5); __game.layoutHud(); }); }, { fresh2: true, reload: true });
sc('48-funride', async (p) => { await ev(p, () => { __t.closeAll(); const g = __game; const r = g.isles.rides[0]; g.teleport('city', r.board.x, r.board.z); g.sim(0.1); g.startFunRide(r); g.sim(2); g.layoutHud(); }); await sleep(300); }, { reload: true });
sc('49-dialog-long-offer', async (p) => { await ev(p, () => { __t.closeAll(); const g = __game; const $ = (id) => document.getElementById(id); g.setHour(12); const n = g.residents.list[1]; g.teleport('city', n.x + 1.5, n.z + 1.5); g.sim(0.1); g.openDialog(n); g.sim(0.3); }); await sleep(1500); await ev(p, () => { const $ = (id) => document.getElementById(id); $('dLine').textContent = '어머, 마침 잘 왔구나! 요즘 빵집 오븐이 말썽이라 걱정이 이만저만이 아니란다. 불씨 광석이 조금만 있으면 고칠 수 있을 텐데, 혹시 구해다 줄 수 있겠니? 답례는 넉넉히 하마.'; $('dQuest').classList.remove('hidden'); $('dQuest').classList.add('offer'); $('dQuestText').textContent = '📋 부탁: 불씨 광석 4개 구해다 주기 → ✨40 (광산 던전에서 캘 수 있어요)'; document.querySelector('.d-ask').classList.remove('hidden'); __game.sim(0.1); __game.layoutHud(); __t.toasts(1); }); }, { reload: true });

// 나중에 들어온 창들: 기술·펫·보물 도감·행사 달력, 편지, 던전 조작 안내
sc('50-skill-panel', async (p) => { await ev(p, () => { __t.rich(); __t.closeAll(); __game.skills.toggle(true); __game.sim(0.1); }); }, { reload: true });
sc('51-pet-panel', async (p) => { await ev(p, () => { __t.closeAll(); __game.pets.open(); __game.sim(0.1); }); });
sc('52-treasure-panel', async (p) => { await ev(p, () => { __t.closeAll(); __game.treasure.toggle(true); __game.sim(0.1); }); });
sc('53-event-panel', async (p) => { await ev(p, () => { __t.closeAll(); __game.events.toggle(true); __game.sim(0.1); }); });
sc('54-egg-letter', async (p) => { await ev(p, () => { __t.closeAll(); __game.eggs.openLetter(); __game.sim(0.1); __t.toasts(1); }); }, { after: (p) => ev(p, () => { try { __game.eggs.closeLetter(); } catch (e) { /* */ } }) });
sc('55-dungeon-coach', async (p) => { await ev(p, () => { __t.closeAll(); const g = __game; g.save.tips = ['move', 'talk']; g.enterDungeon(Object.keys(g.save.dun)[0] || 'cave', 1); g.sim(3); g.layoutHud(); }); await sleep(400); await ev(p, () => { __game.sim(0.3); __t.toasts(2); }); }, { reload: true });
sc('56-dungeon-boss-coach-banner', async (p) => { await ev(p, () => { const g = __game; const $ = (id) => document.getElementById(id); $('bossBar').classList.remove('hidden'); $('bossName').textContent = '👑 불씨 광산의 주인 이글이글 대장'; $('comboHud').classList.remove('hidden'); $('comboHud').textContent = '12'; g.gainXp(99999); g.sim(0.05); g.layoutHud(); }); }, { reload: true });

(async () => {
  const b = await launch();
  const report = {};
  for (const [w, h] of vps) {
    const vp = `${w}x${h}`; const dir = path.join(OUT, vp); fs.mkdirSync(dir, { recursive: true });
    report[vp] = {};
    let cur = null; let richNext = false;
    const fresh = async () => {
      if (cur) await cur.ctx.close();
      cur = await openGame(b, { w, h });
      await cur.page.waitForFunction(() => window.__game && !document.getElementById('loading'), null, { timeout: 120000 });
      await cur.page.evaluate(HELPERS);
      if (richNext) await cur.page.evaluate(() => { __t.rich(); __t.closeAll(); });
      richNext = true;
    };
    await fresh();
    let needReload = false;
    for (const s of S) {
      if (filter && !filter.test(s.name)) continue;
      try {
        if (needReload || s.fresh2) { await fresh(); needReload = false; }
        await s.fn(cur.page);
        await sleep(250);
        await cur.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const r = await collect(cur.page);
        await cur.page.screenshot({ path: path.join(dir, `${s.name}.png`) });
        report[vp][s.name] = { pairs: r.pairs, cut: r.cut, boxes: r.boxes };
        if (s.after) await s.after(cur.page);
        if (s.reload) needReload = true;
      } catch (e) {
        report[vp][s.name] = { error: String(e).slice(0, 300) };
        needReload = true;
      }
      if (cur.errors.length) { report[vp][s.name] = { ...(report[vp][s.name] || {}), errors: cur.errors.splice(0) }; }
    }
    if (cur) await cur.ctx.close();
    fs.writeFileSync(path.join(OUT, `report-${vp}.json`), JSON.stringify(report[vp], null, 1));
    console.log('done', vp);
  }
  await b.close();
})();
