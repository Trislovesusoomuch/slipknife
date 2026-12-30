// Admin powers for private rooms: every switch and stunt, with the only values each may take. The game and the server both use this.
import { MOVE } from './core.js';
export const OWNER = '38b0ecc171eb7c96a899f8ffd244dad091dfbe3b0f0506038edbb5259791ba28'; // fingerprint of the owner's key, never the key itself
// id: [title, [[value, name], ...]]. The first value is normal.
export const SWITCH = {
  time: ['Time', [[1, 'Normal'], [.3, 'Slow motion'], [.6, 'A bit slow'], [1.5, 'Fast'], [2.2, 'Hyper speed']]],
  grav: ['Gravity', [[1, 'Normal'], [.04, 'No gravity'], [.3, 'Moon'], [2.6, 'Super heavy']]],
  rush: ['Running', [[1, 'Normal'], [2, 'Super speed'], [.4, 'Snail']]],
  jump: ['Jumping', [[1, 'Normal'], [2.3, 'Mega jump'], [.35, 'Baby hop']]],
  floor: ['Floor', [['', 'Normal'], ['ice', 'Ice rink'], ['bounce', 'Trampoline']]],
  size: ['People', [[1, 'Normal'], [.4, 'Tiny'], [2.4, 'Giant']]],
  heads: ['Heads', [[1, 'Normal'], [3, 'Huge'], [.35, 'Tiny']]],
  gun: ['Everyone holds', [['', 'Their own gun'], ['duck', 'Duck launchers'], ['fish', 'Fish'], ['bread', 'Baguettes'], ['disco', 'Boomboxes'], ['sniper', 'Snipers'], ['bow', 'Bows']]],
  dmg: ['Damage', [[1, 'Normal'], [.1, 'Pillow fight'], [20, 'One hit kills']]],
  ammo: ['Ammo', [[0, 'Normal'], [1, 'Never runs out']]],
  look: ['Eyes', [['', 'Normal'], ['flip', 'Upside down'], ['drunk', 'Drunk'], ['disco', 'Rainbow'], ['noir', 'Old movie'], ['night', 'Lights out'], ['acid', 'Deep fried'], ['blur', 'Lost glasses'], ['fish', 'Fish eye'], ['tunnel', 'Binoculars']]],
};
export const STUNTS = { launch: 'Launch everyone', slap: 'Slap', spin: 'Spin', quake: 'Earthquake', freeze: 'Freeze', dance: 'Dance party', rain: 'Duck storm', swap: 'Swap places', gather: 'Group hug', scatter: 'Skydive', smite: 'Lightning', party: 'Confetti', heal: 'Heal everyone', ban: 'Fake ban', nuke: 'Fake nuke' };
export const plain = () => Object.fromEntries(Object.entries(SWITCH).map(([k, [, o]]) => [k, o[0][0]]));
export const tidy = m => { const out = {}; if (m && typeof m === 'object') for (const k of Object.keys(SWITCH)) if (Object.hasOwn(m, k) && SWITCH[k][1].some(o => o[0] === m[k])) out[k] = m[k]; return out; };
export const called = (k, v) => { const i = SWITCH[k][1].findIndex(o => o[0] === v); return i > 0 ? SWITCH[k][1][i][1] : SWITCH[k][0] + ' back to normal'; };
// how bodies move under these switches, or null when nothing is changed
export const moves = f => f.grav === 1 && f.rush === 1 && f.jump === 1 && !f.floor ? null : { ...MOVE, gravity: MOVE.gravity * f.grav, jump: MOVE.jump * f.jump, cap: MOVE.cap * Math.max(1, f.rush), rush: f.rush, ...(f.floor === 'ice' ? { friction: .7, accel: 16 } : {}), bounce: f.floor === 'bounce' ? .92 : 0, sky: 38 };
// what is switched on right now, on this player's own screen. The server keeps one set per room instead
export const FX = plain();
