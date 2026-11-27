import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parseDocument } = require('htmlparser2');
const root = fileURLToPath(new URL('../', import.meta.url));

function* files(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* files(filename);
    else yield filename;
  }
}
function* elements(node) {
  if (node.attribs) yield node;
  for (const child of node.children || []) yield* elements(child);
}

test('production pages have unique descriptions and defer valid banks and game engines', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'aqa-site-output-'));
  try {
    const build = spawnSync(process.execPath,
      [path.join(root, 'node_modules/@11ty/eleventy/cmd.cjs'), '--output=' + directory, '--quiet'],
      { cwd: root, encoding: 'utf8' });
    assert.equal(build.status, 0, build.stdout + build.stderr);
    const descriptions = new Map();
    let banks = 0, engines = 0;
    for (const filename of files(directory)) {
      if (!filename.endsWith('.html')) continue;
      const nodes = [...elements(parseDocument(readFileSync(filename, 'utf8')))];
      const description = nodes.find(node => node.name === 'meta' && node.attribs.name === 'description')?.attribs.content;
      assert(description?.trim(), `Missing description: ${filename}`);
      assert(!descriptions.has(description), `Duplicate description: ${filename} and ${descriptions.get(description)}`);
      descriptions.set(description, filename);
      for (const node of nodes.filter(node => node.name === 'script')) {
        if ('data-game-bank' in node.attribs) {
          const src = node.attribs['data-bank-src'];
          assert(src, `Game bank still inline: ${filename}`);
          assert.equal(node.children.length, 0);
          const json = readFileSync(path.join(directory, src), 'utf8');
          assert.doesNotThrow(() => JSON.parse(json));
          banks++;
        }
        if ('data-game-src' in node.attribs) {
          assert.equal(node.attribs.type, 'application/x-revision-game');
          assert(!node.attribs.src, `Engine still loaded eagerly: ${filename}`);
          assert(existsSync(path.join(directory, node.attribs['data-game-src'].split('?')[0])));
          engines++;
        }
      }
    }
    assert(descriptions.size > 100);
    assert(banks > 30);
    assert(engines > 30);
    for (const name of ['essays', 'compassion']) {
      assert(statSync(path.join(directory, `a-christmas-carol/${name}.html`)).size < 100_000,
        `${name} must stay small enough to read without downloading game banks`);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
