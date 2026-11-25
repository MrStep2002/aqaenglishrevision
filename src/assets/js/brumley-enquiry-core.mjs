// Revision rules have no dependency on the driving or rendering engine.
export const CLUES_PER_ENQUIRY = 6;
export function shuffled(items,random=Math.random){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
// Each level has a shuffled bag of IDs. A request crossing the boundary
// can finish the old bag without duplicating a clue in the same hand.
function drawClues(bank, level, count, random, cycle) {
  const pool = bank.filter(row => row.level === level);
  if (!Number.isInteger(count) || count < 1 || count > pool.length) {
    throw new Error(count === CLUES_PER_ENQUIRY ? 'This level needs six clues.' : 'Too few clues for this draw.');
  }
  let rows;
  if (!cycle) {
    rows = shuffled(pool, random).slice(0, count);
  } else {
    const byId = new Map(pool.map(row => [row.id, row]));
    const saved = Array.isArray(cycle[level]) ? cycle[level] : [];
    let remaining = [...new Set(saved)].filter(id => byId.has(id));
    const selected = [];
    while (selected.length < count) {
      if (!remaining.length) remaining = shuffled([...byId.keys()], random);
      const index = remaining.findIndex(id => !selected.includes(id));
      selected.push(remaining.splice(index, 1)[0]);
    }
    if (count === 1 && !remaining.length && byId.size > 1) {
      // Start the next cycle now so even reopening the game cannot show the
      // final word of this cycle again as the very next question.
      remaining = shuffled([...byId.keys()], random);
      if (remaining[0] === selected[0]) remaining.push(remaining.shift());
    }
    cycle[level] = remaining;
    rows = selected.map(id => byId.get(id));
  }
  return rows.map(row => ({...row, choices: shuffled(row.choices, random), attempts: 0}));
}

function enquiryFromDeck(deck, level) {
  return {deck, level, index: 0, phase: 'searching', firstTime: 0, correctCount: 0, evidence: []};
}

export function createEnquiry(bank, level, random = Math.random, cycle = null) {
  return enquiryFromDeck(drawClues(bank, level, CLUES_PER_ENQUIRY, random, cycle), level);
}

// Snake draws one clue when it actually appears. The two races draw six at
// the start of a run. Both use the same saved format as earlier games.
export function createSavedClueDraw(bank, storageKey, storage = () => globalThis.localStorage) {
  let cycle = {}, persistent = true;
  return (level, count, random = Math.random) => {
    if (persistent) {
      try {
        const saved = JSON.parse(storage().getItem(storageKey));
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) cycle = saved;
      } catch { /* Continue with the in-memory bag. */ }
    }
    const deck = drawClues(bank, level, count, random, cycle);
    if (persistent) {
      try { storage().setItem(storageKey, JSON.stringify(cycle)); }
      catch { persistent = false; }
    }
    return deck;
  };
}

export function createClueDealer(bank, storageKey, storage) {
  const draw = createSavedClueDraw(bank, storageKey, storage);
  return (level, random = Math.random) => enquiryFromDeck(draw(level, CLUES_PER_ENQUIRY, random), level);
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
    game.correctCount++;
    game.evidence.push({id:clue.id,answer:clue.answer,sentence:clue.sentence,explanation:clue.explanation,attempts:clue.attempts,correct:true});
    game.phase='collected';
  }
  return {correct,choice,answer:clue.answer};
}
export function missClue(game){
  if(game.phase!=='searching')return false;
  const clue=currentClue(game);
  game.evidence.push({id:clue.id,answer:clue.answer,sentence:clue.sentence,explanation:clue.explanation,attempts:clue.attempts,correct:false});
  game.phase='collected';
  return true;
}
export function nextClue(game){
  if(game.phase!=='collected')return;
  game.index++;
  game.phase=game.index===game.deck.length?'complete':'searching';
}
