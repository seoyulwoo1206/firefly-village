import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import fs from 'fs';
const f = process.argv[2];
const buf = fs.readFileSync(f);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const obj = new FBXLoader().parse(ab, '');
console.log('root', obj.type, obj.name, 'children', obj.children.map(c => c.type + ':' + c.name));
let n = 0; obj.traverse(o => { if (o.isBone) n++; }); console.log('bones', n);
const print = (o, d) => { if (d < 4) console.log(' '.repeat(d * 2) + o.type + ' ' + o.name, o.position.toArray().map(v => +v.toFixed(2)), o.quaternion.toArray().map(v => +v.toFixed(3)), o.scale.toArray().map(v => +v.toFixed(3))); o.children.forEach(c => print(c, d + 1)); };
print(obj, 0);
for (const c of obj.animations) { console.log('clip', c.name, c.duration.toFixed(3), 'tracks', c.tracks.length); for (const t of c.tracks.slice(0, 6)) console.log('  ', t.name, t.times.length, t.constructor.name); const names = new Set(c.tracks.map(t => t.name.split('.')[0])); console.log([...names].join(' ')); }
