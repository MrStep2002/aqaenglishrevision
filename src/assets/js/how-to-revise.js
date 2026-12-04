(() => {
  const tablist = document.querySelector('.revise-tabs');
  if (!tablist) return;

  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

  function selectTab(index) {
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
  }

  function selectLinkedSubject(scroll = false) {
    const target = document.getElementById(location.hash.slice(1));
    const index = panels.findIndex(panel => panel.contains(target));
    if (index < 0) return;

    selectTab(index);
    if (scroll) target.scrollIntoView();
  }

  function activateTab(index) {
    selectTab(index);
    history.replaceState(history.state, '', `#${panels[index].id}`);
  }

  panels.forEach((panel, index) => {
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tabs[index].id);
    panel.tabIndex = 0;
    tabs[index].addEventListener('click', () => activateTab(index));
  });

  tablist.addEventListener('keydown', event => {
    const current = tabs.indexOf(event.target);
    let next;
    switch (event.key) {
      case 'ArrowLeft':
        next = (current - 1 + tabs.length) % tabs.length;
        break;
      case 'ArrowRight':
        next = (current + 1) % tabs.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = tabs.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    activateTab(next);
    tabs[next].focus();
  });

  selectTab(0);
  selectLinkedSubject();
  tablist.hidden = false;
  window.addEventListener('hashchange', () => selectLinkedSubject(true));
})();
