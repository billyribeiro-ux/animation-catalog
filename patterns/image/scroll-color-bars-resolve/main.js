/**
 * Broadcast color bars resolve. Seven SMPTE 75% slats cover the photograph; scroll slides
 * them apart, each column leaving through its nearest edge (the pair at the centre clears
 * last, so the picture is uncovered from the sides inward), while the pluge strip drops
 * away, the static thins, the feed settles from a 1.15 crop to 1.0 and the monitor flips
 * from NO SIGNAL to LIVE.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BARS = ['#b9b9b9', '#b9b900', '#00b9b9', '#00b900', '#b900b9', '#b90000', '#0000b9']; // SMPTE 75%
const SCRUB = 0.5; // seconds the parting lags behind the scroll
const PART_EASE = 'power2.inOut'; // applied to the raw scroll progress before driving the slats
const FEED_ZOOM = 1.15; // feed scale before the bars part
const SIGNAL_AT = 0.72; // progress where the monitor flips to LIVE
// ---------------------------------------------------------------------------------------------

const feed = document.querySelector('[data-feed]');
const slatsBox = document.querySelector('[data-slats]');
const staticEl = document.querySelector('[data-static]');
const strip = document.querySelector('[data-strip]');
const tcEl = document.querySelector('[data-tc]');
const partEl = document.querySelector('[data-part]');
const signalEl = document.querySelector('[data-signal]');
const fill = document.querySelector('[data-fill]');

const slats = BARS.map((color, i) => {
  const slat = document.createElement('div');
  slat.className = 'slat';
  slat.style.background = color;
  slat.style.left = `${((i * 100) / BARS.length).toFixed(4)}%`;
  slatsBox.appendChild(slat);
  return slat;
});

const ease = gsap.parseEase(PART_EASE);

function timecode(p) {
  const total = Math.round(p * 180);
  const ff = total % 30;
  const ss = Math.floor(total / 30) % 60;
  return `00:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
}

let lastP = 0;

function apply(p) {
  const e = ease(p);
  const u = window.innerWidth / BARS.length;
  const leftSpan = 4 * u; // the four left columns slide off as one rigid half
  const rightSpan = 3 * u; // the three right columns part the other way
  slats.forEach((slat, i) => {
    const shift = i < 4 ? -leftSpan : rightSpan;
    slat.style.transform = `translate3d(${(shift * e).toFixed(1)}px, 0, 0)`;
  });
  feed.style.transform = `scale(${(FEED_ZOOM - (FEED_ZOOM - 1) * p).toFixed(4)})`;
  partEl.textContent = `BARS 7 · PARTED ${String(Math.round(e * 100)).padStart(3, '0')}%`;
  const live = p > SIGNAL_AT;
  signalEl.classList.toggle('live', live);
  signalEl.textContent = live ? 'LIVE · CH 04' : 'NO SIGNAL';
  tcEl.textContent = timecode(p);
  fill.style.transform = `scaleX(${p})`;
}

apply(0);

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      lastP = self.progress;
      apply(lastP);
    },
  },
});
timeline.to(staticEl, { opacity: 0.1, duration: 0.55 }, 0.18);
timeline.to(strip, { yPercent: 130, duration: 0.26, ease: 'power2.in' }, 0.08);

window.addEventListener('resize', () => apply(lastP));
