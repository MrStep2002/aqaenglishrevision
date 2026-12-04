// Squaring Up, Team Crossword and Don’t Say It!, ported from Academic English's teacher/board.js.
// The board maker, saved boards, projector, question cards, effects and shortcuts use the original game.
import { loadBank, deal, recall } from './staff-questions.mjs';

import { XW } from './staff-puzzles.mjs';

const crosswordBank = document.getElementById('team-crossword-bank');
const hintsBank = document.getElementById('hints-bank');
const timedWordBank = hintsBank || document.getElementById('dont-say-it-bank');
const boardName = hintsBank ? 'Hints' : timedWordBank ? 'Don’t Say It!' : crosswordBank ? 'Team Crossword' : 'Squaring Up';
const storage = hintsBank ? 'aqa:hints' : timedWordBank ? 'aqa:dont-say-it' : crosswordBank ? 'aqa:crossword' : 'aqa:squares';
const TEXT = 'an-inspector-calls';
const topicName = () => 'An Inspector Calls';
const BANKS = [
  {key:'plot', name:'Plot', blurb:'Recall the events of the play.'},
  {key:'context', name:'Context', blurb:'Explore the world of the play and its first audiences.'},
  {key:'quote', name:'Quotation gaps', blurb:'Choose the missing word from the quotation.'},
  {key:'vocabulary', name:'Vocabulary', blurb:'Match the definition to the word.'}
];
const LEVELS = [[1,'Foundation'],[2,'Intermediate'],[3,'Advanced']];
const K_SETS = storage + ':sets', K_GAMES = storage + ':games', K_SOUND = 'aqa:squares:sound';
const POINTS_BY_LEVEL = {1:10, 2:20, 3:30};
const LEVEL_NAME = Object.fromEntries(LEVELS);
// Team colours: white text reads on all of them
const COLOURS = ['#c8344a', '#1f63c4', '#13804f', '#7343c9', '#b35300', '#b4286a', '#0b7a7a', '#4f5578'];
// q: the team has to answer a question right to win the surprise (6 Nov 2026, teacher: "they still need to answer a question to qualify")
const SURPRISES = {
  bonus:  {icon:'🎁', name:'Bonus!',  q:true, blurb:'Answer a question right to win extra points.'},
  double: {icon:'⚡', name:'Double!', q:true, blurb:'A question worth double points.'},
  steal:  {icon:'🦝', name:'Steal!',  q:true, blurb:'Answer a question right, then take points from another team.'},
  give:   {icon:'💝', name:'Gift!',   q:true, blurb:'Answer a question right, then give points to another team.'},
  swap:   {icon:'🔄', name:'Swap!',   q:true, blurb:'Answer a question right, then swap scores with another team (or keep yours).'},
  oops:   {icon:'💥', name:'Oops!',   blurb:'The team loses points. No question.'}
};
const needsQ = k => !!(SURPRISES[k] && SURPRISES[k].q);
const MIXED = [5, 10, 15, 20, 25];
const DEFAULTS = {title:'', topics:[TEXT], banks:BANKS.map(b => b.key), levels:[1,2,3], squares:20, secs:30, points:'same', options:'show',
  wrong:'nothing', surprise:'few', kinds:Object.keys(SURPRISES), teams:null};

// ---------- small helpers ----------
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rich = s => esc(s || '').replace(/&lt;(\/?)(b|i)&gt;/g, '<$1$2>');   // explanations may use <b> and <i>, like the games
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const uid = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const volatile = new Map();
const getJ = (k, d) => { if (volatile.has(k)) return volatile.get(k); try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const setJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); volatile.delete(k); } catch (e) { volatile.set(k, v); } };
const sets = () => getJ(K_SETS, []);
const setOf = id => sets().find(s => s.id === id) || null;
const saveSet = s => { const all = sets(), i = all.findIndex(x => x.id === s.id); s.updated = Date.now(); if (i < 0) all.unshift(s); else all[i] = s; setJ(K_SETS, all); };
const gameOf = id => (getJ(K_GAMES, {}) || {})[id] || null;
const saveGame = g => { const all = getJ(K_GAMES, {}) || {}; if (g) all[g.set] = g; setJ(K_GAMES, all); };
const dropGame = id => { const all = getJ(K_GAMES, {}) || {}; delete all[id]; setJ(K_GAMES, all); };
const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

// Team names: a cute adjective or a verb + a noun, all different within a game
const NAME_A = ['Sleepy', 'Fluffy', 'Tiny', 'Jolly', 'Sparkly', 'Cosmic', 'Fuzzy', 'Cheeky', 'Speedy', 'Mighty', 'Giggly', 'Wobbly', 'Snuggly', 'Sneaky',
  'Brave', 'Happy', 'Clever', 'Bouncy', 'Sunny', 'Dizzy', 'Shiny', 'Squishy', 'Zippy', 'Cuddly', 'Funky', 'Grumpy', 'Lucky', 'Super'];
const NAME_V = ['Dancing', 'Bouncing', 'Giggling', 'Juggling', 'Zooming', 'Snoozing', 'Singing', 'Twirling', 'Wiggling', 'Waddling', 'Hopping', 'Napping',
  'Skating', 'Surfing', 'Racing', 'Munching', 'Tumbling', 'Flying', 'Rolling', 'Sparkling'];
const NAME_N = ['Pandas', 'Otters', 'Penguins', 'Koalas', 'Llamas', 'Puffins', 'Hedgehogs', 'Narwhals', 'Dumplings', 'Pancakes', 'Muffins', 'Noodles',
  'Cupcakes', 'Dragons', 'Unicorns', 'Robots', 'Kittens', 'Sloths', 'Ducklings', 'Bunnies', 'Hamsters', 'Turtles', 'Dolphins', 'Foxes', 'Owls',
  'Bananas', 'Teapots', 'Marshmallows', 'Pickles', 'Donuts', 'Meerkats', 'Pineapples', 'Wombats', 'Snowmen', 'Jellyfish', 'Raccoons'];
function funName(others){
  const taken = (others || []).join(' ').toLowerCase().split(/\s+/);
  for (let i = 0; i < 60; i++) {
    const n = (Math.random() < .55 ? pick(NAME_A) : pick(NAME_V)) + ' ' + pick(NAME_N);
    if (!n.toLowerCase().split(' ').some(w => taken.includes(w))) return n;
  }
  return pick(NAME_A) + ' ' + pick(NAME_N);
}
function funNames(n){ const out = []; for (let i = 0; i < n; i++) out.push(funName(out)); return out; }

let pendingBank;
async function dataFor() {
  const embedded = timedWordBank || crosswordBank;
  if (embedded) {
    pendingBank ??= fetch(embedded.dataset.bankSrc).then(r => {
      if (!r.ok) throw new Error('The ' + boardName + ' bank could not be loaded.');
      return r.json();
    }).catch(error => { pendingBank = null; throw error; });
    return pendingBank;
  }
  pendingBank ??= loadBank().catch(error => { pendingBank = null; throw error; });
  const items = await pendingBank;
  return { [TEXT]: { key: TEXT, items } };
}

function eligible(data, type, levels) {
  return data.items[type].filter(row => !row.level ||
    (type === 'quote' ? levels.some(level => level >= row.level) : levels.includes(row.level)));
}
function asBoardQuestion(q) {
  return { t: TEXT, b: q.type, id: q.prompt, lv: q.level ?? null, k: q.type,
    s: q.prompt, why: q.explanation || '', opts: q.choices, a: q.choices.indexOf(q.answer) };
}
function makeQ(data, type, row, levels) {
  return asBoardQuestion(deal(row, type, eligible(data, type, levels), true));
}
// Draw n questions, taking turns between every topic × question type the teacher chose, never the same word twice
function draw(cfg, data, n, used){
  used = used || new Set();
  const buckets = [];
  cfg.topics.forEach(tk => { const D = data[tk]; if (!D) return;
    cfg.banks.forEach(bk => { const items = shuffle(eligible(D, bk, cfg.levels)); if (items.length) buckets.push({D, bk, items}); }); });
  const out = []; let live = shuffle(buckets);
  while (out.length < n && live.length) {
    live.forEach(bu => { if (out.length >= n) return;
      while (bu.items.length) { const it = bu.items.pop(), key = bu.D.key + '|' + bu.bk + '|' + it.prompt;
        if (used.has(key)) continue;
        const q = makeQ(bu.D, bu.bk, it, cfg.levels); if (!q) continue;
        used.add(key); out.push(q); break; } });
    live = live.filter(bu => bu.items.length);
  }
  return shuffle(out);
}
function countFor(cfg, data, bank, level){
  let n = 0;
  cfg.topics.forEach(tk => { const D = data[tk]; if (!D) return;
    (bank ? [bank] : cfg.banks).forEach(bk => { n += eligible(D, bk, level ? [level] : cfg.levels).filter(it => !level || it.level === level).length; }); });
  return n;
}

// ---------- a new game from a board ----------
function newGame(set, data){
  if (timedWordBank) return newTabooGame(set, data);
  if (crosswordBank) return newXwGame(set, data);
  const cfg = JSON.parse(JSON.stringify(set));
  const n = Math.max(4, Math.min(40, +cfg.squares || 20));
  const kinds = cfg.surprise === 'none' ? [] : (cfg.kinds || []).filter(k => SURPRISES[k]);
  const nSur = kinds.length ? Math.max(1, Math.round(n * (cfg.surprise === 'lots' ? .25 : .12))) : 0;
  let sur = []; while (sur.length < nSur) sur = sur.concat(shuffle(kinds)); sur = sur.slice(0, nSur);
  const nSurQ = sur.filter(needsQ).length, needQ = n - nSur + nSurQ;
  const used = new Set(), qs = draw(cfg, data, needQ, used);
  // Not enough questions: the board gets smaller (a surprise square with no question left is dropped)
  const qTiles = Math.max(0, Math.min(qs.length - nSurQ, n - sur.length));
  const pts = q => cfg.points === 'mixed' ? pick(MIXED) : cfg.points === 'level' ? (POINTS_BY_LEVEL[q.lv] || 20) : 10;
  let tiles = [];
  for (let i = 0; i < qTiles; i++) { const q = qs.shift(); tiles.push({k: 'q', q, p: pts(q)}); }
  sur.forEach(k => { if (needsQ(k)) { const q = qs.shift(); if (q) tiles.push({k, q, p: pts(q)}); } else tiles.push({k}); });
  tiles = shuffle(tiles).map((t, i) => Object.assign(t, {n: i + 1, done: false, r: null}));
  const names = (cfg.teams && cfg.teams.length >= 2) ? cfg.teams : funNames(4);
  return {v: 1, set: set.id, title: cfg.title || 'Board game', cfg, started: Date.now(), turn: 0, wanted: n,
    teams: names.map((nm, i) => ({name: nm, c: COLOURS[i % COLOURS.length], s: 0})), tiles, used: [...used]};
}

// ---------- describing a board in the list ----------
function levelsText(lv){
  lv = (lv || []).slice().sort((a, b) => a - b); if (!lv.length) return 'No levels';
  if (lv.length === LEVELS.length) return 'All levels';
  const run = lv.every((x, i) => !i || x === lv[i - 1] + 1);
  return run && lv.length > 2 ? LEVEL_NAME[lv[0]] + ' to ' + LEVEL_NAME[lv[lv.length - 1]] : lv.map(x => LEVEL_NAME[x]).join(', ');
}
const bankName = k => (BANKS.find(b => b.key === k) || {name: k}).name;

