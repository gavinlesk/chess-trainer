// Engine wrapper: native Stockfish in the Mac app, Stockfish 10 (asm.js) in a
// Web Worker in the browser, and a small JavaScript search if neither starts.
// analyze(fen, opts) resolves to { fen, lines:[{ uci, cp, mate, pv:[uci] }] }
// with cp from White's point of view (mate converted to a large cp value).
(function () {
  const MATE = 10000;
  const toWhite = (fen, v) => (fen.split(' ')[1] === 'w' ? v : -v);

  const E = {
    worker: null, ready: false, fallback: false, queue: [], job: null,
    cache: new Map(), onStatus: () => {},

    init() {
      return new Promise((resolve) => {
        let done = false;
        const finish = (ok) => {
          if (done) return; done = true;
          this.ready = ok; this.fallback = !ok;
          this.onStatus(ok ? this.label : 'Built-in engine');
          resolve(ok);
          this.pump();
        };
        const onmsg = (line) => {
          if (line === 'uciok') {
            if (this.native) {
              this.worker.postMessage('setoption name Threads value ' + (window.__nativeEngine.threads || 2));
              this.worker.postMessage('setoption name Hash value 128');
            }
            this.worker.postMessage('isready');
          } else if (line === 'readyok' && !done) finish(true);
          else this.onLine(line);
        };
        try {
          if (window.__nativeEngine && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.engine) {
            // Mac app: a native Stockfish process, reached through a message handler
            this.native = true;
            this.label = window.__nativeEngine.name || 'Stockfish (native)';
            this.worker = { postMessage: (c) => window.webkit.messageHandlers.engine.postMessage(c) };
            window.__engineLines = (lines) => lines.forEach(onmsg);
          } else {
            // Browser: Stockfish 10 (GPLv3) loads from cdnjs inside a blob worker
            this.label = 'Stockfish 10';
            const src = 'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js';
            const blob = new Blob([`importScripts('${src}');`], { type: 'application/javascript' });
            this.worker = new Worker(URL.createObjectURL(blob));
            this.worker.onmessage = (e) => onmsg(typeof e.data === 'string' ? e.data : '');
            this.worker.onerror = () => finish(false);
          }
          this.worker.postMessage('uci');
          setTimeout(() => finish(false), 12000);
        } catch (err) { finish(false); }
      });
    },

    analyze(fen, { depth = 13, time = 1200, multipv = 1 } = {}) {
      if (this.native) depth += 6; // the native engine is far faster, so search deeper in the same time
      const key = fen + '|' + multipv;
      const hit = this.cache.get(key);
      if (hit && hit.depth >= depth) return Promise.resolve(hit.res);
      // no search on finished games: Stockfish has no move to return there
      const g = new Chess(fen);
      if (g.game_over()) {
        const cp = g.in_checkmate() ? (g.turn() === 'w' ? -MATE : MATE) : 0;
        return Promise.resolve({ fen, lines: [{ uci: '', cp, mate: g.in_checkmate() ? 0 : null, pv: [] }], terminal: true });
      }
      return new Promise((resolve) => {
        this.queue.push({ fen, depth, time, multipv, resolve, key, lines: [] });
        this.pump();
      });
    },

    pump() {
      if (this.job || !this.queue.length) return;
      if (!this.ready && !this.fallback) return;
      const job = (this.job = this.queue.shift());
      if (this.fallback) {
        setTimeout(() => this.finishJob(MiniEngine.search(job.fen, job.multipv)), 10);
        return;
      }
      const w = this.worker;
      w.postMessage('setoption name MultiPV value ' + job.multipv);
      w.postMessage('position fen ' + job.fen);
      w.postMessage('go depth ' + job.depth + ' movetime ' + job.time);
      // watchdog: never let one search block the queue
      job.timer = setTimeout(() => { if (this.job === job) { job.stopped = true; this.finishJob(job.lines.filter(Boolean)); } }, job.time + 4000);
    },

    onLine(line) {
      const job = this.job;
      if (!job) return;
      if (line.startsWith('info') && line.includes(' pv ') && !line.includes('bound')) {
        const t = line.split(' ');
        const get = (k) => t[t.indexOf(k) + 1];
        const k = t.includes('multipv') ? +get('multipv') : 1;
        const si = t.indexOf('score');
        let cp, mate = null;
        if (t[si + 1] === 'mate') { mate = +t[si + 2]; cp = mate > 0 ? MATE - mate * 10 : -MATE - mate * 10; }
        else cp = +t[si + 2];
        if (mate !== null) mate = toWhite(job.fen, mate);
        job.lines[k - 1] = { uci: t[t.indexOf('pv') + 1], cp: toWhite(job.fen, cp), mate, pv: t.slice(t.indexOf('pv') + 1, t.indexOf('pv') + 13) };
      } else if (line.startsWith('bestmove')) {
        const best = line.split(' ')[1];
        let lines = job.lines.filter(Boolean);
        if (!lines.length && best && best !== '(none)') lines = [{ uci: best, cp: 0, mate: null, pv: [best] }];
        this.finishJob(lines);
      }
    },

    finishJob(lines) {
      const job = this.job; this.job = null;
      clearTimeout(job.timer);
      const res = { fen: job.fen, lines };
      if (lines.length && !job.stopped) this.cache.set(job.key, { depth: job.depth, res });
      job.resolve(res);
      this.pump();
    },

    // Drop queued work (current search finishes quickly on its own).
    clear() {
      this.queue.forEach((j) => j.resolve({ fen: j.fen, lines: [], cancelled: true }));
      this.queue = [];
      if (this.job && this.worker && !this.fallback) { this.job.stopped = true; this.worker.postMessage('stop'); }
    }
  };

  // ---- Fallback: alpha-beta search on chess.js, depth 2 + capture extension ----
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const MiniEngine = {
    evalBoard(g) {
      let s = 0;
      const b = g.board();
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        const p = b[r][f]; if (!p) continue;
        const centre = 3.5 - Math.max(Math.abs(3.5 - r), Math.abs(3.5 - f));
        let v = VAL[p.type] + (p.type === 'p' ? (p.color === 'w' ? 6 - r : r - 1) * 8 : 0) + (p.type !== 'k' ? centre * 4 : 0);
        s += p.color === 'w' ? v : -v;
      }
      return s;
    },
    negamax(g, depth, a, b, ply) {
      if (g.in_checkmate()) return -MATE + ply * 10;
      if (g.in_draw() || g.in_stalemate()) return 0;
      const sign = g.turn() === 'w' ? 1 : -1;
      if (depth <= 0) {
        const stand = sign * this.evalBoard(g);
        if (stand >= b || depth < -2) return stand;
        a = Math.max(a, stand);
        for (const m of g.moves({ verbose: true }).filter((m) => m.captured)) {
          g.move(m); const v = -this.negamax(g, depth - 1, -b, -a, ply + 1); g.undo();
          if (v >= b) return v; if (v > a) a = v;
        }
        return a;
      }
      const ms = g.moves({ verbose: true }).sort((x, y) => (y.captured ? VAL[y.captured.toLowerCase()] : 0) - (x.captured ? VAL[x.captured.toLowerCase()] : 0));
      for (const m of ms) {
        g.move(m); const v = -this.negamax(g, depth - 1, -b, -a, ply + 1); g.undo();
        if (v >= b) return v; if (v > a) a = v;
      }
      return a;
    },
    search(fen, multipv) {
      const g = new Chess(fen);
      const scored = g.moves({ verbose: true }).map((m) => {
        g.move(m); const v = -this.negamax(g, 1, -Infinity, Infinity, 1); g.undo();
        const uci = m.from + m.to + (m.promotion || '');
        return { uci, cp: toWhite(fen, v), mate: null, pv: [uci], s: v };
      }).sort((x, y) => y.s - x.s);
      return scored.slice(0, multipv);
    }
  };

  window.Engine = E;
})();
