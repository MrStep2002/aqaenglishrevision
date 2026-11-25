import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTextBanks } from './load-text-banks.js';
import { createClueDealer } from '../src/assets/js/brumley-enquiry-core.mjs';

const bank = JSON.parse((await loadTextBanks('a-christmas-carol')).carolArcadeBank);
const storage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) || null, setItem: (key,value) => values.set(key,value) };
};

test('each Carol difficulty draws on facts, vocabulary, quotations and context with short distinct choices', () => {
  assert.equal(new Set(bank.map(row => row.id)).size, bank.length);
  assert.equal(new Set(bank.map(row => row.sentence.toLowerCase())).size, bank.length);
  for (const level of [1,2,3]) {
    const rows = bank.filter(row => row.level === level);
    assert.ok(rows.length >= 50);
    assert.deepEqual(new Set(rows.map(row => row.id.split('-')[0])), new Set(['word','quote','fact','context']));
    for (const row of rows) {
      assert.equal(row.sentence.split('{gap}').length, 2);
      assert.equal(row.choices.length, 3);
      assert.equal(new Set(row.choices.map(choice => choice.toLowerCase())).size, 3);
      assert.ok(row.choices.includes(row.answer));
      assert.ok(row.choices.every(choice => choice.trim().split(/\s+/).length <= 2));
    }
  }
});

test('fresh game instances finish the saved level before repeating and keep separate game and level histories', () => {
  const memory = storage(), firstRound = key => createClueDealer(bank,key,() => memory);
  for (const level of [1,2,3]) {
    const size = bank.filter(row => row.level === level).length;
    const ids = [];
    while (ids.length < 2*size) {
      const { deck } = firstRound('dash')(level);
      assert.equal(new Set(deck.map(row => row.id)).size, 6);
      ids.push(...deck.map(row => row.id));
    }
    assert.equal(new Set(ids.slice(0,size)).size,size);
    assert.equal(new Set(ids.slice(size,2*size)).size,size);
  }
  const saved = memory.getItem('dash');
  firstRound('chains')(2);
  assert.equal(memory.getItem('dash'), saved);
  assert.deepEqual(Object.keys(JSON.parse(memory.getItem('chains'))), ['2']);
});

test('a browser with restricted storage still cycles while the game is open', () => {
  const deal = createClueDealer(bank, 'private', () => { throw Error('Access denied'); });
  const ids = [...deal(1).deck, ...deal(1).deck].map(row => row.id);
  assert.equal(new Set(ids).size, 12);
});