const view = document.getElementById('view');
function setTitle(t) {
  document.getElementById('title').textContent = t;
  document.title = t + ' | AQA Staff Room';
}
const playPath = id => '#/board/play/' + id;
function leaveFullscreen() {
  if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
}
function launch(id) {
  const hash = playPath(id);
  location.hash = hash;
  // Browsers require a user gesture for native fullscreen. Request it before loading the bank.
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    document.documentElement.requestFullscreen().then(() => {
      if (location.hash !== hash) leaveFullscreen();
    }).catch(() => {}); // The projector layout also fills a normal browser window.
  }
}
function route() {
  stop();
  const hash = location.hash;
  const game = /^#\/board\/play\/([\w-]+)$/.exec(hash);
  if (game) return play(game[1]);
  leaveFullscreen();
  if (hash === '#/board' || (!hash && sets().length)) return list();
  if (hash === '#/board/new' || !hash || hash === '#main') return form(null);
  const edit = /^#\/board\/([\w-]+)$/.exec(hash);
  return edit ? form(edit[1]) : list();
}
function list(){
  setTitle(timedWordBank ? 'Saved ' + boardName + ' games' : crosswordBank ? 'Saved crosswords' : 'Saved board games');
  const all = sets();
  view.innerHTML =
    '<p style="margin:0 0 14px"><a class="backlink" href="/teachers-corner">← Staff Room</a></p>' +
    '<div class="spread" style="margin-bottom:14px"><p class="note">Games for the whole class on one screen: open a board, then put it on the projector.</p>' +
    '<a class="btn" href="#/board/new">+ New board game</a></div>' +
    (all.length ? '<div class="bg-list">' + all.map(s => { const g = gameOf(s.id), left = g ? remaining(g) : 0;
      return '<div class="card bg-item" data-id="' + esc(s.id) + '">' +
        '<span class="bg-kind">' + boardName + '</span><h3>' + esc(s.title || 'Board game') + '</h3>' +
        (g && timedWordBank ? '<span class="bg-going">' + (g.stage === 'over' ? 'Final scores' : 'Round ' + (g.round + 1) + ' of ' + g.times.length) + '</span>' : g ? '<span class="bg-going">Game in progress: ' + left + ' of ' + (crosswordBank ? g.lay.words.length + ' words' : g.tiles.length + ' squares') + ' left</span>' : '') +
        '<p class="note">' + esc(s.topics.map(topicName).join(', ') || 'No topics') + '</p>' +
        '<p class="note">' + (s.banks ? esc(s.banks.map(bankName).join(', ')) + ' · ' : '') + esc(levelsText(s.levels)) + '</p>' +
            '<p class="note">' + (timedWordBank ? s.times.filter(Boolean).join(' / ') + ' seconds per turn' : crosswordBank ? 'Up to ' + s.n + ' words' : s.squares + ' squares') + ' · ' + (s.teams || []).length + ' teams' + (timedWordBank ? '' : ' · ' + (s.secs ? s.secs + ' seconds' : 'no timer')) + '</p>' +
        '<div class="row">' + (g ? '<a class="btn" href="#/board/play/' + esc(s.id) + '">Carry on</a><button class="btn alt" type="button" data-act="fresh">New game</button>'
          : '<a class="btn" href="#/board/play/' + esc(s.id) + '">Play</a>') +
        '<a class="btn small alt" href="#/board/' + esc(s.id) + '">Change</a>' +
        '<button class="btn small alt" type="button" data-act="copy">Copy</button>' +
        '<button class="btn small alt" type="button" data-act="del">Delete</button></div></div>'; }).join('') + '</div>'
      : '<div class="card narrow"><p class="note">No board games yet. Make one: choose the questions, levels and teams.</p>' +
        '<div><a class="btn" href="#/board/new">+ New board game</a></div></div>') +
    '<p class="note" style="margin-top:16px">Your boards are saved in this browser on this computer. A game in progress is saved too, so you can carry on after closing the page.</p>';
  view.querySelectorAll('a[href^="#/board/play/"]').forEach(link => link.onclick = event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    launch(link.closest('[data-id]').dataset.id);
  });
  view.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
    const id = b.closest('[data-id]').dataset.id, s = setOf(id); if (!s) return;
    if (b.dataset.act === 'fresh') { if (confirm('Start a new game? The scores of the game in progress will be lost.')) { dropGame(id); launch(id); } }
    else if (b.dataset.act === 'copy') { const c = Object.assign(JSON.parse(JSON.stringify(s)), {id: uid(), title: (s.title || 'Board game') + ' (copy)', created: Date.now()}); saveSet(c); location.hash = '#/board/' + c.id; }
    else if (b.dataset.act === 'del') { if (confirm('Delete "' + (s.title || 'Board game') + '"?')) { setJ(K_SETS, sets().filter(x => x.id !== id)); dropGame(id); list(); } }
  });
}
function form(id){
  if (crosswordBank || timedWordBank) return wordBoardForm(id);
  const old = id ? setOf(id) : null;
  if (id && !old) { location.hash = '#/board'; return; }
  const cfg = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), old ? JSON.parse(JSON.stringify(old)) : {});
  if (!cfg.teams || cfg.teams.length < 2) cfg.teams = funNames(4);
  const gname = 'Squaring Up';
  setTitle(old ? 'Change: ' + gname : 'New ' + gname + ' game');
  let data = {};
  const opt = (v, label, cur) => '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + label + '</option>';
  view.innerHTML =
    '<p style="margin:0 0 14px"><a class="backlink" href="#/board">← Saved board games</a></p>' +
    '<form class="card bg-form" id="bf" novalidate>' +
    '<div class="field"><label for="b-title">Name</label><input type="text" id="b-title" maxlength="80" placeholder="e.g. Inspector revision quiz" value="' + esc(cfg.title) + '"></div>' +
    '<fieldset><legend>Text</legend><div class="bg-chips" id="b-topics"><label class="bg-chip"><input type="checkbox" checked disabled value="an-inspector-calls"><span>An Inspector Calls</span></label></div></fieldset>' +
    '<fieldset><legend>Questions</legend><div class="bg-types" id="b-banks"></div>' +
    '<p class="note">Plot and context play at every level. Higher quotation levels include the earlier pools.</p></fieldset>' +
    '<fieldset><legend>Levels</legend><div class="bg-chips" id="b-levels"></div></fieldset>' +
    '<p class="bg-total" id="b-total" aria-live="polite">Choose at least one topic.</p>' +
    '<hr><fieldset><legend>The game</legend><div class="bg-settings">' +
      '<div class="field"><label for="b-squares">Squares</label><select id="b-squares">' + [6, 9, 12, 15, 16, 20, 24, 25, 28, 30, 32, 36].map(n => opt(n, n, cfg.squares)).join('') + '</select></div>' +
      '<div class="field"><label for="b-secs">Time to answer</label><select id="b-secs">' + [[0, 'No timer'], [10, '10 seconds'], [15, '15 seconds'], [20, '20 seconds'], [30, '30 seconds'], [45, '45 seconds'], [60, '1 minute'], [90, '90 seconds'], [120, '2 minutes']].map(x => opt(x[0], x[1], cfg.secs)).join('') + '</select></div>' +
      '<div class="field"><label for="b-points">Points</label><select id="b-points">' + opt('same', '10 for every question', cfg.points) + opt('mixed', 'Mixed: 5 to 25, a surprise each time', cfg.points) + opt('level', 'By level: 10 (Foundation) to 30 (Advanced)', cfg.points) + '</select></div>' +
      '<div class="field"><label for="b-options">Answer options</label><select id="b-options">' + opt('show', 'Show them with the question', cfg.options) + opt('hide', 'Hidden until you show them', cfg.options) + '</select>' +
        '<span class="note">Hidden: teams answer without choices first.</span></div>' +
      '<div class="field"><label for="b-wrong">Wrong answers</label><select id="b-wrong">' + opt('nothing', 'Score nothing', cfg.wrong) + opt('lose', 'Lose the points', cfg.wrong) + '</select></div>' +
    '</div></fieldset>' +
    '<hr><fieldset><legend>Surprise squares</legend>' +
      '<div class="bg-settings"><div class="field"><label for="b-surprise">How many</label><select id="b-surprise">' + opt('none', 'None', cfg.surprise) + opt('few', 'A few (about 1 in 8)', cfg.surprise) + opt('lots', 'Lots (about 1 in 4)', cfg.surprise) + '</select></div></div>' +
      '<div class="bg-kinds" id="b-kinds">' + Object.keys(SURPRISES).map(k => '<label><input type="checkbox" value="' + k + '"' + (cfg.kinds.includes(k) ? ' checked' : '') + '><span><b>' + SURPRISES[k].icon + ' ' + SURPRISES[k].name.replace('!', '') + '</b><br><span class="note">' + SURPRISES[k].blurb + '</span></span></label>').join('') + '</div></fieldset>' +
    '<hr><fieldset><legend>Teams</legend>' +
      '<div class="row"><label class="lab" for="b-nteams">How many</label><select id="b-nteams">' + [2, 3, 4, 5, 6, 7, 8].map(n => opt(n, n, cfg.teams.length)).join('') + '</select>' +
      '<button class="btn small alt" type="button" id="b-renames">New names for every team</button></div>' +
      '<div class="bg-teams" id="b-teams"></div></fieldset>' +
    '<p class="err" id="err" role="alert" hidden></p>' +
    '<div class="row bg-saveline"><button class="btn" type="submit" data-go="play">Save and play</button><button class="btn alt" type="submit" data-go="list">Save</button><a class="btn alt" href="#/board">Cancel</a></div>' +
    '</form>';
  const $ = s => view.querySelector(s), $$ = s => [...view.querySelectorAll(s)];
  const checked = sel => $$(sel + ' input:checked').map(i => i.value);
  const read = () => {
    cfg.title = $('#b-title').value.trim();
    cfg.topics = checked('#b-topics');
    if ($$('#b-banks input').length) cfg.banks = $$('#b-banks input').filter(i => i.checked && !i.disabled).map(i => i.value);
    if ($$('#b-levels input').length) cfg.levels = $$('#b-levels input').filter(i => i.checked).map(i => +i.value);
    cfg.secs = +$('#b-secs').value; cfg.options = $('#b-options').value; cfg.wrong = $('#b-wrong').value;
    cfg.squares = +$('#b-squares').value; cfg.points = $('#b-points').value; cfg.surprise = $('#b-surprise').value; cfg.kinds = checked('#b-kinds');
    cfg.teams = $$('#b-teams input').map((i, k) => i.value.trim() || 'Team ' + (k + 1));
  };
  // Question types and levels, with how many questions each has for the topics chosen
  let wantBanks = cfg.banks.slice();
  const drawBanks = () => {
    const ready = cfg.topics.every(t => data[t]);
    $('#b-banks').innerHTML = BANKS.map(b => {
      const n = ready ? cfg.topics.reduce((a, tk) => a + eligible(data[tk], b.key, cfg.levels).length, 0) : null;
      const anyLevel = ready ? cfg.topics.reduce((a, tk) => a + eligible(data[tk], b.key, [1, 2, 3]).length, 0) : null;
      const off = ready && cfg.topics.length && !anyLevel, on = wantBanks.includes(b.key) && !off;
      return '<label class="bg-type' + (on ? ' on' : '') + (off ? ' off' : '') + '"><input type="checkbox" value="' + b.key + '"' + (on ? ' checked' : '') + (off ? ' disabled' : '') + '>' +
        '<span><b>' + esc(b.name) + ' <span class="bg-count">' + (!cfg.topics.length ? '' : n == null ? '…' : off ? '' : n) + '</span></b>' +
        '<span class="note">' + (off ? 'None in ' + (cfg.topics.length > 1 ? 'these topics' : 'this topic') + ' yet.' : esc(b.blurb)) + '</span></span></label>'; }).join('');
    $$('#b-banks input').forEach(i => i.onchange = () => { wantBanks = $$('#b-banks input').filter(x => x.checked).map(x => x.value).concat(wantBanks.filter(k => $$('#b-banks input').some(x => x.value === k && x.disabled))); read(); drawCounts(); });
  };
  const drawLevels = () => {
    const ready = cfg.topics.length && cfg.topics.every(t => data[t]);
    $('#b-levels').innerHTML = LEVELS.map(([n, name]) => {
      const c = ready ? countFor(cfg, data, null, n) : null;
      return '<label class="bg-chip"><input type="checkbox" value="' + n + '"' + (cfg.levels.includes(n) ? ' checked' : '') + '><span>' + name + (c == null ? '' : ' <small>' + c + '</small>') + '</span></label>'; }).join('');
    $$('#b-levels input').forEach(i => i.onchange = () => { read(); drawCounts(); });
  };
  const drawTotal = () => {
    const el = $('#b-total'); el.classList.remove('bad');
    if (!cfg.topics.length) { el.textContent = 'Choose at least one topic.'; return; }
    if (!cfg.topics.every(t => data[t])) { el.textContent = 'Counting the questions…'; return; }
    if (!cfg.banks.length) { el.textContent = 'Choose at least one kind of question.'; el.classList.add('bad'); return; }
    const total = countFor(cfg, data), kinds = cfg.surprise === 'none' ? 0 : cfg.kinds.length;
    const nSur = kinds ? Math.max(1, Math.round(cfg.squares * (cfg.surprise === 'lots' ? .25 : .12))) : 0, need = cfg.squares - nSur;
    const unlevelled = cfg.banks.every(b => b === 'plot' || b === 'context');
    if (!cfg.levels.length && !unlevelled) { el.textContent = 'Choose at least one level.'; el.classList.add('bad'); return; }
    if (!total) { el.textContent = 'No questions match these choices yet.'; el.classList.add('bad'); return; }
    el.textContent = total + ' question' + (total === 1 ? '' : 's') + ' match. A board of ' + cfg.squares + ' squares uses ' + need + (nSur ? ' (and ' + nSur + ' surprise square' + (nSur === 1 ? '' : 's') + ')' : '') + ', different every game.' +
      (total < need ? ' There are not enough for every square, so the board will be smaller.' : '');
    if (total < need) el.classList.add('bad');
  };
  const drawCounts = () => { drawBanks(); drawLevels(); drawTotal(); };
  const drawTeams = () => {
    const n = +$('#b-nteams').value;
    while (cfg.teams.length < n) cfg.teams.push(funName(cfg.teams));
    cfg.teams = cfg.teams.slice(0, n);
    $('#b-teams').innerHTML = cfg.teams.map((nm, i) => '<div class="bg-team"><span class="sw" style="background:' + COLOURS[i] + '"></span>' +
      '<input type="text" maxlength="30" aria-label="Team ' + (i + 1) + ' name" value="' + esc(nm) + '">' +
      '<button class="bg-dice" type="button" data-i="' + i + '" title="A new name" aria-label="A new name for team ' + (i + 1) + '">🎲</button></div>').join('');
    $$('#b-teams input').forEach((inp, i) => inp.oninput = () => { cfg.teams[i] = inp.value; });
    $$('#b-teams .bg-dice').forEach(b => b.onclick = () => { const i = +b.dataset.i; cfg.teams[i] = funName(cfg.teams.filter((_, k) => k !== i)); drawTeams(); });
  };
  const topicBox = $('#b-topics');
  const loadChosen = () => { read(); drawCounts();
    dataFor().then(d => { if (topicBox.isConnected) { Object.assign(data, d); read(); drawCounts(); } })
      .catch(x => { if (topicBox.isConnected) { const e = $('#err'); e.textContent = x.message + ' Check your internet connection and try again.'; e.hidden = false; } }); };
  ['#b-squares', '#b-surprise'].forEach(s => { if ($(s)) $(s).onchange = () => { read(); drawTotal(); kindsState(); }; });
  $$('#b-kinds input').forEach(i => i.onchange = () => { read(); drawTotal(); });
  const kindsState = () => { const off = $('#b-surprise').value === 'none'; $('#b-kinds').setAttribute('aria-disabled', off); $$('#b-kinds input').forEach(i => { i.disabled = off; }); };
  $('#b-nteams').onchange = () => { cfg.teams = $$('#b-teams input').map(i => i.value); drawTeams(); };
  $('#b-renames').onclick = () => { cfg.teams = funNames(cfg.teams.length); drawTeams(); };
  drawTeams(); kindsState(); loadChosen();
  let go = 'play';
  $$('#bf [type=submit]').forEach(b => b.onclick = () => { go = b.dataset.go; });
  $('#bf').onsubmit = e => {
    e.preventDefault(); read();
    const err = $('#err'), say = m => { err.textContent = m; err.hidden = false; err.scrollIntoView({block: 'center', behavior: 'smooth'}); };
    err.hidden = true;
    if (!cfg.topics.length) return say('Choose at least one topic.');
    if (!cfg.topics.every(t => data[t])) return say('Still counting the questions. Try again in a moment.');
    if (!cfg.banks.length) return say('Choose at least one kind of question.');
    if (!cfg.levels.length && cfg.banks.some(b => b === 'quote' || b === 'vocabulary')) return say('Choose at least one level.');
    if (!countFor(cfg, data)) return say('No questions match these choices yet. Choose more kinds of question, levels or topics.');
    const s = Object.assign({}, cfg, {game: 'squares', id: old ? old.id : uid(), created: old ? old.created : Date.now(),
      title: cfg.title || cfg.topics.map(topicName).join(' + ') + ' quiz'});
    saveSet(s);
    const g = gameOf(s.id);
    if (g && go === 'play' && !confirm('This board has a game in progress. Start a new game with the new settings? (Cancel keeps the game in progress.)')) { launch(s.id); return; }
    if (g && go === 'play') dropGame(s.id);
    if (go === 'play') launch(s.id); else location.hash = '#/board';
  };
}

// =====================================================================================================================
// ---------- playing: the board fills the window ----------
let P = null;   // the game on screen: {game, el, stage, grid, card, …}
function stop(keepFullscreen = false){
  if (!P) return;
  clearInterval(P.tick); clearTimeout(P.keyWait);
  removeEventListener('resize', P.onResize); removeEventListener('keydown', P.onKey, true);
  document.removeEventListener('fullscreenchange', P.onFs);
  closePop();
  if (P.el) P.el.remove();
  document.documentElement.classList.remove('bg-on');
  if (!keepFullscreen) leaveFullscreen();
  P = null;
}
function play(id){
  const set = setOf(id);
  if (!set) { location.hash = '#/board'; return; }
  const g = gameOf(id);
  if (g) return mount(g);
  setTitle(set.title || 'Board game');
  view.innerHTML = '<p class="note">Getting the questions ready…</p>';
  dataFor().then(data => {
    if (location.hash !== playPath(id)) return;
    const game = newGame(set, data);
    if (!remaining(game)) { leaveFullscreen(); view.innerHTML = '<p class="err">No questions match this board\'s choices. <a href="#/board/' + esc(id) + '">Change the board</a></p>'; return; }
    saveGame(game); mount(game, data);
  }).catch(x => { if (location.hash !== playPath(id)) return; leaveFullscreen(); view.innerHTML = '<p><a class="backlink" href="#/board">← Saved board games</a></p><p class="err">' + esc(x.message) + ' Check your internet connection and try again.</p>'; });
}

const ICON = {
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  on: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>'
};
function mount(game, data){
  stop(true);
  P = {game, data: data || null, card: null, open: null, busy: false, keyBuf: '', sound: getJ(K_SOUND, true)};
  document.documentElement.classList.add('bg-on');
  document.title = game.title + ' · ' + boardName;
  const el = P.el = document.createElement('div');
  el.className = timedWordBank ? 'bg-play tb-board' : 'bg-play';
  el.innerHTML =
    '<div class="bg-top"><h1 class="bg-title">' + esc(game.title) + '</h1><div class="bg-tools">' +
      '<button class="bg-tool" type="button" data-t="sound"></button>' +
      '<button class="bg-tool" type="button" data-t="full"></button>' +
      '<button class="bg-tool" type="button" data-t="end">End game</button>' +
      '<button class="bg-tool" type="button" data-t="exit" title="Back to your boards. The game is saved.">Exit</button></div></div>' +
    '<div class="bg-scores" role="group" aria-label="Scores. Click a team to change its score."></div>' +
    '<p class="bg-prompt" aria-live="polite"></p>' +
    '<div class="bg-stage"><div class="bg-grid"></div></div>' +
    (hintsBank ? '<p class="bg-keys"><kbd>Space</kbd> start or pause · <kbd>Y</kbd> correct · <kbd>N</kbd> next clue · <kbd>A</kbd> show word · <kbd>W</kbd> wheel · On the wheel, press <kbd>Space</kbd> to spin and <kbd>Y</kbd> or <kbd>N</kbd> to mark.</p>' : timedWordBank ? '<p class="bg-keys"><kbd>Space</kbd> start, pause or next team · <kbd>G</kbd> got it · <kbd>S</kbd> skip · <kbd>X</kbd> said a red word · <kbd>H</kbd> hint</p>' : crosswordBank ? '<p class="bg-keys">Click a clue or a square, or type a clue\'s number and then <kbd>A</kbd> (across) or <kbd>D</kbd> (down). Type into the highlighted squares. <kbd>Enter</kbd> checks your answer. <kbd>Esc</kbd> returns to the clues.</p>' :
    '<p class="bg-keys">Click a square, or type its number. In a question: <kbd>Space</kbd> pause the timer · <kbd>A</kbd>–<kbd>D</kbd> the team\'s answer · <kbd>S</kbd> show the answer · <kbd>Y</kbd> right · <kbd>N</kbd> wrong · <kbd>Esc</kbd> close</p>');
  el.tabIndex = -1;
  el.setAttribute('role', 'main');
  document.body.appendChild(el);
  el.focus({preventScroll: true});
  P.stage = el.querySelector('.bg-stage'); P.grid = el.querySelector('.bg-grid'); P.scores = el.querySelector('.bg-scores'); P.prompt = el.querySelector('.bg-prompt');
  el.querySelector('[data-t=sound]').onclick = () => { P.sound = !P.sound; setJ(K_SOUND, P.sound); tools(); if (P.sound) sfx('right'); };
  el.querySelector('[data-t=full]').onclick = () => { const d = document;
    if (d.fullscreenElement) d.exitFullscreen().catch(() => {}); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {}); };

  el.querySelector('[data-t=end]').onclick = () => { if (hintsBank) hFlashEnd();
    if (timedWordBank) tPause(true);
    if ((!P.card || timedWordBank) && !P.endEl) endScreen(); };
  el.querySelector('[data-t=exit]').onclick = () => { if (P.busy) return; location.hash = '#/board'; };
  P.onResize = () => { sizeUp(); if (timedWordBank) return fitWord(); if (crosswordBank) return xwLayout(); layoutGrid(); if (P.card) fitCard(); };
  P.onKey = onKey; P.onFs = () => tools();
  addEventListener('resize', P.onResize); addEventListener('keydown', P.onKey, true); document.addEventListener('fullscreenchange', P.onFs);
  tools(); sizeUp(); drawScores();
  if (timedWordBank) {
    P.paused = game.stage === 'play';
    if (game.stage === 'over') { tPrompt(); endScreen(); } else drawTaboo();
    return;
  }
  if (crosswordBank) { xwDraw(); if (game.open) xwFocus(); if (!xwLeft(game)) allDone(); return; }
  drawGrid(); drawPrompt();
  if (!P.data) dataFor().then(d => { if (P && P.game === game) P.data = d; }).catch(() => {});   // for New question
  if (game.tiles.every(t => t.done)) allDone();
}
function allDone(){ endScreen(); }
function tools(){
  if (!P) return;
  const s = P.el.querySelector('[data-t=sound]'), f = P.el.querySelector('[data-t=full]'), fs = !!document.fullscreenElement;
  s.setAttribute('aria-label', P.sound ? 'Sound on' : 'Sound off');
  f.setAttribute('aria-label', fs ? 'Exit full screen' : 'Full screen');
  s.innerHTML = (P.sound ? ICON.on : ICON.off) + '<span>' + (P.sound ? 'Sound on' : 'Sound off') + '</span>';
  f.innerHTML = (fs ? ICON.unfull : ICON.full) + '<span>' + (fs ? 'Exit full screen' : 'Full screen') + '</span>';
}
// Everything on the board is sized from the window, so it reads from the back of the room on any projector
function sizeUp(){ const u = Math.max(.55, Math.min(2.4, Math.min(innerWidth / 1280, innerHeight / 760))); P.u = u; P.el.style.setProperty('--u', u + 'px'); }
const save = () => { if (P) saveGame(P.game); };

