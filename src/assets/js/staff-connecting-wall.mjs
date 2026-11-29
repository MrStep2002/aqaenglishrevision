// AEA's whole-class Connecting Wall. Each round keeps its shuffled tiles and solved groups.
import { escape as esc, shuffle } from './staff-questions.mjs';

const WALL = ['#1f63c4', '#13804f', '#b35300', '#7343c9'];
const groupOf = tile => Math.floor(tile / 4);
const lower = word => word.toLowerCase();

export function deal(pool, excluded){
  const groups = [], reserved = new Set();
  for (const candidate of shuffle(pool)) {
    if (excluded.has(candidate.id)) continue;
    const all = new Set(candidate.words.map(lower));
    if (groups.some(g => g.words.some(w => all.has(lower(w))))) continue;
    const free = candidate.words.filter(w => !reserved.has(lower(w)));
    if (free.length < 4) continue;
    groups.push({id: candidate.id, name: candidate.name, explanation: candidate.explanation, words: shuffle(free).slice(0, 4)});
    all.forEach(w => reserved.add(w));
    if (groups.length === 4) return {groups, solved: [], order: shuffle([...Array(16).keys()])};
  }
  return null;
}

export function player(board, current, save, draw, chime){
  const sel = new Set();
  let timer;
  function clear(){
    clearTimeout(timer); timer = undefined; sel.clear();
  }

  // Found groups rise to the top in the order they were solved.
  function html(it){
    const rows = [];
    it.solved.forEach((g, k) => rows.push('<div class="st-wrow solved" style="--gc:' + WALL[k] + '">' +
      it.groups[g].words.map(w => '<span class="st-tile solved"><span class="st-ck">' + esc(w) + '</span></span>').join('') +
      '<button type="button" class="st-wname" data-explain="' + g + '" title="Read the connection">' + esc(it.groups[g].name) + '</button></div>'));
    const rest = it.order.filter(t => !it.solved.includes(groupOf(t)));
    for (let r = 0; r < rest.length; r += 4) {
      rows.push('<div class="st-wrow">' + rest.slice(r, r + 4).map(t =>
        '<button type="button" class="st-tile" data-tile="' + t + '" aria-pressed="false"><span class="st-ck">' +
        esc(it.groups[groupOf(t)].words[t % 4]) + '</span></button>').join('') + '</div>');
    }
    return '<div class="st-wall">' + rows.join('') + '</div><div class="st-wacts">' + (it.solved.length < 4
      ? '<button type="button" class="bg-btn small" data-wall="shuffle">Shuffle</button><button type="button" class="bg-btn small" data-wall="next">Show a group</button>'
      : '<button type="button" class="bg-btn small" data-wall="reset">Start the wall again</button>') + '</div>';
  }

  const render = () => { clear(); save(); draw(); };
  function solve(g){
    const {groups, solved} = current();
    solved.push(g);
    if (solved.length === 3) solved.push(groups.findIndex((_, i) => !solved.includes(i)));
    render();
  }

  function pick(button){
    if (timer != null) return;
    const t = +button.dataset.tile;
    if (sel.has(t)) sel.delete(t); else sel.add(t);
    button.classList.toggle('sel', sel.has(t));
    button.setAttribute('aria-pressed', String(sel.has(t)));
    if (sel.size < 4) return;
    const groups = [...sel].map(groupOf);
    timer = setTimeout(() => {
      if (groups.every(g => g === groups[0])) {
        const index = current().solved.length;
        chime('right'); solve(groups[0]);
        const solvedRows = board.querySelectorAll('.st-wrow.solved');
        [...solvedRows].slice(index).forEach(row => row.classList.add('pop'));
        solvedRows[index].querySelector('button').focus({preventScroll:true});
      } else {
        chime('wrong');
        const buttons = board.querySelectorAll('.st-tile.sel');
        buttons.forEach(b => b.classList.add('shake'));
        timer = setTimeout(() => {
          buttons.forEach(b => { b.classList.remove('shake','sel'); b.setAttribute('aria-pressed','false'); });
          clear();
        }, 520);
      }
    }, 260);
  }
  function toggleAll(){
    const round = current();
    round.solved = round.solved.length === 4 ? [] :
      round.solved.concat(round.groups.map((_, i) => i).filter(i => !round.solved.includes(i)));
    render();
  }
  function explain(g){
    const group = current().groups[g], dialog = document.createElement('dialog');
    dialog.className = 'st-wall-note'; dialog.setAttribute('aria-labelledby','st-group-name');
    dialog.innerHTML = '<h2 id="st-group-name">' + esc(group.name) + '</h2><p>' + esc(group.explanation) +
      '</p><form method="dialog"><button class="bg-btn small">Back to the wall</button></form>';
    board.parentElement.appendChild(dialog);
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    dialog.showModal();
  }
  function click(target){
    const button = target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-tile')) return pick(button);
    if (button.hasAttribute('data-explain')) return explain(+button.dataset.explain);
    const round = current();
    switch (button.dataset.wall) {
      case 'next': solve(round.groups.findIndex((_, i) => !round.solved.includes(i))); break;
      case 'reset': round.solved = []; round.order = shuffle(round.order); render(); break;
      case 'shuffle': round.order = shuffle(round.order); render(); break;
    }
  }
  return {html, click, toggleAll, clear};
}
