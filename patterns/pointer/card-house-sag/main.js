/**
 * House of cards. A downward drag on the felt deals the build: each pair of cards leans
 * into a tent, a floor card goes across the shoulders, and the mansion rises storey by
 * storey. The whole build is a pure function of drag progress, so it scrubs cleanly and
 * holds wherever the pointer leaves it. Landed pieces wobble on landing and the floors
 * bow as the load grows; a chalk blueprint of the finished house marks the plan the sag
 * departs from.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_PX = 320;        // px of downward drag that plays the whole build
const CARD_W = 40;          // width of a card across its short edge
const LIFT = 76;            // px a dealt piece rises above its resting line mid-flight
const TILT_AMP = 0.016;     // rad of landing wobble on a tent
const BOUNCE_AMP = 4;       // px of landing bounce on a floor
const SAG_PER_STOREY = 2.2; // px of extra floor bow per storey stacked above it
const CROWN_BOW = 12;       // px the crown's right card bows once the house is done
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const roStorey = document.querySelector('[data-storey]');
const roCards = document.querySelector('[data-cards]');
const roSag = document.querySelector('[data-sag]');
const hint = document.querySelector('[data-hint]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DESIGN_W = 1280;
const DESIGN_H = 720;
const view = { scale: 1, ox: 0, oy: 0 };

// Piece poses in design space. Tents: two cards leaning foot-to-foot at an apex.
// Floors: two horizontal cards laid across the tent apexes below.
const PIECES = [
  { id: 'A', kind: 'tent', win: null, storey: 1, footL: [715, 646], footR: [865, 646], apex: [790, 518] },
  { id: 'B', kind: 'tent', win: [0.04, 0.17], storey: 1, footL: [835, 646], footR: [985, 646], apex: [910, 518] },
  { id: 'F1', kind: 'floor', win: [0.17, 0.31], storey: 1, xa: 700, xb: 1000, y: 518 },
  { id: 'C', kind: 'tent', win: [0.38, 0.58], storey: 2, footL: [745, 510], footR: [845, 510], apex: [795, 392] },
  { id: 'D', kind: 'tent', win: [0.58, 0.70], storey: 2, footL: [855, 510], footR: [955, 510], apex: [905, 392] },
  { id: 'F2', kind: 'floor', win: [0.70, 0.80], storey: 2, xa: 700, xb: 1000, y: 392 },
  { id: 'E', kind: 'tent', win: [0.80, 0.87], storey: 3, footL: [745, 384], footR: [845, 384], apex: [795, 266] },
  { id: 'F', kind: 'tent', win: [0.87, 0.93], storey: 3, footL: [855, 384], footR: [955, 384], apex: [905, 266] },
  { id: 'F3', kind: 'floor', win: [0.93, 0.962], storey: 3, xa: 700, xb: 1000, y: 266 },
  { id: 'G', kind: 'tent', win: [0.962, 1.0], storey: 4, footL: [770, 258], footR: [930, 258], apex: [850, 140] },
];
const TOTAL_CARDS = 20;
const STACK = { x: 596, y: 640 };
const HALF = CARD_W / 2;

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const landedAt = (piece) => (piece.win ? piece.win[1] : 0);

// Card quads: a,b = one short end, c,d = the other; long edges are a-d and b-c.
// bow pushes the midpoint of each long edge along the card's normal.
function tentCards(piece, apexDroop, bowR) {
  const apex = [piece.apex[0], piece.apex[1] + apexDroop];
  const card = (foot, bow) => {
    const dx = apex[0] - foot[0];
    const dy = apex[1] - foot[1];
    const px = (-dy / Math.max(8, Math.hypot(dx, dy))) * HALF;
    const py = (dx / Math.max(8, Math.hypot(dx, dy))) * HALF;
    return {
      a: [foot[0] + px, foot[1] + py],
      b: [foot[0] - px, foot[1] - py],
      c: [apex[0] - px, apex[1] - py],
      d: [apex[0] + px, apex[1] + py],
      bow,
    };
  };
  return [card(piece.footL, 0), card(piece.footR, bowR || 0)];
}

function floorCards(piece, bow) {
  return [
    {
      a: [piece.xa, piece.y - 8],
      b: [piece.xa, piece.y + 8],
      c: [piece.xb, piece.y + 8],
      d: [piece.xb, piece.y - 8],
      bow,
    },
  ];
}

function pieceCards(piece, sag) {
  if (piece.kind === 'tent') {
    const droop = sag.bowBelow(piece.storey) * 0.35;
    return tentCards(piece, droop, piece.id === 'G' ? sag.crown : 0);
  }
  return floorCards(piece, sag.bow(piece.id));
}

function spawnCards(piece, stackTop) {
  const lie = (dx, dy) => ({
    a: [STACK.x + dx - 74, stackTop + dy - 20],
    b: [STACK.x + dx - 74, stackTop + dy + 20],
    c: [STACK.x + dx + 74, stackTop + dy + 20],
    d: [STACK.x + dx + 74, stackTop + dy - 20],
    bow: 0,
  });
  if (piece.kind === 'tent') return [lie(-58, 0), lie(58, 4)];
  return [lie(0, -14), lie(0, 16)];
}

function lerpCards(from, to, t, lift) {
  return to.map((card, i) => {
    const f = from[Math.min(i, from.length - 1)];
    const mix = (p, q) => [
      p[0] + (q[0] - p[0]) * t,
      p[1] + (q[1] - p[1]) * t - lift,
    ];
    return {
      a: mix(f.a, card.a),
      b: mix(f.b, card.b),
      c: mix(f.c, card.c),
      d: mix(f.d, card.d),
      bow: (f.bow || 0) + ((card.bow || 0) - (f.bow || 0)) * t,
    };
  });
}

// --- Sag --------------------------------------------------------------------------------------
function sagState(progress, landedUpTo) {
  const bows = { F1: 0, F2: 0, F3: 0 };
  ['F1', 'F2', 'F3'].forEach((id) => {
    const piece = PIECES.find((pj) => pj.id === id);
    if (landedAt(piece) > progress) return;
    const above = Math.max(0, landedUpTo - piece.storey);
    bows[id] = 1.5 + above * SAG_PER_STOREY;
  });
  return {
    bow: (id) => bows[id] || 0,
    bowBelow: (storey) => {
      let sum = 0;
      PIECES.forEach((piece) => {
        if (piece.kind === 'floor' && piece.storey < storey && landedAt(piece) <= progress) {
          sum += bows[piece.id];
        }
      });
      return sum;
    },
    crown: CROWN_BOW * clamp01((progress - 0.978) / 0.02),
    floor1: bows.F1,
  };
}

// --- Drawing -----------------------------------------------------------------------------------
function makeDamask() {
  const tile = document.createElement('canvas');
  tile.width = 44;
  tile.height = 44;
  const g = tile.getContext('2d');
  g.fillStyle = '#f1e4c8';
  g.fillRect(0, 0, 44, 44);
  g.strokeStyle = 'rgba(143, 35, 24, 0.78)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(22, 13);
  g.lineTo(30, 22);
  g.lineTo(22, 31);
  g.lineTo(14, 22);
  g.closePath();
  g.stroke();
  g.fillStyle = 'rgba(143, 35, 24, 0.7)';
  g.beginPath();
  g.arc(22, 22, 2.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(143, 35, 24, 0.42)';
  [[0, 0], [44, 0], [0, 44], [44, 44], [22, 0], [0, 22], [44, 22], [22, 44]].forEach(([x, y]) => {
    g.beginPath();
    g.arc(x, y, 2, 0, Math.PI * 2);
    g.fill();
  });
  return ctx.createPattern(tile, 'repeat');
}

function cardPath(a, b, c, d, bow) {
  const axis = [c[0] - a[0], c[1] - a[1]];
  const len = Math.max(8, Math.hypot(axis[0], axis[1]));
  const nx = (-axis[1] / len) * (bow || 0);
  const ny = (axis[0] / len) * (bow || 0);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo(
    (a[0] + d[0]) / 2 + nx,
    (a[1] + d[1]) / 2 + ny,
    d[0],
    d[1]
  );
  ctx.lineTo(c[0], c[1]);
  ctx.quadraticCurveTo(
    (b[0] + c[0]) / 2 + nx,
    (b[1] + c[1]) / 2 + ny,
    b[0],
    b[1]
  );
  ctx.closePath();
}

function drawCard(card) {
  const { a, b, c, d, bow } = card;
  cardPath(a, b, c, d, bow);
  ctx.fillStyle = '#f7f3ea';
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Damask field inset from the white rim, scaled toward the card's centre.
  const gx = (a[0] + b[0] + c[0] + d[0]) / 4;
  const gy = (a[1] + b[1] + c[1] + d[1]) / 4;
  const shrink = (p) => [gx + (p[0] - gx) * 0.88, gy + (p[1] - gy) * 0.88];
  const ia = shrink(a);
  const ib = shrink(b);
  const ic = shrink(c);
  const id = shrink(d);
  cardPath(ia, ib, ic, id, (bow || 0) * 0.88);
  ctx.fillStyle = damask;
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 35, 24, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  cardPath(a, b, c, d, bow);
  ctx.strokeStyle = 'rgba(120, 100, 70, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawCards(cards, wobble) {
  ctx.save();
  if (wobble) {
    const cx = (cards[0].a[0] + cards[cards.length - 1].c[0]) / 2;
    const cy = (cards[0].a[1] + cards[0].c[1]) / 2;
    ctx.translate(cx, cy);
    ctx.rotate(wobble);
    ctx.translate(-cx, -cy);
  }
  cards.forEach(drawCard);
  ctx.restore();
}

const ZERO_SAG = { bow: () => 0, bowBelow: () => 0, crown: 0, floor1: 0 };

function drawBlueprint(g) {
  g.save();
  g.strokeStyle = 'rgba(240, 246, 238, 0.32)';
  g.lineWidth = 1.6;
  g.setLineDash([6, 8]);
  PIECES.forEach((piece) => {
    pieceCards(piece, ZERO_SAG).forEach((card) => {
      g.beginPath();
      g.moveTo(card.a[0], card.a[1]);
      g.lineTo(card.b[0], card.b[1]);
      g.lineTo(card.c[0], card.c[1]);
      g.lineTo(card.d[0], card.d[1]);
      g.closePath();
      g.stroke();
    });
  });
  g.restore();
}

let damask = null;
let noisePat = null;
let staticLayer = null;

function buildStatic() {
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.max(2, canvas.width);
  staticLayer.height = Math.max(2, canvas.height);
  const g = staticLayer.getContext('2d');
  g.setTransform(view.scale * DPR, 0, 0, view.scale * DPR, view.ox, view.oy);
  const W = DESIGN_W;
  const H = DESIGN_H;

  // Felt with a pool of light and a vignette.
  g.fillStyle = '#2e6b4f';
  g.fillRect(-4, -4, W + 8, H + 8);
  const pool = g.createRadialGradient(850, 400, 80, 850, 400, 880);
  pool.addColorStop(0, 'rgba(86, 158, 118, 0.32)');
  pool.addColorStop(0.55, 'rgba(46, 107, 79, 0)');
  pool.addColorStop(1, 'rgba(10, 34, 23, 0.52)');
  g.fillStyle = pool;
  g.fillRect(-4, -4, W + 8, H + 8);
  if (noisePat) {
    g.save();
    g.globalAlpha = 0.07;
    g.fillStyle = noisePat;
    g.fillRect(-4, -4, W + 8, H + 8);
    g.restore();
  }

  // Mahogany rail along the bottom.
  const railTop = 664;
  const rail = g.createLinearGradient(0, railTop, 0, H);
  rail.addColorStop(0, '#5d3423');
  rail.addColorStop(0.14, '#71402a');
  rail.addColorStop(1, '#452517');
  g.fillStyle = rail;
  g.fillRect(-4, railTop, W + 8, H - railTop + 8);
  g.strokeStyle = 'rgba(255, 220, 180, 0.16)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-4, railTop + 1);
  g.lineTo(W + 4, railTop + 1);
  g.stroke();
  g.strokeStyle = 'rgba(30, 14, 8, 0.4)';
  g.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const y = railTop + 16 + i * 6.2;
    g.beginPath();
    g.moveTo(-4, y);
    g.bezierCurveTo(300, y + 3, 900, y - 3, W + 4, y + 2);
    g.stroke();
  }

  // Chalk height rule beside the house.
  g.save();
  g.strokeStyle = 'rgba(240, 246, 238, 0.4)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(1042, 140);
  g.lineTo(1042, 646);
  g.moveTo(1032, 140);
  g.lineTo(1052, 140);
  g.moveTo(1032, 646);
  g.lineTo(1052, 646);
  g.stroke();
  g.setLineDash([3, 5]);
  g.beginPath();
  g.moveTo(1046, 140);
  g.lineTo(1096, 140);
  g.stroke();
  g.restore();
  g.fillStyle = 'rgba(240, 246, 238, 0.55)';
  g.font = '500 15px "Inter Var", sans-serif';
  g.fillText('plan 506', 1056, 126);

  drawBlueprint(g);
}

let progress = 0;

function render() {
  const p = progress;
  let landedUpTo = 1;
  let landedCards = 2; // tent A stands from the start
  let flying = null;
  PIECES.forEach((piece) => {
    if (!piece.win) return;
    if (p >= piece.win[1]) {
      landedCards += 2;
      landedUpTo = Math.max(landedUpTo, piece.storey);
    } else if (p > piece.win[0]) {
      flying = piece;
    }
  });
  const sag = sagState(p, landedUpTo);
  const stackCount = Math.max(0, TOTAL_CARDS - landedCards - (flying ? 2 : 0));
  const stackTop = STACK.y - Math.min(stackCount, 12) * 5 - 22;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (staticLayer) ctx.drawImage(staticLayer, 0, 0);
  ctx.setTransform(view.scale * DPR, 0, 0, view.scale * DPR, view.ox, view.oy);

  // Current-top tick on the chalk rule: the measure of how far the house has settled.
  const crownCards = pieceCards(PIECES[PIECES.length - 1], sag);
  const topNow = Math.min(crownCards[0].c[1], crownCards[1].c[1]);
  ctx.strokeStyle = 'rgba(255, 236, 190, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1032, topNow);
  ctx.lineTo(1072, topNow);
  ctx.stroke();
  const settle = Math.round(sag.floor1);
  ctx.fillStyle = 'rgba(255, 236, 190, 0.85)';
  ctx.font = '500 15px "Inter Var", sans-serif';
  ctx.fillText(`settle ${settle}px`, 1082, topNow + 22);

  // Placed pieces, bottom up, each wobbling on its landing phase.
  PIECES.forEach((piece) => {
    const land = landedAt(piece);
    if (p < land) return;
    const ph = Math.min(p - land, 1.6);
    const decay = Math.exp(-ph * 4.5);
    const cards = pieceCards(piece, sag);
    if (piece.kind === 'floor' && decay > 0.02) {
      const bounce = BOUNCE_AMP * Math.sin(ph * 26) * decay;
      cards.forEach((card) => {
        card.a[1] += bounce;
        card.b[1] += bounce;
        card.c[1] += bounce;
        card.d[1] += bounce;
      });
    }
    const wobble = piece.kind === 'tent' ? TILT_AMP * Math.sin(ph * 26) * decay : 0;
    drawCards(cards, wobble);
  });

  // The dealt pair in flight, lifted clear of its resting line.
  if (flying) {
    const [s, e] = flying.win;
    const t = easeInOutCubic(clamp01((p - s) / (e - s)));
    const lift = LIFT * Math.sin(Math.PI * t);
    drawCards(lerpCards(spawnCards(flying, stackTop), pieceCards(flying, sag), t, lift), 0);
  }

  // The deal stack, depleting as cards leave it.
  const n = Math.min(stackCount, 12);
  for (let i = n - 1; i >= 0; i--) {
    const y = STACK.y - n * 5 + i * 5;
    ctx.save();
    ctx.translate(STACK.x, y);
    ctx.rotate(((i % 3) - 1) * 0.05);
    ctx.beginPath();
    ctx.roundRect(-74, -20, 148, 40, 7);
    ctx.fillStyle = '#f7f3ea';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = damask;
    ctx.fillRect(-69, -15, 138, 30);
    ctx.restore();
    ctx.strokeStyle = 'rgba(120, 100, 70, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-74, -20, 148, 40, 7);
    ctx.stroke();
  }

  // Readouts follow the drawing, never a timer.
  const storeyNow = flying ? flying.storey : Math.max(1, landedUpTo);
  roStorey.textContent = `${storeyNow}/4`;
  roCards.textContent = `${landedCards}/20`;
  roSag.textContent = `${settle}PX`;
  hint.classList.toggle('gone', p > 0.03);
}

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  view.scale = Math.max(w / DESIGN_W, h / DESIGN_H);
  view.ox = (w - DESIGN_W * view.scale) / 2;
  view.oy = (h - DESIGN_H * view.scale) / 2;
  buildStatic();
}

// --- Pointer ----------------------------------------------------------------------------------
let dragging = false;
let startY = 0;
stage.addEventListener('pointerdown', (e) => {
  dragging = true;
  startY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  progress = clamp01((e.clientY - startY) / DRAG_PX);
});
window.addEventListener('pointerup', () => {
  dragging = false;
});

new ResizeObserver(layout).observe(stage);

async function start() {
  try {
    await Promise.all([document.fonts.load('500 15px "Inter Var"'), document.fonts.ready]);
  } catch (err) {
    /* fonts are optional for the felt drawing */
  }
  damask = makeDamask();
  try {
    const noise = new Image();
    noise.src = '/assets/noise.png';
    await noise.decode();
    noisePat = ctx.createPattern(noise, 'repeat');
  } catch (err) {
    noisePat = null;
  }
  layout();
  render();
  requestAnimationFrame(function frame() {
    render();
    requestAnimationFrame(frame);
  });
}

start();
