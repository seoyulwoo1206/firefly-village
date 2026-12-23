import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]); const tex = doc.getRoot().listTextures()[0];
const im = sharp(Buffer.from(tex.getImage())); const meta = await im.metadata(); console.log(meta.width, meta.height, meta.format);
await im.png().toFile('raw.png');
const m = await sharp(process.argv[3]).resize(meta.width, meta.height).raw().toBuffer();
const { data: px } = await sharp(Buffer.from(tex.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const out = Buffer.alloc(meta.width * meta.height * 3);
for (let i = 0; i < meta.width * meta.height; i++) { const g = m[i * 3 + 1] > 128; const r = m[i * 3] > 128; const b = m[i * 3 + 2] > 128; if (g) { out[i * 3] = 0; out[i * 3 + 1] = 255; out[i * 3 + 2] = 0; } else if (r) { out[i*3] = 255; out[i*3+1] = 60; out[i*3+2] = 60; } else if (b) { out[i*3]=px[i*3]>>1; out[i*3+1]=px[i*3+1]>>1; out[i*3+2]=(px[i*3+2]>>1)+120; } else { out[i * 3] = px[i * 3]; out[i * 3 + 1] = px[i * 3 + 1]; out[i * 3 + 2] = px[i * 3 + 2]; } }
await sharp(out, { raw: { width: meta.width, height: meta.height, channels: 3 } }).resize(1400, 1400).png().toFile(process.argv[4]);
