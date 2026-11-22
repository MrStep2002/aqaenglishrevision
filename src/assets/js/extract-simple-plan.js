/* One page: points, evidence, paragraphs. All student input uses selections. */
(() => {
  'use strict';
  const data = JSON.parse(document.getElementById('sp-data').textContent);
  const $ = id => document.getElementById(id);
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const byId = items => new Map(items.map(item => [item.id, item]));
  const levels = byId(data.levels), ideas = byId(data.ideas), quotes = byId(data.quotes), moments = byId(data.moments);
  const state = {level:'foundation', points:[], quotes:[], moments:[], assignments:{}, planVisible:false};
  const level = () => levels.get(state.level);
  const assignment = id => state.assignments[id] ||= {quote:'', moment:''};
  const short = text => text.length > 68 ? text.slice(0, 65) + '…' : text;
  function message(text) { $('sp-plan-message').textContent = text; $('sp-plan-message').hidden = !text; }
  function invalidatePlan() {
    const wasVisible = state.planVisible;
    state.planVisible = false;
    $('sp-plan-output').hidden = true;
    $('sp-plan-output').replaceChildren();
    message(wasVisible ? 'Your choices have changed. Show your plan again when you’re ready.' : '');
  }
  function cleanAssignments() {
    state.points.forEach(id => {
      const a = assignment(id);
      if (!state.quotes.includes(a.quote)) a.quote = '';
      if (!state.moments.includes(a.moment)) a.moment = '';
    });
  }
  function renderIdeas() {
    $('sp-ideas').innerHTML = level().ideas.map(id => {
      const idea = ideas.get(id);
      return `<label class="sp-idea${state.points.includes(id) ? ' is-selected' : ''}"><input type="checkbox" name="plan-point" value="${id}" ${state.points.includes(id) ? 'checked' : ''}><span><strong>${esc(idea.text[state.level])}</strong>${state.level === 'foundation' ? `<span class="sp-theme">${idea.themes.map(esc).join(' · ')}</span>` : ''}</span></label>`;
    }).join('');
    $('sp-idea-message').textContent = state.points.length ? `${state.points.length} ${state.points.length === 1 ? 'point' : 'points'} chosen` : '';
  }
  function updatePhrases() {
    document.querySelectorAll('.sp-quote').forEach(el => {
      const id = el.dataset.quote, available = level().quotes.includes(id), selected = state.quotes.includes(id);
      el.classList.toggle('is-available', available); el.classList.toggle('is-selected', selected);
      if (available) {
        el.setAttribute('role', 'button'); el.tabIndex = 0;
        el.setAttribute('aria-pressed', String(selected));
        el.setAttribute('aria-controls', 'sp-picked-quotes');
        el.setAttribute('aria-label', `${selected ? 'Chosen quotation' : 'Choose quotation'}: ${el.textContent}`);
      } else {
        ['role','tabindex','aria-pressed','aria-controls','aria-label'].forEach(attr => el.removeAttribute(attr));
      }
    });
  }
  function renderQuotes() {
    $('sp-quote-count').textContent = `${state.quotes.length} chosen`;
    $('sp-picked-quotes').innerHTML = state.quotes.length ? state.quotes.map(id => {
      const q = quotes.get(id);
      return `<article class="sp-picked-quote"><div><blockquote>“${esc(q.text)}”</blockquote>${state.level === 'foundation' ? `<p class="sp-small">${esc(q.hint)}</p>` : state.level === 'intermediate' ? `<p class="sp-small">Look closely at ${esc(q.words)}.</p>` : ''}</div><button class="sp-text-button" type="button" data-remove-quote="${id}" aria-label="Remove quotation: ${esc(q.label)}">Remove</button></article>`;
    }).join('') : '<p class="sp-empty">Your selected quotations will appear here.</p>';
    updatePhrases();
  }
  function momentExtra(m, selected) {
    if (state.level === 'advanced' && !selected) return '';
    return `<span class="sp-book-quote">“${esc(m.quote)}”</span>${state.level === 'foundation' || (state.level === 'intermediate' && selected) ? `<span class="sp-moment-context">${esc(m.context)}</span>` : ''}`;
  }
  function renderMoments() {
    $('sp-moments').innerHTML = level().moments.map(id => {
      const m = moments.get(id), selected = state.moments.includes(id);
      return `<label class="sp-moment${selected ? ' is-selected' : ''}"><input type="checkbox" name="book-moment" value="${id}" ${selected ? 'checked' : ''}><span><span class="sp-label">Stave ${m.stave}</span><strong>${esc(m.title)}</strong><span id="sp-moment-extra-${id}">${momentExtra(m, selected)}</span></span></label>`;
    }).join('');
    $('sp-moment-count').textContent = `${state.moments.length} ${state.moments.length === 1 ? 'moment' : 'moments'} chosen`;
  }
  function updateMoments() {
    document.querySelectorAll('[name="book-moment"]').forEach(input => {
      const selected = state.moments.includes(input.value);
      input.checked = selected; input.closest('.sp-moment').classList.toggle('is-selected', selected);
      $(`sp-moment-extra-${input.value}`).innerHTML = momentExtra(moments.get(input.value), selected);
    });
    $('sp-moment-count').textContent = `${state.moments.length} ${state.moments.length === 1 ? 'moment' : 'moments'} chosen`;
  }
  function quotePreview(id) {
    const a = assignment(id), q = quotes.get(a.quote);
    return q ? `<blockquote class="sp-assigned-quote">“${esc(q.text)}”</blockquote>` : '';
  }
  function momentPreview(id) {
    const a = assignment(id), m = moments.get(a.moment);
    return m ? `<p class="sp-assigned-moment"><strong>Stave ${m.stave}:</strong> “${esc(m.quote)}”</p>${state.level === 'foundation' ? `<p class="sp-small">${esc(m.context)}</p>` : ''}` : '';
  }
  function helpFor(id) {
    const idea = ideas.get(id), q = quotes.get(assignment(id).quote);
    if (state.level === 'advanced') return '';
    if (state.level === 'intermediate') return `<p class="sp-small"><strong>Explain:</strong> ${esc(idea.prompt)}</p>`;
    return `<div class="sp-help"><p><strong>Explain:</strong> ${esc(idea.help)}</p>${q ? `<p>${esc(q.hint)}</p>` : ''}</div>`;
  }
  function orderedOptions(items, recommended) {
    return state.level === 'foundation' ? [...items].sort((a, b) => Number(recommended.includes(b)) - Number(recommended.includes(a))) : items;
  }
  function renderParagraphs() {
    cleanAssignments();
    $('sp-paragraphs').innerHTML = state.points.length ? state.points.map((id, index) => {
      const idea = ideas.get(id), a = assignment(id);
      const quoteOptions = orderedOptions(state.quotes, idea.quoteIds).map(qid => `<option value="${qid}" ${a.quote === qid ? 'selected' : ''}>${state.level === 'foundation' && idea.quoteIds.includes(qid) ? 'Suggested: ' : ''}${esc(short(quotes.get(qid).text))}</option>`).join('');
      const momentOptions = orderedOptions(state.moments, idea.momentIds).map(mid => `<option value="${mid}" ${a.moment === mid ? 'selected' : ''}>${state.level === 'foundation' && idea.momentIds.includes(mid) ? 'Suggested: ' : ''}Stave ${moments.get(mid).stave}: ${esc(moments.get(mid).title)}</option>`).join('');
      return `<article class="sp-paragraph" data-paragraph="${id}"><div class="sp-paragraph-top"><h3 id="sp-paragraph-title-${id}" tabindex="-1">Paragraph ${index + 1}</h3><div class="sp-move-controls"><button type="button" class="sp-text-button" data-move="-1" data-idea="${id}" ${index === 0 ? 'disabled' : ''} aria-label="Move ${esc(idea.label)} earlier">Earlier</button><button type="button" class="sp-text-button" data-move="1" data-idea="${id}" ${index === state.points.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(idea.label)} later">Later</button></div></div><p class="sp-point"><strong>${esc(idea.text[state.level])}</strong></p><label class="sp-select-label" for="sp-extract-${id}">Extract quotation</label><select id="sp-extract-${id}" data-assign="quote" data-idea="${id}" ${state.quotes.length ? '' : 'disabled'}><option value="">${state.quotes.length ? 'Choose from your quotations' : 'Choose quotations in the extract above'}</option>${quoteOptions}</select><div id="sp-quote-preview-${id}">${quotePreview(id)}</div><label class="sp-select-label" for="sp-book-${id}">Elsewhere in the book</label><select id="sp-book-${id}" data-assign="moment" data-idea="${id}" ${state.moments.length ? '' : 'disabled'}><option value="">${state.moments.length ? 'Choose from your moments' : 'Choose moments from the book above'}</option>${momentOptions}</select><div id="sp-book-preview-${id}">${momentPreview(id)}</div><div id="sp-help-${id}">${helpFor(id)}</div></article>`;
    }).join('') : '<p class="sp-empty">Choose your points above. Your paragraphs will appear here.</p>';
  }
  function setLevel(id) {
    if (!levels.has(id)) return;
    const previousCount = state.points.length + state.quotes.length + state.moments.length;
    state.level = id;
    state.points = state.points.filter(point => level().ideas.includes(point));
    state.quotes = state.quotes.filter(quote => level().quotes.includes(quote));
    state.moments = state.moments.filter(moment => level().moments.includes(moment));
    cleanAssignments(); invalidatePlan(); renderAll();
    if (state.points.length + state.quotes.length + state.moments.length < previousCount) $('sp-idea-message').textContent = 'This level uses fewer choices. Review your remaining points and evidence.';
  }
  function renderAll() {
    document.body.dataset.support = state.level;
    $('sp-level').value = state.level;
    $('sp-level-description').textContent = level().description;
    renderIdeas(); renderQuotes(); renderMoments(); renderParagraphs();
  }
  function complete() {
    return state.points.length > 0 && state.points.every(id => {
      const a = assignment(id);
      return level().ideas.includes(id) && state.quotes.includes(a.quote) && state.moments.includes(a.moment);
    });
  }
  function buildPlan() {
    if (!state.points.length) {
      message('Choose a point above to start your plan.');
      document.querySelector('[name="plan-point"]').focus();
      return;
    }
    const missing = state.points.find(id => !state.quotes.includes(assignment(id).quote) || !state.moments.includes(assignment(id).moment));
    if (missing) {
      const needQuote = !state.quotes.includes(assignment(missing).quote), number = state.points.indexOf(missing) + 1;
      message(`Choose ${needQuote ? 'an extract quotation' : 'a moment from the rest of the book'} for paragraph ${number}.`);
      const select = $(`sp-${needQuote ? 'extract' : 'book'}-${missing}`);
      if (select.disabled) document.getElementById(needQuote ? 'the-extract' : 'rest-of-book').scrollIntoView({block:'start'});
      else { select.focus(); select.scrollIntoView({block:'center'}); }
      return;
    }
    state.planVisible = true; message('');
    $('sp-plan-output').innerHTML = `<p class="sp-label">${esc(level().label)} · Your choices</p><h2 tabindex="-1" id="sp-finished-title">Your essay plan</h2><p class="sp-plan-question">${esc(data.question)}</p><p><strong>Opening:</strong> Give a short answer to the question and introduce the ideas you will explore.</p>${state.points.map((id, index) => {
      const idea = ideas.get(id), a = assignment(id), q = quotes.get(a.quote), m = moments.get(a.moment);
      return `<article class="sp-plan-paragraph"><p class="sp-label">Paragraph ${index + 1}</p><h3>${esc(idea.text[state.level])}</h3><p class="sp-evidence-label">From the extract</p><blockquote>“${esc(q.text)}”</blockquote><p class="sp-evidence-label">Stave ${m.stave} · ${esc(m.title)}</p><blockquote>“${esc(m.quote)}”</blockquote>${state.level === 'foundation' ? `<p class="sp-small">${esc(m.context)}</p>` : ''}${helpFor(id)}</article>`;
    }).join('')}<p><strong>Ending:</strong> Bring your points together. What has changed in Scrooge, and what has he learnt?</p><div class="sp-write-prompt"><p><strong>Now use your plan to write.</strong></p><p>Make your point, use the evidence and explain how it answers the question. You can practise aloud or on paper.</p></div><button id="sp-download" class="sp-button" type="button">Download plan</button><p class="sp-small">This is an outline to develop in your own words.</p>`;
    $('sp-plan-output').hidden = false;
    $('sp-finished-title').focus({preventScroll:true});
    $('sp-plan-output').scrollIntoView({block:'start'});
  }
  function planText() {
    const lines = [data.question, '', `${level().label.toUpperCase()} · ESSAY PLAN`, '', 'Opening: Give your answer to the question and introduce your ideas.', ''];
    state.points.forEach((id, index) => {
      const idea = ideas.get(id), a = assignment(id), q = quotes.get(a.quote), m = moments.get(a.moment);
      lines.push(`PARAGRAPH ${index + 1}`, `Point: ${idea.text[state.level]}`, `Extract: “${q.text}”`, `Elsewhere: Stave ${m.stave}, ${m.title}: “${m.quote}”`);
      if (state.level === 'foundation') lines.push(`Explain: ${idea.help}`, q.hint, m.context);
      if (state.level === 'intermediate') lines.push(`Explain: ${idea.prompt}`);
      lines.push('');
    });
    lines.push('Ending: Bring your points together. What has changed in Scrooge, and what has he learnt?', '', 'Develop the outline in your own words. Make a point, use evidence, explain it.');
    return lines.join('\n');
  }
  document.addEventListener('change', event => {
    const el = event.target;
    if (el.id === 'sp-level') { setLevel(el.value); return; }
    if (el.name === 'plan-point' && level().ideas.includes(el.value)) {
      if (el.checked) {
        if (state.points.length >= 3) { el.checked = false; $('sp-idea-message').textContent = 'Keep up to three points for this practice plan. Uncheck one to choose another.'; return; }
        state.points.push(el.value);
      } else { state.points = state.points.filter(id => id !== el.value); delete state.assignments[el.value]; }
      el.closest('.sp-idea').classList.toggle('is-selected', el.checked);
      $('sp-idea-message').textContent = `${state.points.length} ${state.points.length === 1 ? 'point' : 'points'} chosen`;
      invalidatePlan(); renderParagraphs();
    } else if (el.name === 'book-moment' && level().moments.includes(el.value)) {
      state.moments = el.checked ? [...state.moments, el.value] : state.moments.filter(id => id !== el.value);
      invalidatePlan(); updateMoments(); renderParagraphs();
    } else if (el.dataset.assign && state.points.includes(el.dataset.idea)) {
      const type = el.dataset.assign, id = el.dataset.idea;
      if (type !== 'quote' && type !== 'moment') return;
      if (el.value && !(type === 'quote' ? state.quotes : state.moments).includes(el.value)) return;
      assignment(id)[type] = el.value; invalidatePlan();
      $(`sp-${type === 'quote' ? 'quote' : 'book'}-preview-${id}`).innerHTML = type === 'quote' ? quotePreview(id) : momentPreview(id);
      $(`sp-help-${id}`).innerHTML = helpFor(id);
    }
  });
  function toggleQuote(id) {
    if (!level().quotes.includes(id)) return;
    state.quotes = state.quotes.includes(id) ? state.quotes.filter(qid => qid !== id) : [...state.quotes, id];
    invalidatePlan(); renderQuotes(); renderParagraphs();
  }
  document.addEventListener('click', event => {
    const el = event.target.closest('button, .sp-quote');
    if (!el || el.disabled) return;
    if (el.dataset.quote) { toggleQuote(el.dataset.quote); return; }
    if (el.dataset.removeQuote) { toggleQuote(el.dataset.removeQuote); return; }
    if (el.dataset.move && state.points.includes(el.dataset.idea)) {
      const index = state.points.indexOf(el.dataset.idea), next = index + Number(el.dataset.move);
      if (next < 0 || next >= state.points.length) return;
      [state.points[index], state.points[next]] = [state.points[next], state.points[index]];
      invalidatePlan(); renderParagraphs(); $(`sp-paragraph-title-${el.dataset.idea}`).focus();
      message('Paragraph order updated.'); return;
    }
    if (el.id === 'sp-reset') {
      state.points = []; state.quotes = []; state.moments = []; state.assignments = {};
      invalidatePlan(); renderAll(); $('the-question').scrollIntoView({block:'start'}); return;
    }
    if (el.id === 'sp-download' && state.planVisible && complete()) {
      const url = URL.createObjectURL(new Blob([planText()], {type:'text/plain;charset=utf-8'}));
      const link = document.createElement('a'); link.href = url; link.download = `scrooge-${state.level}-plan.txt`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
  document.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.sp-quote.is-available')) { event.preventDefault(); toggleQuote(event.target.dataset.quote); }
  });
  $('sp-plan-form').addEventListener('submit', event => { event.preventDefault(); buildPlan(); });
  const layoutObserver = new ResizeObserver(() => {
    document.body.style.setProperty('--sp-header-h', `${document.querySelector('.site-header').getBoundingClientRect().height}px`);
    document.body.style.setProperty('--sp-jump-h', `${document.querySelector('.sp-jump').getBoundingClientRect().height}px`);
  });
  layoutObserver.observe(document.querySelector('.site-header'));
  layoutObserver.observe(document.querySelector('.sp-jump'));
  renderAll();
})();
