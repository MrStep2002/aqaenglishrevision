const reader = document.querySelector('[data-poem-reader]');
const phrases = [...reader.querySelectorAll('button.poem-phrase')];
const panel = reader.querySelector('.poem-panel');
const close = panel.querySelector('[data-close]');
const previous = panel.querySelector('[data-previous]');
const next = panel.querySelector('[data-next]');
const navigation = panel.querySelector('nav');
const heading = panel.querySelector('[data-heading]');
const detail = panel.querySelector('[data-detail]');
const comparisons = panel.querySelector('[data-comparisons]');
const comparisonNotes = panel.querySelector('[data-comparison-notes]');
let selected = null;

function show(phrase) {
  if (selected) selected.setAttribute('aria-pressed', 'false');
  selected = phrase;
  panel.classList.toggle('has-selection', Boolean(phrase));
  close.hidden = navigation.hidden = !phrase;
  comparisons.open = false;
  const row = phrase?.closest('.poem-row');
  const links = row?.querySelector('[data-note="links"]');
  comparisons.hidden = !links;
  comparisonNotes.replaceChildren();
  if (links) comparisonNotes.append(links.content.cloneNode(true));

  if (!phrase) {
    heading.textContent = reader.dataset.annotationHeading || 'Annotations';
    detail.textContent = reader.dataset.readerPrompt || 'Choose an underlined phrase to read its note.';
    panel.querySelector('[data-line]').textContent = '';
    return;
  }

  phrase.setAttribute('aria-pressed', 'true');
  const note = row.querySelector('[data-note="analysis"]');
  heading.textContent = phrase.textContent;
  panel.querySelector('[data-line]').textContent = row.dataset.location || 'Line ' + (phrases.indexOf(phrase) + 1);
  detail.replaceChildren(note.content.cloneNode(true));
  previous.disabled = phrase === phrases[0];
  next.disabled = phrase === phrases.at(-1);
  panel.scrollTop = 0;

  // Keep the words visible above the phone drawer when opening or stepping through notes.
  if (matchMedia('(max-width: 760px)').matches) {
    const overlap = phrase.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
    if (overlap > -12) window.scrollBy(0, overlap + 12);
  }
}

for (const phrase of phrases) {
  phrase.disabled = false;
  phrase.addEventListener('click', () => show(phrase));
}

function step(direction) {
  const phrase = phrases[phrases.indexOf(selected) + direction];
  phrase.focus({preventScroll: true});
  phrase.scrollIntoView({block: 'nearest'});
  show(phrase);
}
previous.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
function dismiss() {
  selected?.focus({preventScroll: true});
  show(null);
}
close.addEventListener('click', dismiss);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && selected) dismiss();
});

document.addEventListener('focusin', event => {
  if (selected && !reader.contains(event.target)) show(null);
});

panel.hidden = false;
show(null);
