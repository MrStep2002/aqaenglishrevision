// Standalone AEA classroom starters using AQA's authored vocabulary.
import { escape as esc, shuffle, remember, recall } from './staff-questions.mjs';

const view = document.getElementById('view');
const storageKey = view.dataset.starter || 'match-up';
const isSearch = storageKey === 'wordsearch', isWall = storageKey === 'connecting-wall';
const isMatch = storageKey === 'match-up', isGap = storageKey === 'gap-fill';
const mixed = storageKey === 'build-the-board' ? await import('./staff-build-the-board.mjs') : null;
const gap = isGap ? await import('./staff-gap-fill.mjs') : null;
const wall = isWall ? await import('./staff-connecting-wall.mjs') : null;
const search = isSearch ? await import('./staff-wordsearch.mjs') : null;
const gameName = {'build-the-board': 'Build the Board', 'gap-fill': 'Gap Fill', 'wordsearch': 'Wordsearch', 'match-up': 'Match Up', 'connecting-wall': 'Connecting Wall'}[storageKey];
const LEVELS = [[1, 'Foundation'], [2, 'Intermediate'], [3, 'Advanced']];
const LEVEL_NAME = Object.fromEntries(LEVELS);
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const cfg = Object.assign({title: '', levels: [1, 2, 3], secs: 300, ...(mixed ? {items: [], choices: false, clue: true} : isGap ? {src: 'bank'} : isSearch ? {show: 'words'} : isMatch ? {words: 'random', pick: []} : {})}, recall(storageKey + '-settings'));
const saveCfg = () => remember(storageKey + '-settings', cfg);
let board = recall(storageKey + '-board'), bank, S;
const save = () => remember(storageKey + '-board', board);
const $ = selector => view.querySelector(selector);
const $$ = selector => [...view.querySelectorAll(selector)];
const choices = levels => bank.filter(x => levels.includes(x.lv));
function setTitle(title){
  document.querySelector('#title').textContent = title;
  document.title = title + ' | AQA Staff Room';
}
const PAIR = ['#c8344a', '#1f63c4', '#13804f', '#7343c9', '#b35300', '#b4286a', '#0b7a7a', '#4f5578'];   // Match-up pairs (white text reads on all of them)

const TIMES = [[0, 'No timer'], [60, '1 minute'], [120, '2 minutes'], [180, '3 minutes'], [240, '4 minutes'], [300, '5 minutes'], [360, '6 minutes'],
  [480, '8 minutes'], [600, '10 minutes'], [900, '15 minutes']];


