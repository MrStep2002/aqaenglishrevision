// Enlarge revision sheets without navigating away from the lesson.
(function () {
  'use strict';
  var dialog = document.getElementById('revision-image-viewer');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  var image = dialog.querySelector('[data-viewer-image]');
  var title = document.getElementById('revision-image-title');
  var close = dialog.querySelector('[data-viewer-close]');
  var opener;
  var pressedOutside = false;

  document.querySelectorAll('[data-revision-image]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (dialog.open) return;
      opener = link;
      image.setAttribute('src', link.getAttribute('href'));
      image.setAttribute('alt', link.querySelector('img').getAttribute('alt'));
      title.textContent = link.dataset.imageTitle;
      dialog.showModal();
      document.documentElement.classList.add('revision-image-open');
      close.focus({ preventScroll: true });
    });
  });

  close.addEventListener('click', function () { dialog.close(); });
  // Native dialog supplies the focus trap and Escape key handling.
  dialog.addEventListener('close', function () {
    document.documentElement.classList.remove('revision-image-open');
    pressedOutside = false;
    if (opener) opener.focus({ preventScroll: true });
  });

  function outside(event) {
    var rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom;
  }
  dialog.addEventListener('pointerdown', function (event) {
    pressedOutside = event.target === dialog && outside(event);
  });
  dialog.addEventListener('click', function (event) {
    if (pressedOutside && event.target === dialog && outside(event)) dialog.close();
    pressedOutside = false;
  });
})();
