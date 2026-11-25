import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createEnquiry,currentClue,collectWord,missClue,nextClue} from '../src/assets/js/brumley-enquiry-core.mjs';
const require=createRequire(import.meta.url),readBank=require('./read-brumley-enquiry-bank.js');
const bank=readBank(new URL('../src/assets/data/an-inspector-calls/brumley-enquiry.json',import.meta.url));
let seed=61124;const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;

test('each level has fifty short-answer clues',()=>{
  assert.equal(bank.length,150);
  assert.equal(new Set(bank.map(row=>row.sentence.toLowerCase())).size,150);
  for(const level of[1,2,3])assert.equal(bank.filter(row=>row.level===level).length,50);
  assert(bank.every(row=>row.choices.every(choice=>choice.trim().split(/\s+/).length<=2)));
});
test('saved cycles use every clue before repeating and never repeat within a round',()=>{
  for(const level of[1,2,3]){
    let cycle={};const drawn=[];
    for(let round=0;round<25;round++){
      const game=createEnquiry(bank,level,random,cycle);
      assert.equal(new Set(game.deck.map(row=>row.id)).size,6);
      drawn.push(...game.deck.map(row=>row.id));
      cycle=JSON.parse(JSON.stringify(cycle)); // Another iframe or page visit.
    }
    for(let start=0;start<150;start+=50)assert.equal(new Set(drawn.slice(start,start+50)).size,50);
    assert.notDeepEqual(drawn.slice(0,50),drawn.slice(50,100));
  }
});
test('levels keep independent cycles and ignore stale or duplicate saved ids',()=>{
  const cycle={};createEnquiry(bank,1,random,cycle);
  const easy=[...cycle[1]];createEnquiry(bank,2,random,cycle);
  assert.deepEqual(cycle[1],easy);
  cycle[3]=['obsolete',bank.find(row=>row.level===3).id,bank.find(row=>row.level===3).id];
  const game=createEnquiry(bank,3,random,cycle);
  assert.equal(new Set(game.deck.map(row=>row.id)).size,6);
  assert(game.deck.every(row=>row.level===3));
});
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
test('rival collections advance the enquiry without crediting the player',()=>{
  const game=createEnquiry(bank,1,random);
  for(let i=0;i<6;i++){
    const clue=currentClue(game);
    if(i%2){collectWord(game,clue.answer);}
    else{
      assert.equal(missClue(game),true);
      assert.equal(missClue(game),false);
      assert.equal(collectWord(game,clue.answer),null);
      assert.equal(game.evidence.at(-1).correct,false);
    }
    nextClue(game);
  }
  assert.equal(game.phase,'complete');
  assert.equal(game.evidence.length,6);
  assert.equal(game.correctCount,3);
  assert.equal(game.firstTime,3);
});
test('invalid or incomplete clue banks fail before the game is built',t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'brumley-bank-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const file=path.join(temp,'bank.json');
  const check=(change,error)=>{const rows=structuredClone(bank);change(rows);fs.writeFileSync(file,JSON.stringify(rows));assert.throws(()=>readBank(file),error);};
  check(rows=>{rows[1].id=rows[0].id;},/invalid enquiry clue/);
  check(rows=>{rows[0].sentence='Nothing missing.';},/invalid enquiry clue/);
  check(rows=>{rows[0].choices=['profit','profit','guilt'];},/invalid enquiry clue/);
  check(rows=>{rows[0].answer='missing';},/invalid enquiry clue/);
  check(rows=>{rows[0].choices[1]='more than two words';},/invalid enquiry clue/);
  check(rows=>{for(const row of rows.filter(row=>row.level===1).slice(5))rows.splice(rows.indexOf(row),1);},/six clues at level 1/);
});
