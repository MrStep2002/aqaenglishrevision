import { createSavedClueDraw } from './brumley-enquiry-core.mjs?v=5';
import { STEP_MS, MarleySnake, SnakeMotion } from './marley-snake.mjs?v=2';
import { createChainPainter } from './marley-snake-art.mjs?v=2';

const dialog = document.getElementById('marleys-chain-breaker');
const launcher = document.getElementById('play-marleys-chain-breaker');
if (dialog && launcher) initialise();

function initialise() {
  const find = selector => dialog.querySelector(selector);
  const well = find('.cb-boardwell'), board = find('.cb-board'), canvas = find('.cb-scene');
  const wordLayer = find('.cb-words'), feedback = find('.cb-feedback'), ready = find('.cb-ready');
  const levels = [...dialog.querySelectorAll('[data-level]')];
  const bank = JSON.parse(find('.cb-data').textContent);
  const draw = createSavedClueDraw(bank, 'aqa:marleys-chain-breaker:clue-cycle:v1');
  const paint = createChainPainter(canvas);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const keyDirections = {arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right'};
  let snake, motion, level = 1, mode = 'intro', frame = 0, winAt = 0;
  let burst = null, swipe = null;

  function setMode(value) {
    mode = value;
    dialog.dataset.phase = value;
    find('.cb-intro').hidden = value !== 'intro';
    find('.cb-round').hidden = value !== 'play' && value !== 'paused';
    find('.cb-round').inert = value === 'paused';
    find('.cb-paused').hidden = value !== 'paused';
    find('.cb-result').hidden = value !== 'complete';
    find('.cb-pause').hidden = value !== 'play';
    dialog.scrollTop = 0;
  }

  function say(text, kind = '') {
    feedback.textContent = text;
    feedback.dataset.kind = kind;
  }

  function showClue() {
    const sentence = snake.clue.sentence, clue = find('.cb-clue');
    if (sentence.endsWith(' {gap}')) {
      clue.textContent = sentence.slice(0, -6);
    } else {
      const [before, after] = sentence.split('{gap}');
      const gap = document.createElement('mark');
      gap.textContent = '…';
      gap.setAttribute('aria-label', 'missing word');
      clue.replaceChildren(before, gap, after);
    }
  }

  function showWords() {
    wordLayer.replaceChildren(...snake.pickups.map(tile => {
      const label = document.createElement('span');
      label.className = 'cb-word';
      label.setAttribute('role', 'listitem');
      label.setAttribute('aria-label', tile.word + ', row ' + (tile.y + 1) + ', columns ' + (tile.x + 1) + ' to ' + (tile.x + tile.width));
      label.textContent = tile.word;
      label.style.gridColumn = (tile.x + 1) + ' / span ' + tile.width;
      label.style.gridRow = String(tile.y + 1);
      return label;
    }));
  }

  function showCount() {
    const count = snake.itemCount;
    find('.cb-length').textContent = count + (count === 1 ? ' item' : ' items') + ' on chain';
  }

  function showPosition() {
    const {x, y} = snake.body[0];
    canvas.setAttribute('aria-label', 'Marley at column ' + (x + 1) + ', row ' + (y + 1) + ', facing ' + snake.direction + '.');
  }

  function resize() {
    if (!snake || find('.cb-round').hidden) return;
    const cell = Math.min(well.clientWidth / snake.columns, well.clientHeight / snake.rows);
    if (cell <= 0) return;
    const width = cell * snake.columns, height = cell * snake.rows;
    board.style.width = width + 'px';
    board.style.height = height + 'px';
    board.style.setProperty('--cell', cell + 'px');
    board.style.setProperty('--cols', snake.columns);
    board.style.setProperty('--rows', snake.rows);
    const pixelRatio = Math.min(devicePixelRatio || 1, 2);
    const pixelsWide = Math.round(width * pixelRatio), pixelsHigh = Math.round(height * pixelRatio);
    if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
    if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
    render(performance.now());
  }

  function stopFrames() {
    cancelAnimationFrame(frame);
    frame = 0;
    burst = swipe = null;
  }

  function startingBoard() {
    if (matchMedia('(max-width: 680px) and (orientation: portrait)').matches) {
      if (innerHeight <= 620) return {columns: 14, rows: 10};
      // Reserve space for the clue and controls, then use the taller screen for play.
      const fittingRows = Math.round(12 * (innerHeight - 280) / (innerWidth - 20));
      return {columns: 12, rows: Math.max(12, Math.min(16, fittingRows))};
    }
    if (matchMedia('(max-height: 540px) and (orientation: landscape)').matches) return {columns: 20, rows: 10};
    return {};
  }

  function start(chosenLevel) {
    stopFrames(); level = chosenLevel; winAt = 0;
    snake = new MarleySnake(() => draw(level, 1)[0], Math.random, startingBoard());
    motion = new SnakeMotion(snake, STEP_MS[level - 1]);
    const button = levels[level - 1];
    find('.cb-level-name').textContent = button.querySelector('strong').textContent + ' · ' + button.querySelector('small').textContent;
    find('.cb-pause').disabled = false;
    setMode('play');
    showCount(); showClue(); showWords(); showPosition(); resize();
    say('Steer through the word that fits.');
    ready.textContent = 'Choose a direction to set off.';
    ready.style.visibility = '';
    board.focus({preventScroll: true});
  }

  function menu() {
    stopFrames(); snake = motion = null;
    setMode('intro');
    if (dialog.open) levels[level - 1].focus({preventScroll: true});
  }

  function finish() {
    stopFrames(); setMode('complete');
    const extra = snake.penalties;
    find('.cb-summary').textContent = extra
      ? 'You collected ' + snake.history.length + ' right words and shed all five starting items plus ' + extra + ' extra.'
      : 'Five right words broke all five items. A clean run!';
    const review = find('.cb-review');
    review.open = false;
    review.querySelector('ol').replaceChildren(...snake.history.map(clue => {
      const li = document.createElement('li'), answer = document.createElement('strong');
      const [before, after] = clue.sentence.split('{gap}');
      answer.textContent = clue.answer;
      li.append(before, answer, after);
      return li;
    }));
    find('#cb-result-title').focus({preventScroll: true});
  }

  function arrive(event, now) {
    showPosition();
    if (event.kind === 'move') return;
    showWords(); showCount();
    ready.textContent = 'Steer when you’re ready.';
    ready.style.visibility = '';
    switch (event.kind) {
      case 'right':
        if (!reducedMotion.matches) burst = {cell: event.releasedAt, start: now};
        say('“' + event.word + '” freed the ' + event.item + '.');
        if (snake.won) {
          ready.textContent = '';
          find('.cb-pause').disabled = true;
          winAt = now + (reducedMotion.matches ? 120 : 450);
        } else showClue();
        break;
      case 'wrong':
        say('“' + event.word + '” adds a ' + event.item + '. Try another word.', 'penalty');
        break;
      case 'wall':
      case 'self':
        say((event.kind === 'wall' ? 'Hit the wall.' : 'Hit your chain.') + ' One ' + event.item + ' added.', 'penalty');
        break;
    }
  }

  function render(now) {
    if (burst && now - burst.start >= 410) burst = null;
    const spark = burst && {cell: burst.cell, progress: Math.max(0, (now - burst.start) / 410)};
    paint(snake, motion.centres(), spark);
  }

  function animate(now) {
    frame = 0;
    if (mode !== 'play') return;
    const oldRows = snake.rows;
    const event = motion.update(now);
    if (event) arrive(event, now);
    if (oldRows !== snake.rows) resize();
    else render(now);
    if (snake.won && now >= winAt) { finish(); return; }
    if (snake.moving || burst || snake.won) frame = requestAnimationFrame(animate);
  }

  function steer(direction) {
    if (mode !== 'play' || snake.won) return;
    const starting = !snake.moving;
    if (!motion.steer(direction, performance.now())) {
      if (starting) ready.textContent = 'Choose a direction away from the item behind Marley.';
      return;
    }
    if (starting) {
      ready.style.visibility = 'hidden';
      showPosition();
      if (!frame) frame = requestAnimationFrame(animate);
    }
  }

  function pause() {
    if (mode !== 'play' || snake.won) return;
    stopFrames(); setMode('paused'); render(performance.now());
    find('.cb-resume').focus({preventScroll: true});
  }

  function resume() {
    if (mode !== 'paused') return;
    setMode('play'); resize();
    motion.resume(performance.now());
    if (snake.moving) frame = requestAnimationFrame(animate);
    board.focus({preventScroll: true});
  }

  document.addEventListener('keydown', event => {
    if (!dialog.open || event.altKey || event.metaKey || event.ctrlKey) return;
    const key = event.key.toLowerCase();
    if (key === 'p') {
      event.preventDefault();
      if (!event.repeat) { if (mode === 'paused') resume(); else pause(); }
    } else if (mode === 'play' && Object.hasOwn(keyDirections, key)) {
      event.preventDefault();
      if (!event.repeat) steer(keyDirections[key]);
    }
  });
  dialog.querySelectorAll('[data-dir]').forEach(button => {
    button.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      steer(button.dataset.dir);
    });
    // Keyboard and assistive technology can activate the button without a pointer.
    button.addEventListener('click', event => { if (event.detail === 0) steer(button.dataset.dir); });
  });

  board.addEventListener('pointerdown', event => {
    if (mode !== 'play' || !event.isPrimary || event.button !== 0) return;
    event.preventDefault(); board.focus({preventScroll: true});
    swipe = {id: event.pointerId, x: event.clientX, y: event.clientY, lastDirection: null};
    board.setPointerCapture(event.pointerId);
  });
  function swipeTurn(event) {
    if (!swipe || swipe.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
    const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (direction !== swipe.lastDirection) steer(direction);
    swipe.lastDirection = direction;
    swipe.x = event.clientX; swipe.y = event.clientY;
  }
  board.addEventListener('pointermove', swipeTurn);
  board.addEventListener('pointerup', event => { swipeTurn(event); swipe = null; });
  board.addEventListener('lostpointercapture', () => { swipe = null; });

  levels.forEach(button => button.addEventListener('click', () => start(Number(button.dataset.level))));
  find('.cb-pause').addEventListener('click', pause);
  find('.cb-resume').addEventListener('click', resume);
  dialog.querySelectorAll('.cb-menu').forEach(button => button.addEventListener('click', menu));
  find('.cb-again').addEventListener('click', () => start(level));
  document.addEventListener('visibilitychange', () => { if (document.hidden && snake?.moving) pause(); });
  window.addEventListener('blur', () => { if (snake?.moving) pause(); });
  new ResizeObserver(resize).observe(well);
  launcher.addEventListener('click', () => { if (!dialog.open) { dialog.showModal(); menu(); } });
  dialog.addEventListener('close', menu);
}
