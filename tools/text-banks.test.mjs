import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import nunjucks from 'nunjucks';
import textBanks from './load-text-banks.js';
const { loadTextBanks, getTextSettings, publicBankFiles, clearTextBankCache } = textBanks;

const root=fileURLToPath(new URL('../',import.meta.url));
const registry=JSON.parse(fs.readFileSync(path.join(root,'src/_data/revisionTexts.json'),'utf8'));
const templates=new nunjucks.Environment(new nunjucks.FileSystemLoader(path.join(root,'src/_includes')));
const quoteCSV=(text='We share responsibility.',theme='responsibility')=>'quote,blanks,themes,characters,pool\n'+JSON.stringify(text)+',responsibility|authority|status|profit,'+theme+',inspector-goole,10\n';

function fixture(t, games=['quote-recall','quote-builder']) {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'aqa-text-bank-'));
  t.after(()=>{clearTextBankCache();fs.rmSync(directory,{recursive:true,force:true});});
  const config=structuredClone(registry['an-inspector-calls']);config.enabledGames=games;
  const data=path.join(directory,config.dataDirectory);fs.mkdirSync(data,{recursive:true});
  fs.writeFileSync(path.join(data,'quotes.csv'),quoteCSV());
  return {root:directory,registry:{'an-inspector-calls':config},data,config};
}

test('Inspector loads its enabled games from separate banks without ACC fallback',async()=>{
  const data=await loadTextBanks('an-inspector-calls');
  assert.deepEqual(data.revision.enabledGames,['quote-recall','quote-builder','context-quiz','plot-order','plot-quiz','hangman','crossword','wordsearch','connecting-wall','analysis-gaps','word-formation','essay-jigsaw','brumley-enquiry','earnings-game','word-in-context','theme-revision']);
  const analysis = JSON.parse(data.analysisGapsBanks.essays);
  assert.equal(analysis.length,631);
  assert.equal(JSON.parse(data.serveYourSentenceBank).length,300);
  assert.equal(JSON.parse(data.brumleyEnquiryBank).length,150);
  assert.equal(JSON.parse(data.connectingWallBank).length,48);
  assert.equal(JSON.parse(data.plotQuizBank).length,100);
  assert(JSON.parse(data.quoteBuilderBank).length>0);
  assert(JSON.parse(data.hangmanBank).length>0);
  assert(JSON.parse(data.crosswordBank).words.length>0);
  assert(JSON.parse(data.wordsearchBank).length>=8);
  assert.deepEqual(Object.keys(data.themeRevisionBanks),Object.keys(data.revision.themes));
  assert(!JSON.stringify(data).includes('christmas-carol'));
  assert(!JSON.stringify(data).includes('/pictures/acc/'));
});

