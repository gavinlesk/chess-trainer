{
// ===================================================================
//  Chess Trainer prototype: board, bot, coach chat and three modes
// ===================================================================
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FILES = 'abcdefgh';
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const opp = (c) => (c === 'w' ? 'b' : 'w');
const colorName = (c) => (c === 'w' ? 'White' : 'Black');
const U = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

// ---------------- settings ----------------
const THEMES = {
  green: ['#ebecd0', '#739552', 'Green'], brown: ['#f0d9b5', '#b58863', 'Brown'], blue: ['#dee3e6', '#8ca2ad', 'Blue'],
  purple: ['#efe6f7', '#8f73b3', 'Purple'], icy: ['#dfe9ee', '#7d9fb3', 'Icy sea'], walnut: ['#eed6a8', '#a8774c', 'Walnut'], gray: ['#dddddd', '#9b9b9b', 'Gray'],
  // textured boards: a texture under the whole board, squares tinted on top
  wood: ['rgba(246,214,162,.4)', 'rgba(96,50,18,.62)', 'Dark wood', 'wood', '#6b3d1c', '#f2d7ab'],
  marble: ['rgba(255,255,255,.38)', 'rgba(60,62,68,.62)', 'Marble', 'marble', '#55575c', '#ececec'],
  glass: ['rgba(255,255,255,.2)', 'rgba(4,24,48,.42)', 'Glass', 'glass', '#d6e8f7', '#d6e8f7'],
  metal: ['rgba(235,238,242,.55)', 'rgba(70,76,86,.6)', 'Metal', 'metal', '#3e434b', '#eef0f3']
};
const svgUrl = (body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='512' height='512' preserveAspectRatio='none'>${body}</svg>`).replace(/'/g, '%27')}")`;
const TEX = {
  wood: svgUrl(`<filter id='f'><feTurbulence type='fractalNoise' baseFrequency='0.006 0.11' numOctaves='3' seed='9'/><feColorMatrix values='0 0 0 0 .28  0 0 0 0 .14  0 0 0 0 .04  0 0 0 3.4 -1.45'/></filter><rect width='512' height='512' fill='#b9824c'/><rect width='512' height='512' filter='url(#f)'/>`) + ' center/cover',
  marble: svgUrl(`<filter id='f'><feTurbulence type='turbulence' baseFrequency='0.012' numOctaves='4' seed='4'/><feColorMatrix values='0 0 0 0 .35  0 0 0 0 .35  0 0 0 0 .38  0 0 0 -5 .95'/></filter><rect width='512' height='512' fill='#d9d9dc'/><rect width='512' height='512' filter='url(#f)'/>`) + ' center/cover',
  glass: 'linear-gradient(140deg,#6d97b9 0%,#2c4a66 45%,#4b759a 70%,#1d3248 100%)',
  metal: 'repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 2px,rgba(0,0,0,.05) 2px 4px),linear-gradient(160deg,#c9ced6,#8f969f 40%,#d5d9df 60%,#7d838c)'
};
const PIECESETS = { cburnett: 'Classic', wood: 'Wood', glass: 'Glass', marble: 'Marble', metal: 'Metal', staunty: 'Staunty' };
const STRENGTH = { beginner: [800, 200], intermediate: [1400, 70], advanced: [2000, 25], max: [2700, 0] };
const DEF = { pieces: 'cburnett', theme: 'green', coords: 'inside', notation: 'figurine', highlight: true, legal: true, method: 'both', autoQueen: false, anim: 'default', sound: true, evalbar: true, strength: 'intermediate', coachOn: 'inaccuracy', lineLen: 20, variety: 'balanced' };
// Storage: the Mac app injects window.__nativeStore and saves through a message handler
const Store = {
  get(k) { if (window.__nativeStore) return window.__nativeStore[k] ?? null; try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) {
    if (window.__nativeStore) { window.__nativeStore[k] = v; try { window.webkit.messageHandlers.store.postMessage({ k, v }); } catch (e) {} return; }
    try { localStorage.setItem(k, v); } catch (e) {}
  }
};
let set = { ...DEF };
try { Object.assign(set, JSON.parse(Store.get('ct-settings') || '{}')); } catch (e) {}
if (!PIECESETS[set.pieces]) set.pieces = 'cburnett';
if (!THEMES[set.theme]) set.theme = 'green';
const saveSet = () => Store.set('ct-settings', JSON.stringify(set));
let stats = { solved: 0, streak: 0 };
try { Object.assign(stats, JSON.parse(Store.get('ct-stats') || '{}')); } catch (e) {}
const saveStats = () => Store.set('ct-stats', JSON.stringify(stats));

// ---------------- move classes ----------------
const CLS = {
  book: { label: 'Book', c: '#a88865', s: '≡' }, best: { label: 'Best', c: '#81b64c', s: '★' },
  excellent: { label: 'Excellent', c: '#96bc4b', s: '!' }, good: { label: 'Good', c: '#96af8b', s: '✓' },
  inaccuracy: { label: 'Inaccuracy', c: '#f7c045', s: '?!' }, mistake: { label: 'Mistake', c: '#e58f2a', s: '?' },
  blunder: { label: 'Blunder', c: '#ca3431', s: '??' }
};
const chip = (k) => `<span class="chip" style="background:${CLS[k].c}">${CLS[k].s} ${CLS[k].label}</span>`;
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-3000, Math.min(3000, cp)))) - 1);
const fmtEval = (l) => {
  if (!l) return '0.0';
  if (l.mate !== null && l.mate !== undefined) return (l.mate > 0 ? '' : '−') + 'M' + Math.abs(l.mate);
  const v = l.cp / 100;
  return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
};
const FIG = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' };
const fmtSan = (san) => set.notation === 'figurine' ? esc(san).replace(/^[KQRBN]/, (p) => `<span class="fig">${FIG[p]}\uFE0E</span>`) : esc(san);

// sans → "5.Nf3 Nc6 6.O-O"
function fmtLine(fen, sans) {
  const p = fen.split(' ');
  let n = +p[5], w = p[1] === 'w', out = [];
  sans.forEach((s, i) => {
    if (w) out.push(n + '.' + s); else out.push((i === 0 ? n + '...' : '') + s);
    if (!w) n++; w = !w;
  });
  return out.join(' ');
}
function pvSans(fen, pv, max = 8) {
  const g = new Chess(fen), out = [];
  for (const u of pv.slice(0, max)) { const m = g.move(U(u)); if (!m) break; out.push(m.san); }
  return out;
}
const sanOf = (fen, uci) => { const m = new Chess(fen).move(U(uci)); return m ? m.san : uci; };

// ---------------- sound ----------------
const Snd = {
  ctx: null,
  play(type) {
    if (!set.sound) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const c = this.ctx, t = c.currentTime;
      const knock = (at, freq, vol, len) => {
        const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4;
        const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2; g.gain.value = vol;
        src.connect(f).connect(g).connect(c.destination); src.start(t + at);
      };
      const tone = (at, freq, len) => {
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.value = freq; g.gain.setValueAtTime(0.12, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + len);
        o.connect(g).connect(c.destination); o.start(t + at); o.stop(t + at + len);
      };
      if (type === 'move') knock(0, 1500, 2.2, 0.07);
      else if (type === 'capture') { knock(0, 900, 2.6, 0.09); knock(0.035, 1700, 1.6, 0.06); }
      else if (type === 'check') { knock(0, 1500, 2, 0.07); tone(0.02, 880, 0.18); }
      else if (type === 'end') { tone(0, 523, 0.25); tone(0.18, 784, 0.4); }
      else if (type === 'alert') tone(0, 440, 0.2);
    } catch (e) {}
  }
};

// ===================================================================
//  Board
// ===================================================================
const B = {
  el: $('#board'), wrap: $('#boardWrap'), svg: $('#arrows'), orient: 'w', pieces: [], sq: {},
  marks: { last: null, check: null, badge: null }, sel: null, targets: [], arrows: [], userArrows: [], rmarks: new Set(),
  canMove: () => false, onMove: () => {}, dragging: null, pos: {},

  build() {
    this.el.innerHTML = ''; this.sq = {};
    this.wrap.querySelectorAll('.oco').forEach((e) => e.remove());
    for (let i = 0; i < 64; i++) {
      const row = Math.floor(i / 8), col = i % 8;
      const f = this.orient === 'w' ? col : 7 - col, r = this.orient === 'w' ? 8 - row : row + 1;
      const name = FILES[f] + r, d = document.createElement('div');
      d.className = 'sq ' + ((f + r) % 2 ? 'l' : 'd'); d.dataset.sq = name;
      if (set.coords === 'inside') {
        if (col === 0) d.insertAdjacentHTML('beforeend', `<span class="co r">${r}</span>`);
        if (row === 7) d.insertAdjacentHTML('beforeend', `<span class="co f">${FILES[f]}</span>`);
      }
      this.el.appendChild(d); this.sq[name] = d;
    }
    if (set.coords === 'outside') {
      for (let k = 0; k < 8; k++) {
        const r = this.orient === 'w' ? 8 - k : k + 1, f = this.orient === 'w' ? FILES[k] : FILES[7 - k];
        this.wrap.insertAdjacentHTML('beforeend', `<span class="oco" style="left:-14px;top:calc(${k * 12.5}% + 6.25% - 8px)">${r}</span><span class="oco" style="bottom:-18px;left:calc(${k * 12.5}% + 6.25% - 4px)">${f}</span>`);
      }
    }
    document.body.classList.toggle('outside', set.coords === 'outside');
    this.pieces.forEach((p) => { this.el.appendChild(p.el); this.place(p, false); });
    this.paint();
  },
  xy(sq) {
    const f = FILES.indexOf(sq[0]), r = +sq[1];
    return this.orient === 'w' ? [f, 8 - r] : [7 - f, r - 1];
  },
  place(p, anim) {
    const [x, y] = this.xy(p.sq);
    p.el.style.transition = anim && set.anim !== 'none' ? `transform ${{ slow: 0.3, default: 0.18, fast: 0.1 }[set.anim]}s ease` : 'none';
    p.el.style.transform = `translate(${x * 100}%,${y * 100}%)`;
  },
  img: (code) => `url(pieces/${set.pieces}/${code}.svg)`,
  setPosition(fen, anim = true) {
    const g = new Chess(fen), map = {};
    g.board().forEach((row, r) => row.forEach((p, f) => { if (p) map[FILES[f] + (8 - r)] = p.color + p.type.toUpperCase(); }));
    this.pos = map;
    const old = this.pieces, bySq = new Map(old.map((p) => [p.sq, p])), used = new Set(), next = [], todo = [];
    for (const [sq, code] of Object.entries(map)) {
      const o = bySq.get(sq);
      if (o && o.code === code) { used.add(o); next.push(o); } else todo.push([sq, code]);
    }
    const free = old.filter((p) => !used.has(p));
    const dist = (a, b) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(a[1] - b[1]);
    for (const [sq, code] of todo) {
      let best = null, bd = 99;
      for (const o of free) if (!o.taken && o.code === code && dist(o.sq, sq) < bd) { bd = dist(o.sq, sq); best = o; }
      if (best) { best.taken = true; best.sq = sq; this.place(best, anim); next.push(best); }
      else {
        const el = document.createElement('div'); el.className = 'pc'; el.style.backgroundImage = this.img(code);
        const p = { el, sq, code }; this.place(p, false); this.el.appendChild(el); next.push(p);
      }
    }
    free.forEach((o) => { if (!o.taken) o.el.remove(); delete o.taken; });
    this.pieces = next;
    this.sel = null; this.targets = [];
    this.paint();
  },
  refreshImages() { this.pieces.forEach((p) => (p.el.style.backgroundImage = this.img(p.code))); },
  paint() {
    for (const [name, d] of Object.entries(this.sq)) {
      d.classList.remove('hl', 'sel', 'chk', 'rmark', 'hover');
      d.querySelectorAll('.dot,.ring,.hintmk').forEach((e) => e.remove());
    }
    const m = this.marks;
    if (m.last && set.highlight) { this.sq[m.last.from]?.classList.add('hl'); this.sq[m.last.to]?.classList.add('hl'); }
    if (m.check) this.sq[m.check]?.classList.add('chk');
    (m.hint || []).forEach((q) => this.sq[q]?.insertAdjacentHTML('afterbegin', '<i class="hintmk"></i>'));
    if (this.sel) this.sq[this.sel].classList.add('sel');
    if (set.legal) this.targets.forEach((t) => this.sq[t.to].insertAdjacentHTML('beforeend', this.pos[t.to] || t.flags.includes('e') ? '<i class="ring"></i>' : '<i class="dot"></i>'));
    this.rmarks.forEach((s) => this.sq[s].classList.add('rmark'));
    this.wrap.querySelectorAll('.badge').forEach((e) => e.remove());
    if (m.badge && CLS[m.badge.cls]) {
      const [x, y] = this.xy(m.badge.sq), k = CLS[m.badge.cls];
      this.wrap.insertAdjacentHTML('beforeend', `<div class="badge" style="background:${k.c};left:calc(${x * 12.5}% + 12.5% - var(--bs)/22);top:${y * 12.5}%">${k.s}</div>`);
    }
    this.drawArrows();
  },
  drawArrows() {
    const all = [...this.arrows, ...this.userArrows.map((a) => ({ ...a, color: 'rgba(255,170,0,.8)' }))];
    this.svg.innerHTML = all.map((a) => {
      const [x1, y1] = this.xy(a.from).map((v) => v + 0.5), [x2, y2] = this.xy(a.to).map((v) => v + 0.5);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const sx = x1 + ux * 0.25, sy = y1 + uy * 0.25, hx = x2 - ux * 0.42, hy = y2 - uy * 0.42, w = 0.09, hw = 0.24;
      const px = -uy, py = ux;
      const pts = [[sx + px * w, sy + py * w], [hx + px * w, hy + py * w], [hx + px * hw, hy + py * hw], [x2 - ux * 0.08, y2 - uy * 0.08], [hx - px * hw, hy - py * hw], [hx - px * w, hy - py * w], [sx - px * w, sy - py * w]];
      return `<polygon points="${pts.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(' ')}" fill="${a.color}"/>`;
    }).join('');
  },
  sqAt(e) {
    const r = this.el.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    return this.orient === 'w' ? FILES[x] + (8 - y) : FILES[7 - x] + (y + 1);
  },
  pieceAt(sq) { return this.pieces.find((p) => p.sq === sq); },
  select(sq) {
    this.sel = sq;
    this.targets = sq ? curGame().moves({ square: sq, verbose: true }) : [];
    this.paint();
  },
  tryMove(from, to) {
    const legal = this.targets.filter((t) => t.to === to);
    if (!legal.length) return false;
    if (legal[0].flags.includes('p')) {
      if (set.autoQueen) { this.select(null); this.onMove(from, to, 'q'); }
      else this.askPromotion(from, to);
      return true;
    }
    this.select(null); this.onMove(from, to);
    return true;
  },
  askPromotion(from, to) {
    const box = $('#promo'), c = curGame().turn(), [x, y] = this.xy(to);
    const order = ['q', 'n', 'r', 'b'];
    const down = y === 0;
    box.innerHTML = (down ? order : [...order].reverse()).map((p) => `<button type="button" data-p="${p}" aria-label="${NAME[p]}" style="background-image:url(pieces/${set.pieces}/${c}${p.toUpperCase()}.svg)"></button>`).join('');
    box.style.left = x * 12.5 + '%'; box.style.top = down ? '0' : ''; box.style.bottom = down ? '' : '0';
    box.style.display = 'flex';
    box.onclick = (e) => {
      const p = e.target.closest('button')?.dataset.p; if (!p) return;
      box.style.display = 'none'; this.select(null); this.onMove(from, to, p);
    };
  },
  bind() {
    const el = this.el;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      const sq = this.sqAt(e); if (!sq) return;
      $('#promo').style.display = 'none';
      if (e.button === 2) { this.rdown = sq; return; }
      if (e.button !== 0) return;
      if (this.userArrows.length || this.rmarks.size) { this.userArrows = []; this.rmarks.clear(); this.paint(); }
      const p = this.pieceAt(sq), mine = p && this.canMove() && p.code[0] === curGame().turn() && p.code[0] === P.color;
      if (this.sel && this.sel !== sq && set.method !== 'drag' && this.tryMove(this.sel, sq)) return;
      if (mine) {
        const wasSel = this.sel === sq;
        this.select(sq);
        if (set.method !== 'click') {
          this.dragging = { p, sq, x: e.clientX, y: e.clientY, moved: false, wasSel };
          el.setPointerCapture(e.pointerId);
        } else if (wasSel) this.select(null);
      } else if (this.sel) this.select(null);
    });
    el.addEventListener('pointermove', (e) => {
      const d = this.dragging; if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
      d.moved = true;
      const r = el.getBoundingClientRect(), s = r.width / 8;
      d.p.el.classList.add('drag'); d.p.el.style.transition = 'none';
      d.p.el.style.transform = `translate(${((e.clientX - r.left - s / 2) / s) * 100}%,${((e.clientY - r.top - s / 2) / s) * 100}%)`;
      const over = this.sqAt(e);
      Object.values(this.sq).forEach((q) => q.classList.remove('hover'));
      if (over) this.sq[over].classList.add('hover');
    });
    const up = (e) => {
      if (e.button === 2 && this.rdown) {
        const to = this.sqAt(e), from = this.rdown; this.rdown = null;
        if (!to) return;
        if (to === from) { this.rmarks.has(to) ? this.rmarks.delete(to) : this.rmarks.add(to); }
        else {
          const i = this.userArrows.findIndex((a) => a.from === from && a.to === to);
          i >= 0 ? this.userArrows.splice(i, 1) : this.userArrows.push({ from, to });
        }
        this.paint(); return;
      }
      const d = this.dragging; if (!d) return;
      this.dragging = null;
      d.p.el.classList.remove('drag');
      Object.values(this.sq).forEach((q) => q.classList.remove('hover'));
      const to = this.sqAt(e);
      if (d.moved) {
        if (to && to !== d.sq && this.tryMove(d.sq, to)) { d.p.el.style.transition = 'none'; return; }
        this.place(d.p, true); this.paint();
      } else if (d.wasSel) this.select(null);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { if (this.dragging) { this.place(this.dragging.p, true); this.dragging = null; } });
  }
};

function fitBoard() {
  const col = $('#boardCol'), narrow = innerWidth <= 860;
  const ev = set.evalbar ? 34 : 0, out = set.coords === 'outside' ? 18 : 0;
  const w = col.clientWidth - ev - out;
  const h = narrow ? innerHeight - 170 : col.clientHeight - 96 - out;
  const s = Math.max(240, Math.floor(Math.min(w, h, 860) / 8) * 8);
  document.documentElement.style.setProperty('--bs', s + 'px');
}
const ro = new ResizeObserver(fitBoard);
ro.observe($('#boardCol'));

function setEval(line, fen) {
  if (!line) return;
  let cp = line.cp;
  const pct = winPct(cp), t = $('#evalText');
  $('#evalFill').style.height = pct + '%';
  t.textContent = fmtEval(line).replace('+', '').replace('−', '');
  const whiteAhead = cp >= 0;
  t.classList.toggle('top', B.orient === 'w' ? !whiteAhead : whiteAhead);
  t.style.color = whiteAhead ? '#403d39' : '#fff';
}

