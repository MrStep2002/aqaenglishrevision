(() => {
  const dialog = document.querySelector('.plot-game[data-moments]');
  const launch = document.getElementById('play-plot-order');
  const list = dialog.querySelector('.plot-events');
  const stage = dialog.querySelector('.plot-stage');
  const completed = dialog.querySelector('.plot-completed');
  const feedback = dialog.querySelector('.plot-feedback');
  const next = dialog.querySelector('.plot-new');
  const wrongTimers = new Map();
  let groups;
  let loading = false;
  let answer = [];
  let correctCount = 0;
  let advanceTimer;

  function readMoments(csv) {
    const [header, ...lines] = csv.trim().split(/\r?\n/);
    const column = dialog.dataset.unitColumn;
    const count = Number(dialog.dataset.unitCount);
    if (!/^[a-z]+$/.test(column) || !Number.isInteger(count) || count < 2) throw new Error('Invalid plot configuration');
    if (header !== `order,${column},moment`) throw new Error('Invalid plot CSV header');
    const groups = Array.from({ length: count }, () => []);
    const orders = new Set();
    for (const line of lines) {
      if (!line.trim()) continue;
      const row = /^(\d+),(\d+),"((?:[^"]|"")+)"$/.exec(line);
      if (!row || Number(row[2]) < 1 || Number(row[2]) > count) throw new Error('Invalid plot CSV row');
      const [, order, stave, text] = row;
      const position = Number(order);
      if (orders.has(position)) throw new Error('Duplicate plot order');
      orders.add(position);
      groups[Number(stave) - 1].push({ order: position, text: text.replaceAll('""', '"') });
    }
    if (groups.some(group => group.length === 0)) throw new Error('Missing ' + column);
    return groups;
  }

  function sampleMoments(groups, perUnit = 1, random = Math.random) {
    if (!Number.isInteger(perUnit) || perUnit < 1) throw new Error('Invalid number of plot events per unit');
    return groups.flatMap(group => {
      if (group.length < perUnit) throw new Error('Not enough plot events in each unit');
      const pool = [...group];
      const selected = [];
      for (let i = 0; i < perUnit; i++) {
        const index = Math.floor(random() * pool.length);
        selected.push(pool.splice(index, 1)[0]);
      }
      return selected;
    });
  }

  function clearWrong(button) {
    clearTimeout(wrongTimers.get(button));
    wrongTimers.delete(button);
    button.classList.remove('plot-wrong');
  }

  function clearTimers() {
    clearTimeout(advanceTimer);
    for (const button of wrongTimers.keys()) clearWrong(button);
  }

  function chooseMoment(moment, row, button) {
    if (loading || button.disabled) return;
    clearWrong(button);
    if (moment.order !== answer[correctCount]) {
      // Restart the card's flash if the same incorrect choice is tried again.
      void button.offsetWidth;
      button.classList.add('plot-wrong');
      wrongTimers.set(button, setTimeout(() => clearWrong(button), 900));
      feedback.textContent = 'That event comes later. Choose the earliest event still below.';
      return;
    }

    button.disabled = true;
    completed.append(row);
    completed.hidden = false;
    correctCount++;
    if (correctCount === answer.length) {
      list.hidden = true;
      feedback.textContent = `Correct! All ${answer.length} events are in order.`;
      next.focus({ preventScroll: true });
      advanceTimer = setTimeout(() => {
        if (dialog.open) startRound();
      }, 1000);
    } else {
      feedback.textContent = `Correct — ${correctCount} of ${answer.length} in order. Choose the next event.`;
      list.querySelector('button')?.focus({ preventScroll: true });
    }
  }

  function makeCard(moment) {
    const row = document.createElement('li');
    row.dataset.order = moment.order;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'plot-event';
    const text = document.createElement('span');
    text.textContent = moment.text;
    button.append(text);
    button.addEventListener('click', () => chooseMoment(moment, row, button));
    row.append(button);
    return row;
  }

  function startRound() {
    clearTimers();
    const moments = sampleMoments(groups, Number(dialog.dataset.momentsPerUnit || 1));
    answer = moments.map(moment => moment.order).sort((a, b) => a - b);
    correctCount = 0;
    for (let i = moments.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [moments[i], moments[j]] = [moments[j], moments[i]];
    }
    if (moments.every((moment, index) => moment.order === answer[index])) {
      [moments[0], moments[1]] = [moments[1], moments[0]];
    }
    completed.replaceChildren();
    completed.hidden = true;
    list.replaceChildren(...moments.map(makeCard));
    list.hidden = false;
    stage.scrollTop = 0;
    feedback.textContent = 'Choose the earliest event.';
    list.querySelector('button')?.focus({ preventScroll: true });
  }

  async function loadMoments() {
    loading = true;
    next.disabled = true;
    feedback.textContent = 'Loading plot events…';
    try {
      const response = await fetch(dialog.dataset.moments);
      if (!response.ok) throw new Error('Could not fetch plot events');
      groups = readMoments(await response.text());
      startRound();
    } catch (error) {
      groups = undefined;
      console.error(error);
      feedback.textContent = 'The plot events could not load. Try again.';
    } finally {
      loading = false;
      next.textContent = groups ? 'New round' : 'Try again';
      next.disabled = false;
    }
  }

  launch.addEventListener('click', () => {
    dialog.showModal();
    if (!groups && !loading) loadMoments();
    else if (groups && correctCount === answer.length) startRound();
  });
  next.addEventListener('click', () => {
    if (groups) startRound();
    else if (!loading) loadMoments();
  });
  dialog.addEventListener('close', clearTimers);
})();
