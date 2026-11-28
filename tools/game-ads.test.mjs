import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const source = readFileSync(new URL('../src/assets/js/game-ads.js', import.meta.url), 'utf8');
const { chooseGameAds, gameAds, gameAdUrl } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const themePages = { change: 4, christmas: 5, compassion: 4, family: 3, greed: 6, 'social-injustice': 4 };

test('fixed adverts stay fixed and random slots exclude pinned games without repeats', () => {
  const slots = ['theme-revision', 'earnings-game', ...Array(6).fill('random')];
  for (const random of [() => 0, () => 0.5, () => 0.999999]) {
    const ids = chooseGameAds(slots, random).map(game => game.id);
    assert.deepEqual(ids.slice(0, 2), ['theme-revision', 'earnings-game']);
    assert.equal(new Set(ids).size, slots.length);
  }
  assert.deepEqual(slots, ['theme-revision', 'earnings-game', ...Array(6).fill('random')]);
});

test('every other game can appear in an unpinned random slot', () => {
  const ids = chooseGameAds(['theme-revision', ...Array(gameAds.length - 1).fill('random')]).map(game => game.id);
  assert.deepEqual(new Set(ids), new Set(gameAds.map(game => game.id)));
});

test('theme games retain the current theme and other games use their source lesson', () => {
  for (const game of gameAds) {
    assert.equal(gameAdUrl(game, '/a-christmas-carol/family'),
      `/a-christmas-carol/${game.theme ? 'family' : game.page}${game.pageLink ? '' : '#play-' + game.id}`);
    const directory = game.texts?.[0] === 'an-inspector-calls' ? 'aic' : 'acc';
    const portrait = new URL(`../src/assets/pictures/${directory}/game-${game.image}.jpg`, import.meta.url);
    const landscape = new URL(`../src/assets/pictures/${directory}/game-${game.image}-landscape.jpg`, import.meta.url);
    assert.ok(existsSync(portrait), `Missing portrait: ${game.id}`);
    assert.ok(existsSync(landscape), `Missing landscape: ${game.id}`);
  }
});

test('all theme pages have editable numbered slots with the required fixed adverts', () => {
  for (const [slug, count] of Object.entries(themePages)) {
    const html = readFileSync(new URL(`../src/a-christmas-carol/${slug}.html`, import.meta.url), 'utf8');
    const slots = [...html.matchAll(/<aside class="margin-card game-ad-slot" id="([^"]+)" data-game-slot="([^"]+)"/g)];
    assert.equal(slots.length, count, slug);
    assert.ok(slots.every(slot => /^game-slot-\d{2}$/.test(slot[1])));
    assert.equal(slots[0][2], 'theme-revision', slug);
    assert.equal(slots[1][2], slug === 'greed' ? 'earnings-game' : 'random', slug);
    assert.ok(slots.slice(slug === 'greed' ? 2 : 1).every(slot => slot[2] === 'random'), slug);
    const launchers = ['play-theme-revision', 'play-plot-quiz', 'play-analysis-gaps'];
    if (slug === 'greed') launchers.push('play-earnings-game', 'play-plot-order', 'play-quote-recall');
    for (const id of launchers) {
      assert.equal([...html.matchAll(new RegExp(`id="${id}"`, 'g'))].length, 1, `${slug}: ${id}`);
    }
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${slug}: duplicate ID`);
  }
});

test('non-theme adverts send Plot Quiz and Analysis Gaps to their full-bank source pages', () => {
  const resources = { basePath: '/a-christmas-carol', gamePages: { 'plot-quiz': 'plot', 'analysis-gaps': 'essays' } };
  for (const slug of ['characters', 'plot', 'context']) {
    for (const [id, page] of Object.entries(resources.gamePages)) {
      const game = gameAds.find(game => game.id === id);
      assert.equal(gameAdUrl(game, '/a-christmas-carol/' + slug, resources, false), `/a-christmas-carol/${page}#play-${id}`);
    }
  }
});

