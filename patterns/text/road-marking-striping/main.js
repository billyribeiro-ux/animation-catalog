/**
 * Road marking striping. A striping machine walks left to right across fresh asphalt laying
 * the headline in thick road paint; the wet edge glosses, glass beads sparkle over the new
 * line, a stencil legend cures in below, and traffic cones drop in to frame the finished
 * road-level type. Every frame is drawn from scroll progress plus a clock, so it scrubs
 * cleanly in both directions.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SLOW';
const LEGEND = 'CURED IN 8 MIN · KEEP OFF THE WET LINE';
const WALK_END = 0.85; // scroll progress at which the striping run finishes
const CONE_AT = 0.86; // scroll progress when the cones drop in
const PAINT = '#f3eee0';
const PAINT_WET = '#fffdf4';
const YELLOW = '#f2c94c';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let W = 1;
let H = 1;
let fs = 100;
let baselineY = 0;
let wordLeft = 0;
let wordRight = 0;
let bg = null;
let paintLayer = null;
let beads = [];
let legendW = 0;

const makeCanvas = () => {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  return [c, g];
};

function buildBackground() {
  const [c, g] = makeCanvas();
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#27292d');
  grad.addColorStop(0.5, '#24262a');
  grad.addColorStop(1, '#1f2124');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // Aggregate speckle.
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 1500; i++) {
    const v = 24 + rand() * 58;
    g.fillStyle = `rgba(${v | 0}, ${((v + 3) | 0)}, ${((v + 8) | 0)}, ${0.25 + rand() * 0.4})`;
    const d = 0.8 + rand() * 1.8;
    g.fillRect(rand() * W, rand() * H, d, d);
  }
  // Worn wheel tracks.
  g.fillStyle = 'rgba(0, 0, 0, 0.13)';
  g.fillRect(0, H * 0.3, W, H * 0.06);
  g.fillRect(0, H * 0.62, W, H * 0.06);
  // Edge lines with worn gaps.
  g.strokeStyle = 'rgba(222, 216, 200, 0.72)';
  g.lineWidth = 9;
  [H * 0.085, H * 0.915].forEach((y) => {
    let x = -20;
    while (x < W + 40) {
      const seg = 50 + rand() * 90;
      if (rand() > 0.14) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + seg, y);
        g.stroke();
      }
      x += seg;
    }
  });
  bg = c;
}

function buildPaintLayer() {
  const [c, g] = makeCanvas();
  g.font = `900 ${fs}px "Mona Sans Var", "Inter Var", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const x = W / 2;
  const y = baselineY;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = PAINT;
  g.lineWidth = fs * 0.055;
  g.strokeText(WORD, x, y);
  g.fillStyle = PAINT;
  g.fillText(WORD, x, y);
  paintLayer = c;
  const m = g.measureText(WORD);
  wordLeft = x - m.width / 2 - fs * 0.05;
  wordRight = x + m.width / 2 + fs * 0.05;
  g.font = `700 ${Math.max(11, fs * 0.055)}px "Inter Var", sans-serif`;
  try {
    g.letterSpacing = `${(fs * 0.02).toFixed(1)}px`;
  } catch (e) {
    /* letterSpacing not supported */
  }
  legendW = g.measureText(LEGEND).width + fs * 0.1;
  try {
    g.letterSpacing = '0px';
  } catch (e) {
    /* letterSpacing not supported */
  }
}

function buildBeads() {
  beads = [];
  const g = paintLayer.getContext('2d');
  const img = g.getImageData(0, 0, paintLayer.width, paintLayer.height).data;
  let seed = 29;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 3200 && beads.length < 900; i++) {
    const x = wordLeft + rand() * (wordRight - wordLeft);
    const y = baselineY - fs * 0.78 + rand() * fs * 0.92;
    const px = Math.min(paintLayer.width - 1, Math.max(0, Math.round(x * DPR)));
    const py = Math.min(paintLayer.height - 1, Math.max(0, Math.round(y * DPR)));
    if (img[(py * paintLayer.width + px) * 4 + 3] > 110) {
      beads.push({ x, y, ph: rand() * 6.283, sp: 1.5 + rand() * 2.2 });
    }
  }
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fs = Math.min(W * 0.26, H * 0.34);
  baselineY = H * 0.47;
  buildBackground();
  buildPaintLayer();
  buildBeads();
}

