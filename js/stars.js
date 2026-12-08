// 진짜 밤하늘: 별 목록 풀기 · 오늘 날짜와 게임 시각에 맞는 하늘 계산 · 망원경 화면(별자리 찾기)
import * as THREE from '../vendor/three.mjs';
import { STAR_DATA, STAR_NAMES, CONSTELLATIONS, ASTERISMS } from './stardata.js?v=5.4';

const RAD = Math.PI / 180;
export const SEOUL = { lat: 37.57, lon: 126.98 }; // 하늘을 올려다보는 곳

// ---------- 별 목록 풀기 ----------
const n36 = (s, i, w) => parseInt(s.slice(i, i + w), 36);
// 적경·적위(도) → 길이 1짜리 방향 [x, y, z] (z가 하늘의 북극)
const unit = (raDeg, decDeg) => { const a = raDeg * RAD; const d = decDeg * RAD; const c = Math.cos(d); return [c * Math.cos(a), c * Math.sin(a), Math.sin(d)]; };
const pt6 = (s, i) => unit(n36(s, i, 3) / 100, n36(s, i + 3, 3) / 100 - 90);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

// 별 색: 푸른 별(뜨거움) → 흰 별 → 주황 별(차가움)
const BV_STOPS = [[-0.4, [155, 180, 255]], [0, [202, 216, 255]], [0.3, [248, 247, 255]], [0.6, [255, 244, 232]], [1, [255, 218, 170]], [1.5, [255, 190, 120]], [2, [255, 160, 95]]];
export function starColor(bv) {
  if (bv <= BV_STOPS[0][0]) return BV_STOPS[0][1];
  for (let i = 1; i < BV_STOPS.length; i++) {
    const [b, c] = BV_STOPS[i];
    if (bv <= b) { const [a, p] = BV_STOPS[i - 1]; const k = (bv - a) / (b - a); return [p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k, p[2] + (c[2] - p[2]) * k]; }
  }
  return BV_STOPS[BV_STOPS.length - 1][1];
}

// 밝은 순서로 들어 있다. e 방향 · mag 등급(작을수록 밝음) · rgb 색
export const STARS = [];
for (let i = 0; i < STAR_DATA.length; i += 8) {
  const rgb = starColor(n36(STAR_DATA, i + 7, 1) * 0.1 - 0.4).map(Math.round);
  STARS.push({ e: pt6(STAR_DATA, i), mag: n36(STAR_DATA, i + 6, 1) * 0.2 - 1.5, rgb, css: `rgb(${rgb.join(',')})` });
}
const NAMED = STAR_NAMES.map(([ra, dec, mag, name]) => ({ e: unit(ra, dec), mag, name }));

// 별자리 찾기에 나오는 것들과 한 줄 설명
const FACTS = {
  Ori: '겨울 밤의 사냥꾼. 허리띠 별 세 개가 나란하고, 붉은 베텔게우스와 푸른 리겔이 빛나요.',
  BigDipper: '큰곰자리 꼬리에 있는 국자 모양 별 일곱 개. 국자 끝 두 별을 이어 다섯 배쯤 가면 북극성이에요.',
  UMa: '북두칠성을 품은 큰 곰. 봄 밤에 하늘 높이 올라와요.',
  UMi: '꼬리 끝 별이 북극성이에요. 북극성은 밤새 북쪽에서 거의 움직이지 않아요.',
  Cas: 'W 모양으로 놓인 별 다섯 개. 북두칠성 반대쪽에서 북극성 찾는 걸 도와줘요.',
  Cyg: '은하수 위를 나는 백조. 십자 모양이라 북십자성이라고도 해요. 꼬리 별이 데네브예요.',
  Lyr: '여름 밤 머리 위에서 빛나는 베가(직녀성)가 있는 작은 별자리.',
  Aql: '알타이르(견우성)가 있어요. 은하수를 사이에 두고 직녀성과 마주 봐요.',
  Sco: '여름 남쪽 하늘의 S자 전갈. 심장 자리에 붉은 안타레스가 있어요.',
  Leo: '봄 밤의 사자. 머리는 물음표를 뒤집은 모양이고 가슴에 레굴루스가 있어요.',
  Gem: '나란히 선 쌍둥이 형제. 머리 별이 카스토르와 폴룩스예요.',
  Tau: 'V자 얼굴에 붉은 눈 알데바란. 어깨에는 플레이아데스(좀생이별)가 모여 있어요.',
  CMa: '밤하늘에서 가장 밝은 별 시리우스가 있어요.',
  CMi: '별 두 개로 된 작은 개. 밝은 별이 프로키온이에요.',
  Aur: '오각형 모양. 노란 별 카펠라가 겨울 밤 머리 위에서 빛나요.',
  Peg: '날개 달린 말. 커다란 사각형이 몸통이라 가을 하늘에서 찾기 쉬워요.',
  And: '페가수스 사각형 귀퉁이에서 뻗어 나와요. 맨눈으로 보이는 가장 먼 천체, 안드로메다은하가 여기 있어요.',
  Per: '카시오페이아 옆의 용사. 밝기가 변하는 별 알골이 있어요.',
  Vir: '봄 하늘의 큰 별자리. 푸르스름한 흰 별 스피카가 있어요.',
  Boo: '연 모양 별자리. 북두칠성 손잡이를 따라 휘어 가면 주황빛 아크투루스가 나와요.',
  Sgr: '여름 남쪽 하늘의 찻주전자 모양. 그쪽이 우리 은하의 한가운데예요.',
  Her: '가운데 사다리꼴이 몸통인 힘센 영웅.',
  CrB: '반원 모양으로 놓인 작은 왕관.',
  Cep: '뾰족지붕 집 모양. 카시오페이아 옆에 있는 왕이에요.',
  Ari: '별 서너 개가 살짝 굽은 작은 별자리. 밝은 별이 하말이에요.',
  Del: '마름모에 꼬리가 달린 작고 귀여운 돌고래.',
  Dra: '북극성 둘레를 구불구불 감싸는 긴 용.',
  SummerTriangle: '베가(직녀성)·알타이르(견우성)·데네브를 이은 커다란 삼각형.',
  WinterTriangle: '베텔게우스·시리우스·프로키온을 이은 삼각형.',
  SpringTriangle: '아크투루스·스피카·데네볼라를 이은 삼각형.',
  AutumnSquare: '페가수스의 몸통. 가을 밤 머리 위에 커다란 네모가 떠요.',
};
export const QUIZ_IDS = Object.keys(FACTS);

