// Mixamo 동작 재생기.
// assets/anims/motions.bin (tools/mixamo/bake.mjs가 우리 캐릭터 뼈대에 맞춰 구운 것)을 읽어,
// 아바타마다 "지금 어떤 자세여야 하는지"를 뼈별 회전값으로 내어 준다. 뼈에 실제로 입히는 일은 skin.js가 한다.
// 동작과 동작 사이는 늘 섞어서 넘어간다: 서기↔걷기↔달리기는 속도에 따라, 점프·낙하·착지·구르기·휘두르기는 짧게 겹쳐서.

import { versioned } from './ver.js';

const asset = (f) => versioned(new URL(`../assets/anims/${f}`, import.meta.url).href);
export const MOTION_URL = asset('motions.bin');
export const motionsOff = (() => { try { return new URLSearchParams(location.search).has('nomotion') || localStorage.getItem('fv_nomotion') === '1'; } catch { return false; } })();

let pending = null;
// 한 번만 받는다. 못 받으면 null (그러면 예전처럼 코드로 만든 동작만 쓴다).
export function loadMotions(url = MOTION_URL) {
  if (motionsOff) return Promise.resolve(null);
  pending ??= fetch(url).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(parse)
    .catch((err) => { console.warn('[motion] 동작 파일을 못 불러왔어요:', err?.message ?? err); return null; });
  return pending;
}

function parse(buf) {
  const hl = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const nb = head.bones.length;
  const q16 = new Int16Array(buf, 4 + hl, head.qLen);
  const pOff = 4 + hl + head.qLen * 2; const pAll = new Float32Array(buf, pOff + ((4 - (pOff % 4)) % 4), head.pLen);
  const clips = {};
  for (const c of head.clips) {
    const Q = new Float32Array(c.n * nb * 4);
    for (let i = 0; i < Q.length; i++) Q[i] = q16[c.q + i] / 32767;
    clips[c.name] = { ...c, Q, P: pAll.subarray(c.p, c.p + c.n * 3) };
  }
  return { bones: head.bones.map((b) => b.toLowerCase()), nb, clips, restHip: head.restHip, height: head.height };
}

// ---- 자세 다루기 (q: 뼈마다 4개, p: 허리 위치 3개) ----
function sample(c, t, nb, q, p) {
  const n = c.n; let f = t * c.fps; let i0; let i1;
  if (c.loop) { f = ((f % n) + n) % n; i0 = Math.floor(f); i1 = (i0 + 1) % n; } else { f = Math.max(0, Math.min(n - 1, f)); i0 = Math.floor(f); i1 = Math.min(n - 1, i0 + 1); }
  const k = f - i0; const Q = c.Q; const a = i0 * nb * 4; const b = i1 * nb * 4;
  for (let i = 0; i < nb * 4; i += 4) {
    const ax = Q[a + i]; const ay = Q[a + i + 1]; const az = Q[a + i + 2]; const aw = Q[a + i + 3];
    let bx = Q[b + i]; let by = Q[b + i + 1]; let bz = Q[b + i + 2]; let bw = Q[b + i + 3];
    if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
    const x = ax + (bx - ax) * k; const y = ay + (by - ay) * k; const z = az + (bz - az) * k; const w = aw + (bw - aw) * k;
    const l = 1 / Math.hypot(x, y, z, w);
    q[i] = x * l; q[i + 1] = y * l; q[i + 2] = z * l; q[i + 3] = w * l;
  }
  const P = c.P; const pa = i0 * 3; const pb = i1 * 3;
  p[0] = P[pa] + (P[pb] - P[pa]) * k; p[1] = P[pa + 1] + (P[pb + 1] - P[pa + 1]) * k; p[2] = P[pa + 2] + (P[pb + 2] - P[pa + 2]) * k;
}
// dst를 src 쪽으로 w만큼 섞는다. 뼈 i0..i1-1만 (허리 위치는 withP일 때)
function mix(q, p, sq, sp, w, i0, i1, withP) {
  if (w <= 0) return;
  for (let i = i0 * 4; i < i1 * 4; i += 4) {
    const ax = q[i]; const ay = q[i + 1]; const az = q[i + 2]; const aw = q[i + 3];
    let bx = sq[i]; let by = sq[i + 1]; let bz = sq[i + 2]; let bw = sq[i + 3];
    if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
    const x = ax + (bx - ax) * w; const y = ay + (by - ay) * w; const z = az + (bz - az) * w; const ww = aw + (bw - aw) * w;
    const l = 1 / Math.hypot(x, y, z, ww);
    q[i] = x * l; q[i + 1] = y * l; q[i + 2] = z * l; q[i + 3] = ww * l;
  }
  if (withP) { p[0] += (sp[0] - p[0]) * w; p[1] += (sp[1] - p[1]) * w; p[2] += (sp[2] - p[2]) * w; }
}
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
const toward = (cur, target, dt, up, down = up) => cur + (target - cur) * Math.min(1, dt * (target > cur ? up : down));

