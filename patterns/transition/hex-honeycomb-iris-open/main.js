/**
 * Hex honeycomb iris open.
 *
 * A 2D canvas honeycomb overlay built around the outgoing palette punches open hexagonal
 * cells outward in concentric rings from viewport center using destination-out compositing,
 * unveiling the live editorial view beneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3; // total seconds for all concentric hex rings to open outward
const HEX_RADIUS = 64; // circumradius of each honeycomb cell in px
const RING_SPREAD = 0.56; // fraction of total duration devoted to radial ring stagger
const CELL_OPEN_SPAN = 0.44; // fraction of total duration for one hex cell to dilate open
const EASE = 'power2.inOut';
const VEIL_THEMES = [
  { fill: '#0d1612', stroke: 'rgba(200, 178, 111, 0.5)', rim: 'rgba(232, 211, 146, 0.85)' },
  { fill: '#ebe3d4', stroke: 'rgba(158, 83, 43, 0.42)', rim: 'rgba(158, 83, 43, 0.85)' },
];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Open Honeycomb Iris', 'Return to Canopy'];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cells = [];
let maxDist = 1;
let activeIndex = 0;
let tween = null;

function buildGrid() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cx = width * 0.5;
  const cy = height * 0.5;
  const colStep = HEX_RADIUS * 1.5;
  const rowStep = HEX_RADIUS * Math.sqrt(3);
  const cols = Math.ceil(width / colStep) + 3;
  const rows = Math.ceil(height / rowStep) + 3;

  cells = [];
  maxDist = 1;
  for (let col = -1; col <= cols; col++) {
    for (let row = -1; row <= rows; row++) {
      const x = col * colStep;
      const y = row * rowStep + (col % 2 === 0 ? 0 : rowStep * 0.5);
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > maxDist) maxDist = dist;
      cells.push({ x, y, dist });
    }
  }
}

function traceHex(x, y, radius) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function renderHoneycomb(progress, theme) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  // Base honeycomb cover matching the outgoing scene.
  ctx.fillStyle = theme.fill;
  ctx.fillRect(0, 0, width, height);

  // Draw crisp lattice outlines across unopened cells.
  ctx.strokeStyle = theme.stroke;
  ctx.lineWidth = 1;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    traceHex(cell.x, cell.y, HEX_RADIUS);
    ctx.stroke();
  }

  // Punch expanding hexagonal irises outward in concentric rings from center.
  const activeRims = [];
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const ringNorm = cell.dist / maxDist;
    const local = (progress - ringNorm * RING_SPREAD) / CELL_OPEN_SPAN;
    if (local <= 0) continue;
    const clamped = Math.min(1, local);
    const eased = clamped * clamped * (3 - 2 * clamped);
    const openR = HEX_RADIUS * 1.06 * eased;
    traceHex(cell.x, cell.y, openR);
    ctx.fill();
    if (clamped < 0.96) {
      activeRims.push({ x: cell.x, y: cell.y, r: openR, alpha: 1 - clamped * 0.65 });
    }
  }

  // Luminous iris rims around actively dilating hex apertures.
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = theme.rim;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < activeRims.length; i++) {
    const rim = activeRims[i];
    ctx.globalAlpha = rim.alpha;
    traceHex(rim.x, rim.y, rim.r);
    ctx.stroke();
  }
  ctx.restore();
}

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], { zIndex: 2, autoAlpha: 1 });
  gsap.set(views[other], { zIndex: 1, autoAlpha: 0 });
  canvas.style.visibility = 'hidden';
  ctx.clearRect(0, 0, width, height);
  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-light', index === 1);
}

function openIris() {
  if (tween && tween.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];
  const theme = VEIL_THEMES[activeIndex];

  canvas.style.visibility = 'visible';
  renderHoneycomb(0, theme);

  // Immediately expose incoming view beneath the solid honeycomb canvas.
  gsap.set(outgoing, { zIndex: 1, autoAlpha: 0 });
  gsap.set(incoming, { zIndex: 2, autoAlpha: 1 });

  const state = { progress: 0 };
  tween = gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      renderHoneycomb(state.progress, theme);
    },
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-light', nextIndex === 1);
}

buildGrid();
setResting(activeIndex);
window.addEventListener('resize', buildGrid);
trigger.addEventListener('click', openIris);
