const { readFileSync } = require('node:fs');
const readCsv = require('../read-csv');


module.exports = function plotQuizBank(filename, settings = {}) {
  const themes = new Set(Object.keys(settings.themes));
  const unitColumn = settings.plot.plural;
  const [header, ...rows] = readCsv(readFileSync(filename, 'utf8'));
  const columns = header.map(name => name.trim().toLowerCase());
  const required = ['id', 'question', 'answer', 'wrong1', 'wrong2', 'wrong3', 'themes', unitColumn, 'characters'];
  if (required.some(name => !columns.includes(name)) || new Set(columns).size !== columns.length) {
    throw new Error(`${filename} needs unique columns for ${required.join(', ')}.`);
  }

  const ids = new Set();
  const questions = new Set();
  const bank = [];
  rows.forEach((row, index) => {
    if (!row.some(value => value.trim())) return;
    const field = name => row[columns.indexOf(name)]?.trim() ?? '';
    const id = field('id');
    const question = field('question');
    const choices = ['answer', 'wrong1', 'wrong2', 'wrong3'].map(field);
    const themeTags = field('themes').split(';').map(tag => tag.trim());
    const staves = field(unitColumn).split(';').map(stave => stave.trim());
    const characters = field('characters').split(';').map(character => character.trim());
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id) || !question || questions.has(question)
      || choices.some(choice => !choice) || new Set(choices.map(choice => choice.toLowerCase())).size !== 4
      || themeTags.some(tag => !themes.has(tag)) || new Set(themeTags).size !== themeTags.length
      || staves.some(stave => !/^\d+$/.test(stave) || Number(stave) < 1 || Number(stave) > settings.plot.count) || new Set(staves).size !== staves.length
      || characters.some(character => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(character))
      || row.slice(columns.length).some(value => value.trim())) {
      throw new Error(`Check ${filename} row ${index + 2}. It needs a unique ID and question, four different choices and valid theme, ${unitColumn} and character tags.`);
    }
    ids.add(id);
    questions.add(question);
    bank.push({ id, question, choices, themes: themeTags, [unitColumn]: staves, characters, explanation: field('explanation') });
  });
  if (!bank.length) throw new Error(`${filename} needs at least one question.`);
  return JSON.stringify(bank).replaceAll('<', '\\u003c');
};
