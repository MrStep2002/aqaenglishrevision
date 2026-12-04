import { escape as esc, shuffle, recall, remember } from './staff-questions.mjs';

const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const key = 'gap-fill-paragraphs';
const paragraphs = () => recall(key) || [];
const byId = id => paragraphs().find(row => row.id === id);
const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2);
function saveParagraph(row) {
  const saved = paragraphs(), i = saved.findIndex(other => other.id === row.id);
  if (i < 0) saved.unshift(row); else saved[i] = row;
  remember(key, saved);
}
export function setupFields(selected){
  return '<section class="card st-sec"><h2>The paragraph</h2><div class="field"><label for="o-src">Which paragraph</label>' +
    '<select id="o-src"><option value="bank">From the bank · a different paragraph each time</option>' +
    paragraphs().map(row => '<option value="' + esc(row.id) + '"' + (selected === row.id ? ' selected' : '') + '>' + esc(row.title) + '</option>').join('') +
    '</select></div><p class="note"><a href="#/paragraphs">Your own paragraphs</a> · Choose a paragraph from the bank or type your own, then click the words to make gaps.</p></section>';
}

export function deal(pool, src, excluded){
  const row = src && src !== 'bank' ? byId(src) : shuffle(pool).find(row => !excluded.has(row.id));
  if (!row) return null;
  const parts = gfParts(row.text), gaps = parts.filter(p => p.t === 'g');
  const bank = gaps.map(p => p.s).concat(row.extras).sort((a,b) => a.localeCompare(b, 'en', {sensitivity:'base'}));
  return {id:row.id, parts, gaps, bank, extra:row.extras.length, own:src !== 'bank'};
}
function gfParts(text){
  const out = []; let n = 0;
  String(text || '').split(/\[\[([^\]]*?)\]\]/).forEach((s, i) => { if (i % 2) { const w = s.split('|')[0].trim(); if (w) out.push({t: 'g', s: w, n: ++n}); } else if (s) out.push({t: 's', s}); });
  return out;
}
export function html(it, sub){
  const shownWords = it.parts.filter(p => p.t === 'g' && sub.includes(p.n - 1)).map(p => p.s.toLowerCase());
  const crossed = it.bank.map(w => { const k = shownWords.indexOf(w.toLowerCase()); if (k < 0) return false; shownWords.splice(k, 1); return true; });
  return '<p class="st-t st-para" style="--gw:' + Math.max(5, ...it.parts.filter(p => p.t === 'g').map(p => p.s.length)) + 'ch">' + it.parts.map(p => p.t === 's' ? esc(p.s) : '<button type="button" class="st-gb' + (sub.includes(p.n - 1) ? ' on' : '') + '" data-sub="' + (p.n - 1) + '" aria-label="Gap ' + p.n + (sub.includes(p.n - 1) ? ', ' + esc(p.s) : '') + '" aria-pressed="' + sub.includes(p.n - 1) + '"><i>' + p.n + '</i><span>' + esc(p.s) + '</span></button>').join('') + '</p>' +
    '<div class="st-bank"><span class="st-bl">Word bank</span>' + it.bank.map((w, k) => '<span class="st-bw' + (crossed[k] ? ' used' : '') + '">' + esc(w) + '</span>').join('') + '</div>';
}

