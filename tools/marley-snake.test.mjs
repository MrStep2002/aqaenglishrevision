import test from 'node:test';
import assert from 'node:assert/strict';
import { MarleySnake, SnakeMotion, STEP_MS } from '../src/assets/js/marley-snake.mjs';
import { createSavedClueDraw } from '../src/assets/js/brumley-enquiry-core.mjs';
import { loadTextBanks } from './load-text-banks.js';

const fixture = () => {
  let n = 0;
  return new MarleySnake(() => ({
    id: 'clue-' + ++n, sentence: 'Scrooge’s nephew? {gap}', answer: 'Fred', choices: ['Bob', 'Fred', 'Marley'],
  }));
};
const moves = {up: [0,-1], down: [0,1], left: [-1,0], right: [1,0]};
const key = p => p.x + ',' + p.y;
const onWord = (p, w) => p.y === w.y && p.x >= w.x && p.x < w.x + w.width;
function checkShape(game) {
  assert.equal(new Set(game.body.map(key)).size, game.body.length);
  game.body.forEach((p, i) => {
    assert(p.x >= 0 && p.x < game.columns && p.y >= 0 && p.y < game.rows);
    if (i) assert.equal(Math.abs(p.x - game.body[i-1].x) + Math.abs(p.y - game.body[i-1].y), 1);
  });
}
function pathToWord(game, word) {
  const blocked = new Set(game.body.slice(1).map(key));
  game.pickups.filter(w => w !== word).forEach(w => {
    for (let x = w.x; x < w.x + w.width; x++) blocked.add(key({x, y:w.y}));
  });
  const queue = [{p: game.body[0], path: []}];
  blocked.add(key(game.body[0]));
  for (let i = 0; i < queue.length; i++) {
    const {p, path} = queue[i];
    if (onWord(p, word)) return path;
    for (const [direction, [dx,dy]] of Object.entries(moves)) {
      const cell = {x:p.x+dx, y:p.y+dy};
      if (cell.x < 0 || cell.x >= game.columns || cell.y < 0 || cell.y >= game.rows || blocked.has(key(cell))) continue;
      queue.push({p:cell, path:[...path, direction]});
      blocked.add(key(cell));
    }
  }
  return null;
}
function putWordAhead(game, word) {
  const {x,y}=game.body[0];
  game.pickups=[{word,x:x+1,y,width:1},...game.clue.choices.filter(value=>value!==word).map((word,i)=>({word,x:1+i*5,y:1,width:3}))];
}
function go(game, direction) {
  assert.ok(game.steer(direction));
  return game.advance();
}
test('Marley starts still with exactly five physical items and buffers two legal turns', () => {
  const game=fixture(),body=structuredClone(game.body);
  assert.equal(game.itemCount,5);checkShape(game);
  assert.equal(game.advance(),null);
  assert.equal(game.steer('left'),false);
  assert(game.steer('right'));assert(game.steer('up'));assert(game.steer('left'));
  assert.equal(game.steer('down'),false);
  assert.equal(game.advance().kind,'move');
  assert.deepEqual(game.body[1],body[0]);
  assert.equal(game.direction,'up');
  assert.equal(game.advance().kind,'move');assert.equal(game.direction,'left');checkShape(game);
});

test('any cell of a word counts once; a wrong word grows the chain and keeps the clue', () => {
  const game=fixture(), clue=game.clue;
  game.pickups=[{word:'Fred',x:1,y:1,width:4},{word:'Bob',x:5,y:6,width:4},{word:'Marley',x:10,y:3,width:4}];
  assert.equal(go(game,'up').kind,'wrong'); // Column 6, inside the label.
  assert.equal(game.itemCount,6);assert.equal(game.clue,clue);assert.equal(game.penalties,1);
  assert.deepEqual(game.pickups.map(t=>t.word),['Fred','Marley']);
  assert.equal(game.advance(),null);assert.equal(game.itemCount,6);checkShape(game);
  assert.equal(go(game,'left').kind,'move');assert.equal(game.itemCount,6);
});

