/**
 * Kaleidoscope mirror type. A word is drawn big on a square source canvas and drifted slowly;
 * the stage clips six alternating mirrored wedges out of that source while the whole assembly
 * spins, so letter fragments repeat into a rotating kaleidoscope. Words crossfade on a fixed
 * rhythm.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['ORBIT', 'PRISM', 'FLUX', 'SIGNAL'];
const WORD_HOLD = 2.3; // seconds each word holds
const CROSSFADE = 0.4; // seconds of crossfade
const SEGS = 6; // kaleidoscope segments
const SPIN = 0.07; // radians per second
const DRIFT = 40; // px the source wanders
const SRC = 640; // source canvas size
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const wordOut = document.querySelector('[data-word]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
const src = document.createElement('canvas');
src.width = SRC;
src.height = SRC;
const sctx = src.getContext('2d');
const gradWord = sctx.createLinearGradient(0, SRC, SRC, 0);
gradWord.addColorStop(0, '#6d4bff');
gradWord.addColorStop(0.5, '#2fb5ff');
gradWord.addColorStop(1, '#b8ff3d');
let stars = null;
let shownWord = '';
const fontCache = new Map();

// Keep the whole word inside the source, so each wedge shows recognisable letterforms.
function wordFont(word) {
  if (!fontCache.has(word)) {
    sctx.font = `900 100px "Mona Sans Var"`;
    const wide = sctx.measureText(word).width;
    const size = Math.min(SRC * 0.52, Math.round((100 * (SRC * 0.86)) / wide));
    fontCache.set(word, `900 ${size}px "Mona Sans Var"`);
  }
  return fontCache.get(word);
}

function buildStars() {
  stars = document.createElement('canvas');
  stars.width = Math.max(2, Math.round(W * DPR));
  stars.height = Math.max(2, Math.round(H * DPR));
  const sc = stars.getContext('2d');
  sc.scale(DPR, DPR);
  let seed = 23;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    sc.globalAlpha = 0.15 + rand() * 0.3;
    sc.fillStyle = '#cfc4ee';
    sc.beginPath();
    sc.arc(rand() * W, rand() * H, 0.6 + rand() * 1.4, 0, Math.PI * 2);
    sc.fill();
  }
  sc.globalAlpha = 1;
}

function drawSource(t) {
  const slot = Math.floor(t / WORD_HOLD);
  const idx = slot % WORDS.length;
  const local = t - slot * WORD_HOLD;
  sctx.clearRect(0, 0, SRC, SRC);
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  const dx = Math.sin(t * 0.31) * DRIFT;
  const dy = Math.cos(t * 0.24) * DRIFT * 0.7;
  sctx.save();
  sctx.translate(SRC / 2 + dx, SRC / 2 + dy);
  sctx.rotate(Math.sin(t * 0.16) * 0.22);
  const cur = WORDS[idx];
  sctx.fillStyle = gradWord;
  if (local < CROSSFADE) {
    const prev = WORDS[(idx + WORDS.length - 1) % WORDS.length];
    const a = local / CROSSFADE;
    sctx.globalAlpha = 1 - a;
    sctx.font = wordFont(prev);
    sctx.fillText(prev, 0, 0);
    sctx.globalAlpha = a;
    sctx.font = wordFont(cur);
    sctx.fillText(cur, 0, 0);
  } else {
    sctx.globalAlpha = 1;
    sctx.font = wordFont(cur);
    sctx.fillText(cur, 0, 0);
  }
  sctx.globalAlpha = 0.7;
  sctx.strokeStyle = '#d8ff4f';
  sctx.lineWidth = 2.5;
  sctx.strokeText(cur, 10, -10);
  sctx.restore();
  return cur;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildStars();
}

function render(t) {
  ctx.fillStyle = '#120a1e';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(stars, 0, 0, W, H);
  const cur = drawSource(t);
  const cx = W * 0.64;
  const cy = H * 0.5;
  const R = Math.min(W, H) * 0.47;
  const spin = t * SPIN;
  for (let i = 0; i < SEGS; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(spin + (i * Math.PI * 2) / SEGS);
    if (i % 2) ctx.scale(1, -1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R, -Math.PI / SEGS, Math.PI / SEGS);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(src, -SRC / 2, -SRC / 2);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(216, 255, 79, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#d8ff4f';
  ctx.fill();
  ctx.strokeStyle = '#120a1e';
  ctx.lineWidth = 3;
  ctx.stroke();
  if (cur !== shownWord) {
    shownWord = cur;
    wordOut.textContent = cur;
  }
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
requestAnimationFrame(frame);
document.fonts.ready.then(() => document.fonts.load('900 100px "Mona Sans Var"'));
