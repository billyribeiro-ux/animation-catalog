/**
 * Gooey metaball type. The letters and two loose drops sit under one blur + alpha-threshold
 * filter, so near shapes grow liquid bridges. A repeating GSAP timeline pours them together
 * into the word, holds, and lets them drift apart; a small scale breathe keeps even the
 * holds alive.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GATHER = 1.6; // seconds to pour the letters together
const HOLD_IN = 0.55; // seconds the formed word holds before loosening
const SCATTER = 1.7; // seconds to drift apart
const HOLD_OUT = 0.4; // seconds the loose letters hold before repouring
const STAGGER = 0.06; // seconds between letters
const GAP = -12; // px overlap between formed letters (negative = they kiss)
const BREATHE = 1.035; // peak scale of the idle breathe
// ---------------------------------------------------------------------------------------------

const vat = document.querySelector('[data-vat]');
const blobs = gsap.utils.toArray('.blob');
const dot1 = document.querySelector('[data-dot1]');
const dot2 = document.querySelector('[data-dot2]');
const letters = 'gooey'.split('');

let pour = null;
let drops = null;

function measure() {
  const width = vat.clientWidth;
  const height = vat.clientHeight;
  const midY = height / 2;
  const widths = blobs.map((blob) => blob.offsetWidth);
  const formedWidth = widths.reduce((sum, w) => sum + w, 0) + GAP * (blobs.length - 1);
  let x = (width - formedWidth) / 2;
  const formed = blobs.map((blob, index) => {
    const spot = { x, y: midY - blob.offsetHeight / 2 };
    x += widths[index] + GAP;
    return spot;
  });
  const pad = Math.max(20, width * 0.03);
  const scattered = blobs.map((blob, index) => {
    const span = width - pad * 2 - widths[index];
    return {
      x: pad + span * (index / (blobs.length - 1)),
      y: midY - blob.offsetHeight / 2 + (index % 2 === 0 ? -52 : 52),
    };
  });
  return { formed, scattered, midY, width };
}

function build() {
  if (pour) pour.kill();
  if (drops) drops.kill();
  const { formed, scattered, midY, width } = measure();

  blobs.forEach((blob, index) => {
    gsap.set(blob, { x: scattered[index].x, y: scattered[index].y, opacity: 1, scale: 1 });
  });
  gsap.set(dot1, { x: formed[0].x - 60, y: midY + 70, opacity: 1 });
  gsap.set(dot2, { x: formed[4].x + 150, y: midY - 90, opacity: 1 });

  pour = gsap.timeline({ repeat: -1, repeatDelay: HOLD_OUT });
  pour.to(blobs, { x: (i) => formed[i].x, y: (i) => formed[i].y, duration: GATHER, ease: 'power2.inOut', stagger: STAGGER }, 0);
  pour.to(blobs, { x: (i) => scattered[i].x, y: (i) => scattered[i].y, duration: SCATTER, ease: 'power2.inOut', stagger: STAGGER }, GATHER + HOLD_IN);

  // Idle breathe so even the holds keep moving.
  gsap.to(blobs, { scale: BREATHE, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.14 });

  // Two loose drops orbit the word, merging whenever they pass a letter.
  drops = gsap.timeline({ repeat: -1, yoyo: true });
  drops.to(dot1, { x: formed[1].x + 20, y: midY - 95, duration: 2.2, ease: 'sine.inOut' }).to(dot1, { x: formed[2].x - 40, y: midY + 90, duration: 2.2, ease: 'sine.inOut' });
  gsap.timeline({ repeat: -1, yoyo: true }).to(dot2, { x: formed[4].x + 90, y: midY + 80, duration: 2.6, ease: 'sine.inOut' }).to(dot2, { x: formed[3].x + 30, y: midY - 85, duration: 2.6, ease: 'sine.inOut' });
}

document.fonts.ready.then(build);

let debounce = null;
window.addEventListener('resize', () => {
  clearTimeout(debounce);
  debounce = setTimeout(build, 160);
});
