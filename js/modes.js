// The rules of each mode, and nothing else, so the game and the multiplayer server always agree.
import { FX } from './abuse.js';
export const LADDER = ['ar', 'smg', 'burst', 'bread', 'lmg', 'shotgun', 'lever', 'fish', 'sniper', 'pistol', 'beam', 'disco', 'bow', 'rev', 'duck', 'knife'];
// set: everyone gets the same weapons, so classes only decide your knife and how you look
export const MODES = {
  ffa: { name: 'Free for all', note: 'First to 50 kills. A streak of 30 earns the nuke', limit: 50, time: 480 },
  gun: { name: 'Gun Game', note: 'Every kill swaps your gun. Get through all 15, then win with the knife', limit: LADDER.length, time: 600, set: true },
  one: { name: 'One in the Chamber', note: 'One bullet, one hit. Every kill gives you another. First to 20', limit: 20, time: 360, set: true },
};
export const isMode = m => typeof m === 'string' && Object.hasOwn(MODES, m);
// what a player holds in a set mode. blade: knife only
export const given = (mode, f) => mode === 'gun' ? LADDER[f.tier] === 'knife' ? { gun: 'pistol', blade: true } : { gun: LADDER[f.tier], blade: false } : mode === 'one' ? { gun: 'rev', blade: false } : FX.gun ? { gun: FX.gun, blade: false } : null;
export const score = (mode, f) => mode === 'gun' ? f.tier : f.kills;
export const rank = (mode, l) => [...l].sort((a, b) => score(mode, b) - score(mode, a) || b.kills - a.kills || a.deaths - b.deaths);
// after a kill is counted. h.knife: it was a blade. Says who changed weapon and whether that wins it
// lim: longer private matches also ask for more kills, or they would end early
export const goal = (mode, len) => mode === 'gun' || !len ? MODES[mode].limit : MODES[mode].limit * len / 10;
export function onKill(mode, by, o, h, lim = MODES[mode].limit) {
  const r = { up: false, down: false, win: false }; if (by === o) return r;
  if (mode === 'gun') { if (h.knife && o.tier > 0) { o.tier--; r.down = true; } if (LADDER[by.tier] !== 'knife') { by.tier++; r.up = true; } else if (h.knife) { by.tier = LADDER.length; r.win = true; } }
  else { if (mode === 'one') { by.ammo++; r.up = true; } r.win = by.kills >= lim; }
  return r;
}
