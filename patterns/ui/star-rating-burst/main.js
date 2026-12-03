/**
 * Five-star review control that fills stars sequentially with crisp scale bounce
 * and radial SVG sparkle tick bursts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL_STAGGER = 0.26; // seconds between each star lighting up in sequence
const BOUNCE_DURATION = 0.52; // seconds for each star's elastic pop
const SPARKLE_COUNT = 8; // radial sparkle ticks around each star
const SPARKLE_RADIUS = 38; // px distance ticks travel outward during the burst
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const LABELS = [
  ['Tap a star to leave a rating', 'Sequential fill & burst'],
  ['Needs improvement', '1 of 5 stars selected'],
  ['Fair craftsmanship', '2 of 5 stars selected'],
  ['Good everyday object', '3 of 5 stars selected'],
  ['Great tactile finish', '4 of 5 stars selected'],
  ['Exceptional · 5-star review', 'Thank you for rating Koto Ceramic'],
];

const buttons = [...document.querySelectorAll('[data-star]')];
const scoreEl = document.querySelector('[data-score]');
const sentimentRow = document.querySelector('[data-sentiment]');
const sentimentLabel = document.querySelector('[data-sentiment-label]');
const sentimentMeta = document.querySelector('[data-sentiment-meta]');

const starItems = buttons.map((btn) => {
  const starSvg = document.createElementNS(SVG_NS, 'svg');
  starSvg.setAttribute('viewBox', '0 0 48 48');
  starSvg.classList.add('star-svg');
  const poly = document.createElementNS(SVG_NS, 'path');
  poly.setAttribute(
    'd',
    'M24 4.5l5.6 11.4 12.6 1.8-9.1 8.9 2.1 12.5L24 33.2l-11.2 5.9 2.1-12.5-9.1-8.9 12.6-1.8z'
  );
  poly.classList.add('star-shape');
  starSvg.appendChild(poly);

  const burstSvg = document.createElementNS(SVG_NS, 'svg');
  burstSvg.setAttribute('viewBox', '-51 -51 102 102');
  burstSvg.classList.add('burst-svg');
  const ticks = [];

  for (let i = 0; i < SPARKLE_COUNT; i++) {
    const angle = (i / SPARKLE_COUNT) * Math.PI * 2 - Math.PI / 2;
    const tick = document.createElementNS(SVG_NS, 'line');
    tick.setAttribute('x1', '0');
    tick.setAttribute('y1', '-5');
    tick.setAttribute('x2', '0');
    tick.setAttribute('y2', '5');
    tick.setAttribute('stroke', i % 2 === 0 ? '#f59e0b' : '#fb7185');
    tick.setAttribute('stroke-width', '2.8');
    tick.setAttribute('stroke-linecap', 'round');
    burstSvg.appendChild(tick);
    gsap.set(tick, { opacity: 0, scale: 0.4, rotation: (angle * 180) / Math.PI + 90 });
    ticks.push({ el: tick, angle });
  }

  btn.appendChild(burstSvg);
  btn.appendChild(starSvg);
  return { btn, starSvg, ticks };
});

let currentRating = 0;
let activeTl = null;

function burstStar(item, index, timeline, atTime) {
  timeline.call(() => {
    item.btn.classList.add('is-filled');
    scoreEl.textContent = `${(index + 1).toFixed(1)}`;
    const [title, meta] = LABELS[index + 1];
    sentimentRow.classList.add('is-rated');
    sentimentLabel.textContent = title;
    sentimentMeta.textContent = meta;
  }, null, atTime);

  timeline.fromTo(
    item.starSvg,
    { scale: 0.55, rotation: -16 },
    { scale: 1, rotation: 0, duration: BOUNCE_DURATION, ease: 'elastic.out(1.15, 0.45)' },
    atTime
  );

  item.ticks.forEach(({ el, angle }) => {
    const dx = Math.cos(angle) * SPARKLE_RADIUS;
    const dy = Math.sin(angle) * SPARKLE_RADIUS;
    const startX = Math.cos(angle) * 16;
    const startY = Math.sin(angle) * 16;
    timeline.fromTo(
      el,
      { x: startX, y: startY, opacity: 1, scaleY: 1.35 },
      { x: dx, y: dy, opacity: 0, scaleY: 0.25, duration: 0.48, ease: 'power3.out' },
      atTime + 0.03
    );
  });
}

function selectRating(rating) {
  currentRating = rating;
  if (activeTl) activeTl.kill();

  starItems.forEach((item) => {
    item.btn.classList.remove('is-filled', 'is-preview');
    gsap.set(item.starSvg, { scale: 1, rotation: 0 });
    item.ticks.forEach(({ el }) => gsap.set(el, { opacity: 0 }));
  });

  activeTl = gsap.timeline();
  for (let i = 0; i < rating; i++) {
    burstStar(starItems[i], i, activeTl, i * FILL_STAGGER);
  }
}

starItems.forEach((item, index) => {
  const value = index + 1;
  item.btn.addEventListener('mouseenter', () => {
    starItems.forEach((other, idx) => {
      other.btn.classList.toggle('is-preview', idx < value);
    });
  });
  item.btn.addEventListener('mouseleave', () => {
    starItems.forEach((other) => other.btn.classList.remove('is-preview'));
  });
  item.btn.addEventListener('click', () => selectRating(value));
});
