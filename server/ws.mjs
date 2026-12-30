// A small WebSocket endpoint: text messages only, short ones only, and anything odd closes the connection.
import { createHash } from 'node:crypto';
const MAX = 2048;
export function accept(req, socket, head, on) {
  const key = req.headers['sec-websocket-key'], up = String(req.headers.upgrade || '').toLowerCase();
  if (up !== 'websocket' || typeof key !== 'string' || !/^[A-Za-z0-9+/]{22}==$/.test(key) || req.headers['sec-websocket-version'] !== '13') { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return null; }
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  socket.setNoDelay(true); socket.setTimeout(0);
  let buf = head?.length ? Buffer.from(head) : Buffer.alloc(0), open = true, alive = true;
  const frame = (op, data) => { const n = data.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : null; if (h) { socket.cork(); socket.write(h); socket.write(data); socket.uncork(); } };
  const done = () => { if (!open) return; open = false; clearInterval(beat); on.close(); };
  const ws = {
    get open() { return open; },
    // someone whose connection has stalled misses updates instead of filling the server's memory
    send(s) { if (!open || socket.destroyed) return; if (socket.writableLength > 262144) return ws.close(1013, 'Connection too slow'); frame(1, Buffer.isBuffer(s) ? s : Buffer.from(s)); },
    get busy() { return socket.writableLength > 32768; },
    close(code = 1000, why = '') { if (!open) return; const r = Buffer.from(why.slice(0, 100)), b = Buffer.alloc(2 + r.length); b.writeUInt16BE(code); r.copy(b, 2); try { frame(8, b); socket.end(); } catch { } done(); setTimeout(() => socket.destroy(), 1000).unref(); },
  };
  const beat = setInterval(() => { if (!alive) { socket.destroy(); return done(); } alive = false; try { frame(9, Buffer.alloc(0)); } catch { } }, 20000); beat.unref();
  const read = () => {
    while (open && buf.length >= 2) {
      const a = buf[0], b = buf[1], op = a & 15; let n = b & 127, p = 2; if (!(a & 128) || (a & 112) || !(b & 128)) return ws.close(1002, 'Bad frame'); if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); p = 4; } else if (n === 127) return ws.close(1009, 'Too long'); if (n > MAX) return ws.close(1009, 'Too long');
      if (buf.length < p + 4 + n) return; const m = buf.subarray(p, p + 4), d = Buffer.allocUnsafe(n); for (let i = 0; i < n; i++) d[i] = buf[p + 4 + i] ^ m[i & 3]; buf = buf.subarray(p + 4 + n); alive = true;
      if (op === 1) on.message(d.toString('utf8')); else if (op === 8) return ws.close(1000); else if (op === 9) frame(10, d); else if (op !== 10) return ws.close(1003, 'Text only');
    }
  };
  socket.on('data', d => { if (!open) return; buf = buf.length ? Buffer.concat([buf, d]) : d; read(); }); socket.on('error', () => { socket.destroy(); done(); }); socket.on('close', done); socket.on('end', done);
  if (buf.length) setImmediate(read); return ws;
}
