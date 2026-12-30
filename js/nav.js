import { H, lerp } from './core.js';
/* ---------- navigation: a lattice of standable points, linked where a body can really pass ---------- */
export function buildNav(S, begin) {
  const st = 1.5, n = 45, o = -(n - 1) / 2 * st, nodes = [], cols = Array.from({ length: n * n }, () => []);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = o + i * st, z = o + j * st; let y = 6.2;
    for (let k = 0; k < 8 && S.ray(x, y, z, 0, -1, 0, y + 1); k++) { const fy = y - H.t, up = H.y; y = fy - .02; if (up > .72 && fy > -.1 && fy < 5.2 && S.clear(x, fy + .12, z, .42, 1.7)) { const q = { i: nodes.length, x, y: fy, z, e: [] }; nodes.push(q); cols[i * n + j].push(q); } }
  }
  const floor = (x, y, z) => S.ray(x, y, z, 0, -1, 0, 6) ? y - H.t : -99;
  const link = (a, b, L) => {
    const dy = b.y - a.y; let walk = Math.abs(dy) < L * .75, top = Math.max(a.y, b.y);
    for (let k = 1; k < 4 && walk; k++) { const t = k / 4, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), y = lerp(a.y, b.y, t), f = floor(x, y + .7, z); if (Math.abs(f - y) > .4 || !S.clear(x, f + .14, z, .38, 1.65)) walk = false; }
    if (walk) return a.e.push([b.i, L, 0]);
    if (dy > 1.34 || dy < -4.7) return; for (let k = 1; k <= 4; k++) { const t = k / 4; if (!S.clear(lerp(a.x, b.x, t), top + .14, lerp(a.z, b.z, t), .38, 1.7)) return; }
    a.e.push([b.i, L + (dy > .2 ? 2.5 : 1.2), dy > .2 ? 1 : 0]);
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const a of cols[i * n + j]) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (!u && !v) continue; const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= n || J >= n) continue; for (const b of cols[I * n + J]) link(a, b, st * Math.hypot(u, v)); }
  // keep only places you can both reach and leave
  const start = nodes.reduce((m, q) => { const d = Math.hypot(q.x - begin[0], q.z - begin[1]) + q.y * 5; return d < m[0] ? [d, q] : m; }, [1e9])[1], rev = nodes.map(() => []); for (const a of nodes) for (const e of a.e) rev[e[0]].push(a.i);
  const flood = f => { const s = new Uint8Array(nodes.length), q = [start.i]; s[start.i] = 1; while (q.length) for (const b of f(q.pop())) if (!s[b]) { s[b] = 1; q.push(b); } return s; };
  const F = flood(i => nodes[i].e.map(e => e[0])), G = flood(i => rev[i]), ok = nodes.map((_, i) => F[i] && G[i]); for (const a of nodes) a.e = ok[a.i] ? a.e.filter(e => ok[e[0]]) : [];
  const good = nodes.filter(a => ok[a.i]), g = new Float32Array(nodes.length), from = new Int32Array(nodes.length), jmp = new Uint8Array(nodes.length);
  const nearest = p => { let m = 1e9, r = good[0]; for (const q of good) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 + (q.y - p.y) ** 2 * 6; if (d < m) { m = d; r = q; } } return r; };
  const heap = [], hk = new Float32Array(nodes.length);
  const push = i => { let k = heap.push(i) - 1; while (k) { const p = k - 1 >> 1; if (hk[heap[p]] <= hk[i]) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { let k = 0; for (; ;) { let c = k * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && hk[heap[c + 1]] < hk[heap[c]]) c++; if (hk[heap[c]] >= hk[l]) break; heap[k] = heap[c]; k = c; } heap[k] = l; } return r; };
  return {
    nodes: good, all: nodes, nearest,
    path(a, b) {
      const A = nearest(a), B = b.e ? b : nearest(b); g.fill(1e9); heap.length = 0; g[A.i] = 0; from[A.i] = -1; hk[A.i] = 0; push(A.i); const h = q => Math.hypot(q.x - B.x, q.z - B.z);
      while (heap.length) { const i = pop(); if (i === B.i) break; for (const [k, c, j] of nodes[i].e) { const d = g[i] + c; if (d < g[k] - 1e-4) { g[k] = d; from[k] = i; jmp[k] = j; hk[k] = d + h(nodes[k]); push(k); } } }
      if (g[B.i] > 1e8) return null; const out = []; for (let i = B.i; i >= 0 && out.length < 400; i = from[i]) out.push({ x: nodes[i].x, y: nodes[i].y, z: nodes[i].z, jump: jmp[i] }); return out.reverse();
    }
  };
}