function makeFigure(id, name, lines, kind, rank, labelAt) {
  const polys = lines.map((s) => { const a = []; for (let i = 0; i < s.length; i += 6) a.push(pt6(s, i)); return a; });
  const c = [0, 0, 0];
  for (const p of polys) for (const v of p) { c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; }
  const len = Math.hypot(c[0], c[1], c[2]) || 1; c[0] /= len; c[1] /= len; c[2] /= len;
  let rad = 0;
  for (const p of polys) for (const v of p) rad = Math.max(rad, Math.acos(Math.min(1, dot(c, v))));
  return { id, name, kind, rank, polys, center: c, rad, label: labelAt ?? c, fact: FACTS[id] ?? '' };
}
export const FIGURES = [
  ...Object.entries(CONSTELLATIONS).map(([id, C]) => makeFigure(id, C.n, C.l, 'con', C.r, unit(C.p[0], C.p[1]))),
  ...Object.entries(ASTERISMS).map(([id, A]) => makeFigure(id, A.n, A.l, 'ast', 1)),
];
const FIG = Object.fromEntries(FIGURES.map((F) => [F.id, F]));

// ---------- 하늘 계산 ----------
let testDate = null; // 확인용: 날짜를 바꿔서 다른 계절 하늘 보기
export function setSkyDate(d) { testDate = d ? new Date(d) : null; }
// 게임 시각이 가리키는 진짜 날짜. 새벽(12시 전)은 다음 날로 이어서 밤새 하늘이 끊기지 않게 한다
function nightDate(hour) { const d = testDate ? new Date(testDate) : new Date(); if (hour < 12) d.setDate(d.getDate() + 1); return d; }
// 그 날짜·시각(한국 시간)에 머리 위를 지나는 하늘의 경도(지방 항성시, 라디안)
export function siderealTime(hour, place = SEOUL) {
  const d = nightDate(hour);
  const ut = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + (hour - 9) * 3600e3; // 한국 시간 = 세계시 + 9시간
  const days = ut / 86400e3 - 10957.5; // 2000년 1월 1일 정오부터 지난 날
  const deg = 280.46061837 + 360.98564736629 * days + place.lon;
  return (((deg % 360) + 360) % 360) * RAD;
}
// 그 시각의 하늘. toGround(e): 별 방향 → 땅에서 본 방향 [동, 북, 위]
export function skyAt(hour, place = SEOUL) {
  const L = siderealTime(hour, place);
  const sL = Math.sin(L); const cL = Math.cos(L); const sp = Math.sin(place.lat * RAD); const cp = Math.cos(place.lat * RAD);
  return {
    lst: L, east: [-sL, cL, 0], north: [-sp * cL, -sp * sL, cp], up: [cp * cL, cp * sL, sp],
    toGround: (e) => [-sL * e[0] + cL * e[1], -sp * cL * e[0] - sp * sL * e[1] + cp * e[2], cp * cL * e[0] + cp * sL * e[1] + sp * e[2]],
  };
}
const SEASONS = ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울'];
export function skyLabel(hour) {
  const d = nightDate(hour);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${Math.floor(hour)}시 · ${SEASONS[d.getMonth()]} 밤하늘`;
}
const DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
function whereText(g) { // 땅에서 본 방향 → "남동쪽 하늘 · 중간 높이"
  const az = (Math.atan2(g[0], g[1]) / RAD + 360) % 360; const alt = Math.asin(Math.max(-1, Math.min(1, g[2]))) / RAD;
  if (alt > 72) return '머리 바로 위';
  return `${DIRS[Math.round(az / 45) % 8]}쪽 하늘 · ${alt < 28 ? '낮은 곳' : alt < 52 ? '중간 높이' : '높은 곳'}`;
}

// ---------- 게임 하늘에 뜨는 진짜 별 ----------
// 밝기대로 크기가 다르고 별마다 색이 있다. 날짜와 시각에 맞춰 하늘이 돈다 (게임 세계: x = 동, y = 위, z = 남)
export function createStarDome(scene) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(STARS.length * 3); const size = new Float32Array(STARS.length); const tint = new Float32Array(STARS.length * 3);
  STARS.forEach((S, i) => {
    pos.set([S.e[0] * 480, S.e[1] * 480, S.e[2] * 480], i * 3);
    size[i] = Math.max(1.5, 2.1 + (4.6 - S.mag) * 1.05);
    const dim = clamp(1.1 - (S.mag - 3) * 0.24, 0.42, 1) / 255;
    tint.set([S.rgb[0] * dim, S.rgb[1] * dim, S.rgb[2] * dim], i * 3);
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const uniforms = { opacity: { value: 0 }, px: { value: 1 }, time: { value: 0 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; attribute vec3 tint; uniform float opacity; uniform float px; uniform float time; varying vec3 vC; varying float vA;
      void main(){
        vec3 dir = normalize(mat3(modelMatrix) * position);
        float tw = 0.86 + 0.14 * sin(time * (1.6 + fract(position.x * 0.37) * 2.4) + position.z);
        vA = opacity * smoothstep(0.0, 0.16, dir.y) * tw; vC = tint;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * px;
      }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vC, vA * smoothstep(1.0, 0.2, d));
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false; points.matrixAutoUpdate = false; points.visible = false;
  scene.add(points);
  return {
    points,
    // show: 바깥(도시·섬)에 있을 때만 / night 0~1 / hour 게임 시각 / px 화면 배율
    update(dt, show, night, center, hour, px = 1) {
      points.visible = show && night > 0.01;
      if (!points.visible) return;
      const K = skyAt(hour);
      points.matrix.set(K.east[0], K.east[1], K.east[2], center.x, K.up[0], K.up[1], K.up[2], center.y, -K.north[0], -K.north[1], -K.north[2], center.z, 0, 0, 0, 1);
      points.matrixWorldNeedsUpdate = true;
      uniforms.opacity.value = night; uniforms.px.value = px; uniforms.time.value += dt;
    },
  };
}

// ---------- 망원경 화면 ----------
let view = null; // 열려 있는 화면 (확인용 훅)
export const starView = { get open() { return Boolean(view); }, get state() { return view; } };

// 망원경 화면을 연다. quiz: 별자리 3개 찾기부터 / 아니면 바로 자유롭게 보기
// 닫히면 { score 0~1, rounds 끝낸 판 수, found [새로 찾은 id] } 를 돌려준다 (퀴즈를 안 했으면 null)
export function openStarView({ hour, quiz = true, found = [], sfx, pick = null } = {}) {
  return new Promise((resolve) => {
    const sky = skyAt(hour);
    const stars = STARS.map((S) => ({ g: sky.toGround(S.e), mag: S.mag, css: S.css, ph: Math.random() * 6.28 }));
    const named = NAMED.map((N) => ({ g: sky.toGround(N.e), mag: N.mag, name: N.name }));
    const figs = FIGURES.map((F) => ({ F, polys: F.polys.map((p) => p.map(sky.toGround)), center: sky.toGround(F.center), label: sky.toGround(F.label) }));
    const figById = Object.fromEntries(figs.map((f) => [f.F.id, f]));
    const foundSet = new Set(found.filter((id) => FIG[id]));
    const newly = [];

    // 오늘 밤 지금 잘 보이는 것 가운데 3개 (아직 못 찾은 것 먼저)
    const visible = QUIZ_IDS.map((id) => figById[id]).filter((f) => f.center[2] > 0.34 && f.polys.every((p) => p.every((v) => v[2] > 0.1)));
    const shuffled = visible.map((f) => [f, Math.random() * 2 + QUIZ_IDS.indexOf(f.F.id) * 0.12 + (foundSet.has(f.F.id) ? 10 : 0)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]); // 유명한 것부터, 찾은 건 나중에
    const targets = !quiz ? [] : pick ? pick.map((id) => figById[id]).filter(Boolean) : shuffled.slice(0, 3); // pick: 확인용으로 찾을 것을 정해 주기

    // --- 화면 만들기 ---
    const root = el('div', 'sv');
    const canvas = el('canvas', 'sv-sky'); const g = canvas.getContext('2d');
    const top = el('div', 'sv-top');
    const count = el('span', 'sv-count'); const facing = el('span', 'sv-facing');
    const xBtn = el('button', 'sv-x', '✕'); xBtn.type = 'button'; xBtn.title = '닫기';
    top.append(el('b', 'sv-title', '🔭 진짜 밤하늘'), el('span', 'sv-when', skyLabel(hour)), facing, count, xBtn);
    const card = el('div', 'sv-card');
    const thumb = el('canvas', 'sv-thumb'); thumb.width = thumb.height = 220;
    const cardText = el('div', 'sv-card-text');
    const cRound = el('small', 'sv-round'); const cName = el('b', 'sv-name'); const cWhere = el('span', 'sv-where');
    cardText.append(cRound, cName, cWhere); card.append(thumb, cardText);
    const msg = el('div', 'sv-msg hidden');
    const bar = el('div', 'sv-bar');
    const tip = el('div', 'sv-tip', '끌어서 둘러보기 · 휠/두 손가락으로 확대');
    root.append(canvas, top, card, msg, bar, tip);
    document.body.appendChild(root);

    const S = {
      az: 180 * RAD, alt: 26 * RAD, fov: 80 * RAD, mode: quiz && targets.length ? 'find' : 'free',
      round: 0, misses: 0, hinted: false, scores: [], lines: true, names: true,
      reveal: null, flash: null, note: null, glide: null, picked: null, targets, figs, sky, W: 0, H: 0,
    };
    view = S;
    let dpr = 1; let raf = 0; let closed = false; let last = performance.now(); let clock = 0;
    const V = { f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], scale: 1, cx: 0, cy: 0, minD: -1 };

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      S.W = root.clientWidth; S.H = root.clientHeight;
      canvas.width = Math.round(S.W * dpr); canvas.height = Math.round(S.H * dpr);
    }
    function setView() {
      const sa = Math.sin(S.alt); const ca = Math.cos(S.alt); const sA = Math.sin(S.az); const cA = Math.cos(S.az);
      V.f = [ca * sA, ca * cA, sa]; V.r = [cA, -sA, 0]; V.u = [-sa * sA, -sa * cA, ca];
      V.scale = (Math.max(S.W, S.H) / 2) / (2 * Math.tan(S.fov / 4));
      V.cx = S.W / 2; V.cy = S.H / 2;
      const far = 2 * Math.atan(Math.hypot(S.W, S.H) / 2 / V.scale / 2) + 0.06;
      V.minD = Math.cos(Math.min(far, 2.6));
    }
    // 땅에서 본 방향 → 화면 좌표 (화면 뒤쪽이면 null)
    function proj(p, minD = V.minD) {
      const d = dot(p, V.f); if (d < minD) return null;
      const k = (2 / (1 + d)) * V.scale;
      return [V.cx + k * dot(p, V.r), V.cy - k * dot(p, V.u)];
    }
    function unproj(x, y) { // 화면 좌표 → 땅에서 본 방향
      const px = (x - V.cx) / V.scale; const py = (V.cy - y) / V.scale; const rho = Math.hypot(px, py);
      if (rho < 1e-6) return V.f.slice();
      const th = 2 * Math.atan(rho / 2); const s = Math.sin(th) / rho; const c = Math.cos(th);
      return [c * V.f[0] + s * (px * V.r[0] + py * V.u[0]), c * V.f[1] + s * (px * V.r[1] + py * V.u[1]), c * V.f[2] + s * (px * V.r[2] + py * V.u[2])];
    }
    const lookAt = (p) => ({ az: Math.atan2(p[0], p[1]), alt: clamp(Math.asin(clamp(p[2], -1, 1)), 6 * RAD, 88 * RAD) });

    function strokeFigure(f, color, width, part = 1, dash = null) {
      g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash ?? []); g.lineCap = 'round'; g.lineJoin = 'round';
      let total = 0; for (const p of f.polys) total += p.length - 1;
      let left = total * part;
      g.beginPath();
      for (const p of f.polys) {
        for (let i = 0; i < p.length - 1 && left > 0; i++, left--) {
          if (p[i][2] < -0.02 && p[i + 1][2] < -0.02) continue;
          const a = proj(p[i], -0.3); const b = proj(p[i + 1], -0.3); if (!a || !b) continue;
          const k = Math.min(1, left);
          g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
        }
      }
      g.stroke(); g.setLineDash([]);
    }
    function label(text, x, y, color, size = 13, bold = false) {
      g.font = `${bold ? 800 : 600} ${size}px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 3; g.strokeStyle = 'rgba(4,7,18,.85)'; g.strokeText(text, x, y);
      g.fillStyle = color; g.fillText(text, x, y);
    }

    function draw() {
      setView();
      const { W, H } = S;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      // 땅
      g.fillStyle = '#04060c'; g.fillRect(0, 0, W, H);
      // 하늘: 지평선은 화면에서 커다란 원이 된다 (원 안이 하늘)
      const sinA = Math.sin(S.alt); const R = (2 / sinA) * V.scale; const hy = V.cy - (2 * Math.cos(S.alt) / sinA) * V.scale;
      g.save();
      g.beginPath(); g.arc(V.cx, hy, R, 0, Math.PI * 2); g.clip();
      const glow = Math.min(R * 0.9, V.scale * 0.5);
      const gr = g.createRadialGradient(V.cx, hy, R - glow, V.cx, hy, R);
      gr.addColorStop(0, '#060a1c'); gr.addColorStop(0.7, '#0c1430'); gr.addColorStop(1, '#1c2a52');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);

      const finding = S.mode === 'find';
      const showAll = !finding && S.lines;
      // 별자리 선
      for (const f of figs) {
        if (dot(f.center, V.f) < Math.cos(Math.min(3, Math.acos(V.minD) + f.F.rad))) continue;
        const isTarget = S.reveal && S.reveal.f === f;
        if (isTarget) continue;
        const flash = S.flash && S.flash.f === f;
        if (f.F.kind === 'ast') { if (showAll || foundSet.has(f.F.id) || flash) strokeFigure(f, flash ? 'rgba(255,150,130,.9)' : 'rgba(255,214,120,.5)', 1.4, 1, [5, 6]); continue; }
        if (flash) strokeFigure(f, 'rgba(255,150,130,.9)', 2);
        else if (S.picked === f) strokeFigure(f, 'rgba(255,225,140,.95)', 2.2);
        else if (showAll) strokeFigure(f, foundSet.has(f.F.id) ? 'rgba(150,200,255,.62)' : 'rgba(120,160,235,.36)', 1.3);
        else if (finding && foundSet.has(f.F.id)) strokeFigure(f, 'rgba(120,160,235,.3)', 1.2);
      }
      if (S.reveal) strokeFigure(S.reveal.f, 'rgba(255,225,140,.95)', 2.4, Math.min(1, S.reveal.t / 0.9), S.reveal.f.F.kind === 'ast' ? [6, 6] : null);

      // 별
      const zoom = clamp(Math.sqrt((75 * RAD) / S.fov), 0.85, 1.7);
      const magLim = Math.min(finding ? 4.9 : 5.6, 4.6 + ((100 * RAD - S.fov) / (70 * RAD)) * 1.0);
      for (const st of stars) {
        if (st.mag > magLim) break;
        const p = st.g; if (p[2] <= 0) continue;
        const d = p[0] * V.f[0] + p[1] * V.f[1] + p[2] * V.f[2]; if (d < V.minD) continue;
        const k = (2 / (1 + d)) * V.scale;
        const x = V.cx + k * (p[0] * V.r[0] + p[1] * V.r[1] + p[2] * V.r[2]); const y = V.cy - k * (p[0] * V.u[0] + p[1] * V.u[1] + p[2] * V.u[2]);
        if (x < -8 || y < -8 || x > W + 8 || y > H + 8) continue;
        const r = Math.max(0.75, 1 + (5 - st.mag) * 0.86) * zoom;
        let a = clamp(p[2] / 0.12, 0.15, 1) * clamp(1.2 - (st.mag - 3) * 0.2, 0.62, 1);
        if (st.mag < 3.2) a *= 0.86 + 0.14 * Math.sin(clock * 2.6 + st.ph);
        g.fillStyle = st.css;
        if (st.mag < 2.3) { g.globalAlpha = a * 0.1; g.beginPath(); g.arc(x, y, r * 3, 0, 6.2832); g.fill(); g.globalAlpha = a * 0.22; g.beginPath(); g.arc(x, y, r * 1.7, 0, 6.2832); g.fill(); }
        g.globalAlpha = a;
        if (r < 1.3) g.fillRect(x - r, y - r, r * 2, r * 2); else { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); }
      }
      g.globalAlpha = 1;

      // 이름표
      if (S.names) {
        const starLim = S.fov > 62 * RAD ? 1.7 : S.fov > 42 * RAD ? 2.7 : 9;
        for (const n of named) {
          if ((n.mag > starLim && n.name !== '북극성') || n.g[2] < 0.03) continue;
          const p = proj(n.g); if (!p) continue;
          label(n.name, p[0], p[1] + 15 + (2 - Math.min(2, n.mag)) * 3 * zoom, 'rgba(235,240,255,.82)', 12);
        }
        for (const f of figs) {
          const known = !finding || foundSet.has(f.F.id);
          if (!known || f.label[2] < 0.04 || (S.reveal && S.reveal.f === f)) continue;
          if (f.F.kind === 'con' && f.F.rank > 2 && S.fov > 70 * RAD && !foundSet.has(f.F.id)) continue;
          if (finding && !S.lines) continue;
          const p = proj(f.label); if (!p) continue;
          if (f.F.kind === 'ast') { if (!finding || foundSet.has(f.F.id)) label(f.F.name, p[0], p[1], 'rgba(255,220,140,.9)', 13, true); } else label(f.F.name, p[0], p[1], foundSet.has(f.F.id) ? 'rgba(170,215,255,.95)' : 'rgba(150,180,240,.72)', 13, true);
        }
      }
      if (S.reveal) { const p = proj(S.reveal.f.center); if (p) label(S.reveal.f.F.name, p[0], p[1] - Math.min(H * 0.3, S.reveal.f.F.rad * V.scale) - 14, '#ffe68a', 19, true); }

      // 힌트: 화면 안이면 동그라미, 밖이면 화살표
      if (finding && S.hinted) {
        const t = S.targets[S.round]; const p = proj(t.center, -0.6);
        const on = p && p[0] > 50 && p[0] < W - 50 && p[1] > 70 && p[1] < H - 70;
        const pulse = 0.5 + 0.5 * Math.sin(clock * 5);
        if (on) {
          g.strokeStyle = `rgba(255,225,140,${0.35 + 0.4 * pulse})`; g.lineWidth = 2.5; g.setLineDash([8, 8]);
          g.beginPath(); g.arc(p[0], p[1], Math.max(46, t.F.rad * V.scale * 1.05), 0, 6.2832); g.stroke(); g.setLineDash([]);
        } else {
          let dx; let dy;
          if (p) { dx = p[0] - V.cx; dy = p[1] - V.cy; } else { const da = Math.atan2(Math.sin(Math.atan2(t.center[0], t.center[1]) - S.az), Math.cos(Math.atan2(t.center[0], t.center[1]) - S.az)); dx = Math.sign(da) || 1; dy = 0; }
          const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
          const m = Math.min((W / 2 - 64) / Math.max(1e-3, Math.abs(dx)), (H / 2 - 96) / Math.max(1e-3, Math.abs(dy)));
          const ax = V.cx + dx * m; const ay = V.cy + dy * m; const ang = Math.atan2(dy, dx);
          g.save(); g.translate(ax + dx * pulse * 8, ay + dy * pulse * 8); g.rotate(ang);
          g.fillStyle = '#ffe68a'; g.strokeStyle = 'rgba(4,7,18,.9)'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(22, 0); g.lineTo(-10, -16); g.lineTo(-3, 0); g.lineTo(-10, 16); g.closePath(); g.stroke(); g.fill();
          g.restore();
        }
      }
      g.restore();

      // 지평선과 방위
      g.strokeStyle = 'rgba(120,150,220,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(V.cx, hy, R, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i * 45 * RAD; const p = proj([Math.sin(a), Math.cos(a), 0], -0.2); if (!p) continue;
        const ox = p[0] - V.cx; const oy = p[1] - hy; const ol = Math.hypot(ox, oy) || 1;
        label(DIRS[i], p[0] + (ox / ol) * 18, p[1] + (oy / ol) * 18, i % 2 ? 'rgba(170,185,220,.75)' : '#ffe9a8', i % 2 ? 13 : 16, true);
      }
      // 틀린 곳에 뜨는 말
      if (S.note) { g.globalAlpha = clamp(S.note.t / 0.4, 0, 1); label(S.note.text, clamp(S.note.x, 90, W - 90), Math.max(70, S.note.y - 26), '#ffb4a2', 15, true); g.globalAlpha = 1; }
    }

    function drawThumb(f) {
      const c = thumb.getContext('2d'); const N = thumb.width;
      c.clearRect(0, 0, N, N); c.fillStyle = '#0a1028'; c.fillRect(0, 0, N, N);
      // 지금 하늘에 떠 있는 모양 그대로(위가 머리 위쪽) 보여 준다
      const L = lookAt(f.center); const alt = Math.asin(clamp(f.center[2], -1, 1));
      const sa = Math.sin(alt); const ca = Math.cos(alt); const sA = Math.sin(L.az); const cA = Math.cos(L.az);
      const F = [ca * sA, ca * cA, sa]; const Rv = [cA, -sA, 0]; const U = [-sa * sA, -sa * cA, ca];
      const sc = (N * 0.4) / (2 * Math.tan(Math.max(f.F.rad, 4 * RAD) / 2));
      const pj = (p) => { const d = dot(p, F); const k = (2 / (1 + d)) * sc; return [N / 2 + k * dot(p, Rv), N / 2 - k * dot(p, U)]; };
      c.strokeStyle = 'rgba(255,225,140,.6)'; c.lineWidth = 2.5; c.lineCap = 'round'; c.lineJoin = 'round';
      if (f.F.kind === 'ast') c.setLineDash([7, 7]);
      c.beginPath();
      for (const p of f.polys) p.forEach((v, i) => { const q = pj(v); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      c.stroke(); c.setLineDash([]);
      const lim = Math.cos(f.F.rad * 1.25 + 2 * RAD);
      for (const st of stars) {
        if (st.mag > 4.3) break;
        if (dot(st.g, f.center) < lim) continue;
        const q = pj(st.g); const r = Math.max(1.6, 1.8 + (4.3 - st.mag) * 1.5);
        c.fillStyle = st.css; c.beginPath(); c.arc(q[0], q[1], r, 0, 6.2832); c.fill();
      }
    }

    // --- 진행 ---
    const button = (text, cls, fn) => { const b = el('button', `sv-btn ${cls}`, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; };
    function showMsg(title, text) { msg.replaceChildren(); if (!title && !text) { msg.classList.add('hidden'); return; } if (title) msg.appendChild(el('b', '', title)); if (text) msg.appendChild(el('span', '', text)); msg.classList.remove('hidden'); }
    function setCount() { count.textContent = `📖 ${foundSet.size}/${QUIZ_IDS.length}`; count.title = '찾은 별자리'; }
    function startRound() {
      const t = S.targets[S.round];
      S.mode = 'find'; S.misses = 0; S.hinted = false; S.reveal = null; S.picked = null; S.glide = null;
      card.classList.remove('hidden'); drawThumb(t);
      cRound.textContent = `찾아보세요 ${S.round + 1}/${S.targets.length}`; cName.textContent = t.F.name; cWhere.textContent = `🧭 ${whereText(t.center)}`;
      showMsg(); tip.classList.remove('hidden');
      bar.replaceChildren(button('💡 힌트', 'ghost', () => { S.hinted = true; }), button('⏭ 넘기기', 'ghost', () => endRound(false)));
    }
    function endRound(ok) {
      const t = S.targets[S.round];
      S.scores.push(!ok ? 0 : S.hinted || S.misses > 1 ? 0.6 : 1);
      S.mode = 'found'; S.reveal = { f: t, t: 0 }; S.flash = null; S.note = null;
      if (ok) { if (!foundSet.has(t.F.id)) { foundSet.add(t.F.id); newly.push(t.F.id); } sfx?.('perfect'); } else sfx?.('good');
      setCount();
      const to = lookAt(t.center); S.glide = { az0: S.az, alt0: S.alt, az1: to.az, alt1: to.alt, t: 0 };
      showMsg(`${ok ? '⭐ 찾았어요!' : '여기 있었어요!'} ${t.F.name}`, t.F.fact);
      tip.classList.add('hidden');
      const lastOne = S.round + 1 >= S.targets.length;
      bar.replaceChildren(button(lastOne ? '결과 보기 ▶' : '다음 별자리 ▶', 'main', () => { if (lastOne) summary(); else { S.round += 1; startRound(); } }));
    }
    function summary() {
      S.mode = 'summary'; S.reveal = null; card.classList.add('hidden');
      const n = S.scores.filter((s) => s > 0).length;
      showMsg(`🎉 별자리 ${n}/${S.targets.length}개를 찾았어요!`, '닫으면 보상을 받아요. 더 구경하면 선과 이름이 모두 보여요.');
      bar.replaceChildren(button('🔭 더 구경하기', 'ghost', () => freeLook()), button('✅ 닫기', 'main', close));
    }
    function freeLook() {
      S.mode = 'free'; S.reveal = null; card.classList.add('hidden');
      showMsg('', '별자리를 누르면 설명이 나와요.'); tip.classList.remove('hidden');
      const bLines = button('', 'ghost', () => { S.lines = !S.lines; sync(); });
      const bNames = button('', 'ghost', () => { S.names = !S.names; sync(); });
      const sync = () => { bLines.textContent = `${S.lines ? '☑' : '☐'} 선`; bNames.textContent = `${S.names ? '☑' : '☐'} 이름`; };
      sync(); bar.replaceChildren(bLines, bNames, button('닫기', 'main', close));
    }
    // 누른 곳에서 가장 가까운 별자리 (화면에서 선까지 거리)
    function nearestFigure(x, y, only = null) {
      let best = null; let bd = Infinity;
      for (const f of figs) {
        if (only ? f !== only : f.F.kind !== 'con') continue;
        for (const p of f.polys) for (let i = 0; i < p.length - 1; i++) {
          if (p[i][2] < 0 && p[i + 1][2] < 0) continue;
          const a = proj(p[i], 0.1); const b = proj(p[i + 1], 0.1); if (!a || !b) continue;
          const vx = b[0] - a[0]; const vy = b[1] - a[1]; const t = clamp(((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1);
          const d = Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t);
          if (d < bd) { bd = d; best = f; }
        }
      }
      return { f: best, d: bd };
    }
    function tap(x, y) {
      setView();
      if (S.mode === 'find') {
        const t = S.targets[S.round];
        const reach = Math.max(38, Math.min(S.W, S.H) * 0.05);
        const hit = nearestFigure(x, y, t).d < reach || Math.acos(clamp(dot(unproj(x, y), t.center), -1, 1)) < t.F.rad * 0.5;
        if (hit) { endRound(true); return; }
        S.misses += 1; sfx?.('miss');
        const near = nearestFigure(x, y);
        if (near.f && near.d < reach * 1.4) { S.flash = { f: near.f, t: 1.5 }; S.note = { x, y, text: `여긴 ${near.f.F.name}`, t: 1.8 }; } else S.note = { x, y, text: '여긴 아니에요', t: 1.4 };
        if (S.misses >= 2) S.hinted = true;
      } else if (S.mode === 'free') {
        const near = nearestFigure(x, y);
        if (near.f && near.d < 44) { S.picked = near.f; showMsg(near.f.F.name, near.f.F.fact || `${whereText(near.f.center)}에 있어요.`); } else { S.picked = null; showMsg('', '별자리를 누르면 설명이 나와요.'); }
      }
    }

    // --- 조작 ---
    const ptrs = new Map(); let downAt = null; let pinch = 0;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 1) downAt = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      else { downAt = null; const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
      S.glide = null;
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0]; const dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
      if (ptrs.size === 1) {
        if (downAt) downAt.moved += Math.abs(dx) + Math.abs(dy);
        S.az -= dx / V.scale / Math.max(0.3, Math.cos(S.alt)); S.alt = clamp(S.alt + dy / V.scale, 6 * RAD, 88 * RAD);
      } else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch > 0 && d > 0) S.fov = clamp(S.fov * (pinch / d), 28 * RAD, 100 * RAD);
        pinch = d;
      }
    });
    const up = (e) => {
      if (!ptrs.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && downAt && downAt.moved < 10 && performance.now() - downAt.t < 600) { const b = canvas.getBoundingClientRect(); tap(e.clientX - b.left, e.clientY - b.top); }
      downAt = null; pinch = 0;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); S.fov = clamp(S.fov * Math.exp(e.deltaY * 0.0012), 28 * RAD, 100 * RAD); }, { passive: false });
    // 열려 있는 동안 키는 여기서만 받는다 (게임 캐릭터가 움직이지 않게)
    const onKey = (e) => {
      e.stopImmediatePropagation();
      const k = e.key.toLowerCase(); const step = S.fov * 0.12;
      if (k === 'arrowleft' || k === 'a') S.az -= step; else if (k === 'arrowright' || k === 'd') S.az += step;
      else if (k === 'arrowup' || k === 'w') S.alt = clamp(S.alt + step, 6 * RAD, 88 * RAD); else if (k === 'arrowdown' || k === 's') S.alt = clamp(S.alt - step, 6 * RAD, 88 * RAD);
      else if (k === '+' || k === '=') S.fov = clamp(S.fov * 0.85, 28 * RAD, 100 * RAD); else if (k === '-') S.fov = clamp(S.fov / 0.85, 28 * RAD, 100 * RAD);
      else if (k === 'escape') { if (!e.repeat) close(); } else if (k === 'enter' || k === ' ') { if (!e.repeat) bar.querySelector('.sv-btn.main')?.click(); } else if (k === 'h' && S.mode === 'find') S.hinted = true;
      else return;
      e.preventDefault();
    };
    const stopKey = (e) => e.stopImmediatePropagation();
    window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', stopKey, true);
    window.addEventListener('resize', resize);
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'wheel', 'touchstart', 'touchmove', 'touchend', 'contextmenu']) root.addEventListener(type, (e) => e.stopPropagation()); // 아래 게임 화면으로 새지 않게
    xBtn.addEventListener('click', () => close());

    function frame(now) {
      if (closed) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
      if (S.reveal) S.reveal.t += dt;
      if (S.flash && (S.flash.t -= dt) <= 0) S.flash = null;
      if (S.note && (S.note.t -= dt) <= 0) S.note = null;
      if (S.glide) {
        const G = S.glide; G.t = Math.min(1, G.t + dt / 0.9); const k = G.t * G.t * (3 - 2 * G.t);
        const da = Math.atan2(Math.sin(G.az1 - G.az0), Math.cos(G.az1 - G.az0));
        S.az = G.az0 + da * k; S.alt = G.alt0 + (G.alt1 - G.alt0) * k; if (G.t >= 1) S.glide = null;
      }
      draw();
      const fc = `🧭 ${whereText(V.f).split(' · ')[0].replace(' 하늘', '')}`; if (facing.textContent !== fc) facing.textContent = fc;
      raf = requestAnimationFrame(frame);
    }
    function close() {
      if (closed) return; closed = true; cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', stopKey, true); window.removeEventListener('resize', resize);
      root.remove(); view = null;
      const rounds = S.scores.length;
      resolve(rounds ? { score: S.scores.reduce((a, b) => a + b, 0) / Math.max(1, S.targets.length), rounds, found: newly } : null);
    }
    Object.assign(S, { tap, close, proj, setView, draw, endRound, summary, freeLook, foundSet });

    resize(); setCount();
    if (S.mode === 'find') {
      // 처음에는 찾을 별자리에서 조금 떨어진 곳을 본다
      const to = lookAt(S.targets[0].center); S.az = to.az + (Math.random() < 0.5 ? -1 : 1) * 75 * RAD; S.alt = 26 * RAD;
      startRound();
    } else freeLook();
    draw();
    raf = requestAnimationFrame(frame);
  });
}
