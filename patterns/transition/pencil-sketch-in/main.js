/**
 * Pencil sketch-in transition.
 *
 * Outgoing content lifts back to drafting vellum while GSAP DrawSVGPlugin sketches architectural
 * construction guides and overshot bounding frames, a 2D canvas draws image-derived graphite
 * contours and angled cross-hatching inside the incoming plate, and outlined typography fills
 * smoothly into full ink and color.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.44; // seconds for the full pencil sketch-in transition
const SAMPLE_W = 88; // offscreen width used to extract edge contours and hatch density
const SAMPLE_H = 58; // offscreen height used to extract edge contours and hatch density
const OVERSHOOT = 26; // px architectural drafting overshoot past frame corners
const HATCH_ANGLE = -0.74; // radians (~-42 deg) for primary graphite cross-hatching
const INK_FILL_START = 0.68; // progress where full-color artwork and solid ink wash in
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const svg = document.querySelector('[data-svg]');

const offCanvas = document.createElement('canvas');
offCanvas.width = SAMPLE_W;
offCanvas.height = SAMPLE_H;
const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const LABELS = ['Sketch Sheet 02', 'Sketch Sheet 01'];

let width = window.innerWidth;
let height = window.innerHeight;
let current = 0;
let outIndex = 0;
let inIndex = 1;
let animating = false;
let startTime = 0;
let sketchStrokes = [];
let drawTimeline = null;

function hash(n) {
  const s = Math.sin(n * 137.3 + 41.9) * 43758.5453;
  return s - Math.floor(s);
}

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
}

function drawCover(targetCtx, img, w, h) {
  if (!img.complete || !img.naturalWidth) return;
  const imgR = img.naturalWidth / img.naturalHeight;
  const boxR = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgR > boxR) {
    sw = img.naturalHeight * boxR;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxR;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function buildSketchStrokes(view) {
  const plateEl = view.querySelector('.plate');
  const img = plateEl.querySelector('img');
  const rect = plateEl.getBoundingClientRect();

  offCtx.fillStyle = '#ddd6c7';
  offCtx.fillRect(0, 0, SAMPLE_W, SAMPLE_H);
  drawCover(offCtx, img, SAMPLE_W, SAMPLE_H);

  const pixels = offCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
  const luma = new Float32Array(SAMPLE_W * SAMPLE_H);
  for (let i = 0; i < SAMPLE_W * SAMPLE_H; i++) {
    luma[i] = (pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114) / 255;
  }

  const strokes = [];
  const stepX = rect.width / SAMPLE_W;
  const stepY = rect.height / SAMPLE_H;

  for (let y = 2; y < SAMPLE_H - 2; y += 2) {
    for (let x = 2; x < SAMPLE_W - 2; x += 2) {
      const idx = y * SAMPLE_W + x;
      const gx = luma[idx + 1] - luma[idx - 1];
      const gy = luma[idx + SAMPLE_W] - luma[idx - SAMPLE_W];
      const edge = Math.hypot(gx, gy);
      const lum = luma[idx];
      const seed = y * 97 + x * 13 + inIndex * 503;
      const h1 = hash(seed);
      const h2 = hash(seed + 19.7);

      const px = rect.left + (x + 0.5) * stepX;
      const py = rect.top + (y + 0.5) * stepY;

      // Contour strokes follow real detected artwork edges.
      if (edge > 0.085) {
        const tangent = Math.atan2(gy, gx) + Math.PI * 0.5;
        const len = (10 + edge * 36) * (0.75 + h1 * 0.6);
        const dx = Math.cos(tangent) * len * 0.5;
        const dy = Math.sin(tangent) * len * 0.5;
        strokes.push({
          x1: px - dx,
          y1: py - dy,
          x2: px + dx,
          y2: py + dy,
          order: (x / SAMPLE_W) * 0.55 + (y / SAMPLE_H) * 0.35 + h2 * 0.1,
          width: 1.1 + edge * 2.2,
          tone: 'rgba(28, 27, 23, 0.72)',
        });
      }

      // Diagonal graphite cross-hatching builds shading in mid and dark tonal zones.
      if (lum < 0.72 && h1 < 0.62) {
        const len = 14 + (1 - lum) * 26;
        const ang = HATCH_ANGLE + (h2 - 0.5) * 0.14;
        const dx = Math.cos(ang) * len * 0.5;
        const dy = Math.sin(ang) * len * 0.5;
        strokes.push({
          x1: px - dx,
          y1: py - dy,
          x2: px + dx,
          y2: py + dy,
          order: 0.14 + (x / SAMPLE_W) * 0.42 + (y / SAMPLE_H) * 0.34 + h1 * 0.1,
          width: 0.85 + (1 - lum) * 0.9,
          tone: `rgba(42, 40, 35, ${(0.24 + (1 - lum) * 0.36).toFixed(2)})`,
        });

        // Deeper shadows receive secondary opposing cross-hatch strokes.
        if (lum < 0.36 && h2 < 0.52) {
          const crossAng = -HATCH_ANGLE + (h1 - 0.5) * 0.14;
          const cdx = Math.cos(crossAng) * len * 0.44;
          const cdy = Math.sin(crossAng) * len * 0.44;
          strokes.push({
            x1: px - cdx,
            y1: py - cdy,
            x2: px + cdx,
            y2: py + cdy,
            order: 0.24 + (y / SAMPLE_H) * 0.5 + h2 * 0.16,
            width: 0.9,
            tone: 'rgba(26, 25, 21, 0.42)',
          });
        }
      }
    }
  }

  strokes.sort((a, b) => a.order - b.order);
  return strokes;
}

function buildDraftingSvg(view) {
  svg.replaceChildren();
  const plate = view.querySelector('.plate').getBoundingClientRect();
  const head = view.querySelector('h1').getBoundingClientRect();
  const copy = view.querySelector('.copy').getBoundingClientRect();
  const accentColor = inIndex === 1 ? '#214e6b' : '#b44a27';

  const makeLine = (x1, y1, x2, y2, stroke, strokeWidth, opacity) => {
    const el = document.createElementNS(SVG_NS, 'line');
    el.setAttribute('x1', x1.toFixed(1));
    el.setAttribute('y1', y1.toFixed(1));
    el.setAttribute('x2', x2.toFixed(1));
    el.setAttribute('y2', y2.toFixed(1));
    el.setAttribute('stroke', stroke);
    el.setAttribute('stroke-width', String(strokeWidth));
    el.setAttribute('stroke-linecap', 'round');
    el.setAttribute('opacity', String(opacity));
    svg.appendChild(el);
    return el;
  };

  // Light 2H construction guidelines spanning the page margins and plate diagonals.
  const guides = [
    makeLine(plate.left - OVERSHOOT * 2, plate.top, plate.right + OVERSHOOT * 2, plate.top, '#6b665c', 1, 0.55),
    makeLine(plate.left - OVERSHOOT * 2, plate.bottom, plate.right + OVERSHOOT * 2, plate.bottom, '#6b665c', 1, 0.55),
    makeLine(plate.left, plate.top - OVERSHOOT * 2, plate.left, plate.bottom + OVERSHOOT * 2, '#6b665c', 1, 0.55),
    makeLine(plate.right, plate.top - OVERSHOOT * 2, plate.right, plate.bottom + OVERSHOOT * 2, '#6b665c', 1, 0.55),
    makeLine(plate.left, plate.top, plate.right, plate.bottom, '#8a8478', 0.9, 0.42),
    makeLine(plate.right, plate.top, plate.left, plate.bottom, '#8a8478', 0.9, 0.42),
    makeLine(copy.left - 24, head.top, copy.right + 16, head.top, '#7c776c', 0.9, 0.5),
    makeLine(copy.left - 24, head.bottom + 8, copy.right + 16, head.bottom + 8, accentColor, 1.4, 0.72),
    makeLine(copy.left, copy.top - 22, copy.left, copy.bottom + 24, '#7c776c', 0.9, 0.48),
  ];

  // Double-pass 2B graphite border frame around the artwork plate.
  const framePaths = [
    makeLine(plate.left - OVERSHOOT, plate.top - 1.5, plate.right + OVERSHOOT, plate.top + 1, '#1d1c18', 2.2, 0.88),
    makeLine(plate.right + 1.5, plate.top - OVERSHOOT, plate.right - 1, plate.bottom + OVERSHOOT, '#1d1c18', 2.2, 0.88),
    makeLine(plate.right + OVERSHOOT, plate.bottom + 1.5, plate.left - OVERSHOOT, plate.bottom - 1, '#1d1c18', 2.2, 0.88),
    makeLine(plate.left - 1.5, plate.bottom + OVERSHOOT, plate.left + 1, plate.top - OVERSHOOT, '#1d1c18', 2.2, 0.88),
  ];

  // Circular compass arc across the plate corner for true architectural draft flair.
  const arc = document.createElementNS(SVG_NS, 'circle');
  const cx = plate.left + plate.width * 0.5;
  const cy = plate.top + plate.height * 0.5;
  const rad = Math.min(plate.width, plate.height) * 0.36;
  arc.setAttribute('cx', cx.toFixed(1));
  arc.setAttribute('cy', cy.toFixed(1));
  arc.setAttribute('r', rad.toFixed(1));
  arc.setAttribute('fill', 'none');
  arc.setAttribute('stroke', accentColor);
  arc.setAttribute('stroke-width', '1.3');
  arc.setAttribute('opacity', '0.62');
  svg.appendChild(arc);

  if (drawTimeline) drawTimeline.kill();
  const tl = gsap.timeline({ paused: true });
  gsap.set([...guides, ...framePaths, arc], { drawSVG: '0%' });

  tl.to(guides, { drawSVG: '100%', duration: 0.34, stagger: 0.02, ease: 'power2.out' }, 0.06);
  tl.to(framePaths, { drawSVG: '100%', duration: 0.38, stagger: 0.04, ease: 'power2.inOut' }, 0.14);
  tl.to(arc, { drawSVG: '100%', duration: 0.42, ease: 'power1.inOut' }, 0.22);
  tl.to([...guides, ...framePaths, arc], { opacity: 0, duration: 0.24, ease: 'power2.in' }, 0.74);

  return tl;
}

function drawPencilTip(x, y, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(-0.68);

  // Wooden pencil cone & dark graphite lead nib actively sketching.
  ctx.fillStyle = '#e0c69b';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(22, -6);
  ctx.lineTo(22, 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1f1d19';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(8, -2.4);
  ctx.lineTo(8, 2.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2d3a36';
  ctx.fillRect(22, -6.2, 68, 12.4);
  ctx.fillStyle = '#c89b52';
  ctx.fillRect(22, -1.5, 68, 3);
  ctx.restore();
}

function finishTransition() {
  const outgoing = views[outIndex];
  const incoming = views[inIndex];
  outgoing.classList.remove('is-active');
  outgoing.style.opacity = '';

  incoming.classList.remove('is-sketching');
  incoming.classList.add('is-active');
  incoming.style.opacity = '';
  incoming.querySelector('.plate img').style.opacity = '';
  incoming.querySelector('.plate-label').style.opacity = '';
  incoming.querySelector('.copy').style.clipPath = '';
  incoming.querySelector('.lede').style.opacity = '';
  incoming.querySelector('.notes').style.opacity = '';

  ctx.clearRect(0, 0, width, height);
  svg.replaceChildren();
  current = inIndex;
  animating = false;
}

function renderFrame(now) {
  if (!animating) return;
  const elapsed = (now - startTime) / 1000;
  const progress = Math.min(1, Math.max(0, elapsed / DURATION));

  const outgoing = views[outIndex];
  const incoming = views[inIndex];
  const inImg = incoming.querySelector('.plate img');
  const inLabel = incoming.querySelector('.plate-label');
  const inCopy = incoming.querySelector('.copy');
  const inLede = incoming.querySelector('.lede');
  const inNotes = incoming.querySelector('.notes');

  // Outgoing view lifts off the drafting sheet in the first quarter.
  const outFade = Math.max(0, 1 - progress / 0.24);
  outgoing.style.opacity = outFade.toFixed(3);

  // Seek DrawSVG timeline synchronously from wall clock so software Chrome stays dead-on.
  if (drawTimeline) drawTimeline.progress(progress);

  // Incoming DOM appears first as sketched wireframe outline typography, then fills with ink & color.
  const copySweep = Math.min(1, Math.max(0, (progress - 0.22) / 0.44));
  const inkWash = Math.min(1, Math.max(0, (progress - INK_FILL_START) / (1 - INK_FILL_START)));
  const smoothWash = inkWash * inkWash * (3 - 2 * inkWash);

  incoming.style.opacity = progress > 0.16 ? '1' : '0';
  incoming.classList.toggle('is-sketching', progress < INK_FILL_START + 0.1);
  inCopy.style.clipPath = `inset(0 ${((1 - copySweep) * 100).toFixed(1)}% 0 0)`;
  inLede.style.opacity = Math.min(1, Math.max(0, (progress - 0.44) / 0.34)).toFixed(3);
  inNotes.style.opacity = smoothWash.toFixed(3);
  inImg.style.opacity = smoothWash.toFixed(3);
  inLabel.style.opacity = smoothWash.toFixed(3);

  // Render progressive graphite contour and cross-hatching strokes on the 2D canvas.
  ctx.clearRect(0, 0, width, height);
  const sketchProgress = Math.min(1, Math.max(0, (progress - 0.12) / 0.64));
  const sketchFade = 1 - Math.max(0, (progress - 0.72) / 0.26);

  if (sketchProgress > 0 && sketchFade > 0.01) {
    const count = Math.floor(sketchProgress * sketchStrokes.length);
    ctx.lineCap = 'round';
    let lastX = 0;
    let lastY = 0;

    for (let i = 0; i < count; i++) {
      const s = sketchStrokes[i];
      ctx.globalAlpha = sketchFade;
      ctx.strokeStyle = s.tone;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      lastX = s.x2;
      lastY = s.y2;
    }

    if (count > 0 && sketchProgress < 0.98) {
      drawPencilTip(lastX, lastY, Math.min(1, sketchFade * 1.15));
    }
    ctx.globalAlpha = 1;
  }

  if (progress >= 1) {
    finishTransition();
  } else {
    requestAnimationFrame(renderFrame);
  }
}

function triggerTransition() {
  if (animating) return;
  outIndex = current;
  inIndex = (current + 1) % views.length;

  sketchStrokes = buildSketchStrokes(views[inIndex]);
  drawTimeline = buildDraftingSvg(views[inIndex]);
  triggerLabel.textContent = LABELS[inIndex];

  animating = true;
  startTime = performance.now();
  renderFrame(startTime);
  requestAnimationFrame(renderFrame);
}

resize();
window.addEventListener('resize', resize);
trigger.addEventListener('click', triggerTransition);