function drawScores(bump){
  const g = P.game;
  P.scores.innerHTML = g.teams.map((t, i) => '<button type="button" class="bg-team-chip' + (i === g.turn ? ' turn' : '') + '" data-i="' + i + '" style="--tc:' + t.c + '" aria-label="' + esc(t.name) + ': ' + t.s + ' points' + (i === g.turn ? ', their turn' : '') + '. Change the score.">' +
    '<span class="nm">' + esc(t.name) + '</span><span class="sc' + (bump && bump[i] ? ' bump' : '') + '">' + t.s + '</span></button>').join('');
  P.scores.querySelectorAll('.bg-team-chip').forEach(b => b.onclick = () => scorePop(+b.dataset.i, b));
  if (bump) Object.keys(bump).forEach(i => { if (!bump[i]) return; const chip = P.scores.children[i], f = document.createElement('span');
    f.className = 'bg-float'; f.textContent = (bump[i] > 0 ? '+' : '') + bump[i]; chip.appendChild(f); setTimeout(() => f.remove(), 1500); });
}
function drawPrompt(){
  if (timedWordBank) return tPrompt();
  if (crosswordBank) return xwPrompt();
  const g = P.game, t = g.teams[g.turn];
  P.prompt.innerHTML = g.tiles.some(tile => !tile.done) ? '<b style="color:' + t.c + '">' + esc(t.name) + '</b>, choose a square' : 'Every square is open!';
}
function layoutGrid(){
  const n = P.game.tiles.length, w = P.stage.clientWidth, h = P.stage.clientHeight;
  if (!w || !h) return;
  let best = null;
  for (let c = 2; c <= 10; c++) { const r = Math.ceil(n / c), empty = c * r - n;
    const tw = w / c, th = h / r, score = Math.abs(Math.log((tw / th) / 1.45)) + empty * .12 + (empty >= c / 2 + .5 ? .5 : 0);
    if (!best || score < best.score) best = {c, r, score}; }
  P.cols = best.c; P.rows = best.r;
  P.grid.style.gridTemplateColumns = 'repeat(' + (best.c * 2) + ', 1fr)';
  P.grid.style.gridTemplateRows = 'repeat(' + best.r + ', 1fr)';
  const lastRow = n - (best.r - 1) * best.c;   // the last row is centred
  [...P.grid.children].forEach((b, i) => { const row = Math.floor(i / best.c), col = i % best.c;
    b.style.gridRow = String(row + 1);
    b.style.gridColumn = (row === best.r - 1 && lastRow < best.c ? (best.c - lastRow) + 1 + col * 2 : col * 2 + 1) + ' / span 2'; });
  const gap = 12 * P.u, tw = (w - gap * (best.c - 1)) / best.c, th = (h - gap * (best.r - 1)) / best.r;
  P.grid.style.setProperty('--tf', Math.max(18, Math.min(tw * .42, th * .55)) + 'px');
}
const tileName = t => 'Square ' + t.n;
function tileInner(t){
  const g = P.game;
  if (t.empty) return '';
  if (!t.done) return '<span class="face front">' + t.n + '</span><span class="face back">' + (t.k === 'q' ? '?' : '★') + '</span>';
  const r = t.r || {}, team = g.teams[r.team];
  if (r.legacy) return '<span class="face front"><span class="res"><span class="pts">' + (r.ok ? '✓' : '✗') + '</span></span></span>';
  let res;
  if (r.sur) res = '<span class="pts">' + SURPRISES[r.sur].icon + '</span><span class="nm" style="color:var(--ink)">' + esc(r.text || SURPRISES[t.k].name) + '</span>' + (team ? '<span class="nm">' + esc(team.name) + '</span>' : '');
  else if (r.ok && team) res = '<span class="dot" style="--tc:' + team.c + '"></span><span class="pts">' + (r.pts ? '+' + r.pts : '✓') + '</span><span class="nm">' + esc(team.name) + '</span>';
  else res = '<span class="pts" style="color:var(--muted)">✗</span><span class="nm">No points</span>';
  return '<span class="face front"><span class="res">' + res + '</span></span>';
}
function drawGrid(){
  const g = P.game;
  P.grid.innerHTML = g.tiles.map((t, i) => '<button type="button" class="bg-tile' + (t.done ? ' done' : '') + (t.empty ? ' empty' : '') + '" data-i="' + i + '"' +
    ' aria-label="' + esc(tileName(t) + (t.done ? ', open' : '')) + '"' + (t.done ? ' aria-disabled="true"' : '') + '><span class="in">' + tileInner(t) + '</span></button>').join('');
  P.grid.querySelectorAll('.bg-tile').forEach(b => b.onclick = () => openTile(+b.dataset.i));
  layoutGrid();
}
function redrawTile(i){
  const b = P.grid.children[i], t = P.game.tiles[i]; if (!b) return;
  b.className = 'bg-tile' + (t.done ? ' done' : ''); b.querySelector('.in').innerHTML = tileInner(t);
  b.setAttribute('aria-label', tileName(t) + (t.done ? ', open' : ''));
  if (t.done) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
}

// ---------- a square opens: flip, then the card zooms out of the square ----------
function openTile(i){
  if (!P || P.busy || P.card) return;
  const t = P.game.tiles[i]; if (!t || t.done) return;
  closePop(); P.busy = true;
  const b = P.grid.children[i];
  const activeGame = P.game;
  b.classList.add('flip'); sfx(t.k === 'q' ? 'open' : 'surprise');
  setTimeout(() => { if (P?.game !== activeGame) return; P.busy = false;
    P.open = {i, turn: P.game.turn, team: P.game.turn, tried: [], shown: P.game.cfg.options !== 'hide', revealed: false, marked: false, award: true,
      double: t.k === 'double', sur: SURPRISES[t.k] && t.k !== 'double' && t.q ? t.k : null};
    if (t.k === 'q') questionCard(); else surpriseCard(); }, reduced() ? 60 : 420);
}
function zoomIn(card, instant){
  if (instant) { P.stage.appendChild(card); P.card = card; fitCard(); card.focus({preventScroll: true}); return; }
  const b = P.grid.children[P.open.i], s = P.stage.getBoundingClientRect(), r = b.getBoundingClientRect();
  card.classList.add('hush');
  card.style.transform = 'translate(' + (r.left - s.left) + 'px,' + (r.top - s.top) + 'px) scale(' + (r.width / s.width) + ',' + (r.height / s.height) + ')';
  P.stage.appendChild(card); P.card = card;
  card.getBoundingClientRect();
  card.classList.add('zoom'); card.style.transform = '';
  fitCard();
  setTimeout(() => { if (P && P.card === card) { card.classList.remove('hush'); fitCard(); card.focus({preventScroll: true}); } }, reduced() ? 0 : 400);
}
function zoomOut(then){
  const card = P.card, b = P.grid.children[P.open.i], s = P.stage.getBoundingClientRect(), r = b.getBoundingClientRect();
  stopTimer(); P.busy = true;
  card.classList.add('hush');
  card.style.transform = 'translate(' + (r.left - s.left) + 'px,' + (r.top - s.top) + 'px) scale(' + (r.width / s.width) + ',' + (r.height / s.height) + ')';
  card.style.opacity = '.2';
  setTimeout(() => { if (P?.card !== card) return; card.remove(); P.card = null; P.busy = false; const i = P.open.i; P.open = null;
    b.classList.remove('flip'); redrawTile(i); b.focus({preventScroll: true}); then && then(); }, reduced() ? 0 : 430);
}
function nextTurn(){ const g = P.game;
  g.turn = (P.open.turn + 1) % g.teams.length;
}
function finishTile(result, bump){
  const g = P.game, t = g.tiles[P.open.i];
  t.done = true; t.r = result; nextTurn(); save();
  zoomOut(() => { drawScores(bump); drawPrompt(); if (g.tiles.every(x => x.done)) setTimeout(() => { if (P?.game === g && !P.card) allDone(); }, 900); });
}

// ---------- the question card ----------

function qBody(q){
  const instruction = {plot:'Answer the plot question.', context:'Answer the context question.',
    quote:'Which word fills the gap?', vocabulary:'Which word means this?'}[q.k];
  const text = q.k === 'quote' ? esc(q.s).replace(/_{3,}/, '<span class="bg-gap">&nbsp;</span>') : esc(q.s);
  return '<p class="bg-instr">' + instruction + '</p><p class="bg-text">' + text + '</p>';
}
const qMore = q => rich(q.why);
const metaK = (tile, q) => bankName(q.b);
const metaS = (tile, q) => [topicName(), LEVEL_NAME[q.lv]].filter(Boolean).join(' · ');
// "10 points", "⚡ 20 points", "🦝 10 points + Steal"
const ptsOf = (o, t) => o.wager != null ? o.wager : t.p * (o.double ? 2 : 1);
const ptsLabel = (o, t) => o.wager != null ? '🎯 ' + o.wager + ' points' :
  (o.double ? '⚡ ' : o.sur ? SURPRISES[o.sur].icon + ' ' : '') + t.p * (o.double ? 2 : 1) + ' points' + (o.sur ? ' + ' + SURPRISES[o.sur].name.replace('!', '') : '');
// The card's top line: Categories shows the category (and the kind of question, if that isn't the category)
function questionCard(instant){
  const g = P.game, o = P.open, t = g.tiles[o.i], q = t.q, secs = +g.cfg.secs || 0;
  const card = document.createElement('div');
  card.className = 'bg-card'; card.tabIndex = -1; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Question ' + t.n);
  card.innerHTML =
    '<div class="bg-card-top">' + '<span class="bg-num">' + t.n + '</span>' +
      '<div class="bg-meta"><span class="k">' + esc(metaK(t, q)) + '</span><span class="s">' + esc(metaS(t, q)) + '</span></div>' +
      '<button type="button" class="bg-btn small" data-a="swap" title="Put a different question on this square">New question</button>' +
      '<span class="bg-pts' + (o.double || o.wager != null ? ' double' : '') + '">' + ptsLabel(o, t) + '</span>' +
      (secs ? '<button type="button" class="bg-timer" title="Pause or restart the timer (Space)" aria-label="Timer"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="42"/><circle class="arc" cx="50" cy="50" r="42"/></svg><span class="t"></span></button>' : '') +
      '<button type="button" class="bg-x" title="Close (Esc)" aria-label="Close">×</button></div>' +
    '<div class="bg-q">' + qBody(q) + '</div>' +
    '<div class="bg-opts' + (q.opts.length === 2 ? ' two' : '') + '"></div>' +
    '<p class="bg-more"></p>' +
    '<div class="bg-mark"><div class="bg-who"><span class="lab">Answering:</span>' + g.teams.map((tm, i) => '<button type="button" data-team="' + i + '" style="--tc:' + tm.c + '">' + esc(tm.name) + '</button>').join('') + '</div>' +
      '<div class="bg-acts">' +
        '<button type="button" class="bg-btn" data-a="show">Show answer <kbd>S</kbd></button>' +
        '<label class="bg-switch" title="Off: a right answer scores nothing"><input type="checkbox" data-a="award" checked><span class="tr"></span><span>Award points</span></label>' +
        '<button type="button" class="bg-btn right" data-a="right" data-first>✓ Right <kbd>Y</kbd></button>' +
        '<button type="button" class="bg-btn wrong" data-a="wrong">✗ Wrong <kbd>N</kbd></button>' +
      '</div><p class="bg-said" aria-live="polite"></p></div>';
  card.querySelector('.bg-x').onclick = () => closeQuestion();
  card.querySelector('[data-a=show]').onclick = () => reveal(null);
  card.querySelector('[data-a=right]').onclick = () => mark(true);
  card.querySelector('[data-a=wrong]').onclick = () => mark(false);
  card.querySelector('[data-a=swap]').onclick = () => swapQuestion();
  card.querySelector('[data-a=award]').onchange = e => { o.award = e.target.checked; drawWho(); };
  card.querySelectorAll('[data-team]').forEach(b => b.onclick = () => { if (o.tried.includes(+b.dataset.team) && !o.marked) return; o.team = +b.dataset.team; drawWho(); });
  const tb = card.querySelector('.bg-timer'); if (tb) tb.onclick = () => toggleTimer();
  drawOpts(card); zoomIn(card, instant); drawWho(); fitCard();
  startTimer(secs);
}
function drawOpts(card){
  card = card || P.card; const o = P.open, q = P.game.tiles[o.i].q, box = card.querySelector('.bg-opts');
  if (!o.shown) { box.innerHTML = '<button type="button" class="bg-btn solid bg-reveal-opts">Show the options <kbd>O</kbd></button>';
    box.querySelector('button').onclick = () => { o.shown = true; drawOpts(); fitCard(); }; return; }
  const two = q.opts.length === 2;
  box.innerHTML = q.opts.map((x, i) => '<button type="button" class="bg-opt" data-o="' + i + '" title="The team\'s answer">' + (two ? '' : '<span class="l">' + 'ABCD'[i] + '</span>') + '<span class="o">' + esc(x) + '</span></button>').join('');
  box.querySelectorAll('.bg-opt').forEach(b => b.onclick = () => reveal(+b.dataset.o));
  if (o.revealed || o.chosen != null || (o.out && o.out.length)) paintReveal();
}
function drawWho(){
  const o = P.open, card = P.card; if (!card || !card.querySelector('.bg-who')) return;
  const g = P.game, t = g.tiles[o.i], pts = ptsOf(o, t);
  card.querySelectorAll('[data-team]').forEach(b => { const i = +b.dataset.team, off = o.tried.includes(i) || !!o.over; b.setAttribute('aria-pressed', i === o.team && !o.over); b.disabled = off; b.style.opacity = off ? .4 : ''; });
  const r = card.querySelector('[data-a=right]'); r.innerHTML = '✓ Right' + (o.award ? ' +' + pts : '') + ' <kbd>Y</kbd>'; r.disabled = !!o.over;   // over: nobody else can answer
  const w = card.querySelector('[data-a=wrong]'); w.innerHTML = '✗ Wrong' + (o.award && (g.cfg.wrong === 'lose' || o.wager) ? ' −' + pts : '') + ' <kbd>N</kbd>';
  w.disabled = o.tried.length >= g.teams.length || !!o.over;
  const sw = card.querySelector('[data-a=swap]'); if (sw) sw.hidden = o.marked;   // until Right or Wrong is clicked (the teacher's marking buttons) (a disputed answer: put up another question)
}
// The teacher clicks the option the team chose. Right: it goes green and the explanation shows. Wrong: only that option goes
// red (crossed out once it's marked Wrong), so the right answer stays hidden for the next team (7 Nov 2026). Show answer: the
// right one, at any time.
function reveal(chosen){
  const o = P.open; if (!o || !P.card) return;
  if (!o.shown) { o.shown = true; drawOpts(); }
  const q = P.game.tiles[o.i].q;
  if (chosen != null) o.chosen = chosen;
  if (chosen == null || chosen === q.a) o.revealed = true;
  paintReveal(); stopTimer(true); drawWho();
  if (chosen != null && !o.over && !o.tried.includes(o.team)) { const ok = chosen === q.a; P.card.querySelector('[data-a=' + (ok ? 'right' : 'wrong') + ']').classList.add('hint');
    P.card.querySelector('[data-a=' + (ok ? 'wrong' : 'right') + ']').classList.remove('hint'); }
  fitCard();
}
function paintReveal(){
  const o = P.open, q = P.game.tiles[o.i].q, card = P.card, out = o.out || [], shown = !!o.revealed;
  card.querySelectorAll('.bg-opt').forEach((b, i) => { const bad = i !== q.a && (i === o.chosen || out.includes(i));
    b.classList.toggle('ok', shown && i === q.a); b.classList.toggle('no', bad); b.classList.toggle('out', i !== q.a && out.includes(i));
    b.classList.toggle('dim', shown && i !== q.a && !bad); });
  if (!shown) return;   // a wrong answer only: the gap and the explanation wait
  const gap = card.querySelector('.bg-gap'); if (gap) { gap.textContent = q.opts[q.a]; gap.classList.add('filled'); }
  card.querySelector('.bg-more').innerHTML = qMore(q);
}
function mark(ok){
  const o = P.open, g = P.game; if (!o || !P.card || P.busy) return;
  const t = g.tiles[o.i], pts = ptsOf(o, t), team = g.teams[o.team], said = P.card.querySelector('.bg-said');
  if (o.over) return;   // the answer is out and nobody else can answer: close the question
  P.card.querySelectorAll('.hint').forEach(b => b.classList.remove('hint'));
  if (ok) {
    const got = o.award ? pts : 0; team.s += got;
    if (!o.revealed) reveal(null);
    said.className = 'bg-said good'; said.textContent = got ? '✓ ' + team.name + ' +' + got : '✓ ' + team.name + ' (no points)';
    sfx('right'); stopTimer(true);
    P.busy = true;
    setTimeout(() => { if (P?.open !== o) return; P.busy = false; if (o.sur && got) rewardCard(got); else finishTile({ok: true, team: o.team, pts: got}, {[o.team]: got}); }, 1100);
    return;
  }
  if (o.tried.includes(o.team) || o.over) return;
  const lost = o.award && (g.cfg.wrong === 'lose' || o.wager != null) ? Math.min(pts, team.s) : 0;   // a Daily Double's bet is always lost
  team.s -= lost; o.tried.push(o.team); o.marked = true; o.lost = (o.lost || {}); if (lost) o.lost[o.team] = -lost;
  const q = t.q;   // the answer they chose is out for the next team
  if (o.chosen != null && o.chosen !== q.a && !(o.out || []).includes(o.chosen)) o.out = (o.out || []).concat(o.chosen);
  o.chosen = null; paintReveal();
  sfx('wrong'); stopTimer(true); save(); drawScores(lost ? {[o.team]: -lost} : null);
  const left = g.teams.map((_, i) => i).filter(i => !o.tried.includes(i));
  const one = q.opts.length === 2 || q.opts.length - (o.out || []).length <= 1;   // True or false, or only one option left: the answer is plain
  said.className = 'bg-said bad';
  said.textContent = '✗ ' + team.name + (lost ? ' −' + lost : '') + (!left.length ? '. Nobody got it. Here is the answer.' : one ? '. That leaves only one answer, so here it is.' : '. Another team can try, or close the question.');
  if (!left.length || one) { o.over = true; reveal(null); }
  else { const after = left.find(i => i > o.team); o.team = after != null ? after : left[0]; }
  P.card.querySelector('.bg-x').title = 'Close the question (Esc)';
  drawWho(); fitCard();
}
function closeQuestion(){
  const o = P.open; if (!o || P.busy) return;
  if (!o.marked) {   // nobody has answered: the square goes back as it was
    P.busy = true; stopTimer();
    zoomOut(() => {}); return;
  }
  finishTile({ok: false, team: o.tried[o.tried.length - 1], pts: 0}, null);
}
function swapQuestion(){
  const o = P.open, g = P.game, t = g.tiles[o.i], said = P.card.querySelector('.bg-said');
  if (o.marked || P.busy) return;
  if (!P.data) { said.className = 'bg-said'; said.textContent = 'Still loading the other questions. Try again in a moment.'; return; }
  const used = new Set(g.used || []), cur = t.q.t + '|' + t.q.b + '|' + t.q.id;
  used.add(cur);
  const same = {...g.cfg, banks: [t.q.b]};
  const q = draw(same, P.data, 1, used)[0] || draw(g.cfg, P.data, 1, used)[0];
  if (!q) { said.className = 'bg-said'; said.textContent = 'There are no more questions to swap in.'; return; }
  g.used = [...used]; t.q = q; if (g.cfg.points === 'level') t.p = POINTS_BY_LEVEL[q.lv] || 20;
  save();
  const card = P.card, secs = +g.cfg.secs || 0;
  card.querySelector('.bg-q').innerHTML = qBody(q);
  card.querySelector('.bg-meta .k').textContent = metaK(t, q);
  card.querySelector('.bg-meta .s').textContent = metaS(t, q);
  card.querySelector('.bg-pts').textContent = ptsLabel(o, t);
  card.querySelector('.bg-opts').className = 'bg-opts' + (q.opts.length === 2 ? ' two' : '');
  card.querySelector('.bg-more').innerHTML = ''; o.chosen = null; o.revealed = false; o.out = []; o.over = false; o.shown = g.cfg.options !== 'hide';
  card.querySelectorAll('.hint').forEach(b => b.classList.remove('hint'));
  said.className = 'bg-said'; said.textContent = ''; drawOpts(); drawWho(); fitCard(); startTimer(secs);
}
// Big text that still fits: the options shrink until they fit their half of the card, then the question fills the rest
function fitCard(){
  const card = P && P.card; if (!card) return;
  const u = P.u, opts = card.querySelector('.bg-opts'), q = card.querySelector('.bg-q'), text = card.querySelector('.bg-text');
  if (opts && opts.querySelector('.bg-opt')) {
    const os = [...opts.querySelectorAll('.o')], two = opts.classList.contains('two');
    // the options get up to 60% of the space between the top line and the marking bar (a third for True/False), the question the rest
    const cs = getComputedStyle(card), top = card.querySelector('.bg-card-top'), mk = card.querySelector('.bg-mark');
    const more = card.querySelector('.bg-more'), moreH = more && more.textContent.trim() ? more.offsetHeight + (parseFloat(cs.rowGap) || 0) : 0;
    const middle = card.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (top ? top.offsetHeight : 0) - (mk ? mk.offsetHeight : 0) - 3 * (parseFloat(cs.rowGap) || 0) - moreH;
    const rows = two ? 1 : Math.ceil(opts.querySelectorAll('.bg-opt').length / 2);
    opts.style.maxHeight = Math.max(rows * 76 * u + (rows - 1) * 12 * u, middle * (two ? .34 : .6)) + 'px';
    let s = (two ? 54 : 34) * u; const min = 13 * u;
    os.forEach(x => { x.style.fontSize = s + 'px'; });
    for (let k = 0; k < 30 && s > min && (opts.scrollHeight > opts.clientHeight + 1 || os.some(x => x.scrollWidth > x.clientWidth + 1)); k++) { s = Math.max(min, s * .92); os.forEach(x => { x.style.fontSize = s + 'px'; }); }
  }
  if (text && q) {
    q.style.overflow = 'hidden';
    const len = text.textContent.length, word = text.classList.contains('word');
    let s = (word ? (len < 14 ? 130 : 96) : len < 50 ? 64 : len < 110 ? 52 : 42) * u; const min = 15 * u;
    text.style.fontSize = s + 'px';
    // .bg-q centres its content, so overflow is measured from the children (scrollHeight misses what spills over the top)
    const gap = parseFloat(getComputedStyle(q).rowGap) || 0;
    const over = () => [...q.children].reduce((a, e) => a + e.offsetHeight, 0) + gap * (q.children.length - 1) > q.clientHeight + 1 || text.scrollWidth > text.clientWidth + 1;
    for (let k = 0; k < 40 && s > min && over(); k++) { s = Math.max(min, s * .92); text.style.fontSize = s + 'px'; }
  }
}

