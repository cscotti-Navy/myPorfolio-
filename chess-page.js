/* The endgame board page: picks an ending, a starting position and an attacker,
   shows that game on the 3D board, and compares the attackers. */
{
  const D = window.CHESS_COMPARE;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FIG = { K: '♔', R: '♖', B: '♗', N: '♘' };
  const HASH = { KRK: 'rook', KBNK: 'bishop-knight' };
  const attackers = D.attackers.some(a => a.id === 'mine') ? D.attackers : [...D.attackers, { id: 'mine', name: 'My evolved player', pending: true }];

  const state = { ending: 'KRK', pos: 0, who: 'perfect', ply: 0, timer: null };
  const board = new window.Board3D($('board'));

  const ending = () => D.endings[state.ending];
  const featured = () => ending().featured[state.pos];
  const game = () => featured().games[state.who];
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  function failText(result) {
    if (result === 'Repetition') return 'Draw by repetition';
    if (result === 'Piece lost') return state.ending === 'KRK' ? 'Lost the rook' : 'Lost a piece';
    if (result === 'Stalemate') return 'Stalemate';
    return 'No mate in 50 moves';
  }
  function resultText(g, perfect) {
    if (!g.mateIn) return failText(g.result);
    const extra = g.mateIn - perfect;
    return `Mate in ${g.mateIn}` + (extra > 0 ? `, ${plural(extra, 'move')} slower` : '');
  }

  /* ---------- panel ---------- */
  function renderPanel() {
    document.querySelectorAll('#endings button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ending === state.ending)));
    $('positions').innerHTML = ending().featured.map((f, i) =>
      `<button type="button" data-pos="${i}" aria-pressed="${i === state.pos}">${esc(f.title)}</button>`).join('');
    const perfect = featured().games.perfect.mateIn;
    $('best').textContent = `With perfect play, ${state.ending === 'KRK' ? 'White' : 'Black'} mates in ${perfect} moves from here.`;
    $('rows').innerHTML = attackers.map(a => {
      const g = featured().games[a.id];
      if (!g) return `<button type="button" class="row" disabled><span class="who">${esc(a.name)}</span><span class="res fail">Not trained yet</span><span class="bar"></span></button>`;
      const moves = Math.ceil(g.moves.length / 2);
      const w = Math.min(100, (g.mateIn || moves) / D.maxMoves * 100);
      return `<button type="button" class="row" data-who="${a.id}" aria-pressed="${a.id === state.who}">
        <span class="who">${esc(a.name)}</span><span class="res${g.mateIn ? '' : ' fail'}">${esc(resultText(g, perfect))}</span>
        <span class="bar"><i class="${g.mateIn ? '' : 'fail'}" style="width:${w.toFixed(1)}%"></i></span></button>`;
    }).join('');
    renderSummary();
  }

  function renderSummary() {
    const trials = ending().trials;
    $('summary').tBodies[0].innerHTML = attackers.map(a => {
      if (a.pending || !(a.id in trials[0])) return `<tr><td>${esc(a.name)}</td><td colspan="2" class="note" style="text-align:left">Not trained yet</td></tr>`;
      const mated = trials.filter(t => typeof t[a.id] === 'number');
      const extra = mated.length ? mated.reduce((s, t) => s + t[a.id] - t.perfect, 0) / mated.length : null;
      return `<tr><td>${esc(a.name)}</td>
        <td><div class="meter"><span><i style="width:${mated.length / trials.length * 100}%"></i></span><b>${mated.length} of ${trials.length}</b></div></td>
        <td>${extra === null ? '&ndash;' : extra < 0.05 ? '0' : '+' + extra.toFixed(1)}</td></tr>`;
    }).join('');
  }

  /* ---------- the game on the board ---------- */
  function moverIsWhite(i) { return featured().fen.split(' ')[1] === 'w' ? i % 2 === 0 : i % 2 === 1; }
  function label(i) {
    const white = moverIsWhite(i), whiteFirst = featured().fen.split(' ')[1] === 'w';
    const num = Math.floor((i + (whiteFirst ? 0 : 1)) / 2) + 1;
    return `${num}${white ? '.' : '…'} ${game().moves[i].san}`;
  }
  function renderMoves() {
    const g = game(), whiteFirst = featured().fen.split(' ')[1] === 'w';
    const rows = []; let row = null, n = 1;
    g.moves.forEach((m, i) => {
      const w = moverIsWhite(i);
      if (w || !row) { row = { n: n++, w: null, b: null }; rows.push(row); }
      if (w) row.w = i + 1; else row.b = i + 1;
    });
    const fig = san => esc(san).replace(/^[KRBN]/, c => FIG[c]);
    const cell = k => k ? `<button type="button" data-ply="${k}">${fig(g.moves[k - 1].san)}</button>` : '<span>…</span>';
    $('moves').innerHTML = rows.map(r => `<li><span class="mn">${r.n}.</span>${cell(r.w)}${r.b ? cell(r.b) : ''}</li>`).join('');
    void whiteFirst;
  }
  function endText(g) {
    if (g.mateIn) return 'checkmate.';
    if (g.result === 'Repetition') return 'the same position has come up three times, so the game is drawn.';
    if (g.result === 'Piece lost') return state.ending === 'KRK' ? 'the rook is gone, so mate is impossible.' : 'a piece is gone, so mate is impossible.';
    if (g.result === 'Stalemate') return 'stalemate, so the game is drawn.';
    return 'mate can no longer come within the 50-move limit.';
  }
  function update() {
    const g = game(), total = g.moves.length, n = state.ply;
    const side = featured().fen.split(' ')[1] === 'w' ? 'White' : 'Black';
    $('status').textContent = n === 0 ? `Starting position. ${side} to move.` : `After ${label(n - 1)}` + (n === total ? `: ${endText(g)}` : '');
    $('progress').style.width = (total ? n / total * 100 : 0) + '%';
    const play = document.querySelector('[data-act="play"]');
    play.classList.toggle('playing', !!state.timer); play.setAttribute('aria-label', state.timer ? 'Pause' : 'Play');
    const list = $('moves');
    list.querySelectorAll('[data-ply]').forEach(b => b.classList.toggle('now', +b.dataset.ply === n));
    const cur = list.querySelector('.now');
    if (cur) list.scrollTo({ top: cur.offsetTop - list.clientHeight / 2, behavior: calm ? 'auto' : 'smooth' });
  }
  function go(n) {
    const total = game().moves.length;
    n = Math.max(0, Math.min(total, n));
    if (n === state.ply) return;
    state.ply = n; board.go(n); update();
  }
  function stop() { clearInterval(state.timer); state.timer = null; update(); }
  function play() {
    if (state.ply >= game().moves.length) go(0);
    state.timer = setInterval(() => { if (state.ply >= game().moves.length) stop(); else go(state.ply + 1); }, calm ? 1100 : 750);
    update();
  }
  function load(autoplay) {
    clearInterval(state.timer); state.timer = null; state.ply = 0;
    board.setGame({ fen: featured().fen, moves: game().moves });
    renderPanel(); renderMoves(); update();
    if (autoplay && !calm) play();
  }

  /* ---------- input ---------- */
  $('endings').addEventListener('click', e => {
    const b = e.target.closest('[data-ending]'); if (!b || b.dataset.ending === state.ending) return;
    state.ending = b.dataset.ending; state.pos = 0;
    try { history.replaceState(null, '', '#' + HASH[state.ending]); } catch (err) {}
    load(false);
  });
  $('positions').addEventListener('click', e => {
    const b = e.target.closest('[data-pos]'); if (!b) return;
    state.pos = +b.dataset.pos; load(false);
  });
  $('rows').addEventListener('click', e => {
    const b = e.target.closest('[data-who]'); if (!b) return;
    state.who = b.dataset.who; load(true);
  });
  $('moves').addEventListener('click', e => {
    const b = e.target.closest('[data-ply]'); if (!b) return;
    stop(); go(+b.dataset.ply);
  });
  document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'play') return state.timer ? stop() : play();
    stop();
    if (a === 'start') go(0);
    if (a === 'back') go(state.ply - 1);
    if (a === 'next') go(state.ply + 1);
    if (a === 'end') go(game().moves.length);
    if (a === 'view') board.resetView();
  }));
  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight') { stop(); go(state.ply + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { stop(); go(state.ply - 1); e.preventDefault(); }
    if (e.key === ' ' && !e.target.closest('button, a')) { state.timer ? stop() : play(); e.preventDefault(); }
  });
  window.addEventListener('hashchange', () => {
    const e = Object.keys(HASH).find(k => HASH[k] === location.hash.slice(1));
    if (e && e !== state.ending) { state.ending = e; state.pos = 0; load(false); }
  });

  /* ---------- start ---------- */
  const fromHash = Object.keys(HASH).find(k => HASH[k] === location.hash.slice(1));
  if (fromHash) state.ending = fromHash;
  load(false);
}
