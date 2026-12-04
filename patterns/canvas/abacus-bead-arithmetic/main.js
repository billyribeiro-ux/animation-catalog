/**
 * Soroban abacus driven by typed numbers. Every keystroke re-parses the field: committed
 * entries and the in-flight entry sum into a running total, and each rod's heaven and earth
 * beads spring toward the positions that spell that digit, so digits accumulate with a
 * visible clack. The canvas draws frame, beam, rods and beads; the DOM keeps the ledger.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RODS = 7; // rods on the soroban; the display clamps at 10^RODS - 1
const STIFFNESS = 190; // spring stiffness of the beads; higher snaps harder
const DAMPING = 12.5; // per-second velocity retention; lower settles faster
const COMMIT = /[\s+]/; // characters that commit the typed entry into the ledger
const PANEL_INK = 'rgba(76, 53, 32, 0.55)';
const WOOD = '#543a26';
const WOOD_DARK = '#3e2b1a';
const BEAM = '#4c3520';
const WELL = '#f6efdf';
const ROD = '#b3986a';
const BEAD = '#33261a';
const BEAD_LIGHT = '#5a4632';
const BRASS = '#c9963e';
const FLASH = '#c9722e';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const input = document.querySelector('.ledger-input');
const totalEl = document.querySelector('[data-total]');
const ledgerEl = document.querySelector('[data-ledger]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const panel = { x: 0, y: 0, w: 0, h: 0 };
let width = 1;
let height = 1;
let unit = 1;
let rodW = 1;
let beamTop = 0;
let beamH = 0;
let well = { x: 0, y: 0, w: 0, h: 0 };
let heavenH = 1;
let earthH = 1;

const rods = [];
for (let i = 0; i < RODS; i++) {
  rods.push({
    digit: 0,
    flash: 0,
    heaven: { p: 0, v: 0 },
    earth: [
      { p: 0, v: 0 },
      { p: 0, v: 0 },
      { p: 0, v: 0 },
      { p: 0, v: 0 },
    ],
  });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.68, Math.min(1.2, Math.min(width / 1280, height / 720)));
  const side = width >= 900;
  panel.w = side ? Math.min(width * 0.42, 640 * unit) : width - 12 * unit * 6.5;
  panel.h = Math.min(height * 0.66, 430 * unit);
  panel.x = side ? width - panel.w - width * 0.06 : width * 0.06;
  panel.y = (height - panel.h) / 2 + (side ? 0 : height * 0.18);
  well.x = panel.x + 20 * unit;
  well.y = panel.y + 56 * unit;
  well.w = panel.w - 40 * unit;
  well.h = panel.h - 76 * unit;
  rodW = well.w / RODS;
  beamH = 22 * unit;
  beamTop = well.y + well.h * 0.32;
  heavenH = (beamTop - well.y) * 0.56;
  earthH = (well.y + well.h - beamTop - beamH) * 0.2;
}

// Parse the field: complete tokens are committed, the trailing token is the live entry.
function parse(value) {
  const tokens = value.split(/[\s+,]+/).filter(Boolean);
  let committed = 0;
  let entry = 0;
  const endsSplit = COMMIT.test(value.slice(-1));
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!/^\d+(\.\d+)?$/.test(tok)) continue;
    const num = parseFloat(tok);
    const isLast = i === tokens.length - 1;
    if (isLast && !endsSplit) entry = num;
    else committed += num;
  }
  return { committed, entry };
}

function renderLedger(value) {
  const tokens = value.split(/[\s+,]+/).filter(Boolean).filter((t) => /^\d+(\.\d+)?$/.test(t));
  const endsSplit = COMMIT.test(value.slice(-1));
  const committed = endsSplit ? tokens : tokens.slice(0, -1);
  ledgerEl.textContent = '';
  if (committed.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'no entries committed yet';
    ledgerEl.appendChild(li);
    return;
  }
  const recent = committed.slice(-5).reverse();
  for (let i = 0; i < recent.length; i++) {
    const li = document.createElement('li');
    li.textContent = `+ ${Number(recent[i]).toLocaleString('en-US')}`;
    ledgerEl.appendChild(li);
  }
}

function onInput() {
  const value = input.value;
  const { committed, entry } = parse(value);
  const total = Math.min(committed + entry, Math.pow(10, RODS) - 1);
  totalEl.textContent = Math.round(total).toLocaleString('en-US');
  renderLedger(value);
  const shown = Math.round(total);
  for (let i = 0; i < RODS; i++) {
    const place = Math.pow(10, RODS - 1 - i);
    const digit = Math.floor(shown / place) % 10;
    if (rods[i].digit !== digit) rods[i].flash = 1;
    rods[i].digit = digit;
  }
}
input.addEventListener('input', onInput);
input.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  const { committed, entry } = parse(input.value);
  input.value = `${Math.round(committed + entry)} `;
  onInput();
});

function spring(bead, target, dt) {
  bead.v += (target - bead.p) * STIFFNESS * dt;
  bead.v *= Math.exp(-DAMPING * dt);
  bead.p += bead.v * dt;
  if (bead.p < -0.12) {
    bead.p = -0.12;
    bead.v = 0;
  }
  if (bead.p > 1.12) {
    bead.p = 1.12;
    bead.v = 0;
  }
}

function beadPath(cx, cy, bw, bh) {
  const r = Math.min(bh, bw) * 0.42;
  ctx.beginPath();
  ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, r);
}

function drawBead(cx, cy, bw, bh, flash) {
  beadPath(cx, cy, bw, bh);
  ctx.fillStyle = BEAD;
  ctx.fill();
  beadPath(cx, cy + bh * 0.09, bw * 0.92, bh * 0.42);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fill();
  beadPath(cx - bw * 0.12, cy - bh * 0.18, bw * 0.3, bh * 0.16);
  ctx.fillStyle = BEAD_LIGHT;
  ctx.fill();
  if (flash > 0.01) {
    beadPath(cx, cy, bw + 3 * unit, bh + 3 * unit);
    ctx.strokeStyle = FLASH;
    ctx.globalAlpha = flash * 0.85;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function draw(nowMs) {
  const dt = frameDt;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#f4eee1';
  ctx.fillRect(0, 0, width, height);

  // Panel: wood frame, cream well, walnut beam.
  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 14 * unit);
  ctx.fillStyle = WOOD;
  ctx.fill();
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = WELL;
  ctx.fillRect(well.x, well.y, well.w, well.h);
  ctx.fillStyle = BEAM;
  ctx.fillRect(well.x, beamTop, well.w, beamH);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(well.x, beamTop + beamH - 3 * unit, well.w, 3 * unit);
  ctx.fillStyle = PANEL_INK;
  ctx.font = `600 ${Math.round(10.5 * unit)}px "Inter Var"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`SOROBAN · ${RODS} RODS · BASE 10`, panel.x + 20 * unit, panel.y + 34 * unit);
  ctx.textAlign = 'right';
  ctx.fillStyle = BRASS;
  ctx.fillText('\u03a3 live', panel.x + panel.w - 20 * unit, panel.y + 34 * unit);

  // Rods.
  ctx.strokeStyle = ROD;
  ctx.lineWidth = 2 * unit;
  for (let i = 0; i < RODS; i++) {
    const cx = well.x + (i + 0.5) * rodW;
    ctx.beginPath();
    ctx.moveTo(cx, well.y + 4 * unit);
    ctx.lineTo(cx, well.y + well.h - 4 * unit);
    ctx.stroke();
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(cx, well.y + 4 * unit, 2.6 * unit, 0, Math.PI * 2);
    ctx.arc(cx, well.y + well.h - 4 * unit, 2.6 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beads.
  const bw = rodW * 0.72;
  for (let i = 0; i < RODS; i++) {
    const rod = rods[i];
    rod.flash = Math.max(0, rod.flash - dt * 2.6);
    const cx = well.x + (i + 0.5) * rodW;
    const heavenTarget = rod.digit >= 5 ? 1 : 0;
    spring(rod.heaven, heavenTarget, dt);
    const restH = well.y + heavenH * 0.62;
    const onH = beamTop - heavenH * 0.62;
    const hcy = restH + (onH - restH) * rod.heaven.p;
    drawBead(cx, hcy, bw, heavenH, rod.flash);

    const active = rod.digit % 5;
    const zoneBottom = well.y + well.h - 8 * unit;
    for (let j = 0; j < 4; j++) {
      const bead = rod.earth[j];
      spring(bead, j < active ? 1 : 0, dt);
      const onY = beamTop + beamH + earthH * (j + 0.5);
      const restY = zoneBottom - (4 - j) * earthH + earthH * 0.5;
      const cy = restY + (onY - restY) * bead.p;
      drawBead(cx, cy, bw, earthH, rod.flash);
    }

    // Digit under each rod.
    ctx.fillStyle = rod.flash > 0.05 ? FLASH : PANEL_INK;
    ctx.font = `500 ${Math.round(12 * unit)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(String(rod.digit), cx, panel.y + panel.h - 12 * unit);
  }
  ctx.textAlign = 'left';
}

let frameDt = 1 / 60;
let lastNow = 0;
function frame(nowMs) {
  frameDt = Math.min(0.05, Math.max(0.001, (nowMs - lastNow) / 1000));
  lastNow = nowMs;
  draw(nowMs);
  requestAnimationFrame(frame);
}

layout();
draw(0);
const ready = ['400 16px "Inter Var"', '600 10px "Inter Var"', '400 26px "Lora Var"'].map((f) =>
  document.fonts.load(f)
);
Promise.all(ready).then(() => {
  layout();
  draw(0);
});
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
