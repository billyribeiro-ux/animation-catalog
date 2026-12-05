/**
 * Hex honeycomb wipe transition.
 *
 * A canvas field of flat-top hexagons scales up from left to right to mask the viewport,
 * swaps the active scene once the screen is veiled, and scales away left to right to expose
 * the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.15; // total transition seconds (cover + swap + uncover)
const HEX_RADIUS = 56; // px radius of each hexagon cell at 1280x720
const WAVE_SPREAD = 0.42; // share of each phase spent sweeping left to right
const OVERLAP_SCALE = 1.07; // slight overscale so neighbouring hexes seal cleanly
const FILL_PALETTE = ['#151820', '#1c202a', '#242936', '#181c24'];
const STROKE_COLOR = 'rgba(230, 169, 92, 0.45)';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-hex]');
const ctx = canvas.getContext('2d');
const button = document.querySelector('[data-transition-btn]');
const btnLabel = document.querySelector('[data-btn-label]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let cells = [];
let activeIndex = 0;
let busy = false;
const state = { progress: 0 };

function buildGrid() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const radius = HEX_RADIUS * Math.max(0.75, Math.min(1.25, width / 1280));
  const stepX = radius * 1.5;
  const stepY = radius * Math.sqrt(3);
  const cols = Math.ceil(width / stepX) + 2;
  const rows = Math.ceil(height / stepY) + 2;

  cells = [];
  for (let col = -1; col < cols; col++) {
    for (let row = -1; row < rows; row++) {
      const cx = col * stepX;
      const cy = row * stepY + (col & 1 ? stepY * 0.5 : 0);
      const normX = Math.max(0, Math.min(1, cx / width));
      const jitter = ((col * 17 + row * 31) % 7) * 0.012;
      const color = FILL_PALETTE[Math.abs(col * 3 + row * 5) % FILL_PALETTE.length];
      cells.push({ cx, cy, radius, normX, jitter, color });
    }
  }
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function easeInCubic(t) {
  return t ** 3;
}

function drawHex(cx, cy, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = STROKE_COLOR;
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

function render(progress) {
  ctx.clearRect(0, 0, width, height);
  if (progress <= 0 || progress >= 1) return;

  const cellSpan = 1 - WAVE_SPREAD;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const delay = Math.min(WAVE_SPREAD, cell.normX * WAVE_SPREAD + cell.jitter);
    let scale = 0;

    if (progress < 0.5) {
      const phase = progress / 0.5;
      const local = Math.max(0, Math.min(1, (phase - delay) / cellSpan));
      scale = easeOutCubic(local) * OVERLAP_SCALE;
    } else {
      const phase = (progress - 0.5) / 0.5;
      const local = Math.max(0, Math.min(1, (phase - delay) / cellSpan));
      scale = (1 - easeInCubic(local)) * OVERLAP_SCALE;
    }

    if (scale > 0.015) {
      drawHex(cell.cx, cell.cy, cell.radius * scale, cell.color);
    }
  }
}

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  btnLabel.textContent = activeIndex === 0 ? 'Next Chapter · 02' : 'Return · 01';
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % views.length;
  let swapped = false;
  state.progress = 0;

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      if (!swapped && state.progress >= 0.5) {
        swapped = true;
        swapView(nextIndex);
      }
      render(state.progress);
    },
    onComplete() {
      state.progress = 0;
      render(0);
      busy = false;
    },
  });
}

buildGrid();
window.addEventListener('resize', () => {
  buildGrid();
  render(state.progress);
});
button.addEventListener('click', runTransition);
