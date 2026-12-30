// Sound. Everything is built from filtered noise, struck-metal resonances and plucked strings, in several takes each, then
// played through one shared reverb of the plaza. No bare tones, which is what makes synthetic audio sound synthetic.
import { clamp, breathe } from './core.js';
const SR = 44100, TAU = Math.PI * 2, R = Math.random, rr = (a, b) => a + R() * (b - a), S = {}, SEND = {};
let ctx, master, wet, amb; export const ear = { x: 0, y: 0, z: 0, yaw: 0 };

/* ---------- building blocks: each returns or edits a Float32Array ---------- */
const buf = d => new Float32Array(Math.ceil(d * SR)), nz = d => { const a = buf(d); for (let i = 0; i < a.length; i++) a[i] = R() * 2 - 1; return a; };
function flt(a, type, f0, q = .7, f1 = f0, sweep = a.length / SR) { // swept biquad
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0; const k = Math.log(f1 / f0);
  for (let i = 0; i < a.length; i++) {
    if ((i & 31) === 0) { const f = Math.min(SR * .45, f0 * Math.exp(k * Math.min(1, i / SR / sweep))), w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / 2 / q, n = 1 + al; if (type === 'lp') { b0 = b2 = (1 - c) / 2 / n; b1 = (1 - c) / n; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2 / n; b1 = -(1 + c) / n; } else { b0 = al / n; b2 = -b0; b1 = 0; } a1 = -2 * c / n; a2 = (1 - al) / n; }
    const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y;
  } return a;
}
const env = (a, dec, att = 0) => { for (let i = 0; i < a.length; i++) { const t = i / SR; a[i] *= Math.exp(-Math.max(0, t - att) / dec) * (att ? Math.min(1, t / att) : 1); } return a; };
const hump = (a, p = 1.6, at = .45) => { const n = a.length; for (let i = 0; i < n; i++) { const u = i / n, w = u < at ? u / at : (1 - u) / (1 - at); a[i] *= Math.pow(Math.sin(w * Math.PI / 2), p); } return a; };
// grit: uneven amplitude, the way sand or fabric catches
const grit = (a, rate, depth = .8) => { let v = 1, g = 1, n = 0; for (let i = 0; i < a.length; i++) { if (n-- <= 0) { n = SR / rate * rr(.3, 1.7); g = 1 - depth * R(); } v += (g - v) * .02; a[i] *= v; } return a; };
const modes = (d, L) => { const a = buf(d); for (const [f, g, dec] of L) { const p = R() * TAU, w = TAU * f * rr(.985, 1.015) / SR, e = Math.exp(-1 / (dec * SR)); let q = g; for (let i = 0; i < a.length && q > 1e-4; i++) { a[i] += Math.sin(p + w * i) * q; q *= e; } } for (let i = 0; i < 24 && i < a.length; i++) a[i] *= i / 24; return a; };
const thump = (d, f0, f1, dec, sw = .03) => { const a = buf(d); let p = 0; for (let i = 0; i < a.length; i++) { const t = i / SR; p += TAU * (f1 + (f0 - f1) * Math.exp(-t / sw)) / SR; a[i] = Math.sin(p) * Math.exp(-t / dec) * Math.min(1, t * 900); } return a; };
const pluck = (d, f, bright = .5, damp = .996) => { const a = buf(d), n = SR / f, N = Math.ceil(n), l = new Float32Array(N); let y = 0; for (let i = 0; i < N; i++) { y += (R() * 2 - 1 - y) * bright; l[i] = y; } for (let i = 0; i < N; i++) a[i] = l[i]; for (let i = N; i < a.length; i++) { const k = i - n, j = Math.floor(k), u = k - j; a[i] = damp * (.5 * (a[Math.max(0, j)] * (1 - u) + a[Math.max(0, j + 1)] * u) + .5 * (a[Math.max(0, j - 1)] * (1 - u) + a[Math.max(0, j)] * u)); } return a; };
const add = (o, a, g = 1, at = 0) => { const s = at * SR | 0; for (let i = 0; i < a.length && i + s < o.length; i++) o[i + s] += a[i] * g; return o; }, sat = (a, k) => { for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * k); return a; };
const click = (hp = 2500, dec = .0016, d = .02) => env(flt(nz(d), 'hp', hp), dec);
const clack = (b, d = .09, dk = .011) => { const o = modes(d, [[b, .8, dk * 1.5], [b * 1.58, .7, dk], [b * 2.41, .6, dk * .8], [b * 3.27, .5, dk * .6], [b * 4.6, .35, dk * .5], [b * 6.1, .2, dk * .4]]); return add(o, click(1800, .003), .9); };
const steel = (d, b, dec, n = 9) => modes(d, Array.from({ length: n }, (_, i) => { const f = b * (1 + i * .47 + i * i * .061 + rr(-.03, .03)); return f > 15000 ? [9000, 0, .01] : [f, 1 / (1 + i * .55), dec * rr(.7, 1.1) / (1 + i * .22)]; }));
function put(name, L, R2, gain, send = 0) { // normalise, trim the end, keep as a stereo or mono take
  let pk = 1e-6; for (const a of [L, R2]) if (a) for (let i = 0; i < a.length; i++) pk = Math.max(pk, Math.abs(a[i])); const b = new AudioBuffer({ length: L.length, sampleRate: SR, numberOfChannels: R2 ? 2 : 1 }); [L, R2].forEach((a, c) => { if (!a) return; const d = b.getChannelData(c), n = a.length; for (let i = 0; i < n; i++) d[i] = a[i] / pk * gain * Math.min(1, (n - i) / 400); }); (S[name] ||= []).push(b); SEND[name] = send;
}
const takes = (n, f) => { for (let i = 0; i < n; i++) f(i); };

