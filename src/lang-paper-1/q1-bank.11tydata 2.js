const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');
const readCsv = require('../../tools/read-csv');

const folder = path.join(__dirname, 'q1-extracts');
const columns = ['title', 'paragraph', 'question', 'A', 'B', 'C', 'answer', 'explanation'];

function readExtract(file) {
  const [header, ...rows] = readCsv(readFileSync(path.join(folder, file), 'utf8'));
  if (header?.join(',') !== columns.join(',')) {
    throw new Error(file + ' needs these column headings: ' + columns.join(', '));
  }
  const questions = [];
  let title, paragraph;
  for (const [index, row] of rows.entries()) {
    if (row.every(cell => !cell.trim())) continue;
    const [name, text, prompt, a, b, c, key, explanation] = row.map(cell => cell.trim());
    if (!questions.length) {
      title = name;
      paragraph = text;
    }
    const answer = key?.toUpperCase();
    if (row.length !== columns.length || !title || !paragraph || (name && name !== title) ||
        (text && text !== paragraph) || !prompt || !a || !b || !c || new Set([a, b, c]).size !== 3 ||
        !['A', 'B', 'C'].includes(answer) || !explanation) {
      throw new Error(file + ', row ' + (index + 2) + ': check the extract, question, three choices, answer letter and explanation.');
    }
    questions.push({ prompt, choices: [a, b, c], answer: answer.charCodeAt(0) - 65, explanation });
  }
  if (questions.length !== 4) throw new Error(file + ' needs four question rows.');
  return { title, paragraph, questions };
}

module.exports = {
  q1Rounds() {
    const files = readdirSync(folder).filter(file => /\.csv$/i.test(file)).sort();
    if (!files.length) throw new Error('Add a practice CSV to ' + folder);
    return files.map(readExtract);
  }
};
