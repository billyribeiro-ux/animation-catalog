/**
 * Film gate advance: a projector gate shows numbered frames. Every cycle the shutter dips
 * twice while the claw pulls the film one sprocket pitch — the frame jumps mechanically,
 * the next numbered frame locks in crisp behind the deepest dip — and between cuts a
 * 24 Hz exposure flicker, animated grain and a ticking footage counter keep the print
 * alive. Everything is a pure function of one clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 1.6; // seconds each frame holds the gate
const SWAP_AT = 0.06; // moment inside the cycle the frame swaps (inside the first dip)
const DIPS = [
  [0.02, 0.12],
  [0.19, 0.31],
]; // shutter dip windows, in seconds into the cycle
const DIP_MAX = 0.8; // deepest opacity of the shutter dip
const PULL = [-1.5, -0.5, -1.3, 0]; // per-step vertical pull of the film, percent
const PULL_STEPS = [0, 0.1, 0.19, 0.31]; // boundaries between pull steps
const PITCH = 32; // sprocket pitch in px — the claw's travel per advance
const N = 4;
// ---------------------------------------------------------------------------------------------

const frames = [...document.querySelectorAll('[data-frame]')];
const sprockets = [...document.querySelectorAll('[data-sprockets]')];
const blink = document.querySelector('[data-blink]');
const flicker = document.querySelector('[data-flicker]');
const counterEl = document.querySelector('[data-counter]');
const tcEl = document.querySelector('[data-tc]');

const pad = (v, len = 2) => String(Math.floor(v)).padStart(len, '0');
const rnd = (n) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

function frame(now) {
  const t = now / 1000;
  const cycle = ((t % PERIOD) + PERIOD) % PERIOD;
  const idx = (((Math.floor((t - SWAP_AT) / PERIOD) % N) + N) % N);

  // shutter dip: two quick brightness cuts, deepest at the swap
  let dip = 0;
  for (const [a, b] of DIPS) {
    if (cycle >= a && cycle < b) {
      dip = Math.max(dip, Math.min(1, (cycle - a) / 0.02, (b - cycle) / 0.02));
    }
  }
  blink.style.opacity = (dip * DIP_MAX).toFixed(3);

  // mechanical pull-down: the frame jumps between fixed offsets while the shutter is cut
  let pull = PULL[PULL.length - 1];
  for (let i = PULL_STEPS.length - 1; i >= 0; i--) {
    if (cycle >= PULL_STEPS[i]) {
      pull = PULL[i];
      break;
    }
  }
  frames.forEach((el, i) => {
    el.style.opacity = i === idx ? '1' : '0';
    el.style.transform = i === idx ? `translateY(${pull.toFixed(2)}%)` : 'none';
  });

  // the sprockets travel exactly one pitch during the pull, then read as unchanged
  const feed = cycle < PULL_STEPS[1] ? -0.45 : cycle < PULL_STEPS[2] ? -0.8 : cycle < PULL_STEPS[3] ? -1 : 0;
  sprockets.forEach((s) => {
    s.style.transform = `translateY(${(PITCH * feed).toFixed(1)}px)`;
  });

  // 24 Hz exposure flicker keeps every captured frame different
  flicker.style.opacity = (0.012 + 0.022 * rnd(Math.floor(t * 24))).toFixed(3);
  counterEl.textContent = `FR ${pad(4213 + Math.floor(t * 24), 5)}`;
  const total = Math.floor(t * 24);
  tcEl.textContent = `TC 00:${pad(Math.floor(total / 1440) % 60)}:${pad(Math.floor(total / 24) % 60)}:${pad(total % 24)}`;
}

function tick(now) {
  frame(now);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
