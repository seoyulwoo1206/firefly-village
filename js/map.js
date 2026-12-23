// 지도: 오른쪽 위 미니맵과 큰 지도 창(확대·끌기·눌러서 길 안내·장소 목록).
// 바탕 그림은 한 번 그려 두고(buildMapImage), 그 위에 나·주민·핀처럼 움직이는 것만 다시 그린다.
// main.js에서 떼어 냈다. 게임 쪽에서 필요한 것은 G로 받는다: 늘 같은 것은 이름으로 꺼내 쓰고,
// 게임 도중에 바뀌는 것(지금 던전 D, 주민, 섬, 핀 등)은 쓸 때마다 G.이름으로 읽는다.
import * as THREE from '../vendor/three.mjs';
import { heightAt, POND, SEA_Y, SKY, REEF, GATES, CITY, BLOCKS, TRAILS, PLAZA_R, inFarm, isBeach, ISLANDS, HARBOR, HARBORS, ALL_DOCKS, islandMapTint } from './world.js';
import { BUILDINGS, PLACES } from './city.js';
import { DUNGEONS, zoneAt, MAP_LABELS } from './data.js';
import { sfx } from './sfx.js';
import { voyagePath } from './islands.js';
import { VILLA_LEVELS } from './villa.js';
import { $ } from './dom.js';
import { save } from './save.js';

