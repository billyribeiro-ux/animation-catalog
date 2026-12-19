// Quay crane working a ship's bay plan. Scroll runs the lift cycle: the trolley glides to
// the next cell, the container descends on its spreader, the hold's cutaway grid fills in
// colour, and a tally board counts every box. All a pure function of scroll progress.

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // cells across the bay
const ROWS = 3; // cells up the bay
const BOOM_Y = 0.155; // boom height, share of frame height
const PICK_Y = 0.235; // container pick height, share of frame height
const GLIDE = 0.28; // share of each lift spent gliding the trolley to the cell
const PAL = ['#c65a3a', '#2f7f74', '#d9a53c', '#4a7fb5', '#8a9b64'];
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipA = document.querySelector('[data-chip-a]');
const chipB = document.querySelector('[data-chip-b]');
const fill = document.querySelector('[data-fill]');
const SANS = 'Inter, ui-sans-serif, system-ui, sans-serif';

let W = 1;
let H = 1;
let unit = 1;
function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.min(1.3, Math.max(0.7, Math.min(W / 1280, H / 720)));
}
resize();
window.addEventListener('resize', resize);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const BOXES = COLS * ROWS;
const WAVE = Array.from({ length: 14 }, () => ({ u: rnd(), v: rnd() }));

// x of a cell in the serpentine stow order; even rows run left to right, odd rows back
function cellCX(k, gridX0, colW) {
  const row = Math.floor(k / COLS);
  const inRow = k % COLS;
  const visualCol = row % 2 === 0 ? inRow : COLS - 1 - inRow;
  return gridX0 + (visualCol + 0.5) * colW;
}

