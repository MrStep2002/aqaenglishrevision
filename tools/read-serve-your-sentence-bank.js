const readCsv = require('./read-csv');

const normalise = value => value.trim().toLowerCase();
const singleWord = value => /^\p{L}+(?:[’'-]\p{L}+)*$/u.test(value);

module.exports = function readServeYourSentenceBank(text, { filename = 'Sentence bank' } = {}) {
  const input = text;
  if (typeof input !== 'string') throw new Error(`${filename} needs CSV text.`);
  const [header = [], ...rows] = readCsv(input);
  const columns = header.map(normalise);
  const required = ['id', 'level', 'word', 'example', 'definition', 'wrong1', 'wrong2', 'wrong3',
    'word2', 'wrong2_1', 'wrong2_2', 'wrong2_3', 'definition2'];
  if (required.some(name => !columns.includes(name)) || new Set(columns).size !== columns.length) {
    throw new Error(`${filename} needs unique id, level, example and both sets of word, definition and three wrong-answer columns.`);
  }
  const ids = new Set(), sentences = new Set(), bank = [];
  rows.forEach((row, index) => {
    if (!row.some(value => value.trim())) return;
    const field = name => row[columns.indexOf(name)]?.trim() ?? '';
    const id = field('id'), level = Number(field('level')), example = field('example');
    const label = `${filename} row ${index + 2}${id ? ' (' + id + ')' : ''}`;
    if (!id || ids.has(id) || ![1, 2, 3].includes(level) || !example
      || sentences.has(normalise(example)) || row.slice(columns.length).some(value => value.trim())) {
      throw new Error(`Check ${label}. Use a unique id and sentence and level 1–3, with no extra cells.`);
    }
    if (level === 1 && ['word2', 'wrong2_1', 'wrong2_2', 'wrong2_3', 'definition2', 'focus2'].some(name => field(name))) {
      throw new Error(`Check ${label}. Level 1 has one gap; leave all second-gap cells blank.`);
    }
    const readGap = second => {
      const word = field(second ? 'word2' : 'word');
      const definition = field(second ? 'definition2' : 'definition');
      const choices = [word, ... (second ? ['wrong2_1', 'wrong2_2', 'wrong2_3'] : ['wrong1', 'wrong2', 'wrong3']).map(field)];
      if (!definition || choices.some(value => !singleWord(value)) || new Set(choices.map(normalise)).size !== 4) {
        throw new Error(`Check ${label}, gap ${second ? 2 : 1}. Every gap needs a definition and four distinct single-word choices, including its answer.`);
      }
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const matches = [...example.matchAll(new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, 'giu'))];
      if (matches.length !== 1) {
        throw new Error(`Check ${label}. Each answer must appear exactly once in its example.`);
      }
      return { word, definition, start: matches[0].index, length: matches[0][0].length, choices };
    };
    const gaps = [readGap(false), ...(level === 1 ? [] : [readGap(true)])].sort((a, b) => a.start - b.start);
    if (gaps.length === 2 && (gaps[0].start + gaps[0].length > gaps[1].start
      || gaps[0].choices.map(normalise).sort().join('|') === gaps[1].choices.map(normalise).sort().join('|'))) {
      throw new Error(`Check ${label}. The two gaps must not overlap and must use different sets of choices.`);
    }
    ids.add(id); sentences.add(normalise(example));
    bank.push({ id, level, example, gaps });
  });
  for (const level of [1, 2, 3]) {
    if (!bank.some(item => item.level === level)) throw new Error(`${filename} needs at least one sentence at level ${level}.`);
  }
  return JSON.stringify(bank).replaceAll('<', '\\u003c');
};
