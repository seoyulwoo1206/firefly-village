// 주인공 모델의 텍스처에서 "셔츠·바지·머리카락" 자리를 찾아 마스크 그림(R=셔츠, G=바지, B=머리)을 만든다.
// 게임은 이 마스크로 옷 염색·머리 염색을 새 모델에도 입힌다 (js/skin.js).
// 쓰는 법: node tools/tripo/mask.mjs <원본.glb> <고친.glb> <마스크.png>
//   (필요한 것: npm i @gltf-transform/core @gltf-transform/extensions sharp)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const [src, dst, maskOut] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const root = doc.getRoot();
const tex = root.listTextures()[0];
const { data: px, info } = await sharp(Buffer.from(tex.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width; const H = info.height;
const prim = root.listMeshes()[0].listPrimitives()[0];
const P = prim.getAttribute('POSITION'); const UV = prim.getAttribute('TEXCOORD_0'); const I = prim.getIndices();

// 뼈 높이로 머리·허리 경계를 잡는다 (모델 키는 0~1)
const bone = (n) => { const b = root.listNodes().find((x) => x.getName().replace(/^mixamorig\d*[:_]?/i, '') === n); return b ? b.getWorldTranslation() : null; };
const headX = bone('Head')?.[0] ?? 0; const headZ = bone('Head')?.[2] ?? 0; const headY = bone('Head')?.[1] ?? 0.62; const hipY = bone('Hips')?.[1] ?? 0.43; const kneeY = bone('LeftLeg')?.[1] ?? 0.2;
console.log('head', headY.toFixed(3), 'hips', hipY.toFixed(3), 'knee', kneeY.toFixed(3));

const hsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const l = (mx + mn) / 2; const d = mx - mn;
  if (d < 1e-4) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
  return [h, s, l];
};
// 색만 보고 고르기: 0 없음, 1 셔츠(밝은 파랑), 2 바지(남색), 3 머리(어두운 밤색)
const byColor = (r, g, b) => {
  const [h, s, l] = hsl(r, g, b);
  if (h > 190 && h < 250 && s > 0.35) return l > 0.36 ? 1 : l > 0.1 ? 2 : 0;
  if (h > 190 && h < 270 && s > 0.18 && l > 0.035 && l <= 0.1) return 2; // 주름·솔기의 어두운 남색
  if ((h < 22 || h > 345) && s > 0.2 && l > 0.1 && l < 0.3 && r - g < 75) return 3;
  return 0;
};
const label = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) label[i] = byColor(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);

