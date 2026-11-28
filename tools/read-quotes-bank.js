const { readFileSync } = require('node:fs');
const readCsv = require('./read-csv');
const readThemeTags = require('./read-theme-tags');
const { makeTiles } = require('./banks/quoteBuilderBank');
const normalise = value => value.trim().toLowerCase().replaceAll('’', "'").replace(/^enquiry$/u, 'inquiry');
function readQuotes(filename, settings) {
  const [columns, ...rows] = readCsv(readFileSync(filename, 'utf8'));
  if (columns.slice(0,5).join(',') !== 'quote,blanks,themes,characters,pool') throw new Error(`${filename}: invalid quotation header`);
  return rows.filter(row => row.some(value => value.trim())).map((row, index) => {
    const field = name => row[columns.indexOf(name)]?.trim() ?? '';
    const quote = field('quote');
    const pool = Number(field('pool'));
    const location = `${filename} row ${index + 2}`;
    if (/[\r\n]/.test(quote)) throw new Error(`${location}: keep each quotation on one CSV line`);
    const themes = readThemeTags(field('themes'), location, settings.themes);
    const words = [...quote.matchAll(/\p{L}+(?:[’'-]\p{L}+)*/gu)];
    const blanks = field('blanks').split(';').map(group => {
      const choices = group.split('|').map(word => word.trim());
      const answer = choices[0];
      const matches = words.filter(word => normalise(word[0]) === normalise(answer));
      if (choices.length !== 4 || choices.some(word => !word)
        || new Set(choices.map(normalise)).size !== 4 || matches.length !== 1) {
        throw new Error(`${location} needs a unique missing word and four distinct answer choices.`);
      }
      const start = matches[0].index;
      return { answer, choices, masked: quote.slice(0, start) + '_____' + quote.slice(start + matches[0][0].length) };
    });
    if (!quote || ![10, 25, 50].includes(pool)) throw new Error(`${location} needs a quotation pool of 10, 25 or 50.`);
    return { quote, pool, themes, blanks, tiles: makeTiles(quote, field('tile_breaks')) };
  });
}

module.exports = readQuotes;
