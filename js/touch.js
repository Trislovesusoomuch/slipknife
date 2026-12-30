// Thumbs: a stick that appears where you press, drag anywhere else to look, and buttons you can move, resize or hide.
import { save, store } from './profile.js';
import { mobile, tablet } from './device.js';
import { clamp } from './core.js';
import { play } from './audio.js';
const $ = s => document.querySelector(s), svg = d => `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
// where each one starts: corner, distance from it, size, picture
const B = {
  fire: ['Fire', 'rb', 104, 132, 86, 'M20 4a2 2 0 0 1 2 2v4.200A10 10 0 0 1 29.800 18H34a2 2 0 0 1 0 4h-4.200A10 10 0 0 1 22 29.800V34a2 2 0 0 1-4 0v-4.200A10 10 0 0 1 10.200 22H6a2 2 0 0 1 0-4h4.200A10 10 0 0 1 18 10.200V6a2 2 0 0 1 2-2zm0 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  ads: ['Aim', 'rb', 44, 212, 62, 'M20 5a15 15 0 1 0 0 30 15 15 0 0 0 0-30zm0 3a12 12 0 1 1 0 24 12 12 0 0 1 0-24zm-1.500 4v6.500H12v3h6.500V28h3v-6.500H28v-3h-6.500V12z'],
  jump: ['Jump', 'rb', 38, 124, 62, 'M20 6 33 20h-7v6H14v-6H7zM14 29h12v4H14z'], slide: ['Slide', 'rb', 106, 42, 62, 'M27 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM8 26l9-4 4-8 5 3-3 7 7 4 5-1v4l-7 1-9-4-10 3zM4 32h26v3H4z'],
  reload: ['Reload', 'rb', 178, 40, 50, 'M20 7a13 13 0 0 1 10.500 5.300L34 9v11H23l4.500-4.500A9 9 0 1 0 29 22h4A13 13 0 1 1 20 7z'], knife: ['Knife', 'rb', 192, 112, 56, 'M33 4c0 8-5 14-12 18l-4-4C21 11 27 5 33 4zM15 20l5 5-3 2 1 2-8 8-4-4 8-8 2 1z'],
  swap: ['Sidearm', 'rb', 238, 40, 50, 'M5 11h29v8h-3l-2 2H19l-3 10H7l3-11H5zm13 10v3h5l1-3z'], throw: ['Throw', 'rb', 160, 212, 54, 'M17 6h7l6 5-2 3-5-3v3c5 2 8 6 8 11a11 11 0 0 1-22 0c0-5 3-9 8-11z'],
  inspect: ['Inspect', 'rb', 256, 104, 46, 'M20 9c8 0 14 6 17 11-3 5-9 11-17 11S6 25 3 20c3-5 9-11 17-11zm0 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6z'],
  fire2: ['Fire, left', 'lb', 52, 226, 58, 'M20 4a2 2 0 0 1 2 2v4.200A10 10 0 0 1 29.800 18H34a2 2 0 0 1 0 4h-4.200A10 10 0 0 1 22 29.800V34a2 2 0 0 1-4 0v-4.200A10 10 0 0 1 10.200 22H6a2 2 0 0 1 0-4h4.200A10 10 0 0 1 18 10.200V6a2 2 0 0 1 2-2zm0 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  board: ['Scores', 'rt', 92, 32, 44, 'M7 22h7v12H7zM17 8h7v26h-7zM27 16h7v18h-7z'], pause: ['Pause', 'rt', 38, 32, 44, 'M12 8h6v24h-6zM22 8h6v24h-6z'],
};
// held upright there is less room, so a few start somewhere else
const TALL = { swap: [38, 288, 50], inspect: [98, 288, 46], reload: [170, 40, 50], knife: [180, 118, 52], fire2: [48, 214, 54] };
export const touch = { on: false, firing: false, looking: false, mag: 1, edit: false, look: () => { }, act: () => { }, moved: () => { }, B };
const pad = $('#pad'), stick = $('#stick'), knob = $('#stick i'), els = {}, live = new Map(), R = 54; let sel = null, inset = [0, 0, 0, 0], I = null;
const kind = () => tablet() ? 'tablet' : 'phone', lay = () => save.tc.lay[kind()];
for (const id in B) { const e = document.createElement('button'); e.type = 'button'; e.tabIndex = -1; e.dataset.b = id; e.setAttribute('aria-label', B[id][0]); e.innerHTML = svg(B[id][5]) + `<span>${B[id][0]}</span>`; pad.append(e); els[id] = e; }
const spotOf = id => { // centre and size in pixels, saved places win over the defaults
  const W = innerWidth, H = innerHeight, u = tablet() ? 1.28 : H < 340 ? .88 : W < 560 ? .94 : 1, tall = W < 560 && TALL[id], [, c] = B[id], [dx, dy, s] = tall || B[id].slice(2), q = lay()[id], z = s * u * (q?.[2] || 1), left = (c[0] === 'l') !== !!save.tc.left; let x = left ? dx * u + inset[3] : W - dx * u - inset[1], y = c[1] === 't' ? dy * u + inset[0] : H - dy * u - inset[2]; if (c[1] === 't') x = W - dx * u - inset[1];
  if (q && q[0] >= 0) { x = q[0] * W; y = q[1] * H; } return [clamp(x, z / 2 + 2, W - z / 2 - 2), clamp(y, z / 2 + 2, H - z / 2 - 2), z, !!q?.[3]];
};
export function place() { const c = getComputedStyle($('#safe')); inset = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(v => parseFloat(v) || 0); pad.style.setProperty('--op', save.tc.op); for (const id in B) { const [x, y, s, hid] = spotOf(id), e = els[id]; e.style.cssText = `width:${s}px;height:${s}px;transform:translate(${x - s / 2}px,${y - s / 2}px)`; e.classList.toggle('hid', hid); e.classList.toggle('sel', touch.edit && sel === id); } const u = tablet() ? 1.28 : 1, x = (save.tc.left ? innerWidth - 118 * u - inset[1] : 118 * u + inset[3]), y = innerHeight - 104 * u - inset[2]; rest = [x, y]; if (![...live.values()].some(t => t.k === 'stick')) sit(x, y, 0, 0); }
let rest = [0, 0]; const sit = (x, y, a, b) => { stick.style.transform = `translate(${x}px,${y}px)`; knob.style.transform = `translate(${a}px,${b}px)`; };
export function setTouch(on) { if (touch.on === on) return; touch.on = on; document.documentElement.classList.toggle('touch', on); clear(); if (on) place(); touch.moved(); }
export function clear() { live.clear(); touch.firing = touch.looking = false; touch.mag = 1; for (const id in els) els[id].classList.remove('down'); stick.classList.remove('down'); sit(rest[0], rest[1], 0, 0); }
export const label = (id, t, d) => { const e = els[id]; if (e._l === t) return; e._l = t; e.lastChild.textContent = t; if (d) e.firstChild.firstChild.setAttribute('d', d); }; export const flag = (id, c, v) => { const e = els[id]; if (e['_' + c] !== v) { e['_' + c] = v; e.classList.toggle(c, v); } };

/* ---------- playing ---------- */
const LOOK = new Set(['fire', 'ads', 'jump', 'slide', 'knife', 'throw', 'reload', 'swap', 'inspect']); // your thumb can press these and keep turning
function push(t, x, y) { // the stick follows a thumb that wanders, so you never run out of it
  let dx = x - t.x, dy = y - t.y, d = Math.hypot(dx, dy); if (d > R * 1.25) { const k = (d - R * 1.25) / d; t.x += dx * k; t.y += dy * k; dx = x - t.x; dy = y - t.y; d = R * 1.25; } const c = Math.min(1, d / R), k = d > 0 ? c * R / d : 0; sit(t.x, t.y, dx * k, dy * k);
  if (c < .16) { I.f = I.b = I.l = I.r = 0; touch.mag = 1; return; } const a = dx / d, b = dy / d; I.r = Math.max(0, a); I.l = Math.max(0, -a); I.b = Math.max(0, b); I.f = Math.max(0, -b); touch.mag = c > .62 ? 1 : c / .62;
}
function start(e) {
  if (!touch.on || touch.edit) return; e.preventDefault();
  for (const q of e.changedTouches) {
    const id = q.target.closest?.('[data-b]')?.dataset.b, x = q.clientX, y = q.clientY; if (id) { els[id].classList.add('down'); live.set(q.identifier, { k: 'btn', id, lx: x, ly: y }); if (id === 'fire' || id === 'fire2') touch.firing = true; touch.act(id, true); continue; }
    const side = save.tc.left ? x > innerWidth * .58 : x < innerWidth * .42; if (side && y > innerHeight * .2 && ![...live.values()].some(t => t.k === 'stick')) { const t = { k: 'stick', x, y }; live.set(q.identifier, t); stick.classList.add('down'); push(t, x, y); } else { live.set(q.identifier, { k: 'look', lx: x, ly: y }); touch.looking = true; }
  }
}
function move(e) { if (!touch.on || touch.edit) return; e.preventDefault(); for (const q of e.changedTouches) { const t = live.get(q.identifier); if (!t) continue; const x = q.clientX, y = q.clientY; if (t.k === 'stick') push(t, x, y); else if (t.k === 'look' || LOOK.has(t.id)) { touch.look(x - t.lx, y - t.ly); t.lx = x; t.ly = y; touch.looking = true; } } }
function end(e) {
  if (!touch.on || touch.edit) return; if (e.cancelable) e.preventDefault(); for (const q of e.changedTouches) { const t = live.get(q.identifier); if (!t) continue; live.delete(q.identifier); if (t.k === 'stick') { I.f = I.b = I.l = I.r = 0; touch.mag = 1; stick.classList.remove('down'); sit(rest[0], rest[1], 0, 0); } if (t.k === 'btn') { els[t.id].classList.remove('down'); touch.act(t.id, false); } }
  const l = [...live.values()]; touch.firing = l.some(t => t.id === 'fire' || t.id === 'fire2'); touch.looking = l.some(t => t.k === 'look' || LOOK.has(t.id));
}
const O = { passive: false }; pad.addEventListener('touchstart', start, O); pad.addEventListener('touchmove', move, O); pad.addEventListener('touchend', end, O); pad.addEventListener('touchcancel', end, O);

/* ---------- moving the buttons ---------- */
const bar = $('#lay'); let drag = null, back = null;
const put = (id, f) => { const s = spotOf(id), q = lay()[id] || [-1, -1, 1, 0]; lay()[id] = f(q.slice(), s); place(); tools(); };
function tools() { const q = sel && spotOf(sel); $('#lay b').textContent = sel ? B[sel][0] : 'Drag a button to move it'; for (const k of ['less', 'more', 'hide']) $('#lay-' + k).disabled = !sel; $('#lay-hide').textContent = q?.[3] ? 'Show' : 'Hide'; if (sel === 'pause') $('#lay-hide').disabled = true; }
export function editLayout(done) { clear(); touch.edit = true; back = done; sel = null; document.documentElement.classList.add('laying'); place(); tools(); }
pad.addEventListener('pointerdown', e => { if (!touch.edit) return; const id = e.target.closest?.('[data-b]')?.dataset.b; if (!id) { sel = null; place(); return tools(); } e.preventDefault(); sel = id; const [x, y] = spotOf(id); drag = { id, dx: x - e.clientX, dy: y - e.clientY, p: e.pointerId, m: false }; pad.setPointerCapture(e.pointerId); place(); tools(); });
pad.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.p) return; drag.m = true; put(drag.id, q => { q[0] = clamp((e.clientX + drag.dx) / innerWidth, 0, 1); q[1] = clamp((e.clientY + drag.dy) / innerHeight, 0, 1); return q; }); });
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { drag = null; });
bar.onclick = e => { const id = e.target.id; if (id === 'lay-less' || id === 'lay-more') put(sel, q => { q[2] = clamp(q[2] * (id === 'lay-more' ? 1.12 : 1 / 1.12), .6, 2); return q; }); else if (id === 'lay-hide') put(sel, q => { q[3] = q[3] ? 0 : 1; return q; }); else if (id === 'lay-reset') { save.tc.lay[kind()] = {}; sel = null; place(); tools(); } else if (id === 'lay-done') { touch.edit = false; document.documentElement.classList.remove('laying'); sel = null; drag = null; place(); store(); back?.(); } else return; play('ui'); };

/* ---------- which hands are on it right now ---------- */
export function begin(input) { // someone with an iPad and a mouse, or a laptop with a touch screen, can switch at any time
  I = input; addEventListener('pointerdown', e => { if (touch.edit) return; if (e.pointerType === 'touch') setTouch(true); else if (e.pointerType === 'mouse') setTouch(false); }, true); addEventListener('resize', () => touch.on && place()); addEventListener('orientationchange', () => setTimeout(() => touch.on && place(), 250)); if (mobile) setTouch(true);
}
