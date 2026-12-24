/**
 * Page folds to bookmark. A click makes the mustard page shrink and drift toward the right
 * edge. Halfway through the pass the still-mostly-intact sheet carries three or four scored
 * accordion creases whose grooves already show the ribbon's red, while the cream next page
 * unrolls in behind it over the right of the frame. The accordion then takes over: each fold
 * line carries everything to its left, and every flap past 90 degrees shows the sheet's red
 * reverse side, so the fold itself turns the page into the red ribbon. The ribbon squeezes
 * and rises into the top corner as the cream sheet finishes unrolling. Everything is a
 * pure function of the timeline, so the refold button plays it backwards.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHRINK = [0.3, 1.77]; // page scale 1 → S; about 60% at the 1.1 s mid stop
const DRIFT = [0.7, 1.75]; // page centre travels toward the corner
const SCORE0 = 0.55; // first scored crease opens
const SCORE_STAG = 0.1; // stagger between scored creases
const SCORE_DUR = 0.5; // seconds one scored crease takes to open
const FOLD0 = 1.28; // the accordion takes over from the scored creases
const FOLD_DUR = 0.1; // seconds one fold line takes
const FOLD_STAG = 0.04; // stagger between fold lines
const FOLD_END = FOLD0 + 6 * FOLD_STAG + FOLD_DUR; // accordion complete
const S = 0.36; // final page scale ("about a third")
const RIB = [1.62, 1.8]; // ribbon squeezes and settles into the corner
const U1 = [0.35, 0.78]; // cream sheet unrolls downward by the ribbon
const U2A = [0.78, 1.05]; // sheet edge creeps left, staying clear of the copy
const U2B = [1.05, 1.72]; // sheet unrolls leftward across the frame
const CREASE_X = [256, 512, 768, 1024]; // scored crease lines, sheet coordinates
// -----------------------------------------------------------------------------------------------

const W = 1280,
  H = 720,
  NS = 8,
  SW = W / NS;
const MUSTARD = '#d3a02b',
  CREAM = '#f4eedd',
  RED = '#bf3b2b',
  INKD = '#241a08';
// World rect the folded stack occupies when the accordion completes (the core strip).
const C0 = [640, 360],
  C1 = [938, 130];
const RIB_FROM = { x: C1[0] + (7 * SW - 640) * S, y: C1[1] - 360 * S, w: SW * S, h: 720 * S };
const RIBBON = { x: 1128, y: 0, w: 28, h: 112 };

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const foldBtn = document.querySelector('[data-fold]');
const refoldBtn = document.querySelector('[data-refold]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const pw = (t, a, b) => clamp01((t - a) / (b - a));
const eio = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
const lerp = (a, b, u) => a + (b - a) * u;

function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  stage.style.setProperty('--s', String(s));
}
window.addEventListener('resize', fit);
fit();

const IMGS = {};
['abstract-02.jpg', 'abstract-05.jpg'].forEach((n) => {
  const im = new Image();
  im.src = '/assets/' + n;
  IMGS[n] = im;
});

const offA = document.createElement('canvas');
offA.width = W;
offA.height = H;
const offB = document.createElement('canvas');
offB.width = W;
offB.height = H;
const octxA = offA.getContext('2d');
const octxB = offB.getContext('2d');

function coverInto(g, im, x, y, w, h, fallback) {
  g.fillStyle = fallback;
  g.fillRect(x, y, w, h);
  if (!im || !im.complete || !im.naturalWidth) return;
  const sc = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  const dw = im.naturalWidth * sc,
    dh = im.naturalHeight * sc;
  g.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, Math.max(8, dw), Math.max(8, dh));
}

function paintMustard(g) {
  g.fillStyle = MUSTARD;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#3a2b0c';
  g.font = '600 13px "Inter Var", sans-serif';
  g.letterSpacing = '4px';
  g.fillText('FIELD NOTES — ISSUE 12 · THE TIP-IN', 70, 96);
  g.letterSpacing = '0px';
  g.fillStyle = INKD;
  g.font = '800 88px "Mona Sans Var", sans-serif';
  g.fillText('Fold the page,', 70, 212);
  g.fillText('keep the place.', 70, 306);
  g.fillStyle = RED;
  g.fillRect(72, 330, 132, 8);
  g.fillStyle = '#43330f';
  g.font = '400 22px "Lora Var", serif';
  g.fillText('The sheet shrinks to a third, accordion-folds into a red', 70, 404);
  g.fillText('ribbon, and the next issue unrolls from its edge. The', 70, 438);
  g.fillText('ribbon stays behind as your bookmark.', 70, 472);
  g.fillStyle = 'rgba(36, 26, 8, 0.18)';
  g.fillRect(728, 338, 440, 300);
  coverInto(g, IMGS['abstract-02.jpg'], 720, 330, 440, 300, '#e8ddc4');
  g.strokeStyle = 'rgba(36, 26, 8, 0.55)';
  g.lineWidth = 2;
  g.strokeRect(720, 330, 440, 300);
  g.fillStyle = '#5c480f';
  g.font = '600 12px "Inter Var", sans-serif';
  g.letterSpacing = '3px';
  g.fillText('NO GLUE · NO CRISP EDGES · TIP-IN 12', 70, 648);
  g.letterSpacing = '0px';
}

function paintCream(g) {
  g.fillStyle = CREAM;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#4a4232';
  g.font = '600 13px "Inter Var", sans-serif';
  g.letterSpacing = '4px';
  g.fillText('FIELD NOTES — ISSUE 13 · UNROLLED', 70, 130);
  g.letterSpacing = '0px';
  g.fillStyle = '#241c0e';
  g.font = '800 88px "Mona Sans Var", sans-serif';
  g.fillText('Unrolled,', 70, 246);
  g.fillText('read on.', 70, 340);
  g.fillStyle = RED;
  g.fillRect(72, 364, 112, 8);
  g.fillStyle = '#453b28';
  g.font = '400 22px "Lora Var", serif';
  g.fillText('The ribbon stays in the corner, marking the place.', 70, 438);
  g.fillText('The rest of the issue unrolls beneath it, quiet and clean.', 70, 472);
  g.fillStyle = 'rgba(36, 28, 14, 0.12)';
  g.fillRect(728, 338, 440, 300);
  coverInto(g, IMGS['abstract-05.jpg'], 720, 330, 440, 300, '#e3d7bd');
  g.strokeStyle = 'rgba(36, 28, 14, 0.5)';
  g.lineWidth = 2;
  g.strokeRect(720, 330, 440, 300);
  g.fillStyle = '#6b5f49';
  g.font = '600 12px "Inter Var", sans-serif';
  g.letterSpacing = '3px';
  g.fillText('ISSUE 13 · FOLDS BACK ON REQUEST', 70, 648);
  g.letterSpacing = '0px';
}

let ready = false;
Promise.all([
  document.fonts.load('800 88px "Mona Sans Var"'),
  document.fonts.load('400 22px "Lora Var"'),
  document.fonts.load('600 13px "Inter Var"'),
  ...Object.values(IMGS).map((im) =>
    im.complete ? Promise.resolve() : new Promise((res) => ((im.onload = res), (im.onerror = res)))
  ),
])
  .then(() => {
    paintMustard(octxA);
    paintCream(octxB);
    ready = true;
  })
  .catch(() => {
    paintMustard(octxA);
    paintCream(octxB);
    ready = true;
  });

// The accordion. cosA[j-1] is cos(fold angle at line j): 1 = flat front, 0 = edge-on,
// negative = folded past 90 degrees, which shows the sheet's red back, mirrored.
const cosA = new Array(7).fill(1);

function stripFace(k, c) {
  if (c > 0.004) {
    ctx.drawImage(offA, k * SW - 0.5, 0, SW + 1, H, -SW - 0.5, 0, SW + 1, H);
    ctx.fillStyle = `rgba(24, 12, 3, ${0.3 * Math.sqrt(Math.max(0, 1 - c * c))})`;
    ctx.fillRect(-SW - 0.5, 0, SW + 1, H);
  } else if (c < -0.004) {
    ctx.fillStyle = RED;
    ctx.fillRect(-SW - 0.5, 0, SW + 1, H);
    ctx.fillStyle = `rgba(30, 8, 4, ${0.2 * (1 + c)})`;
    ctx.fillRect(-SW - 0.5, 0, SW + 1, H);
  }
}

// Draws strips 0..k with all fold lines applied. Nested: line k+1 carries everything left
// of it, so folded flaps ride along with the strips they have landed on.
function group(k, top) {
  ctx.save();
  ctx.translate(top ? (k + 1) * SW : -SW, 0);
  const c = cosA[k];
  ctx.scale(c, 1);
  stripFace(k, c);
  if (k > 0) group(k - 1, false);
  ctx.restore();
}

// Scored creases: while the sheet is still mostly intact it carries accordion creases whose
// grooves already show the ribbon's red. Each groove opens at 28 world px and widens as it
// deepens; widths are held in world pixels, hence the division by the page scale.
function drawScoreCreases(t, s, fade) {
  ctx.save();
  ctx.globalAlpha = fade;
  for (let i = 0; i < CREASE_X.length; i++) {
    const q = eio(pw(t, SCORE0 + i * SCORE_STAG, SCORE0 + i * SCORE_STAG + SCORE_DUR));
    if (q <= 0) continue;
    const x = CREASE_X[i];
    const wb = (28 + 16 * q) / s;
    ctx.fillStyle = `rgba(24, 12, 3, ${0.16 * q})`;
    ctx.fillRect(x - wb / 2 - 30 / s, 0, 30 / s, H);
    ctx.fillStyle = `rgba(24, 12, 3, ${0.09 * q})`;
    ctx.fillRect(x + wb / 2, 0, 30 / s, H);
    ctx.fillStyle = RED;
    ctx.fillRect(x - wb / 2, 0, wb, H);
    ctx.fillStyle = 'rgba(74, 14, 6, 0.6)';
    ctx.fillRect(x - wb / 2, 0, 4 / s, H);
    ctx.fillRect(x + wb / 2 - 4 / s, 0, 4 / s, H);
    ctx.fillStyle = 'rgba(46, 8, 4, 0.55)';
    ctx.fillRect(x - 2 / s, 0, 4 / s, H);
  }
  ctx.restore();
}

function drawFoldedPage(t) {
  const ps = eio(pw(t, SHRINK[0], SHRINK[1]));
  const s = 1 - (1 - S) * ps;
  const pd = eio(pw(t, DRIFT[0], DRIFT[1]));
  const cx = lerp(C0[0], C1[0], pd);
  const cy = lerp(C0[1], C1[1], pd);
  let still = ps <= 0;
  let folding = false;
  for (let j = 1; j <= 7; j++) {
    const p = pw(t, FOLD0 + (j - 1) * FOLD_STAG, FOLD0 + (j - 1) * FOLD_STAG + FOLD_DUR);
    cosA[j - 1] = Math.cos(Math.PI * eio(p));
    if (p > 0) {
      still = false;
      folding = true;
    }
  }
  // The ground shadow belongs to the wide sheet and leaves as it folds into the ribbon.
  const fd = eio(pw(t, SCORE0, FOLD_END));
  ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0, 0.3 * ps * (1 - 1.15 * fd))})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 368 * s + 8, 300 * s, 12 * s + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  if (still) {
    ctx.drawImage(offA, 0, 0);
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.translate(-640, -360);
  if (folding) {
    ctx.drawImage(offA, 7 * SW - 0.5, 0, SW + 1, H, 7 * SW - 0.5, 0, SW + 1, H);
    group(6, true);
  } else {
    ctx.drawImage(offA, 0, 0);
  }
  const fade = folding ? 1 - pw(t, FOLD0, FOLD0 + 0.14) : 1;
  if (fade > 0) drawScoreCreases(t, s, fade);
  ctx.restore();
}

function drawRibbon(t) {
  const p = eio(pw(t, RIB[0], RIB[1]));
  const x = lerp(RIB_FROM.x, RIBBON.x, p);
  const y = lerp(RIB_FROM.y, RIBBON.y, p);
  const w = lerp(RIB_FROM.w, RIBBON.w, p);
  const h = lerp(RIB_FROM.h, RIBBON.h, p);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h + 5, w * 0.7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w / 2, y + h - 14);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 10, 5, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 6; i++) {
    const by = y + (h * i) / 7;
    if (by < y + h - 16) {
      ctx.beginPath();
      ctx.moveTo(x + 2, by);
      ctx.lineTo(x + w - 2, by);
      ctx.stroke();
    }
  }
  const gr = ctx.createLinearGradient(0, y, 0, y + 26);
  gr.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
  gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gr;
  ctx.fillRect(x, y, w, 26);
}

function hCurl(x, y, w) {
  const g = ctx.createLinearGradient(0, y - 18, 0, y + 18);
  g.addColorStop(0, 'rgba(255, 251, 233, 0)');
  g.addColorStop(0.42, 'rgba(64, 50, 28, 0.28)');
  g.addColorStop(0.55, 'rgba(255, 251, 233, 0.95)');
  g.addColorStop(0.72, 'rgba(255, 251, 233, 0.5)');
  g.addColorStop(1, 'rgba(255, 251, 233, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y - 18, w, 36);
}

function vCurl(x, h) {
  const g = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
  g.addColorStop(0, 'rgba(255, 251, 233, 0)');
  g.addColorStop(0.42, 'rgba(64, 50, 28, 0.28)');
  g.addColorStop(0.55, 'rgba(255, 251, 233, 0.95)');
  g.addColorStop(0.72, 'rgba(255, 251, 233, 0.5)');
  g.addColorStop(1, 'rgba(255, 251, 233, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 18, 0, 36, h);
}

function drawCream(t) {
  if (t <= U1[0]) return;
  const h = H * eio(pw(t, U1[0], U1[1]));
  const w =
    t < U2A[0] ? 220 : t < U2B[0] ? 220 + 340 * eio(pw(t, U2A[0], U2A[1])) : 560 + 720 * eio(pw(t, U2B[0], U2B[1]));
  const x0 = 1280 - w;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, 0, w, Math.max(1, h));
  ctx.clip();
  ctx.drawImage(offB, 0, 0);
  ctx.restore();
  const u1 = pw(t, U1[0], U1[1]);
  if (u1 > 0 && u1 < 1) hCurl(x0, h, w);
  if (pw(t, U2A[0], U2A[1]) > 0 && pw(t, U2A[0], U2A[1]) < 1) vCurl(x0, h);
  if (pw(t, U2B[0], U2B[1]) > 0 && pw(t, U2B[0], U2B[1]) < 1) vCurl(x0, h);
}

// The stage behind the pass: a warm dark falloff with a faint afterimage of the outgoing
// page, so the void the sheet leaves behind is never one flat area. Built once.
let bgGrad = null;
let glowGrad = null;
function backdrop() {
  if (!bgGrad) {
    bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#0d0a05');
    bgGrad.addColorStop(0.55, '#1b1409');
    bgGrad.addColorStop(1, '#33270f');
    glowGrad = ctx.createLinearGradient(260, 0, W, 0);
    glowGrad.addColorStop(0, 'rgba(211, 160, 43, 0)');
    glowGrad.addColorStop(1, 'rgba(211, 160, 43, 0.1)');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, H);
  if (ready) {
    ctx.globalAlpha = 0.13;
    ctx.drawImage(offA, 0, 0);
    ctx.globalAlpha = 1;
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  backdrop();
  if (!ready) return;
  drawCream(t);
  if (t < FOLD_END) drawFoldedPage(t);
  else drawRibbon(t);
}

let mode = 'idle'; // idle | fold | done | back
let t0 = 0;

foldBtn.addEventListener('click', () => {
  if (mode !== 'idle') return;
  mode = 'fold';
  t0 = performance.now();
  foldBtn.classList.add('is-hidden');
});
refoldBtn.addEventListener('click', () => {
  if (mode !== 'done') return;
  mode = 'back';
  t0 = performance.now();
  refoldBtn.classList.remove('is-shown');
});

function frame(now) {
  let t = 0;
  if (mode === 'fold' || mode === 'done') t = (now - t0) / 1000;
  else if (mode === 'back') t = Math.max(0, 1.85 - ((now - t0) / 1000) * 1.35);
  if (mode === 'fold' && t >= 1.81) {
    mode = 'done';
    refoldBtn.classList.add('is-shown');
  }
  if (mode === 'back' && t <= 0) {
    mode = 'idle';
    foldBtn.classList.remove('is-hidden');
  }
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