// ===================================================================
//  Play session (shared by all three modes)
// ===================================================================
const P = {
  game: new Chess(), color: 'w', mode: 'openings', active: false, paused: false, over: false, gen: 0,
  moves: [], startFen: new Chess().fen(), pre: null, hooks: {}, thinking: false, leftBook: false
};

function newSession({ fen, color, hooks, history = [] }) {
  Engine.clear();
  P.gen++;
  P.game = new Chess(fen || undefined);
  P.moves = history.map((s) => { const m = P.game.move(s); return { san: m.san, uci: m.from + m.to + (m.promotion || ''), color: m.color, pre: true, fen: P.game.fen() }; });
  P.startFen = fen || new Chess().fen();
  P.color = color; P.hooks = hooks || {}; P.view = null; P.viewGame = null; P.puzzle = null; disablePending();
  P.active = true; P.paused = false; P.over = false; P.leftBook = false; P.pre = null; P.thinking = false;
  B.orient = color; B.arrows = []; B.userArrows = []; B.rmarks.clear();
  B.marks = { last: null, check: null, badge: null };
  B.build();
  B.setPosition(P.game.fen(), false);
  syncMarks();
  renderBars(); renderMoves(); renderNav();
  nextTurn();
}

function syncMarks(badge) {
  const h = P.game.history({ verbose: true }), last = h[h.length - 1];
  B.marks.last = last ? { from: last.from, to: last.to } : null;
  B.marks.check = null;
  if (P.game.in_check()) {
    const k = P.game.turn() + 'K';
    B.marks.check = Object.keys(B.pos).find((s) => B.pos[s] === k) || null;
  }
  B.marks.badge = badge || null;
  B.paint();
}

const curGame = () => (P.view !== null && P.viewGame ? P.viewGame : P.game);
B.canMove = () => {
  if (!P.active) return false;
  if (P.view !== null) return P.viewGame.turn() === P.color && !P.viewGame.game_over();
  return !P.paused && !P.over && !P.thinking && P.game.turn() === P.color;
};

// ---------- rewinding: view any earlier position, play on from it ----------
const fenAt = (i) => (i === 0 ? P.startFen : P.moves[i - 1].fen);
function viewPly(i) {
  if (!P.active) return;
  const n = P.moves.length;
  i = Math.max(0, Math.min(n, i));
  B.arrows = []; B.select(null); B.marks.hint = null;
  if (i === n) {
    P.view = null; P.viewGame = null;
    B.setPosition(P.game.fen());
    const m = P.moves[n - 1];
    syncMarks(m && m.mine && m.cls ? { sq: m.uci.slice(2, 4), cls: m.cls } : null);
  } else {
    const fen = fenAt(i), m = P.moves[i - 1];
    P.view = i; P.viewGame = new Chess(fen);
    B.setPosition(fen);
    B.marks.last = m ? { from: m.uci.slice(0, 2), to: m.uci.slice(2, 4) } : null;
    B.marks.check = P.viewGame.in_check() ? Object.keys(B.pos).find((s) => B.pos[s] === P.viewGame.turn() + 'K') : null;
    B.marks.badge = m && m.mine && m.cls ? { sq: m.uci.slice(2, 4), cls: m.cls } : null;
    B.paint();
    analyzeNow(fen).then((r) => { if (P.view === i && r.lines[0]) setEval(r.lines[0]); });
  }
  renderMoves(); renderNav(); renderBars();
}
function truncateTo(i) {
  Engine.clear(); P.gen++;
  const g = new Chess(P.startFen);
  P.moves = P.moves.slice(0, i); P.moves.forEach((m) => g.move(m.san));
  P.game = g; P.view = null; P.viewGame = null;
  P.paused = false; P.over = false; P.thinking = false; P.pre = null;
  disablePending(); B.arrows = []; B.marks.hint = null;
  P.hooks.onRewind?.();
  B.setPosition(g.fen(), false); syncMarks();
  renderMoves(); renderBars(); renderNav(); renderControls();
}
function playFromHere() {
  if (P.view === null) return;
  const i = P.view;
  truncateTo(i);
  addMsg('you', i === 0 ? 'Play from the start' : `Play from after ${Math.floor((i - 1) / 2) + 1}${i % 2 ? '.' : '...'}${P.moves[i - 1].san}`);
  nextTurn();
}
const NAVI = {
  first: '<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM18 5v14l-9-7z" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M16 5v14L6 12z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M8 5v14l10-7z" fill="currentColor"/></svg>',
  last: '<svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM6 5v14l9-7z" fill="currentColor"/></svg>'
};
const NAVL = { first: 'First move', prev: 'Previous move', next: 'Next move', last: 'Latest move' };
function navHtml(v, n) {
  return `<div class="navbtns">${Object.keys(NAVI).map((k) => `<button class="btn nb" type="button" data-n="${k}" aria-label="${NAVL[k]}" title="${NAVL[k]}"${(k === 'first' || k === 'prev') && v === 0 || (k === 'next' || k === 'last') && v === n ? ' disabled' : ''}>${NAVI[k]}</button>`).join('')}</div>`;
}
function renderNav() {
  const nb = $('#navbar');
  if (!P.active) { nb.innerHTML = ''; nb.style.display = 'none'; return; }
  const n = P.moves.length, v = P.view ?? n;
  nb.style.display = '';
  nb.innerHTML = navHtml(v, n) + (P.view !== null ? `<button class="btn go" id="pfh" type="button">Play from here</button>` : '');
  nb.querySelector('.navbtns').onclick = (e) => { const k = e.target.closest('button')?.dataset.n; if (k) navStep(k); };
  const pf = $('#pfh'); if (pf) pf.onclick = playFromHere;
}
function navStep(k) {
  const n = P.moves.length, v = P.view ?? n;
  viewPly({ first: 0, prev: v - 1, next: v + 1, last: n }[k]);
}
function disablePending() {
  P.pendingMsg?.querySelectorAll('.acts button:not([data-keep="1"])').forEach((b) => (b.disabled = true));
  P.pendingMsg = null;
}

function playSound(m) {
  if (P.game.in_checkmate() || P.game.in_draw() || P.game.in_stalemate()) Snd.play('end');
  else if (P.game.in_check()) Snd.play('check');
  else Snd.play(m.captured ? 'capture' : 'move');
}

function makeMove(m, cls) {
  const fenBefore = P.game.fen();
  const mv = P.game.move(m);
  if (!mv) return null;
  P.moves.push({ san: mv.san, uci: mv.from + mv.to + (mv.promotion || ''), color: mv.color, cls, fenBefore, fen: P.game.fen(), mine: mv.color === P.color });
  B.marks.hint = null;
  P.view = null; P.viewGame = null;
  B.setPosition(P.game.fen());
  syncMarks(cls && mv.color === P.color ? { sq: mv.to, cls } : null);
  playSound(mv);
  renderMoves(); renderBars(); renderNav();
  return mv;
}

function undoLast() {
  P.game.undo(); P.moves.pop(); P.gen++;
  B.setPosition(P.game.fen()); syncMarks(); renderMoves(); renderBars(); renderNav();
}

function gameResult() {
  const g = P.game;
  if (g.in_checkmate()) return { type: 'mate', winner: opp(g.turn()) };
  if (g.in_stalemate()) return { type: 'draw', why: 'stalemate' };
  if (g.in_threefold_repetition()) return { type: 'draw', why: 'threefold repetition' };
  if (g.insufficient_material()) return { type: 'draw', why: 'insufficient material' };
  if (g.in_draw()) return { type: 'draw', why: 'the 50-move rule' };
  return null;
}

function nextTurn() {
  if (!P.active) return;
  const res = gameResult();
  if (res) { P.over = true; renderBars(); P.hooks.onEnd?.(res); renderControls(); return; }
  if (P.hooks.lineDone?.()) { P.over = true; renderBars(); P.hooks.onLineDone?.(); renderControls(); return; }
  renderBars();
  if (P.game.turn() === P.color) playerTurn(); else botTurn();
}

function analyzeNow(fen, multipv = 1) { return Engine.analyze(fen, { depth: 13, time: 1100, multipv }); }

function playerTurn() {
  const fen = P.game.fen(), gen = P.gen;
  P.pre = analyzeNow(fen, 1);
  P.pre.then((r) => { if (gen === P.gen && P.view === null && r.lines[0]) setEval(r.lines[0], fen); });
}

async function botTurn(postAnalysis) {
  const gen = P.gen, fen = P.game.fen(), t0 = Date.now();
  P.thinking = true; renderBars();
  let move = null, cls = null;
  const book = P.hooks.bookMoves?.();
  if (book && book.length) {
    move = pickWeighted(book).san; cls = 'book';
  }
  let ana = postAnalysis && postAnalysis.fen === fen ? postAnalysis : null;
  if (!move) {
    ana = ana || (await Engine.analyze(fen, { depth: 12, time: 1000, multipv: 3 }));
    if (gen !== P.gen) return;
    move = chooseBotMove(ana, P.game.turn());
  }
  const wait = 450 - (Date.now() - t0);
  if (wait > 0) await sleep(wait);
  if (gen !== P.gen) return;
  P.thinking = false;
  const mv = makeMove(cls === 'book' ? move : U(move), cls);
  if (!mv) { addMsg('coach', 'The bot could not find a move.'); return; }
  P.gen++;
  P.hooks.afterBotMove?.(mv);
  nextTurn();
}

function pickWeighted(list) {
  const total = list.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const x of list) { r -= x.w; if (r <= 0) return x; }
  return list[0];
}

function chooseBotMove(ana, c) {
  if (!ana.lines.length) {
    const ms = P.game.moves({ verbose: true });
    const m = ms[Math.floor(Math.random() * ms.length)];
    return m.from + m.to + (m.promotion || '');
  }
  const slack = STRENGTH[set.strength][1];
  const sc = (l) => (c === 'w' ? l.cp : -l.cp);
  const best = sc(ana.lines[0]);
  const ok = ana.lines.filter((l) => best - sc(l) <= slack);
  return pickWeighted(ok.map((l, i) => ({ uci: l.uci, w: [5, 2, 1][i] || 1 }))).uci;
}

// ---------- the player's move: book check, engine check, coach ----------
B.onMove = async (from, to, promotion) => {
  if (!B.canMove()) return;
  if (P.puzzle) { puzzleMove(from, to, promotion); return; }
  if (P.view !== null) truncateTo(P.view);
  disablePending();
  const fenBefore = P.game.fen();
  const preP = P.pre && P.pre.then ? P.pre : analyzeNow(fenBefore);
  const sansBefore = P.game.history();
  const mv = makeMove({ from, to, promotion: promotion || 'q' });
  if (!mv) return;
  const ply = P.moves.length - 1;
  B.arrows = []; B.paint();
  P.gen++;
  const gen = P.gen, every = set.coachOn === 'every';

  // Openings: book moves and leaving the opening's defining moves
  let isBook = false, note = '';
  if (P.hooks.bookFor) {
    const cands = P.hooks.bookFor(sansBefore);
    isBook = cands.some((c) => c.san === mv.san);
    if (!isBook) {
      const dev = P.hooks.baseDeviation?.(sansBefore, mv.san);
      if (dev) { deviationMsg(dev, cands, mv, { ply, fenBefore }); P.leftBook = true; proceed(null); return; }
      if (!P.leftBook && P.hooks.inBookBefore?.(sansBefore)) { P.leftBook = true; note = 'This leaves the book, so the bot answers with engine moves from here.'; }
    }
    if (isBook && !every) { markLast('book'); P.hooks.afterBookMove?.(); P.gen++; nextTurn(); return; }
  }

  P.thinking = true; renderBars();
  const pre = await preP;
  if (gen !== P.gen) return;
  const fenAfter = P.game.fen();
  const terminal = gameResult();
  const post = terminal ? terminalAnalysis(fenAfter, terminal) : await Engine.analyze(fenAfter, { depth: 12, time: 1100, multipv: 3 });
  if (gen !== P.gen) return;
  P.thinking = false;
  let { cls, drop } = classify(pre, post, mv);
  const played = mv.from + mv.to + (mv.promotion || '');
  const isBest = cls === 'best' || (!!pre.lines[0] && played === pre.lines[0].uci);
  const rawDrop = drop;
  if (isBook) { cls = 'book'; drop = 0; }
  P.moves[P.moves.length - 1].drop = drop;
  markLast(cls);
  if (post.lines[0]) setEval(post.lines[0], fenAfter);
  if (isBook) P.hooks.afterBookMove?.();

  const ctx = { fenBefore, fenAfter, mv, pre, post, cls, isBest, rawDrop, note, ply };
  if (every || shouldStop(cls)) coachMsg(ctx);
  else if (note) addMsg('coach', `<b>${esc(mv.san)}</b> ${chip(cls)} ${note}`);
  proceed(post);
};

function proceed(post) {
  P.gen++;
  if (gameResult() || P.hooks.lineDone?.()) { nextTurn(); return; }
  botTurn(post);
}

const BAD = ['inaccuracy', 'mistake', 'blunder'];
function coachMsg(ctx) {
  const { mv, pre, post, cls, isBest } = ctx, bad = BAD.includes(cls);
  if (bad) Snd.play('alert');
  const words = { book: 'is a book move', best: 'is the best move', excellent: 'is an excellent move', good: 'is a good move', inaccuracy: 'is an inaccuracy', mistake: 'is a mistake', blunder: 'is a blunder' }[cls];
  let txt = `${chip(cls)} <b>${fmtSan(mv.san)}</b> ${words}`;
  if (post.terminal?.type === 'mate') txt += ' — checkmate!';
  else if (post.terminal?.type === 'draw') txt += `. It ends the game in a draw by ${post.terminal.why}.`;
  else txt += bad ? `. The evaluation goes from <b>${fmtEval(pre.lines[0])}</b> to <b>${fmtEval(post.lines[0])}</b>.` : ` (${fmtEval(post.lines[0])}).`;
  if (ctx.note) txt += ' ' + ctx.note;
  const noBest = isBest || !pre.lines[0];
  const msg = addMsg('coach', txt, [
    { label: 'Explain', keep: true, fn: (bubble, btn) => { btn.disabled = true; bubble.insertAdjacentHTML('beforeend', bad ? explainMistake(ctx) : explainGood(ctx)); scrollChat(); } },
    { label: 'Redo', go: bad, fn: () => retract(ctx, 'Redo') },
    { label: 'Best move', disabled: noBest, title: isBest ? 'You played the best move' : '', fn: () => {
      if (!retract(ctx, 'Best move')) return;
      const u = pre.lines[0].uci;
      B.marks.hint = [u.slice(0, 2), u.slice(2, 4)]; B.paint();
      const bm = addMsg('coach', `${chip('best')} The best move is highlighted on the board: move the highlighted piece to the highlighted square. Here’s why it’s the best move:<div class="explain bb"><p class="hint">Analysing the position…</p></div>`);
      bestBreakdown(ctx.fenBefore, pre.lines[0], mv, post).then((html) => { const el = bm.querySelector('.bb'); if (el) { el.outerHTML = html || '<div class="explain"><p class="hint">No further notes.</p></div>'; scrollChat(); } });
    } }
  ]);
  P.pendingMsg = msg;
}

// Take back the player's move and anything played after it (the bot's reply), so they can move again.
function retract(ctx, label) {
  const m = P.moves[ctx.ply];
  if (!P.active || !m || m.fenBefore !== ctx.fenBefore) return false;
  addMsg('you', label);
  truncateTo(ctx.ply);
  nextTurn();
  return true;
}

function markLast(cls) {
  const m = P.moves[P.moves.length - 1]; m.cls = cls;
  syncMarks({ sq: m.uci.slice(2, 4), cls }); renderMoves();
}

function terminalAnalysis(fen, res) {
  const cp = res.type === 'mate' ? (res.winner === 'w' ? 10000 : -10000) : 0;
  return { fen, lines: [{ uci: '', cp, mate: res.type === 'mate' ? 0 : null, pv: [] }], terminal: res };
}

function classify(pre, post, mv) {
  const best = pre.lines[0];
  const played = mv.from + mv.to + (mv.promotion || '');
  if (!best || !post.lines[0]) return { cls: 'good', drop: 0 };
  const sign = mv.color === 'w' ? 1 : -1;
  const before = winPct(sign * best.cp), after = winPct(sign * post.lines[0].cp);
  const drop = Math.max(0, before - after);
  if (played === best.uci || (post.terminal && post.terminal.type === 'mate')) return { cls: 'best', drop: 0 };
  // in a won mating ending, a slower mate still counts as fine
  const cls = drop <= 1.5 ? 'excellent' : drop <= 5 ? 'good' : drop <= 11 ? 'inaccuracy' : drop <= 22 ? 'mistake' : 'blunder';
  return { cls, drop };
}
const shouldStop = (cls) => ({ blunder: ['blunder'], mistake: ['mistake', 'blunder'], inaccuracy: ['inaccuracy', 'mistake', 'blunder'] }[set.coachOn] || []).includes(cls);

function deviationMsg(dev, cands, mv, ctx) {
  Snd.play('alert');
  const msg = addMsg('coach', `<b>${esc(mv.san)}</b> isn't part of the ${esc(dev.name)}. ${esc(dev.text)} The bot answers with engine moves from here.`, [
    { label: 'Redo', go: true, fn: () => retract(ctx, 'Redo') },
    { label: 'Book move', fn: () => {
      if (!retract(ctx, 'Book move')) return;
      const ms = cands.map((c) => new Chess(P.game.fen()).move(c.san)).filter(Boolean);
      B.marks.hint = [...new Set(ms.flatMap((m) => [m.from, m.to]))]; B.paint();
      addMsg('coach', `The book move${ms.length > 1 ? 's are' : ' is'} <b>${ms.map((m) => fmtSan(m.san)).join('</b> or <b>')}</b>, highlighted on the board.`);
    } }
  ]);
  P.pendingMsg = msg;
}

