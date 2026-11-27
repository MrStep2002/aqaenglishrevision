import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createDocument } from './theme-revision-test-dom.mjs';

const page = readFileSync(new URL('../src/an-inspector-calls/key-quotes.html', import.meta.url), 'utf8');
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
    document, browser, form, window, entries,
    theme: document.getElementById('quote-theme'),
    character: document.getElementById('quote-character'),
    search: document.getElementById('quote-search'),
    visible: () => entries.filter(entry => !entry.hidden),
    status: document.getElementById('quote-result-count'),
  };
}

test('quotes remain readable without scripts and repeated extracts have one entry with combined analysis', () => {
  const { document, entries, form } = setup(false);
  assert(form.hidden);
  assert(entries.length > 50);
  assert(entries.every(entry => !entry.hidden));
  assert.equal(document.body.querySelectorAll("details, summary").length, 0, "Analysis must not require expanding a disclosure");
  const ids = document.body.querySelectorAll('[id]').map(node => node.id);
  assert.equal(new Set(ids).size, ids.length);
  const quotes = entries.filter(entry => entry.dataset.kind === 'quote').map(entry => entry.querySelector('.quote-text').textContent.trim());
  assert.equal(new Set(quotes.map(q => q.toLowerCase().replace(/\W/g, ''))).size, quotes.length);
  assert.equal(quotes.filter(q => q.includes('unsinkable')).length, 1);
  assert.equal(quotes.filter(q => q.includes('mind his own business')).length, 1);
  assert.equal(quotes.filter(q => q.includes('cheap labour')).length, 1);
  assert(quotes.every(q => !q.includes('(Act ')), 'Act references belong in the attribution, not the quote');
  assert(quotes.every(q => (q.match(/“/g) || []).length === (q.match(/”/g) || []).length), 'Quotation marks should stay balanced');
  const birling = document.getElementById('quote-cannot-accept-responsibility');
  assert.match(birling.textContent, /hyperbole/);
  assert.match(birling.textContent, /modal verb/);
  const own = document.getElementById('quote-mind-his-own-business');
  assert.match(own.textContent, /youngsters/);
  assert.match(own.textContent, /masculine values/);
  assert.match(document.getElementById('quote-inspector-closing-speech').textContent, /mic drop/);
});

test('theme and character filters intersect, include quotes about characters, and reset completely', () => {
  const ui = setup();
  assert(!ui.form.hidden);
  ui.theme.value = 'responsibility'; ui.theme.dispatch('change');
  ui.character.value = 'sheila-birling'; ui.character.dispatch('change');
  assert(ui.visible().length > 0);
  assert(ui.visible().every(node => node.dataset.themes.split(' ').includes('responsibility') && node.dataset.characters.split(' ').includes('sheila-birling')));
  assert(!ui.document.getElementById('quote-young-ones').hidden);
  assert(ui.document.getElementById('quotes-staging').parentElement.hidden === false);
  ui.search.value = 'not-a-real-quotation'; ui.search.dispatch('input');
  assert.equal(ui.visible().length, 0);
  assert(!ui.document.getElementById('quote-no-results').hidden);
  assert(ui.browser.querySelectorAll('[data-quote-group]').every(group => group.hidden));
  ui.form.reset();
  assert.equal(ui.visible().length, ui.entries.length);
  assert(ui.document.getElementById('quote-no-results').hidden);
});

test('search finds the continuously visible analysis and handles both apostrophe styles', () => {
  const ui = setup();
  ui.search.value = 'provincial roots'; ui.search.dispatch('input');
  const match = ui.document.getElementById('quote-cannot-accept-responsibility');
  assert(!match.hidden);
  assert.match(match.textContent, /provincial roots/);
  assert.equal(match.querySelectorAll('details, summary, [hidden]').length, 0);
  ui.form.reset();
  assert.equal(ui.visible().length, ui.entries.length);
  ui.search.value = "can't accept"; ui.search.dispatch('input');
  const straight = ui.visible().map(node => node.id);
  ui.search.value = 'can’t accept'; ui.search.dispatch('input');
  assert.deepEqual(ui.visible().map(node => node.id), straight);
});