// ---------- the timer ----------
function startTimer(secs){
  stopTimer();
  const card = P.card, tb = card && card.querySelector('.bg-timer'); if (!tb || !secs) return;
  P.timer = {total: secs, left: secs, run: true};
  paintTimer(); runTimer();
}
function runTimer(){
  clearInterval(P.tick);
  P.tick = setInterval(() => { const T = P && P.timer; if (!T || !T.run) return;
    T.left--; paintTimer();
    if (T.left > 0 && T.left <= 5) sfx('tick');
    if (T.left <= 0) { T.run = false; clearInterval(P.tick); sfx('up'); } }, 1000);
}
function stopTimer(keep){ clearInterval(P && P.tick); if (P && P.timer) { P.timer.run = false; if (keep) { P.timer.stopped = true; paintTimer(); } else P.timer = null; } }
// Click the timer (or Space): pause and carry on; once it has run out or been stopped by an answer, it starts again (for the next team)
function toggleTimer(){
  const T = P.timer, secs = +P.game.cfg.secs || 0;
  if (!secs || !P.card) return;
  if (!T || T.left <= 0 || T.stopped) return startTimer(secs);
  T.run = !T.run; paintTimer();
  if (T.run) runTimer();
}
function paintTimer(){
  const T = P.timer, tb = P.card && P.card.querySelector('.bg-timer'); if (!T || !tb) return;
  const C2 = 2 * Math.PI * 42, arc = tb.querySelector('.arc');
  arc.style.strokeDasharray = C2; arc.style.strokeDashoffset = C2 * (1 - Math.max(0, T.left) / T.total);
  tb.querySelector('.t').innerHTML = T.left > 0 ? T.left : 'Time\'s<br>up!';
  tb.classList.toggle('low', T.left > 0 && T.left <= 5 && T.run);
  tb.classList.toggle('up', T.left <= 0);
  tb.classList.toggle('paused', !T.run && !T.stopped && T.left > 0);
  tb.setAttribute('aria-label', T.left > 0 ? T.left + ' seconds left' + (T.run ? '' : ', paused') : 'Time is up');
}

// ---------- surprise squares ----------
// Oops happens straight away. Every other surprise says what's on offer, then shows its question (Double: for double points);
// a right answer with Award points on earns the question's points and then the surprise (rewardCard). Nobody right: no surprise.
const surpriseAmt = () => P.game.cfg.points === 'same' ? 10 : 20;
const surpriseShell = (n, S, x) => '<div class="bg-card-top"><span class="bg-num">' + n + '</span><span style="flex:1"></span><button type="button" class="bg-x" title="' + x + ' (Esc)" aria-label="' + x + '">×</button></div>' +
  '<div class="bg-sp-icon" aria-hidden="true">' + S.icon + '</div><p class="bg-sp-name">' + S.name + '</p>';
function newCard(label){ const c = document.createElement('div'); c.className = 'bg-card surprise'; c.tabIndex = -1; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', label); return c; }
function surpriseCard(){
  const g = P.game, o = P.open, t = g.tiles[o.i], S = SURPRISES[t.k], amt = surpriseAmt();
  const card = newCard('Surprise: ' + S.name);
  if (t.q) {   // a question first
    const offer = {double: 'This question is worth <b>' + t.p * 2 + ' points</b>.',
      bonus: 'Answer the question right to win <b>' + amt + ' extra points</b>.',
      steal: 'Answer the question right, then take <b>' + amt + ' points</b> from another team.',
      give: 'Answer the question right, then give <b>' + amt + ' points</b> to another team.',
      swap: 'Answer the question right, then you can <b>swap scores</b> with another team.'}[t.k] || '';
    card.innerHTML = surpriseShell(t.n, S, 'Put it back') + '<p class="bg-sp-text">' + offer + '</p>' +
      '<div class="bg-sp-pick"><button type="button" class="bg-btn solid" data-go="q">Show the question</button></div>';
    card.querySelector('.bg-x').onclick = () => closeSurprise();
    card.querySelector('[data-go=q]').onclick = () => { if (P.busy) return; card.remove(); P.card = null; questionCard(true); };   // the question takes its place, no second zoom
  } else chooseSurprise(card, t.k, true, (text, bump) => finishTile({sur: t.k, team: o.team, text}, bump));   // Oops (and squares from games saved before 6 Nov b)
  zoomIn(card);
}
// After a right answer: the team that answered gets the surprise (the question's points are already theirs)
function rewardCard(got){
  const g = P.game, o = P.open, t = g.tiles[o.i];
  o.reward = got;
  const card = newCard(SURPRISES[t.k].name);
  P.card.remove(); P.card = null;
  chooseSurprise(card, t.k, false, (text, bump) => {
    bump[o.team] = (bump[o.team] || 0) + got;
    finishTile({ok: true, sur: t.k, team: o.team, pts: got, text: t.k === 'bonus' ? '+' + (got + surpriseAmt()) : '+' + got + (text ? ' · ' + text : '')}, bump); });
  zoomIn(card, true);
}
// × or Esc on a surprise: before the question, the square goes back; after a right answer, the team keeps the question's points but not the surprise
function closeSurprise(){
  const o = P.open; if (!o || P.busy) return;
  if (o.reward != null) return finishTile({ok: true, team: o.team, pts: o.reward}, {[o.team]: o.reward});
  zoomOut(() => {});
}
// What the surprise does to the scores, chosen on the card. done(text for the square, score changes)
function chooseSurprise(card, kind, otherTeam, done){
  const g = P.game, o = P.open, t = g.tiles[o.i], S = SURPRISES[kind], amt = surpriseAmt(), reward = o.reward != null;
  const draw = () => {
    const team = g.teams[o.team], others = g.teams.map((x, i) => i).filter(i => i !== o.team);
    const pickBtns = () => '<div class="bg-sp-pick">' + others.map(i => '<button type="button" data-pick="' + i + '" style="--tc:' + g.teams[i].c + '">' + esc(g.teams[i].name) + '<span>' + g.teams[i].s + '</span></button>').join('') + '</div>';
    const who = '<b>' + esc(team.name) + '</b>';
    let text = '', acts = '';
    if (kind === 'bonus') { text = who + (reward ? ' win ' : ' get ') + amt + ' extra points!'; acts = '<button type="button" class="bg-btn solid" data-go="bonus">Add ' + amt + ' points</button>'; }
    else if (kind === 'oops') { text = who + ' lose ' + amt + ' points.'; acts = '<button type="button" class="bg-btn solid" data-go="oops">Take ' + Math.min(amt, team.s) + ' points</button><button type="button" class="bg-btn" data-go="skip">Let them off</button>'; }
    else if (kind === 'steal') { text = who + ': choose a team to take ' + amt + ' points from.'; acts = pickBtns(); }
    else if (kind === 'give') { text = who + ': choose a team to give ' + amt + ' points to.'; acts = pickBtns(); }
    else if (kind === 'swap') { text = who + ' (' + team.s + '): swap scores with any team, or keep your own.'; acts = pickBtns() + '<button type="button" class="bg-btn" data-go="skip">Keep our score</button>'; }
    card.innerHTML = surpriseShell(t.n, S, reward ? 'Close without the surprise' : 'Put it back') +
      (reward ? '<p class="bg-sp-text" style="font-size:calc(22 * var(--u))">✓ Right! +' + o.reward + ' points</p>' : '') +
      '<p class="bg-sp-text">' + text + '</p><div class="bg-sp-pick" style="gap:8px">' + acts + '</div>' +
      (otherTeam ? '<p class="note" style="color:#151935;opacity:.75">For a different team: <span class="bg-sp-for"></span></p>' : '');
    const forBox = card.querySelector('.bg-sp-for');
    if (forBox) { forBox.innerHTML = g.teams.map((x, i) => i === o.team ? '' : '<a href="#" data-for="' + i + '" style="color:#151935;font-weight:700;margin-right:10px">' + esc(x.name) + '</a>').join('');
      forBox.querySelectorAll('[data-for]').forEach(a => a.onclick = e => { e.preventDefault(); o.team = +a.dataset.for; draw(); }); }
    card.querySelector('.bg-x').onclick = () => closeSurprise();
    card.querySelectorAll('[data-go],[data-pick]').forEach(b => b.onclick = () => apply(b.dataset.go || kind, b.dataset.pick != null ? +b.dataset.pick : null));
  };
  const apply = (what, other) => {
    if (P.busy) return;
    const me = g.teams[o.team], bump = {};
    let text = '';
    if (what === 'bonus') { me.s += amt; bump[o.team] = amt; text = '+' + amt; }
    else if (what === 'oops') { const x = Math.min(amt, me.s); me.s -= x; bump[o.team] = -x; text = x ? '−' + x : 'Nothing to lose'; }
    else if (what === 'steal') { const th = g.teams[other], x = Math.min(amt, th.s); th.s -= x; me.s += x; bump[o.team] = x; bump[other] = -x; text = x ? 'Stole ' + x : 'Nothing to take'; }
    else if (what === 'give') { g.teams[other].s += amt; bump[other] = amt; text = 'Gave ' + amt; }
    else if (what === 'swap') { const th = g.teams[other], a = me.s, b = th.s; me.s = b; th.s = a; bump[o.team] = b - a; bump[other] = a - b; text = 'Swapped scores'; }
    else if (what === 'skip') { text = kind === 'swap' ? 'Kept their score' : 'Let off'; }
    sfx(what === 'oops' ? 'wrong' : what === 'skip' ? 'open' : 'right');
    Object.keys(bump).forEach(k => { if (!bump[k]) delete bump[k]; });
    done(text, bump);
  };
  draw();
}

// ---------- changing a score (click a team on the scoreboard) ----------
function closePop(){ const p = document.querySelector('.bg-pop'); if (p) p.remove(); if (P) P.popFor = null; }
function scorePop(i, chip){
  if (P.popFor === i) return closePop();
  closePop();
  const g = P.game, t = g.teams[i], pop = document.createElement('div');
  pop.className = 'bg-pop'; pop.style.setProperty('--tc', t.c); pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Change ' + t.name + '\'s score');
  pop.innerHTML = '<div class="hd"><span class="sw"></span><input type="text" maxlength="30" aria-label="Team name" value="' + esc(t.name) + '"></div>' +
    '<div class="sc-row"><button type="button" class="step" data-d="-5">−5</button><button type="button" class="step" data-d="-1">−1</button>' +
    '<input type="number" inputmode="numeric" aria-label="Score" value="' + t.s + '">' +
    '<button type="button" class="step" data-d="1">+1</button><button type="button" class="step" data-d="5">+5</button></div>' +
    '<div class="row">' + (timedWordBank || g.turn === i ? '' : '<button type="button" class="bg-btn" data-turn>Make it their turn</button>') + '<button type="button" class="bg-btn solid" data-done>Done</button></div>';
  document.body.appendChild(pop);
  const r = chip.getBoundingClientRect();
  pop.style.top = Math.min(innerHeight - pop.offsetHeight - 10, r.bottom + 10) + 'px';
  pop.style.left = Math.max(10, Math.min(innerWidth - pop.offsetWidth - 10, r.left + r.width / 2 - pop.offsetWidth / 2)) + 'px';
  P.popFor = i;
  const score = pop.querySelector('input[type=number]'), name = pop.querySelector('input[type=text]');
  const set = v => { t.s = Math.round(+v || 0); score.value = t.s; save(); drawScores(); };
  pop.querySelectorAll('[data-d]').forEach(b => b.onclick = () => set(t.s + +b.dataset.d));
  score.oninput = () => { if (score.value !== '' && !isNaN(+score.value)) { t.s = Math.round(+score.value); save(); drawScores(); } };
  name.oninput = () => { t.name = name.value.trim() || t.name; save(); drawScores(); drawPrompt(); (g.tiles || []).forEach((x, k) => { if (x.done) redrawTile(k); }); };
  const tb = pop.querySelector('[data-turn]'); if (tb) tb.onclick = () => { g.turn = i; save(); drawScores(); drawPrompt(); closePop(); };
  pop.querySelector('[data-done]').onclick = closePop;
  score.focus(); score.select();
  setTimeout(() => { const away = e => { if (!document.body.contains(pop)) return document.removeEventListener('pointerdown', away, true);
    if (!pop.contains(e.target) && !(e.target.closest && e.target.closest('.bg-team-chip'))) { closePop(); document.removeEventListener('pointerdown', away, true); } };
    document.addEventListener('pointerdown', away, true); }, 0);
}