function draw(p) {
  // scene geometry
  const waterY = H * 0.7;
  const quayW = W * 0.48;
  const deckY = H * 0.575;
  const hullBot = H * 0.845;
  const shipX0 = W * 0.5;
  const shipX1 = W * 0.985;
  const gridX0 = W * 0.545;
  const gridX1 = W * 0.9;
  const colW = (gridX1 - gridX0) / COLS;
  const rowH = H * 0.062;
  const gridBot = H * 0.775;
  const boomX0 = W * 0.33;
  const boomX1 = W * 0.88;
  const topChordY = H * (BOOM_Y - 0.02);
  const botChordY = H * (BOOM_Y + 0.02);
  const legLx = W * 0.335;
  const legRx = W * 0.46;
  const mastTop = H * 0.045;
  const steel = '#2b3742';
  const steelLite = '#4d5d68';

  // lift state
  const boxes = clamp(p, 0, 1) * BOXES;
  const idx = Math.min(BOXES, Math.floor(boxes + 1e-6));
  const frac = idx >= BOXES ? 0 : boxes - idx;
  const glide = smooth(clamp(frac / GLIDE, 0, 1));
  const drop = smooth(clamp((frac - GLIDE) / (1 - GLIDE), 0, 1));

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, waterY);
  sky.addColorStop(0, '#dfe7ea');
  sky.addColorStop(1, '#f3f1e7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, waterY);

  // flat clouds
  ctx.fillStyle = 'rgba(250, 250, 246, 0.8)';
  ctx.fillRect(W * 0.52, H * 0.07, 130 * unit, 13 * unit);
  ctx.fillRect(W * 0.55, H * 0.085, 90 * unit, 11 * unit);
  ctx.fillRect(W * 0.74, H * 0.055, 100 * unit, 12 * unit);

  // water
  ctx.fillStyle = '#274852';
  ctx.fillRect(0, waterY, W, H - waterY);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(quayW, waterY, W - quayW, 1.5);
  ctx.strokeStyle = 'rgba(190, 212, 210, 0.35)';
  ctx.lineWidth = 1.5;
  for (const wv of WAVE) {
    const x = quayW + 20 + wv.u * (W - quayW - 60);
    const y = waterY + 12 + wv.v * (H - waterY - 26);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 16 * unit, y);
    ctx.stroke();
  }

  // quay
  ctx.fillStyle = '#cfc8b8';
  ctx.fillRect(0, waterY, quayW, H - waterY);
  ctx.fillStyle = '#bdb4a3';
  ctx.fillRect(0, H * 0.86, quayW, H * 0.14);
  ctx.fillStyle = '#9a917f';
  ctx.fillRect(quayW - 3, waterY, 3, H - waterY);
  for (const bx of [0.36, 0.43]) {
    ctx.fillStyle = '#3a4148';
    ctx.fillRect(bx * W - 2, waterY - 12 * unit, 4 * unit, 12 * unit);
    ctx.fillRect(bx * W - 8 * unit, waterY - 14 * unit, 16 * unit, 4 * unit);
  }

  // ship hull and reflection
  ctx.fillStyle = 'rgba(20, 30, 38, 0.28)';
  ctx.fillRect(shipX0 + 8, hullBot, shipX1 - shipX0 - 20, 18 * unit);
  ctx.beginPath();
  ctx.moveTo(shipX0, deckY);
  ctx.lineTo(shipX1 - 14, deckY);
  ctx.lineTo(shipX1, hullBot - 26);
  ctx.lineTo(shipX1 - 26, hullBot);
  ctx.lineTo(shipX0, hullBot);
  ctx.closePath();
  ctx.fillStyle = '#243038';
  ctx.fill();
  ctx.fillStyle = 'rgba(16, 28, 34, 0.35)';
  ctx.fillRect(shipX0, waterY, shipX1 - shipX0, hullBot - waterY);
  ctx.strokeStyle = '#46545e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(shipX0, deckY);
  ctx.lineTo(shipX1 - 14, deckY);
  ctx.stroke();
  // superstructure at the stern
  ctx.fillStyle = '#2e3c46';
  ctx.fillRect(shipX0 + 6, deckY - 44 * unit, 40, 44 * unit);
  ctx.fillStyle = 'rgba(255, 214, 140, 0.8)';
  ctx.fillRect(shipX0 + 12, deckY - 36 * unit, 6 * unit, 5 * unit);
  ctx.fillRect(shipX0 + 26, deckY - 36 * unit, 6 * unit, 5 * unit);
  ctx.fillRect(shipX0 + 12, deckY - 24 * unit, 6 * unit, 5 * unit);
  ctx.fillRect(shipX0 + 26, deckY - 24 * unit, 6 * unit, 5 * unit);
  ctx.strokeStyle = '#2e3c46';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(shipX0 + 26, deckY - 44 * unit);
  ctx.lineTo(shipX0 + 26, deckY - 62 * unit);
  ctx.stroke();
  // ship name on the hull below the cutaway
  ctx.fillStyle = 'rgba(233, 240, 242, 0.75)';
  ctx.font = `600 ${Math.round(10 * unit)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('MV KITAKAMI', (gridX0 + gridX1) / 2, H * 0.815);
  ctx.textAlign = 'left';

  // hold cutaway
  const cutX = gridX0 - 8;
  const cutY = gridBot - ROWS * rowH - 10;
  const cutW = gridX1 - gridX0 + 16;
  const cutH = ROWS * rowH + 20;
  ctx.fillStyle = '#151e25';
  ctx.fillRect(cutX, cutY, cutW, cutH);
  ctx.fillStyle = 'rgba(226, 236, 240, 0.5)';
  ctx.font = `600 ${Math.round(10 * unit)}px ${SANS}`;
  ctx.fillText('BAY 04 · 8 × 3', cutX + 2, cutY - 8);
  // empty slots
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = 'rgba(226, 236, 240, 0.3)';
  ctx.lineWidth = 1.2;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const row = ROWS - 1 - r;
      const sx = gridX0 + c * colW;
      const sy = gridBot - (row + 1) * rowH;
      ctx.strokeRect(sx + 3, sy + 3, colW - 6, rowH - 6);
    }
  }
  ctx.setLineDash([]);
  // filled cells in colour
  for (let k = 0; k < idx; k++) {
    const row = Math.floor(k / COLS);
    const sx = cellCX(k, gridX0, colW) - colW / 2;
    const sy = gridBot - (row + 1) * rowH;
    ctx.fillStyle = PAL[k % PAL.length];
    ctx.fillRect(sx + 3, sy + 3, colW - 6, rowH - 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(sx + 3, sy + 3, colW - 6, 3);
    ctx.strokeStyle = 'rgba(20, 26, 30, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx + colW * 0.7, sy + 8);
    ctx.lineTo(sx + colW * 0.7, sy + rowH - 6);
    ctx.moveTo(sx + colW * 0.78, sy + 8);
    ctx.lineTo(sx + colW * 0.78, sy + rowH - 6);
    ctx.stroke();
  }
  // coaming
  ctx.strokeStyle = '#3c4a54';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cutX, cutY, cutW, cutH);

  // crane structure
  ctx.fillStyle = steel;
  ctx.fillRect(boomX0, topChordY - 2, boomX1 - boomX0, 4);
  ctx.fillRect(boomX0, botChordY - 2, boomX1 - boomX0, 4);
  ctx.strokeStyle = steelLite;
  ctx.lineWidth = 2;
  for (let x = boomX0 + 22, flip = 1; x < boomX1 - 20; x += 46, flip = -flip) {
    ctx.beginPath();
    ctx.moveTo(x, topChordY);
    ctx.lineTo(x + 40 * (0.5 + 0.5 * flip), botChordY);
    ctx.stroke();
  }
  for (const lx of [legLx, legRx]) {
    ctx.fillStyle = steel;
    ctx.fillRect(lx - 11, botChordY, 22, waterY - botChordY);
    ctx.strokeStyle = steelLite;
    for (let y = botChordY + 18, flip = 1; y < waterY - 30; y += 56, flip = -flip) {
      ctx.beginPath();
      ctx.moveTo(lx - 11, y);
      ctx.lineTo(lx + 11, y + 44);
      if (flip < 0) {
        ctx.moveTo(lx + 11, y);
        ctx.lineTo(lx - 11, y + 44);
      }
      ctx.stroke();
    }
  }
  // apex and pendants
  ctx.strokeStyle = steel;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(legRx, topChordY);
  ctx.lineTo(legRx, mastTop);
  ctx.moveTo(legRx - 26, H * 0.08);
  ctx.lineTo(legRx, mastTop);
  ctx.moveTo(legRx + 26, H * 0.08);
  ctx.lineTo(legRx, mastTop);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(legRx, mastTop + 4);
  ctx.lineTo(boomX0 + 8, topChordY);
  ctx.moveTo(legRx, mastTop + 4);
  ctx.lineTo(boomX1 - 8, topChordY);
  ctx.stroke();
  // machinery house and cab
  ctx.fillStyle = steel;
  ctx.fillRect(W * 0.36, topChordY - 16, 110 * unit, 32 * unit);
  ctx.fillStyle = 'rgba(233, 240, 242, 0.85)';
  ctx.font = `700 ${Math.round(9 * unit)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('CRANE 3', W * 0.36 + 55 * unit, topChordY + 2);
  ctx.textAlign = 'left';
  ctx.fillRect(legRx - 52, botChordY + 6, 26, 20);
  ctx.fillStyle = 'rgba(255, 200, 94, 0.85)';
  ctx.fillRect(legRx - 48, botChordY + 11, 14 * unit, 8 * unit);

  // trolley, cables, spreader, container
  const parked = idx >= BOXES;
  const fromX = idx <= 0 ? cellCX(0, gridX0, colW) : cellCX(idx - 1, gridX0, colW);
  const toX = parked ? cellCX(BOXES - 1, gridX0, colW) : cellCX(idx, gridX0, colW);
  const tx = parked ? toX : lerp(fromX, toX, glide);
  const trolleyY = botChordY + 2;
  const contTop = parked ? H * (BOOM_Y + 0.055) : lerp(H * PICK_Y, gridBot - (Math.floor(idx / COLS) + 1) * rowH + 3, drop);
  const spreaderY = contTop - 12;
  ctx.fillStyle = '#1d2830';
  ctx.fillRect(tx - 13, trolleyY, 26, 12);
  ctx.strokeStyle = '#39434c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tx - 18, trolleyY + 12);
  ctx.lineTo(tx - 18, spreaderY);
  ctx.moveTo(tx + 18, trolleyY + 12);
  ctx.lineTo(tx + 18, spreaderY);
  ctx.stroke();
  ctx.fillStyle = '#1d2830';
  ctx.fillRect(tx - 34, spreaderY, 68, 8);
  ctx.fillRect(tx - 30, spreaderY - 5, 5, 5);
  ctx.fillRect(tx + 25, spreaderY - 5, 5, 5);
  if (!parked) {
    const contW = colW - 8;
    const contH = rowH - 8;
    ctx.fillStyle = PAL[idx % PAL.length];
    ctx.fillRect(tx - contW / 2, contTop, contW, contH);
    ctx.strokeStyle = 'rgba(20, 26, 30, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx + contW * 0.3, contTop + 5);
    ctx.lineTo(tx + contW * 0.3, contTop + contH - 5);
    ctx.moveTo(tx + contW * 0.38, contTop + 5);
    ctx.lineTo(tx + contW * 0.38, contTop + contH - 5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(tx - contW / 2, contTop, contW, 3);
  }

  // tally board
  const tbW = Math.max(126, W * 0.105);
  const tbH = H * 0.165;
  const tbX = W - tbW - W * 0.018;
  const tbY = H * (BOOM_Y + 0.045);
  ctx.fillStyle = '#141f27';
  ctx.fillRect(tbX, tbY, tbW, tbH);
  ctx.strokeStyle = 'rgba(255, 200, 94, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(tbX + 0.5, tbY + 0.5, tbW - 1, tbH - 1);
  ctx.fillStyle = '#8fa4ad';
  ctx.font = `600 ${Math.round(9 * unit)}px ${SANS}`;
  ctx.fillText('TALLY · BAY 04', tbX + 12, tbY + 16 * unit);
  ctx.fillStyle = '#ffc85e';
  ctx.font = `700 ${Math.round(21 * unit)}px ${SANS}`;
  ctx.fillText(`${String(idx).padStart(2, '0')} / ${BOXES}`, tbX + 12, tbY + 42 * unit);
  const miniW = (tbW - 24) / COLS;
  const miniH = 7 * unit;
  const miniTop = tbY + 52 * unit;
  for (let k = 0; k < BOXES; k++) {
    const row = Math.floor(k / COLS);
    const visualCol = row % 2 === 0 ? k % COLS : COLS - 1 - (k % COLS);
    const mx = tbX + 12 + visualCol * miniW;
    const my = miniTop + (ROWS - 1 - row) * (miniH + 2);
    ctx.fillStyle = k < idx ? PAL[k % PAL.length] : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(mx, my, miniW - 2, miniH);
  }

  // readouts follow the drawing
  const chipAText = `${String(idx).padStart(2, '0')} / ${BOXES}`;
  const chipBText = parked ? 'BAY FULL' : `ROW ${Math.floor(idx / COLS) + 1} · CELL ${String(idx + 1).padStart(2, '0')}`;
  if (chipA.textContent !== chipAText) chipA.textContent = chipAText;
  if (chipB.textContent !== chipBText) chipB.textContent = chipBText;
  if (fill) fill.style.transform = `scaleX(${p})`;
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}
function frame() {
  draw(progress());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
