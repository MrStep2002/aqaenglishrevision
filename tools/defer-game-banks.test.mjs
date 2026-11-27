import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { deferGameBanks } from './defer-game-banks.js';
import { createDocument } from './theme-revision-test-dom.mjs';

test('build extracts marked banks, shares identical content and leaves unrelated JSON inline', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'aqa-bank-build-'));
  try {
    const bank = JSON.stringify([{ answer: 'kindness' }]);
    const html = `<script data-game-bank type="application/json" class="quiz-bank">${bank}</script>`;
    const result = deferGameBanks(html + html + '<script type="application/json">{"other":true}</script>', directory);
    const urls = [...result.matchAll(/data-bank-src="([^"]+)"/g)].map(match => match[1]);
    assert.equal(urls.length, 2);
    assert.equal(urls[0], urls[1]);
    assert.equal(readdirSync(path.join(directory, 'assets/game-banks')).length, 1);
    assert.equal(readFileSync(path.join(directory, urls[0]), 'utf8'), bank);
    assert(!result.includes('kindness'));
    assert(result.includes('{"other":true}'));
    const changed = deferGameBanks(html.replace('kindness', 'compassion'), directory);
    assert(!changed.includes(urls[0]), 'Changed content gets a fresh browser-cache URL');
    assert.throws(() => deferGameBanks(html.replace(bank, '{invalid'), directory), SyntaxError);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

function launcher(fetch) {
  const exports = {};
  const document = { documentElement: { dataset: {} }, addEventListener() {} };
  const source = readFileSync(new URL('../src/assets/js/game-launcher.js', import.meta.url), 'utf8')
    .replace(/\}\)\(\);\s*$/, 'testExports.loadBanks = loadBanks;})();');
  vm.runInNewContext(source, {
    document, window: { addEventListener() {} }, HTMLDialogElement: class {},
    location: new URL('https://example.test/lesson'), URL, AbortController,
    setTimeout, clearTimeout, fetch, testExports: exports,
  });
  return exports.loadBanks;
}
function player(url = '/assets/game-banks/example.json') {
  const document = createDocument(`<script data-bank-src="${url}" type="application/json"></script>`);
  document.querySelectorAll = selector => document.body.querySelectorAll(selector);
  document.querySelector = selector => document.body.querySelector(selector);
  return document;
}

test('launcher fetches only selected banks on demand, caches them and safely restores JSON', async () => {
  const requests = [];
  const data = [{ text: '</script><p>quoted text</p>' }];
  const load = launcher(async url => { requests.push(url); return { ok: true, json: async () => data }; });
  assert.deepEqual(requests, [], 'Creating the launcher must not fetch any bank');
  const first = player();
  await load(first, 'https://example.test/lesson');
  assert.deepEqual(JSON.parse(first.querySelector('script').textContent), data);
  assert(!first.querySelector('script').textContent.includes('<'));
  assert(!first.querySelector('script').hasAttribute('data-bank-src'));
  await load(player(), 'https://example.test/another-lesson');
  assert.deepEqual(requests, ['https://example.test/assets/game-banks/example.json']);
});

test('failed or malformed bank requests can be retried and foreign origins are rejected', async () => {
  let attempt = 0;
  const load = launcher(async () => {
    attempt++;
    if (attempt === 1) return { ok: false, status: 503 };
    if (attempt === 2) return { ok: true, json: async () => { throw new SyntaxError('Invalid JSON'); } };
    return { ok: true, json: async () => ['ready'] };
  });
  await assert.rejects(load(player(), 'https://example.test/lesson'), /503/);
  await assert.rejects(load(player(), 'https://example.test/lesson'), /Invalid JSON/);
  const ready = player();
  await load(ready, 'https://example.test/lesson');
  assert.deepEqual(JSON.parse(ready.querySelector('script').textContent), ['ready']);
  await assert.rejects(load(player('https://other.test/bank.json'), 'https://example.test/lesson'), /on this site/);
  assert.equal(attempt, 3);
});
