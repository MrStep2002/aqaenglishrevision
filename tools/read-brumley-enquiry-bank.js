const { readFileSync } = require('node:fs');

module.exports = function readBrumleyEnquiryBank(filename) {
  const bank = JSON.parse(readFileSync(filename, 'utf8'));
  const ids = new Set();
  if (!Array.isArray(bank)) throw new Error(`${filename}: enquiry bank must be an array`);
  for (const [index, row] of bank.entries()) {
    if (!row || !/^[a-z][a-z-]*$/.test(row.id) || ids.has(row.id)
      || ![1, 2, 3].includes(row.level)
      || !['location', 'sentence', 'answer', 'explanation'].every(key => typeof row[key] === 'string' && row[key].trim())
      || row.sentence.split('{gap}').length !== 2
      || !Array.isArray(row.choices) || row.choices.length !== 3
      || row.choices.some(choice => typeof choice !== 'string' || !choice.trim() || choice.trim().split(/\s+/).length>2)
      || new Set(row.choices.map(choice => choice.toLowerCase())).size !== 3
      || row.choices.filter(choice => choice === row.answer).length !== 1) {
      throw new Error(`${filename}: invalid enquiry clue at row ${index + 1}`);
    }
    ids.add(row.id);
  }
  for (const level of [1, 2, 3]) {
    if (bank.filter(row => row.level === level).length < 6) {
      throw new Error(`${filename}: enquiry needs six clues at level ${level}`);
    }
  }
  return bank;
};
