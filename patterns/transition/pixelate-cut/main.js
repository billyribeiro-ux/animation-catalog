/**
 * Pixelate cut view transition.
 *
 * Captures both views into compact offscreen canvases (preserving exact element bounds,
 * typography blocks and cover-fitted artwork), then steps down to coarse square pixels via
 * nearest-neighbor resampling, swaps views at peak pixelation, and refines back to sharp DOM.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.04; // total seconds for the pixelation cut
const MAX_BLOCK = 38; // largest square pixel cell size (in CSS px) at the midpoint
const MIN_BLOCK = 2; // finest pixel cell size at start and finish
const STEPS = 12; // quantized resolution steps from sharp to coarse and back
const BUFFER_W = 640; // offscreen raster width (height follows viewport aspect)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const button = document.querySelector('[data-switch]');
const label = document.querySelector('[data-label]');
const labels = ['Pixelate To 02', 'Pixelate To 01'];

const VIEW_THEMES = [
  { bg: '#f3f1eb', ink: '#16181d', muted: '#444955', accent: '#e14424', rule: '#16181d' },
  { bg: '#122147', ink: '#f4f6fc', muted: '#b7c5e3', accent: '#f5c451', rule: 'rgba(244,246,252,0.3)' },
];

const snapshots = [document.createElement('canvas'), document.createElement('canvas')];
const scratch = document.createElement('canvas');
const scratchCtx = scratch.getContext('2d');

let active = 0;
let busy = false;
let viewW = window.innerWidth;
let viewH = window.innerHeight;
let bufH = 360;

gsap.set(views[0], { autoAlpha: 1, zIndex: 2 });
gsap.set(views[1], { autoAlpha: 0, zIndex: 1 });

function drawCover(targetCtx, img, x, y, w, h) {
  if (!img || !img.naturalWidth) return;
  const ir = img.naturalWidth / img.naturalHeight;
  const br = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (ir > br) {
    sw = img.naturalHeight * br;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / br;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function snapshotView(index) {
  const view = views[index];
  const theme = VIEW_THEMES[index];
  const snap = snapshots[index];
  snap.width = BUFFER_W;
  snap.height = bufH;
  const sctx = snap.getContext('2d');
  const sx = BUFFER_W / Math.max(1, viewW);
  const sy = bufH / Math.max(1, viewH);

  sctx.fillStyle = theme.bg;
  sctx.fillRect(0, 0, BUFFER_W, bufH);

  const img = view.querySelector('.artwork img');
  const artRect = view.querySelector('.artwork').getBoundingClientRect();
  drawCover(sctx, img, artRect.left * sx, artRect.top * sy, artRect.width * sx, artRect.height * sy);
  sctx.strokeStyle = theme.rule;
  sctx.lineWidth = 2;
  sctx.strokeRect(artRect.left * sx, artRect.top * sy, artRect.width * sx, artRect.height * sy);

  const tagRect = view.querySelector('.tag').getBoundingClientRect();
  sctx.fillStyle = theme.accent;
  sctx.fillRect(tagRect.left * sx, tagRect.top * sy, tagRect.width * sx, tagRect.height * sy);

  const h1 = view.querySelector('h1');
  const h1Rect = h1.getBoundingClientRect();
  // Read text nodes directly because innerText returns empty on visibility:hidden views.
  const h1Lines = [];
  let currentLine = '';
  h1.childNodes.forEach((node) => {
    if (node.nodeName === 'BR') {
      h1Lines.push(currentLine.trim());
      currentLine = '';
    } else {
      currentLine += node.textContent || '';
    }
  });
  if (currentLine.trim()) h1Lines.push(currentLine.trim());
  const fontSize = Math.round(parseFloat(getComputedStyle(h1).fontSize) * sy);
  sctx.fillStyle = theme.ink;
  sctx.font = `800 ${fontSize}px Inter, system-ui, sans-serif`;
  sctx.textBaseline = 'top';
  h1Lines.forEach((line, i) => {
    sctx.fillText(line, h1Rect.left * sx, h1Rect.top * sy + i * fontSize * 0.94);
  });

  const ledeRect = view.querySelector('.lede').getBoundingClientRect();
  sctx.fillStyle = theme.muted;
  for (let row = 0; row < 3; row++) {
    const rw = ledeRect.width * sx * (row === 2 ? 0.72 : 0.96);
    sctx.fillRect(ledeRect.left * sx, ledeRect.top * sy + row * 12, rw, 5);
  }

  const metaRect = view.querySelector('.grid-meta').getBoundingClientRect();
  sctx.fillStyle = theme.rule;
  sctx.fillRect(metaRect.left * sx, metaRect.top * sy, metaRect.width * sx, 2);
  sctx.fillStyle = theme.ink;
  for (let col = 0; col < 3; col++) {
    sctx.fillRect(metaRect.left * sx + col * 82, metaRect.top * sy + 14, 52, 8);
  }
}

function resize() {
  viewW = Math.max(1, stage.clientWidth);
  viewH = Math.max(1, stage.clientHeight);
  bufH = Math.max(180, Math.round((BUFFER_W * viewH) / viewW));
  canvas.width = BUFFER_W;
  canvas.height = bufH;
}

function renderPixelated(sourceSnap, blockCssPx) {
  const blockBuf = Math.max(1, (blockCssPx * BUFFER_W) / Math.max(1, viewW));
  const cols = Math.max(8, Math.round(BUFFER_W / blockBuf));
  const rows = Math.max(5, Math.round(bufH / blockBuf));

  scratch.width = cols;
  scratch.height = rows;
  scratchCtx.imageSmoothingEnabled = true;
  scratchCtx.drawImage(sourceSnap, 0, 0, cols, rows);

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, BUFFER_W, bufH);
  ctx.drawImage(scratch, 0, 0, cols, rows, 0, 0, BUFFER_W, bufH);
}

function pixelateCut(next) {
  if (busy || next === active) return;
  busy = true;

  resize();
  snapshotView(active);
  snapshotView(next);

  const outgoing = views[active];
  const incoming = views[next];
  const state = { t: 0 };

  gsap.set(canvas, { autoAlpha: 1 });
  stage.classList.toggle('is-indigo', next === 1);
  label.textContent = labels[next];

  gsap.to(state, {
    t: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.t;
      const showingNext = p >= 0.5;
      const halfNorm = showingNext ? (1 - p) * 2 : p * 2;
      const quantized = Math.round(halfNorm * STEPS) / STEPS;
      const eased = quantized * quantized;
      const block = MIN_BLOCK + (MAX_BLOCK - MIN_BLOCK) * eased;

      if (showingNext && outgoing.style.visibility !== 'hidden') {
        gsap.set(outgoing, { autoAlpha: 0, zIndex: 1 });
        outgoing.setAttribute('aria-hidden', 'true');
        gsap.set(incoming, { autoAlpha: 1, zIndex: 2 });
        incoming.removeAttribute('aria-hidden');
      }
      renderPixelated(snapshots[showingNext ? next : active], block);
    },
    onComplete() {
      gsap.set(incoming, { autoAlpha: 1, zIndex: 2 });
      incoming.removeAttribute('aria-hidden');
      gsap.set(outgoing, { autoAlpha: 0, zIndex: 1 });
      outgoing.setAttribute('aria-hidden', 'true');
      gsap.set(canvas, { autoAlpha: 0 });
      active = next;
      busy = false;
    },
  });
}

resize();
window.addEventListener('resize', resize);
button.addEventListener('click', () => pixelateCut(1 - active));
