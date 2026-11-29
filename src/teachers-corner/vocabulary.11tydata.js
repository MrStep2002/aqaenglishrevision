const { getTextSettings } = require('../../tools/load-text-banks');
const vocabularyBank = require('../../tools/banks/vocabularyBank');

module.exports = () => ({
  vocabularyBank: vocabularyBank(getTextSettings('an-inspector-calls').files.vocabulary)
});
