/**
 * Mannheim slide rule scales.
 *
 * A giant ivory-celluloid Mannheim slide rule rests across a stitched leather blotter.
 * Dragging the machined brass cursor right advances the hairline and the central C/B slide
 * together along true base-10 logarithmic scales: halfway across the hairline crosses between
 * graduations, and at the full drag the C index seats at 2, the hairline lands on 4, and the
 * result box stamps the product.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCALE_LENGTH_PX = 760; // pixel width of one full 1..10 logarithmic decade
const TARGET_FACTOR = 2.0; // seated factor where C index hits 2 and D hairline hits 4
const STAMP_TOLERANCE = 0.08; // product tolerance around 4.00 to trigger the stamped badge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cursorEl = document.querySelector('[data-cursor]');

const stampEl = document.querySelector('[data-stamp]');
const factorsEl = document.querySelector('[data-factors]');
const productEl = document.querySelector('[data-product]');
const cReadoutEl = document.querySelector('[data-c-readout]');
const dReadoutEl = document.querySelector('[data-d-readout]');
const cursorTagEl = document.querySelector('[data-cursor-tag]');

let width = 1280;
let height = 720;
let dpr = 1;

// Geometry computed on resize
let scaleLen = SCALE_LENGTH_PX;
let scaleLeft = 180;
let ruleTop = 316;
const RULE_H = 248;
const SLIDE_Y_OFF = 64;
const SLIDE_H = 120;
const CURSOR_W = 112;
const CURSOR_H = 296;

// Interactive drag state: hairlineDx is pixels right of index 1 on D scale
let hairlineDx = 0;
let dragging = false;
let dragStartClientX = 0;
let dragStartDx = 0;

function layoutMetrics() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(240, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Keep full 760px scale at 1280px wide; shrink gracefully on smaller cards
  scaleLen = Math.min(SCALE_LENGTH_PX, Math.round(width * 0.6));
  scaleLeft = Math.round(Math.max(96, width * 0.14));
  ruleTop = Math.round(Math.max(248, height * 0.45));
}

function maxHairlineDx() {
  // Allow dragging up to 8.5 on D scale while keeping the C tongue inside the viewport
  return Math.log10(8.5) * scaleLen;
}

function setHairlineDx(px) {
  hairlineDx = Math.max(0, Math.min(maxHairlineDx(), px));
  draw();
}

cursorEl.addEventListener('pointerdown', (e) => {
  dragging = true;
  dragStartClientX = e.clientX;
  dragStartDx = hairlineDx;
  cursorEl.classList.add('dragging');
  cursorEl.setPointerCapture(e.pointerId);
  e.preventDefault();
});

cursorEl.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const delta = e.clientX - dragStartClientX;
  setHairlineDx(dragStartDx + delta);
});

function endDrag(e) {
  if (!dragging) return;
  dragging = false;
  cursorEl.classList.remove('dragging');
  if (e && cursorEl.hasPointerCapture(e.pointerId)) {
    cursorEl.releasePointerCapture(e.pointerId);
  }
}

cursorEl.addEventListener('pointerup', endDrag);
cursorEl.addEventListener('pointercancel', endDrag);

// Keyboard support for accessibility
cursorEl.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') {
    setHairlineDx(hairlineDx + 24);
  } else if (e.key === 'ArrowLeft') {
    setHairlineDx(hairlineDx - 24);
  }
});

/**
 * Draw a 1-decade (1..10) Mannheim logarithmic scale along [x0, x0 + len].
 * dir = 1 draws ticks downward from y; dir = -1 draws ticks upward from y.
 */
function drawLogScale(x0, y, len, dir, label) {
  ctx.save();
  ctx.strokeStyle = '#1c1915';
  ctx.fillStyle = '#1c1915';

  // Scale identifier on the left margin
  ctx.font = '700 14px "Inter Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = label === 'C' || label === 'D' ? '#9e261b' : '#4a4337';
  ctx.fillText(label, x0 - 20, y + dir * 18);

  // Baseline hairline
  ctx.strokeStyle = 'rgba(28, 25, 21, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x0 + len, y);
  ctx.stroke();

  // Helper to draw a tick at value v in [1, 10]
  const tick = (v, h, lw, color = '#1b1814') => {
    const tx = x0 + Math.log10(v) * len;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx, y + dir * h);
    ctx.stroke();
  };

  // Authentic Mannheim subdivision density:
  // 1..2: 0.02 sub-ticks, 0.1 mid ticks
  for (let i = 100; i <= 200; i += 2) {
    const v = i / 100;
    const isMajor = i % 100 === 0;
    const isTenth = i % 10 === 0;
    tick(v, isMajor ? 22 : isTenth ? 15 : 8, isMajor ? 1.8 : isTenth ? 1.2 : 0.8);
  }
  // 2..4: 0.05 sub-ticks, 0.1 mid ticks
  for (let i = 205; i <= 400; i += 5) {
    const v = i / 100;
    const isMajor = i % 100 === 0;
    const isHalf = i % 50 === 0;
    const isTenth = i % 10 === 0;
    tick(v, isMajor ? 22 : isHalf ? 15 : isTenth ? 11 : 7, isMajor ? 1.8 : isHalf ? 1.3 : 0.85);
  }
  // 4..10: 0.1 sub-ticks, 0.5 mid ticks
  for (let i = 41; i <= 100; i += 1) {
    const v = i / 10;
    const isMajor = i % 10 === 0;
    const isHalf = i % 5 === 0;
    tick(v, isMajor ? 22 : isHalf ? 14 : 8, isMajor ? 1.8 : isHalf ? 1.2 : 0.8);
  }

  // Primary numerals 1..10 and secondary 1.1..1.9
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let n = 1; n <= 10; n++) {
    const tx = x0 + Math.log10(n) * len;
    ctx.font = '700 15px "Inter Var", sans-serif';
    ctx.fillStyle = n === 1 || n === 10 ? '#9e261b' : '#181512';
    ctx.fillText(n === 10 ? '1' : String(n), tx, y + dir * 32);
  }
  // Fine secondary numerals 1..9 between 1 and 2
  ctx.font = '500 10px "Inter Var", sans-serif';
  ctx.fillStyle = '#4e463a';
  for (let t = 1; t <= 9; t++) {
    const tx = x0 + Math.log10(1 + t / 10) * len;
    ctx.fillText(String(t), tx, y + dir * 24);
  }

  ctx.restore();
}

