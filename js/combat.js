// 전투: 몬스터(만들기·맞기·쓰러지기·움직임과 공격 예고), 내 공격(콤보·모아 베기·내려찍기)과 기술 쓰기, 맞았을 때.
// 던전에 드나드는 흐름(enterDungeon·leaveDungeon·대련장·수련장)은 main.js에, 기술 14가지의 동작은 js/skills.js에 있다.
// main.js에서 떼어 냈다. 게임 쪽에서 필요한 것은 G로 받는다: 늘 같은 것은 아래에서 이름으로 꺼내 쓰고,
// 게임 도중에 바뀌는 것(지금 던전 D, 화면 흔들림 shake, 흐른 시간 elapsed 등)은 쓸 때마다 G.이름으로 읽고 쓴다.
import * as THREE from '../vendor/three.mjs';
import { drawSword } from './models.js';
import { makeMonster, animateMonster } from './monsters.js';
import { ICON, MON_BASE, MON_VAR } from './data.js';
import { sfx } from './sfx.js';
import { SKILLS, learnAt } from './skills.js';
import { $ } from './dom.js';
import { save, persist } from './save.js';

export function createCombat(G) {
  const {
    pick, stat, perk, maxHp, atkPower, armorDef, monHpScale, monDmgScale, canvas, scene, camera, village, dungeon, DUNGEON_X, tele, DASH_T, monsters, run,
    player, P, groundAt, lp, above, fadeTo, fx, burst, floatText, ringFx, slashFx, sparkFx, SWORD_FX, setText, toast, banner, addItem, addCoins, gainXp,
    gainStat, questEvent, checkQuestDone, moveEvent, grantWear, updateSkillBar, pushOut, clampDungeon, SUBSTEP, resolveCollisions, canAct, EDGE, pk,
    hitNode, newDay, wakeAtHome, clearDungeon, updateDunHud,
  } = G;
  // ================= 몬스터 =================
  const MON_COLOR = { slime: '#59d98a', spider: '#5a4060', bat: '#5a4060', golem: '#9a948a', shroom: '#d9443a', beetle: '#3a6a8a', wisp: '#c9a0ff' };
  const barGeo = new THREE.PlaneGeometry(1.2, 0.14);
  function spawnMonster(spec, x, z, opts = {}) {
    const m = opts.mesh ?? makeMonster(spec);
    const u = m.userData;
    const base = MON_BASE[u.kind] ?? MON_BASE.slime; const v = MON_VAR[spec] ?? {};
    const tier = opts.tier ?? G.D.T.tier;
    const lv = opts.lv ?? G.D.T.lv;
    const hs = monHpScale(lv); const ds = monDmgScale(lv); const rs = Math.sqrt(tier * hs); // 오래 걸리는 만큼 별조각도 더 (경험치는 그대로)
    const boss = Boolean(v.boss ?? base.boss);
    const fl = boss ? 1 : 1 + 0.4 * (run.floor - 1);
    Object.assign(u, {
      name: v.name ?? base.name, boss, ai: v.ai ?? base.ai, spore: Boolean(base.spore), summon: v.summon ?? null, burstShot: Boolean(v.burst), lava: Boolean(v.lava),
      maxHp: Math.max(4, Math.round(base.hp * (v.hp ?? 1) * hs * fl)),
      dmg: Math.max(1, Math.round(base.dmg * (v.dmg ?? 1) * ds * (boss ? 1 : 1 + 0.25 * (run.floor - 1)))),
      speed: base.speed * (v.speed ?? 1) * (1 + 0.03 * (tier - 1)),
      xp: Math.max(1, Math.round(base.xp * (v.xp ?? 1) * tier * (boss ? 1 : 1 + 0.2 * (run.floor - 1)))),
      coin: Math.max(1, Math.round(base.coin * (v.coin ?? 1) * rs)),
      lv,
      home: new THREE.Vector3(x, 0, z), wander: Math.random() * 4, dir: 0, state: 'idle', timer: 0, flash: 0, kb: new THREE.Vector3(),
      cdT: 1 + Math.random() * 2, strafe: Math.random() < 0.5 ? 1 : -1, aggro: Boolean(opts.aggro), sumT: 5, shots: 0, squash: 0, phase: 1, tf: 1, air: 0, inv: 0,
    });
    if (opts.hp) u.maxHp = opts.hp;
    u.hp = u.maxHp;
    m.position.set(x, 0, z);
    u.glow = [];
    m.traverse((o) => {
      if (o.isMesh && o.material && 'emissive' in o.material) {
        o.material = o.material.clone();
        u.glow.push({ o, em: o.material.emissive.clone(), ei: o.material.emissiveIntensity });
      }
    });
    const bar = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: boss ? '#c06aff' : '#ff5a5a', depthTest: false }));
    bar.position.y = u.barY; bar.renderOrder = 11; bar.visible = false;
    m.add(bar); u.bar = bar;
    dungeon.add(m);
    monsters.push(m);
    return m;
  }
  function removeMonsterMesh(m) {
    dungeon.remove(m);
    const u = m.userData;
    m.traverse((o) => { if (o.isMesh && o !== u.bar && !o.geometry.userData.shared) o.geometry.dispose(); });
    for (const gl of u.glow) gl.o.material.dispose();
    u.bar.material.dispose();
  }

  // 위험 지대 (용암·독) 잠깐 생겼다 사라지는 것
  function addTempHazard(x, z, r, kind, life) {
    if (!G.D) return;
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: kind === 'lava' ? '#ff6a1a' : '#8aff5a', transparent: true, opacity: 0.6, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.07, z);
    dungeon.add(m);
    G.D.hazards.push({ x, z, r, kind, mesh: m, life, temp: true });
  }

  // 날아가는 빛 (적의 공격, 내 반딧불 탄)
  const shots = [];
  const shotGeo = new THREE.SphereGeometry(0.3, 10, 8);
  const shotMats = new Map();
  function fireShot(x, y, z, dx, dz, { speed = 9, dmg, color = '#c9a0ff', friendly = false, life = 2.6, crit = false }) {
    if (!shotMats.has(color)) shotMats.set(color, new THREE.MeshBasicMaterial({ color }));
    const mesh = new THREE.Mesh(shotGeo, shotMats.get(color));
    const parent = P.area === 'dungeon' ? dungeon : village;
    mesh.position.set(x, y, z);
    if (friendly) mesh.scale.setScalar(1.3);
    parent.add(mesh);
    shots.push({ mesh, parent, vx: dx * speed, vz: dz * speed, dmg, friendly, life, area: P.area, color, crit });
  }
  function updateShots(dt) {
    const p = lp();
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.life -= dt;
      s.mesh.position.x += s.vx * dt; s.mesh.position.z += s.vz * dt;
      const sx = s.mesh.position.x; const sz = s.mesh.position.z;
      let dead = s.life <= 0 || s.area !== P.area;
      if (!dead && s.area === 'dungeon' && G.D) {
        for (const c of G.D.colliders) {
          if (c.ref || !(c.h > 2.4)) continue;
          if (c.hw !== undefined ? (Math.abs(sx - c.x) < c.hw && Math.abs(sz - c.z) < c.hd) : Math.hypot(sx - c.x, sz - c.z) < c.r) { dead = true; break; }
        }
        if (!dead && s.friendly) {
          for (const m of monsters) {
            if (Math.hypot(m.position.x - sx, m.position.z - sz) < m.userData.radius + 0.6) {
              const l = Math.hypot(s.vx, s.vz) || 1;
              if (run.train && 'moving' in m.userData) G.drill.event(m.userData.moving ? 'boltMove' : 'bolt');
              damageMonster(m, s.dmg, new THREE.Vector3(s.vx / l, 0, s.vz / l), s.crit, 5);
              sfx.hit(); dead = true; break;
            }
          }
        } else if (!dead && Math.hypot(p.x - sx, p.z - sz) < 0.95 && player.position.y < 1.7) {
          hurt(s.dmg, new THREE.Vector3(sx + DUNGEON_X, 0, sz));
          dead = true;
        }
      }
      if (dead) {
        burst(new THREE.Vector3(sx + (s.area === 'dungeon' ? DUNGEON_X : 0), s.mesh.position.y, sz), s.color, 6, 3);
        s.parent.remove(s.mesh);
        shots.splice(i, 1);
      }
    }
  }

  function damageMonster(m, dmg, fwd, crit = false, kb = 9, opt = {}) {
    const u = m.userData;
    if (u.hp <= 0) return;
    if (u.inv > 0) { sparkFx(at(m).setY(2), '#ffffff'); return; } // 분노하는 동안은 안 맞는다
    u.hp -= dmg; u.flash = 0.18; u.aggro = true;
    u.bar.visible = true; u.bar.scale.x = Math.max(0.001, u.hp / u.maxHp) * (u.boss ? 2 : 1);
    if (fwd) u.kb.copy(fwd).multiplyScalar(u.boss ? 1.5 : kb);
    // 가벼운 적(슬라임·박쥐·도깨비불)은 예고 중에 맞으면 공격이 끊긴다. 무거운 적은 그대로 밀고 들어온다
    if (u.state === 'tele' && !u.boss && (u.kind === 'slime' || u.kind === 'bat' || u.kind === 'wisp')) { tele.cancel(m); u.air = 0; u.state = 'stun'; u.timer = 0.5; u.cdT = 0.8; m.scale.setScalar(u.sc); }
    if (u.boss && u.hp > 0 && u.phase < 3 && u.hp <= u.maxHp * (u.phase === 1 ? 0.66 : 0.33)) bossPhase(m);
    const hp = new THREE.Vector3(m.position.x + DUNGEON_X, u.fly ? m.position.y : 1.2 * u.sc, m.position.z);
    const pw = opt.power ?? 1;
    floatText(hp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.4, 0)), crit ? `${dmg}!` : `${dmg}`, crit ? '#ffd23f' : pw >= 1.5 ? '#ffb38a' : '#ffffff', crit ? 1.5 : pw >= 1.5 ? 1.25 : 1);
    burst(hp, MON_COLOR[u.kind] ?? '#ffffff', 8 + Math.round(pw * 4), 5 + pw);
    sparkFx(hp, crit ? '#ffd23f' : '#ffe68a');
    if (crit) ringFx(hp.clone().setY(0.1), '#ffd23f', 1.6);
    m.scale.set((1.2 + pw * 0.08) * u.sc, (0.85 - pw * 0.06) * u.sc, (1.2 + pw * 0.08) * u.sc); u.squash = 0.12 + pw * 0.03;
    if (opt.launch && !u.boss && u.state !== 'tele' && !u.fly) { u.liftV = opt.launch; u.state = 'stun'; u.timer = Math.max(u.timer, 0.5 + opt.launch * 0.05); }
    if (u.spec === 'slime:king' && !u.split && u.hp > 0 && u.hp <= u.maxHp * 0.5) {
      u.split = true;
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const [sx, sz] = clampDungeon(m.position.x + Math.cos(a) * 3.5, m.position.z + Math.sin(a) * 3.5, 2); spawnMonster('slime:toxic', sx, sz, { aggro: true }); }
      floatText(at(m).add(new THREE.Vector3(0, 4, 0)), '🫧🫧🫧', '#8aff5a');
    }
    if (u.hp <= 0) killMonster(m);
  }

  function killMonster(m) {
    const u = m.userData; const T = G.D.T;
    const pos = new THREE.Vector3(m.position.x + DUNGEON_X, 1, m.position.z);
    monsters.splice(monsters.indexOf(m), 1);
    removeMonsterMesh(m);
    if (u.dummy) { sfx.pickup(); burst(pos, '#e8c870', 12, 5); return; } // 훈련장 허수아비·과녁
    sfx.kill(); sfx.coin();
    burst(pos, '#ffe68a', u.boss ? 40 : 14, 6);
    const arena = Boolean(run.arena);
    addCoins(arena ? Math.ceil(u.coin / 2) : u.coin, pos.clone().add(new THREE.Vector3(0, 1.8, 0)));
    gainXp(arena ? Math.ceil(u.xp / 2) : u.xp, pos.clone().add(new THREE.Vector3(0, 2.6, 0)));
    gainStat('str', u.boss ? 12 : 2, true);
    const drops = [];
    const drop = (name, n) => { addItem(name, n, true); drops.push(`${ICON[name] ?? '📦'}+${n} ${name}`); };
    if (!arena) {
      if (u.boss) { if (T.drop) drop(T.drop, 4); if (T.node) drop(T.node.item, 3); drop('회복 물약', 1); }
      else if (T.drop && Math.random() < 0.35) drop(T.drop, 1);
      if (u.kind === 'spider' && !u.boss && Math.random() < 0.25) drop('고대 목재', 1);
      run.kills += 1;
    }
    if (u.spore) addTempHazard(m.position.x, m.position.z, 2.6, 'poison', 5);
    questEvent('kill', u.spec);
    if (u.boss && !arena) {
      questEvent('boss', run.id);
      save.dun[run.id].cleared = true;
      grantWear('goggles');
      banner('🏆 보스 처치!', `${u.name} · 잠시 후 밖으로`);
      G.shake = 0.5;
      run.autoExit = 4; // 보상 줍는 시간 조금 주고 저절로 나간다
      for (const o of [...monsters]) if (o.userData.spec === 'spider:mini') { monsters.splice(monsters.indexOf(o), 1); removeMonsterMesh(o); }
      checkQuestDone();
      persist();
    }
    if (drops.length) floatText(pos.clone().add(new THREE.Vector3(0, 3.4, 0)), drops.map((t) => t.split(' ')[0]).join(' '), '#bfe8ff');
    if (G.D.stairs && !G.D.stairs.open && run.kills >= G.D.needKills) { G.D.openStairs(); sfx.quest(); banner('⬇ 계단 열림'); }
    updateDunHud();
  }

  // v5.15: 맞아서 밀려날 때도 짧게 나눠 벽에 막히게 한다 (한 번에 1.2칸 밀리면 얇은 벽·울타리 건너편으로 넘어갔다)
  function shovePlayer(dir, dist) {
    if (P.ride) { player.position.addScaledVector(dir, dist); return; }
    const n = Math.ceil(dist / SUBSTEP);
    for (let i = 0; i < n; i++) {
      const { x, z } = lp();
      player.position.addScaledVector(dir, dist / n);
      resolveCollisions(player.position, x, z);
    }
  }

  function hurt(dmg, from = null) {
    if (P.hurtCd > 0 || save.hp <= 0 || G.fading) return;
    const sk = G.skills.onHurt(from); // 🛡️ 받아치기(막고 되받아침) · 🪨 무쇠 몸(덜 아프고 안 밀림)
    if (sk.block) return;
    if (sk.firm) from = null;
    if (run.train && P.area === 'dungeon' && G.drill.onHurt()) { // 훈련장: 체력은 그대로, 맞은 횟수만 센다
      P.hurtCd = 0.75; sfx.hurt(); G.shake = 0.2; floatText(above(), '💥', '#ff8a6a', 0.9);
      if (from) shovePlayer(player.position.clone().sub(from).setY(0).normalize(), 0.8);
      return;
    }
    dmg = Math.max(1, Math.round(dmg * (1 - armorDef()) * sk.mul));
    P.hurtCd = 0.75;
    save.hp = Math.max(0, save.hp - dmg);
    sfx.hurt(); G.shake = 0.3;
    floatText(above(), `-${dmg}`, '#ff5a5a');
    if (from) { shovePlayer(player.position.clone().sub(from).setY(0).normalize(), 1.2); P.vy = 5; P.onGround = false; }
    canvas.style.filter = 'saturate(2) hue-rotate(-25deg) brightness(1.2)';
    setTimeout(() => { canvas.style.filter = ''; }, 120);
    if (navigator.vibrate) try { navigator.vibrate(60); } catch { /* 무시 */ }
    gainStat('vit', 1, true);
    if (save.hp <= 0) {
      const lost = Math.floor(save.coins * 0.15);
      fadeTo(() => {
        save.coins -= lost; save.day += 1; save.clock = 0.045;
        if (P.area === 'dungeon') { if (run.id !== 'arena' && !run.train) G.joinDue = true; clearDungeon(); run.id = null; run.train = null; updateSkillBar(); }
        wakeAtHome();
        save.hp = Math.round(maxHp() * 0.6); save.energy = Math.max(save.energy, 40);
        newDay(true);
        banner('정신을 잃었어요...', `주민들이 하숙집에 데려다줬어요 · ✨-${lost} (은행에 맡긴 돈은 안전!)`);
        persist();
      });
    }
  }

  // ================= 내 공격·기술 =================
  function rollDamage(mult = 1) {
    let crit = Math.random() < 0.05 + 0.01 * stat('agi') + perk('crit');
    if (P.counter > 0) { crit = true; mult *= 1.5; P.counter = 0; counterFx(false); moveEvent('counter'); } // 회피 직후 반격
    mult *= G.skills.atkMul(); // 💢 기합
    return { dmg: Math.max(1, Math.round(atkPower() * mult * (0.9 + Math.random() * 0.2) * (crit ? 1.6 : 1))), crit };
  }
  function nearestMonster(range) {
    let best = null; let bd = range;
    for (const m of monsters) {
      const d = Math.hypot(m.position.x + DUNGEON_X - player.position.x, m.position.z - player.position.z) - m.userData.radius * 0.5;
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  // ---------- 내 공격: 3단 콤보 · 꾹 눌러 모아 베기 · 점프 내려찍기 · 구르며 찌르기 ----------
  const COMBO = [
    null,
    { range: 2.8, dot: 0.1, mult: 1.0, kb: 7, cd: 0.25, stop: 0.06, shake: 0.16, style: 0, swing: 1, spd: 6 },
    { range: 2.9, dot: 0.05, mult: 1.15, kb: 8, cd: 0.25, stop: 0.07, shake: 0.2, style: 1, swing: 2, spd: 6 },
    { range: 3.7, dot: -0.4, mult: 1.9, kb: 15, cd: 0.5, stop: 0.13, shake: 0.42, style: 2, swing: 3, spd: 4.2, launch: 6, fov: 4 },
  ];
  const toLocal = (m) => new THREE.Vector3(m.position.x + DUNGEON_X - player.position.x, 0, m.position.z - player.position.z);
  // 부채꼴(또는 둥근) 범위 안의 적을 때린다
  function strike({ range, dot = -2, mult, kb, stop, shake: sh, launch = 0, fov = 0, sound = 'hit' }) {
    const fwd = new THREE.Vector3(Math.sin(P.facing), 0, Math.cos(P.facing));
    let n = 0;
    for (const m of [...monsters]) {
      const to = toLocal(m); const d = to.length();
      if (d > range + m.userData.radius * 0.6) continue;
      if (d > 0.01 && dot > -1 && to.clone().normalize().dot(fwd) < dot) continue;
      const { dmg, crit } = rollDamage(mult);
      damageMonster(m, dmg, d > 0.01 ? to.normalize() : fwd, crit, kb, { launch, power: mult });
      n += 1;
    }
    if (n) landHit(n, stop, sh, fov, sound);
    return n;
  }
  function landHit(n, stop, sh, fov, sound) {
    if (sound === 'heavy') sfx.heavy(); else sfx.hit(Math.min(1.5, 0.8 + stop * 4));
    G.shake = Math.max(G.shake, sh); G.hitStop = Math.max(G.hitStop, stop + Math.min(0.04, n * 0.01)); G.fovKick = Math.max(G.fovKick, fov);
    P.hits = (P.hits ?? 0) + n; P.hitChainT = 1.6;
    if (P.hits >= 2) { const c = $('comboHud'); c.textContent = `${P.hits}`; c.dataset.big = P.hits >= 10 ? '2' : P.hits >= 5 ? '1' : ''; c.classList.remove('hidden', 'pop'); void c.offsetWidth; c.classList.add('pop'); }
  }
  // 가까운 적 쪽으로 몸만 돌린다. v5.12: 예전에는 칠 때마다 앞으로 미끄러졌는데, 캐릭터가 제멋대로 밀려서 없앴다 (제자리에서 벤다)
  function faceTarget() {
    const tg = nearestMonster(5);
    if (tg) { const to = toLocal(tg); if (to.lengthSq() > 0.0001) P.facing = Math.atan2(to.x, to.z); }
  }
  function attack() {
    if (!canAct() || P.ride) return;
    // v5.32: 던전에서 적이 바로 옆에 있으면 광석 옆이라도 캐지 않고 적을 친다 (광석은 E로도 캘 수 있다)
    if (G.currentTarget?.kind === 'node' && !(P.area === 'dungeon' && nearestMonster(3))) { if (P.attackCd <= 0) hitNode(G.currentTarget.node); return; }
    if (P.attackCd > 0) { if (P.area === 'dungeon' && P.attackCd < 0.22) P.buffer = 0.25; return; } // 미리 눌러 두면 바로 이어진다
    P.work = null;
    const col = SWORD_FX[save.tools.sword];
    const u = player.userData;
    unsheathe();
    if (P.area !== 'dungeon') { P.attackCd = 0.42; u.swing = 1; u.swingKind = 1; u.swingSpd = 4; sfx.swing(); slashFx(col); return; }
    // 공중에서 공격 → 내려찍기
    const fb = floorBelow();
    if (!P.onGround && player.position.y - fb > 0.8 && fb > -30 && !P.plunge) { // 낭떠러지 위 허공에서는 내려찍지 않는다
      P.plunge = true; P.vy = -34; P.attackCd = 0.35; u.swing = 1; u.swingKind = 3; u.swingSpd = 3; sfx.dash();
      return;
    }
    // 구르는 중이나 직후 → 앞으로 길게 찌르기 (지나가는 길의 적 모두)
    if (P.dashT > 0 || P.sinceDash < 0.3) { dashStrike(col); G.coach.did('stab'); return; }
    G.coach.did('atk');
    P.combo = P.combo >= 3 ? 1 : (P.combo ?? 0) + 1;
    const C = COMBO[P.combo];
    P.comboT = C.cd + 0.55;
    P.attackCd = C.cd;
    u.swing = 1; u.swingKind = C.swing; u.swingSpd = C.spd;
    faceTarget();
    sfx.swing(P.combo);
    slashFx(col, save.tools.sword >= 2 || P.combo === 3, false, C.style);
    if (P.combo === 3) { ringFx(player.position.clone().add(new THREE.Vector3(Math.sin(P.facing) * 1.6, 0, Math.cos(P.facing) * 1.6)), col, 3.4); burst(player.position.clone().add(new THREE.Vector3(Math.sin(P.facing) * 1.8, 0.3, Math.cos(P.facing) * 1.8)), '#d8c9a8', 10, 4); }
    if (strike(C) && P.combo === 3) moveEvent('combo3');
  }
  function dashStrike(col) {
    const u = player.userData;
    P.attackCd = 0.38; P.combo = 1; P.comboT = 0.9; P.dashT = 0; P.sinceDash = 9;
    const tg = nearestMonster(7);
    if (tg) { const to = toLocal(tg); P.facing = Math.atan2(to.x, to.z); }
    const fx0 = Math.sin(P.facing); const fz0 = Math.cos(P.facing); const len = 5;
    P.lunge = { vx: fx0 * len / 0.14, vz: fz0 * len / 0.14, t: 0.14 };
    P.hurtCd = Math.max(P.hurtCd, 0.25);
    u.swing = 1; u.swingKind = 4; u.swingSpd = 5;
    sfx.dash(); slashFx(col, true, false, 3);
    let n = 0;
    for (const m of [...monsters]) {
      const to = toLocal(m); const along = to.x * fx0 + to.z * fz0; const side = Math.abs(to.x * fz0 - to.z * fx0);
      if (along < -0.5 || along > len + 1.5 || side > 1.5 + m.userData.radius * 0.5) continue;
      const { dmg, crit } = rollDamage(1.5);
      damageMonster(m, dmg, new THREE.Vector3(fx0, 0, fz0), crit, 10, { power: 1.5 });
      n += 1;
    }
    if (n) { landHit(n, 0.09, 0.3, 2, 'hit'); moveEvent('dashStab'); }
  }
  // 발밑에서 가장 가까운 바닥 (낭떠러지 발판 포함, 허공이면 -60)
  function floorBelow() {
    const { x, z } = lp(); let g = groundAt(x, z);
    if (P.area !== 'dungeon' || !G.D?.pit) return g;
    if (G.D.pit.inPit(x, z)) g = -60;
    for (const p of G.D.pit.platforms) {
      if (p.off) continue;
      const inside = p.r !== undefined ? Math.hypot(x - p.x, z - p.z) <= p.r + EDGE : Math.abs(x - p.x) <= p.hw + EDGE && Math.abs(z - p.z) <= p.hd + EDGE;
      if (inside && p.top <= player.position.y + 0.1 && p.top > g) g = p.top;
    }
    return g;
  }
  // ---------- 낭떠러지 파쿠르: 함정, 깃발(체크포인트), 떨어지면 마지막 깃발로 ----------
  function updatePit(dt) {
    const C = G.D?.pit; if (!C) return;
    const { x, z } = lp(); const y = player.position.y;
    const hits = C.update(G.elapsed, dt, { px: x, pz: z, py: y, plat: P.plat });
    for (const h of hits) {
      if (save.hp <= 0 || G.fading) break;
      P.hurtCd = 0; hurt(Math.max(2, Math.round(5 * monDmgScale(G.D.T.lv) * h.dmg)), new THREE.Vector3(h.fx + DUNGEON_X, y, h.fz));
      if (h.kind === 'spin') { P.vy = 7; P.vx *= 0.3; P.vz *= 0.3; }
      burst(player.position.clone().add(new THREE.Vector3(0, 1, 0)), h.kind === 'fire' ? '#ff8a2a' : '#ffffff', 10, 5);
    }
    if (P.onGround && y > -0.6) {
      let cp = P.plat?.cp ? P.plat : null;
      if (!P.plat && y > -0.1) cp = z > 0 ? C.entry : C.exit;
      if (cp && cp !== run.pitCp) {
        if (cp.cp) { floatText(above(), '🚩', '#bfffd0'); sfx.coin(); }
        if (cp === C.exit && !C.crossed && run.pitCp !== C.exit) { // 처음 건넜다
          C.crossed = true; sfx.quest();
          const prize = 4 + run.floor * 3 + Math.round(C.d * 24); // v5.17: 어려운 낭떠러지일수록 상금이 크다
          addCoins(prize, above()); gainStat('agi', 6 + Math.round(C.d * 12));
          floatText(above().add(new THREE.Vector3(0, 0.8, 0)), '🏃 돌파!', '#bfffd0');
        }
        run.pitCp = cp;
      }
    }
    if (y < -7 && !G.fading && save.hp > 0) { // 떨어졌다: 마지막 깃발로
      const c = run.pitCp ?? C.entry;
      player.position.set(c.x + DUNGEON_X, (c.top ?? 0) + 0.05, c.z);
      P.vy = 0; P.vx = 0; P.vz = 0; P.dashT = 0; P.lunge = null; P.plunge = false; P.onGround = true; P.plat = null;
      P.hurtCd = 0; hurt(Math.max(3, Math.round(maxHp() * (0.06 + 0.08 * C.d)))); // v5.17: 쉬운 던전은 덜 아프고(6%) 어려운 던전은 더 아프다(14%)
      burst(player.position.clone().add(new THREE.Vector3(0, 1, 0)), '#bfe3ff', 14, 4);
      sfx.fail();
    }
  }
  function plungeLand() {
    P.plunge = false;
    const u = player.userData; u.land = 1.4;
    ringFx(player.position.clone(), '#ffe68a', 3.6); burst(player.position.clone().add(new THREE.Vector3(0, 0.2, 0)), '#d8c9a8', 18, 6);
    G.shake = Math.max(G.shake, 0.35);
    if (P.area !== 'dungeon') return;
    G.coach.did('plunge');
    if (!strike({ range: 3.4, mult: 1.7, kb: 11, stop: 0.11, shake: 0.45, launch: 7, fov: 3, sound: 'heavy' })) sfx.land();
    else if (run.train) G.drill.event('plunge');
  }
  // 꾹 누르면 모으고, 놓으면 한 바퀴 크게 벤다
  const chargeRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 48), new THREE.MeshBasicMaterial({ color: '#ffe68a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  chargeRing.rotation.x = -Math.PI / 2; chargeRing.renderOrder = 5; scene.add(chargeRing);
  function startHold(id = 'key') { P.holding = true; P.holdT = 0; P.holdId = id; }
  function cancelHold() { P.holding = false; P.holdId = null; P.charge = 0; P.chargeFull = false; }
  function releaseHold() {
    const c = P.charge ?? 0;
    cancelHold();
    if (c < 0.35 || P.area !== 'dungeon' || !canAct() || P.ride) return;
    G.coach.did('hold');
    const col = SWORD_FX[save.tools.sword]; const u = player.userData;
    P.attackCd = 0.45; P.combo = 0; P.spinT = 0.38; u.swing = 1; u.swingKind = 1; u.swingSpd = 3;
    slashFx(col, false, true); ringFx(player.position.clone(), c >= 1 ? '#ffb347' : '#ffe68a', 3 + c * 2.2);
    burst(player.position.clone().add(new THREE.Vector3(0, 0.6, 0)), '#ffb347', 8 + Math.round(c * 8), 7);
    const hit = strike({ range: 3 + c * 1.8, mult: 1.2 + c * 1.5, kb: 10 + c * 8, stop: 0.08 + c * 0.1, shake: 0.3 + c * 0.3, launch: c >= 1 ? 8 : 4, fov: c >= 1 ? 6 : 3, sound: 'heavy' });
    if (!hit) { sfx.spin(); G.shake = Math.max(G.shake, 0.15); }
    if (hit && run.train) { if (c >= 1) G.drill.event('chargeFull'); if (hit >= 3) G.drill.event('charge3'); }
    else if (hit) questEvent('move', 'charge');
  }
  function updateCharge(dt) {
    if (P.holding) {
      P.holdT += dt;
      const was = P.charge ?? 0;
      P.charge = P.area === 'dungeon' && canAct() && !P.ride ? Math.min(1, Math.max(0, (P.holdT - 0.3) / 0.55)) : 0;
      if (P.charge >= 1 && was < 1) { sfx.chargeFull(); burst(player.position.clone().add(new THREE.Vector3(0, 1.2, 0)), '#ffffff', 12, 4); }
      else if (P.charge > 0 && Math.floor(P.charge * 4) > Math.floor(was * 4)) sfx.chargeTick(P.charge);
    }
    const c = P.charge ?? 0;
    chargeRing.visible = c > 0;
    if (c > 0) {
      chargeRing.position.copy(player.position).setY(player.position.y + 0.08);
      const full = c >= 1;
      chargeRing.scale.setScalar(full ? 1.7 + Math.sin(G.elapsed * 30) * 0.08 : 0.5 + c * 1.1);
      chargeRing.material.color.set(full ? '#ffffff' : c > 0.6 ? '#ffb347' : '#ffe68a');
      chargeRing.material.opacity = 0.2 + c * 0.35;
      const u = player.userData; u.chargePose = c; unsheathe();
    } else player.userData.chargePose = 0;
  }
  // 파쿠르 중에는 기술(구르기와 끼운 기술 전부)을 끈다. 발판에서 실수로 굴러 떨어지지 않게.
  // 다른 발판 코스(던전 낭떠러지·섬)도 여기에 조건을 더하면 된다.
  function skillsOff() { // 파쿠르 놀이터·섬 발판·던전 낭떠러지 발판 위 (싸우는 넓은 섬 발판은 빼고), 발판에서 막 뛰어오른 동안
    if (pk.on) return true;
    if (P.plat) return !(P.plat.hw >= 3);
    return !P.onGround && G.elapsed - (P.platAt ?? -9) < 1.2;
  }
  function useSkill(id) {
    if (P.ride) return;
    if (skillsOff()) { if (G.elapsed - (useSkill.t ?? -9) > 2) { useSkill.t = G.elapsed; toast('🏃 파쿠르 중에는 기술을 쉬어요'); } return; }
    const S = SKILLS[id];
    if (!canAct() || G.ghost) return;
    const trial = run.train && P.area === 'dungeon' && G.drill.allows(id); // 훈련장에서는 배우기 전에도 체험
    if (id !== 'dash' && !save.skills.includes(id) && !trial) { toast(`🔒 ${S.icon} ${learnAt(id)}에서 배워요`); return; }
    if (P.cd[id] > 0) return;
    { const why = G.skills.blocked(id); if (why) { if (G.elapsed - (useSkill.w ?? -9) > 1.5) { useSkill.w = G.elapsed; toast(why); } return; } }
    const en = run.train && P.area === 'dungeon' ? 0 : S.en; // 훈련장에서는 기력이 들지 않는다
    if (save.energy < en) { toast('⚡ 부족'); return; }
    P.cd[id] = S.cd * (run.train ? G.drill.cdMul(id) : 1); save.energy -= en;
    P.work = null;
    if (G.skills.cast(id)) return; // v5.27 새 기술 12가지는 js/skills.js에
    if (id !== 'dash') unsheathe();
    if (id === 'dash') {
      // 누르고 있는 방향으로 구른다 (안 누르면 보는 방향). 처음엔 빠르고 끝에서 자연스럽게 걸음으로 이어진다
      const dir = P.inDir && G.elapsed - P.inDir.t < 0.12 ? P.inDir : { x: Math.sin(P.facing), z: Math.cos(P.facing) };
      P.dashT = DASH_T; P.dashX = dir.x; P.dashZ = dir.z;
      G.coach.did('roll');
      if (!G.camLock) { P.facing = Math.atan2(dir.x, dir.z); player.rotation.y = P.facing; }
      P.hurtCd = Math.max(P.hurtCd, 0.4);
      if (P.area === 'dungeon' && G.D && perfectDodge()) {
        // 아슬아슬 회피: 시간은 그대로 두고, 잔상과 작은 반짝임만. 다음 한 방은 치명타
        P.counter = 2.5; P.hurtCd = Math.max(P.hurtCd, 0.7); P.cd.dash = 0.15;
        afterImage(); counterFx(true); sfx.dodge();
        moveEvent('dodge');
      }
      sfx.dash();
      burst(player.position.clone().add(new THREE.Vector3(0, 0.3, 0)), '#e8e0d0', 8, 3);
    } else if (id === 'spin') {
      P.spinT = 0.4; player.userData.swing = 1;
      sfx.spin();
      slashFx(SWORD_FX[save.tools.sword], false, true);
      ringFx(player.position.clone(), '#ffe68a', 4.5);
      let hitAny = 0;
      if (P.area === 'dungeon') for (const m of [...monsters]) {
        const to = new THREE.Vector3(m.position.x + DUNGEON_X - player.position.x, 0, m.position.z - player.position.z);
        const d = to.length();
        if (d > 4.4 + m.userData.radius * 0.6) continue;
        const { dmg, crit } = rollDamage(1.6);
        damageMonster(m, dmg, d > 0.01 ? to.normalize() : null, crit, 13);
        hitAny += 1;
      }
      if (hitAny) { sfx.hit(); G.shake = 0.3; G.hitStop = 0.09; }
      if (run.train && hitAny >= 3) G.drill.event('spin3');
    } else if (id === 'bolt') {
      const t = P.area === 'dungeon' ? nearestMonster(18) : null;
      if (t) P.facing = Math.atan2(t.position.x + DUNGEON_X - player.position.x, t.position.z - player.position.z);
      const { dmg, crit } = rollDamage(1.0 + 0.15 * stat('int'));
      const p = lp();
      fireShot(p.x + Math.sin(P.facing) * 0.8, player.position.y + 1.4, p.z + Math.cos(P.facing) * 0.8, Math.sin(P.facing), Math.cos(P.facing), { speed: 22, dmg, color: '#fff38a', friendly: true, life: 1.1, crit });
      player.userData.swing = 1;
      sfx.magic();
    }
  }

  // 칼: 평소엔 등에 차고 있다가 공격하면 뽑는다. 던전에서는 계속 들고 있고, 나무·돌을 캘 때는 도끼로 바꿔 든다
  function unsheathe() { P.drawT = 3.5; if (!P.work && drawSword(player, true)) { sfx.draw(); sparkFx(player.position.clone().add(new THREE.Vector3(0, 1.6, 0)).addScaledVector(new THREE.Vector3(Math.sin(P.facing), 0, Math.cos(P.facing)), 0.3), '#ffffff'); } }
  function updateSwordCarry(dt) {
    P.drawT = Math.max(0, (P.drawT ?? 0) - dt);
    const u = player.userData;
    const work = Boolean(P.work) && !P.ride;
    u.tool.visible = work;
    const want = !work && !P.ride && (P.drawT > 0 || (P.area === 'dungeon' && !run.autoExit));
    if (drawSword(player, want) && !want) sfx.sheathe();
    if (u.sword?.userData.ring) u.sword.userData.ring.rotation.z += dt * 2;
  }
  // 아슬아슬 회피 잔상: 내 모습이 반투명하게 남았다가 사라진다
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
  function afterImage() {
    const g = player.clone(true);
    g.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } if (o.isSprite) o.visible = false; });
    const mt = ghostMat.clone(); g.traverse((o) => { if (o.isMesh) o.material = mt; });
    scene.add(g);
    fx.push({ obj: g, life: 0.35, max: 0.35, ghost: mt });
  }
  // 반격 준비: 발밑에 옅은 하늘색 고리가 남아 있는 동안 다음 공격이 치명타
  const counterRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 40), new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  counterRing.rotation.x = -Math.PI / 2; scene.add(counterRing);
  function counterFx(on) { counterRing.visible = on; if (on) burst(player.position.clone().add(new THREE.Vector3(0, 1, 0)), '#cff6ff', 6, 2.5); }
  function updateCounterRing() {
    counterRing.visible = P.counter > 0;
    if (!counterRing.visible) return;
    counterRing.position.copy(player.position).setY(player.position.y + 0.06);
    counterRing.material.opacity = Math.min(0.55, P.counter) * (0.75 + Math.sin(G.elapsed * 10) * 0.25);
  }
  // 공격이 닿기 직전(0.3초 안)에 구르면 아슬아슬 회피: 시간이 잠깐 느려지고 다음 공격은 무조건 치명타
  function perfectDodge() {
    const p = lp();
    if (tele.aboutToHit(p.x, p.z, player.position.y)) return true;
    for (const s of shots) {
      if (s.friendly || s.area !== 'dungeon') continue;
      const rx = p.x - s.mesh.position.x; const rz = p.z - s.mesh.position.z;
      if (Math.hypot(rx, rz) < 2.6 && rx * s.vx + rz * s.vz > 0) return true;
    }
    return monsters.some((m) => m.userData.state === 'dash' && !m.userData.hitP && Math.hypot(p.x - m.position.x, p.z - m.position.z) < m.userData.radius + 2.5);
  }



  const RED = new THREE.Color('#ff2020');
  const WHITE = new THREE.Color('#ffffff');

  // ---------- 적의 공격: 바닥 예고가 다 차오르면 터진다. 예고 밖으로 피하거나 구르면 안 맞는다. ----------
  const angTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
  const at = (m) => new THREE.Vector3(m.position.x + DUNGEON_X, 0, m.position.z);
  function hitBy(u, m, mult = 1, from = null) { hurt(Math.max(1, Math.round(u.dmg * mult)), from ?? at(m)); }
  function endAtk(m, rec, cd) { const u = m.userData; u.state = 'recover'; u.timer = rec; u.air = 0; u.cdT = cd ?? (u.boss ? (0.5 + Math.random() * 0.6) * u.tf : 0.9 + Math.random() * 1.3); if (rec >= 1.3) floatText(at(m).add(new THREE.Vector3(0, u.barY * u.sc + 0.6, 0)), '💫', '#ffe68a'); }
  function hopTo(m, tx, tz, peak) { // 예고가 차오르는 마지막 순간에 목표 지점으로 뛰어든다
    const u = m.userData; const sx = m.position.x; const sz = m.position.z;
    return (k) => { if (k < 0.55) { m.scale.y = u.sc * (1 - k * 0.3); return; } const q = (k - 0.55) / 0.45; m.scale.y = u.sc; m.position.x = sx + (tx - sx) * q; m.position.z = sz + (tz - sz) * q; u.air = Math.sin(q * Math.PI) * peak; };
  }
  function aimNear(m, maxD) { // 플레이어 쪽, 하지만 너무 멀지 않게
    const p = lp(); const dx = p.x - m.position.x; const dz = p.z - m.position.z; const d = Math.hypot(dx, dz) || 1;
    const k = Math.min(1, maxD / d);
    return clampDungeon(m.position.x + dx * k, m.position.z + dz * k, 1.5);
  }
  const ATK = {
    melee(m, u) { // 한 번 할퀴기
      const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
      tele.add({ owner: m, shape: 'cone', x: m.position.x, z: m.position.z, ang, r: u.radius + 1.9, half: 0.7, dur: 0.62 * u.tf, fire: (hit) => { if (hit) hitBy(u, m); u.kb.set(Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(5); endAtk(m, 0.8); } });
    },
    combo(m, u) { // 두 번 연속 할퀴기: 첫 번째를 피해도 두 번째가 따라온다
      const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
      const r = u.radius + (u.boss ? 3.2 : 1.9);
      tele.add({ owner: m, shape: 'cone', x: m.position.x, z: m.position.z, ang, r, half: 0.65, dur: 0.6 * u.tf, fire: (hit) => {
        if (hit) hitBy(u, m, 0.7);
        const q = lp(); const a2 = angTo(m.position.x, m.position.z, q.x, q.z); u.face = a2;
        tele.add({ owner: m, shape: 'cone', x: m.position.x, z: m.position.z, ang: a2, r: r + 0.6, half: 0.8, dur: 0.4 * u.tf, fire: (h2) => { if (h2) hitBy(u, m, 0.8); endAtk(m, 1.0); } });
      } });
    },
    hop(m, u) { // 슬라임: 플레이어 자리로 뛰어올라 내려찍기
      const [tx, tz] = aimNear(m, 5.5);
      tele.add({ owner: m, shape: 'circle', x: tx, z: tz, r: 1.7 + u.radius * 0.3, dur: 0.95 * u.tf, onTick: hopTo(m, tx, tz, 2.2), fire: (hit) => { if (hit) hitBy(u, m); burst(at(m), MON_COLOR[u.kind], 8, 4); endAtk(m, 0.9); } });
    },
    swoop(m, u) { // 박쥐: 줄 따라 급강하
      const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
      const len = Math.min(12, Math.hypot(p.x - m.position.x, p.z - m.position.z) + 3.5);
      tele.add({ owner: m, shape: 'line', x: m.position.x, z: m.position.z, ang, len, w: 1.3, dur: 0.7 * u.tf, fire: () => { Object.assign(u, { state: 'dash', dvx: Math.sin(ang), dvz: Math.cos(ang), dashSpd: 15, timer: len / 15, hitP: false }); } });
    },
    charge(m, u) { // 딱정벌레·여왕: 일직선 돌진. 벽에 박으면 한동안 어질어질
      const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
      const len = u.boss ? 18 : 11;
      tele.add({ owner: m, shape: 'line', x: m.position.x, z: m.position.z, ang, len, w: u.boss ? 3 : 1.8, dur: (u.boss ? 1.0 : 0.85) * u.tf, fire: () => { Object.assign(u, { state: 'dash', dvx: Math.sin(ang), dvz: Math.cos(ang), dashSpd: u.boss ? 17 : 15, timer: len / (u.boss ? 17 : 15), hitP: false, wallStun: true }); } });
    },
    spore(m, u) { // 버섯: 주위에 포자 폭발 + 잠깐 독 웅덩이
      tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: 3.3, dur: 1.15 * u.tf, fire: (hit) => { if (hit) hitBy(u, m); burst(at(m).setY(1), '#8aff5a', 16, 5); addTempHazard(m.position.x, m.position.z, 2.4, 'poison', 3); endAtk(m, 1.1); } });
    },
    beam(m, u) { // 도깨비불: 조준선 → 빠른 빛 한 발 (옆으로 비키면 피함)
      const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
      tele.add({ owner: m, shape: 'line', x: m.position.x, z: m.position.z, ang, len: 15, w: 0.9, dur: 0.75 * u.tf, fire: () => { shoot(m, u, ang, 19); endAtk(m, 0.5); } });
    },
    fan(m, u) { // 부채꼴 세 줄 (보스는 다섯 줄)
      const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
      const spread = u.boss ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.35, 0, 0.35];
      spread.forEach((o, i) => tele.add({ owner: m, shape: 'line', x: m.position.x, z: m.position.z, ang: ang + o, len: 16, w: 0.8, dur: 0.85 * u.tf, fire: () => { shoot(m, u, ang + o, 15); if (i === spread.length - 1) endAtk(m, 0.7); } }));
    },
    slam(m, u) { // 내려찍기: 넓은 원. 점프하거나 밖으로 피하기
      tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: u.radius + 3.6, dur: 1.1 * u.tf, ground: true, fire: (hit) => {
        if (hit) hitBy(u, m, 1.2); ringFx(at(m), u.lava ? '#ff7a2a' : '#ffb347', u.radius + 3.6); G.shake = 0.45; sfx.hit();
        if (u.lava) addTempHazard(m.position.x, m.position.z, 3, 'lava', 4);
        endAtk(m, 1.4);
      } });
    },
    sweep(m, u) { // 크게 휘두르기: 뒤쪽은 안전
      const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
      tele.add({ owner: m, shape: 'cone', x: m.position.x, z: m.position.z, ang, r: u.radius + 4.2, half: 1.15, dur: 0.85 * u.tf, fire: (hit) => { if (hit) hitBy(u, m); G.shake = 0.25; sfx.swing(); endAtk(m, 0.9); } });
    },
    leap(m, u) { // 높이 뛰어 플레이어 자리에 착지
      const [tx, tz] = aimNear(m, 15);
      tele.add({ owner: m, shape: 'circle', x: tx, z: tz, r: u.radius + 2.2, dur: 1.25 * u.tf, onTick: hopTo(m, tx, tz, 5), fire: (hit) => { if (hit) hitBy(u, m, 1.3); ringFx(at(m), '#ffb347', u.radius + 2.2); G.shake = 0.5; sfx.hit(); if (u.lava) addTempHazard(tx, tz, 2.6, 'lava', 4); endAtk(m, 1.5); } });
    },
    quake(m, u) { // 땅을 따라 세 번 터지는 충격
      const p = lp(); const ang = angTo(m.position.x, m.position.z, p.x, p.z); u.face = ang;
      for (let i = 0; i < 4; i++) {
        const [x, z] = clampDungeon(m.position.x + Math.sin(ang) * (3 + i * 3.4), m.position.z + Math.cos(ang) * (3 + i * 3.4), 1);
        tele.add({ owner: m, shape: 'circle', x, z, r: 2.4, delay: i * 0.3 * u.tf, dur: 0.75 * u.tf, ground: true, fire: (hit) => { if (hit) hitBy(u, m, 0.9, new THREE.Vector3(x + DUNGEON_X, 0, z)); ringFx(new THREE.Vector3(x + DUNGEON_X, 0, z), u.lava ? '#ff7a2a' : '#ffb347', 2.4); G.shake = 0.2; if (i === 3) endAtk(m, 1.2); } });
      }
    },
    rain(m, u) { // 하늘에서 떨어지는 것들: 하나는 내 자리, 나머지는 주변
      const p = lp(); const n = 4 + u.phase;
      const col = u.lava ? '#ff7a2a' : u.spec === 'spider:queen' ? '#bfeaff' : u.kind === 'wisp' ? '#ffd27a' : u.kind === 'slime' ? '#8aff5a' : '#c9b48a';
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2; const r = i === 0 ? 0 : 2.5 + Math.random() * 4;
        const [x, z] = clampDungeon(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 1.5);
        tele.add({ owner: m, shape: 'circle', x, z, r: 1.8, delay: i * 0.18, dur: 0.95 * u.tf, fire: (hit) => { const c = new THREE.Vector3(x + DUNGEON_X, 0.3, z); if (hit) hitBy(u, m, 0.8, c); burst(c, col, 10, 5); if (u.lava && i % 2) addTempHazard(x, z, 1.6, 'lava', 3); if (i === n - 1) endAtk(m, 1.0); } });
      }
      floatText(at(m).add(new THREE.Vector3(0, u.barY * u.sc + 0.6, 0)), '⬇⬇⬇', col);
    },
    wave(m, u) { // 퍼지는 충격파: 점프로 넘거나 구르기
      const n = u.phase >= 3 ? 2 : 1;
      tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: u.radius + 1.5, dur: 0.9 * u.tf, ground: true, fire: (hit) => {
        if (hit) hitBy(u, m);
        for (let i = 0; i < n; i++) tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: 0.6, delay: i * 0.75, dur: 0.05, fire: () => { tele.wave(m.position.x, m.position.z, { speed: 9, maxR: G.D.circle ? G.D.circle * 2 : 30, color: u.lava ? '#ff7a2a' : '#ffd27a', onHit: () => hitBy(u, m, 0.9) }); G.shake = 0.3; sfx.hit(); } });
        endAtk(m, 0.6 + n * 0.75);
      } });
      floatText(at(m).add(new THREE.Vector3(0, u.barY * u.sc + 0.6, 0)), '⤴ 점프!', '#ffd27a');
    },
    burst(m, u) { // 사방으로 빛 열두 발
      tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: 2.2, dur: 0.75 * u.tf, fire: (hit) => {
        if (hit) hitBy(u, m, 0.6);
        const off = Math.random(); for (let i = 0; i < 12; i++) shoot(m, u, (i / 12) * Math.PI * 2 + off, 7.5, 3.4);
        ringFx(at(m), '#ffd27a', 5); G.shake = 0.2; endAtk(m, 0.9);
      } });
    },
    spiral(m, u) { // 빙글빙글 도는 빛줄기 (틈으로 빠져나가기)
      tele.add({ owner: m, shape: 'circle', x: m.position.x, z: m.position.z, r: 2.2, dur: 0.6 * u.tf, fire: () => { u.spiral = { t: 2.4, cd: 0, a: Math.random() * 6 }; u.state = 'cast'; u.timer = 2.6; } });
    },
    blink(m, u) { // 사라졌다가 내 옆에 나타나 폭발
      const p = lp(); const a = Math.random() * Math.PI * 2;
      burst(at(m).setY(1.5), '#c9a0ff', 16, 6);
      const [x, z] = clampDungeon(p.x + Math.cos(a) * 6, p.z + Math.sin(a) * 6, 2);
      m.position.x = x; m.position.z = z;
      burst(at(m).setY(1.5), '#c9a0ff', 16, 6);
      ATK.burst(m, u);
    },
  };
  function shoot(m, u, ang, speed, life = 2.6) {
    const color = u.spec === 'wisp:ice' || u.spec === 'spider:queen' ? '#7fd8ff' : u.boss ? '#ffd27a' : MON_COLOR.wisp;
    fireShot(m.position.x, 1.2, m.position.z, Math.sin(ang), Math.cos(ang), { speed, dmg: Math.max(1, Math.round(u.dmg * (u.boss ? 0.7 : 1))), color, life });
    sfx.shoot();
  }
  // 보스는 체력이 줄 때마다 새 기술이 늘고 빨라진다 (3단계)
  const BOSS_PAT = {
    golem: [['slam', 'sweep', 'leap'], ['slam', 'sweep', 'leap', 'quake', 'rain'], ['quake', 'rain', 'wave', 'leap', 'sweep']],
    'slime:king': [['leap', 'slam'], ['leap', 'rain', 'slam', 'leap'], ['leap', 'wave', 'rain', 'leap']],
    'spider:queen': [['combo', 'fan', 'sweep'], ['combo', 'charge', 'rain', 'fan'], ['charge', 'rain', 'wave', 'combo']],
    'wisp:keeper': [['fan', 'burst'], ['fan', 'spiral', 'rain', 'burst'], ['spiral', 'blink', 'rain', 'wave', 'fan']],
    // 섬 던전 보스
    'shroom:king': [['slam', 'leap', 'rain'], ['slam', 'rain', 'leap', 'wave'], ['quake', 'rain', 'wave', 'spiral', 'leap']],
    'beetle:gold': [['charge', 'sweep', 'slam'], ['charge', 'sweep', 'leap', 'rain'], ['charge', 'quake', 'wave', 'leap', 'sweep']],
    'wisp:boo': [['fan', 'burst'], ['fan', 'blink', 'burst'], ['spiral', 'blink', 'fan', 'rain']],
    'golem:wind': [['slam', 'sweep', 'leap'], ['slam', 'spiral', 'wave', 'leap'], ['quake', 'spiral', 'wave', 'rain', 'sweep']],
    'golem:sky': [['slam', 'spiral', 'leap', 'wave'], ['quake', 'spiral', 'wave', 'rain', 'leap'], ['quake', 'spiral', 'wave', 'rain', 'sweep', 'leap', 'slam']],
    // v5.16 새 던전 보스
    'beetle:stag': [['charge', 'sweep', 'slam'], ['charge', 'sweep', 'leap', 'slam'], ['charge', 'quake', 'leap', 'sweep', 'rain']],
    'slime:captain': [['leap', 'slam', 'rain'], ['leap', 'wave', 'rain', 'slam'], ['leap', 'wave', 'spiral', 'rain', 'quake']],
    'golem:crystal': [['slam', 'sweep', 'fan'], ['slam', 'spiral', 'leap', 'rain'], ['quake', 'spiral', 'wave', 'rain', 'leap', 'sweep']],
    'wisp:aurora': [['fan', 'burst', 'blink'], ['fan', 'spiral', 'rain', 'burst', 'blink'], ['spiral', 'blink', 'rain', 'wave', 'fan', 'burst']],
    'spider:lava': [['combo', 'fan', 'sweep', 'charge'], ['combo', 'charge', 'rain', 'fan', 'slam'], ['charge', 'rain', 'wave', 'combo', 'quake', 'spiral']],
  };
  const CLOSE = new Set(['slam', 'sweep', 'combo', 'melee', 'spore']);
  function bossPick(u, d) {
    const pool = (BOSS_PAT[u.spec] ?? BOSS_PAT[u.kind] ?? BOSS_PAT.golem)[u.phase - 1].filter((p) => p !== u.last && (d < u.radius + 4 || !CLOSE.has(p)));
    return pool.length ? pick(pool) : null;
  }
  function mobPick(u, d) {
    const k = u.kind;
    if (k === 'slime') return d < 5.5 ? 'hop' : null;
    if (k === 'bat') return d < 8 ? 'swoop' : null;
    if (k === 'spider') return d < u.radius + 1.8 ? 'combo' : null;
    if (k === 'shroom') return d < 3 ? (Math.random() < 0.55 ? 'spore' : 'melee') : null;
    if (k === 'beetle') return d > 3.5 && d < 10 ? 'charge' : d < u.radius + 1.6 ? 'melee' : null;
    if (k === 'wisp') return d < 14 ? (u.shots % 3 === 2 ? 'fan' : 'beam') : null;
    return d < u.radius + 1.6 ? 'melee' : null;
  }
  const KEEP = { wisp: 7, bat: 5.5, slime: 3.8, beetle: 6 }; // 이 거리쯤에서 맴돈다
  function bossPhase(m) {
    const u = m.userData;
    u.phase += 1; u.tf = 1 - 0.14 * (u.phase - 1); u.speed *= 1.15;
    tele.cancel(m); u.spiral = null; u.air = 0;
    u.state = 'roar'; u.timer = 1.4; u.inv = 1.4;
    ringFx(at(m), '#ff5a5a', 9); G.shake = 0.6; sfx.quest();
    banner(`${'🔥'.repeat(u.phase - 1)} ${u.name}`, u.phase === 2 ? '분노!' : '마지막 힘!');
  }

  // v5.27 기술로 적을 멈춰 세운다. 보스와, 이미 큰 공격(돌진·시전)을 시작했거나 예고 중인 무거운 적은 멈추지 않고 느려지기만 한다.
  // 돌려주는 값: 정말 멈췄으면 true
  function stunMonster(m, t, slow = t) {
    const u = m.userData;
    if (u.hp <= 0 || u.dummy || u.falling) return false;
    u.slowT = Math.max(u.slowT ?? 0, slow);
    if (u.boss || u.state === 'dash' || u.state === 'cast' || u.state === 'roar') return false;
    if (u.state === 'tele') {
      if (!(u.kind === 'slime' || u.kind === 'bat' || u.kind === 'wisp')) return false;
      tele.cancel(m); u.air = 0; m.scale.setScalar(u.sc);
    }
    u.timer = u.state === 'stun' ? Math.max(u.timer, t) : t;
    u.state = 'stun'; u.cdT = Math.max(u.cdT, 0.6); u.aggro = true;
    return true;
  }
  function updateMonsters(dt) {
    const px = player.position.x - DUNGEON_X; const pz = player.position.z;
    const busy = monsters.reduce((n, o) => n + (!o.userData.boss && (o.userData.state === 'tele' || o.userData.state === 'dash') ? 1 : 0), 0);
    const maxBusy = run.floor >= 3 || run.arena ? 3 : 2;
    let tokens = maxBusy - busy;
    let bossM = null;
    for (const m of [...monsters]) {
      const u = m.userData;
      if (u.hp <= 0) continue;
      if (u.falling) { // 낭떠러지로 떨어지는 중
        u.fallV += 40 * dt; m.position.y -= u.fallV * dt; m.rotation.x += dt * 5;
        if (m.position.y < -9) killMonster(m);
        continue;
      }
      if (u.boss) bossM = m;
      const dx = px - m.position.x; const dz = pz - m.position.z; const d = Math.hypot(dx, dz) || 0.001;
      let mvx = 0; let mvz = 0; let spd = u.speed;
      u.timer -= dt; u.cdT = Math.max(0, u.cdT - dt); u.inv = Math.max(0, (u.inv ?? 0) - dt);
      const ox0 = m.position.x; const oz0 = m.position.z;
      if (u.dummy) { [mvx, mvz, spd] = u.dummy(m, dt, dx, dz, d); } // 훈련장 허수아비·과녁
      else if (u.state === 'stun' || u.state === 'recover') { if (u.timer <= 0) u.state = 'chase'; }
      else if (u.state === 'roar') { m.scale.setScalar(u.sc * (1 + Math.sin(G.elapsed * 30) * 0.04)); if (u.timer <= 0) { m.scale.setScalar(u.sc); u.state = 'chase'; u.cdT = 0.3; } }
      else if (u.state === 'tele') { if (u.timer <= 0) u.state = 'chase'; } // 예고가 끝나면 콜백이 상태를 바꾼다 (안전장치)
      else if (u.state === 'cast') {
        const S = u.spiral;
        if (S) { S.t -= dt; S.cd -= dt; if (S.cd <= 0) { S.cd = 0.13; S.a += 0.42; for (const o of [0, Math.PI]) shoot(m, u, S.a + o, 7, 3.6); } if (S.t <= 0) { u.spiral = null; endAtk(m, 0.8); } }
        else if (u.timer <= 0) u.state = 'chase';
      } else if (u.state === 'dash') {
        mvx = u.dvx; mvz = u.dvz; spd = u.dashSpd ?? 13;
        if (!u.hitP && d < u.radius + 0.9 && player.position.y < 1.6) { u.hitP = true; hitBy(u, m); }
        if (u.timer <= 0) { u.wallStun = false; endAtk(m, 0.9); }
      } else if ((d < (u.boss ? 24 : 13) && !(u.boss && G.D.pit && pz > G.D.pit.z0 - 1)) || u.aggro) { // 보스는 낭떠러지를 다 건너야 깨어난다
        u.state = 'chase';
        u.aggro = true;
        const act = u.cdT <= 0 && (u.boss || tokens > 0) ? (u.boss ? bossPick(u, d) : mobPick(u, d)) : null;
        if (act) {
          if (!u.boss) tokens -= 1;
          u.last = act; u.shots += 1;
          u.state = 'tele'; u.timer = 5; u.face = Math.atan2(dx, dz);
          ATK[act](m, u);
        } else {
          // 다가가기 · 맴돌기: 공격 차례가 아니면 둘러싸고 빙빙 돈다
          const keep = u.boss ? (u.kind === 'wisp' ? 8 : u.radius + 2.5) : (u.cdT > 0 || tokens <= 0 ? Math.max(4.2, KEEP[u.kind] ?? 3.6) : (KEEP[u.kind] ?? u.radius + 1.2));
          const tx = (-dz / d) * u.strafe; const tz = (dx / d) * u.strafe;
          if (d > keep + 1) { mvx = dx / d + tx * 0.25; mvz = dz / d + tz * 0.25; }
          else if (d < keep - 1.2) { mvx = -dx / d * 0.8 + tx * 0.4; mvz = -dz / d * 0.8 + tz * 0.4; spd *= 0.8; }
          else { mvx = tx * 0.7; mvz = tz * 0.7; spd *= 0.7; }
          if (Math.random() < dt * 0.25) u.strafe = -u.strafe;
        }
      } else {
        u.state = 'idle';
        u.wander -= dt;
        if (u.wander <= 0) { u.wander = 2 + Math.random() * 4; u.dir = Math.random() * Math.PI * 2; }
        mvx = Math.sin(u.dir) * 0.35; mvz = Math.cos(u.dir) * 0.35;
        if (Math.hypot(m.position.x - u.home.x, m.position.z - u.home.z) > 8) { mvx = (u.home.x - m.position.x) * 0.1; mvz = (u.home.z - m.position.z) * 0.1; }
      }
      if (u.summon && u.aggro) {
        u.sumT -= dt;
        if (u.sumT <= 0) {
          u.sumT = u.phase >= 3 ? 6 : 9;
          if (monsters.filter((o) => o.userData.spec === 'spider:mini').length < 6) {
            for (const s of [-1, 1]) { const [sx, sz] = clampDungeon(m.position.x + s * 3, m.position.z + 1.5, 2); spawnMonster('spider:mini', sx, sz, { aggro: true }); }
            floatText(at(m).add(new THREE.Vector3(0, 6, 0)), '🕷️🕷️', '#dff6ff');
          }
        }
      }
      if (u.slowT > 0) { u.slowT -= dt; spd *= 0.45; } // v5.27 얼음 고리 등으로 느려진 동안
      let nx = m.position.x + (mvx * spd + u.kb.x) * dt; let nz = m.position.z + (mvz * spd + u.kb.z) * dt;
      u.kb.multiplyScalar(Math.max(0, 1 - dt * 8));
      [nx, nz] = pushOut(nx, nz, u.radius * 0.6, G.D.colliders, true);
      [nx, nz] = clampDungeon(nx, nz, u.radius * 0.6 + 0.4);
      if (G.D.pit && !u.fly && !(u.air > 0.05) && G.D.pit.inPit(nx, nz) && !G.D.pit.onIsland(nx, nz)) {
        // 걸어서는 낭떠러지에 안 들어간다. 세게 밀려나거나 돌진·뛰어들다 빠지면 떨어진다 (보스는 제자리로)
        const safe0 = !G.D.pit.inPit(ox0, oz0) || G.D.pit.onIsland(ox0, oz0);
        if (u.boss) { nx = safe0 ? ox0 : u.home.x; nz = safe0 ? oz0 : u.home.z; }
        else if (safe0 && u.kb.length() < 4 && u.state !== 'dash') { nx = ox0; nz = oz0; }
        else {
          m.position.x = nx; m.position.z = nz; u.falling = true; u.fallV = 0; u.state = 'stun'; u.timer = 9;
          floatText(at(m).add(new THREE.Vector3(0, 2.2, 0)), '⬇', '#ffe68a'); sfx.swing();
          continue;
        }
      }
      m.position.x = nx; m.position.z = nz;
      if (u.state === 'dash' && u.wallStun && Math.hypot(nx - ox0, nz - oz0) < spd * dt * 0.4) { // 벽에 쿵!
        u.wallStun = false; G.shake = 0.3; sfx.hit(); burst(at(m).setY(1), '#e8e0d0', 12, 4); endAtk(m, u.boss ? 2.2 : 1.8);
      }
      if (u.state === 'tele' || u.state === 'dash') m.rotation.y = u.face ?? Math.atan2(dx, dz);
      else if (u.ai === 'ranged' || u.state === 'roar') m.rotation.y = Math.atan2(dx, dz);
      else if (mvx || mvz) m.rotation.y = Math.atan2(mvx, mvz);
      animateMonster(m, G.elapsed + m.id, Boolean(mvx || mvz));
      if (u.liftV || u.lift > 0) { // 띄워 올려진 적
        u.lift = (u.lift || 0) + u.liftV * dt; u.liftV -= 28 * dt;
        if (u.lift <= 0) { u.lift = 0; u.liftV = 0; burst(at(m).setY(0.2), '#d8c9a8', 6, 3); }
      }
      if (u.air || u.lift) m.position.y += (u.air || 0) + (u.lift || 0);
      if (u.squash > 0) { u.squash -= dt; if (u.squash <= 0) m.scale.setScalar(u.sc); }
      // 빨간 번쩍 = 공격 예고, 흰 번쩍 = 맞음
      if (u.flash > 0) u.flash -= dt;
      const warn = (u.state === 'tele' || u.state === 'roar') && Math.sin(G.elapsed * 30) > 0;
      const mode = u.flash > 0 ? 2 : warn ? 1 : 0;
      if (mode !== u.glowMode) {
        u.glowMode = mode;
        for (const gl of u.glow) {
          if (mode === 2) { gl.o.material.emissive.copy(WHITE); gl.o.material.emissiveIntensity = 0.8; }
          else if (mode === 1) { gl.o.material.emissive.copy(RED); gl.o.material.emissiveIntensity = 0.9; }
          else { gl.o.material.emissive.copy(gl.em); gl.o.material.emissiveIntensity = gl.ei; }
        }
      }
      u.bar.quaternion.copy(camera.quaternion);
      if (m.parent) m.getWorldQuaternion(tmpQ), u.bar.quaternion.premultiply(tmpQ.invert());
    }
    tele.update(dt, px, pz, player.position.y, new Set(monsters));
    // 보스 체력 막대
    const bb = $('bossBar');
    if (bossM && (bossM.userData.aggro || bossM.userData.state !== 'idle')) {
      bb.classList.remove('hidden');
      setText('bossName', `👑 ${bossM.userData.name}${bossM.userData.phase > 1 ? ` ${'🔥'.repeat(bossM.userData.phase - 1)}` : ''}`);
      $('bossFill').style.width = `${Math.max(0, bossM.userData.hp / bossM.userData.maxHp) * 100}%`;
    } else bb.classList.add('hidden');
  }
  const tmpQ = new THREE.Quaternion();
  return {
    spawnMonster, removeMonsterMesh, shots, fireShot, updateShots, damageMonster, shovePlayer, hurt, rollDamage, nearestMonster, toLocal, strike, landHit,
    faceTarget, attack, floorBelow, updatePit, plungeLand, startHold, cancelHold, releaseHold, updateCharge, skillsOff, useSkill, unsheathe,
    updateSwordCarry, afterImage, updateCounterRing, stunMonster, updateMonsters,
  };
}
