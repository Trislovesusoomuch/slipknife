// Create a class: gun parts, throwables and perks. Every number a card promises is applied right here, to the stats the match uses.
import { GUNS } from './stats.js';
const x = (k, v) => g => { g[k] *= v; }, all = (...f) => g => f.forEach(q => q(g));
export const PARTS = {
  muzzle: { name: 'Muzzle', o: {
    supp: { name: 'Suppressor', up: ['Bots cannot hear you shoot'], down: ['15% less range'], mod: all(x('far', .85), g => { g.quiet = true; }) },
    comp: { name: 'Compensator', up: ['30% less recoil'], down: ['Aims 10% slower'], mod: all(x('kick', .7), x('side', .7), x('aim', .9)) },
    long: { name: 'Long barrel', up: ['35% more range', '6% more damage'], down: ['4% slower on foot'], mod: all(x('far', 1.35), x('dmg', 1.06), x('move', .96)) } } },
  mag: { name: 'Magazine', o: {
    ext: { name: 'Extended mag', up: ['50% more rounds'], down: ['Reloads 15% slower'], mod: g => { g.mag = Math.ceil(g.mag * 1.5); g.reload *= 1.15; } },
    fast: { name: 'Fast mag', up: ['Reloads 40% faster'], down: ['10% fewer rounds'], mod: g => { g.mag = Math.max(1, Math.round(g.mag * .9)); g.reload *= .6; } },
    rapid: { name: 'Rapid feed', up: ['Fires 15% faster'], down: ['15% more recoil'], mod: all(x('rpm', 1.15), x('kick', 1.15), x('side', 1.15)) } } },
  grip: { name: 'Grip', o: {
    steady: { name: 'Steady grip', up: ['35% less recoil'], down: ['4% slower on foot'], mod: all(x('kick', .65), x('side', .65), x('move', .96)) },
    light: { name: 'Light grip', up: ['8% faster on foot'], down: ['15% more recoil'], mod: all(x('move', 1.08), x('kick', 1.15), x('side', 1.15)) },
    quick: { name: 'Quick grip', up: ['Aims 45% faster'], down: ['Hip fire 15% wider'], mod: all(x('aim', 1.45), x('hip', 1.15)) } } },
  rail: { name: 'Rail', o: {
    laser: { name: 'Laser', up: ['Hip fire 45% tighter'], down: ['Aims 5% slower'], mod: all(x('hip', .55), x('aim', .95), g => { g.laser = true; }) },
    zoom: { name: 'Zoom lens', up: ['1.5x closer when aiming'], down: ['Aims 12% slower'], mod: all(x('fov', .67), x('aim', .88)) },
    wide: { name: 'Wide lens', up: ['Full speed while aiming'], down: ['Less zoom'], mod: g => { g.fov = Math.min(.95, g.fov * 1.2); g.stroll = true; } } } },
};
export const THROWS = {
  knife: { name: 'Throwing knife', up: ['Kills in one hit', 'Back in 8 seconds'], wait: 8 },
  frag: { name: 'Frag grenade', up: ['Wide blast, bounces round corners', 'Back in 14 seconds'], wait: 14 },
};
export const PERKS = {
  sprinter: { name: 'Sprinter', up: ['7% faster on foot', 'Slides carry further'] },
  medic: { name: 'Quick heal', up: ['Healing starts after 2 seconds', 'Heals twice as fast'] },
  rush: { name: 'Bloodrush', up: ['Every gun kill refills your magazine'] },
  cut: { name: 'Cutthroat', up: ['Much faster with the knife out', 'Longer knife reach'] },
  ghost: { name: 'Ghost', up: ['Bots take twice as long to react to you'] },
  hands: { name: 'Light hands', up: ['Swaps twice as fast', 'Reloads 15% faster'] },
};
export const MAIN = ['ar', 'burst', 'smg', 'lmg', 'lever', 'sniper', 'shotgun', 'bow', 'beam'], SILLY = ['duck', 'bread', 'fish', 'disco'], SIDES = ['pistol', 'rev'], CARRY = [...MAIN, ...SILLY];
// how the class screen files them
export const CATS = [['assault', 'Assault', ['ar', 'burst']], ['smg', 'SMG', ['smg']], ['heavy', 'Heavy', ['lmg']], ['marks', 'Marksman', ['sniper', 'lever']], ['shot', 'Shotgun', ['shotgun']], ['spec', 'Special', ['bow', 'beam']], ['silly', '😜', SILLY]], catOf = g => CATS.find(c => c[2].includes(g))?.[0] || 'assault';
// which part slots a gun has
export const fits = id => GUNS[id].fits || Object.keys(PARTS);
export const PRESETS = [
  { name: 'Assault', gun: 'ar', knife: 'karambit', att: { muzzle: 'comp', mag: 'fast' }, thr: 'frag', perk: 'medic' }, { name: 'Runner', gun: 'smg', knife: 'butterfly', att: { mag: 'ext', grip: 'light' }, thr: 'knife', perk: 'sprinter' },
  { name: 'Marksman', gun: 'sniper', side: 'rev', knife: 'stiletto', att: { grip: 'quick', mag: 'fast' }, thr: 'knife', perk: 'hands' }, { name: 'Breacher', gun: 'shotgun', knife: 'kukri', att: { rail: 'laser', mag: 'ext' }, thr: 'frag', perk: 'rush' },
  { name: 'Ghost', gun: 'smg', knife: 'karambit', att: { muzzle: 'supp', grip: 'quick' }, thr: 'knife', perk: 'ghost' }, { name: 'Custom', gun: 'ar', knife: 'butterfly', att: {}, thr: 'knife', perk: 'cut' },
];
// a gun's stats with its parts fitted
export function tuned(id, att = {}, perk) { const g = { aim: 1, ...GUNS[id] }; const F = fits(id); for (const s of F) PARTS[s].o[att[s]]?.mod(g); if (perk === 'hands') g.reload *= .85; g.id = id; g.att = F.length ? att : {}; return g; }
export const attKey = a => Object.keys(PARTS).map(s => a?.[s] || '').join('.');
// 0..1 for the bars on the class screen
export const BARS = [['Damage', g => Math.min(1, g.dmg * (g.pellets || 1) / 122)], ['Fire rate', g => Math.min(1, Math.sqrt((g.burst ? 60 * g.burst / (60 / g.rpm * (g.burst - 1) + g.gap) : g.rpm) / 1080))], ['Range', g => Math.min(1, (g.range || g.far) / 64)], ['Control', g => g.scope ? .5 - (g.kick - .045) * 6 : 1 - Math.min(.92, g.kick * 23 - .1)], ['Hip fire', g => 1 - Math.min(.94, g.hip * 14.5)], ['Aim speed', g => g.aim / 1.6], ['Mobility', g => (g.move - .86) / .3]];
