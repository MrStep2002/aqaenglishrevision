// Six-square starter adapted from Academic English's Build the Board.
import {escape as esc, shuffle} from './staff-questions.mjs';

const activities = [
  ['gap', 'Fill the gap', 'Complete a quotation from the play.'],
  ['rw', 'Grammar Check', 'Is this Good Grammar or Bad Grammar? Correct the sentence if it needs a change.'],
  ['word', 'What does it mean?', 'Give the meaning of a vocabulary word.'],
  ['meaning', 'Which word?', 'Find the word that matches the definition.'],
  ['who', 'Who Said It?', 'Name the character who speaks the line.'],
  ['tf', 'True or False?', 'Decide whether a statement about the play is true.'],
  ['anagram', 'Anagram', 'Unscramble a vocabulary word.'],
  ['vowels', 'Missing vowels', 'Put the vowels back into a vocabulary word.'],
  ['question', 'Plot question', 'Choose the correct answer from four options.'],
  ['gk', 'Context question', 'Answer a question about the context of the play.'],
  ['big', 'The Big Question', 'Write your own question to finish the board.']
];
const ACT = Object.fromEntries(activities.map(([k, name, blurb]) => [k, {k, name, blurb}]));
const HEAD = {...Object.fromEntries(activities.map(([k, name]) => [k, name])),
  rw: 'Is this Good Grammar or Bad Grammar?', tf: 'True or False about the play?',
  gap: 'Complete the quotation', meaning: 'Which word means this?', vowels: 'Put the vowels back', anagram: 'Unscramble the letters'
};
const letters = w => String(w).replace(/[^A-Za-z]/g, '');
const parts = w => String(w).trim().split(/\s+/);
const anagramOK = x => /^[A-Za-z][A-Za-z'’ -]*$/.test(x.w.trim()) && parts(x.w).length <= 2 && letters(x.w).length >= 4 && letters(x.w).length <= 14 && parts(x.w).every(p => letters(p).length >= 2);
const vowelsOK = x => { if (!anagramOK(x)) return false; const v = (x.w.match(/[aeiou]/gi) || []).length; return v >= 2 && letters(x.w).length - v >= 3; };
const words = s => new Set((String(s).toLowerCase().match(/[a-z']+/g) || []));
function alike(a, b){ const A = words(a), Bw = words(b); let n = 0; A.forEach(w => { if (Bw.has(w)) n++; }); return n / Math.max(1, A.size + Bw.size - n) >= .6; }
function scramble(w){
  const L = letters(w).toUpperCase(); if (new Set(L).size < 2) return null;
  for (let k = 0; k < 40; k++) { const s = shuffle(L.split('')).join(''); if (s !== L) return s; }
  return null;
}
const TINT = ['#3b82f6', '#10b981', '#a855f7', '#fb923c', '#ec4899', '#14b8a6'], TINT_BIG = '#facc15';

function layout(items) {
  const ordered = items.map((_, i) => i).sort((a, b) => Number(items[a].k === 'big') - Number(items[b].k === 'big'));
  const widths = [[], [1], [2], [2,1], [2,2], [3,2], [3,3]][items.length];
  const cells = [];
  for (const [row, width] of widths.entries()) {
    ordered.splice(0, width).forEach((i, col) => cells.push({i, r: row + 1, c: 1 + col * 6 / width, span: 6 / width}));
  }
  return {rows: widths.length, cells};
}

function pool(k, bank, levels) {
  if (!levels.length) return [];
  let source = bank[k] || bank.vocabulary;
  if (k === 'gap' || k === 'who') source = bank.quotes;
  return source.filter(row => (!row.lv || levels.includes(row.lv))
    && (k !== 'anagram' || anagramOK(row)) && (k !== 'vowels' || vowelsOK(row))
    && (k !== 'who' || (row.voice && row.voice !== 'Stage directions')));
}

function options(answer, alternatives) {
  const wrong = [...new Set(alternatives)].filter(item => item !== answer);
  const opts = shuffle([answer, ...shuffle(wrong).slice(0, 3)]);
  return {opts, a: opts.indexOf(answer)};
}

function deal(slot, bank, cfg, excluded, others) {
  const {k} = slot;
  if (k === 'big') return {k, text: slot.text.trim()};
  const candidates = pool(k, bank, cfg.levels);
  const row = shuffle(candidates).find(item => !excluded.has(item.key)
    && (k !== 'rw' || !others.some(other => other.k === 'rw' && alike(other.q.s, item.s))));
  if (!row) return null;
  const card = {k, key: row.key};
  if (k === 'gap') {
    const gap = shuffle(row.blanks)[0];
    card.q = {s: gap.masked, ...options(gap.answer, gap.choices)};
  } else if (k === 'who') {
    card.q = {s: row.quote, ...options(row.voice, candidates.map(item => item.voice))};
  } else if (k === 'word' || k === 'meaning') {
    const field = k === 'word' ? 'def' : 'w';
    card.q = {w: row.w, def: row.def, ...options(row[field], candidates.map(item => item[field]))};
  } else if (k === 'anagram' || k === 'vowels') {
    card.w = row.w;
    card.def = row.def;
    const pieces = parts(row.w);
    if (k === 'anagram') {
      card.mix = pieces.map(word => scramble(word) || letters(word).toUpperCase());
      card.lens = pieces.map(word => letters(word).length);
    } else card.cons = pieces.map(word => word.replace(/[aeiou]/gi, '').toUpperCase());
  } else if (row.choices) {
    card.q = {s: row.s, ...options(row.choices[0], row.choices)};
  } else card.q = row;
  return card;
}

export function setup({view, cfg, bank, LEVELS, TIMES, board, save, launch, start}) {
  const opt = (v, label, cur) => '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(label) + '</option>';
  view.innerHTML =
    '<p class="note st-lead">Choose up to six activities. Pupils write their answers in their books. Click a square or press its number to reveal the answer. Press A to reveal them all.</p>' +
    '<div class="st-build"><div class="st-main">' +
      '<section class="card st-sec"><h2>An Inspector Calls</h2>' +
        '<h2>Levels</h2><div class="bg-chips" id="s-levels">' + LEVELS.map(([n, name]) =>
        '<label class="bg-chip"><input type="checkbox" value="' + n + '"' + (cfg.levels.includes(n) ? ' checked' : '') + '><span>' + name + '</span></label>').join('') + '</div></section>' +
      '<section class="card st-sec"><div class="spread"><h2>What goes on the board</h2><span class="st-room" id="s-room" aria-live="polite"></span></div>' +
        '<p class="note">Click an activity to add it, as many times as you like. The board has room for six squares.</p><div id="s-acts"></div></section>' +
    '</div><aside class="st-side"><div class="card st-sec st-stick">' +
      '<div class="spread"><h2>The board</h2><button class="btn small alt" type="button" id="s-clear" title="Take everything off the board">Clear the board</button></div>' +
      '<div class="st-mini" id="s-mini"></div><div id="s-big"></div>' +
      '<div class="field"><label for="s-title">Name on the board</label><input type="text" id="s-title" maxlength="60" placeholder="Starter" value="' + esc(cfg.title) + '"></div>' +
      '<div class="field"><label for="s-secs">Timer</label><select id="s-secs">' + TIMES.map(x => opt(x[0], x[1], cfg.secs)).join('') + '</select></div>' +
      '<label class="choice"><input type="checkbox" id="s-choices"' + (cfg.choices ? ' checked' : '') + '><span><b>Show answer choices (A–D)</b><br>' +
        '<span class="note">Off: students write the answer from memory. Plot questions always show four options.</span></span></label>' +
      '<label class="choice"><input type="checkbox" id="s-clue"' + (cfg.clue ? ' checked' : '') + '><span><b>Clues</b><br><span class="note">The meaning under each Anagram and Missing vowels.</span></span></label>' +
      '<p class="err" id="s-err" role="alert" hidden></p>' +
      '<div class="row"><button class="btn" type="button" id="s-go">Show on the board</button></div>' +
      '<p class="note" id="s-last"></p>' +
    '</div></aside></div>';
  const $ = s => view.querySelector(s), $$ = s => [...view.querySelectorAll(s)];
  const err = m => { const e = $('#s-err'); e.textContent = m || ''; e.hidden = !m; };

  function status(a) {
    if (cfg.items.length >= 6) return {off: true, say: 'No room left on the board'};
    if (a.k === 'big') return {say: 'You type the question'};
    const count = pool(a.k, bank, cfg.levels).length;
    if (count) return {say: count + ' ready'};
    return {off: true, say: a.k === 'rw' ? 'Choose Foundation or Intermediate' : 'Choose a level with material'};
  }
  const drawActs = () => {
    $('#s-acts').innerHTML = '<div class="st-acts">' + Object.values(ACT).map(a => {
        const s = status(a), n = cfg.items.filter(it => it.k === a.k).length;
        return '<button type="button" class="st-act' + (s.off ? ' off' : '') + '" data-k="' + a.k + '"' + (s.off ? ' disabled' : '') + '>' +
          '<span class="st-act-top"><b>' + esc(a.name) + '</b>' + (n ? '<span class="st-badge">' + ('× ' + n) + '</span>' : '') + '<span class="st-plus" aria-hidden="true">+</span></span>' +
          '<span class="note">' + esc(a.blurb) + '</span><span class="st-have' + (s.off ? ' off' : '') + '">' + esc(s.say) + '</span></button>'; }).join('') + '</div>';
    $$('.st-act').forEach(b => b.onclick = () => {
      const a = ACT[b.dataset.k], s = status(a); if (s.off) return;
      const it = {k: a.k};
      if (a.k === 'big') it.text = '';
      cfg.items.push(it); err(''); save(); drawAll();
      if (a.k === 'big') { const q = $('#s-bigq' + (cfg.items.length - 1)); if (q) q.focus(); }
    });
    const used = cfg.items.length;
    $('#s-room').textContent = used >= 6 ? 'The board is full' : (6 - used) + ' of 6 squares free';
  };
  // A small copy of the board, laid out as it will be on the projector
  const drawMini = () => {
    const box = $('#s-mini'), L = layout(cfg.items);
    if (!L.rows) { box.innerHTML = '<p class="st-empty">Nothing on the board yet. Add activities on the left.</p>'; box.style.gridTemplateRows = ''; return; }
    box.style.gridTemplateRows = 'repeat(' + L.rows + ', minmax(0, 1fr))';
    box.innerHTML = L.cells.map((c, n) => { const it = cfg.items[c.i], a = ACT[it.k];
      return '<div class="st-mb" style="grid-row:' + c.r + ';grid-column:' + c.c + ' / span ' + c.span + '">' +
        (L.cells.length > 1 ? '<span class="st-mn">' + (n + 1) + '</span>' : '') + '<b>' + esc(a.name) + '</b>' +
        (it.k === 'big' ? '<span class="st-mbn" data-bigmini="' + c.i + '">' + esc(it.text || 'Type your question below') + '</span>' : '') +
        '<button type="button" class="st-x" data-x="' + c.i + '" title="Take it off the board" aria-label="Take ' + esc(a.name) + ' off the board">×</button></div>'; }).join('');
    box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { cfg.items.splice(+b.dataset.x, 1); err(''); save(); drawAll(); });
  };
  // The Big Question: its text box, under the small board, while it is on the board
  let bigSig = null;   // drawn again only when Big Questions are added or taken off (so typing isn't interrupted)
  const drawBig = () => {
    const box = $('#s-big'), idx = cfg.items.map((it, i) => it.k === 'big' ? i : -1).filter(i => i >= 0), sig = idx.join();
    if (sig === bigSig) return; bigSig = sig;
    box.innerHTML = !idx.length ? '' : idx.map((i, n) => '<div class="field"><label for="s-bigq' + i + '">The Big Question' + (idx.length > 1 ? ' ' + (n + 1) : '') + '</label>' +
      '<textarea id="s-bigq' + i + '" data-big="' + i + '" rows="3" maxlength="200" placeholder="e.g. Why does Sheila change her mind about responsibility?"></textarea></div>').join('') +
      '<span class="note">It shares the board, so keep it short. Press Enter for a new line.</span>';
    box.querySelectorAll('[data-big]').forEach(q => { const i = +q.dataset.big; q.value = cfg.items[i].text || '';
      q.oninput = () => { if (!cfg.items[i] || cfg.items[i].k !== 'big') return; cfg.items[i].text = q.value; save();
        const m = view.querySelector('[data-bigmini="' + i + '"]'); if (m) m.textContent = q.value.trim() || 'Type your question below'; }; });
  };
  const drawAll = () => { drawActs(); drawMini(); drawBig(); };
  $$('#s-levels input').forEach(i => i.onchange = () => { cfg.levels = $$('#s-levels input:checked').map(x => +x.value); save(); drawAll(); });
  $('#s-title').oninput = () => { cfg.title = $('#s-title').value.trim(); save(); };
  $('#s-secs').onchange = () => { cfg.secs = +$('#s-secs').value; save(); };
  $('#s-choices').onchange = () => { cfg.choices = $('#s-choices').checked; save(); };
  $('#s-clue').onchange = () => { cfg.clue = $('#s-clue').checked; save(); };
  $('#s-clear').onclick = () => { cfg.items = []; err(''); save(); drawAll(); };
  $('#s-go').onclick = () => {
    err('');
    if (!cfg.items.length) return err('Add something to the board first.');
    const empty = cfg.items.findIndex(it => it.k === 'big' && !String(it.text || '').trim());
    if (empty >= 0) { const q = $('#s-bigq' + empty); if (q) q.focus(); return err('Type your Big Question first.'); }

    const cards = [];
    const used = new Set();
    for (const slot of cfg.items) {
      const card = deal(slot, bank, cfg, used, cards);
      if (!card) return err('Choose more levels or remove a square for ' + ACT[slot.k].name + '.');
      cards.push(card);
      used.add(card.key);
    }
    start({cfg: structuredClone(cfg), cards, history: cards.map(card => [card]), pos: cards.map(() => 0), shown: cards.map(() => false)});
  };
  if (board) {
    $('#s-last').innerHTML = '<a href="#/play">Back to the last board</a>';
    $('#s-last a').onclick = e => { e.preventDefault(); launch(); };
  }
  drawAll();
}
const blank = (w, on) => '<span class="st-blank' + (on ? ' on' : '') + '"><span>' + esc(w) + '</span></span>';
function optsHTML(q, on){
  return '<ol class="st-opts' + (q.opts.length === 2 ? ' two' : '') + '">' + q.opts.map((o, n) => '<li class="' + (on && n === q.a ? 'ok' : on ? 'dim' : '') + '"><b>' + 'ABCD'[n] + '</b><span>' + esc(o) + '</span></li>').join('') + '</ol>';
}
function smallHTML(it, on, cfg){
  const q = it.q, opts = q && q.opts && q.opts.length > 2 && (cfg.choices || it.k === 'question');
  const ans = s => '<div class="st-a">' + s + '</div>', aw = s => '<b class="st-aw">' + esc(s) + '</b>';
  const clue = () => cfg.clue ? '<p class="st-clue"><b>Clue:</b> ' + esc(it.def) + '</p>' : '';
  switch (it.k) {
    case 'gap': return '<p class="st-t">' + esc(q.s).replace(/_{3,}/, blank(q.opts[q.a], on)) + '</p>' + (opts ? optsHTML(q, on) : '');
    case 'rw': return '<p class="st-t">' + esc(q.s) + '</p>' +
      ans((q.a === 0 ? '<b class="st-ok">✓ Good Grammar</b>' : '<b class="st-no">✗ Bad Grammar</b>') +
        (q.fix ? '<span class="st-fix">Correction: ' + esc(q.fix) + '</span>' : '') +
        '<span class="st-why">' + esc(q.why) + '</span>');
    case 'word': return '<p class="st-big">' + esc(q.w) + (q.pos ? '<small>' + esc(q.pos) + '</small>' : '') + '</p>' + (opts ? optsHTML(q, on) : ans('<span class="st-def">' + esc(q.def) + '</span>'));
    case 'meaning': return '<p class="st-t">' + esc(q.def) + '</p>' + (opts ? optsHTML(q, on) : ans(aw(q.w)));
    case 'who': return '<p class="st-t">“' + esc(q.s) + '”</p>' + (opts ? optsHTML(q, on) : ans(aw(q.opts[q.a])));
    case 'tf': return '<p class="st-t">' + esc(q.s) + '</p>' + ans('<b class="' + (q.a === 0 ? 'st-ok">True.' : 'st-no">False.') + '</b>' + (q.why ? ' <span class="st-why">' + esc(q.why) + '</span>' : ''));
    case 'anagram': return '<div class="st-letters">' + it.mix.map(m => '<span class="st-lw">' + m.split('').map(c => '<span class="st-lt">' + c + '</span>').join('') + '</span>').join('') + '</div>' +
      (it.lens.length > 1 ? '<p class="st-lens">' + it.lens.length + ' words: ' + it.lens.join(' + ') + ' letters</p>' : '') + clue() + ans(aw(it.w));
    case 'vowels': return '<p class="st-cons">' + it.cons.map(esc).join('<span class="st-sp"></span>') + '</p>' + clue() + ans(aw(it.w));
    case 'question': return '<p class="st-t">' + esc(q.s) + '</p>' + optsHTML(q, on);
    case 'gk': return '<p class="st-t">' + esc(q.s) + '</p>' + (opts ? optsHTML(q, on) : ans(aw(q.opts[q.a])));
  }
  return '';
}

export function player(element, board, bank, save, fitPanel) {
  const {cells, rows} = layout(board.cards);
  element.style.gridTemplateRows = 'repeat(' + rows + ', minmax(0, 1fr))';
  const panels = [];
  cells.forEach(({i, r, c, span}, n) => {
    const panel = document.createElement('section');
    panel.className = 'st-panel small k-' + board.cards[i].k;
    panel.dataset.i = i;
    panel.dataset.n = n + 1;
    panel.style.gridRow = r;
    panel.style.gridColumn = c + ' / span ' + span;
    panel.style.setProperty('--tint', board.cards[i].k === 'big' ? TINT_BIG : TINT[n]);
    element.append(panel);
    panels[i] = panel;
    draw(i);
  });

  function draw(i) {
    const card = board.cards[i], panel = panels[i], on = board.shown[i];
    const big = card.k === 'big';
    const focused = panel.contains(document.activeElement) && document.activeElement;
    const oldControl = focused?.dataset?.nav;
    panel.classList.toggle('shown', on);
    const title = big ? HEAD.big : '<button type="button" class="st-question-button" aria-expanded="' + on +
      '" title="Show or hide the answer">' + HEAD[card.k] + '</button>';
    panel.innerHTML = '<div class="st-ph">' +
      (cells.length > 1 ? '<span class="st-n">' + panel.dataset.n + '</span>' : '') +
      '<span class="st-k">' + title + '</span>' +
      (big ? '' : '<span class="st-nav"><button type="button" data-nav="-1" aria-label="Previous question"' +
        (board.pos[i] ? '' : ' disabled') + '>‹</button><button type="button" data-nav="1" aria-label="Next question">›</button></span>') +
      '</div><div class="st-body"><div class="st-in' + (on ? ' on' : '') + '">' +
      (big ? '<p class="st-bigq">' + esc(card.text) + '</p>' : smallHTML(card, on, board.cfg)) + '</div></div>';
    if (focused) {
      const control = oldControl && panel.querySelector('[data-nav="' + oldControl + '"]:enabled');
      (control || panel.querySelector('.st-question-button'))?.focus({preventScroll: true});
    }
    fitPanel(panel);
  }

  function show(i) {
    if (board.cards[i].k === 'big') return;
    board.shown[i] = !board.shown[i];
    save();
    draw(i);
  }

  function navigate(i, step) {
    const history = board.history[i], pos = board.pos[i] + step;
    if (pos < 0) return;
    if (pos === history.length) {
      const others = board.cards.filter((_, index) => index !== i);
      const seen = board.history.flat().map(card => card.key);
      const slot = board.cfg.items[i];
      const next = deal(slot, bank, board.cfg, new Set(seen), others)
        || deal(slot, bank, board.cfg, new Set(board.cards.map(card => card.key)), others);
      if (!next) return;
      history.push(next);
    }
    board.cards[i] = history[pos];
    board.pos[i] = pos;
    board.shown[i] = false;
    save();
    draw(i);
  }

  element.onclick = e => {
    const panel = e.target.closest('.st-panel');
    if (!panel) return;
    const arrow = e.target.closest('[data-nav]');
    if (arrow) navigate(+panel.dataset.i, +arrow.dataset.nav);
    else show(+panel.dataset.i);
  };
  return {key(key) {
    if (key.toLowerCase() === 'a') {
      const on = board.cards.some((card, i) => card.k !== 'big' && !board.shown[i]);
      board.cards.forEach((card, i) => { if (card.k !== 'big') { board.shown[i] = on; draw(i); } });
      save();
      return true;
    }
    if (!/^[1-6]$/.test(key) || !cells[+key - 1]) return false;
    show(cells[+key - 1].i);
    return true;
  }};
}
