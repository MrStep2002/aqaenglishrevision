const { readFileSync } = require('node:fs');
const path = require('node:path');
const readCsv = require('../../tools/read-csv');
const readQuotes = require('../../tools/read-quotes-bank');
const { getTextSettings, loadTextBanks } = require('../../tools/load-text-banks');

function records(file) {
  const [header, ...rows] = readCsv(readFileSync(file, 'utf8'));
  return rows.filter(row => row.some(value => value.trim())).map(row =>
    Object.fromEntries(header.map((name, i) => [name, row[i]?.trim()])));
}

function judgements(file, positive, negative) {
  const levels = ['Foundation', 'Intermediate', 'Advanced'];
  return records(file).map(({id, level, statement, answer, explanation, correction}) => {
    if (!id || !statement || !explanation || !levels.includes(level) || ![positive, negative].includes(answer)
        || (answer === 'WRONG' && !correction)) throw new Error(file + ': invalid question ' + id);
    return {key: id, lv: levels.indexOf(level) + 1, s: statement, a: answer === positive ? 0 : 1, why: explanation, fix: correction};
  });
}

module.exports = async () => {
  const settings = getTextSettings('an-inspector-calls');
  const {files} = settings;
  const directory = path.dirname(files.quotes);
  const banks = await loadTextBanks(settings.text);
  const speakers = new Map(records(files.quotes).map(row => [row.quote, row.voice]));
  const quotes = readQuotes(files.quotes, settings).map(({quote, pool, blanks}) => ({
    key: 'quote|' + quote, quote, voice: speakers.get(quote), blanks, lv: [10, 25, 50].indexOf(pool) + 1
  }));
  const questions = rows => rows.map(({question, choices}) => ({key: 'quiz|' + question, s: question, choices}));
  return {boardBank: {
    rw: judgements(path.join(directory, 'right-wrong.csv'), 'RIGHT', 'WRONG'),
    tf: judgements(path.join(directory, 'true-false.csv'), 'TRUE', 'FALSE'),
    quotes,
    vocabulary: JSON.parse(banks.vocabularyBank).map(({word, definition, level}) => ({
      key: 'word|' + word, lv: level, w: word, def: definition
    })),
    question: questions(JSON.parse(banks.plotQuizBank)),
    gk: questions(JSON.parse(readFileSync(files.context, 'utf8')))
  }};
};