test('a wall and a self-hit each add one item and give the player a safe fresh turn', () => {
  const game=fixture(),clue=game.clue;
  game.pickups=[{word:'Fred',x:1,y:1,width:3},{word:'Bob',x:1,y:3,width:3},{word:'Marley',x:1,y:5,width:3}];
  go(game,'up');go(game,'left');assert.equal(go(game,'down').kind,'self');
  assert.equal(game.itemCount,6);assert.equal(game.advance(),null);assert.equal(game.clue,clue);checkShape(game);
  const {y}=game.body[0];
  // Leave this lane clear so the wall is the only contact.
  game.pickups.forEach((t,i)=>t.y=1+2*i);
  let event=go(game,'right');
  while(event.kind==='move')event=game.advance();
  assert.equal(event.kind,'wall');assert.equal(game.itemCount,7);assert.equal(game.penalties,2);
  assert.equal(game.body[0].y,y);assert.equal(game.advance(),null);checkShape(game);
  assert.ok(pathToWord(game,game.pickups.find(t=>t.word===game.clue.answer)));
});

test('one correct word removes exactly one item and only the final item ends a run', () => {
  const game=fixture();
  putWordAhead(game,'Bob');assert.equal(go(game,'right').kind,'wrong');
  putWordAhead(game,'Marley');assert.equal(go(game,'right').kind,'wrong');
  for (let left=6;left>=0;left--) {
    putWordAhead(game,'Fred');
    const previous=game.clue.id;
    assert.equal(go(game,'right').kind,'right');assert.equal(game.itemCount,left);
    assert.equal(game.won,left===0);assert.equal(game.advance(),null);
    if(left)assert.notEqual(game.clue.id,previous);
  }
  assert.equal(game.history.length,7);assert.equal(game.penalties,2);assert(!game.steer('right'));
});

test('a long chain re-forms with every penalty represented and the answer reachable',()=>{
  const game=fixture();
  for(let i=0;i<125;i++){
    game.body[0]={x:0,y:0};game.direction='left';game.moving=true;
    assert.equal(game.advance().kind,'wall');checkShape(game);
    assert.equal(game.itemCount,6+i);
  }
  assert(game.rows>12);
  assert.ok(pathToWord(game,game.pickups.find(tile=>tile.word===game.clue.answer)));
});

const bank=JSON.parse((await loadTextBanks('a-christmas-carol')).carolArcadeBank);
test('every difficulty can be won on natural layouts with five correct words and no penalties',()=>{
  let seed=47;const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  const memory=new Map(),storage=()=>({getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)});
  const draw=createSavedClueDraw(bank,'snake',storage);
  const layouts=[{}, {columns:12,rows:12}, {columns:12,rows:16}, {columns:14,rows:10}, {columns:20,rows:10}];
  for(const level of [1,2,3]) for(let run=0;run<20;run++){
    const game=new MarleySnake(()=>draw(level,1,random)[0],random,layouts[run%layouts.length]);
    for(let clue=0;clue<5;clue++){
      assert.equal(game.pickups.length,3);
      for(const tile of game.pickups)assert(!game.body.some(cell=>onWord(cell,tile)));
      const path=pathToWord(game,game.pickups.find(t=>t.word===game.clue.answer));
      assert.ok(path && path.length>0);
      let event;
      for(const dir of path)event=go(game,dir);
      assert.equal(event.kind,'right');checkShape(game);
    }
    assert.equal(game.penalties,0);assert.equal(game.itemCount,0);assert(game.won);
  }
});
test('drawing clues individually survives reopening, including the change between two complete cycles',()=>{
  const memory=new Map(),storage=()=>({getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)});
  for(const level of [1,2,3]){
    const size=bank.filter(c=>c.level===level).length,ids=[];
    for(let i=0;i<size*2;i++)ids.push(createSavedClueDraw(bank,'snake',storage)(level,1,()=>.39)[0].id);
    assert.equal(new Set(ids.slice(0,size)).size,size);
    assert.equal(new Set(ids.slice(size)).size,size);
    assert.notEqual(ids[size-1],ids[size]);
  }
});

