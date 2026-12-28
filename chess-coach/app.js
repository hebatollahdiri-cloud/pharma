{
  const E = ChessEngine(), C = ChessCoach(E), $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = v => v > 99 && v < 100 ? 99 : v > 0 && v < 1 ? 1 : Math.round(v);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'chess-coach-v1', TIME = 1100;

  // ---- pieces, drawn here: one shape, one shaded half, a few details
  const base = '<path class="o" d="M10 39h28a3 3 0 0 1 3 3v3H7v-3a3 3 0 0 1 3-3z"/>';
  const SHAPE = [null,
    ['M24 7a8 8 0 0 1 5 14.200c0 8 3 11 6 17.800H13c3-6.800 6-9.800 6-17.800A8 8 0 0 1 24 7z', ''],
    ['M13 39c0-9 9-11 9-18l-7 4c-4 2-7-1-7-4l8-9 2-8 6 4c10 1 14 10 14 18 0 6-1 9-1 13z', '<circle class="d" cx="20" cy="15" r="1.900"/><path class="l" d="M30 13c4 4 5 9 4 15"/>'],
    ['M24 2.500a3 3 0 0 1 2.200 5C32 12 35 17 35 22c0 4-2 6-5 8l4 9H14l4-9c-3-2-5-4-5-8 0-5 3-10 8.800-14.500a3 3 0 0 1 2.200-5z', '<path class="l" d="M28 14l-6 8M18 30h12"/>'],
    ['M11 7h6v4h4V7h6v4h4V7h6v11l-5 4v10l4 7H12l4-7V22l-5-4z', '<path class="l" d="M16 22h16M16 32h16"/>'],
    ['M24 5a3 3 0 0 1 1.500 5.500L31 21l5-9.500a3 3 0 1 1 4 1.500l-6 19 2 7H12l2-7-6-19a3 3 0 1 1 4-1.500L17 21l5.500-10.500A3 3 0 0 1 24 5z', '<path class="l" d="M14 32h20"/>'],
    ['M22 2h4v4h4v4h-4v5c7-5 16-2 16 5 0 5-5 8-7 13l1 6H12l1-6c-2-5-7-8-7-13 0-7 9-10 16-5v-5h-4V6h4z', '<path class="l" d="M13 33h22M24 17v11"/>']];
  $('defs').innerHTML = SHAPE.map((s, i) => s && `<clipPath id="h${i}"><path d="M27 0h21v48H27z"/></clipPath>` + [1, -1].map(c => {
    const [fill, edge, det, sh] = c > 0 ? ['#fff', '#1d1a3d', '#1d1a3d', '#c9c4fa'] : ['#2b2759', '#12102b', '#ffd95e', '#17143a'];
    const paint = x => x.replace(/class="o"/g, `fill="${fill}" stroke="${edge}" stroke-width="2.400" stroke-linejoin="round"`).replace(/class="d"/g, `fill="${det}"`).replace(/class="l"/g, `fill="none" stroke="${det}" stroke-width="2" stroke-linecap="round"`);
    return `<symbol id="p${c * i}" viewBox="0 0 48 48">${paint(`<path class="o" d="${s[0]}"/>`)}<path d="${s[0]}" fill="${sh}" clip-path="url(#h${i})"/><path d="${s[0]}" fill="none" stroke="${edge}" stroke-width="2.400" stroke-linejoin="round"/>${paint(s[1] + base)}</symbol>`;
  }).join('')).join('');
  const art = p => `<svg viewBox="0 0 48 48"><use href="#p${p}"/></svg>`;

  // ---- state
  let G, view = null, sel = -1, pick = 0, asked = false, flipped = false, busy = false, run = 0, shown = '', levelBusy = null;
  const an = {}; // analysis of the position after n moves
  const fresh = (o = {}) => ({ start: 'full', fen: E.START, level: '1', me: 1, hints: '1', moves: [], info: [], ch: [], ...o });
  const friend = () => G.level === 'friend';
  const human = () => friend() || E.side === G.me;
  const pov = () => friend() ? 1 : G.me; // whose chances the bar shows
  const sideName = c => c > 0 ? 'White' : 'Black';
  const goTo = n => { E.load(G.fen); for (let i = 0; i < n; i++) E.make(G.moves[i]); };
  const early = () => E.full < 12 && G.start === 'full';
  const here = () => G.moves.length;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch {} };

  // ---- engine worker, with a same-page fallback
  let W = null, waiting = null, serial = 0;
  const spawn = () => {
    try {
      const src = `const E=(${ChessEngine})();onmessage=e=>{const{id,fen,moves,ms}=e.data;E.load(fen);moves.forEach(E.make);postMessage({id,r:E.analyse(ms)})}`;
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = e => { if (waiting && e.data.id === waiting.id) { const f = waiting.ok; waiting = null; f(e.data.r); } };
      w.onerror = () => { W = null; if (waiting) { const x = waiting; waiting = null; setTimeout(() => x.ok(local(x.job))); } };
      return w;
    } catch { return null; }
  };
  const local = j => { const X = ChessEngine(); X.load(j.fen); j.moves.forEach(X.make); return X.analyse(500); };
  function think() {
    const job = { id: ++serial, fen: G.fen, moves: G.moves.slice(), ms: TIME };
    if (waiting && W) { W.terminate(); W = spawn(); }
    return new Promise(ok => { if (W) { waiting = { id: job.id, ok, job }; W.postMessage(job); } else setTimeout(() => ok(local(job)), 30); });
  }

  const chanceFor = (score, mover) => { // from the bar's point of view
    const c = C.chance(score, E.canWin(mover), E.canWin(-mover));
    return mover === pov() ? c : { w: c.l, d: c.d, l: c.w };
  };
  function finalChance() {
    const s = E.status(); if (!s) return null;
    return s === 'mate' ? (E.side === pov() ? { w: 0, d: 0, l: 100 } : { w: 100, d: 0, l: 0 }) : { w: 0, d: 100, l: 0 };
  }

  /* One step of the game: look at the position, coach the player or play the computer's move. */
  async function step() {
    const me = ++run; goTo(here()); const n = here();
    const over = finalChance();
    if (over) { G.ch[n] = over; busy = false; save(); draw(); return; }
    busy = true; draw();
    if (!an[n]) { const r = await think(); if (me !== run) return; an[n] = r; }
    goTo(n);
    G.ch[n] = chanceFor(an[n].moves[0].s, E.side); busy = false; pick = 0; save(); draw();
    if (levelBusy) { const m = levelBusy; levelBusy = null; if (human()) return play(m); }
    if (!human()) { await new Promise(r => setTimeout(r, 450)); if (me === run) { goTo(n); play(choose(an[n].moves)); } }
  }
  function choose(list) { // weaker levels pick lower-ranked moves more often
    const spread = [170, 70, 25, n0() < 8 ? 6 : 0][+G.level], top = list[0].s;
    if (!spread || G.start !== 'full' && +G.level > 1) return list[0].m;
    if (top > 29000 && Math.random() < [.4, .75, 1, 1][+G.level]) return list[0].m;
    const w = list.map(x => Math.exp((Math.max(x.s, -1500) - Math.min(top, 1500)) / spread));
    let r = Math.random() * w.reduce((a, b) => a + b);
    return list[Math.max(0, w.findIndex(x => (r -= x) <= 0))].m;
  }
  const n0 = () => here();

  function play(m, slid) {
    const n = here(); goTo(n);
    if (!an[n]) { levelBusy = m; sel = -1; draw(); return; } // finish looking first, so the move can be graded
    const san = E.san(m), mover = E.side, r = C.review(an[n], m, early());
    G.moves.push(m); G.info[n] = { san, side: mover, ...r }; sel = -1; view = null; asked = false;
    if (!slid) slide(m);
    step();
  }
  function cut(n) { G.moves.length = n; G.info.length = n; G.ch.length = n + 1; Object.keys(an).forEach(k => { if (+k > n) delete an[k]; }); sel = -1; view = null; levelBusy = null; asked = false; step(); }
  function undo() {
    let n = here() - 1; if (n < 0) return;
    if (!friend()) while (n > 0 && G.info[n].side !== G.me) n--;
    if (!friend() && G.info[n].side !== G.me) return;
    cut(n);
  }

  // ---- board
  const board = $('board');
  board.innerHTML = '<div style="display:contents"></div>';
  const cells = []; { const h = board.firstChild; for (let i = 0; i < 64; i++) { const q = document.createElement('button'); q.type = 'button'; h.append(q); cells.push(q); } }
  board.insertAdjacentHTML('beforeend', '<svg id="arrow" viewBox="0 0 8 8" aria-hidden="true"></svg>');
  const at = i => flipped ? (i >> 3) * 16 + 7 - (i & 7) : (7 - (i >> 3)) * 16 + (i & 7);
  const cellOf = s => cells[flipped ? (s >> 4) * 8 + 7 - (s & 7) : (7 - (s >> 4)) * 8 + (s & 7)];
  const live = () => view === null && human() && !E.status() && levelBusy === null;

  function drawBoard() {
    const n = view === null ? here() : view; goTo(n);
    const last = n ? G.moves[n - 1] : 0, can = live(), legal = can ? E.legal() : [], chk = E.inCheck() ? E.king(E.side) : -1;
    const a = view === null ? an[here()] : null, opts = new Map();
    if (sel >= 0) for (const m of legal) if (E.from(m) === sel) { const x = a && a.moves.find(y => y.m === m); if (!opts.has(E.to(m)) || x && x.s > opts.get(E.to(m)).s) opts.set(E.to(m), x || { m }); }
    const help = G.hints === '1' || asked;
    cells.forEach((q, i) => {
      const s = at(i), p = E.at(s), o = opts.get(s);
      q.dataset.s = s; q.tabIndex = i === focus ? 0 : -1;
      q.className = 'sq' + ((s >> 4) + s & 1 ? '' : ' dk') + (last && (E.from(last) === s || E.to(last) === s) ? ' last' : '') + (s === sel ? ' sel' : '') + (s === chk ? ' chk' : '') + (can && p * E.side > 0 ? ' mine' : '');
      let h = p ? art(p) : '', say = E.name(s) + (p ? `, ${sideName(p)} ${C.nm(p)}` : ', empty');
      if (!(i & 7)) h += `<i class="r">${(s >> 4) + 1}</i>`; if (i > 55) h += `<i class="f">${'abcdefgh'[s & 7]}</i>`;
      if (o) {
        if (o.s === undefined || !help) { h += '<b class="dot"></b>'; say += ', can move here'; }
        else { const c = C.chance(o.s, E.canWin(E.side), E.canWin(-E.side)), g = C.grade(a, o.m).q; h += `<b class="${g === 'mistake' || g === 'blunder' ? 'bad' : g === 'soft' ? '' : 'ok'}">${pct(c.w)}%</b>`; say += `, move here for a ${pct(c.w)}% chance to win`; }
      }
      q.innerHTML = h; q.setAttribute('aria-label', say);
    });
    let ar = '';
    if (can && help && a && sel < 0 && a.moves[pick]) {
      const m = a.moves[pick].m, xy = s => flipped ? [7.5 - (s & 7), (s >> 4) + .5] : [(s & 7) + .5, 7.5 - (s >> 4)];
      const [x, y] = xy(E.from(m)), [u, v] = xy(E.to(m)), L = Math.hypot(u - x, v - y), dx = (u - x) / L, dy = (v - y) / L, ex = u - dx * .5, ey = v - dy * .5;
      const d = `M${x + dx * .3} ${y + dy * .3}L${ex} ${ey}`, t = `${u - dx * .08},${v - dy * .08} ${ex - dy * .24},${ey + dx * .24} ${ex + dy * .24},${ey - dx * .24}`;
      ar = `<g opacity=".88"><path d="${d}" stroke="#fff" stroke-width=".24"/><polygon points="${t}" fill="#e8384f" stroke="#fff" stroke-width=".09" stroke-linejoin="round"/><path d="${d}" stroke="#e8384f" stroke-width=".15"/></g>`;
    }
    $('arrow').innerHTML = ar;
  }
  function slide(m) {
    if (calm.matches) return;
    requestAnimationFrame(() => {
      const a = cellOf(E.from(m)).getBoundingClientRect(), q = cellOf(E.to(m)), z = q.getBoundingClientRect(), g = q.querySelector('svg'); if (!g) return;
      g.animate([{ transform: `translate(${a.x - z.x}px,${a.y - z.y}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
      q.style.zIndex = 4; setTimeout(() => { q.style.zIndex = ''; }, 230);
    });
  }

  // ---- panel
  const seq = pv => { // "Nf3 Nc6 Bb5", read from the current position
    const out = []; pv.slice(0, 5).forEach(m => { out.push(E.san(m)); E.make(m); }); pv.slice(0, 5).forEach(() => E.unmake()); return out;
  };
  const foe = () => friend() ? sideName(-E.side) : 'Your opponent';
  function overText() {
    const s = E.status(); if (!s) return '';
    if (s === 'mate') return friend() ? `Checkmate. ${sideName(-E.side)} wins.` : E.side === G.me ? 'Checkmate. Your opponent wins this one.' : 'Checkmate. You win!';
    return { stalemate: 'Draw by stalemate: the side to move is not in check but has no legal move.', material: 'Draw: neither side has enough pieces left to checkmate.', fifty: 'Draw: fifty moves each without a capture or pawn move.', repetition: 'Draw: the same position came up three times.' }[s];
  }
  const slip = i => i && i.drop >= 5 && i.q !== 'only';
  function drawPanel() {
    const n = view === null ? here() : view; goTo(n);
    const info = G.info, over = overText(); let h = '';
    const verdict = (i, who) => `<p><span class="tag ${i.q}">${C.LABEL[i.q]}</span>${i.drop >= 5 ? ` <span class="note">cost ${Math.round(i.drop)} points of winning chance</span>` : ''}</p><p>${who}${esc(i.text)}</p>`;
    if (view !== null) {
      h = n ? `<p class="note">Move ${Math.ceil(n / 2)}, ${sideName(info[n - 1].side)}</p>` + verdict(info[n - 1], '') : '<p>The starting position.</p>';
      h += `<div class="row"><button class="btn" data-do="live">Back to the game</button></div>`;
    } else {
      if (over) h += `<h2>${over}</h2>`;
      const mine = n && (friend() ? info[n - 1] : info[n - 1].side === G.me ? info[n - 1] : info[n - 2]), opp = !friend() && n && info[n - 1].side !== G.me ? info[n - 1] : null;
      if (mine) { h += verdict(mine, friend() ? `${sideName(mine.side)}: ` : 'You: '); if (slip(mine)) h += `<div class="row"><button class="btn" data-do="retry">Take back and try again</button></div>`; }
      if (opp) h += slip(opp) ? `<p><b>Your opponent slipped.</b> ${esc(opp.text)}</p>` : `<p><b>Your opponent:</b> ${esc(opp.text)}</p>`;
      if (!n) h += `<p>${esc(C.PRACTICE.find(p => p.id === G.start).goal)}</p><p class="note">Tap a piece to see where it can go and your chance to win on each square.</p>`;
      if (levelBusy !== null) h += '<p class="note">Checking your move…</p>';
      if (!over && human()) {
        if (E.inCheck()) h += '<p class="warn"><b>You are in check.</b> Move the king, block, or capture the attacker.</p>';
        else {
          const mt = C.mateThreat(), t = mt ? [] : C.threats(), a = an[n], best = a && a.moves[0].s;
          if (mt) h += `<p class="warn"><b>Danger:</b> your opponent threatens checkmate (${C.plain(mt)}). Stop that first.</p>`;
          if (t.length) h += `<p class="warn"><b>Watch out:</b> ${t.slice(0, 2).map(x => `your ${C.nm(x.piece)} on ${E.name(x.t)} can be taken by the ${C.nm(x.by)} on ${E.name(x.from)}`).join(', and ')}.</p>`;
          const w = C.wins().filter(x => a && ['best', 'good'].includes(C.grade(a, x.m).q));
          if (w.length && best < 29000) h += `<p><b>Chance:</b> there is a ${C.nm(E.at(w[0].t) || 1)} to win on ${E.name(w[0].t)}.</p>`;
        }
      }
      if (sel >= 0) h = `<p><b>${C.cap(C.nm(E.at(sel)))}${C.WORTH[Math.abs(E.at(sel))] ? `, worth ${C.WORTH[Math.abs(E.at(sel))]} point${Math.abs(E.at(sel)) > 1 ? 's' : ''}` : ''}</b></p><p>${C.HOW[Math.abs(E.at(sel))]}</p>${G.hints === '1' || asked ? '<p class="note">The number on each square is your chance to win if you move there. Red squares are mistakes.</p>' : ''}`;
      if (over) h += '<div class="row"><button class="btn hot" data-do="new">Play again</button></div>';
    }
    if (h !== shown) { $('bubble').innerHTML = h; shown = h; }

    // suggestions
    const T = $('tips'), a = an[n]; T.hidden = view !== null || !!over;
    if (!T.hidden) {
      const who = friend() ? `${sideName(E.side)} to move` : 'Your best moves';
      if (!human()) T.innerHTML = '<h2>Your opponent is thinking…</h2><p class="note">Try to guess the reply before it comes.</p>';
      else if (G.hints !== '1' && !asked) T.innerHTML = `<h2>${friend() ? who : 'Your move'}</h2><p class="note">Look for checks, captures and threats first.</p><div class="row"><button class="btn" data-do="ask">Show the best moves</button></div>`;
      else if (!a) T.innerHTML = '<h2>Looking at every move…</h2>';
      else T.innerHTML = `<h2>${who}</h2>` + a.moves.slice(0, 3).map((x, i) => {
        const c = C.chance(x.s, E.canWin(E.side), E.canWin(-E.side)), s = seq(x.pv);
        return `<button class="tip" id="tip${i}" data-tip="${i}" aria-pressed="${i === pick}"><strong>${esc(s[0])} <small>${C.plain(x.m)}</small></strong><em>${pct(c.w)}% win</em><span>${C.cap(esc(C.why(x.m, x.s, early())))}.${i === pick && s.length > 1 ? ` <span class="note">Likely next: ${esc(s.slice(1).join(', '))}</span>` : ''}</span></button>`;
      }).join('') + (a.moves.length > 1 && a.moves[1] && C.grade(a, a.moves[1].m).drop >= 10 ? '<p class="note">Only the first one really works here.</p>' : '');
    }

    // chance bar
    const c = G.ch[n] || G.ch[n - 1] || { w: 44, d: 12, l: 44 }, v = [pct(c.w), 0, pct(c.l)]; v[1] = 100 - v[0] - v[2];
    $('k1').textContent = friend() ? 'White wins' : 'You win'; $('k3').textContent = friend() ? 'Black wins' : 'You lose';
    [...$('bar').children].forEach((d, i) => { d.style.flexBasis = v[i] + '%'; d.textContent = v[i] >= 9 ? v[i] + '%' : ''; });
    $('bar').setAttribute('aria-label', `${$('k1').textContent} ${v[0]}%, draw ${v[1]}%, ${$('k3').textContent.toLowerCase()} ${v[2]}%`);

    // history
    $('log').hidden = !here(); $('gt').textContent = friend() ? 'White’s winning chance, move by move' : 'Your winning chance, move by move';
    const keep = $('graph').scrollLeft;
    $('graph').innerHTML = info.map((x, i) => { const k = G.ch[i + 1]; return k ? `<button class="${friend() || x.side === G.me ? x.q : ''}" data-ply="${i + 1}" aria-current="${view === i + 1}" aria-label="${esc(x.san)}, ${pct(k.w)}%" title="${esc(x.san)} ${pct(k.w)}%"><span style="height:${k.w}%"></span></button>` : ''; }).join('');
    $('graph').scrollLeft = view === null ? 1e6 : keep;
    const f0 = G.fen.split(' ')[1] === 'b' ? 1 : 0, no = +G.fen.split(' ')[5];
    $('moves').innerHTML = info.map((x, i) => ((i + f0) % 2 === 0 || !i ? `<small>${no + (i + f0 >> 1)}${(i + f0) % 2 ? '…' : '.'}</small>` : '') + `<button class="${x.q}" data-ply="${i + 1}" aria-current="${view === i + 1}">${esc(x.san)}</button>`).join('');
    if (view === null) $('moves').scrollTop = 1e6;

    const o = G.start === 'full' && C.opening(info.slice(0, n).map(x => x.san)), pr = C.PRACTICE.find(p => p.id === G.start);
    $('sub').textContent = G.start !== 'full' ? `${pr.name}. ${pr.goal}` : o && n < 16 ? `${o.name}. ${o.idea}` : friend() ? 'White against Black, coached on every move' : `You play ${sideName(G.me)}`;
    $('undo').disabled = !here() || !friend() && !info.some(x => x.side === G.me);
  }
  let focus = 60;
  const draw = () => { drawBoard(); drawPanel(); goTo(here()); };

  // ---- input
  function tap(s) {
    if (view !== null) { view = null; draw(); return; }
    goTo(here()); if (!live()) return;
    if (sel >= 0 && s !== sel) { const ms = E.legal().filter(m => E.from(m) === sel && E.to(m) === s); if (ms.length) return commit(ms); }
    sel = E.at(s) * E.side > 0 && s !== sel ? s : -1; draw();
  }
  function commit(ms, slid) {
    if (ms.length === 1) return play(ms[0], slid);
    const c = E.side; $('promo').querySelector('.row').innerHTML = ms.map(m => `<button data-m="${m}" aria-label="${C.nm(E.promo(m))}">${art(E.promo(m) * c)}</button>`).join(''); $('promo').showModal();
  }
  $('promo').onclick = e => { const x = e.target.closest('[data-m]'); if (x) { $('promo').close(); play(+x.dataset.m); } };
  let drag = null, ate = false;
  board.addEventListener('pointerdown', e => {
    ate = false; const q = e.target.closest('.sq'); if (!q || !q.classList.contains('mine') || e.button) return;
    drag = { s: +q.dataset.s, x: e.clientX, y: e.clientY, g: null, w: q.offsetWidth };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.g) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      goTo(here()); if (!live()) { drag = null; return; }
      if (sel !== drag.s) { sel = drag.s; draw(); }
      drag.g = document.createElement('div'); drag.g.id = 'ghost'; drag.g.style.width = drag.w + 'px'; drag.g.innerHTML = art(E.at(drag.s)); document.body.append(drag.g);
      const o = cellOf(drag.s).querySelector('svg'); if (o) o.style.opacity = .25;
    }
    drag.g.style.left = e.clientX - drag.w / 2 + 'px'; drag.g.style.top = e.clientY - drag.w / 2 + 'px';
  });
  const drop = e => {
    const d = drag; drag = null; if (!d || !d.g) return;
    d.g.remove(); ate = true; setTimeout(() => { ate = false; }, 60);
    const q = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
    goTo(here()); const ms = q && live() ? E.legal().filter(m => E.from(m) === d.s && E.to(m) === +q.dataset.s) : [];
    if (ms.length) commit(ms, true); else draw();
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  board.addEventListener('click', e => { const q = e.target.closest('.sq'); if (q && !ate) { focus = cells.indexOf(q); tap(+q.dataset.s); } });
  board.addEventListener('keydown', e => {
    const d = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (e.key === 'Escape') { sel = -1; draw(); }
    if (!d) return; e.preventDefault(); const f = focus + d;
    if (f < 0 || f > 63 || Math.abs(d) === 1 && f >> 3 !== focus >> 3) return;
    cells[focus].tabIndex = -1; focus = f; cells[f].tabIndex = 0; cells[f].focus();
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tip],[data-ply],[data-do]'); if (!t) return;
    if (t.dataset.tip) { pick = +t.dataset.tip; sel = -1; draw(); $('tip' + pick).focus({ preventScroll: true }); }
    else if (t.dataset.ply) { view = +t.dataset.ply === here() ? null : +t.dataset.ply; sel = -1; draw(); }
    else ({ live: () => { view = null; draw(); }, retry: undo, ask: () => { asked = true; draw(); }, new: open })[t.dataset.do]();
  });
  $('undo').onclick = undo;
  $('flip').onclick = () => { flipped = !flipped; draw(); };

  $('start').innerHTML = C.PRACTICE.map(p => `<option value="${p.id}">${p.id === 'full' ? p.name : 'Practice: ' + p.name}</option>`).join('');
  const fit = () => { const p = C.PRACTICE.find(x => x.id === $('start').value); $('cl').hidden = !!p.side || $('level').value === 'friend'; };
  $('start').onchange = $('level').onchange = fit;
  function open() { $('start').value = G.start; $('level').value = G.level; $('hints').value = G.hints; fit(); $('setup').showModal(); }
  $('new').onclick = open;
  $('form').onsubmit = e => {
    e.preventDefault(); $('setup').close(); if (e.submitter && e.submitter.value === 'no') return;
    const p = C.PRACTICE.find(x => x.id === $('start').value), c = +$('color').value;
    G = fresh({ start: p.id, fen: p.fen || E.START, level: $('level').value, hints: $('hints').value, me: p.side || c || (Math.random() < .5 ? 1 : -1) });
    Object.keys(an).forEach(k => delete an[k]); sel = -1; view = null; asked = false; levelBusy = null; flipped = !friend() && G.me < 0; step();
  };

  function start(d) {
    let s = d && d.G; if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
    G = fresh();
    try { if (s && Array.isArray(s.moves) && C.PRACTICE.some(p => p.id === s.start)) { G = fresh(s); E.load(G.fen); for (const m of G.moves) { if (!E.legal().includes(m)) throw 0; E.make(m); } } } catch { G = fresh(); }
    flipped = !friend() && G.me < 0; W = spawn(); step();
  }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ G }));
  hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
