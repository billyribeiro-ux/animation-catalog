/**
 * Field-Mown Glyph Aerial.
 *
 * Scroll scrubs an overhead dawn aerial of a golden wheat field:
 * 0.0 -> vast uncut standing gold wheat with wind ripples;
 * 0.5 -> combine mower mid-pass, cutting half the giant word down to pale striped stubble with trailing chaff;
 * 1.0 -> mower exited, full word laid in monumental mown strokes as first-light dew silvers the cut edges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'GRAIN'; // giant word mown across the wheat field
const STALK_COUNT = 5200; // individual standing wheat stalks pre-rendered into the aerial field
const DEW_START = 0.72; // scroll fraction where first-light silver dew emerges along cut edges
const MOWER_EXIT = 0.88; // scroll fraction where the combine finishes its pass and exits right
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const pctEl = document.querySelector('[data-pct]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let W = 1280;
let H = 720;
let dpr = 1;
let currentProgress = 0;

let wheatCanvas = null;
let stubbleWordCanvas = null;
let dewEdgeCanvas = null;
let wordBounds = { left: 0, right: 0, top: 0, bottom: 0 };

function buildFieldCanvases() {
  const rng = mulberry32(77);

  // 1) Standing golden wheat field
  const wf = document.createElement('canvas');
  wf.width = W;
  wf.height = H;
  const wg = wf.getContext('2d');

  // Rich dawn golden-amber base with gentle warm gradient
  const baseGrad = wg.createLinearGradient(0, 0, W, H);
  baseGrad.addColorStop(0, '#c89228');
  baseGrad.addColorStop(0.5, '#dca93c');
  baseGrad.addColorStop(1, '#b57e20');
  wg.fillStyle = baseGrad;
  wg.fillRect(0, 0, W, H);

  // Subtle parallel tractor-seeded field rows & wind waves
  for (let y = 0; y < H; y += 9) {
    const wave = Math.sin(y * 0.045) * 0.5 + 0.5;
    wg.fillStyle = `rgba(255, 224, 130, ${0.06 + wave * 0.07})`;
    wg.fillRect(0, y, W, 4);
    wg.fillStyle = `rgba(98, 64, 14, ${0.07 + (1 - wave) * 0.06})`;
    wg.fillRect(0, y + 4, W, 3);
  }

  // Diagonal wind-sway tonal bands across standing crop
  for (let i = 0; i < 6; i++) {
    const x0 = (i / 5) * W - 80;
    const band = wg.createLinearGradient(x0, 0, x0 + 220, H);
    band.addColorStop(0, 'rgba(255, 232, 154, 0)');
    band.addColorStop(0.5, 'rgba(255, 232, 154, 0.14)');
    band.addColorStop(1, 'rgba(255, 232, 154, 0)');
    wg.fillStyle = band;
    wg.fillRect(0, 0, W, H);
  }

  // Thousands of directional golden wheat stalks
  wg.lineCap = 'round';
  for (let i = 0; i < STALK_COUNT; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const len = 7 + rng() * 11;
    const ang = -0.35 + (rng() - 0.5) * 0.35 + Math.sin(x * 0.012 + y * 0.01) * 0.18;
    const tone = rng();
    if (tone < 0.35) {
      wg.strokeStyle = 'rgba(248, 214, 114, 0.55)';
    } else if (tone < 0.72) {
      wg.strokeStyle = 'rgba(182, 128, 32, 0.52)';
    } else {
      wg.strokeStyle = 'rgba(122, 82, 18, 0.44)';
    }
    wg.lineWidth = 1.1 + rng() * 1.2;
    wg.beginPath();
    wg.moveTo(x, y);
    wg.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    wg.stroke();
  }

  // Subtle dark olive hedgerow / field border along bottom edge for aerial depth
  const hedge = wg.createLinearGradient(0, H - 36, 0, H);
  hedge.addColorStop(0, 'rgba(46, 54, 24, 0)');
  hedge.addColorStop(1, 'rgba(34, 42, 18, 0.55)');
  wg.fillStyle = hedge;
  wg.fillRect(0, H - 36, W, 36);

  wheatCanvas = wf;

  // 2) Mown stubble texture clipped to the giant word + recessed crop-wall shadow
  const fontSize = Math.round(Math.min(W * 0.24, H * 0.42));
  const wordCenterY = H * 0.55;
  const wordWidthEst = fontSize * 3.1;
  wordBounds = {
    left: Math.max(W * 0.08, W * 0.5 - wordWidthEst * 0.54),
    right: Math.min(W * 0.92, W * 0.5 + wordWidthEst * 0.54),
    top: wordCenterY - fontSize * 0.44,
    bottom: wordCenterY + fontSize * 0.44,
  };

  // Mask canvas for the giant mown word
  const mask = document.createElement('canvas');
  mask.width = W;
  mask.height = H;
  const mg = mask.getContext('2d');
  mg.fillStyle = '#ffffff';
  mg.textAlign = 'center';
  mg.textBaseline = 'middle';
  mg.font = `900 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;
  mg.fillText(WORD, W * 0.5, wordCenterY);

  // Stubble texture canvas
  const st = document.createElement('canvas');
  st.width = W;
  st.height = H;
  const sg = st.getContext('2d');

  // Pale cut straw-tan base
  sg.fillStyle = '#8b7449';
  sg.fillRect(0, 0, W, H);

  // Crisp mower-pass horizontal stubble stripes
  for (let y = 0; y < H; y += 14) {
    sg.fillStyle = y % 28 < 14 ? 'rgba(176, 152, 104, 0.34)' : 'rgba(92, 74, 42, 0.28)';
    sg.fillRect(0, y, W, 14);
  }

  // Short cut stubble flecks
  for (let i = 0; i < 2600; i++) {
    const x = rng() * W;
    const y = rng() * H;
    sg.fillStyle = rng() > 0.5 ? 'rgba(218, 198, 152, 0.38)' : 'rgba(70, 54, 28, 0.34)';
    sg.fillRect(x, y, 2.5 + rng() * 3.5, 1.4);
  }

  // Recessed shadow cast by the standing wheat wall on the left/top-left interior edge
  const shadowMask = document.createElement('canvas');
  shadowMask.width = W;
  shadowMask.height = H;
  const shg = shadowMask.getContext('2d');
  shg.fillStyle = 'rgba(38, 25, 9, 0.62)';
  shg.fillRect(0, 0, W, H);
  shg.globalCompositeOperation = 'destination-out';
  shg.drawImage(mask, 9, 7);

  sg.drawImage(shadowMask, 0, 0);

  // Clip stubble + interior shadow to the giant word
  sg.globalCompositeOperation = 'destination-in';
  sg.drawImage(mask, 0, 0);
  sg.globalCompositeOperation = 'source-over';

  stubbleWordCanvas = st;

  // 3) First-light silver dew along every cut edge of the standing wheat
  const dew = document.createElement('canvas');
  dew.width = W;
  dew.height = H;
  const dg = dew.getContext('2d');

  // Create a crisp rim mask around the cut edge (shifted toward the sunlit right/bottom-right edge)
  dg.save();
  dg.font = `900 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;
  dg.textAlign = 'center';
  dg.textBaseline = 'middle';
  dg.lineJoin = 'round';
  dg.lineWidth = 4;
  dg.strokeStyle = 'rgba(232, 246, 255, 0.82)';
  dg.shadowColor = 'rgba(210, 240, 255, 0.95)';
  dg.shadowBlur = 12;
  dg.strokeText(WORD, W * 0.5 + 3, wordCenterY + 2);
  dg.restore();

  // Keep only the outer rim sitting on the standing wheat cut wall
  dg.globalCompositeOperation = 'destination-out';
  dg.drawImage(mask, -2, -2);
  dg.globalCompositeOperation = 'source-over';

  // Specular morning dewdrop glints scattered along the silvered edge
  const edgeData = dg.getImageData(0, 0, W, H).data;
  for (let i = 0; i < 480; i++) {
    const x = Math.floor(wordBounds.left + rng() * (wordBounds.right - wordBounds.left));
    const y = Math.floor(wordBounds.top + rng() * (wordBounds.bottom - wordBounds.top));
    if (edgeData[(y * W + x) * 4 + 3] > 60) {
      const r = 1.2 + rng() * 2.5;
      dg.fillStyle = rng() > 0.3 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(202, 236, 255, 0.9)';
      dg.beginPath();
      dg.arc(x, y, r, 0, Math.PI * 2);
      dg.fill();
    }
  }

  dewEdgeCanvas = dew;
}

function drawMower(cutX, progress) {
  // Mower travels from left of word to past the right edge
  if (progress <= 0.02 || progress >= MOWER_EXIT + 0.08) return;

  const y = H * 0.55;
  const bodyLen = Math.min(118, W * 0.095);
  const bodyW = Math.min(58, H * 0.088);
  const headerW = Math.min(254, H * 0.36);
  const headerD = 24;

  // Faint parallel wheel ruts trailing behind the mower
  ctx.save();
  ctx.strokeStyle = 'rgba(72, 54, 26, 0.28)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, y - bodyW * 0.42);
  ctx.lineTo(cutX - bodyLen * 0.5, y - bodyW * 0.42);
  ctx.moveTo(0, y + bodyW * 0.42);
  ctx.lineTo(cutX - bodyLen * 0.5, y + bodyW * 0.42);
  ctx.stroke();

  // Golden chaff & dust plume billowing behind the combine
  const plumeGrad = ctx.createLinearGradient(cutX - bodyLen * 1.1, y, cutX - bodyLen * 2.9, y);
  plumeGrad.addColorStop(0, 'rgba(246, 224, 162, 0.55)');
  plumeGrad.addColorStop(0.55, 'rgba(232, 204, 134, 0.26)');
  plumeGrad.addColorStop(1, 'rgba(232, 204, 134, 0)');
  ctx.fillStyle = plumeGrad;
  ctx.beginPath();
  ctx.ellipse(cutX - bodyLen * 1.75, y, bodyLen * 1.05, headerW * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Combine shadow on field
  ctx.shadowColor = 'rgba(28, 18, 6, 0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 10;
  ctx.shadowOffsetY = 10;

  // Wide silver-steel cutter bar / rotating reel at the front edge (cutX)
  const reelGrad = ctx.createLinearGradient(cutX - headerD, y - headerW / 2, cutX + 4, y + headerW / 2);
  reelGrad.addColorStop(0, '#c6cbd2');
  reelGrad.addColorStop(0.5, '#eef2f6');
  reelGrad.addColorStop(1, '#8d949e');
  ctx.fillStyle = reelGrad;
  ctx.beginPath();
  ctx.roundRect(cutX - headerD, y - headerW / 2, headerD, headerW, 4);
  ctx.fill();

  // Cutter reel tines
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(54, 60, 68, 0.55)';
  ctx.lineWidth = 1.5;
  for (let ty = y - headerW / 2 + 10; ty < y + headerW / 2 - 6; ty += 14) {
    ctx.beginPath();
    ctx.moveTo(cutX - headerD + 3, ty);
    ctx.lineTo(cutX - 2, ty);
    ctx.stroke();
  }

  // Red-ochre combine harvester body
  ctx.shadowColor = 'rgba(28, 18, 6, 0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 8;
  ctx.shadowOffsetY = 8;
  const bodyGrad = ctx.createLinearGradient(cutX - headerD - bodyLen, y - bodyW / 2, cutX - headerD, y + bodyW / 2);
  bodyGrad.addColorStop(0, '#8f291c');
  bodyGrad.addColorStop(0.55, '#c43e29');
  bodyGrad.addColorStop(1, '#a63120');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(cutX - headerD - bodyLen, y - bodyW / 2, bodyLen, bodyW, 8);
  ctx.fill();

  // Dark tinted cab roof near front of combine
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#1f262e';
  ctx.beginPath();
  ctx.roundRect(cutX - headerD - bodyLen * 0.36, y - bodyW * 0.34, bodyLen * 0.28, bodyW * 0.68, 5);
  ctx.fill();

  // Grain hopper hatch on rear deck
  ctx.fillStyle = '#d4b46a';
  ctx.beginPath();
  ctx.roundRect(cutX - headerD - bodyLen * 0.84, y - bodyW * 0.28, bodyLen * 0.38, bodyW * 0.56, 3);
  ctx.fill();

  ctx.restore();
}

function drawFirstLightRays(dewAmt) {
  if (dewAmt <= 0.02) return;
  ctx.save();
  // Oblique golden-silver first-light sun rays raking from upper-left
  const sun = ctx.createLinearGradient(0, 0, W * 0.85, H * 0.75);
  sun.addColorStop(0, `rgba(255, 244, 210, ${0.26 * dewAmt})`);
  sun.addColorStop(0.45, `rgba(255, 232, 186, ${0.09 * dewAmt})`);
  sun.addColorStop(1, 'rgba(255, 232, 186, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function updateUI(p) {
  if (p < 0.14) {
    phaseEl.textContent = '01 · UNCUT STANDING WHEAT';
  } else if (p < 0.82) {
    phaseEl.textContent = '02 · MOWER MID-PASS';
  } else {
    phaseEl.textContent = '03 · DEW SILVERS CUT EDGES';
  }
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

function draw(progress) {
  currentProgress = clamp(progress, 0, 1);
  const p = reduced ? (currentProgress > 0.5 ? 1 : 0) : currentProgress;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1) Uncut golden wheat field
  if (wheatCanvas) {
    ctx.drawImage(wheatCanvas, 0, 0, W, H);
  } else {
    ctx.fillStyle = '#c89228';
    ctx.fillRect(0, 0, W, H);
  }

  // 2) Progressive mower cut sweeping left -> right across the word
  const passT = smoothstep(0.06, MOWER_EXIT, p);
  const cutX = -60 + passT * (W + 200);

  if (passT > 0.005 && stubbleWordCanvas) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, clamp(cutX, 0, W), H);
    ctx.clip();
    ctx.drawImage(stubbleWordCanvas, 0, 0, W, H);
    ctx.restore();
  }

  // 3) First-light silver dew along the cut edges
  const dewAmt = smoothstep(DEW_START, 1.0, p);
  if (dewAmt > 0.01 && dewEdgeCanvas) {
    ctx.save();
    ctx.globalAlpha = dewAmt;
    ctx.beginPath();
    ctx.rect(0, 0, clamp(cutX, 0, W), H);
    ctx.clip();
    ctx.drawImage(dewEdgeCanvas, 0, 0, W, H);
    ctx.restore();
  }

  // 4) Combine mower mid-pass
  drawMower(cutX, p);

  // 5) Oblique first-light morning sun wash
  drawFirstLightRays(dewAmt);

  updateUI(currentProgress);
}

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;

  buildFieldCanvases();
  draw(currentProgress);
}

async function init() {
  try {
    await document.fonts.load('900 240px "Mona Sans Var"');
  } catch (_) {
    // fallback font if load rejects
  }
  await document.fonts.ready;
  resize();

  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      draw(self.progress);
    },
  });

  window.addEventListener('resize', resize);
}

init();
