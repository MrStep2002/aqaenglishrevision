import { shuffle } from './staff-questions.mjs';

const game = document.querySelector('#paper-two-q3-game');
const part = name => game.querySelector('[data-' + name + ']');
const passage = part('passage');
const clueList = part('clues');
const activePanel = part('active-clue');
const check = part('check');
const next = part('next');
const viewButtons = [...game.querySelectorAll('[data-view]')];
const narrow = window.matchMedia('(max-width: 899px)');

let bank = [];
let deck = [];
let round;
let clues = [];
let clueRows = [];
let phraseButtons = [];
let evidenceButtons = [];
let matches = [];
let activeClue = 0;
let checked = false;

function showView(panel) {
  part('desk').dataset.panel = panel;
  for (const button of viewButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.view === panel));
  }
}

function passageRanges(text, phrases) {
  // Apostrophes, hyphens and decimal points belong to their words.
  const words = [...text.matchAll(/\p{N}+(?:[.,:]\p{N}+)+|[\p{L}\p{M}\p{N}]+(?:['’‐‑-][\p{L}\p{M}\p{N}]+)*/gu)];
  const endOfWord = i => words[i].index + words[i][0].length;
  const afterWord = new Map(words.map((_, i) => [endOfWord(i), i + 1]));
  const groups = [...new Set(phrases.filter(Boolean))].sort((a, b) => b.length - a.length);
  const authoredEnds = words.map(({ index }) => {
    const group = groups.find(value => text.startsWith(value, index) && afterWord.has(index + value.length));
    return group && afterWord.get(index + group.length);
  });

  const ranges = [];
  for (let first = 0; first < words.length;) {
    let next = authoredEnds[first];
    if (next === undefined) {
      // Keep unmarked prose in phrases too. Stop at punctuation or the next authored choice.
      next = first + 1;
      while (next < words.length && authoredEnds[next] === undefined &&
        /^\s+$/u.test(text.slice(endOfWord(next - 1), words[next].index))) next++;

      // Divide a long run evenly so a single word is never stranded at its end.
      const length = next - first;
      next = first + Math.ceil(length / Math.ceil(length / 8));
    }
    ranges.push([words[first].index, endOfWord(next - 1)]);
    first = next;
  }
  return ranges;
}

function renderPassage() {
  const text = round.passage;
  const phrases = [...(round.phrases ?? []), ...clues.map(clue => clue.phrase)];
  const pieces = [];
  let offset = 0;
  phraseButtons = [];
  for (const [start, end] of passageRanges(text, phrases)) {
    const phrase = text.slice(start, end);
    pieces.push(text.slice(offset, start));
    // An inline span lets a single choice wrap like ordinary prose at the end of a line.
    const button = document.createElement('span');
    button.setAttribute('role', 'button');
    button.className = 'p2-q3-phrase';
    button.dataset.phrase = phrase;
    button.textContent = phrase;
    button.tabIndex = phraseButtons.length === 0 ? 0 : -1;
    pieces.push(button);
    phraseButtons.push(button);
    offset = end;
  }
  pieces.push(text.slice(offset));
  passage.replaceChildren(...pieces);
  evidenceButtons = clues.map(clue => phraseButtons.find(button => button.textContent === clue.phrase));
}

function renderClues() {
  clueRows = clues.map(({ analysis }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'p2-q3-clue';
    button.dataset.clue = index;
    button.setAttribute('aria-controls', 'p2-q3-source');

    const number = document.createElement('span');
    number.className = 'p2-q3-clue-number';
    number.textContent = index + 1;

    const text = document.createElement('span');
    text.textContent = analysis;
    button.append(number, text);

    return button;
  });

  clueList.replaceChildren(...clueRows);
}

function update() {
  const highlights = checked ? evidenceButtons : matches;
  for (const button of phraseButtons) {
    const index = highlights.indexOf(button);
    const highlighted = index !== -1;
    if (highlighted) {
      button.dataset.clue = index;
      button.setAttribute('aria-description', (checked ? 'Correct evidence for analysis ' : 'Selected for analysis ') + (index + 1));
    } else {
      delete button.dataset.clue;
      button.removeAttribute('aria-description');
    }
    button.setAttribute('aria-pressed', String(highlighted));
    button.classList.toggle('is-current-match', index === activeClue);
    button.setAttribute('aria-disabled', String(checked));
    if (checked) button.tabIndex = -1;
  }

  let score = 0;
  for (const [index, button] of clueRows.entries()) {
    const match = matches[index];
    const correct = match === evidenceButtons[index];
    if (correct) score++;
    button.setAttribute('aria-pressed', String(index === activeClue));
    button.dataset.result = checked ? (correct ? 'correct' : 'incorrect') : '';
    if (checked) {
      button.setAttribute('aria-description', (correct ? 'Correct. ' : 'Incorrect. ') + 'The evidence is “' + clues[index].phrase + '”.');
    } else if (match) {
      button.setAttribute('aria-description', 'Your match is “' + match.textContent + '”.');
    } else {
      button.removeAttribute('aria-description');
    }
  }

  activePanel.dataset.clue = activeClue;
  activePanel.dataset.result = clueRows[activeClue].dataset.result;
  part('clue-label').textContent = 'Analysis ' + (activeClue + 1) + ' of ' + clues.length;
  part('active-analysis').textContent = clues[activeClue].analysis;
  part('play-help').hidden = checked;
  part('review-help').hidden = !checked;
  const count = matches.filter(Boolean).length;
  part('status').textContent = checked
    ? score + ' out of ' + clues.length + ' correct'
    : count + ' of ' + clues.length + ' matched';
  check.disabled = count !== clues.length;
  check.hidden = checked;
  next.hidden = !checked;
}

function showRound(moveFocus = false) {
  if (deck.length === 0) {
    deck = shuffle(bank);
    if (deck.length > 1 && deck[0] === round) deck.push(deck.shift());
  }
  round = deck.shift();
  clues = shuffle(round.clues);
  matches = Array(clues.length).fill(null);
  activeClue = 0;
  checked = false;

  part('title').textContent = round.title;
  part('source-label').textContent = 'Source A · ' + round.genre;
  renderPassage();
  renderClues();
  showView('source');
  update();
  if (moveFocus) part('title').focus({ preventScroll: !narrow.matches });
}

passage.addEventListener('click', event => {
  const button = event.target.closest('[data-phrase]');
  if (!button || checked) return;

  const owner = matches.indexOf(button);
  if (owner !== -1) {
    matches[owner] = null;
    activeClue = owner;
  } else {
    matches[activeClue] = button;
    const unmatched = matches.indexOf(null);
    if (unmatched !== -1) activeClue = unmatched;
  }
  update();

  if (!matches.includes(null) && narrow.matches) {
    showView('choices');
    check.focus();
  }
});

// Give the paragraph one Tab stop so keyboard users can also reach the analysis cards directly.
passage.addEventListener('focusin', event => {
  if (checked || !event.target.matches('[data-phrase]')) return;
  const previous = passage.querySelector('[tabindex="0"]');
  if (previous) previous.tabIndex = -1;
  event.target.tabIndex = 0;
});

passage.addEventListener('keydown', event => {
  const index = phraseButtons.indexOf(event.target);
  if (index === -1 || checked || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) event.target.click();
    return;
  }
  const last = phraseButtons.length - 1;
  const destination = { ArrowLeft: Math.max(0, index - 1), ArrowRight: Math.min(last, index + 1), Home: 0, End: last }[event.key];
  if (destination === undefined) return;
  event.preventDefault();
  phraseButtons[destination].focus();
});

clueList.addEventListener('click', event => {
  const button = event.target.closest('button[data-clue]');
  if (!button) return;

  activeClue = Number(button.dataset.clue);
  update();
  if (narrow.matches) {
    showView('source');
    part('title').focus();
  }
});

check.addEventListener('click', () => {
  if (checked || matches.includes(null)) return;

  checked = true;
  const missed = matches.findIndex((button, index) => button !== evidenceButtons[index]);
  activeClue = missed === -1 ? 0 : missed;
  update();
  next.focus({ preventScroll: true });
});

next.addEventListener('click', () => showRound(true));
for (const button of viewButtons) {
  button.addEventListener('click', () => showView(button.dataset.view));
}

async function load() {
  const loading = part('loading');
  const retry = part('retry');
  loading.hidden = false;
  loading.textContent = 'Loading the practice extracts…';
  retry.hidden = true;

  try {
    const response = await fetch(game.dataset.bank);
    if (!response.ok) throw new Error('Extract bank unavailable');
    bank = await response.json();
    if (bank.length === 0) throw new Error('No practice extracts available');
    showRound();
    loading.hidden = true;
    part('game').hidden = false;
  } catch {
    loading.textContent = 'The practice extracts couldn’t be loaded.';
    retry.hidden = false;
  }
}

part('retry').addEventListener('click', load);
load();
