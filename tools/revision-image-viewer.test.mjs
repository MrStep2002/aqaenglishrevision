import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createDocument } from './theme-revision-test-dom.mjs';

const script = readFileSync(new URL('../src/assets/js/revision-image-viewer.js', import.meta.url), 'utf8');
function setup(slug, supported = true) {
  const page = readFileSync(new URL(`../src/${slug}/key-quotes.html`, import.meta.url), 'utf8');
  const document = createDocument(page);
  document.querySelectorAll = selector => document.body.querySelectorAll(selector);
  document.documentElement = document.createElement('html');
  const dialog = document.getElementById('revision-image-viewer');
  dialog.getBoundingClientRect = () => ({left:100, right:900, top:100, bottom:700});
  if (!supported) dialog.showModal = undefined;
  vm.runInNewContext(script, {document});
  return { document, dialog, link:document.body.querySelector('[data-revision-image]'), close:dialog.querySelector('[data-viewer-close]'), image:dialog.querySelector('[data-viewer-image]') };
}

for (const slug of ['an-inspector-calls','a-christmas-carol']) {
  test(`${slug} opens the correct image, locks page scrolling and returns focus on close`, () => {
    const ui = setup(slug);
    assert(!ui.dialog.open);
    const href = ui.link.getAttribute('href');
    assert(href.endsWith('.webp'));
    const event = ui.link.dispatch('click',{button:0});
    assert(event.defaultPrevented);
    assert(ui.dialog.open);
    assert.equal(ui.image.getAttribute('src'),href);
    assert.equal(ui.image.getAttribute('alt'),ui.link.querySelector('img').getAttribute('alt'));
    assert.equal(ui.document.getElementById('revision-image-title').textContent,ui.link.dataset.imageTitle);
    assert(ui.document.documentElement.classList.contains('revision-image-open'));
    assert.equal(ui.document.activeElement,ui.close);
    assert.match(ui.close.textContent,/×.*Close/);
    ui.close.click();
    assert(!ui.dialog.open);
    assert(!ui.document.documentElement.classList.contains('revision-image-open'));
    assert.equal(ui.document.activeElement,ui.link);
  });
}

test('outside clicks dismiss the viewer, while image clicks and drags from inside do not', () => {
  const ui = setup('a-christmas-carol');
  ui.link.dispatch('click',{button:0});
  ui.dialog.dispatch('pointerdown',{target:ui.image, clientX:300, clientY:300});
  ui.dialog.dispatch('click',{clientX:20, clientY:20});
  assert(ui.dialog.open, 'Dragging from the image to the backdrop must not dismiss it');
  ui.dialog.dispatch('pointerdown',{clientX:300, clientY:300});
  ui.dialog.dispatch('click',{clientX:300, clientY:300});
  assert(ui.dialog.open, 'Padding inside the dialog is not the backdrop');
  ui.dialog.dispatch('pointerdown',{clientX:20, clientY:20});
  ui.dialog.dispatch('click',{clientX:20, clientY:20});
  assert(!ui.dialog.open);
  assert.equal(ui.document.activeElement,ui.link);
});

test('modified clicks and browsers without native dialog support retain the original image link', () => {
  const ui = setup('a-christmas-carol');
  assert(!ui.link.dispatch('click',{button:0,ctrlKey:true}).defaultPrevented);
  assert(!ui.link.dispatch('click',{button:1}).defaultPrevented);
  assert(!ui.dialog.open);
  const fallback = setup('an-inspector-calls',false);
  assert(!fallback.link.dispatch('click',{button:0}).defaultPrevented);
  assert(!fallback.dialog.open);
});
