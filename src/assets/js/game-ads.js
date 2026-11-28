// Slot positions belong to the page HTML; only their advertised activity changes.
export const gameAds = [
  { id: 'theme-revision', title: 'Revise This Theme', image: 'theme-revision', theme: true, themeImages: {
    '/a-christmas-carol/change': 'theme-change',
    '/a-christmas-carol/christmas': 'theme-christmas',
    '/a-christmas-carol/compassion': 'theme-compassion',
    '/a-christmas-carol/family': 'theme-family',
    '/a-christmas-carol/greed': 'theme-greed',
    '/a-christmas-carol/social-injustice': 'theme-social-injustice',
    '/an-inspector-calls/age': 'theme-age',
    '/an-inspector-calls/capitalism-vs-socialism': 'theme-capitalism-vs-socialism',
    '/an-inspector-calls/class': 'theme-class',
    '/an-inspector-calls/dramatic-techniques': 'theme-dramatic-techniques',
    '/an-inspector-calls/responsibility': 'theme-responsibility',
    '/an-inspector-calls/gender': 'theme-gender',
  } },
  { id: 'fog-run', title: 'Fog Run', image: 'fog-run', page: 'key-quotes' },
  { id: 'freds-or-dead', title: 'Fred’s or Dead', image: 'freds-or-dead', page: 'key-quotes' },
  { id: 'quote-recall', title: 'Learn the Quotes', image: 'quote-recall', page: 'key-quotes' },
  { id: 'quote-builder', title: 'Build the Quote', image: 'build-the-quote', page: 'key-quotes' },
  { id: 'context-quiz', title: 'Context Quiz', image: 'context', page: 'context' },
  { id: 'plot-order', title: 'Plot Sort', image: 'plot-order', page: 'plot' },
  { id: 'plot-quiz', title: 'For Plottin’', image: 'for-plottin', theme: true },
  { id: 'word-formation', title: 'Corrections', image: 'corrections', page: 'essays' },
  { id: 'word-in-context', title: 'Serve Your Sentence', image: 'serve-your-sentence', page: 'essays' },
  { id: 'hangman', title: 'Hangman', image: 'hangman', page: 'essays' },
  { id: 'crossword', title: 'Never a Crossword', image: 'never-a-crossword', page: 'essays' },
  { id: 'wordsearch', title: 'Wordsearch', image: 'wordsearch', page: 'essays' },
  { id: 'connecting-wall', title: 'Word Wall', image: 'word-wall', page: 'essays' },
  { id: 'essay-jigsaw', title: 'Essay Jigsaw', image: 'essay-jigsaw', page: 'essays' },
  { id: 'earnings-game', title: 'How Much Work?', image: 'how-much-work', page: 'greed' },
  { id: 'analysis-gaps', title: 'Analysis Gaps', image: 'analysis-gaps', theme: true },
  { id: 'brumley-enquiry', title: 'The Brumley Enquiry', image: 'brumley-enquiry', page: 'brumley-enquiry',
    texts: ['an-inspector-calls'] },
  { id: 'essays', title: 'Read the Essays', image: 'essays', page: 'essays', pageLink: true,
    texts: ['a-christmas-carol', 'an-inspector-calls'] },
];

export function chooseGameAds(slots, random = Math.random, enabledIds = gameAds.map(game => game.id), text) {
  const available = gameAds.filter(game => enabledIds.includes(game.id) || (game.pageLink && game.texts.includes(text)));
  const pinned = new Set(slots.filter(id => id !== 'random'));
  const pool = available.filter(game => game.id !== 'theme-revision' && !pinned.has(game.id));
  for (let index = pool.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [pool[index], pool[other]] = [pool[other], pool[index]];
  }
  let position = 0;
  return slots.map(id => id === 'random'
    ? pool[position++ % pool.length]
    : available.find(game => game.id === id));
}

export function gameAdUrl(game, themePath, resources = {}, isThemePage = true) {
  const basePath = resources.basePath || '/' + themePath.split('/')[1];
  const page = resources.gamePages?.[game.id] || game.page;
  const url = game.theme && isThemePage ? themePath : basePath + '/' + page;
  return game.pageLink ? url : `${url}#play-${game.id}`;
}

if (typeof document !== 'undefined') {
  const resources = JSON.parse(document.documentElement.dataset.revisionConfig || 'null');
  const slots = [...document.querySelectorAll('[data-game-slot]')];
  const choices = chooseGameAds(slots.map(slot => slot.dataset.gameSlot), Math.random, resources?.enabledGames || [], resources?.text);
  const themePath = location.pathname.replace(/\.html$|\/$/g, '');
  const isThemePage = Boolean(document.getElementById('theme-revision'));
  slots.forEach((slot, index) => {
    const game = choices[index];
    if (!game) { slot.hidden = true; return; }
    const control = slot.querySelector('.game-ad-link');
    const image = control.querySelector('img');
    const source = control.querySelector('source');
    if (control.matches('a')) control.href = gameAdUrl(game, themePath, resources, isThemePage);
    const label = game.pageLink ? game.title : `Play ${game.title}`;
    control.dataset.gameTitle = game.title;
    control.setAttribute('aria-label', label);
    if (game.pageLink) control.removeAttribute('aria-haspopup');
    else control.setAttribute('aria-haspopup', 'dialog');
    image.alt = label;
    const artwork = game.themeImages?.[themePath] || game.image;
    image.src = `${resources.pictureDirectory}/game-${artwork}.jpg`;
    source.srcset = `${resources.pictureDirectory}/game-${artwork}-landscape.jpg`;
    slot.dataset.game = game.id;
    slot.setAttribute('aria-label', game.pageLink ? 'Essay revision' : 'Revision game');
  });
}
