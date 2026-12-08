/* Binds the pages in #pages into a book and turns them.
   Wide screens show two pages at a time; phones show one.
   Turn pages with the arrows, the arrow keys, a swipe, or a page corner.
   Contents links (#chapter-1 and so on) flip straight to that page. */
(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const book = document.getElementById('book');
  const desk = document.getElementById('desk');
  const where = document.getElementById('where');
  const prevBtn = document.getElementById('prev');
  const nextBtn = document.getElementById('next');
  const source = [...document.querySelectorAll('#pages > .pg')];
  const TURN_MS = 950;
  const startHash = location.hash.slice(1);

  let mode = null, pages = [], leaves = [], cur = 0, run = null;

  /* ---------- size and binding ---------- */
  function layout() {
    // Leave room for the side arrows on wide screens, and the arrow bar on phones.
    const wide = desk.clientWidth >= 900 && desk.clientHeight >= 480;
    const W = desk.clientWidth - (wide ? 140 : 16), H = desk.clientHeight - (wide ? 52 : 80);
    const next = wide ? 'spread' : 'single';
    let pw, ph;
    if (next === 'spread') { pw = Math.min(W / 2, H * 0.72); ph = pw / 0.72; }
    else { pw = Math.min(W, 600, H * 0.74); ph = Math.min(H, pw * 1.85); }
    book.style.setProperty('--pw', Math.floor(pw) + 'px');
    book.style.setProperty('--ph', Math.floor(ph) + 'px');
    document.documentElement.style.setProperty('--bookw', Math.floor(next === 'spread' ? 2 * pw : pw) + 'px');
    if (next !== mode) { const keep = visiblePages()[0] || source[0]; mode = next; bind(); show(indexFor(keep), true); }
  }

  function face(page, side) {
    const f = document.createElement('div');
    f.className = 'face ' + side;
    if (page) {
      f.appendChild(page);
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'corner';
      c.setAttribute('aria-label', side === 'front' ? 'Turn the page' : 'Turn back a page');
      c.addEventListener('click', side === 'front' ? next : prev);
      f.appendChild(c);
    } else f.classList.add('blank-back');
    return f;
  }

  function bind() {
    book.classList.toggle('single', mode === 'single');
    pages = source.filter(p => mode === 'spread' || p.dataset.only !== 'spread');
    book.textContent = ''; leaves = [];
    const step = mode === 'spread' ? 2 : 1;
    for (let k = 0; k < pages.length; k += step) {
      const leaf = document.createElement('div');
      leaf.className = 'leaf';
      leaf.appendChild(face(pages[k], 'front'));
      leaf.appendChild(face(mode === 'spread' ? pages[k + 1] : null, 'back'));
      book.appendChild(leaf); leaves.push(leaf);
    }
  }

  /* cur = how many leaves have been turned */
  function indexFor(page) {
    const i = Math.max(0, pages.indexOf(page));
    return mode === 'spread' ? (i % 2 ? (i + 1) / 2 : i / 2) : i;
  }
  const last = () => (mode === 'spread' ? leaves.length : leaves.length - 1);

  function visiblePages() {
    if (!leaves.length) return [];
    if (mode === 'single') return [pages[cur]];
    return [cur > 0 ? pages[2 * cur - 1] : null, cur < leaves.length ? pages[2 * cur] : null].filter(Boolean);
  }

  /* ---------- drawing the current state ---------- */
  function show(n, instant) {
    cur = Math.max(0, Math.min(last(), n));
    if (instant) book.querySelectorAll('.leaf').forEach(l => { l.style.transition = 'none'; });
    leaves.forEach((l, i) => {
      l.classList.toggle('flipped', i < cur);
      if (!l.dataset.moving) l.style.zIndex = i < cur ? i + 1 : leaves.length * 2 - i;
    });
    // A closed book sits centred on the desk.
    let shift = 0;
    if (mode === 'spread') shift = cur === 0 ? -25 : cur === leaves.length ? 25 : 0;
    if (instant) book.style.transition = 'none';
    book.style.transform = shift ? `translateX(${shift}%)` : '';
    book.classList.toggle('at-start', shift < 0); book.classList.toggle('at-end', shift > 0);
    if (instant) { void book.offsetWidth; book.style.transition = ''; book.querySelectorAll('.leaf').forEach(l => { l.style.transition = ''; }); }
    settle();
  }

  function settle() {
    const vis = visiblePages();
    book.querySelectorAll('.face').forEach(f => {
      const on = vis.some(p => p.parentNode === f);
      f.inert = !on; f.setAttribute('aria-hidden', String(!on));
    });
    const main = vis[vis.length - 1] || vis[0];
    where.textContent = main ? main.dataset.label : '';
    prevBtn.disabled = cur === 0; nextBtn.disabled = cur === last();
    // Keep the address pointing at the section being read.
    let id = 'cover';
    for (let i = pages.indexOf(vis[vis.length - 1]); i >= 0; i--) if (pages[i].dataset.id) { id = pages[i].dataset.id; break; }
    if (location.hash.slice(1) !== id) { try { history.replaceState(null, '', '#' + id); } catch (e) {} }
  }

  /* ---------- turning ---------- */
  function turn(dir) {
    const target = cur + dir;
    if (target < 0 || target > last()) return false;
    const leaf = leaves[dir > 0 ? cur : cur - 1];
    leaf.dataset.moving = '1';
    leaf.style.zIndex = 900 + (turn.count = (turn.count || 0) + 1) % 90;
    setTimeout(() => { delete leaf.dataset.moving; show(cur, false); }, calm ? 0 : TURN_MS);
    show(target, calm);
    return true;
  }
  function next() { stopRun(); turn(1); }
  function prev() { stopRun(); turn(-1); }
  function stopRun() { clearInterval(run); run = null; }
  function goTo(n) {
    stopRun();
    if (calm) return show(n, true);
    if (n === cur) return;
    const dir = n > cur ? 1 : -1;
    turn(dir);
    if (n !== cur) run = setInterval(() => { if (cur === n || !turn(dir)) stopRun(); }, 110);
  }

  function goToHash(instant, hash) {
    const id = decodeURIComponent(hash === undefined ? location.hash.slice(1) : hash);
    const page = source.find(p => p.dataset.id === id);
    if (!page) return false;
    const n = indexFor(page);
    instant ? show(n, true) : goTo(n);
    return true;
  }

  /* ---------- input ---------- */
  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { next(); e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { prev(); e.preventDefault(); }
  });
  let start = null;
  desk.addEventListener('pointerdown', e => {
    start = e.target.closest('button, a') ? null : [e.clientX, e.clientY];
  });
  desk.addEventListener('pointerup', e => {
    if (!start) return;
    const dx = e.clientX - start[0], dy = e.clientY - start[1]; start = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) dx < 0 ? next() : prev();
  });
  source[0].querySelector('.closed-cover').addEventListener('click', () => { if (cur === 0) next(); });
  window.addEventListener('hashchange', () => goToHash(false));

  /* Click a figure to see it full size */
  const zoom = document.createElement('dialog');
  zoom.className = 'zoom';
  zoom.innerHTML = '<img alt=""><p></p><button type="button">Close</button>';
  document.body.appendChild(zoom);
  zoom.addEventListener('click', () => zoom.close());
  book.addEventListener('click', e => {
    const img = e.target.closest('figure img');
    if (!img || img.hasAttribute('data-nozoom') || !zoom.showModal) return;
    zoom.querySelector('img').src = img.src; zoom.querySelector('img').alt = img.alt;
    zoom.querySelector('p').textContent = (img.closest('figure').querySelector('figcaption')?.textContent || '').replace(/^(Fig\. [\d.]+)/, '$1 ');
    zoom.showModal();
  });

  /* ---------- start ---------- */
  new ResizeObserver(layout).observe(desk);
  layout();
  if (!startHash || startHash === 'cover' || !goToHash(true, startHash)) {
    show(0, true);
    let seen = false;
    try { seen = !!sessionStorage.getItem('book-opened'); sessionStorage.setItem('book-opened', '1'); } catch (e) {}
    if (!seen && !calm) setTimeout(() => { if (cur === 0) next(); }, 1300);
  }
})();
