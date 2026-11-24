import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createEnquiry,currentClue,collectWord,nextClue} from '../src/assets/js/brumley-enquiry-core.mjs';
const require=createRequire(import.meta.url),readBank=require('./read-brumley-enquiry-bank.js');
const bank=readBank(new URL('../src/assets/data/an-inspector-calls/brumley-enquiry.json',import.meta.url));
let seed=61124;const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;

test('each enquiry draws six unique clues at its chosen level without changing the bank',()=>{
  const original=JSON.stringify(bank),orders=new Set();
  for(const level of[1,2,3])for(let i=0;i<30;i++){
    const game=createEnquiry(bank,level,random);assert.equal(game.deck.length,6);
    assert.equal(new Set(game.deck.map(row=>row.id)).size,6);assert(game.deck.every(row=>row.level===level));
    assert(game.deck.every(row=>row.choices.includes(row.answer)));orders.add(game.deck.map(row=>row.id).join(','));
  }
  assert(orders.size>3);assert.equal(JSON.stringify(bank),original);
});
test('a wrong collectible keeps the clue, and a later correct answer is recorded once',()=>{
  const game=createEnquiry(bank,2,random),clue=currentClue(game);
  assert.equal(collectWord(game,clue.choices.find(word=>word!==clue.answer)).correct,false);
  assert.equal(game.phase,'searching');assert.equal(game.evidence.length,0);
  nextClue(game);assert.equal(currentClue(game).id,clue.id);
  assert.equal(collectWord(game,clue.answer).correct,true);assert.equal(game.evidence.length,1);
  assert.equal(game.firstTime,0);assert.equal(game.evidence[0].attempts,2);
  assert.equal(collectWord(game,clue.answer),null);assert.equal(game.evidence.length,1);
});
test('six correct collections complete the enquiry and retain the completed sentences',()=>{
  for(const level of[1,2,3]){
    const game=createEnquiry(bank,level,random);
    for(let i=0;i<6;i++){assert.equal(collectWord(game,currentClue(game).answer).correct,true);nextClue(game);}
    assert.equal(game.phase,'complete');assert.equal(game.firstTime,6);assert.equal(game.evidence.length,6);
    assert(game.evidence.every(row=>row.sentence.replace('{gap}',row.answer).includes(row.answer)));
    assert.equal(collectWord(game,'anything'),null);
  }
});
test('unknown or repeated collision events cannot award evidence',()=>{
  const game=createEnquiry(bank,1,random);assert.equal(collectWord(game,'unknown'),null);assert.equal(currentClue(game).attempts,0);
  collectWord(game,currentClue(game).answer);assert.equal(collectWord(game,currentClue(game).answer),null);
  assert.equal(game.evidence.length,1);
});
test('invalid or incomplete clue banks fail before the game is built',t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'brumley-bank-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const file=path.join(temp,'bank.json');
  const check=(change,error)=>{const rows=structuredClone(bank);change(rows);fs.writeFileSync(file,JSON.stringify(rows));assert.throws(()=>readBank(file),error);};
  check(rows=>{rows[1].id=rows[0].id;},/invalid enquiry clue/);
  check(rows=>{rows[0].sentence='Nothing missing.';},/invalid enquiry clue/);
  check(rows=>{rows[0].choices=['profit','profit','guilt'];},/invalid enquiry clue/);
  check(rows=>{rows[0].answer='missing';},/invalid enquiry clue/);
  check(rows=>{rows.splice(0,1);},/six clues at level 1/);
});
