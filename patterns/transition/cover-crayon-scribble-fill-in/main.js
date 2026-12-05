/**
 * Crayon scribble page transition. A crayon runs boustrophedon passes over the old page; each
 * stroke is painted with a pattern of the new page's artwork plus a grain pass, so the new page
 * is literally drawn in stroke by stroke. Halfway through the old page dissolves, and when
 * coverage closes the crisp DOM page fades through the wax. Two brief holds let the hand rest,
 * which is also where the eye — and the gate — get a good look at the half-drawn page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCRIBBLE_TIME = 2.4; // seconds of moving the crayon spends covering the page
const PASS_STEP = 26; // pixels between neighbouring passes
const STROKE_W = 32; // width of one crayon stroke
const HANDOFF_AT = 0.52; // progress where the old page starts dissolving under the strokes
const SEG = 34; // pixels per drawn segment
const HOLDS = [[0.42, 0.7], [0.78, 0.7]]; // [progress, seconds] rests where the crayon lifts
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-wax]');
const ctx = canvas.getContext('2d');
const art = document.createElement('canvas');
const crayon = document.querySelector('[data-crayon]');
const oldSheet = document.querySelector('[data-old]');
const newSheet = document.querySelector('[data-new]');
const drawBtn = document.querySelector('[data-draw]');
const backBtn = document.querySelector('[data-back]');

const noise = new Image();
noise.src = '/assets/noise.png';
const plate = new Image();
plate.src = '/assets/abstract-07.jpg';
const loaded = (img) => new Promise((resolve) => { if (img.complete) resolve(); else { img.onload = resolve; img.onerror = resolve; } });

let w = 0;
let h = 0;
let segments = [];
let drawn = 0;
let t0 = 0;
let state = 'idle'; // idle | drawing | done
let oldGone = false;
let artPattern = null;
let grainPattern = null;
let keys = [{ p: 0, t: 0 }];
let totalTime = 0;

function layout() {
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  art.width = w;
  art.height = h;
  ctx.clearRect(0, 0, w, h);
  if (state === 'idle') buildPasses();
}

// Boustrophedon passes with a slight sine wiggle, plus the carriage-return diagonals between rows.
function buildPasses() {
  segments = [];
  const addSeg = (a, b) => segments.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
  const margin = 46;
  let prevEnd = null;
  let row = 0;
  for (let y = PASS_STEP * 0.6; y < h + PASS_STEP; y += PASS_STEP, row++) {
    const dir = row % 2 === 0 ? 1 : -1;
    const xs = dir === 1 ? -margin : w + margin;
    const xe = dir === 1 ? w + margin : -margin;
    const pts = [];
    for (let x = xs; dir === 1 ? x <= xe : x >= xe; x += dir * SEG) {
      pts.push([x, y + Math.sin(x * 0.017 + row * 9.7) * 7 + (row % 3 - 1) * 3]);
    }
    pts.push([xe, pts[pts.length - 1][1]]);
    if (prevEnd) addSeg(prevEnd, pts[0]);
    for (let i = 0; i < pts.length - 1; i++) addSeg(pts[i], pts[i + 1]);
    prevEnd = pts[pts.length - 1];
  }
}

// Wall-clock to visual progress, with the holds sitting as plateaus on the way.
function buildTimeline() {
  keys = [{ p: 0, t: 0 }];
  let t = 0;
  let lastP = 0;
  for (const [hp, ht] of HOLDS) {
    t += (hp - lastP) * SCRIBBLE_TIME;
    keys.push({ p: hp, t });
    t += ht;
    keys.push({ p: hp, t });
    lastP = hp;
  }
  t += (1 - lastP) * SCRIBBLE_TIME;
  keys.push({ p: 1, t });
  totalTime = t;
}

function visualAt(e) {
  for (let i = 1; i < keys.length; i++) {
    if (e <= keys[i].t) {
      const a = keys[i - 1];
      const b = keys[i];
      const span = b.t - a.t || 1e-6;
      return a.p + ((b.p - a.p) * (e - a.t)) / span;
    }
  }
  return 1;
}

// The new page, composed once so every stroke can be filled with it.
function composeArt() {
  const a = art.getContext('2d');
  a.setTransform(1, 0, 0, 1, 0, 0);
  a.clearRect(0, 0, w, h);
  a.fillStyle = '#f4eee0';
  a.fillRect(0, 0, w, h);
  const bw = Math.round(w * 0.46);
  const bx = w - bw;
  if (plate.complete && plate.naturalWidth) {
    const scale = Math.max(bw / plate.naturalWidth, h / plate.naturalHeight);
    const dw = plate.naturalWidth * scale;
    const dh = plate.naturalHeight * scale;
    const dx = bx + (bw - dw) / 2;
    const dy = (h - dh) / 2;
    const sx = (bx - dx) / scale;
    const sy = (0 - dy) / scale;
    a.drawImage(plate, sx, sy, bw / scale, h / scale, bx, 0, bw, h);
  }
  a.fillStyle = 'rgba(36, 29, 18, 0.2)';
  a.fillRect(bx, 0, 1, h);
  a.textBaseline = 'alphabetic';
  a.fillStyle = 'rgba(36, 29, 18, 0.62)';
  a.font = '600 11px "Inter Var"';
  a.fillText('S K E T C H B O O K   N O . 4   ·   P L A T E   V', Math.round(w * 0.07), Math.round(h * 0.19));
  a.fillStyle = '#241d12';
  const size = Math.round(Math.min(72, w * 0.05));
  a.font = `400 ${size}px "Lora Var"`;
  a.fillText('Orchard study,', Math.round(w * 0.07), Math.round(h * 0.19) + size + 26);
  a.fillText('late light', Math.round(w * 0.07), Math.round(h * 0.19) + size * 2 + 52);
  a.fillStyle = '#4c4433';
  a.font = '400 15px "Lora Var"';
  const para = 'Drawn in one sitting on the last ferry of the season — wax crayon over conté, the colour holding wherever the paper still had teeth.';
  const words = para.split(' ');
  const maxW = Math.round(w * 0.4);
  let line = '';
  let ly = Math.round(h * 0.19) + size * 2 + 108;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (a.measureText(test).width > maxW && line) {
      a.fillText(line, Math.round(w * 0.07), ly);
      line = word;
      ly += 26;
    } else line = test;
  }
  if (line) a.fillText(line, Math.round(w * 0.07), ly);
}

// One waxy segment: a stroke filled with the page artwork (pattern strokes sample the art at
// the stroke's own position), plus a grain pass on top.
function paintSeg(s) {
  const j = () => Math.random() * 2 - 1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.9 + Math.random() * 0.1;
  ctx.strokeStyle = artPattern;
  ctx.lineWidth = STROKE_W + Math.random() * 3;
  ctx.beginPath();
  ctx.moveTo(s.x1 + j(), s.y1 + j());
  ctx.lineTo(s.x2 + j(), s.y2 + j());
  ctx.stroke();
  if (grainPattern) {
    ctx.globalAlpha = 0.15;
    ctx.strokeStyle = grainPattern;
    ctx.lineWidth = STROKE_W;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function placeCrayon(s) {
  const angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1) * 180 / Math.PI;
  gsap.set(crayon, { x: s.x2 - 14, y: s.y2 - 13, rotation: angle });
}

function frame(now) {
  if (state !== 'drawing') return;
  const elapsed = (now - t0) / 1000;
  const p = visualAt(elapsed);
  const target = Math.max(drawn, Math.floor(p * segments.length));
  while (drawn < target) paintSeg(segments[drawn++]);
  if (drawn > 0) placeCrayon(segments[drawn - 1]);
  if (!oldGone && p >= HANDOFF_AT) {
    oldGone = true;
    gsap.to(oldSheet, { autoAlpha: 0, duration: 0.8, ease: 'power2.inOut' });
  }
  if (elapsed >= totalTime + 0.05) {
    state = 'done';
    gsap.to(crayon, { autoAlpha: 0, duration: 0.25 });
    gsap.to(canvas, { autoAlpha: 0, duration: 0.55, delay: 0.15, ease: 'power2.inOut' });
    return;
  }
  requestAnimationFrame(frame);
}

function reset() {
  ctx.clearRect(0, 0, w, h);
  drawn = 0;
  oldGone = false;
  state = 'idle';
  buildPasses();
}

async function makePatterns() {
  await Promise.all([loaded(plate), loaded(noise)]);
  composeArt();
  // Patterns built from a snapshot of the art canvas, carried as an image: stroke patterns
  // sample the art at each stroke's own position, so strokes carry the page's colours.
  const artImg = new Image();
  artImg.src = art.toDataURL('image/png');
  await loaded(artImg);
  artPattern = ctx.createPattern(artImg, 'no-repeat');
  grainPattern = ctx.createPattern(noise, 'repeat');
}

drawBtn.addEventListener('click', async () => {
  if (state === 'drawing') return;
  await makePatterns();
  if (state === 'done') reset();
  buildTimeline();
  ctx.clearRect(0, 0, w, h);
  drawn = 0;
  oldGone = false;
  state = 'drawing';
  t0 = performance.now();
  gsap.set(canvas, { autoAlpha: 1 });
  gsap.set(oldSheet, { autoAlpha: 1 });
  gsap.set(crayon, { autoAlpha: 1 });
  requestAnimationFrame(frame);
});

backBtn.addEventListener('click', () => {
  if (state === 'drawing') return;
  reset();
  gsap.set(canvas, { autoAlpha: 1 });
  gsap.fromTo(oldSheet, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'power2.out' });
});

layout();
window.addEventListener('resize', () => {
  if (state !== 'idle') {
    gsap.killTweensOf([canvas, crayon, oldSheet]);
    gsap.set([oldSheet, canvas, crayon], { clearProps: 'opacity,visibility' });
    reset();
  }
  layout();
});