test('every enabled Inspector game has an active hub link and a source-page launcher',()=>{
  const config=registry['an-inspector-calls'];
  const hub=fs.readFileSync(path.join(root,'src/an-inspector-calls/games.html'),'utf8');
  const links=[...hub.matchAll(/<a class="card game-image-card" href="\/an-inspector-calls\/([^"#]+)#play-([a-z-]+)"/g)];
  assert.deepEqual(new Set(links.map(link=>link[2])),new Set(config.enabledGames));
  for(const [,page,id] of links){
    if(id==='theme-revision')assert(Object.hasOwn(config.themes,page));
    else assert.equal(page,config.gamePages[id]);
    const html=fs.readFileSync(path.join(root,'src/an-inspector-calls',page+'.html'),'utf8');
    assert.equal([...html.matchAll(new RegExp(`id="play-${id}"`,'g'))].length,1,id);
  }
  for(const theme of Object.keys(config.themes)){
    assert(hub.includes(`/an-inspector-calls/${theme}#play-theme-revision`),theme);
  }
});

test('shared game templates use the configured author and mascot for each text',async()=>{
  for(const [text,author] of [['an-inspector-calls','Priestley'],['a-christmas-carol','Dickens']]){
    const data=await loadTextBanks(text);
    const builder=templates.render('quote-builder.njk',data);
    assert(builder.includes(`build ${author}’s quotation`));
    const hangman=templates.render('hangman.njk',data);
    assert(hangman.includes(`src="${data.revision.hangmanImage}"`));
    assert(fs.existsSync(path.join(root,'src',data.revision.hangmanImage)));
  }
});

test('one Inspector quotation bank supplies both quote activities independently',async t=>{
  const options=fixture(t);const data=await loadTextBanks('an-inspector-calls',options);
  assert.deepEqual(JSON.parse(data.quoteBuilderBank),[['We','share','responsibility.']]);
  assert.equal(data.plotQuizBank,null);
  const markup=templates.renderString('{% from "quote-game.njk" import quiz with context %}{{ quiz("quote-recall","Inspector quotes") }}',data);
  assert(markup.includes('data-quotes="/assets/data/an-inspector-calls/quotes.csv"'));
  assert(markup.includes('Core quotes'));
  assert(!markup.includes('Advent'));
  const published=publicBankFiles(options);
  assert.deepEqual(published,{'src/assets/data/an-inspector-calls/quotes.csv':'assets/data/an-inspector-calls/quotes.csv'});
});

test('theme validation belongs to the selected text',async t=>{
  const options=fixture(t);
  await loadTextBanks('an-inspector-calls',options);
  fs.writeFileSync(path.join(options.data,'quotes.csv'),quoteCSV('We share responsibility.','greed'));
  await assert.rejects(loadTextBanks('an-inspector-calls',options),/an-inspector-calls.*quotes.csv row 2.*themes/s);
});

test('a one-word quotation can start Quote Recall without enabling Quote Builder',async t=>{
  const options=fixture(t,['quote-recall']);
  fs.writeFileSync(path.join(options.data,'quotes.csv'),quoteCSV('Responsibility'));
  await loadTextBanks('an-inspector-calls',options);
  options.config.enabledGames.push('quote-builder');
  await assert.rejects(loadTextBanks('an-inspector-calls',options),/Quote Builder needs at least one orderable quotation/);
});

test('disabled banks can be absent but an enabled missing bank fails with its text and file',async t=>{
  const options=fixture(t,[]);
  fs.unlinkSync(path.join(options.data,'quotes.csv'));
  await loadTextBanks('an-inspector-calls',options);
  options.config.enabledGames=['quote-recall'];
  await assert.rejects(loadTextBanks('an-inspector-calls',options),/\[an-inspector-calls\].*quotes.csv/s);
});

test('changing a quotation row refreshes cached data',async t=>{
  const options=fixture(t);
  const before=await loadTextBanks('an-inspector-calls',options);
  fs.writeFileSync(path.join(options.data,'quotes.csv'),quoteCSV('They accept responsibility.'));
  const after=await loadTextBanks('an-inspector-calls',options);
  assert.notEqual(before.quoteBuilderBank,after.quoteBuilderBank);
  assert(JSON.parse(after.quoteBuilderBank)[0].includes('accept'));
});

test('five text configurations load their own banks through the same loader',async t=>{
  const options=fixture(t), fixtures={};
  for (let i=1;i<=5;i++) {
    const id='fixture-text-'+i,config=structuredClone(options.config);
    config.dataDirectory='src/assets/data/'+id;
    const folder=path.join(options.root,config.dataDirectory);fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(path.join(folder,'quotes.csv'),quoteCSV(`Text${i} shares responsibility.`));fixtures[id]=config;
  }
  for (const id of Object.keys(fixtures)) {
    const data=await loadTextBanks(id,{root:options.root,registry:fixtures});
    assert(data.quoteBuilderBank.includes(id.replace('fixture-text-','Text')));
    assert.equal(data.revision.basePath,'/'+id);
    assert(data.revision.urls.quotes.includes('/'+id+'/'));
  }
});

test('unknown texts and bank paths outside their configured folder fail explicitly',async()=>{
  await assert.rejects(loadTextBanks('missing-text'),/Unknown revision text/);
  const altered=structuredClone(registry);altered['an-inspector-calls'].banks.quotes='../christmas-carol-quotes.csv';
  assert.throws(()=>getTextSettings('an-inspector-calls',{registry:altered}),/must stay in its data folder/);
});

test('three-act plot banks validate without requiring five staves',async t=>{
  const options=fixture(t,['plot-order','plot-quiz']);
  fs.writeFileSync(path.join(options.data,'plot-order.csv'),'order,act,moment\n1,1,"Dinner"\n2,2,"Questions"\n3,3,"Telephone"\n');
  fs.writeFileSync(path.join(options.data,'plot-quiz.csv'),'id,question,answer,wrong1,wrong2,wrong3,themes,acts,characters,explanation,source\naic-1,What happens?,Dinner,A call,A journey,A letter,responsibility,1,inspector-goole,Explanation,Fixture\n');
  const data=await loadTextBanks('an-inspector-calls',options);
  assert.deepEqual(JSON.parse(data.plotQuizBank)[0].acts,['1']);
  const markup=templates.render('plot-game.njk',data);
  assert(markup.includes('data-unit-count="3"'));assert(markup.includes('data-unit-column="act"'));
  fs.appendFileSync(path.join(options.data,'plot-order.csv'),'4,4,"Outside the play"\n');
  await assert.rejects(loadTextBanks('an-inspector-calls',options),/plot-order.csv row 5.*invalid plot event/);
});

test('the browser plot parser accepts three acts and five staves, and rejects a missing unit',()=>{
  const script=fs.readFileSync(path.join(root,'src/assets/js/plot-game.js'),'utf8');
  const source=script.match(/function readMoments\(csv\) \{[\s\S]*?\n  \}/)[0];
  for (const [column,count] of [['act',3],['stave',5]]) {
    const read=vm.runInNewContext('('+source+')',{dialog:{dataset:{unitColumn:column,unitCount:String(count)}}});
    const rows=Array.from({length:count},(_,i)=>`${i+1},${i+1},"Event ${i+1}"`);
    assert.equal(read(`order,${column},moment\n`+rows.join('\n')).length,count);
    assert.throws(()=>read(`order,${column},moment\n`+rows.slice(1).join('\n')),/Missing/);
  }
});

test('Plot Sort draws two distinct events per Inspector act and one per Carol stave',async()=>{
  const script=fs.readFileSync(path.join(root,'src/assets/js/plot-game.js'),'utf8');
  const parseSource=script.match(/function readMoments\(csv\) \{[\s\S]*?\n  \}/)[0];
  const sampleSource=script.match(/function sampleMoments\([^)]*\) \{[\s\S]*?\n  \}/)[0];
  const sample=vm.runInNewContext('('+sampleSource+')');
  let seed=123456;
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(const [text,perUnit,total] of [['an-inspector-calls',2,6],['a-christmas-carol',1,5]]){
    const data=await loadTextBanks(text);
    const settings=getTextSettings(text);
    const markup=templates.render('plot-game.njk',data);
    assert(markup.includes('data-moments-per-unit="'+perUnit+'"'));
    const read=vm.runInNewContext('('+parseSource+')',{dialog:{dataset:{unitColumn:settings.plot.column,unitCount:String(settings.plot.count)}}});
    const groups=read(fs.readFileSync(settings.files.plotOrder,'utf8'));
    const original=JSON.stringify(groups);
    for(let round=0;round<100;round++){
      const selected=sample(groups,perUnit,random);
      assert.equal(selected.length,total);
      assert.equal(new Set(selected.map(event=>event.order)).size,total);
      for(const group of groups){
        const orders=new Set(group.map(event=>event.order));
        assert.equal(selected.filter(event=>orders.has(event.order)).length,perUnit);
      }
    }
    assert.equal(JSON.stringify(groups),original,'Drawing a round must preserve the source bank.');
  }
  assert.throws(()=>sample([[{order:1}]],2),/Not enough plot events/);
  assert.throws(()=>sample([[{order:1}]],0),/Invalid number/);
});

test('neutral difficulty selectors do not import Christmas artwork',()=>{
  const data={revision:{}};
  const markup=templates.renderString('{% from "ghost-levels.njk" import ghostLevels with context %}{{ ghostLevels([1,2,3]) }}',data);
  assert(markup.includes('Easy'));assert(markup.includes('Medium'));assert(markup.includes('Hard'));
  assert(!markup.includes('<img'));
});

test('game adverts stay within their configured text and only offer enabled activities',async()=>{
  const source=fs.readFileSync(path.join(root,'src/assets/js/game-ads.js'),'utf8');
  const {gameAdUrl,chooseGameAds}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const resources={basePath:'/an-inspector-calls',gamePages:{'earnings-game':'class'},enabledGames:['quote-recall']};
  assert.equal(gameAdUrl({id:'quote-recall',page:'key-quotes'},'/an-inspector-calls/responsibility',resources),'/an-inspector-calls/key-quotes#play-quote-recall');
  assert.equal(gameAdUrl({id:'earnings-game',page:'greed'},'/an-inspector-calls/responsibility',resources),'/an-inspector-calls/class#play-earnings-game');
  assert(chooseGameAds(['random','random'],()=>0,resources.enabledGames).every(game=>game.id==='quote-recall'));
  assert.deepEqual(chooseGameAds(['random'],()=>0,[]),[undefined]);
});

test('launcher button fallbacks use the configured text and respect disabled activities',()=>{
  const source=fs.readFileSync(path.join(root,'src/assets/js/game-launcher.js'),'utf8').replace(/\}\)\(\);\s*$/,'testExports.details = details;})();');
  const probe=enabled=>{
    const resources={basePath:'/an-inspector-calls',gamePages:{'quote-recall':'key-quotes'},enabledGames:enabled};
    const testExports={};
    const document={documentElement:{dataset:{revisionConfig:JSON.stringify(resources)}},getElementById:()=>null,querySelector:()=>null,addEventListener:()=>{}};
    vm.runInNewContext(source,{document,window:{addEventListener:()=>{}},HTMLDialogElement:class{},location:new URL('https://example.test/an-inspector-calls/characters'),URL,testExports});
    return testExports.details({id:'play-quote-recall',matches:selector=>selector==='button',dataset:{},querySelector:()=>null,textContent:'Play Quote Recall'});
  };
  assert.equal(probe(['quote-recall']).url.pathname,'/an-inspector-calls/key-quotes');
  assert.equal(probe([]),null);
});
