// Writes what the multiplayer server needs to know about each map: the solid shapes, and the way bots can walk.
// Run it again whenever js/maps.js or js/kit.js changes:  npm install  then  npm run maps
import fs from 'node:fs'; import path from 'node:path'; import { registerHooks } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), three = process.env.THREE_PATH || path.join(root, 'node_modules/three/build/three.module.js');
registerHooks({ resolve: (s, c, n) => s === 'three' ? { url: pathToFileURL(three).href, shortCircuit: true, format: 'module' } : n(s, c), load: (u, c, n) => n(u, u.includes('/game/') || u.startsWith(pathToFileURL(root).href) ? { ...c, format: 'module' } : c) });
const imp = f => import(pathToFileURL(path.join(root, 'js', f)).href), { makeKit } = await imp('kit.js'), { MAPS } = await imp('maps.js'), out = {}, r = v => Array.isArray(v) ? v.map(r) : typeof v === 'number' ? +v.toFixed(5) : v;
for (const id in MAPS) { const m = MAPS[id], k = makeKit(m.seed); m.build(k); out[id] = { name: m.name, start: m.start || [12, 7], pads: k.pads.map(p => ({ x: p.x, y: p.y, z: p.z, r: p.r, v: p.v })), list: k.S.list.map(p => { const o = {}; for (const q of ['t', 'x', 'y', 'z', 'hx', 'hy', 'hz', 'X', 'Y', 'Z', 'r', 'flat', 'clip', 'cut']) if (p[q] !== undefined) o[q] = r(p[q]); return o; }) }; console.log(id, out[id].list.length, 'shapes'); }
fs.writeFileSync(path.join(root, 'server/maps.json'), JSON.stringify(out));
