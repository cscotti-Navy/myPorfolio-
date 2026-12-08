/* 3D chess board used by chess.html.
   Board3D draws a game and moves its pieces; the page around it supplies the controls.
   Uses three.js, loaded from a CDN the first time a board is made. */
(function () {
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- game data: positions after every move ---------- */
  function sq(name) { return (name.charCodeAt(0) - 97) + 8 * (name.charCodeAt(1) - 49); }
  function parseFen(fen) {
    const [rows, turn] = fen.split(' ');
    const pieces = []; let id = 0;
    rows.split('/').forEach((row, i) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { f += +ch; continue; }
        pieces.push({ id: id++, type: ch.toLowerCase(), white: ch === ch.toUpperCase(), sq: (7 - i) * 8 + f });
        f++;
      }
    });
    return { pieces, whiteFirst: turn === 'w' };
  }
  function prepare(game) {
    const { pieces, whiteFirst } = parseFen(game.fen);
    const where = {}; pieces.forEach(p => { where[p.id] = p.sq; });
    const frames = [{ ...where }];
    const steps = [];
    for (const m of game.moves) {
      const from = sq(m.uci.slice(0, 2)), to = sq(m.uci.slice(2, 4));
      const mover = pieces.find(p => where[p.id] === from);
      const taken = pieces.find(p => where[p.id] === to);
      if (taken) where[taken.id] = null;
      where[mover.id] = to;
      frames.push({ ...where });
      steps.push({ from, to, mover: mover.id, taken: taken ? taken.id : null, san: m.san });
    }
    return { ...game, pieces, whiteFirst, frames, steps };
  }

  /* ---------- piece shapes ---------- */
  function lathe(THREE, pts) {
    return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  }
  const BASE = [[0, 0], [0.36, 0], [0.36, 0.05], [0.32, 0.09], [0.31, 0.13], [0.24, 0.18]];
  function pieceMesh(THREE, type, material) {
    const g = new THREE.Group();
    const add = (geo, y = 0, x = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    if (type === 'k') {
      add(lathe(THREE, [...BASE, [0.18, 0.3], [0.13, 0.62], [0.12, 0.76], [0.21, 0.8], [0.21, 0.84], [0.13, 0.87], [0.17, 0.99], [0.18, 1.03], [0, 1.05]]));
      add(new THREE.BoxGeometry(0.06, 0.24, 0.06), 1.15);
      add(new THREE.BoxGeometry(0.17, 0.06, 0.06), 1.17);
    } else if (type === 'r') {
      add(lathe(THREE, [...BASE, [0.2, 0.3], [0.19, 0.5], [0.25, 0.56], [0.27, 0.59], [0.27, 0.72], [0, 0.72]]));
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        const m = add(new THREE.BoxGeometry(0.15, 0.1, 0.1), 0.77, Math.cos(a) * 0.19, Math.sin(a) * 0.19);
        m.rotation.y = -a;
      }
    } else if (type === 'b') {
      add(lathe(THREE, [...BASE, [0.16, 0.3], [0.1, 0.56], [0.19, 0.6], [0.19, 0.63], [0.1, 0.66], [0.15, 0.75], [0.15, 0.82], [0.09, 0.93], [0.03, 0.98], [0, 0.98]]));
      add(new THREE.SphereGeometry(0.05, 16, 12), 1.01);
    } else if (type === 'n') {
      add(lathe(THREE, [...BASE, [0.22, 0.26], [0.22, 0.3], [0, 0.3]]));
      const s = new THREE.Shape();
      s.moveTo(-0.2, 0); s.lineTo(0.2, 0); s.bezierCurveTo(0.22, 0.25, 0.12, 0.4, 0.16, 0.58);
      s.bezierCurveTo(0.17, 0.66, 0.08, 0.74, 0.0, 0.76); s.lineTo(-0.04, 0.84); s.lineTo(-0.09, 0.74);
      s.bezierCurveTo(-0.2, 0.7, -0.3, 0.6, -0.34, 0.5); s.lineTo(-0.3, 0.44); s.bezierCurveTo(-0.2, 0.46, -0.12, 0.44, -0.1, 0.38);
      s.bezierCurveTo(-0.2, 0.3, -0.24, 0.15, -0.2, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3, curveSegments: 16 });
      geo.translate(0, 0, -0.1);
      const head = add(geo, 0.28);
      head.rotation.y = -Math.PI / 2;
    }
    return g;
  }

  /* ---------- the board surface, drawn once to a canvas ---------- */
  function boardTexture(THREE) {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d');
    const border = 64, s = (1024 - 2 * border) / 8;
    x.fillStyle = '#3B2A20'; x.fillRect(0, 0, 1024, 1024);
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      x.fillStyle = (r + f) % 2 ? '#EDE3CC' : '#6E8C7D';
      x.fillRect(border + f * s, border + (7 - r) * s, s, s);
    }
    x.strokeStyle = '#C8A456'; x.lineWidth = 3; x.strokeRect(border - 6, border - 6, 1024 - 2 * border + 12, 1024 - 2 * border + 12);
    x.fillStyle = '#E3C98E'; x.font = '34px "EB Garamond", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      x.fillText('abcdefgh'[i], border + (i + 0.5) * s, 1024 - border / 2);
      x.fillText(String(i + 1), border / 2, border + (7 - i + 0.5) * s);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  const BOARD_SIZE = 9; // 8 squares plus the border
  const pos3 = (s) => ({ x: (s % 8) - 3.5, z: 3.5 - Math.floor(s / 8) });

  /* ---------- Board3D ---------- */
  function Board3D(host) {
    this.host = host; this.ply = 0; this.game = null; this.dirty = true;
    this.view = { theta: 0, phi: 0.86 };
    this.ready = this.load();
  }
  Board3D.prototype.load = async function () {
    try {
      const THREE = await import(THREE_URL);
      this.T = THREE;
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer = r;
      this.host.querySelectorAll('.loading').forEach(n => n.remove());
      this.host.appendChild(r.domElement);
      const scene = this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
      scene.add(new THREE.HemisphereLight(0xfff4e2, 0x2a3a34, 1.15));
      const sun = new THREE.DirectionalLight(0xffffff, 2.3);
      sun.position.set(5, 11, 6); sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
      sun.shadow.bias = -0.0008; scene.add(sun);
      const top = new THREE.MeshStandardMaterial({ map: boardTexture(THREE), roughness: 0.75 });
      const wood = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.6 });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SIZE, 0.35, BOARD_SIZE), [wood, wood, top, wood, wood, wood]);
      slab.position.y = -0.175; slab.receiveShadow = true; scene.add(slab);
      const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      const tile = new THREE.PlaneGeometry(1, 1); tile.rotateX(-Math.PI / 2);
      this.marks = [glow(0xC8A456, 0.45), glow(0xC8A456, 0.6)].map(m => { const t = new THREE.Mesh(tile, m); t.position.y = 0.004; t.visible = false; scene.add(t); return t; });
      const ring = new THREE.RingGeometry(0.3, 0.46, 40); ring.rotateX(-Math.PI / 2);
      this.checkRing = new THREE.Mesh(ring, glow(0x9E1B32, 0.85)); this.checkRing.position.y = 0.006; this.checkRing.visible = false; scene.add(this.checkRing);
      this.mats = {
        w: new THREE.MeshStandardMaterial({ color: 0xF1E8D6, roughness: 0.42 }),
        b: new THREE.MeshStandardMaterial({ color: 0x2B2420, roughness: 0.32, metalness: 0.05 })
      };
      this.bindOrbit();
      new ResizeObserver(() => this.resize()).observe(this.host);
      this.resize();
      if (this.game) this.place();
      this.loop();
      return true;
    } catch (err) {
      this.host.insertAdjacentHTML('beforeend', '<p class="board-fail">The 3D board needs WebGL and an internet connection to load. The moves are still listed beside it.</p>');
      return false;
    }
  };
  Board3D.prototype.resize = function () {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h || !this.renderer) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.baseRadius = 18.5 * Math.max(1, 1.05 / Math.max(w / h, 0.5));
    this.camera.updateProjectionMatrix(); this.aim();
  };
  Board3D.prototype.aim = function () {
    if (!this.camera) return;
    const { theta, phi } = this.view, radius = this.baseRadius || 16;
    this.camera.position.set(radius * Math.sin(phi) * Math.sin(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.cos(theta));
    this.camera.lookAt(0, -1.1, 0); this.dirty = true;
  };
  Board3D.prototype.resetView = function () {
    this.dragged = false; this.view.phi = 0.86;
    if (this.game) this.view.theta = this.game.whiteFirst ? 0 : Math.PI; // look from the attacker's side
    this.aim();
  };
  Board3D.prototype.bindOrbit = function () {
    const el = this.renderer.domElement; let last = null;
    el.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
      this.view.theta -= dx * 0.008; this.view.phi = Math.max(0.15, Math.min(1.3, this.view.phi - dy * 0.006));
      this.dragged = true; this.aim();
    });
    const end = () => { last = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };

  /* Show a game ({fen, moves:[{uci, san}]}) from its start. */
  Board3D.prototype.setGame = function (game) {
    const flip = !this.game || this.game.whiteFirst !== prepare(game).whiteFirst;
    this.game = prepare(game); this.ply = 0;
    if (!this.dragged || flip) { this.view.theta = this.game.whiteFirst ? 0 : Math.PI; this.dragged = false; }
    if (this.scene) { this.place(); this.aim(); }
  };
  Board3D.prototype.go = function (n) {
    const g = this.game; if (!g) return;
    n = Math.max(0, Math.min(g.steps.length, n));
    if (n === this.ply) return;
    const forward = n === this.ply + 1;
    this.ply = n;
    if (!this.scene) return;
    forward && !calm ? this.animate(g.steps[n - 1]) : this.place();
  };
  Board3D.prototype.place = function () {
    const T = this.T, g = this.game;
    if (this.meshes) this.meshes.forEach(m => this.scene.remove(m));
    this.meshes = g.pieces.map(p => { const m = pieceMesh(T, p.type, p.white ? this.mats.w : this.mats.b); if (!p.white) m.rotation.y = Math.PI; this.scene.add(m); return m; });
    const frame = g.frames[this.ply];
    g.pieces.forEach((p, i) => {
      const m = this.meshes[i], s = frame[p.id];
      m.visible = s !== null;
      if (s !== null) { const q = pos3(s); m.position.set(q.x, 0, q.z); }
    });
    this.tween = null; this.decorate(); this.dirty = true;
  };
  Board3D.prototype.moverIsWhite = function (i) { const g = this.game; return g.whiteFirst ? i % 2 === 0 : i % 2 === 1; };
  Board3D.prototype.decorate = function () {
    const g = this.game, n = this.ply, step = n ? g.steps[n - 1] : null;
    this.marks.forEach(m => { m.visible = !!step; });
    if (step) [step.from, step.to].forEach((s, i) => { const q = pos3(s); this.marks[i].position.set(q.x, 0.004, q.z); });
    const san = step ? step.san : '';
    const kingIdx = step ? g.pieces.findIndex(p => p.type === 'k' && p.white !== this.moverIsWhite(n - 1)) : -1;
    this.checkRing.visible = /[+#]/.test(san) && kingIdx >= 0;
    if (this.checkRing.visible) { const q = pos3(g.frames[n][g.pieces[kingIdx].id]); this.checkRing.position.set(q.x, 0.006, q.z); }
    this.fallen = san.endsWith('#') && kingIdx >= 0 ? this.meshes[kingIdx] : null;
    if (this.fallen) { this.fallen.rotation.z = calm || !this.tween ? 1.25 : 0; this.fallT = performance.now(); }
  };
  Board3D.prototype.animate = function (step) {
    const g = this.game;
    const i = g.pieces.findIndex(p => p.id === step.mover);
    const m = this.meshes[i], a = pos3(step.from), b = pos3(step.to);
    const lift = g.pieces[i].type === 'r' || g.pieces[i].type === 'b' ? 0.18 : 0.5;
    const taken = step.taken === null ? null : this.meshes[g.pieces.findIndex(p => p.id === step.taken)];
    this.tween = { m, a, b, lift, taken, t0: performance.now(), dur: 420 };
    this.decorate();
  };
  Board3D.prototype.loop = function () {
    const tick = (now) => {
      requestAnimationFrame(tick);
      const tw = this.tween;
      if (tw) {
        const t = Math.min(1, (now - tw.t0) / tw.dur), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        tw.m.position.set(tw.a.x + (tw.b.x - tw.a.x) * e, Math.sin(Math.PI * t) * tw.lift, tw.a.z + (tw.b.z - tw.a.z) * e);
        if (tw.taken) { tw.taken.scale.setScalar(Math.max(0.001, 1 - e)); if (t === 1) tw.taken.visible = false; }
        if (t === 1) { this.tween = null; if (this.fallen) this.fallT = now; }
        this.dirty = true;
      } else if (this.fallen && this.fallen.rotation.z < 1.25) {
        const t = Math.min(1, (now - this.fallT) / 700);
        this.fallen.rotation.z = 1.25 * t * t; this.fallen.position.y = 0.12 * Math.sin(Math.PI * t * 0.5);
        this.dirty = true;
      }
      if (this.dirty) { this.renderer.render(this.scene, this.camera); this.dirty = false; }
    };
    requestAnimationFrame(tick);
  };

  window.Board3D = Board3D;
  window.Board3D.prepare = prepare;
})();
