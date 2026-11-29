// Academic English homework builder, using AQA's checked An Inspector Calls banks.
import { escape as esc, shuffle, recall, remember } from './staff-questions.mjs';
import { WS, XW } from './staff-puzzles.mjs';
import { para, table, docx, download, X, WIDTH, cmT, GREY, ANS, wsXML, xwXML } from './staff-docx.mjs';

const K = 'inspector-homework-v2', ABC = 'abcdefghijklmnopqrstuvwxyz';
const TEXT = 'an-inspector-calls';
const TOPICS = [{key:TEXT, name:'An Inspector Calls'}];
const topicName = () => TOPICS[0].name;
const LEVELS = [[1, 'Foundation'], [2, 'Intermediate'], [3, 'Advanced']];
const LEVEL_NAME = Object.fromEntries(LEVELS);
const view = document.getElementById('view');
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

const TASKS = [
  {k:'question', col:'Knowledge', name:'Plot questions', n:4, opts:[2,3,4,5,6,8,10,15], unit:['question','questions'],
    how:'Choose the correct answer to each question about the play.', blurb:'Characters, events and details from the play.'},
  {k:'gk', col:'Knowledge', name:'Context questions', n:3, opts:[2,3,4,5,6,8,10,15], unit:['question','questions'],
    how:'Choose the correct answer to each context question.', blurb:'The world of the play and its first audiences.'},
  {k:'gap', col:'Quotations', name:'Quotation gaps', n:3, opts:[2,3,4,5,6,8,10,12], unit:['quotation','quotations'],
    how:'Choose the word that completes each quotation.', blurb:'Recall the missing word from a quotation.'},
  {k:'build', col:'Quotations', name:'Build the quotation', n:3, opts:[1,2,3,4,5,6], unit:['quotation','quotations'],
    how:'Put the pieces in order and write out the complete quotation.', blurb:'Reassemble a quotation from the play.'},
  {k: 'match',      col: 'Vocabulary', name: 'Match the meaning', n: 8, opts: [5, 6, 8, 10, 12], unit: ['word', 'words'],
    how: 'Write the letter of the right meaning next to each word.', blurb: 'Words and meanings to pair up.'},
  {k: 'crossword',  col: 'Vocabulary', name: 'Crossword', n: 10, opts: [6, 8, 10, 12], unit: ['word', 'words'], puzzle: true,
    how: 'Each clue is a word’s meaning. Write the words in the grid. The numbers in brackets are how many letters.', blurb: 'Topic words in a crossword, with their meanings as clues.'},
  {k: 'wordsearch', col: 'Vocabulary', name: 'Word search', n: 8, opts: [6, 8, 10], unit: ['word', 'words'], puzzle: true,
    how: 'Find the word for each meaning in the square. Words go across, down and diagonally. Tick each one you find.', blurb: 'Topic words hidden in a square of letters; the list gives their meanings.'},

  {k:'read', col:'Analysis', name:'Analysis gaps', n:1, opts:[1,2,3,4], unit:['paragraph','paragraphs'],
    how:'Use the word box to complete each paragraph. Two words are extra.', blurb:'Complete a paragraph about Priestley’s play.'},
  {k:'wchoice', col:'Analysis', name:'Serve Your Sentence', n:3, opts:[1,2,3,4,5,6,8], unit:['sentence','sentences'],
    how:'Choose the word that best fits each gap.', blurb:'Practise word choice in sentences about the play.'},
  {k:'wform', col:'Analysis', name:'Word formation', n:1, opts:[1,2,3], unit:['paragraph','paragraphs'],
    how:'Change the word in capitals to complete each gap.', blurb:'Use the correct forms of words in an analysis paragraph.'}
];
const TASK = Object.fromEntries(TASKS.map(t => [t.k, t]));
const COLS_ORDER = ['Knowledge','Quotations','Vocabulary','Analysis'];
// Crossword and word search: words of letters only, and a meaning that doesn't give the word away
const puzzleOK = w => w.def.length <= 130 && !(XW && XW.gives(w.full, w.def));
const xwOK = w => { if (!XW) return false; const t = XW.show(w.full).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return /^[a-z][a-z '’\-]*$/.test(t) && t.split(/[\s-]+/).filter(Boolean).length <= 4 && XW.letters(w.full).length >= 3 && XW.letters(w.full).length <= 13 && puzzleOK(w); };
const wsOK = w => !!WS && WS.wsOK({w: w.full}) && puzzleOK(w);

async function loadTopic() {
  const response = await fetch('/assets/data/staff-room/inspector-homework.json');
  if (!response.ok) throw new Error('The Inspector Calls question bank could not be loaded.');
  const I = await response.json();
  I.crossword = I.match.filter(xwOK);
  I.wordsearch = I.match.filter(wsOK);
  return {key:TEXT, I};
}

function poolOf(data, kind, levels) {
  const cumulative = kind === 'gap' || kind === 'build';
  return data.I[kind].filter(it => !it.lv || (cumulative ? levels.some(lv => lv >= it.lv) : levels.includes(it.lv)));
}
// ---------- dealing: a question as it goes on the sheet (options in the order dealt, kept so the answers still match) ----------
const mc = (right, wrong) => { const opts = shuffle([right, ...shuffle(wrong).slice(0, 3)]); return {opts, a: opts.indexOf(right)}; };
function deal(k, it){
  const base = {id: it.id};
  switch (k) {
    case 'match': return Object.assign(base, {w: it.w, pos: it.pos, def: it.def});
    case 'crossword': case 'wordsearch': return Object.assign(base, {w: it.w, full: it.full, def: it.def});
    case 'gap': return Object.assign(base, {s: it.s.replace(/_{3,}/, '___'), why: it.why}, mc(it.ans, it.wrong));
    case 'question': return Object.assign(base, {cmd: it.cmd, q: it.q, why: it.why}, mc(it.ans, it.wrong));
    case 'gk': return Object.assign(base, {q: it.q, why: it.why}, mc(it.ans, it.wrong));
    case 'build': { let p = shuffle(it.tiles.concat(it.decoys)); for (let i = 0; i < 8 && p.join(' ') === it.tiles.join(' '); i++) p = shuffle(p);
      return Object.assign(base, {goal: it.goal, tiles: it.tiles, decoys: it.decoys, alt: it.alt, pieces: p}); }
    case 'read': { const seen = new Set(), bank = it.gaps.map(g => g.ans).concat(it.extras).filter(w => { const l = w.toLowerCase(); if (seen.has(l)) return false; seen.add(l); return true; });
      return Object.assign(base, {title: it.title, parts: it.parts, gaps: it.gaps, bank: shuffle(bank)}); }
    case 'wchoice': return Object.assign(base, {title: it.title, parts: it.parts, gaps: it.gaps.map(g => mc(g.opts[0], g.opts.slice(1)))});
    case 'wform': return Object.assign(base, {title: it.title, parts: it.parts, gaps: it.gaps});
  }
  return base;
}
// The puzzles: made again whenever their words change. Meanings are the clues (in the "zh" field the shared Word tables read).
function makePuzzle(k, words, n){
  if (k === 'crossword') {
    if (!XW) return null;
    const fit = words.map(w => ({id: w.id, w: w.w, zh: w.def, en: XW.enumeration(w.full), L: XW.letters(w.full)})).filter((c, i, all) => !all.slice(0, i).some(o => o.L === c.L));
    const lay = XW.make(fit, {n: Math.min(n, fit.length), maxW: 13, maxH: 13}); if (!lay || lay.words.length < Math.min(4, n)) return null;
    const clue = x => ({id: x.id, num: x.num, zh: x.zh, en: x.en, w: x.w});
    return {w: lay.w, h: lay.h, cells: lay.cells, nums: lay.nums, across: lay.across.map(clue), down: lay.down.map(clue)};
  }
  if (!WS) return null;
  const fit = words.map(w => ({id: w.id, w: WS.wsShow({w: w.full}), zh: w.def, L: WS.wsL({w: w.full})})).filter((c, i, all) => !all.slice(0, i).some(o => o.L.includes(c.L) || c.L.includes(o.L)));
  const m = Math.min(n, fit.length); if (m < 4) return null;
  const size = fit.slice(0, m).some(c => c.L.length > 10) || m > 7 ? 12 : 10, made = WS.wsMake(fit, m, size, WS.WS_DIRS[3]);
  return made ? {size, b: made.b.map(r => r.join('')), words: made.placed.map(p => ({id: p.id, w: p.w, zh: p.zh, n: p.L.length, cells: p.cells}))} : null;
}
const puzWords = (k, p) => !p ? [] : k === 'crossword' ? p.across.concat(p.down) : p.words;
// Never the same thing twice in one task: the same sentence (some files have one sentence with different answers), or, in
// Fill the gap, the same answer word. Works on a content row or a question as dealt.
const norm = v => String(v || '').toLowerCase().replace(/_{3,}/g, '___').replace(/\s+/g, ' ').trim();
function keysOf(k, x){
  const out = ['id:' + x.id];
  if (k === 'gap') out.push('s:' + norm(x.s), 'a:' + norm(x.ans != null ? x.ans : x.opts[x.a]));
  else if (k === 'question' || k === 'gk') out.push('s:' + norm(x.q));
  else if (x.w) out.push('w:' + norm(x.w));
  return out;
}
const DEFAULTS = {topic: TEXT, levels: [1, 2, 3], on: {gap:3, match:5, question:4}, title: '', hw: {}};
const state = () => { const s = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), recall(K) || {});
  s.on = Object.fromEntries(Object.entries(s.on || {}).filter(([k, n]) => TASK[k] && n > 0)); s.levels = (s.levels || []).filter(n => LEVEL_NAME[n]);
  if (!s.levels.length) s.levels = [1, 2, 3]; s.hw = s.hw && typeof s.hw === 'object' ? s.hw : {}; return s; };
