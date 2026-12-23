// Builds prototype/puzzles.js from tools/out/puzzles.json (written by tools/puzgen.html).
// Checks every move is legal, recounts the solver's moves, confirms mates, removes duplicates.
// Run: node tools/build_puzzles.js
const fs = require('fs');
const path = require('path');
const { Chess } = require('../mac/vendor/chess.js');
const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'out/puzzles.json'), 'utf8'));
const U = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const out = [], seen = new Set();
let dropped = 0;
for (const p of src) {
  const g = new Chess(p.fen);
  if (!g.move(U(p.first))) { dropped++; continue; }
  const key = g.fen().split(' ').slice(0, 2).join(' ');
  if (seen.has(key)) { dropped++; continue; }
  // forcing = every solver move is a check or a capture (the opponent's replies are nearly forced)
  let ok = true, forcing = true;
  p.sol.forEach((u, i) => {
    if (!ok) return;
    const m = g.move(U(u));
    if (!m) { ok = false; return; }
    if (i % 2 === 0 && !/[+#]/.test(m.san) && !m.captured) forcing = false;
  });
  if (!ok || p.sol.length % 2 === 0) { dropped++; continue; }
  const n = (p.sol.length + 1) / 2;
  if (n < 2 || n > 5) { dropped++; continue; }
  // Levels: easy = 2 moves; intermediate = 3 moves, or a 4-move forcing line;
  // hard = 4-5 moves with at least one quiet move. 5-move forcing lines are left out.
  const lv = n === 2 ? 'easy' : n === 3 || (n === 4 && forcing) ? 'intermediate' : !forcing ? 'hard' : null;
  if (!lv) { dropped++; continue; }
  if (p.mate && !g.in_checkmate()) { dropped++; continue; }
  seen.add(key);
  out.push({ fen: p.fen, first: p.first, sol: p.sol, n, mate: g.in_checkmate() ? n : 0, lv, forcing });
}
const LV = ['easy', 'intermediate', 'hard'];
out.sort((a, b) => LV.indexOf(a.lv) - LV.indexOf(b.lv) || a.n - b.n || b.mate - a.mate);
// Stable ids (a hash of the position), so solved puzzles stay marked when the bank is rebuilt.
const hash = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36); };
out.forEach((p) => (p.id = 'z' + hash(p.fen + p.first)));
const body = out.map((p) => `{id:'${p.id}',lv:'${p.lv}',fen:'${p.fen}',first:'${p.first}',sol:'${p.sol.join(' ')}'.split(' '),n:${p.n},mate:${p.mate}${p.forcing ? ',forcing:1' : ''}}`).join(',\n');
fs.writeFileSync(path.join(__dirname, '../prototype/puzzles.js'),
  `// Puzzle bank, generated with Stockfish by tools/puzgen.html and tools/build_puzzles.js.\n// Each puzzle starts with the opponent's move (first); sol alternates solver and reply moves.\n// n = solver moves; lv = level (easy: 2 moves · intermediate: 3, or a 4-move forcing line ·
// hard: 4-5 moves with a quiet move); forcing = every solver move is a check or capture.
// mate = n when the line ends in checkmate.\nwindow.PUZZLES = [\n${body}\n];\n`);
const by = LV.map((lv) => { const q = out.filter((p) => p.lv === lv); return `${lv}: ${q.length} (${[2, 3, 4, 5].map((n) => q.filter((p) => p.n === n).length ? `${q.filter((p) => p.n === n).length}×${n}` : '').filter(Boolean).join(' ')}; ${q.filter((p) => p.mate).length} mates, ${q.filter((p) => p.forcing).length} forcing)`; });
console.log(`wrote ${out.length} puzzles, dropped ${dropped} · ${by.join(' · ')}`);
