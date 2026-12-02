/**
 * Film burn transition: an organic analog light leak and celluloid emulsion burn sweeps
 * across a 2D canvas overlay using pre-rendered optical glow and scorch sprites stepped at
 * 24 fps, flaring bright amber-white across the splice before cooling off the sprocket edge
 * onto the incoming reel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85; // total seconds for the film burn splice
const LOBE_COUNT = 7; // overlapping glowing light-leak lobes across the frame
const BURN_INTENSITY = 1.05; // overall brightness multiplier for the overexposed core
const FLICKER_HZ = 24; // 35mm projector cadence for stepping the burn frames
const GATE_JITTER_PX = 8; // vertical splice jolt applied when the reel cuts
const RENDER_WIDTH = 400; // internal optical canvas width scaled up by CSS for soft bloom
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let width = RENDER_WIDTH;
let height = 225;
let activeIndex = 0;
let busy = false;

// Pre-render soft optical light-leak and charred emulsion sprites once at startup.
function makeSprite(stops) {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([pos, color]) => g.addColorStop(pos, color));
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return off;
}

const sprites = {
  char: makeSprite([
    [0, 'rgba(22, 5, 3, 0.92)'],
    [0.52, 'rgba(64, 12, 6, 0.58)'],
    [0.82, 'rgba(130, 24, 10, 0.18)'],
    [1, 'rgba(80, 10, 6, 0)'],
  ]),
  crimson: makeSprite([
    [0, 'rgba(255, 86, 26, 0.92)'],
    [0.42, 'rgba(196, 20, 42, 0.68)'],
    [0.75, 'rgba(110, 10, 22, 0.22)'],
    [1, 'rgba(80, 6, 16, 0)'],
  ]),
  amber: makeSprite([
    [0, 'rgba(255, 204, 68, 0.95)'],
    [0.38, 'rgba(248, 92, 16, 0.78)'],
    [0.72, 'rgba(168, 22, 14, 0.24)'],
    [1, 'rgba(120, 10, 10, 0)'],
  ]),
  gold: makeSprite([
    [0, 'rgba(255, 244, 176, 0.98)'],
    [0.34, 'rgba(255, 166, 36, 0.84)'],
    [0.68, 'rgba(220, 56, 14, 0.3)'],
    [1, 'rgba(160, 16, 12, 0)'],
  ]),
  core: makeSprite([
    [0, 'rgba(255, 253, 242, 1)'],
    [0.28, 'rgba(255, 232, 134, 0.96)'],
    [0.56, 'rgba(255, 118, 20, 0.68)'],
    [0.82, 'rgba(190, 24, 16, 0.18)'],
    [1, 'rgba(140, 12, 10, 0)'],
  ]),
};

const lobes = [
  { sx: 1.04, sy: 0.72, ex: 0.52, ey: 0.42, w: 1.15, h: 0.92, kind: 'crimson' },
  { sx: 0.92, sy: 0.18, ex: 0.42, ey: 0.58, w: 1.02, h: 1.18, kind: 'amber' },
  { sx: 0.18, sy: 0.16, ex: 0.66, ey: 0.48, w: 0.88, h: 0.72, kind: 'crimson' },
  { sx: 0.74, sy: 0.92, ex: 0.34, ey: 0.36, w: 0.96, h: 1.08, kind: 'amber' },
  { sx: 0.88, sy: 0.5, ex: 0.74, ey: 0.32, w: 0.74, h: 1.25, kind: 'gold' },
  { sx: 0.3, sy: 0.84, ex: 0.56, ey: 0.52, w: 0.84, h: 0.78, kind: 'gold' },
  { sx: 0.66, sy: 0.52, ex: 0.52, ey: 0.46, w: 0.78, h: 0.96, kind: 'core' },
].slice(0, LOBE_COUNT);

function resize() {
  const aspect = Math.max(0.5, window.innerHeight / Math.max(1, window.innerWidth));
  width = RENDER_WIDTH;
  height = Math.max(160, Math.round(RENDER_WIDTH * aspect));
  canvas.width = width;
  canvas.height = height;
}

resize();
window.addEventListener('resize', resize);

function swapView(nextIndex) {
  views.forEach((view, index) => {
    const active = index === nextIndex;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
  activeIndex = nextIndex;
}

function drawBurn(progress, tick) {
  ctx.clearRect(0, 0, width, height);
  if (progress <= 0.004 || progress >= 0.996) return;

  // Asymmetric flare: surges quickly to a blazing peak around p = 0.44, then cools gracefully.
  const peak = 0.44;
  const heatRaw =
    progress < peak
      ? Math.sin((progress / peak) * (Math.PI / 2))
      : Math.pow(Math.cos(((progress - peak) / (1 - peak)) * (Math.PI / 2)), 1.45);
  const heat = Math.min(1, heatRaw * BURN_INTENSITY);
  const flicker = 0.92 + 0.08 * Math.sin(tick * 2.1);
  const maxDim = Math.max(width, height);

  // Subtle dark scorched-celluloid edge clouds (organic, never hard-edged).
  ctx.globalAlpha = Math.min(0.68, heat * 0.68);
  ctx.drawImage(sprites.char, -width * 0.22, -height * 0.18, width * 0.9, height * 1.1);
  ctx.drawImage(sprites.char, width * 0.46, height * 0.25, width * 0.75, height * 0.95);

  // Elongated organic light-leak lobes sweeping diagonally across the frame.
  for (let i = 0; i < lobes.length; i++) {
    const lobe = lobes[i];
    const driftX = Math.sin(tick * 0.65 + i * 2.1) * 7;
    const driftY = Math.cos(tick * 0.55 + i * 1.7) * 5;
    // As the burn cools (p > peak), the remaining embers pull toward the right sprocket edge.
    const coolPull = Math.max(0, (progress - peak) / (1 - peak)) * 0.28;
    const cx = (lobe.sx + (lobe.ex - lobe.sx) * progress + coolPull) * width + driftX;
    const cy = (lobe.sy + (lobe.ey - lobe.sy) * progress) * height + driftY;
    const scale = 0.4 + 0.72 * heat;
    const dw = maxDim * lobe.w * scale;
    const dh = maxDim * lobe.h * scale;

    ctx.globalAlpha = Math.min(1, heat * flicker * (lobe.kind === 'core' ? 0.95 : 0.82));
    ctx.drawImage(sprites[lobe.kind], cx - dw / 2, cy - dh / 2, dw, dh);
  }

  // Soft vertical hot light-leak ribbons bleeding in from the right perforation edge.
  const holeCount = 5;
  const holeSpacing = height / holeCount;
  for (let h = 0; h < holeCount; h++) {
    const hy = (h + 0.5) * holeSpacing + Math.sin(tick + h) * 3;
    const hx = width * (0.96 - heat * 0.05);
    const dw = holeSpacing * (0.95 + heat * 0.85);
    const dh = holeSpacing * (1.25 + heat * 1.1);
    ctx.globalAlpha = Math.min(1, heat * 0.85 * flicker);
    ctx.drawImage(sprites.gold, hx - dw / 2, hy - dh / 2, dw, dh);
  }

  // Delicate vertical film-gate streaks near peak intensity.
  const streakAlpha = Math.max(0, (heat - 0.3) * 0.75);
  if (streakAlpha > 0.02) {
    for (let s = 0; s < 5; s++) {
      const sx = width * (0.22 + ((s * 0.17 + progress * 0.3) % 0.68));
      const sw = 8 + (s % 3) * 14;
      ctx.globalAlpha = streakAlpha * (0.35 + (s % 2) * 0.25);
      ctx.drawImage(sprites.gold, sx - sw / 2, -height * 0.1, sw, height * 1.2);
    }
  }

  ctx.globalAlpha = 1;
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;
  busy = true;

  const incoming = views[nextIndex];
  const state = { progress: 0 };
  let swapped = false;
  let lastTick = -1;

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.progress;
      const tick = Math.floor(p * DURATION * FLICKER_HZ);

      if (!swapped && p >= 0.45) {
        swapped = true;
        swapView(nextIndex);
        gsap.fromTo(
          incoming,
          { y: GATE_JITTER_PX },
          { y: 0, duration: 0.32, ease: 'power2.out', clearProps: 'transform' }
        );
      }

      if (tick !== lastTick) {
        lastTick = tick;
        drawBurn(p, tick);
      }
    },
    onComplete() {
      ctx.clearRect(0, 0, width, height);
      busy = false;
    },
  });
}

triggers.forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo((activeIndex + 1) % views.length);
  });
});