function setup(){
  setTitle(gameName);
  if (mixed) return mixed.setup({view, cfg, bank, LEVELS, TIMES, board, save: saveCfg, launch,
    start(next) { board = next; save(); launch(); }
  });
  const c = cfg;
  const opt = (v, label, cur) => '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(label) + '</option>';
  const radio = (name, v, cur, html) => '<label class="choice"><input type="radio" name="' + name + '" value="' + v + '"' + (v === cur ? ' checked' : '') + '><span>' + html + '</span></label>';
  const own = isGap ? gap.setupFields(c.src) : isWall ? '' : isSearch ? '<section class="card st-sec"><h2>The list beside the letters</h2>' +
      radio('o-show', 'words', c.show, '<b>The words</b><br><span class="note">Find the words shown beside the grid.</span>') +
      radio('o-show', 'meanings', c.show, '<b>Their meanings</b><br><span class="note">Work out each word from its definition, then find it.</span>') + '</section>'
    : '<section class="card st-sec"><h2>The words</h2>' +
      radio('o-words', 'random', c.words === 'pick' ? '' : 'random', '<b>Random words</b><br><span class="note">Six from the levels you choose.</span>') +
      radio('o-words', 'pick', c.words === 'pick' ? 'pick' : '', '<b>Words you choose</b> <span class="note" id="o-picked"></span><br><a href="#/words" id="o-choose">Choose the words</a>') + '</section>';
  view.innerHTML =
    '<p class="note st-lead">' + (isGap ? 'Fill the numbered gaps from the word bank. Tap a gap to reveal it, or press A to reveal them all.' : isWall ? 'Choose four tiles that belong together. Solve a group to see its connection, then tap its name for the explanation.' : isSearch ? 'Drag from the first letter to the last, or tap the two ends. The highest level you choose sets the grid size and directions.'
      : 'Students write the pairs in their books. Click a word or meaning to reveal its match, or press A to show all pairs.') + '</p>' +
    '<div class="st-build"><div class="st-main">' +
      '<section class="card st-sec"><h2>An Inspector Calls</h2>' +
        '<h2>Levels</h2><div class="bg-chips" id="o-levels">' + LEVELS.map(([n, name]) =>
        '<label class="bg-chip"><input type="checkbox" value="' + n + '"' + (c.levels.includes(n) ? ' checked' : '') + '><span>' + name + '</span></label>').join('') + '</div></section>' +
      own +
    '</div><aside class="st-side"><div class="card st-sec st-stick">' +
      '<h2>On the board</h2><p class="st-have" id="o-have"></p>' +
      '<div class="field"><label for="o-title">Name on the board</label><input type="text" id="o-title" maxlength="60" placeholder="' + gameName + '" value="' + esc(c.title) + '"></div>' +
      '<div class="field"><label for="o-secs">Timer</label><select id="o-secs">' + TIMES.map(x => opt(x[0], x[1], c.secs)).join('') + '</select></div>' +
      '<p class="err" id="o-err" role="alert" hidden></p>' +
      '<div class="row"><button class="btn" type="button" id="o-go">Show on the board</button></div>' +
      '<p class="note" id="o-last"></p>' +
    '</div></aside></div>';

  if (isGap) {
    const source = $('#o-src');
    if (source.value !== c.src) { c.src = source.value; saveCfg(); }
    source.onchange = () => { c.src = source.value; saveCfg(); draw(); };
  }
  function draw(){
    const picked = c.words === 'pick';
    if (isMatch) $('#o-picked').textContent = c.pick.length ? '(' + plural(c.pick.length, 'word') + ')' : '';
    $('#o-have').textContent = isGap ? (c.src === 'bank' ? plural(choices(c.levels).length, 'paragraph') + ' ready' : 'Your saved paragraph') : isWall ? plural(choices(c.levels).length, 'group') + ' ready' : picked ? plural(c.pick.length, 'word') + ' chosen' : plural((isSearch ? search.pool(choices(c.levels), c) : choices(c.levels)).length, 'word') + ' ready';
    $('#o-err').hidden = true;
  }
  $$('#o-levels input').forEach(i => i.onchange = () => {
    c.levels = $$('#o-levels input:checked').map(x => +x.value); saveCfg(); draw();
  });
  $('#o-title').oninput = () => { c.title = $('#o-title').value.trim(); saveCfg(); };
  $('#o-secs').onchange = () => { c.secs = +$('#o-secs').value; saveCfg(); };
  $$('[name=o-words]').forEach(r => r.onchange = () => { c.words = r.value; saveCfg(); draw(); });
  $$('[name=o-show]').forEach(r => r.onchange = () => { c.show = r.value; saveCfg(); draw(); });
  $('#o-go').onclick = () => {
    if (c.words === 'pick' && c.pick.length < MT_MIN) { location.hash = '#/words'; return; }
    const round = deal(c);
    if (!round) {
      $('#o-err').hidden = false;
      $('#o-err').textContent = isGap ? 'Choose a level or a saved paragraph.' : isWall ? 'Choose a level with at least four compatible groups.' : isSearch ? 'Couldn’t make a grid with these settings. Choose at least one level and try again.' : 'Choose levels with at least six different words and meanings.';
      return;
    }
    board = {cfg: structuredClone(c), rounds: [round], pos: 0, shown: []};
    save(); launch();
  };
  draw();
  $('#o-last').innerHTML = board ? '<a href="#/play">Back to the last one</a>' : '';
  $('#o-last a')?.addEventListener('click', e => { e.preventDefault(); launch(); });
}
function launch(){
  location.hash = '#/play';
  if (document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
}
const MT_MIN = 4, MT_MAX = 8, MT_BEST = 6;
function chooseWords(){
  setTitle('Match Up · Choose the words');
  const back = '#/setup';
  let picked = cfg.pick.slice(), find = '', lv = cfg.levels.length ? cfg.levels.slice() : [1, 2, 3];
  view.innerHTML = '<p style="margin:0 0 14px"><a class="backlink" href="' + back + '">← Match Up</a></p>' +
    '<p class="note st-lead">Choose ' + MT_MIN + ' to ' + MT_MAX + ' words from An Inspector Calls.</p>' +
    '<div class="st-build"><div class="st-main"><section class="card st-sec">' +
      '<div class="mt-bar">' +
        '<div class="field"><label for="mt-find">Search</label><input type="text" id="mt-find" placeholder="A word, or part of a meaning"></div></div>' +
      '<div class="bg-chips" id="mt-levels">' + LEVELS.map(([n, name]) => '<label class="bg-chip"><input type="checkbox" value="' + n + '"' + (lv.includes(n) ? ' checked' : '') + '><span>' + name + '</span></label>').join('') + '</div>' +
      '<div class="mt-list" id="mt-list"><p class="note">Loading the words…</p></div></section></div>' +
    '<aside class="st-side"><div class="card st-sec st-stick">' +
      '<div class="spread"><h2>Your words</h2><span class="st-room" id="mt-n"></span></div>' +
      '<div class="row"><button class="btn" type="button" id="mt-use">Use these words</button><a class="btn alt" href="' + back + '">Cancel</a></div>' +
      '<p class="err" id="mt-err" role="alert" hidden></p>' +
      '<div class="row"><button class="btn small alt" type="button" id="mt-fill">🎲 Fill up to ' + MT_BEST + '</button><button class="btn small alt" type="button" id="mt-clear">Clear</button>' +
        '<button class="mt-link" type="button" id="mt-random">Use random words instead</button></div>' +
      '<ol class="mt-picked" id="mt-picked"></ol>' +
    '</div></aside></div>';
  const err = m => { const e = $('#mt-err'); e.textContent = m || ''; e.hidden = !m; };
  const has = p => picked.some(x => x.id === p.id);
  const rows = () => {   // the words on offer, as the filters say
    const f = find.trim().toLowerCase();
    return choices(lv).filter(x => !f || x.w.toLowerCase().includes(f) || x.def.toLowerCase().includes(f));
  };
  const drawPicked = () => {
    $('#mt-n').textContent = picked.length + ' of ' + MT_MAX + (picked.length === MT_BEST ? ' · just right' : '');
    $('#mt-picked').innerHTML = picked.length ? picked.map((p, k) => '<li><span class="st-mk">' + (k + 1) + '</span><span><b>' + esc(p.w) + '</b><span class="note">' + esc(p.def) + '</span></span>' +
      '<button type="button" class="st-x" data-k="' + k + '" aria-label="Take ' + esc(p.w) + ' out">×</button></li>').join('') : '<li class="mt-none">Tick words in the list.</li>';
    $$('#mt-picked [data-k]').forEach(b => b.onclick = () => { picked.splice(+b.dataset.k, 1); draw(); });
  };
  const drawList = () => {
    const box = $('#mt-list');
    const list = rows(), full = picked.length >= MT_MAX;
    box.innerHTML = !list.length ? '<p class="note">No words match.</p>' : '<p class="note">' + plural(list.length, 'word') + '</p>' + list.map((x, k) => { const on = has(x);
      return '<label class="mt-w' + (on ? ' on' : '') + '"><input type="checkbox" data-k="' + k + '"' + (on ? ' checked' : '') + (full && !on ? ' disabled' : '') + '>' +
        '<span><b>' + esc(x.w) + '</b>' + (x.lv != null ? ' <small>' + esc(LEVEL_NAME[x.lv] || '') + '</small>' : '') + '<span class="note">' + esc(x.def) + '</span></span></label>'; }).join('');
    box.querySelectorAll('input[data-k]').forEach(i => i.onchange = () => { const x = list[+i.dataset.k];
      if (i.checked && !has(x)) picked.push(x); else if (!i.checked) picked = picked.filter(p => p.id !== x.id);
      err(''); drawPicked(); sync(); });
    box._list = list;
  };
  // Ticks and greyed boxes brought up to date without drawing the list again (so it stays where it was scrolled to)
  const sync = () => { const box = $('#mt-list'), list = box._list || [], full = picked.length >= MT_MAX;
    box.querySelectorAll('input[data-k]').forEach(i => { const on = has(list[+i.dataset.k]); i.checked = on; i.disabled = full && !on; i.closest('.mt-w').classList.toggle('on', on); }); };
  const draw = () => { drawPicked(); sync(); };
  $('#mt-find').oninput = () => { find = $('#mt-find').value; drawList(); };
  $$('#mt-levels input').forEach(i => i.onchange = () => { lv = $$('#mt-levels input:checked').map(x => +x.value); drawList(); });
  $('#mt-clear').onclick = () => { picked = []; err(''); draw(); };
  // Fill up with random words from the list as it is filtered (never two with the same meaning)
  $('#mt-fill').onclick = () => { for (const x of shuffle(rows())) { if (picked.length >= MT_BEST) break;
      if (!has(x) && !picked.some(p => p.def === x.def || p.w.toLowerCase() === x.w.toLowerCase())) picked.push(x); }
    err(''); draw(); };
  const saveTo = pick => {
    if (pick) cfg.pick = pick;
    cfg.words = pick ? 'pick' : 'random';
    saveCfg(); location.hash = back;
  };
  $('#mt-use').onclick = () => { if (picked.length < MT_MIN) return err('Choose at least ' + MT_MIN + ' words.'); saveTo(picked); };
  $('#mt-random').onclick = () => saveTo(null);
  drawPicked(); drawList();
}

function deal(c, excluded = new Set()){
  if (isGap) return gap.deal(choices(c.levels), c.src, excluded);
  if (isWall) return wall.deal(choices(c.levels), excluded);
  if (isSearch) return search.deal(choices(c.levels), c, excluded);
  const pairs = [];
  if (c.words === 'pick') pairs.push(...c.pick);
  else {
    for (const word of shuffle(choices(c.levels))) {
      if (excluded.has(word.w) || pairs.some(p => p.def === word.def)) continue;
      pairs.push(word);
      if (pairs.length === MT_BEST) break;
    }
    if (pairs.length < MT_BEST) return null;
  }
  return {pairs: pairs.map(({w,def}) => ({w,def})), order: shuffle([...pairs.keys()])};
}
const ICON = {
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/></svg>',
  again: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 3.5v5.1h5.1"/></svg>'
};
function matchHTML(it, sub){
  const on = n => sub.includes(n);
  return '<div class="st-match">' +
    '<ol class="st-ml">' + it.pairs.map((p, n) => '<li data-sub="' + n + '" class="' + (on(n) ? 'on' : '') + '" style="--pc:' + PAIR[n] + '"><span class="st-mk">' + (n + 1) + '</span><span class="st-mw st-ck">' + esc(p.w) + '</span>' +
      '<span class="st-mto">' + 'ABCDEFGH'[it.order.indexOf(n)] + '</span></li>').join('') + '</ol>' +
    '<svg class="st-lines" aria-hidden="true"></svg>' +
    '<ol class="st-mr">' + it.order.map((n, r) => '<li data-sub="' + n + '" class="' + (on(n) ? 'on' : '') + '" style="--pc:' + PAIR[n] + '"><span class="st-mk">' + 'ABCDEFGH'[r] + '</span><span class="st-md">' + esc(it.pairs[n].def) + '</span></li>').join('') + '</ol></div>';
}
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
function clockDraw(){
  if (!S || !S.secs) return;
  const c = S.el.querySelector('.st-clock'), t = c.querySelector('.st-time'), go = c.querySelector('.st-go');
  const up = S.left <= 0;
  t.textContent = up ? "Time's up!" : mmss(S.left);
  c.classList.toggle('low', !up && S.left <= 10 && S.run); c.classList.toggle('up', up); c.classList.toggle('run', S.run);
  const say = S.run ? 'Pause the timer' : S.left === S.secs ? 'Start the timer' : 'Carry on';   // a play or pause button, no words (teacher)
  go.innerHTML = up ? '' : S.run ? ICON.pause : ICON.play; go.title = say + ' (Space)'; go.setAttribute('aria-label', say);
  go.hidden = up;
}
function clockToggle(){
  if (!S || !S.secs) return;
  if (S.left <= 0) return clockReset();
  S.run = !S.run; clearInterval(S.tick);
  if (S.run) S.tick = setInterval(() => { if (!S) return; S.left--; if (S.left <= 0) { S.left = 0; S.run = false; clearInterval(S.tick); chime('up'); } else if (S.left <= 5) chime('tick'); clockDraw(); }, 1000);
  clockDraw();
}
function clockReset(){ if (!S) return; clearInterval(S.tick); S.run = false; S.left = S.secs; clockDraw(); }
// One more minute (10 Nov 2026): added to the time left, running or not (after Time's up: one minute, ready to start)
function clockMore(){ if (!S || !S.secs) return; S.left = Math.max(0, S.left) + 60; clockDraw(); }
let AC;
function chime(kind){
  if (!S) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { return; }
  const now = AC.currentTime;
  const tone = (f, t0, d, type, vol) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, now + t0);
    g.gain.setValueAtTime(0, now + t0); g.gain.linearRampToValueAtTime(vol || .18, now + t0 + .015); g.gain.exponentialRampToValueAtTime(.0001, now + t0 + d);
    o.connect(g); g.connect(AC.destination); o.start(now + t0); o.stop(now + t0 + d + .05); };
  if (kind === 'right') { tone(660, 0, .14, 'triangle', .2); tone(990, .12, .3, 'triangle', .2); }
  else if (kind === 'wrong') { tone(220, 0, .18, 'square', .07); tone(165, .16, .32, 'square', .07); }
  else if (kind === 'tick') tone(1200, 0, .05, 'square', .05);
  else if (kind === 'up') { [784, 659, 523].forEach((f, k) => tone(f, k * .22, .45, 'triangle', .18)); }
}
function sizeUp(){ const u = Math.max(.55, Math.min(2.4, Math.min(innerWidth / 1280, innerHeight / 760))); S.u = u; S.el.style.setProperty('--u', u + 'px'); }
function tools(){
  if (!S) return;
  const f = S.el.querySelector('[data-t=full]'), fs = !!document.fullscreenElement;
  f.innerHTML = (fs ? ICON.unfull : ICON.full) + '<span>' + (fs ? 'Exit full screen' : 'Full screen') + '</span>';
}
function fitPanel(p){
  if (!S) return;
  const body = p.querySelector('.st-body'), inn = body && body.firstElementChild; if (!inn) return;
  if (isSearch) return search.fit(body);
  const H = body.clientHeight, W = body.clientWidth; if (H < 10 || W < 10) return;
  // (9 Nov 2026: a calmer board) the text stops short of filling the square, so there is space round it
  const checks = [...inn.querySelectorAll('.st-ck')];
  const fits = s => { body.style.fontSize = s + 'px';
    if (inn.offsetHeight > H + 1) return false;
    if (inn.scrollWidth > inn.clientWidth + 1) return false;
    return checks.every(c => c.scrollWidth <= c.clientWidth + 1 && c.offsetHeight <= c.parentElement.clientHeight + 1); };
  let lo = !isWall && matchMedia('(max-width: 620px)').matches ? 18 : 8;
  let hi = Math.max(lo, Math.min(H * .3, 38 * S.u)), best = lo;
  if (fits(hi)) best = hi;
  else for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (fits(m)) { best = m; lo = m; } else hi = m; }
  body.style.fontSize = best + 'px';
  if (isMatch) drawLines(p);
}
function fitAll(){ if (!S) return; S.board.querySelectorAll('.st-panel').forEach(fitPanel); }
// Match-up: a line from each word shown to its meaning
function drawLines(p){
  const svg = p.querySelector('.st-lines'), box = p.querySelector('.st-match'); if (!svg || !box) return;
  const b = box.getBoundingClientRect(), sub = board.shown;
  svg.setAttribute('viewBox', '0 0 ' + b.width + ' ' + b.height);
  const w = Math.max(2, parseFloat(getComputedStyle(box).fontSize) * .12);
  svg.innerHTML = sub.map(n => { const l = box.querySelector('.st-ml [data-sub="' + n + '"]'), r = box.querySelector('.st-mr [data-sub="' + n + '"]'); if (!l || !r) return '';
    const L = l.getBoundingClientRect(), R = r.getBoundingClientRect(), x1 = L.right - b.left, y1 = L.top + L.height / 2 - b.top, x2 = R.left - b.left, y2 = R.top + R.height / 2 - b.top;
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + PAIR[n] + '" stroke-width="' + w + '" stroke-linecap="round"/>'; }).join('');

}

