// Revision rules have no dependency on the driving or rendering engine.
export const CLUES_PER_ENQUIRY = 6;
export function shuffled(items,random=Math.random){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
export function createEnquiry(bank,level,random=Math.random){
  const pool=bank.filter(row=>row.level===level);
  if(pool.length<CLUES_PER_ENQUIRY)throw new Error('This level needs six clues.');
  return {deck:shuffled(pool,random).slice(0,6).map(row=>({...row,choices:shuffled(row.choices,random),attempts:0})),
    level,index:0,phase:'searching',firstTime:0,evidence:[]};
}
export const currentClue=game=>game.deck[game.index];
export function collectWord(game,choice){
  if(game.phase!=='searching')return null;
  const clue=currentClue(game);
  if(!clue.choices.includes(choice))return null;
  clue.attempts++;
  const correct=choice===clue.answer;
  if(correct){
    if(clue.attempts===1)game.firstTime++;
    game.evidence.push({id:clue.id,answer:clue.answer,sentence:clue.sentence,explanation:clue.explanation,attempts:clue.attempts});
    game.phase='collected';
  }
  return {correct,choice,answer:clue.answer};
}
export function nextClue(game){
  if(game.phase!=='collected')return;
  game.index++;
  game.phase=game.index===game.deck.length?'complete':'searching';
}
