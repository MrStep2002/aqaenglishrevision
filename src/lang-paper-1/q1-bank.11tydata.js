const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');
const readCsv = require('../../tools/read-csv');

const folder = path.join(__dirname, 'q1-extracts');
const columns = ['title', 'paragraph', 'question', 'A', 'B', 'C', 'answer', 'explanation'];

const levels = ['lower', 'medium', 'higher'];

function readExtract(file) {
  const [header, ...rows] = readCsv(readFileSync(path.join(folder, file), 'utf8'));
  const hasLevel = header?.at(-1) === 'level';
  const expected = hasLevel ? [...columns, 'level'] : columns;
  if (header?.join(',') !== expected.join(',')) {
    throw new Error(file + ' needs these column headings: ' + expected.join(', '));
  }
  const questions = [];
  let title, paragraph, level;
  for (const [index, row] of rows.entries()) {
    if (row.every(cell => !cell.trim())) continue;
    const [name, text, prompt, a, b, c, key, explanation, rowLevel] = row.map(cell => cell.trim());
    if (!questions.length) {
      title = name;
      paragraph = text;
      level = hasLevel ? rowLevel?.toLowerCase() : 'lower';
    }
    const answer = key?.toUpperCase();
    if (!levels.includes(level) || (rowLevel && rowLevel.toLowerCase() !== level)) {
      throw new Error(file + ', row ' + (index + 2) + ': give the extract one level (lower, medium or higher).');
    }
    if (row.length !== expected.length || !title || !paragraph || (name && name !== title) ||
        (text && text !== paragraph) || !prompt || !a || !b || !c || new Set([a, b, c]).size !== 3 ||
        !['A', 'B', 'C'].includes(answer) || !explanation) {
      throw new Error(file + ', row ' + (index + 2) + ': check the extract, question, three choices, answer letter and explanation.');
    }
    questions.push({ prompt, choices: [a, b, c], answer: answer.charCodeAt(0) - 65, explanation });
  }
  if (questions.length !== 4) throw new Error(file + ' needs four question rows.');
  return { title, paragraph, questions, level };
}

module.exports = function loadQ1Rounds() {
  const files = readdirSync(folder).filter(file => /\.csv$/i.test(file)).sort();
  if (!files.length) throw new Error('Add a practice CSV to ' + folder);
  return { q1Rounds: files.map(readExtract) };
};
