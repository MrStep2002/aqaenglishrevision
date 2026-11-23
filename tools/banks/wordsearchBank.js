const { readFileSync } = require('node:fs');
const readCsv = require('../read-csv');

module.exports = function wordsearchBank(filename, levels = [1]) {
  if (!Array.isArray(levels) || !levels.length || new Set(levels).size !== levels.length
    || levels.some(level => ![1, 2, 3].includes(level))) {
    throw new Error(`${filename}: Wordsearch source levels must be distinct numbers from 1 to 3.`);
  }
  const selectedLevels = new Set(levels.map(String));
  const [header, ...rows] = readCsv(readFileSync(filename, 'utf8'));
  const columns = header.map(name => name.trim().toLowerCase());
  if (!columns.includes('word') || !columns.includes('level')) {
    throw new Error(`${filename} needs word and level columns for Wordsearch.`);
  }
  const words = new Set();
  rows.forEach((row, index) => {
    if (!selectedLevels.has(row[columns.indexOf('level')]?.trim())) return;
    const word = row[columns.indexOf('word')]?.trim() || '';
    if (!/^[a-z]{2,}$/i.test(word)) throw new Error(`Check crossword row ${index + 2}: Wordsearch needs a letters-only word from the selected source levels.`);
    if (word.length <= 10) words.add(word.toUpperCase());
  });
  if (words.size < 8) throw new Error('Wordsearch needs at least eight crossword words with 2–10 letters from the selected source levels.');
  return JSON.stringify([...words]);
};
