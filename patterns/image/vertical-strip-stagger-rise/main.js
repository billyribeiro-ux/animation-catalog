/**
 * Vertical strip stagger rise.
 *
 * Nine tall vertical slices of a single photograph start at stepped offsets below the aperture
 * and rise at staggered beats along one scrubbed ScrollTrigger timeline until every column locks
 * seamlessly into an unbroken frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 9; // number of vertical photograph slices
const SCRUB = 0.75; // seconds the strip rise lags behind scroll
const IMAGE_SRC = '/assets/abstract-02.jpg'; // plate divided into vertical strips
const START_MIN_OFFSET = 18; // % initial downward offset of the leading strip
const START_MAX_OFFSET = 96; // % initial downward offset of the trailing strip
const STAGGER_SPREAD = 0.42; // portion of timeline allocated to staggered departure
// ---------------------------------------------------------------------------------------------

const aperture = document.querySelector('[data-aperture]');
const barsWrap = document.querySelector('[data-bars]');
const readout = document.querySelector('[data-readout]');

const strips = [];
const innerImages = [];
const meterFills = [];

for (let i = 0; i < STRIP_COUNT; i++) {
  const strip = document.createElement('div');
  strip.className = 'strip';
  const img = document.createElement('img');
  img.src = IMAGE_SRC;
  img.alt = i === 0 ? 'Architectural arcs editorial photograph' : '';
  strip.appendChild(img);
  aperture.appendChild(strip);
  strips.push(strip);
  innerImages.push(img);

  const bar = document.createElement('i');
  const fill = document.createElement('span');
  bar.appendChild(fill);
  barsWrap.appendChild(bar);
  meterFills.push(fill);
}

function layoutStrips() {
  const w = Math.max(1, aperture.clientWidth);
  const colW = w / STRIP_COUNT;
  for (let i = 0; i < STRIP_COUNT; i++) {
    const left = Math.floor(i * colW);
    const nextLeft = i === STRIP_COUNT - 1 ? w : Math.ceil((i + 1) * colW);
    // Overlap interior seams by 1px to guarantee zero subpixel cracks when locked.
    const width = nextLeft - left + (i === STRIP_COUNT - 1 ? 0 : 1);
    strips[i].style.left = `${left}px`;
    strips[i].style.width = `${width}px`;
    innerImages[i].style.width = `${w}px`;
    innerImages[i].style.left = `${-left}px`;
  }
}

layoutStrips();
new ResizeObserver(layoutStrips).observe(aperture);

// Establish visible staggered initial heights before building the scrubbed timeline.
strips.forEach((strip, i) => {
  const t = i / (STRIP_COUNT - 1);
  // Alternating wave bias over a diagonal ramp keeps frame 0 rhythmic and unmistakable.
  const wave = (i % 2 === 0 ? 0 : 10) * (1 - t * 0.4);
  const startY = Math.min(98, START_MIN_OFFSET + t * (START_MAX_OFFSET - START_MIN_OFFSET) + wave);
  gsap.set(strip, { yPercent: startY });
  gsap.set(meterFills[i], { scaleY: Math.max(0.08, 1 - startY / 100) });
});

const timeline = gsap.timeline({
  defaults: { ease: 'power3.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
    },
  },
});

const stripDuration = 1 - STAGGER_SPREAD;
strips.forEach((strip, i) => {
  const at = (i / (STRIP_COUNT - 1)) * STAGGER_SPREAD;
  timeline.to(strip, { yPercent: 0, duration: stripDuration }, at);
  timeline.to(meterFills[i], { scaleY: 1, duration: stripDuration }, at);
});
