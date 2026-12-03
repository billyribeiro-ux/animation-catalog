/**
 * Spotlight cross beam wipe.
 *
 * Two diagonal spotlight beams sweep across the viewport center in an X-pattern while dual
 * diagonal clip-path bands expand cleanly behind their luminous shafts to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.55; // total seconds for the X-pattern cross-beam sweep
const BEAM_SLOPE = 0.62; // diagonal aspect slope controlling the X crossing angle
const SHAFT_GLOW_PX = 46; // width in px of each luminous spotlight rim shaft
const EXPAND_POWER = 2.45; // exponential curve keeping the X-pattern crisp through mid-flight
const EASE = 'sine.inOut';
const BEAM_TINTS = [
  ['rgba(126, 224, 255, 0.95)', 'rgba(255, 250, 232, 0.98)'],
  ['rgba(246, 182, 104, 0.95)', 'rgba(255, 248, 232, 0.98)'],
];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const xLayer = document.querySelector('[data-xlayer]');
const bandEls = [...document.querySelectorAll('[data-band]')];
const canvas = document.querySelector('[data-beams]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Fire Cross Beams', 'Return to Cue 01'];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let activeIndex = 0;
let tween = null;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], { zIndex: 2, autoAlpha: 1 });
  gsap.set(views[other], { zIndex: 1, autoAlpha: 0 });
  xLayer.style.visibility = 'hidden';
  bandEls.forEach((el) => {
    el.innerHTML = '';
    el.style.clipPath = 'none';
  });
  ctx.clearRect(0, 0, width, height);
  triggerLabel.textContent = LABELS[index];
}

// Compute a diagonal band centered on a line passing through (50%, 50%) with normal (+1, +slope) or (+1, -slope).
function bandPolygon(sign, halfSpanPct) {
  const s = sign * BEAM_SLOPE * 50;
  const cx = 50;
  // Top (y=0) center x = cx - s, Bottom (y=100) center x = cx + s
  const topLeft = cx - s - halfSpanPct;
  const topRight = cx - s + halfSpanPct;
  const botRight = cx + s + halfSpanPct;
  const botLeft = cx + s - halfSpanPct;
  return {
    clip: `polygon(${topLeft.toFixed(2)}% 0%, ${topRight.toFixed(2)}% 0%, ${botRight.toFixed(2)}% 100%, ${botLeft.toFixed(2)}% 100%)`,
    edges: [
      [(topLeft / 100) * width, 0, (botLeft / 100) * width, height],
      [(topRight / 100) * width, 0, (botRight / 100) * width, height],
    ],
  };
}

function strokeBeamEdge(x1, y1, x2, y2, outerColor, coreColor, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  // Wide volumetric light halo along the sweeping edge.
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = SHAFT_GLOW_PX;
  ctx.globalAlpha = alpha * 0.22;
  ctx.stroke();

  // Mid beam glow.
  ctx.lineWidth = SHAFT_GLOW_PX * 0.36;
  ctx.globalAlpha = alpha * 0.48;
  ctx.stroke();

  // Crisp hot spotlight core line.
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 2.6;
  ctx.globalAlpha = alpha * 0.95;
  ctx.stroke();
  ctx.restore();
}

function renderCrossBeams(progress, tints) {
  // Nonlinear expansion keeps the crossed X-beams unmistakable through mid-flight before clearing corners.
  const halfSpanA = progress <= 0 ? 0 : Math.min(115, 2.5 + Math.pow(progress, EXPAND_POWER) * 114);
  const progressB = Math.max(0, Math.min(1, (progress - 0.06) / 0.94));
  const halfSpanB = progressB <= 0 ? 0 : Math.min(115, 2.5 + Math.pow(progressB, EXPAND_POWER) * 114);

  const polyA = bandPolygon(1, halfSpanA);
  const polyB = bandPolygon(-1, halfSpanB);

  bandEls[0].style.clipPath = polyA.clip;
  bandEls[1].style.clipPath = polyB.clip;

  ctx.clearRect(0, 0, width, height);
  const alphaA = Math.sin(Math.min(1, progress) * Math.PI);
  const alphaB = Math.sin(progressB * Math.PI);

  if (alphaA > 0.02) {
    polyA.edges.forEach(([x1, y1, x2, y2]) => {
      strokeBeamEdge(x1, y1, x2, y2, tints[0], tints[1], alphaA);
    });
  }
  if (alphaB > 0.02) {
    polyB.edges.forEach(([x1, y1, x2, y2]) => {
      strokeBeamEdge(x1, y1, x2, y2, tints[0], tints[1], alphaB);
    });
  }

  // Luminous flare where the two diagonal beams intersect at the X-hub.
  const hubAlpha = Math.sin(progress * Math.PI) * (1 - progress * 0.35);
  if (hubAlpha > 0.03) {
    const r = Math.min(width, height) * (0.16 + 0.14 * progress);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.5, 0, width * 0.5, height * 0.5, r);
    grad.addColorStop(0, tints[1]);
    grad.addColorStop(0.35, tints[0]);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = hubAlpha * 0.55;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function fireBeams() {
  if (tween && tween.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];
  const tints = BEAM_TINTS[activeIndex];

  bandEls.forEach((band) => {
    band.innerHTML = '';
    const clone = incoming.cloneNode(true);
    clone.removeAttribute('data-view');
    clone.style.opacity = '1';
    clone.style.visibility = 'visible';
    band.appendChild(clone);
  });

  gsap.set(outgoing, { zIndex: 2, autoAlpha: 1 });
  gsap.set(incoming, { zIndex: 1, autoAlpha: 0 });
  xLayer.style.visibility = 'visible';

  const state = { progress: 0 };
  renderCrossBeams(0, tints);

  tween = gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      renderCrossBeams(state.progress, tints);
    },
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  triggerLabel.textContent = LABELS[nextIndex];
}

resize();
setResting(activeIndex);
window.addEventListener('resize', resize);
trigger.addEventListener('click', fireBeams);
