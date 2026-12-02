/**
 * Sliding rows wave transition.
 *
 * Full-width horizontal bands glide across the viewport in a top-to-bottom staggered wave,
 * conceal the view swap at full cover, and continue out the opposite side in a broader wave
 * so the incoming view is unveiled diagonally strip by strip.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROW_COUNT = 8; // horizontal bands spanning the viewport height
const SLIDE_IN_DURATION = 0.28; // seconds for one row to slide into cover
const SLIDE_OUT_DURATION = 0.34; // seconds for one row to slide off screen
const IN_STAGGER = 0.028; // delay between adjacent rows while covering
const OUT_STAGGER = 0.052; // delay between adjacent rows while revealing
const WAVE_FROM = 'start'; // GSAP stagger origin: 'start', 'center', 'end'
const FORWARD_COLORS = ['#1d1917', '#27201c', '#322620', '#412b20', '#4d3020', '#3a271e', '#2a201b', '#1d1917'];
const REVERSE_COLORS = ['#e9e0d1', '#efe7da', '#f3ede2', '#e4d5bf', '#dcc7ac', '#e6d8c3', '#efe7da', '#e9e0d1'];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition-trigger]')];
const overlay = document.querySelector('[data-overlay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

overlay.style.gridTemplateRows = `repeat(${ROW_COUNT}, 1fr)`;

const rows = [];
for (let index = 0; index < ROW_COUNT; index++) {
  const band = document.createElement('div');
  band.className = 'row-band';
  overlay.appendChild(band);
  rows.push(band);
}

gsap.set(rows, { xPercent: -102 });

let activeIndex = 0;
let busy = false;

function paintRows(palette) {
  rows.forEach((band, index) => {
    band.style.background = palette[index % palette.length];
  });
}

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  const nextIndex = (activeIndex + 1) % views.length;

  if (reduced) {
    swapView(nextIndex);
    return;
  }

  busy = true;
  const forward = nextIndex === 1;
  paintRows(forward ? FORWARD_COLORS : REVERSE_COLORS);
  gsap.set(rows, { xPercent: forward ? -102 : 102 });

  const nextContent = views[nextIndex].querySelectorAll('.copy, .visual');

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(rows, { xPercent: -102 });
      busy = false;
    },
  });

  tl.to(
    rows,
    {
      xPercent: 0,
      duration: SLIDE_IN_DURATION,
      ease: 'power3.inOut',
      stagger: { each: IN_STAGGER, from: WAVE_FROM },
    },
    0,
  )
    .add(() => {
      swapView(nextIndex);
      gsap.fromTo(
        nextContent,
        { x: forward ? -24 : 24, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out' },
      );
    }, 0.48)
    .to(
      rows,
      {
        xPercent: forward ? 102 : -102,
        duration: SLIDE_OUT_DURATION,
        ease: 'power3.inOut',
        stagger: { each: OUT_STAGGER, from: WAVE_FROM },
      },
      0.5,
    );
}

triggers.forEach((button) => button.addEventListener('click', runTransition));
