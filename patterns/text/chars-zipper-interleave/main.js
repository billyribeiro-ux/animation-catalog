/**
 * Chars zipper interleave. The headline is split into characters; even-index
 * characters wait beyond the left viewport edge and odd-index ones beyond the
 * right edge. A scroll-scrubbed timeline slides them home left to right, so the
 * line closes like a zipper while a slider rides the lock front along the tape.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the zip lags behind the scroll
const SLIDE_EACH = 0.28; // each character's slide length on the 0–1 timeline
const ROT_IN = 7; // degrees a character keeps while it flies
const EDGE_PAD = 40; // pixels a character starts beyond the viewport edge
// ---------------------------------------------------------------------------------------------

const pin = document.querySelector('.pin');
const h1 = document.querySelector('[data-headline]');
const pull = document.querySelector('[data-pull]');
const readout = document.querySelector('[data-readout]');

const text = h1.textContent.trim();
h1.setAttribute('aria-label', text);
h1.textContent = '';
const chars = [];
for (const ch of text) {
  const span = document.createElement('span');
  span.className = 'ch';
  span.textContent = ch;
  span.setAttribute('aria-hidden', 'true');
  h1.appendChild(span);
  chars.push(span);
}

let tl = null;

function build() {
  if (tl) {
    tl.scrollTrigger.kill();
    tl.kill();
  }
  // offsetLeft/offsetWidth are layout values, unaffected by the transforms we set below.
  const h1Rect = h1.getBoundingClientRect();
  const pinWidth = pin.clientWidth;
  const fromX = [];
  chars.forEach((ch, i) => {
    const viewX = h1Rect.left + ch.offsetLeft;
    fromX[i] =
      i % 2 === 0
        ? -(viewX + ch.offsetWidth + EDGE_PAD)
        : pinWidth - viewX + EDGE_PAD;
    gsap.set(ch, { x: fromX[i], rotation: i % 2 ? ROT_IN : -ROT_IN });
  });

  tl = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        // The lock front: the right edge of the last character that has arrived.
        let front = 0;
        const n = chars.length;
        for (let i = 0; i < n; i++) {
          const tEnd = (i / n) * (1 - SLIDE_EACH) + SLIDE_EACH;
          if (self.progress >= tEnd) {
            front = chars[i].offsetLeft + chars[i].offsetWidth;
          }
        }
        gsap.set(pull, { x: front });
        readout.textContent = `ZIP ${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      },
    },
  });
  chars.forEach((ch, i) => {
    tl.to(ch, { x: 0, rotation: 0, duration: SLIDE_EACH, ease: 'power3.out' }, (i / chars.length) * (1 - SLIDE_EACH));
  });
}

document.fonts.ready.then(build);

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 220);
});
