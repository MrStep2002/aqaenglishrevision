const staffWordCards = require('../../tools/banks/staffWordCards');

module.exports = () => staffWordCards((_entry, taboo, hint) => ({taboo, hints: [hint]}));