test('a direct link reveals a quote hidden by the active filters', () => {
  const ui = setup();
  ui.character.value = 'eva-smith'; ui.character.dispatch('change');
  const target = ui.document.getElementById('quote-unsinkable');
  let scrolled = false;
  target.scrollIntoView = () => { scrolled = true; };
  assert(target.hidden);
  ui.window.location.hash = '#quote-unsinkable';
  ui.window.listeners.hashchange();
  assert(!target.hidden);
  assert(scrolled);
  assert.equal(ui.character.value, '');
});

test('one chronological list per character retains Staging and all original priority quotes', () => {
  const { document, entries } = setup(false);
  assert.deepEqual(document.body.querySelectorAll('h1, h2, h3, h4').map(node => [node.tagName, node.textContent]), [
    ['H1', 'Key Quotes'], ['H2', 'Key quotes:'], ['H3', 'Staging'],
    ['H3', 'Mr Birling'], ['H3', 'Mrs Birling'], ['H3', 'Sheila'], ['H3', 'Eric'],
    ['H3', 'Gerald'], ['H3', 'Inspector'], ['H3', 'Eva Smith']
  ]);
  assert.equal(entries.length, 66);
  const staging = document.getElementById('quotes-staging').parentElement;
  assert.deepEqual(staging.querySelectorAll('[data-quote-entry]').map(node => node.id), [
    'quote-lighting', 'quote-heavy-looking', 'quote-massiveness', 'quote-hands-him-the-ring'
  ]);
  const top = entries.filter(node => node.hasAttribute('data-top-quote'));
  assert.equal(top.length, 30);
  assert.deepEqual(top.map(node => node.id).sort(), ["quote-accept-no-blame", "quote-all-nonsense", "quote-ask-for-the-earth", "quote-bees-in-a-hive", "quote-being-childish", "quote-between-us", "quote-cannot-accept-responsibility", "quote-chain-of-events", "quote-did-not-give-in", "quote-engagement-ring", "quote-girls-of-that-class", "quote-heavy-looking", "quote-higher-wages", "quote-intensely-grateful", "quote-labour-costs", "quote-learnt-anything", "quote-massiveness", "quote-mind-his-own-business", "quote-more-upset", "quote-never-again", "quote-no-more-than-duty", "quote-no-power", "quote-not-cheap-labour", "quote-not-the-same-people", "quote-pressure-to-bear", "quote-turns-nasty", "quote-unsinkable", "quote-we-all-killed-her", "quote-we-have-been-had", "quote-will-not-believe"]);
  for (const node of entries) {
    assert.equal(node.querySelectorAll('.quote-top-tag').length, node.hasAttribute('data-top-quote') ? 1 : 0);
  }
  assert(document.getElementById('quote-heavy-looking').hasAttribute('data-top-quote'));
  assert(document.getElementById('quote-massiveness').hasAttribute('data-top-quote'));
  assert(!document.getElementById('quote-hands-him-the-ring').hasAttribute('data-top-quote'));
  assert(!document.getElementById('quote-lighting').hasAttribute('data-top-quote'));
});