function clearLane() {
  const snake = fixture();
  snake.pickups = snake.clue.choices.map((word, i) => ({word, x: 1 + 4 * i, y: 1, width: 3}));
  return snake;
}

function framesUntil(motion, from, end) {
  for (let t = from + 16; t < end; t += 16) motion.update(t);
  return motion.update(end);
}

test('Marley and every item travel on every frame at all three speeds', () => {
  for (const pace of STEP_MS) {
    for (const intervals of [[1000 / 60], [1000 / 120], [12, 31, 18, 47, 8]]) {
      const snake = clearLane();
      const motion = new SnakeMotion(snake, pace);
      const start = motion.centres();
      motion.steer('right', 0);
      let time = 0, frame = 0;
      while (time < pace * 4.2) {
        time += intervals[frame++ % intervals.length];
        motion.update(time);
        const points = motion.centres();
        for (let i = 0; i < start.length; i++) {
          assert.ok(Math.abs(points[i].x - start[i].x - time / pace) < 1e-8);
          assert.equal(points[i].y, start[i].y);
        }
      }
    }
  }
});

test('two buffered turns follow successive corners, including after a mid-step pause', () => {
  const snake = clearLane(), motion = new SnakeMotion(snake, 300);
  motion.steer('right', 0);
  framesUntil(motion, 0, 150);
  assert.deepEqual(motion.centres()[0], {x: 7, y: 7.5});
  motion.steer('up', 151);
  motion.steer('left', 152);
  motion.resume(2150);
  assert.deepEqual(motion.centres()[0], {x: 7, y: 7.5});
  framesUntil(motion, 2150, 2450);
  assert.deepEqual(motion.centres().slice(0, 2), [{x: 7.5, y: 7}, {x: 7, y: 7.5}]);
  framesUntil(motion, 2450, 2750);
  assert.deepEqual(motion.centres().slice(0, 3), [{x: 7, y: 6.5}, {x: 7.5, y: 7}, {x: 7, y: 7.5}]);
});

test('words are collected on arrival and wait for the next input', () => {
  for (const [word, kind, count] of [['Fred', 'right', 4], ['Bob', 'wrong', 6]]) {
    const snake = fixture(), motion = new SnakeMotion(snake, 300);
    putWordAhead(snake, word);
    motion.steer('right', 0);
    framesUntil(motion, 0, 299);
    assert.equal(snake.itemCount, 5);
    assert(snake.pickups.some(tile => tile.word === word));
    const event = motion.update(300);
    assert.equal(event.kind, kind);
    assert.equal(snake.itemCount, count);
    assert.equal(motion.update(5000), null);
    assert.equal(snake.itemCount, count);
    assert.deepEqual(motion.centres()[0], {x: 7.5, y: 7.5});
    if (kind === 'right') assert.deepEqual(event.releasedAt, {x: 2, y: 7});
  }
});

test('a stalled frame cannot jump a square or charge a collision early', () => {
  const snake = clearLane(), motion = new SnakeMotion(snake, 300);
  snake.body.forEach(cell => { cell.x += 9; });
  motion.steer('right', 0);
  assert.equal(motion.update(4000), null);
  assert.equal(snake.itemCount, 5);
  assert(motion.centres()[0].x > 15.5 && motion.centres()[0].x < 16);
  assert.equal(framesUntil(motion, 4000, 4070).kind, 'wall');
  assert.equal(snake.itemCount, 6);
  assert.equal(motion.update(8000), null);
  assert.deepEqual(motion.centres()[0], {x: 6.5, y: 7.5});
});