// Restore sheets saved by the first AQA builder using the current, checked bank.
function importDraft(st, draft, data) {
  if (!Array.isArray(draft.sections) || !draft.sections.length) return;
  const kinds = {plot:'question', context:'gk', quote:'gap', vocabulary:'match', analysis:'read'};
  const selected = {}, tasks = {};
  const levels = LEVEL_NAME[draft.level] ? [Number(draft.level)] : [1, 2, 3];
  for (const section of draft.sections) {
    const k = kinds[section?.type];
    if (!k || !Array.isArray(section.rows) || !section.rows.length) continue;
    const pool = poolOf(data, k, levels);
    const items = [];
    for (const old of section.rows) {
      const row = pool.find(it => {
        if (k === 'read') return norm(it.parts.map(p => typeof p === 'string' ? p : '___').join('')) === norm(old.prompt);
        if (k === 'match') return it.w === old.answer && it.def === old.prompt;
        return norm(it.q || it.s) === norm(old.prompt) && it.ans === old.answer;
      });
      if (!row || items.some(item => item.id === row.id)) continue;
      const item = deal(k, row);
      const choices = old.choices;
      if (Array.isArray(choices)) {
        const same = expected => choices.length === expected.length && choices.every(x => expected.includes(x));
        if (item.opts && same([row.ans, ...row.wrong])) {
          item.opts = choices; item.a = choices.indexOf(row.ans);
        } else if (item.bank && same(item.bank)) item.bank = choices;
      }
      items.push(item);
    }
    selected[k] = section.rows.length;
    tasks[k] = {items, out:[]};
    if (k === 'match' && Array.isArray(section.words)) {
      tasks[k].perm = section.words.map(w => items.find(x => x.w === w)?.id).filter(Boolean);
    }
  }
  if (Object.keys(selected).length) {
    st.on = selected; st.hw[TEXT] = tasks; st.levels = levels;
    st.title = typeof draft.title === 'string' ? draft.title : '';
  }
}
function page(){
  const st = state(), topics = TOPICS;
  if (!topics.some(t => t.key === st.topic)) st.topic = topics[0].key;
  let D = null, previous = recall(K) ? null : recall('homework');
  const save = () => { remember(K, st); };
  const mine = () => (st.hw[st.topic] = st.hw[st.topic] || {});
  view.innerHTML = '<p style="margin:0 0 14px"><a class="backlink" href="/teachers-corner">← Staff Room</a></p>' +
    '<p class="note st-lead">Homework from one topic. Tick the tasks you want and how many of each: the site chooses the questions at the levels you pick, and Swap changes any question you don\'t want. Download it as a Word file to print or change, and the answers as a separate file.</p>' +
    '<div class="st-build"><div class="st-main"><section class="card st-sec">' +
      '<div class="mt-bar"><div class="field"><label for="hw-topic">Topic</label><select id="hw-topic">' + topics.map(t => '<option value="' + t.key + '"' + (t.key === st.topic ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select></div></div>' +
      '<div class="bg-chips" id="hw-levels" role="group" aria-label="Levels">' + LEVELS.map(([n, name]) => '<label class="bg-chip"><input type="checkbox" value="' + n + '"' + (st.levels.includes(n) ? ' checked' : '') + '><span>' + name + '</span></label>').join('') + '</div>' +
      '<div id="hw-tasks" class="hw-tasks"><p class="note">Loading the topic…</p></div></section></div>' +
    '<aside class="st-side"><div class="card st-sec st-stick">' +
      '<div class="spread"><h2>Your homework</h2><span class="st-room" id="hw-n"></span></div>' +
      '<div class="field"><label for="hw-title">Title</label><input type="text" id="hw-title" maxlength="70"></div>' +
      '<div class="row"><button class="btn" type="button" id="hw-dl">Download the Word file</button></div>' +
      '<div class="row"><button class="btn small alt" type="button" id="hw-ans" title="The same sheet with the answers in blue">Answers (Word file)</button><button class="btn small alt" type="button" id="hw-new" title="Every task dealt again">🎲 New questions</button></div>' +
      '<p class="err" id="hw-err" role="alert" hidden></p>' +
      '<h3 class="ho-h">In this homework</h3><ol class="hw-sum" id="hw-sum"></ol>' +
    '</div></aside></div>' +
    '<section class="card st-sec hw-sheet-card"><div class="spread"><h2>The questions</h2><label class="hw-show"><input type="checkbox" id="hw-showans" checked> Show the answers</label></div>' +
      '<p class="note">This is what goes in the Word file. Swap puts another question of the same kind in its place; 🎲 New set changes the whole task.</p>' +
      '<div id="hw-sheet" class="hw-sheet show-ans"></div></section>';
  const $ = s => view.querySelector(s), $$ = s => [...view.querySelectorAll(s)];
  const err = m => { const e = $('#hw-err'); e.textContent = m || ''; e.hidden = !m; };
  const title = () => st.title.trim() || topicName(st.topic) + ': homework';
  const has = k => !!(D && (D.I[k] || []).length);
  const pool = k => D ? poolOf(D, k, st.levels) : [];
  const ticked = () => TASKS.filter(t => st.on[t.k] && has(t.k) && pool(t.k).length);
  const wanted = t => Math.min(st.on[t.k], t.puzzle ? 99 : pool(t.k).length);

  // Bring a task's questions up to date: keep the ones still allowed (in the order and with the options dealt), drop the
  // rest, deal more up to the number wanted. A puzzle is kept as it is while all its words are still allowed and the number
  // is the same (so its answer sheet still matches after a reload); otherwise it is made again.
  const fill = (k, fresh) => {
    const t = TASK[k], M = mine(), P = pool(k), ok = new Set(P.map(it => it.id)), n = wanted(t);
    let m = M[k]; if (fresh || !m) m = M[k] = {items: [], out: (m && m.out) || []};
    if (t.puzzle && !fresh && m.puz && m.n === n && puzWords(k, m.puz).every(x => ok.has(x.id))) return;
    const before = (m.items || []).map(x => x.id).join('|');
    m.items = (m.items || []).filter(x => ok.has(x.id)).slice(0, n);
    const used = new Set(m.items.flatMap(x => keysOf(k, x)));
    for (const it of shuffle(P)) { if (m.items.length >= n) break; const ks = keysOf(k, it); if (!ks.some(x => used.has(x))) { ks.forEach(x => used.add(x)); m.items.push(deal(k, it)); } }
    if (k === 'match' && (m.items.map(x => x.id).join('|') !== before || !m.perm || m.perm.length !== m.items.length)) m.perm = shuffle(m.items.map(x => x.id));
    if (t.puzzle) puzzle(k, m, n);
  };
  // A puzzle: its words first, then others in case some don't fit; the words that went in become the task's words
  const puzzle = (k, m, n) => {
    const P = pool(k), byId = Object.fromEntries(P.map(it => [it.id, it])), want = m.items.map(x => x.id);
    m.n = n;
    for (let tries = 0; tries < 6; tries++) {
      const extra = shuffle(P.filter(it => !want.includes(it.id) && !(m.out || []).includes(it.id))).map(it => deal(k, it));
      const p = makePuzzle(k, m.items.concat(extra), n);
      if (p) { m.puz = p; m.items = puzWords(k, p).map(x => deal(k, byId[x.id])); return; }
    }
    m.puz = null;
  };
  // Swap one question for another of the same kind (not one just swapped out, while there are others)
  const swap = (k, i) => {
    const t = TASK[k], m = mine()[k]; if (!m) return;
    const P = pool(k), cur = new Set(m.items.map(x => x.id)), out = new Set(m.out || []), taken = new Set(m.items.filter((x, j) => j !== i).flatMap(x => keysOf(k, x)));
    const free = it => !cur.has(it.id) && !keysOf(k, it).some(x => taken.has(x));
    let from = P.filter(it => free(it) && !out.has(it.id)); if (!from.length) { m.out = []; from = P.filter(free); }
    if (!from.length) { flash(k, i, 'No other ' + t.unit[1] + ' at these levels'); return; }
    const old = m.items[i]; m.out = (m.out || []).concat(old.id).slice(-40);
    if (t.puzzle) {
      m.items.splice(i, 1);
      for (const it of shuffle(from).slice(0, 12)) {
        const p = makePuzzle(k, m.items.concat(deal(k, it), shuffle(from.filter(x => x !== it)).map(x => deal(k, x))), st.on[k]);
        if (p && puzWords(k, p).some(x => x.id === it.id)) { const byId = Object.fromEntries(P.map(x => [x.id, x])); m.puz = p; m.items = puzWords(k, p).map(x => deal(k, byId[x.id])); return done(k); }
      }
      m.items.splice(i, 0, old); flash(k, i, 'No other word fits this puzzle'); return;
    }
    const it = shuffle(from)[0], nu = deal(k, it); m.items[i] = nu;
    if (k === 'match' && m.perm) m.perm = m.perm.map(id => id === old.id ? nu.id : id);
    done(k);
  };
  const done = k => { save(); drawSum(); drawTask(k); };
  const flash = (k, i, msg) => { const b = $('#hw-t-' + k + ' [data-i="' + i + '"]'); if (!b) return; const was = b.textContent; b.textContent = msg; b.disabled = true; setTimeout(() => { b.textContent = was; b.disabled = false; }, 1800); };

  // ---------- the left side: the levels and the tasks ----------
  const drawTasks = () => {
    const box = $('#hw-tasks');
    if (!D) { box.innerHTML = '<p class="note">Loading the topic…</p>'; return; }
    const there = TASKS.filter(t => has(t.k));
    if (!there.length) { box.innerHTML = '<p class="note">' + esc(topicName(st.topic)) + ' has no tasks for homework yet.</p>'; return; }
    box.innerHTML = COLS_ORDER.map(col => { const ts = there.filter(t => t.col === col); if (!ts.length) return '';
      return '<h3 class="ho-h hw-col">' + col + '</h3>' + ts.map(t => { const n = pool(t.k).length, on = !!st.on[t.k], off = !n;
        let vals = t.puzzle ? t.opts.slice() : t.opts.filter(v => v <= n); if (!vals.length) vals = [n];
        const cur = t.puzzle ? st.on[t.k] : Math.min(st.on[t.k] || t.n, n); if (on && !vals.includes(cur)) vals = vals.concat(cur).sort((a, b) => a - b);
        const sel = on && !off ? '<select class="hw-num" data-k="' + t.k + '" aria-label="How many ' + esc(t.unit[1]) + ' in ' + esc(t.name) + '">' +
          vals.map(v => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + plural(v, t.unit[0]) + '</option>').join('') + '</select>' : '';
        return '<div class="hw-task' + (on && !off ? ' on' : '') + (off ? ' off' : '') + '"><label><input type="checkbox" value="' + t.k + '"' + (on ? ' checked' : '') + (off && !on ? ' disabled' : '') + '>' +
          '<span><b>' + esc(t.name) + '</b><span class="note">' + (off ? 'None at these levels' : esc(t.blurb) + ' · ' + plural(n, t.unit[0]) + ' at these levels') + '</span></span></label>' + sel + '</div>'; }).join(''); }).join('');
    $$('#hw-tasks input[type=checkbox]').forEach(i => i.onchange = () => { const k = i.value;
      if (i.checked) { st.on[k] = st.on[k] || TASK[k].n; fill(k); } else delete st.on[k];
      save(); drawTasks(); drawSum(); drawSheet(); });
    $$('#hw-tasks .hw-num').forEach(s => s.onchange = () => { st.on[s.dataset.k] = +s.value; fill(s.dataset.k); save(); drawSum(); drawTask(s.dataset.k); });
  };
  const drawSum = () => {
    const ts = ticked(); err('');
    $('#hw-n').textContent = ts.length ? plural(ts.length, 'task') : '';
    $('#hw-sum').innerHTML = ts.length ? ts.map(t => { const m = mine()[t.k] || {items: []}, n = m.items.length;
      return '<li><a href="#hw-t-' + t.k + '" data-jump="' + t.k + '">' + esc(t.name) + '</a> <span class="note">' + (t.puzzle && !m.puz ? 'couldn’t be made' : plural(n, t.unit[0])) + '</span></li>'; }).join('')
      : '<li class="mt-none">Tick some tasks.</li>';
    $$('#hw-sum [data-jump]').forEach(a => a.onclick = e => { e.preventDefault(); const s = $('#hw-t-' + a.dataset.jump); if (s) s.scrollIntoView({block: 'start', behavior: 'smooth'}); });
  };
  // ---------- the questions, as they go on the sheet ----------
  const drawTask = k => { const s = $('#hw-t-' + k), ts = ticked(), i = ts.findIndex(t => t.k === k); if (!s || i < 0) return drawSheet(); s.outerHTML = taskHTML(ts[i], i + 1, mine()[k]); };
  const drawSheet = () => { const ts = ticked();
    $('#hw-sheet').innerHTML = !D ? '<p class="note">Loading…</p>' : ts.length ? ts.map((t, i) => taskHTML(t, i + 1, mine()[t.k])).join('') : '<p class="note">Tick some tasks, and their questions appear here.</p>'; };
  $('#hw-sheet').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.swap) swap(b.dataset.swap, +b.dataset.i);
    else if (b.dataset.redo) { fill(b.dataset.redo, true); done(b.dataset.redo); } });
  $('#hw-showans').onchange = () => { $('#hw-sheet').classList.toggle('show-ans', $('#hw-showans').checked); };

  const loadIt = () => { D = null; drawTasks(); drawSum(); drawSheet(); err('');
    const key = st.topic;
    loadTopic().then(d => { if (st.topic !== key) return; D = d;
      if (previous) {
        importDraft(st, previous, D);
        previous = null;
        $('#hw-title').value = st.title;
        $$('#hw-levels input').forEach(i => { i.checked = st.levels.includes(+i.value); });
      }
      TASKS.forEach(t => { if (st.on[t.k] && has(t.k)) fill(t.k); }); save(); drawTasks(); drawSum(); drawSheet(); })
      .catch(x => { $('#hw-tasks').innerHTML = '<p class="err">' + esc(x.message) + '</p><button type="button" class="btn small alt">Try again</button>'; $('#hw-tasks button').onclick = loadIt; }); };
  $('#hw-topic').onchange = () => { st.topic = $('#hw-topic').value; save(); $('#hw-title').placeholder = topicName(st.topic) + ': homework'; loadIt(); };
  $$('#hw-levels input').forEach(i => i.onchange = () => { const lv = $$('#hw-levels input:checked').map(x => +x.value);
    if (!lv.length) { i.checked = true; return; }
    st.levels = lv; if (D) TASKS.forEach(t => { if (st.on[t.k] && has(t.k)) fill(t.k); }); save(); drawTasks(); drawSum(); drawSheet(); });
  $('#hw-title').value = st.title; $('#hw-title').placeholder = topicName(st.topic) + ': homework';
  $('#hw-title').oninput = () => { st.title = $('#hw-title').value; save(); };
  $('#hw-new').onclick = () => { if (!D) return; ticked().forEach(t => fill(t.k, true)); save(); drawSum(); drawSheet(); };
  const model = () => ticked().map(t => ({t, m: mine()[t.k]})).filter(x => x.m && x.m.items.length && (!x.t.puzzle || x.m.puz));
  const ready = () => { if (!D) return false; if (!model().length) { err('Tick at least one task first.'); return false; } const missing = ticked().find(t => t.puzzle && !mine()[t.k]?.puz);
    if (missing) { err('Choose New set for ' + missing.name + ' before downloading.'); return false; }
    err(''); return true; };
  const fname = s => (title().replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Homework') + s + '.docx';
  const sub = () => 'Homework  ·  ' + topicName(st.topic) + '  ·  ' + levelsName(st.levels);
  $('#hw-dl').onclick = () => { if (ready()) download(docx(sheetXML(title(), sub(), model(), false)), fname('')); };
  $('#hw-ans').onclick = () => { if (ready()) download(docx(sheetXML(title(), sub(), model(), true)), fname(' (answers)')); };
  loadIt();
}
const levelsName = lv => lv.length === LEVELS.length ? 'All levels' : lv.slice().sort().map(n => LEVEL_NAME[n]).join(', ');

