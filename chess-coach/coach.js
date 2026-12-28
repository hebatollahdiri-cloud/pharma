/* Turns engine output into teaching: chances, plain-English reasons, openings, practice positions. */
function ChessCoach(E) {
  const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const HOW = ['', 'Pawns step forward one square (two from their first square) and capture diagonally. Reach the far side and it becomes a queen.',
    'Knights jump in an L: two squares one way, one square to the side. They are the only piece that can jump over others.',
    'Bishops slide diagonally, so each one stays on its own colour all game.',
    'Rooks slide in straight lines. They love files with no pawns in the way.',
    'The queen slides in every direction. Strong, but don’t bring her out too early: she gets chased.',
    'The king moves one square. Keep him safe early on, and use him as a fighter once the queens are gone.'];
  const WORTH = [0, 1, 3, 3, 5, 9, 0];
  const val = p => [0, 100, 320, 330, 500, 900, 0][Math.abs(p)], nm = p => NAMES[Math.abs(p)];
  const cap = s => s[0].toUpperCase() + s.slice(1);

  /* Win / draw / loss in percent for the side the score belongs to. An estimate for two
     evenly matched club players; the curve gives 44/12/44 in a level position. */
  function chance(s, me = true, them = true) {
    if (s > 29000) return { w: 100, d: 0, l: 0 };
    if (s < -29000) return { w: 0, d: 0, l: 100 };
    let w = 100 / (1 + Math.exp((65 - s) / 272)), l = 100 / (1 + Math.exp((65 + s) / 272));
    if (!me) w = 0; if (!them) l = 0; // a side without the pieces to mate cannot win
    return { w, d: 100 - w - l, l };
  }
  const points = c => c.w + c.d / 2;
  const inMate = s => Math.abs(s) > 29000 ? Math.ceil((E.MATE - Math.abs(s)) / 2) : 0;

  /* What a capture nets once every recapture on that square is played out. */
  function net(m) {
    const t = E.to(m), won = (E.flag(m) === 1 ? 100 : val(E.at(t))) + (E.promo(m) ? val(E.promo(m)) - 100 : 0);
    E.make(m);
    let low = null;
    for (const r of E.legal(true)) if (E.to(r) === t && (low === null || val(E.at(E.from(r))) < val(E.at(E.from(low))))) low = r;
    const back = low === null ? 0 : Math.max(0, net(low));
    E.unmake();
    return won - back;
  }
  const isCap = m => E.at(E.to(m)) !== 0 || E.flag(m) === 1;
  /* Best profitable captures for the side to move, one per target. */
  function wins() {
    const by = new Map();
    for (const m of E.legal(true)) if (isCap(m)) { const g = net(m), t = E.to(m); if (g > 60 && (!by.has(t) || by.get(t).g < g)) by.set(t, { m, t, g }); }
    return [...by.values()].sort((x, y) => y.g - x.g);
  }
  /* Pieces the side to move would lose if it simply passed. */
  function threats() {
    if (E.inCheck()) return [];
    E.makeNull(); const r = wins().map(x => ({ ...x, piece: E.at(x.t), by: E.at(E.from(x.m)), from: E.from(x.m) }));
    E.unmake(); return r;
  }
  /* Could the opponent mate at once if nothing were done? Returns the mating move. */
  function mateThreat() {
    if (E.inCheck()) return 0;
    E.makeNull(); const m = mateNow(); E.unmake(); return m;
  }
  const mateNow = () => E.legal().find(m => { E.make(m); const x = E.inCheck() && !E.legal().length; E.unmake(); return x; }) || 0;
  const reach = s => { const c = Math.sign(E.at(s)); return c === E.side ? E.pseudo().filter(m => E.from(m) === s).map(E.to) : []; };

  /* Why is this move good? Position must be the one BEFORE the move. Returns a sentence fragment. */
  function why(m, score, early) {
    const f = E.from(m), t = E.to(m), p = E.at(f), k = Math.abs(p), me = E.side, took = E.at(t), g = isCap(m) ? net(m) : 0;
    const before = threats(), danger = mateThreat(), again = E.last && E.last.cap && E.to(E.last.m) === t, saved = before.find(x => x.t === f), wasMob = reach(f).length, out = [];
    const mate = score > 29000 ? inMate(score) : 0;
    E.make(m);
    const end = E.status(), check = E.inCheck(), risk = E.legal(true).some(r => E.to(r) === t && net(r) > 0);
    let hits = [], mob = 0, left = [], still = 0;
    if (!end) {
      left = wins(); still = danger && mateNow();
      if (!check) { E.makeNull(); mob = reach(t).length; hits = reach(t); E.unmake(); }
      else { hits = []; for (let s = 0; s < 120; s++) if (!(s & 136) && E.at(s) * me < 0 && aims(t, s)) hits.push(s); }
      hits = hits.filter(s => E.at(s) * me < 0).filter(s => Math.abs(E.at(s)) === 6 || val(E.at(s)) > val(E.at(t)) || !E.attacked(s, -me)).sort((x, y) => (Math.abs(E.at(y)) === 6) - (Math.abs(E.at(x)) === 6) || val(E.at(y)) - val(E.at(x)));
    }
    E.unmake();
    if (end === 'mate') return 'is checkmate';
    if (end) return 'ends the game in a draw';
    if (mate) return check ? `gives check and forces checkmate in ${mate}` : `forces checkmate in ${mate}`;
    if (danger && !still) out.push(`stops the checkmate threat on ${E.name(E.to(danger))}`);
    if (E.promo(m)) out.push(`turns the pawn into a ${nm(E.promo(m))}`);
    if (isCap(m)) {
      const what = E.flag(m) === 1 ? 'pawn' : nm(took);
      out.push(again ? `takes back, winning a ${what} in return` : g >= val(took || 1) - 30 ? `wins a ${what} for free` : g > 60 ? `takes the ${what} and comes out ahead` : g > -60 ? `trades your ${nm(p)} for the ${what}`.replace('your', 'a') : `gives up a ${nm(p)} for the ${what}`);
    }
    const big = hits.filter(s => s !== t);
    if (!risk && big.length > 1) out.push(`forks the ${list(big.slice(0, 3).map(s => nm(E.at(s))))}, attacking them all at once`);
    else if (check) out.push('gives check');
    else if (!risk && big.length === 1 && !isCap(m)) out.push(`attacks the ${nm(E.at(big[0]))} on ${E.name(big[0])}`);
    if (E.flag(m) === 2) out.push('tucks the king into safety and brings a rook into play');
    if (saved && !left.some(x => x.t === t)) out.push(`rescues the ${nm(p)} that was under attack`);
    else if (before.length && !(danger && !still) && !isCap(m) && E.flag(m) !== 2) { const d = before.find(x => !left.some(y => y.t === x.t)); if (d) out.push(`protects against losing the ${nm(d.piece)} on ${E.name(d.t)}`); }
    const home = me > 0 ? 0 : 7;
    if (out.length < 2 && early) {
      if ((k === 2 || k === 3) && f >> 4 === home) out.push(`brings the ${nm(p)} into the game`);
      if (k === 1 && [51, 52, 67, 68].includes(t)) out.push('takes space in the centre and opens lines for the bishops and queen');
      else if (k === 1 && !out.length && [2, 3, 4].includes(t & 7)) out.push('supports the centre');
    }
    if (out.length < 2 && k === 4 && !isCap(m)) { let own = 0; for (let r = 0; r < 8; r++) if (E.at(r * 16 + (t & 7)) === me) own++; if (!own && (f & 7) !== (t & 7)) out.push('puts the rook on a file with none of its own pawns blocking it'); }
    if (!out.length && k === 1) { let free = true; for (let s = t + 16 * me; !(s & 136); s += 16 * me) for (const d of [-1, 0, 1]) if (!((s + d) & 136) && E.at(s + d) === -me) free = false; if (free) out.push('pushes a pawn that no enemy pawn can stop, a step closer to a queen'); }
    if (!out.length && k === 6 && !early) out.push('brings the king into play');
    if (!out.length && mob > wasMob + 1) out.push(`gives the ${nm(p)} more room, from ${wasMob} squares to ${mob}`);
    if (!out.length) out.push(k === 1 ? 'gains a little space' : `repositions the ${nm(p)}`);
    return list(out.slice(0, 2));
  }
  /* Does the piece on s aim at square x? (works whoever is to move) */
  function aims(s, x) {
    const p = E.at(s), k = Math.abs(p), c = Math.sign(p), df = (x & 7) - (s & 7), dr = (x >> 4) - (s >> 4), a = Math.abs(df), r = Math.abs(dr);
    if (k === 1) return dr === c && a === 1;
    if (k === 2) return a * r === 2;
    if (k === 6) return Math.max(a, r) === 1;
    if (!(a === r && k !== 4 || !(a && r) && k !== 3)) return false;
    const d = Math.sign(df) + 16 * Math.sign(dr);
    for (let q = s + d; q !== x; q += d) if (E.at(q)) return false;
    return true;
  }
  const list = a => a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

  /* Grade a move against the best one, using the analysis of the position before it. */
  function grade(an, m) {
    const best = an.moves[0], x = an.moves.find(y => y.m === m), drop = points(chance(best.s)) - points(chance(x.s));
    if (an.moves.length === 1) return { q: 'only', drop: 0 };
    return { q: x === best || drop < 1 ? 'best' : drop < 5 ? 'good' : drop < 10 ? 'soft' : drop < 20 ? 'mistake' : 'blunder', drop };
  }
  const LABEL = { only: 'Only move', best: 'Best move', good: 'Good move', soft: 'Slightly loose', mistake: 'Mistake', blunder: 'Blunder' };

  /* Explain a played move. Position must be the one BEFORE it. */
  function review(an, m, early) {
    const { q, drop } = grade(an, m), x = an.moves.find(y => y.m === m), best = an.moves[0], san = E.san(m);
    let text;
    if (q === 'only') text = `${san} was the only legal move.`;
    else if (q === 'best' || q === 'good') {
      text = `${san} ${why(m, x.s, early)}.`;
      if (best.s > 29000 && x.s < 29000) text += ` There was even a checkmate in ${inMate(best.s)}, starting with ${E.san(best.m)}.`;
    } else {
      const r = x.pv[1]; let bad = '';
      E.make(m);
      const end = E.status();
      if (end) bad = `ends the game in a draw${end === 'stalemate' ? ' by stalemate: the other king has no legal move but is not in check' : ''}`;
      else if (x.s < -29000) bad = `allows checkmate in ${Math.max(1, inMate(x.s))}${r ? `, starting with ${E.san(r)}` : ''}`;
      else if (r) {
        const lost = isCap(r) && net(r) > 60 ? E.at(E.to(r)) || E.side * -1 : 0;
        const loose = early && Math.abs(E.at(E.to(m))) === 1 && (E.to(m) & 7) > 4;
        const w = lost ? '' : why(r, 0, early);
        bad = lost ? `lets ${E.san(r)} win the ${nm(lost)} on ${E.name(E.to(r))}` : /fork|attack|win|check|takes (the|back)/.test(w) ? `runs into ${E.san(r)}, which ${w}` : loose ? 'loosens the pawns that shelter the king' : '';
      }
      E.unmake();
      text = `${san} ${bad || 'gives away part of the advantage'}. Better was ${E.san(best.m)}: it ${why(best.m, best.s, early)}.`;
    }
    return { q, drop, text };
  }

  const OPEN = `e4|King’s pawn|Claims the centre and frees the bishop and queen at once.
d4|Queen’s pawn|A solid claim to the centre, already protected by the queen.
c4|English Opening|Pressures the centre from the side.
Nf3|Réti Opening|Develops first and decides on the centre later.
e4 e5|Open game|Both sides want the centre. Knights and bishops come out next.
e4 e5 Nf3 Nc6 Bb5|Ruy López|The bishop leans on the knight that guards e5.
e4 e5 Nf3 Nc6 Bc4|Italian Game|The bishop eyes f7, the weakest point near Black’s king.
e4 e5 Nf3 Nc6 Bc4 Nf6|Two Knights Defence|Black counterattacks the e4 pawn.
e4 e5 Nf3 Nc6 d4|Scotch Game|White opens the centre straight away.
e4 e5 Nf3 Nf6|Petrov Defence|Black answers an attack with an attack.
e4 e5 Nf3 d6|Philidor Defence|Solid, but it shuts in the dark-squared bishop.
e4 e5 f4|King’s Gambit|White offers a pawn for a fast attack.
e4 e5 Nc3|Vienna Game|Quiet development, with f4 often to follow.
e4 e5 Qh5|Early queen attack|Defend e5 calmly, then chase the queen with developing moves.
e4 c5|Sicilian Defence|Black fights for d4 without copying White.
e4 e6|French Defence|Black prepares d5 with a sturdy pawn chain.
e4 c6|Caro-Kann Defence|Black prepares d5 and keeps the light bishop free.
e4 d5|Scandinavian Defence|Black hits the centre at once.
e4 Nf6|Alekhine Defence|Black invites White’s pawns forward to attack them later.
e4 d6|Pirc Defence|Black lets White build a centre, then chips at it.
e4 g6|Modern Defence|The bishop will press on the centre from g7.
d4 d5|Closed game|A slower fight; the c-pawns usually decide who controls the centre.
d4 d5 c4|Queen’s Gambit|White offers a side pawn to pull Black’s pawn off the centre.
d4 d5 c4 e6|Queen’s Gambit Declined|Black holds the centre firmly.
d4 d5 c4 dxc4|Queen’s Gambit Accepted|Black takes, and White usually wins the pawn back.
d4 d5 c4 c6|Slav Defence|Black holds d5 and keeps the light bishop free.
d4 d5 Bf4|London System|A simple setup that works against almost anything.
d4 Nf6|Indian Defence|Black stops e4 with a piece, not a pawn.
d4 Nf6 c4 g6|King’s Indian setup|Black castles quickly and strikes the centre later.
d4 Nf6 c4 e6 Nc3 Bb4|Nimzo-Indian Defence|The bishop pins the knight that supports e4.
d4 f5|Dutch Defence|Black grabs e4 and aims at the king.`.split('\n').map(r => { const [line, name, idea] = r.split('|'); return { line, name, idea }; }).sort((a, b) => b.line.length - a.line.length);
  const opening = sans => { const g = sans.join(' ') + ' '; return OPEN.find(o => g.startsWith(o.line + ' ')); };

  const PRACTICE = [
    { id: 'full', name: 'Full game', goal: 'Three habits for the start: a pawn in the centre, knights and bishops out, king castled.' },
    { id: 'back', name: 'Mate on the back row', side: 1, fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', goal: 'Black’s own pawns trap the king. Find the checkmate in one.' },
    { id: 'fork', name: 'Knight fork', side: 1, fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w - - 0 1', goal: 'One knight can attack two pieces at once. Win the rook.' },
    { id: 'rooks', name: 'Two-rook ladder', side: 1, fen: '4k3/8/8/8/8/8/R6R/4K3 w - - 0 1', goal: 'One rook guards a row while the other gives check. Walk the king off the board.' },
    { id: 'queen', name: 'Queen checkmate', side: 1, fen: '8/8/4k3/8/8/8/3QK3/8 w - - 0 1', goal: 'Shrink the king’s box with the queen, then bring your own king to help. Watch out for stalemate.' },
    { id: 'pawn', name: 'Turn a pawn into a queen', side: 1, fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'Lead with your king, not the pawn.' },
    { id: 'scholar', name: 'Stop the four-move mate', side: -1, fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', goal: 'White threatens Qxf7, checkmate. Find a defence, then punish the early queen.' }
  ];
  /* "knight to c3", for people who do not read notation yet */
  const plain = m => E.flag(m) === 2 ? 'castle' : `${nm(E.at(E.from(m)))} ${isCap(m) ? 'takes on' : 'to'} ${E.name(E.to(m))}`;
  return { plain, mateThreat, NAMES, HOW, WORTH, LABEL, PRACTICE, chance, points, inMate, net, wins, threats, why, grade, review, opening, isCap, nm, cap, list };
}
if (typeof module !== 'undefined') module.exports = ChessCoach;
