import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import readBank from './read-serve-your-sentence-bank.js';
import readCsv from './read-csv.js';
import vocabularyBank from './banks/vocabularyBank.js';

const csv = readFileSync(new URL('../src/assets/data/christmas-carol-serve-your-sentence.csv', import.meta.url), 'utf8');
const [header, ...rows] = readCsv(csv).filter(row => row.some(Boolean));
const bank = JSON.parse(readBank(csv));
const field = name => header.indexOf(name);
const write = data => data.map(row => row.map(value => '"' + value.replaceAll('"', '""') + '"').join(',')).join('\n') + '\n';
function changedRow(id, updates) {
  const data = [header, ...rows.map(row => [...row])];
  const row = data.find(row => row[field('id')] === id);
  for (const [name, value] of Object.entries(updates)) row[field(name)] = value;
  return write(data);
}

test('Level 1 retains 80 short single-gap sentences with authored choices and evidence after the gap', () => {
  const easy = bank.filter(item => item.level === 1);
  assert.equal(easy.length, 80);
  for (const item of easy) {
    assert.equal(item.gaps.length, 1);
    const gap = item.gaps[0];
    assert.equal(gap.choices.length, 4);
    assert(gap.choices.every(word => /^\p{L}+$/u.test(word)), item.id);
    assert(item.example.split(/\s+/u).length <= 20, item.id);
    assert.equal(item.example.slice(gap.start, gap.start + gap.length).toLowerCase(), gap.word);
    assert(gap.start / item.example.length < 0.6, item.id);
    assert(item.example.slice(gap.start + gap.length).trim().split(/\s+/u).length >= 5, item.id);
  }
});

test('all 100 original examples and their levels survive with independently chosen gaps', () => {
  const old = JSON.parse(vocabularyBank(new URL('../src/assets/data/christmas-carol-vocabulary.csv', import.meta.url)));
  assert.equal(bank.length, 184);
  assert.deepEqual([1, 2, 3].map(level => bank.filter(item => item.level === level).length), [80, 80, 24]);
  old.forEach((item, index) => {
    const current = bank.find(row => row.id === 'sys-legacy-' + String(index + 1).padStart(3, '0'));
    assert.equal(current.example, item.example);
    assert.equal(current.level, item.level === 1 ? 2 : item.level);
  });
});

test('every upper example has two separated single-word gaps in reading order and two authored menus', () => {
  for (const item of bank) {
    assert.equal(item.gaps.length, item.level === 1 ? 1 : 2, item.id);
    let end = 0;
    for (const gap of item.gaps) {
      assert(gap.start >= end, item.id);
      assert.equal(item.example.slice(gap.start, gap.start + gap.length).toLowerCase(), gap.word.toLowerCase(), item.id);
      assert.equal(gap.choices.length, 4);
      assert.equal(new Set(gap.choices.map(word => word.toLowerCase())).size, 4);
      assert(gap.choices.every(word => /^\p{L}+(?:[’'-]\p{L}+)*$/u.test(word)), item.id);
      end = gap.start + gap.length;
    }
    if (item.gaps.length === 2) {
      assert.notDeepEqual([...item.gaps[0].choices].sort(), [...item.gaps[1].choices].sort());
      const [first, second] = item.gaps;
      const between = item.example.slice(first.start + first.length, second.start).trim().split(/\s+/u).filter(Boolean);
      assert(between.length >= 3, item.id + ': keep several words between the two gaps');
    }
  }
  assert.equal(bank.reduce((n, item) => n + item.gaps.length, 0), 288);
});

test('field order does not override reading order, source capitalisation or hyphenated words', () => {
  const reversed = rows.filter(row => Number(row[field('level')]) > 1).filter(row => {
    const item = bank.find(item => item.id === row[field('id')]);
    return item.gaps[0].word === row[field('word2')];
  });
  assert(reversed.length > 0, 'The bank must exercise second-column answers that occur first in the sentence');
  const want = bank.find(item => item.gaps.some(gap => gap.word === 'want'));
  const gap = want.gaps.find(gap => gap.word === 'want');
  assert.equal(want.example.slice(gap.start, gap.start + gap.length), 'Want');
  assert(bank.some(item => item.gaps.some(gap => gap.word === 'counting-house')));
});

test('upper gaps cover connectives, adverbs and vocabulary rather than one repeating template', () => {
  const targets = bank.filter(item => item.level > 1).flatMap(item => item.gaps.map(gap => gap.word.toLowerCase()));
  for (const word of ['however', 'because', 'although', 'but', 'still', 'forgiven', 'counting-house']) assert(targets.includes(word), word);
});

test('a repeated answer in distinct sentences remains two questions', () => {
  const hope = bank.filter(item => item.level === 1 && item.gaps[0].word === 'hope');
  assert.equal(hope.length, 2);
  assert.notEqual(hope[0].id, hope[1].id);
  assert.notEqual(hope[0].example, hope[1].example);
});

test('authored options are mandatory at every level, without partial, duplicate or multiword choices', () => {
  for (const id of ['sys-1-001', 'sys-legacy-001', 'sys-legacy-100']) {
    assert.throws(() => readBank(changedRow(id, { wrong1: '', wrong2: '', wrong3: '' })), /four distinct single-word/);
    assert.throws(() => readBank(changedRow(id, { wrong3: '' })), /four distinct single-word/);
    assert.throws(() => readBank(changedRow(id, { wrong3: 'great fear' })), /single-word/);
  }
  assert.throws(() => readBank(changedRow('sys-1-001', { wrong3: 'CERTAINTY' })), /distinct single-word/);
});

test('Level 1 rejects a second gap and upper levels require a complete second set', () => {
  assert.throws(() => readBank(changedRow('sys-1-001', { word2: 'narrator' })), /Level 1 has one gap/);
  for (const name of ['word2', 'wrong2_1', 'wrong2_2', 'wrong2_3', 'definition2']) {
    assert.throws(() => readBank(changedRow('sys-legacy-001', { [name]: '' })), /gap 2/);
  }
});

test('reject absent or repeated answers, overlapping gaps, identical menus and duplicate IDs', () => {
  assert.throws(() => readBank(changedRow('sys-1-001', { example: 'The narrator explains that Marley is dead.' })), /exactly once/);
  assert.throws(() => readBank(changedRow('sys-1-001', { example: 'The narrator creates certainty and more certainty.' })), /exactly once/);
  assert.throws(() => readBank(changedRow('sys-1-001', { id: 'sys-1-002' })), /unique id and sentence/);
  assert.throws(() => readBank(changedRow('sys-legacy-001', { word2: 'challenge' })), /must not overlap/);
  assert.throws(() => readBank(changedRow('sys-legacy-001', {
    wrong1: 'money', wrong2: 'debt', wrong3: 'kindness',
    wrong2_1: 'challenge', wrong2_2: 'debt', wrong2_3: 'kindness',
  })), /different sets of choices/);
});
