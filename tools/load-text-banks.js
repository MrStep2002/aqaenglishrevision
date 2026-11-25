const { readFileSync, statSync, existsSync } = require('node:fs');
const path = require('node:path');
const readCsv = require('./read-csv');
const readTags = require('./read-theme-tags');
const readClues = require('./read-clue-bank');
const readParagraphs = require('./read-paragraph-bank');
const readCorrections = require('./read-word-formation-bank');
const readAnalysis = require('./read-analysis-gaps-bank');
const readQuotes = require('./read-quotes-bank');
const readSentences = require('./read-serve-your-sentence-bank');
const readEnquiry = require('./read-brumley-enquiry-bank');
const readThemeBanks = require('./read-theme-revision-bank');
const rootDirectory = path.join(__dirname, '..');
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const cache = new Map();
const carolArcadeSources=['street','vocabulary','quotes','context'];
const dependencies = {
  'quote-recall':['quotes'], 'quote-builder':['quotes'], 'context-quiz':['context'],
  'plot-order':['plotOrder'], 'plot-quiz':['plotQuiz'], 'word-formation':['corrections'],
  'word-in-context':['sentences'], hangman:['hangman'], crossword:['crossword'], wordsearch:['crossword'],
  'connecting-wall':['wall'], 'essay-jigsaw':['paragraphs'], 'analysis-gaps':['analysis'],
  'fog-run':['maze'], 'freds-or-dead':['street'], 'earnings-game':[], 'brumley-enquiry':['enquiry'],
  'christmas-eve-dash':carolArcadeSources, 'marleys-chain-breaker':carolArcadeSources,
  'theme-revision':['quotes','plotQuiz','context','vocabulary','paragraphs','analysis','corrections'],
};
const readerNames = {plotQuiz:'plotQuizBank', vocabulary:'vocabularyBank', crossword:'crosswordBank', hangman:'hangmanBank', wall:'connectingWallBank'};

function getTextSettings(text, {root = rootDirectory, registry} = {}) {
  registry ??= JSON.parse(readFileSync(path.join(root, 'src/_data/revisionTexts.json'), 'utf8'));
  if (!registry[text]) throw new Error(`Unknown revision text: ${text}`);
  const config = structuredClone(registry[text]);
  if (!config.themes || !Array.isArray(config.enabledGames) || config.enabledGames.some(id => !Object.hasOwn(dependencies,id))
    || !Number.isInteger(config.plot?.count) || config.plot.count<2 || !/^[a-z]+$/.test(config.plot.column)
    || !/^[a-z]+$/.test(config.plot.plural) || config.levels?.length!==3
    || config.quotePools?.map(pool=>pool.value).join(',')!=='10,25,50') throw new Error(`${text}: invalid revision text configuration`);
  const directory = path.resolve(root,config.dataDirectory), allowed = path.join(root,'src/assets/data');
  if (directory!==allowed && !directory.startsWith(allowed+path.sep)) throw new Error(`${text}: data directory must be under src/assets/data`);
  const files = Object.fromEntries(Object.entries(config.banks).map(([key,name])=>{
    const file=path.resolve(directory,name);
    if (!file.startsWith(directory+path.sep)) throw new Error(`${text}: ${key} must stay in its data folder`);
    return [key,file];
  }));
  const urls=Object.fromEntries(Object.entries(files).map(([key,file])=>[key,'/'+path.relative(path.join(root,'src'),file).split(path.sep).join('/')]));
  return {...config,text,basePath:'/'+text,files,urls};
}

function readContext(filename, settings) {
  const rows=JSON.parse(readFileSync(filename,'utf8'));
  if (!Array.isArray(rows) || !rows.length) throw new Error(`${filename}: context bank is empty`);
  for (const [index,row] of rows.entries()) {
    if (!row.question || !Array.isArray(row.choices) || row.choices.length!==4
      || row.choices.some(choice=>typeof choice!=='string'||!choice.trim())
      || new Set(row.choices.map(choice=>choice.toLowerCase())).size!==4 || !Array.isArray(row.themes)) throw new Error(`${filename} row ${index+1}: invalid context question`);
    if (row.themes.length) readTags(row.themes.join(';'),`${filename} row ${index+1}`,[...Object.keys(settings.themes),...(settings.contextTags||[])]);
  }
  return rows;
}

function validatePlot(filename, settings) {
  const [header,...rows]=readCsv(readFileSync(filename,'utf8'));
  if (header.join(',')!==`order,${settings.plot.column},moment`) throw new Error(`${filename}: invalid plot header`);
  const orders=new Set(), groups=new Set();
  rows.forEach(([order,unit,moment,...extra],index)=>{
    if (extra.length || !/^\d+$/.test(order) || orders.has(Number(order)) || !/^\d+$/.test(unit)
      || Number(unit)<1 || Number(unit)>settings.plot.count || !moment?.trim() || /[\r\n]/.test(moment)) throw new Error(`${filename} row ${index+2}: invalid plot event`);
    orders.add(Number(order)); groups.add(Number(unit));
  });
  if (groups.size!==settings.plot.count) throw new Error(`${filename}: missing ${settings.plot.column}`);
}