export function editor({view, rows, levels, setTitle, select}){
  const levelName = Object.fromEntries(levels);
  function route(path){
    if (path === '#/paragraphs') gfList();
    else if (path === '#/paragraphs/new') gfEdit(null);
    else {
      const id = path.slice('#/paragraphs/'.length);
      if (byId(id)) gfEdit(id); else location.hash = '#/paragraphs';
    }
  }
  const extraWords = [...new Set(rows.flatMap(row => row.extras))];
  function gfPreview(text){ return String(text || '').replace(/\[\[([^\]]*?)\]\]/g, '____').slice(0, 170) + (String(text || '').length > 170 ? '…' : ''); }
  function gfList(){
    setTitle('Gap Fill paragraphs');
    const all = paragraphs();
    view.innerHTML = '<p style="margin:0 0 14px"><a class="backlink" href="#/setup">← Gap Fill</a></p>' +
      '<div class="spread" style="margin-bottom:14px"><p class="note">Your own Gap Fill paragraphs. Each one fills the whole board in a starter.</p><a class="btn" href="#/paragraphs/new">+ New Gap Fill</a></div>' +
      (all.length ? '<div class="bg-list">' + all.map(g => { const n = gfParts(g.text).filter(p => p.t === 'g').length;
        return '<div class="card bg-item" data-id="' + esc(g.id) + '"><h3>' + esc(g.title || 'Untitled') + '</h3><p class="note">' + esc(gfPreview(g.text)) + '</p>' +
          '<p class="note">' + plural(n, 'gap') + ' · ' + plural((g.extras || []).length, 'extra word') + '</p>' +
          '<div class="row"><button class="btn" type="button" data-act="use">Use it in a starter</button><a class="btn small alt" href="#/paragraphs/' + esc(g.id) + '">Change</a>' +
          '<button class="btn small alt" type="button" data-act="copy">Copy</button><button class="btn small alt" type="button" data-act="del">Delete</button></div></div>'; }).join('') + '</div>'
        : '<div class="card narrow"><p class="note">No paragraphs yet. Take one from the bank or type your own, then click the words that should be gaps.</p><div><a class="btn" href="#/paragraphs/new">+ New Gap Fill</a></div></div>') +
      '<p class="note" style="margin-top:16px">Saved in this browser on this computer.</p>';
    view.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const id = b.closest('[data-id]').dataset.id, g = byId(id); if (!g) return;
      if (b.dataset.act === 'use') select(id);
      else if (b.dataset.act === 'copy') { const c = Object.assign(structuredClone(g), {id: uid(), title: (g.title || 'Untitled') + ' (copy)', created: Date.now()}); saveParagraph(c); location.hash = '#/paragraphs/' + c.id; }
      else if (b.dataset.act === 'del') { if (confirm('Delete "' + (g.title || 'Untitled') + '"?')) { remember(key, paragraphs().filter(x => x.id !== id)); gfList(); } }
    });
  }
  // The paragraph as pieces: words (w) the teacher can click, gaps (g), and everything in between (x)
  const WORD_RE = /[A-Za-z0-9À-ÖØ-öø-ÿ]+(?:['’\-][A-Za-z0-9À-ÖØ-öø-ÿ]+)*/g;
  function toSegs(text){
    const out = [];
    String(text || '').split(/\[\[([^\]]*?)\]\]/).forEach((s, i) => {
      if (i % 2) { const w = s.split('|')[0].trim(); if (w) out.push({t: 'g', s: w}); return; }
      let last = 0; s.replace(WORD_RE, (m, at) => { if (at > last) out.push({t: 'x', s: s.slice(last, at)}); out.push({t: 'w', s: m}); last = at + m.length; return m; });
      if (last < s.length) out.push({t: 'x', s: s.slice(last)});
    });
    return out;
  }
  const fromSegs = segs => segs.map(x => x.t === 'g' ? '[[' + x.s + ']]' : x.s).join('');
  function gfEdit(id){
    const old = id ? byId(id) : null;
    if (id && !old) { location.hash = '#/paragraphs'; return; }
    const g = old ? structuredClone(old) : {id: null, title: '', text: '', extras: []};
    setTitle(old ? 'Change: ' + (g.title || 'Gap Fill') : 'New Gap Fill');
    let segs = g.text ? toSegs(g.text) : null, mode = segs ? 'gaps' : 'bank', bank = {levels: [1, 2, 3], find: ''}, sugg = [];
    view.innerHTML = '<p style="margin:0 0 14px"><a class="backlink" href="#/paragraphs">← Gap Fill paragraphs</a></p>' +
      '<div class="card bg-form gf-form">' +
        '<div class="field"><label for="gf-title">Name</label><input type="text" id="gf-title" maxlength="80" placeholder="e.g. Sheila at Milwards" value="' + esc(g.title) + '"></div>' +
        '<section id="gf-text"></section><section id="gf-extras"></section><section id="gf-prev"></section>' +
        '<p class="err" id="gf-err" role="alert" hidden></p>' +
        '<div class="row bg-saveline"><button class="btn" type="button" id="gf-use">Save and use it in a starter</button><button class="btn alt" type="button" id="gf-save">Save</button><a class="btn alt" href="#/paragraphs">Cancel</a></div>' +
      '</div>';
    const $ = s => view.querySelector(s), $$ = s => [...view.querySelectorAll(s)];
    const err = m => { const e = $('#gf-err'); e.textContent = m || ''; e.hidden = !m; if (m) e.scrollIntoView({block: 'center', behavior: 'smooth'}); };
    const nGaps = () => (segs || []).filter(x => x.t === 'g').length;
    const tabs = () => '<div class="gf-tabs" role="tablist"><button type="button" role="tab" data-mode="bank" aria-selected="' + (mode === 'bank') + '">Choose one from the bank</button>' +
      '<button type="button" role="tab" data-mode="type" aria-selected="' + (mode === 'type') + '">Type or paste your own</button></div>';
    const drawText = () => {
      const box = $('#gf-text');
      if (mode === 'gaps' && segs) {
        let n = 0;
        box.innerHTML = '<div class="spread"><h2>Choose the gaps</h2><span class="note" id="gf-n">' + plural(nGaps(), 'gap') + '</span></div>' +
          '<p class="note">Click a word to make it a gap, and click a gap to put the word back. To make a gap of two or more words, hold <kbd>Shift</kbd> and click the word next to a gap.</p>' +
          '<p class="gf-para">' + segs.map((x, i) => x.t === 'w' ? '<button type="button" class="gf-w" data-i="' + i + '">' + esc(x.s) + '</button>'
            : x.t === 'g' ? '<button type="button" class="gf-w gap" data-i="' + i + '"><i>' + (++n) + '</i>' + esc(x.s) + '</button>' : esc(x.s)).join('') + '</p>' +
          '<div class="row"><button class="btn small alt" type="button" id="gf-edit">Change the text</button><button class="btn small alt" type="button" id="gf-none">Take out every gap</button><button class="btn small alt" type="button" id="gf-other">Choose a different paragraph</button></div>';
        $$('.gf-w').forEach(b => b.onclick = e => clickWord(+b.dataset.i, e.shiftKey));
        $('#gf-edit').onclick = () => { mode = 'type'; drawText(); const t = $('#gf-type'); if (t) t.focus(); };
        $('#gf-none').onclick = () => { segs = toSegs(fromSegs(segs).replace(/\[\[([^\]]*?)\]\]/g, '$1')); drawAll(); };
        $('#gf-other').onclick = () => { mode = 'bank'; drawText(); };
        return;
      }
      if (mode === 'type') {
        box.innerHTML = '<h2>The paragraph</h2>' + tabs() +
          '<div class="field"><label for="gf-type">Your paragraph</label><textarea id="gf-type" placeholder="Type or paste a paragraph here.">' + esc(segs ? fromSegs(segs) : '') + '</textarea>' +
          '<span class="note">Words in [[double brackets]] are gaps. You can also choose the gaps on the next step by clicking them.</span></div>' +
          '<div class="row"><button class="btn" type="button" id="gf-next">Next: choose the gaps</button></div>';
        $('#gf-next').onclick = () => { const t = $('#gf-type').value.trim(); if (!t) return err('Type or paste a paragraph first.'); err(''); segs = toSegs(t); mode = 'gaps'; drawAll(); };
      } else {
        box.innerHTML = '<h2>The paragraph</h2>' + tabs() +
          '<div class="gf-bankbar">' +
            '<div class="field"><label for="gf-find">Search</label><input type="text" id="gf-find" placeholder="A word in the title or the text" value="' + esc(bank.find) + '"></div></div>' +
          '<div class="bg-chips" id="gf-levels">' + levels.map(([n, name]) => '<label class="bg-chip"><input type="checkbox" value="' + n + '"' + (bank.levels.includes(n) ? ' checked' : '') + '><span>' + name + '</span></label>').join('') + '</div>' +
          '<div id="gf-results" class="gf-results"><p class="note">Loading the paragraphs…</p></div>';
        $('#gf-find').oninput = () => { bank.find = $('#gf-find').value; drawResults(); };
        $$('#gf-levels input').forEach(i => i.onchange = () => { bank.levels = $$('#gf-levels input:checked').map(x => +x.value); drawResults(); });
        drawResults();
      }
      $$('.gf-tabs [data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; drawText(); });
    };
    const drawResults = (limit = 40) => {
      const box = $('#gf-results');
      const f = bank.find.trim().toLowerCase();
      const matched = rows.filter(r => (r.lv == null || bank.levels.includes(r.lv)) && (!f || (r.title + ' ' + r.text.replace(/\[\[|\]\]/g, '')).toLowerCase().includes(f)));
      box.innerHTML = !matched.length ? '<p class="note">No paragraphs match.</p>'
        : '<p class="note">' + plural(matched.length, 'paragraph') + (matched.length > limit ? ' · showing ' + limit : '') + '. The words underlined are its gaps; you can change them on the next step.</p>' +
          matched.slice(0, limit).map(r => '<div class="gf-res"><div><b>' + esc(r.title || 'Untitled') + '</b> <span class="note">' + (r.lv != null ? levelName[r.lv] : '') + '</span>' +
            '<p>' + esc(r.text).replace(/\[\[([^\]]*?)\]\]/g, '<u>$1</u>') + '</p></div><button class="btn small" type="button" data-id="' + esc(r.id) + '">Use this</button></div>').join('');
      if (matched.length > limit) {
        const more = document.createElement('button');
        more.className = 'btn small alt'; more.type = 'button'; more.textContent = 'Show more paragraphs';
        more.onclick = () => drawResults(limit + 40);
        box.appendChild(more);
      }
      box.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const r = matched.find(x => x.id === b.dataset.id); if (!r) return;
        segs = toSegs(r.text); g.extras = r.extras.slice(); sugg = []; if (!$('#gf-title').value.trim()) $('#gf-title').value = r.title; mode = 'gaps'; err(''); drawAll();
        $('#gf-text').scrollIntoView({block: 'start', behavior: 'smooth'}); });
    };
    const clickWord = (i, shift) => {
      const x = segs[i]; if (!x) return;
      if (x.t === 'g') { segs.splice(i, 1, ...toSegs(x.s)); return drawAll(); }
      if (shift) {   // join with the gap beside it (only spaces between)
        const side = d => { let j = i + d; while (segs[j] && segs[j].t === 'x' && /^\s+$/.test(segs[j].s)) j += d; return segs[j] && segs[j].t === 'g' ? j : -1; };
        const l = side(-1), r = side(1), j = l >= 0 ? l : r;
        if (j >= 0) { const a = Math.min(i, j), b = Math.max(i, j); const s = segs.slice(a, b + 1).map(y => y.s).join(''); segs.splice(a, b - a + 1, {t: 'g', s}); return drawAll(); }
      }
      segs[i] = {t: 'g', s: x.s}; drawAll();
    };
    // Extra words: they go into the word bank but fit no gap
    const drawExtras = () => {
      const box = $('#gf-extras');
      if (!segs) { box.innerHTML = ''; return; }
      box.innerHTML = '<h2>Extra words for the word bank</h2><p class="note">Words that fit no gap, so the last gap isn\'t a giveaway. Two or three is usually enough.</p>' +
        '<div class="gf-chips">' + (g.extras || []).map((w, k) => '<span class="gf-chip">' + esc(w) + '<button type="button" data-k="' + k + '" aria-label="Take out ' + esc(w) + '">×</button></span>').join('') +
          '<span class="gf-add"><input type="text" id="gf-word" maxlength="40" placeholder="Type a word"><button class="btn small" type="button" id="gf-addb">Add</button></span></div>' +
        '<div class="gf-sugg"><span class="note">Suggested extra words</span>' +
          '<span id="gf-slist" class="gf-chips"></span><button class="btn small alt" type="button" id="gf-more">🎲 Others</button></div>';
      box.querySelectorAll('.gf-chip button').forEach(b => b.onclick = () => { g.extras.splice(+b.dataset.k, 1); drawExtras(); drawPrev(); });
      const add = w => { w = String(w || '').trim(); if (!w) return; if ((g.extras || []).some(x => x.toLowerCase() === w.toLowerCase())) return;
        if (segs.some(x => x.t === 'g' && x.s.toLowerCase() === w.toLowerCase())) return err('"' + w + '" is already one of the gaps.');
        err(''); g.extras = (g.extras || []).concat(w); sugg = sugg.filter(x => x.toLowerCase() !== w.toLowerCase()); drawExtras(); drawPrev(); const i = $('#gf-word'); if (i) i.focus(); };
      $('#gf-addb').onclick = () => add($('#gf-word').value);
      $('#gf-word').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add($('#gf-word').value); } };
      $('#gf-more').onclick = () => { sugg = []; drawSugg(add); };
      drawSugg(add);
    };
    // Suggestions: words from the topic, the same kind of word as the gaps (noun, verb…) where the word list says
    const drawSugg = add => {
      const box = $('#gf-slist');
      const taken = new Set(segs.filter(x => x.t === 'g').map(x => x.s.toLowerCase()).concat(g.extras.map(w => w.toLowerCase())));
      sugg = sugg.filter(word => !taken.has(word.toLowerCase()));
      if (!sugg.length) sugg = shuffle(extraWords.filter(word => !taken.has(word.toLowerCase()))).slice(0, 8);
      paint();
      function paint(){ box.innerHTML = sugg.map(w => '<button type="button" class="gf-s">+ ' + esc(w) + '</button>').join('');
        box.querySelectorAll('.gf-s').forEach((b, k) => b.onclick = () => add(sugg[k])); }
    };
    // How it will look on the board
    const drawPrev = () => {
      const box = $('#gf-prev'); if (!segs) { box.innerHTML = ''; return; }
      const text = fromSegs(segs), gp = gfParts(text), bankW = gp.filter(p => p.t === 'g').map(p => p.s).concat(g.extras || []).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
      box.innerHTML = '<h2>On the board</h2><div class="gf-prevbox">' +   // the title names it in your list; the board doesn't show it (9 Nov 2026)
        '<p class="st-para">' + gp.map(p => p.t === 's' ? esc(p.s) : '<span class="st-gb"><i>' + p.n + '</i><span>' + esc(p.s) + '</span></span>').join('') + '</p>' +
        (bankW.length ? '<div class="st-bank"><span class="st-bl">Word bank</span>' + bankW.map(w => '<span class="st-bw">' + esc(w) + '</span>').join('') + '</div>' : '') + '</div>';
    };
    const drawAll = () => { drawText(); drawExtras(); drawPrev(); const n = $('#gf-n'); if (n) n.textContent = plural(nGaps(), 'gap'); };
    $('#gf-title').oninput = () => drawPrev();
    const doSave = () => {
      err('');
      if (mode === 'type') { const t = $('#gf-type').value.trim(); segs = toSegs(t); }
      if (!segs || !fromSegs(segs).trim()) { err('Choose a paragraph from the bank, or type your own.'); return null; }
      if (!nGaps()) { err('Click at least one word to make it a gap.'); return null; }
      if (g.extras.some(w => segs.some(x => x.t === 'g' && x.s.toLowerCase() === w.toLowerCase()))) {
        err('Remove the extra word that is also a gap answer.'); return null;
      }
      const text = fromSegs(segs).trim();
      const out = Object.assign(g, {id: g.id || uid(), title: $('#gf-title').value.trim() || text.replace(/\[\[|\]\]/g, '').split(/\s+/).slice(0, 6).join(' ') + '…', text, created: g.created || Date.now()});

      saveParagraph(out); return out;
    };
    $('#gf-save').onclick = () => { if (doSave()) location.hash = '#/paragraphs'; };
    $('#gf-use').onclick = () => { const s = doSave(); if (s) select(s.id); };
    drawAll();
  }
  return route;
}
