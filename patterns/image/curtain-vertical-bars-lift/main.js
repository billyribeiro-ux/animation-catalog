/**
 * Curtain vertical bars lift.
 * Eight matte vertical shutters rise in a staggered scroll-scrubbed wave to uncover a lit
 * architectural plate beneath while the image settles gently from a slight zoom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 8; // number of vertical matte shutter bars
const BAR_TRAVEL = -104; // yPercent lift when fully raised clear of the frame
const WAVE_STAGGER = 0.065; // timeline offset (0..1) between successive bars
const BAR_DURATION = 0.48; // timeline span (0..1) each bar spends rising
const START_PEEK = -10; // initial yPercent on bar 0 so daylight peeks in at scroll 0
const SCRUB = 0.7; // seconds the louver wave lags behind scroll
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const curtain = document.querySelector('[data-curtain]');
const plate = document.querySelector('[data-plate]');
const sheen = document.querySelector('[data-sheen]');
const fill = document.querySelector('[data-fill]');
const pct = document.querySelector('[data-pct]');
const aperture = document.querySelector('[data-aperture]');

curtain.style.gridTemplateColumns = `repeat(${BAR_COUNT}, 1fr)`;

const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.innerHTML = `<span class="bar-idx">${String(i + 1).padStart(2, '0')}</span><span class="bar-tick"></span>`;
  curtain.appendChild(bar);
  bars.push(bar);
}

// Initial state set outside the timeline so frame 0 is never caught uninitialized.
bars.forEach((bar, i) => {
  const initialLift = Math.min(0, START_PEEK + i * 1.4);
  gsap.set(bar, { yPercent: initialLift });
});
gsap.set(plate, { scale: 1.1 });
gsap.set(sheen, { opacity: 0.35 });

const tl = gsap.timeline({
  defaults: { ease: EASE },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fill, { scaleX: p });
      pct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
      const open = Math.round(8 + p * 92);
      aperture.textContent = open >= 99 ? 'FULL LIT' : `${String(open).padStart(2, '0')}% OPEN`;
    },
  },
});

bars.forEach((bar, i) => {
  const startAt = i * WAVE_STAGGER;
  tl.to(bar, { yPercent: BAR_TRAVEL, duration: BAR_DURATION }, startAt);
});

tl.to(plate, { scale: 1, duration: 1, ease: 'power1.out' }, 0);
tl.to(sheen, { opacity: 1, duration: 0.9, ease: 'none' }, 0.05);