// ---------- final scores ----------
const remaining = g => timedWordBank ? (g.stage === 'over' ? 0 : g.words) : crosswordBank ? (g.lay ? xwLeft(g) : 0) : g.tiles.filter(t => !t.done).length;
function endScreen(){
  if (!P || (P.card && !timedWordBank) || P.endEl) return;
  closePop();
  const g = P.game, ranked = g.teams.map((t, i) => Object.assign({i}, t)).sort((a, b) => b.s - a.s);
  const top = ranked[0].s, winners = ranked.filter(t => t.s === top);
  let place = 0;
  const rows = ranked.map((t, k) => { if (k === 0 || t.s !== ranked[k - 1].s) place = k + 1;
    return '<li class="' + (t.s === top ? 'win' : '') + '" style="--tc:' + t.c + ';animation-delay:' + (k * .12) + 's"><span class="p">' + (t.s === top ? '🏆' : place) + '</span><span class="n">' + esc(t.name) + '</span><span class="s">' + t.s + '</span></li>'; }).join('');
  const left = remaining(g);
  const end = document.createElement('div');
  end.className = 'bg-end';
  end.innerHTML = '<div class="bg-confetti" aria-hidden="true"></div>' +
    '<h2>' + (winners.length === g.teams.length ? 'It\'s a draw!' : winners.length > 1 ? 'A tie for first place!' : esc(winners[0].name) + ' win!') + '</h2>' +
    '<p class="sub">' + (timedWordBank && left ? 'Game ended early' : left ? left + (crosswordBank ? ' word' : ' square') + (left === 1 ? '' : 's') + ' left' : 'Final scores') + '</p>' +
    '<div class="bg-rank"><ol>' + rows + '</ol></div>' +
    '<div class="acts">' + (timedWordBank && !left ? '' : '<button type="button" class="bg-btn" data-e="back">Back to the board</button>') +
      '<button type="button" class="bg-btn" data-e="again">Play again (new ' + (timedWordBank ? 'words' : crosswordBank ? 'crossword' : 'questions') + ')</button><button type="button" class="bg-btn solid" data-e="done">Finish</button></div>';
  P.stage.appendChild(end); P.endEl = end;
  if (!reduced()) { const box = end.querySelector('.bg-confetti'), cols = winners.map(w => w.c).concat(['#ffe14d', '#ffffff']);
    for (let k = 0; k < 90; k++) { const c = document.createElement('i'); c.style.left = Math.random() * 100 + '%'; c.style.background = pick(cols);
      c.style.animationDuration = (2.4 + Math.random() * 2.6) + 's'; c.style.animationDelay = (Math.random() * 1.2) + 's'; c.style.transform = 'rotate(' + Math.random() * 360 + 'deg)'; box.appendChild(c); } }
  sfx('win');
  const back = end.querySelector('[data-e=back]');
  if (back) back.onclick = () => { end.remove(); P.endEl = null; if (timedWordBank) drawTaboo(); };
  end.querySelector('[data-e=again]').onclick = () => {
    const set = setOf(g.set); if (!set) return;
    end.querySelector('.acts').innerHTML = '<p class="sub">Getting new questions…</p>';
    dataFor().then(data => { if (P?.game !== g) return; const n = newGame(set, data);
      if (!remaining(n)) throw new Error('Could not make a new board with these choices.');
      n.teams = g.teams.map(t => Object.assign({}, t, {s: 0})); saveGame(n); mount(n, data); })
      .catch(x => { end.querySelector('.acts').innerHTML = '<p class="err">' + esc(x.message) + '</p>'; });
  };
  end.querySelector('[data-e=done]').onclick = () => { dropGame(g.set); location.hash = '#/board'; };
  (end.querySelector('[data-e=' + (left ? 'back' : 'done') + ']') || end.querySelector('[data-e=done]')).focus({preventScroll: true});
}

// ---------- keys (a laptop at the front, or a keyboard by the board) ----------
function onKey(e){
  if (!P) return;
  if (e.target && (e.target.matches('input:not([type=checkbox]), textarea, select') || e.target.isContentEditable)) { if (e.key === 'Escape') closePop(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key, card = P.card;
  if (P.endEl) { if (k === 'Escape' && (!timedWordBank || P.game.stage !== 'over')) { P.endEl.remove(); P.endEl = null; e.preventDefault(); } return; }
  if (document.querySelector('.bg-pop')) { if (k === 'Escape') { closePop(); e.preventDefault(); } return; }
  if (timedWordBank) {
    if (e.repeat || (e.target.closest('button') && (k === 'Enter' || k === ' '))) return;
    return hintsBank ? hKey(e) : tKey(e);
  }
  if (crosswordBank) return xwKey(e);
  if (card && P.open) {
    const isQ = !card.classList.contains('surprise');
    if (k === 'Escape') { e.preventDefault(); if (isQ) closeQuestion(); else closeSurprise(); return; }
    if (!isQ) return;
    const lk = k.toLowerCase();
    if (k === ' ') { e.preventDefault(); toggleTimer(); return; }
    if (lk === 's') { e.preventDefault(); reveal(null); return; }
    if (lk === 'o') { e.preventDefault(); if (!P.open.shown) { P.open.shown = true; drawOpts(); fitCard(); } return; }
    if (lk === 'y') { e.preventDefault(); mark(true); return; }
    if (lk === 'n') { e.preventDefault(); mark(false); return; }
    const q = P.game.tiles[P.open.i].q, idx = 'abcd'.indexOf(lk) >= 0 ? 'abcd'.indexOf(lk) : '1234'.indexOf(k);
    if (idx >= 0 && idx < q.opts.length && P.open.shown) { e.preventDefault(); reveal(idx); }
    return;
  }
  // The board: type a square's number (two digits within a second), or move with the arrow keys
  if (/^[0-9]$/.test(k)) {
    e.preventDefault(); clearTimeout(P.keyWait); P.keyBuf = (P.keyBuf + k).slice(-2);
    const n = +P.keyBuf, max = P.game.tiles.length, go = () => { const i = P.game.tiles.findIndex(t => t.n === +P.keyBuf); P.keyBuf = ''; if (i >= 0) openTile(i); };
    if (P.keyBuf.length === 2 || n * 10 > max) go(); else P.keyWait = setTimeout(go, 900);
    return;
  }
  if (/^Arrow/.test(k)) {
    const tiles = [...P.grid.querySelectorAll('.bg-tile')], cur = tiles.indexOf(document.activeElement), c = P.cols || 5;
    let i = cur < 0 ? 0 : cur + ({ArrowRight: 1, ArrowLeft: -1, ArrowDown: c, ArrowUp: -c})[k];
    i = Math.max(0, Math.min(tiles.length - 1, i)); tiles[i].focus(); e.preventDefault();
  }
}
// ---------- sounds (made in the browser: no files to load) ----------
let AC = null;
function sfx(kind){
  if (!P || !P.sound) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { return; }
  const now = AC.currentTime;
  const tone = (f, t0, d, type, vol, f2) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, now + t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + t0 + d); g.gain.setValueAtTime(0, now + t0); g.gain.linearRampToValueAtTime(vol || .18, now + t0 + .015);
    g.gain.exponentialRampToValueAtTime(.0001, now + t0 + d); o.connect(g); g.connect(AC.destination); o.start(now + t0); o.stop(now + t0 + d + .05); };
  if (kind === 'open') tone(420, 0, .22, 'triangle', .16, 840);
  else if (kind === 'surprise') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .08, .25, 'triangle', .14)); }
  else if (kind === 'right') { tone(660, 0, .14, 'triangle', .2); tone(990, .12, .3, 'triangle', .2); }
  else if (kind === 'wrong') { tone(220, 0, .18, 'square', .07); tone(165, .16, .32, 'square', .07); }
  else if (kind === 'tick') tone(1200, 0, .05, 'square', .05);
  else if (kind === 'up') { tone(300, 0, .5, 'sawtooth', .08, 140); }
  else if (kind === 'win') { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * .12, .3, 'triangle', .14)); }
}

