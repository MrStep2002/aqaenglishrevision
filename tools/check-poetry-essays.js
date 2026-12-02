// A missing Eleventy data file otherwise produces a successful build with no essay.
const path = require('node:path');
const { parseDocument, DomUtils } = require('htmlparser2');
const nav = require('../src/_data/nav.json');
const root = path.resolve(__dirname, '..');
const poetryItems = [];
function collectPoetryEssays(items) {
  for (const item of items) {
    if (item.poet || item.annotatedEssay) poetryItems.push(item);
    if (item.children) collectPoetryEssays(item.children);
  }
}
collectPoetryEssays(nav.find(item => item.url === '/poetry-anthology').children);
const poems = new Map(poetryItems.map(item => [path.resolve(root, `src${item.url}.html`), item.title]));
const hasClass = (node, name) => (node.attribs?.class || '').split(/\s+/).includes(name);
const text = node => DomUtils.textContent(node).replace(/\s+/g, ' ').trim();

function checkPoetryEssay(html, inputPath) {
  if (!inputPath || !poems.has(path.resolve(inputPath))) return html;
  const title = poems.get(path.resolve(inputPath));
  const fail = reason => {
    throw new Error(`${title}: ${reason}. Check ${inputPath.replace(/\.html$/, '.11tydata.json')}; numbered backup data files are not loaded by Eleventy.`);
  };
  const document = parseDocument(html || '');
  const section = DomUtils.findOne(node => node.attribs?.id === 'model-essay', document.children);
  if (!section) fail('the main essay section is missing');
  for (let node = section; node; node = node.parent) {
    if (node.name === 'details' || (node.attribs && 'hidden' in node.attribs)) {
      fail('the main essay is hidden or inside a collapsed dropdown');
    }
  }
  const script = DomUtils.findOne(node => node.name === 'script' && node.attribs?.id === 'reader-data', document.children);
  let data;
  try { data = JSON.parse(script ? DomUtils.textContent(script) : ''); }
  catch { fail('the annotation data is missing or invalid'); }
  if (!Array.isArray(data?.paragraphs) || !data.paragraphs.length) fail('no essay paragraphs were loaded');
  const paragraphs = DomUtils.findAll(node => hasClass(node, 'essay-paragraph'), section.children);
  if (paragraphs.length !== data.paragraphs.length) fail('the rendered essay is incomplete');
  for (let i = 0; i < data.paragraphs.length; i++) {
    const segments = data.paragraphs[i].segments;
    if (!Array.isArray(segments) || !segments.length || segments.some(s => typeof s.text !== 'string' || !s.text.trim())) {
      fail(`paragraph ${i + 1} has no complete essay text`);
    }
    const expected = segments.map(s => s.text).join(' ').replace(/\s+/g, ' ').trim();
    if (text(paragraphs[i]) !== expected) fail(`paragraph ${i + 1} is missing text`);
    const chunks = DomUtils.findAll(node => hasClass(node, 'essay-chunk'), paragraphs[i].children);
    if (chunks.length !== segments.length || chunks.some((node, j) => node.attribs?.id !== segments[j].id)) {
      fail(`paragraph ${i + 1} is missing annotation targets`);
    }
  }
  return html;
}

module.exports = { checkPoetryEssay };