async function compile(settings, needed) {
  const banks={};
  for (const key of needed) {
    const filename=settings.files[key];
    if (readerNames[key]) banks[key]=JSON.parse(await require('./banks/'+readerNames[key])(filename,settings));
    else if (key==='quotes') banks.quotes=readQuotes(filename,settings);
    else if (key==='context') banks.context=readContext(filename,settings);
    else if (key==='paragraphs'||key==='corrections') banks[key]=JSON.parse((key==='paragraphs'?readParagraphs:readCorrections)(path.basename(filename),{directory:path.dirname(filename),themes:settings.themes}));
    else if (key==='analysis') banks.analysis=readAnalysis(filename,settings.themes);
    else if (key==='enquiry') banks.enquiry=readEnquiry(filename);
    else if (key==='sentences') banks.sentences=JSON.parse(readSentences(readFileSync(filename,'utf8'),{filename}));
    else if (key==='maze'||key==='street') banks[key]=readClues(readFileSync(filename,'utf8'),{label:filename,minimumAnswers:key==='maze'?3:10});
    else if (key==='plotOrder') validatePlot(filename,settings);
  }
  if (settings.enabledGames.includes('wordsearch')) banks.wordsearch=JSON.parse(require('./banks/wordsearchBank')(settings.files.crossword, settings.wordsearchSourceLevels));
  const result={revision:{...settings,files:undefined,enabled:Object.fromEntries(settings.enabledGames.map(id=>[id,true]))},themeRevisionTitles:settings.themes};
  if (settings.enabledGames.some(id => dependencies[id] === carolArcadeSources)) {
    const { buildCarolArcadeBank } = await import('./build-carol-arcade-bank.mjs');
    result.carolArcadeBank = json(buildCarolArcadeBank(banks));
  }
  const aliases={brumleyEnquiryBank:'enquiry',plotQuizBank:'plotQuiz',vocabularyBank:'vocabulary',serveYourSentenceBank:'sentences',crosswordBank:'crossword',wordsearchBank:'wordsearch',hangmanBank:'hangman',connectingWallBank:'wall',fogRunBank:'maze',fredsOrDeadBank:'street',wordFormationBank:'corrections'};
  for (const [alias,key] of Object.entries(aliases)) result[alias]=banks[key]?json(banks[key]):null;
  result.quoteBuilderBank=banks.quotes?json(banks.quotes.map(item=>item.tiles).filter(tiles=>tiles.length>1)):null;
  if (settings.enabledGames.includes('quote-builder') && !banks.quotes.some(item=>item.tiles.length>1)) throw new Error(`${settings.files.quotes}: Quote Builder needs at least one orderable quotation`);
  result.analysisGapsBanks=banks.analysis?Object.fromEntries(Object.entries(banks.analysis).map(([key,deck])=>[key,json(deck)])):{};
  result.themeRevisionBanks=settings.enabledGames.includes('theme-revision')?readThemeBanks(settings.themes,{
    quotes:banks.quotes,plot:banks.plotQuiz,context:banks.context,vocabulary:banks.vocabulary,jigsaw:banks.paragraphs,corrections:banks.corrections,
  },banks.analysis):{};
  if (settings.enabledGames.includes('theme-revision')) {
    for (const [theme,source] of Object.entries(result.themeRevisionBanks)) {
      const bank=JSON.parse(source);
      for (const [index,level] of ['Foundation','Intermediate','Advanced'].entries()) {
        const quotes=bank.quotes.filter(item=>item.pool<=[10,25,50][index]);
        const checks={'quote gap':quotes.some(item=>item.blanks.length),'quote order':quotes.some(item=>item.tiles.length>1),plot:bank.plot.length,context:bank.context.length,vocabulary:bank.vocabulary.some(item=>item.level===index+1),jigsaw:bank.jigsaw.some(item=>item.level===level),corrections:bank.corrections.some(item=>item.level===level),analysis:bank.analysis.some(item=>item.level===level)};
        const missing=Object.entries(checks).filter(([,count])=>!count).map(([format])=>format);
        if (missing.length) throw new Error(`${theme}, ${level}: missing Theme Revision content for ${missing.join(', ')}`);
      }
    }
  }
  result.revision.client={text:settings.text,basePath:settings.basePath,pictureDirectory:settings.pictureDirectory,gamePages:settings.gamePages,enabledGames:settings.enabledGames};
  return result;
}

async function loadTextBanks(text, options={}) {
  const settings=getTextSettings(text,options), needed=[...new Set(settings.enabledGames.flatMap(id=>dependencies[id]))];
  try {
    const stamps=needed.map(key=>{
      if (!settings.files[key]) throw new Error(`Missing bank mapping: ${key}`);
      const stat=statSync(settings.files[key],{bigint:true});
      return `${key}:${stat.mtimeNs}:${stat.size}`;
    });
    const key=json([settings,stamps]);
    if (!cache.has(key)) cache.set(key,compile(settings,needed));
    return await cache.get(key);
  } catch (error) { throw new Error(`[${text}] ${error.message}`,{cause:error}); }
}

function paragraphBankForText(filename,text) {
  const settings=getTextSettings(text);
  if (!settings.enabledGames.includes('essay-jigsaw')) throw new Error(`${text}: Essay Jigsaw is not enabled`);
  return readParagraphs(filename,{directory:path.dirname(settings.files.paragraphs),themes:settings.themes});
}

function publicBankFiles(options={}) {
  const root=options.root||rootDirectory, registry=options.registry||JSON.parse(readFileSync(path.join(root,'src/_data/revisionTexts.json'),'utf8')), copies={};
  for (const text of Object.keys(registry)) {
    const settings=getTextSettings(text,{root,registry});
    // Register existing fetched-bank files before enabling their games. This
    // lets a preview pick up a newly enabled activity without a config reset.
    for (const bank of ['quotes','context','plotOrder']) if (settings.files[bank] && existsSync(settings.files[bank])) copies[path.relative(root,settings.files[bank])]=settings.urls[bank].slice(1);
  }
  return copies;
}
module.exports={loadTextBanks,getTextSettings,paragraphBankForText,publicBankFiles,clearTextBankCache:()=>cache.clear()};
