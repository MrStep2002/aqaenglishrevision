import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const readCsv=require('./read-csv');
const readQuotes=require('./read-quotes-bank');
const {getTextSettings}=require('./load-text-banks');
const settings=getTextSettings('an-inspector-calls');
const filename=settings.files.quotes;
const csv=readFileSync(filename,'utf8');
const [header,...raw]=readCsv(csv);
const rows=raw.map(row=>Object.fromEntries(header.map((key,i)=>[key,row[i]])));
const byId=new Map(rows.map(row=>[row.quote_id,row]));
const clientSource=readFileSync(new URL('../src/assets/js/quote-game.js',import.meta.url),'utf8');
const normalise=vm.runInNewContext('('+clientSource.match(/const normalise = ([^\n]+);/)[1]+')');
const clientRead=vm.runInNewContext('('+clientSource.match(/function readQuotes\(csv\) \{[\s\S]*?\n  \}/)[0]+')',{normalise});

test('Inspector keeps all 145 unique IDs and its cumulative quotation pools',()=>{
  assert.equal(rows.length,145);assert.equal(byId.size,145);assert(!byId.has('AIC-0078'));
  for(const [pool,count] of [[10,42],[25,119],[50,145]])assert.equal(rows.filter(r=>Number(r.pool)<=pool).length,count);
  for(const row of rows){assert(['1','2','3'].includes(row.act));assert(row.source_url.startsWith('https://'));}
});

test('corrected words and speakers remain consistent in the shared bank',()=>{
  assert(byId.get('AIC-0014b').quote.includes('agitations'));
  assert(byId.get('AIC-0065').quote.includes('do it again to anybody'));
  assert(byId.get('AIC-0092').quote.includes('we all helped to kill her'));
  assert.equal(byId.get('AIC-0040').voice,'Mr Birling');
  assert.equal(byId.get('AIC-0133').voice,'Gerald Croft');
  assert(byId.get('AIC-0047').quote.includes('so that your father'));
  assert.equal(byId.get('AIC-0070').quote,'Mother, I think it was cruel and vile');
  assert(byId.get('AIC-0137b').quote.endsWith('before actually speaking'));
});

test('all 277 missing-word variants agree between browser and build parser',()=>{
  const server=readQuotes(filename,settings),client=clientRead(csv);
  assert.equal(server.reduce((n,q)=>n+q.blanks.length,0),277);
  assert.equal(client.length,server.length);
  server.forEach((q,i)=>{
    assert.equal(client[i].quote,q.quote);
    assert.equal(JSON.stringify(client[i].blanks),JSON.stringify(q.blanks));
    assert(q.tiles.length>=2&&q.tiles.length<=4);
    assert.equal(q.tiles.join(' '),q.quote);
    assert(q.tiles.every(tile=>/\p{L}/u.test(tile)));
    assert.equal(new Set(q.tiles).size,q.tiles.length);
    q.blanks.forEach(g=>assert.equal(new Set(g.choices.map(normalise)).size,4));
  });
});

test('British and alternative enquiry spellings are accepted without weakening other words',()=>{
  assert.equal(normalise(' ENQUIRY. '),normalise('inquiry'));
  assert.equal(normalise('warm-hearted'),normalise('warmhearted'));
  assert.notEqual(normalise('agitations'),normalise('agitators'));
  const choices=byId.get('AIC-0118').blanks.split(';')[0].split('|');
  assert.equal(choices.filter(choice=>normalise(choice)==='inquiry').length,1);
});

test('an accepted spelling cannot also be offered as a wrong answer',t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'aic-quote-variants-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'quotes.csv');
  writeFileSync(file,'quote,blanks,themes,characters,pool\none line of enquiry at a time,enquiry|inquiry|research|investigation,dramatic-techniques,inspector-goole,25\n');
  assert.throws(()=>readQuotes(file,settings),/four distinct answer choices/);
  assert.throws(()=>clientRead(readFileSync(file,'utf8')),/Invalid blank/);
});
