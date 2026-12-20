/**
 * Receipt flatbed digitize. The scanner section view and the ledger table are both pure
 * functions of the page clock: the lid swings shut, a warm lamp bar sweeps the dark bed,
 * and each paper row lands in the cold UI table as the bar passes, finishing on a stamped
 * total. Rows, count and status all derive from the same sweep progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LID_FROM = 0.55;    // second the lid starts closing
const LID_LEN = 0.7;      // seconds the lid takes to close
const SWEEP_FROM = 1.45;  // second the lamp bar starts its sweep
const SWEEP_LEN = 2.6;    // seconds the lamp bar takes to cross the bed
const RESET_AT = 5.5;     // second the lid reopens for the next sheet
const ROWS = [
  ['Drip filter ×2', '7.80'],
  ['Oat milk 1 l', '4.20'],
  ['Sourdough loaf', '12.60'],
  ['Butter, unsalted', '3.35'],
  ['Eggs, free range', '9.45'],
  ['Tomato passata', '6.10'],
  ['Bag + paper fee', '5.50'],
];
const TOTAL = '49.00';
// ---------------------------------------------------------------------------------------------

const DONE_AT = SWEEP_FROM + SWEEP_LEN;
const LOOP = 5.9;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (p) => {
  const t = clamp(p, 0, 1);
  return t * t * (3 - 2 * t);
};

const scene = document.querySelector('[data-scene]');
const ctx = scene.getContext('2d');
const lineEls = [...document.querySelectorAll('[data-lines] .line.item')];
const totalEl = document.querySelector('[data-total]');
const stampEl = document.querySelector('[data-stamp]');
const statusChip = document.querySelector('[data-status]');
const statusWord = document.querySelector('[data-status-word]');
const countEl = document.querySelector('[data-count]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function layout() {
  const box = scene.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(240, Math.round(box.height));
  scene.width = Math.round(W * DPR);
  scene.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(scene);
layout();

let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

function render(nowMs) {
  const c = t0 ? clamp((nowMs - t0) / 1000, 0, LOOP) : 0;
  const p = clamp((c - SWEEP_FROM) / SWEEP_LEN, 0, 1);
  const resetting = c >= RESET_AT;
  const printed = resetting ? 0 : ROWS.filter((_, i) => p >= (i + 0.5) / ROWS.length).length;
  const totalIn = c >= DONE_AT && !resetting;
  const stampIn = c >= DONE_AT + 0.15 && !resetting;
  const scanning = c >= SWEEP_FROM - 0.1 && c <= DONE_AT + 0.12 && !resetting;
  const mode = scanning ? 'scan' : totalIn ? 'done' : 'idle';
  const modeWord = scanning ? 'Scanning' : totalIn ? 'Complete' : 'Idle';

  lineEls.forEach((el, i) => el.classList.toggle('in', i < printed));
  totalEl.classList.toggle('in', totalIn);
  stampEl.classList.toggle('in', stampIn);
  if (statusWord.textContent !== modeWord) statusWord.textContent = modeWord;
  statusChip.dataset.mode = mode;
  const countWord = `${printed} / ${ROWS.length} lines`;
  if (countEl.textContent !== countWord) countEl.textContent = countWord;

  // geometry
  const u = clamp(Math.min(W / 1280, H / 720), 0.55, 1.35);
  const compact = W < 700 || H < 420;
  const deskY = compact ? H * 0.8 : H * 0.87;
  const bodyW = Math.min(compact ? W * 0.84 : W * 0.42, 580 * u);
  const bodyH = Math.min(compact ? H * 0.34 : H * 0.26, 190 * u);
  const bx = compact ? W * 0.5 : W * 0.7;
  const bodyX = bx - bodyW / 2;
  const bodyY = deskY - bodyH;
  const pad = 26 * u;
  const cavX = bodyX + pad;
  const cavY = bodyY + bodyH * 0.2;
  const cavW = bodyW - pad * 2;
  const cavH = bodyH * 0.5;
  const glassY = cavY + cavH - 3 * u;
  const glassL = cavX + 14 * u;
  const glassR = cavX + cavW - 14 * u;

  const openMax = Math.min(55, (Math.asin(clamp((cavY - 14) / Math.max(1, cavW), 0, 1)) * 180) / Math.PI);
  let openFrac;
  if (c < LID_FROM) openFrac = 1;
  else if (c < LID_FROM + LID_LEN) openFrac = 1 - smooth((c - LID_FROM) / LID_LEN);
  else if (c < RESET_AT) openFrac = 0;
  else openFrac = smooth((c - RESET_AT) / (LOOP - RESET_AT));
  const lidA = (openFrac * openMax * Math.PI) / 180;

  let barX;
  if (c < RESET_AT) barX = glassL + (glassR - glassL) * p;
  else barX = glassR + (glassL - glassR) * smooth((c - RESET_AT) / (LOOP - RESET_AT));

  // receipt sheet on the glass
  const pw = cavW * 0.64;
  const ph = Math.min(cavH * 0.8, 92 * u);
  const px = bx - pw / 2;
  const pTop = glassY - ph;
  const wob = (x) => 3.4 * Math.sin(x * 0.055 + 1.3) + 2.2 * Math.sin(x * 0.135 + 3.7);

  ctx.fillStyle = '#e9edf3';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(96, 116, 146, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 40; x < W; x += 56) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 40; y < H; y += 56) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // desk
  ctx.fillStyle = '#dde3eb';
  ctx.fillRect(0, deskY, W, H - deskY);
  ctx.fillStyle = '#b9c4d2';
  ctx.fillRect(0, deskY, W, 2);

  ctx.fillStyle = 'rgba(28, 39, 51, 0.16)';
  ctx.beginPath();
  ctx.ellipse(bx, deskY + 8 * u, bodyW * 0.55, 10 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // scanner body
  ctx.beginPath();
  ctx.roundRect(bodyX, bodyY, bodyW, bodyH, 10 * u);
  ctx.fillStyle = '#d6dde7';
  ctx.fill();
  ctx.strokeStyle = '#9fb0c2';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();

  // control strip
  const stripY = bodyY + bodyH - 30 * u;
  ctx.fillStyle = '#c6cfda';
  ctx.fillRect(bodyX + 2, stripY, bodyW - 4, 28 * u);
  ctx.fillStyle = 'rgba(28, 39, 51, 0.18)';
  ctx.fillRect(bodyX + 2, stripY, bodyW - 4, 1.5);
  let led;
  if (scanning) led = `rgba(217, 119, 6, ${(0.45 + 0.55 * Math.abs(Math.sin(c * 7))).toFixed(3)})`;
  else if (totalIn) led = '#2f9e63';
  else led = '#aeb9c6';
  ctx.fillStyle = led;
  ctx.beginPath();
  ctx.arc(bodyX + 24 * u, stripY + 14 * u, 4.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb0c2';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.roundRect(bodyX + bodyW * 0.44 + i * 18 * u, stripY + 9 * u, 10 * u, 10 * u, 2.5 * u);
    ctx.fill();
  }
  ctx.fillStyle = '#7d8ea0';
  ctx.font = `600 ${Math.round(10 * u)}px Inter, ui-sans-serif, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = `${1.5 * u}px`;
  ctx.fillText('SCANOX F-24 · FLATBED', bodyX + bodyW - 20 * u, stripY + 14 * u);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';

  // bed cavity (section cut through the machine)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cavX, cavY, cavW, cavH, 6 * u);
  ctx.clip();
  ctx.fillStyle = '#20262d';
  ctx.fillRect(cavX, cavY, cavW, cavH);
  const ig = ctx.createLinearGradient(0, cavY, 0, glassY);
  ig.addColorStop(0, 'rgba(0, 0, 0, 0.35)');
  ig.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = ig;
  ctx.fillRect(cavX, cavY, cavW, cavH);
  ctx.fillStyle = 'rgba(178, 210, 235, 0.55)';
  ctx.fillRect(cavX, glassY, cavW, 3 * u);

  // lamp glow spreading over the dark bed
  if (scanning) {
    ctx.globalCompositeOperation = 'lighter';
    const gg = ctx.createRadialGradient(barX, glassY, 4, barX, glassY, 150 * u);
    gg.addColorStop(0, 'rgba(255, 200, 125, 0.95)');
    gg.addColorStop(0.35, 'rgba(255, 170, 75, 0.5)');
    gg.addColorStop(1, 'rgba(255, 165, 70, 0)');
    ctx.fillStyle = gg;
    ctx.fillRect(cavX, cavY, cavW, cavH);
    const lg = ctx.createLinearGradient(barX - 170 * u, 0, barX + 170 * u, 0);
    lg.addColorStop(0, 'rgba(255, 175, 80, 0)');
    lg.addColorStop(0.5, 'rgba(255, 185, 95, 0.6)');
    lg.addColorStop(1, 'rgba(255, 175, 80, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(cavX, glassY - 14 * u, cavW, 14 * u);
    ctx.globalCompositeOperation = 'source-over';
  }

  // crumpled receipt sheet
  ctx.beginPath();
  ctx.moveTo(px, glassY - 1);
  ctx.lineTo(px, pTop + wob(0));
  for (let x = 0; x <= pw; x += 11) ctx.lineTo(px + x, pTop + wob(x));
  ctx.lineTo(px + pw, glassY - 1);
  ctx.closePath();
  ctx.fillStyle = '#f6efe2';
  ctx.fill();
  ctx.strokeStyle = '#cbbfa4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px, glassY - 1);
  ctx.lineTo(px, pTop + wob(0));
  for (let x = 0; x <= pw; x += 11) ctx.lineTo(px + x, pTop + wob(x));
  ctx.lineTo(px + pw, glassY - 1);
  ctx.closePath();
  ctx.clip();
  ctx.save();
  ctx.translate(px + pw * 0.3, glassY);
  ctx.rotate(-0.06);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(-14, -ph, 16, ph);
  ctx.restore();
  ctx.save();
  ctx.translate(px + pw * 0.72, glassY);
  ctx.rotate(0.05);
  ctx.fillStyle = 'rgba(180, 165, 135, 0.28)';
  ctx.fillRect(-10, -ph, 13, ph);
  ctx.restore();
  ctx.strokeStyle = 'rgba(150, 140, 120, 0.9)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < ROWS.length; i++) {
    const ry = Math.max(pTop + 12, pTop + (ph * (i + 0.9)) / 7.9);
    ctx.beginPath();
    for (let x = 0; x <= pw * 0.56; x += 6) {
      const yy = ry + Math.sin(x * 0.35 + i) * 0.7;
      if (x === 0) ctx.moveTo(px + 12 + x, yy);
      else ctx.lineTo(px + 12 + x, yy);
    }
    const digits = ROWS[i][1].length;
    ctx.moveTo(px + pw - 14 - (10 + digits * 5), ry);
    ctx.lineTo(px + pw - 14, ry);
    ctx.stroke();
  }
  if (scanning) {
    const near = clamp(1 - Math.abs(barX - (px + pw / 2)) / (pw / 2 + 90 * u), 0, 1);
    if (near > 0.01) {
      ctx.fillStyle = `rgba(255, 170, 80, ${(0.5 * near).toFixed(3)})`;
      ctx.fillRect(px, pTop, pw, ph);
    }
  }
  ctx.restore();

  // lamp carriage on the glass
  if (scanning) {
    ctx.fillStyle = '#ffb85e';
    ctx.fillRect(barX - 5 * u, glassY - 20 * u, 10 * u, 20 * u);
    ctx.fillStyle = '#fff3d9';
    ctx.fillRect(barX - 2.2 * u, glassY - 20 * u, 4.4 * u, 20 * u);
  }
  ctx.fillStyle = '#55606e';
  ctx.fillRect(barX - 8 * u, glassY, 16 * u, 6 * u);

  ctx.restore();

  // hinged lid
  ctx.save();
  ctx.translate(cavX, cavY);
  ctx.rotate(-lidA);
  ctx.beginPath();
  ctx.roundRect(0, -17 * u, cavW, 17 * u, 5 * u);
  ctx.fillStyle = '#e6ecf3';
  ctx.fill();
  ctx.strokeStyle = '#8fa2b6';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.fillStyle = 'rgba(143, 162, 182, 0.4)';
  ctx.fillRect(4 * u, -5 * u, cavW - 8 * u, 2.5 * u);
  ctx.fillStyle = '#c3ccd8';
  ctx.beginPath();
  ctx.roundRect(cavW - 34 * u, -14 * u, 18 * u, 9 * u, 3 * u);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#7d8ea0';
  ctx.beginPath();
  ctx.arc(cavX, cavY, 3 * u, 0, Math.PI * 2);
  ctx.fill();
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
