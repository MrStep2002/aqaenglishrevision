export const STEP_MS = [340, 260, 195];
export const CHAIN_ITEMS = ['cashbox', 'key', 'padlock', 'ledger', 'purse', 'deed'];
const directions = {
  up: {x: 0, y: -1}, right: {x: 1, y: 0},
  down: {x: 0, y: 1}, left: {x: -1, y: 0},
};
const opposite = {up: 'down', right: 'left', down: 'up', left: 'right'};

export const itemAt = index => CHAIN_ITEMS[index % CHAIN_ITEMS.length];
const sameCell = (a, b) => a.x === b.x && a.y === b.y;
const wordAt = (tile, x, y) => tile.y === y && x >= tile.x && x < tile.x + tile.width;
const wordWidth = word => Math.max(3, Math.min(8, Math.ceil((word.length + 2) / 2.6)));

function distances(snake, obstacles = []) {
  const {body, columns, rows} = snake;
  const cells = new Int32Array(columns * rows).fill(-1);
  for (const {x, y} of body.slice(1)) cells[y * columns + x] = -2;
  for (const tile of obstacles) {
    for (let x = tile.x; x < tile.x + tile.width; x++) cells[tile.y * columns + x] = -2;
  }
  const head = body[0], queue = [head];
  cells[head.y * columns + head.x] = 0;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i], distance = cells[p.y * columns + p.x] + 1;
    for (const d of Object.values(directions)) {
      const x = p.x + d.x, y = p.y + d.y, index = y * columns + x;
      if (x < 0 || x >= columns || y < 0 || y >= rows || cells[index] !== -1) continue;
      cells[index] = distance;
      queue.push({x, y});
    }
  }
  return cells;
}

function scatter(snake, words, random) {
  const {columns} = snake;
  const reach = distances(snake), tiles = [];
  for (const word of words) {
    const width = wordWidth(word), options = [];
    for (let y = 1; y < snake.rows - 1; y++) {
      for (let x = 1; x + width < columns; x++) {
        const nearWord = tiles.some(tile => Math.abs(y - tile.y) <= 1
          && x <= tile.x + tile.width && x + width >= tile.x);
        if (nearWord) continue;
        let clear = true;
        for (let dx = 0; dx < width; dx++) {
          if (reach[y * columns + x + dx] < 3) { clear = false; break; }
        }
        if (clear) options.push({word, x, y, width});
      }
    }
    if (!options.length) return null;
    tiles.push(options[Math.floor(random() * options.length)]);
  }
  // There must be a route to the right word without taking a wrong one.
  const answer = tiles.find(tile => tile.word === snake.clue.answer);
  const safe = distances(snake, tiles.filter(tile => tile !== answer));
  for (let dx = 0; dx < answer.width; dx++) {
    if (safe[answer.y * columns + answer.x + dx] >= 0) return tiles;
  }
  return null;
}

export class MarleySnake {
  constructor(drawClue, random = Math.random, {columns = 16, rows = 12} = {}) {
    this.drawClue = drawClue;
    this.random = random;
    this.columns = columns;
    this.startRows = rows;
    this.history = [];
    this.penalties = 0;
    this.won = false;
    this.resetBody(5);
    this.nextClue();
  }

  get itemCount() { return this.body.length - 1; }

  resetBody(items) {
    // Fold longer chains below the starting lane. The upper rows stay open
    // and even a long run of collisions earns a real, distinct trailing item.
    let x = Math.max(6, Math.floor(this.columns * .4));
    let y = Math.max(6, Math.floor(this.startRows * .62));
    let step = -1;
    this.body = [{x, y}];
    while (this.body.length <= items) {
      if (x + step < 1 || x + step >= this.columns - 1) { y++; step = -step; }
      else x += step;
      this.body.push({x, y});
    }
    this.rows = Math.max(this.startRows, y + 2);
    this.direction = 'right';
    this.waitForTurn();
  }

  waitForTurn() {
    this.moving = false;
    this.turns = [];
  }

