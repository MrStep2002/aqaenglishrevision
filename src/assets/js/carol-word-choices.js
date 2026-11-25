import { vocabularyAlternatives } from './carol-vocabulary-choices.mjs';

export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function wordChoices(entry, bank) {
  const key = word => word.trim().toLowerCase().replaceAll('’', "'");
  const answer = key(entry.word);
  const related = new Set(vocabularyAlternatives(answer).map(key));
  // A bank can contain many clues for one answer. Only display that answer once.
  const unique = new Map();
  for (const item of bank) {
    const word = key(item.word);
    if (item.level !== entry.level || word === answer
      || (entry.clue && item.clue === entry.clue)) continue;
    if (!unique.has(word)) unique.set(word, item);
  }
  const pool = [...unique.values()];
  const candidates = shuffle(pool.filter(item => related.has(key(item.word))));
  // Newly added CSV entries can play immediately, even before a group is chosen.
  if (candidates.length < 2) candidates.push(...shuffle(pool.filter(item => !related.has(key(item.word)))));
  if (candidates.length < 2) throw new Error('Fog Run needs three different answers at this level.');
  return shuffle([entry, ...candidates.slice(0, 2)]);
}
