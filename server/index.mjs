// Slipknife server: hands out the game's files and runs the matches. Nothing to install: node server/index.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { randomInt, createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { accept } from './ws.mjs'; import { Room, SEATS, cleanName, cleanKit } from './room.mjs'; import { MAP_IDS } from './world.mjs'; import { isMode } from '../js/modes.js'; import { OWNER } from '../js/abuse.js';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '0.0.0.0', MAX_ROOMS = +process.env.MAX_ROOMS || 24, PER_IP = +process.env.MAX_PER_IP || 10, IPH = (process.env.IP_HEADER || '').toLowerCase();
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
/* ---------- files: only the game itself, never the server's own code ---------- */
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', webmanifest: 'application/manifest+json' }, files = new Map(), HIDE = new Set(['js/dev.js', 'js/skytab.js']);
const walk = d => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const f = d ? d + '/' + e.name : e.name; if (e.isDirectory()) walk(f); else if (TYPES[f.split('.').pop()] && !HIDE.has(f)) load(f); } };
function load(f) { let b = fs.readFileSync(path.join(ROOT, f)); if (f === 'index.html') b = Buffer.from(b.toString().replace('name="slipknife-server" content=""', 'name="slipknife-server" content="same"')); const ty = f.split('.').pop(), text = ['html', 'css', 'js', 'webmanifest'].includes(ty); files.set('/' + f, { b, gz: text ? zlib.gzipSync(b) : null, br: text && b.length < 4e6 ? zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }) : null, type: TYPES[ty], tag: `"${b.length.toString(36)}-${fs.statSync(path.join(ROOT, f)).mtimeMs.toString(36)}"` }); }
load('index.html'); load('style.css'); if (fs.existsSync(path.join(ROOT, 'app.webmanifest'))) load('app.webmanifest'); walk('js'); walk('tex'); files.set('/', files.get('/index.html'));
const SAFE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' ws: wss:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'" };
const server = http.createServer((q, s) => {
  const url = (q.url || '/').split('?')[0]; if (url === '/healthz') { s.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return s.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...rooms.values()].reduce((n, r) => n + r.humans.length, 0) })); }
  if (q.method !== 'GET' && q.method !== 'HEAD') { s.writeHead(405); return s.end(); } const f = files.get(url); if (!f) { s.writeHead(404, SAFE); return s.end('Not found'); }
  const h = { ...SAFE, 'Content-Type': f.type, ETag: f.tag, 'Cache-Control': f.type.startsWith('image') ? 'public, max-age=604800' : 'no-cache', Vary: 'Accept-Encoding' }; if (q.headers['if-none-match'] === f.tag) { s.writeHead(304, h); return s.end(); }
  const enc = String(q.headers['accept-encoding'] || ''); let b = f.b; if (f.br && enc.includes('br')) { b = f.br; h['Content-Encoding'] = 'br'; } else if (f.gz && enc.includes('gzip')) { b = f.gz; h['Content-Encoding'] = 'gzip'; } h['Content-Length'] = b.length; s.writeHead(200, h); s.end(q.method === 'HEAD' ? undefined : b);
});
/* ---------- matches ---------- */
const rooms = new Map(), ips = new Map(), LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ', code = () => { let c; do c = Array.from({ length: 5 }, () => LET[randomInt(LET.length)]).join(''); while (rooms.has(c)); return c; };
const open = o => { if (rooms.size >= MAX_ROOMS) { const q = [...rooms.values()].find(q => q.hold); if (!q) return null; q.close(); } const r = new Room({ ...o, code: code(), onEmpty: q => rooms.delete(q.code) }); rooms.set(r.code, r); return r; };
const isOwner = k => typeof k === 'string' && k.length < 200 && createHash('sha256').update(k).digest('hex') === OWNER;
function enter(ws, m) {
  const kit = cleanKit(m.k), name = cleanName(m.n); let r = null, why = 'Every match is full right now. Try again in a minute.';
  if (m.go === 'code') { r = rooms.get(String(m.code || '').toUpperCase().slice(0, 5)); why = 'No room with that code. Check it with your friend.'; if (r && r.humans.length >= SEATS) { r = null; why = 'That room is full.'; } }
  else if (m.go === 'make') r = open({ priv: true, map: m.map, mode: isMode(m.mode) ? m.mode : 'ffa', bots: m.bots !== false, skill: m.skill, len: m.len });
  else if (m.go === 'quick') { const md = isMode(m.mode) ? m.mode : 'ffa'; r = [...rooms.values()].filter(q => !q.priv && q.mode === md && q.humans.length < SEATS).sort((a, b) => b.humans.length - a.humans.length)[0] || open({ mode: md, map: MAP_IDS.includes(m.map) ? m.map : null }); }
  const f = r?.join(ws, name, kit, r.priv && isOwner(m.adm)); if (!f) { ws.send(JSON.stringify({ t: 'no', why })); return null; } return [r, f];
}
server.on('upgrade', (q, socket, head) => {
  const no = c => { socket.end(`HTTP/1.1 ${c}\r\nConnection: close\r\n\r\n`); }; if ((q.url || '').split('?')[0] !== '/ws') return no('404 Not Found');
  const o = q.headers.origin; if (o) { let same = false; try { same = new URL(o).host === q.headers.host; } catch { } if (!same && !ORIGINS.includes(o)) return no('403 Forbidden'); }
  const ip = (IPH && String(q.headers[IPH] || '')) || socket.remoteAddress; if ((ips.get(ip) || 0) >= PER_IP) return no('429 Too Many Requests'); ips.set(ip, (ips.get(ip) || 0) + 1); let seat = null, tok = 60, at = performance.now();
  const gone = () => { const n = (ips.get(ip) || 1) - 1; if (n > 0) ips.set(ip, n); else ips.delete(ip); clearTimeout(wait); if (seat) seat[0].leave(seat[1]); seat = null; };
  const ws = accept(q, socket, head, { close: gone, message(t) { const n = performance.now(); tok = Math.min(120, tok + (n - at) * .1); at = n; if (--tok < 0) return ws.close(1008, 'Too many messages.'); let m; try { m = JSON.parse(t); } catch { return ws.close(1007, 'Bad message.'); } if (!m || typeof m !== 'object') return; if (!seat) { if (m.t === 'j') { seat = enter(ws, m); if (seat) clearTimeout(wait); } return; } seat[0].hear(seat[1], m); } });
  const wait = setTimeout(() => { if (!seat) ws?.close(1000, 'Nobody joined.'); }, 30000); wait.unref(); if (!ws) gone();
});
server.listen(PORT, HOST, () => console.log(`Slipknife is up on port ${server.address().port}`));
let bye = false; const stop = () => { if (bye) return; bye = true; for (const r of [...rooms.values()]) r.close('The server is restarting. Join again in a moment.'); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); }; process.on('SIGTERM', stop); process.on('SIGINT', stop);
