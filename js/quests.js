// 미션: 장 미션 줄(필수·선택), 오늘의 이야기, 이웃의 부탁, 길드 의뢰, 그리고 오른쪽 위 미션 창.
// 미션 내용(무엇을 하는지)은 js/chapters.js·js/missions.js·js/data.js에 있고, 여기는 그것을 세고 보여 주는 쪽이다.
// main.js에서 떼어 냈다. 게임 쪽에서 필요한 것은 G로 받는다: 늘 같은 것은 아래에서 이름으로 꺼내 쓰고,
// 게임 도중에 바뀌거나 나중에 만들어지는 것(주민, 섬, 지금 하는 일 등)은 쓸 때마다 G.이름으로 읽는다.
import * as THREE from '../vendor/three.mjs';
import { heightAt, SEA_Y, SKY, nearestHarbor, landOf, islandById } from './world.js';
import { PLACES } from './city.js';
import { ICON, RANKS, DUNGEONS, QUESTS, ITEM_SOURCE } from './data.js';
import { writeStory, GameAIError } from './ai.js';
import { OBJ_BY_KEY, SPOTS as VISIT_SPOTS, SPOT_BY_ID, VISIT_R, rollBounties, npcQuestText, bookStory, storyFromAI, storyObjectives, storyReward } from './missions.js';
import { bonusText } from './bonds.js';
import { sfx } from './sfx.js';
import { CHAPTERS, FINALE, INTROS, ROLE_ICON, ROLE_NAME, CH_BOSS_OF, DUNE_TREASURES, buildQuestLine, chapterOf, fliesBack } from './chapters.js';
import { VILLA_ISLE } from './villa.js';
import { $, el, isTouch } from './dom.js';
import { store, save, persist } from './save.js';