/* ---------- recipes ---------- */
// crack, blast, body and thump up front; the action cycling just behind; then the plaza answering
function shot(name, o, gain) {
  takes(3, () => {
    const D = o.d, L = buf(D), v = rr(.94, 1.06), nw = buf(.002); for (let i = 0; i < nw.length; i++) nw[i] = 1 - 2 * i / nw.length;
    add(L, nw, 1.1 * o.crack); add(L, env(flt(nz(.05), 'hp', 1500 * v), .0045), 1.1 * o.crack); add(L, env(flt(nz(o.b * 6), 'lp', 6200 * v, .6, 480, o.b * 3), o.b), 1.5 * o.blast); add(L, env(flt(nz(o.b * 6), 'bp', 1150 * v * o.hz, .8, 300 * o.hz, .08), o.b * .8), 2.1 * o.body); add(L, thump(.3, 170 * o.hz * v, 46, .055 * o.low, .02), 1.25 * o.low); add(L, env(flt(nz(.3), 'lp', 190, 1.1, 70), .06 * o.low), 2.6 * o.low); sat(L, o.drive || 2.1);
    for (const [at, b, g] of o.mech) { add(L, clack(b * v, .08, .008), g, at + rr(-.003, .003)); add(L, env(flt(nz(.05), 'bp', 3400, 1.2), .009), g * .7, at); }
    const r = Float32Array.from(L); for (const c of [L, r]) { const t = nz(D - .02); flt(t, 'lp', 1700 * v, .6, 260, D * .6); env(t, o.tail, .02); add(c, t, .34 * o.air, .015); for (const e of [.067, .113, .171]) add(c, env(flt(nz(.16), 'lp', 1500, .6, 400), .03), .16 * o.air * rr(.6, 1.2), e * rr(.9, 1.1)); } put(name, L, r, gain, o.send ?? .3);
  });
}
const RECIPES = [
  () => shot('ar', { d: .6, crack: 1, blast: .8, body: 1, low: 1, b: .034, hz: 1, tail: .1, air: .8, mech: [[.052, 980, .16], [.088, 1500, .12]] }, .62),
  () => shot('smg', { d: .42, crack: .8, blast: .7, body: .9, low: .7, b: .022, hz: 1.35, tail: .06, air: .6, mech: [[.038, 1350, .2], [.062, 2100, .14]] }, .5),
  () => shot('pistol', { d: .5, crack: 1.1, blast: .7, body: 1, low: .85, b: .026, hz: 1.2, tail: .08, air: .7, mech: [[.05, 1700, .18], [.082, 1250, .17]] }, .6),
  () => shot('shotgun', { d: .95, crack: .8, blast: 1.25, body: .9, low: 1.5, b: .06, hz: .72, tail: .19, air: 1, mech: [[.2, 620, .08]], drive: 2.6 }, .85),
  () => shot('sniper', { d: 1.7, crack: 1.4, blast: 1.1, body: 1, low: 1.6, b: .055, hz: .8, tail: .36, air: 1.25, mech: [[.12, 760, .07]], drive: 2.7, send: .5 }, .92),
  () => takes(3, () => { const L = buf(.34), v = rr(.94, 1.06); add(L, env(flt(nz(.1), 'bp', 1050 * v, .9, 420), .016), 2.4); add(L, env(flt(nz(.2), 'lp', 2600, .6, 700), .035), .5); add(L, thump(.12, 150, 62, .03), .7); sat(L, 1.5); add(L, clack(1250 * v, .08, .009), .35, .03); add(L, clack(1950 * v, .08, .008), .26, .058); put('supp', L, null, .46, .08); }),
  () => { // frag, nuke
    takes(2, () => { const L = buf(1.7); add(L, env(flt(nz(.6), 'lp', 5200, .6, 260, .3), .08), 2); add(L, thump(.7, 130, 30, .16, .05), 1.7); add(L, env(flt(nz(1), 'lp', 220, 1, 50), .2), 3); sat(L, 2.8); const r = Float32Array.from(L); for (const c of [L, r]) { add(c, env(grit(flt(nz(1.5), 'bp', 2600, .6, 900), 90, 1), .3, .06), .5, .08); add(c, env(flt(nz(1.6), 'lp', 900, .6, 160), .4, .03), .7, .03); } put('frag', L, r, 1, .5); });
    const L = buf(5.8), b = env(flt(nz(5.8), 'lp', 420, .7, 45, 4), 1.5), t = env(flt(nz(5.8), 'lp', 4800, .6, 200, 1.4), .3); add(L, t, 2.2); add(L, b, 6); add(L, thump(5, 86, 21, 1.5, .5), 2); sat(L, 2.4); const r = Float32Array.from(L); for (const c of [L, r]) { add(c, env(grit(flt(nz(5.6), 'bp', 700, .5, 180), 24, .9), 1.5, .5), .9, .1); } put('boom', L, r, 1, .4);
  },
  () => shot('burst', { d: .4, crack: 1.1, blast: .7, body: 1, low: .75, b: .02, hz: 1.2, tail: .07, air: .6, mech: [[.034, 1800, .16]] }, .55),
  () => shot('lmg', { d: .55, crack: .85, blast: 1, body: 1, low: 1.3, b: .036, hz: .82, tail: .09, air: .7, mech: [[.045, 700, .24], [.074, 1150, .2]], drive: 2.5 }, .64),
  () => shot('lever', { d: 1.2, crack: 1.2, blast: 1.1, body: 1, low: 1.2, b: .045, hz: .9, tail: .22, air: 1.1, mech: [[.17, 900, .2], [.2, 1500, .18], [.34, 760, .26], [.37, 1250, .22]], drive: 2.5, send: .45 }, .82),
  () => shot('rev', { d: 1, crack: 1.25, blast: 1.05, body: 1.1, low: 1.25, b: .038, hz: .95, tail: .18, air: 1, mech: [[.11, 2300, .1]], drive: 2.6, send: .4 }, .8),
  () => { // crossbow: string, limbs, and nothing else
    takes(3, () => { const v = rr(.95, 1.06), L = buf(.5); add(L, pluck(.45, 92 * v, .8, .985), 1.6); add(L, pluck(.3, 138 * v, .7, .97), .7); add(L, clack(420 * v, .12, .016), 1.1); add(L, hump(flt(nz(.16), 'bp', 900, .8, 3200), 1.8, .2), .9); add(L, click(2200, .002), .8); sat(L, 1.4); put('bow', L, null, .6, .12); });
    takes(2, () => { const L = buf(.4); for (let i = 0; i < 7; i++) add(L, clack(rr(1500, 1900), .05, .004), .5 + i * .06, i * .043); add(L, clack(700, .1, .012), 1, .32); put('ratchet', L, null, .36, .03); });
    // sunbeam: overlapping slices of hot air, so it sounds continuous
    takes(5, () => { const v = rr(.94, 1.06), n = nz(.26), L = buf(.26); add(L, hump(flt(Float32Array.from(n), 'bp', 2900 * v, 3.5, 3300 * v), 1.2, .4), 1.6); add(L, hump(flt(Float32Array.from(n), 'bp', 820 * v, 5), 1.2, .4), 2.4); add(L, hump(grit(flt(nz(.26), 'hp', 5200), 240, 1), 1.2, .4), .35); add(L, hump(flt(nz(.26), 'lp', 210, 1.4), 1.2, .4), 2.2); put('beam', L, null, .42, .16); });
    takes(2, () => { const L = buf(1.1); add(L, env(flt(nz(1), 'bp', 4200, .7, 900, .7), .32, .02), 1.6); add(L, env(grit(flt(nz(1), 'hp', 3600), 90, .9), .25, .03), .6); add(L, clack(620, .12, .014), .6); put('vent', L, null, .4, .15); }); takes(2, () => { const L = hump(flt(nz(.6), 'bp', 380, 6, 1500, .5), 1.4, .8); add(L, clack(1300, .08, .009), .3, .5); put('hum', L, null, .34, .1); });
  },
  () => { // the silly drawer
    const rub = (d, F) => { const a = buf(d); let p = 0; for (let i = 0; i < a.length; i++) { const u = i / a.length, k = Math.min(F.length - 1.001, u * (F.length - 1)), j = k | 0, f = (F[j] + (F[j + 1] - F[j]) * (k - j)) * (1 + .03 * Math.sin(i / SR * 300)); p += f / SR; p -= Math.floor(p); a[i] = (p < .32 ? 1 : -.45) + (R() - .5) * .35; } return hump(flt(flt(a, 'bp', 1900, 1.1), 'hp', 500), .9, .3); };
    takes(4, () => { const v = rr(.88, 1.18), L = buf(.26); add(L, rub(.1, [620 * v, 1150 * v, 1000 * v]), 1); add(L, rub(.12, [1100 * v, 820 * v, 560 * v]), .8, .11); add(L, env(flt(nz(.12), 'bp', 2600, .8), .03), .4); put('squeak', L, null, .4, .06); });
    takes(3, () => { const v = rr(.92, 1.1), L = buf(.5); add(L, thump(.2, 210, 70, .05), 1.5); add(L, env(flt(nz(.2), 'bp', 700, .8, 260), .03), 1.6); add(L, rub(.17, [340 * v, 520 * v, 460 * v, 300 * v]), 1.1, .02); put('duck', L, null, .6, .15); });
    takes(3, () => { const L = buf(.7); add(L, thump(.25, 260, 60, .06), 1.6); add(L, env(flt(nz(.4), 'lp', 3000, .6, 400), .07), 1.4); add(L, rub(.3, [1500, 900, 1300, 500, 380]), .8, .05); add(L, env(grit(flt(nz(.5), 'bp', 2500, .6), 60, 1), .16, .04), .5, .05); put('pop', L, null, .85, .3); });
    takes(5, () => { const v = rr(.88, 1.12), L = buf(.24); add(L, env(grit(flt(nz(.1), 'bp', 2700 * v, .8, 1500), 420, 1), .022), 2); add(L, env(flt(nz(.08), 'lp', 900 * v, .8, 300), .014), 2); add(L, thump(.1, 190 * v, 80, .025), .8); for (let i = 0; i < 4; i++) add(L, click(rr(1500, 3500), .0012), .7, rr(.02, .1)); sat(L, 1.6); put('bread', L, null, .48, .1); });
    takes(3, () => { const L = buf(.4); for (let i = 0; i < 22; i++) add(L, env(flt(nz(.03), 'bp', rr(1300, 4200), 1.4), .004), rr(.3, 1.2), rr(0, .26) * R() ** .5); add(L, env(flt(nz(.1), 'lp', 700), .02), .9); put('crunch', L, null, .42, .04); });
    takes(3, () => { const v = rr(.93, 1.07), L = buf(.8); add(L, env(flt(nz(.12), 'bp', 1300 * v, .7, 600), .014), 3); add(L, thump(.25, 170, 48, .05), 1.6); add(L, env(flt(nz(.4), 'lp', 2400, .6, 300), .06), 1.3); sat(L, 2); for (let i = 0; i < 9; i++) { const f = rr(500, 1500); add(L, env(modes(.06, [[f, 1, .012]]), .014), .35, .06 + R() * .35); } add(L, env(grit(flt(nz(.6), 'bp', 1900, .5, 900), 70, 1), .14, .03), .6, .04); put('fish', L, null, .78, .25); });
    takes(4, () => { const v = rr(.9, 1.12), L = buf(.22); add(L, env(flt(nz(.08), 'bp', 1500 * v, .8, 700), .01), 3); add(L, env(flt(nz(.1), 'lp', 500, 1, 200), .022), 2); add(L, env(grit(flt(nz(.16), 'bp', 2600, .7), 200, 1), .03), .5, .01); put('slap', L, null, .55, .08); });
    const kick = (o, t) => add(o, thump(.25, 150, 48, .07), 1.5, t), hat = (o, t, d = .02) => add(o, env(flt(nz(.12), 'hp', 7000), d), .35, t), clap = (o, t) => { for (const k of [0, .011, .023]) add(o, env(flt(nz(.1), 'bp', 1500, .9), k > .02 ? .05 : .008), .9, t + k); }, chord = (o, F, t, d) => F.forEach(f => add(o, pluck(d, f, .75, .985), .4, t));
    [[196, 246.9, 293.7, 370], [220, 261.6, 329.6, 392], [164.8, 207.7, 246.9, 311.1]].forEach(F => { const L = buf(.42); chord(L, F, 0, .3); add(L, thump(.2, 170, 52, .05), 1.2); add(L, env(flt(nz(.1), 'bp', 1700, .9), .02), 1); hat(L, 0, .012); sat(L, 1.3); put('disco', L, null, .55, .15); });
    const L = buf(2.1), b = .24; for (let i = 0; i < 8; i++) { if (!(i & 1)) kick(L, i * b); else hat(L, i * b, .05); hat(L, i * b + b / 2); if (i % 4 === 2) clap(L, i * b); add(L, pluck(.22, [98, 98, 196, 98, 110, 110, 220, 130.8][i], .6, .99), .9, i * b); } chord(L, [392, 493.9, 587.3], b * .5, .2); chord(L, [392, 493.9, 587.3], b * 3.5, .2); chord(L, [440, 523.3, 659.3], b * 5.5, .3); sat(L, 1.2); put('groove', L, null, .5, .15);
  },
  () => { // hit feedback: dry, short and close, nothing musical
    takes(4, () => { const v = rr(.95, 1.05), L = modes(.09, [[1180 * v, 1, .009], [1790 * v, .75, .007], [2630 * v, .5, .005], [610 * v, .7, .012]]); add(L, click(3200, .0011), 1.3); add(L, env(flt(nz(.05), 'bp', 1500, 1.1), .006), 1); sat(L, 1.6); put('hit', L, null, .55); });
    takes(3, () => { const v = rr(.97, 1.03), L = modes(.34, [[1180 * v, .9, .01], [640, .8, .014], [2870 * v, .55, .05], [2905 * v, .5, .055], [4390 * v, .42, .04], [6120 * v, .3, .03], [8230 * v, .2, .022]]); add(L, click(3000, .0014), 1.5); add(L, env(grit(flt(nz(.08), 'bp', 2400, .9), 500, .9), .014), 1.3); sat(L, 1.4); put('head', L, null, .66, .05); });
    takes(3, () => { const L = buf(.55); add(L, thump(.2, 165, 58, .045, .018), 1.5); add(L, modes(.1, [[880, .9, .012], [1390, .7, .009], [470, .8, .018]]), .9); add(L, click(2400, .002), 1.3); add(L, env(grit(flt(nz(.16), 'bp', 1500, .7, 700), 320, 1), .03), 2); sat(L, 1.9); add(L, modes(.12, [[1320, .7, .012], [2050, .6, .01], [3300, .35, .008]]), .75, .062); add(L, click(3400, .0014), .7, .062); add(L, env(steel(.42, 2650, .1), .11), .17, .062); put('kill', L, null, .85, .1); });
  },
  () => { // bodies
    takes(3, () => { const L = buf(.22); add(L, env(flt(nz(.15), 'lp', 620, .8, 220), .03), 2.6); add(L, thump(.15, 120, 60, .035), .9); add(L, env(grit(flt(nz(.12), 'bp', 1700, .8), 260), .018), .6); sat(L, 1.5); put('hurt', L, null, .7); }); takes(2, () => { const L = buf(.8); for (const [t, g] of [[.02, .7], [.26, 1], [.37, .5]]) { add(L, env(flt(nz(.2), 'lp', 420, .8, 150), .04), 2.6 * g, t); add(L, env(grit(flt(nz(.2), 'bp', 1900, .7), 200, 1), .04), .5 * g, t); } put('die', L, null, .6, .15); });
    takes(5, () => { const v = rr(.85, 1.15), L = buf(.17); add(L, env(flt(nz(.06), 'lp', 460 * v, .9, 210), .013), 2.6); add(L, env(grit(flt(nz(.06), 'bp', 2100 * v, .7), 700, 1), .011), .55); add(L, env(flt(nz(.05), 'lp', 700 * v, .8), .009), 1.1, .052); add(L, env(grit(flt(nz(.08), 'hp', 2600), 500, 1), .016), .22, .05); put('step', L, null, .34, .12); });
    takes(3, () => { const L = buf(.3); add(L, env(flt(nz(.2), 'lp', 330, .9, 120), .035), 3); add(L, env(grit(flt(nz(.25), 'bp', 1800, .6), 260, 1), .045), .7, .008); add(L, env(flt(nz(.05), 'lp', 520), .012), 1.2, .05); put('land', L, null, .55, .12); }); takes(3, () => { const L = buf(.2); add(L, hump(grit(flt(nz(.17), 'bp', 900, .6, 1500), 90), 1.5, .3), 1); add(L, env(flt(nz(.05), 'lp', 480), .013), 1.6); put('jump', L, null, .26, .06); });
    takes(3, () => { const L = buf(.8); add(L, env(grit(flt(nz(.78), 'bp', 2100, .55, 900), 420, .95), .2, .03), 1.3); add(L, env(grit(flt(nz(.78), 'lp', 520, .8, 260), 120, .7), .17, .02), 1.5); put('slide', L, null, .5, .1); }); takes(2, () => { const L = buf(.55); add(L, env(flt(nz(.5), 'bp', 700, .6, 2600, .18), .11, .012), 1.6); add(L, thump(.3, 70, 135, .07, .06), 1.1); add(L, clack(560, .1, .014), .4); put('pad', L, null, .55, .2); });
    takes(4, () => { const L = buf(.2); add(L, hump(grit(flt(nz(.19), 'bp', rr(900, 1400), .55, 2000), 110, .9), 1.4, .35), 1); add(L, env(flt(nz(.05), 'lp', 380), .015), .8, .03); put('cloth', L, null, .2); });
  },
  () => { // blades
    takes(3, () => { const L = buf(.6), v = rr(.96, 1.05); add(L, hump(grit(flt(nz(.24), 'bp', 2700 * v, 1.6, 6800 * v), 900, .8), 1.2, .75), 1); add(L, env(steel(.42, 2950 * v, .13), .12), .2, .19); add(L, click(3500, .0018), .5, .2); put('draw', L, null, .46, .1); });
    takes(5, () => { const v = rr(.88, 1.12), L = hump(flt(nz(.2), 'bp', 420 * v, .85, 1500 * v, .1), 1.8, .42); add(L, hump(flt(nz(.16), 'hp', 3800), 2.4, .4), .1, .02); put('whirl', L, null, .3); }); takes(3, () => { const v = rr(.92, 1.08), L = hump(flt(nz(.27), 'bp', 480 * v, .75, 2600 * v, .13), 2, .4); add(L, hump(flt(nz(.2), 'hp', 4200), 2.6, .4), .16, .03); put('swing', L, null, .55, .06); });
    takes(5, () => { const v = rr(.88, 1.14), L = buf(.14); add(L, hump(flt(nz(.12), 'bp', 700 * v, .8, 2300 * v), 1.7, .35), 1.2); add(L, env(flt(nz(.03), 'bp', 1900 * v, 1), .005), .8, .014); add(L, steel(.09, 3700 * v, .014, 6), .1, .014); put('flick', L, null, .3); });
    takes(4, () => { const v = rr(.92, 1.08), L = buf(.17); add(L, env(flt(nz(.08), 'lp', 1000 * v, .8, 420), .014), 2.4); add(L, env(flt(nz(.05), 'bp', 2500 * v, .9), .0055), 1.1); add(L, steel(.14, 3300 * v, .022, 7), .17); put('catch', L, null, .5, .04); });
    takes(5, () => { const v = rr(.9, 1.12), L = steel(.07, 3300 * v, .007, 8); add(L, click(3600, .0012), 1.6); add(L, clack(1500 * v, .05, .004), .5); put('click', L, null, .3); }); takes(3, () => { const v = rr(.96, 1.05), L = buf(.24); add(L, clack(1250 * v, .08, .008), .9); add(L, clack(1950 * v, .1, .009), 1.1, .013); add(L, steel(.2, 3500 * v, .038), .3, .013); put('snap', L, null, .52, .05); });
    takes(3, () => { const L = buf(.34); add(L, env(flt(nz(.2), 'lp', 780, .8, 240), .038), 2.6); add(L, env(grit(flt(nz(.2), 'bp', 2300, .8, 1100), 240, 1), .034), 1.2, .006); add(L, thump(.15, 135, 60, .032), .9); add(L, env(steel(.25, 3600, .05), .05), .14); sat(L, 1.4); put('stab', L, null, .8, .08); });
    takes(3, () => { const v = rr(.9, 1.1), L = steel(.42, 1750 * v, .07, 12); add(L, click(2500, .0025), 1.8); add(L, env(grit(flt(nz(.12), 'hp', 3000), 500, 1), .025), .6); put('clank', L, null, .46, .25); });
  },
  () => { // handling
    takes(2, () => { const L = buf(.22); add(L, clack(1700, .06, .006), .7); add(L, hump(grit(flt(nz(.11), 'bp', 2300, 1, 1500), 500), 1.2, .5), .55, .02); add(L, clack(760, .08, .009), .7, .1); put('magout', L, null, .4, .03); }); takes(2, () => { const L = buf(.28); add(L, hump(grit(flt(nz(.08), 'bp', 1700, 1, 2600), 500), 1.2, .6), .5); add(L, clack(540, .12, .014), 1.3, .075); add(L, env(flt(nz(.05), 'lp', 600), .012), 1.2, .075); add(L, clack(1900, .07, .006), .6, .125); put('magin', L, null, .55, .04); });
    takes(4, () => { const v = rr(.93, 1.08), L = buf(.24); add(L, hump(grit(flt(nz(.06), 'bp', 2600, 1), 700), 1.2, .5), .4); add(L, clack(960 * v, .09, .01), .9, .035); add(L, clack(1420 * v, .1, .012), 1.2, .112); add(L, env(flt(nz(.05), 'lp', 700), .01), .9, .112); put('rack', L, null, .42, .05); });
    takes(2, () => { const L = clack(2300, .06, .004); put('dry', L, null, .26); }); takes(4, () => { const L = buf(.5); add(L, env(flt(nz(.4), 'bp', rr(3300, 5200), 16, rr(900, 1700), .3), .09), 3); add(L, env(grit(flt(nz(.12), 'bp', 2600, .6), 600, 1), .022), 1); put('ric', L, null, .34, .3); });
    takes(4, () => { const L = buf(.7); let t = rr(.3, .36), g = 1; for (let i = 0; i < 4; i++) { add(L, steel(.09, rr(3900, 4900), .016, 6), g, t); t += rr(.05, .1) * (1 - i * .15); g *= .55; } put('shell', L, null, .16, .1); });
    takes(3, () => { const L = clack(rr(560, 700), .13, .016); add(L, env(flt(nz(.05), 'lp', 900), .01), 1); put('bounce', L, null, .5, .15); }); takes(2, () => { const L = buf(.3); add(L, clack(2500, .07, .006), .7); add(L, hump(flt(nz(.22), 'bp', 500, .8, 1700), 1.8, .4), 1, .06); put('throw', L, null, .5, .04); });
  },
  () => { // moments: a struck drum, steel, and a bouzouki
    const strum = (o, F, at, gap, g, d) => F.forEach((f, i) => { for (const k of [1, 1.0035]) add(o, pluck(d, f * k, .55, .9965), g, at + i * gap + (k > 1 ? .006 : 0)); }), drum = (o, g) => { add(o, modes(.9, [[78, 1, .2], [124, .7, .15], [171, .5, .11], [236, .35, .08], [331, .2, .05]]), g); add(o, env(flt(nz(.2), 'lp', 1100, .7, 300), .02), g * 1.4); };
    { const L = buf(1.5); drum(L, 1.1); drum(L.subarray(SR * .15 | 0), .7); add(L, env(steel(1, 2350, .22), .25), .13, .15); strum(L, [146.8, 220, 293.7], .15, .012, .4, 1.3); put('medal', L, null, .75, .35); } { const L = buf(1.7); strum(L, [293.7, 440, 587.3, 740], 0, .062, .5, 1.6); add(L, env(flt(nz(.05), 'lp', 900), .012), .6); put('level', L, null, .55, .3); } { const L = buf(1.4); strum(L, [220, 329.6, 440], 0, .045, .5, 1.3); put('ding', L, null, .42, .25); }
    takes(3, () => { const v = rr(.96, 1.04), L = modes(.05, [[760 * v, 1, .006], [1240 * v, .6, .004], [2150 * v, .3, .003]]); add(L, click(3000, .0008), .5); put('ui', L, null, .24); }); takes(2, () => { const L = modes(.18, [[410, 1, .03], [655, .6, .02], [1180, .35, .012]]); add(L, click(2000, .0015), .6); put('tock', L, null, .5, .2); });
    { const d = 5, L = buf(d); for (const [k, g] of [[1, 1], [1.337, .7]]) { let p = 0; for (let i = 0; i < L.length; i++) { const t = i / SR, f = (175 + 285 * Math.min(1, t / 1.7) ** .7 - 70 * Math.max(0, t - 3.6)) * k; p += f / SR; p -= Math.floor(p); L[i] += (2 * p - 1 + .25 * (R() - .5)) * g * Math.min(1, t * 2) * Math.min(1, (d - t) * 2); } } flt(L, 'lp', 1500, .8); flt(L, 'hp', 240, .8); sat(L, 1.4); put('siren', L, null, .42, .5); }
  },
  () => { // the island itself: wind, surf, and a few cicadas in the trees
    const d = 14, x = 1.5, mk = ph => { const n = nz(d + x), w = Float32Array.from(n), c = nz(d + x); flt(n, 'lp', 260, .6); flt(w, 'bp', 620, .5); flt(c, 'bp', 5400, 3.2); const o = buf(d + x); for (let i = 0; i < o.length; i++) { const t = i / SR, s = Math.pow(.5 + .5 * Math.sin(t * TAU / 7 + ph), 2.2), b = .5 + .5 * Math.sin(t * TAU / 14 * 3 + ph * 2); o[i] = n[i] * (.9 + .5 * b) + w[i] * s * .75 + c[i] * .055 * Math.max(0, Math.sin(t * TAU * 1 / 3.5 + 1)) * (.5 + .5 * Math.sin(t * TAU * 41)); } const f = x * SR | 0, L = d * SR | 0; for (let i = 0; i < f; i++) { const u = i / f; o[i] = o[i] * Math.sqrt(u) + o[L + i] * Math.sqrt(1 - u); } return o.subarray(0, L); }; put('amb', mk(0), mk(.9), .5);
  },
];
// built during loading, a recipe at a time, so nothing hitches later
export async function buildAudio(step) { try { for (let i = 0; i < RECIPES.length; i++) { RECIPES[i](); step?.(i / RECIPES.length); await breathe(); } } catch (e) { console.warn('sound', e); } }
export function initAudio(vol) {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A || !S.hit) return; ctx = new A({ latencyHint: 'interactive', sampleRate: SR });
  const c = ctx.createDynamicsCompressor(); c.threshold.value = -9; c.knee.value = 8; c.ratio.value = 5; c.attack.value = .002; c.release.value = .12; master = ctx.createGain(); master.gain.value = vol; master.connect(c).connect(ctx.destination);
  // the plaza: a few hard reflections off plaster, then a short warm tail
  const n = SR * 1.35 | 0, ir = new AudioBuffer({ length: n, sampleRate: SR, numberOfChannels: 2 }); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const t = i / SR; y += (R() * 2 - 1 - y) * (.75 * Math.exp(-t * 3) + .08); d[i] = y * Math.exp(-t * 5.2) * Math.min(1, t * 40) * .5; } for (const [t, g] of [[.019, .6], [.033, .5], [.051, .42], [.078, .3], [.104, .22]]) { const s = (t * rr(.9, 1.1)) * SR | 0; for (let i = 0; i < 40; i++) d[s + i] += (R() * 2 - 1) * g * (1 - i / 40); } }
  const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = .9; wet.connect(cv).connect(master);
  if (S.amb) { amb = ctx.createGain(); amb.gain.value = 0; const s = ctx.createBufferSource(); s.buffer = S.amb[0]; s.loop = true; s.connect(amb).connect(master); s.start(); amb.gain.linearRampToValueAtTime(.16, ctx.currentTime + 3); }
}
export const setVolume = v => { if (master) master.gain.value = v; };
export const pace = { v: 1 }; // sounds stretch with the clock
const last = {}; export function play(name, vol = 1, rate = 1, at) {
  const T = S[name]; if (!ctx || !T) return; let pan = 0, cut = 0, send = SEND[name];
  if (at) { const dx = at.x - ear.x, dy = at.y - ear.y, dz = at.z - ear.z, d = Math.hypot(dx, dy, dz); vol *= 1 / (1 + (d / 9) ** 1.6); if (vol < .012) return; pan = clamp((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / (d + 1.5), -1, 1) * .85; cut = 19000 / (1 + (d / 13) ** 1.6); send = Math.min(1.4, send * (1 + d / 10) + .06); }
  let i = Math.random() * T.length | 0; if (T.length > 1 && i === last[name]) i = (i + 1) % T.length; last[name] = i; // never the same take twice running
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = T[i]; s.playbackRate.value = rate * pace.v * rr(.975, 1.025); g.gain.value = vol * rr(.93, 1.04); s.connect(g); let o = g; if (cut && cut < 15000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .4; o.connect(f); o = f; } if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; o.connect(p); o = p; } o.connect(master); if (send > .01) { const w = ctx.createGain(); w.gain.value = send; o.connect(w).connect(wet); } s.start();
}
export const _S = S;
