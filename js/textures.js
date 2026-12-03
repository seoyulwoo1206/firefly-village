// 손으로 칠한 느낌의 벽·지붕·바닥 무늬를 캔버스로 그려서 재질로 만든다 (그림 파일 없이).
// 무늬는 merge.js가 월드 좌표로 UV를 입혀 주므로(userData.tri) 건물 크기와 상관없이 벽돌 크기가 일정하다.
import * as THREE from '../vendor/three.mjs';

const SRGB = THREE.SRGBColorSpace;
const _c = new THREE.Color(); const _d = new THREE.Color(); const _h = { h: 0, s: 0, l: 0 };
const clamp = (v) => Math.max(0, Math.min(1, v));
// 색을 밝게/어둡게 (dl), 진하게/연하게 (ds)
export function tone(color, dl = 0, ds = 0) {
  _c.set(color).getHSL(_h, SRGB);
  _c.setHSL(_h.h, clamp(_h.s + ds), clamp(_h.l + dl), SRGB);
  return _c.getStyle();
}
const lightness = (color) => { _c.set(color).getHSL(_h, SRGB); return _h.l; };
const mix = (a, b, t) => { _c.set(a); _d.set(b); _c.lerp(_d, t); return _c.getStyle(); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const S = 256;
const PAINT = {
  brick(g, color, R) {
    g.fillStyle = lightness(color) > 0.72 ? tone(color, -0.14, -0.05) : mix(tone(color, -0.06), '#e6d8c0', 0.4); g.fillRect(0, 0, S, S);
    const rows = 8; const cols = 4; const bh = S / rows; const bw = S / cols; const gap = 3;
    for (let r = 0; r < rows; r++) {
      const cs = Array.from({ length: cols }, () => tone(color, (R() - 0.5) * 0.11, (R() - 0.5) * 0.08));
      const off = r % 2 ? bw / 2 : 0;
      for (let c = -1; c < cols; c++) {
        const x = c * bw + off + gap / 2; const y = r * bh + gap / 2;
        g.fillStyle = cs[(c + cols) % cols]; g.fillRect(x, y, bw - gap, bh - gap);
        g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, bw - gap, 3);
        g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y + bh - gap - 4, bw - gap, 4);
      }
    }
  },
  siding(g, color, R) {
    const n = 4; const bh = S / n;
    for (let i = 0; i < n; i++) {
      const gr = g.createLinearGradient(0, i * bh, 0, (i + 1) * bh);
      gr.addColorStop(0, tone(color, 0.045)); gr.addColorStop(1, tone(color, -0.045));
      g.fillStyle = gr; g.fillRect(0, i * bh, S, bh);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, i * bh, S, 3);
      g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(0, (i + 1) * bh - 6, S, 6);
      for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(0,0,0,${0.02 + R() * 0.03})`; g.fillRect(0, i * bh + 8 + R() * (bh - 18), S, 1.5); }
    }
  },
  stucco(g, color, R) {
    g.fillStyle = color; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {
      const x = R() * S; const y = R() * S; const r = 14 + R() * 34; const dark = R() < 0.5;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, dark ? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.07)'; g.fillRect(R() * S, R() * S, 2, 2); }
  },
  stone(g, color, R) {
    g.fillStyle = tone(color, -0.2, -0.04); g.fillRect(0, 0, S, S);
    const rows = 4; const rh = S / rows; const gap = 5;
    for (let r = 0; r < rows; r++) {
      const widths = R() < 0.5 ? [0.4, 0.6] : R() < 0.5 ? [0.3, 0.4, 0.3] : [0.55, 0.45];
      let x = R() * S;
      for (const wf of widths) {
        const w = wf * S; const col = tone(color, (R() - 0.5) * 0.12, (R() - 0.5) * 0.05);
        for (const ox of [-S, 0, S]) {
          g.fillStyle = col; g.beginPath(); g.roundRect(x + ox + gap / 2, r * rh + gap / 2, w - gap, rh - gap, 7); g.fill();
          g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + ox + gap / 2 + 5, r * rh + gap / 2, w - gap - 10, 3);
          g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x + ox + gap / 2 + 5, (r + 1) * rh - gap / 2 - 4, w - gap - 10, 4);
        }
        x += w;
      }
    }
  },
  plank(g, color, R) {
    const n = 4; const bw = S / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = tone(color, (R() - 0.5) * 0.08); g.fillRect(i * bw, 0, bw, S);
      for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(0,0,0,${0.03 + R() * 0.05})`; g.fillRect(i * bw + 6 + R() * (bw - 12), 0, 1.5, S); }
      g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(i * bw, 0, 4, S);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(i * bw + 4, 0, 2.5, S);
    }
  },
  shingle(g, color, R) {
    g.fillStyle = tone(color, -0.22); g.fillRect(0, 0, S, S);
    const rows = 4; const cols = 4; const rh = S / rows; const cw = S / cols;
    for (let r = 0; r < rows; r++) {
      const cs = Array.from({ length: cols }, () => tone(color, (R() - 0.5) * 0.13, (R() - 0.5) * 0.06));
      const off = r % 2 ? cw / 2 : 0;
      for (let c = -1; c < cols; c++) {
        const x = c * cw + off + 2; const y = r * rh;
        g.fillStyle = cs[(c + cols) % cols]; g.beginPath(); g.roundRect(x, y - 4, cw - 4, rh, [0, 0, 16, 16]); g.fill();
        g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.roundRect(x + 4, y + rh - 16, cw - 12, 8, 6); g.fill();
      }
      const gr = g.createLinearGradient(0, r * rh, 0, r * rh + 20);
      gr.addColorStop(0, 'rgba(0,0,0,.36)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, r * rh, S, 20);
    }
  },
  paver(g, color, R) {
    g.fillStyle = tone(color, -0.16); g.fillRect(0, 0, S, S);
    const n = 4; const p = S / n; const gap = 3;
    for (let r = 0; r < n; r++) {
      const cs = Array.from({ length: n }, () => tone(color, (R() - 0.5) * 0.07));
      const off = r % 2 ? p / 2 : 0;
      for (let c = -1; c < n; c++) {
        g.fillStyle = cs[(c + n) % n]; g.fillRect(c * p + off + gap / 2, r * p + gap / 2, p - gap, p - gap);
        g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(c * p + off + gap / 2, r * p + gap / 2, p - gap, 2);
      }
    }
  },
  asphalt(g, color, R) {
    g.fillStyle = color; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.55 ? `rgba(0,0,0,${0.05 + R() * 0.07})` : `rgba(255,255,255,${0.04 + R() * 0.07})`; const s = 1 + R() * 2.2; g.fillRect(R() * S, R() * S, s, s); }
  },
};
// 무늬 한 장이 차지하는 월드 크기
const SCALE = { brick: 1.7, siding: 1.2, stucco: 4, stone: 2.2, plank: 1.6, shingle: 1.6, paver: 2.4, asphalt: 3 };

const cache = new Map();
export function tmat(color, kind, opts = {}) {
  const key = `${kind}|${color}|${JSON.stringify(opts)}`;
  let m = cache.get(key);
  if (m) return m;
  const c = document.createElement('canvas'); c.width = c.height = S;
  PAINT[kind](c.getContext('2d'), color, rng(key.length * 7919 + kind.charCodeAt(0) * 131 + color.charCodeAt(color.length - 1)));
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = SRGB; tex.anisotropy = 8;
  m = new THREE.MeshStandardMaterial({ map: tex, roughness: kind === 'shingle' ? 0.78 : 0.88, ...opts });
  m.userData.tri = SCALE[kind];
  if (kind === 'shingle') m.userData.slope = true;
  cache.set(key, m);
  return m;
}
