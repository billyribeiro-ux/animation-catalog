/**
 * Accordion strip expand: five vertical image strips rest narrow while each strip smoothly
 * expands in turn on a wall-clock cycle to reveal its full photographic composition. Hovering
 * or clicking any strip focuses it immediately for interactive browsing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REST_FLEX = 0.55; // flex-grow share of a resting narrow strip
const ACTIVE_FLEX = 4.6; // flex-grow share of the expanded strip
const STRIP_INTERVAL = 1.3; // seconds before advancing to the next strip
const TRANSITION_SHARE = 0.52; // fraction of each interval spent smoothly morphing widths
const REST_SCALE = 1.14; // subtle crop magnification when a strip is collapsed
// ---------------------------------------------------------------------------------------------

const strips = [...document.querySelectorAll('[data-strip]')];
const images = strips.map((el) => el.querySelector('img'));
const captions = strips.map((el) => el.querySelector('.strip-caption'));
const counterEl = document.querySelector('[data-counter]');
const count = strips.length;

let manualIndex = -1;
const weights = strips.map((_, i) => (i === 0 ? 1 : 0));
const startMs = performance.now();

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

strips.forEach((strip, index) => {
  strip.addEventListener('pointerenter', () => {
    manualIndex = index;
  });
  strip.addEventListener('click', () => {
    manualIndex = index;
  });
});

document.querySelector('[data-strips]').addEventListener('pointerleave', () => {
  manualIndex = -1;
});

function applyWeights(activeIdx) {
  for (let i = 0; i < count; i++) {
    const w = weights[i];
    const flex = REST_FLEX + (ACTIVE_FLEX - REST_FLEX) * w;
    strips[i].style.flexGrow = flex.toFixed(4);

    const scale = REST_SCALE + (1 - REST_SCALE) * w;
    const sat = 0.62 + 0.44 * w;
    const bright = 0.72 + 0.28 * w;
    images[i].style.transform = `scale(${scale.toFixed(4)})`;
    images[i].style.filter = `saturate(${sat.toFixed(3)}) brightness(${bright.toFixed(3)})`;

    const capAlpha = Math.max(0, (w - 0.42) / 0.58);
    captions[i].style.opacity = capAlpha.toFixed(3);
    captions[i].style.transform = `translate3d(0, ${((1 - capAlpha) * 14).toFixed(1)}px, 0)`;
  }
  counterEl.textContent = `${String(activeIdx + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
}

let lastMs = startMs;

function frame(nowMs) {
  const dt = Math.min(0.1, (nowMs - lastMs) / 1000);
  lastMs = nowMs;

  let activeIdx = 0;

  if (manualIndex >= 0) {
    activeIdx = manualIndex;
    const lerpRate = 1 - Math.exp(-dt * 8);
    for (let i = 0; i < count; i++) {
      const target = i === manualIndex ? 1 : 0;
      weights[i] += (target - weights[i]) * lerpRate;
    }
  } else {
    // Pure wall-clock choreography so every capture reflects real elapsed time.
    const elapsed = (nowMs - startMs) / 1000;
    const cyclePos = (elapsed / STRIP_INTERVAL) % count;
    const current = Math.floor(cyclePos);
    const next = (current + 1) % count;
    const local = cyclePos - current;

    // Hold current strip cleanly, then morph smoothly into the next strip.
    const morphStart = 1 - TRANSITION_SHARE;
    const morph = local > morphStart ? easeInOutCubic((local - morphStart) / TRANSITION_SHARE) : 0;

    for (let i = 0; i < count; i++) {
      if (i === current) weights[i] = 1 - morph;
      else if (i === next) weights[i] = morph;
      else weights[i] = 0;
    }
    activeIdx = morph > 0.5 ? next : current;
  }

  applyWeights(activeIdx);
  requestAnimationFrame(frame);
}

// Render initial frame synchronously.
applyWeights(0);
requestAnimationFrame(frame);