export function createQuests(G) {
  const {
    sir, aiShared, seeded, village, colliders, nodes, VILLA_I, GATE_SPOT, run, P, cam, lp, above, placed, burst, setText, toast, banner, addItem, has,
    queueLayout, gainXp, basePower, recPower, refreshFlies, nightRow, pushOut, finderList, setPin, guideTodo,
  } = G;
  // ================= 퀘스트 =================
  const BOSS_OF = { golem: 'moss', 'slime:king': 'sewer', 'golem:magma': 'ember', 'spider:queen': 'frost', 'wisp:keeper': 'light', 'beetle:stag': 'root', 'golem:crystal': 'crystal', ...CH_BOSS_OF };
  // v5.30 미션은 레벨 구간 네 개(장)로 나뉜다 (js/chapters.js). 필수 줄(QLINE.MAIN)은 지금 장에서 아직 안 끝낸 앞의 3개 중에 골라서 하고,
  // 예전 미션 가운데 필수에서 빠진 것은 선택 미션(QLINE.SIDE)으로 남는다. 고른 미션이 길 안내를 받는다.
  const OPEN_N = 3;
  const QLINE = buildQuestLine(QUESTS, 450); // 4장 "전투력 올리기" 목표. 구름 신전 권장(875)은 높아서, 가장 좋은 검·갑옷에 능력치 8쯤이면 닿는 값으로
  for (const q of QLINE.SIDE) if (typeof q.obj === 'string') q.obj = OBJ_BY_KEY[q.obj];
  const qx = { treasure: null, events: null }; // 미션 진행도를 읽어 올 곳 (세상을 다 지은 뒤에 채운다)
  // 예전부터 하던 사람이 이미 지나온 장(보스와 칭호를 끝낸 장)에 남은 새 미션은 save.quest.late에 적어 두고 선택 미션처럼 보여 준다 (장은 넘어간 것으로 친다)
  const isLate = (q) => Boolean(save.quest.late?.includes(q.id));
  const passed = () => (save.quest.late?.length ? [...save.quest.done, ...save.quest.late] : save.quest.done);
  const curChapter = () => chapterOf(QLINE.MAIN, passed());
  const mainOpen = () => { const ch = curChapter(); const ps = passed(); return ch ? QLINE.MAIN.filter((q) => q.ch === ch && !ps.includes(q.id)).slice(0, OPEN_N) : []; };
  const sideOpen = () => { const ch = curChapter() ?? 99; return [...QLINE.MAIN.filter((q) => isLate(q) && !save.quest.done.includes(q.id)), ...QLINE.SIDE.filter((q) => q.ch <= ch && !save.quest.done.includes(q.id))]; };
  function openQuests() { const list = mainOpen(); const sq = storyQuest(); if (sq) list.push(sq); return list; }
  // 진행도를 세고 완료를 확인하는 미션: 열린 필수 + 선택 + 오늘의 이야기
  function activeQuests() { return [...openQuests(), ...sideOpen()]; }
  function currentQuest() { const open = openQuests(); return open.find((q) => q.id === save.quest.pick) ?? sideOpen().find((q) => q.id === save.quest.pick) ?? open[0] ?? null; }
  // 네 가지 새 재미(행사·펫·보물·별자리)를 이미 소개했는지. 소개 미션이 열리거나, 이미 써 본 사람이면 true
  const introduced = (k) => Boolean(save.intro?.[k]);
  function pickQuest(id) { save.quest.pick = id; sfx.pickup(); renderQuests(); const q = currentQuest(); if (q) questIntro(q); persist(); }
  function questProgress(q) {
    if (q.story) return save.quest.progs.story ?? 0;
    if (q.type === 'rank') return save.rank;
    if (q.type === 'friends') return Object.values(save.npcs).filter((n) => n.friendship >= 4).length;
    if (q.type === 'floor') return save.dun[q.target]?.best ?? 0;
    if (q.type === 'meet') return save.met.length;
    if (q.type === 'island') return save.isles.seen.length;
    if (q.type === 'villa') return save.villa.lv;
    if (q.type === 'do' && q.target === 'register') return save.registered ? 1 : 0;
    if (q.type === 'build' && placed.length) return q.need;
    if (q.type === 'buildCustom' && placed.some((b) => b.rec.id.startsWith('custom'))) return q.need;
    if (q.type === 'learn') return save.skills.length;
    if (q.type === 'outfit') return save.outfits.length - 1 + save.closet.filter((id) => !G.WEAR_BY_ID[id]?.earn).length;
    if (q.type === 'kill' && BOSS_OF[q.target] && save.dun[BOSS_OF[q.target]]?.cleared) return q.need;
    // v5.30 장 미션: 저장된 값에서 바로 읽는다 (이미 해 둔 사람은 자동으로 끝난다)
    if (q.type === 'pet') return save.pets?.list?.length ?? 0;
    if (q.type === 'treasure') return qx.treasure?.count() ?? 0;
    if (q.type === 'treasureAt') return DUNE_TREASURES.filter((id) => save.treasure?.found?.[id]).length;
    if (q.type === 'constel') return save.constel?.length ?? 0;
    if (q.type === 'gear') return save.tools.sword + save.tools.armor;
    if (q.type === 'loadout') return (save.loadout ?? []).filter(Boolean).length;
    if (q.type === 'power') return basePower();
    if (q.type === 'isleSeen') return save.isles.seen.includes(q.target) ? q.need : 0;
    if (q.type === 'chestAt') return save.isles.chest[q.target] ? q.need : 0;
    if (q.type === 'event') return Math.max(save.quest.progs[q.id] ?? 0, qx.events?.total() ? 1 : 0);
    if (q.type === 'ride') return Math.max(save.quest.progs[q.id] ?? 0, save.isles.rideDay ? 1 : 0);
    return save.quest.progs[q.id] ?? 0;
  }
  const evMatch = (want, type, target) => want == null || want === target || (type === 'kill' && typeof target === 'string' && !want.includes(':') && target.split(':')[0] === want);
  function questEvent(type, target = null, qty = 1) {
    bountyEvent(type, target, qty);
    npcTaskEvent(type, target, qty);
    for (const q of activeQuests()) if (q.type === type && evMatch(q.target ?? null, type, target)) save.quest.progs[q.id] = (save.quest.progs[q.id] ?? 0) + qty;
    checkQuestDone();
  }
  let questLock = false;
  function checkQuestDone() {
    const q = activeQuests().find((o) => questProgress(o) >= o.need);
    if (q?.story && !questLock) { advanceStory(); renderQuests(); return; }
    if (q && !questLock) {
      questLock = true;
      const wasPick = currentQuest()?.id === q.id;
      const r = q.reward;
      save.coins += r.coins ?? 0;
      for (const [k, v] of Object.entries(r.items ?? {})) addItem(k, v, true);
      sfx.quest();
      banner(save.name ? `✅ ${sir()}미션 완료!` : `✅ 미션 완료! ${q.title}`, `${save.name ? `${q.title} · ` : ''}✨+${r.coins ?? 0}${r.xp ? ` · ⭐+${r.xp}` : ''}${Object.keys(r.items ?? {}).map((k) => ` · ${ICON[k] ?? ''}${k}`).join('')}`, 'win');
      burst(above(1.5), '#9be89a', 22, 6);
      const ch0 = curChapter();
      save.quest.done.push(q.id); delete save.quest.progs[q.id];
      save.quest.idx = save.quest.done.length;
      if (wasPick) save.quest.pick = null;
      questLock = false;
      if (r.xp) setTimeout(() => gainXp(r.xp), 900);
      // 장의 보스를 잡으면 길잡이 반딧불 한 마리가 돌아온다. 장이 끝나면 다음 장(또는 마지막 장면)
      const C = q.side ? null : CHAPTERS[q.ch - 1];
      if (C && q.role === 'boss') { storySay(`🔆 ${C.fly}가 돌아왔어요! (${fliesBack(QLINE.MAIN, save.quest.done)}/${CHAPTERS.length})`, C.back, 'win'); refreshFlies(true); }
      const ch1 = curChapter();
      if (!q.side && ch1 !== ch0) { if (ch1) chapterCheck(); else storySay(FINALE.title, FINALE.sub, 'win'); }
      const next = currentQuest();
      if (next && wasPick && ch1 === ch0 && !(C && q.role === 'boss')) setTimeout(() => questIntro(next), 2800);
      persist();
      setTimeout(checkQuestDone, 1500); // 이미 조건을 채운 다른 미션
    }
    renderQuests();
  }
  function goalPos() {
    if (G.job) return { x: G.job.x, z: G.job.z };
    const t = questTarget();
    return t ? { x: t.x, z: t.z } : null;
  }
  // 미션을 어디서 하는지: 가게·던전 입구, 아니면 가장 가까운 주민·나무, 집터
  function gateWhere(id) { const g = GATE_SPOT[id]; const T = DUNGEONS[id]; return g ? { x: g.x, z: g.z, name: T.name, emoji: T.emoji, lock: save.level < T.lv ? T.lv : 0, rec: recPower(T.lv) } : null; }
  function nearestNpc(skip = () => false) {
    const { x, z } = lp(); let best = null; let bd = Infinity;
    for (const n of G.residents.list) { if (n.state === 'inside' || skip(n)) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
    return best ? { x: best.x, z: best.z, name: `가까운 주민 ${best.name}`, emoji: best.emoji, track: () => best } : null;
  }
  function nearestNode(want) {
    const { x, z } = lp(); let best = null; let bd = Infinity;
    for (const n of nodes) { if (!n.alive || n.area !== 'city' || n.type !== want) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
    return best ? { x: best.x, z: best.z, name: want === 'tree' ? '가까운 나무' : '가까운 바위', emoji: want === 'tree' ? '🌳' : '🪨' } : null;
  }
  const MAIN_DUNS = ['moss', 'sewer', 'root', 'ember', 'frost', 'crystal', 'light']; // 큰 섬 던전 (쉬운 것부터)
  // v5.3 목표(js/missions.js OBJ)를 어디서 하는지
  function objWhere(o) {
    const w = o?.where; if (!w || !G.residents) return null;
    if (w.gate) {
      const open = MAIN_DUNS.filter((id) => DUNGEONS[id].lv <= save.level);
      if (w.gate !== '*') return gateWhere(open.find((id) => DUNGEONS[id].mobs.some(([m]) => m.split(':')[0] === w.gate)) ?? MAIN_DUNS.find((id) => DUNGEONS[id].mobs.some(([m]) => m.split(':')[0] === w.gate)) ?? 'moss');
      return gateWhere([...open].reverse().find((id) => recPower(DUNGEONS[id].lv) <= basePower()) ?? 'moss');
    }
    if (w.dungeon) return gateWhere(w.dungeon);
    if (w.place && PLACES[w.place]) { const p = PLACES[w.place]; return { x: p.x, z: p.z, name: p.name, emoji: p.emoji }; }
    if (w.spot) { const sp = SPOT_BY_ID[w.spot]; return { x: sp.x, z: sp.z, name: sp.name, emoji: sp.emoji }; }
    if (w.harbor) { const p = lp(); const H = nearestHarbor(p.x, p.z); return { x: H.land.x, z: H.land.z, name: H.name, emoji: '⛵' }; } // 가장 가까운 항구
    if (w.find) { const it = finderList().find((i) => i.name === w.find); if (!it) return null; const pp = it.track ? it.track() : it; return { x: pp.x, z: pp.z, name: it.name, emoji: it.emoji, track: it.track }; }
    if (w.npc) { const n = G.residents.list.find((r) => r.id === w.npc); return n ? { x: n.x, z: n.z, name: n.name, emoji: n.emoji, track: () => n } : null; }
    if (w.npcAny) return nearestNpc();
    if (w.node) return nearestNode(w.node);
    return null;
  }
  function questTarget(q = currentQuest()) {
    if (!q || !G.residents) return null;
    if (q.obj) return objWhere(q.obj);
    const { x, z } = lp();
    if (q.isle) { const t = isleWhere(q, x, z); if (t) return t; }
    if (q.type === 'pet' && G.pets) return { x: G.pets.SH.x, z: G.pets.SH.z + 3, name: '꼬리별 쉼터', emoji: '🐾' };
    if (q.type === 'constel') { const sp = SPOT_BY_ID.scope; return { x: sp.x, z: sp.z, name: sp.name, emoji: sp.emoji }; }
    if (q.type === 'loadout') { const p = PLACES.dojo; return { x: p.x, z: p.z, name: p.name, emoji: p.emoji }; }
    if (q.type === 'treasure' && qx.treasure) { const t = nearestTreasure((u) => u.set === 'city') ?? nearestTreasure(); if (t) return t; }
    if (q.type === 'event' && qx.events) { const t = eventWhere(); if (t) return t; }
    if (q.goal?.startsWith('gate:')) return gateWhere(q.goal.slice(5));
    if (q.goal && PLACES[q.goal]) { const p = PLACES[q.goal]; return { x: p.x, z: p.z, name: p.name, emoji: p.emoji }; }
    if (q.type === 'meet' || q.type === 'friends') return nearestNpc((n) => (q.type === 'meet' && save.met.includes(n.id)) || (q.type === 'friends' && save.npcs[n.id].friendship >= 4));
    if (q.type === 'gather') return nearestNode(q.target === '돌' ? 'rock' : 'tree');
    if (q.type === 'build' || q.type === 'buildCustom') return { x: 36, z: 14, name: '내 집터', emoji: '🔨' };
    const H = nearestHarbor(x, z);
    if (q.type === 'island' || q.type === 'isleChest') return { x: H.land.x, z: H.land.z, name: H.name, emoji: '⛵' };
    if (q.type === 'villa') { const d = G.villa.doorPos; return landOf(x, z) === VILLA_ISLE ? { x: d.x, z: d.z, name: '내 별장', emoji: '🏝️' } : { x: H.land.x, z: H.land.z, name: `${H.name} → 🏝️ ${VILLA_I.name}`, emoji: '⛵' }; }
    if (q.type === 'learn') { const p = PLACES.dojo; return { x: p.x, z: p.z, name: p.name, emoji: p.emoji }; }
    return null;
  }
  // v5.30 장 미션의 "어디": 그 섬에 있지 않으면 가까운 항구부터, 섬에 닿으면 할 일이 있는 자리
  function isleWhere(q, x, z) {
    if (q.isle === 'sky') return { x: SKY.x, z: SKY.z, name: `비행기로 ${SKY.name}`, emoji: SKY.emoji };
    const I = islandById(q.isle); if (!I) return null;
    if (landOf(x, z) !== q.isle) return { x: I.land.x, z: I.land.z, name: `배 타고 ${I.name}`, emoji: I.emoji }; // 길 안내가 가까운 항구부터 이어 준다
    if (q.type === 'ride' && G.isles?.rides?.length) { const R = [...G.isles.rides].sort((u, v) => Math.hypot(u.board.x - x, u.board.z - z) - Math.hypot(v.board.x - x, v.board.z - z))[0]; return { x: R.board.x, z: R.board.z, name: R.name, emoji: R.emoji }; }
    if (q.type === 'chestAt') { const c = G.isles?.chests?.find((k) => k.id === q.target); if (c) return { x: c.x, z: c.z, name: '섬 보물 상자', emoji: '🎁' }; }
    if (q.type === 'treasureAt') return nearestTreasure((u) => DUNE_TREASURES.includes(u.id));
    return null;
  }
  // 아직 못 찾은 보물 가운데 가장 가까운 것의 "근처" (정확한 자리는 안 알려 준다)
  function nearestTreasure(ok = () => true) {
    const T = qx.treasure; if (!T) return null;
    const { x, z } = lp(); let best = null; let bd = Infinity;
    for (const u of T.list) { if (T.has(u.id) || u.sea || u.y === 'sky' || !ok(u)) continue; const d = Math.hypot(u.x - x, u.z - z); if (d < bd) { bd = d; best = u; } }
    return best ? { ...T.pinSpot(best), name: '보물 단서', emoji: '💎' } : null;
  }
  // 오늘 아직 안 한 행사가 열리는 곳 (지금 열려 있는 것부터)
  function eventWhere() {
    const E = qx.events; const st = E.state();
    const list = E.today().filter((e) => !st.done[e.id]); if (!list.length) return null;
    const e = list.find((k) => E.run[k.id]) ?? list[0];
    let w = null; try { w = E.H[e.id]?.where?.(E.run[e.id]); } catch { w = null; }
    return w && Number.isFinite(w.x) ? { x: w.x, z: w.z, name: `${e.name}${E.run[e.id] ? '' : ` (${e.from}시부터)`}`, emoji: e.icon } : null;
  }
  // ---------- 이야기 알림: 다른 알림이 지나간 뒤에 하나씩, 읽을 만큼 길게 ----------
  const storyQ = []; let storyQT = 0;
  function storySay(title, sub = '', kind = 'quest') { storyQ.push([title, sub, kind]); storyQT = Math.max(storyQT, 2.9); }
  function storyStep(dt) {
    if (!storyQ.length) return;
    storyQT -= dt; if (storyQT > 0 || !G.quietNow() || P.area !== 'city' && storyQ[0][2] !== 'win') return;
    const [title, sub, kind] = storyQ.shift(); storyQT = 5.6;
    sfx.quest(); banner(title, sub, kind, 5200);
  }
  // 장이 열릴 때 한 번: 루미가 이번 장의 이야기를 들려준다 (1장은 첫 미션을 끝낸 뒤에)
  function chapterCheck() {
    const ch = curChapter(); if (!ch) return;
    save.chap ??= { seen: {} }; save.chap.seen ??= {};
    if (save.chap.seen[ch] || (ch === 1 && !save.quest.done.length)) return;
    save.chap.seen[ch] = save.day;
    const C = CHAPTERS[ch - 1];
    storySay(`🔆 ${ch}장 · ${C.name}`, C.intro, 'quest');
    persist();
  }
  // 네 가지 새 재미는 그 장의 소개 미션이 열릴 때 한 번만 소개한다. 이미 써 본 사람에게는 소개 없이 켜 둔다
  function introCheck() {
    const I = (save.intro ??= {}); let changed = false;
    const legacy = { pet: (save.pets?.list?.length ?? 0) > 0, event: (qx.events?.total() ?? 0) > 0, treasure: (qx.treasure?.count() ?? 0) > 0, stars: (save.constel?.length ?? 0) > 0 };
    for (const [k, on] of Object.entries(legacy)) if (on && !I[k]) { I[k] = save.day; changed = true; }
    for (const q of mainOpen()) {
      if (!q.intro || I[q.intro]) continue;
      I[q.intro] = save.day; changed = true;
      const T = INTROS[q.intro]; storySay(`${T.icon} ${T.title}`, T.sub(isTouch), 'quest');
    }
    if (changed) { updateIntroUi(); persist(); }
  }
  function updateIntroUi() {
    for (const k of ['pet', 'event', 'treasure']) document.body.classList.toggle(`noi-${k}`, !introduced(k));
  }
  // 저장된 값으로 끝나는 미션(펫 입양·보물·칭호 등)이 있어서, 조금씩 쉬어 가며 다시 확인한다
  let qPollT = 2; let qSig = '';
  function pollQuests(dt) {
    qPollT -= dt; if (qPollT > 0 || !G.residents) return; qPollT = 1.2;
    chapterCheck(); introCheck();
    if (!questLock && activeQuests().some((o) => !o.story && questProgress(o) >= o.need)) { checkQuestDone(); qPollT = 3; return; }
    const cq = currentQuest(); const sig = `${cq?.id}:${cq ? questProgress(cq) : ''}:${sideOpen().length}`;
    if (sig !== qSig) { qSig = sig; renderQuests(); }
  }
  // 미션 줄이 바뀐 뒤 처음 켰을 때 한 번: 이미 해 둔 일로 끝나는 미션을 조용히 넘기고 보상은 묶어서 한 번에 준다
  function settleQuests() {
    save.chap ??= { seen: {} }; save.chap.seen ??= {}; save.intro ??= {};
    if (save.questV === 2) { updateIntroUi(); refreshFlies(); return; }
    save.questV = 2;
    const fresh = !save.quest.done.length && save.level === 1;
    if (!fresh) {
      const sum = { coins: 0, xp: 0, items: {}, n: 0 };
      const finish = (q) => {
        save.quest.done.push(q.id); delete save.quest.progs[q.id]; sum.n += 1;
        sum.coins += q.reward.coins ?? 0; sum.xp += q.reward.xp ?? 0;
        for (const [k, v] of Object.entries(q.reward.items ?? {})) sum.items[k] = (sum.items[k] ?? 0) + v;
        if (q.intro) save.intro[q.intro] ??= save.day;
      };
      for (let i = 0; i < 120; i++) {
        const q = [...mainOpen(), ...sideOpen()].find((o) => questProgress(o) >= o.need);
        if (q) { finish(q); continue; }
        // 이 장의 보스와 칭호를 이미 끝낸 사람은 다음 장으로. 남은 새 미션은 선택 미션으로 돌린다
        const ch = curChapter(); if (!ch) break;
        const inCh = QLINE.MAIN.filter((o) => o.ch === ch); const ends = inCh.filter((o) => o.role === 'boss' || o.role === 'end');
        if (!ends.length || !ends.every((o) => save.quest.done.includes(o.id) || questProgress(o) >= o.need)) break;
        for (const o of ends) if (!save.quest.done.includes(o.id)) finish(o);
        save.quest.late ??= [];
        for (const o of inCh) if (!save.quest.done.includes(o.id)) { save.quest.late.push(o.id); if (o.intro) save.intro[o.intro] ??= save.day; }
      }
      const ch = curChapter() ?? CHAPTERS.length + 1;
      for (let n = 1; n < ch; n++) save.chap.seen[n] ??= save.day;
      save.quest.idx = save.quest.done.length;
      if (!activeQuests().some((o) => o.id === save.quest.pick)) save.quest.pick = null;
      if (sum.n) {
        save.coins += sum.coins; for (const [k, v] of Object.entries(sum.items)) addItem(k, v, true);
        storySay('🔆 미션이 네 구간으로 새로 짜였어요', `이미 해 둔 일 ${sum.n}개 완료 · ✨+${sum.coins} · ⭐+${sum.xp} · 끝낸 기록은 그대로예요`, 'win');
        if (sum.xp) setTimeout(() => gainXp(sum.xp), 3400);
      } else storySay('🔆 미션이 네 구간으로 새로 짜였어요', '끝낸 기록은 그대로예요. 미션 창에서 지금 구간을 확인해요.', 'quest');
    }
    updateIntroUi(); refreshFlies(); persist();
  }
  // 새 미션을 시작할 때: 무엇을, 어디서 하는지 크게 알려 준다
  function questIntro(q) {
    const t = questTarget(q);
    banner(q.story ? `📖 ${q.title} · ${q.stepNo}/${q.stepN}` : `🎯 ${q.title}`, `${q.story ? '' : sir(' 새 미션 · ')}${t ? `📍 ${t.emoji} ${t.name} · ` : ''}${q.desc}`, 'quest');
  }

  // ================= v5.3 오늘의 이야기: 세 걸음짜리 작은 이야기 =================
  // 키가 있으면 Claude가 그날 이야기를 새로 쓰고, 없으면 이야기책(js/missions.js)에서 꺼낸다.
  const storyCtx = () => ({ lv: save.level, sea: save.isles.seen.length > 0, night: G.isNightNow(), stars: introduced('stars') });
  function storyQuest() {
    const st = save.story; if (!st || st.done || !Array.isArray(st.steps)) return null;
    const sp = st.steps[st.step]; const o = OBJ_BY_KEY[sp?.key]; if (!o) return null;
    const last = st.step === st.steps.length - 1;
    return { id: 'story', story: true, title: st.title, desc: sp.text, type: o.type, target: o.target, need: sp.n, obj: o, reward: last ? storyReward(save.level) : { coins: 0, xp: 12 }, stepNo: st.step + 1, stepN: st.steps.length };
  }
  function advanceStory() {
    const st = save.story; const wasPick = currentQuest()?.id === 'story';
    delete save.quest.progs.story;
    sfx.quest();
    if (st.step < st.steps.length - 1) {
      st.step += 1;
      const nq = storyQuest(); const t = questTarget(nq);
      banner(`📖 ${st.title} · ${st.step + 1}/${st.steps.length}`, `${t ? `📍 ${t.emoji} ${t.name} · ` : ''}${nq.desc}`, 'quest');
      setTimeout(() => gainXp(12), 900);
    } else {
      const r = storyReward(save.level);
      st.done = true; save.storyLog = [...(save.storyLog ?? []), st.id].slice(-10);
      save.coins += r.coins; for (const [k, v] of Object.entries(r.items ?? {})) addItem(k, v, true);
      banner(`📖 ${sir()}이야기 끝! ${st.title}`, `${st.outro ? `${st.outro} · ` : ''}✨+${r.coins} · ⭐+${r.xp}`, 'win');
      burst(above(1.5), '#ffd9a0', 26, 6);
      if (wasPick) save.quest.pick = null;
      setTimeout(() => gainXp(r.xp), 900);
    }
    persist();
    setTimeout(checkQuestDone, 1500);
  }
  let guildOpen = false; let sideListOpen = false;
  let storyBusy = false;
  function ensureStory(announce = true) {
    const st = save.story;
    if (storyBusy || (st && Array.isArray(st.steps) && (!st.done || st.day >= save.day))) return;
    const start = (story) => {
      save.story = { ...story, day: save.day, done: false }; delete save.quest.progs.story;
      renderQuests(); persist();
      if (announce) setTimeout(() => { if (!save.story.done) banner(`📖 ${sir('의 ')}오늘의 이야기: ${save.story.title}`, save.story.intro, 'quest'); }, 4200);
    };
    const recent = save.storyLog ?? [];
    const shared = aiShared();
    if (!G.apiKey && !shared) { start(bookStory(storyCtx(), recent)); return; }
    storyBusy = true; renderQuests();
    writeStory({ apiKey: G.apiKey, model: G.model, shared, player: { ...(save.name ? { name: save.name } : {}), level: save.level, title: RANKS[save.rank].name, day: save.day, been_to_sea: save.isles.seen.length > 0 }, objectives: storyObjectives(storyCtx()), recentTitles: save.storyTitles ?? [] })
      .then((res) => { const made = storyFromAI(res, storyCtx()); if (!made) throw new GameAIError('이야기를 읽지 못했어요.'); save.storyTitles = [...(save.storyTitles ?? []), made.title].slice(-8); start(made); })
      .catch((err) => { console.error(err); start(bookStory(storyCtx(), recent)); if (!shared) toast(`📖 Claude가 이야기를 못 써서 이야기책에서 꺼냈어요. (${err instanceof GameAIError ? err.message : '연결 문제'})`); })
      .finally(() => { storyBusy = false; renderQuests(); });
  }

  // ================= v5.3 이웃의 부탁: 가져오기 말고도 전해 주기·해 보기·찾아 주기 =================
  const questKind = (q) => q?.kind ?? 'fetch';
  // 부탁을 다 했는지 (전해 주기는 받는 사람에게 가면 끝나서 "다 했다"가 따로 없다)
  function npcQuestReady(q) {
    if (!q) return false;
    const k = questKind(q);
    return k === 'task' ? q.prog >= q.qty : k === 'find' ? Boolean(q.found) : k === 'deliver' ? false : has(q.item, q.qty);
  }
  // 할 일 목록 한 줄: 무엇을 얼마나 했는지
  function npcQuestStatus(q) {
    const k = questKind(q);
    if (k === 'task') return `${npcQuestText(q)} · ${Math.min(q.prog, q.qty)}/${q.qty}`;
    if (k === 'find') return q.found ? `🔎 ${q.thing} 찾았어요!` : npcQuestText(q);
    if (k === 'deliver') return npcQuestText(q);
    return `${ICON[q.item] ?? ''} ${q.item} ${Math.min(save.inventory[q.item] ?? 0, q.qty)}/${q.qty}`;
  }
  function npcTaskEvent(type, target, qty) {
    if (!G.residents) return;
    for (const n of G.residents.list) {
      const q = save.npcs[n.id].quest;
      if (!q || q.kind !== 'task' || q.prog >= q.qty || q.type !== type || !evMatch(q.target ?? null, type, target)) continue;
      q.prog = Math.min(q.qty, q.prog + qty);
      if (q.prog >= q.qty) toast(`✅ ${n.name}의 부탁을 다 했어요! 돌아가서 알려 줘요.`);
    }
  }
  // 이 주민에게 전해 줄 물건을 들고 있나 (다른 이웃이 맡긴 것)
  const deliveryFor = (npc) => G.residents.list.find((n) => { const q = save.npcs[n.id].quest; return q?.kind === 'deliver' && q.to === npc.id; }) ?? null;
  // 잃어버린 물건: 부탁을 받으면 그 근처에 반짝이며 놓인다
  const lostMeshes = new Map();
  function makeLost() {
    const g = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), new THREE.MeshStandardMaterial({ color: '#ffe27a', emissive: '#ffb300', emissiveIntensity: 1.4, roughness: 0.3 }));
    gem.position.y = 0.9; g.add(gem);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, 7, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 3.6; g.add(beam);
    g.userData.gem = gem;
    return g;
  }
  function placeLost(q) { // 물이나 건물 속이 아닌 자리로
    const sp = SPOT_BY_ID[q.spot];
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2; const r = 4 + Math.random() * 8;
      const [x, z] = pushOut(sp.x + Math.cos(a) * r, sp.z + Math.sin(a) * r, 0.8, colliders.city);
      if (heightAt(x, z) > SEA_Y + 0.4) { q.x = Math.round(x * 10) / 10; q.z = Math.round(z * 10) / 10; return; }
    }
    q.x = sp.x; q.z = sp.z;
  }
  function syncLost() {
    if (!G.residents) return;
    for (const [id, m] of lostMeshes) { const q = save.npcs[id]?.quest; if (!q || q.kind !== 'find' || q.found) { village.remove(m); lostMeshes.delete(id); } }
    for (const n of G.residents.list) {
      const q = save.npcs[n.id].quest;
      if (q?.kind !== 'find' || q.found || lostMeshes.has(n.id)) continue;
      const m = makeLost(); m.position.set(q.x, heightAt(q.x, q.z), q.z); village.add(m); lostMeshes.set(n.id, m);
    }
  }
  let visitT = 0;
  function updateErrands(dt, t, lx, lz) {
    for (const [id, m] of lostMeshes) {
      m.userData.gem.rotation.y = t * 2; m.userData.gem.position.y = 0.9 + Math.sin(t * 3) * 0.15;
      if (Math.hypot(m.position.x - lx, m.position.z - lz) < 1.9) {
        const q = save.npcs[id].quest; const n = G.residents.list.find((r) => r.id === id);
        q.found = true; sfx.quest(); burst(m.position.clone().add(new THREE.Vector3(0, 1, 0)), '#ffe27a', 18, 5);
        toast(`🔎 ${q.thing}! ${n.name}에게 돌려주러 가요.`);
        syncLost(); renderQuests(); persist();
      }
    }
    visitT -= dt; if (visitT > 0) return; visitT = 0.4;
    for (const sp of VISIT_SPOTS) {
      if (Math.hypot(sp.x - lx, sp.z - lz) > VISIT_R || !visitWanted(sp.id)) continue;
      toast(`📍 ${sp.emoji} ${sp.name}에 도착했어요!`);
      questEvent('visit', sp.id);
    }
  }
  function visitWanted(id) {
    const sq = storyQuest(); if (sq && sq.type === 'visit' && sq.target === id) return true;
    if (save.bounty.day === save.day && save.bounty.list.some((b) => b.type === 'visit' && b.target === id && !b.done && b.prog < b.need)) return true;
    return G.residents.list.some((n) => { const q = save.npcs[n.id].quest; return q?.kind === 'task' && q.type === 'visit' && q.target === id && q.prog < q.qty; });
  }
  // 던전에서 기술을 실제로 썼을 때 (수련장에서는 수련 기록으로, 밖에서는 미션으로 센다)
  function moveEvent(name) { if (run.train) G.drill.event(name); else questEvent('move', name); }

  // 미션 창의 "어디" 줄: 거리와 방향을 계속 새로 고친다
  let qCardT = 0;
  function updateQuestCard(dt, lx, lz) {
    qCardT -= dt; if (qCardT > 0) return; qCardT = 0.25;
    const w = document.getElementById('qWhere'); if (!w) return;
    const t = questTarget(); if (!t) return;
    const d = Math.hypot(t.x - lx, t.z - lz);
    w.querySelector('.q-wtext').textContent = `${t.emoji} ${t.name} · ${d < 4 ? '바로 여기!' : `${Math.round(d)}m`}`;
    const vx = t.x - lx; const vz = t.z - lz; const ca = cam.yaw + Math.PI;
    const rx = vx * Math.cos(ca) - vz * Math.sin(ca); const ry = vx * Math.sin(ca) + vz * Math.cos(ca);
    w.querySelector('.q-arrow2').style.transform = `rotate(${Math.atan2(rx, -ry).toFixed(2)}rad)`;
  }

  function renderQuests() {
    if (!G.residents) return;
    const q = currentQuest();
    const main = $('qMain');
    main.replaceChildren();
    if (q) {
      const prog = questProgress(q);
      const bar = el('div', 'q-prog'); const fill = el('div'); fill.style.width = `${Math.min(1, prog / q.need) * 100}%`; bar.appendChild(fill);
      const ch = curChapter(); const C = ch ? CHAPTERS[ch - 1] : null;
      if (!q.story) main.appendChild(el('div', 'q-chap', q.side || isLate(q) ? `🧩 선택 미션 · 안 해도 이야기는 이어져요` : `🔆 ${q.ch}장 ${C.name} · ${q.role ? ROLE_NAME[q.role] : `돌아온 반딧불 ${fliesBack(QLINE.MAIN, save.quest.done)}/${CHAPTERS.length}`}`));
      const tl = el('b', 'q-title2', q.story ? `📖 ${q.desc} ` : `${q.side || isLate(q) ? '🧩' : ROLE_ICON[q.role] ?? '🎯'} ${q.title} `); tl.appendChild(el('small', 'q-num', `${Math.min(prog, q.need)}/${q.need}`));
      main.append(tl, bar, el('div', 'q-how', q.story ? `오늘의 이야기 「${q.title}」 ${q.stepNo}/${q.stepN}${save.story.by === 'claude' ? ' · ✍️ Claude' : ''}` : q.desc));
      const t = questTarget(q);
      if (t) {
        const w = el('button', 'q-where'); w.type = 'button'; w.id = 'qWhere';
        w.append(el('i', 'q-arrow2', '▲'), el('span', 'q-wtext', `${t.emoji} ${t.name}`), el('em', 'q-go', '길 안내'));
        w.title = '눌러서 바닥 화살표로 길 안내';
        w.addEventListener('click', (e) => { e.stopPropagation(); const tt = questTarget(q); if (!tt) return; if (P.area !== 'city') { toast('던전 밖에서 안내해요.'); return; } setPin(tt); });
        main.appendChild(w);
        if (t.lock) main.appendChild(el('div', 'q-lock', `🔒 Lv ${t.lock}부터 · 지금 Lv ${save.level} → 다른 미션·길드 의뢰로 레벨 올리기`));
        else if (t.rec && basePower() < t.rec) main.appendChild(el('div', 'q-lock warn', `⚔️ 권장 전투력 ${t.rec} · 내 전투력 ${basePower()}`));
      }
      const r = q.reward;
      main.appendChild(el('div', 'q-rew', `🎁 ${r.coins ? `✨${r.coins}` : ''}${r.xp ? ` ⭐${r.xp}` : ''}${Object.keys(r.items ?? {}).map((k) => ` ${ICON[k] ?? k}`).join('')}${q.story && q.stepNo < q.stepN ? ' · 끝까지 하면 큰 보상' : ''}`));
      // 다른 미션: 눌러서 이걸로 바꾸기
      const others = openQuests().filter((o) => o.id !== q.id);
      if (others.length) {
        const box = el('div', 'q-others');
        box.appendChild(el('span', 'q-ohead', '다른 미션 (눌러서 고르기)'));
        for (const o of others) {
          const b = el('button', 'q-other'); b.type = 'button';
          const op = questProgress(o);
          const sr = o.story ? storyReward(save.level) : o.reward;
          b.append(el('span', null, o.story ? `📖 ${o.title}` : o.title), el('small', null, `${o.story ? `${o.stepNo}/${o.stepN} · ` : op ? `${Math.min(op, o.need)}/${o.need} · ` : ''}✨${sr.coins ?? 0}${sr.xp ? ` ⭐${sr.xp}` : ''}`));
          b.title = o.desc;
          if (o.story) b.classList.add('story');
          b.addEventListener('click', (e) => { e.stopPropagation(); pickQuest(o.id); });
          box.appendChild(b);
        }
        main.appendChild(box);
      }
      const inCh = ch ? QLINE.MAIN.filter((o) => o.ch === ch) : [];
      setText('qStep', q.story ? '📖' : q.side || isLate(q) ? '선택' : `${q.ch}장 ${inCh.filter((o) => passed().includes(o.id)).length + 1}/${inCh.length}`);
    } else { main.appendChild(el('b', null, storyBusy ? '📖 Claude가 오늘의 이야기를 쓰는 중…' : curChapter() ? '오늘 미션은 다 했어요! 🌙' : '🔆 반딧불이 모두 돌아왔어요! 오늘 미션도 끝 🌙')); setText('qStep', ''); }
    if (q && storyBusy) main.appendChild(el('div', 'q-how', '📖 Claude가 오늘의 이야기를 쓰는 중…'));
    else if (q && save.story?.done) main.appendChild(el('div', 'q-how', '📖 오늘의 이야기는 끝! 내일 아침에 새 이야기가 와요'));
    if (G.isNightNow()) main.appendChild(nightRow());
    const side = $('qSide'); side.replaceChildren();
    const todo = G.residents.list.filter((n) => save.npcs[n.id].quest);
    const nReady = todo.filter((n) => npcQuestReady(save.npcs[n.id].quest)).length;
    setText('qBadge', todo.length ? `${nReady ? '✅' : '📋'}${todo.length}` : '');
    // v5.30 선택 미션: 한 줄로 접어 두고, 펴서 누르면 그 미션을 따라간다
    const sides = sideOpen();
    if (sides.length) {
      const head = el('button', 'q-todo q-guild q-sidehead'); head.type = 'button';
      head.append(el('b', null, `🧩 선택 미션 ${sides.length}개`), el('small', null, sideListOpen ? '눌러서 접기' : '눌러서 펴기 · 하고 싶은 것만'));
      head.addEventListener('click', () => { sideListOpen = !sideListOpen; renderQuests(); });
      side.appendChild(head);
      if (sideListOpen) for (const o of sides) {
        const row = el('button', `q-todo q-bounty${q && o.id === q.id ? ' ready' : ''}`); row.type = 'button';
        const op = questProgress(o);
        row.append(el('span', null, `${q && o.id === q.id ? '▶ ' : ''}${o.title}`), el('small', null, `${op ? `${Math.min(op, o.need)}/${o.need} · ` : ''}✨${o.reward.coins ?? 0}${o.reward.xp ? ` ⭐${o.reward.xp}` : ''}`));
        row.title = o.desc;
        row.addEventListener('click', () => pickQuest(q && o.id === q.id ? null : o.id));
        side.appendChild(row);
      }
    }
    // 오늘의 길드 의뢰: 한 줄로 접어 두고, 누르면 펴진다
    if (save.registered && save.bounty.day === save.day && save.bounty.list.length) {
      const bl = save.bounty.list; const got = bl.filter((b) => b.done).length; const ok = bl.filter((b) => !b.done && b.prog >= b.need).length;
      const head = el('button', `q-todo q-guild${ok ? ' ready' : ''}`); head.type = 'button';
      head.append(el('b', null, `⚔️ 오늘의 길드 의뢰 ${got}/${bl.length}`), el('small', null, ok ? `✅ ${ok}개 달성! 길드에서 보상 받기` : guildOpen ? '눌러서 접기' : '눌러서 펴기'));
      head.addEventListener('click', () => { guildOpen = !guildOpen; renderQuests(); });
      side.appendChild(head);
      if (guildOpen) for (const b of bl) {
        const row = el('button', `q-todo q-bounty${b.done ? ' done' : b.prog >= b.need ? ' ready' : ''}`); row.type = 'button';
        row.append(el('span', null, `${b.done ? '✅ ' : ''}${b.label}`), el('small', null, b.done ? '' : `${b.prog}/${b.need} → ✨${b.coins}`));
        row.addEventListener('click', () => { if (P.area !== 'city') { toast('던전 밖에서 안내해요.'); return; } const t = b.done || b.prog >= b.need ? { x: PLACES.guild.x, z: PLACES.guild.z, name: PLACES.guild.name, emoji: PLACES.guild.emoji } : objWhere(OBJ_BY_KEY[b.key]); if (t) setPin(t); });
        side.appendChild(row);
      }
    }
    if (todo.length) {
      side.appendChild(el('div', 'q-todo-head', `📋 이웃의 부탁 ${todo.length}`));
      main.appendChild(el('span', 'q-count', `📋 부탁 ${todo.length}`));
    }
    for (const n of todo) {
      const sq = save.npcs[n.id].quest; const k = questKind(sq);
      const ready = npcQuestReady(sq);
      const b = el('button', `q-todo${ready ? ' ready' : ''}`); b.type = 'button';
      b.append(el('b', null, `${sq.special ? '⭐ ' : ''}${n.emoji} ${n.name}`), el('span', null, `${npcQuestStatus(sq)} → ✨${sq.reward_coins}${sq.special ? ` + ${bonusText(sq.bonus)}` : ''}`), el('small', null, ready ? '✅ 돌아가서 알려 주기 ➜' : ''));
      b.title = ready ? '다 했어요! 눌러서 길 안내' : k === 'fetch' ? `${ITEM_SOURCE[sq.item]?.how ?? '여기저기서 구해요'} · 눌러서 길 안내` : '눌러서 길 안내';
      b.addEventListener('click', () => guideTodo(n));
      side.appendChild(b);
    }
    for (const n of G.residents.list) {
      const mem = save.npcs[n.id];
      n.mark.visible = npcQuestReady(mem.quest) || Boolean(deliveryFor(n)) || (q?.type === 'meet' && !save.met.includes(n.id)) || (q?.type === 'talkto' && q.target === n.id);
    }
    syncLost();
    queueLayout();
  }

  // ================= 길드 의뢰 (매일 4개) =================
  function ensureBounties() {
    if (save.bounty.day === save.day && save.bounty.list.length) return;
    // v5.3: 목표 60여 가지에서 종류가 겹치지 않게 4개. 어제 나온 건 오늘 안 나온다 (js/missions.js)
    const prev = (save.bounty.list ?? []).map((b) => b.key ?? `${b.type}${b.target ? `:${b.target}` : ''}`);
    save.bounty = { day: save.day, list: rollBounties(seeded(save.day * 7919 + 13), { lv: save.level, sea: save.isles.seen.length > 0, stars: introduced('stars') }, prev) };
  }
  function bountyEvent(type, target, qty) {
    if (save.bounty.day !== save.day) return;
    for (const b of save.bounty.list) {
      if (b.done || b.prog >= b.need || b.type !== type || !evMatch(b.target, type, target)) continue;
      b.prog = Math.min(b.need, b.prog + qty);
      if (b.prog >= b.need) toast('⚔️ 길드 의뢰 달성! 길드에서 보상을 받아요.');
    }
  }

  // 미션 창 접기·펴기 (J)
  const Q_KEY = 'fv_q_closed';
  function toggleQuests(closed = !$('quests').classList.contains('closed')) {
    $('quests').classList.toggle('closed', closed);
    $('qArrow').textContent = closed ? '▸' : '▾';
    store.set(Q_KEY, closed ? '1' : '');
  }
  $('qToggle').addEventListener('click', () => { sfx.unlock(); toggleQuests(); });
  return {
    QLINE, qx, curChapter, mainOpen, sideOpen, currentQuest, introduced, pickQuest, questProgress, questEvent, checkQuestDone, goalPos, objWhere,
    questTarget, storyQ, storyStep, pollQuests, settleQuests, storyCtx, storyQuest, ensureStory, questKind, npcQuestReady, npcQuestStatus, deliveryFor,
    lostMeshes, placeLost, syncLost, updateErrands, moveEvent, updateQuestCard, renderQuests, ensureBounties, Q_KEY, toggleQuests,
  };
}
