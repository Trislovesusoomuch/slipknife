// The maps as the server knows them: solid shapes, jump pads and walkable ground.
import fs from 'node:fs';
import { Solids } from '../js/core.js';
import { buildNav } from '../js/nav.js';
const raw = JSON.parse(fs.readFileSync(new URL('./maps.json', import.meta.url), 'utf8')), made = {};
export const MAP_IDS = Object.keys(raw);
export function world(id) { if (made[id]) return made[id]; const m = raw[id], S = new Solids(); for (const p of m.list) S.push({ ...p }); return made[id] = { id, solids: S, pads: m.pads, nav: buildNav(S, m.start) }; }
