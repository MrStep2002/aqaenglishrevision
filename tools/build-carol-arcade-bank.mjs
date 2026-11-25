import { createHash } from 'node:crypto';
import { vocabularyAlternatives } from '../src/assets/js/carol-vocabulary-choices.mjs';

// Each group supplies mutually exclusive options for factual clues that
// already appear in the street game. Keep aliases for one person apart.
const factGroups = [
  'Ebenezer|Jacob|Fred|Bob', 'Scrooge|Marley|Fezziwig|Topper',
  'Tiny Tim|Martha|Peter|Belinda', 'Fan|Belle|Mrs Cratchit',
  'Past|Present|Future', 'Ignorance|Want|Pride', 'Old Joe|Fred|Marley',
  'Dick|Bob|Peter', 'Wilkins|Dilber|Cratchit', 'London|York|Bath',
  'Camden|Kentish|Somers', 'Exchange|Academy|Gallery',
  'Cornhill|Whitehall|Fleet Street', 'churchyard|warehouse|schoolroom',
  'bell|chain|purse|key', 'candle|coal|torch', 'crutch|fiddle|knocker',
  'goose|turkey|duck', 'holly|mistletoe|ivy', 'pudding|gruel|broth',
  'nightcap|waistcoat|ribbon', 'copper|scabbard|cashbox',
  'lighthouse|mine|warehouse', 'apprentice|clerk|undertaker',
  'Christianity|Buddhism|Hinduism', 'Victorian|Georgian|Tudor',
  'hyperbole|allegory|allusion', 'evaluate|interpret|reinforce',
  'mortality|penitence|prosperity', 'salary|pension|rent',
].map(line => line.split('|'));

const contextLevels = new Map([
  ['1843', 1], ['December', 1], ['London', 1], ['Coal', 1], ['26 December', 1],
  ['Kept records', 2], ['Shoe polish', 2], ['Twelve', 2], ['Stave', 2],
  ['Six weeks', 3], ['John Leech', 3], ['Child labour', 3], ['Transportation', 3],
]);
const words = text => text.trim().split(/\s+/u).length;
const key = text => text.trim().toLowerCase();
const shortAnswer = text => text.trim() && words(text) <= 2;
const idFor = text => createHash('sha256').update(text).digest('hex').slice(0, 14);

export function buildCarolArcadeBank({ street, vocabulary, quotes, context }) {
  const rows = [], seen = new Set();
  function add(level, kind, prompt, answer, alternatives) {
    if (words(prompt) > 15 || !shortAnswer(answer)) return;
    const choices = [answer];
    for (const other of alternatives) {
      if (shortAnswer(other) && !choices.some(choice => key(choice) === key(other))) choices.push(other);
      if (choices.length === 3) break;
    }
    const identity = key(prompt);
    if (choices.length !== 3 || seen.has(identity)) return;
    seen.add(identity);
    const sentence = prompt.includes('____') ? prompt.replace('____', '{gap}') : prompt + ' {gap}';
    const explanation = 'Look for ' + (words(answer) === 1 ? 'one word' : 'two words')
      + ' beginning with ' + answer[0].toUpperCase() + '.';
    rows.push({ id: kind + '-' + idFor(identity), level, sentence, answer, choices, explanation });
  }

  for (const row of vocabulary) {
    const alternatives = vocabularyAlternatives(row.word);
    const short = street.find(item => item.level === row.level && key(item.word) === key(row.word) && item.type === 'definition');
    add(row.level, 'word', short?.clue || row.definition, row.word, alternatives);
  }

  // Character entries come first in the source. Show a single clue for
  // each fact/answer at a level, even if the crossword also supplied one.
  const facts = new Set();
  for (const row of street) {
    if (!['character', 'crossword'].includes(row.type)) continue;
    const group = factGroups.find(items => items.includes(row.word));
    const fact = row.level + ':' + row.word;
    if (!group || facts.has(fact) || words(row.clue) > 15) continue;
    facts.add(fact);
    add(row.level, 'fact', row.clue, row.word, group);
  }

  for (const row of quotes) {
    const blank = row.blanks[0];
    if (!blank || words(row.quote) < 3) continue;
    add({ 10: 1, 25: 2, 50: 3 }[row.pool], 'quote', '“' + blank.masked.replace('_____', '____') + '”', blank.answer, blank.choices);
  }
  for (const { question, choices } of context) {
    const level = contextLevels.get(choices[0]);
    if (level) add(level, 'context', question, choices[0], choices.slice(1));
  }
  for (const level of [1, 2, 3]) {
    if (rows.filter(row => row.level === level).length < 6) throw new Error('Christmas Carol arcade level ' + level + ' needs six short clues.');
  }
  return rows;
}