// 휘두르기 종류(models.js의 swingKind) → 동작
const SWING = { 1: 'slash1', 2: 'slash2', 3: 'chop', 4: 'stab' };
const UP0 = 1; // 뼈 목록에서 윗몸이 시작하는 자리 (0은 허리)

export class Motion {
  // H: 아바타 키 (animateHumanoid에 주는 속도와 같은 단위). 걷기·달리기 동작의 "원래 속도"를 여기에 맞춘다
  constructor(set, H = 2.95) {
    this.set = set; this.H = H; const nb = set.nb;
    this.low0 = set.bones.indexOf('leftupleg'); // 여기부터 끝까지가 다리
    this.q = new Float32Array(nb * 4); this.p = new Float32Array(3);
    this.tq = new Float32Array(nb * 4); this.tp = new Float32Array(3);
    this.uq = new Float32Array(nb * 4); this.up = new Float32Array(3);
    this.fq = new Float32Array(nb * 4); this.fp = new Float32Array(3); this.fw = 0; this.fDur = 0.1;
    this.on = 0;            // 0이면 아직 한 번도 안 돌았다 (skin.js가 예전 동작을 쓴다)
    this.ovUp = 0; this.ovLow = 0; // 다른 코드가 팔·다리 자세를 직접 잡고 있는 정도 (skin.js가 알아내어 적는다)
    this.poseUp = false;    // 모으기처럼 예전 동작(코드)으로 보여 줄 윗몸 자세가 있을 때
    this.idleT = Math.random() * 10; this.phase = Math.random(); this.sv = 0; this.move = 0;
    this.air = 0; this.fallT = 0; this.rollW = 0; this.rollT = 0; this.stand = 1;
    this.holding = false; this.grip = 0; // 손에 칼(무기)을 들고 있는지 (skin.js가 적는다) → 칼끝이 앞을 보게 손목을 돌리는 정도
    this.land = null; this.atk = null; this.lastSwing = 0; this.lastLand = 0; this.headMix = 1;
    this.loco = ['walk', 'run', 'sprint'].map((n) => set.clips[n]).filter(Boolean).map((c) => ({ c, v: c.speed * H }));
    sample(set.clips.idle, this.idleT, nb, this.q, this.p);
  }

  freeze(dur = 0.1) { this.fq.set(this.q); this.fp.set(this.p); this.fw = 1; this.fDur = dur; }

