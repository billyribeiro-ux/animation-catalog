/**
 * Venetian Horizontal Flip.
 * Ten horizontal bands flip 180 degrees in a top-to-bottom wave on scroll, transitioning
 * cleanly between a daylight editorial layout and a nocturnal dark theme.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BAND_COUNT = 10; // number of horizontal slats
const SCRUB = 0.8; // seconds the flip wave lags behind scroll
const BAND_DURATION = 0.34; // fraction of timeline each slat takes to flip 180 deg
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

const dayMarkup = `
  <div class="copy">
    <p class="kicker">Edition 01 · Daylight</p>
    <h1>Warm <em>stone</em> &amp; quiet air</h1>
    <p>Ten horizontal slats hold the full composition in alignment, then rotate in sequence as scroll sweeps down the viewport.</p>
  </div>
  <div class="artwork">
    <img src="/assets/abstract-05.jpg" alt="" />
  </div>
`;

const nightMarkup = `
  <div class="copy">
    <p class="kicker">Edition 02 · Nocturne</p>
    <h1>Sharp <em>light</em> after dusk</h1>
    <p>Each slat reveals its reverse face at 90 degrees, turning a single scroll track into a crisp architectural theme transition.</p>
  </div>
  <div class="artwork">
    <img src="/assets/abstract-01.jpg" alt="" />
  </div>
`;

const bands = [];
for (let i = 0; i < BAND_COUNT; i++) {
  const band = document.createElement('div');
  band.className = 'band';

  const front = document.createElement('div');
  front.className = 'face face-front';
  const dayScene = document.createElement('div');
  dayScene.className = 'canvas-scene theme-day';
  dayScene.style.top = `${-i * (100 / BAND_COUNT)}vh`;
  dayScene.innerHTML = dayMarkup;
  front.appendChild(dayScene);

  const back = document.createElement('div');
  back.className = 'face face-back';
  const nightScene = document.createElement('div');
  nightScene.className = 'canvas-scene theme-night';
  nightScene.style.top = `${-i * (100 / BAND_COUNT)}vh`;
  nightScene.innerHTML = nightMarkup;
  back.appendChild(nightScene);

  band.append(front, back);
  stage.appendChild(band);
  bands.push(band);
}

gsap.set(bands, { rotateX: 0 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
    },
  },
});

const staggerSpan = 1 - BAND_DURATION;
bands.forEach((band, index) => {
  const start = (index / (BAND_COUNT - 1)) * staggerSpan;
  timeline.to(band, { rotateX: 180, duration: BAND_DURATION, ease: EASE }, start);
});