  placeWords(words) {
    this.pickups = scatter(this, words, this.random);
    if (this.pickups) return;
    // A coiled chain may have cut off every suitable strip. Re-form it
    // once, then use the guaranteed open lanes above Marley's starting row.
    this.resetBody(this.itemCount);
    this.pickups = words.map((word, index) => {
      const width = wordWidth(word);
      return {word, width, y: 1 + 2 * index, x: 1 + Math.floor(this.random() * (this.columns - width - 1))};
    });
  }

  nextClue() {
    this.clue = this.drawClue();
    this.placeWords(this.clue.choices);
  }

  steer(direction) {
    if (this.won || !Object.hasOwn(directions, direction)) return false;
    const last = this.turns.at(-1) || this.direction;
    if (direction === opposite[last] || this.turns.length >= 2) return false;
    if (direction !== last) this.turns.push(direction);
    this.moving = true;
    return true;
  }

  planStep() {
    if (!this.moving || this.won) return null;
    this.direction = this.turns.shift() || this.direction;
    const head = this.body[0], d = directions[this.direction];
    const step = {x: head.x + d.x, y: head.y + d.y, collision: null};
    if (step.x < 0 || step.x >= this.columns || step.y < 0 || step.y >= this.rows) step.collision = 'wall';
    else if (this.body.some(cell => sameCell(cell, step))) step.collision = 'self';
    return step;
  }

  advance(step = this.planStep()) {
    if (!step || !this.moving || this.won) return null;
    if (step.collision) {
      const words = this.pickups.map(tile => tile.word);
      const item = itemAt(this.itemCount);
      this.penalties++;
      this.resetBody(this.itemCount + 1);
      this.placeWords(words);
      return {kind: step.collision, item};
    }

    const next = {x: step.x, y: step.y};
    const tile = this.pickups.find(tile => wordAt(tile, next.x, next.y));
    this.body.unshift(next);
    if (!tile) {
      this.body.pop();
      return {kind: 'move'};
    }
    this.waitForTurn();
    if (tile.word !== this.clue.answer) {
      // Keeping the old tail for this step adds exactly one item.
      this.penalties++;
      this.pickups = this.pickups.filter(other => other !== tile);
      return {kind: 'wrong', word: tile.word, item: itemAt(this.itemCount - 1)};
    }

    this.body.pop(); // Normal forward movement.
    const releasedAt = this.body.pop(); // Where the last item has just arrived.
    const item = itemAt(this.itemCount);
    this.history.push(this.clue);
    if (this.itemCount === 0) {
      this.won = true;
      this.pickups = [];
    } else {
      this.nextClue();
    }
    return {kind: 'right', word: tile.word, item, releasedAt};
  }
}

// A turn is chosen at a grid centre. Between centres the head travels towards
// that destination and each item follows the position of the item ahead of it.
export class SnakeMotion {
  constructor(snake, stepMs) {
    this.snake = snake;
    this.stepMs = stepMs;
    this.target = null;
    this.elapsed = 0;
    this.lastFrameAt = 0;
  }

  centres() {
    const body = this.snake.body, progress = this.elapsed / this.stepMs;
    return body.map((cell, index) => {
      const ahead = index === 0 ? (this.target || cell) : body[index - 1];
      return {x: cell.x + .5 + (ahead.x - cell.x) * progress, y: cell.y + .5 + (ahead.y - cell.y) * progress};
    });
  }

  steer(direction, now) {
    if (!this.snake.steer(direction)) return false;
    if (!this.target) {
      this.target = this.snake.planStep();
      this.lastFrameAt = now;
    }
    return true;
  }

  resume(now) { this.lastFrameAt = now; }

  update(now) {
    if (!this.target || now <= this.lastFrameAt) return null;
    // A stalled browser gets a short step on recovery. Ordinary late frames
    // keep their elapsed time, including the fraction beyond a grid centre.
    this.elapsed += Math.min(now - this.lastFrameAt, 80, this.stepMs / 2);
    this.lastFrameAt = now;
    const duration = this.target.collision ? this.stepMs / 2 : this.stepMs;
    if (this.elapsed < duration) return null;

    const event = this.snake.advance(this.target);
    this.target = this.snake.planStep();
    this.elapsed = this.target ? this.elapsed - duration : 0;
    return event;
  }
}
