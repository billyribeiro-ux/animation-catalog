/**
 * Jacquard loom. A chain of punched cards travels a rail through a brass reader; each card
 * encodes one row of a 24 × 20 motif, its holes glowing where the reader's light comes
 * through. Below, the shed cords lift, a shuttle crosses the fell laying one weft pick that
 * reveals the row cell by cell behind it, and the cloth is taken up a row on the lower beam.
 * Woven rows are rendered once into an offscreen cloth that scrolls; only the new row is
 * drawn per pick, so the frame loop stays cheap. Everything is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 24;        // warp ends across the cloth
const TILE = 20;        // cards / weft rows in one pattern repeat
const PICK = 0.62;      // seconds per weft pick
const SLIDE = 0.24;     // seconds the card chain takes to step
const SHED = 0.2;       // seconds the shed cords stay lifted
const SHUTTLE = 0.42;   // seconds for the shuttle to cross the fell
const LOOM = { x0: 0.4, x1: 0.96 }; // loom frame as viewport fractions
const PAL = ['#e3d6b8', '#a33524', '#2c3a63', '#c9962e']; // ground, madder, indigo, gold
const TAU = Math.PI * 2;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const mod = (x, m) => ((x % m) + m) % m;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInOutSine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
let seed = 47;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// The motif: a madder rose in an indigo ring with a gold heart, on a dotted-twill ground.
const MOTIF = new Uint8Array(TILE * COLS);
for (let r = 0; r < TILE; r++) {
  for (let c = 0; c < COLS; c++) {
    const d = Math.abs(c - 11.5) + Math.abs(r - 9.5);
    let v = 0;
    if (d < 1.8) v = 3;
    else if (d < 6) v = 1;
    else if (d < 7.6) v = 2;
    else if (c % 6 === 2 && r % 4 === 1) v = 2;
    MOTIF[r * COLS + c] = v;
  }
}

let W = 1;
let H = 1;
let U = 1;
let loomX0 = 0;
let loomX1 = 0;
let cx0 = 0;
let clothW = 1;
let cellW = 10;
let rowH = 5;
let fellY = 0;
let beamY = 0;
let railY = 0;
let boxX = 0;
let rowsVisible = 10;
let clothC = null;
let clothX = null;
let scratchC = null;
let bgC = null;
let lastPick = -1;
let frontier = 0;
let nowT = 0;
let glowC = null;

function glowSprite() {
  if (glowC) return glowC;
  glowC = document.createElement('canvas');
  glowC.width = 96;
  glowC.height = 96;
  const g = glowC.getContext('2d');
  const grad = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  grad.addColorStop(0, 'rgba(255, 200, 110, 0.95)');
  grad.addColorStop(0.4, 'rgba(255, 170, 70, 0.4)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  return glowC;
}

// Draw one weave cell (warp tick + weft capsule) at a given row of the cloth cache.
function drawCell(c, rowIndex, top) {
  const cellX = c * cellW;
  const midX = cellX + cellW / 2;
  const weft = PAL[MOTIF[mod(rowIndex, TILE) * COLS + c]];
  clothX.fillStyle = c % 2 ? '#d9cba8' : '#cdbfa0';
  clothX.fillRect(midX - 1.6, top, 3.2, rowH);
  const over = (rowIndex + c) % 2 === 0;
  clothX.fillStyle = weft;
  if (over) {
    clothX.beginPath();
    clothX.roundRect(cellX - 1, top + rowH * 0.2, cellW + 2, rowH * 0.6, 2.4);
    clothX.fill();
    clothX.fillStyle = 'rgba(255, 255, 255, 0.16)';
    clothX.fillRect(cellX + 1, top + rowH * 0.27, cellW - 2, 1.1);
  } else {
    clothX.globalAlpha = 0.88;
    clothX.beginPath();
    clothX.roundRect(cellX + 1.4, top + rowH * 0.24, cellW / 2 - 2.6, rowH * 0.52, 2);
    clothX.roundRect(cellX + cellW / 2 + 1.2, top + rowH * 0.24, cellW / 2 - 2.6, rowH * 0.52, 2);
    clothX.fill();
    clothX.globalAlpha = 1;
  }
}

function drawSelvage(top) {
  clothX.fillStyle = '#a33524';
  clothX.beginPath();
  clothX.roundRect(-2, top + rowH * 0.2, 7, rowH * 0.6, 2.4);
  clothX.roundRect(clothW - 5, top + rowH * 0.2, 7, rowH * 0.6, 2.4);
  clothX.fill();
}

function drawRow(rowIndex) {
  drawFullRow(rowIndex, 0);
}

// One fully woven row at an arbitrary slot in the cache.
function drawFullRow(rowIndex, top) {
  for (let c = 0; c < COLS; c++) drawCell(c, rowIndex, top);
  drawSelvage(top);
  clothX.fillStyle = `rgba(0, 0, 0, ${mod(rowIndex, 2) ? 0.05 : 0})`;
  clothX.fillRect(0, top, clothW, rowH);
}

// Shift the cache down by one row, making a blank slot at the top for the current pick.
function shiftDown() {
  scratchX.clearRect(0, 0, scratchC.width, scratchC.height);
  scratchX.drawImage(clothC, 0, 0);
  clothX.clearRect(0, 0, clothC.width, clothC.height);
  clothX.drawImage(scratchC, 0, 0, clothC.width, clothC.height - Math.round(rowH * DPR), 0, rowH, clothW, (rowsVisible + 1) * rowH - rowH);
}

// Advance the cloth cache from lastPick to pick.
function advanceCloth(pick) {
  if (lastPick < 0) {
    // Warm start: fill every slot below the top with the rows already woven.
    clothX.clearRect(0, 0, clothC.width, clothC.height);
    for (let k = 1; k <= rowsVisible; k++) drawFullRow(pick - k, k * rowH);
    lastPick = pick;
    frontier = 0;
    return;
  }
  while (lastPick < pick) {
    // Finish the outgoing row if the shuttle reveal never completed, then take up.
    while (frontier < COLS) {
      drawCell(frontier, lastPick, 0);
      frontier++;
    }
    drawSelvage(0);
    shiftDown();
    frontier = 0;
    lastPick++;
  }
}
let scratchX = null;

function renderStatic() {
  bgC = document.createElement('canvas');
  bgC.width = Math.round(W * DPR);
  bgC.height = Math.round(H * DPR);
  const p = bgC.getContext('2d');
  p.setTransform(DPR, 0, 0, DPR, 0, 0);

  p.fillStyle = '#151a2a';
  p.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) {
    p.fillStyle = `rgba(10, 14, 26, ${0.25 + rnd() * 0.2})`;
    p.fillRect(i * (W / 9), 0, 2, H);
  }
  const vig = p.createRadialGradient(W * 0.55, H * 0.4, 60, W * 0.5, H * 0.55, Math.max(W, H) * 0.85);
  vig.addColorStop(0, 'rgba(40, 48, 76, 0.25)');
  vig.addColorStop(1, 'rgba(6, 8, 16, 0.7)');
  p.fillStyle = vig;
  p.fillRect(0, 0, W, H);

  // Faint harness threads from the reader down to the reed.
  p.strokeStyle = 'rgba(125, 136, 166, 0.14)';
  p.lineWidth = 1;
  for (let c = 0; c < COLS; c++) {
    const x = cx0 + cellW * (c + 0.5);
    p.beginPath();
    p.moveTo(boxX + (c - COLS / 2) * 3 * U, railY + 34 * U);
    p.lineTo(x, fellY - 26 * U);
    p.stroke();
  }

  // Top beam, posts, rail and feet.
  p.fillStyle = '#3a2a1c';
  p.fillRect(loomX0 - 13 * U, railY - 60 * U, 26 * U, H - railY + 60 * U);
  p.fillRect(loomX1 - 13 * U, railY - 60 * U, 26 * U, H - railY + 60 * U);
  p.fillStyle = 'rgba(0, 0, 0, 0.3)';
  p.fillRect(loomX0 + 8 * U, railY - 60 * U, 4, H - railY + 60 * U);
  p.fillRect(loomX1 + 8 * U, railY - 60 * U, 4, H - railY + 60 * U);
  p.fillStyle = '#42311f';
  p.beginPath();
  p.roundRect(loomX0 - 6 * U, H * 0.2, loomX1 - loomX0 + 12 * U, 30 * U, 4 * U);
  p.fill();
  p.fillStyle = 'rgba(0, 0, 0, 0.35)';
  p.fillRect(loomX0 - 6 * U, H * 0.2 + 26 * U, loomX1 - loomX0 + 12 * U, 4);
  p.strokeStyle = 'rgba(201, 150, 46, 0.35)';
  p.lineWidth = 2;
  p.beginPath();
  p.moveTo(loomX0 - 40 * U, railY);
  p.lineTo(loomX1 + 40 * U, railY);
  p.stroke();
  p.fillStyle = '#2c2014';
  for (const px of [loomX0, loomX1]) {
    p.beginPath();
    p.roundRect(px - 30 * U, H - 14 * U, 60 * U, 10 * U, 3 * U);
    p.fill();
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  loomX0 = W * LOOM.x0;
  loomX1 = W * LOOM.x1;
  cx0 = loomX0 + 30 * U;
  clothW = loomX1 - 30 * U - cx0;
  cellW = clothW / COLS;
  rowH = cellW * 0.42;
  fellY = H * 0.42;
  beamY = H * 0.885;
  railY = H * 0.145;
  boxX = (loomX0 + loomX1) / 2;
  rowsVisible = Math.max(6, Math.floor((beamY - 28 * U - fellY) / rowH));

  clothC = document.createElement('canvas');
  clothC.width = Math.round(clothW * DPR);
  clothC.height = Math.round((rowsVisible + 1) * rowH * DPR);
  clothX = clothC.getContext('2d');
  clothX.setTransform(DPR, 0, 0, DPR, 0, 0);
  scratchC = document.createElement('canvas');
  scratchC.width = clothC.width;
  scratchC.height = clothC.height;
  scratchX = scratchC.getContext('2d');
  scratchX.setTransform(DPR, 0, 0, DPR, 0, 0);
  lastPick = -1;

  renderStatic();
  const pick = Math.floor(nowT / PICK);
  advanceCloth(pick);
}

function drawCard(i, x, active) {
  const cardW = 150 * U;
  const cardH = 56 * U;
  const y = railY - cardH / 2;
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = active ? '#f6eed9' : '#e5dcc4';
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 5 * U);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 74, 44, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(150, 134, 100, 0.7)';
  for (let sx = x + 10 * U; sx < x + cardW - 6 * U; sx += 12 * U) {
    ctx.fillRect(sx, y + 5 * U, 1.6, 1.6);
    ctx.fillRect(sx, y + cardH - 6.6 * U, 1.6, 1.6);
  }
  const row = mod(i, TILE);
  const hStep = (cardW - 36 * U) / COLS;
  const hy = y + cardH * 0.52;
  for (let c = 0; c < COLS; c++) {
    if (MOTIF[row * COLS + c] === 0) continue;
    const hx = x + 18 * U + c * hStep;
    ctx.fillStyle = '#241c10';
    ctx.beginPath();
    ctx.arc(hx, hy, 2.1 * U, 0, TAU);
    ctx.fill();
    if (active) {
      ctx.globalAlpha = 0.8;
      ctx.drawImage(glowSprite(), hx - 7 * U, hy - 7 * U, 14 * U, 14 * U);
      ctx.globalAlpha = 0.95;
    }
  }
  ctx.fillStyle = active ? '#8a6a30' : '#9a8d6e';
  ctx.font = `600 ${Math.round(8 * U)}px "Inter Var"`;
  ctx.textAlign = 'left';
  ctx.fillText(`№ ${row + 1}`, x + 10 * U, y + 16 * U);
  ctx.globalAlpha = 1;
}

function render(now) {
  nowT = now / 1000;
  const t = nowT;
  const pick = Math.floor(t / PICK);
  const local = t % PICK;
  advanceCloth(pick);

  // Reveal the row cell by cell behind the shuttle tip.
  const rp = clamp(local / SHUTTLE, 0, 1);
  const shuttleX = cx0 + clothW * easeInOutSine(rp);
  const frontierX = cx0 + clothW * rp;
  while (frontier < COLS && cx0 + (frontier + 1) * cellW <= frontierX + 0.5) {
    drawCell(frontier, pick, 0);
    frontier++;
  }
  if (local >= SHUTTLE && frontier < COLS) {
    drawSelvage(0);
    frontier = COLS;
  }

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bgC, 0, 0, W, H);

  // Card chain through the reader, clipped to the loom bay.
  const cardW = 150 * U;
  const pitch = cardW + 26 * U;
  const chainPos = pick + (local < SLIDE ? easeOutCubic(local / SLIDE) : 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(loomX0 - 40 * U, railY - 62 * U, loomX1 - loomX0 + 80 * U, 124 * U);
  ctx.clip();
  const iMid = Math.round(chainPos);
  for (let i = iMid - 4; i <= iMid + 5; i++) {
    const x = boxX + (i - chainPos) * pitch - cardW / 2;
    const active = Math.abs(i - chainPos) < 0.5;
    drawCard(i, x, active);
  }
  ctx.restore();
  // Reader box front over the active card.
  ctx.fillStyle = '#7c6027';
  ctx.beginPath();
  ctx.roundRect(boxX - 80 * U, railY - 32 * U, 160 * U, 64 * U, 7 * U);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 28, 8, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#120d06';
  ctx.beginPath();
  ctx.roundRect(boxX - 62 * U, railY - 10 * U, 124 * U, 20 * U, 4 * U);
  ctx.fill();
  ctx.fillStyle = '#d9b96c';
  for (const [dx, dy] of [[-72, -24], [72, -24], [-72, 24], [72, 24]]) {
    ctx.beginPath();
    ctx.arc(boxX + dx * U, railY + dy * U, 2.6 * U, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#e2cf9a';
  ctx.font = `600 ${Math.round(8.5 * U)}px "Inter Var"`;
  ctx.textAlign = 'center';
  ctx.fillText('VERDIER Nº 3', boxX, railY - 20 * U);

  // Shed cords lifting above the fell.
  const sh = local < SHED ? Math.sin(Math.PI * (local / SHED)) : 0;
  ctx.strokeStyle = 'rgba(125, 136, 166, 0.5)';
  ctx.lineWidth = 1.4;
  for (let c = 0; c < COLS; c++) {
    const x = cx0 + cellW * (c + 0.5);
    const off = (c % 2 ? -1 : 1) * 5 * U * sh;
    ctx.beginPath();
    ctx.moveTo(x, fellY - 26 * U);
    ctx.lineTo(x + off, fellY - 2 * U);
    ctx.stroke();
  }

  // The cloth.
  ctx.drawImage(clothC, cx0, fellY, clothW, (rowsVisible + 1) * rowH);
  // Reed bar over the fell.
  ctx.fillStyle = '#42311f';
  ctx.beginPath();
  ctx.roundRect(cx0 - 8 * U, fellY - 18 * U, clothW + 16 * U, 8 * U, 3 * U);
  ctx.fill();

  // Shuttle crossing the fell.
  if (local < SHUTTLE + 0.08) {
    ctx.save();
    ctx.translate(shuttleX, fellY + rowH * 0.5);
    ctx.rotate(Math.sin(local * 30) * 0.05);
    ctx.fillStyle = '#2e2115';
    ctx.beginPath();
    ctx.ellipse(0, 0, 23 * U, 7 * U, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 150, 46, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#efe6cf';
    ctx.beginPath();
    ctx.arc(0, 0, 3.4 * U, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Take-up beam over the cloth's lower edge.
  ctx.fillStyle = '#33241a';
  ctx.beginPath();
  ctx.roundRect(cx0 - 24 * U, beamY - 24 * U, clothW + 48 * U, 48 * U, 22 * U);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 235, 200, 0.12)';
  ctx.beginPath();
  ctx.roundRect(cx0 - 24 * U, beamY - 24 * U, clothW + 48 * U, 12 * U, 10 * U);
  ctx.fill();

  // Counter and pick lamp.
  const lampA = local < 0.2 ? 1 - local / 0.2 : 0;
  ctx.fillStyle = `rgba(224, 164, 88, ${0.25 + 0.75 * lampA})`;
  ctx.beginPath();
  ctx.arc(loomX0 + 7 * U, H * 0.965 - 4 * U, 4 * U, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8d97b5';
  ctx.font = `500 ${Math.round(11 * U)}px "Inter Var"`;
  ctx.textAlign = 'left';
  ctx.letterSpacing = `${(1.5 * U).toFixed(1)}px`;
  ctx.fillText(`PICK ${pick + 1} · CARD ${mod(pick, TILE) + 1} OF ${TILE} · REPEAT ${COLS} × ${TILE}`, loomX0 + 18 * U, H * 0.965);
  ctx.letterSpacing = '0px';
}

async function init() {
  await Promise.all([
    document.fonts.load('600 12px "Inter Var"'),
    document.fonts.load('500 12px "Inter Var"'),
    document.fonts.load('300 40px "Mona Sans Var"'),
  ]);
  layout();
  render(performance.now());
  requestAnimationFrame(frame);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
init();