  // animateHumanoid가 끝날 때마다 부른다. u: 아바타 userData (swing·land 같은 신호를 읽는다)
  drive(u, speed, dt, airborne, ex) {
    const S = this.set; const C = S.clips; const nb = S.nb; const q = this.q; const p = this.p; const tq = this.tq; const tp = this.tp;
    dt = Math.min(dt, 0.1); speed = Math.max(0, speed);
    if (this.preview) { sample(C[this.preview.clip], this.preview.t, nb, q, p); this.on = 1; return; } // 동작 하나만 골라 보기 (점검용)
    const rolling = ex.roll != null; const vy = ex.vy ?? 0;
    // ---- 서기 ↔ 걷기 ↔ 달리기: 속도를 부드럽게 따라가며 섞는다 ----
    this.sv = toward(this.sv, speed, dt, 9, 12);
    this.move = toward(this.move, speed > 0.1 ? 1 : 0, dt, 10, 8);
    this.idleT += dt;
    sample(C.idle, this.idleT, nb, q, p);
    if (this.move > 0.005 && this.loco.length) {
      const L = this.loco; const sv = Math.max(this.sv, 0.2);
      let i = 0; while (i < L.length - 2 && sv > L[i + 1].v) i++;
      const A = L[i]; const B = L[Math.min(L.length - 1, i + 1)];
      const b = B === A ? 0 : clamp01((sv - A.v) / (B.v - A.v));
      const stride = (A.v * A.c.dur) * (1 - b) + (B.v * B.c.dur) * b; // 한 바퀴(두 걸음)에 가는 거리
      const cyc = A.c.dur * (1 - b) + B.c.dur * b;
      const rate = Math.max(0.55 / cyc, Math.min(1.6 / cyc, sv / stride));
      this.phase = (this.phase + dt * rate) % 1;
      sample(A.c, ((this.phase + A.c.phase) % 1) * A.c.dur, nb, tq, tp);
      if (b > 0.001) { sample(B.c, ((this.phase + B.c.phase) % 1) * B.c.dur, nb, this.uq, this.up); mix(tq, tp, this.uq, this.up, b, 0, nb, true); }
      mix(q, p, tq, tp, smooth(this.move), 0, nb, true);
    }
    // ---- 공중: 오를 때는 점프 자세, 내려올 때는 낙하 자세 ----
    this.air = toward(this.air, airborne && !rolling ? 1 : 0, dt, 16, 12);
    if (this.air > 0.005) {
      this.fallT += dt;
      sample(C.jump, clamp01(1 - vy / 12) * C.jump.dur, nb, tq, tp);
      const f = smooth((2 - vy) / 9);
      if (f > 0.001) { sample(C.fall, this.fallT, nb, this.uq, this.up); mix(tq, tp, this.uq, this.up, f, 0, nb, true); }
      mix(q, p, tq, tp, smooth(this.air), 0, nb, true);
    }
    // ---- 착지: 무릎을 굽혀 받고 일어선다 (달리던 중이면 살짝만) ----
    const landNow = u.land ?? 0;
    if (landNow > this.lastLand + 0.05 && C.land) this.land = { t: 0, k: Math.min(1, 0.4 + landNow * 0.3) };
    this.lastLand = landNow;
    if (this.land) {
      const a = this.land; a.t += dt;
      const w = Math.min(1, a.t / 0.05) * (1 - smooth((a.t - 0.2) / 0.3)) * a.k * (1 - 0.75 * clamp01(this.sv / 8));
      if (a.t > 0.5 || airborne) this.land = null;
      else { sample(C.land, 0.03 + a.t * 1.5, nb, tq, tp); mix(q, p, tq, tp, w, 0, nb, true); }
    }
    // ---- 구르기: 게임이 알려 주는 진행도(0~1)에 딱 맞춰 돈다 ----
    this.rollW = toward(this.rollW, rolling ? 1 : 0, dt, 30, 11);
    if (rolling) this.rollT = C.roll.a + (C.roll.b - C.roll.a) * clamp01(ex.roll);
    else if (this.rollW > 0.005) this.rollT = Math.min(C.roll.dur, this.rollT + dt);
    if (this.rollW > 0.005) { sample(C.roll, this.rollT, nb, tq, tp); mix(q, p, tq, tp, smooth(this.rollW), 0, nb, true); }
    // ---- 휘두르기: 새로 휘두르면 그 동작의 "베는 순간" 바로 앞에서 시작해 빠르게 벤다 ----
    const sw = u.swing ?? 0;
    if (sw > this.lastSwing + 0.02 && sw > 0.5) {
      const c = C[SWING[u.swingKind ?? 1]] ?? C.slash1;
      if (c) { const spd = u.swingSpd ?? 4; const t = Math.max(c.t0 - 0.06, c.hit - 0.33, 0); this.atk = { c, t, w: 1, fast: Math.max(1.2, (c.hit - t) / (0.42 / spd)), life: 1 / spd + 0.04, age: 0 }; this.freeze(0.07); }
    }
    this.lastSwing = sw;
    this.stand = toward(this.stand, airborne || speed > 0.1 || rolling ? 0 : 1, dt, 10);
    this.poseUp = (u.chargePose ?? 0) > 0 && sw <= 0;
    if (this.atk) {
      const a = this.atk; a.age += dt;
      a.t += dt * (a.t < a.c.hit + 0.04 ? a.fast : 1.25);
      if (a.age > a.life || a.t > a.c.dur - 0.3) a.w -= dt / 0.26;
      if (a.w <= 0 || rolling) this.atk = null;
      else {
        const w = smooth(a.w); sample(a.c, a.t, nb, tq, tp);
        mix(q, p, tq, tp, w, UP0, this.low0, false);                 // 윗몸은 늘 휘두른다
        const wl = w * this.stand; mix(q, p, tq, tp, wl, 0, UP0, true); mix(q, p, tq, tp, wl, this.low0, nb, false); // 서 있을 때만 다리·허리까지
      }
    }
    // ---- 갑자기 바뀐 순간(휘두르기 시작)은 직전 자세에서 짧게 이어 준다 ----
    if (this.fw > 0) { this.fw -= dt / this.fDur; if (this.fw > 0) mix(q, p, this.fq, this.fp, smooth(this.fw), 0, nb, true); }
    this.headMix = 1 - smooth(this.move);
    this.grip = toward(this.grip, this.holding && !this.atk ? 1 : 0, dt, 12, 20);
    this.on = 1;
  }
}
