// Run: node chess-coach/engine.test.js
const assert = require('assert'), E = require('./engine.js')();
const perft = d => { if (!d) return 1; let n = 0; for (const m of E.legal()) { E.make(m); n += perft(d - 1); E.unmake(); } return n; };
// Published perft counts: any rules bug (castling, en passant, promotion, pins) changes these totals.
for (const [fen, d, want] of [
  [E.START, 4, 197281],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
]) { E.load(fen); const before = E.fen(); assert.equal(perft(d), want, fen); assert.equal(E.fen(), before); }
const play = (...s) => s.forEach(t => { const m = E.legal().find(x => E.san(x) === t); assert(m, 'illegal ' + t); E.make(m); });
E.load(E.START); play('f3', 'e5', 'g4', 'Qh4#'); assert.equal(E.status(), 'mate');
E.load(E.START); play('Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'); assert.equal(E.status(), 'repetition');
E.load('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'); assert.equal(E.status(), 'stalemate');
E.load('7k/8/6K1/8/8/8/8/5B2 w - - 0 1'); assert.equal(E.status(), 'material');
const best = (fen, ms = 900) => { E.load(fen); const f = E.fen(), r = E.analyse(ms); assert.equal(E.fen(), f); console.log(r.depth, r.nodes, r.moves.slice(0, 3).map(x => E.san(x.m) + ' ' + x.s).join(', ')); return [E.san(r.moves[0].m), r.moves[0].s]; };
assert.deepEqual(best('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'), ['Rd8#', 29999]);
assert.equal(best('r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w - - 0 1')[0], 'Nxc7+');
assert(best('4k3/8/4K3/4P3/8/8/8/8 w - - 0 1')[1] > 100);
assert(best('8/8/4k3/8/8/8/3QK3/8 w - - 0 1')[1] > 700);
assert(best('4k3/8/8/8/8/8/R6R/4K3 w - - 0 1')[1] > 900);
best('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3');
best(E.START); best('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
// A stalemating move must be scored as a draw even when a mate in one is available.
E.load('7k/8/6K1/8/8/8/8/5Q2 w - - 0 1');
{ const C = require('./coach.js')(E), r = E.analyse(300), sm = E.legal().find(m => E.san(m) === 'Qf7'), g = C.review(r, sm, false);
  assert.equal(r.moves.find(x => x.m === sm).s, 0); assert.equal(g.q, 'blunder'); assert.match(g.text, /stalemate/); }
// Practice positions are legal and the side to move can play.
{ const C = require('./coach.js')(E); for (const p of C.PRACTICE) if (p.fen) { E.load(p.fen); assert(E.legal().length && !E.attacked(E.king(-E.side), E.side), p.id); assert.equal(E.side, p.side); } }
console.log('engine ok');
