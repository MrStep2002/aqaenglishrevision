const { createHash } = require('node:crypto');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

// Keep authoring and validation in the existing templates and bank readers.
// Only explicitly marked game banks are extracted; other JSON stays inline.
function deferGameBanks(html, outputDirectory) {
  return html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (tag, attributes, source) => {
    if (!/\bdata-game-bank(?:\s|=|$)/i.test(attributes)
      || !/\btype=["']application\/json["']/i.test(attributes) || !source.trim()) return tag;
    JSON.parse(source); // Fail the build rather than publish a malformed bank.
    const hash = createHash('sha256').update(source).digest('hex').slice(0, 24);
    const url = `/assets/game-banks/${hash}.json`;
    const filename = path.join(outputDirectory, url.slice(1));
    mkdirSync(path.dirname(filename), { recursive: true });
    writeFileSync(filename, source);
    return `<script${attributes} data-bank-src="${url}"></script>`;
  });
}

module.exports = { deferGameBanks };