// =====================================================================================================================
// ---------- on the page ----------
const H_ = s => esc(s);
const swapBtn = (k, i, what) => '<button type="button" class="btn small alt hw-swap" data-swap="' + k + '" data-i="' + i + '" title="Put another ' + esc(what) + ' in its place">⇄ Swap</button>';
const ansLine = (a, why) => '<div class="hw-a"><b>Answer:</b> ' + a + (why ? ' <span class="hw-why">' + H_(why) + '</span>' : '') + '</div>';
const optsHTML = (opts, a) => '<ol class="hw-opts">' + opts.map((o, j) => '<li' + (j === a ? ' class="hw-right"' : '') + '><b>' + ABC[j] + ')</b> ' + H_(o) + '</li>').join('') + '</ol>';
const textHTML = (parts, gap) => parts.map(p => typeof p === 'string' ? H_(p) : gap(p.g)).join('');
function taskHTML(t, n, m){
  const head = '<div class="hw-th"><h3>Task ' + n + ': ' + H_(t.name) + '</h3><button type="button" class="btn small alt" data-redo="' + t.k + '" title="Deal the whole task again">🎲 New set</button></div><p class="hw-how">' + H_(t.how) + '</p>';
  const items = m ? m.items : [], q = (i, body) => '<li class="hw-q"><div class="hw-qb">' + body + '</div>' + swapBtn(t.k, i, t.unit[0]) + '</li>';
  let body = '';
  const k = t.k;
  if (t.puzzle && (!m || !m.puz)) body = '<p class="err">Couldn’t make a ' + t.name.toLowerCase() + ' from these words. Try 🎲 New set, or fewer words.</p>';
  else if (k === 'match') { const by = Object.fromEntries(items.map(x => [x.id, x])), order = (m.perm || items.map(x => x.id)).filter(id => by[id]);
    body = '<ol class="hw-qs hw-inline">' + items.map((x, i) => q(i, '<b>' + H_(x.w) + '</b>' + (x.pos ? ' <span class="hw-pos">' + H_(x.pos) + '</span>' : '') + ' ……' + ansLine(ABC[order.indexOf(x.id)] + ')')) ).join('') + '</ol>' +
      '<div class="hw-box"><b>Meanings</b><ol class="hw-opts">' + order.map((id, j) => '<li><b>' + ABC[j] + ')</b> ' + H_(by[id].def) + '</li>').join('') + '</ol></div>'; }
  else if (k === 'crossword' || k === 'wordsearch') { const p = m.puz, ws = puzWords(k, p);
    body = '<div class="hw-puz">' + gridHTML(k, p) + '<ol class="hw-qs hw-clues">' + ws.map(x => { const i = items.findIndex(y => y.id === x.id);
      return q(i, (k === 'crossword' ? '<b>' + x.num + (p.across.includes(x) ? ' across' : ' down') + '</b> ' : '') + H_(x.zh) + ' <span class="hw-pos">' + (k === 'crossword' ? H_(x.en) : '(' + x.n + ')') + '</span>' + ansLine(H_(x.w))); }).join('') + '</ol></div>'; }
  else body = '<ol class="hw-qs">' + items.map((x, i) => q(i, itemHTML(k, x, i))).join('') + '</ol>';
  return '<section class="hw-t" id="hw-t-' + k + '">' + head + body + '</section>';
}
function itemHTML(k, x){
  switch (k) {
    case 'gap': return H_(x.s).replace('___', '<span class="hw-blank"></span>') + optsHTML(x.opts, x.a) + ansLine(ABC[x.a] + ') ' + H_(x.opts[x.a]), x.why);
    case 'question': return (x.cmd ? '<b>' + H_(x.cmd) + ':</b> ' : '') + H_(x.q) + optsHTML(x.opts, x.a) + ansLine(ABC[x.a] + ')', x.why);
    case 'gk': return H_(x.q) + optsHTML(x.opts, x.a) + ansLine(ABC[x.a] + ') ' + H_(x.opts[x.a]), x.why);
    case 'build': return (x.goal ? '<span class="hw-pos">' + H_(x.goal) + '</span><br>' : '') + x.pieces.map(p => '<span class="hw-piece">' + H_(p) + '</span>').join(' ') +
      (x.decoys.length ? ' <span class="hw-pos">(' + (x.decoys.length === 1 ? 'one piece doesn’t belong' : x.decoys.length + ' pieces don’t belong') + ')</span>' : '') +
      ansLine(H_(x.tiles.join(' ')) + (x.alt.length ? ' <span class="hw-why">Also right: ' + H_(x.alt.join(' / ')) + '</span>' : ''));
    case 'read': return (x.title ? '<b>' + H_(x.title) + '</b>' : '') + '<p class="hw-text">' + textHTML(x.parts, g => '<span class="hw-gapn">(' + (g + 1) + ')</span><span class="hw-blank"></span>') + '</p>' +
      '<div class="hw-box">' + x.bank.map(H_).join(' · ') + '</div>' + ansLine(x.gaps.map((g, i) => (i + 1) + ' ' + H_(g.ans)).join(' · '));
    case 'wchoice': return (x.title ? '<b>' + H_(x.title) + '</b>' : '') + '<p class="hw-text">' + textHTML(x.parts, g => '<span class="hw-gapn">(' + (g + 1) + ')</span><span class="hw-blank"></span>') + '</p>' +
      '<ol class="hw-wc">' + x.gaps.map((g, i) => '<li><b>' + (i + 1) + '</b> ' + g.opts.map((o, j) => '<span' + (j === g.a ? ' class="hw-right"' : '') + '>' + ABC[j] + ') ' + H_(o) + '</span>').join('') + '</li>').join('') + '</ol>' +
      ansLine(x.gaps.map((g, i) => (i + 1) + ' ' + ABC[g.a] + ') ' + H_(g.opts[g.a])).join(' · '));
    case 'wform': return (x.title ? '<b>' + H_(x.title) + '</b>' : '') + '<p class="hw-text">' + textHTML(x.parts, g => '<span class="hw-gapn">(' + (g + 1) + ')</span><span class="hw-blank"></span>' +
        (k === 'wform' ? ' <b class="hw-stem">' + H_(x.gaps[g].stem) + '</b>' : '')) + '</p>' + ansLine(x.gaps.map((g, i) => (i + 1) + ' ' + H_(g.ans.join(' / '))).join(' · '));
  }
  return '';
}
function gridHTML(k, p){
  if (k === 'wordsearch') return '<table class="hw-grid" aria-label="Word search">' + p.b.map(r => '<tr>' + r.split('').map(ch => '<td>' + ch + '</td>').join('') + '</tr>').join('') + '</table>';
  let h = '<table class="hw-grid hw-xw" aria-label="Crossword">';
  for (let r = 0; r < p.h; r++) { h += '<tr>'; for (let c = 0; c < p.w; c++) { const i = r * p.w + c, ch = p.cells[i];
    h += ch ? '<td class="on">' + (p.nums[i] ? '<i>' + p.nums[i] + '</i>' : '') + '<span class="hw-a2">' + ch + '</span></td>' : '<td></td>'; } h += '</tr>'; }
  return h + '</table>';
}

