// Wordsearch grid, selection and reveals from the AEA Staff Room starter.
import { WS, XW } from './staff-puzzles.mjs';
import { escape as esc, shuffle } from './staff-questions.mjs';

const WS_COL = ['#f2a93b','#4ea3e8','#5cc97a','#f27fa6','#a98bf0','#f5795a','#3fc7bb','#d9c52f','#7fb6e0','#e78ae0'];

// Map AQA's three levels to AEA's Foundation, Intermediate and Advanced directions.
const tiers = [null, 1, 3, 5];
const directions = ['', 'across and down', 'across, down and diagonally', 'in every direction, including backwards'];
export function pool(rows, cfg){
  const top = Math.max(...cfg.levels), size = top === 1 ? 10 : 12;
  return rows.filter(x => WS.wsOK(x) && WS.wsL(x).length <= size &&
    (cfg.show !== 'meanings' || !XW.gives(x.w, x.def)));
}
export function deal(rows, cfg, excluded){
  const top = Math.max(...cfg.levels), size = top === 1 ? 10 : 12, n = top === 1 ? 8 : 9;
  const cands = [];
  for (const x of shuffle(pool(rows, cfg))) {
    if (excluded.has(x.w)) continue;
    const L = WS.wsL(x), reverse = [...L].reverse().join('');
    if (cands.some(o => o.L.includes(L) || L.includes(o.L) || o.L.includes(reverse) || o.def === x.def)) continue;
    cands.push({w: WS.wsShow(x), def: x.def, L});
    if (cands.length >= n + 10) break;
  }
  if (cands.length < 6) return null;
  const made = WS.wsMake(cands, n, size, WS.WS_DIRS[tiers[top]]);
  if (!made) return null;
  const words = shuffle(made.placed).map((p, k) => ({w:p.w, def:p.def, n:p.L.length, a:p.cells[0], z:p.cells.at(-1), col:WS_COL[k]}));
  return {size, lv:top, b:made.b.map(row => row.join('')), words, show:cfg.show};
}
export function instruction(round){
  return (round.show === 'meanings' ? 'Find the word for each meaning' : 'Find the words') + ' · Look ' + directions[round.lv] + '.';
}
export function html(it, sub){
  const n = it.size, words = it.show !== 'meanings';
  return '<div class="st-ws"><div class="st-wsb" style="--n:' + n + '"><svg class="st-wsm" viewBox="0 0 ' + n * 10 + ' ' + n * 10 + '" aria-hidden="true">' + wsMarks(it, sub) + '</svg>' +
      '<div class="st-wsg" role="img" aria-label="The square of letters">' + it.b.join('').split('').map(ch => '<span>' + ch + '</span>').join('') + '</div></div>' +
    '<ol class="st-wsl' + (words ? '' : ' clues') + '">' + it.words.map((w, k) => '<li data-sub="' + k + '" class="' + (sub.includes(k) ? 'on' : '') + '" style="--wc:' + w.col + '"><span class="st-mk">' + (k + 1) + '</span>' +
      '<span class="st-wst st-ck">' + (words ? '<b>' + esc(w.w) + '</b>' : '<span class="st-wsd">' + esc(w.def) + '</span><span class="st-wsa"><i>' + w.n + ' letters</i><b>' + esc(w.w) + '</b></span>') + '</span></li>').join('') + '</ol></div>';
}
function wsMarks(it, sub, d, p, f){
  const c = k => [(k % it.size) * 10 + 5, Math.floor(k / it.size) * 10 + 5];
  const ln = (a, z, cls, col) => { const [x1, y1] = c(a), [x2, y2] = c(z);
    return a === z ? '<circle class="' + cls + '" cx="' + x1 + '" cy="' + y1 + '" r="3.9"/>' : '<line class="' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"' + (col ? ' style="stroke:' + col + '"' : '') + '/>'; };
  return it.words.map((w, k) => sub.includes(k) ? ln(w.a, w.z, 'f', w.col) : '').join('') + (f ? ln(f.a, f.z, 'x') : '') +
    (d ? ln(d.a, d.z, 's') : p ? ln(p.a, p.a, 's') : '');
}

export function bindGrid(board, round, shown, reveal, chime){
  let drag, pending, flash, timer;
  function redraw(){
    const svg = board.querySelector('.st-wsm');
    if (svg) svg.innerHTML = wsMarks(round(), shown(), drag, pending, flash);
  }
  function pick(a, z){
    const k = round().words.findIndex(w => (w.a === a && w.z === z) || (w.a === z && w.z === a));
    if (k < 0) {
      chime('wrong'); flash = {a,z}; redraw(); clearTimeout(timer);
      timer = setTimeout(() => { flash = null; redraw(); }, 450);
    } else if (shown().includes(k)) redraw();
    else { chime('right'); reveal(k); }
  }
  function wsPointer(e){
    const d = drag;
    if (e.type === 'pointerdown') {
      const g = e.target.closest && e.target.closest('.st-wsg'); if (!g || d || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const it = round(), [x, y] = wsPos(e, g, it.size); if (x < 0 || y < 0 || x >= it.size || y >= it.size) return;
      e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch (err) {}
      const a = Math.floor(y) * it.size + Math.floor(x);
      drag = {g, a, z: a, id: e.pointerId, moved: false}; redraw(); return;
    }
    if (!d || e.pointerId !== d.id) return;
    const n = round().size;
    if (e.type === 'pointermove') {
      const [x, y] = wsPos(e, d.g, n), ar = Math.floor(d.a / n), ac = d.a % n, dx = x - .5 - ac, dy = y - .5 - ar;
      let z = d.a;
      if (Math.abs(dx) >= .5 || Math.abs(dy) >= .5) {
        const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), dc = Math.round(Math.cos(k * Math.PI / 4)), dr = Math.round(Math.sin(k * Math.PI / 4));
        let len = Math.max(0, Math.round((dx * dc + dy * dr) / (dr && dc ? 2 : 1)));
        while (len > 0 && !(ar + dr * len >= 0 && ar + dr * len < n && ac + dc * len >= 0 && ac + dc * len < n)) len--;
        z = (ar + dr * len) * n + ac + dc * len;
      }
      if (z !== d.z) { d.z = z; if (z !== d.a) d.moved = true; redraw(); }
      return;
    }
    drag = null;
    if (e.type === 'pointercancel') return redraw();
    if (d.moved && d.z !== d.a) { pending = null; return pick(d.a, d.z); }
    const p = pending, line = (a, z) => { const dr = Math.floor(z / n) - Math.floor(a / n), dc = z % n - a % n; return a !== z && (!dr || !dc || Math.abs(dr) === Math.abs(dc)); };
    if (p && line(p.a, d.a)) { pending = null; return pick(p.a, d.a); }
    pending = p && p.a === d.a ? null : {a: d.a}; redraw();
  }
  const wsPos = (e, g, n) => { const r = g.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * n, (e.clientY - r.top) / r.height * n]; };

  for (const event of ['pointerdown','pointermove','pointerup','pointercancel']) board.addEventListener(event, wsPointer);
  return () => { drag = pending = flash = null; clearTimeout(timer); };
}
export function fit(body){
  const list = body.querySelector('.st-wsl');
  if (!list) return;
  if (matchMedia('(max-width: 680px) and (orientation: portrait)').matches) {
    body.style.fontSize = '18px'; return;
  }
  // Fit the clue list beside the grid at projector sizes.
  let low = 10, high = 38;
  for (let i = 0; i < 10; i++) {
    const size = (low + high) / 2;
    body.style.fontSize = size + 'px';
    if (list.scrollHeight > list.clientHeight + 1 || [...list.querySelectorAll('.st-wst')].some(el => el.scrollWidth > el.clientWidth + 1)) high = size;
    else low = size;
  }
  body.style.fontSize = low + 'px';
}
