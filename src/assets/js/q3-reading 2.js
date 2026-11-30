(() => {
  const reader = document.querySelector('#q3-reader');
  const toolbar = reader.querySelector('.q3-toolbar');
  const modes = toolbar.querySelectorAll('button');

  function showNotes(view) {
    reader.dataset.view = view;
    for (const button of modes) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === view));
    }
  }

  for (const button of modes) {
    button.addEventListener('click', () => {
      showNotes(reader.dataset.view === button.dataset.mode ? 'plain' : button.dataset.mode);
    });
  }
  showNotes('plain');
  toolbar.hidden = false;
})();