function drawPanel(){
  const round = board.rounds[board.pos], p = S.board.firstElementChild;
  p.classList.toggle('shown', (isWall ? round.solved : board.shown).length === roundWords(round).length);
  p.innerHTML = '<div class="st-ph"><span class="st-k">' +
    (isGap ? (round.extra ? 'Fill the gaps from the word bank. Some words are spare.' : 'Fill the gaps. Use each word in the bank once.') : isWall ? 'Find four groups of four. Select four tiles to check a connection.' : isSearch ? search.instruction(round) : 'Match each word to its meaning. Write <b>1 C</b>, <b>2 A</b>…') + '</span>' +
    (board.cfg.words === 'pick' || (isGap && round.own) ? '' : '<span class="st-nav"><button type="button" data-nav="-1" aria-label="Previous set"' +
      (board.pos ? '' : ' disabled') + '>‹</button><button type="button" data-nav="1" aria-label="' + (isGap ? 'Next paragraph' : isWall ? 'New wall' : 'Different words') + '">›</button></span>') +
    '</div><div class="st-body"><div class="st-in">' + (isGap ? gap.html(round, board.shown) : isWall ? S.wall.html(round) : isSearch ? search.html(round, board.shown) : matchHTML(round, board.shown)) + '</div></div>';
  fitPanel(p);
}
const roundWords = round => isGap ? round.gaps : isWall ? round.groups : isSearch ? round.words : round.pairs;
function reveal(n){
  if (isWall) { if (n == null) S.wall.toggleAll(); return; }
  const count = roundWords(board.rounds[board.pos]).length;
  if (n == null) board.shown = board.shown.length === count ? [] : [...Array(count).keys()];
  else if (n >= 0 && n < count) board.shown = board.shown.includes(n) ? board.shown.filter(k => k !== n) : [...board.shown,n];
  else return;
  save(); drawPanel();
}
function navigate(step){
  const to = board.pos + step;
  if (to < 0) return;
  if (to === board.rounds.length) {
    const keys = r => isGap ? [r.id] : roundWords(r).map(p => isWall ? p.id : p.w);
    const next = deal(board.cfg, new Set(board.rounds.flatMap(keys))) || deal(board.cfg, new Set(keys(board.rounds[board.pos])));
    if (!next) return;
    board.rounds.push(next);
  }
  S.resetSelection?.();
  board.pos = to; board.shown = [];
  save(); drawPanel();
}
function onKey(e){
  if (S.el.querySelector('dialog[open]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input, textarea, select')) return;
  if (e.key === ' ' && e.target.closest('button')) return;
  if (e.key === ' ') clockToggle();
  else if (e.key === '+' || e.key === '=') clockMore();
  else if (mixed && S.multi.key(e.key)) { /* handled by the selected squares */ }
  else if (mixed) return;
  else if (e.key.toLowerCase() === 'a') reveal();
  else if (!isWall && /^[1-9]$/.test(e.key)) reveal(+e.key - 1);
  else return;
  e.preventDefault();
}
function play(){
  const secs = board.cfg.secs, title = board.cfg.title || gameName;
  S = {secs, left: secs, run: false, u: 1};
  document.documentElement.classList.add('bg-on');
  document.title = title + ' | AQA Staff Room';
  const el = S.el = document.createElement('div');
  el.className = 'bg-play st-play';
  el.tabIndex = -1;
  el.innerHTML =
    '<div class="bg-top"><h1 class="bg-title">' + esc(title) + '</h1>' +
      (S.secs ? '<div class="st-clock"><button type="button" class="st-time" title="Start or pause the timer (Space)"></button>' +
        '<div class="st-ctl"><button type="button" class="st-go"></button><button type="button" class="st-reset" title="Start the timer again" aria-label="Start the timer again">' + ICON.again + '</button></div>' +
        '<button type="button" class="st-more" title="One more minute (+)" aria-label="One more minute">+1 min</button></div>' : '') +
      '<div class="bg-tools">' +
        '<button class="bg-tool" type="button" data-t="full"></button>' +
        '<button class="bg-tool" type="button" data-t="exit" title="Back to ' + gameName + '. This board is saved.">Exit</button></div></div>' +
    (mixed ? '<div class="st-board"></div>' : '<div class="st-board"><section class="st-panel full ' + (isGap ? 'k-gapfill' : isWall ? 'k-wall' : isSearch ? 'k-wordsearch' : 'k-match') + '"></section></div>');
  document.body.appendChild(el);
  S.board = el.querySelector('.st-board');
  if (isWall) {
    S.wall = wall.player(S.board, () => board.rounds[board.pos], save, drawPanel, chime);
    S.resetSelection = S.wall.clear;
  }
  el.focus({preventScroll:true});
  if (mixed) S.multi = mixed.player(S.board, board, bank, save, fitPanel);
  else drawPanel();
  el.querySelector('[data-t=full]').onclick = e => { e.currentTarget.blur(); const doc = document;
    if (doc.fullscreenElement) doc.exitFullscreen().catch(() => {}); else if (doc.documentElement.requestFullscreen) doc.documentElement.requestFullscreen().catch(() => {}); };
  el.querySelector('[data-t=exit]').onclick = () => { location.hash = '#/setup'; };
  if (S.secs) { el.querySelector('.st-time').onclick = e => { e.currentTarget.blur(); clockToggle(); };
    el.querySelector('.st-go').onclick = e => { e.currentTarget.blur(); clockToggle(); };
    el.querySelector('.st-reset').onclick = e => { e.currentTarget.blur(); clockReset(); };
    el.querySelector('.st-more').onclick = e => { e.currentTarget.blur(); clockMore(); }; }

  if (isSearch) S.resetSelection = search.bindGrid(S.board, () => board.rounds[board.pos], () => board.shown, reveal, chime);
  if (!mixed) S.board.onclick = e => {
    const arrow = e.target.closest('[data-nav]'), pair = e.target.closest('[data-sub]');
    if (arrow) navigate(+arrow.dataset.nav);
    else if (isWall) S.wall.click(e.target);
    else if (pair) reveal(+pair.dataset.sub);
  };
  S.onResize = () => { sizeUp(); fitAll(); };
  addEventListener('resize', S.onResize);
  addEventListener('keydown', onKey);
  document.addEventListener('fullscreenchange', tools);
  sizeUp(); tools(); clockDraw(); fitAll();
  document.fonts.ready.then(() => { if (S?.el === el) fitAll(); });
}
function stop(){
  if (!S) return;
  S.resetSelection?.();
  clearInterval(S.tick);
  removeEventListener('resize', S.onResize);
  removeEventListener('keydown', onKey);
  document.removeEventListener('fullscreenchange', tools);
  S.el.remove(); S = null;
  document.documentElement.classList.remove('bg-on');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
function route(){
  stop();
  if (location.hash === '#/play' && board) play();
  else if (isGap && /^#\/paragraphs(?:\/|$)/.test(location.hash)) {
    gap.editor({view, rows:bank, levels:LEVELS, setTitle, select(id){
      cfg.src = id; saveCfg(); location.hash = '#/setup';
    }})(location.hash);
  }
  else if (isMatch && location.hash === '#/words') chooseWords();
  else setup();
}
async function init(){
  try {
    const response = await fetch(document.querySelector('script[data-game-bank]').dataset.bankSrc);
    if (!response.ok) throw new Error();
    const rows = await response.json();
    bank = mixed || isGap ? rows : isWall ? rows.map(r => ({...r, lv:r.level})) : rows.filter(r => isSearch || r.definition.length <= 140).map(r => ({id:r.word, w:r.word, def:r.definition, lv:r.level}));
  } catch {
    view.innerHTML = '<p role="alert">Couldn’t load the game material. <button class="btn small" type="button">Try again</button></p>';
    $('button').onclick = e => { e.currentTarget.disabled = true; init(); }; return;
  }
  addEventListener('hashchange', route);
  route();
}
init();
