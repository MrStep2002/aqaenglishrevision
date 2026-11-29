const { readFileSync } = require('node:fs');
const { getTextSettings } = require('../../tools/load-text-banks');
const readCsv = require('../../tools/read-csv');

module.exports = () => {
  const file = getTextSettings('an-inspector-calls').files.crossword;
  const [header, ...rows] = readCsv(readFileSync(file, 'utf8'));
  const clues = rows.filter(row => row.some(Boolean)).map(row => {
    const word = row[header.indexOf('word')];
    const clue = row[header.indexOf('clue')];
    const lv = Number(row[header.indexOf('level')]);
    const match = /^(.*?)\s*(\(\d+(?:[,-]\d+)*\))$/.exec(clue);
    if (!match || ![1, 2, 3].includes(lv)) throw new Error('Check the crossword clue and level for ' + word);
    let offset = 0;
    const display = match[2].slice(1, -1).replace(/\d+/g, n => {
      const start = offset;
      offset += Number(n);
      return word.slice(start, offset);
    }).replaceAll(',', ' ');
    if (offset !== word.length) throw new Error('Check the crossword answer length for ' + word);
    return {L:word.toUpperCase(), w:display, def:match[1], en:match[2], lv};
  });
  return {clues};
};
