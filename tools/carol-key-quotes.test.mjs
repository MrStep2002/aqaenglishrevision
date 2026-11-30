import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createDocument } from './theme-revision-test-dom.mjs';

const page = readFileSync(new URL('../src/a-christmas-carol/key-quotes.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../src/assets/js/key-quotes.js', import.meta.url), 'utf8');

function setup(run = true) {
  const document = createDocument(page);
  document.querySelectorAll = selector => document.body.querySelectorAll(selector);
  document.body.querySelectorAll('*').forEach(node => {
    node.closest = selector => {
      for (let current = node; current; current = current.parentElement) {
        if (current.matches(selector)) return current;
      }
      return null;
    };
  });
  const browser = document.getElementById('quote-browser');
  browser.contains = target => {
    while (target) { if (target === browser) return true; target = target.parentElement; }
    return false;
  };
  const form = document.getElementById('quote-filters');
  form.reset = () => form.dispatch('reset');
  const window = { location: { hash: '' }, listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } };
  if (run) vm.runInNewContext(script, { document, window });
  const entries = browser.querySelectorAll('[data-quote-entry]');
  return {
    document, form, window, entries,
    theme: document.getElementById('quote-theme'),
    character: document.getElementById('quote-character'),
    search: document.getElementById('quote-search'),
    visible: () => entries.filter(entry => !entry.hidden),
    status: document.getElementById('quote-result-count'),
  };
}

test('Carol preserves its SEO, headings, anchors and visible analysis without scripts', () => {
  const ui = setup(false);
  assert.match(page, /seoTitle: "A Christmas Carol Quotes and Analysis \| AQA GCSE Literature"/);
  assert.match(page, /permalink: \/a-christmas-carol\/key-quotes.html/);
  assert.deepEqual(ui.document.body.querySelectorAll('h1, h2, h3').map(node => node.textContent), [
    'Key Quotes', 'Scrooge Before...', 'Scrooge Changing...', 'Scrooge After...',
    'The Descriptions of the Ghosts', 'The description of the Ghost of Christmas Past',
    'The description of the Ghost of Christmas Present', 'The description of the Ghost of Christmas Yet To Come',
    'Quotes that Link',
  ]);
  for (const id of ['solitary-as-an-oyster','condemned-after-death','the-happiness-he-gives','nobler-aspirations','ignorance-and-want','neglected-grave','light-as-a-feather','a-second-father']) assert(ui.document.getElementById(id));
  const allIds = ui.document.body.querySelectorAll('[id]').map(node => node.id);
  assert.equal(new Set(allIds).size, allIds.length);
  assert(ui.form.hidden);
  assert.equal(ui.entries.length, 37);
  assert(ui.entries.every(node => !node.hidden));
  assert.equal(ui.document.body.querySelectorAll('details, summary').length, 0);
  assert(ui.entries.every(node => node.querySelectorAll('[hidden]').length === 0));
  const quotes = ui.entries.filter(node => node.dataset.kind === 'quote');
  assert.equal(quotes.length, 31);
  const extracts = quotes.map(node => node.querySelector('.quote-text').textContent.toLowerCase().replace(/\W/g,''));
  assert.equal(new Set(extracts).size, 31);
  for (const quote of quotes) {
    const analysis = quote.querySelectorAll('p').filter(node => !node.closest('blockquote') && !node.classList.contains('quote-meta')).map(node => node.textContent).join(' ');
    assert(analysis.split(/\s+/).length >= 30, quote.id);
  }
  assert.equal(ui.entries.filter(node => node.dataset.kind === 'note').length, 3);
  assert.match(ui.document.getElementById('note-ghost-of-christmas-past').textContent, /could not hide the light/);
});

