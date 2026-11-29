const { readFileSync } = require('node:fs');
const { getTextSettings, loadTextBanks } = require('../../tools/load-text-banks');
const readQuotes = require('../../tools/read-quotes-bank');

module.exports = async function () {
  const settings = getTextSettings('an-inspector-calls');
  const banks = await loadTextBanks(settings.text);
  const multipleChoice = row => ({
    prompt: row.question, answer: row.choices[0], choices: row.choices,
    explanation: row.explanation || ''
  });
  const questions = {
    plot: JSON.parse(banks.plotQuizBank).map(multipleChoice),
    context: JSON.parse(readFileSync(settings.files.context, 'utf8')).map(multipleChoice),
    quote: readQuotes(settings.files.quotes, settings).map(({ blanks, quote, pool }) => ({
      prompt: blanks[0].masked, choices: blanks[0].choices, answer: blanks[0].answer,
      explanation: quote, level: [10, 25, 50].indexOf(pool) + 1
    })),
    vocabulary: JSON.parse(banks.vocabularyBank).map(({ word, definition, level, example }) => ({
      prompt: definition, answer: word, level, explanation: example
    })),
    analysis: JSON.parse(banks.analysisGapsBanks.essays).map(({ analysis, gaps, extras, level }) => {
      let prompt = analysis;
      // Replace from the end so the bank's verified offsets stay valid.
      for (const gap of [...gaps].reverse()) {
        prompt = prompt.slice(0, gap.start) + '_____' + prompt.slice(gap.start + gap.answer.length);
      }
      const words = gaps.map(gap => gap.answer);
      return { prompt, answer: words.join(', '), choices: [...words, ...extras],
        level: ['Foundation', 'Intermediate', 'Advanced'].indexOf(level) + 1 };
    })
  };
  return { questions };
};
