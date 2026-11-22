import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import nunjucks from 'nunjucks';
import { createDocument } from './theme-revision-test-dom.mjs';
import readBank from './read-serve-your-sentence-bank.js';

const bank = JSON.parse(readBank(readFileSync(new URL('../src/assets/data/christmas-carol-serve-your-sentence.csv', import.meta.url), 'utf8')));
const source = readFileSync(new URL('../src/assets/js/word-in-context.js', import.meta.url), 'utf8');
const templates = new URL('../src/_includes/', import.meta.url).pathname;
const environment = new nunjucks.Environment(new nunjucks.FileSystemLoader(templates));
function setup() {
  const html = '<button id="play-word-in-context">Play</button>' + environment.render('word-in-context.njk', { serveYourSentenceBank: JSON.stringify(bank) });
  const document = createDocument(html);
  document.querySelector = selector => document.body.querySelector(selector);
  document.querySelectorAll = selector => document.body.querySelectorAll(selector);
  let timerId = 0;
  const timers = new Map();
  const game = document.querySelector('#word-in-context');
  vm.runInNewContext(source, { document, Math: Object.assign(Object.create(Math), { random: () => 0.99999 }),
    setTimeout(callback) { timers.set(++timerId, callback); return timerId; }, clearTimeout(id) { timers.delete(id); } });
  const query = selector => game.querySelector(selector);
  const launch = document.querySelector('#play-word-in-context');
  launch.click();
  const current = () => bank.find(item => item.id === game.dataset.questionId);
  const buttons = () => query('.quote-options').children;
  const choose = correct => {
    const word = current().gaps[Number(game.dataset.gap) - 1].word;
    const button = buttons().find(button => (button.textContent === word) === correct);
    assert(button); button.click(); return button;
  };
  return { document, game, query, launch, current, buttons, choose, timers,
    level: level => query(`button[data-level="${level}"]`).click(),
    tick() { assert.equal(timers.size, 1); const [id, callback] = timers.entries().next().value; timers.delete(id); callback(); },
    next: () => query('.quote-next').click(),
  };
}
const blanks = state => state.query('.quote-prompt').textContent.match(/_____/g)?.length ?? 0;
function assertMenu(state, gap) {
  assert.equal(state.query('.quote-options').hidden, false);
  assert.deepEqual(state.buttons().map(button => button.textContent).sort(), [...state.current().gaps[gap].choices].sort());
  assert.equal(state.buttons().length, 4);
}

test('Level 1 keeps one gap, four options and its existing correct/wrong flow', () => {
  const s = setup();
  assert.equal(blanks(s), 1); assertMenu(s, 0);
  const first = s.game.dataset.questionId;
  const old = s.choose(true); old.click();
  assert.equal(s.query('.quote-percent').textContent, '100%');
  assert.equal(blanks(s), 0);
  s.tick(); assert.notEqual(s.game.dataset.questionId, first);
  s.choose(false);
  assert.equal(s.query('.quote-percent').textContent, '50%');
  assert.equal(s.query('.quote-next').textContent, 'Next question');
  assert.equal(s.timers.size, 0);
  s.next(); assert.equal(blanks(s), 1);
});

test('Levels 2 and 3 reveal the first answer before replacing its four choices with the second set', () => {
  for (const level of [2, 3]) {
    const s = setup(); s.level(level);
    const id = s.game.dataset.questionId;
    assert.equal(blanks(s), 2); assertMenu(s, 0);
    assert.equal(s.query('.sentence-gap.is-active').getAttribute('aria-current'), 'step');
    s.choose(true);
    assert.equal(blanks(s), 1);
    assert.equal(s.query('.quote-options').hidden, true);
    assert.equal(s.query('.quote-percent').textContent, '100%');
    s.tick();
    assert.equal(s.game.dataset.questionId, id);
    assert.equal(s.game.dataset.gap, '2'); assertMenu(s, 1);
    s.choose(true);
    assert.equal(s.query('.quote-prompt').textContent, s.current().example);
    s.tick();
    assert.notEqual(s.game.dataset.questionId, id);
    assert.equal(s.game.dataset.gap, '1'); assert.equal(blanks(s), 2);
  }
});

test('a wrong first word is corrected before the second gap, and accuracy counts individual words', () => {
  const s = setup(); s.level(2);
  const item = s.current();
  s.choose(false);
  assert.equal(s.query('.quote-next').textContent, 'Next word');
  assert.equal(s.document.activeElement, s.query('.quote-next'));
  assert(s.query('.quote-prompt').textContent.includes(item.example.slice(item.gaps[0].start, item.gaps[0].start + item.gaps[0].length)));
  assert.equal(s.timers.size, 0);
  s.next(); assert.equal(s.current().id, item.id); assertMenu(s, 1);
  s.choose(true);
  assert.equal(s.query('.quote-percent').textContent, '50%');
  assert.equal(s.query('.quote-prompt').textContent, item.example);
});

test('a wrong second word waits for Next question after a correct first word', () => {
  const s = setup(); s.level(3);
  const id = s.current().id;
  s.choose(true); s.tick(); s.choose(false);
  assert.equal(s.query('.quote-percent').textContent, '50%');
  assert.equal(s.query('.quote-next').textContent, 'Next question');
  assert.equal(blanks(s), 0); assert.equal(s.timers.size, 0);
  s.next(); assert.notEqual(s.current().id, id);
});

test('closing after a correct first word resumes the second word of the same sentence', () => {
  const s = setup(); s.level(2);
  const id = s.current().id;
  s.choose(true); assert.equal(s.timers.size, 1);
  s.game.close(); assert.equal(s.timers.size, 0);
  s.launch.click();
  assert.equal(s.current().id, id); assert.equal(s.game.dataset.gap, '2'); assertMenu(s, 1);
  assert.equal(s.document.activeElement, s.query('.quote-prompt'));
});

test('closing after a wrong first word preserves the correction and Next word', () => {
  const s = setup(); s.level(2);
  const id = s.current().id;
  s.choose(false); s.game.close(); s.launch.click();
  assert.equal(s.current().id, id); assert.equal(s.game.dataset.gap, '1');
  assert.equal(s.query('.quote-next').textContent, 'Next word');
  assert.equal(s.document.activeElement, s.query('.quote-next'));
  s.next(); assertMenu(s, 1);
});

test('level changes cancel pending advances and prevent stale buttons or callbacks from grading a new gap', () => {
  const s = setup(); s.level(2);
  const oldButton = s.choose(true);
  const oldCallback = s.timers.values().next().value;
  s.level(3);
  const id = s.current().id;
  assert.equal(s.timers.size, 0);
  oldButton.click(); oldCallback();
  assert.equal(s.current().id, id); assert.equal(s.game.dataset.gap, '1');
  assert.equal(s.query('.quote-percent').textContent, '—');
  assertMenu(s, 0);
});

test('all upper sentences expose exactly two authored menus, including reversed CSV fields, and refill without an immediate repeat', () => {
  for (const level of [2, 3]) {
    const s = setup(); s.level(level);
    const count = bank.filter(item => item.level === level).length;
    const ids = new Set();
    for (let i = 0; i < count; i++) {
      const item = s.current(); assert(!ids.has(item.id)); ids.add(item.id);
      assert.equal(blanks(s), 2); assertMenu(s, 0);
      s.choose(false); assert.equal(blanks(s), 1); s.next();
      assert.equal(s.current().id, item.id); assertMenu(s, 1);
      s.choose(false); assert.equal(s.query('.quote-prompt').textContent, item.example);
      s.next(); assert.notEqual(s.current().id, item.id);
    }
    assert.equal(ids.size, count);
  }
});
