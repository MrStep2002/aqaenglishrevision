const { createHash } = require('node:crypto');
const { getTextSettings } = require('../../tools/load-text-banks');
const readAnalysis = require('../../tools/read-analysis-gaps-bank');

module.exports = () => {
  const {files, themes} = getTextSettings('an-inspector-calls');
  const levels = ['Foundation', 'Intermediate', 'Advanced'];
  const paragraphs = readAnalysis(files.analysis, themes).essays.map(({analysis, gaps, extras, level}) => {
    let text = analysis;
    for (const {start, answer} of gaps.slice().reverse()) {
      text = text.slice(0, start) + '[[' + answer + ']]' + text.slice(start + answer.length);
    }
    const id = createHash('sha256').update(text).digest('hex').slice(0, 20);
    const title = analysis.split(/\s+/).slice(0, 8).join(' ') + '…';
    return {id, lv: levels.indexOf(level) + 1, title, text, extras};
  });
  return {paragraphs};
};
