import { shuffle } from './staff-questions.mjs';

const game = document.querySelector('#paper-two-q1-game');
const part = name => game.querySelector('[data-' + name + ']');
const letters = 'ABCDEFGH';
const required = 4;
const level = part('level');
const choices = part('choices');
const status = part('status');
const check = part('check');
const next = part('next');
const viewButtons = [...game.querySelectorAll('[data-view]')];
const narrow = window.matchMedia('(max-width: 899px)');
const roundsByLevel = new Map();
const decks = new Map();
const lastRound = new Map();

let statements = [];
let passageSpans = [];
let selection = new Set();
let marked = false;

function setView(panel) {
  part('desk').dataset.panel = panel;
  for (const button of viewButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.view === panel));
  }
}

function takeRound() {
  let deck = decks.get(level.value);
  if (!deck?.length) {
    deck = shuffle(roundsByLevel.get(level.value));
    // Finish the pool before repeating a source, including at the cycle boundary.
    if (deck.length > 1 && deck[0] === lastRound.get(level.value)) {
      deck.push(deck.shift());
    }
    decks.set(level.value, deck);
  }
  const round = deck.shift();
  lastRound.set(level.value, round);
  return round;
}

function renderPassage(paragraphs) {
  passageSpans = [];
  const passage = part('passage');
  passage.replaceChildren(...paragraphs.map(paragraph => {
    const block = document.createElement('p');
    for (const [index, text] of paragraph.entries()) {
      const span = document.createElement('span');
      span.textContent = index === 0 ? text : ' ' + text;
      block.append(span);
      passageSpans.push(span);
    }
    return block;
  }));
}

function renderChoices() {
  choices.replaceChildren(...statements.map((statement, index) => {
    const row = document.createElement(marked ? 'button' : 'label');
    row.className = 'p2-q1-statement';
    const letter = document.createElement('span');
    letter.className = 'p2-q1-letter';
    letter.textContent = letters[index];
    const text = document.createElement('span');
    text.className = 'p2-q1-statement-text';
    text.textContent = statement.text;

    if (marked) {
      row.type = 'button';
      row.dataset.index = index;
      row.dataset.verdict = statement.correct ? 'true' : 'false';
      row.dataset.selected = String(selection.has(index));
      row.setAttribute('aria-controls', 'p2-q1-source');
      row.setAttribute('aria-pressed', 'false');

      const picked = document.createElement('span');
      picked.className = 'p2-q1-picked';
      picked.setAttribute('aria-hidden', 'true');
      picked.textContent = selection.has(index) ? '✓' : '';
      const verdict = document.createElement('span');
      verdict.className = 'p2-q1-verdict';
      verdict.textContent = statement.correct ? 'True' : 'False';
      row.append(picked, letter, text, verdict);
    } else {
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'p2-q1-answer';
      input.value = index;
      row.append(input, letter, text);
    }

    return row;
  }));
}

function showRound(moveFocus = false) {
  const round = takeRound();
  statements = shuffle(round.statements);
  selection = new Set();
  marked = false;

  part('title').textContent = round.title;
  part('source-label').textContent = 'Source A · ' + round.genre;
  part('evidence').hidden = true;
  renderPassage(round.paragraphs);
  part('instruction').textContent = 'Tick four statements that are true.';
  part('question-note').textContent = 'Read Source A. [4 marks]';
  status.textContent = '0 of 4 selected';
  check.hidden = false;
  check.disabled = true;
  next.hidden = true;
  renderChoices();
  setView('source');

  if (moveFocus) part('title').focus({ preventScroll: !narrow.matches });
}

choices.addEventListener('change', event => {
  const input = event.target;
  if (marked || input.type !== 'checkbox') return;
  const index = Number(input.value);

  if (input.checked && selection.size >= required) {
    input.checked = false;
    status.textContent = '4 selected. Untick one to change your answer.';
    return;
  }

  if (input.checked) selection.add(index);
  else selection.delete(index);
  status.textContent = selection.size + ' of 4 selected';
  check.disabled = selection.size !== required;
});

part('form').addEventListener('submit', event => {
  event.preventDefault();
  if (marked || selection.size !== required) return;

  marked = true;
  const score = [...selection].filter(index => statements[index].correct).length;
  part('instruction').textContent = 'Check the evidence';
  part('question-note').textContent = 'Select a marked statement to see why it is true or false.';
  status.textContent = score + ' out of 4 correct';
  renderChoices();
  check.hidden = true;
  next.hidden = false;
  next.focus({ preventScroll: true });
});

choices.addEventListener('click', event => {
  const selected = event.target.closest('button[data-index]');
  if (!marked || !selected) return;

  const index = Number(selected.dataset.index);
  const statement = statements[index];
  const [first, last] = statement.evidence;
  passageSpans.forEach((span, i) => span.classList.toggle('is-evidence', i + 1 >= first && i + 1 <= last));
  for (const button of choices.children) {
    button.setAttribute('aria-pressed', String(button === selected));
  }

  part('evidence-ref').textContent = letters[index] + ' · ' + (statement.correct ? 'True' : 'False');
  part('explanation').textContent = statement.explanation;
  const evidence = part('evidence');
  evidence.hidden = false;
  if (narrow.matches) setView('source');
  evidence.focus({ preventScroll: !narrow.matches });
});

for (const button of viewButtons) {
  button.addEventListener('click', () => setView(button.dataset.view));
}
level.addEventListener('change', () => showRound());
next.addEventListener('click', () => showRound(true));

async function load() {
  const loading = part('loading');
  const retry = part('retry');
  retry.hidden = true;
  loading.hidden = false;
  loading.textContent = 'Loading the practice extracts…';

  try {
    const response = await fetch(game.dataset.bank);
    if (!response.ok) throw new Error('Extract bank unavailable');
    const bank = await response.json();

    for (const option of level.options) {
      const pool = bank.filter(round => round.level === option.value);
      if (pool.length) roundsByLevel.set(option.value, pool);
      else option.disabled = true;
    }
    if (!roundsByLevel.has(level.value)) {
      const available = [...level.options].find(option => !option.disabled);
      if (!available) throw new Error('No practice extracts available');
      level.value = available.value;
    }

    showRound();
    loading.hidden = true;
    part('game').hidden = false;
    part('level-control').hidden = false;
  } catch {
    loading.textContent = 'The practice extracts couldn’t be loaded.';
    retry.hidden = false;
  }
}

part('retry').addEventListener('click', load);
load();
