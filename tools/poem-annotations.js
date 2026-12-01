// Publish a reading copy of the existing interactive notes; the poem pages remain
// the single source of the analysis and comparison links.
const { parseDocument, DomUtils } = require('htmlparser2');

function hasClass(node, className) {
  return (node.attribs?.class || '').split(/\s+/).includes(className);
}

function poemAnnotations(html) {
  const document = parseDocument(html || '');
  const readers = DomUtils.findAll(node => node.attribs && 'data-poem-reader' in node.attribs, document.children);
  const notes = [];
  for (const reader of readers) {
    const rows = DomUtils.findAll(node => hasClass(node, 'poem-row'), reader.children);
    rows.forEach((row, index) => {
      const phrase = DomUtils.findOne(node => hasClass(node, 'poem-phrase'), row.children);
      const analysis = DomUtils.findOne(node => node.name === 'template' && node.attribs['data-note'] === 'analysis', row.children);
      const comparisons = DomUtils.findOne(node => node.name === 'template' && node.attribs['data-note'] === 'links', row.children);
      if (!phrase || !analysis) return;
      notes.push({
        phrase: DomUtils.textContent(phrase).replace(/\s+/g, ' ').trim(),
        location: row.attribs['data-location'] || `Line ${index + 1}`,
        analysis: DomUtils.getInnerHTML(analysis),
        comparisons: comparisons ? DomUtils.getInnerHTML(comparisons) : ''
      });
    });
  }
  return notes;
}

module.exports = { poemAnnotations };
