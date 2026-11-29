const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { getTextSettings, loadTextBanks } = require('../../tools/load-text-banks');
const readQuotes = require('../../tools/read-quotes-bank');

const levels = ['Foundation', 'Intermediate', 'Advanced'];

// Keep the text and gap positions from the checked AQA banks together.
function parts(text, gaps) {
  let offset = 0;
  const result = [];
  for (const [i, gap] of gaps.entries()) {
    result.push(text.slice(offset, gap.start), {g: i});
    offset = gap.start + (gap.length ?? gap.answer.length);
  }
  return [...result, text.slice(offset)];
}

function choice(row) {
  const [ans, ...wrong] = row.choices;
  return {q: row.question, ans, wrong, why: row.explanation || ''};
}

module.exports = async function () {
  const settings = getTextSettings('an-inspector-calls');
  const bank = await loadTextBanks(settings.text);
  const quotes = readQuotes(settings.files.quotes, settings);
  const quoteLevel = q => [10, 25, 50].indexOf(q.pool) + 1;
  const vocabulary = JSON.parse(bank.vocabularyBank).map(v => ({w:v.word, full:v.word, def:v.definition, lv:v.level}));
  const questions = {
    question: JSON.parse(bank.plotQuizBank).map(choice),
    gk: JSON.parse(readFileSync(settings.files.context, 'utf8')).map(choice),
    gap: quotes.map(q => {
      const blank = q.blanks[0];
      return {s: blank.masked.replace(/_{3,}/, '___'), ans:blank.answer, wrong:blank.choices.slice(1), why:q.quote, lv:quoteLevel(q)};
    }),
    build: quotes.filter(q => q.tiles.length > 1).map(q => ({tiles:q.tiles, decoys:[], alt:[], lv:quoteLevel(q)})),
    match: vocabulary,
    read: JSON.parse(bank.analysisGapsBanks.essays).map(q => ({
      parts:parts(q.analysis, q.gaps), gaps:q.gaps.map(g => ({ans:g.answer})), extras:q.extras, lv:levels.indexOf(q.level) + 1
    })),
    wform: JSON.parse(bank.wordFormationBank).map(q => ({
      parts:parts(q.analysis, q.forms), gaps:q.forms.map(g => ({stem:g.stem.toUpperCase(), ans:[g.answer, ...(g.alternatives || [])]})),
      lv:levels.indexOf(q.level) + 1
    })),
    wchoice: JSON.parse(bank.serveYourSentenceBank).map(q => ({
      parts:parts(q.example, q.gaps), gaps:q.gaps.map(g => ({opts:[g.word, ...g.choices.filter(w => w !== g.word)]})), lv:q.level
    }))
  };
  // A saved deal survives row reordering. Revised questions are dealt afresh.
  for (const rows of Object.values(questions)) {
    for (const row of rows) row.id = createHash('sha256').update(JSON.stringify(row)).digest('hex').slice(0, 20);
  }
  return {questions};
};