// Import the earlier AQA preview's unfinished board once, retaining its dealt
// questions, opened squares, scores and next turn. It did not record tile owners.
function importPreviewBoard() {
  const old = recall('board');
  if (!old?.tiles?.length || old.ended || !old.teams?.length || getJ('aqa:squares:imported', false)) return;
  const cfg = {...DEFAULTS, id: 'first-aqa-board', title: 'An Inspector Calls quiz',
    teams: old.teams.map(t => t.name), squares: old.tiles.length, secs: old.seconds,
    levels: old.level ? [old.level] : [1, 2, 3], banks: [...new Set(old.tiles.map(t => t.q.type))],
    surprise: old.tiles.some(t => t.bonus) ? 'few' : 'none'};
  const kinds = {'Double points':'double', Bonus:'bonus', Steal:'steal', Gift:'give', 'Swap scores':'swap', Oops:'oops'};
  const tiles = old.tiles.map((t, i) => {
    const k = kinds[t.bonus] || 'q';
    return {n:i + 1, k, q:k === 'oops' ? null : asBoardQuestion(t.q),
      p:k === 'double' || k === 'bonus' ? 10 : t.points, done:t.result !== null,
      r:t.result === null ? null : {legacy:true, ok:t.result}};
  });
  saveSet(cfg);
  saveGame({v:1, set:cfg.id, title:cfg.title, cfg, turn:old.turn, tiles,
    teams:old.teams.map((t, i) => ({name:t.name, s:t.score, c:COLOURS[i]})),
    used:tiles.filter(t => t.q).map(t => [TEXT,t.q.b,t.q.id].join('|'))});
  setJ('aqa:squares:imported', true);
}
// Team Crossword: the AEA board game, played with AQA's authored clues.
const X_DEFAULTS = {game:'xw', title:'', topics:[TEXT], levels:[1,2,3], n:12, secs:0, teams:null};
const gridWidth = n => n <= 10 ? 13 : n <= 12 ? 15 : 17;
const xwPool = (data, levels, n) => data.filter(w => levels.includes(w.lv) && (n === 15 || w.L.length <= gridWidth(n)));
function newXwGame(set, data){
  const cfg = JSON.parse(JSON.stringify(set)), n = cfg.n;
  const pool = shuffle(xwPool(data, cfg.levels, n));
  // Allow the longest authored answers, such as social stratification, on the largest board.
  const gw = Math.max(gridWidth(n), ...pool.slice(0, n).map(w => w.L.length));
  const lay = XW.make(pool.slice(0, n + 30), {n, maxW:gw, maxH:gw - 2, ms:200});
  const names = (cfg.teams && cfg.teams.length >= 2) ? cfg.teams : funNames(4);
  return {v: 1, kind: 'xw', set: set.id, title: cfg.title || 'Team Crossword', cfg, started: Date.now(),
    teams: names.map((nm, i) => ({name: nm, c: COLOURS[i % COLOURS.length], s: 0})), turn: 0,
    lay: lay ? {w: lay.w, h: lay.h, cells: lay.cells, nums: lay.nums,
      words: lay.words.map(x => ({L: x.L, d: x.d, num: x.num, cells: x.cells, w: x.w, def: x.def, en: x.en, lv: x.lv}))} : null,
    rev: [], done: {}, open: null};
}
function wordBoardForm(id){
  const old = id ? setOf(id) : null;
  if (id && !old) { location.hash = '#/board'; return; }
  const cfg = Object.assign(JSON.parse(JSON.stringify(hintsBank ? H_DEFAULTS : timedWordBank ? T_DEFAULTS : X_DEFAULTS)), old ? JSON.parse(JSON.stringify(old)) : {});
  if (!cfg.teams || cfg.teams.length < 2) cfg.teams = funNames(4);
  setTitle(timedWordBank ? boardName : old ? 'Change: Crossword' : 'New Crossword game');
  let data = null;
  const opt = (v, label, cur) => '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + label + '</option>';
  const sel = (sid, label, list, cur) => '<div class="field"><label for="' + sid + '">' + label + '</label><select id="' + sid + '">' + list.map(x => opt(x[0], x[1], cur)).join('') + '</select></div>';
  view.innerHTML =
    '<p style="margin:0 0 14px"><a class="backlink" href="#/board">← Saved board games</a></p>' +
    '<form class="card bg-form" id="bf" novalidate>' +
    '<div class="field"><label for="b-title">Name</label><input type="text" id="b-title" maxlength="80" placeholder="' + (timedWordBank ? 'e.g. Inspector vocabulary' : 'e.g. Inspector revision crossword') + '" value="' + esc(cfg.title) + '"></div>' +
    '<fieldset><legend>Text</legend><div class="bg-chips"><label class="bg-chip"><input type="checkbox" disabled checked><span>An Inspector Calls</span></label></div></fieldset>' +
    '<fieldset><legend>Levels</legend><div class="bg-chips" id="b-levels"></div></fieldset>' +
    '<p class="bg-total" id="b-total" aria-live="polite">Counting the words…</p>' +
    (hintsBank ? hintTurnFields(cfg, sel) : timedWordBank ? tabooRoundFields(cfg, sel) : '<hr><fieldset><legend>The crossword</legend><div class="bg-settings">' +
      sel('b-n', 'Words in the crossword', [[8, '8'], [10, '10'], [12, '12'], [15, '15']], cfg.n) +
      sel('b-secs', 'Time to answer', [[0, 'No timer'], [20, '20 seconds'], [30, '30 seconds'], [45, '45 seconds'], [60, '1 minute']], cfg.secs) +
    '</div><p class="note">Type a word and check it to score one point for each square your team solves. Letters supplied by a hint or a solved crossing are already filled in. You can edit a guess or choose another team to answer.</p></fieldset>') +
    '<hr><fieldset><legend>Teams</legend>' +
      '<div class="row"><label class="lab" for="b-nteams">How many</label><select id="b-nteams">' + [2, 3, 4, 5, 6, 7, 8].map(n => opt(n, n, cfg.teams.length)).join('') + '</select>' +
      '<button class="btn small alt" type="button" id="b-renames">New names for every team</button></div>' +
      '<div class="bg-teams" id="b-teams"></div></fieldset>' +
    '<p class="err" id="err" role="alert" hidden></p>' +
    '<div class="row bg-saveline"><button class="btn" type="submit" data-go="play">Save and play</button><button class="btn alt" type="submit" data-go="list">Save</button><a class="btn alt" href="#/board">Cancel</a></div>' +
    '</form>';
  const $ = q => view.querySelector(q), $$ = q => [...view.querySelectorAll(q)];
  const read = () => {
    cfg.title = $('#b-title').value.trim();
    if ($$('#b-levels input').length) cfg.levels = $$('#b-levels input:checked').map(i => +i.value);
    if (hintsBank) {
      cfg.times = Array(+$('#b-rounds').value).fill(+$('#b-turn').value);
    } else if (timedWordBank) {
      cfg.times = ['#b-t1', '#b-t2', '#b-t3'].map(q => +$(q).value);
      cfg.replay = $('#b-replay').checked;
      cfg.said = $('#b-said').value;
    } else {
      cfg.n = +$('#b-n').value || 12; cfg.secs = +$('#b-secs').value || 0;
    }
    cfg.teams = $$('#b-teams input').map((i, k) => i.value.trim() || 'Team ' + (k + 1));
  };
  const count = levels => timedWordBank ? data.filter(card => levels.includes(card.lv)).length : xwPool(data, levels, cfg.n).length;
  const drawCounts = () => {
    $('#b-levels').innerHTML = LEVELS.map(([n, name]) => { const c = data ? count([n]) : null;
      return '<label class="bg-chip"><input type="checkbox" value="' + n + '"' + (cfg.levels.includes(n) ? ' checked' : '') + '><span>' + name + (c == null ? '' : ' <small>' + c + '</small>') + '</span></label>'; }).join('');
    $$('#b-levels input').forEach(i => i.onchange = () => { read(); drawCounts(); });
    const el = $('#b-total'); el.classList.remove('bad');
    if (!data) { el.textContent = 'Counting the words…'; return; }
    if (!cfg.levels.length) { el.textContent = 'Choose at least one level.'; el.classList.add('bad'); return; }
    const n = count(cfg.levels);
    if (timedWordBank) {
      el.textContent = n + ' words ready. Each team plays once per round.';
      return;
    }
    if (n < 6) { el.textContent = (n ? 'Only ' + n + ' word' + (n === 1 ? '' : 's') : 'No words') + ' can go in a crossword at these levels' +
      '. Choose another level or board size.'; el.classList.add('bad'); return; }
    el.textContent = n + ' words can go in. Each crossword has up to ' + cfg.n + ' of them, chosen at random, so Play again makes a new one.';
  };
  const drawTeams = () => {
    const n = +$('#b-nteams').value;
    while (cfg.teams.length < n) cfg.teams.push(funName(cfg.teams));
    cfg.teams = cfg.teams.slice(0, n);
    $('#b-teams').innerHTML = cfg.teams.map((nm, i) => '<div class="bg-team"><span class="sw" style="background:' + COLOURS[i] + '"></span>' +
      '<input type="text" maxlength="30" aria-label="Team ' + (i + 1) + ' name" value="' + esc(nm) + '">' +
      '<button class="bg-dice" type="button" data-i="' + i + '" title="A new name" aria-label="A new name for team ' + (i + 1) + '">🎲</button></div>').join('');
    $$('#b-teams input').forEach((inp, i) => inp.oninput = () => { cfg.teams[i] = inp.value; });
    $$('#b-teams .bg-dice').forEach(b => b.onclick = () => { const i = +b.dataset.i; cfg.teams[i] = funName(cfg.teams.filter((_, k) => k !== i)); drawTeams(); });
  };

  (hintsBank ? ['#b-rounds', '#b-turn'] : timedWordBank ? ['#b-t1', '#b-t2', '#b-t3', '#b-replay'] : ['#b-n', '#b-secs']).forEach(q => { $(q).onchange = () => { read(); drawCounts(); }; });
  $('#b-nteams').onchange = () => { cfg.teams = $$('#b-teams input').map(i => i.value); drawTeams(); read(); drawCounts(); };
  $('#b-renames').onclick = () => { cfg.teams = funNames(cfg.teams.length); drawTeams(); };
  const nameField = $('#b-title');
  drawTeams(); drawCounts();
  dataFor().then(rows => { if (!$('#bf') || $('#b-title') !== nameField) return; data = rows; drawCounts(); })
    .catch(() => { if ($('#b-title') === nameField) $('#b-total').textContent = 'Could not load the clues. Reload the page to try again.'; });
  let go = 'play';
  $$('#bf [type=submit]').forEach(b => b.onclick = () => { go = b.dataset.go; });
  $('#bf').onsubmit = e => {
    e.preventDefault(); read();
    const err = $('#err'), say = m => { err.textContent = m; err.hidden = false; err.scrollIntoView({block: 'center', behavior: 'smooth'}); };
    err.hidden = true;
    if (!data) return say('Still counting the words. Try again in a moment.');
    if (!cfg.levels.length) return say('Choose at least one level.');
    if (timedWordBank && !count(cfg.levels)) return say('Choose a level with playable words.');
    if (!timedWordBank && count(cfg.levels) < 6) return say('Not enough words for a crossword: choose more levels.');
    const s = Object.assign({}, cfg, {game: hintsBank ? 'hints' : timedWordBank ? 'taboo' : 'xw', id: old ? old.id : uid(), created: old ? old.created : Date.now(),
      title: cfg.title || (timedWordBank ? boardName : cfg.topics.map(topicName).join(' + ') + ' crossword')});
    saveSet(s);
    const g = gameOf(s.id);
    if (g && go === 'play' && !confirm('This game is in progress. Start a new game with the new settings? (Cancel keeps the game in progress.)')) { launch(s.id); return; }
    if (g && go === 'play') dropGame(s.id);
    if (go === 'play') launch(s.id); else location.hash = '#/board';
  };
}
// ---------- playing Crossword ----------
const xwAt = (L, d, k) => L.words.findIndex(x => x.d === d && x.cells.includes(k));
const xwShowing = g => { const s = new Set(g.rev); Object.keys(g.done).forEach(i => g.lay.words[i].cells.forEach(k => s.add(k))); return s; };
const xwValue = (g, i) => { const s = xwShowing(g); return g.lay.words[i].cells.filter(k => !s.has(k)).length; };
const xwLeft = g => g.lay.words.filter((x, i) => !g.done[i]).length;
const xwDirName = d => d === 'a' ? 'Across' : 'Down';
const xwClueHTML = x => '<span class="xb-def">' + esc(x.def) + '</span> <span class="xb-en">' + esc(x.en) + '</span>';
function xwPrompt(){
  const g = P.game, t = g.teams[g.turn], o = g.open;
  if (!xwLeft(g)) { P.prompt.innerHTML = 'Every word is in!'; return; }
  if (o) { const x = g.lay.words[o.i], a = g.teams[o.team];
    P.prompt.innerHTML = '<b style="color:' + a.c + '">' + esc(a.name) + '</b> are answering ' + x.num + ' ' + xwDirName(x.d); return; }
  P.prompt.innerHTML = '<b style="color:' + t.c + '">' + esc(t.name) + '</b>, choose a clue';
}
function xwDraw(){
  const g = P.game, L = g.lay, o = g.open;
  g.entries ??= {}; // Games saved before direct typing have only revealed and completed cells.
  if (o && o.cell == null) o.cell = xwStart(L.words[o.i], xwShowing(g));
  if (!P.xb) {
    P.stage.innerHTML = '<div class="xb"><div class="xb-gridbox"><div class="xb-grid" style="--w:' + L.w + ';--h:' + L.h + '">' +
      L.cells.map((ch, k) => ch ? '<button type="button" class="xb-c" data-k="' + k + '" tabindex="-1">' + (L.nums[k] ? '<span class="n">' + L.nums[k] + '</span>' : '') + '<span class="l"></span></button>' : '<span class="xb-x"></span>').join('') +
      '<input class="xb-input" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" hidden></div></div><div class="xb-side"></div></div>';
    P.xb = P.stage.querySelector('.xb');
    P.xb.querySelectorAll('.xb-c').forEach(b => b.onclick = () => xwSquare(+b.dataset.k));
    const input = P.xb.querySelector('.xb-input');
    input.onkeydown = e => {
      if (!e.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey) xwEditKey(e);
    };
    // Native text input also covers touch keyboards, dictation and paste.
    input.oninput = e => {
      if (!e.isComposing) xwType(input.value);
    };
    input.oncompositionend = () => { if (input.value) xwType(input.value); };
    input.onbeforeinput = e => {
      if (e.cancelable && ['deleteContentBackward', 'deleteContentForward'].includes(e.inputType)) {
        e.preventDefault(); xwDelete(e.inputType === 'deleteContentBackward');
      }
    };
  }
  xwPaint();
  const side = P.xb.querySelector('.xb-side');
  if (o) xwOpenCard(side); else xwList(side);
  xwPrompt(); drawScores(); xwLayout();
}
function xwPaint(){
  const g = P.game, L = g.lay, o = g.open, word = o && L.words[o.i], show = xwShowing(g);
  const owners = {};
  for (const [i, result] of Object.entries(g.done)) {
    for (const k of L.words[i].cells) if (!(k in owners) || owners[k] < 0) owners[k] = result.team;
  }
  for (const b of P.xb.querySelectorAll('.xb-c')) {
    const k = +b.dataset.k, team = owners[k], letter = show.has(k) ? L.cells[k] : g.entries[k] || '';
    b.querySelector('.l').textContent = letter;
    b.className = 'xb-c' + (word?.cells.includes(k) ? ' on' : '') + (show.has(k) ? ' sh' : '') +
      (team == null ? '' : team >= 0 ? ' got' : ' gone') + (o?.cell === k ? ' current' : '') + (o?.wrong?.includes(k) ? ' wrong' : '');
    if (team >= 0) b.style.setProperty('--tc', g.teams[team].c);
    else b.style.removeProperty('--tc');
  }
  const input = P.xb.querySelector('.xb-input');
  input.hidden = !o;
  if (!o) return;
  input.style.left = 'calc(' + (o.cell % L.w) + ' * var(--cs))';
  input.style.top = 'calc(' + Math.floor(o.cell / L.w) + ' * var(--cs))';
  input.setAttribute('aria-label', word.num + ' ' + xwDirName(word.d) + ', letter ' +
    (word.cells.indexOf(o.cell) + 1) + ' of ' + word.cells.length + ', ' + (show.has(o.cell) ? L.cells[o.cell] + ' given' : g.entries[o.cell] || 'blank'));
}
function xwFocus(){
  P.xb.querySelector('.xb-input').focus({preventScroll: true});
}
function xwList(side){
  const g = P.game, L = g.lay; P.card = null; P.xwFor = null; stopTimer();
  const li = x => { const i = L.words.indexOf(x), d = g.done[i], team = d && d.team >= 0 ? g.teams[d.team] : null;
    return '<li><button type="button" class="xb-clue' + (d ? ' done' : '') + '" data-i="' + i + '"' + (d ? ' disabled' : '') + '><span class="num">' + x.num + '</span><span class="tx">' + xwClueHTML(x) +
      (d ? ' <b class="xb-ans"' + (team ? ' style="--tc:' + team.c + '"' : '') + '>' + esc(x.w) + '</b>' : '') + '</span>' +
      (d ? (team ? '<span class="xb-by" style="--tc:' + team.c + '">+' + d.pts + '</span>' : '<span class="xb-by none">–</span>') : '<span class="xb-val">' + xwValue(g, i) + '</span>') + '</button></li>'; };
  const across = L.words.filter(x => x.d === 'a').sort((a, b) => a.num - b.num), down = L.words.filter(x => x.d === 'd').sort((a, b) => a.num - b.num);
  side.innerHTML = '<div class="xb-lists"><div class="xb-col"><h2>Across</h2><ol>' + across.map(li).join('') + '</ol></div><div class="xb-col"><h2>Down</h2><ol>' + down.map(li).join('') + '</ol></div></div>' +
    '<p class="xb-tip">The number beside a clue is what it\'s worth now: a point for each square still to solve.</p>';
  side.querySelectorAll('.xb-clue:not(.done)').forEach(b => b.onclick = () => xwOpen(+b.dataset.i));
}
function xwOpenCard(side){
  const g = P.game, o = g.open, x = g.lay.words[o.i], val = xwValue(g, o.i), secs = +g.cfg.secs || 0;
  side.innerHTML = '<div class="xb-open">' +
    '<div class="bg-card-top"><span class="bg-num">' + x.num + '</span><div class="bg-meta"><span class="k">' + xwDirName(x.d) + '</span><span class="s">' + esc([topicName(), x.lv != null ? LEVEL_NAME[x.lv] : ''].filter(Boolean).join(' · ')) + '</span></div>' +
      '<span class="bg-pts">' + val + ' point' + (val === 1 ? '' : 's') + '</span>' +
      (secs ? '<button type="button" class="bg-timer" title="Pause or restart the timer" aria-label="Timer"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="42"/><circle class="arc" cx="50" cy="50" r="42"/></svg><span class="t"></span></button>' : '') +
      '<button type="button" class="bg-x" title="Close: choose another clue (Esc)" aria-label="Close">×</button></div>' +
    '<div class="xb-q">' + xwClueHTML(x) + '</div>' +
    '<div class="bg-mark"><div class="bg-who"><span class="lab">Answering:</span>' + g.teams.map((tm, i) => '<button type="button" data-team="' + i + '" style="--tc:' + tm.c + '">' + esc(tm.name) + '</button>').join('') + '</div>' +
      '<div class="bg-acts">' +
        '<button type="button" class="bg-btn right" data-a="check">Check answer <kbd>Enter</kbd></button>' +
        '<button type="button" class="bg-btn" data-a="letter">Reveal a letter</button>' +
        '<button type="button" class="bg-btn" data-a="show">Show the answer</button>' +
      '</div><p class="bg-said" aria-live="polite">' + esc(o.said || '') + '</p></div></div>';
  const card = side.querySelector('.xb-open'); P.card = card;
  card.querySelector('.bg-x').onclick = xwClose;
  card.querySelector('[data-a=letter]').onclick = xwLetter;
  card.querySelector('[data-a=show]').onclick = xwShowAnswer;
  card.querySelector('[data-a=check]').onclick = xwCheck;
  card.querySelectorAll('[data-team]').forEach(b => {
    const i = +b.dataset.team;
    b.setAttribute('aria-pressed', i === o.team);
    b.onclick = () => { if (i !== o.team) o.k = Date.now(); o.team = i; save(); xwDraw(); xwFocus(); };
  });
  card.querySelector('[data-a=letter]').disabled = val <= 1;
  const tb = card.querySelector('.bg-timer');   // the timer starts when the clue opens, and again for each team that tries
  if (tb) { tb.onclick = () => toggleTimer(); if (P.xwFor !== o.k) { P.xwFor = o.k; startTimer(secs); } else if (P.timer) paintTimer(); }
}
// Fit: the squares as big as the space allows; the clue list's text as big as fits beside them
function xwLayout(){
  if (!P || !P.xb) return;
  const g = P.game, L = g.lay, box = P.xb.querySelector('.xb-gridbox'), w = box.clientWidth, h = box.clientHeight;
  if (w && h) P.xb.style.setProperty('--cs', Math.max(14, Math.floor(Math.min(w / L.w, h / L.h, 90 * P.u))) + 'px');
  const side = P.xb.querySelector('.xb-side'), fit = side.querySelector('.xb-lists') || side.querySelector('.xb-q');
  if (!fit) return;
  const max = side.querySelector('.xb-q') ? 44 : 24;
  let f = max * P.u; side.style.setProperty('--lf', f + 'px');
  for (let k = 0; k < 30 && f > 11 && (fit.scrollHeight > fit.clientHeight + 1 || side.scrollHeight > side.clientHeight + 1); k++) { f *= .92; side.style.setProperty('--lf', f + 'px'); }
}
// The type-in controls follow AEA's starter crossword. Drafts belong to squares so crossings agree.
function xwStart(word, locked){
  return word.cells.find(k => !locked.has(k) && !P.game.entries[k]) ??
    word.cells.find(k => !locked.has(k)) ?? word.cells[0];
}
function xwOpen(i, cell){
  const g = P.game;
  if (i < 0 || g.done[i] || P.endEl) return;
  closePop();
  const word = g.lay.words[i], team = g.open?.team ?? g.turn;
  if (i !== g.open?.i) {
    g.open = {i, k: Date.now(), team, said: ''};
    sfx('open');
  }
  g.open.cell = cell ?? xwStart(word, xwShowing(g));
  save(); xwDraw(); xwFocus();
}
function xwSquare(k){
  const g = P.game, o = g.open, word = o && g.lay.words[o.i];
  const across = xwAt(g.lay, 'a', k), down = xwAt(g.lay, 'd', k);
  if (word?.cells.includes(k)) {
    const other = word.d === 'a' ? down : across;
    if (o.cell === k && other >= 0 && !g.done[other]) return xwOpen(other, k);
    o.cell = k; save(); xwPaint(); xwFocus(); return;
  }
  xwOpen(across >= 0 && !g.done[across] ? across : down, k);
}
function xwClose(){
  P.game.open = null; stopTimer(); save(); xwDraw();
  P.xb.querySelector('.xb-clue:not(.done)')?.focus({preventScroll: true});
}
function xwMove(step, locked){
  const g = P.game, o = g.open, cells = g.lay.words[o.i].cells;
  let j = cells.indexOf(o.cell) + step;
  while (j >= 0 && j < cells.length && locked.has(cells[j])) j += step;
  if (j < 0 || j >= cells.length) return false;
  o.cell = cells[j]; return true;
}
function xwEdited(){
  const o = P.game.open;
  o.said = '';
  P.card.querySelector('.bg-said').textContent = '';
  save(); xwPaint();
}
function xwType(text){
  const input = P.xb.querySelector('.xb-input');
  input.value = '';
  const g = P.game, o = g.open;
  if (!o) return;
  const locked = xwShowing(g), letters = text.toUpperCase().replace(/[^A-Z]/g, '');
  if (!letters) return;
  const cells = g.lay.words[o.i].cells;
  if (letters.length === cells.length && letters.length > 1) {
    cells.forEach((k, i) => { if (!locked.has(k)) g.entries[k] = letters[i]; });
    o.wrong = []; o.cell = cells[cells.length - 1];
  } else {
    for (const letter of letters) {
      if (locked.has(o.cell) && !xwMove(1, locked)) break;
      g.entries[o.cell] = letter;
      o.wrong = o.wrong?.filter(k => k !== o.cell);
      if (!xwMove(1, locked)) break;
    }
  }
  xwEdited();
}
function xwDelete(backward){
  const g = P.game, o = g.open, locked = xwShowing(g);
  if (backward && (!g.entries[o.cell] || locked.has(o.cell))) xwMove(-1, locked);
  if (locked.has(o.cell)) return;
  delete g.entries[o.cell];
  o.wrong = o.wrong?.filter(k => k !== o.cell);
  xwEdited();
}
function xwEditKey(e){
  const g = P.game, o = g.open, key = e.key;
  if (!o) return;
  if (key === 'Enter') { e.preventDefault(); if (!e.repeat) xwCheck(); }
  else if (key === 'Escape') { e.preventDefault(); xwClose(); }
  else if (key === 'Backspace' || key === 'Delete') { e.preventDefault(); xwDelete(key === 'Backspace'); }
  else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key)) {
    e.preventDefault();
    const d = key === 'ArrowLeft' || key === 'ArrowRight' ? 'a' : 'd';
    if (g.lay.words[o.i].d !== d) return xwOpen(xwAt(g.lay, d, o.cell), o.cell);
    xwMove(key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1, xwShowing(g));
    save(); xwPaint();
  }
}
function xwFinish(){
  const g = P.game; g.open = null; g.turn = (g.turn + 1) % g.teams.length; stopTimer(); save(); xwDraw();
  if (!xwLeft(g)) setTimeout(() => { if (P && P.game === g && !P.endEl) endScreen(); }, 1600);
}
function xwCheck(){
  const g = P.game, o = g.open, word = g.lay.words[o.i], locked = xwShowing(g);
  const editable = word.cells.filter(k => !locked.has(k));
  const blank = editable.find(k => !g.entries[k]);
  o.wrong = editable.filter(k => g.entries[k] && g.entries[k] !== g.lay.cells[k]);
  if (blank != null || o.wrong.length) {
    o.cell = o.wrong[0] ?? blank;
    o.said = o.wrong.length ? o.wrong.length + (o.wrong.length === 1 ? ' letter needs' : ' letters need') + ' changing.' : 'Fill the remaining squares, then check again.';
    P.card.querySelector('.bg-said').textContent = o.said;
    save(); xwPaint(); xwFocus(); return;
  }
  const pts = editable.length, team = o.team;
  g.done[o.i] = {team, pts}; g.teams[team].s += pts; sfx('right');
  xwFinish(); drawScores({[team]: pts}); xwPop(word);
}
function xwLetter(){
  const g = P.game, o = g.open, x = g.lay.words[o.i], locked = xwShowing(g);
  const hidden = x.cells.filter(k => !locked.has(k));
  if (hidden.length <= 1) return;
  const hint = hidden.includes(o.cell) ? o.cell : hidden[0];
  g.rev.push(hint); delete g.entries[hint]; o.wrong = o.wrong?.filter(k => k !== hint);
  o.cell = xwStart(x, xwShowing(g)); o.said = '';
  save(); xwDraw(); xwFocus();
}
function xwShowAnswer(){ const g = P.game, o = g.open; if (!o) return; const x = g.lay.words[o.i]; g.done[o.i] = {team: -1, pts: 0}; xwFinish(); xwPop(x); }
function xwPop(x){ if (!P || !P.xb) return; x.cells.forEach((k, j) => { const b = P.xb.querySelector('.xb-c[data-k="' + k + '"]'); if (b) { b.style.animationDelay = (j * 60) + 'ms'; b.classList.add('pop'); } }); }
function xwKey(e){
  const g = P.game, k = e.key, lk = k.toLowerCase();
  if (g.open) {
    if (e.target.closest('button') && (k === 'Enter' || k === ' ')) return;
    if (/^[a-z]$/i.test(k)) { e.preventDefault(); xwFocus(); xwType(k); }
    else xwEditKey(e);
    return;
  }
  // A clue by its number: type the number, then A (across) or D (down)
  if (/^[0-9]$/.test(k)) { e.preventDefault(); clearTimeout(P.keyWait); P.keyBuf = (P.keyBuf + k).slice(-2); P.keyWait = setTimeout(() => { P.keyBuf = ''; }, 2500); return; }
  if ((lk === 'a' || lk === 'd') && P.keyBuf) { e.preventDefault(); const n = +P.keyBuf; P.keyBuf = '';
    const i = g.lay.words.findIndex(x => x.num === n && x.d === lk); if (i >= 0) xwOpen(i); }
}


