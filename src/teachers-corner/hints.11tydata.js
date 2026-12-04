const staffWordCards = require('../../tools/banks/staffWordCards');

module.exports = () => staffWordCards((entry, related, opening) => {
  const {example, start, length} = entry.fogEasy || entry;
  const gap = example.slice(0, start) + '____' + example.slice(start + length);
  return {hints: [opening, 'Think of these words: ' + related.join(' · '), gap, entry.definition]};
});
