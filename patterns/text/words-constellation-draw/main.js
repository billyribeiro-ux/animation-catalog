/**
 * Words constellation draw. Star points fade in at the measured positions of
 * the headline words, a gold thread draws between them in sequence until the
 * constellation is complete, and then the stars and thread fade out as the
 * solid headline takes their place. Scroll-scrubbed through four phases over
 * a pinned night-sky plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the plot lags behind the scroll
const STARS_IN_END = 0.16; // timeline time by which every star has faded in
const DRAW_START = 0.16; // when the thread starts drawing
const DRAW_STAGGER = 0.075; // seconds between successive thread segments
const DRAW_LEN = 0.3; // each segment's draw length on the 0–1 timeline
const PULSE_AT = 0.5; // when the finished constellation brightens
const SWAP_START = 0.74; // when solid type replaces the stars
const PAD = 90; // svg bleed around the headline, px
const STAR_WOBBLE = [-26, 14, -8, 22]; // per-word vertical offset of the stars, px
// ---------------------------------------------------------------------------------------------

const sky = document.querySelector('.sky');
const h1 = document.querySelector('[data-headline]');
const overlay = document.querySelector('[data-overlay]');
const label = document.querySelector('[data-label]');
const readout = document.querySelector('[data-readout]');
const fieldA = document.querySelector('.stars-a');
const fieldB = document.querySelector('.stars-b');

const text = h1.textContent.trim();
h1.setAttribute('aria-label', text);
h1.textContent = '';
const words = [];
text.split(' ').forEach((word, i, all) => {
  const span = document.createElement('span');
  span.className = 'wd';
  span.textContent = word + (i < all.length - 1 ? ' ' : '');
  span.setAttribute('aria-hidden', 'true');
  h1.appendChild(span);
  words.push(span);
});

// A seeded field of background specks so the sky never reads as empty.
function seedField(field, count, size, color, seed) {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const shadows = [];
  for (let i = 0; i < count; i++) {
    const x = Math.round(rand() * window.innerWidth);
    const y = Math.round(rand() * window.innerHeight);
    shadows.push(`${x}px ${y}px 0 ${rand() > 0.85 ? 1 : 0}px ${color}`);
  }
  field.style.boxShadow = shadows.join(', ');
  field.style.width = `${size}px`;
  field.style.height = `${size}px`;
  field.style.position = 'fixed';
  field.style.top = '0';
  field.style.left = '0';
  field.style.background = 'transparent';
}

let tl = null;

function build() {
  if (tl) {
    tl.scrollTrigger.kill();
    tl.kill();
  }
  seedField(fieldA, 90, 2, 'rgba(223, 230, 245, 0.4)', 11);
  seedField(fieldB, 18, 2, 'rgba(232, 196, 106, 0.75)', 23);

  const skyRect = sky.getBoundingClientRect();
  overlay.setAttribute('width', Math.round(skyRect.width + PAD * 2));
  overlay.setAttribute('height', Math.round(skyRect.height + PAD * 2));
  overlay.setAttribute('viewBox', `0 0 ${Math.round(skyRect.width + PAD * 2)} ${Math.round(skyRect.height + PAD * 2)}`);
  overlay.style.left = `${-PAD}px`;
  overlay.style.top = `${-PAD}px`;
  overlay.innerHTML = '';

  const NS = 'http://www.w3.org/2000/svg';
  const points = words.map((wd, i) => ({
    x: wd.offsetLeft + wd.offsetWidth / 2 + PAD,
    y: wd.offsetTop + wd.offsetHeight / 2 + PAD + (STAR_WOBBLE[i % STAR_WOBBLE.length] || 0),
  }));
  const stars = points.map((p) => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', p.x);
    c.setAttribute('cy', p.y);
    c.setAttribute('r', 3.4);
    c.setAttribute('fill', '#f2e2b8');
    overlay.appendChild(c);
    return c;
  });
  const rings = points.map((p) => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', p.x);
    c.setAttribute('cy', p.y);
    c.setAttribute('r', 10);
    c.setAttribute('fill', 'none');
    c.setAttribute('stroke', 'rgba(232, 196, 106, 0.55)');
    c.setAttribute('stroke-width', 1);
    overlay.appendChild(c);
    return c;
  });
  const threads = [];
  for (let i = 0; i < points.length - 1; i++) {
    const ln = document.createElementNS(NS, 'line');
    ln.setAttribute('x1', points[i].x);
    ln.setAttribute('y1', points[i].y);
    ln.setAttribute('x2', points[i + 1].x);
    ln.setAttribute('y2', points[i + 1].y);
    ln.setAttribute('stroke', 'rgba(232, 196, 106, 0.85)');
    ln.setAttribute('stroke-width', 1.2);
    overlay.appendChild(ln);
    threads.push(ln);
  }

  // Starting states live outside the scrubbed timeline.
  gsap.set(stars, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' });
  gsap.set(rings, { opacity: 0 });
  gsap.set(words, { opacity: 0 });
  gsap.set(label, { opacity: 0, xPercent: -50, y: 14 });

  tl = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = `PLOTTING ${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      },
    },
  });

  // Phase A: the stars appear at the word positions.
  tl.to(stars, { opacity: 1, scale: 1, duration: STARS_IN_END - 0.02, stagger: 0.015, ease: 'power2.out' }, 0.02);
  // Phase B: the thread draws between them, segment by segment.
  tl.fromTo(threads, { drawSVG: '0%' }, { drawSVG: '100%', duration: DRAW_LEN, stagger: DRAW_STAGGER, ease: 'power1.inOut' }, DRAW_START);
  // Phase C: the finished constellation brightens and takes its name.
  tl.to(stars, { scale: 1.55, duration: 0.1, ease: 'sine.inOut' }, PULSE_AT);
  tl.to(rings, { opacity: 0.6, duration: 0.1, ease: 'power1.out' }, PULSE_AT);
  tl.to(label, { opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' }, PULSE_AT + 0.04);
  // Phase D: solid type replaces the sky.
  tl.to(words, { opacity: 1, duration: 0.16, stagger: 0.02, ease: 'power2.out' }, SWAP_START);
  tl.to([stars, rings, threads], { opacity: 0, duration: 0.14, ease: 'power1.inOut' }, SWAP_START + 0.04);
  tl.to(label, { opacity: 0, duration: 0.08, ease: 'power1.in' }, SWAP_START + 0.06);
}

document.fonts.ready.then(build);

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 220);
});