// Don’t Say It! — the timed team game from AEA’s teacher/board.js.
const T_DEFAULTS = {game: 'taboo', title: '', topics: [TEXT], levels: [1, 2, 3],
  times: [60, 30, 15], replay: true, said: 'skip', teams: null};
const H_DEFAULTS = {game: 'hints', title: '', topics: [TEXT], levels: [1, 2, 3],
  times: [60, 60, 60], teams: null};
function hintTurnFields(cfg, sel){
  const lengths = [30, 45, 60, 90, 120].map(n => [n, n + ' seconds']);
  const rounds = [1, 2, 3, 4, 5].map(n => [n, String(n)]);
  return '<hr><fieldset><legend>Turns</legend><div class="bg-settings">' +
    sel('b-turn', 'Each turn lasts', lengths, cfg.times[0]) +
    sel('b-rounds', 'Turns for each team', rounds, cfg.times.length) +
    '</div><p class="note">Guess on the first clue for 4 points, then 3, 2 or 1. After the last clue, spin the wheel to give another team a guess for 1 point. The clock stops for the wheel.</p></fieldset>';
}
function tabooRoundFields(cfg, sel){
  return '<hr><fieldset><legend>Rounds</legend><div class="bg-settings">' +
      sel('b-t1', 'Round 1 turn length', [[30, '30 seconds'], [45, '45 seconds'], [60, '1 minute'], [90, '90 seconds'], [120, '2 minutes']], cfg.times[0] || 60) +
      sel('b-t2', 'Round 2', [[0, 'No round 2'], [15, '15 seconds'], [20, '20 seconds'], [30, '30 seconds'], [45, '45 seconds'], [60, '1 minute']], cfg.times[1] || 0) +
      sel('b-t3', 'Round 3', [[0, 'No round 3'], [10, '10 seconds'], [15, '15 seconds'], [20, '20 seconds'], [30, '30 seconds']], cfg.times[2] || 0) +
      sel('b-said', 'Saying a red word', [['skip', 'Next word, no point lost'], ['lose', 'Lose a point']], cfg.said) +
    '</div>' +
    '<label class="choice"><input type="checkbox" id="b-replay"' + (cfg.replay !== false ? ' checked' : '') + '><span><b>Replay the same words next round</b><br>' +
      '<span class="note">Reuse words from the first round to practise recall. Untick for fresh words.</span></span></label></fieldset>';
}
function newTabooGame(set, cards){
  const all = cards.filter(card => set.levels.includes(card.lv));
  return {kind: set.game, set: set.id, title: set.title, cfg: set,
    times: set.times.filter(Boolean), teams: set.teams.map((name, i) => ({name, c: COLOURS[i], s: 0})),
    turn: 0, round: 0, step: 0, fresh: shuffle(all), deck: [], pool: [], stage: 'ready',
    cur: null, log: [], left: 0, words: all.length};
}
function tPrompt(){
  const g = P.game, t = g.teams[g.turn];
  P.prompt.innerHTML = g.stage === 'over' ? 'Final scores' : 'Round ' + (g.round + 1) + ' of ' + g.times.length + ' · ' + g.times[g.round] + ' seconds a turn · ' +
    '<b style="color:' + t.c + '">' + esc(t.name) + '</b>' + (g.stage === 'play' ? ' are playing' : g.stage === 'summary' ? '' : ' are next');
}
function drawTaboo(){
  const g = P.game;
  if (g.stage === 'over') return;
  g.turn = (g.round + g.step) % g.teams.length;
  if (g.stage !== 'play') { clearInterval(P.tick); P.tick = null; }
  tPrompt(); drawScores();
  const card = document.createElement('div');
  card.className = 'bg-card tb'; card.tabIndex = -1; card.setAttribute('role', 'region'); card.setAttribute('aria-label', boardName);
  if (g.stage === 'ready') tReady(card); else if (g.stage === 'play') (hintsBank ? hPlay : tPlay)(card);
  else (hintsBank ? hSummary : tSummary)(card);
  P.stage.innerHTML = ''; P.stage.appendChild(card); P.card = card;
  if (g.stage === 'play') { fitWord(); if (!P.tick && !P.paused) tRun(); }
  card.focus({preventScroll: true});
}
function tReady(card){
  const g = P.game, t = g.teams[g.turn], first = g.step === 0;
  card.innerHTML = '<div class="tb-ready">' +
    '<p class="tb-round">' + (first ? 'Round ' + (g.round + 1) + ' of ' + g.times.length : 'Next team') + ' · ' + g.times[g.round] + ' seconds</p>' +
    (first && g.round > 0 && !hintsBank ? '<p class="tb-note">' + (g.cfg.replay !== false ? 'The words from round 1 are back. Who remembers them?' : 'New words this round.') + '</p>' : '') +
    '<p class="tb-team" style="--tc:' + t.c + '">' + esc(t.name) + '</p>' +
    '<p class="tb-how">' + (hintsBank ? 'Guess the word from its clues. Talk it over and give one answer. Each extra clue costs one possible point.' : 'One player guesses, with their back to the board. The rest of the team describe the word without saying it or any of the red words.') + '</p>' +
    '<button type="button" class="bg-btn solid tb-go" data-go>Start <kbd>Space</kbd></button></div>';
  card.querySelector('[data-go]').onclick = () => tStart();
}
function tStart(){
  const g = P.game; if (g.stage !== 'ready') return;
  g.stage = 'play'; g.left = g.times[g.round]; g.log = []; P.paused = false;
  tNext(); sfx('open'); save(); drawTaboo();
}
// The next word: this round's replayed words first, then words not sent yet; when everything has been sent, round again
function tNext(){
  const g = P.game;
  let q = null, src = 'deck';
  if (g.deck.length) q = g.deck.pop();
  else if (g.fresh.length) { q = g.fresh.pop(); src = 'fresh'; if (!g.pool.some(x => x.k === q.k)) g.pool.push(q); }
  else if (g.pool.length) { g.deck = shuffle(g.pool.filter(x => !g.cur || x.k !== g.cur.q.k)); q = g.deck.pop() || g.pool[0]; }
  g.cur = q ? {q, src, hints: hintsBank ? 1 : 0} : null;
}
function tPlay(card){
  const g = P.game, c = g.cur, total = g.times[g.round], got = g.log.filter(x => x.r === 'got').length;
  if (!c) { card.innerHTML = '<div class="tb-ready"><p class="tb-how">There are no more words.</p></div>'; return; }
  const q = c.q;
  card.innerHTML =
    '<div class="tb-time' + (P.paused ? ' paused' : '') + (g.left <= 5 ? ' low' : '') + '"><div class="tb-bar"><i style="width:' + (100 * g.left / total) + '%"></i></div>' +
      '<span class="tb-secs">' + g.left + '</span><button type="button" class="bg-btn small" data-a="pause">' + (P.paused ? 'Carry on' : 'Pause') + '</button></div>' +
    '<div class="tb-main"><div class="tb-wordbox"><p class="tb-label">Describe</p><p class="tb-word">' + esc(q.w) + '</p>' +
      '<p class="tb-meta">' + esc([topicName(), q.lv != null ? LEVEL_NAME[q.lv] : ''].filter(Boolean).join(' · ')) + '</p>' +
      '<ol class="tb-hints">' + q.hints.slice(0, c.hints).map(h => '<li>' + esc(h) + '</li>').join('') + '</ol></div>' +
      '<div class="tb-ban"><p class="tb-ban-h">Don\'t say</p><ul>' + q.taboo.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div></div>' +
    '<div class="tb-acts"><span class="tb-count">✓ ' + got + ' this turn</span>' +
      (q.hints.length ? '<button type="button" class="bg-btn" data-a="hint"' + (c.hints >= q.hints.length ? ' disabled' : '') + '>Hint ' + Math.min(c.hints + 1, q.hints.length) + ' of ' + q.hints.length + ' <kbd>H</kbd></button>' : '') +
      '<button type="button" class="bg-btn" data-a="skip">Skip <kbd>S</kbd></button>' +
      '<button type="button" class="bg-btn wrong" data-a="said">✗ Said it! <kbd>X</kbd></button>' +
      '<button type="button" class="bg-btn right tb-got" data-a="got">✓ Got it! <kbd>G</kbd></button></div>';
  card.querySelector('[data-a=pause]').onclick = () => tPause();
  card.querySelector('[data-a=skip]').onclick = () => tResult('skip');
  card.querySelector('[data-a=said]').onclick = () => tResult('said');
  card.querySelector('[data-a=got]').onclick = () => tResult('got');
  const h = card.querySelector('[data-a=hint]'); if (h) h.onclick = () => tHint();
}
// The word fills its half of the board
function fitWord(){
  if (hintsBank) return fitHints();
  const card = P && P.card, w = card && card.querySelector('.tb-word'), box = card && card.querySelector('.tb-wordbox');
  if (!w || !box) return;
  const len = w.textContent.length, u = P.u;
  let s = (len < 9 ? 150 : len < 15 ? 120 : 92) * u; const min = 28 * u;
  w.style.fontSize = s + 'px';
  const over = () => [...box.children].reduce((a, e) => a + e.offsetHeight, 0) + 40 * u > box.clientHeight || w.scrollWidth > w.clientWidth + 1;
  for (let k = 0; k < 40 && s > min && over(); k++) { s = Math.max(min, s * .92); w.style.fontSize = s + 'px'; }
}
function tRun(){
  clearInterval(P.tick);
  P.tick = setInterval(() => {
    const g = P && P.game; if (!g || g.stage !== 'play' || P.paused || P.endEl || P.flash || g.cur?.wheel) return;
    g.left--;
    const tb = P.card && P.card.querySelector('.tb-time');
    if (tb) { tb.querySelector('.tb-secs').textContent = Math.max(0, g.left); tb.querySelector('.tb-bar i').style.width = Math.max(0, 100 * g.left / g.times[g.round]) + '%'; tb.classList.toggle('low', g.left <= 5); }
    if (g.left > 0 && g.left <= 5) sfx('tick');
    if (g.left % 5 === 0) saveGame(g);
    if (g.left <= 0) tTimeUp();
  }, 1000);
}
function tPause(force){
  const g = P && P.game; if (!g || g.stage !== 'play') return;
  P.paused = force === true ? true : !P.paused;
  const tb = P.card && P.card.querySelector('.tb-time');
  if (tb) { tb.classList.toggle('paused', P.paused); tb.querySelector('[data-a=pause]').textContent = P.paused ? 'Carry on' : 'Pause'; }
  if (!P.paused && !P.tick) tRun();
}
function tHint(){
  const g = P.game, c = g.cur; if (g.stage !== 'play' || !c || c.hints >= c.q.hints.length) return;
  c.hints++; save(); drawTaboo();
}
// Got it! (+1), Skip (0) or Said it! (a red word: 0, or −1 if the board says so), then the next word
function tResult(r){
  const g = P.game; if (g.stage !== 'play' || !g.cur || P.busy || P.paused) return;
  const team = g.teams[g.turn];
  let d = r === 'got' ? 1 : r === 'said' && g.cfg.said === 'lose' ? -Math.min(1, Math.max(0, team.s)) : 0;
  team.s += d;
  g.log.push({k: g.cur.q.k, w: g.cur.q.w, r, d});
  sfx(r === 'got' ? 'right' : r === 'said' ? 'wrong' : 'open');
  tNext(); save(); drawTaboo();
  if (d) drawScores({[g.turn]: d});
  if (r === 'got') { const box = P.card.querySelector('.tb-wordbox'); if (box) box.classList.add('ok'); }
}
// Time's up: the word on the board goes back for later, and the turn's words are listed (the teacher can change any of them)
function tTimeUp(){
  const g = P.game;
  clearInterval(P.tick); P.tick = null; sfx('up');
  if (g.cur) { if (g.cur.src === 'deck') g.deck.unshift(g.cur.q); else g.fresh.unshift(g.cur.q); }
  g.cur = null; g.stage = 'summary'; save(); drawTaboo();
}
function tSummary(card){
  const g = P.game, t = g.teams[g.turn], got = g.log.filter(x => x.r === 'got').length;
  const last = g.step === g.teams.length - 1, lastRound = g.round === g.times.length - 1;
  const mark = {got: '✓', skip: '–', said: '✗'};
  card.innerHTML = '<div class="tb-ready">' +
    '<p class="tb-round">Time\'s up!</p><p class="tb-team" style="--tc:' + t.c + '">' + esc(t.name) + ': ' + got + '</p>' +
    (g.log.length ? '<div class="tb-list">' + g.log.map((x, i) => '<button type="button" class="tb-w ' + x.r + '" data-i="' + i + '" title="Click to change">' + mark[x.r] + ' ' + esc(x.w) + '</button>').join('') + '</div>' +
      '<p class="note">Got one just as time ran out? Click a word to change it.</p>' : '<p class="tb-how">No words this turn.</p>') +
    '<button type="button" class="bg-btn solid tb-go" data-go>' + (last ? (lastRound ? 'Final scores' : 'Start round ' + (g.round + 2)) : 'Next team') + ' <kbd>Space</kbd></button></div>';
  card.querySelectorAll('.tb-w').forEach(b => b.onclick = () => {
    const x = g.log[+b.dataset.i], team = g.teams[g.turn];
    const r = x.r === 'got' ? 'skip' : 'got';
    const before = team.s;
    let score = before - g.log.reduce((sum, entry) => sum + entry.d, 0);
    x.r = r;
    for (const entry of g.log) {
      entry.d = entry.r === 'got' ? 1 : entry.r === 'said' && g.cfg.said === 'lose' && score > 0 ? -1 : 0;
      score += entry.d;
    }
    team.s = score; const change = score - before;
    save(); drawTaboo(); if (change) drawScores({[g.turn]: change});
  });
  card.querySelector('[data-go]').onclick = () => tAdvance();
}
function tAdvance(){
  const g = P.game; if (g.stage !== 'summary') return;
  g.step++;
  if (g.step >= g.teams.length) {
    g.step = 0; g.round++;
    if (g.round >= g.times.length) { g.stage = 'over'; g.round = g.times.length - 1; save(); tPrompt(); return endScreen(); }
    g.deck = g.cfg.replay !== false ? shuffle(g.pool.slice()) : [];   // Replay Same Words in Next Round
  }
  g.stage = 'ready'; save(); drawTaboo();
}
function tKey(e){
  const g = P.game, k = e.key, lk = k.toLowerCase();
  if (k === ' ' || (k === 'Enter' && g.stage !== 'play')) {
    e.preventDefault();
    if (g.stage === 'ready') tStart(); else if (g.stage === 'summary') tAdvance(); else if (g.stage === 'play' && k === ' ') tPause();
    return;
  }
  if (g.stage !== 'play') return;
  if (lk === 'g' || lk === 'y' || k === 'Enter') { e.preventDefault(); tResult('got'); }
  else if (lk === 's') { e.preventDefault(); tResult('skip'); }
  else if (lk === 'x' || lk === 'n') { e.preventDefault(); tResult('said'); }
  else if (lk === 'h') { e.preventDefault(); tHint(); }
}


