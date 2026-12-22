// 모델 텍스처의 대표 색(가장 진한 색상대의 평균)을 알려 준다. js/monskin.js의 base 값에 쓴다.
// 쓰는 법: node tools/tripo/basecol.mjs <모델.glb> ...
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const n of process.argv.slice(2)) {
  const doc = await io.read(`${n}`); const tex = doc.getRoot().listTextures()[0];
  const { data, info } = await sharp(Buffer.from(tex.getImage())).resize(256, 256).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const bins = new Float64Array(36); const acc = Array.from({ length: 36 }, () => [0, 0, 0, 0]); let gray = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; const l = (mx + mn) / 2;
    if (mx < 0.03) continue; // 빈 자리(검정)
    gray[0] += r; gray[1] += g; gray[2] += b; gray[3]++;
    if (d < 0.08) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; const s = d / (1 - Math.abs(2 * l - 1) + 1e-6);
    const k = Math.floor(h / 10) % 36; bins[k] += s; acc[k][0] += r * s; acc[k][1] += g * s; acc[k][2] += b * s; acc[k][3] += s;
  }
  let best = 0; let bv = -1; for (let k = 0; k < 36; k++) { const v = bins[(k + 35) % 36] + bins[k] + bins[(k + 1) % 36]; if (v > bv) { bv = v; best = k; } }
  const c = [0, 0, 0, 0]; for (const k of [(best + 35) % 36, best, (best + 1) % 36]) for (let j = 0; j < 4; j++) c[j] += acc[k][j];
  const hex = (a) => '#' + a.slice(0, 3).map((v) => Math.round(v / a[3] * 255).toString(16).padStart(2, '0')).join('');
  console.log(n, 'hue', best * 10, 'main', hex(c), 'avg', hex(gray), 'tex', info.width, tex.getMimeType(), 'meshes', doc.getRoot().listMeshes().length, 'nodes', doc.getRoot().listNodes().length);
}
