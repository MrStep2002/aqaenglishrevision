const game = document.querySelector('#q1-practice');
const part = name => game.querySelector('[data-' + name + ']');
const letters = ['A', 'B', 'C'];
const selectors = [...game.querySelectorAll('[data-levels] button')];
let bank;
let rounds;
let roundIndex = 0;
let questionIndex = 0;
let score = 0;
let marked = false;

function shuffleRounds(previousRound) {
  for (let index = rounds.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [rounds[index], rounds[other]] = [rounds[other], rounds[index]];
  }
  // Avoid repeating the last extract immediately when starting another cycle.
  if (rounds.length > 1 && rounds[0] === previousRound) {
    const other = 1 + Math.floor(Math.random() * (rounds.length - 1));
    [rounds[0], rounds[other]] = [rounds[other], rounds[0]];
  }
}

function showQuestion(moveFocus) {
  const round = rounds[roundIndex];
  const item = round.questions[questionIndex];
  marked = false;
  part('title').textContent = round.title;
  part('passage').textContent = round.paragraph;
  part('step').textContent = 'Question ' + (questionIndex + 1) + ' of 4';
  game.querySelectorAll('.q1-track i').forEach((bar, index) => {
    bar.classList.toggle('filled', index <= questionIndex);
  });
  part('prompt').textContent = item.prompt;
  part('options').replaceChildren();
  for (const [index, choice] of item.choices.entries()) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'q1-practice-answer';
    input.value = String(index);
    input.required = true;
    const letter = document.createElement('span');
    letter.className = 'q1-letter';
    letter.textContent = letters[index];
    label.append(input, letter, document.createTextNode(choice));
    part('options').append(label);
  }
  part('feedback').replaceChildren();
  part('check').hidden = false;
  part('next').hidden = true;
  if (moveFocus) part(questionIndex === 0 ? 'title' : 'prompt').focus();
}

part('question').addEventListener('submit', event => {
  event.preventDefault();
  if (marked) return;
  const selected = part('options').querySelector('input:checked');
  if (!selected) return;
  marked = true;
  const item = rounds[roundIndex].questions[questionIndex];
  const correct = Number(selected.value) === item.answer;
  if (correct) score++;
  const inputs = part('options').querySelectorAll('input');
  for (const input of inputs) input.disabled = true;
  inputs[item.answer].parentElement.classList.add('q1-right');
  const heading = document.createElement('strong');
  heading.textContent = correct ? 'Correct.' : 'Answer ' + letters[item.answer] + ' is correct.';
  part('feedback').append(heading, ' ' + item.explanation);
  const last = questionIndex === 3;
  if (last) {
    const result = document.createElement('strong');
    result.className = 'q1-result';
    result.textContent = 'Your score: ' + score + ' out of 4';
    part('feedback').append(result);
  }
  part('check').hidden = true;
  part('next').textContent = last ? (roundIndex + 1 < rounds.length ? 'Next extract' : 'Play again') : 'Next question';
  part('next').hidden = false;
  part('next').focus({ preventScroll: true });
});

part('next').addEventListener('click', () => {
  if (!marked) return;
  if (++questionIndex === 4) {
    questionIndex = 0;
    score = 0;
    const previousRound = rounds[roundIndex];
    roundIndex++;
    if (roundIndex === rounds.length) {
      shuffleRounds(previousRound);
      roundIndex = 0;
    }
  }
  showQuestion(true);
});

function startLevel(level) {
  rounds = bank.filter(round => round.level === level);
  shuffleRounds();
  roundIndex = 0;
  questionIndex = 0;
  score = 0;
  for (const button of selectors) button.setAttribute('aria-pressed', String(button.value === level));
  showQuestion(false);
}

for (const selector of selectors) {
  selector.addEventListener('click', () => {
    if (selector.getAttribute('aria-pressed') !== 'true') startLevel(selector.value);
  });
}

async function start() {
  part('loading').hidden = false;
  try {
    const response = await fetch('/lang-paper-1/q1-extracts/bank.json');
    if (!response.ok) throw new Error('Extract bank unavailable');
    bank = await response.json();
    for (const selector of selectors) {
      selector.disabled = !bank.some(round => round.level === selector.value);
    }
    const initial = selectors.find(selector => selector.getAttribute('aria-pressed') === 'true' && !selector.disabled)
      || selectors.find(selector => !selector.disabled);
    if (!initial) throw new Error('No practice levels available');
    startLevel(initial.value);
    part('loading').hidden = true;
    part('panels').hidden = false;
    part('levels').hidden = false;
  } catch {
    part('loading').textContent = 'The practice extract couldn’t load. ';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Try again';
    retry.addEventListener('click', () => {
      part('loading').textContent = 'Loading the practice extract…';
      start();
    }, { once: true });
    part('loading').append(retry);
  }
}
start();
