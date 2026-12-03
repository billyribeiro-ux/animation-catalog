/**
 * Letterpress print pass. An ink drum roller makes three passes down a fresh sheet, leaving
 * the inked impression behind its contact line; between passes it lifts to the ink slab to
 * re-ink, and when the sheet is complete it rolls away to the right while the finished page
 * slides off and a new sheet feeds up from below. The whole choreography is a pure function
 * of the loop clock, and the printed page itself is typeset once (per resize) into an
 * offscreen master that is revealed through a clipping rect.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FEED = 0.8;   // seconds for a fresh sheet to feed up into place
const PASS = 1.6;   // seconds for the roller to travel a full band (passes 1 and 2)
const PASS3 = 1.2;  // seconds for the short folio band
const HOP = 0.5;    // seconds to lift back to the ink slab between passes
const PARK = 0.7;   // seconds to roll away to the right
const HOLD = 2.6;   // seconds the finished sheet is shown
const CLEAR = 1.1;  // seconds for the printed sheet to slide off to the right
const BANDS = [0, 0.27, 0.8, 1]; // reveal fractions of the sheet where each pass starts/ends
const SHEET = { x0: 0.405, x1: 0.945, y0: 0.12, y1: 0.9 }; // sheet rect, viewport fractions
const INK = '#241e15';
const PAPER = '#f2ead8';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Scripted loop: compile the named phases into absolute time segments.
const SEG = [];
{
  let t0 = 0;
  for (const [k, d] of [['feed', FEED], ['p1', PASS], ['h1', HOP], ['p2', PASS], ['h2', HOP], ['p3', PASS3], ['park', PARK], ['hold', HOLD], ['clear', CLEAR]]) {
    SEG.push({ k, t0, t1: t0 + d });
    t0 += d;
  }
}
const LOOP = SEG[SEG.length - 1].t1;

const ss = (x) => x * x * (3 - 2 * x);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInCubic = (x) => x * x * x;
const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let W = 1;
let H = 1;
let U = 1;
let sheet = { x: 0, y: 0, w: 1, h: 1 };
let cx = 0;
let R = 10;
let drumLen = 10;
let slab = { x: 0, y: 0, w: 1, h: 1 };
let parkCx = 0;
let parkY = 0;
let bedC = null;
let vigC = null;
let masterC = null;
let drumC = null;
let speckPat = null;
let edgeJit = [];

function phase(t) {
  for (let i = SEG.length - 1; i >= 0; i--) {
    if (t >= SEG[i].t0) return { k: SEG[i].k, local: (t - SEG[i].t0) / (SEG[i].t1 - SEG[i].t0) };
  }
  return { k: 'feed', local: 0 };
}

function revealOf(k, local) {
  if (k === 'feed') return 0;
  if (k === 'p1') return BANDS[0] + (BANDS[1] - BANDS[0]) * ss(local);
  if (k === 'h1') return BANDS[1];
  if (k === 'p2') return BANDS[1] + (BANDS[2] - BANDS[1]) * ss(local);
  if (k === 'h2') return BANDS[2];
  if (k === 'p3') return BANDS[2] + (BANDS[3] - BANDS[2]) * ss(local);
  return 1;
}

function wrapLines(c, text, font, maxW) {
  c.font = font;
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = t;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Typeset the whole page once into the offscreen master.
function renderMaster() {
  const m = masterC.getContext('2d');
  const w = sheet.w;
  const h = sheet.h;
  m.setTransform(DPR, 0, 0, DPR, 0, 0);
  m.clearRect(0, 0, w, h);
  m.fillStyle = INK;
  m.textAlign = 'center';
  m.textBaseline = 'alphabetic';
  const M = w * 0.052;
  const iw = w - 2 * M;

  m.fillRect(M, M * 0.5, iw, 2.6);
  m.fillRect(M, M * 0.5 + 6, iw, 1);
  m.font = `700 ${Math.round(w * 0.056)}px "Lora Var"`;
  m.fillText('THE GUTENBERG LEDGER', w / 2, M * 0.5 + w * 0.078);

  const dy = M * 0.5 + w * 0.098;
  m.font = `500 ${Math.max(9, Math.round(w * 0.0165))}px "Inter Var"`;
  m.letterSpacing = `${(w * 0.006).toFixed(1)}px`;
  m.fillText('MAINZ · MCDLV · PRICE ONE GULDEN', w / 2, dy);
  m.letterSpacing = '0px';
  m.fillRect(M, dy + 8, iw, 1);

  m.font = `italic 600 ${Math.round(w * 0.040)}px "Lora Var"`;
  m.fillText('Movable Type Stirs the Whole World', w / 2, dy + w * 0.078);
  m.fillRect(M, dy + w * 0.096, iw, 2.2);
  m.fillRect(M, dy + w * 0.096 + 5, iw, 1);

  const colTop = dy + w * 0.118;
  const colBot = h * 0.865;
  const colW = (iw - w * 0.05) / 2;
  const col1X = M;
  const col2X = M + colW + w * 0.05;
  const bodyFont = `400 ${Math.max(10, Math.round(w * 0.0185))}px "Lora Var"`;
  const lh = w * 0.0305;
  m.textAlign = 'left';

  // Column 1 with a drop cap.
  const dropH = w * 0.088;
  m.font = `700 ${Math.round(w * 0.088)}px "Lora Var"`;
  m.textBaseline = 'alphabetic';
  m.fillText('F', col1X, colTop + dropH * 0.78);
  const indent = w * 0.062;
  let y = colTop + w * 0.026;
  const p1 = 'or the first time a page need not be copied by hand. The compositor sets every letter backwards into the forme, locks the chase, and the press repeats the page as long as the ink holds.';
  const p2 = 'Scholars speak of a flood to come. One workshop in Mainz can send three hundred clean leaves into the world in a day, each as sharp as the first.';
  let firstTwo = 2;
  for (const para of [p1, p2]) {
    const lines = wrapLines(m, para, bodyFont, colW);
    for (const line of lines) {
      m.font = bodyFont;
      if (firstTwo > 0 && y < colTop + dropH) {
        m.fillText(line, col1X + indent, y);
        firstTwo--;
      } else {
        m.fillText(line, col1X, y);
      }
      y += lh;
    }
    y += lh * 0.5;
  }

  // Column 2.
  y = colTop + w * 0.026;
  const q1 = 'The masters keep their art close — the alloy of the punch, the dampness of the leaf, the wool of the roller — yet the secret already travels along the river roads.';
  const q2 = 'Buyers ask first for grammars and psalters, then for letters, bills and news. The sheet in your hand is the newest thing of all: print, fresh at dawn.';
  for (const para of [q1, q2]) {
    const lines = wrapLines(m, para, bodyFont, colW);
    for (const line of lines) {
      m.fillText(line, col2X, y);
      y += lh;
    }
    y += lh * 0.5;
  }

  m.globalAlpha = 0.75;
  m.fillRect(col1X + colW + w * 0.021, colTop, 1, colBot - colTop);
  m.globalAlpha = 1;

  // Folio zone: ornament, line, rules.
  const fy = h * 0.908;
  m.textAlign = 'center';
  const diamond = (dx, s) => {
    m.beginPath();
    m.moveTo(dx, fy - s);
    m.lineTo(dx + s * 0.8, fy);
    m.lineTo(dx, fy + s);
    m.lineTo(dx - s * 0.8, fy);
    m.closePath();
    m.fill();
  };
  diamond(w / 2 - w * 0.028, 5);
  diamond(w / 2, 7.5);
  diamond(w / 2 + w * 0.028, 5);
  m.font = `500 ${Math.max(9, Math.round(w * 0.0155))}px "Inter Var"`;
  m.letterSpacing = `${(w * 0.005).toFixed(1)}px`;
  m.fillText('PRINTED BY JOHANNES · PAGE I · MCDLV', w / 2, fy + w * 0.042);
  m.letterSpacing = '0px';
  m.fillRect(M, h - M * 0.62, iw, 1);
  m.fillRect(M, h - M * 0.62 + 5, iw, 2.2);
}

function renderDrum() {
  const d = drumC.getContext('2d');
  d.setTransform(DPR, 0, 0, DPR, 0, 0);
  d.clearRect(0, 0, drumLen, R * 2);
  const g = d.createLinearGradient(0, 0, 0, R * 2);
  g.addColorStop(0, '#181310');
  g.addColorStop(0.3, '#6e685e');
  g.addColorStop(0.42, '#8a8378');
  g.addColorStop(0.58, '#413b32');
  g.addColorStop(1, '#1d1914');
  d.fillStyle = g;
  d.beginPath();
  d.roundRect(0, 0, drumLen, R * 2, R * 0.45);
  d.fill();
  d.fillStyle = 'rgba(255, 246, 230, 0.14)';
  d.fillRect(drumLen * 0.03, R * 0.52, drumLen * 0.94, 1.6);
  d.fillStyle = 'rgba(0, 0, 0, 0.16)';
  d.fillRect(drumLen * 0.335, R * 0.2, 1.6, R * 1.6);
  d.fillRect(drumLen * 0.665, R * 0.2, 1.6, R * 1.6);
}

function renderBed() {
  bedC = document.createElement('canvas');
  bedC.width = Math.round(W * DPR);
  bedC.height = Math.round(H * DPR);
  const b = bedC.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  b.fillStyle = '#251a10';
  b.fillRect(0, 0, W, H);
  const planks = 7;
  const pw = W / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 30 + Math.floor(rnd() * 10);
    b.fillStyle = `hsl(28 42% ${shade * 0.32}% )`;
    b.fillRect(i * pw, 0, pw, H);
    b.strokeStyle = 'rgba(12, 7, 3, 0.5)';
    b.lineWidth = 2;
    b.beginPath();
    b.moveTo(i * pw + 0.5, 0);
    b.lineTo(i * pw + 0.5, H);
    b.stroke();
    for (let g = 0; g < 26; g++) {
      const gx = i * pw + 4 + rnd() * (pw - 8);
      b.strokeStyle = `rgba(10, 6, 2, ${0.03 + rnd() * 0.06})`;
      b.lineWidth = 0.8 + rnd() * 1.6;
      b.beginPath();
      b.moveTo(gx, -10);
      let yy = -10;
      let xx = gx;
      while (yy < H + 10) {
        yy += 60 + rnd() * 60;
        xx += (rnd() - 0.5) * 14;
        b.lineTo(xx, yy);
      }
      b.stroke();
    }
  }
}

function renderVignette() {
  vigC = document.createElement('canvas');
  vigC.width = Math.round(W * DPR);
  vigC.height = Math.round(H * DPR);
  const v = vigC.getContext('2d');
  v.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = v.createRadialGradient(W * 0.55, H * 0.42, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  g.addColorStop(0, 'rgba(12, 6, 2, 0)');
  g.addColorStop(1, 'rgba(10, 5, 2, 0.62)');
  v.fillStyle = g;
  v.fillRect(0, 0, W, H);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  sheet = {
    x: W * SHEET.x0,
    y: H * SHEET.y0,
    w: (SHEET.x1 - SHEET.x0) * W,
    h: (SHEET.y1 - SHEET.y0) * H,
  };
  cx = sheet.x + sheet.w / 2;
  R = sheet.w * 0.072;
  drumLen = sheet.w * 1.04;
  slab = { x: cx - sheet.w * 0.29, y: sheet.y - H * 0.052, w: sheet.w * 0.58, h: 15 * U };
  parkCx = W * 1.16;
  parkY = H * 0.86;

  masterC = document.createElement('canvas');
  masterC.width = Math.round(sheet.w * DPR);
  masterC.height = Math.round(sheet.h * DPR);
  renderMaster();

  drumC = document.createElement('canvas');
  drumC.width = Math.round(drumLen * DPR);
  drumC.height = Math.round(R * 2 * DPR);
  renderDrum();

  renderBed();
  renderVignette();

  const sp = document.createElement('canvas');
  sp.width = 96;
  sp.height = 96;
  const sc = sp.getContext('2d');
  for (let i = 0; i < 260; i++) {
    sc.fillStyle = `rgba(30, 24, 14, ${0.04 + rnd() * 0.14})`;
    sc.beginPath();
    sc.arc(rnd() * 96, rnd() * 96, 0.4 + rnd() * 1.1, 0, Math.PI * 2);
    sc.fill();
  }
  speckPat = ctx.createPattern(sp, 'repeat');

  edgeJit = [];
  for (let i = 0; i < 90; i++) edgeJit.push((rnd() - 0.5) * 5);
}

function drawRoller(x, y, rot, contact) {
  ctx.drawImage(drumC, x - drumLen / 2, y - R, drumLen, R * 2);

  // Rotation stripes travelling along the drum.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - drumLen / 2, y - R, drumLen, R * 2, R * 0.45);
  ctx.clip();
  const spc = R * 1.5;
  const off = ((rot * R * 0.9) % spc + spc) % spc;
  ctx.strokeStyle = 'rgba(255, 246, 230, 0.07)';
  ctx.lineWidth = R * 0.16;
  for (let k = 0; k < 5; k++) {
    const sx = x - drumLen / 2 - spc + off + k * spc;
    ctx.beginPath();
    ctx.moveTo(sx, y - R);
    ctx.lineTo(sx + R * 0.9, y + R);
    ctx.stroke();
  }
  ctx.restore();

  // End caps and an orbiting crank knob so the spin reads at a glance.
  for (const side of [-1, 1]) {
    const capX = x + side * (drumLen / 2 - R * 0.32);
    ctx.fillStyle = '#151009';
    ctx.beginPath();
    ctx.ellipse(capX, y, R * 0.16, R * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 164, 104, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  const ang = rot * Math.PI * 2;
  const capX = x + drumLen / 2 - R * 0.32;
  const kx = capX + Math.cos(ang) * R * 0.52;
  const ky = y + Math.sin(ang) * R * 0.52;
  ctx.strokeStyle = '#2c2318';
  ctx.lineWidth = 3.4 * U;
  ctx.beginPath();
  ctx.moveTo(capX, y);
  ctx.lineTo(kx, ky);
  ctx.stroke();
  ctx.fillStyle = '#d8c9a0';
  ctx.beginPath();
  ctx.arc(kx, ky, 5.5 * U, 0, Math.PI * 2);
  ctx.fill();

  if (contact) {
    ctx.fillStyle = 'rgba(20, 14, 8, 0.85)';
    ctx.fillRect(x - drumLen / 2 + 8, y + R - 2.4, drumLen - 16, 2.8);
  }
}

function render(now) {
  const t = now / 1000;
  const loopT = t % LOOP;
  const ph = phase(loopT);
  const rf = revealOf(ph.k, ph.local);
  const printing = ph.k === 'p1' || ph.k === 'p2' || ph.k === 'p3';

  const sheetY = sheet.y + (ph.k === 'feed' ? (1 - easeOutCubic(ph.local)) * H * 0.5 : 0);
  const sheetX = sheet.x + (ph.k === 'clear' ? easeInCubic(ph.local) * (sheet.w + W * 0.12) : 0);
  const revealY = sheetY + rf * sheet.h;

  // Roller placement and cumulative rotation.
  let rx = cx;
  let ry = 0;
  const restY = sheet.y + sheet.h - R * 0.55;
  const hopT = 2 * Math.abs(slab.y - (sheet.y + BANDS[1] * sheet.h));
  const hop2T = 2 * Math.abs(slab.y - (sheet.y + BANDS[2] * sheet.h));
  const parkT = Math.abs(parkCx - cx) + Math.abs(parkY - restY);
  let rot = 0;
  switch (ph.k) {
    case 'feed': ry = slab.y - R * 0.9; rot = 1.5 * ph.local; break;
    case 'h1': case 'h2': ry = slab.y - R * 0.9; break;
    case 'park':
      rx = lerp(cx, parkCx, easeInOut(ph.local));
      ry = lerp(restY, parkY, ss(ph.local));
      break;
    case 'hold': case 'clear': rx = parkCx; ry = parkY; break;
    default: ry = revealY - R * 0.55;
  }
  if (ph.k === 'p1') rot = (rf * sheet.h) / R;
  else if (ph.k === 'h1') rot = (BANDS[1] * sheet.h + hopT * ph.local) / R;
  else if (ph.k === 'p2') rot = (BANDS[1] * sheet.h + hopT + (rf - BANDS[1]) * sheet.h) / R;
  else if (ph.k === 'h2') rot = (BANDS[2] * sheet.h + hopT + hop2T * ph.local) / R;
  else if (ph.k === 'p3') rot = (BANDS[2] * sheet.h + hopT + hop2T + (rf - BANDS[2]) * sheet.h) / R;
  else if (ph.k === 'park') rot = (sheet.h + hopT + hop2T + parkT * ph.local) / R;
  else if (ph.k === 'hold' || ph.k === 'clear') rot = (sheet.h + hopT + hop2T + parkT) / R + ph.local * 1.4;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bedC, 0, 0, W, H);

  // Ink slab and the oil lamp that keeps flickering through the hold.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(slab.x + 4, slab.y + slab.h, slab.w, 5);
  ctx.fillStyle = '#17110b';
  ctx.beginPath();
  ctx.roundRect(slab.x, slab.y, slab.w, slab.h, 4 * U);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 210, 0.08)';
  ctx.fillRect(slab.x + 6, slab.y + 1.5, slab.w - 12, 1.4);
  const lampX = slab.x - 34 * U;
  const lampY = slab.y + slab.h - 2;
  const glow = glowSprite();
  ctx.globalAlpha = 0.28 + 0.08 * Math.sin(t * 9);
  ctx.drawImage(glow, lampX - 44 * U, lampY - 78 * U, 88 * U, 88 * U);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#6b5636';
  ctx.fillRect(lampX - 2, lampY - 16 * U, 4, 16 * U);
  const flick = 1 + 0.15 * Math.sin(t * 11) + 0.09 * Math.sin(t * 23 + 2);
  const fh = 20 * U * flick;
  ctx.fillStyle = 'rgba(255, 168, 62, 0.88)';
  ctx.beginPath();
  ctx.moveTo(lampX, lampY - 14 * U);
  ctx.bezierCurveTo(lampX - 6 * U, lampY - 14 * U - fh * 0.45, lampX - 3.4 * U, lampY - 14 * U - fh * 0.85, lampX + 0.6 * Math.sin(t * 13), lampY - 14 * U - fh);
  ctx.bezierCurveTo(lampX + 3.4 * U, lampY - 14 * U - fh * 0.85, lampX + 6 * U, lampY - 14 * U - fh * 0.45, lampX, lampY - 14 * U);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 236, 170, 0.95)';
  ctx.beginPath();
  ctx.ellipse(lampX, lampY - 14 * U - fh * 0.28, 2 * U, fh * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // The sheet: drop shadow, paper, then the printed impression clipped to the reveal.
  ctx.save();
  ctx.shadowColor = 'rgba(8, 4, 2, 0.55)';
  ctx.shadowBlur = 34 * U;
  ctx.shadowOffsetY = 16 * U;
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.roundRect(sheetX, sheetY, sheet.w, sheet.h, 4 * U);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(sheetX + 3, sheetY + 2, sheet.w - 6, 1.2);

  const revH = Math.max(0.5, rf * sheet.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(sheetX, sheetY, sheet.w, revH);
  ctx.clip();
  ctx.drawImage(masterC, sheetX, sheetY, sheet.w, sheet.h);
  ctx.fillStyle = speckPat;
  ctx.fillRect(sheetX, sheetY, sheet.w, revH);
  ctx.restore();

  // Wet ink edge at the reveal line while a pass is running.
  if (printing && rf > 0.005) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = INK;
    ctx.fillRect(sheetX + 2, revealY - 1, sheet.w - 4, 1.6 * U);
    ctx.globalAlpha = 0.4;
    const step = sheet.w / 89;
    for (let i = 0; i < 90; i++) {
      ctx.fillRect(sheetX + i * step, revealY + edgeJit[i] * U, 3.2 * U, 2.2 * U);
    }
    ctx.globalAlpha = 1;
  }

  drawRoller(rx, ry, rot, printing && rf < 1);

  ctx.drawImage(vigC, 0, 0, W, H);
}

let glowC = null;
function glowSprite() {
  if (glowC) return glowC;
  glowC = document.createElement('canvas');
  glowC.width = 128;
  glowC.height = 128;
  const g = glowC.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 190, 90, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 160, 60, 0.35)');
  grad.addColorStop(1, 'rgba(255, 150, 50, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return glowC;
}

async function init() {
  await Promise.all([
    document.fonts.load('700 60px "Lora Var"'),
    document.fonts.load('italic 600 40px "Lora Var"'),
    document.fonts.load('400 16px "Lora Var"'),
    document.fonts.load('500 14px "Inter Var"'),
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
