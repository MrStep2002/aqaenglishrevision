module.exports = function readThemeTags(value, location, allowedThemes) {
  if (!allowedThemes) throw new Error(`${location} needs a configured text theme list.`);
  const themes = new Set(Array.isArray(allowedThemes) ? allowedThemes : Object.keys(allowedThemes));
  const tags = (value ?? '').split(';').map(tag => tag.trim().toLowerCase().replace(/\s+/g, '-'));
  if (tags.some(tag => !themes.has(tag)) || new Set(tags).size !== tags.length) {
    throw new Error(`${location} needs distinct themes separated by semicolons: ${[...themes].join(', ')}.`);
  }
  return tags;
};