/**
 * Draw a 2-decade (1..100) A or B scale for authentic Mannheim Duplex richness.
 */
function drawTwoDecadeScale(x0, y, len, dir, label) {
  ctx.save();
  ctx.font = '700 13px "Inter Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5a5143';
  ctx.fillText(label, x0 - 20, y + dir * 16);

  ctx.strokeStyle = 'rgba(28, 25, 21, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x0 + len, y);
  ctx.stroke();

  const halfLen = len / 2;
  for (let dec = 0; dec < 2; dec++) {
    const base = x0 + dec * halfLen;
    for (let i = 10; i <= 100; i += 2) {
      const v = i / 10;
      const tx = base + Math.log10(v) * halfLen;
      const major = i % 10 === 0;
      const half = i % 5 === 0;
      ctx.strokeStyle = '#2c261f';
      ctx.lineWidth = major ? 1.4 : 0.75;
      ctx.beginPath();
      ctx.moveTo(tx, y);
      ctx.lineTo(tx, y + dir * (major ? 16 : half ? 10 : 6));
      ctx.stroke();
    }
    ctx.font = '600 11px "Inter Var", sans-serif';
    ctx.fillStyle = '#3c352c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const n of [1, 2, 3, 4, 5, 6, 8, 10]) {
      if (dec === 1 && n === 1) continue;
      const tx = base + Math.log10(n) * halfLen;
      const txt = dec === 1 && n === 10 ? '100' : dec === 1 ? `${n}0` : String(n);
      ctx.fillText(txt, tx, y + dir * 25);
    }
  }
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  // Coupled Mannheim motion: C scale slides by half the hairline's log displacement,
  // so C index = sqrt(D_hairline) and hairline on C = sqrt(D_hairline), giving a × a = D.
  const uD = hairlineDx / scaleLen;
  const uC = uD * 0.5;
  const slideDx = uC * scaleLen;

  const factorA = Math.pow(10, uC);
  const productD = Math.pow(10, uD);

  const ruleLeft = scaleLeft - 56;
  const ruleW = scaleLen + 112;

  // Cast shadow of the giant slide rule onto the leather blotter
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.roundRect(ruleLeft + 10, ruleTop + 14, ruleW, RULE_H, 6);
  ctx.fill();

  // Mahogany outer body bevel
  const bodyGrad = ctx.createLinearGradient(0, ruleTop, 0, ruleTop + RULE_H);
  bodyGrad.addColorStop(0, '#5a3622');
  bodyGrad.addColorStop(0.5, '#3d2214');
  bodyGrad.addColorStop(1, '#2c170d');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(ruleLeft - 8, ruleTop - 6, ruleW + 16, RULE_H + 12, 6);
  ctx.fill();
  ctx.strokeStyle = '#7c5338';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Recessed dark mahogany channel revealed on the left when the C slide moves right
  ctx.fillStyle = '#24150d';
  ctx.fillRect(ruleLeft, ruleTop + SLIDE_Y_OFF, ruleW, SLIDE_H);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ruleLeft, ruleTop + SLIDE_Y_OFF, ruleW, SLIDE_H);

  // Upper fixed ivory celluloid stator (A scale)
  const ivoryTop = ctx.createLinearGradient(0, ruleTop, 0, ruleTop + SLIDE_Y_OFF);
  ivoryTop.addColorStop(0, '#f7f1e0');
  ivoryTop.addColorStop(1, '#e8dec4');
  ctx.fillStyle = ivoryTop;
  ctx.fillRect(ruleLeft, ruleTop, ruleW, SLIDE_Y_OFF);
  ctx.strokeStyle = '#6c5a41';
  ctx.lineWidth = 1;
  ctx.strokeRect(ruleLeft, ruleTop, ruleW, SLIDE_Y_OFF);

  // Lower fixed ivory celluloid stator (D scale)
  const lowerY = ruleTop + SLIDE_Y_OFF + SLIDE_H;
  const lowerH = RULE_H - SLIDE_Y_OFF - SLIDE_H;
  const ivoryBot = ctx.createLinearGradient(0, lowerY, 0, lowerY + lowerH);
  ivoryBot.addColorStop(0, '#eae0c6');
  ivoryBot.addColorStop(1, '#f4ecd8');
  ctx.fillStyle = ivoryBot;
  ctx.fillRect(ruleLeft, lowerY, ruleW, lowerH);
  ctx.strokeStyle = '#6c5a41';
  ctx.strokeRect(ruleLeft, lowerY, ruleW, lowerH);

  // Brass end-brackets clamping the stator
  for (const bx of [ruleLeft - 8, ruleLeft + ruleW - 14]) {
    const bGrad = ctx.createLinearGradient(bx, 0, bx + 22, 0);
    bGrad.addColorStop(0, '#a88136');
    bGrad.addColorStop(0.5, '#e2c27a');
    bGrad.addColorStop(1, '#8c6926');
    ctx.fillStyle = bGrad;
    ctx.fillRect(bx, ruleTop - 6, 22, SLIDE_Y_OFF + 6);
    ctx.fillRect(bx, lowerY, 22, lowerH + 6);
  }

  // Sliding central ivory celluloid tongue (B & C scales)
  const slideLeft = ruleLeft + slideDx;
  const slideY = ruleTop + SLIDE_Y_OFF + 1;
  const slideDrawH = SLIDE_H - 2;

  // Shadow under protruding right tongue
  if (slideDx > 4) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(ruleLeft + ruleW, slideY + 10, slideDx, slideDrawH);
  }

  const slideGrad = ctx.createLinearGradient(0, slideY, 0, slideY + slideDrawH);
  slideGrad.addColorStop(0, '#f5eedb');
  slideGrad.addColorStop(0.5, '#fbf7ea');
  slideGrad.addColorStop(1, '#e6dbc0');
  ctx.fillStyle = slideGrad;
  ctx.fillRect(slideLeft, slideY, ruleW, slideDrawH);
  ctx.strokeStyle = '#5d4d37';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(slideLeft, slideY, ruleW, slideDrawH);

  // Engraved maker's mark in the center of the sliding tongue
  ctx.fillStyle = 'rgba(72, 60, 44, 0.45)';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MANNHEIM  ·  DUPLEX  25 CM', slideLeft + ruleW * 0.5, slideY + slideDrawH * 0.5);

  // Draw all 4 logarithmic scales
  drawTwoDecadeScale(scaleLeft, ruleTop + SLIDE_Y_OFF - 2, scaleLen, -1, 'A');
  drawTwoDecadeScale(scaleLeft + slideDx, slideY + 2, scaleLen, 1, 'B');
  drawLogScale(scaleLeft + slideDx, slideY + slideDrawH - 2, scaleLen, -1, 'C');
  drawLogScale(scaleLeft, lowerY + 2, scaleLen, 1, 'D');

  // Subtle brass alignment indicator ticks at C index (1) and hairline on D
  if (slideDx > 4) {
    const idxX = scaleLeft + slideDx;
    ctx.fillStyle = '#b52a1c';
    ctx.beginPath();
    ctx.moveTo(idxX, lowerY);
    ctx.lineTo(idxX - 4.5, lowerY - 7);
    ctx.lineTo(idxX + 4.5, lowerY - 7);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Position interactive brass cursor so its crimson hairline sits at scaleLeft + hairlineDx
  const cursorLeft = Math.round(scaleLeft + hairlineDx - CURSOR_W / 2);
  const cursorTop = Math.round(ruleTop - (CURSOR_H - RULE_H) / 2);
  cursorEl.style.left = `${cursorLeft}px`;
  cursorEl.style.top = `${cursorTop}px`;
  cursorEl.setAttribute('aria-valuenow', productD.toFixed(2));

  // Update result box & stamped state
  const targetProd = TARGET_FACTOR * TARGET_FACTOR;
  const isParked = hairlineDx < 3;
  const isSeated = Math.abs(productD - targetProd) <= STAMP_TOLERANCE;

  const displayA = isSeated ? TARGET_FACTOR.toFixed(2) : factorA.toFixed(2);
  const displayD = isSeated ? targetProd.toFixed(2) : productD.toFixed(2);

  factorsEl.textContent = `${displayA} × ${displayA}`;
  productEl.textContent = displayD;
  cReadoutEl.textContent = `C index: ${displayA}`;
  dReadoutEl.textContent = `D hairline: ${displayD}`;
  cursorTagEl.textContent = `D ${displayD}`;

  stampEl.classList.toggle('stamped', isSeated);
  productEl.classList.toggle('stamped', isSeated);
  stampEl.textContent = isParked ? 'Parked at 1' : isSeated ? 'Stamped · 4.00' : 'Sliding';
}

layoutMetrics();
draw();
window.addEventListener('resize', () => {
  layoutMetrics();
  draw();
});
document.fonts.ready.then(draw);
