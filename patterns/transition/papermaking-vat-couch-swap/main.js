/**
 * Papermaking vat couch swap.
 *
 * Pulp slurry pours across a mould stretched over the frame — a churning cream mass with a
 * lobed leading edge and streams running ahead of it. Once the mould is full the water drains:
 * streaks race down and the slurry sets into a wet fibre veil through which the new page
 * sharpens. Then the deckle lifts, the wet sheet couches flat, and the page is dry. The whole
 * pass ends about 1.18 s after the click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START_MS = 30; // delay after the click
const POUR_AT = 50; // the slurry starts pouring
const POUR_MS = 540; // milliseconds until the mould is full
const DECKLE_IN_AT = 200; // the mould frame seats over the slurry
const DECKLE_IN_MS = 200;
const SWAP_AT = 580; // hidden swap underneath the full mould
const DRAIN_AT = 590; // water starts racing down through the sheet
const DRAIN_MS = 420; // the slurry sets from loose water into fibres
const VEIL_AT = 700; // the fibre veil starts consolidating into the page
const VEIL_MS = 440; // ends about 1140
const LIFT_AT = 960; // the deckle lifts and the sheet couches flat
const LIFT_MS = 220;
const PULP = '#f7f2e6';
const PULP_SHADE = 'rgba(219, 206, 178, 0.16)';
const STREAK = 'rgba(146, 124, 92, 0.3)';
const STREAMS = 3; // pour streams running ahead of the leading edge
const STREAK_COUNT = 26; // drainage streaks racing down
// ----------------------------------------------------------------------------------------------

const views = {
  vat: document.querySelector('[data-view="vat"]'),
  sheet: document.querySelector('[data-view="sheet"]'),
};
const veil = document.querySelector('[data-veil]');
const deckle = document.querySelector('[data-deckle]');
const canvas = document.querySelector('[data-pulp]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let running = false;
let cur = 'vat';
let edgeBlobs = [];
let churn = [];
let pourStreams = [];
let streaks = [];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (t) => 1 - (1 - t) ** 3;

function measure() {
  W = window.innerWidth;
  H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let seed = 21;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  edgeBlobs = [];
  const n = Math.max(16, Math.round(W / 64));
  for (let i = 0; i <= n; i++) {
    edgeBlobs.push({ x: (W / n) * i, r: 26 + rand() * 30, dy: -14 + rand() * 24 });
  }
  churn = [];
  for (let i = 0; i < 9; i++) {
    churn.push({
      fx: 0.08 + rand() * 0.84,
      fy: rand(),
      rx: 60 + rand() * 130,
      ry: 26 + rand() * 60,
    });
  }
  pourStreams = [];
  for (let i = 0; i < STREAMS; i++) {
    pourStreams.push({ x: W * (0.3 + 0.2 * i) + (rand() - 0.5) * 90, w: 14 + rand() * 12 });
  }
  streaks = [];
  for (let i = 0; i < STREAK_COUNT; i++) {
    streaks.push({
      x: rand() * W,
      at: DRAIN_AT + rand() * 200,
      speed: 1900 + rand() * 1200,
      w: 3 + rand() * 4,
      len: 90 + rand() * 150,
    });
  }
}

function run() {
  if (running) return;
  running = true;
  const to = cur === 'vat' ? 'sheet' : 'vat';
  const nextEl = views[to];
  const curEl = views[cur];
  measure();
  nextEl.style.visibility = 'visible';
  nextEl.style.zIndex = '2';
  nextEl.style.transform = 'scale(1.02)';
  curEl.style.zIndex = '1';
  deckle.style.opacity = '0';
  deckle.style.transform = 'translateY(-14px)';
  let swapped = false;
  const t0 = performance.now() + START_MS;

  const frame = (now) => {
    const el = now - t0;
    if (el < 0) {
      requestAnimationFrame(frame);
      return;
    }

    // The fibre veil rises with the pour, holds while the mould is full, then consolidates.
    const rise = clamp01((el - 30) / (POUR_MS - 80));
    const fall = clamp01((el - VEIL_AT) / VEIL_MS);
    veil.style.opacity = ((1 - fall) * Math.min(1, rise * 1.12)).toFixed(3);

    // Deckle: seats over the slurry mid-pour, lifts at the end.
    const din = clamp01((el - DECKLE_IN_AT) / DECKLE_IN_MS);
    const lift = clamp01((el - LIFT_AT) / LIFT_MS);
    const liftE = lift * lift;
    deckle.style.opacity = `${((din > 0 ? 0.4 + 0.6 * outCubic(din) : 0) * (1 - liftE)).toFixed(3)}`;
    deckle.style.transform = `translateY(${(-14 + 14 * outCubic(din) - 62 * liftE).toFixed(1)}px) rotate(${(-1.3 * liftE).toFixed(2)}deg)`;

    // Couch: the wet sheet settles flat onto the mould.
    const couch = clamp01((el - LIFT_AT) / LIFT_MS);
    nextEl.style.transform = `scale(${(1.02 - 0.02 * outCubic(couch)).toFixed(4)})`;

    // Hidden swap underneath the full mould, just before the drain starts.
    if (!swapped && el >= SWAP_AT) {
      curEl.style.visibility = 'hidden';
      swapped = true;
    }

    // The slurry.
    ctx.clearRect(0, 0, W, H);
    const pp = clamp01((el - POUR_AT) / POUR_MS);
    const pourY = outCubic(pp) * (H + 70);
    const massA = 1 - clamp01((el - DRAIN_AT) / DRAIN_MS);
    if (massA > 0.01 && el >= POUR_AT) {
      const edge = Math.min(pourY - 26, H);
      ctx.globalAlpha = massA;
      ctx.fillStyle = PULP;
      ctx.fillRect(0, 0, W, Math.max(0, edge));
      // Lobed, churning leading edge.
      for (const b of edgeBlobs) {
        ctx.beginPath();
        ctx.arc(b.x, pourY - 26 + b.dy, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Tone variation inside the mass, churning as it settles.
      ctx.fillStyle = PULP_SHADE;
      for (const c of churn) {
        ctx.beginPath();
        ctx.ellipse(c.fx * W, c.fy * edge, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Streams running ahead of the edge while the vat tips out.
      if (pourY < H - 10) {
        ctx.fillStyle = 'rgba(247, 242, 230, 0.88)';
        for (const s of pourStreams) {
          ctx.beginPath();
          ctx.roundRect(s.x, pourY + 6, s.w, 90, s.w / 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    // Drainage: water streaks race down through the setting sheet.
    if (el >= DRAIN_AT) {
      ctx.fillStyle = STREAK;
      for (const s of streaks) {
        const age = el - s.at;
        if (age <= 0) continue;
        const y = (age / 1000) * s.speed;
        if (y - s.len > H) continue;
        ctx.globalAlpha = 0.8 * massA + 0.2;
        ctx.beginPath();
        ctx.roundRect(s.x, Math.max(-20, y - s.len), s.w, Math.min(s.len, y + 20), s.w / 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (el < 1180) {
      requestAnimationFrame(frame);
      return;
    }
    ctx.clearRect(0, 0, W, H);
    veil.style.opacity = '0';
    nextEl.style.transform = 'none';
    nextEl.style.zIndex = '1';
    cur = to;
    running = false;
  };
  requestAnimationFrame(frame);
}

document.querySelector('#pull-btn').addEventListener('click', run);
document.querySelector('#again-btn').addEventListener('click', run);
window.addEventListener('resize', measure);
