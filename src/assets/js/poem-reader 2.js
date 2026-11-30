const reader = document.querySelector('[data-poem-reader]');
const controls = reader.querySelector('.poem-controls');
const modes = controls.querySelectorAll('[data-mode]');
const phrases = [...reader.querySelectorAll('button.poem-phrase')];
const panel = reader.querySelector('.poem-panel');
const close = panel.querySelector('[data-close]');
const previous = panel.querySelector('[data-previous]');
const next = panel.querySelector('[data-next]');
const navigation = panel.querySelector('nav');
const heading = panel.querySelector('[data-heading]');
const detail = panel.querySelector('[data-detail]');
let selected = null;

function show(phrase) {
  if (selected) selected.setAttribute('aria-pressed', 'false');
  selected = phrase;
  panel.classList.toggle('has-selection', Boolean(phrase));
  close.hidden = navigation.hidden = !phrase;
  if (!phrase) {
    heading.textContent = reader.dataset.view === 'links' ? 'Poem links' : 'Annotations';
    detail.textContent = reader.dataset.view === 'links'
      ? 'Choose an underlined phrase to compare it with another poem.'
      : 'Choose an underlined phrase to read its note.';
    panel.querySelector('[data-line]').textContent = '';
    return;
  }

  phrase.setAttribute('aria-pressed', 'true');
  const row = phrase.closest('.poem-row');
  const note = row.querySelector('[data-note="' + reader.dataset.view + '"]');
  heading.textContent = phrase.textContent;
  panel.querySelector('[data-line]').textContent = 'Line ' + (phrases.indexOf(phrase) + 1);
  detail.replaceChildren(note.content.cloneNode(true));
  const available = phrases.filter(item => !item.disabled);
  previous.disabled = phrase === available[0];
  next.disabled = phrase === available.at(-1);
  panel.scrollTop = 0;

  // Keep the words visible above the phone drawer when opening or stepping through notes.
  if (matchMedia('(max-width: 760px)').matches) {
    const overlap = phrase.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
    if (overlap > -12) window.scrollBy(0, overlap + 12);
  }
}

function setMode(mode) {
  reader.dataset.view = mode;
  for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  for (const phrase of phrases) {
    phrase.disabled = mode === 'plain' || !phrase.closest('.poem-row').querySelector('[data-note="' + mode + '"]');
  }
  panel.hidden = mode === 'plain';
  show(selected && !selected.disabled ? selected : null);
}

for (const button of modes) {
  button.addEventListener('click', () => setMode(reader.dataset.view === button.dataset.mode ? 'plain' : button.dataset.mode));
}
for (const phrase of phrases) phrase.addEventListener('click', () => show(phrase));

function step(direction) {
  const available = phrases.filter(item => !item.disabled);
  const phrase = available[available.indexOf(selected) + direction];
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

controls.hidden = false;
setMode('analysis');