// =====================================================================================================================
// ---------- the Word file (A4, the Vocab handout's margins and fonts; handouts.js) ----------
function run(text, o){ o = o || {};
  const pr = (o.font ? '<w:rFonts w:ascii="' + o.font + '" w:hAnsi="' + o.font + '" w:cs="' + o.font + '"/>' : '') + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') + (o.strike ? '<w:strike/>' : '') +
    (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + (o.sz ? '<w:sz w:val="' + Math.round(o.sz * 2) + '"/><w:szCs w:val="' + Math.round(o.sz * 2) + '"/>' : '') +
    (o.u ? '<w:u w:val="single"/>' : '') + (o.shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>' : '');
  return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + X(text) + '</w:t></w:r>';
}
const BLANK = '______________', IND = 360;
const why = (ans, s) => ans && s ? para(run(s, {sz: 9, color: GREY, i: true}), {ind: IND, after: 60}) : '';
const num = i => run((i + 1) + '.  ', {b: true});
const indent = (xml, tw) => xml.replace(/(<w:tblW [^>]*\/>)/, '$1<w:tblInd w:w="' + tw + '" w:type="dxa"/>');   // (tblInd comes after tblW)
const lines = k => indent(table([WIDTH - IND], Array.from({length: k}, () => ({h: cmT(0.85), cells: [{line: true, va: 'bottom'}]})), {borders: false, pad: 0}), IND);
// Options: on one line when they're short, else one under another
function opts(list, a, ans){
  const short = list.every(o => o.length <= 22) && list.join('').length <= 52;   // (with the letters and spaces, about one line of A4)
  if (short) return para(list.flatMap((o, j) => [run(ABC[j] + ')  ', {b: true, color: ans && j === a ? ANS : ''}), run(o, ans && j === a ? {b: true, color: ANS, u: true} : {}), run(j < list.length - 1 ? '        ' : '')]), {ind: IND, before: 40, after: 100});
  return list.map((o, j) => para([run(ABC[j] + ')  ', {b: true, color: ans && j === a ? ANS : ''}), run(o, ans && j === a ? {b: true, color: ANS} : {})], {ind: IND, before: j ? 0 : 40, after: j === list.length - 1 ? 100 : 30})).join('');
}
// A text with numbered gaps (Complete the text, the Use of English texts); answers in the gaps on the answer sheet
function gappedText(x, ans, gapAns, after, prefix = []){
  return para(prefix.concat(x.parts.flatMap(p => typeof p === 'string' ? [run(p)] : [run('(' + (p.g + 1) + ') ', {b: true, sz: 9.5}), ans ? run(gapAns(p.g), {b: true, u: true, color: ANS}) : run(BLANK)].concat(after ? after(p.g) : []))), {line: 360, after: 120});
}
function head(n, t, ans){
  return para(run('Task ' + n + ':  ' + t.name, {b: true, sz: 12.5}), {before: 280, after: 30, keepNext: true}) + (ans ? '' : para(run(t.how, {sz: 9.5, color: GREY}), {after: 100, keepNext: true}));
}
function taskXML(t, n, m, ans){
  const k = t.k, it = m.items;
  let b = '';
  if (k === 'match') {
    const by = Object.fromEntries(it.map(x => [x.id, x])), order = (m.perm || it.map(x => x.id)).filter(id => by[id]);
    const rows = Array.from({length: Math.max(it.length, order.length)}, (_, i) => { const x = it[i], d = by[order[i]];
      return {cells: [{x: x ? para([num(i), run(x.w, {b: true}), run(x.pos ? '  ' + x.pos : '', {sz: 8.5, color: GREY}), run('   '), ans ? run(ABC[order.indexOf(x.id)] + ')', {b: true, color: ANS}) : run('____', {color: GREY})], {after: 60}) : para(''), va: 'top'},
        {x: d ? para([run(ABC[i] + ')  ', {b: true}), run(d.def, {sz: 10})], {after: 60}) : para(''), va: 'top'}]}; });
    b = table([3600, WIDTH - 3600], rows, {borders: false, pad: 60, padV: 40});
  }
  else if (k === 'crossword') b = xwXML(m.puz, ans, ['Across', 'Down']);
  else if (k === 'wordsearch') b = wsXML(m.puz, ans);
  else if (k === 'gap') b = it.map((x, i) => { const [pre, post] = x.s.split('___');
    return para([num(i), run(pre), ans ? run(x.opts[x.a], {b: true, u: true, color: ANS}) : run(BLANK), run(post || '')], {line: 276, keepNext: true}) + opts(x.opts, x.a, ans) + why(ans, x.why); }).join('');
  else if (k === 'question' || k === 'gk') b = it.map((x, i) => para([num(i)].concat(x.cmd ? [run(x.cmd + ':  ', {b: true})] : []).concat(run(x.q)), {line: 276, keepNext: true}) + opts(x.opts, x.a, ans) + why(ans, x.why)).join('');
  else if (k === 'build') b = it.map((x, i) => para([num(i)].concat(x.goal ? [run(x.goal + '   ', {i: true, sz: 9.5, color: GREY})] : []).concat(
      x.decoys.length ? [run('(' + (x.decoys.length === 1 ? 'one piece doesn’t belong' : x.decoys.length + ' pieces don’t belong') + ')', {sz: 9, color: GREY})] : []), {keepNext: true, after: 60}) +
    para(x.pieces.flatMap((p, j) => [run(' ' + p + ' ', {shade: 'E8EAF2', b: true}), run(j < x.pieces.length - 1 ? '     ' : '')]), {ind: IND, line: 320, keepNext: !ans, after: 40}) +
    (ans ? para(run(x.tiles.join(' '), {b: true, color: ANS}), {ind: IND, after: 30}) + (x.alt.length ? para(run('Also right: ' + x.alt.join(' / '), {sz: 9, color: GREY, i: true}), {ind: IND}) : '') +
      (x.decoys.length ? para(run('Not needed: ' + x.decoys.join(', '), {sz: 9, color: GREY, i: true}), {ind: IND}) : '') + para('', {after: 80}) : lines(2) + para('', {after: 60}))).join('');
  else if (k === 'read') b = it.map((x, i) => gappedText(x, ans, g => x.gaps[g].ans, null, [num(i)]) +
    table([WIDTH], [{cells: [{x: para(run(x.bank.join('     ·     '), {sz: 10.5}), {jc: 'center'})}]}], {pad: 120, padV: 70}) + para('', {after: 100})).join('');
  else if (k === 'wchoice') b = it.map((x, i) => {
    const rows = x.gaps.map((g, j) => ({cells: [{x: para(run(String(j + 1), {b: true}))},
      ...[0, 1, 2, 3].map(o => ({x: para(g.opts[o] ? [run(ABC[o] + ')  ', {b: true, color: ans && o === g.a ? ANS : ''}),
        run(g.opts[o], ans && o === g.a ? {b: true, color: ANS} : {})] : '')}))]}));
    return gappedText(x, ans, g => x.gaps[g].opts[x.gaps[g].a], null, [num(i)]) +
      table([600, 2316, 2316, 2317, 2317], rows, {color: 'CCCCCC', pad: 70, padV: 40}) + para('', {after: 120});
  }).join('');
  else if (k === 'wform') b = it.map((x, i) => gappedText(x, ans, g => x.gaps[g].ans.join(' / '),
    g => [run(' [' + x.gaps[g].stem + ']', {b: true, sz: 9.5})], [num(i)])).join('');
  return head(n, t, ans) + b;
}
function sheetXML(title, sub, M, ans){
  let body = para(run((ans ? 'Answers: ' : '') + title, {b: true, sz: ans ? 16 : 18}), {after: 40}) + para(run(sub, {sz: 10.5, color: GREY}), {after: 160});
  if (!ans) body += para(run('Name ______________________________     Class ______________     Date ______________', {sz: 10}), {after: 120});
  body += M.map((x, i) => taskXML(x.t, i + 1, x.m, ans)).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
}

page();