// Expected sequences were checked against the play, including the order within each act.
const expectedOrder = {
  "staging": [
    "quote-lighting",
    "quote-heavy-looking",
    "quote-massiveness",
    "quote-hands-him-the-ring"
  ],
  "mr-birling": [
    "quote-unsinkable",
    "quote-honours-list",
    "quote-police-court-scandal",
    "quote-bees-in-a-hive",
    "quote-mind-his-own-business",
    "quote-horrid-business",
    "quote-cannot-accept-responsibility",
    "quote-labour-costs",
    "quote-give-thousands",
    "quote-almost-certain-knighthood",
    "quote-we-have-been-had"
  ],
  "mrs-birling": [
    "quote-arthur-should-not",
    "quote-when-you-are-married",
    "quote-absurd-business",
    "quote-girls-of-that-class",
    "quote-lord-mayor-magistrate",
    "quote-women-of-the-town",
    "quote-pressure-to-bear",
    "quote-no-power",
    "quote-accept-no-blame",
    "quote-will-not-believe",
    "quote-eric-stole-money",
    "quote-no-more-than-duty",
    "quote-did-not-give-in"
  ],
  "sheila-birling": [
    "quote-last-summer",
    "quote-squiffy",
    "quote-engagement-ring",
    "quote-quite-young-pretty",
    "quote-not-cheap-labour",
    "quote-never-again",
    "quote-he-knows",
    "quote-respect-you-more",
    "quote-not-the-same-people",
    "quote-beginning-to-wonder",
    "quote-cruel-and-vile",
    "quote-learnt-anything",
    "quote-being-childish",
    "quote-does-not-matter-who",
    "quote-between-us"
  ],
  "eric-birling": [
    "quote-higher-wages",
    "quote-turns-nasty",
    "quote-same-rotten-story",
    "quote-we-all-killed-her"
  ],
  "gerald-croft": [
    "quote-sheila-excused",
    "quote-intensely-grateful",
    "quote-more-upset",
    "quote-all-nonsense",
    "quote-all-right-now"
  ],
  "inspector-goole": [
    "quote-quite-so",
    "quote-chain-of-events",
    "quote-ask-for-the-earth",
    "quote-share-our-guilt",
    "quote-young-ones",
    "quote-rough-diary",
    "quote-public-men",
    "quote-stammer-and-yammer",
    "quote-family-relationships",
    "quote-inspector-closing-speech"
  ],
  "eva-smith": [
    "quote-eva-smith-name",
    "quote-daisy-renton-name",
    "quote-criticisms-of-eva",
    "quote-was-eva-the-same-person"
  ]
};

test('each character follows the verified play sequence before and after filtering', () => {
  const ui = setup();
  for (const [slug, expected] of Object.entries(expectedOrder)) {
    const group = ui.document.getElementById('quotes-' + slug).parentElement;
    assert.deepEqual(group.querySelectorAll('[data-quote-entry]').map(node => node.id), expected);
  }
  ui.character.value = 'sheila-birling'; ui.character.dispatch('change');
  for (const group of ui.browser.querySelectorAll('[data-quote-group]')) {
    const orders = group.querySelectorAll('[data-kind="quote"]').filter(node => !node.hidden)
      .map(node => Number(node.dataset.playOrder));
    assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
  }
  assert.equal(ui.document.getElementById('quote-no-more-than-duty').dataset.act, '3');
  assert.equal(ui.document.getElementById('quote-he-knows').dataset.act, '1');
});

test('character filters still find descriptions under Staging and clearing restores every entry', () => {
  const ui = setup();
  ui.character.value = 'mr-birling'; ui.character.dispatch('change');
  assert(!ui.document.getElementById('quote-heavy-looking').hidden);
  ui.character.value = 'inspector-goole'; ui.character.dispatch('change');
  assert(!ui.document.getElementById('quote-massiveness').hidden);
  ui.form.reset();
  assert.equal(ui.visible().length, 66);
});

test('Top Quotes selects exactly the original shortlist and combines with character and search', () => {
  const ui = setup();
  assert.equal(ui.theme.querySelector('[value="top-quotes"]').textContent, 'Top Quotes');
  ui.theme.value = 'top-quotes'; ui.theme.dispatch('change');
  const expected = ui.entries.filter(node => node.dataset.topQuote === 'true').map(node => node.id);
  assert.equal(ui.visible().length, 30);
  assert.deepEqual(ui.visible().map(node => node.id), expected);
  ui.character.value = 'sheila-birling'; ui.character.dispatch('change');
  assert(ui.visible().length > 0);
  assert(ui.visible().every(node => node.dataset.topQuote === 'true' && node.dataset.characters.split(' ').includes('sheila-birling')));
  ui.search.value = 'never'; ui.search.dispatch('input');
  assert(ui.visible().some(node => node.id === 'quote-never-again'));
  assert(ui.visible().every(node => node.dataset.topQuote === 'true'));
  ui.form.reset();
  assert.equal(ui.visible().length, 66);
  assert.equal(ui.theme.value, '');
});