test('Characters, Plot and Context have their requested first game and numbered random slots', () => {
  const pages = { characters: ['quote-recall', 9], plot: ['plot-order', 5], context: ['context-quiz', 4] };
  for (const [slug, [pinned, count]] of Object.entries(pages)) {
    const html = readFileSync(new URL(`../src/a-christmas-carol/${slug}.html`, import.meta.url), 'utf8');
    const slots = [...html.matchAll(/<aside class="margin-card game-ad-slot" id="([^"]+)" data-game-slot="([^"]+)"/g)];
    assert.equal(slots.length, count, slug);
    assert.equal(slots[0][2], pinned, slug);
    assert(slots.slice(1).every(slot => slot[2] === 'random'), slug);
    assert.deepEqual(slots.map(slot => slot[1]), Array.from({ length: count }, (_, i) => 'game-slot-' + String(i + 1).padStart(2, '0')));
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, slug + ': duplicate IDs');
  }
});


test('essay adverts rotate in both texts and link directly to their own essays page', () => {
  const registry = JSON.parse(readFileSync(new URL('../src/_data/revisionTexts.json', import.meta.url), 'utf8'));
  const essay = gameAds.find(advert => advert.id === 'essays');
  for (const text of ['a-christmas-carol', 'an-inspector-calls']) {
    const resources = {...registry[text], basePath: '/' + text};
    const available = gameAds.filter(advert => advert.pageLink || (advert.id !== 'theme-revision' && resources.enabledGames.includes(advert.id)));
    const slots = ['quote-recall', ...Array(available.length - 1).fill('random')];
    const choices = chooseGameAds(slots, () => 0.5, resources.enabledGames, text);
    assert.equal(choices[0].id, 'quote-recall');
    assert.equal(choices.filter(advert => advert.id === 'essays').length, 1);
    assert.equal(new Set(choices.map(advert => advert.id)).size, choices.length);
    assert(choices.every(advert => advert.pageLink || resources.enabledGames.includes(advert.id)));
    for (const isTheme of [true, false]) {
      assert.equal(gameAdUrl(essay, '/' + text + '/context', resources, isTheme), '/' + text + '/essays');
    }
    for (const suffix of ['', '-landscape']) {
      assert(existsSync(new URL('../src' + resources.pictureDirectory + '/game-essays' + suffix + '.jpg', import.meta.url)));
    }
  }
  assert.deepEqual(chooseGameAds(['random'], () => 0, [], 'macbeth'), [undefined]);
});

test('Inspector pages have the requested opening game and random numbered slots through the article', () => {
  const firstGames = {characters: 'quote-recall', plot: 'plot-quiz', context: 'context-quiz',
    age: 'theme-revision', 'capitalism-vs-socialism': 'theme-revision', class: 'theme-revision',
    gender: 'theme-revision', responsibility: 'theme-revision', 'dramatic-techniques': 'theme-revision',
    'key-quotes': 'random', 'revision-essay-titles': 'random'};
  for (const [slug, first] of Object.entries(firstGames)) {
    const html = readFileSync(new URL('../src/an-inspector-calls/' + slug + '.html', import.meta.url), 'utf8');
    const slots = [...html.matchAll(/<aside class="margin-card game-ad-slot" id="([^"]+)" data-game-slot="([^"]+)"[\s\S]*?<\/aside>/g)];
    assert(slots.length >= (slug === 'revision-essay-titles' ? 2 : 3), slug);
    assert.equal(slots[0][2], first, slug);
    assert(slots.slice(1).every(slot => slot[2] === 'random'), slug);
    assert.deepEqual(slots.map(slot => slot[1]), slots.map((_, i) => 'game-slot-' + String(i + 1).padStart(2, '0')));
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, slug + ' duplicate ID');
    const essay = slots.find(slot => slot[0].includes('href="/an-inspector-calls/essays"'));
    assert(essay, slug + ' essay fallback');
    assert(!essay[0].includes('aria-haspopup'), slug);
    for (const slot of slots) {
      for (const [, image] of slot[0].matchAll(/(?:src|srcset)="(\/assets\/pictures\/aic\/[^\"]+)"/g)) {
        assert(existsSync(new URL('../src' + image, import.meta.url)), image);
      }
    }
    if (first !== 'random') assert.equal([...html.matchAll(new RegExp(`id="play-${first}"`, 'g'))].length, 1, slug);
    if (first === 'theme-revision') {
      assert(slots[0][0].includes('game-theme-' + slug + '.jpg'), slug);
      for (const game of ['plot-quiz', 'analysis-gaps']) {
        assert.equal([...html.matchAll(new RegExp(`id="play-${game}"`, 'g'))].length, 1, slug);
      }
    }
  }
});
