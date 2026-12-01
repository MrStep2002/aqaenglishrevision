const { parseDocument, DomUtils } = require('htmlparser2');

// Reuse each question's recommended quotations and original notes; no second copy to maintain.
function extractAnnotations(html) {
  const document = parseDocument(html || '');
  const script = DomUtils.findOne(node => node.name === 'script' && node.attribs.id === 'extract-reader-data', document.children);
  if (!script) return [];
  const data = JSON.parse(DomUtils.textContent(script));
  const quotes = new Map(data.quotes.map(quote => [quote.id, quote]));
  return data.questions.map(question => ({
    label: question.label,
    question: question.text,
    quotes: question.keyQuotes.map(id => quotes.get(id)).filter(Boolean).map(quote => ({
      text: quote.text,
      notes: quote.notes[question.id] || []
    }))
  }));
}

module.exports = { extractAnnotations };
