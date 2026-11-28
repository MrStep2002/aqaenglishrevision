import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import nunjucks from 'nunjucks';
import readBank from './read-serve-your-sentence-bank.js';
import { createDocument } from './theme-revision-test-dom.mjs';

const csv = readFileSync(new URL('../src/assets/data/an-inspector-calls/serve-your-sentence.csv', import.meta.url), 'utf8');
const bank = JSON.parse(readBank(csv));
const source = readFileSync(new URL('../src/assets/js/word-in-context.js', import.meta.url), 'utf8');
const environment = new nunjucks.Environment(new nunjucks.FileSystemLoader(new URL('../src/_includes/', import.meta.url).pathname));

test('Inspector has 100 independent sentences per level and 500 fully authored decisions', () => {
  assert.deepEqual([1, 2, 3].map(level => bank.filter(item => item.level === level).length), [100, 100, 100]);
  assert.equal(new Set(bank.map(item => item.example.toLowerCase())).size, 300);
  assert.equal(bank.reduce((sum, item) => sum + item.gaps.length, 0), 500);
  const ranges = { 1: [14, 18], 2: [19, 25], 3: [26, 34] };
  for (const item of bank) {
    assert.match(item.id, /^aic-sys-[123]-\d{3}$/);
    assert.equal(item.gaps.length, item.level === 1 ? 1 : 2, item.id);
    const count = item.example.split(/\s+/u).length;
    assert(count >= ranges[item.level][0] && count <= ranges[item.level][1], item.id);
    for (const gap of item.gaps) {
      assert.equal(gap.choices.length, 4, item.id);
      assert.equal(new Set(gap.choices.map(word => word.toLowerCase())).size, 4, item.id);
      assert(gap.definition.length > 10, item.id);
      assert.equal(item.example.slice(gap.start, gap.start + gap.length).toLowerCase(), gap.word, item.id);
    }
    const tokens = [...item.example.matchAll(/\S+/gu)];
    const positions = item.gaps.map(gap => tokens.findIndex(token => token.index <= gap.start && gap.start < token.index + token[0].length) + 1);
    assert(positions[0] / count >= 0.4 && positions[0] / count <= 0.65, item.id + ': put the first gap roughly halfway through');
    assert(positions[0] > 5, item.id + ': allow reading before the first gap');
    if (item.level === 1) {
      const gap = item.gaps[0];
      assert(item.example.slice(gap.start + gap.length).trim().split(/\s+/u).length >= 5, item.id);
    } else {
      const [first, second] = item.gaps;
      assert(positions[1] / count >= 0.75, item.id + ': keep the second gap in the final quarter');
      assert(item.example.slice(first.start + first.length, second.start).trim().split(/\s+/u).length >= 3, item.id);
      assert.notDeepEqual([...first.choices].sort(), [...second.choices].sort(), item.id);
    }
  }
});

function setup(level) {
  const html = '<button id="play-word-in-context">Play</button>' + environment.render('word-in-context.njk', { serveYourSentenceBank: JSON.stringify(bank) });
  const document = createDocument(html);
  document.querySelector = selector => document.body.querySelector(selector);
  document.querySelectorAll = selector => document.body.querySelectorAll(selector);
  const timers = new Map(); let timerId = 0;
  vm.runInNewContext(source, { document, Math: Object.assign(Object.create(Math), { random: () => 0.99999 }),
    setTimeout(callback) { timers.set(++timerId, callback); return timerId; }, clearTimeout(id) { timers.delete(id); } });
  document.querySelector('#play-word-in-context').click();
  const game = document.querySelector('#word-in-context');
  const query = selector => game.querySelector(selector);
  query(`button[data-level="${level}"]`).click();
  return { game, query, timers, tick() {
    assert.equal(timers.size, 1);
    const [id, callback] = timers.entries().next().value; timers.delete(id); callback();
  } };
}

for (const correct of [true, false]) {
  test(`all 300 Inspector sentences play through ${correct ? 'correct-answer advances' : 'wrong-answer corrections'} without skips or repeats`, () => {
    let decisions = 0;
    for (const level of [1, 2, 3]) {
      const s = setup(level); const seen = new Set();
      for (let i = 0; i < 100; i++) {
        const item = bank.find(item => item.id === s.game.dataset.questionId);
        assert(item && item.level === level);
        assert(!seen.has(item.id), item.id); seen.add(item.id);
        for (const [index, gap] of item.gaps.entries()) {
          assert.equal(s.game.dataset.questionId, item.id);
          assert.equal(s.game.dataset.gap, String(index + 1));
          const buttons = s.query('.quote-options').children;
          assert.deepEqual(buttons.map(button => button.textContent).sort(), [...gap.choices].sort(), item.id);
          buttons.find(button => (button.textContent === gap.word) === correct).click();
          decisions++;
          if (index === item.gaps.length - 1) assert.equal(s.query('.quote-prompt').textContent, item.example);
          if (correct) s.tick();
          else {
            assert.equal(s.timers.size, 0);
            assert(s.query('.quote-feedback').textContent.includes(gap.definition), item.id);
            s.query('.quote-next').click();
          }
        }
        assert.notEqual(s.game.dataset.questionId, item.id);
        assert.equal(s.query('.quote-percent').textContent, correct ? '100%' : '0%');
      }
      assert.equal(seen.size, 100);
    }
    assert.equal(decisions, 500);
  });
}
