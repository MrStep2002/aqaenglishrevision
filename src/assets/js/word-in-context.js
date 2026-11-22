(() => {
  const launch = document.querySelector('#play-word-in-context');
  const game = document.querySelector('#word-in-context');
  if (!launch || !game) return;

  const prompt = game.querySelector('.quote-prompt');
  const status = game.querySelector('.quote-status');
  const options = game.querySelector('.quote-options');
  const feedback = game.querySelector('.quote-feedback');
  const next = game.querySelector('.quote-next');
  const meter = game.querySelector('meter');
  const percent = game.querySelector('.quote-percent');
  const levels = [...game.querySelectorAll('[data-level]')];
  const items = JSON.parse(game.querySelector('.quiz-bank').textContent);

  let level = 1;
  let deck = [];
  let index = 0;
  let gapIndex = 0;
  let stepToken = 0;
  let answered = false;
  let lastCorrect = false;
  let correctCount = 0;
  let attempts = 0;
  let advanceTimer;

  function shuffle(list) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function renderSentence(resolved) {
    const item = deck[index];
    if (item.gaps.length === 1) {
      const gap = item.gaps[0];
      prompt.textContent = resolved ? item.example
        : item.example.slice(0, gap.start) + '_____' + item.example.slice(gap.start + gap.length);
      return;
    }
    // Keep the sentence in one inline flow inside the shared grid-based prompt.
    const text = document.createElement('span');
    text.className = 'sentence-text';
    let cursor = 0;
    item.gaps.forEach((gap, position) => {
      text.append(item.example.slice(cursor, gap.start));
      const word = document.createElement('span');
      word.className = position < resolved ? 'sentence-answer' : 'sentence-gap';
      word.textContent = position < resolved ? item.example.slice(gap.start, gap.start + gap.length) : '_____';
      if (position >= resolved) {
        word.setAttribute('aria-label', `${position === 0 ? 'First' : 'Second'} missing word`);
        if (position === gapIndex && !answered) {
          word.classList.add('is-active');
          word.setAttribute('aria-current', 'step');
        }
      }
      text.append(word);
      cursor = gap.start + gap.length;
    });
    text.append(item.example.slice(cursor));
    prompt.replaceChildren(text);
  }

  function resetScore() {
    correctCount = 0;
    attempts = 0;
    meter.value = 0;
    percent.textContent = '—';
  }

  function showStep() {
    clearTimeout(advanceTimer);
    const token = ++stepToken;
    answered = false;
    lastCorrect = false;
    feedback.textContent = '';
    next.hidden = true;
    const item = deck[index];
    game.dataset.questionId = item.id;
    game.dataset.level = level;
    game.dataset.gap = gapIndex + 1;
    game.dataset.gaps = item.gaps.length;
    game.dataset.state = 'choosing';
    status.textContent = item.gaps.length === 1
      ? 'Read the whole sentence and choose the word that fits.'
      : `Choose word ${gapIndex + 1} of 2. Read the whole sentence.`;
    prompt.hidden = false;
    renderSentence(gapIndex);
    options.hidden = false;
    options.setAttribute('aria-label', `Choices for word ${gapIndex + 1} of ${item.gaps.length}`);
    options.replaceChildren(...shuffle(item.gaps[gapIndex].choices).map(choice => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choice;
      button.addEventListener('click', () => check(choice, token));
      return button;
    }));
    if (game.open) prompt.focus();
  }

  function showQuestion() {
    gapIndex = 0;
    showStep();
  }

  function startLevel(previousId) {
    deck = shuffle(items.filter(item => item.level === level));
    if (deck.length > 1 && deck[0].id === previousId) {
      [deck[0], deck[1]] = [deck[1], deck[0]];
    }
    index = 0;
    levels.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.level) === level)));
    showQuestion();
  }

  function nextStep() {
    if (!answered) return;
    if (gapIndex + 1 < deck[index].gaps.length) {
      gapIndex += 1;
      showStep();
    } else {
      const previousId = deck[index].id;
      index += 1;
      if (index === deck.length) startLevel(previousId);
      else showQuestion();
    }
  }

  function check(guess, token) {
    if (answered || token !== stepToken) return;
    const item = deck[index];
    const gap = item.gaps[gapIndex];
    const correct = guess === gap.word;
    attempts += 1;
    if (correct) correctCount += 1;
    const accuracy = Math.round(correctCount / attempts * 100);
    meter.value = accuracy;
    percent.textContent = accuracy + '%';
    answered = true;
    lastCorrect = correct;
    game.dataset.state = 'checked';
    renderSentence(gapIndex + 1);
    options.hidden = true;
    const moreWords = gapIndex + 1 < item.gaps.length;
    status.textContent = moreWords ? 'First word completed. Next, choose the second word.' : 'Sentence complete.';
    feedback.textContent = correct
      ? 'Correct! ' + gap.definition
      : `The answer was “${gap.word}”. ${gap.definition}`;
    next.textContent = moreWords ? 'Next word' : 'Next question';
    if (correct) {
      prompt.focus();
      advanceTimer = setTimeout(() => { if (token === stepToken) nextStep(); }, 750);
    } else {
      next.hidden = false;
      next.focus();
    }
  }

  launch.addEventListener('click', () => {
    game.showModal();
    if (!deck.length) startLevel();
    else if (answered) next.focus();
    else prompt.focus();
  });

  game.addEventListener('close', () => {
    clearTimeout(advanceTimer);
    if (answered && lastCorrect) nextStep();
    launch.focus();
  });

  levels.forEach(button => button.addEventListener('click', () => {
    const selected = Number(button.dataset.level);
    if (selected === level) return;
    level = selected;
    resetScore();
    startLevel();
  }));

  next.addEventListener('click', nextStep);
})();
