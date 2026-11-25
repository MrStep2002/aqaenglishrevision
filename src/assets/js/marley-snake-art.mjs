import { CHAIN_ITEMS, itemAt } from './marley-snake.mjs?v=2';

const ink = '#162b30', brass = '#e4b666', shine = '#fff0c0';
const drawings = {
  cashbox(p) {
    p('M10 12V9Q10 6 13 6H19Q22 6 22 9V12', null, brass, 2.2);
    p('M3 11H29V26H3Z', '#5d7a7b');
    p('M3 11H29V17H3Z', '#9eb4aa');
    p('M8 12V25M24 12V25', null, brass, 1.8);
    p('M13 15H19V21H13Z', shine);
    p('M16 17V19', null, ink, 1.2);
  },
  key(p) {
    p('M13 16L23 26L26 23L23 20L25 18L22 15L20 18L16 13Z', brass);
    p('M5 5Q10 1 15 6Q20 11 15 16Q10 21 5 16Q0 11 5 5Z', brass);
    p('M7 8Q10 5 13 8Q16 11 13 13Q10 16 7 13Q5 11 7 8Z', '#365353', ink, 1.1);
    p('M17 16L23 22', null, shine, 1.1);
  },
  padlock(p) {
    p('M9 14V10C9 0 23 0 23 10V14', null, ink, 5);
    p('M9 14V10C9 0 23 0 23 10V14', null, '#cadacd', 2.8);
    p('M6 13H26V26Q26 29 23 29H9Q6 29 6 26Z', brass);
    p('M8 16H24', null, shine, 1.4);
    p('M14 20Q14 17 16 17Q19 17 18 20L17 21L18 25H14L15 21Z', ink, null);
  },
  ledger(p) {
    p('M6 5L24 3L27 25L8 29L5 26Z', '#845d50');
    p('M8 24L25 21L25 26L8 29Z', '#e2cfac');
    p('M5 5L23 2L26 22L8 25Z', '#a46750');
    p('M9 5L12 23M12 9L21 7M13 12L21 11', null, '#e8c589', 1.3);
    p('M17 24L18 30L20 27L22 28L21 23Z', '#bd674c', ink, .9);
  },
  purse(p) {
    p('M12 12L9 4L15 6L19 3L23 5L20 12C21 15 29 19 27 25C25 31 7 31 5 24C3 19 11 15 12 12Z', '#a87742');
    p('M11 11Q16 14 21 10M11 14Q17 16 21 13', null, shine, 1.65);
    p('M12 18Q7 22 11 25M20 18Q24 21 22 25', null, '#e5b878', 1.25);
  },
  deed(p) {
    p('M6 6L23 3L27 25L9 29Z', '#eed8a5');
    p('M11 10L21 8M12 14L22 12M13 17L20 16', null, '#87765b', 1.15);
    p('M16 22L14 28L17 26L19 28L20 22Z', '#a74d3c');
    p('M14 20Q16 16 20 18Q23 21 20 24Q16 26 14 22Z', '#bd6252', ink, 1);
  },
  marley(p) {
    p('M3 27Q3 19 8 18Q5 14 7 9Q8 4 14 4Q15 2 17 4Q23 3 26 10Q28 14 25 19L29 25L25 24L26 29L20 27L15 30L12 27L6 29L7 25Z', '#8ae4d1', '#153837', 1.45);
    p('M9 11Q10 6 17 6Q23 6 24 12L22 19Q18 23 13 20Q9 18 9 11Z', '#daf3d5', '#527f78', .9);
    p('M9 10Q13 13 24 10L24 13Q15 15 9 12Z', '#fff0cf', '#73998c', .6);
    p('M10 10L9 6L13 3L15 6L20 3L23 7L21 9', null, '#e0fae7', 1.2);
    p('M17 5L16 1L13 2L15 5M17 5L20 1L22 3L18 6', '#f4e4bf', '#598d7e', .8);
    p('M12 14L15 15M19 15L22 14', null, '#234440', 1.7);
    p('M16 18Q18 17 20 18', null, '#536f65', 1.0);
    p('M9 21L14 24L16 21L20 24L24 21M14 25L13 27', null, '#477d76', 1.35);
  },
};

function makeStamp(name) {
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 96;
  const ctx = stamp.getContext('2d');
  ctx.scale(3, 3);
  ctx.lineJoin = ctx.lineCap = 'round';
  drawings[name]((outline, fill, stroke = ink, line = 1.45) => {
    const path = new Path2D(outline);
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(path); }
  });
  return stamp;
}

export function createChainPainter(canvas) {
  const ctx = canvas.getContext('2d');
  const stamps = new Map(['marley', ...CHAIN_ITEMS].map(name => [name, makeStamp(name)]));
  const angles = {right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2};
  const halo = document.createElement('canvas');
  halo.width = halo.height = 144;
  const light = halo.getContext('2d');
  const glow = light.createRadialGradient(72, 72, 4, 72, 72, 72);
  glow.addColorStop(0, '#c3ffdc8c'); glow.addColorStop(1, '#9df2d900');
  light.fillStyle = glow; light.fillRect(0, 0, 144, 144);

  return function paint(snake, points, burst = null) {
    ctx.setTransform(canvas.width / snake.columns, 0, 0, canvas.height / snake.rows, 0, 0);
    ctx.clearRect(0, 0, snake.columns, snake.rows);
    for (let i = points.length - 1; i > 0; i--) {
      const a = points[i], b = points[i - 1];
      ctx.beginPath();
      ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, .28, .105, Math.atan2(b.y - a.y, b.x - a.x), 0, 2 * Math.PI);
      ctx.strokeStyle = '#142a2f'; ctx.lineWidth = .12; ctx.stroke();
      ctx.strokeStyle = '#dfc48a'; ctx.lineWidth = .055; ctx.stroke();
      ctx.drawImage(stamps.get(itemAt(i - 1)), a.x - .45, a.y - .45, .9, .9);
    }

    const head = points[0];
    ctx.drawImage(halo, head.x - .75, head.y - .75, 1.5, 1.5);
    ctx.drawImage(stamps.get('marley'), head.x - .5, head.y - .5, 1, 1);
    ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(angles[snake.direction]);
    ctx.beginPath(); ctx.moveTo(.56, 0); ctx.lineTo(.40, -.12); ctx.lineTo(.40, .12); ctx.closePath();
    ctx.strokeStyle = '#163b38'; ctx.lineWidth = .055; ctx.stroke(); ctx.fillStyle = '#edffd1'; ctx.fill(); ctx.restore();

    if (burst) {
      ctx.save(); ctx.translate(burst.cell.x + .5, burst.cell.y + .5);
      ctx.globalAlpha = 1 - burst.progress; ctx.strokeStyle = '#ffdc88'; ctx.lineWidth = .06;
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(.22 + burst.progress * .55, 0);
        ctx.lineTo(.42 + burst.progress * .55, 0); ctx.stroke();
      }
      ctx.restore();
    }
  };
}
