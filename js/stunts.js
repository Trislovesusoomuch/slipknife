// What admin powers look like on your own screen: banners, picture effects and being thrown about.
import { FX, plain, moves } from './abuse.js';
import { pace, play } from './audio.js';
const $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fun = { spin: 0, quake: 0, ice: 0, roll: 0, fov: 0 };
let sayT = 0, banT = 0;
export function banner(t) { const e = $('#admin'); e.firstChild.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'on'; clearTimeout(sayT); sayT = setTimeout(() => e.className = '', 3200); }
export function setFx(f, me) { Object.assign(FX, plain(), f || {}); pace.v = FX.time ** .6; const eyes = document.body.dataset; if (FX.look) eyes.look = FX.look; else delete eyes.look; if (me) me.body.m = moves(FX); if (!f) { fun.spin = fun.quake = fun.ice = 0; clearTimeout(banT); $('#ban').hidden = true; $('#admin').className = ''; } }
// every frame: dt is real time, so a slowed match does not slow these. Returns how far to turn you
export function feel(dt, t, L, dancing) {
  if (fun.quake > 0) { fun.quake -= dt; L.shake = Math.max(L.shake, still ? .1 : 1.6); } if (fun.ice > 0) fun.ice -= dt; let roll = 0, fov = 0; const s = t / 1000;
  if (FX.look === 'flip') roll = Math.PI; else if (FX.look === 'drunk') { roll = Math.sin(s * 1.3) * .3; fov = Math.sin(s * .9) * 12; if (!still) { L.yaw += Math.sin(s * 1.7) * .22 * dt; L.pitch += Math.cos(s * 1.1) * .1 * dt; } } else if (FX.look === 'fish') fov = 48; else if (FX.look === 'tunnel') fov = -42; if (dancing) roll += Math.sin(s * 8.6) * .16;
  fun.roll += (roll - fun.roll) * (1 - Math.exp(-7 * dt)); fun.fov += (fov - fun.fov) * (1 - Math.exp(-7 * dt)); if (fun.spin > 0) { L.yaw += dt * 15 * Math.min(1, fun.spin * 2); fun.spin -= dt; }
}
// one stunt lands. mine: it is aimed at you or at everybody
export function stunt(m, { me, L, fx, who, alive }) {
  const mine = alive && (m.i < 0 || m.i === who.id) && m.by !== who.id, b = me.body, up = v => { b.vy = v; b.y += .03; b.g = false; b.coyote = 0; b.sliding = false; }, name = who.name(m.i), at = m.i < 0 ? 'Everyone' : name;
  const dust = (p, n, k) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 6; fx.put(p.x, p.y + 1, p.z, Math.cos(a) * s, 2 + Math.random() * 7, Math.sin(a) * s, 1 + Math.random(), .05 + Math.random() * .05, 9, ...k[i % k.length]); } }, C = [[2.4, .4, .9], [.3, 1.6, 2.4], [2.4, 1.9, .3], [.6, 2.2, .6]];
  switch (m.k) {
    case 'launch': banner(at + ' to the moon'); if (mine) { up(22); play('pad', 1); } break;
    case 'slap': banner(at + ' got slapped'); if (mine) { const a = Math.random() * 6.283; b.vx += Math.cos(a) * 17; b.vz += Math.sin(a) * 17; up(8); L.yaw += (Math.random() < .5 ? -1 : 1) * (1 + Math.random() * 2); L.shake = 1; play('squeak', 1.4, .7); play('stab', 1); } break;
    case 'spin': banner('Spin cycle'); if (mine) fun.spin = still ? .3 : 1.8; break;
    case 'quake': banner('Earthquake'); fun.quake = 4; play('frag', 1, .5); if (mine) up(5); break;
    case 'freeze': banner(at + ' frozen'); if (mine) { fun.ice = 3; b.vx = b.vy = b.vz = 0; play('clank', 1, .6); } break;
    case 'dance': banner('Dance party'); break;
    case 'rain': banner('It is raining ducks'); play('squeak', 1.5, .6); break;
    case 'swap': banner('Everybody swap'); play('pad', .8, 1.4); break;
    case 'gather': banner('Group hug'); play('groove', 1); break;
    case 'scatter': banner('Skydiving time'); play('pad', 1, .7); break;
    case 'heal': banner('Everyone healed'); if (mine) { me.hp = 100; me.shield = 3; } break;
    case 'party': banner('Party time'); for (const p of who.all()) dust(p, 40, C); play('pop', 1.4); play('groove', 1); break;
    case 'smite': banner(at + ' smitten'); for (const p of who.all(m.i)) { for (let i = 0; i < 50; i++) fx.put(p.x + (Math.random() - .5) * .8, p.y + i * .55, p.z + (Math.random() - .5) * .8, 0, 0, 0, .25 + Math.random() * .3, .5, 0, 5, 7, 14); dust(p, 24, [[5, 7, 14], [9, 9, 9]]); } play('frag', 1.4, .8); if (mine) { up(22); L.shake = 1; } break;
    case 'ban': { const e = $('#ban'); e.hidden = false; clearTimeout(banT); banT = setTimeout(() => { e.hidden = true; banner('Just kidding'); }, 3500); break; }
    case 'nuke': banner('Nuke incoming'); fun.quake = 3.5; play('frag', 1, .4); setTimeout(() => who.on() && banner('Just kidding'), 4000); break;
  }
}
