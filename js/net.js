// Talking to a match server. If the page names no server (as in the claude.ai copy), none of this ever runs.
import { lerp, wrapPi, clamp } from './core.js';
const where = () => { const v = document.querySelector('meta[name="slipknife-server"]')?.content.trim() || ''; if (v === 'same') return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'; return /^wss:\/\/[\w.-]+(:\d+)?(\/[\w/-]*)?$/.test(v) ? v : ''; };
export const net = { url: where(), on: false, id: 0, code: '', priv: false, rtt: 80, on_: {}, get ready() { return !!this.url; } };
let ws = null, off = null, snaps = [], pt = 0, sent = 0, best = [], lastAct = '';
const now = () => performance.now();
export const send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
export const serverNow = () => off === null ? 0 : now() + off, viewTime = () => Math.round(serverNow() - net.rtt / 2 - 75); // others are drawn a moment in the past, so they always move smoothly
export function join(m, on) {
  leave(); return new Promise((ok, no) => {
    let done = false; const s = ws = new WebSocket(net.url), t = setTimeout(() => { fail('The server did not answer.'); s.close(); }, 9000), fail = w => { if (done) return; done = true; clearTimeout(t); no(new Error(w)); }; net.on_ = on; off = null; best = []; snaps = []; net.rtt = 80;
    s.onopen = () => { send({ t: 'j', ...m }); for (let i = 0; i < 4; i++) setTimeout(ping, i * 120); }; s.onerror = () => fail('Could not reach the server.');
    s.onclose = e => { if (ws === s) ws = null; fail(e.reason || 'Could not reach the server.'); if (net.on && s === net.s) { net.on = false; on.lost?.(e.reason || 'The connection to the match was lost.'); } };
    s.onmessage = e => { if (ws !== s) return; let q; try { q = JSON.parse(e.data); } catch { return; } if (q.t === 'no') { fail(q.why); return s.close(); }
      if (q.t === 'q') { const r = now() - q.c; best.push([r, q.s + r / 2 - now()]); if (best.length > 8) best.shift(); const b = best.reduce((a, c) => c[0] < a[0] ? c : a); net.rtt = clamp(b[0], 5, 600); off = off === null || Math.abs(off - b[1]) > 150 ? b[1] : lerp(off, b[1], .25); return; }
      if (q.t === 'w') { net.id = q.id; net.code = q.code; net.priv = q.priv; snaps = []; if (off === null) off = q.T - now(); if (!done) { done = true; clearTimeout(t); net.on = true; net.s = s; return ok(q); } }
      if (q.t === 'n') { snaps.push(q); if (snaps.length > 30) snaps.shift(); } on[q.t]?.(q); };
  });
}
export function leave() { net.on = false; const s = ws; ws = null; if (s) { s.onclose = null; s.close(); } }
const ping = () => send({ t: 'q', c: Math.round(now() * 100) / 100 });
export function pulse(state) { const n = now(); if (n - pt > 2000) { pt = n; ping(); } if (state && n - sent > 32) { sent = n; const a = JSON.stringify(state); if (a !== lastAct || n % 500 < 40) { lastAct = a; if (ws?.readyState === 1) ws.send('{"t":"p","a":' + a + '}'); } } }
// where everyone is at the moment being drawn
export function sample(each) {
  if (!snaps.length) return; const t = viewTime(); let i = snaps.length - 1; while (i > 0 && snaps[i].T > t) i--; const a = snaps[i], b = snaps[i + 1] || a, k = b === a ? 0 : clamp((t - a.T) / (b.T - a.T || 1), 0, 1), dt = Math.max(.001, (b.T - a.T) / 1000);
  for (const q of b.p) { const p = a.p.find(r => r[0] === q[0]) || q, far = Math.hypot(q[1] - p[1], q[2] - p[2], q[3] - p[3]) > 4, u = far ? q : p, m = b !== a && !far; each(q[0], { x: lerp(u[1], q[1], k), y: lerp(u[2], q[2], k), z: lerp(u[3], q[3], k), vx: m ? (q[1] - p[1]) / dt : 0, vy: m ? (q[2] - p[2]) / dt : 0, vz: m ? (q[3] - p[3]) / dt : 0, yaw: wrapPi(u[4] + wrapPi(q[4] - u[4]) * k), pitch: lerp(u[5], q[5], k), fl: k > .5 ? q[6] : p[6], gun: k > .5 ? q[7] : p[7] }); }
  while (snaps.length > 2 && snaps[1].T < t - 500) snaps.shift();
}
