// Filters the rendered quotations; all entries remain readable without JavaScript.
(function () {
  'use strict';
  var browser = document.getElementById('quote-browser');
  var form = document.getElementById('quote-filters');
  if (!browser || !form) return;

  var theme = form.querySelector('[name="theme"]');
  var character = form.querySelector('[name="character"]');
  var search = form.querySelector('[name="q"]');
  var status = document.getElementById('quote-result-count');
  var empty = document.getElementById('quote-no-results');
  var groups = Array.from(browser.querySelectorAll('[data-quote-group]'));
  var collections = Array.from(browser.querySelectorAll('[data-quote-collection]'));

  function normalise(value) {
    return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[‘’]/g, "'").replace(/[–—]/g, '-')
      .replace(/\s+/g, ' ').trim();
  }

  var entries = Array.from(browser.querySelectorAll('[data-quote-entry]')).map(function (node) {
    return {
      node: node,
      themes: node.dataset.themes.split(' '),
      top: node.dataset.topQuote === 'true',
      characters: node.dataset.characters.split(' '),
      text: normalise(node.textContent),
      note: node.dataset.kind === 'note',
      linked: node.dataset.kind === 'linked'
    };
  });

  function update() {
    var terms = normalise(search.value).split(' ').filter(Boolean);
    var quotes = 0, notes = 0, linked = 0;
    entries.forEach(function (entry) {
      var themeMatches = !theme.value || (theme.value === 'top-quotes' ? entry.top
        : theme.value === 'quotes-that-link' ? entry.linked : entry.themes.includes(theme.value));
      var visible = themeMatches
        && (!character.value || entry.characters.includes(character.value))
        && terms.every(function (term) { return entry.text.includes(term); });
      entry.node.hidden = !visible;
      if (visible) {
        if (entry.linked) linked++; else if (entry.note) notes++; else quotes++;
      }
    });
    groups.forEach(function (group) {
      group.hidden = !Array.from(group.querySelectorAll('[data-quote-entry]'))
        .some(function (node) { return !node.hidden; });
    });
    collections.forEach(function (collection) {
      collection.hidden = !Array.from(collection.querySelectorAll('[data-quote-entry]'))
        .some(function (node) { return !node.hidden; });
    });
    groups.concat(collections).forEach(function (group) {
      var heading = group.querySelector('h2, h3');
      document.querySelectorAll('.contents .otp a').forEach(function (link) {
        if (link.getAttribute('href') === '#' + heading.id) link.parentElement.hidden = group.hidden;
      });
    });
    var parts = [];
    if (quotes) parts.push(quotes + (quotes === 1 ? ' quote' : ' quotes'));
    if (notes) parts.push(notes + (notes === 1 ? ' character note' : ' character notes'));
    if (linked) parts.push(linked + (linked === 1 ? ' linked quote set' : ' linked quote sets'));
    var summary = parts.length > 2 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts.join(' and ');
    status.textContent = parts.length ? 'Showing ' + summary + '.' : 'No matching entries.';
    empty.hidden = quotes + notes + linked > 0;
  }

  form.addEventListener('submit', function (event) { event.preventDefault(); });
  theme.addEventListener('change', update);
  character.addEventListener('change', update);
  search.addEventListener('input', update);
  form.addEventListener('reset', function (event) {
    event.preventDefault();
    theme.value = ''; character.value = ''; search.value = '';
    update();
  });

  // A link to a quote should still work when a previous filter would hide it.
  function revealLinkedQuote() {
    var id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch (_) { return; }
    var target = id && document.getElementById(id);
    if (!target || !browser.contains(target)) return;
    if (target.hidden || target.closest('[data-quote-group]')?.hidden || target.closest('[data-quote-collection]')?.hidden) {
      form.reset();
      target.scrollIntoView({ block: 'start' });
    }
  }
  window.addEventListener('hashchange', revealLinkedQuote);
  // A repeated click on the same hash does not fire hashchange.
  browser.addEventListener('click', function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (link && link.hash === window.location.hash) revealLinkedQuote();
  });
  form.hidden = false;
  update();
  revealLinkedQuote();
})();