test('Carol quotes follow the novel within the retained sections, including the easily misplaced lines', () => {
  const ui = setup(false);
  const expected = {
    'scrooge-before': ['ACC-002','ACC-001','ACC-003','ACC-004','ACC-007','ACC-006','ACC-005','ACC-009','ACC-010','ACC-011'],
    'scrooge-changing': ['ACC-020','ACC-021','ACC-022','ACC-023','ACC-024','ACC-034','ACC-033','ACC-035','ACC-041','ACC-036','ACC-038','ACC-049','ACC-048','ACC-050','ACC-051','ACC-052'],
    'scrooge-after': ['ACC-054','ACC-055','ACC-056','ACC-058','ACC-059'],
  };
  for (const [id, order] of Object.entries(expected)) {
    const entries = ui.document.getElementById(id).parentElement.querySelectorAll('[data-quote-entry]');
    assert.deepEqual(entries.map(node => node.dataset.quoteId), order);
    const offsets = entries.map(node => Number(node.dataset.storyOrder));
    assert.deepEqual(offsets, [...offsets].sort((a,b) => a-b));
  }
  const honour = ui.entries.find(node => node.dataset.quoteId === 'ACC-054');
  assert.equal(honour.dataset.stave, '4');
  assert.match(honour.querySelector('.quote-text').textContent, /try to keep/);
  assert.match(ui.entries.find(node => node.dataset.quoteId === 'ACC-049').textContent, /another man/);
});

test('Quotes that Link filters complete comparison sets, retains repetitions and searches their analysis', () => {
  const ui = setup();
  assert.match(ui.status.textContent, /31 quotes, 3 character notes and 3 linked quote sets/);
  ui.theme.value = 'quotes-that-link'; ui.theme.dispatch('change');
  assert.equal(ui.visible().length, 3);
  assert(ui.visible().every(node => node.dataset.kind === 'linked'));
  assert.equal(ui.status.textContent, 'Showing 3 linked quote sets.');
  assert.match(ui.document.getElementById('linked-quotes-1').textContent, /Stave Four:.*neglected.*grave/);
  assert.equal(ui.document.getElementById('linked-quotes-1').querySelector('.quote-text').querySelectorAll('p').length, 3);
  assert.equal(ui.document.getElementById('linked-quotes-3').querySelector('.quote-text').querySelectorAll('p').length, 3);
  ui.character.value = 'fezziwig'; ui.character.dispatch('change');
  assert.deepEqual(ui.visible().map(node => node.id), ['linked-quotes-2']);
  assert.match(ui.visible()[0].textContent, /money well invested/);
  assert.equal(ui.visible()[0].querySelector('.quote-text').querySelectorAll('p').length, 2);
  ui.form.reset();
  ui.search.value = 'childhood trauma'; ui.search.dispatch('input');
  assert.deepEqual(ui.visible().map(node => node.id), ['linked-quotes-1']);
  ui.form.reset();
  const oyster = ui.visible().filter(node => node.textContent.includes('as an oyster'));
  assert.equal(oyster.length, 2, 'The standalone quote and its separate comparative reading are both retained');
});

test('Top Quotes, theme, character and search combine and legacy quote links reveal hidden entries', () => {
  const ui = setup();
  ui.theme.value = 'top-quotes'; ui.theme.dispatch('change');
  assert.equal(ui.visible().length, 12);
  for (const id of ['ACC-020', 'ACC-021', 'ACC-038', 'ACC-048', 'ACC-049']) {
    assert(ui.visible().some(node => node.dataset.quoteId === id));
  }
  assert(ui.visible().every(node => node.dataset.topQuote === 'true' && node.querySelector('.quote-top-tag').textContent === 'TOP QUOTE'));
  ui.character.value = 'jacob-marley'; ui.character.dispatch('change');
  assert.equal(ui.visible().length, 1);
  assert.match(ui.visible()[0].textContent, /forged/);
  ui.search.value = 'no-such-phrase'; ui.search.dispatch('input');
  assert.equal(ui.visible().length, 0);
  assert(!ui.document.getElementById('quote-no-results').hidden);
  const target = ui.document.getElementById('solitary-as-an-oyster');
  let scrolled = false;
  target.scrollIntoView = () => { scrolled = true; };
  ui.window.location.hash = '#solitary-as-an-oyster';
  ui.window.listeners.hashchange();
  assert(scrolled);
  assert.equal(ui.visible().length, 37);
  assert.equal(ui.theme.value, '');
  ui.theme.value = 'social-injustice'; ui.theme.dispatch('change');
  ui.character.value = 'mrs-cratchit'; ui.character.dispatch('change');
  assert.equal(ui.visible().length, 1);
  assert.match(ui.visible()[0].textContent, /twice-turned/);
  ui.form.reset();
  assert.equal(ui.visible().length, 37);
});
