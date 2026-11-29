// Puzzle generators from the Academic English crossword engine and Staff Room starters.
import { shuffle } from './staff-questions.mjs';

const plain = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
// The word as students see it: the first of "visitor / user", without "(…)" notes
const show = s => String(s || '').split(/\s*\/\s*/)[0].replace(/\s*\([^)]*\)\s*/g, ' ').trim();
const letters = s => plain(show(s)).replace(/[^A-Za-z]/g, '').toUpperCase();
// "(4,2,6)": letters in each word; a hyphen shows as "-" ("(5-2)"); apostrophes don't count
function enumeration(s){
  const t = plain(show(s)).replace(/['’]/g, '');
  const parts = t.split(/([\s-]+)/).filter(x => x !== ''), out = [];
  for (const p of parts) {
    if (/^[\s-]+$/.test(p)) { if (out.length) out.push(p.includes('-') ? '-' : ','); continue; }
    const n = p.replace(/[^A-Za-z]/g, '').length; if (n) out.push(String(n));
  }
  while (out.length && /[,-]/.test(out[out.length - 1])) out.pop();
  return '(' + out.join('') + ')';
}
// Does the clue give the word away? Each part of the word with 3+ letters (not "of", "the"…) is looked for at the start of
// a word in the clue: the whole part when it's short, else its first letters (advertiser → "advertis", so "advertises" counts).
const SMALL = new Set(['the', 'and', 'for', 'with', 'from', 'into', 'onto', 'that', 'this', 'its', 'not', 'but', 'off', 'out']);
function stems(word){
  return plain(show(word)).toLowerCase().split(/[^a-z]+/).filter(p => p.length >= 3 && !SMALL.has(p))
    .map(p => p.length <= 5 ? p : p.slice(0, Math.max(5, p.length - 3)));
}
function gives(word, clue){
  const c = ' ' + plain(clue).toLowerCase().replace(/[^a-z]+/g, ' ') + ' ';
  return stems(word).some(s => c.includes(' ' + s));
}

function make(items, o){
  o = o || {};
  const n = o.n || 8, W = o.maxW || 13, H = o.maxH || 13, ms = o.ms || 70, R = o.rand || Math.random;
  const big = Math.max(W, H), seen = new Set();
  const pool = (items || []).filter(it => it && it.L && it.L.length >= 3 && it.L.length <= big && !seen.has(it.L) && seen.add(it.L));
  if (pool.length < 3) return null;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const t0 = now(); let best = null, tries = 0;
  while (tries < 12 || (now() - t0 < ms && tries < 400)) {
    tries++;
    const got = attempt(pool, n, W, H, R);
    if (got && (!best || got.score > best.score)) best = got;
    if (best && best.words.length >= Math.min(n, pool.length) && tries >= 60 && now() - t0 > ms / 2) break;
  }
  return best && best.words.length >= 3 ? finish(best) : null;
}
// One try: the first word in the middle, then each next word where it crosses best
function attempt(pool, n, W, H, R){
  const g = new Map(), key = (r, c) => r + ',' + c, at = (r, c) => g.get(key(r, c));
  const placed = []; let r0 = 0, r1 = 0, c0 = 0, c1 = 0, crossings = 0, nA = 0, nD = 0;
  // the words in a loose version of the order wanted: early words first, a little shuffled
  const cand = pool.slice(0, Math.min(pool.length, n + 10)).map((it, i) => ({it, k: i + R() * 6})).sort((a, b) => a.k - b.k).map(x => x.it);
  // the first word: one of the three longest of the first n
  const head = cand.slice(0, n).map((it, i) => ({it, i})).sort((a, b) => b.it.L.length - a.it.L.length).slice(0, 3);
  const first = head[Math.floor(R() * head.length)].it;
  const fd = first.L.length <= W && (first.L.length > H || R() < .5) ? 'a' : first.L.length <= H ? 'd' : null;
  if (!fd) return null;
  const put = (it, r, c, d, x) => {
    const [dr, dc] = d === 'a' ? [0, 1] : [1, 0], cells = [];
    for (let i = 0; i < it.L.length; i++) { const rr = r + dr * i, cc = c + dc * i, k = key(rr, cc);
      const cell = g.get(k) || {ch: it.L[i]}; cell[d] = true; g.set(k, cell); cells.push([rr, cc]); }
    if (!placed.length) { r0 = r; c0 = c; r1 = r + dr * (it.L.length - 1); c1 = c + dc * (it.L.length - 1); }
    else { r0 = Math.min(r0, r); c0 = Math.min(c0, c); r1 = Math.max(r1, r + dr * (it.L.length - 1)); c1 = Math.max(c1, c + dc * (it.L.length - 1)); }
    placed.push({it, r, c, d, cells}); crossings += x; if (d === 'a') nA++; else nD++;
  };
  put(first, 0, 0, fd, 0);
  // Where a word can go: across or down through a letter it shares with a word already in, crossing that word
  const spots = it => {
    const L = it.L, out = [];
    for (const [k, cell] of g) {
      if (cell.a && cell.d) continue;
      const [cr, cc] = k.split(',').map(Number), d = cell.a ? 'd' : 'a';
      for (let i = 0; i < L.length; i++) {
        if (L[i] !== cell.ch) continue;
        const r = d === 'd' ? cr - i : cr, c = d === 'a' ? cc - i : cc, f = fits(L, r, c, d);
        if (f) out.push(Object.assign(f, {r, c, d}));
      }
    }
    return out;
  };
  const fits = (L, r, c, d) => {
    const [dr, dc] = d === 'a' ? [0, 1] : [1, 0], len = L.length;
    if (at(r - dr, c - dc) || at(r + dr * len, c + dc * len)) return null;   // nothing just before or just after
    let x = 0;
    for (let i = 0; i < len; i++) {
      const rr = r + dr * i, cc = c + dc * i, cell = at(rr, cc);
      if (cell) { if (cell.ch !== L[i] || cell[d]) return null; x++; }
      else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return null;   // no letter beside a new letter
    }
    if (!x) return null;
    const nr0 = Math.min(r0, r), nc0 = Math.min(c0, c), nr1 = Math.max(r1, r + dr * (len - 1)), nc1 = Math.max(c1, c + dc * (len - 1));
    const w = nc1 - nc0 + 1, h = nr1 - nr0 + 1;
    if (w > W || h > H) return null;
    return {x, grow: w * h - (c1 - c0 + 1) * (r1 - r0 + 1), w, h};
  };
  const left = cand.filter(it => it !== first);
  for (let pass = 0; pass < 3 && placed.length < n && left.length; pass++) {
    for (let j = 0; j < left.length && placed.length < n; j++) {
      const it = left[j], s = spots(it); if (!s.length) continue;
      const lean = (nA - nD) * (/* fewer of one direction: prefer it */ 1);
      let top = null, topScore = -1e9;
      for (const p of s) {
        const sc = p.x * 6 - p.grow * 0.35 - Math.abs(p.w - p.h) * 0.8 + (p.d === 'd' ? lean : -lean) * 0.9 + R() * 3;
        if (sc > topScore) { topScore = sc; top = p; }
      }
      put(it, top.r, top.c, top.d, top.x); left.splice(j, 1); j--;
    }
  }
  const w = c1 - c0 + 1, h = r1 - r0 + 1;
  // the best try: the most words, then the most crossings, then the smallest and squarest grid
  const score = placed.length * 1000 + crossings * 12 - w * h * 0.6 - Math.abs(w - h) * 3;
  return {score, words: placed, r0, c0, w, h};
}
// Numbers in reading order (a square that starts an across word and a down word has one number), the grid's letters
function finish(b){
  const {w, h} = b, cells = Array(w * h).fill('');
  const words = b.words.map(p => {
    const r = p.r - b.r0, c = p.c - b.c0, idx = p.cells.map(([rr, cc]) => (rr - b.r0) * w + (cc - b.c0));
    idx.forEach((k, i) => { cells[k] = p.it.L[i]; });
    return Object.assign({}, p.it, {r, c, d: p.d, cells: idx});
  });
  const starts = [...new Set(words.map(x => x.cells[0]))].sort((a, b) => a - b), num = new Map(starts.map((k, i) => [k, i + 1]));
  words.forEach(x => { x.num = num.get(x.cells[0]); });
  const ord = (a, b) => a.num - b.num;
  return {w, h, cells, words, across: words.filter(x => x.d === 'a').sort(ord), down: words.filter(x => x.d === 'd').sort(ord),
    nums: Object.fromEntries([...num].map(([k, v]) => [k, v]))};
}


export const XW = {make, letters, enumeration, gives, show};

const wsShow = x => String(x.w).split(/\s*\/\s*/)[0].replace(/\s*\([^)]*\)\s*/g, ' ').trim();
const wsPlain = x => wsShow(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const wsL = x => wsPlain(x).replace(/[^a-z]/g, '').toUpperCase();
const wsOK = x => { const t = wsPlain(x), n = t.replace(/[^a-z]/g, '').length; return /^[a-z][a-z '’\-]*$/.test(t) && t.split(/\s+/).length <= 3 && n >= 4 && n <= 12; };
const WS_DIRS = [null, [[0,1],[1,0]], [[0,1],[1,0],[1,1]], [[0,1],[1,0],[1,1],[-1,1]],
  [[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0]], [[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0],[-1,-1],[1,-1]]];
const WS_FILL = 'EEEEEEAAAAAIIIIOOOOTTTTNNNNSSSSRRRRLLLHHHDDDCCCUUMMPPGGBBFFYWWKV';
const WS_RUDE = ['kcuf','tihs','tnuc','kcid','kcoc','ssip','tawt','tuls','gaf','stit','esra','ssa','nrop','knaw','izan','epar','hctib','xes','erohw'];   // written backwards
function wsMake(cands, n, size, dirs){
  const inside = (r, c) => r >= 0 && r < size && c >= 0 && c < size;
  for (let t = 0; t < 30; t++) {
    const g = Array.from({length: size}, () => Array(size).fill('')), placed = [];
    for (const it of [...cands.slice(0, n).sort((a, b) => b.L.length - a.L.length), ...cands.slice(n)]) {
      if (placed.length >= n) break;
      const L = it.L; let spot = null;
      for (const [dr, dc] of shuffle(dirs)) {
        const spots = [];
        for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
          if (!inside(r + dr * (L.length - 1), c + dc * (L.length - 1))) continue;
          let ov = 0, ok = true;
          for (let i = 0; i < L.length; i++) { const ch = g[r + dr * i][c + dc * i]; if (ch) { if (ch !== L[i]) { ok = false; break; } ov++; } }
          if (ok && ov < L.length) spots.push({r, c, dr, dc, ov});
        }
        if (spots.length) { const cross = spots.filter(x => x.ov), from = cross.length && Math.random() < .4 ? cross : spots; spot = from[Math.floor(Math.random() * from.length)]; break; }
      }
      if (!spot) continue;
      for (let i = 0; i < L.length; i++) g[spot.r + spot.dr * i][spot.c + spot.dc * i] = L[i];
      placed.push(Object.assign({}, it, {cells: [...Array(L.length).keys()].map(i => (spot.r + spot.dr * i) * size + spot.c + spot.dc * i)}));
    }
    if (placed.length < Math.min(n, 6)) continue;
    for (let f = 0; f < 60; f++) {
      const b = g.map(row => row.map(ch => ch || WS_FILL[Math.floor(Math.random() * WS_FILL.length)]));
      if (wsClean(b, placed, size)) return {b, placed};
    }
  }
  return null;
}
function wsClean(b, placed, size){
  const scan = W => { const out = [], seen = new Set();
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) { if (b[r][c] !== W[0]) continue;
      for (const [dr, dc] of WS_DIRS[5]) { const er = r + dr * (W.length - 1), ec = c + dc * (W.length - 1); if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        let ok = true; for (let i = 1; i < W.length; i++) if (b[r + dr * i][c + dc * i] !== W[i]) { ok = false; break; }
        if (!ok) continue; const a = r * size + c, z = er * size + ec, k = Math.min(a, z) + '-' + Math.max(a, z);
        if (!seen.has(k)) { seen.add(k); out.push([...Array(W.length).keys()].map(i => (r + dr * i) * size + c + dc * i)); } } }
    return out; };
  if (placed.some(p => scan(p.L).length !== 1)) return false;
  const inWord = cells => placed.some(p => cells.every(x => p.cells.includes(x)));
  return WS_RUDE.every(x => scan([...x].reverse().join('').toUpperCase()).every(inWord));
}

export const WS = {wsMake, wsOK, wsL, wsShow, WS_DIRS};
