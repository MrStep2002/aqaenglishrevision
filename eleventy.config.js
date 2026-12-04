// Eleventy settings for the AQA English Revision site.
// Pages live in src/ as plain HTML with a short header ("front matter") on top.
// `npm start` previews the site at http://localhost:8080 ; `npm run build` writes it to _site/.

const revisionTexts = require('./src/_data/revisionTexts.json');
const { paragraphBankForText, publicBankFiles, clearTextBankCache } = require('./tools/load-text-banks');
const { deferGameBanks } = require('./tools/defer-game-banks');
const { poemAnnotations } = require('./tools/poem-annotations');
const { extractAnnotations } = require('./tools/extract-annotations');
const { checkPoetryEssay } = require('./tools/check-poetry-essays');

module.exports = function (eleventyConfig) {
  eleventyConfig.addWatchTarget('src/assets/data/');
  eleventyConfig.addWatchTarget('src/lang-paper-1/q1-extracts/');
  eleventyConfig.addWatchTarget('src/_data/revisionTexts.json');
  eleventyConfig.on('eleventy.before', clearTextBankCache);
  let outputDirectory;
  eleventyConfig.on('eleventy.before', ({ directories }) => { outputDirectory = directories.output; });
  eleventyConfig.addTransform('deferGameBanks', function (html) {
    return typeof this.outputPath === 'string' && this.outputPath.endsWith('.html')
      ? deferGameBanks(html, outputDirectory) : html;
  });
  eleventyConfig.addTransform('checkPoetryEssays', function (html) {
    return checkPoetryEssay(html, this.inputPath);
  });
  eleventyConfig.addFilter('paragraphBank', paragraphBankForText);
  eleventyConfig.addFilter('poemAnnotations', poemAnnotations);
  eleventyConfig.addFilter('extractAnnotations', extractAnnotations);
  // Images, styles and scripts are copied across untouched.
  // Only our own files are published. The old pictures in src/assets/images/ (other people's, from
  // the Google Sites version) are no longer used or published; only the mouse logo in images/site/ is.
  // Read static assets from source during local preview. Production builds still copy them.
  eleventyConfig.setServerPassthroughCopyBehavior("passthrough");
  eleventyConfig.addPassthroughCopy({ "src/assets/css": "assets/css" });
  eleventyConfig.addPassthroughCopy({ "src/assets/js": "assets/js" });
  eleventyConfig.addPassthroughCopy("src/lang-paper-2/q1-extracts.json");
  eleventyConfig.addPassthroughCopy("src/lang-paper-2/q3-extracts.json");
  eleventyConfig.addPassthroughCopy(publicBankFiles({ registry: revisionTexts }));
  // The new pictures (web-sized copies, made from the originals kept outside this folder)
  eleventyConfig.addPassthroughCopy({ "src/assets/pictures": "assets/pictures" });
  // Small responsive copies for the anthology cards; full illustrations stay separate.
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/cards");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/ozymandias-walter-hero-clean.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/ozymandias-walter-hero-cascade.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/london-hero-v2.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/london-main-v2.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/the-prelude-hero-v2.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/the-prelude-main-v2.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/my-last-duchess-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/my-last-duchess-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/charge-light-brigade-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/charge-light-brigade-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/exposure-hero-watercolour.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/exposure-main-watercolour.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/storm-on-the-island-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/storm-on-the-island-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/bayonet-charge-hero-running.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/bayonet-charge-main-crop.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/remains-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/remains-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/poppies-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/poppies-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/war-photographer-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/war-photographer-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/the-emigree-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/the-emigree-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/checking-out-me-history-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/checking-out-me-history-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/kamikaze-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/kamikaze-main.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/tissue-hero.jpg");
  eleventyConfig.addPassthroughCopy("src/poetry-anthology/images/tissue-main.jpg");
  eleventyConfig.addPassthroughCopy({ "src/assets/images/site/mouse.svg": "assets/images/site/mouse.svg" });
  eleventyConfig.addPassthroughCopy({ "src/assets/images/site/mouse-white.svg": "assets/images/site/mouse-white.svg" });
  eleventyConfig.ignores.add("src/assets/**");

  // Page addresses have no ".html" or trailing slash (as on Google Sites): /macbeth/plot is macbeth/plot.html.
  eleventyConfig.addFilter("clean", (url) =>
    (url || "").replace(/index\.html$/, "").replace(/\.html$/, "") || "/");

  // Every page starts with its title banner (<section class="banner" ...>). The template lifts it out
  // and shows it as the page's coloured title plate, above the contents column and the page itself.
  eleventyConfig.addFilter("splitBanner", (html) => {
    const m = /<section class="banner([^"]*)"(?: style="([^"]*)")?>([\s\S]*?)<\/section>/.exec(html || "");
    if (!m) return { found: false, extra: "", style: "", inner: "", rest: html || "" };
    return {
      found: true,
      extra: m[1].trim(),
      style: m[2] || "",
      inner: m[3],
      rest: html.slice(0, m.index) + html.slice(m.index + m[0].length),
    };
  });

  // Finds the menu entry (from src/_data/nav.json) with a given address.
  // Reading time for the title plate: words in the page (tags stripped) at 200 a minute.
  eleventyConfig.addFilter("readingTime", (html) => {
    const words = (html || "").replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ")
      .replace(/&[a-z#0-9]+;/gi, " ").split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
    return { words, wordsText: (Math.round(words / 10) * 10).toLocaleString("en-GB"), minutes: Math.max(1, Math.round(words / 200)) };
  });
  eleventyConfig.addFilter("findUrl", (list, url) => (list || []).find((i) => i.url === url) || null);

  // Pages marked `draft: true` show up when previewing locally, but are left out of the live site.
  eleventyConfig.addPreprocessor("drafts", "html", (data) => {
    if (data.draft && process.env.ELEVENTY_RUN_MODE === "build") {
      return false;
    }
  });

  return {
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    templateFormats: ["html", "njk", "md"],
    // Page content is plain HTML: don't run it through a template language,
    // so characters like {{ or {% in essays can never break the build.
    htmlTemplateEngine: false,
    markdownTemplateEngine: false,
  };
};
