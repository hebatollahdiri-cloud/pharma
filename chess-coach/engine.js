/* Chess rules + search. Self-contained, so the same function runs in the page
   and (through toString) inside a Web Worker.
   Pieces: 1..6 = P N B R Q K, positive for White, negative for Black.
   Squares: 0x88, a1 = 0, h1 = 7, a8 = 112. */
function ChessEngine() {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const MATE = 30000, INF = 32000, VAL = [0, 100, 320, 330, 500, 900, 0];
  const LET = ' PNBRQK', N = [33, 31, 18, 14, -33, -31, -18, -14], D = [17, 15, -17, -15], S = [16, 1, -16, -1], K = D.concat(S);
  const DIRS = [null, null, N, D, S, K, K];
  const b = new Int8Array(128), kings = { 1: 0, [-1]: 0 };
  let side = 1, castle = 0, ep = -1, half = 0, full = 1, lo = 0, hi = 0, stack = [];

  // ---- hashing
  let seed = 20240607;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const ZL = new Int32Array(13 * 128), ZH = new Int32Array(13 * 128), CL = [], CH = [], EL = [], EH = [];
  for (let i = 0; i < 13 * 128; i++) { ZL[i] = rnd(); ZH[i] = rnd(); }
  for (let i = 0; i < 16; i++) { CL[i] = rnd(); CH[i] = rnd(); }
  for (let i = 0; i < 129; i++) { EL[i] = rnd(); EH[i] = rnd(); }
  const SL = rnd(), SH = rnd();
  const flip = (p, s) => { const i = (p + 6) * 128 + s; lo ^= ZL[i]; hi ^= ZH[i]; };
  const rights = new Int8Array(128).fill(15);
  rights[0] = 13; rights[7] = 14; rights[4] = 12; rights[112] = 7; rights[119] = 11; rights[116] = 3;

  const name = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const square = t => 'abcdefgh'.indexOf(t[0]) + (t[1] - 1) * 16;
  const from = m => m & 127, to = m => (m >> 7) & 127, promo = m => (m >> 14) & 7, flag = m => m >> 17;
  const mk = (f, t, p, g) => f | t << 7 | p << 14 | g << 17; // flag 1 en passant, 2 castle, 4 double push

  function load(fen) {
    const [bd, sd, ca, e, h, f] = fen.split(' ');
    b.fill(0); stack = []; lo = hi = 0;
    bd.split('/').forEach((row, i) => {
      let s = (7 - i) * 16;
      for (const c of row) {
        if (c > '0' && c < '9') { s += +c; continue; }
        const u = LET.indexOf(c.toUpperCase()), p = c === c.toUpperCase() ? u : -u;
        b[s] = p; flip(p, s); if (u === 6) kings[Math.sign(p)] = s; s++;
      }
    });
    side = sd === 'w' ? 1 : -1; if (side < 0) { lo ^= SL; hi ^= SH; }
    castle = 0; [...'KQkq'].forEach((c, i) => { if (ca.includes(c)) castle |= 1 << i; });
    ep = e && e !== '-' ? square(e) : -1; half = +h || 0; full = +f || 1;
    lo ^= CL[castle] ^ EL[ep + 1]; hi ^= CH[castle] ^ EH[ep + 1];
  }
  function fen() {
    let out = '';
    for (let r = 7; r >= 0; r--) {
      let n = 0;
      for (let f = 0; f < 8; f++) {
        const p = b[r * 16 + f];
        if (!p) { n++; continue; }
        if (n) out += n; n = 0;
        out += p > 0 ? LET[p] : LET[-p].toLowerCase();
      }
      if (n) out += n; if (r) out += '/';
    }
    return `${out} ${side > 0 ? 'w' : 'b'} ${[...'KQkq'].filter((c, i) => castle >> i & 1).join('') || '-'} ${ep < 0 ? '-' : name(ep)} ${half} ${full}`;
  }
  function attacked(s, by) {
    let t = s - by * 15; if (!(t & 136) && b[t] === by) return true;
    t = s - by * 17; if (!(t & 136) && b[t] === by) return true;
    for (let i = 0; i < 8; i++) {
      t = s + N[i]; if (!(t & 136) && b[t] === 2 * by) return true;
      const d = K[i]; t = s + d;
      if (!(t & 136) && b[t] === 6 * by) return true;
      while (!(t & 136)) {
        const p = b[t] * by;
        if (b[t]) { if (p === 5 || p === (i < 4 ? 3 : 4)) return true; break; }
        t += d;
      }
    }
    return false;
  }
  const inCheck = (c = side) => attacked(kings[c], -c);

  function make(m) {
    const f = from(m), t = to(m), g = flag(m), p = b[f], cs = g === 1 ? t - 16 * side : t, cap = b[cs];
    stack.push({ m, cap, castle, ep, half, lo, hi });
    if (cap) { flip(cap, cs); b[cs] = 0; }
    flip(p, f); b[f] = 0;
    const q = promo(m) ? promo(m) * side : p; b[t] = q; flip(q, t);
    if (p === 6 * side) kings[side] = t;
    if (g === 2) { const a = t > f ? t + 1 : t - 2, z = t > f ? t - 1 : t + 1, r = b[a]; b[a] = 0; b[z] = r; flip(r, a); flip(r, z); }
    lo ^= CL[castle] ^ EL[ep + 1] ^ SL; hi ^= CH[castle] ^ EH[ep + 1] ^ SH;
    castle &= rights[f] & rights[t];
    // only remember en passant when a pawn can really use it, so repetitions are counted right
    ep = -1;
    if (g === 4) for (const d of [1, -1]) if (!((t + d) & 136) && b[t + d] === -side) ep = t - 16 * side;
    lo ^= CL[castle] ^ EL[ep + 1]; hi ^= CH[castle] ^ EH[ep + 1];
    half = cap || p === side ? 0 : half + 1;
    if (side < 0) full++;
    side = -side;
  }
  function unmake() {
    const u = stack.pop(), m = u.m; side = -side; if (side < 0) full--;
    castle = u.castle; ep = u.ep; half = u.half; lo = u.lo; hi = u.hi;
    if (!m) return;
    const f = from(m), t = to(m), g = flag(m);
    b[f] = promo(m) ? side : b[t]; b[t] = 0;
    b[g === 1 ? t - 16 * side : t] = u.cap;
    if (b[f] === 6 * side) kings[side] = f;
    if (g === 2) { const a = t > f ? t + 1 : t - 2, z = t > f ? t - 1 : t + 1; b[a] = b[z]; b[z] = 0; }
  }
  function makeNull() {
    stack.push({ m: 0, cap: 0, castle, ep, half, lo, hi });
    lo ^= EL[ep + 1] ^ EL[0] ^ SL; hi ^= EH[ep + 1] ^ EH[0] ^ SH; ep = -1; half++;
    if (side < 0) full++; side = -side;
  }
  function pseudo(caps) {
    const out = [];
    for (let s = 0; s < 120; s++) {
      if (s & 136) { s += 7; continue; }
      const p = b[s] * side; if (p <= 0) continue;
      if (p === 1) {
        const last = side > 0 ? 7 : 0, add = (t, g) => { if (t >> 4 === last) for (let q = 5; q > 1; q--) out.push(mk(s, t, q, 0)); else out.push(mk(s, t, 0, g)); };
        let t = s + 16 * side;
        if (!(t & 136) && !b[t]) {
          if (!caps || t >> 4 === last) add(t, 0);
          if (!caps && s >> 4 === (side > 0 ? 1 : 6) && !b[t + 16 * side]) add(t + 16 * side, 4);
        }
        for (const d of [15, 17]) { t = s + d * side; if (t & 136) continue; if (b[t] * side < 0) add(t, 0); else if (t === ep) add(t, 1); }
        continue;
      }
      for (const d of DIRS[p]) {
        let t = s + d;
        while (!(t & 136)) {
          const q = b[t] * side;
          if (q > 0) break;
          if (q < 0 || !caps) out.push(mk(s, t, 0, 0));
          if (q < 0 || p === 2 || p === 6) break;
          t += d;
        }
      }
      if (p === 6 && !caps) {
        const r = side > 0 ? castle & 3 : castle >> 2;
        if (r && !attacked(s, -side)) {
          if (r & 1 && !b[s + 1] && !b[s + 2] && !attacked(s + 1, -side)) out.push(mk(s, s + 2, 0, 2));
          if (r & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !attacked(s - 1, -side)) out.push(mk(s, s - 2, 0, 2));
        }
      }
    }
    return out;
  }
  const legal = caps => pseudo(caps).filter(m => { make(m); const ok = !attacked(kings[-side], side); unmake(); return ok; });
  function repeats() {
    let n = 1;
    for (let i = stack.length - 2, j = 0; i >= 0 && j < half; i -= 2, j += 2) if (stack[i].lo === lo && stack[i].hi === hi) n++;
    return n;
  }
  function material(c) { const n = [0, 0, 0, 0, 0, 0, 0]; for (let s = 0; s < 120; s++) if (!(s & 136) && b[s] * c > 0) n[b[s] * c]++; return n; }
  const canWin = c => { const n = material(c); return n[1] + n[4] + n[5] > 0 || n[2] + n[3] > 1; };
  function dead() {
    const w = material(1), x = material(-1);
    if (w[1] + w[4] + w[5] + x[1] + x[4] + x[5]) return false;
    const minor = w[2] + w[3] + x[2] + x[3];
    if (minor <= 1) return true;
    if (w[2] + x[2]) return false;
    const shades = new Set(); // bishops all on one colour can never mate
    for (let s = 0; s < 120; s++) if (!(s & 136) && Math.abs(b[s]) === 3) shades.add((s >> 4) + s & 1);
    return shades.size === 1;
  }
  function status() {
    if (!legal().length) return inCheck() ? 'mate' : 'stalemate';
    if (dead()) return 'material';
    if (half >= 100) return 'fifty';
    if (repeats() >= 3) return 'repetition';
    return '';
  }
  function san(m) {
    const f = from(m), t = to(m), p = Math.abs(b[f]), cap = b[t] || flag(m) === 1; let s;
    if (flag(m) === 2) s = t > f ? 'O-O' : 'O-O-O';
    else if (p === 1) s = (cap ? name(f)[0] + 'x' : '') + name(t) + (promo(m) ? '=' + LET[promo(m)] : '');
    else {
      const twins = legal().filter(o => to(o) === t && from(o) !== f && Math.abs(b[from(o)]) === p).map(from);
      let id = '';
      if (twins.length) id = twins.every(o => (o & 7) !== (f & 7)) ? name(f)[0] : twins.every(o => o >> 4 !== f >> 4) ? name(f)[1] : name(f);
      s = LET[p] + id + (cap ? 'x' : '') + name(t);
    }
    make(m); if (inCheck()) s += legal().length ? '+' : '#'; unmake();
    return s;
  }

  // ---- evaluation (centipawns), tables read from White's side, a8 first
  const T = [null,
    '0 0 0 0 0 0 0 0 50 50 50 50 50 50 50 50 10 10 20 30 30 20 10 10 5 5 10 25 25 10 5 5 0 0 0 20 20 0 0 0 5 -5 -10 0 0 -10 -5 5 5 10 10 -20 -20 10 10 5 0 0 0 0 0 0 0 0',
    '-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 0 0 0 -20 -40 -30 0 10 15 15 10 0 -30 -30 5 15 20 20 15 5 -30 -30 0 15 20 20 15 0 -30 -30 5 10 15 15 10 5 -30 -40 -20 0 5 5 0 -20 -40 -50 -40 -30 -30 -30 -30 -40 -50',
    '-20 -10 -10 -10 -10 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 10 10 5 0 -10 -10 5 5 10 10 5 5 -10 -10 0 10 10 10 10 0 -10 -10 10 10 10 10 10 10 -10 -10 5 0 0 0 0 5 -10 -20 -10 -10 -10 -10 -10 -10 -20',
    '0 0 0 0 0 0 0 0 5 10 10 10 10 10 10 5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 0 0 0 5 5 0 0 0',
    '-20 -10 -10 -5 -5 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 5 5 5 0 -10 -5 0 5 5 5 5 0 -5 0 0 5 5 5 5 0 -5 -10 5 5 5 5 5 0 -10 -10 0 5 0 0 0 0 -10 -20 -10 -10 -5 -5 -10 -10 -20',
    '-30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -20 -30 -30 -40 -40 -30 -30 -20 -10 -20 -20 -20 -20 -20 -20 -10 20 20 0 0 0 0 20 20 20 30 10 0 0 10 30 20',
    '-50 -40 -30 -20 -20 -30 -40 -50 -30 -20 -10 0 0 -10 -20 -30 -30 -10 20 30 30 20 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 20 30 30 20 -10 -30 -30 -30 0 0 0 0 -30 -30 -50 -30 -30 -30 -30 -30 -30 -50'
  ].map(t => t && t.split(' ').map(Number));
  const PASS = [0, 5, 10, 20, 40, 70, 120, 0], PH = [0, 0, 1, 1, 2, 4, 0];
  const wf = new Int8Array(8), xf = new Int8Array(8);
  function evaluate() {
    let sc = 0, ph = 0, wb = 0, xb = 0, wm = 0, xm = 0, pawns = 0; wf.fill(0); xf.fill(0);
    for (let s = 0; s < 120; s++) { if (s & 136) { s += 7; continue; } if (b[s] === 1) wf[s & 7]++; else if (b[s] === -1) xf[s & 7]++; }
    for (let s = 0; s < 120; s++) {
      if (s & 136) { s += 7; continue; }
      const v = b[s]; if (!v) continue;
      const c = v > 0 ? 1 : -1, p = v * c, r = s >> 4, f = s & 7, i = (c > 0 ? 7 - r : r) * 8 + f;
      if (p === 6) continue;
      let x = VAL[p] + T[p][i]; ph += PH[p];
      if (c > 0) wm += VAL[p]; else xm += VAL[p];
      const own = c > 0 ? wf : xf, opp = c > 0 ? xf : wf;
      if (p === 1) {
        pawns++;
        if (own[f] > 1) x -= 10;
        if (!own[f - 1] && !own[f + 1]) x -= 12;
        let pass = true;
        if (opp[f - 1] || opp[f] || opp[f + 1]) for (let t = s + 16 * c; pass && !(t & 136); t += 16 * c) for (const d of [-1, 0, 1]) if (!((t + d) & 136) && b[t + d] === -c) pass = false;
        if (pass) x += PASS[c > 0 ? r : 7 - r];
      } else if (p === 4) { if (!own[f]) x += opp[f] ? 10 : 20; }
      else if (p === 3) { if (c > 0) wb++; else xb++; }
      if (p === 3 || p === 4) { let n = 0; for (const d of DIRS[p]) for (let t = s + d; !(t & 136); t += d) { n++; if (b[t]) break; } x += (n - 6) * 2; }
      sc += c * x;
    }
    if (wb > 1) sc += 30; if (xb > 1) sc -= 30;
    const g = Math.min(ph, 24);
    for (const c of [1, -1]) {
      const s = kings[c], i = (c > 0 ? 7 - (s >> 4) : s >> 4) * 8 + (s & 7); let mid = T[6][i];
      for (const d of [15, 16, 17]) { const t = s + d * c; if (!(t & 136) && b[t] === c) mid += 10; }
      sc += c * (mid * g + T[7][i] * (24 - g)) / 24;
    }
    if (!pawns && Math.abs(wm - xm) >= 400) { // push the lone king to the edge and walk our own king closer
      const c = wm > xm ? 1 : -1, k = kings[-c], o = kings[c];
      const edge = Math.max(3 - (k & 7), (k & 7) - 4) + Math.max(3 - (k >> 4), (k >> 4) - 4);
      sc += c * (edge * 20 + (14 - Math.abs((k & 7) - (o & 7)) - Math.abs((k >> 4) - (o >> 4))) * 8);
    }
    return Math.round(sc) * side + 8;
  }

  // ---- search
  const TN = 1 << 19, tHi = new Int32Array(TN), tMv = new Int32Array(TN), tSc = new Int16Array(TN), tDp = new Int8Array(TN), tFl = new Int8Array(TN);
  const hist = new Int32Array(13 * 128), killers = [];
  let stopAt = 0, nodes = 0; const STOP = {};
  const tick = () => { if (!(++nodes & 1023) && Date.now() > stopAt) throw STOP; };
  function order(list, hash, ply) {
    const k = killers[ply] || (killers[ply] = [0, 0]), sc = new Map();
    for (const m of list) {
      const v = Math.abs(b[to(m)]) || (flag(m) === 1 ? 1 : 0);
      sc.set(m, m === hash ? 1e9 : v || promo(m) ? 1e8 + (VAL[v] + VAL[promo(m)]) * 100 - VAL[Math.abs(b[from(m)])] : m === k[0] ? 9e7 : m === k[1] ? 8e7 : hist[(b[from(m)] + 6) * 128 + to(m)]);
    }
    return list.sort((x, y) => sc.get(y) - sc.get(x));
  }
  function quiet(a, z, ply) {
    tick();
    const chk = inCheck(); let best = -INF;
    if (!chk || ply > 40) { best = evaluate(); if (best >= z || ply > 40) return best; if (best > a) a = best; }
    let any = false; const base = best;
    for (const m of order(pseudo(!chk), 0, ply)) {
      if (!chk && !promo(m) && base + VAL[Math.abs(b[to(m)]) || 1] + 200 < a) continue;
      make(m);
      if (attacked(kings[-side], side)) { unmake(); continue; }
      any = true; const s = -quiet(-z, -a, ply + 1); unmake();
      if (s > best) best = s; if (s > a) a = s; if (a >= z) break;
    }
    return chk && !any ? -MATE + ply : best;
  }
  function search(d, a, z, ply, nul) {
    if (half >= 100 && legal().length || repeats() > 1 || dead()) return 0;
    const chk = inCheck(); if (chk) d++;
    if (d <= 0) return quiet(a, z, ply);
    tick();
    if (ply > 60) return evaluate();
    const i = lo & TN - 1, a0 = a, pv = z - a > 1; let hash = 0;
    if (tHi[i] === hi && tFl[i]) {
      hash = tMv[i];
      if (tDp[i] >= d && !pv) {
        let s = tSc[i]; if (s > 29000) s -= ply; else if (s < -29000) s += ply;
        if (tFl[i] === 1 || tFl[i] === 2 && s >= z || tFl[i] === 3 && s <= a) return s;
      }
    }
    if (nul && !chk && !pv && d > 2 && evaluate() >= z) {
      const n = material(side);
      if (n[2] + n[3] + n[4] + n[5] > 1) { makeNull(); let s; try { s = -search(d - 3, -z, -z + 1, ply + 1, false); } finally { unmake(); } if (s >= z) return s > 29000 ? z : s; }
    }
    let best = -INF, bm = 0, n = 0;
    for (const m of order(pseudo(false), hash, ply)) {
      const cap = b[to(m)] || promo(m) || flag(m) === 1, hk = (b[from(m)] + 6) * 128 + to(m);
      make(m);
      if (attacked(kings[-side], side)) { unmake(); continue; }
      n++; let s;
      if (n === 1) s = -search(d - 1, -z, -a, ply + 1, true);
      else {
        const r = d > 2 && n > 4 && !cap && !chk ? (n > 12 ? 2 : 1) : 0;
        s = -search(d - 1 - r, -a - 1, -a, ply + 1, true);
        if (s > a && (r || s < z)) s = -search(d - 1, -z, -a, ply + 1, true);
      }
      unmake();
      if (s > best) { best = s; bm = m; }
      if (s > a) a = s;
      if (a >= z) { if (!cap) { const k = killers[ply]; if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hist[hk] += d * d; } break; }
    }
    if (!n) return chk ? -MATE + ply : 0;
    tHi[i] = hi; tMv[i] = bm; tDp[i] = d; tFl[i] = best >= z ? 2 : best > a0 ? 1 : 3;
    tSc[i] = best > 29000 ? best + ply : best < -29000 ? best - ply : best;
    return best;
  }
  function line(m, max) { // follow the hash table to read out the expected continuation
    const out = [m]; let n = 1; make(m);
    while (out.length < max) {
      const i = lo & TN - 1; if (tHi[i] !== hi || !tFl[i] || repeats() > 1) break;
      const x = tMv[i]; if (!legal().includes(x)) break;
      out.push(x); make(x); n++;
    }
    while (n--) unmake();
    return out;
  }
  /* Score EVERY legal move with an open window, so each one gets an honest number. */
  function analyse(ms, maxDepth = 12) {
    let list = legal().map(m => ({ m, s: 0, pv: [m] })), depth = 0, keep = stack.length, t0 = Date.now(); nodes = 0; hist.fill(0); killers.length = 0;
    if (!list.length) return { moves: [], depth };
    order(list.map(x => x.m), 0, 0).forEach((m, i) => { list.find(x => x.m === m).o = i; }); list.sort((x, y) => x.o - y.o);
    try {
      for (let d = 1; d <= maxDepth; d++) {
        stopAt = d < 3 ? Infinity : t0 + ms;
        const next = [];
        for (const { m } of list) { make(m); const s = legal().length ? -search(d - 1, -INF, INF, 1, true) : inCheck() ? MATE - 1 : 0; unmake(); next.push({ m, s, pv: line(m, 6) }); }
        list = next.sort((x, y) => y.s - x.s); depth = d;
        if (d > 3 && list[0].s > 29000 && MATE - list[0].s <= d) break;
        if (Date.now() - t0 > ms * .55) break;
      }
    } catch (e) { if (e !== STOP) throw e; while (stack.length > keep) unmake(); }
    return { moves: list, depth, nodes };
  }
  load(START);
  return { START, MATE, VAL, LET, load, fen, make, unmake, makeNull, legal, pseudo, attacked, inCheck, status, san, analyse, evaluate, canWin, material, name, square, from, to, promo, flag,
    at: s => b[s], king: c => kings[c], get side() { return side; }, get last() { return stack[stack.length - 1]; }, get full() { return full; }, get ply() { return stack.length; } };
}
if (typeof module !== 'undefined') module.exports = ChessEngine;
