/**
 * Diagonal mask sweep: slides change under a crisp 45-degree mask. The incoming photograph
 * is clipped by the half-plane x + y >= d, and d sweeps from the far corner to nothing, so
 * a hard diagonal edge crosses the viewport and hands one slide to the next; a hairline
 * accent rides the edge while it travels. Everything is a pure function of one clock, and
 * the visible photograph drifts on a slow Ken Burns zoom between sweeps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 2.6; // seconds between the starts of successive sweeps
const SWEEP = 1.0; // seconds the diagonal takes to cross the viewport
const HOLD_SCALE = 1.03; // Ken Burns scale when a photograph is revealed
const HOLD_GROW = 0.05; // extra scale accumulated across the hold
const RISE = 24; // px the caption block rises as it enters
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const panes = [...document.querySelectorAll('[data-pane]')];
const looks = [...document.querySelectorAll('[data-look]')];
const edge = document.querySelector('[data-edge]');
const counter = document.querySelector('[data-count]');
const N = panes.length;

let W = 1;
let H = 1;
function measure() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
}
measure();
window.addEventListener('resize', measure);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (v) => 1 - (1 - v) ** 3;
const easeIn = (v) => v * v * v;
const easeInOut = (v) => (v < 0.5 ? 4 * v * v * v : 1 - ((-2 * v + 2) ** 3) / 2);

// polygon of the region x + y >= d inside a W x H rect, in percent coordinates
function diagonalClip(d) {
  if (d <= 0) return 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
  let pts;
  if (d <= H) pts = [[d, 0], [W, 0], [W, H], [0, H], [0, d]];
  else if (d <= W) pts = [[d, 0], [W, 0], [W, H], [d - H, H]];
  else pts = [[W, d - W], [W, H], [d - H, H]];
  return (
    'polygon(' +
    pts.map(([x, y]) => `${((x / W) * 100).toFixed(2)}% ${((y / H) * 100).toFixed(2)}%`).join(', ') +
    ')'
  );
}

function frame(now) {
  const t = now / 1000;
  const cycle = Math.floor(t / PERIOD);
  const local = t - cycle * PERIOD;
  const prevIdx = ((cycle % N) + N) % N;
  const idx = (prevIdx + 1) % N;
  const sweeping = local < SWEEP;
  const p = clamp01(local / SWEEP);

  panes.forEach((pane, i) => {
    const current = i === idx;
    const outgoing = i === prevIdx && sweeping;
    pane.style.opacity = current || outgoing ? '1' : '0';
    pane.style.zIndex = current ? '2' : '1';
    if (current) {
      if (sweeping) {
        const d = (1 - easeInOut(p)) * (W + H);
        pane.style.clipPath = diagonalClip(d);
      } else {
        pane.style.clipPath = 'none';
        const hold = clamp01((local - SWEEP) / (PERIOD - SWEEP));
        pane.firstElementChild.style.transform = `scale(${(HOLD_SCALE + HOLD_GROW * hold).toFixed(4)})`;
      }
    }
  });

  if (sweeping) {
    const d = (1 - easeInOut(p)) * (W + H);
    const cx = W / 2;
    const cy = H / 2;
    const off = (d - cx - cy) / 2;
    const len = Math.hypot(W, H) * 1.5;
    edge.style.opacity = p > 0.94 ? clamp01((1 - p) / 0.06).toFixed(3) : '1';
    edge.style.transform = `translate(${(cx + off - len / 2).toFixed(1)}px, ${(cy + off - 1).toFixed(1)}px) rotate(-45deg)`;
  } else {
    edge.style.opacity = '0';
  }

  const enter = easeOut(clamp01((local - SWEEP * 0.55) / 0.75));
  const exit = easeIn(clamp01((local - (PERIOD - 0.6)) / 0.6));
  looks.forEach((look, i) => {
    if (i !== idx) {
      look.style.opacity = '0';
      return;
    }
    look.style.opacity = (enter * (1 - exit)).toFixed(3);
    look.style.transform = `translateY(${((1 - enter) * RISE - exit * RISE * 0.6).toFixed(2)}px)`;
  });
  counter.textContent = String(idx + 1).padStart(2, '0');
}

function tick(now) {
  frame(now);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
