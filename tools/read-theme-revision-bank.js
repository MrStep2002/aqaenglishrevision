module.exports = function readThemeRevisionBanks(themes, sources, analysisDecks) {
  return Object.fromEntries(Object.entries(themes).map(([theme, title]) => {
    const tagged = items => items.filter(item => item.themes?.includes(theme));
    const bank = {
      theme, title,
      quotes: tagged(sources.quotes),
      plot: tagged(sources.plot),
      context: tagged(sources.context),
      vocabulary: sources.vocabulary,
      jigsaw: tagged(sources.jigsaw),
      corrections: tagged(sources.corrections),
      analysis: analysisDecks[theme].map(item => ({ ...item, themes: [theme] })),
    };
    return [theme, JSON.stringify(bank).replaceAll('<', '\\u003c')];
  }));
};
