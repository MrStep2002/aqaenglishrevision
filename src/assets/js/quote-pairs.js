(() => {
  const reader = document.querySelector('[data-quote-pair-reader]');
  if (!reader) return;
  const toolbar = reader.querySelector('.quote-pair-toolbar');
  const toggle = toolbar.querySelector('button');
  const instructions = toolbar.querySelector('p');
  const fallback = reader.querySelector('[data-quote-pair-notes]');
  const notes = [...fallback.querySelectorAll('.quote-pair-note')];
  let active = null;
  let pinned = false;
  let hideTimer;

  function hideNote() {
    clearTimeout(hideTimer);
    if (active) active.note.hidden = true;
    active = null;
    pinned = false;
  }

  function positionNote() {
    if (!active) return;
    const { button, note } = active;
    const anchor = button.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const inset = 12;
    const gap = 8;
    const bottomLimit = clientHeight - inset - note.offsetHeight;
    const below = anchor.bottom + gap;
    const top = below <= bottomLimit ? below : anchor.top - gap - note.offsetHeight;
    note.style.left = Math.max(inset, Math.min(anchor.left, clientWidth - inset - note.offsetWidth)) + 'px';
    note.style.top = Math.max(inset, Math.min(top, bottomLimit)) + 'px';
  }

  function showNote(quote) {
    clearTimeout(hideTimer);
    if (active !== quote) {
      hideNote();
      active = quote;
      quote.note.hidden = false;
    }
    positionNote();
  }

  function hideAfterLeaving() {
    // Allow the pointer to cross the gap between the quote and its note.
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (active && !pinned && document.activeElement !== active.button) hideNote();
    }, 160);
  }

  const quotes = [...reader.querySelectorAll('[data-quote-pair]')].map(text => {
    const note = document.getElementById(text.dataset.quotePair);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quote-pair-phrase';
    button.textContent = text.textContent;
    button.setAttribute('aria-describedby', note.id);
    const quote = { text, button, note };

    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') showNote(quote);
    });
    button.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch') hideAfterLeaving();
    });
    button.addEventListener('focus', () => showNote(quote));
    button.addEventListener('blur', hideAfterLeaving);
    button.addEventListener('click', () => {
      if (active === quote && pinned) {
        hideNote();
        return;
      }
      showNote(quote);
      pinned = true;
    });
    return quote;
  });

  for (const note of notes) {
    note.hidden = true;
    note.setAttribute('role', 'tooltip');
    note.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    note.addEventListener('pointerleave', hideAfterLeaving);
    reader.append(note);
  }

  toggle.addEventListener('click', () => {
    const enabled = toggle.getAttribute('aria-pressed') === 'false';
    toggle.setAttribute('aria-pressed', String(enabled));
    instructions.hidden = !enabled;
    hideNote();
    for (const { text, button } of quotes) {
      if (enabled) text.replaceWith(button);
      else button.replaceWith(text);
    }
  });

  document.addEventListener('pointerdown', event => {
    if (active && !active.button.contains(event.target) && !active.note.contains(event.target)) hideNote();
  });
  document.addEventListener('focusin', event => {
    if (active && event.target !== active.button) hideNote();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideNote();
  });
  window.addEventListener('resize', positionNote);
  window.addEventListener('scroll', () => {
    if (!active) return;
    const anchor = active.button.getBoundingClientRect();
    if (anchor.bottom < 0 || anchor.top > document.documentElement.clientHeight) hideNote();
    else positionNote();
  }, { passive: true });

  fallback.hidden = true;
  toolbar.hidden = false;
})();
