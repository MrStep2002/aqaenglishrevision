(() => {
  const layout = document.querySelector('.q3-reading-layout');
  const box = layout.querySelector('.q3-note-box');
  const links = Array.from(layout.querySelectorAll('.q3-note-link'));
  const notes = links.map(link => document.getElementById(link.hash.slice(1)));
  const mobile = window.matchMedia('(max-width: 799px)');
  const header = document.querySelector('.site-header');
  let active = -1;
  let lastReadingIndex = -1;
  let pending = false;

  function select(index) {
    if (index === active) return;
    if (active >= 0) {
      links[active].removeAttribute('aria-current');
      notes[active].hidden = true;
      notes[active].querySelector('details').open = false;
    }
    active = index;
    links[index].setAttribute('aria-current', 'true');
    notes[index].hidden = false;
    box.scrollTop = 0;
  }

  function followScroll() {
    pending = false;
    const start = header.getBoundingClientRect().bottom + (mobile.matches ? box.offsetHeight : 0);
    const readingLine = start + (window.innerHeight - start) * 0.25;
    let index = 0;
    for (let i = 1; i < links.length; i++) {
      if (links[i].getBoundingClientRect().top > readingLine) break;
      index = i;
    }
    if (index !== lastReadingIndex) {
      lastReadingIndex = index;
      select(index);
    }
  }

  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(followScroll);
    }
  }

  links.forEach((link, index) => {
    notes[index].hidden = true;
    link.setAttribute('aria-controls', notes[index].id);
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      followScroll();
      select(index);
      if (event.detail === 0) notes[index].querySelector('summary').focus({ preventScroll: true });
    });
  });
  box.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      notes[active].querySelector('details').open = false;
      links[active].focus({ preventScroll: true });
    }
  });
  layout.dataset.ready = '';
  followScroll();
  const target = notes.findIndex(note => '#' + note.id === location.hash);
  if (target >= 0) {
    links[target].scrollIntoView({ block: 'center' });
    followScroll();
    select(target);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  new ResizeObserver(schedule).observe(layout.querySelector('article'));
  document.fonts.ready.then(schedule);
})();
