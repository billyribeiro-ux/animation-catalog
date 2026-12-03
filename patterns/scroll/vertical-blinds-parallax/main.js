/**
 * Vertical Blinds Parallax.
 *
 * Eight vertical glass-like louvers each frame one slice of the same full-bleed landscape.
 * On scroll, a single scrubbed timeline shifts every strip's inner vertical offset and
 * glass marker at distinct staggered rates, fracturing and bending the horizon cleanly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 8; // number of vertical glass strips
const SCRUB = 0.7; // seconds the parallax lags behind scroll
const MAX_SHIFT_PCT = 24; // maximum vertical travel (percent of media height)
const STRIP_RATES = [-0.85, 0.62, -1.0, 0.92, -0.58, 1.0, -0.74, 0.8]; // per-strip parallax multipliers
const IMAGE_SRC = '/assets/depth-color.jpg';
// ---------------------------------------------------------------------------------------------

const blindsEl = document.querySelector('[data-blinds]');
const fillEl = document.querySelector('[data-fill]');
const shiftEl = document.querySelector('[data-shift]');
const offsetEl = document.querySelector('[data-offset]');

const strips = [];

for (let i = 0; i < STRIP_COUNT; i++) {
  const blind = document.createElement('div');
  blind.className = 'blind';
  blind.style.setProperty('--index', i);

  const media = document.createElement('div');
  media.className = 'blind-media';

  const img = document.createElement('img');
  img.src = IMAGE_SRC;
  img.alt = '';
  media.appendChild(img);

  const glass = document.createElement('div');
  glass.className = 'blind-glass';

  const marker = document.createElement('div');
  marker.className = 'blind-marker';

  const tick = document.createElement('span');
  tick.className = 'blind-tick';
  tick.textContent = String(i + 1).padStart(2, '0');

  blind.append(media, glass, marker, tick);
  blindsEl.appendChild(blind);

  const rate = STRIP_RATES[i % STRIP_RATES.length];
  // Set initial resting refraction outside the timeline.
  gsap.set(media, { yPercent: rate * -2.2, scale: 1.03 });
  gsap.set(marker, { y: rate * -14 });
  strips.push({ media, marker, rate });
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fillEl, { scaleX: p });
      shiftEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      offsetEl.textContent = `${Math.round(p * 180)} px`;
    },
  },
});

strips.forEach(({ media, marker, rate }, index) => {
  const targetY = rate * MAX_SHIFT_PCT;
  const markerTravel = rate * 165;
  timeline.to(
    media,
    {
      yPercent: targetY,
      scale: 1.03 + Math.abs(rate) * 0.05,
      duration: 1,
      ease: 'none',
    },
    0,
  );
  timeline.to(
    marker,
    {
      y: markerTravel,
      backgroundColor: index % 2 === 0 ? '#93d5ff' : '#ffffff',
      duration: 1,
      ease: 'none',
    },
    0,
  );
});
