/**
 * Gravity Drop Char Bounce.
 * Individual letters split via SplitText drop from above into calibrated baseline slots with
 * analytical parabolic free-fall, damped elastic bounces, contact squash, and floor shadows.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DROP_HEIGHT = 270; // vertical drop distance in pixels above the baseline
const CHAR_DURATION = 1.42; // seconds for one letter to fall and finish all bounces
const STAGGER = 0.13; // seconds between successive character releases
const RESTITUTION = 0.46; // bounce height ratio (e); lower damps faster
const SQUASH = 0.16; // contact squash magnitude at touchdown
const HOLD = 0.48; // seconds all letters rest cleanly on the baseline
const EXIT_DURATION = 0.52; // seconds to clear through the floor before next wave
const WARMUP = 0.58; // seconds offset at load so letters are immediately mid-drop
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const baselineWrap = document.querySelector('[data-baseline-wrap]');
const shadowsLayer = document.querySelector('[data-shadows]');
const progressEl = document.querySelector('[data-progress]');
const phaseEl = document.querySelector('[data-phase]');
const landedEl = document.querySelector('[data-landed]');

// Precompute bounce segment boundaries for analytical gravity parabola with coefficient e.
const e = RESTITUTION;
const t0 = 1 / (1 + (2 * e) / (1 - e));
const t1 = t0 + 2 * e * t0;
const t2 = t1 + 2 * e * e * t0;
const t3 = t2 + 2 * e * e * e * t0;

function bouncePhysics(u) {
  if (u <= 0) return { h: 1, squash: 0 };
  if (u < t0) {
    const f = u / t0;
    return { h: 1 - f * f, squash: 0 };
  }
  if (u < t1) {
    const half = e * t0;
    const mid = t0 + half;
    const d = (u - mid) / half;
    const impact = Math.exp(-((u - t0) / 0.045));
    return { h: e * e * (1 - d * d), squash: SQUASH * impact };
  }
  if (u < t2) {
    const half = e * e * t0;
    const mid = t1 + half;
    const d = (u - mid) / half;
    const impact = Math.exp(-((u - t1) / 0.038));
    return { h: Math.pow(e, 4) * (1 - d * d), squash: SQUASH * 0.55 * impact };
  }
  if (u < t3) {
    const half = e * e * e * t0;
    const mid = t2 + half;
    const d = (u - mid) / half;
    const impact = Math.exp(-((u - t2) / 0.032));
    return { h: Math.pow(e, 6) * (1 - d * d), squash: SQUASH * 0.25 * impact };
  }
  return { h: 0, squash: 0 };
}

let chars = [];
let shadows = [];
let cycleDuration = 3.2;

function layoutSlots() {
  if (!chars.length) return;
  const wrapRect = baselineWrap.getBoundingClientRect();
  shadowsLayer.textContent = '';
  shadows = chars.map((ch) => {
    const rect = ch.getBoundingClientRect();
    const left = rect.left - wrapRect.left;
    const width = Math.max(18, rect.width);

    const tick = document.createElement('span');
    tick.className = 'slot-tick';
    tick.style.left = `${(left + width * 0.5).toFixed(1)}px`;
    shadowsLayer.appendChild(tick);

    const disc = document.createElement('span');
    disc.className = 'slot-shadow';
    disc.style.left = `${(left + width * 0.08).toFixed(1)}px`;
    disc.style.width = `${(width * 0.84).toFixed(1)}px`;
    shadowsLayer.appendChild(disc);
    return disc;
  });
}

function render(now) {
  const t = (now + WARMUP) % cycleDuration;
  const dropEnd = (chars.length - 1) * STAGGER + CHAR_DURATION;
  const exitStart = dropEnd + HOLD;
  let landedCount = 0;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const shadow = shadows[i];
    const start = i * STAGGER;

    if (t < exitStart) {
      const u = (t - start) / CHAR_DURATION;
      if (u <= 0) {
        gsap.set(ch, { y: -DROP_HEIGHT, scaleX: 0.94, scaleY: 1.08, opacity: 0 });
        if (shadow) gsap.set(shadow, { scaleX: 0.2, opacity: 0 });
      } else {
        const { h, squash } = bouncePhysics(u);
        if (u >= t0) landedCount++;
        const airStretch = h > 0.35 ? 0.06 * Math.min(1, h) : 0;
        const sx = 1 + squash - airStretch * 0.6;
        const sy = 1 - squash + airStretch;
        const alpha = Math.min(1, u * 7);
        gsap.set(ch, { y: -h * DROP_HEIGHT, scaleX: sx, scaleY: sy, opacity: alpha });
        if (shadow) {
          const proximity = 1 - Math.min(1, h);
          gsap.set(shadow, { scaleX: 0.35 + 0.65 * proximity, opacity: (0.15 + 0.85 * proximity) * alpha });
        }
      }
    } else {
      const exitLocal = (t - exitStart - i * 0.04) / (EXIT_DURATION * 0.65);
      const p = Math.max(0, Math.min(1, exitLocal));
      const ease = p * p;
      gsap.set(ch, { y: ease * 150, scaleX: 1 - ease * 0.05, scaleY: 1 + ease * 0.12, opacity: 1 - ease });
      if (shadow) gsap.set(shadow, { scaleX: 1 - ease * 0.7, opacity: 1 - ease });
      if (p < 0.2) landedCount++;
    }
  }

  progressEl.style.transform = `scaleX(${(t / cycleDuration).toFixed(3)})`;
  landedEl.textContent = `${landedCount} / ${chars.length}`;
  phaseEl.textContent = t < dropEnd ? 'BOUNCING' : t < exitStart ? 'SETTLED' : 'CLEARING';
}

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, { type: 'chars', charsClass: 'char-cell' });
  chars = split.chars;
  cycleDuration = (chars.length - 1) * STAGGER + CHAR_DURATION + HOLD + EXIT_DURATION;
  layoutSlots();
  render(0);
  gsap.ticker.add((time) => render(time));
});

window.addEventListener('resize', () => {
  if (!chars.length) return;
  // Measure slots cleanly at resting baseline before next frame updates transforms.
  chars.forEach((ch) => gsap.set(ch, { y: 0, scaleX: 1, scaleY: 1 }));
  layoutSlots();
});
