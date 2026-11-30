(() => {
  const reader = document.querySelector('#q3-reader');
  const toolbar = reader.querySelector('.q3-toolbar');
  const modes = toolbar.querySelectorAll('button');

  const leads = reader.querySelectorAll('.q3-lead');

  function alignNote(lead) {
    const line = lead.querySelector('.q3-evidence').getClientRects()[0];
    if (line) {
      const offset = line.top - lead.getBoundingClientRect().top;
      lead.parentElement.style.setProperty('--q3-note-offset', offset + 'px');
    }
  }

  function alignNotes() {
    leads.forEach(alignNote);
  }

  function showNotes(view) {
    reader.dataset.view = view;
    if (view !== 'plain') alignNotes();
    for (const button of modes) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === view));
    }
  }

  for (const button of modes) {
    button.addEventListener('click', () => {
      showNotes(reader.dataset.view === button.dataset.mode ? 'plain' : button.dataset.mode);
    });
  }
  if (leads.length) {
    const observer = new ResizeObserver(entries => {
      if (reader.dataset.view !== 'plain') entries.forEach(entry => alignNote(entry.target));
    });
    leads.forEach(lead => observer.observe(lead));
    document.fonts.ready.then(alignNotes);
  }
  showNotes('plain');
  toolbar.hidden = false;
})();
