import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import nunjucks from 'nunjucks';
import { getTextSettings } from './load-text-banks.js';
import { createDocument } from './theme-revision-test-dom.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const templates = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.join(root, 'src/_includes')));
const engine = fs.readFileSync(path.join(root, 'src/assets/js/plot-game.js'), 'utf8');

async function game(text) {
  const revision = getTextSettings(text);
  const document = createDocument('<button id="play-plot-order">Play</button>' + templates.render('plot-game.njk', { revision }));
  document.querySelector = selector => document.body.querySelector(selector);
  const timers = new Map();
  const errors = [];
  let timerId = 0;
  let seed = 20261123;
  const math = Object.create(Math);
  math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  vm.runInNewContext(engine, {
    document, Math: math,
    fetch: async url => {
      assert.equal(url, revision.urls.plotOrder);
      return { ok: true, text: async () => fs.readFileSync(revision.files.plotOrder, 'utf8') };
    },
    setTimeout: (callback, delay) => { const id = ++timerId; timers.set(id, { callback, delay }); return id; },
    clearTimeout: id => timers.delete(id),
    console: { error: error => errors.push(error) },
  });
  document.getElementById('play-plot-order').click();
  await new Promise(setImmediate);
  assert.deepEqual(errors, []);
  const dialog = document.querySelector('.plot-game');
  return {
    document, dialog, timers,
    pending: dialog.querySelector('.plot-events'),
    completed: dialog.querySelector('.plot-completed'),
    feedback: dialog.querySelector('.plot-feedback'),
    next: dialog.querySelector('.plot-new'),
  };
}

const ordered = list => [...list.children].sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order));

for (const [text, total] of [['an-inspector-calls', 6], ['a-christmas-carol', 5]]) {
  test(`${text}: wrong clicks flash without advancing, and correct clicks build a locked chronological list`, async () => {
    const { document, pending, completed, feedback, timers } = await game(text);
    assert.equal(pending.children.length, total);
    assert.equal(completed.children.length, 0);
    const rows = ordered(pending);
    const before = pending.children.map(row => row.dataset.order);
    const wrong = rows.at(-1).querySelector('button');
    wrong.click();
    assert(wrong.classList.contains('plot-wrong'));
    assert.deepEqual(pending.children.map(row => row.dataset.order), before);
    assert.equal(completed.children.length, 0);
    assert.match(feedback.textContent, /comes later/);
    const wrongTimer = [...timers].find(([, timer]) => timer.delay === 900);
    timers.delete(wrongTimer[0]);
    wrongTimer[1].callback();
    assert(!wrong.classList.contains('plot-wrong'));

    const first = rows[0].querySelector('button');
    first.click();
    assert.equal(completed.children[0], rows[0]);
    assert.equal(completed.hidden, false);
    assert(first.disabled);
    first.click();
    assert.equal(completed.children.length, 1, 'A completed event cannot score twice.');
    assert.equal(document.activeElement, pending.querySelector('button'));

    for (const row of rows.slice(1)) row.querySelector('button').click();
    assert.equal(completed.children.length, total);
    assert.equal(pending.children.length, 0);
    assert(pending.hidden);
    assert.deepEqual(completed.children.map(row => row.dataset.order), rows.map(row => row.dataset.order));
    assert(completed.children.every(row => row.querySelector('button').disabled));
    assert.match(feedback.textContent, new RegExp(`All ${total} events are in order`));

    const advance = [...timers].find(([, timer]) => timer.delay === 1000);
    assert(advance, 'Finishing a round schedules another round.');
    timers.delete(advance[0]);
    advance[1].callback();
    assert.equal(completed.children.length, 0);
    assert(completed.hidden);
    assert.equal(pending.children.length, total);
    assert(!pending.hidden);
  });

  test(`${text}: New round resets partial progress and closing cancels pending feedback`, async () => {
    const { document, dialog, pending, completed, feedback, next, timers } = await game(text);
    let rows = ordered(pending);
    rows[0].querySelector('button').click();
    const wrong = rows.at(-1).querySelector('button');
    wrong.click();
    assert(timers.size > 0);
    next.click();
    assert.equal(timers.size, 0);
    assert.equal(completed.children.length, 0);
    assert.equal(pending.children.length, total);
    assert(pending.children.every(row => !row.querySelector('button').disabled));
    assert.match(feedback.textContent, /earliest/);

    rows = ordered(pending);
    rows.at(-1).querySelector('button').click();
    dialog.close();
    assert.equal(timers.size, 0);
    document.getElementById('play-plot-order').click();
    assert(dialog.open);
    assert.equal(pending.children.length, total);
    for (const row of ordered(pending)) row.querySelector('button').click();
    assert.equal(timers.size, 1);
    dialog.close();
    assert.equal(timers.size, 0);
    document.getElementById('play-plot-order').click();
    assert.equal(completed.children.length, 0);
    assert.equal(pending.children.length, total);
  });
}