function drawMachine(x, y, s, t, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.82, s * 1.7, s * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  // Spray bar trails behind (the machine travels right).
  ctx.fillStyle = '#2c2e33';
  ctx.fillRect(x - s * 2.1, y + s * 0.5, s * 1.15, s * 0.22);
  ctx.fillStyle = YELLOW;
  for (let i = 0; i < 3; i++) ctx.fillRect(x - s * (1.98 - i * 0.34), y + s * 0.56, s * 0.1, s * 0.1);
  // Body, stripe, wheels, beacon.
  ctx.fillStyle = '#d97a2a';
  ctx.beginPath();
  ctx.roundRect(x - s * 1.05, y - s * 0.72, s * 2.2, s * 1.12, s * 0.18);
  ctx.fill();
  ctx.fillStyle = '#f5f0e4';
  ctx.fillRect(x - s * 1.05, y - s * 0.34, s * 2.2, s * 0.2);
  ctx.fillStyle = '#17181b';
  [[-s * 0.55, y + s * 0.55], [s * 0.65, y + s * 0.55]].forEach(([wx, wy]) => {
    ctx.beginPath();
    ctx.arc(wx, wy, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = `rgba(255, 214, 64, ${0.35 + 0.65 * Math.max(0, Math.sin(t * 6))})`;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.98, s * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCone(x, y, s) {
  if (s <= 0.02) return;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.08, s * 0.78, s * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b4531a';
  ctx.beginPath();
  ctx.roundRect(x - s * 0.62, y - s * 0.1, s * 1.24, s * 0.2, 2);
  ctx.fill();
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.52, y - s * 0.06);
    ctx.lineTo(x - s * 0.16, y - s * 1.1);
    ctx.lineTo(x + s * 0.16, y - s * 1.1);
    ctx.lineTo(x + s * 0.52, y - s * 0.06);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = '#e8741f';
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(x - s * 0.4, y - s * 0.72, s * 0.8, s * 0.2);
  ctx.restore();
  ctx.fillStyle = '#b4531a';
  ctx.beginPath();
  ctx.arc(x, y - s * 1.02, s * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const backOut = (c) => {
  const s = 1.70158;
  const c1 = c - 1;
  return 1 + (s + 1) * c1 * c1 * c1 + s * c1 * c1;
};

function frame(now) {
  const t = now / 1000;
  const doc = document.documentElement;
  const p = Math.min(1, Math.max(0, window.scrollY / Math.max(1, doc.scrollHeight - window.innerHeight)));

  ctx.drawImage(bg, 0, 0, W, H);

  // Faint chalked guide of the line to be laid.
  ctx.save();
  ctx.globalAlpha = 0.09;
  ctx.drawImage(paintLayer, 0, 0, W, H);
  ctx.restore();

  const walk = Math.min(1, p / WALK_END);
  const runStart = wordLeft - fs * 0.4;
  const runEnd = wordRight + fs * 0.45;
  const edgeX = runStart + walk * (runEnd - runStart);

  // Cured paint left of the machine.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, Math.max(0, edgeX), H);
  ctx.clip();
  ctx.drawImage(paintLayer, 0, 0, W, H);
  ctx.restore();

  // Wet edge: the paint just behind the spray bar still glosses.
  if (p < WALK_END && walk > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.max(0, edgeX - fs * 0.55), 0, fs * 0.55, H);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(paintLayer, 0, 0, W, H);
    ctx.restore();
  }

  // Glass beads scattered across the cured line, catching the sun.
  const beadsLive = reduced ? 0.5 : 1;
  for (let i = 0; i < beads.length; i++) {
    const bead = beads[i];
    if (bead.x > edgeX) continue;
    const v = Math.sin(t * bead.sp * beadsLive + bead.ph);
    const glow = Math.pow(Math.max(0, v), 9);
    const a = 0.16 + glow * 0.84;
    if (a < 0.22) continue;
    ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
    ctx.fillRect(bead.x - 1.1, bead.y - 1.1, 2.2, 2.2);
    if (glow > 0.55) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(glow * 0.8).toFixed(2)})`;
      ctx.fillRect(bead.x - 4, bead.y - 0.5, 8, 1);
    }
  }

  // Stencil legend cures in below the headline near the end of the run.
  if (p > 0.78) {
    const lp = Math.min(1, (p - 0.78) / 0.1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W / 2 - legendW / 2 + lp * (legendW + 24), H);
    ctx.clip();
    ctx.font = `700 ${Math.max(11, fs * 0.055)}px "Inter Var", sans-serif`;
    try {
      ctx.letterSpacing = `${(fs * 0.02).toFixed(1)}px`;
    } catch (e) {
      /* letterSpacing not supported */
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(242, 201, 76, 0.92)';
    ctx.fillText(LEGEND, W / 2, H * 0.63);
    ctx.restore();
  }

  // The striping machine itself, until it exits the job site.
  if (p < 0.97) {
    const exit = p > WALK_END ? ((p - WALK_END) / (0.97 - WALK_END)) * W * 0.25 : 0;
    const alpha = p > 0.9 ? Math.max(0, 1 - (p - 0.9) / 0.07) : 1;
    const mx = edgeX + fs * 0.14 + exit;
    const my = baselineY + fs * 0.17 + Math.sin(t * 3.1) * fs * 0.012 * (reduced ? 0 : 1);
    drawMachine(mx, my, fs * 0.3, t, alpha);
  }

  // Cones frame the finished line.
  if (p >= CONE_AT) {
    const c = Math.min(1, (p - CONE_AT) / 0.12);
    const s = fs * 0.3 * (reduced ? 1 : backOut(c));
    drawCone(wordLeft - fs * 0.52, baselineY + fs * 0.14, s);
    drawCone(wordRight + fs * 0.52, baselineY + fs * 0.14, s);
  }

  requestAnimationFrame(frame);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(layout, 150);
});

layout();
document.fonts.ready.then(layout);
requestAnimationFrame(frame);
