import { mergeHighlights, renderHighlights, selectionOffsets } from './text-highlights.mjs';

const reader = document.querySelector('[data-poem-evidence]');
const passage = reader.querySelector('.poem-evidence-text');
const actions = reader.querySelector('.poem-evidence-actions');
const remove = actions.querySelector('[data-remove-highlight]');
const model = actions.querySelector('[data-show-model]');
const annotation = reader.querySelector('.poem-evidence-note');
const quotation = annotation.querySelector('[data-evidence-quote]');
const explanation = annotation.querySelector('[data-evidence-explanation]');
const fallback = reader.querySelector('[data-evidence-model]');
const notes = new Map([...fallback.querySelectorAll('[data-quote-note]')].map(item => [
  item.dataset.quoteNote, item.querySelector('p').textContent,
]));
const markClass = 'poem-student-highlight';

const highlights = [];
let pendingHighlight = null;
let selectionPointer = null;
let showingModel = false;
let selectedQuote = null;

function showAnnotation(quote) {
  if (selectedQuote === quote) return;
  selectedQuote?.button.setAttribute('aria-pressed', 'false');
  selectedQuote = quote;
  quote.button.setAttribute('aria-pressed', 'true');
  quotation.textContent = '“' + quote.button.textContent + '”';
  explanation.textContent = quote.note;
}

const modelQuotes = [...passage.querySelectorAll('[data-model-quote]')].map(phrase => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'poem-evidence-quote';
  button.textContent = phrase.textContent;
  button.setAttribute('aria-controls', annotation.id);
  button.setAttribute('aria-pressed', 'false');
  const quote = { phrase, button, note: notes.get(phrase.dataset.modelQuote) };
  button.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') showAnnotation(quote);
  });
  button.addEventListener('focus', () => showAnnotation(quote));
  button.addEventListener('click', () => {
    showAnnotation(quote);
    annotation.scrollIntoView({ block: 'nearest' });
  });
  return quote;
});

function rememberHighlight(offsets) {
  if (!offsets) return;
  const covered = mergeHighlights(highlights).some(range => range.start <= offsets.start && range.end >= offsets.end);
  if (!covered) highlights.push(offsets);
}

function renderStudentHighlights() {
  renderHighlights(passage, mergeHighlights(highlights), markClass);
  remove.disabled = !highlights.length;
}

function clearSelection() {
  selectionPointer = null;
  pendingHighlight = null;
  window.getSelection()?.removeAllRanges();
}

document.addEventListener('selectionchange', () => {
  if (showingModel || selectionPointer !== null) return;
  const selection = window.getSelection();
  if (selection?.rangeCount && !selection.isCollapsed) {
    // Keep the native selection visible while touch handles or the keyboard adjust it.
    pendingHighlight = selectionOffsets(passage);
    remove.disabled = !pendingHighlight && !highlights.length;
  } else if (pendingHighlight) {
    rememberHighlight(pendingHighlight);
    pendingHighlight = null;
    renderStudentHighlights();
  }
});

passage.addEventListener('pointerdown', event => {
  if (!showingModel && event.pointerType !== 'touch' && event.button === 0) {
    selectionPointer = event.pointerId;
  }
});

document.addEventListener('pointerup', event => {
  if (selectionPointer !== event.pointerId) return;
  selectionPointer = null;
  const offsets = selectionOffsets(passage);
  if (!offsets && !pendingHighlight) return;
  rememberHighlight(pendingHighlight);
  rememberHighlight(offsets);
  clearSelection();
  renderStudentHighlights();
});

document.addEventListener('pointercancel', event => {
  if (selectionPointer === event.pointerId) selectionPointer = null;
});

remove.addEventListener('click', () => {
  rememberHighlight(selectionOffsets(passage) || pendingHighlight);
  clearSelection();
  highlights.pop();
  renderStudentHighlights();
});

model.addEventListener('click', () => {
  if (!showingModel) rememberHighlight(selectionOffsets(passage) || pendingHighlight);
  showingModel = !showingModel;
  model.setAttribute('aria-pressed', String(showingModel));
  clearSelection();
  annotation.hidden = !showingModel;

  if (showingModel) {
    remove.disabled = true;
    renderHighlights(passage, [], markClass);
    for (const { phrase, button } of modelQuotes) phrase.replaceWith(button);
    showAnnotation(selectedQuote || modelQuotes[0]);
  } else {
    for (const { phrase, button } of modelQuotes) button.replaceWith(phrase);
    renderStudentHighlights();
  }
});

fallback.hidden = true;
actions.hidden = false;
