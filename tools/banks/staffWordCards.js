const { readFileSync } = require('node:fs');
const { join, dirname } = require('node:path');
const readCsv = require('../read-csv');
const { getTextSettings } = require('../load-text-banks');
const vocabularyBank = require('./vocabularyBank');

module.exports = function staffWordCards(makeCard) {
  const vocabFile = getTextSettings('an-inspector-calls').files.vocabulary;
  const vocabulary = JSON.parse(vocabularyBank(vocabFile));
  const byWord = new Map(vocabulary.map(entry => [entry.word.toLowerCase(), entry]));
  const filename = join(dirname(vocabFile), 'staff-dont-say-it.csv');
  const [header, ...rows] = readCsv(readFileSync(filename, 'utf8'));
  if (header.join(',') !== 'word,taboo1,taboo2,taboo3,taboo4,hint') {
    throw new Error('Check the column headings in ' + filename);
  }
  const seen = new Set();
  const cards = rows.filter(row => row.some(cell => cell.trim())).map((row, i) => {
    const [key, ...fields] = row.map(cell => cell.trim());
    const entry = byWord.get(key.toLowerCase());
    const taboo = fields.slice(0, 4);
    const hint = fields[4];
    if (!entry || seen.has(entry.word) || fields.length !== 5 || !hint || taboo.some(word => !word)
        || new Set([key, ...taboo].map(word => word.toLowerCase())).size !== 5) {
      throw new Error('Check the vocabulary word, four forbidden words and hint on row ' + (i + 2) + ' of ' + filename);
    }
    seen.add(entry.word);
    return {k: entry.word, w: entry.word, lv: entry.level, ...makeCard(entry, taboo, hint)};
  });
  return {cards};
};