// ---------- explanations ----------
function flipTurn(fen) { const p = fen.split(' '); p[1] = opp(p[1]); p[3] = '-'; return p.join(' '); }
function capturesOn(fen, sq, byColor) {
  const f = fen.split(' ')[1] === byColor ? fen : flipTurn(fen);
  return new Chess(f).moves({ verbose: true }).filter((m) => m.to === sq && m.captured);
}
function defended(fen, sq, owner) {
  const g = new Chess(fen.split(' ')[1] === owner ? fen : flipTurn(fen));
  g.remove(sq); g.put({ type: 'n', color: opp(owner) }, sq);
  return g.moves({ verbose: true }).some((m) => m.to === sq);
}
function material(fen) {
  let s = 0;
  new Chess(fen).board().forEach((r) => r.forEach((p) => { if (p) s += (p.color === 'w' ? 1 : -1) * VAL[p.type]; }));
  return s;
}
function isPassed(g, sq, c) {
  const f = FILES.indexOf(sq[0]), r = +sq[1];
  for (let df = -1; df <= 1; df++) for (let rr = 1; rr <= 8; rr++) {
    if (f + df < 0 || f + df > 7) continue;
    if (c === 'w' ? rr <= r : rr >= r) continue;
    const p = g.get(FILES[f + df] + rr);
    if (p && p.type === 'p' && p.color !== c) return false;
  }
  return true;
}
function features(fen, uci) {
  const g = new Chess(fen), c = g.turn(), m = g.move(U(uci));
  if (!m) return [];
  const after = g.fen(), out = [], pieceCount = after.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
  if (g.in_checkmate()) return ['delivers checkmate'];
  if (m.flags.includes('k') || m.flags.includes('q')) out.push('castles, getting the king safe and connecting the rooks');
  if (m.promotion) out.push(`promotes to a ${NAME[m.promotion]}`);
  if (m.captured) out.push(`takes the ${NAME[m.captured]} on ${m.to}${defended(after, m.to, opp(c)) ? '' : ' and it can’t be taken back'}`);
  if (m.san.includes('+')) out.push('gives check');
  const back = c === 'w' ? '1' : '8';
  if ('nb'.includes(m.piece) && m.from[1] === back && pieceCount > 20) out.push(`develops the ${NAME[m.piece]} toward the centre`);
  if (m.piece === 'p' && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5', 'f4', 'f5'].includes(m.to) && !m.captured && pieceCount > 20) out.push('claims space in the centre');
  const hits = new Chess(flipTurn(after)).moves({ square: m.to, verbose: true })
    .filter((x) => x.captured && x.captured !== 'k' && (VAL[x.captured] > VAL[m.piece] || !defended(after, x.to, opp(c))));
  const uniq = [...new Map(hits.filter((h) => h.captured !== 'p').map((h) => [h.to, h])).values()];
  if (uniq.length >= 2) out.push(`forks the ${uniq.map((h) => NAME[h.captured] + ' on ' + h.to).join(' and the ')}`);
  else if (uniq.length === 1 && !m.captured) out.push(`attacks the ${NAME[uniq[0].captured]} on ${uniq[0].to}`);
  if (pieceCount <= 14) {
    if (m.piece === 'k') out.push('activates the king, which is a strong piece in the endgame');
    if (m.piece === 'p' && isPassed(g, m.to, c)) out.push('pushes the passed pawn closer to promotion');
    if (m.piece === 'r' && !m.captured) out.push('puts the rook on an active square');
  }
  return out;
}
const listJoin = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const lossName = (n) => (n >= 8 ? 'the queen' : n >= 5 ? 'a rook' : n >= 3 ? 'a piece' : n >= 2 ? 'two pawns' : 'a pawn');

function explainGood(ctx, compare) {
  const { fenBefore, fenAfter, mv, pre, post, isBest, cls } = ctx;
  const f = features(fenBefore, mv.from + mv.to + (mv.promotion || ''));
  let h = '';
  if (!compare) {
    h += `<p><b>Why ${esc(mv.san)} works:</b> it ${f.length ? listJoin(f) : 'improves your position without creating weaknesses'}.`;
    if (cls === 'book') h += ' It’s also a book move for this opening.';
    h += '</p>';
    const ref = post.lines[0];
    if (ref && ref.pv && ref.pv.length) h += `<p class="pv">Likely continuation: ${esc(fmtLine(fenAfter, pvSans(fenAfter, ref.pv, 6)))} (${fmtEval(ref)})</p>`;
  }
  if ((!isBest || compare) && pre.lines[0]) {
    const best = pre.lines[0], bs = sanOf(fenBefore, best.uci), fb = features(fenBefore, best.uci);
    h += `<p><b>${compare ? 'Why ' + esc(bs) + ' is the engine’s pick' : 'Engine’s top choice: ' + esc(bs) + ' (' + fmtEval(best) + ')'}:</b> it ${fb.length ? listJoin(fb) : 'is a little more precise'}.${!isBest ? ` ${ctx.rawDrop <= 5 ? 'The difference from ' + esc(mv.san) + ' is small, so your move is perfectly fine.' : 'It’s noticeably stronger than ' + esc(mv.san) + ', even though your move is playable.'}` : ''}</p>`;
    h += `<p class="pv">Engine line: ${esc(fmtLine(fenBefore, pvSans(fenBefore, best.pv, 6)))}</p>`;
  }
  return `<div class="explain">${h}</div>`;
}

const MOVE_THEMES = [
  ['delivers checkmate', () => 'delivers checkmate on the spot'],
  ['castles', () => 'gets your king to safety'],
  ['promotes', () => 'promotes a pawn'],
  ['takes', (g) => (g >= 2 ? 'wins material' : 'makes a useful capture')],
  ['gives check', () => 'gives check'],
  ['forks', () => 'attacks two pieces at once'],
  ['attacks', () => 'creates a direct threat'],
  ['develops', () => 'develops a piece'],
  ['claims space', () => 'grabs space in the centre'],
  ['activates the king', () => 'activates your king'],
  ['pushes the passed pawn', () => 'pushes a passed pawn'],
  ['puts the rook', () => 'activates a rook']
];
function explainMistake(ctx) {
  const { fenBefore, fenAfter, mv, pre, post } = ctx;
  const c = mv.color, sign = c === 'w' ? 1 : -1;
  const best = pre.lines[0], ref = post.lines[0];
  if (!best || !ref) return '<div class="explain"><p>The engine couldn’t finish analysing this one — try Redo and compare.</p></div>';
  const bestPv = pvSans(fenBefore, best.pv, 6);
  const gBest = new Chess(fenBefore); bestPv.forEach((x) => gBest.move(x));
  const gain = sign * (material(gBest.fen()) - material(fenBefore));

  // 1. what's wrong with the move played
  let p1 = `<p><b>What’s wrong with ${esc(mv.san)}:</b> `;
  if (post.terminal?.type === 'draw') {
    p1 += post.terminal.why === 'stalemate'
      ? 'it’s stalemate: the defending king isn’t in check but has no legal move, so the game is drawn on the spot. Always check that the lone king has a square before you take its last one away.</p>'
      : `it allows a draw by ${post.terminal.why}.</p>`;
  } else {
    const refPv = pvSans(fenAfter, ref.pv, 6), refSan = refPv[0];
    const n = Math.min(refPv.length - (refPv.length % 2), 6);
    const gRef = new Chess(fenAfter); refPv.slice(0, n).forEach((x) => gRef.move(x));
    const lost = -sign * (material(gRef.fen()) - material(fenAfter));
    const hung = !defended(fenAfter, mv.to, c) && capturesOn(fenAfter, mv.to, opp(c)).length && mv.piece !== 'p';
    const reasons = [];
    if (ref.mate && Math.sign(ref.mate) === -sign) reasons.push(`it allows ${colorName(opp(c))} a forced mate in ${Math.abs(ref.mate)}, starting with ${refSan}`);
    else {
      if (hung) reasons.push(`it leaves your ${NAME[mv.piece]} on ${mv.to} undefended`);
      if (lost >= 1) reasons.push(`after ${refSan}${n > 1 ? ' and the moves that follow' : ''} you end up ${lossName(lost).replace('the queen', 'a queen')} down`);
      else if (refSan) {
        const rf = features(fenAfter, ref.uci).filter((f) => !f.startsWith('develops') && !f.startsWith('claims'));
        if (rf.length) reasons.push(`it allows ${refSan}, which ${listJoin(rf)}`);
      }
      if (best.mate && Math.sign(best.mate) === sign && !(ref.mate && Math.sign(ref.mate) === sign)) reasons.push('it lets a forced mate slip away');
      else if (best.mate && ref.mate && Math.sign(ref.mate) === sign) reasons.push(`the mate still comes, but it now takes ${Math.abs(ref.mate)} moves instead of ${Math.abs(best.mate)}`);
      const capBest = new Chess(fenBefore).move(U(best.uci));
      if (capBest?.captured && !mv.captured && gain >= 2) reasons.push('it misses a chance to win material');
    }
    if (!reasons.length) reasons.push(`it isn’t a tactical oversight, but it’s slow, and it lets ${colorName(opp(c))} reply ${refSan || 'comfortably'} and take over the initiative`);
    p1 += (reasons.length === 2 ? reasons.join(', and ') : listJoin(reasons)) + `.</p><p class="pv">Likely reply: ${esc(fmtLine(fenAfter, refPv))} (${fmtEval(ref)})</p>`;
  }

  // 2. why a better move exists, described without naming it
  let does;
  if (best.mate && Math.sign(best.mate) === sign) does = [`starts a forced mate in ${Math.abs(best.mate)}`];
  else {
    const fb = features(fenBefore, best.uci);
    does = [...new Set(fb.map((f) => MOVE_THEMES.find(([k]) => f.startsWith(k))).filter(Boolean).map(([, fn]) => fn(gain)))];
    if (!does.length) does = ['improves your position without giving anything away'];
  }
  let p2 = `<p><b>Why there’s a better move:</b> the strongest move here ${listJoin(does.slice(0, 3))}, which keeps the evaluation at <b>${fmtEval(best)}</b> instead of <b>${fmtEval(ref)}</b>.`;
  if (gain >= 2 && !(best.mate && Math.sign(best.mate) === sign)) p2 += ` Played correctly, you come out ${lossName(gain).replace('the ', '')} ahead.`;
  p2 += '</p>';

  // 3. a small hint: which piece to use
  const pc = new Chess(fenBefore).get(best.uci.slice(0, 2));
  const who = !pc ? 'a different piece' : pc.type === 'p' ? 'a pawn move' : pc.type === 'k' ? 'a king move' : `a move with your ${NAME[pc.type]}`;
  const p3 = `<p class="hint"><b>Hint:</b> it’s ${who}. Press <b>Redo</b> to try again, or <b>Best move</b> to see it.</p>`;
  return `<div class="explain">${p1}${p2}${p3}</div>`;
}

// ===================================================================
//  Chat
// ===================================================================
const COACH_AVA = '<div class="ava" style="background:#81b64c"><svg viewBox="0 0 24 24"><path fill="#fff" d="M7 20h10l-.7-2.2c-.6-2.4 0-4.8 1.3-6.8.7-1.2.6-3-.6-4.2C15.7 5.5 13.9 5 12 5.4L11.5 3.5 10.3 6 8.6 7.8 6.8 11.5l.6 1.2 1.8-.6 1.8-1.2c.6 1.2 0 2.4-1.2 3.6z"/></svg></div>';
function addMsg(who, html, actions) {
  const log = $('#chatLog'), d = document.createElement('div');
  d.className = 'msg ' + who;
  d.innerHTML = (who === 'coach' ? COACH_AVA : '') + `<div class="bubble">${html}</div>`;
  const bubble = d.querySelector('.bubble');
  if (actions?.length) {
    const box = document.createElement('div'); box.className = 'acts';
    actions.forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn sm' + (a.go ? ' go' : ''); b.textContent = a.label;
      if (a.keep) b.dataset.keep = '1';
      if (a.disabled) b.disabled = true;
      if (a.title) b.title = a.title;
      b.onclick = () => {
        if (!a.keep) box.querySelectorAll('button:not([data-keep="1"])').forEach((x) => (x.disabled = true));
        a.fn(bubble, b);
      };
      box.appendChild(b);
    });
    bubble.appendChild(box);
  }
  log.appendChild(d); scrollChat();
  return d;
}
const scrollChat = () => { const l = $('#chatLog'); l.scrollTop = l.scrollHeight; };
const clearChat = () => { $('#chatLog').innerHTML = ''; };

// ===================================================================
//  Player bars, move list, panel
// ===================================================================
const PERSON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4" fill="#fff"/><path d="M4 21c1-4.5 4.4-6.5 8-6.5s7 2 8 6.5z" fill="#fff"/></svg>';
const BOT = '<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="11" rx="3" fill="#ddd"/><circle cx="9.5" cy="12" r="1.6" fill="#333"/><circle cx="14.5" cy="12" r="1.6" fill="#333"/><path d="M12 3v4" stroke="#ddd" stroke-width="2"/><circle cx="12" cy="3" r="1.5" fill="#81b64c"/></svg>';