const hPts = n => Math.max(1, 5 - n);   // points for a word guessed on hint n
const hCands = W => P.game.teams.map((t, i) => i).filter(i => i !== P.game.turn && !W.out.includes(i));
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
// The word as blanks, hangman style: hint 1 shows only the blanks, each later hint fills in one more letter
const isLetter = ch => /[a-z\u00c0-\u024f]/i.test(ch);
function hOrder(w){   // the order letters appear: the first letter of each word, then the others, in an order fixed for the word
  const ch = [...w], firsts = [], rest = [];
  let h = 7, start = true;
  ch.forEach((x, i) => { h = (Math.imul(h, 31) + x.charCodeAt(0)) >>> 0;
    if (isLetter(x)) { (start ? firsts : rest).push(i); start = false; } else start = x === ' ' || x === '-'; });
  for (let i = rest.length - 1; i > 0; i--) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const j = h % (i + 1); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return firsts.concat(rest);
}
function hBlanks(w, k, fresh){
  const ch = [...w], letters = ch.filter(isLetter).length, n = Math.max(0, Math.min(k, letters - 2));
  const order = hOrder(w), show = new Set(order.slice(0, n)), newest = fresh && n > 0 ? order[n - 1] : -1;
  const groups = [''];
  ch.forEach((x, i) => {
    if (x === ' ') { groups.push(''); return; }
    groups[groups.length - 1] += !isLetter(x) ? '<span class="hn-p">' + esc(x) + '</span>'
      : '<span class="hn-l' + (show.has(i) ? ' on' + (i === newest ? ' new' : '') : '') + '">' + (show.has(i) ? esc(x) : '') + '</span>';
  });
  return '<p class="hn-word" aria-label="' + plural(letters, 'letter') + (n ? ', ' + n + ' shown' : '') + '">' +
    groups.filter(Boolean).map(g => '<span class="hn-g">' + g + '</span>').join('') + '</p>';
}
function hPlay(card){
  const g = P.game, c = g.cur, total = g.times[g.round];
  if (!c) { card.innerHTML = '<div class="tb-ready"><p class="tb-how">There are no more words.</p></div>'; return; }
  const q = c.q, n = q.hints.length, W = c.wheel, pts = hPts(c.hints), more = c.hints < n;
  const mine = g.log.filter(x => x.r === 'got'), turnPts = mine.reduce((a, x) => a + x.d, 0);
  card.innerHTML =
    '<div class="tb-time' + (P.paused || W ? ' paused' : '') + (g.left <= 5 ? ' low' : '') + '"><div class="tb-bar"><i style="width:' + (100 * g.left / total) + '%"></i></div>' +
      '<span class="tb-secs">' + g.left + '</span>' + (W ? '<span class="hn-stopped">Clock stopped</span>' : '') +
      '<button type="button" class="bg-btn small" data-a="pause"' + (W ? ' hidden' : '') + '>' + (P.paused ? 'Carry on' : 'Pause') + '</button></div>' +
    '<div class="hn-main' + (W ? ' wheel' : '') + '"><div class="hn-hints">' +
      '<div class="hn-top"><p class="hn-label">' + (W ? 'Over to the class · <b>1 point</b>' : 'What\'s the word? · Hint ' + c.hints + ' of ' + n + ' · <b>' + plural(pts, 'point') + '</b>') + '</p>' +
        hBlanks(q.w, c.hints - 1, !W) + '</div>' +
      '<ol class="hn-list">' + q.hints.map((h, i) => i < c.hints
        ? '<li class="hn-h' + (i === c.hints - 1 && !W ? ' new' : '') + '"><span class="hn-pts">' + hPts(i + 1) + '</span><span class="hn-t">' + esc(h) + '</span></li>'
        : '<li class="hn-h wait"><span class="hn-pts">' + hPts(i + 1) + '</span><span class="hn-t">Hint ' + (i + 1) + '</span></li>').join('') + '</ol>' +
      '<p class="tb-meta">' + esc([topicName(), q.lv != null ? LEVEL_NAME[q.lv] : ''].filter(Boolean).join(' · ')) + '</p></div>' +
      (W ? hWheelPanel(W) : '') + '</div>' +
    '<div class="tb-acts"><span class="tb-count">✓ ' + plural(mine.length, 'word') + ' · ' + plural(turnPts, 'point') + ' this turn</span>' +
      (W ? hWheelActs(W)
        : (more ? '<button type="button" class="bg-btn wrong" data-a="hint">✗ Next hint: ' + plural(hPts(c.hints + 1), 'point') + ' <kbd>N</kbd></button>'
          : '<button type="button" class="bg-btn" data-a="show">Show the word <kbd>A</kbd></button>' +
            '<button type="button" class="bg-btn hn-throw" data-a="wheel">🎡 Throw it out to the class <kbd>W</kbd></button>') +
          '<button type="button" class="bg-btn right tb-got" data-a="got">✓ Got it! +' + pts + ' <kbd>Y</kbd></button>') + '</div>';
  const on = (a, fn) => { const b = card.querySelector('[data-a=' + a + ']'); if (b) b.onclick = fn; };
  on('pause', () => tPause()); on('hint', hHint); on('show', hShow); on('wheel', hWheel); on('got', hGot);
  on('spin', hSpin); on('back', hWheelBack); on('yes', () => hWheelResult(true)); on('no', () => hWheelResult(false));
}
// The hints fill their side of the board; the wheel is as big as its side allows
function fitHints(){
  const card = P && P.card, box = card && card.querySelector('.hn-hints'), list = card && card.querySelector('.hn-list');
  if (!box || !list) return;
  const u = P.u, wp = card.querySelector('.hn-wheel'), wb = card.querySelector('.hn-wheelbox');
  if (wp && wb) { const rest = [...wp.children].filter(x => x !== wb).reduce((a, x) => a + x.offsetHeight, 0) + 30 * u;
    const sz = Math.max(60, Math.min(wp.clientWidth - 10 * u, wp.clientHeight - rest)); wb.style.width = wb.style.height = sz + 'px'; }
  // the blanks stay on the points line if they can (smaller for a long phrase), so the hints keep their room
  const wd = card.querySelector('.hn-word'), lb = card.querySelector('.hn-label');
  if (wd && lb) { let wf = 38 * u; wd.style.fontSize = wf + 'px';
    for (let k = 0; k < 20 && wf > 24 * u && wd.offsetTop >= lb.offsetTop + lb.offsetHeight; k++) { wf *= .93; wd.style.fontSize = wf + 'px'; } }
  let f = (wp ? 34 : 44) * u; const min = 14 * u, gap = parseFloat(getComputedStyle(box).rowGap) || 0;
  const over = () => [...box.children].reduce((a, x) => a + x.offsetHeight, 0) + gap * (box.children.length - 1) > box.clientHeight;
  list.style.setProperty('--hf', f + 'px');
  for (let k = 0; k < 40 && f > min && over(); k++) { f = Math.max(min, f * .92); list.style.setProperty('--hf', f + 'px'); }
}
function hHint(){
  const g = P.game, c = g.cur; if (g.stage !== 'play' || !c || c.wheel || P.flash || c.hints >= c.q.hints.length) return;
  c.hints++; sfx('open'); save(); drawTaboo();
}
function hGot(){
  const g = P.game, c = g.cur; if (g.stage !== 'play' || !c || c.wheel || P.flash) return;
  const d = hPts(c.hints), team = g.teams[g.turn];
  team.s += d; g.log.push({k: c.q.k, w: c.q.w, r: 'got', d, h: c.hints});
  sfx('right'); tNext(); save(); drawScores({[g.turn]: d});
  hFlash(c.q.w, '+' + d + ' · ' + team.name, team.c);
}
// Nobody got it: the teacher shows the word, and the team carries on with the next one
function hShow(){
  const g = P.game, c = g.cur; if (g.stage !== 'play' || !c || c.wheel || P.flash || c.hints < c.q.hints.length) return;
  hNobody();
}
function hNobody(){
  const g = P.game, c = g.cur;
  g.log.push({k: c.q.k, w: c.q.w, r: 'miss', d: 0}); sfx('wrong'); tNext(); save();
  hFlash(c.q.w, 'Nobody got it', null);
}
// The word fills the board for a moment (a click or Space moves on sooner), then the next word's first hint
function hFlash(w, line, colour){
  const card = P.card; if (!card) return drawTaboo();
  const el = document.createElement('div');
  el.className = 'hn-flash' + (colour ? '' : ' none'); if (colour) el.style.setProperty('--tc', colour);
  el.innerHTML = '<p class="hn-flash-w">' + esc(w) + '</p><p class="hn-flash-l">' + esc(line) + '</p>';
  card.appendChild(el);
  const we = el.firstChild; let f = (w.length < 9 ? 150 : w.length < 15 ? 118 : 92) * P.u;
  we.style.fontSize = f + 'px';
  for (let k = 0; k < 30 && f > 30 * P.u && (we.scrollWidth > we.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1); k++) { f *= .9; we.style.fontSize = f + 'px'; }
  const fl = P.flash = {done: () => { if (!P || P.flash !== fl) return; clearTimeout(fl.t); P.flash = null; drawTaboo(); }};
  fl.t = setTimeout(fl.done, 1900);
  el.onclick = fl.done;
}
function hFlashEnd(){ if (P && P.flash) P.flash.done(); }

// ---------- the wheel: "The remaining team names appear in the wheel which spins and selects a team" ----------
function hWheel(){
  const g = P.game, c = g.cur; if (g.stage !== 'play' || !c || c.wheel || P.flash || c.hints < c.q.hints.length) return;
  c.wheel = {out: [], pick: null, rot: 0}; sfx('surprise'); save(); drawTaboo();
}
function hWheelBack(){ const c = P.game.cur; if (!c || !c.wheel || P.spinning) return; c.wheel = null; save(); drawTaboo(); }
function wheelSvg(cands){
  const g = P.game, n = cands.length, s = 360 / Math.max(1, n), R = 96;
  const pt = (a, r) => { const t = (a - 90) * Math.PI / 180; return (Math.cos(t) * r).toFixed(2) + ' ' + (Math.sin(t) * r).toFixed(2); };
  let out = '<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="99" class="rim"/>';
  if (!n) return out + '<circle r="' + R + '" class="empty"/></svg>';
  cands.forEach((ti, i) => {
    const t = g.teams[ti], a0 = i * s, mid = a0 + s / 2, flip = mid > 180;
    // the name in two lines (Zooming / Puffins), as big as its slice allows
    const nm = t.name.length > 28 ? t.name.slice(0, 27) + '…' : t.name;
    let lines = [nm];
    nm.split('').forEach((ch, k) => { if (ch === ' ' && Math.max(k, nm.length - k - 1) < Math.max(...lines.map(x => x.length))) lines = [nm.slice(0, k), nm.slice(k + 1)]; });
    const long = Math.max(5, ...lines.map(x => x.length));
    let fs = Math.min(n === 1 ? 22 : 17, 118 / long);
    if (n > 1) for (let k = 0; k < 30 && fs > 6; k++) { const inner = 58 - long * .62 * fs / 2; if (lines.length * 1.2 * fs <= inner * s * Math.PI / 180) break; fs *= .93; }
    const txt = at => '<text ' + at + ' text-anchor="middle" dominant-baseline="central" font-size="' + fs.toFixed(1) + '">' +
      lines.map((x, k) => '<tspan x="0" dy="' + (k ? 1.16 : -(lines.length - 1) * .58) + 'em">' + esc(x) + '</tspan>').join('') + '</text>';
    if (n === 1) { out += '<circle r="' + R + '" fill="' + t.c + '"/>' + txt('transform="translate(0 -52)"'); return; }
    out += '<path d="M0 0L' + pt(a0, R) + 'A' + R + ' ' + R + ' 0 ' + (s > 180 ? 1 : 0) + ' 1 ' + pt(a0 + s, R) + 'Z" fill="' + t.c + '"/>' +
      txt('transform="rotate(' + (flip ? mid + 90 : mid - 90).toFixed(2) + ') translate(' + (flip ? -58 : 58) + ' 0)"');
  });
  return out + '<circle r="13" class="hub"/></svg>';
}
function hWheelPanel(W){
  const g = P.game, cands = hCands(W), t = W.pick != null && !P.spinning ? g.teams[W.pick] : null;
  return '<div class="hn-wheel"><div class="hn-wheelbox"><div class="hn-spin" style="transform:rotate(' + W.rot + 'deg)">' + wheelSvg(cands) + '</div>' +
      '<svg class="hn-pointer" viewBox="0 0 40 40" aria-hidden="true"><path d="M5 5h30L20 33z"/></svg></div>' +
    '<p class="hn-pick"' + (t ? ' style="--tc:' + t.c + '"' : '') + ' aria-live="polite">' + (t ? esc(t.name) + '!' : P.spinning ? 'Spinning…' : 'Who will it be?') + '</p>' +
    (W.out.length ? '<p class="hn-out">Tried: ' + esc(W.out.map(i => g.teams[i].name).join(', ')) + '</p>' : '') + '</div>';
}
function hWheelActs(W){
  if (W.pick != null && !P.spinning) return '<button type="button" class="bg-btn wrong" data-a="no">✗ Wrong <kbd>N</kbd></button>' +
    '<button type="button" class="bg-btn right tb-got" data-a="yes">✓ Right +1 <kbd>Y</kbd></button>';
  return '<button type="button" class="bg-btn" data-a="back"' + (P.spinning ? ' disabled' : '') + '>Back <kbd>Esc</kbd></button>' +
    '<button type="button" class="bg-btn solid tb-got" data-a="spin"' + (P.spinning ? ' disabled' : '') + '>🎡 Spin <kbd>Space</kbd></button>';
}
function hSpin(){
  const g = P.game, c = g.cur, W = c && c.wheel; if (!W || P.spinning || W.pick != null || P.endEl || P.flash) return;
  const cands = hCands(W); if (!cands.length) return hNobody();
  const n = cands.length, s = 360 / n, i = Math.floor(Math.random() * n), a = (i + .15 + Math.random() * .7) * s;   // where on the wheel the pointer stops
  const from = W.rot, to = from - (from % 360) + 360 * (reduced() ? 1 : 5) + ((360 - a) % 360), ms = reduced() ? 500 : 4200;
  W.pick = cands[i]; W.rot = to; P.spinning = true; save();   // the pick is saved straight away: a reload shows it
  const card = P.card, spin = card.querySelector('.hn-spin');
  card.querySelectorAll('[data-a=spin],[data-a=back]').forEach(b => { b.disabled = true; });
  const pk = card.querySelector('.hn-pick'); if (pk) pk.textContent = 'Spinning…';
  spin.getBoundingClientRect();
  spin.style.transition = 'transform ' + ms + 'ms cubic-bezier(.12,.7,.12,1)'; spin.style.transform = 'rotate(' + to + 'deg)';
  let last = null;   // a tick each time a name passes the pointer
  const tick = setInterval(() => {
    if (!P || !P.spinning) return clearInterval(tick);
    const m = /matrix\(([^,]+),\s*([^,]+)/.exec(getComputedStyle(spin).transform); if (!m) return;
    const r = (Math.atan2(+m[2], +m[1]) * 180 / Math.PI + 360) % 360, k = Math.floor(((360 - r) % 360) / s);
    if (last !== null && k !== last) sfx('tick'); last = k;
  }, 40);
  setTimeout(() => {
    clearInterval(tick);
    if (!P || P.game !== g) return;
    P.spinning = false;
    if (g.cur !== c) return;
    sfx('surprise'); if (!P.endEl) drawTaboo();
  }, ms + 150);
}
function hWheelResult(right){
  const g = P.game, c = g.cur, W = c && c.wheel; if (!W || W.pick == null || P.spinning || P.flash) return;
  const ti = W.pick, team = g.teams[ti];
  if (right) {
    team.s += 1; g.log.push({k: c.q.k, w: c.q.w, r: 'stole', by: ti, d: 1});
    sfx('right'); tNext(); save(); drawScores({[ti]: 1});
    return hFlash(c.q.w, '+1 · ' + team.name, team.c);
  }
  W.out.push(ti); W.pick = null;
  if (!hCands(W).length) return hNobody();
  sfx('wrong'); save(); drawTaboo();
  setTimeout(() => { if (P && P.game === g && g.cur === c && c.wheel === W && W.pick == null) hSpin(); }, 900);   // "If they can't get it the wheel spins again"
}
function hSummary(card){
  const g = P.game, t = g.teams[g.turn], pts = g.log.filter(x => x.r === 'got').reduce((a, x) => a + x.d, 0);
  const last = g.step === g.teams.length - 1, lastRound = g.round === g.times.length - 1;
  card.innerHTML = '<div class="tb-ready">' +
    '<p class="tb-round">Time\'s up!</p><p class="tb-team" style="--tc:' + t.c + '">' + esc(t.name) + ': ' + plural(pts, 'point') + '</p>' +
    (g.log.length ? '<div class="tb-list">' + g.log.map(x => '<span class="tb-w hn-w ' + x.r + '">' +
        (x.r === 'got' ? '✓ ' + esc(x.w) + ' <b>+' + x.d + '</b>' : x.r === 'stole' ? '🎡 ' + esc(x.w) + ': ' + esc((g.teams[x.by] || {}).name || '') + ' <b>+1</b>' : '– ' + esc(x.w)) +
        '</span>').join('') + '</div><p class="note">To change a score, click the team at the top.</p>' : '<p class="tb-how">No words this turn.</p>') +
    '<button type="button" class="bg-btn solid tb-go" data-go>' + (last ? (lastRound ? 'Final scores' : 'Start round ' + (g.round + 2)) : 'Next team') + ' <kbd>Space</kbd></button></div>';
  card.querySelector('[data-go]').onclick = () => tAdvance();
}
function hKey(e){
  const g = P.game, k = e.key, lk = k.toLowerCase();
  if (P.flash) { if (k === ' ' || k === 'Enter' || k === 'Escape') { e.preventDefault(); P.flash.done(); } return; }
  if (g.stage !== 'play') return tKey(e);
  const W = g.cur && g.cur.wheel;
  if (W) {
    if (k === ' ' || k === 'Enter') { e.preventDefault(); hSpin(); }
    else if (lk === 'y' || lk === 'g') { e.preventDefault(); hWheelResult(true); }
    else if (lk === 'n' || lk === 'x') { e.preventDefault(); hWheelResult(false); }
    else if (k === 'Escape') { e.preventDefault(); hWheelBack(); }
    return;
  }
  if (k === ' ') { e.preventDefault(); tPause(); }
  else if (lk === 'y' || lk === 'g' || k === 'Enter') { e.preventDefault(); hGot(); }
  else if (lk === 'n' || lk === 'h' || lk === 'x') { e.preventDefault(); hHint(); }
  else if (lk === 'w') { e.preventDefault(); hWheel(); }
  else if (lk === 'a') { e.preventDefault(); hShow(); }
}


if (!crosswordBank && !timedWordBank) importPreviewBoard();
addEventListener('hashchange', () => { if (location.hash !== '#main' || P) route(); });
route();