// 삼각형마다 3D 높이를 보고 다시 고르기 (머리 뒤 남색 얼룩은 머리카락으로, 허리띠·부츠는 머리로 안 잡히게)
const fix = new Uint8Array(W * H); // 1이면 머리색으로 덧칠
const cover = new Uint8Array(W * H); const hgt = new Float32Array(W * H); // 삼각형이 덮은 칸과 그 칸의 3D 높이
const a = [0, 0, 0]; const b = [0, 0, 0]; const c = [0, 0, 0]; const ua = [0, 0]; const ub = [0, 0]; const uc = [0, 0];
for (let t = 0; t < I.getCount(); t += 3) {
  P.getElement(I.getScalar(t), a); P.getElement(I.getScalar(t + 1), b); P.getElement(I.getScalar(t + 2), c);
  UV.getElement(I.getScalar(t), ua); UV.getElement(I.getScalar(t + 1), ub); UV.getElement(I.getScalar(t + 2), uc);
  const x0 = ua[0] * W; const y0 = ua[1] * H; const x1 = ub[0] * W; const y1 = ub[1] * H; const x2 = uc[0] * W; const y2 = uc[1] * H;
  const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2); if (Math.abs(den) < 1e-9) continue;
  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)) - 1); const maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)) + 1);
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)) - 1); const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)) + 1);
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const w0 = ((y1 - y2) * (x + 0.5 - x2) + (x2 - x1) * (y + 0.5 - y2)) / den; const w1 = ((y2 - y0) * (x + 0.5 - x2) + (x0 - x2) * (y + 0.5 - y2)) / den; const w2 = 1 - w0 - w1;
    if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
    const py = a[1] * w0 + b[1] * w1 + c[1] * w2; const pz = a[2] * w0 + b[2] * w1 + c[2] * w2; const pxx = a[0] * w0 + b[0] * w1 + c[0] * w2;
    const i = y * W + x; let L = byColor(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
    if (py > headY + 0.015) { if (L === 2 || (L === 1 && pz < 0)) { L = 3; fix[i] = 1; } else if (L === 1) L = 0; } // 머리 위쪽의 파랑은 얼룩
    else { if (L === 3) L = 0; if (L === 1 && py < hipY - 0.03) L = 2; if (L === 2 && py > hipY + 0.08) L = 1; }
    if (L === 2 && py < kneeY * 0.45) L = 0; // 부츠 근처
    if (L === 3 && py < headY + 0.1415 && pz - headZ > 0.068 && Math.abs(pxx - headX) < 0.1) { L = 0; fix[i] = 0; } // 눈·입 둘레의 어두운 선은 머리 염색에서 뺀다 (눈썹은 남긴다)
    label[i] = L; cover[i] = 1; hgt[i] = py;
  }
}
// ---- 조각 경계 다듬기 ----
// Tripo 텍스처는 작은 조각(UV 섬)이 많아서, 조각 가장자리의 어둡고 흐린 칸이 빠지면 염색했을 때 원래 남색이 얼룩으로 남는다.
// (1) 옷 높이에 있고 살·가죽 색이 아닌 빈칸은 이웃한 옷 색으로 번지게 하고 (2) 조각 바깥 여백도 같은 표시로 채운다.
const reddish = (i) => px[i * 3] > px[i * 3 + 2] + 18 && px[i * 3] > 70; // 살·허리띠·부츠·머리카락
const zoneOf = (i, L) => (L === 2 ? hgt[i] > kneeY * 0.45 && hgt[i] < hipY + 0.06 : hgt[i] > hipY - 0.03 && hgt[i] < headY + 0.015);
function grow(steps, can) {
  for (let s = 0; s < steps; s++) {
    const add = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (label[i] || !can(i, 0)) continue;
      const n = [label[i - 1], label[i + 1], label[i - W], label[i + W]]; let L = 0; for (const v of n) if (v && can(i, v)) { L = v; break; }
      if (L) add.push(i, L);
    }
    if (!add.length) break;
    for (let k = 0; k < add.length; k += 2) label[add[k]] = add[k + 1];
  }
}
const before = label.reduce((n, v) => n + (v ? 1 : 0), 0);
for (let i = 0; i < W * H; i++) if (!cover[i]) label[i] = 0; // 조각 밖 여백은 색으로 고른 값을 버리고 아래에서 다시 채운다
grow(14, (i, L) => cover[i] && !reddish(i) && (L === 0 || (L !== 3 && zoneOf(i, L)))); // 머리카락은 번지지 않게 (눈·눈썹 둘레)
{ // 여백은 가장 가까운 조각의 값(없음 포함)을 물려받는다: 이웃 조각의 색이 솔기로 새지 않는다
  const seen = Uint8Array.from(cover); let front = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (cover[i] && !(cover[i - 1] && cover[i + 1] && cover[i - W] && cover[i + W])) front.push(i); }
  for (let s = 0; s < 8 && front.length; s++) {
    const next = [];
    for (const i of front) for (const j of [i - 1, i + 1, i - W, i + W]) { if (j < 0 || j >= W * H || seen[j]) continue; seen[j] = 1; label[j] = label[i]; next.push(j); }
    front = next;
  }
}
console.log('grown texels', label.reduce((n, v) => n + (v ? 1 : 0), 0) - before);
// 머리 얼룩 덧칠: 머리카락 평균색에 원래 밝기를 조금 섞는다
let hr = 0; let hg = 0; let hb = 0; let hn = 0;
for (let i = 0; i < W * H; i++) if (label[i] === 3 && !fix[i]) { hr += px[i * 3]; hg += px[i * 3 + 1]; hb += px[i * 3 + 2]; hn++; }
hr /= hn; hg /= hn; hb /= hn;
let fixed = 0;
for (let i = 0; i < W * H; i++) if (fix[i]) { px[i * 3] = hr; px[i * 3 + 1] = hg; px[i * 3 + 2] = hb; fixed++; }
// 부위별 평균 밝기(선형): 염색할 때 기준으로 쓴다
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const ref = [0, 0, 0, 0]; const cnt = [0, 0, 0, 0];
for (let i = 0; i < W * H; i++) { const L = label[i]; if (!L || !cover[i]) continue; ref[L] += 0.2126 * lin(px[i * 3]) + 0.7152 * lin(px[i * 3 + 1]) + 0.0722 * lin(px[i * 3 + 2]); cnt[L]++; }
console.log('ref', [1, 2, 3].map((k) => +(ref[k] / cnt[k]).toFixed(4)), 'texels', cnt.slice(1), 'fixed', fixed);

const m = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) if (label[i]) m[i * 3 + label[i] - 1] = 255;
await sharp(m, { raw: { width: W, height: H, channels: 3 } }).blur(1.2).resize(512, 512).png({ compressionLevel: 9, palette: false }).toFile(maskOut);
tex.setImage(await sharp(px, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 92 }).toBuffer()).setMimeType('image/jpeg');
await io.write(dst, doc);