function capsFor(color) {
  const count = (fen) => { const o = {}; fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').split('').forEach((ch) => (o[ch] = (o[ch] || 0) + 1)); return o; };
  const a = count(P.startFen), b = count(P.game.fen());
  const lostCase = color === 'w' ? (t) => t : (t) => t.toUpperCase(); // pieces the opponent lost
  let html = '';
  for (const t of ['p', 'n', 'b', 'r', 'q']) {
    const ch = lostCase(t), n = (a[ch] || 0) - (b[ch] || 0);
    for (let i = 0; i < n; i++) html += `<img alt="" src="pieces/${set.pieces}/${color === 'w' ? 'b' : 'w'}${t.toUpperCase()}.svg">`;
  }
  const mat = material(P.game.fen()) * (color === 'w' ? 1 : -1);
  if (mat > 0) html += `<span>+${mat}</span>`;
  return html;
}

function renderBars() {
  const top = opp(B.orient), bottom = B.orient;
  const info = (c) => {
    if (P.mode === 'review' && !P.active && R.game) {
      const h = R.game.headers, nm = c === 'w' ? h.White : h.Black, el = c === 'w' ? h.WhiteElo : h.BlackElo;
      return { name: nm || colorName(c), rating: el ? `(${el})` : '', ava: PERSON, cls: c === 'w' ? 'you' : 'bot' };
    }
    if (P.mode.startsWith('learn')) return { name: colorName(c), rating: '', ava: c === 'w' ? PERSON : BOT, cls: c === 'w' ? 'you' : 'bot' };
    if (P.mode === 'puzzles' && c !== P.color) return { name: 'Puzzle', rating: '', ava: BOT, cls: 'bot' };
    if (c === P.color) return { name: 'You', rating: '', ava: PERSON, cls: 'you' };
    return { name: 'Coach Bot', rating: `(${STRENGTH[set.strength][0]})`, ava: BOT, cls: 'bot' };
  };
  const status = (c) => {
    if (!P.active) return '';
    if (P.paused) return c === P.color ? 'Waiting for your choice' : '';
    if (P.over) return '';
    if (P.game.turn() !== c) return '';
    return c === P.color ? (P.thinking ? 'Checking…' : 'Your move') : 'Thinking…';
  };
  for (const [id, c] of [['#topBar', top], ['#bottomBar', bottom]]) {
    const i = info(c);
    $(id).innerHTML = `<div class="ava ${i.cls}">${i.ava}</div><div><div class="pname">${esc(i.name)} <span class="prating">${esc(i.rating)}</span></div><div class="caps">${capsFor(c)}</div></div><div class="turn">${status(c)}</div>`;
  }
  $('#boardRow').classList.toggle('flipped', B.orient === 'b');
  renderNav();
}

function renderMoves(navFn, curIdx) {
  const box = $('#moves');
  if (!navFn && P.active) { navFn = (i) => viewPly(i); if (curIdx === undefined && P.view !== null) curIdx = P.view - 1; }
  const list = P.mode === 'review' && !P.active && R.game ? R.game.sans.map((s) => ({ san: s })) : P.moves;
  const startFen = P.mode === 'review' && !P.active && R.game ? R.game.start : P.startFen;
  if (!list.length) { box.innerHTML = ''; return; }
  const parts = startFen.split(' ');
  let n = +parts[5], white = parts[1] === 'w', rows = [], row = null;
  const cur = curIdx ?? list.length - 1;
  list.forEach((m, i) => {
    if (white || !row) { row = { n, w: null, b: null }; rows.push(row); }
    const cell = `<span class="mv${i === cur ? ' cur' : ''}${navFn ? ' nav' : ''}" data-i="${i}">${m.cls ? `<i class="dotc" style="background:${CLS[m.cls].c}" title="${CLS[m.cls].label}"></i>` : ''}${fmtSan(m.san)}</span>`;
    if (white) row.w = cell; else { row.b = cell; if (!row.w) row.w = '<span class="mv">…</span>'; }
    if (!white) n++;
    white = !white;
  });
  box.innerHTML = rows.map((r) => `<div class="mrow"><i>${r.n}.</i>${r.w || ''}${r.b || '<span></span>'}</div>`).join('');
  box.onclick = navFn ? (e) => { const i = e.target.closest('.mv[data-i]')?.dataset.i; if (i !== undefined) navFn(+i + 1); } : null;
  box.querySelector('.cur')?.scrollIntoView({ block: 'nearest' });
}

const ICON = {
  openings: '<svg viewBox="0 0 24 24" fill="none" stroke="#81b64c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5c3-1 5-1 8 1v14c-3-2-5-2-8-1z"/><path d="M20 5c-3-1-5-1-8 1v14c3-2 5-2 8-1z"/></svg>',
  endgames: '<svg viewBox="0 0 24 24" fill="none" stroke="#81b64c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21h6M10 21l.5-6h3l.5 6M8.5 15h7M12 3v4M10 5h4M9.5 7.5h5l-1 7.5h-3z"/></svg>',
  review: '<svg viewBox="0 0 24 24" fill="none" stroke="#81b64c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5M8 12l2 2 4-5"/></svg>',
  learn: '<svg viewBox="0 0 24 24" fill="none" stroke="#81b64c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/><path d="M22 9v6"/></svg>',
  random: '<svg viewBox="0 0 24 24" fill="none" stroke="#81b64c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.3" fill="#81b64c"/><circle cx="16" cy="16" r="1.3" fill="#81b64c"/><circle cx="12" cy="12" r="1.3" fill="#81b64c"/><circle cx="16" cy="8" r="1.3" fill="#81b64c"/><circle cx="8" cy="16" r="1.3" fill="#81b64c"/></svg>',
  puzzles: '<svg viewBox="0 0 24 24" fill="none" stroke="#81b64c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4h-4a2 2 0 1 0-4 0H4v-4a2 2 0 1 0 0-4z"/></svg>'
};
ICON['learn-openings'] = ICON.learn; ICON['learn-endgames'] = ICON.learn;
function head(title, sub) {
  $('#panelHead').innerHTML = `${ICON[P.mode]}<div style="flex:1"><h1>${esc(title)}</h1><small>${sub}</small></div><button class="btn sm" id="flipBtn" type="button" title="Flip board (F)" aria-label="Flip board">⇅</button>`;
  $('#flipBtn').onclick = flip;
}
function flip() { B.orient = opp(B.orient); B.build(); B.setPosition(B.lastFen || P.game.fen(), false); syncMarksSafe(); renderBars(); }
function syncMarksSafe() { if (P.mode === 'review' && !P.active) R.show(R.ply, false); else syncMarks(B.marks.badge); }
function renderControls() { MODES[P.mode].controls(); }
function setModeBox(html, full) { const mb = $('#modeBox'); mb.innerHTML = html; mb.classList.toggle('full', !!full); mb.style.display = html ? '' : 'none'; $('#chatWrap').classList.toggle('hide', !!full); }
const origSetPos = B.setPosition.bind(B);
B.setPosition = (fen, anim) => { B.lastFen = fen; origSetPos(fen, anim); };

// ===================================================================
//  Mode: Openings
// ===================================================================
const O = {
  op: OPENINGS[0], color: 'w', q: '', started: false,
  weight(l) { const v = set.variety; return v === 'main' ? (l.w === 3 ? 9 : l.w === 2 && !l.s ? 4 : 0) : v === 'rare' ? (l.w === 1 ? 3 : 1) : v === 'sharp' ? (l.s ? 4 : 0.3) : l.w; },
  linesFor(sans) { return this.op.lines.filter((l) => { const m = l.m.split(' '); return m.length > sans.length && sans.every((s, i) => m[i] === s); }); },
  bookFor(sans) {
    const map = new Map();
    for (const l of this.linesFor(sans)) {
      const s = l.m.split(' ')[sans.length];
      const e = map.get(s) || { san: s, w: 0, lines: [] };
      e.w += this.weight(l); e.lines.push(l.name); map.set(s, e);
    }
    let arr = [...map.values()];
    if (arr.length && arr.every((x) => x.w === 0)) arr.forEach((x) => (x.w = 1));
    return arr.filter((x) => x.w > 0);
  },
  lineName(sans) {
    const ls = this.op.lines.filter((l) => { const m = l.m.split(' '); return sans.every((s, i) => i >= m.length || m[i] === s) && sans.length <= m.length + 0; });
    const names = [...new Set(ls.map((l) => l.name))];
    return names.length === 1 ? names[0] : null;
  },
  render() {
    P.mode = 'openings';
    if (!this.started) return this.picker();
    this.headLine();
    setModeBox('');
    renderMoves(); this.controls();
  },
  headLine() {
    const sans = P.game.history();
    const name = P.leftBook ? 'Out of book' : this.lineName(sans);
    const ply = sans.length, total = set.lineLen * 2;
    head(this.op.name, `${name ? esc(name) + ' · ' : ''}Move ${Math.min(Math.floor(ply / 2) + 1, set.lineLen)} of ${set.lineLen} · You play ${colorName(this.color)}`);
  },
  picker() {
    head('Practice openings', 'Pick an opening and a side, then play it against the bot');
    const list = OPENINGS.filter((o) => (o.name + ' ' + o.eco + ' ' + o.lines.map((l) => l.name).join(' ')).toLowerCase().includes(this.q.toLowerCase()));
    setModeBox(`<div class="pick">
      <div class="lab">Play as</div>
      <div class="seg" id="sideSeg"><button type="button" data-c="w" class="${this.color === 'w' ? 'on' : ''}"><i class="kb" style="background:#fff"></i>White</button><button type="button" data-c="b" class="${this.color === 'b' ? 'on' : ''}"><i class="kb" style="background:#222"></i>Black</button></div>
      <div class="lab">Bot plays</div>
      <div class="seg" id="varSeg">${[['main', 'Main'], ['balanced', 'Mixed'], ['sharp', 'Sharp'], ['rare', 'Rare']].map(([k, l]) => `<button type="button" data-v="${k}" class="${set.variety === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <input id="search" type="search" placeholder="Search openings" value="${esc(this.q)}" aria-label="Search openings">
      <div class="olist">${list.map((o) => `<button type="button" class="oitem${o === this.op ? ' on' : ''}" data-id="${o.id}"><b>${esc(o.name)}</b><span>${o.eco} · ${o.lines.length} lines</span><em>${esc(fmtLine(new Chess().fen(), o.base.split(' ')))}</em></button>`).join('') || '<p class="hint">No openings match.</p>'}</div>
    </div>`, true);
    $('#sideSeg').onclick = (e) => { const c = e.target.closest('button')?.dataset.c; if (c) { this.color = c; this.picker(); this.preview(); } };
    $('#varSeg').onclick = (e) => { const v = e.target.closest('button')?.dataset.v; if (v) { set.variety = v; saveSet(); this.picker(); } };
    const s = $('#search');
    s.oninput = () => { this.q = s.value; const pos = s.selectionStart; this.picker(); const n = $('#search'); n.focus(); n.setSelectionRange(pos, pos); };
    $('.olist').onclick = (e) => { const id = e.target.closest('.oitem')?.dataset.id; if (id) { this.op = OPENINGS.find((o) => o.id === id); this.forceLine = null; this.picker(); this.preview(); } };
    $('#controls').innerHTML = `<button class="btn go big" id="startBtn" type="button">Start ${esc(this.op.name)}</button>`;
    $('#startBtn').onclick = () => this.start();
    $('#moves').innerHTML = '';
  },
  preview() {
    // show the opening's defining position on the board
    P.active = false; Engine.clear(); P.gen++;
    const g = new Chess(); this.op.base.split(' ').forEach((s) => g.move(s));
    P.game = g; P.startFen = new Chess().fen(); P.color = this.color;
    B.orient = this.color; B.arrows = []; B.build(); B.setPosition(g.fen()); syncMarks(); renderBars();
    analyzeNow(g.fen()).then((r) => r.lines[0] && !P.active && setEval(r.lines[0]));
  },
  start() {
    this.started = true; clearChat();
    const sideTxt = this.color === 'w' ? 'White' : 'Black';
    const fl = this.forceLine;
    addMsg('coach', fl ? `Let’s practise the <b>${esc(fl.name)}</b> (${esc(this.op.name)}). You’re playing <b>${sideTxt}</b>, and the bot sticks to this line while you do. Leave the line and it answers with engine moves.` : `Let’s drill the <b>${esc(this.op.name)}</b>. You’re playing <b>${sideTxt}</b>. The bot will mix ${set.variety === 'main' ? 'the main lines' : set.variety === 'rare' ? 'rarer sidelines' : set.variety === 'sharp' ? 'gambits, sacrifices and sharp lines' : 'main lines and rarer tries'}, and the line ends after move ${set.lineLen}. Take your time — there’s no clock.`);
    const self = this;
    newSession({
      color: this.color,
      hooks: {
        bookFor: (sans) => self.bookFor(sans),
        bookMoves: () => {
          if (P.leftBook) return null;
          const h = P.game.history(), b = self.bookFor(h), fl = self.forceLine;
          if (fl) { const m = fl.m.split(' '); if (m.length > h.length && h.every((x, i) => m[i] === x)) { const f = b.find((x) => x.san === m[h.length]); if (f) return [f]; } }
          return b;
        },
        inBookBefore: (sans) => self.linesFor(sans).length > 0,
        baseDeviation: (sans, san) => {
          const base = self.op.base.split(' ');
          if (sans.length >= base.length || P.leftBook) return null;
          return { name: self.op.name, text: `The ${self.op.name} goes ${fmtLine(new Chess().fen(), base)}. Here the book move is ${base[sans.length]}.` };
        },
        afterBookMove: () => self.noteLine(),
        afterBotMove: (mv) => {
          if (P.moves[P.moves.length - 1].cls === 'book') self.noteLine(true);
          else if (!P.leftBook) { P.leftBook = true; }
          self.headLine();
        },
        lineDone: () => P.game.history().length >= set.lineLen * 2,
        onLineDone: () => self.summary(),
        onRewind: () => {
          const sans = P.game.history();
          P.leftBook = !self.op.lines.some((l) => { const m = l.m.split(' '); return sans.length <= m.length && sans.every((x, i) => m[i] === x); });
          self.announced = self.lineName(sans);
          self.headLine();
        },
        onEnd: (res) => self.finish(res)
      }
    });
    this.announced = null;
    this.render();
  },
  noteLine(byBot) {
    const sans = P.game.history(), name = this.lineName(sans);
    this.headLine();
    if (name && name !== this.announced) {
      this.announced = name;
      const l = this.op.lines.find((x) => x.name === name);
      addMsg('coach', `We’re in the <b>${esc(name)}</b>${l && l.w === 1 ? ' — a rarer line' : l && l.w === 3 ? ' — the main line' : ''}.`);
    }
    if (!this.linesFor(sans).length && !P.leftBook) {
      P.leftBook = true;
      addMsg('coach', 'That’s the end of the book for this line. Keep playing — from here every move is checked by the engine.');
    }
  },
  summary() {
    const key = P.startFen + P.game.history().join(' ');
    if (this.summarised === key) return;
    this.summarised = key;
    const mine = P.moves.filter((m) => m.mine);
    const counts = {}; mine.forEach((m) => { if (m.cls) counts[m.cls] = (counts[m.cls] || 0) + 1; });
    const acc = mine.length ? mine.reduce((s, m) => s + (m.cls === 'book' || m.cls === 'best' ? 100 : Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * (m.drop || 0)) - 3.1669))), 0) / mine.length : 100;
    Snd.play('end');
    addMsg('coach', `<b>Line complete.</b> Accuracy <b>${acc.toFixed(1)}%</b><br>${Object.keys(CLS).filter((k) => counts[k]).map((k) => `${chip(k)} ${counts[k]}`).join(' ')}`, [
      { label: 'New line', go: true, fn: () => this.start() },
      { label: 'Switch side', fn: () => { this.color = opp(this.color); this.start(); } },
      { label: 'Choose opening', fn: () => this.back() }
    ]);
    renderControls();
  },
  finish(res) {
    Snd.play('end');
    addMsg('coach', res.type === 'mate' ? (res.winner === P.color ? '<b>Checkmate — you win!</b> That came fast.' : '<b>Checkmate.</b> The bot found a mate. Try the line again?') : `<b>Draw</b> by ${res.why}.`, [
      { label: 'New line', go: true, fn: () => this.start() }, { label: 'Choose opening', fn: () => this.back() }
    ]);
  },
  back() { this.started = false; this.forceLine = null; P.active = false; Engine.clear(); P.gen++; clearChat(); this.render(); this.preview(); },
  controls() {
    if (!this.started) return;
    $('#controls').innerHTML = `<button class="btn" id="newLine" type="button">New line</button><button class="btn" id="hintBtn" type="button">Hint</button><button class="btn" id="sideBtn" type="button">Switch side</button><button class="btn" id="backBtn" type="button">Openings</button>`;
    $('#newLine').onclick = () => this.start();
    $('#sideBtn').onclick = () => { this.color = opp(this.color); this.start(); };
    $('#backBtn').onclick = () => this.back();
    $('#hintBtn').onclick = () => hint(P.leftBook ? null : this.bookFor(P.game.history()));
  }
};

async function hint(book) {
  if (!B.canMove()) return;
  if (book && book.length) {
    B.arrows = book.map((c) => { const m = new Chess(P.game.fen()).move(c.san); return { from: m.from, to: m.to, color: 'rgba(168,136,101,.9)' }; });
    B.paint();
    addMsg('coach', `Book move${book.length > 1 ? 's' : ''}: <b>${book.map((c) => fmtSan(c.san)).join('</b>, <b>')}</b>${book.length > 1 ? ' — each leads to a different line' : ''}.`);
    return;
  }
  const gen = P.gen, r = await (P.pre || analyzeNow(P.game.fen()));
  if (gen !== P.gen || !r.lines[0]) return;
  const u = r.lines[0].uci;
  B.arrows = [{ from: u.slice(0, 2), to: u.slice(2, 4), color: 'rgba(129,182,76,.9)' }]; B.paint();
  addMsg('coach', `Hint: consider the move on the board, <b>${fmtSan(sanOf(P.game.fen(), u))}</b>.`);
}

// ===================================================================
//  Mode: Endgames
// ===================================================================
const EG = [
  { id: 'kqk', name: 'Queen vs king', lvl: 'Beginner', s: 'Q', w: '', band: [5, 1e9], goal: 'Checkmate the king', tip: 'Use the queen to squeeze the king into a smaller box, a knight’s move away, then walk your king up. Watch out for stalemate.' },
  { id: 'krk', name: 'Rook vs king', lvl: 'Beginner', s: 'R', w: '', band: [5, 1e9], goal: 'Checkmate the king', tip: 'Cut the king off with the rook, bring your king opposite theirs, then check along the edge.' },
  { id: 'kpk', name: 'King and pawn', lvl: 'Beginner', s: 'P', w: '', band: [3, 1e9], goal: 'Promote and checkmate', tip: 'Lead with your king, not the pawn. Take the opposition and keep your king in front of the pawn.' },
  { id: 'kqkp', name: 'Queen vs pawn', lvl: 'Intermediate', s: 'Q', w: 'X', band: [3, 1e9], goal: 'Stop the pawn and mate', tip: 'Check or pin to force the king in front of its pawn, then use the free move to bring your king closer.' },
  { id: 'pawns', name: 'Pawn endgame', lvl: 'Intermediate', s: 'PPP', w: 'PP', band: [1.5, 12], goal: 'Convert the extra pawn', tip: 'Activate your king first, then create a passed pawn — ideally far from the enemy king.' },
  { id: 'rook', name: 'Rook endgame', lvl: 'Intermediate', s: 'RPPP', w: 'RPP', band: [1.2, 5], goal: 'Convert the extra pawn', tip: 'Rooks belong behind passed pawns. Keep your rook active and your king close to the action.' },
  { id: 'minor', name: 'Bishop vs knight', lvl: 'Intermediate', s: 'BPPP', w: 'NPP', band: [1.2, 5], goal: 'Convert the extra pawn', tip: 'With pawns on both wings the bishop is stronger. Fix pawns on its colour and create a passer.' },
  { id: 'krpkr', name: 'Rook and pawn vs rook', lvl: 'Advanced', s: 'RP', w: 'R', band: [2, 1e9], goal: 'Promote and win', tip: 'Shield your king from checks and “build a bridge” with your rook (the Lucena idea).' },
  { id: 'kbbk', name: 'Two bishops', lvl: 'Advanced', s: 'BB', w: '', band: [5, 1e9], goal: 'Checkmate the king', tip: 'Side-by-side bishops make a wall. Push the king to a corner and use your king to take squares.' }
];
const LVL_C = { Beginner: '#81b64c', Intermediate: '#f7c045', Advanced: '#ca3431' };

function randomEndgame(t) {
  for (let tries = 0; tries < 400; tries++) {
    const board = {}, occ = (sq) => board[sq];
    const rnd = (r0, r1, f0 = 0, f1 = 7) => FILES[f0 + Math.floor(Math.random() * (f1 - f0 + 1))] + (r0 + Math.floor(Math.random() * (r1 - r0 + 1)));
    const put = (code, r0, r1, f0, f1) => { for (let i = 0; i < 50; i++) { const s = rnd(r0, r1, f0, f1); if (occ(s)) continue; if ('Pp'.includes(code) && Object.keys(board).some((q) => q[0] === s[0] && board[q] === code)) continue; board[s] = code; return s; } return null; };
    const wk = put('K', 1, 8), bk = put('k', 1, 8);
    const kd = Math.max(Math.abs(wk.charCodeAt(0) - bk.charCodeAt(0)), Math.abs(wk[1] - bk[1]));
    if (kd < 2) continue;
    const multi = t.s.length > 2;
    for (const ch of t.s) {
      if (ch === 'P') put('P', 2, multi ? 5 : 6); else if (ch === 'B' && t.id === 'kbbk' && Object.values(board).includes('B')) {
        const first = Object.keys(board).find((s) => board[s] === 'B');
        const shade = (FILES.indexOf(first[0]) + +first[1]) % 2;
        for (let i = 0; i < 60; i++) { const s = rnd(1, 8); if (!occ(s) && (FILES.indexOf(s[0]) + +s[1]) % 2 !== shade) { board[s] = 'B'; break; } }
      } else put(ch, 1, 8);
    }
    for (const ch of t.w) {
      if (ch === 'P') put('p', 4, 7);
      else if (ch === 'X') { // black pawn one step from promoting, its king nearby
        const f = FILES.indexOf(bk[0]); const s = FILES[Math.max(0, Math.min(7, f + (Math.random() < 0.5 ? -1 : 1)))] + '2';
        if (occ(s) || +bk[1] > 4) { board.bad = 1; break; } board[s] = 'p';
      } else put(ch.toLowerCase(), 1, 8);
    }
    if (board.bad) continue;
    if (t.id === 'kqkp' && Math.max(Math.abs(wk.charCodeAt(0) - bk.charCodeAt(0)), Math.abs(wk[1] - bk[1])) < 4) continue;
    let fen = '';
    for (let r = 8; r >= 1; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = board[FILES[f] + r]; if (p) { if (e) fen += e; e = 0; fen += p; } else e++; } if (e) fen += e; if (r > 1) fen += '/'; }
    const fw = fen + ' w - - 0 1', fb = fen + ' b - - 0 1';
    if (new Chess(fb).in_check()) continue; // black can't be in check with white to move
    const g = new Chess(fw);
    if (g.in_check() || g.game_over() || !g.moves().length) continue;
    return fw;
  }
  return null;
}
function mirrorFen(fen) {
  const [b, , , , h, n] = fen.split(' ');
  const rows = b.split('/').reverse().map((r) => r.replace(/[a-zA-Z]/g, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())));
  return rows.join('/') + ' b - - ' + h + ' ' + n;
}

const EGM = {
  t: null, filter: 'random', color: 'w', fen: null, num: 0, picking: true, busy: false,
  render() {
    P.mode = 'endgames';
    head('Practice endgames', 'Convert won endgames against the bot');
    const t = this.t;
    const card = t ? `<div class="ecard"><div class="ico" style="background:${LVL_C[t.lvl]}">${ICON.endgames.replace('#81b64c', '#fff')}</div><div style="flex:1"><h2>${esc(t.name)}</h2><p>${esc(t.goal)} · ${colorName(this.color)} to move</p></div><span class="tag">${t.lvl}</span></div>` : `<div class="ecard"><div class="ico" style="background:#4b4847">${ICON.endgames.replace('#81b64c', '#fff')}</div><div><h2>Endgame drills</h2><p>Pick a type below or start a random one. Each position is generated fresh and checked by the engine.</p></div></div>`;
    setModeBox(`${card}<div class="stat"><div><b>${stats.solved}</b>solved</div><div><b>${stats.streak}</b>streak</div><div style="margin-left:auto"><label for="egColor">Play as </label><select id="egColor" style="background:#1c1b19;border:1px solid #3c3a37;border-radius:5px;padding:2px 4px"><option value="w">White</option><option value="b">Black</option><option value="r">Random</option></select></div></div>
      ${this.picking ? `<div class="cats">${[{ id: 'random', name: 'Random', lvl: 'Any type' }, ...EG].map((e) => `<button type="button" class="cat${this.filter === e.id ? ' on' : ''}" data-id="${e.id}"><b>${esc(e.name)}</b><span>${e.lvl}</span></button>`).join('')}</div>` : ''}`);
    const sel = $('#egColor'); sel.value = this.colorPref || 'w';
    sel.onchange = () => { this.colorPref = sel.value; };
    $('.cats')?.addEventListener('click', (e) => { const id = e.target.closest('.cat')?.dataset.id; if (id) { this.filter = id; this.next(); } });
    renderMoves(); this.controls();
  },
  async next() {
    if (this.busy) return;
    this.busy = true; this.picking = false;
    const pool = this.filter === 'random' ? EG : EG.filter((e) => e.id === this.filter);
    const pref = this.colorPref || 'w';
    this.color = pref === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : pref;
    P.active = false; Engine.clear(); P.gen++;
    clearChat();
    const wait = addMsg('coach', 'Setting up a position and checking it with the engine…');
    let chosen = null, chosenT = null, fallback = null, fallbackT = null;
    for (let i = 0; i < 10 && !chosen; i++) {
      const t = pool[Math.floor(Math.random() * pool.length)], fen = randomEndgame(t);
      if (!fen) continue;
      const r = await Engine.analyze(fen, { depth: 12, time: 500, multipv: 1 });
      const l = r.lines[0]; if (!l) continue;
      const v = l.cp / 100;
      if (!fallback) { fallback = fen; fallbackT = t; }
      if (v >= t.band[0] && v <= t.band[1] && !(l.mate && l.mate <= 1)) { chosen = fen; chosenT = t; }
    }
    chosen = chosen || fallback; chosenT = chosenT || fallbackT;
    this.busy = false;
    wait.remove();
    if (!chosen) { addMsg('coach', 'Could not generate a position, try again.'); return; }
    this.t = chosenT; this.num++;
    this.fen = this.color === 'w' ? chosen : mirrorFen(chosen);
    this.play();
  },
  play() {
    clearChat();
    const t = this.t;
    addMsg('coach', `<b>${esc(t.name)}</b> — ${esc(t.goal.toLowerCase())}. You’re ${colorName(this.color)}.<br><span style="color:#c3c2c1">Tip: ${esc(t.tip)}</span>`);
    const self = this;
    newSession({ fen: this.fen, color: this.color, hooks: { onEnd: (res) => self.end(res) } });
    this.render();
  },
  end(res) {
    if (res.type === 'mate' && res.winner === P.color) {
      stats.solved++; stats.streak++; saveStats();
      const mine = P.moves.filter((m) => m.mine).length;
      addMsg('coach', `<b>Checkmate — endgame solved</b> in ${mine} moves.`, [{ label: 'Next position', go: true, fn: () => this.next() }, { label: 'Retry this one', fn: () => this.play() }]);
    } else {
      stats.streak = 0; saveStats();
      addMsg('coach', res.type === 'mate' ? '<b>Checkmate</b> — the bot turned it around.' : `<b>Draw</b> by ${res.why}. The win slipped away.`, [{ label: 'Retry this one', go: true, fn: () => this.play() }, { label: 'Next position', fn: () => this.next() }]);
    }
    this.render();
  },
  controls() {
    $('#controls').innerHTML = this.t
      ? `<button class="btn go" id="egNext" type="button">New position</button><button class="btn" id="egRetry" type="button">Retry</button><button class="btn" id="egHint" type="button">Hint</button><button class="btn" id="egType" type="button">${this.picking ? 'Hide types' : 'Change type'}</button>`
      : `<button class="btn go big" id="egNext" type="button">Start a random endgame</button>`;
    $('#egNext').onclick = () => this.next();
    if (this.t) {
      $('#egRetry').onclick = () => this.play();
      $('#egHint').onclick = () => hint(null);
      $('#egType').onclick = () => { this.picking = !this.picking; this.render(); };
    }
  }
};

// ===================================================================
//  Mode: Game Review
// ===================================================================
const SAMPLE = `[Event "Casual game"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]
[ECO "C41"]
[TimeControl "-"]
[Termination "Paul Morphy won by checkmate"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

function parsePGN(text) {
  const headers = {};
  text.replace(/\[(\w+)\s+"([^"]*)"\]/g, (m, k, v) => { headers[k] = v; return ''; });
  let body = text.replace(/\[(\w+)\s+"([^"]*)"\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  let prev; do { prev = body; body = body.replace(/\([^()]*\)/g, ' '); } while (body !== prev);
  body = body.replace(/\$\d+/g, ' ').replace(/\d+\.+/g, ' ');
  const toks = body.split(/\s+/).filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  const start = headers.FEN || new Chess().fen();
  const g = new Chess(start), sans = [], fens = [g.fen()];
  for (const raw of toks) {
    const tok = raw.replace(/[!?]+$/, '').replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O');
    const m = g.move(tok, { sloppy: true });
    if (!m) throw new Error(`Couldn’t read move ${Math.floor(sans.length / 2) + 1} (“${raw}”).`);
    sans.push(m.san); fens.push(g.fen());
  }
  if (!sans.length) throw new Error('No moves found in that PGN.');
  return { headers, start, sans, fens };
}
function splitGames(text) {
  return text.replace(/\r/g, '').split(/\n\s*\n(?=\[Event )/).map((s) => s.trim()).filter(Boolean);
}

const R = {
  game: null, games: [], ply: 0, side: 'w', err: '', loading: true, branch: 0,
  render() {
    P.mode = 'review';
    if (P.active) return this.renderPlaying();
    if (!this.game || this.loading) return this.loader();
    const h = this.game.headers;
    head('Game review', `${esc(h.White || 'White')} vs ${esc(h.Black || 'Black')}`);
    setModeBox(`<div class="gameh"><b>${esc(h.White || 'White')}${h.WhiteElo ? ' (' + esc(h.WhiteElo) + ')' : ''} vs ${esc(h.Black || 'Black')}${h.BlackElo ? ' (' + esc(h.BlackElo) + ')' : ''}</b><span>${[h.Event, h.Date, h.Result, h.TimeControl && h.TimeControl !== '-' ? h.TimeControl + 's' : ''].filter(Boolean).map(esc).join(' · ')}</span></div>
      ${this.games.length > 1 ? `<div style="padding:0 14px 10px"><select id="gamePick" aria-label="Choose game" style="width:100%;background:#1c1b19;border:1px solid #3c3a37;border-radius:5px;padding:8px">${this.games.map((g, i) => `<option value="${i}">${i + 1}. ${esc(g.headers.White || '?')} vs ${esc(g.headers.Black || '?')} ${esc(g.headers.Result || '')}</option>`).join('')}</select></div>` : ''}
      <div style="padding:0 14px 12px;display:flex;flex-direction:column;gap:8px"><div class="lab" style="margin:0">Play from here as</div><div class="seg" id="revSide"><button type="button" data-c="w" class="${this.side === 'w' ? 'on' : ''}"><i class="kb" style="background:#fff"></i>White</button><button type="button" data-c="b" class="${this.side === 'b' ? 'on' : ''}"><i class="kb" style="background:#222"></i>Black</button></div>
      <button class="btn sm" id="loadOther" type="button" style="align-self:flex-start">Load another game</button></div>`);
    $('#revSide').onclick = (e) => { const c = e.target.closest('button')?.dataset.c; if (c) { this.side = c; if (B.orient !== c) { B.orient = c; B.build(); } this.render(); this.show(this.ply, false); } };
    $('#loadOther').onclick = () => { this.loading = true; this.render(); };
    const gp = $('#gamePick'); if (gp) { gp.value = this.games.indexOf(this.game); gp.onchange = () => this.open(this.games[+gp.value]); }
    this.controls(); this.show(this.ply, false);
  },
  loader() {
    head('Game review', 'Load a game from chess.com and replay it against the bot');
    setModeBox(`<div class="pick">
      <p class="hint" style="margin:0">On chess.com, open a finished game, click <b>Share</b> (or the download icon), pick the <b>PGN</b> tab and copy or download it. Paste it below or choose the .pgn file. Archive files with many games work too.</p>
      <textarea id="pgn" placeholder="[Event &quot;Live Chess&quot;]&#10;[White &quot;you&quot;]…&#10;&#10;1. e4 e5 2. Nf3 …" aria-label="PGN text"></textarea>
      <div class="row"><button class="btn go" id="loadPgn" type="button">Load game</button><span class="btn file">Choose .pgn file<input type="file" id="pgnFile" accept=".pgn,.txt,application/x-chess-pgn"></span><button class="btn" id="sample" type="button">Try a sample game</button></div>
      ${this.err ? `<div class="err">${esc(this.err)}</div>` : ''}
      <p class="hint" style="margin:0">Sample: Morphy’s 1858 “Opera Game”, laid out like a chess.com PGN export.</p>
    </div>`, true);
    $('#loadPgn').onclick = () => this.load($('#pgn').value);
    $('#sample').onclick = () => this.load(SAMPLE);
    $('#pgnFile').onchange = async (e) => { const f = e.target.files[0]; if (f) { const t = await f.text(); $('#pgn').value = t; this.load(t); } };
    $('#controls').innerHTML = ''; $('#moves').innerHTML = '';
  },
  load(text) {
    this.err = '';
    try {
      const chunks = splitGames(text || '');
      if (!chunks.length) throw new Error('Paste a PGN first.');
      this.games = chunks.map((c) => { try { return parsePGN(c); } catch (e) { return { error: e.message }; } }).filter((g) => !g.error);
      if (!this.games.length) throw new Error(parsePGN(chunks[0]) && 'Could not read that PGN.');
      this.open(this.games[0]);
    } catch (e) { this.err = e.message; this.loader(); }
  },
  open(g) {
    this.game = g; this.loading = false; this.ply = g.sans.length;
    P.active = false; P.gen++; Engine.clear(); P.startFen = g.start;
    clearChat();
    const h = g.headers;
    addMsg('coach', `Loaded <b>${esc(h.White || 'White')} vs ${esc(h.Black || 'Black')}</b>${h.Result ? ' (' + esc(h.Result) + ')' : ''}, ${Math.ceil(g.sans.length / 2)} moves. Step through with the arrows (or ← → keys), stop where you want to take over, then press <b>Play from here</b>.`);
    B.orient = this.side; B.build();
    this.render();
  },
  show(ply, anim = true) {
    this.ply = Math.max(0, Math.min(ply, this.game.sans.length));
    const fen = this.game.fens[this.ply];
    P.game = new Chess(fen);
    B.arrows = [];
    B.setPosition(fen, anim);
    const g2 = new Chess(this.game.fens[Math.max(0, this.ply - 1)]);
    const last = this.ply ? g2.move(this.game.sans[this.ply - 1]) : null;
    B.marks.last = last ? { from: last.from, to: last.to } : null;
    B.marks.badge = null; B.marks.check = null;
    if (P.game.in_check()) B.marks.check = Object.keys(B.pos).find((s) => B.pos[s] === P.game.turn() + 'K');
    B.paint();
    renderMoves((i) => this.show(i), this.ply - 1); renderBars();
    const gen = ++P.gen;
    clearTimeout(this.t);
    this.t = setTimeout(() => analyzeNow(fen).then((r) => { if (gen === P.gen && r.lines[0]) setEval(r.lines[0]); }), 150);
    const nbx = $('#controls .navbtns'); if (nbx) nbx.outerHTML = navHtml(this.ply, this.game.sans.length);
    const pb = $('#playHere'); if (pb) pb.textContent = this.ply === this.game.sans.length ? 'Play on from the final position' : `Play from move ${Math.floor(this.ply / 2) + 1}${this.ply % 2 ? '…' : ''}`;
  },
  controls() {
    $('#controls').innerHTML = `${navHtml(this.ply, this.game.sans.length)}<button class="btn go big" id="playHere" type="button">Play from here</button>`;
    $('#controls').onclick = (e) => { const n = e.target.closest('.nb')?.dataset.n; if (n) this.nav(n); };
    $('#playHere').onclick = () => this.play();
  },
  nav(n) {
    if (!this.game || P.active) return;
    const to = { first: 0, prev: this.ply - 1, next: this.ply + 1, last: this.game.sans.length }[n];
    if (to !== undefined) this.show(to);
  },
  play() {
    const g = this.game, ply = this.ply;
    if (new Chess(g.fens[ply]).game_over()) { addMsg('coach', 'The game is already over at this point. Step back a few moves first.'); return; }
    this.branch = ply;
    addMsg('coach', `You take over as <b>${colorName(this.side)}</b> from move ${Math.floor(ply / 2) + 1}. The bot plays ${colorName(opp(this.side))}. Press <b>Stop</b> any time to go back to the game.`);
    const self = this;
    newSession({
      fen: g.start, color: this.side, history: g.sans.slice(0, ply),
      hooks: { onEnd: (res) => { Snd.play('end'); addMsg('coach', res.type === 'mate' ? (res.winner === P.color ? '<b>Checkmate — you win!</b>' : '<b>Checkmate.</b> The bot wins this one.') : `<b>Draw</b> by ${res.why}.`, [{ label: 'Replay from the same moment', go: true, fn: () => { self.stop(); self.play(); } }, { label: 'Back to the game', fn: () => self.stop() }]); } }
    });
    this.render();
  },
  stop() {
    P.active = false; P.gen++; Engine.clear(); B.arrows = [];
    this.render(); this.show(this.branch, false);
  },
  renderPlaying() {
    head('Game review', `Playing from move ${Math.floor(this.branch / 2) + 1} · You are ${colorName(P.color)}`);
    setModeBox('');
    renderMoves(); this.controlsPlaying();
  },
  controlsPlaying() {
    $('#controls').innerHTML = `<button class="btn" id="stopBtn" type="button">Stop &amp; return</button><button class="btn" id="revHint" type="button">Hint</button><button class="btn" id="revRestart" type="button">Restart from move ${Math.floor(this.branch / 2) + 1}</button>`;
    $('#stopBtn').onclick = () => this.stop();
    $('#revHint').onclick = () => hint(null);
    $('#revRestart').onclick = () => { this.stop(); this.play(); };
  }
};
R.loading = true;

// ===================================================================
//  Shared helpers: attacked squares, move labels, board-only sessions
// ===================================================================
const sqName = (f, r) => FILES[f] + (8 - r); // r = board() row, 0 = rank 8
function pieceAttacks(b, r, f) {
  const p = b[r][f], out = [];
  if (!p) return out;
  const add = (ff, rr) => { if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) { out.push(sqName(ff, rr)); return !b[rr][ff]; } return false; };
  const ray = (df, dr) => { let ff = f + df, rr = r + dr; while (add(ff, rr)) { ff += df; rr += dr; } };
  switch (p.type) {
    case 'p': { const d = p.color === 'w' ? -1 : 1; add(f - 1, r + d); add(f + 1, r + d); break; }
    case 'n': [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].forEach(([a, c]) => add(f + a, r + c)); break;
    case 'k': for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (a || c) add(f + a, r + c); break;
    default:
      if (p.type !== 'b') [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, c]) => ray(a, c));
      if (p.type !== 'r') [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, c]) => ray(a, c));
  }
  return out;
}
function attackSet(fen, color, skipSq) {
  const b = new Chess(fen).board(), s = new Set();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if (b[r][f] && b[r][f].color === color && sqName(f, r) !== skipSq) pieceAttacks(b, r, f).forEach((q) => s.add(q));
  return s;
}
function kingSq(fen, color) {
  const b = new Chess(fen).board();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if (b[r][f] && b[r][f].type === 'k' && b[r][f].color === color) return { r, f, sq: sqName(f, r) };
  return null;
}
function kingZone(fen, color) {
  const k = kingSq(fen, color), s = new Set();
  if (!k) return s;
  for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if ((a || c) && k.f + a >= 0 && k.f + a < 8 && k.r + c >= 0 && k.r + c < 8) s.add(sqName(k.f + a, k.r + c));
  return s;
}
const CENTER = new Set(['d4', 'e4', 'd5', 'e5']);
const moveNo = (fen, san) => { const p = fen.split(' '); return `${p[5]}${p[1] === 'w' ? '.' : '...'}${san}`; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const toMove = (fen, m) => (typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m) ? U(m) : m);

// A position on the board with no bot or coach turn (Learn, puzzles)
function boardSession(fen, color, history = []) {
  Engine.clear(); P.gen++;
  P.game = new Chess(fen || undefined);
  P.moves = history.map((s) => { const m = P.game.move(s); return { san: m.san, uci: m.from + m.to + (m.promotion || ''), color: m.color, pre: true, fen: P.game.fen() }; });
  P.startFen = fen || new Chess().fen();
  P.color = color; P.hooks = {}; P.view = null; P.viewGame = null; P.puzzle = null; disablePending();
  P.active = true; P.paused = false; P.over = false; P.leftBook = false; P.pre = null; P.thinking = false;
  B.orient = color; B.arrows = []; B.userArrows = []; B.rmarks.clear();
  B.marks = { last: null, check: null, badge: null };
  B.build(); B.setPosition(P.game.fen(), false); syncMarks();
  renderBars(); renderMoves(); renderNav();
}

// ---------- Best move: a full breakdown of why it's best ----------
async function bestBreakdown(fenBefore, best, played, post) {
  const c = fenBefore.split(' ')[1], them = opp(c), sign = c === 'w' ? 1 : -1;
  const g0 = new Chess(fenBefore), ga = new Chess(fenBefore);
  const m = ga.move(U(best.uci)); if (!m) return '';
  const fenAfter = ga.fen(), san = m.san, parts = [];
  const f = features(fenBefore, best.uci);
  const pv0 = pvSans(fenBefore, best.pv, 7);
  let prep = '';
  if (pv0.length >= 3) { const gp = new Chess(fenBefore); gp.move(pv0[0]); gp.move(pv0[1]); prep = ` and prepares ${esc(moveNo(gp.fen(), pv0[2]))}`; }
  parts.push(`<p><b>${esc(moveNo(fenBefore, san))}</b> (${fmtEval(best)}) ${f.length ? listJoin(f) : quietPurpose(m, fenBefore)}${prep}.</p>`);

  // the threat it creates: what would it do next if the opponent passed?
  if (ga.in_checkmate()) return `<div class="explain">${parts.join('')}</div>`;
  if (ga.in_check()) parts.push(`<p><b>It comes with check,</b> so ${colorName(them)} must answer it at once. That gains time and keeps the initiative.</p>`);
  else {
    const tf = flipTurn(fenAfter), tg = new Chess(tf);
    if (tg.moves().length && !tg.in_check()) {
      const t = (await Engine.analyze(tf, { depth: 11, time: 700 })).lines[0];
      if (t && t.uci && ((t.mate && Math.sign(t.mate) === sign) || sign * t.cp - sign * best.cp >= 150)) {
        const tm = new Chess(tf).move(U(t.uci)), tfe = features(tf, t.uci);
        parts.push(`<p><b>The threat:</b> if ${colorName(them)} doesn’t react, ${esc(tm.san)} ${t.mate && Math.sign(t.mate) === sign ? `starts a forced mate in ${Math.abs(t.mate)}` : tfe.length ? listJoin(tfe) : 'wins material'}.</p>`);
      }
    }
  }
  // what it stops: the opponent's own threat before the move
  if (!g0.in_check()) {
    const of = flipTurn(fenBefore), og = new Chess(of);
    if (og.moves().length && !og.in_check()) {
      const o = (await Engine.analyze(of, { depth: 11, time: 700 })).lines[0];
      if (o && o.uci && ((o.mate && Math.sign(o.mate) === -sign) || -sign * o.cp - -sign * best.cp >= 150)) {
        const om = new Chess(of).move(U(o.uci)), ofe = features(of, o.uci);
        const still = new Chess(fenAfter).move(U(o.uci));
        parts.push(`<p><b>What it prevents:</b> ${colorName(them)} was threatening ${esc(om.san)}, which ${o.mate && Math.sign(o.mate) === -sign ? `would start a mate in ${Math.abs(o.mate)}` : ofe.length ? listJoin(ofe) : 'would win material'}. ${still ? `${esc(san)} takes the sting out of it` : `After ${esc(san)} that move isn’t even possible`}.</p>`);
      }
    }
  }
  // space and squares
  if (!g0.in_check() && !ga.in_check()) {
    const mobBefore = new Chess(flipTurn(fenBefore)).moves().length, mobAfter = ga.moves().length;
    const atkB = attackSet(fenBefore, c), atkA = attackSet(fenAfter, c);
    const newly = [...atkA].filter((s) => !atkB.has(s));
    const kz = kingZone(fenAfter, them), sp = [];
    if (mobBefore - mobAfter >= 3) sp.push(`cuts ${colorName(them)}’s options from ${mobBefore} legal moves to ${mobAfter}`);
    const kzHits = newly.filter((s) => kz.has(s));
    if (kzHits.length >= 2) sp.push(`adds pressure to the squares around the ${them === 'w' ? 'white' : 'black'} king (${listJoin(kzHits.slice(0, 3))})`);
    const cen = newly.filter((s) => CENTER.has(s));
    if (cen.length) sp.push(`takes control of ${listJoin(cen)} in the centre`);
    const deep = newly.filter((s) => !CENTER.has(s) && !kz.has(s) && (c === 'w' ? +s[1] >= 5 : +s[1] <= 4));
    if (deep.length >= 2) sp.push(`denies ${colorName(them)} the squares ${listJoin(deep.slice(0, 3))}`);
    if (sp.length) parts.push(`<p><b>Space and squares:</b> it ${listJoin(sp)}.</p>`);
  }
  // what comes next along the engine line
  const pv = pvSans(fenBefore, best.pv, 7);
  if (pv.length >= 3) {
    const gg = new Chess(fenBefore); gg.move(pv[0]);
    const s = [];
    for (let i = 1; i + 1 < pv.length && s.length < 2; i += 2) {
      const fen1 = gg.fen(); if (!gg.move(pv[i])) break;
      const fen2 = gg.fen(), m2 = new Chess(fen2).move(pv[i + 1]); if (!m2) break;
      const fe = features(fen2, m2.from + m2.to + (m2.promotion || ''));
      s.push(`after ${esc(moveNo(fen1, pv[i]))}, ${esc(moveNo(fen2, pv[i + 1]))} ${fe.length ? listJoin(fe.slice(0, 2)) : 'keeps improving the position'}`);
      gg.move(pv[i + 1]);
    }
    if (s.length) parts.push(`<p><b>What comes next:</b> ${s.join('; then ')}.</p>`);
    parts.push(`<p class="pv">Engine line: ${esc(fmtLine(fenBefore, pv))}</p>`);
  }
  if (played && post && post.lines[0] && played.from + played.to + (played.promotion || '') !== best.uci) parts.push(`<p><b>Compared with ${esc(played.san)}:</b> your move left the evaluation at ${fmtEval(post.lines[0])}, against ${fmtEval(best)} after ${esc(san)}.</p>`);
  return `<div class="explain">${parts.join('')}</div>`;
}

// ---------- puzzle-style move checking (Random game > Opening, Puzzles) ----------
// P.puzzle = { want(fen) -> [uci], acceptMate, reply(fen) -> move|null, advance(uci), finished(fen), onSolved(), onWrong(mv, fenBefore) }
async function puzzleMove(from, to, promotion) {
  const pz = P.puzzle;
  if (P.view !== null) { viewPly(P.moves.length); return; }
  const fenBefore = P.game.fen(), test = new Chess(fenBefore);
  const mv = test.move({ from, to, promotion: promotion || 'q' });
  if (!mv) return;
  const uci = mv.from + mv.to + (mv.promotion || '');
  const gen = ++P.gen;
  B.marks.hint = null; B.arrows = [];
  const ok = pz.want(fenBefore).includes(uci) || (pz.acceptMate && test.in_checkmate());
  makeMove(mv.san, null);
  if (!ok) {
    markLast('blunder'); P.thinking = true; renderBars();
    await sleep(700);
    if (gen !== P.gen) return;
    undoLast(); P.thinking = false; renderBars();
    pz.onWrong(mv, fenBefore);
    return;
  }
  markLast('best'); pz.advance?.(uci, true);
  if (test.in_checkmate() || pz.finished(P.game.fen())) { P.over = true; renderBars(); pz.onSolved(); return; }
  P.thinking = true; renderBars();
  await sleep(500);
  if (gen !== P.gen) return;
  const r = pz.reply(P.game.fen());
  if (r) { const rm = makeMove(toMove(P.game.fen(), r), null); if (rm) pz.advance?.(rm.from + rm.to + (rm.promotion || ''), false); }
  P.thinking = false; P.gen++;
  if (pz.finished(P.game.fen())) { P.over = true; renderBars(); pz.onSolved(); return; }
  renderBars();
}

// ===================================================================
//  Learn: Openings — step through the lines used in practice
// ===================================================================
function quietPurpose(m, fen) {
  const pc = m.piece, c = m.color;
  if (pc === 'p') return (['c', 'd', 'e', 'f'].includes(m.to[0]) ? 'supports the centre' : 'gains space on the wing') + (m.from[1] === (c === 'w' ? '2' : '7') ? ' and opens a line for a piece' : '');
  if (pc === 'n' || pc === 'b') return `repositions the ${NAME[pc]} to a better square`;
  if (pc === 'r') return 'brings the rook to a more active file';
  if (pc === 'q') return 'activates the queen';
  return 'tucks the king into safety';
}
function bookNote(fenBefore, san, nextSans) {
  const g = new Chess(fenBefore), m = g.move(san);
  if (!m) return '';
  const uci = m.from + m.to + (m.promotion || '');
  let f = features(fenBefore, uci);
  let t = `${f.length ? listJoin(f) : quietPurpose(m, fenBefore)}.`;
  // gambits and sacrifices: the opponent takes next and the mover doesn't take back on that square
  if (nextSans[0]) {
    const g2 = new Chess(g.fen()), r = g2.move(nextSans[0]);
    if (r && r.captured) {
      const back = nextSans[1] ? new Chess(g2.fen()).move(nextSans[1]) : null;
      const defendedAfter = defended(g.fen(), r.to, m.color);
      const availableBefore = r.to !== m.to && capturesOn(fenBefore, r.to, opp(m.color)).length > 0;
      if ((!back || back.to !== r.to) && !defendedAfter && !availableBefore) t += ` This offers the ${NAME[r.captured]} on ${r.to}: ${r.captured === 'p' ? 'a gambit, giving material for time and activity' : 'a real sacrifice'}.`;
      else if (back && back.to === r.to) t += ` It invites a trade on ${r.to}.`;
    }
  }
  return t;
}
const lineTags = (l) => `<span class="tag">${l.w === 3 ? 'Main line' : l.w === 2 ? 'Common' : 'Rare'}</span>${l.s ? '<span class="tag sharp">Sharp</span>' : ''}`;

const LO = {
  op: OPENINGS[0], line: null, q: '', ply: 0, sans: [], auto: null, orient: 'w',
  enter() { this.stopAuto(); clearChat(); this.line = null; this.render(); this.showOpening(); },
  render() {
    P.mode = 'learn-openings';
    if (!this.line) return this.picker();
    head('Learn: ' + this.op.name, `${esc(this.line.name)} · ${Math.ceil(this.sans.length / 2)} moves`);
    setModeBox(`<div class="info"><div class="tags">${lineTags(this.line)}<span class="tag">${esc(this.op.eco)}</span></div><div class="lnote" id="lnote"></div></div>`);
    this.controls(); this.show(this.ply, false);
  },
  picker() {
    head('Learn openings', 'Step through every line used in practice, move by move');
    const ops = OPENINGS.filter((o) => (o.name + ' ' + o.eco + ' ' + o.lines.map((l) => l.name).join(' ')).toLowerCase().includes(this.q.toLowerCase()));
    setModeBox(`<div class="pick">
      <input id="search" type="search" placeholder="Search openings or lines" value="${esc(this.q)}" aria-label="Search openings">
      <div class="olist" id="opList">${ops.map((o) => `<button type="button" class="oitem${o === this.op ? ' on' : ''}" data-id="${o.id}"><b>${esc(o.name)}</b><span>${o.eco} · ${o.lines.length} lines</span></button>
        ${o === this.op ? `<div class="llist">${o.lines.map((l, i) => `<button type="button" class="litem" data-i="${i}"><b>${esc(l.name)}</b><span class="tags">${lineTags(l)}</span><em>${esc(fmtLine(new Chess().fen(), l.m.split(' ').slice(0, 10)))}${l.m.split(' ').length > 10 ? ' …' : ''}</em></button>`).join('')}</div>` : ''}`).join('') || '<p class="hint">Nothing matches.</p>'}</div></div>`, true);
    const s = $('#search');
    s.oninput = () => { this.q = s.value; const pos = s.selectionStart; this.picker(); const n = $('#search'); n.focus(); n.setSelectionRange(pos, pos); };
    $('#opList').onclick = (e) => {
      const li = e.target.closest('.litem');
      if (li) { this.open(this.op.lines[+li.dataset.i]); return; }
      const id = e.target.closest('.oitem')?.dataset.id;
      if (id) { this.op = OPENINGS.find((o) => o.id === id); this.picker(); this.showOpening(); }
    };
    $('#controls').innerHTML = `<p class="hint" style="margin:0">Pick an opening, then a line to walk through.</p>`;
    $('#moves').innerHTML = '';
  },
  showOpening() {
    if (this.line) return;
    P.active = false; Engine.clear(); P.gen++;
    const g = new Chess(); this.op.base.split(' ').forEach((s) => g.move(s));
    P.game = g; P.startFen = new Chess().fen(); P.moves = [];
    this.orient = /Defen[cs]e|Gr\u00fcnfeld/.test(this.op.name) ? 'b' : 'w';
    B.orient = this.orient; B.arrows = []; B.build(); B.setPosition(g.fen()); syncMarks(); renderBars();
  },
  open(line) {
    this.stopAuto();
    this.line = line; this.sans = line.m.split(' '); this.ply = 0;
    P.active = false; Engine.clear(); P.gen++;
    P.startFen = new Chess().fen();
    const g = new Chess(); P.moves = this.sans.map((s) => { const m = g.move(s); return { san: m.san, uci: m.from + m.to + (m.promotion || ''), color: m.color, fen: g.fen() }; });
    B.orient = this.orient; B.build();
    clearChat();
    addMsg('coach', `<b>${esc(line.name)}</b> (${esc(this.op.name)})${line.s ? ' — a sharp line with gambits, sacrifices or early trades' : ''}. Use ▶ or the → key to step through it. Each move comes with a short note, and the evaluation bar shows how the engine rates the position.`);
    this.render();
  },
  show(ply, anim = true) {
    this.ply = Math.max(0, Math.min(ply, this.sans.length));
    const g = new Chess(); this.sans.slice(0, this.ply).forEach((s) => g.move(s));
    P.game = g; B.arrows = [];
    B.setPosition(g.fen(), anim); syncMarks();
    renderMoves((i) => this.show(i), this.ply - 1); renderBars();
    const nb = $('#controls .navbtns'); if (nb) nb.outerHTML = navHtml(this.ply, this.sans.length);
    const note = $('#lnote');
    if (note) {
      if (this.ply === 0) note.innerHTML = `<p>Starting position. The ${esc(this.op.name)} begins ${esc(fmtLine(new Chess().fen(), this.op.base.split(' ')))}.</p>`;
      else {
        const fenB = this.ply === 1 ? new Chess().fen() : P.moves[this.ply - 2].fen, san = this.sans[this.ply - 1];
        const base = this.op.base.split(' ').length;
        note.innerHTML = `<p><b>${fmtSan(moveNo(fenB, san))}</b> ${this.ply <= base ? '<span class="tag">Defining move</span> ' : ''}${bookNote(fenB, san, this.sans.slice(this.ply, this.ply + 2))}</p>${this.ply === this.sans.length ? `<p class="hint">End of the line. ${this.line.s ? 'Sharp positions like this reward accurate, active play.' : 'From here both sides follow their middlegame plans.'}</p>` : ''}`;
      }
    }
    const gen = ++P.gen, fen = g.fen();
    analyzeNow(fen).then((r) => { if (gen === P.gen && r.lines[0]) setEval(r.lines[0]); });
  },
  nav(k) { if (!this.line) return; this.stopAuto(); this.show({ first: 0, prev: this.ply - 1, next: this.ply + 1, last: this.sans.length }[k]); },
  toggleAuto() {
    if (this.auto) return this.stopAuto();
    if (this.ply >= this.sans.length) this.show(0, false);
    this.auto = setInterval(() => { if (this.ply >= this.sans.length) this.stopAuto(); else this.show(this.ply + 1); }, 1400);
    this.controls();
  },
  stopAuto() { if (this.auto) { clearInterval(this.auto); this.auto = null; if (this.line && P.mode === 'learn-openings') this.controls(); } },
  controls() {
    if (!this.line) return;
    $('#controls').innerHTML = `${navHtml(this.ply, this.sans.length)}<button class="btn" id="loAuto" type="button">${this.auto ? 'Pause' : 'Autoplay'}</button><button class="btn" id="loLines" type="button">All lines</button><button class="btn go" id="loPractice" type="button">Practice this line</button>`;
    $('#controls').onclick = (e) => { const n = e.target.closest('.nb')?.dataset.n; if (n) this.nav(n); };
    $('#loAuto').onclick = () => this.toggleAuto();
    $('#loLines').onclick = () => { this.stopAuto(); this.line = null; clearChat(); this.render(); this.showOpening(); };
    $('#loPractice').onclick = () => { const l = this.line; this.stopAuto(); O.op = this.op; O.forceLine = l; O.color = this.orient; location.hash = 'openings'; };
  }
};

// ===================================================================
//  Learn: Endgames — generate a position and watch the best moves
// ===================================================================
async function genDrill(pool, onTry) {
  let fallback = null;
  for (let i = 0; i < 10; i++) {
    const t = rnd(pool), fen = randomEndgame(t);
    if (!fen) continue;
    const l = (await Engine.analyze(fen, { depth: 12, time: 500 })).lines[0];
    if (!l) continue;
    if (!fallback) fallback = { fen, t };
    if (l.cp / 100 >= t.band[0] && l.cp / 100 <= t.band[1] && !(l.mate && l.mate <= 1)) return { fen, t };
  }
  return fallback;
}
const LE = {
  t: null, filter: 'random', fen: null, moves: [], ply: 0, busy: false, auto: null, color: 'w',
  enter() { this.stopAuto(); clearChat(); this.render(); if (!this.fen) { P.game = new Chess('8/8/8/4k3/8/8/8/4K2R w - - 0 1'); P.startFen = P.game.fen(); P.moves = []; B.orient = 'w'; B.build(); B.setPosition(P.game.fen()); syncMarks(); renderBars(); addMsg('coach', 'Pick an endgame type (or Random) and press <b>Generate</b>. Then step forward and the engine plays the best move for both sides, with a note on each one.'); } else this.show(this.ply, false); },
  render() {
    P.mode = 'learn-endgames';
    head('Learn endgames', this.t ? `${esc(this.t.name)} · best play for both sides` : 'Watch the best moves in a generated endgame');
    setModeBox(`<div class="cats" style="padding-top:12px">${[{ id: 'random', name: 'Random', lvl: 'Any type' }, ...EG].map((e) => `<button type="button" class="cat${this.filter === e.id ? ' on' : ''}" data-id="${e.id}"><b>${esc(e.name)}</b><span>${e.lvl}</span></button>`).join('')}</div>${this.t ? `<div class="info" style="padding-top:0"><div class="lnote" id="lnote"></div></div>` : ''}`);
    $('.cats').onclick = (e) => { const id = e.target.closest('.cat')?.dataset.id; if (id) { this.filter = id; this.render(); this.controls(); } };
    this.controls();
  },
  async generate() {
    if (this.busy) return;
    this.busy = true; this.stopAuto(); this.controls();
    clearChat();
    const wait = addMsg('coach', 'Generating a position and checking it with the engine…');
    const pool = this.filter === 'random' ? EG : EG.filter((e) => e.id === this.filter);
    const got = await genDrill(pool);
    wait.remove(); this.busy = false;
    if (!got) { addMsg('coach', 'Could not generate a position. Try again.'); this.controls(); return; }
    this.t = got.t; this.fen = got.fen; this.moves = []; this.ply = 0; this.notes = [];
    P.startFen = this.fen; P.moves = [];
    B.orient = 'w'; B.build();
    addMsg('coach', `<b>${esc(this.t.name)}</b> — ${esc(this.t.goal.toLowerCase())}.<br><span style="color:#c3c2c1">Key idea: ${esc(this.t.tip)}</span>`);
    this.render(); this.show(0, false);
  },
  async step() {
    if (this.busy || !this.fen) return;
    if (this.ply < this.moves.length) { this.show(this.ply + 1); return; }
    const g = new Chess(this.fen); this.moves.forEach((m) => g.move(m.san));
    if (g.game_over()) { this.stopAuto(); return; }
    this.busy = true; this.controls();
    const fen = g.fen(), r = await Engine.analyze(fen, { depth: 16, time: 1400 });
    this.busy = false;
    const l = r.lines[0];
    if (!l || !l.uci || P.mode !== 'learn-endgames' || fen !== this.curFen()) { this.controls(); return; }
    const m = new Chess(fen).move(U(l.uci));
    const f = features(fen, l.uci);
    const c = fen.split(' ')[1];
    const evalTxt = l.mate ? (Math.sign(l.mate) === (c === 'w' ? 1 : -1) ? `mate in ${Math.abs(l.mate)}` : `holds out longest against mate in ${Math.abs(l.mate)}`) : Math.abs(l.cp) >= 1000 ? `${l.cp > 0 ? 'White' : 'Black'} is winning` : `evaluation ${fmtEval(l)}`;
    const note = `<b>${colorName(c)}: ${fmtSan(moveNo(fen, m.san))}</b> ${f.length ? listJoin(f) : c === 'w' ? quietPurpose(m, fen) : 'is the toughest defence'}. ${new Chess(fen).move(U(l.uci)) && (() => { const x = new Chess(fen); x.move(U(l.uci)); return x.in_checkmate(); })() ? '' : `<span class="hint">(${evalTxt})</span>`}`;
    const after = new Chess(fen); after.move(U(l.uci));
    this.moves.push({ san: m.san, uci: l.uci, color: m.color, fen: after.fen(), note });
    this.show(this.ply + 1);
  },
  curFen() { return this.ply === 0 ? this.fen : this.moves[this.ply - 1].fen; },
  show(ply, anim = true) {
    if (!this.fen) return;
    this.ply = Math.max(0, Math.min(ply, this.moves.length));
    const g = new Chess(this.fen); this.moves.slice(0, this.ply).forEach((m) => g.move(m.san));
    P.game = g; P.startFen = this.fen; P.moves = this.moves;
    B.setPosition(g.fen(), anim); syncMarks();
    renderMoves((i) => this.show(i), this.ply - 1); renderBars();
    const note = $('#lnote');
    if (note) note.innerHTML = this.ply === 0 ? `<p>${colorName(g.turn())} to move. Press ▶ to see the engine’s best move.</p>` : `<p>${this.moves[this.ply - 1].note}</p>${g.game_over() ? `<p><b>${g.in_checkmate() ? 'Checkmate.' : 'Draw.'}</b> ${g.in_checkmate() ? 'That’s the technique from start to finish.' : ''}</p>` : ''}`;
    const gen = ++P.gen, fen = g.fen();
    Engine.analyze(fen, { depth: 13, time: 900 }).then((r) => { if (gen === P.gen && r.lines[0]) setEval(r.lines[0]); });
    this.controls();
  },
  nav(k) {
    if (!this.fen) return;
    this.stopAuto();
    if (k === 'next') return this.step();
    this.show({ first: 0, prev: this.ply - 1, last: this.moves.length }[k]);
  },
  toggleAuto() {
    if (this.auto) return this.stopAuto();
    this.auto = true; this.controls();
    const tick = async () => {
      if (!this.auto || P.mode !== 'learn-endgames') return;
      const g = new Chess(this.curFen());
      if (g.game_over() || this.moves.length >= 120) { this.stopAuto(); return; }
      await this.step();
      if (this.auto) this.autoT = setTimeout(tick, 900);
    };
    tick();
  },
  stopAuto() { this.auto = null; clearTimeout(this.autoT); if (P.mode === 'learn-endgames') this.controls(); },
  controls() {
    if (!this.fen || !this.t) { $('#controls').innerHTML = `<button class="btn go big" id="leGen" type="button"${this.busy ? ' disabled' : ''}>Generate</button>`; $('#leGen').onclick = () => this.generate(); return; }
    const over = new Chess(this.curFen()).game_over();
    $('#controls').innerHTML = `<div class="navbtns">${['first', 'prev', 'next', 'last'].map((k) => `<button class="btn nb" type="button" data-n="${k}" aria-label="${NAVL[k]}" title="${k === 'next' ? 'Next best move' : NAVL[k]}"${(k === 'first' || k === 'prev') && this.ply === 0 || k === 'last' && this.ply === this.moves.length || k === 'next' && (over && this.ply === this.moves.length || this.busy) ? ' disabled' : ''}>${NAVI[k]}</button>`).join('')}</div><button class="btn" id="leAuto" type="button">${this.auto ? 'Pause' : 'Autoplay'}</button><button class="btn go" id="leGen" type="button"${this.busy ? ' disabled' : ''}>New position</button>`;
    $('#controls').onclick = (e) => { const n = e.target.closest('.nb')?.dataset.n; if (n) this.nav(n); };
    $('#leAuto').onclick = () => this.toggleAuto();
    $('#leGen').onclick = () => this.generate();
  }
};

// ===================================================================
//  Practice: Random game — opening scenarios, midgames, endgames
// ===================================================================
function randomMaterialEndgame() {
  const PIECES = ['r', 'r', 'r', 'b', 'b', 'n', 'n', 'q'];
  for (let tries = 0; tries < 300; tries++) {
    const board = {};
    const nPieces = Math.random() < 0.15 ? 0 : 1 + Math.floor(Math.random() * 2); // 0-2 pieces each side, mostly mirrored
    const white = [], black = [];
    for (let i = 0; i < nPieces; i++) { const p = rnd(PIECES); white.push(p); black.push(Math.random() < 0.7 ? p : rnd(PIECES)); }
    if (Math.random() < 0.25 && white.length) black.pop();
    const pw = 2 + Math.floor(Math.random() * 4), pb = Math.max(0, pw - (Math.random() < 0.5 ? 0 : 1) + (Math.random() < 0.2 ? 1 : 0));
    const free = (s) => !board[s];
    const place = (code, r0, r1) => { for (let i = 0; i < 60; i++) { const s = FILES[Math.floor(Math.random() * 8)] + (r0 + Math.floor(Math.random() * (r1 - r0 + 1))); if (free(s)) { board[s] = code; return s; } } return null; };
    const pawnFiles = shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    let ok = true;
    for (let i = 0; i < pw && ok; i++) { const f = pawnFiles[i]; const s = FILES[f] + (2 + Math.floor(Math.random() * 4)); if (free(s)) board[s] = 'P'; else ok = false; }
    const bFiles = shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    for (let i = 0; i < pb && ok; i++) { const f = bFiles[i]; const s = FILES[f] + (7 - Math.floor(Math.random() * 4)); if (free(s)) board[s] = 'p'; else ok = false; }
    if (!ok) continue;
    const wk = place('K', 1, 3), bk = place('k', 6, 8);
    if (!wk || !bk) continue;
    white.forEach((p) => place(p.toUpperCase(), 1, 8)); black.forEach((p) => place(p, 1, 8));
    if (Object.values(board).length !== 2 + pw + pb + white.length + black.length) continue;
    let fen = '';
    for (let r = 8; r >= 1; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = board[FILES[f] + r]; if (p) { if (e) fen += e; e = 0; fen += p; } else e++; } if (e) fen += e; if (r > 1) fen += '/'; }
    const fw = fen + ' w - - 0 40';
    if (new Chess(fen + ' b - - 0 40').in_check()) continue;
    const g = new Chess(fw);
    if (g.in_check() || g.game_over() || g.insufficient_material()) continue;
    return fw;
  }
  return null;
}
const RG = {
  kind: 'opening', opId: 'any', colorPref: 'w', playing: false, busy: false,
  enter() { this.playing = false; P.puzzle = null; clearChat(); this.render(); this.idleBoard(); addMsg('coach', 'Pick a scenario type and press <b>Generate</b>.<br>• <b>Opening</b>: a position partway into an opening — find the right moves to keep it on track.<br>• <b>Midgame</b>: a developed position; play it out against the bot with the coach watching.<br>• <b>Endgame</b>: a real endgame with any mix of pieces, played to the finish.'); },
  idleBoard() { P.active = false; P.game = new Chess(); P.startFen = P.game.fen(); P.moves = []; B.orient = this.colorPref === 'b' ? 'b' : 'w'; B.build(); B.setPosition(P.game.fen()); syncMarks(); renderBars(); renderMoves(); },
  render() {
    P.mode = 'random';
    const sub = this.playing ? { opening: `${esc(this.op?.name || '')} · find the right moves`, midgame: 'Midgame · play it out against the bot', endgame: 'Endgame · play it out against the bot' }[this.kind] : 'Generate a scenario to practise';
    head('Random game', sub);
    if (this.playing) { setModeBox(this.kind === 'opening' && this.sc ? `<div class="stat" style="padding-top:12px"><div><b>${this.sc.found}</b>of ${this.sc.target} found</div><div><b>${this.sc.clean}</b>first try</div></div>` : ''); renderMoves(); this.controls(); return; }
    setModeBox(`<div class="pick">
      <div class="seg" id="rgKind">${[['opening', 'Opening'], ['midgame', 'Midgame'], ['endgame', 'Endgame']].map(([k, l]) => `<button type="button" data-k="${k}" class="${this.kind === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${this.kind === 'opening' ? `<div class="lab">Opening</div><select id="rgOp" class="sel">${[['any', 'Any opening'], ...OPENINGS.map((o) => [o.id, o.name])].map(([v, n]) => `<option value="${v}"${this.opId === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
      <div class="lab">Play as</div>
      <div class="seg" id="rgSide">${[['w', 'White'], ['b', 'Black'], ['r', 'Random']].map(([k, l]) => `<button type="button" data-c="${k}" class="${this.colorPref === k ? 'on' : ''}">${k !== 'r' ? `<i class="kb" style="background:${k === 'w' ? '#fff' : '#222'}"></i>` : ''}${l}</button>`).join('')}</div>
      <p class="hint" style="margin:0">${{ opening: 'Several moves of the opening are already played. Find the book moves for your side; a wrong move is taken back so you can try again.', midgame: 'Pieces are developed and the real fight starts. The coach flags mistakes as in opening practice.', endgame: 'Any mix of pieces — rooks, minor pieces, queens and pawns — with roughly balanced chances. Play it to the end.' }[this.kind]}</p>
    </div>`, true);
    $('#rgKind').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) { this.kind = k; this.render(); } };
    $('#rgSide').onclick = (e) => { const c = e.target.closest('button')?.dataset.c; if (c) { this.colorPref = c; this.render(); if (!this.playing) { B.orient = c === 'b' ? 'b' : 'w'; B.build(); B.setPosition(P.game.fen(), false); syncMarks(); renderBars(); } } };
    const so = $('#rgOp'); if (so) so.onchange = () => { this.opId = so.value; };
    this.controls();
  },
  color() { return this.colorPref === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : this.colorPref; },
  generate() { ({ opening: () => this.startOpening(), midgame: () => this.startMidgame(), endgame: () => this.startEndgame() })[this.kind](); },

  // ---- opening scenario: book moves only, puzzle style ----
  startOpening() {
    const color = this.color();
    let ops = this.opId === 'any' ? OPENINGS : OPENINGS.filter((o) => o.id === this.opId);
    if (color === 'b') ops = ops.filter((o) => !o.whiteOnly).length ? ops.filter((o) => !o.whiteOnly) : ops;
    const op = rnd(ops), lines = op.lines.filter((l) => l.m.split(' ').length >= 12);
    const line = rnd(lines.length ? lines : op.lines), sans = line.m.split(' ');
    let lo = Math.max(op.base.split(' ').length, 4), hi = sans.length - 3;
    let k = lo + Math.floor(Math.random() * Math.max(1, hi - lo));
    if ((k % 2 === 0 ? 'w' : 'b') !== color) k++;
    if (k >= sans.length) k = sans.length - 2;
    const myColor = k % 2 === 0 ? 'w' : 'b';
    this.op = op; this.line = line; this.playing = true;
    const target = Math.min(4, Math.ceil((sans.length - k) / 2));
    this.sc = { found: 0, target, clean: 0, wrongHere: false, hints: 0 };
    clearChat();
    boardSession(undefined, myColor, sans.slice(0, k));
    const self = this;
    const book = () => { const h = P.game.history(); const map = new Map(); op.lines.forEach((l) => { const m = l.m.split(' '); if (m.length > h.length && h.every((s, i) => m[i] === s)) { const s = m[h.length]; const e = map.get(s) || { san: s, w: 0, lines: [] }; e.w += l.w; e.lines.push(l.name); map.set(s, e); } }); return [...map.values()]; };
    const sanToUci = (fen, san) => { const m = new Chess(fen).move(san); return m ? m.from + m.to + (m.promotion || '') : ''; };
    P.puzzle = {
      want: (fen) => book().map((b) => sanToUci(fen, b.san)),
      reply: () => { const b = book(); return b.length ? pickWeighted(b).san : null; },
      advance: (u, mine) => { if (mine) { self.sc.found++; if (!self.sc.wrongHere) self.sc.clean++; self.sc.wrongHere = false; self.render(); } },
      finished: () => self.sc.found >= self.sc.target || !book().length,
      onSolved: () => self.openingDone(),
      onWrong: (mv, fenBefore) => self.openingWrong(mv, fenBefore, book())
    };
    addMsg('coach', `<b>${esc(op.name)}</b>, after ${esc(fmtLine(new Chess().fen(), sans.slice(0, k)))}.<br>You’re <b>${colorName(myColor)}</b>. Find the next ${target} book move${target > 1 ? 's' : ''} for your side. The bot answers with theory.`);
    this.render();
  },
  async openingWrong(mv, fenBefore, book) {
    this.sc.wrongHere = true;
    const msg = addMsg('coach', `<span class="wtxt"><b>${fmtSan(mv.san)}</b> isn’t the book move here. Checking it…</span>`, [
      { label: 'Hint', keep: true, fn: () => this.openingHint(1) },
      { label: 'Show answer', keep: true, fn: () => this.openingHint(2) }
    ]);
    const pre = await analyzeNow(fenBefore), g = new Chess(fenBefore); g.move(mv.san);
    const post = await analyzeNow(g.fen());
    if (!msg.isConnected || !pre.lines[0] || !post.lines[0]) return;
    const sign = mv.color === 'w' ? 1 : -1, drop = winPct(sign * pre.lines[0].cp) - winPct(sign * post.lines[0].cp);
    const why = drop > 11 ? `It’s a real mistake: the evaluation goes from ${fmtEval(pre.lines[0])} to ${fmtEval(post.lines[0])}.` : drop > 5 ? `It’s a bit loose (${fmtEval(pre.lines[0])} → ${fmtEval(post.lines[0])}).` : `It’s playable (${fmtEval(post.lines[0])}), but theory continues differently here.`;
    msg.querySelector('.wtxt').innerHTML = `<b>${fmtSan(mv.san)}</b> isn’t the book move here. ${why} Try again.`;
  },
  openingHint(level) {
    if (!P.puzzle || P.over) return;
    const fen = P.game.fen(), wants = P.puzzle.want(fen);
    if (!wants.length) return;
    const u = wants[0], m = new Chess(fen).move(U(u));
    this.sc.wrongHere = true;
    B.marks.hint = level === 1 ? [u.slice(0, 2)] : [u.slice(0, 2), u.slice(2, 4)]; B.paint();
    addMsg('coach', level === 1 ? `Hint: the highlighted ${NAME[m.piece]} moves.` : `The book move is <b>${fmtSan(m.san)}</b>${wants.length > 1 ? ' (other book moves exist too)' : ''}. It’s highlighted — play it to continue.`);
  },
  openingDone() {
    const s = this.sc;
    Snd.play('end');
    addMsg('coach', `<b>Scenario complete.</b> You found ${s.found} book move${s.found === 1 ? '' : 's'}, ${s.clean} on the first try.${this.line ? ` This was the <b>${esc(this.line.name)}</b>.` : ''}`, [
      { label: 'Next scenario', go: true, fn: () => this.startOpening() },
      { label: 'Learn this line', fn: () => { LO.op = this.op; location.hash = 'learn-openings'; setTimeout(() => LO.open(this.line), 50); } }
    ]);
    this.render();
  },

  // ---- midgame: a developed position, played with the coach ----
  async startMidgame() {
    if (this.busy) return;
    this.busy = true; this.controls();
    const color = this.color();
    clearChat();
    const wait = addMsg('coach', 'Building a developed middlegame position…');
    let got = null;
    for (let tries = 0; tries < 5 && !got; tries++) {
      const op = rnd(OPENINGS), lines = op.lines.filter((l) => l.m.split(' ').length >= 16);
      if (!lines.length) continue;
      const line = rnd(lines), sans = line.m.split(' ');
      const g = new Chess(); sans.forEach((s) => g.move(s));
      let extra = 2 + Math.floor(Math.random() * 5);
      if ((g.history().length + extra) % 2 !== (color === 'w' ? 0 : 1)) extra++;
      let okRun = true;
      for (let i = 0; i < extra; i++) {
        const a = await Engine.analyze(g.fen(), { depth: 10, time: 500, multipv: 3 });
        if (P.mode !== 'random') { this.busy = false; return; }
        const c = g.turn() === 'w' ? 1 : -1, best = a.lines[0];
        if (!best || g.game_over()) { okRun = false; break; }
        const pool = a.lines.filter((l) => c * (best.cp - l.cp) <= 40);
        g.move(U(rnd(pool).uci));
      }
      if (!okRun || g.game_over()) continue;
      const v = (await Engine.analyze(g.fen(), { depth: 12, time: 700 })).lines[0];
      if (v && Math.abs(v.cp) <= 130 && !v.mate) got = { op, line, sans: g.history(), v };
    }
    wait.remove(); this.busy = false;
    if (!got) { addMsg('coach', 'Could not build a balanced position. Try again.'); this.controls(); return; }
    this.op = got.op; this.playing = true; P.puzzle = null;
    const myColor = got.sans.length % 2 === 0 ? 'w' : 'b';
    addMsg('coach', `A middlegame from the <b>${esc(got.op.name)}</b> (${esc(got.line.name)}), move ${Math.floor(got.sans.length / 2) + 1}. The evaluation is ${fmtEval(got.v)}. You’re <b>${colorName(myColor)}</b> — make a plan, attack or defend, and the coach will flag mistakes.`);
    const self = this;
    newSession({ color: myColor, history: got.sans, hooks: { onEnd: (res) => self.end(res) } });
    this.render();
  },

  // ---- endgame: any mix of material, played with the coach ----
  async startEndgame() {
    if (this.busy) return;
    this.busy = true; this.controls();
    const color = this.color();
    clearChat();
    const wait = addMsg('coach', 'Setting up an endgame and checking it with the engine…');
    let got = null;
    for (let tries = 0; tries < 12 && !got; tries++) {
      const fw = randomMaterialEndgame(); if (!fw) continue;
      const fen = color === 'w' ? fw : mirrorFen(fw);
      const l = (await Engine.analyze(fen, { depth: 12, time: 600 })).lines[0];
      if (P.mode !== 'random') { this.busy = false; return; }
      if (l && !l.mate && Math.abs(l.cp) <= 260) got = { fen, l };
    }
    wait.remove(); this.busy = false;
    if (!got) { addMsg('coach', 'Could not generate a balanced endgame. Try again.'); this.controls(); return; }
    this.playing = true; P.puzzle = null;
    const g = new Chess(got.fen), count = (c) => { const o = {}; g.board().forEach((r) => r.forEach((p) => { if (p && p.color === c && p.type !== 'k') o[p.type] = (o[p.type] || 0) + 1; })); return ['q', 'r', 'b', 'n', 'p'].filter((t) => o[t]).map((t) => `${o[t] > 1 ? o[t] + ' ' : ''}${NAME[t]}${o[t] > 1 ? 's' : ''}`).join(', ') || 'king only'; };
    addMsg('coach', `<b>Endgame.</b> White: ${count('w')}. Black: ${count('b')}. Evaluation ${fmtEval(got.l)}.<br>You’re <b>${colorName(color)}</b>. Activate your king, push passed pawns, and play it to the end.`);
    const self = this;
    newSession({ fen: got.fen, color, hooks: { onEnd: (res) => self.end(res) } });
    this.render();
  },
  end(res) {
    Snd.play('end');
    addMsg('coach', res.type === 'mate' ? (res.winner === P.color ? '<b>Checkmate — you win!</b>' : '<b>Checkmate.</b> The bot wins this one.') : `<b>Draw</b> by ${res.why}.`, [
      { label: 'New scenario', go: true, fn: () => this.generate() },
      { label: 'Change type', fn: () => this.back() }
    ]);
  },
  back() { P.active = false; P.puzzle = null; P.gen++; Engine.clear(); this.playing = false; clearChat(); this.render(); this.idleBoard(); },
  controls() {
    if (!this.playing) { $('#controls').innerHTML = `<button class="btn go big" id="rgGo" type="button"${this.busy ? ' disabled' : ''}>${this.busy ? 'Generating…' : 'Generate'}</button>`; $('#rgGo').onclick = () => this.generate(); return; }
    $('#controls').innerHTML = `<button class="btn go" id="rgNew" type="button"${this.busy ? ' disabled' : ''}>New scenario</button><button class="btn" id="rgHint" type="button">Hint</button><button class="btn" id="rgBack" type="button">Change type</button>`;
    $('#rgNew').onclick = () => this.generate();
    $('#rgHint').onclick = () => (this.kind === 'opening' ? this.openingHint(1) : hint(null));
    $('#rgBack').onclick = () => this.back();
  }
};

// ===================================================================
//  Practice: Puzzles — 2 to 4 move combinations
// ===================================================================
const PZ_LV = { easy: { n: 2, label: 'Easy', moves: '2 moves' }, intermediate: { n: 3, label: 'Intermediate', moves: '3–4 moves' }, hard: { n: 4, label: 'Hard', moves: '4–5 moves' } };
// Older banks have no lv field: fall back to the move count.
const pzLevel = (p) => p.lv || (p.n <= 2 ? 'easy' : p.n === 3 ? 'intermediate' : 'hard');
function pinSkewer(fen, sq) {
  const b = new Chess(fen).board(), f0 = FILES.indexOf(sq[0]), r0 = 8 - +sq[1], p = b[r0][f0];
  if (!p || !'brq'.includes(p.type)) return null;
  const dirs = [];
  if (p.type !== 'b') dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
  if (p.type !== 'r') dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
  for (const [df, dr] of dirs) {
    let f = f0 + df, r = r0 + dr, first = null;
    while (f >= 0 && f < 8 && r >= 0 && r < 8) {
      const q = b[r][f];
      if (q) {
        if (q.color === p.color) break;
        if (!first) first = q;
        else {
          const v1 = first.type === 'k' ? 100 : VAL[first.type], v2 = q.type === 'k' ? 100 : VAL[q.type];
          if (v2 > v1 && v1 < VAL[p.type] + 1 && first.type !== 'p') return 'Pin';
          if (v1 > v2 && v2 >= 3) return 'Skewer';
          break;
        }
      }
      f += df; r += dr;
    }
  }
  return null;
}
function puzzleTheme(p) {
  if (p.mate) return p.mate === 2 ? 'Mate in 2' : `Mate in ${p.mate}`;
  const g = new Chess(p.fen); g.move(U(p.first));
  const solver = g.turn(), sign = solver === 'w' ? 1 : -1, m0 = sign * material(g.fen());
  const th = new Set();
  p.sol.forEach((u, i) => {
    const fen = g.fen(), mv = g.move(U(u));
    if (!mv || i % 2) return;
    const f = features(fen, u);
    if (f.some((x) => x.startsWith('forks'))) th.add('Fork');
    const ps = pinSkewer(g.fen(), mv.to); if (ps) th.add(ps);
    const before = attackSet(fen, solver, mv.from), after = attackSet(g.fen(), solver, mv.to);
    const big = new Chess(g.fen()).board().flat().filter(Boolean).filter((q) => q.color !== solver && 'qrk'.includes(q.type));
    const sqOf = (q) => { const b = g.board(); for (let r = 0; r < 8; r++) for (let ff = 0; ff < 8; ff++) if (b[r][ff] === q) return sqName(ff, r); return null; };
    if (mv.piece !== 'k' && big.some((q) => { const s = sqOf(q); return s && after.has(s) && !before.has(s); })) th.add('Discovered attack');
    if (i === 0) {
      const g2 = new Chess(g.fen()); if (p.sol[1]) g2.move(U(p.sol[1])); if (p.sol[2]) g2.move(U(p.sol[2]));
      if (sign * material(g2.fen()) < m0 - 1) th.add('Sacrifice');
    }
  });
  if (!th.size) th.add('Winning material');
  return [...th].join(' · ');
}
const PZM = {
  lv: 'easy', cur: null, playing: false,
  enter() { clearChat(); this.next(); },
  pool() { return (window.PUZZLES || []).filter((p) => pzLevel(p) === this.lv); },
  st() { stats.pz = stats.pz || {}; return (stats.pz[this.lv] = stats.pz[this.lv] || { solved: 0, tried: 0, streak: 0, done: [] }); },
  render() {
    P.mode = 'puzzles';
    const p = this.cur, s = this.st(), lv = PZ_LV[this.lv];
    head('Puzzles', `${lv.label} · find a ${p ? p.n : lv.moves.replace(' moves', '')}-move combination`);
    const goal = !p ? '' : p.mate ? `Checkmate in ${p.mate}` : `Win material — a ${p.n}-move line`;
    setModeBox(`<div class="pick" style="gap:10px">
      <div class="seg col" id="pzLv">${Object.entries(PZ_LV).map(([k, v]) => `<button type="button" data-k="${k}" class="${this.lv === k ? 'on' : ''}">${v.label}<small>${v.moves}</small></button>`).join('')}</div>
      ${p ? `<div class="ecard" style="margin:0"><div class="ico" style="background:${p.mate ? '#ca3431' : '#f7c045'}">${ICON.puzzles.replace(/#81b64c/g, '#fff')}</div><div style="flex:1"><h2>${colorName(this.solver)} to move</h2><p>${goal}${this.solved ? ` · <b style="color:#a3d160">${esc(puzzleTheme(p))}</b>` : ''}</p></div></div>` : ''}
      <div class="stat" style="padding:0"><div><b>${s.solved}</b>solved</div><div><b>${s.tried}</b>tried</div><div><b>${s.streak}</b>streak</div><div style="margin-left:auto">${this.pool().length} puzzles</div></div>
    </div>`);
    $('#pzLv').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k && k !== this.lv) { this.lv = k; this.next(); } };
    renderMoves(); this.controls();
  },
  next() {
    const pool = this.pool(), s = this.st();
    if (!pool.length) { this.cur = null; this.render(); addMsg('coach', 'No puzzles at this level yet.'); return; }
    let fresh = pool.filter((p) => !s.done.includes(p.id));
    if (!fresh.length) { s.done = []; fresh = pool; }
    this.start(rnd(fresh));
  },
  start(p) {
    this.cur = p; this.solved = false; this.failed = false; this.hints = 0; this.i = 0;
    clearChat();
    const g = new Chess(p.fen); g.move(U(p.first));
    this.solver = g.turn();
    boardSession(p.fen, this.solver);
    this.render();
    const self = this;
    setTimeout(() => {
      if (this.cur !== p || P.mode !== 'puzzles') return;
      makeMove(U(p.first), null);
      P.gen++;
      addMsg('coach', `${colorName(opp(this.solver))} just played <b>${fmtSan(P.moves[0].san)}</b>. Find the best line for ${colorName(this.solver)} — ${p.mate ? `checkmate in ${p.mate}` : `a ${p.n}-move combination that wins material`}.`);
      P.puzzle = {
        want: () => [p.sol[self.i]],
        acceptMate: true,
        reply: () => p.sol[self.i] || null,
        advance: () => { self.i++; },
        finished: () => self.i >= p.sol.length,
        onSolved: () => self.done(true),
        onWrong: (mv) => self.wrong(mv)
      };
      renderBars();
    }, 650);
  },
  wrong(mv) {
    if (!this.failed) { this.failed = true; const s = this.st(); s.tried++; s.streak = 0; saveStats(); this.render(); }
    Snd.play('alert');
    addMsg('coach', `<b>${fmtSan(mv.san)}</b> isn’t it. Try again.`, [
      { label: 'Hint', keep: true, fn: () => this.hint() },
      { label: 'Show solution', keep: true, fn: () => this.reveal() }
    ]);
  },
  hint() {
    if (!this.cur || this.solved || !P.puzzle) return;
    const u = this.cur.sol[this.i]; if (!u) return;
    this.hints++;
    if (!this.failed) { this.failed = true; const s = this.st(); s.tried++; s.streak = 0; saveStats(); this.render(); }
    B.marks.hint = this.hints === 1 ? [u.slice(0, 2)] : [u.slice(0, 2), u.slice(2, 4)]; B.paint();
    const m = new Chess(P.game.fen()).move(U(u));
    addMsg('coach', this.hints === 1 ? `Hint: move the highlighted ${NAME[m.piece]}.` : `Hint: the ${NAME[m.piece]} goes to the highlighted square.`);
  },
  async reveal() {
    if (!this.cur || this.solved || !P.puzzle) return;
    if (!this.failed) { this.failed = true; const s = this.st(); s.tried++; s.streak = 0; saveStats(); }
    const p = this.cur, gen = ++P.gen;
    P.thinking = true; B.marks.hint = null;
    addMsg('coach', `Solution: <b>${esc(fmtLine(P.game.fen(), pvSans(P.game.fen(), p.sol.slice(this.i), 8)))}</b>`);
    while (this.i < p.sol.length) {
      await sleep(750);
      if (gen !== P.gen || this.cur !== p) return;
      makeMove(U(p.sol[this.i]), null); this.i++;
    }
    P.thinking = false; P.over = true; this.solved = true; P.puzzle = null;
    this.after(false);
  },
  done() {
    this.solved = true; P.puzzle = null;
    const s = this.st();
    if (!this.failed) { s.tried++; s.solved++; s.streak++; }
    if (!s.done.includes(this.cur.id)) s.done.push(this.cur.id);
    saveStats(); Snd.play('end');
    this.after(!this.failed);
  },
  after(clean) {
    const p = this.cur;
    addMsg('coach', `${clean ? '<b>Solved!</b>' : '<b>Puzzle complete.</b>'} Theme: <b>${esc(puzzleTheme(p))}</b>.<br><span class="hint">Full line: ${esc(fmtLine(new Chess(p.fen).fen(), pvSans(p.fen, [p.first, ...p.sol], 12)))}</span>`, [
      { label: 'Next puzzle', go: true, fn: () => this.next() },
      { label: 'Retry', fn: () => this.start(p) }
    ]);
    this.render();
  },
  controls() {
    $('#controls').innerHTML = `<button class="btn" id="pzHint" type="button">Hint</button><button class="btn" id="pzShow" type="button">Show solution</button><button class="btn go" id="pzNext" type="button">Next puzzle</button>`;
    $('#pzHint').onclick = () => this.hint();
    $('#pzShow').onclick = () => this.reveal();
    $('#pzNext').onclick = () => this.next();
  }
};

// ===================================================================
//  Mode switching
// ===================================================================
const MODES = {
  openings: { render: () => O.render(), controls: () => O.controls() },
  endgames: { render: () => EGM.render(), controls: () => EGM.controls() },
  review: { render: () => R.render(), controls: () => (P.active ? R.controlsPlaying() : R.game && !R.loading ? R.controls() : null) },
  'learn-openings': { render: () => LO.render(), controls: () => LO.controls(), enter: () => LO.enter(), nav: (k) => LO.nav(k) },
  'learn-endgames': { render: () => LE.render(), controls: () => LE.controls(), enter: () => LE.enter(), nav: (k) => LE.nav(k) },
  random: { render: () => RG.render(), controls: () => RG.controls(), enter: () => RG.enter() },
  puzzles: { render: () => PZM.render(), controls: () => PZM.controls(), enter: () => PZM.enter() }
};
const saved = {};
function setMode(m) {
  if (!MODES[m]) m = 'openings';
  if (P.mode === m && document.body.dataset.ready) return;
  // keep each mode's chat when switching away
  saved[P.mode] = { chat: $('#chatLog').innerHTML };
  P.active = false; P.gen++; Engine.clear(); B.arrows = []; P.view = null; P.puzzle = null; P.thinking = false; P.over = false; disablePending(); renderNav();
  LO.stopAuto?.(); LE.stopAuto?.();
  if (B.marks) B.marks.hint = null;
  P.mode = m; document.body.dataset.ready = 1;
  document.querySelectorAll('.nav[data-mode]').forEach((a) => a.classList.toggle('on', a.dataset.mode === m));
  $('#chatLog').innerHTML = saved[m]?.chat || '';
  $('#chatLog').querySelectorAll('.acts button').forEach((b) => (b.disabled = true));
  if (MODES[m].enter) MODES[m].enter();
  else if (m === 'openings') { O.started = false; O.render(); O.preview(); clearChat(); if (O.forceLine) O.start(); }
  else if (m === 'endgames') {
    EGM.picking = true; EGM.t = null; clearChat();
    P.game = new Chess('8/8/8/4k3/8/8/8/4K2Q w - - 0 1'); P.startFen = P.game.fen(); P.color = 'w';
    B.orient = 'w'; B.build(); B.setPosition(P.game.fen()); syncMarks(); EGM.render(); renderBars();
    addMsg('coach', 'Choose an endgame type or start a random one. You’ll play the side with the advantage, and the bot defends until checkmate.');
  } else {
    clearChat(); R.render();
    if (!R.game) { P.game = new Chess(); P.startFen = P.game.fen(); B.build(); B.setPosition(P.game.fen()); syncMarks(); renderBars(); }
  }
}
addEventListener('hashchange', () => setMode(location.hash.slice(1)));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeSettings(); return; }
  if (e.target.matches('input,textarea,select') || $('#modal').classList.contains('open')) return;
  if (P.active) {
    const k = { ArrowLeft: 'prev', ArrowRight: 'next', ArrowUp: 'first', ArrowDown: 'last' }[e.key];
    if (k) { e.preventDefault(); navStep(k); return; }
  } else if (MODES[P.mode]?.nav) {
    const k = { ArrowLeft: 'prev', ArrowRight: 'next', ArrowUp: 'first', ArrowDown: 'last' }[e.key];
    if (k) { e.preventDefault(); MODES[P.mode].nav(k); return; }
  }
  if (P.mode === 'review' && !P.active && R.game && !R.loading) {
    if (e.key === 'ArrowLeft') R.nav('prev'); else if (e.key === 'ArrowRight') R.nav('next');
    else if (e.key === 'ArrowUp') R.nav('first'); else if (e.key === 'ArrowDown') R.nav('last');
  }
  if (e.key === 'f' || e.key === 'F') flip();
});

// ===================================================================
//  Settings
// ===================================================================
function applySettings() {
  const [l, d, , tex, lc, dc] = THEMES[set.theme] || THEMES.green;
  const rs = document.documentElement.style;
  rs.setProperty('--light', l); rs.setProperty('--dark', d);
  rs.setProperty('--tex', tex ? TEX[tex] : 'none');
  rs.setProperty('--lc', lc || d); rs.setProperty('--dc', dc || l);
  document.body.classList.toggle('noeval', !set.evalbar);
  fitBoard();
}
function settingsBody() {
  const sel = (id, opts) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${v}"${String(set[id]) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const sw = (id) => `<input type="checkbox" class="sw" id="${id}"${set[id] ? ' checked' : ''}>`;
  $('#setBody').innerHTML = `
    <h3>Pieces</h3><div class="swatches" id="psets">${Object.entries(PIECESETS).map(([k, n]) => `<button type="button" class="pset${set.pieces === k ? ' on' : ''}" data-k="${k}" title="${n}" aria-label="${n} pieces"><img alt="" src="pieces/${k}/wN.svg"></button>`).join('')}</div>
    <h3>Board</h3><div class="swatches" id="themes">${Object.entries(THEMES).map(([k, [a, b, n, tex]]) => `<button type="button" class="swatch${set.theme === k ? ' on' : ''}" data-k="${k}" title="${n}" aria-label="${n} board" style="background:${tex ? TEX[tex].replace(/"/g, "'") : 'none'}"><i style="background:${a}"></i><i style="background:${b}"></i><i style="background:${b}"></i><i style="background:${a}"></i></button>`).join('')}</div>
    <h3>Board &amp; moves</h3>
    <div class="srow"><label for="coords">Coordinates</label>${sel('coords', [['inside', 'Inside'], ['outside', 'Outside'], ['none', 'None']])}</div>
    <div class="srow"><label for="notation">Piece notation</label>${sel('notation', [['figurine', 'Figurine'], ['text', 'Text']])}</div>
    <div class="srow"><label for="method">Move method</label>${sel('method', [['both', 'Drag or click'], ['drag', 'Drag pieces'], ['click', 'Click squares']])}</div>
    <div class="srow"><label for="anim">Piece animation</label>${sel('anim', [['none', 'None'], ['slow', 'Slow'], ['default', 'Default'], ['fast', 'Fast']])}</div>
    <div class="srow"><label for="highlight">Highlight last move</label>${sw('highlight')}</div>
    <div class="srow"><label for="legal">Show legal moves</label>${sw('legal')}</div>
    <div class="srow"><label for="autoQueen">Always promote to queen</label>${sw('autoQueen')}</div>
    <div class="srow"><label for="sound">Sounds</label>${sw('sound')}</div>
    <div class="srow"><label for="evalbar">Evaluation bar</label>${sw('evalbar')}</div>
    <h3>Coach &amp; bot</h3>
    <div class="srow"><label for="strength">Bot strength</label>${sel('strength', [['beginner', 'Beginner (800)'], ['intermediate', 'Intermediate (1400)'], ['advanced', 'Advanced (2000)'], ['max', 'Maximum']])}</div>
    <div class="srow"><label for="coachOn">Coach comments on</label>${sel('coachOn', [['inaccuracy', 'Inaccuracies and worse'], ['mistake', 'Mistakes and blunders'], ['blunder', 'Blunders only'], ['every', 'Every move']])}</div>
    <div class="srow"><label for="lineLen">Opening line length</label>${sel('lineLen', [[10, '10 moves'], [15, '15 moves'], [20, '20 moves'], [25, '25 moves']])}</div>
    <div class="srow"><label for="variety">Opening lines the bot plays</label>${sel('variety', [['main', 'Main lines'], ['balanced', 'Mixed'], ['sharp', 'Sharp lines (gambits & trades)'], ['rare', 'Rare lines']])}</div>
    <p class="hint">Engine: <span id="engName">${esc(Engine.fallback ? 'built-in (Stockfish unavailable)' : Engine.label || 'Stockfish')}</span>. Settings are saved in this browser.</p>`;
  $('#psets').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) { set.pieces = k; saveSet(); B.refreshImages(); renderBars(); settingsBody(); } };
  $('#themes').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) { set.theme = k; saveSet(); applySettings(); settingsBody(); } };
  $('#setBody').querySelectorAll('select,input.sw').forEach((el) => {
    el.onchange = () => {
      set[el.id] = el.type === 'checkbox' ? el.checked : el.id === 'lineLen' ? +el.value : el.value;
      saveSet(); applySettings();
      if (['coords'].includes(el.id)) { B.build(); }
      if (['highlight', 'legal'].includes(el.id)) B.paint();
      if (el.id === 'notation') renderMoves(P.mode === 'review' && !P.active && R.game ? (i) => R.show(i) : null, P.mode === 'review' && !P.active && R.game ? R.ply - 1 : undefined);
      if (el.id === 'strength') renderBars();
      if (el.id === 'lineLen' && P.mode === 'openings' && O.started) O.headLine();
      if (el.id === 'variety' && P.mode === 'openings' && !O.started) O.picker();
    };
  });
}
function openSettings() { settingsBody(); $('#modal').classList.add('open'); $('#closeSet').focus(); }
function closeSettings() { $('#modal').classList.remove('open'); }
$('#settingsBtn').onclick = openSettings;
$('#closeSet').onclick = closeSettings;
$('#modal').onclick = (e) => { if (e.target.id === 'modal') closeSettings(); };

// ===================================================================
//  Boot
// ===================================================================
B.bind();
applySettings();
Engine.onStatus = (s) => { $('#engineStatus').textContent = 'Engine: ' + s; };
Engine.init().then((ok) => {
  if (!ok) addMsg('coach', 'Stockfish couldn’t start, so a simpler built-in engine is standing in. Move checks will be rougher.');
  else if (window.__nativeApp && !Engine.native) addMsg('coach', 'Tip: for a much stronger engine that works offline, install Stockfish with Homebrew (<b>brew install stockfish</b>) and reopen the app.');
});
addEventListener('hashchange', () => Store.set('ct-mode', location.hash.slice(1)));
setMode(location.hash.slice(1) || Store.get('ct-mode') || 'openings');

// Hooks for the Mac app's menus, and PGN files dropped on the window
window.ChessTrainer = {
  loadPGN(text) { if (P.mode !== 'review') { location.hash = 'review'; setMode('review'); } R.load(String(text || '')); },
  setMode(m) { location.hash = m; setMode(m); },
  openSettings, flip
};
document.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
document.addEventListener('drop', async (e) => {
  const f = e.dataTransfer?.files?.[0];
  if (!f) return;
  e.preventDefault();
  window.ChessTrainer.loadPGN(await f.text());
});
}