export function createMap(G) {
  const {
    nodes, car, monsters, P, cam, lp, placed, orbs, clamp, planRoute, setText, toast, togglePanel, panelOpen, goalPos, seaLootReady, chestOpen, finderList,
    setPin,
  } = G;
  // ================= 지도 =================
  const MAP_M = 340; const MAP_PX = 2048; const MAP_N = 1100; // 바다 건너 섬까지 보이게
  const mapImg = document.createElement('canvas'); // 미니맵용 (땅 + 길·건물)
  const terrainImg = document.createElement('canvas'); // 땅 색만 (큰 지도는 길·건물을 그때그때 또렷하게 그린다)
  function buildMapImage() {
    mapImg.width = mapImg.height = MAP_PX;
    const g = mapImg.getContext('2d');
    // 땅: 높이를 촘촘히 재고, 북서쪽에서 비추는 빛으로 언덕에 음영을 넣는다
    const N = MAP_N; const step = (MAP_M * 2) / N;
    const H = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = heightAt(-MAP_M + i * step, -MAP_M + j * step);
    const small = terrainImg; small.width = small.height = N;
    const sg = small.getContext('2d'); const img = sg.createImageData(N, N);
    const c = new THREE.Color(); const sea = new THREE.Color('#2f8fd6'); const deep = new THREE.Color('#1f6fb8');
    const lowG = new THREE.Color('#74bd58'); const highG = new THREE.Color('#4f9245'); const rockC = new THREE.Color('#8fa878'); const peak = new THREE.Color('#e4e0d8');
    const sand = new THREE.Color('#f0dfa8'); const soil = new THREE.Color('#b99a62'); const foam = new THREE.Color('#bfe6f7');
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * (N + 1) + i;
      const h = (H[k] + H[k + 1] + H[k + N + 1] + H[k + N + 2]) / 4;
      const x = -MAP_M + (i + 0.5) * step; const z = -MAP_M + (j + 0.5) * step;
      if (h < SEA_Y + 0.05) { c.copy(sea).lerp(deep, Math.min(1, (SEA_Y - h) / 2.2)); if (h > SEA_Y - 0.35) c.lerp(foam, 0.45); }
      else {
        if (h < 0.35 && isBeach(x, z)) c.copy(sand);
        else if (h < 9) c.copy(lowG).lerp(highG, Math.min(1, h / 9));
        else c.copy(rockC).lerp(peak, Math.min(1, (h - 9) / 16));
        if (inFarm(x, z)) c.lerp(soil, 0.35);
        const tint = islandMapTint(x, z, h); if (tint) c.set(tint);
        const sh = ((H[k + 1] - H[k]) + (H[k + N + 1] - H[k])) / step; // 남동쪽으로 오르면 밝게
        c.multiplyScalar(Math.max(0.72, Math.min(1.22, 1 - sh * 0.5)));
      }
      c.convertLinearToSRGB();
      const o = (j * N + i) * 4;
      img.data[o] = Math.min(255, c.r * 255); img.data[o + 1] = Math.min(255, c.g * 255); img.data[o + 2] = Math.min(255, c.b * 255); img.data[o + 3] = 255;
    }
    addRelief(img.data, H, N, step);
    sg.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, MAP_PX, MAP_PX);
    const s = MAP_PX / (MAP_M * 2);
    g.setTransform(s, 0, 0, s, MAP_PX / 2, MAP_PX / 2);
    drawMapShapes(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  // 지도를 입체적으로: 북서쪽 위에서 비추는 빛으로 비탈에 음영을 한 번 더, 높이 2.5m마다 등고선
  function addRelief(data, H, N, step) {
    const L = [-0.55, 0.62, -0.55]; const Ln = Math.hypot(...L); const lx = L[0] / Ln; const ly = L[1] / Ln; const lz = L[2] / Ln;
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * (N + 1) + i;
      const h = H[k]; if (h < SEA_Y + 0.05) continue;
      const ex = (H[k + 1] - H[k - 1]) / (2 * step); const ez = (H[k + N + 1] - H[k - N - 1]) / (2 * step);
      const nl = Math.hypot(ex, 1, ez);
      const lam = (-ex * lx + ly - ez * lz) / nl;
      let m = Math.max(0.62, Math.min(1.28, 0.35 + 0.65 * (lam / ly)));
      const band = Math.floor(h / 2.5);
      if (h > 1 && (Math.floor(H[k + 1] / 2.5) !== band || Math.floor(H[k + N + 1] / 2.5) !== band)) m *= band % 4 === 0 ? 0.7 : 0.84;
      const o = (j * N + i) * 4;
      data[o] = Math.min(255, data[o] * m); data[o + 1] = Math.min(255, data[o + 1] * m); data[o + 2] = Math.min(255, data[o + 2] * m);
    }
  }
  const mapShade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return `#${c.getHexString()}`; };
  // 파쿠르 코스가 바뀌면 미니맵의 발판 모양도 다시 그린다 (땅 색은 그대로)
  function redrawMapImage() {
    const g = mapImg.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(terrainImg, 0, 0, MAP_PX, MAP_PX);
    const s = MAP_PX / (MAP_M * 2);
    g.setTransform(s, 0, 0, s, MAP_PX / 2, MAP_PX / 2);
    drawMapShapes(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  // 길·숲·도시·건물을 미터 좌표 그대로 그린다 (어떤 배율에서도 또렷하게)
  function drawMapShapes(g) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const circle = (x, z, r) => { g.beginPath(); g.arc(x, z, r, 0, Math.PI * 2); };
    // 숲과 바위 (도시 밖)
    for (const n of nodes) {
      if (n.area !== 'city') continue;
      if (n.type === 'tree') { g.fillStyle = 'rgba(20,60,30,.35)'; circle(n.x + 0.5, n.z + 0.6, 1.5); g.fill(); g.fillStyle = '#3f8f45'; circle(n.x, n.z, 1.5); g.fill(); g.fillStyle = '#5fb05a'; circle(n.x - 0.4, n.z - 0.4, 0.8); g.fill(); }
      else if (n.type === 'rock') { g.fillStyle = 'rgba(30,30,40,.35)'; circle(n.x + 0.4, n.z + 0.5, 1.1); g.fill(); g.fillStyle = '#9a9aa6'; circle(n.x, n.z, 1.1); g.fill(); g.fillStyle = '#c4c4cc'; circle(n.x - 0.3, n.z - 0.3, 0.5); g.fill(); }
    }
    // 흙길 (테두리 + 속)
    const trails = () => {
      for (const t of TRAILS) { g.beginPath(); g.moveTo(t[0][0], t[0][1]); for (const p of t.slice(1)) g.lineTo(p[0], p[1]); g.stroke(); }
      g.beginPath(); g.moveTo(0, 26); g.lineTo(0, 57); g.stroke();
      circle(POND.x, POND.z, POND.r + 4.5); g.stroke();
    };
    g.strokeStyle = '#a58a55'; g.lineWidth = 3.8; trails();
    g.strokeStyle = '#e6d19a'; g.lineWidth = 2.8; trails();
    // 연못과 부두
    g.fillStyle = '#d8c58e'; circle(POND.x, POND.z, POND.r + 0.9); g.fill();
    g.fillStyle = '#4aa3df'; circle(POND.x, POND.z, POND.r); g.fill();
    g.fillStyle = '#7cc3ee'; circle(POND.x - POND.r * 0.25, POND.z - POND.r * 0.25, POND.r * 0.45); g.fill();
    for (const H of HARBORS) { // 항구 부두 (남·동·서·북)
      const R = H.dock;
      g.fillStyle = '#7a4e28'; g.fillRect(R.x1 - 0.3, R.z1 - 0.3, R.x2 - R.x1 + 0.6, R.z2 - R.z1 + 0.6);
      g.fillStyle = '#b98248'; g.fillRect(R.x1, R.z1, R.x2 - R.x1, R.z2 - R.z1);
      g.strokeStyle = 'rgba(80,45,20,.5)'; g.lineWidth = 0.18; g.lineCap = 'butt';
      if (R.z2 - R.z1 > R.x2 - R.x1) for (let z = R.z1 + 1; z < R.z2; z += 1) { g.beginPath(); g.moveTo(R.x1, z); g.lineTo(R.x2, z); g.stroke(); }
      else for (let x = R.x1 + 1; x < R.x2; x += 1) { g.beginPath(); g.moveTo(x, R.z1); g.lineTo(x, R.z2); g.stroke(); }
    }
    // 섬: 뱃길(점선), 부두, 오아시스·포자샘, 발판
    g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.1; g.setLineDash([3, 3.5]);
    for (const I of ISLANDS) { const pts = voyagePath(HARBOR, I).getSpacedPoints(60); g.beginPath(); g.moveTo(pts[0].x, pts[0].z); for (const q of pts) g.lineTo(q.x, q.z); g.stroke(); }
    g.restore();
    for (const I of ISLANDS) {
      const d = I.dock;
      g.fillStyle = '#7a4e28'; g.fillRect(d.x1 - 0.3, d.z1 - 0.3, d.x2 - d.x1 + 0.6, d.z2 - d.z1 + 0.6);
      g.fillStyle = '#b98248'; g.fillRect(d.x1, d.z1, d.x2 - d.x1, d.z2 - d.z1);
      if (I.oasis) { g.fillStyle = I.id === 'shroom' ? '#5fe8d8' : '#4aa3df'; circle(I.oasis.x, I.oasis.z, I.oasis.r); g.fill(); }
    }
    for (const p of G.isles.plats) { g.fillStyle = 'rgba(40,30,20,.3)'; circle(p.x + 0.3, p.z + 0.4, Math.max(0.8, p.r ?? p.hw)); g.fill(); g.fillStyle = p.bounce ? '#3fa9ff' : '#f0c27a'; circle(p.x, p.z, Math.max(0.8, p.r ?? p.hw)); g.fill(); }
    for (const gate of G.isles.race.gates) { g.fillStyle = '#ffffff'; circle(gate.x, gate.z, 1.6); g.fill(); g.fillStyle = '#3fa9ff'; circle(gate.x, gate.z, 1.0); g.fill(); }
    for (const D of ALL_DOCKS) { g.fillStyle = '#fff'; g.save(); g.translate(D.boat.x, D.boat.z); g.rotate(-D.boat.yaw); g.beginPath(); g.ellipse(0, 0, 1.3, 3.2, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    // 도시: 도로, 차선, 인도 블록, 광장
    g.fillStyle = '#5c5a70'; g.fillRect(CITY.x1 - 0.5, CITY.z1 - 0.5, CITY.x2 - CITY.x1 + 1, CITY.z2 - CITY.z1 + 1);
    g.fillStyle = '#77748a'; g.fillRect(CITY.x1, CITY.z1, CITY.x2 - CITY.x1, CITY.z2 - CITY.z1);
    g.strokeStyle = '#f4e9b8'; g.lineWidth = 0.28; g.setLineDash([1.6, 1.6]);
    for (const x of [-48.25, -24, 24, 48.25]) { g.beginPath(); g.moveTo(x, CITY.z1 + 1); g.lineTo(x, CITY.z2 - 1); g.stroke(); }
    for (const z of [-26.25, 0, 26.25]) { g.beginPath(); g.moveTo(CITY.x1 + 1, z); g.lineTo(CITY.x2 - 1, z); g.stroke(); }
    g.setLineDash([]);
    for (const b of BLOCKS) {
      g.fillStyle = '#b9b0a0'; g.fillRect(b.x1 - 0.3, b.z1 - 0.3, b.x2 - b.x1 + 0.6, b.z2 - b.z1 + 0.6);
      g.fillStyle = b.lawn ? '#7fc466' : '#ddd4bf'; g.fillRect(b.x1, b.z1, b.x2 - b.x1, b.z2 - b.z1);
    }
    g.fillStyle = '#c9b48a'; circle(0, 0, PLAZA_R + 0.5); g.fill();
    g.fillStyle = '#ecd6ac'; circle(0, 0, PLAZA_R); g.fill();
    g.strokeStyle = 'rgba(160,120,70,.5)'; g.lineWidth = 0.25; for (const r of [4.5, 7.5]) { circle(0, 0, r); g.stroke(); }
    g.fillStyle = '#e8f6ff'; circle(0, 0, 3); g.fill(); g.fillStyle = '#59b7e8'; circle(0, 0, 2.3); g.fill();
    // 파쿠르 발판
    for (const p of G.parkour.platforms) { g.fillStyle = 'rgba(40,30,20,.3)'; circle(p.x + 0.3, p.z + 0.4, Math.max(0.8, (p.r ?? p.hw ?? 1))); g.fill(); g.fillStyle = p.finish ? '#ffd23f' : p.bounce ? '#ff5fa2' : '#ff9f1a'; circle(p.x, p.z, Math.max(0.8, (p.r ?? p.hw ?? 1))); g.fill(); }
    // 건물: 입체로 (남동쪽 그림자 → 앞벽과 창문 → 위로 솟은 지붕과 용마루)
    for (const b of BUILDINGS) {
      const side = b.face === 'E' || b.face === 'W'; const w = side ? b.d : b.w; const d = side ? b.w : b.d;
      const H = (b.h ?? 4.5) * 0.42; const x0 = b.x - w / 2; const z0 = b.z - d / 2;
      g.fillStyle = 'rgba(20,16,36,.34)';
      g.beginPath(); g.moveTo(x0 + w, z0 - H); g.lineTo(x0 + w + H * 0.85, z0 - H * 0.35); g.lineTo(x0 + w + H * 0.85, z0 + d + H * 0.5); g.lineTo(x0 + H * 0.6, z0 + d + H * 0.5); g.lineTo(x0, z0 + d); g.lineTo(x0 + w, z0 + d); g.closePath(); g.fill();
      g.fillStyle = mapShade(b.wall, 0.72); g.fillRect(x0, z0 + d - H, w, H);
      g.fillStyle = 'rgba(255,246,208,.75)';
      const wn = Math.max(1, Math.floor(w / 2.4));
      for (let i = 0; i < wn; i++) g.fillRect(x0 + ((i + 0.5) * w) / wn - 0.35, z0 + d - H * 0.68, 0.7, H * 0.3);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0, z0 + d - 0.18, w, 0.18);
      g.fillStyle = b.roof.c; g.fillRect(x0, z0 - H, w, d);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x0, z0 - H, w, d / 2);
      g.lineWidth = 0.35; g.strokeStyle = 'rgba(15,12,28,.75)'; g.strokeRect(x0, z0 - H, w, d + H);
      g.beginPath(); g.moveTo(x0, z0 + d - H); g.lineTo(x0 + w, z0 + d - H); g.stroke();
      const cz = b.z - H;
      if (b.roof.t === 'gable' || b.roof.t === 'hip' || b.roof.t === 'pagoda') {
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.3; g.beginPath();
        if ((b.roof.dir === 'x') !== side) { g.moveTo(x0 + 0.8, cz); g.lineTo(x0 + w - 0.8, cz); } else { g.moveTo(b.x, cz - d / 2 + 0.8); g.lineTo(b.x, cz + d / 2 - 0.8); }
        g.stroke();
      } else if (b.roof.t === 'dome') { g.fillStyle = 'rgba(255,255,255,.35)'; circle(b.x, cz, Math.min(w, d) * 0.3); g.fill(); }
      // 문 앞 표시
      const P2 = PLACES[b.id]; if (P2 && !b.home) { g.fillStyle = 'rgba(255,246,208,.8)'; circle(P2.x, P2.z, 0.32); g.fill(); }
    }
    // 던전 입구
    for (const gt of Object.values(GATES)) { g.fillStyle = '#e7c8ff'; circle(gt.x, gt.z, 3.1); g.fill(); g.fillStyle = '#7a2ad6'; circle(gt.x, gt.z, 2.6); g.fill(); g.fillStyle = '#12081e'; circle(gt.x, gt.z, 1.4); g.fill(); }
    G.pets?.drawMap(g); // 꼬리별 쉼터
    g.lineCap = 'butt'; g.lineJoin = 'miter';
  }

  const mm = $('minimap').getContext('2d');
  function dot(x, z, r) { mm.beginPath(); mm.arc(x, z, r, 0, Math.PI * 2); mm.fill(); }
  function drawMinimap() {
    const W = 300; const S = W / 2;
    mm.clearRect(0, 0, W, W);
    const { x: px, z: pz } = lp();
    const scale = P.area === 'city' ? 2.6 : G.D?.circle ? 4.6 : 3.4;
    mm.save();
    mm.beginPath(); mm.arc(S, S, S, 0, Math.PI * 2); mm.clip();
    mm.fillStyle = P.area === 'city' ? '#2f8fd6' : '#1c1a22'; mm.fillRect(0, 0, W, W);
    mm.translate(S, S);
    // 카메라가 보는 방향이 위쪽
    mm.rotate(cam.yaw + Math.PI);
    mm.scale(scale, scale);
    mm.translate(-px, -pz);
    const goal = P.area === 'city' ? goalPos() : null;
    if (P.area === 'city') {
      mm.drawImage(mapImg, -MAP_M, -MAP_M, MAP_M * 2, MAP_M * 2);
      mm.fillStyle = '#c0703a';
      for (const b of placed) dot(b.rec.x, b.rec.z, Math.max(1.5, b.col.r * 0.8));
      mm.fillStyle = '#ffe14a';
      for (const o of orbs) dot(o.position.x, o.position.z, 1.1);
      if (G.crate) { mm.fillStyle = '#fff38a'; dot(G.crate.x, G.crate.z, 2.4); mm.fillStyle = '#ff9f1a'; dot(G.crate.x, G.crate.z, 1.3); }
      mm.fillStyle = '#e2533f'; dot(G.city.tramSt.col.x, G.city.tramSt.col.z, 2);
      for (const n of G.residents.list) { if (n.state === 'inside') continue; mm.fillStyle = n.mark.visible ? '#ffd23f' : '#ffffff'; dot(n.x, n.z, 1.5); }
      mm.fillStyle = '#ff5a4a'; dot(car.x, car.z, 1.6);
      mm.fillStyle = '#ff9f1a'; dot(G.parkour.start.x, G.parkour.start.z, 1.8);
      if (goal) { mm.strokeStyle = '#ffd23f'; mm.lineWidth = 1.2; mm.beginPath(); mm.arc(goal.x, goal.z, 3 + Math.sin(G.elapsed * 5) * 0.8, 0, Math.PI * 2); mm.stroke(); mm.fillStyle = '#ffd23f'; dot(goal.x, goal.z, 1.6); }
      if (G.pin) { mm.strokeStyle = '#4ab8ff'; mm.lineWidth = 1.4; mm.beginPath(); mm.arc(G.pin.x, G.pin.z, 3.4 + Math.sin(G.elapsed * 5) * 0.8, 0, Math.PI * 2); mm.stroke(); mm.fillStyle = '#4ab8ff'; dot(G.pin.x, G.pin.z, 2); mm.fillStyle = '#fff'; dot(G.pin.x, G.pin.z, 0.8); }
    } else if (G.D) {
      mm.fillStyle = '#3a3642';
      if (G.D.circle) dot(0, 0, G.D.circle); else mm.fillRect(-G.D.half, -G.D.half, G.D.half * 2, G.D.half * 2);
      if (G.D.pit) { // 낭떠러지와 발판
        mm.save();
        if (G.D.circle) { mm.beginPath(); mm.arc(0, 0, G.D.circle, 0, Math.PI * 2); mm.clip(); }
        mm.fillStyle = '#0b0910'; mm.fillRect(-G.D.half - 2, -G.D.pit.hw, G.D.half * 2 + 4, G.D.pit.hw * 2);
        mm.restore();
        for (const p of G.D.pit.platforms) { if (p.off) continue; mm.fillStyle = p.cp ? '#7dff9a' : '#c9b48a'; if (p.r !== undefined) dot(p.x, p.z, p.r); else mm.fillRect(p.x - p.hw, p.z - p.hd, p.hw * 2, p.hd * 2); }
      }
      for (const h of G.D.hazards) { mm.fillStyle = h.kind === 'lava' ? '#ff6a1a' : '#6ad64a'; dot(h.x, h.z, h.r); }
      mm.fillStyle = '#7a7480';
      for (const c of G.D.colliders) { if (c.ref || c.h <= 1.2) continue; if (c.hw !== undefined) mm.fillRect(c.x - c.hw, c.z - c.hd, c.hw * 2, c.hd * 2); else dot(c.x, c.z, c.r); }
      mm.fillStyle = '#5bc0ff'; for (const n of nodes) if (n.area === 'dungeon' && n.alive) dot(n.x, n.z, 1);
      mm.fillStyle = '#ffd23f'; for (const c of G.D.chests) if (!c.open) dot(c.x, c.z, 1.3);
      mm.fillStyle = '#8cf'; dot(G.D.exit.x, G.D.exit.z, 2);
      if (G.D.stairs) { mm.fillStyle = G.D.stairs.open ? '#7dff9a' : '#ff6a6a'; dot(G.D.stairs.x, G.D.stairs.z, 2); }
      for (const m of monsters) { mm.fillStyle = m.userData.boss ? '#c06aff' : '#ff5a5a'; dot(m.position.x, m.position.z, m.userData.boss ? 2.6 : 1.2); }
    }
    mm.restore();
    mm.save(); mm.translate(S, S);
    // 지도 밖 목적지는 가장자리 화살표로 (노랑: 퀘스트, 파랑: 내가 고른 곳)
    for (const [tg, color] of [[goal, '#ffd23f'], [P.area === 'city' ? G.pin : null, '#4ab8ff']]) {
      if (!tg) continue;
      const vx = scale * (tg.x - px); const vz = scale * (tg.z - pz); const a = cam.yaw + Math.PI;
      const rx = vx * Math.cos(a) - vz * Math.sin(a); const ry = vx * Math.sin(a) + vz * Math.cos(a);
      if (Math.hypot(rx, ry) <= S - 14) continue;
      mm.save(); mm.rotate(Math.atan2(rx, -ry)); mm.translate(0, -(S - 16));
      mm.fillStyle = color; mm.strokeStyle = '#12203a'; mm.lineWidth = 2;
      mm.beginPath(); mm.moveTo(0, -11); mm.lineTo(9, 7); mm.lineTo(-9, 7); mm.closePath(); mm.stroke(); mm.fill();
      mm.restore();
    }
    mm.rotate(cam.yaw - P.facing);
    mm.fillStyle = '#fff'; mm.strokeStyle = '#000'; mm.lineWidth = 3;
    mm.beginPath(); mm.moveTo(0, -12); mm.lineTo(8, 9); mm.lineTo(0, 4); mm.lineTo(-8, 9); mm.closePath(); mm.stroke(); mm.fill();
    mm.restore();
  }
  // ---- 큰 지도: 휠·두 손가락으로 확대하고 끌어서 옮긴다 ----
  const bmC = $('bigmap'); const bm = bmC.getContext('2d');
  const mapView = { zoom: 1, cx: 0, cz: 0 };
  const MAP_ZMAX = 15;
  function fitBigMap() { // 캔버스 화소 수를 실제 화면 크기 × 화소 밀도에 맞춘다
    const r = bmC.getBoundingClientRect();
    if (r.width < 10) return;
    const px = Math.round(Math.min(1800, Math.max(720, r.width * Math.min(window.devicePixelRatio || 1, 3))));
    if (bmC.width !== px) bmC.width = bmC.height = px;
  }
  function clampMapView() {
    mapView.zoom = clamp(mapView.zoom, 1, MAP_ZMAX);
    const half = MAP_M / mapView.zoom;
    mapView.cx = clamp(mapView.cx, -MAP_M + half, MAP_M - half);
    mapView.cz = clamp(mapView.cz, -MAP_M + half, MAP_M - half);
  }
  // 화면의 (fx, fz: 0~1) 자리를 붙잡고 확대·축소
  function zoomMap(factor, fx = 0.5, fz = 0.5) {
    const span = (MAP_M * 2) / mapView.zoom;
    const wx = mapView.cx + (fx - 0.5) * span; const wz = mapView.cz + (fz - 0.5) * span;
    mapView.zoom = clamp(mapView.zoom * factor, 1, MAP_ZMAX);
    const span2 = (MAP_M * 2) / mapView.zoom;
    mapView.cx = wx - (fx - 0.5) * span2; mapView.cz = wz - (fz - 0.5) * span2;
    clampMapView(); drawBigMap();
  }
  function centerMapOnMe() { const p = lp(); if (P.area !== 'city') return; mapView.cx = p.x; mapView.cz = p.z; if (mapView.zoom < 4.5) mapView.zoom = 4.5; clampMapView(); drawBigMap(); }
  function mapWorldAt(clientX, clientY) {
    const r = bmC.getBoundingClientRect(); const span = (MAP_M * 2) / mapView.zoom;
    return { x: mapView.cx + ((clientX - r.left) / r.width - 0.5) * span, z: mapView.cz + ((clientY - r.top) / r.height - 0.5) * span };
  }
  function drawBigMap() {
    if (!panelOpen('mapPanel')) return;
    setText('mapHere', P.area === 'city' ? `📍 지금 ${zoneAt(lp().x, lp().z)}` : `📍 지금 ${$('mapLabel').textContent}`);
    fitBigMap(); clampMapView();
    const W = bmC.width; const zm = mapView.zoom;
    const cssW = bmC.getBoundingClientRect().width || 570;
    const k = (W / (cssW * 1.263)) * clamp(cssW / 570, 0.72, 1); // 글자·표시 크기는 화면에 보이는 크기에 맞춘다
    const s = (W / (MAP_M * 2)) * zm;
    const X = (v) => W / 2 + (v - mapView.cx) * s; const Z = (v) => W / 2 + (v - mapView.cz) * s;
    const seen = (x, z, pad = 20) => X(x) > -pad * k && X(x) < W + pad * k && Z(z) > -pad * k && Z(z) < W + pad * k;
    bm.setTransform(1, 0, 0, 1, 0, 0);
    bm.clearRect(0, 0, W, W);
    bm.imageSmoothingEnabled = true; bm.imageSmoothingQuality = 'high';
    const src = MAP_N / zm; const u = MAP_N / (MAP_M * 2);
    bm.drawImage(terrainImg, (mapView.cx + MAP_M) * u - src / 2, (mapView.cz + MAP_M) * u - src / 2, src, src, 0, 0, W, W);
    bm.setTransform(s, 0, 0, s, W / 2 - mapView.cx * s, W / 2 - mapView.cz * s);
    drawMapShapes(bm);
    bm.setTransform(1, 0, 0, 1, 0, 0);
    bm.textAlign = 'center'; bm.textBaseline = 'middle'; bm.lineJoin = 'round';
    const grow = 1 + Math.min(zm - 1, 3) * 0.14; // 확대하면 글자도 조금 커진다
    // 이름표는 먼저 그린 것과 겹치면 그리지 않는다 (확대하면 자리가 생겨서 더 많이 보인다)
    const boxes = [];
    const text = (t, x, z, size, fill = '#fff', dy = 0) => {
      if (!seen(x, z, 80)) return false;
      const px = size * k * grow;
      bm.font = `900 ${px}px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
      const hw = bm.measureText(t).width / 2 + 3 * k; const hh = px * 0.62;
      let cx = X(x); const cy = Z(z) + dy * k * grow;
      if (cx > 0 && cx < W) cx = Math.min(W - hw - 2 * k, Math.max(hw + 2 * k, cx)); // 지도 끝에 있는 섬 이름이 잘리지 않게
      for (const b of boxes) if (Math.abs(b[0] - cx) < b[2] + hw && Math.abs(b[1] - cy) < b[3] + hh) return false;
      boxes.push([cx, cy, hw, hh]);
      bm.lineWidth = 3.5 * k; bm.strokeStyle = 'rgba(18,14,30,.85)';
      bm.strokeText(t, cx, cy); bm.fillStyle = fill; bm.fillText(t, cx, cy);
      return true;
    };
    { const g0 = goalPos(); if (g0) text('❗', g0.x, g0.z, 14, '#ffd23f'); } // 미션 목적지는 가장 먼저 자리 잡는다
    for (const b of BUILDINGS) {
      if (b.home && !b.mine) { if (zm >= 3) text(b.emoji, b.x, b.z, 13); continue; }
      const names = s * (b.face === 'E' || b.face === 'W' ? b.d : b.w) > 62 * k; // 건물이 이름이 들어갈 만큼 크게 보일 때만 이름
      text(b.emoji, b.x, b.z, 14, '#fff', names ? -7 : 0);
      if (names) text(b.name, b.x, b.z, 10, '#fff', 8);
    }
    if (s > 9 * k) for (const id of ['flower', 'skewer']) { const p = PLACES[id]; text(p.emoji, p.x, p.z, 11); }
    for (const [name, x, z] of MAP_LABELS) {
      const small = name.includes('거리') || name.includes('가') || name.includes('터') || name.includes('광장');
      if (small && name !== '내 집터' && s > 4.2 * k) continue; // 가게 이름이 보일 만큼 확대하면 거리 이름은 뺀다
      if (small && zm >= 1.8 && name === '반딧불 광장') { text(name, x, z + 7.5, 11, '#fff8d8'); continue; }
      text(name, x, z + (name === '반딧불 광장' ? 5 : 0), small ? 11 : 15, '#fff8d8');
    }
    text(`${SKY.emoji} ${save.isles.seen.includes('sky') ? SKY.name : '❔'}`, SKY.x, SKY.z, 15, '#dff0ff');
    text(`🤿 ${REEF.name}`, REEF.x, REEF.z, 13, '#dff0ff'); // 하늘섬은 아이콘 하나로만
    for (const I of ISLANDS) text(`${I.emoji} ${I.name}${save.isles.seen.includes(I.id) ? '' : ' ❔'}`, I.x, I.z - I.r * 0.55, 15, '#fff8d8'); // 섬 이름이 던전 이름보다 먼저 (작은 섬에서 가려지지 않게)
    for (const [id, gt] of Object.entries(GATES)) { const T = DUNGEONS[id]; text(`${T.emoji}${T.name}`, gt.x, gt.z, 12, save.level >= T.lv ? '#e7c8ff' : '#b8a8c8', -20); text(save.dun[id]?.cleared ? '🏆' : `Lv${T.lv}`, gt.x, gt.z, 11, '#ffd27a', 20); }
    for (const b of placed) { bm.fillStyle = '#c0703a'; bm.strokeStyle = '#3a1c0a'; bm.lineWidth = 1.5 * k; bm.beginPath(); bm.arc(X(b.rec.x), Z(b.rec.z), 4 * k * grow, 0, Math.PI * 2); bm.fill(); bm.stroke(); }
    if (G.crate) text('⭐', G.crate.x, G.crate.z, 20);
    for (const I of ISLANDS) {
      if (zm >= 1.6) for (const p of I.pois) text(p.name, p.x, p.z, 10.5, '#fff');
    }
    if (save.villa.lv) text(VILLA_LEVELS[save.villa.lv].emoji, G.villa.center.x, G.villa.center.z, 17);
    for (const c of G.isles.chests) if (!chestOpen(c)) text('🎁', c.x, c.z, 14);
    G.isles.seaLoot.forEach((L, i) => { if (seaLootReady(i)) text('🧰', L.x, L.z, 12); });
    { const G0 = G.isles.race.gates[0]; text('🏁', G0.x, G0.z, 14); }
    for (const H of HARBORS) text('⚓', H.land.x + Math.sin(H.boat.yaw) * 5, H.land.z + Math.cos(H.boat.yaw) * 5, 15);
    text('🏃', G.parkour.start.x + 8, G.parkour.start.z + 9, 16);
    text('🚗', car.x, car.z, 14);
    text('🚋', G.city.tram.position.x, G.city.tram.position.z, 14);
    if (P.area !== 'city') { bm.font = `900 ${18 * k}px sans-serif`; bm.lineWidth = 4 * k; bm.strokeStyle = 'rgba(18,14,30,.85)'; bm.strokeText('던전 탐험 중이에요', W / 2, 30 * k); bm.fillStyle = '#ffd27a'; bm.fillText('던전 탐험 중이에요', W / 2, 30 * k); drawMapScale(W, k, s); return; }
    for (const n of G.residents.list) {
      if (n.state === 'inside' || !seen(n.x, n.z)) continue;
      const todo = Boolean(save.npcs[n.id].quest);
      if (!todo && s < 3.2 * k) continue; // 멀리서 볼 땐 부탁 있는 주민만
      bm.fillStyle = todo ? '#ffd23f' : 'rgba(255,255,255,.9)'; bm.strokeStyle = 'rgba(0,0,0,.7)'; bm.lineWidth = 1 * k; bm.beginPath(); bm.arc(X(n.x), Z(n.z), (todo ? 3 : 2) * k * grow, 0, Math.PI * 2); bm.fill(); bm.stroke();
      if (s > 9 * k) text(`${n.emoji}${n.name}`, n.x, n.z, 9, '#fff', -11); // 많이 확대하면 주민 이름도
    }
    const goal = goalPos();
    if (goal) { bm.strokeStyle = '#ffd23f'; bm.lineWidth = 3 * k; bm.beginPath(); bm.arc(X(goal.x), Z(goal.z), 10 * k, 0, Math.PI * 2); bm.stroke(); }
    const p = lp();
    if (G.pin) { // 내가 고른 곳: 길을 따라가는 파란 선과 화살표, 그리고 핀
      const pts = planRoute(p.x, p.z, G.pin.x, G.pin.z);
      bm.save();
      bm.lineCap = 'round'; bm.lineJoin = 'round';
      const line = () => { bm.beginPath(); bm.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts.slice(1)) bm.lineTo(X(q[0]), Z(q[1])); bm.stroke(); };
      bm.strokeStyle = 'rgba(255,255,255,.95)'; bm.lineWidth = 7 * k; line();
      bm.strokeStyle = '#1f7fe0'; bm.lineWidth = 4 * k; line();
      // 길 위의 방향 화살표 (화면에서 일정한 간격)
      const gap = 26 * k; let carry = gap * 0.6;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = X(pts[i][0]); const az = Z(pts[i][1]); const bx = X(pts[i + 1][0]); const bz = Z(pts[i + 1][1]);
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
        const ang = Math.atan2(bz - az, bx - ax);
        let d = carry;
        for (; d < L; d += gap) {
          bm.save(); bm.translate(ax + ((bx - ax) * d) / L, az + ((bz - az) * d) / L); bm.rotate(ang);
          bm.fillStyle = '#fff'; bm.strokeStyle = '#0c3f86'; bm.lineWidth = 1.5 * k;
          bm.beginPath(); bm.moveTo(6 * k, 0); bm.lineTo(-4 * k, -5.5 * k); bm.lineTo(-1.5 * k, 0); bm.lineTo(-4 * k, 5.5 * k); bm.closePath(); bm.fill(); bm.stroke();
          bm.restore();
        }
        carry = d - L;
      }
      bm.translate(X(G.pin.x), Z(G.pin.z)); bm.scale(k, k);
      bm.fillStyle = '#1f7fe0'; bm.strokeStyle = '#fff'; bm.lineWidth = 3;
      bm.beginPath(); bm.moveTo(0, 0); bm.bezierCurveTo(-16, -18, -12, -34, 0, -34); bm.bezierCurveTo(12, -34, 16, -18, 0, 0); bm.closePath(); bm.stroke(); bm.fill();
      bm.fillStyle = '#fff'; bm.beginPath(); bm.arc(0, -22, 5, 0, Math.PI * 2); bm.fill();
      bm.restore();
      text(`${G.pin.emoji} ${G.pin.name}`, G.pin.x, G.pin.z, 13, '#bfe6ff', 12);
    }
    bm.save(); bm.translate(X(p.x), Z(p.z)); bm.scale(k, k); bm.rotate(Math.atan2(Math.sin(P.facing), -Math.cos(P.facing)));
    bm.fillStyle = '#ffd23f'; bm.strokeStyle = '#000'; bm.lineWidth = 3;
    bm.beginPath(); bm.moveTo(0, -13); bm.lineTo(9, 10); bm.lineTo(0, 5); bm.lineTo(-9, 10); bm.closePath(); bm.stroke(); bm.fill();
    bm.restore();
    drawMapScale(W, k, s);
  }
  // 왼쪽 아래 축척 막대와 배율
  function drawMapScale(W, k, s) {
    const m = [100, 50, 20, 10, 5].find((v) => v * s < 150 * k) ?? 5;
    const x0 = 14 * k; const y0 = W - 16 * k; const len = m * s;
    bm.save();
    bm.lineCap = 'butt'; bm.strokeStyle = 'rgba(18,14,30,.85)'; bm.lineWidth = 7 * k; bm.beginPath(); bm.moveTo(x0, y0); bm.lineTo(x0 + len, y0); bm.stroke();
    bm.strokeStyle = '#fff'; bm.lineWidth = 3.5 * k; bm.beginPath(); bm.moveTo(x0 + 2 * k, y0); bm.lineTo(x0 + len - 2 * k, y0); bm.stroke();
    bm.textAlign = 'left'; bm.textBaseline = 'bottom'; bm.font = `900 ${12 * k}px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
    bm.lineWidth = 4 * k; bm.strokeStyle = 'rgba(18,14,30,.85)'; const label = `${m}m`;
    bm.strokeText(label, x0, y0 - 6 * k); bm.fillStyle = '#fff'; bm.fillText(label, x0, y0 - 6 * k);
    bm.restore();
    setText('mapZoomText', `×${mapView.zoom.toFixed(mapView.zoom < 10 && mapView.zoom % 1 ? 1 : 0)}`);
    $('mapZoomOut').disabled = mapView.zoom <= 1.001; $('mapZoomIn').disabled = mapView.zoom >= MAP_ZMAX - 0.001;
  }
  // 미니맵을 누르면 큰 지도가 열린다. 큰 지도를 누르면 그곳(가까운 장소가 있으면 그 장소)에 핀을 꽂는다
  document.querySelector('.map-wrap').addEventListener('click', () => { sfx.unlock(); togglePanel('mapPanel'); });
  function pinAtMap(clientX, clientY) {
    if (P.area !== 'city') { toast('던전 밖에서 쓸 수 있어요.'); return; }
    const { x, z } = mapWorldAt(clientX, clientY);
    let near = null; let nd = Math.max(2.5, 7 / Math.sqrt(mapView.zoom));
    for (const it of finderList()) { const d = Math.hypot(it.x - x, it.z - z); if (d < nd) { nd = d; near = it; } }
    if (near) { setPin(near); return; }
    if (heightAt(x, z) < SEA_Y - 0.3) { setPin({ name: '바다 한가운데', emoji: '🌊', x, z }); if (!P.ride) toast('🌊 바다예요. 부두에서 배나 비행기를 직접 몰아서 가요.'); return; }
    setPin({ name: `${zoneAt(x, z)} 쪽`, emoji: '📌', x, z });
  }
  {
    // 손가락·마우스: 한 점으로 끌면 옮기기, 두 점이면 벌려서 확대, 짧게 누르면 핀
    const pts = new Map(); let moved = 0; let pinch = 0; let multi = false;
    const frac = (e) => { const r = bmC.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r]; };
    bmC.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [fx, fz] = frac(e);
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      zoomMap(Math.exp(-clamp(dy, -240, 240) * 0.0022), fx, fz);
    }, { passive: false });
    bmC.addEventListener('pointerdown', (e) => {
      bmC.setPointerCapture?.(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { moved = 0; multi = false; } else { multi = true; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    bmC.addEventListener('pointermove', (e) => {
      const o = pts.get(e.pointerId); if (!o) return;
      const dx = e.clientX - o.x; const dy = e.clientY - o.y;
      o.x = e.clientX; o.y = e.clientY;
      const r = bmC.getBoundingClientRect(); const span = (MAP_M * 2) / mapView.zoom;
      if (pts.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6 && mapView.zoom > 1) { mapView.cx -= (dx / r.width) * span; mapView.cz -= (dy / r.height) * span; bmC.classList.add('drag'); drawBigMap(); }
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        mapView.cx -= (dx / 2 / r.width) * span; mapView.cz -= (dy / 2 / r.height) * span;
        if (pinch > 10 && d > 10) zoomMap(d / pinch, ((a.x + b.x) / 2 - r.left) / r.width, ((a.y + b.y) / 2 - r.top) / r.height);
        pinch = d;
      }
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      const single = pts.size === 1 && !multi;
      pts.delete(e.pointerId); bmC.classList.remove('drag');
      if (e.type === 'pointerup' && single && moved <= 6) pinAtMap(e.clientX, e.clientY);
    };
    bmC.addEventListener('pointerup', up); bmC.addEventListener('pointercancel', up);
    $('mapZoomIn').addEventListener('click', () => zoomMap(1.6));
    $('mapZoomOut').addEventListener('click', () => zoomMap(1 / 1.6));
    $('mapZoomMe').addEventListener('click', centerMapOnMe);
    $('mapZoomAll').addEventListener('click', () => { mapView.zoom = 1; clampMapView(); drawBigMap(); });
    window.addEventListener('resize', () => { if (panelOpen('mapPanel')) drawBigMap(); });
  }
  return {
    buildMapImage, redrawMapImage, drawMinimap, mapView, zoomMap, drawBigMap,
  };
}
