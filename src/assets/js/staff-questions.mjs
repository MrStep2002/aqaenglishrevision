export const types = {
  plot: { label: 'Plot', instruction: 'Choose the correct answer.', count: 4 },
  context: { label: 'Context', instruction: 'Choose the correct answer.', count: 3 },
  quote: { label: 'Quotation gaps', instruction: 'Complete each quotation using one of the words given.', count: 3 },
  vocabulary: { label: 'Vocabulary', instruction: 'Match each definition to a word in the box. Use each word once.', count: 5 },
  analysis: { label: 'Analysis gaps', instruction: 'Complete each paragraph with words from its box. Two words are extra.', count: 1 }
};
export const $ = id => document.getElementById(id);
export const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function loadBank() {
  const response = await fetch('/assets/data/staff-room/inspector.json');
  if (!response.ok) throw new Error('Question bank unavailable');
  return response.json();
}

export function pool(bank, type, level) {
  return bank[type].filter(row => !level || !row.level ||
    (type === 'quote' ? row.level <= level : row.level === level));
}

// Freeze option order when a question is dealt so every view and export agrees.
export function deal(row, type, candidates, board = false) {
  let choices = row.choices || [];
  if (board && type === 'vocabulary') {
    const others = candidates.filter(item => item.answer !== row.answer && item.prompt !== row.prompt);
    choices = [row.answer, ...shuffle(others).slice(0, 3).map(item => item.answer)];
  }
  return { ...row, choices: shuffle(choices), type };
}

export function recall(key) {
  try { return JSON.parse(localStorage.getItem('aqa:staff:v1:' + key)); }
  catch { return null; }
}
export function remember(key, value) {
  try { localStorage.setItem('aqa:staff:v1:' + key, JSON.stringify(value)); }
  catch { /* The current session also works with browser storage disabled. */ }
}

export function loadError() {
  $('status').innerHTML = 'The questions could not be loaded. <button type="button">Try again</button>';
  $('status').querySelector('button').onclick = () => location.reload();
}
