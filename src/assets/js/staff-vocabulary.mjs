// Word picker, activities, two-sided preview and Word layout from AEA Staff Room handouts.
import { escape as esc, shuffle, recall, remember } from './staff-questions.mjs';
import { WS, XW } from './staff-puzzles.mjs';
import { run, para, table, docx, download, WIDTH, GREY, ANS, cmT, wsXML, xwXML } from './staff-docx.mjs';

const K = 'inspector-vocabulary', MAX = 15, SIDE2 = 24;
const TOPICS = [{key:'an-inspector-calls', name:'An Inspector Calls'}];
const topicName = () => TOPICS[0].name;
const LEVELS = [[1,'Foundation'], [2,'Intermediate'], [3,'Advanced']];
const LEVEL_NAME = Object.fromEntries(LEVELS);
const view = document.querySelector('#view');
const bankURL = document.querySelector('#vocab-bank').dataset.bankSrc;
const font = which => getComputedStyle(view).getPropertyValue('--' + which).split(',')[0].trim().replace(/["']/g, '');
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

// ---------- side 2: the activities ----------
const ACTS = [
  {k: 'meaning', name: 'Name the word', how: 'Write the word that matches each definition.', blurb: 'Recall each word from its definition.'},
  {k: 'lcwc', name: 'Look, cover, write, check', how: 'Look at the word, cover it, write it, then check it. Do it twice.', blurb: 'Spelling practice: every word written twice.'},
  {k: 'ws', name: 'Word search', how: 'Find the words that match the definitions. Words go across, down and diagonally.', blurb: 'Up to 10 of the words hidden in a square of letters, with definitions as clues.'},
  {k: 'xw', name: 'Crossword', how: 'Write the English word for each definition in the grid. The numbers in brackets are how many letters it has.', blurb: 'Up to 10 of the words in a crossword, with definitions as clues.'},
  {k: 'gap', name: 'Fill the gap', how: 'Write the missing word in each sentence. Use the word bank.', blurb: 'Up to 6 sentences with a word missing, and a word bank.'},
  {k: 'anagram', name: 'Unscramble', how: 'Put the letters in order to make the word. Use the definition as a clue.', blurb: 'Up to 8 of the words with their letters mixed up.'},
  {k: 'sentence', name: 'Use it in a sentence', how: 'Write a sentence of your own with each word.', blurb: 'Three of the words, with lines to write on.'}
];
const ACT = Object.fromEntries(ACTS.map(a => [a.k, a]));
const DEFAULTS = {topic: '', picks: {}, title: '', acts: ['meaning']};

async function loadTopic(){
  const response = await fetch(bankURL);
  if (!response.ok) throw new Error('The vocabulary bank could not be loaded.');
  const bank = await response.json();
  return {words: bank.map(row => ({
    id: row.word, w: row.word, lv: row.level, def: row.definition, ex: row.example,
    gap: {s: row.example.slice(0, row.start) + '___' + row.example.slice(row.start + row.length),
      a: row.example.slice(row.start, row.start + row.length)}
  }))};
}
const letters = s => String(s).replace(/[^A-Za-z]/g, '');
const xwOK = w => { const t = XW.show(w.w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /^[a-z][a-z '’\-]*$/.test(t) && t.split(/[\s-]+/).filter(Boolean).length <= 4 && XW.letters(w.w).length >= 3 && XW.letters(w.w).length <= 13 && !XW.gives(w.w, w.def); };
function scramble(word){
  const L = letters(word).toUpperCase(); if (new Set(L).size < 2) return null;
  for (let k = 0; k < 40; k++) { const s = shuffle(L.split('')).join(''); if (s !== L) return s; }
  return null;
}

// One activity from the words chosen (the same words give the same counts, so its height is known before it's added)
function makeAct(k, words){
  if (!words.length) return null;
  if (k === 'meaning') return {k, items: shuffle(words).map(w => ({clue: w.def, w: w.w}))};
  if (k === 'lcwc') return {k, items: words.map(w => ({w: w.w}))};
  // The shared AEA puzzle renderers store each clue in the zh field. Here it holds the English definition.
  if (k === 'ws') {
    if (!WS) return null;
    const fit = shuffle(words.filter(w => WS.wsOK(w) && !XW.gives(w.w, w.def))).map(w => ({w: WS.wsShow(w), zh: w.def, L: WS.wsL(w)}))
      .filter((c, i, all) => !all.slice(0, i).some(o => o.L.includes(c.L) || c.L.includes(o.L)));
    if (fit.length < 4) return null;
    const n = Math.min(10, fit.length), size = fit.slice(0, n).some(c => c.L.length > 10) || n > 7 ? 12 : 10;
    const made = WS.wsMake(fit, n, size, WS.WS_DIRS[3]); if (!made) return null;
    return {k, size, b: made.b.map(r => r.join('')), words: shuffle(made.placed).map(p => ({w: p.w, zh: p.zh, n: p.L.length, cells: p.cells}))};
  }
  if (k === 'xw') {
    if (!XW) return null;
    const fit = shuffle(words.filter(xwOK)).map(w => ({w: w.w, zh: w.def, en: XW.enumeration(w.w), L: XW.letters(w.w)}))
      .filter((c, i, all) => !all.slice(0, i).some(o => o.L === c.L || o.zh === c.zh));
    if (fit.length < 4) return null;
    const lay = XW.make(fit, {n: Math.min(10, fit.length), maxW: 13, maxH: 13}); if (!lay || lay.words.length < 4) return null;
    const clue = x => ({num: x.num, zh: x.zh, en: x.en, w: x.w});
    return {k, w: lay.w, h: lay.h, cells: lay.cells, nums: lay.nums, across: lay.across.map(clue), down: lay.down.map(clue)};
  }
  if (k === 'gap') {
    const items = [];
    for (const w of shuffle(words)) { const g = w.gap; if (g && !items.some(x => x.a.toLowerCase() === g.a.toLowerCase())) items.push(g); if (items.length === 6) break; }
    return items.length >= 3 ? {k, items, bank: items.map(x => x.a).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))} : null;
  }
  if (k === 'anagram') {
    const items = [];
    for (const w of shuffle(words)) { const parts = w.w.split(/\s+/);
      if (parts.length > 2 || letters(w.w).length < 4 || letters(w.w).length > 14 || !/^[A-Za-z][A-Za-z'’ -]*$/.test(w.w)) continue;
      const mix = parts.map(scramble); if (mix.some(m => !m)) continue;
      items.push({mix, lens: parts.map(p => letters(p).length), clue: w.def, w: w.w}); if (items.length === 8) break; }
    return items.length >= 3 ? {k, items} : null;
  }
  if (k === 'sentence') { const items = shuffle(words).slice(0, 3).map(w => ({w: w.w})); return items.length ? {k, items} : null; }
  return null;
}

// The original A4 space meter, allowing for English definitions and examples wrapping.
const clueRows = items => items.reduce((sum, x) => sum + Math.max(.82, .22 + .48 * Math.ceil(x.clue.length / 58)), 0);
const puzzleClues = items => items.reduce((sum, x) => sum + .22 + .48 * Math.ceil((x.zh.length + 10) / 35), 0);
const HEAD = 1.35;
function actHeight(a){
  switch (a.k) {
    case 'meaning': return HEAD + clueRows(a.items);
    case 'lcwc': return HEAD + 0.75 + a.items.length * 0.72;
    case 'ws': return HEAD + Math.max(a.size * 0.6, puzzleClues(a.words)) + 0.25;
    case 'xw': return HEAD + Math.max(a.h * 0.6, 1.4 + puzzleClues([...a.across, ...a.down])) + 0.3;
    case 'gap': return HEAD + a.items.reduce((h, x) => h + (x.s.length > 85 ? 1.25 : 0.8), 0) + 1.2;
    case 'anagram': return HEAD + clueRows(a.items.map(x => ({clue: x.mix.join(' ') + '  ' + x.clue})));
    case 'sentence': return HEAD + a.items.length * 2.15;
  }
  return 0;
}
// Side 1: the table of words. Long meanings take more lines: the meaning text gets smaller until the side fits.
const SIDE1 = 24.0;
function side1(words){
  for (const sz of [10, 9.5, 9, 8.5]) {
    const lines = (text, width) => Math.ceil(text.length / (width / 567 / (sz * .017)));
    const h = 3.4 + words.reduce((total, w) => total + Math.max(1, .14 + sz * .041 * Math.max(lines(w.def, 3000), lines(w.ex, 4550))), 0);
    if (h <= SIDE1) return {sz, h, ok: true};
  }
  return {sz: 8.5, ok: false};
}

const state = () => Object.assign({ ...DEFAULTS, picks: {} }, recall(K) || {});
function page(){
  const st = state();
  const topics = TOPICS;
  if (!topics.some(t => t.key === st.topic)) st.topic = topics[0].key;
  st.acts = (st.acts || []).filter(k => ACT[k]);
  let T = null, find = '', lv = [1, 2, 3], model = null;
  const picked = () => (st.picks[st.topic] = st.picks[st.topic] || []);
  const save = () => { remember(K, st); };
  view.innerHTML = '<p style="margin:0 0 14px"><a class="backlink" href="/teachers-corner">← Staff Room</a></p>' +
    '<p class="note st-lead">Choose up to ' + MAX + ' words for a two-sided A4 handout. Side 1 gives their definitions and example sentences about the play. Choose activities for side 2, then download the sheet and its answers as Word files.</p>' +
    '<div class="st-build"><div class="st-main"><section class="card st-sec">' +
      '<div class="mt-bar"><div class="field"><label for="ho-topic">Topic</label><select id="ho-topic">' + topics.map(t => '<option value="' + t.key + '"' + (t.key === st.topic ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select></div>' +
        '<div class="field"><label for="ho-find">Search</label><input type="text" id="ho-find" placeholder="A word, definition or example"></div></div>' +
      '<div class="bg-chips" id="ho-levels">' + LEVELS.map(([n, name]) => '<label class="bg-chip"><input type="checkbox" value="' + n + '" checked><span>' + name + '</span></label>').join('') + '</div>' +
      '<div class="mt-list ho-list" id="ho-list"><p class="note">Loading the words…</p></div></section></div>' +
    '<aside class="st-side"><div class="card st-sec st-stick">' +
      '<div class="spread"><h2>Your handout</h2><span class="st-room" id="ho-n"></span></div>' +
      '<div class="field"><label for="ho-title">Title</label><input type="text" id="ho-title" maxlength="70"></div>' +
      '<div class="row"><button class="btn" type="button" id="ho-dl">Download the Word file</button></div>' +
      '<div class="row"><button class="btn small alt" type="button" id="ho-ans" title="A Word file with the answers to side 2">Answers (Word file)</button><button class="btn small alt" type="button" id="ho-new" title="New word search, new order, other sentences">🎲 New version</button></div>' +
      '<p class="err" id="ho-err" role="alert" hidden></p>' +
      '<h3 class="ho-h">Side 2: activities</h3><div class="ho-meter" id="ho-meter"><i></i><span></span></div><div id="ho-acts" class="ho-acts"></div>' +
      '<h3 class="ho-h">Side 1: the words <span class="note" id="ho-n2"></span></h3>' +
      '<div class="row"><button class="btn small alt" type="button" id="ho-fill">🎲 Fill up to ' + MAX + '</button><button class="btn small alt" type="button" id="ho-clear">Clear</button></div>' +
      '<ol class="mt-picked" id="ho-picked"></ol>' +
    '</div></aside></div>' +
    '<section class="card st-sec ho-prev-card"><div class="spread"><h2>Preview</h2><span class="note">The Word file looks much the same; Word may wrap lines a little differently.</span></div><div class="ho-pages" id="ho-pages"></div></section>';
  const $ = s => view.querySelector(s), $$ = s => [...view.querySelectorAll(s)];
  const err = m => { const e = $('#ho-err'); e.textContent = m || ''; e.hidden = !m; };
  const title = () => st.title.trim() || topicName(st.topic) + ': key words';
  const chosen = () => { const by = Object.fromEntries((T ? T.words : []).map(w => [w.id, w])); return picked().map(id => by[id]).filter(Boolean); };
  const rows = () => { if (!T) return []; const f = find.trim().toLowerCase();
    return T.words.filter(w => (w.lv == null || lv.includes(w.lv)) && (!f || w.w.toLowerCase().includes(f) || w.ex.toLowerCase().includes(f) || w.def.toLowerCase().includes(f))); };
  // The handout: made again when the words or the activities change (or 🎲), not when the title changes
  let candidates = {}, signature;
  const remake = (fresh = false) => {
    const words = chosen();
    const key = JSON.stringify([bankURL, words.map(w => w.id)]);
    if (fresh || signature !== key) {
      const saved = st.deal;
      candidates = !fresh && saved?.signature === key ? saved.candidates :
        Object.fromEntries(ACTS.map(a => [a.k, makeAct(a.k, words)]));
      signature = key;
      st.deal = {signature, candidates};
      save();
    }
    model = {words, s1: side1(words), acts: st.acts.map(k => candidates[k]).filter(Boolean)};
  };
  const s2used = acts => acts.reduce((h, a) => h + actHeight(a), 0);
  const drawPicked = () => {
    const ws = chosen();
    $('#ho-n').textContent = ws.length + ' of ' + MAX + ' words';
    $('#ho-n2').textContent = '(' + ws.length + ' of ' + MAX + ')';
    $('#ho-picked').innerHTML = ws.length ? ws.map((w, k) => '<li title="' + esc(w.def) + '"><span class="st-mk">' + (k + 1) + '</span><span><b>' + esc(w.w) + '</b></span>' +
      '<button type="button" class="st-x" data-k="' + k + '" aria-label="Take ' + esc(w.w) + ' out">×</button></li>').join('') : '<li class="mt-none">Tick words in the list.</li>';
    $$('#ho-picked [data-k]').forEach(b => b.onclick = () => { const id = chosen()[+b.dataset.k].id; st.picks[st.topic] = picked().filter(x => x !== id); save(); changed(); });
  };
  // Side 2's activities: ticked ones fill the meter; one that won't fit (or can't be made from these words) is greyed out
  const drawActs = () => {
    const ws = chosen(), used = model ? s2used(model.acts) : 0;
    const box = $('#ho-meter'), pct = Math.min(100, Math.round(100 * used / SIDE2));
    box.querySelector('i').style.width = pct + '%'; box.classList.toggle('full', pct >= 92);
    box.querySelector('span').textContent = !ws.length ? 'Choose some words first' : used > SIDE2 ? 'Side 2 is full. Remove an activity.' : 'Side 2 is ' + pct + '% full';
    $('#ho-acts').innerHTML = ACTS.map(a => { const on = st.acts.includes(a.k), dry = candidates[a.k];
      const h = dry ? actHeight(dry) : 0, fits = on || used + h <= SIDE2, can = !!dry, off = !on && (!can || !fits);
      const why = !ws.length ? '' : !can ? (a.k === 'ws' ? 'Needs 4 words of 4 to 12 letters' : a.k === 'xw' ? 'Needs 4 words of 3 to 13 letters that cross' : a.k === 'gap' ? 'Not enough sentences for these words' : a.k === 'anagram' ? 'Needs 3 one- or two-word words' : '') : !fits ? 'No room left on side 2' : '';
      return '<label class="ho-act' + (on ? ' on' : '') + (off ? ' off' : '') + '"><input type="checkbox" value="' + a.k + '"' + (on ? ' checked' : '') + (off ? ' disabled' : '') + '>' +
        '<span><b>' + esc(a.name) + '</b><span class="note">' + esc(why || a.blurb) + '</span></span></label>'; }).join('');
    $$('#ho-acts input').forEach(i => i.onchange = () => { st.acts = ACTS.map(a => a.k).filter(k => k === i.value ? i.checked : st.acts.includes(k)); save(); err(''); remake(); drawActs(); drawPreview(); });
  };
  const drawList = () => {
    const box = $('#ho-list');
    if (!T) { box.innerHTML = '<p class="note">Loading the words…</p>'; return; }
    const list = rows(), full = picked().length >= MAX;
    box.innerHTML = !list.length ? '<p class="note">No words match.</p>' : '<p class="note">' + plural(list.length, 'word') + '</p>' + list.map((w, k) => { const on = picked().includes(w.id);
      return '<label class="mt-w' + (on ? ' on' : '') + '"><input type="checkbox" data-k="' + k + '"' + (on ? ' checked' : '') + ((full && !on) ? ' disabled' : '') + '>' +
        '<span><b>' + esc(w.w) + '</b>' + ' <small>' + esc(LEVEL_NAME[w.lv]) + '</small>' +
        '<span class="note">' + esc(w.def) + '</span></span></label>'; }).join('');
    box._list = list;
    box.querySelectorAll('input[data-k]').forEach(i => i.onchange = () => { const w = list[+i.dataset.k];
      if (i.checked && !picked().includes(w.id) && picked().length < MAX) picked().push(w.id); else if (!i.checked) st.picks[st.topic] = picked().filter(x => x !== w.id);
      save(); changed(); });
  };
  // Ticks and greyed boxes brought up to date without drawing the list again (it keeps its scroll)
  const sync = () => { const box = $('#ho-list'), list = box._list || [], full = picked().length >= MAX;
    box.querySelectorAll('input[data-k]').forEach(i => { const w = list[+i.dataset.k], on = picked().includes(w.id); i.checked = on; i.disabled = (full && !on); i.closest('.mt-w').classList.toggle('on', on); }); };
  const drawPreview = () => { $('#ho-pages').innerHTML = model && model.words.length ? previewHTML(title(), st.topic, model) : '<p class="note">Choose some words, and the handout appears here.</p>'; fitPreview(); };
  const changed = () => { err(''); remake(); drawPicked(); sync(); drawActs(); drawPreview(); };
  const loadIt = () => { T = null; drawList();
    const key = st.topic;
    loadTopic().then(d => { if (st.topic !== key) return; T = d; st.picks[st.topic] = picked().filter(id => T.words.some(w => w.id === id)).slice(0, MAX); drawList(); changed(); })
      .catch(x => { $('#ho-list').innerHTML = '<p class="err">' + esc(x.message) + '</p><button type="button" class="btn small alt">Try again</button>'; $('#ho-list button').onclick = loadIt; }); };
  $('#ho-topic').onchange = () => { st.topic = $('#ho-topic').value; save(); $('#ho-title').placeholder = topicName(st.topic) + ': key words'; loadIt(); };
  $('#ho-find').oninput = () => { find = $('#ho-find').value; drawList(); };
  $$('#ho-levels input').forEach(i => i.onchange = () => { lv = $$('#ho-levels input:checked').map(x => +x.value); drawList(); });
  $('#ho-title').value = st.title; $('#ho-title').placeholder = topicName(st.topic) + ': key words';
  $('#ho-title').oninput = () => { st.title = $('#ho-title').value; save(); drawPreview(); };
  $('#ho-clear').onclick = () => { st.picks[st.topic] = []; save(); changed(); };
  $('#ho-fill').onclick = () => { for (const w of shuffle(rows())) { if (picked().length >= MAX) break; if (!picked().includes(w.id)) picked().push(w.id); } save(); changed(); };
  $('#ho-new').onclick = () => { err(''); remake(true); drawActs(); drawPreview(); };
  const ready = () => { if (!model || !model.words.length) { err('Choose some words first.'); return false; } if (s2used(model.acts) > SIDE2) { err('Remove an activity or some words so side 2 fits.'); return false; }
    if (st.acts.some(k => !candidates[k])) { err('Choose more suitable words or untick the unavailable activity.'); return false; }
    if (!model.s1.ok) { err('Side 1 is too full. Remove a word with a long definition or example.'); return false; } return true; };
  const fname = s => (title().replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Handout') + s + '.docx';
  $('#ho-dl').onclick = () => { if (ready()) download(docx(handoutXML(title(), st.topic, model, false), font('body')), fname('')); };
  $('#ho-ans').onclick = () => { if (!ready()) return; if (!model.acts.some(a => a.k !== 'lcwc' && a.k !== 'sentence')) return err('Side 2 has no activities with answers.'); download(docx(handoutXML(title(), st.topic, model, true), font('body')), fname(' (answers)')); };
  new ResizeObserver(fitPreview).observe($('#ho-pages'));
  drawPicked(); drawActs(); loadIt();
}
// =====================================================================================================================
// ---------- the preview: two A4 pages, drawn small (210 mm wide pages, scaled to fit the card) ----------
function fitPreview(){
  const box = document.getElementById('ho-pages'); if (!box) return;
  const pages = [...box.querySelectorAll('.ho-page')]; if (!pages.length) return;
  const columns = getComputedStyle(box).flexDirection === 'column' ? 1 : pages.length;
  const each = (box.clientWidth - 16 * (columns - 1)) / columns, s = each / pages[0].offsetWidth;
  pages.forEach(p => { p.style.transform = 'scale(' + s + ')'; p.parentElement.style.width = each + 'px'; p.parentElement.style.height = p.offsetHeight * s + 'px'; });
}
function previewHTML(title, topic, m){
  const H = s => esc(s);
  const head = (n, a) => '<div class="hp-h"><b>' + n + '. ' + H(a.name) + '</b><div class="hp-how">' + H(a.how) + '</div></div>';
  const side1 = '<div class="hp-title">' + H(title) + '</div><div class="hp-sub">Key words · ' + H(topicName(topic)) + '</div>' +
    '<div class="hp-name">Name ______________________ &nbsp; Class __________ &nbsp; Date __________</div>' +
    '<table class="hp-words" style="--msz:' + m.s1.sz + 'pt"><thead><tr><th>No.</th><th>Word</th><th>Meaning</th><th>Example</th></tr></thead><tbody>' +
    m.words.map((w, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + H(w.w) + '</b>' + '</td><td class="hp-def">' + H(w.def) + '</td><td class="hp-def">' + H(w.ex) + '</td></tr>').join('') + '</tbody></table>';
  const act = (a, n) => { const d = ACT[a.k];
    if (a.k === 'meaning') return head(n, d) + '<div class="hp-two">' + a.items.map((x, i) => '<div class="hp-line"><span>' + (i + 1) + '. ' + H(x.clue) + '</span><i></i></div>').join('') + '</div>';
    if (a.k === 'lcwc') return head(n, d) + '<table class="hp-lcwc"><tr><th>Word</th><th>Look, cover, write</th><th>✓</th><th>Write it again</th><th>✓</th></tr>' + a.items.map(x => '<tr><td>' + H(x.w) + '</td><td></td><td></td><td></td><td></td></tr>').join('') + '</table>';
    if (a.k === 'ws') return head(n, d) + '<div class="hp-ws"><table class="hp-grid">' + Array.from({length: a.size}, (_, r) => '<tr>' + a.b[r].split('').map(ch => '<td>' + H(ch) + '</td>').join('') + '</tr>').join('') + '</table>' +
      '<div class="hp-clues">' + a.words.map(x => '<div>☐ ' + H(x.zh) + ' <span class="hp-pos">(' + x.n + ')</span></div>').join('') + '</div></div>';
    if (a.k === 'xw') return head(n, d) + '<div class="hp-ws"><table class="hp-xw">' + Array.from({length: a.h}, (_, r) => '<tr>' + Array.from({length: a.w}, (_, c) => { const k = r * a.w + c;
        return a.cells[k] ? '<td class="on">' + (a.nums[k] ? '<span class="hp-xn">' + a.nums[k] + '</span>' : '') + '</td>' : '<td></td>'; }).join('') + '</tr>').join('') + '</table>' +
      '<div class="hp-clues">' + [['Across', a.across], ['Down', a.down]].map(([h, l]) => '<div class="hp-xh">' + h + '</div>' + l.map(x => '<div><b>' + x.num + '</b> ' + H(x.zh) + ' <span class="hp-pos">' + H(x.en) + '</span></div>').join('')).join('') + '</div></div>';
    if (a.k === 'gap') return head(n, d) + a.items.map((x, i) => '<div class="hp-gap">' + (i + 1) + '. ' + H(x.s).replace('___', '<span class="hp-blank"></span>') + '</div>').join('') + '<div class="hp-bank">' + a.bank.map(H).join(' &nbsp;·&nbsp; ') + '</div>';
    if (a.k === 'anagram') return head(n, d) + '<div class="hp-two k-anagram">' + a.items.map((x, i) => '<div class="hp-line"><span>' + (i + 1) + '. <b class="hp-mix">' + x.mix.map(H).join(' / ') + '</b> ' + H(x.clue) + '</span><i></i></div>').join('') + '</div>';
    if (a.k === 'sentence') return head(n, d) + a.items.map((x, i) => '<div class="hp-sent">' + (i + 1) + '. <b>' + H(x.w) + '</b><i></i><i></i></div>').join('');
    return ''; };
  const side2 = '<div class="hp-title2">Learn the words</div>' + m.acts.map((a, i) => act(a, i + 1)).join('');
  return '<div class="ho-pw"><div class="ho-page">' + side1 + '</div></div><div class="ho-pw"><div class="ho-page">' + side2 + '</div></div>';
}
function heading(n, a){
  return para(run(n + '. ' + a.name, {b: true, sz: 12}), {before: 200, after: 20, keepNext: true}) +
    para(run(a.how, {sz: 9.5, color: GREY}), {after: 80, keepNext: true});
}
// English clues use one row per word, with room to write the answer alongside.
function clueTable(items, label, ans){
  const rows = items.map((x, i) => ({h: cmT(.82), cells: [
    {x: para(label(x, i)), va: 'bottom'},
    {x: para(ans ? run(x.w, {i:true, color:ANS}) : ''), va:'bottom', line:true}
  ]}));
  return table([7100, WIDTH - 7100], rows, {borders:false, pad:60});
}
function actXML(a, n, ans){
  const d = ACT[a.k];
  if (a.k === 'meaning') return heading(n, d) + clueTable(a.items, (x, i) => [run((i + 1) + '.  ', {sz: 10.5}), run(x.clue, {sz: 10.5})], ans);
  if (a.k === 'lcwc') {
    if (ans) return heading(n, d) + para(run('Nothing to check here: they check their own spelling.', {i: true, color: GREY}));
    const w = [2600, 2983, 650, 2983, 650], hd = ['Word', 'Look, cover, write', '✓', 'Write it again', '✓'];
    return heading(n, d) + table(w, [{h: cmT(0.62), header: true, cells: hd.map(t => ({x: para(run(t, {b: true, sz: 9.5}), {jc: t === '✓' ? 'center' : ''}), shade: 'E8EAF2'}))}]
      .concat(a.items.map(x => ({h: cmT(0.72), cells: [{x: para(run(x.w, {b: true, sz: 11}))}, {}, {}, {}, {}]}))));
  }
  if (a.k === 'ws') return heading(n, d) + wsXML(a, ans, font('body'));
  if (a.k === 'xw') return heading(n, d) + xwXML(a, ans, ['Across', 'Down']);
  if (a.k === 'gap') {
    const items = a.items.map((x, i) => { const [pre, post] = x.s.split('___');
      return para([run((i + 1) + '.  '), run(pre), ans ? run(x.a, {b: true, u: true, color: ANS}) : run('______________'), run(post || '')], {after: 110, line: 264, ind: 0}); }).join('');
    const bank = table([WIDTH], [{cells: [{x: para([run('Word bank:  ', {b: true, sz: 10}), run(a.bank.join('   ·   '), {sz: 10.5})], {jc: 'center'})}]}], {pad: 120, padV: 70});
    return heading(n, d) + items + bank;
  }
  if (a.k === 'anagram') return heading(n, d) + clueTable(a.items, (x, i) => [run((i + 1) + '.  ', {sz: 10.5}), run(x.mix.join(' / '), {b: true, sz: 11, spacing: 20}), run('  ' + x.clue, {sz: 10, color: GREY})], ans);
  if (a.k === 'sentence') {
    if (ans) return heading(n, d) + para(run('Their own sentences: check each uses the word correctly.', {i: true, color: GREY}));
    return heading(n, d) + a.items.map((x, i) => para([run((i + 1) + '.  '), run(x.w, {b: true})], {before: 60, keepNext: true}) +
      table([WIDTH], [{h: cmT(0.85), cells: [{line: true, va: 'bottom'}]}, {h: cmT(0.85), cells: [{line: true, va: 'bottom'}]}], {borders: false, pad: 0})).join('');
  }
  return '';
}
function handoutXML(title, topic, m, ans){
  let body = '';
  if (!ans) {
    body += para(run(title, {b: true, sz: 18, font: font('head')}), {after: 40}) + para(run('Key words  ·  ' + topicName(topic), {sz: 10.5, color: GREY}), {after: 160}) +
      para(run('Name ______________________________     Class ______________     Date ______________', {sz: 10}), {after: 200});
    const w = [500, 1716, 3000, 4650], sz = m.s1.sz;
    body += table(w, [{h: cmT(0.7), header: true, cells: ['No.', 'Word', 'Meaning', 'Example'].map(t => ({x: para(run(t, {b: true, sz: 10})), shade: 'E8EAF2'}))}]
      .concat(m.words.map((x, i) => ({h: cmT(1.0), cells: [{x: para(run(String(i + 1), {sz: 10, color: GREY}), {jc: 'center'})},
        {x: para(run(x.w, {b: true, sz: 11}))},
        {x: para(run(x.def, {sz}))}, {x: para(run(x.ex, {sz}))}]}))));
    body += para(run('Learn the words', {b: true, sz: 14, font: font('head')}), {pageBreak: true, after: 40});
  } else body += para(run('Answers: ' + title, {b: true, sz: 16}), {after: 80}) + para(run('Side 2 · Learn the words', {sz: 10.5, color: GREY}), {after: 60});
  body += m.acts.map((a, i) => actXML(a, i + 1, ans)).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
}

page();
