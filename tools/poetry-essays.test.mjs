import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { checkPoetryEssay } from './check-poetry-essays.js';

const nav = JSON.parse(readFileSync(new URL('../src/_data/nav.json', import.meta.url)));
const poems = nav.find(item => item.url === '/poetry-anthology').children.filter(item => item.poet);
const inputPath = './src/poetry-anthology/ozymandias.html';
const data = { paragraphs: [{ segments: [{ id: 'test-1', text: 'A complete essay sentence.' }] }] };
const markup = (reader = data, paragraph = '<p class="essay-paragraph"><span class="essay-chunk" id="test-1">A complete essay sentence.</span></p>') =>
  `<section id="model-essay"><article class="essay-text">${paragraph}</article></section><script type="application/json" id="reader-data">${JSON.stringify(reader)}</script>`;

test('all fifteen poems have an active data file with a complete annotated essay', () => {
  assert.equal(poems.length, 15);
  for (const poem of poems) {
    const file = new URL(`../src${poem.url}.11tydata.json`, import.meta.url);
    assert(existsSync(file), `${poem.title}: an unnumbered .11tydata.json file is required`);
    const essay = JSON.parse(readFileSync(file)).modelEssay;
    const page = readFileSync(new URL(`../src${poem.url}.html`, import.meta.url), 'utf8');
    assert.match(page, /data-combined-annotations/, poem.title);
    assert.deepEqual([...page.matchAll(/data-view-choice="([^"]+)"/g)].map(match => match[1]), ['plain', 'structure'], poem.title);
    assert(essay?.paragraphs?.length > 0, `${poem.title}: essay missing`);
    for (const paragraph of essay.paragraphs) {
      assert(paragraph.segments.length > 0);
      const noteIds = new Set();
      const commentary = new Set();
      for (const segment of paragraph.segments) {
        assert(segment.text.trim().length > 0);
        if (segment.noteFrom) {
          assert(noteIds.has(segment.noteFrom), `${segment.id}: refer to an earlier note in the same paragraph`);
          assert(!segment.note, `${segment.id}: a shared note should only have one copy of its commentary`);
          continue;
        }
        assert(segment.title.trim().length > 0);
        assert(segment.note.trim().length > 0);
        const key = JSON.stringify([segment.note, segment.sources ?? []]);
        assert(!commentary.has(key), `${segment.id}: repeated commentary should use a shared note`);
        commentary.add(key);
        noteIds.add(segment.id);
      }
    }
  }
});

test('a complete server-rendered essay passes without changing the page', () => {
  assert.equal(checkPoetryEssay(markup(), inputPath), markup());
});

test('missing annotation data cannot silently publish an empty essay', () => {
  assert.throws(() => checkPoetryEssay(markup(undefined).replace(JSON.stringify(data), ''), inputPath), /annotation data is missing or invalid/);
  assert.throws(() => checkPoetryEssay(markup({ paragraphs: [] }, ''), inputPath), /no essay paragraphs/);
});

test('missing or truncated essay prose fails the build check', () => {
  assert.throws(() => checkPoetryEssay(markup(data, ''), inputPath), /rendered essay is incomplete/);
  assert.throws(() => checkPoetryEssay(markup().replace('>A complete essay sentence.<', '>A complete<'), inputPath), /missing text/);
});

test('an essay cannot become a hidden or collapsed block', () => {
  assert.throws(() => checkPoetryEssay(markup().replace('id="model-essay"', 'id="model-essay" hidden'), inputPath), /hidden or inside/);
  assert.throws(() => checkPoetryEssay(`<details>${markup()}</details>`, inputPath), /hidden or inside/);
});

test('missing sentence targets fail even when the prose is present', () => {
  assert.throws(() => checkPoetryEssay(markup().replace('id="test-1"', 'id="wrong"'), inputPath), /missing annotation targets/);
});

test('non-poetry pages and anthology feature pages are unaffected', () => {
  for (const name of ['./src/poetry-anthology/index.html', './src/poetry-anthology/annotations.html', './src/an-inspector-calls/essays.html']) {
    assert.equal(checkPoetryEssay('<p>A different page.</p>', name), '<p>A different page.</p>');
  }
});
