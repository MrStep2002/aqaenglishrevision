(() => {
  'use strict';
  const reader = document.querySelector('[data-extract-reader]');
  const source = document.getElementById('extract-reader-data');
  if (!reader || !source) return;
  const data = JSON.parse(source.textContent);
  const quotes = new Map(data.quotes.map(quote => [quote.id, quote]));
  const passage = document.getElementById('xr-passage');
  const phrases = [...passage.querySelectorAll('[data-quote]')];
  const title = document.getElementById('xr-question-title');
  const note = document.getElementById('xr-note');
  const margin = document.getElementById('xr-notes');
  const noteFocus = document.getElementById('xr-note-focus');
  const noteStatus = document.getElementById('xr-note-status');
  const noteQuote = document.getElementById('xr-note-quote');
  const noteWhy = document.getElementById('xr-note-why');
  const noteReading = document.getElementById('xr-note-reading');
  const status = reader.querySelector('.xr-status');
  const controls = reader.querySelector('.xr-question-controls');
  const workbar = reader.querySelector('.xr-workbar');
  const highlight = document.getElementById('xr-highlight-selection');
  const clear = document.getElementById('xr-clear-highlights');
  const reveal = document.getElementById('xr-reveal');
  const close = reader.querySelector('.xr-close-note');
  const compact = window.matchMedia('(max-width: 700px)');
  const practices = data.questions.map(() => ({ highlights: [], revealed: false, selected: null }));
  let questionIndex = 0;
  let pendingHighlight = null;
  const practice = () => practices[questionIndex];

  // Character offsets keep students' highlights independent of the annotated
  // phrases. A selection can cross spans or paragraphs, or use other words.
  function offsetsForRange(range) {
    const before = document.createRange();
    before.selectNodeContents(passage);
    before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length;
    return { start, end: start + range.toString().length };
  }
  const quoteRanges = new Map(phrases.map(phrase => {
    const range = document.createRange();
    range.selectNodeContents(phrase);
    return [phrase.dataset.quote, offsetsForRange(range)];
  }));

  function captureSelection() {
    const selection = window.getSelection();
    if (selection && selection.rangeCount && !selection.isCollapsed) {
      const range = selection.getRangeAt(0);
      if (passage.contains(range.startContainer) && passage.contains(range.endContainer)) {
        const offsets = offsetsForRange(range);
        const text = range.toString();
        offsets.start += text.length - text.trimStart().length;
        offsets.end -= text.length - text.trimEnd().length;
        if (offsets.end > offsets.start) {
          pendingHighlight = offsets;
          highlight.disabled = false;
          return;
        }
      }
    }
    // Clicking the button can collapse the browser selection before its click
    // handler runs. Retain the captured offsets while that button has focus.
    if (document.activeElement !== highlight) {
      pendingHighlight = null;
      highlight.disabled = true;
    }
  }

  function mergeHighlights(ranges) {
    const merged = [];
    for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
      const previous = merged[merged.length - 1];
      if (previous && range.start <= previous.end) previous.end = Math.max(previous.end, range.end);
      else merged.push({ ...range });
    }
    return merged;
  }

  function renderHighlights() {
    passage.querySelectorAll('.xr-student-highlight').forEach(mark => mark.replaceWith(...mark.childNodes));
    passage.normalize();
    const walker = document.createTreeWalker(passage, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node;
    let offset = 0;
    while ((node = walker.nextNode())) {
      nodes.push({ node, start: offset, end: offset + node.length });
      offset += node.length;
    }
    for (const item of nodes) {
      const overlapping = practice().highlights.filter(range => range.start < item.end && range.end > item.start);
      if (!overlapping.length) continue;
      const fragment = document.createDocumentFragment();
      const text = item.node.data;
      let cursor = 0;
      for (const range of overlapping) {
        const start = Math.max(range.start, item.start) - item.start;
        const end = Math.min(range.end, item.end) - item.start;
        fragment.append(document.createTextNode(text.slice(cursor, start)));
        const mark = document.createElement('mark');
        mark.className = 'xr-student-highlight';
        mark.textContent = text.slice(start, end);
        fragment.append(mark);
        cursor = end;
      }
      fragment.append(document.createTextNode(text.slice(cursor)));
      item.node.replaceWith(fragment);
    }
  }

  function selectedPhrase() {
    const state = practice();
    if (!state.selected) {
      state.selected = phrases.find(phrase => {
        const quoteRange = quoteRanges.get(phrase.dataset.quote);
        return state.highlights.some(range => range.start < quoteRange.end && range.end > quoteRange.start);
      }) || phrases.find(phrase => data.questions[questionIndex].keyQuotes.includes(phrase.dataset.quote));
    }
    return state.selected;
  }

  function renderNote() {
    const question = data.questions[questionIndex];
    const quote = quotes.get(selectedPhrase().dataset.quote);
    const [why, reading] = quote.notes[question.id];
    noteFocus.textContent = `For the question on ${question.label.toLowerCase()}`;
    noteStatus.textContent = question.keyQuotes.includes(quote.id) ? 'A strong choice' : 'Less useful here';
    noteQuote.textContent = `“${quote.text}”`;
    noteWhy.textContent = why;
    noteReading.textContent = reading;
    note.scrollTop = 0;
  }

  function renderQuestion() {
    const question = data.questions[questionIndex];
    const state = practice();
    reader.dataset.question = question.id;
    reader.classList.toggle('has-recommendations', state.revealed);
    title.textContent = question.text;
    margin.hidden = !state.revealed;
    reveal.textContent = state.revealed ? 'Hide recommendations' : 'Reveal recommendations';
    reveal.setAttribute('aria-expanded', String(state.revealed));
    clear.disabled = state.highlights.length === 0;
    if (state.revealed) renderNote();
    else reader.classList.remove('is-note-open', 'is-margin-note-visible');
    for (const phrase of phrases) {
      const key = state.revealed && question.keyQuotes.includes(phrase.dataset.quote);
      phrase.classList.toggle('is-key', key);
      phrase.classList.toggle('is-selected', state.revealed && phrase === state.selected);
      if (state.revealed) {
        phrase.setAttribute('role', 'button');
        phrase.setAttribute('tabindex', '0');
        phrase.setAttribute('aria-controls', 'xr-note');
        phrase.setAttribute('aria-pressed', String(phrase === state.selected));
        phrase.setAttribute('aria-label', `${phrase.textContent} — ${key ? 'a strong choice' : 'less direct'} for ${question.label.toLowerCase()}. Read annotation.`);
      } else {
        for (const attribute of ['role', 'tabindex', 'aria-controls', 'aria-pressed', 'aria-label']) phrase.removeAttribute(attribute);
      }
    }
  }

  function clearPendingSelection() {
    pendingHighlight = null;
    highlight.disabled = true;
    window.getSelection()?.removeAllRanges();
  }
  document.addEventListener('selectionchange', captureSelection);
  highlight.addEventListener('pointerdown', captureSelection);
  highlight.addEventListener('click', () => {
    if (!pendingHighlight) return;
    practice().highlights = mergeHighlights([...practice().highlights, pendingHighlight]);
    clearPendingSelection();
    renderHighlights();
    renderQuestion();
    status.textContent = 'Your selection is highlighted.';
  });
  clear.addEventListener('click', () => {
    practice().highlights = [];
    clearPendingSelection();
    renderHighlights();
    renderQuestion();
    status.textContent = 'Your highlights for this question have been cleared.';
  });
  reveal.addEventListener('click', () => {
    practice().revealed = !practice().revealed;
    clearPendingSelection();
    renderQuestion();
    if (practice().revealed) reader.classList.add('is-note-open');
    if (practice().revealed && compact.matches) workbar.scrollIntoView({ block: 'start', behavior: 'instant' });
    measureStickyPanels();
    status.textContent = practice().revealed ? 'Recommendations revealed. Your highlights are still shown in yellow.' : 'Recommendations hidden. Your highlights are still shown in yellow.';
  });

  function chooseQuote(phrase) {
    if (!practice().revealed || pendingHighlight) return;
    practice().selected = phrase;
    renderQuestion();
    reader.classList.add('is-note-open');
  }
  for (const phrase of phrases) {
    phrase.addEventListener('click', () => chooseQuote(phrase));
    phrase.addEventListener('keydown', event => {
      if (practice().revealed && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        chooseQuote(phrase);
      }
    });
  }

  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-question-step]');
    if (!button) return;
    clearPendingSelection();
    questionIndex = (questionIndex + Number(button.dataset.questionStep) + data.questions.length) % data.questions.length;
    // Keep their choices for each question, but let them reveal advice afresh.
    practice().revealed = false;
    renderHighlights();
    renderQuestion();
    reader.classList.remove('is-note-open');
    measureStickyPanels();
    status.textContent = `${title.textContent} Recommendations are hidden until you reveal them.`;
  });

  function closeNote(restoreFocus) {
    reader.classList.remove('is-note-open');
    if (restoreFocus && compact.matches && practice().revealed) selectedPhrase().focus({ preventScroll: true });
  }
  close.addEventListener('click', () => closeNote(true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && reader.classList.contains('is-note-open')) closeNote(true);
  });
  compact.addEventListener('change', () => {
    closeNote(false);
    close.hidden = !compact.matches;
  });
  reader.classList.add('is-enhanced');
  controls.hidden = false;
  reader.querySelector('.xr-practice-actions').hidden = false;
  close.hidden = !compact.matches;
  renderQuestion();

  // Measure the question and the practice bar together to keep both above the
  // full-height annotation column.
  const header = document.querySelector('.site-header');
  const questionPanel = reader.querySelector('.xr-question');
  const layout = reader.querySelector('.xr-layout');
  function measureStickyPanels() {
    reader.style.setProperty('--xr-header-height', `${Math.ceil(header.getBoundingClientRect().height)}px`);
    reader.style.setProperty('--xr-question-height', `${Math.ceil(questionPanel.getBoundingClientRect().height)}px`);
    reader.style.setProperty('--xr-workbar-height', `${Math.ceil(workbar.getBoundingClientRect().height)}px`);
    if (compact.matches || !practice().revealed) {
      if (compact.matches) {
        const controlsBottom = Math.max(header.getBoundingClientRect().bottom, workbar.getBoundingClientRect().bottom);
        const available = Math.max(0, Math.min(window.innerHeight * .52, window.innerHeight - controlsBottom - 24));
        reader.style.setProperty('--xr-mobile-note-height', `${Math.floor(available)}px`);
      }
      reader.classList.remove('is-margin-note-visible');
      return;
    }
    const boundary = Math.max(header.getBoundingClientRect().bottom, workbar.getBoundingClientRect().bottom) + 16;
    const column = margin.getBoundingClientRect();
    const top = Math.ceil(Math.max(column.top + parseFloat(getComputedStyle(margin).paddingTop), boundary));
    const height = Math.max(0, window.innerHeight - top - 16);
    reader.style.setProperty('--xr-note-top', `${top}px`);
    reader.style.setProperty('--xr-note-left', `${column.left}px`);
    reader.style.setProperty('--xr-note-width', `${column.width}px`);
    reader.style.setProperty('--xr-note-height', `${height}px`);
    reader.classList.toggle('is-margin-note-visible', height > 0 && layout.getBoundingClientRect().bottom > boundary);
  }
  let measurementPending = false;
  function scheduleMeasurement() {
    if (measurementPending) return;
    measurementPending = true;
    requestAnimationFrame(() => {
      measurementPending = false;
      measureStickyPanels();
    });
  }
  const panelObserver = new ResizeObserver(scheduleMeasurement);
  panelObserver.observe(header);
  panelObserver.observe(questionPanel);
  panelObserver.observe(workbar);
  panelObserver.observe(margin);
  panelObserver.observe(reader.querySelector('.xr-source'));
  window.addEventListener('scroll', scheduleMeasurement, { passive: true });
  window.addEventListener('resize', scheduleMeasurement);
  measureStickyPanels();
})();
