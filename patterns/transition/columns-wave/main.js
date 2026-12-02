/**
 * Rising columns wave transition.
 *
 * Full-height vertical columns enter from below with a staggered wave offset, swap the view
 * while the screen is covered, and keep rising past the top edge in an accentuated wave so
 * the incoming view is revealed beneath an ascending staircase profile.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_COUNT = 9; // vertical strips spanning the viewport
const RISE_IN_DURATION = 0.28; // seconds for one column to rise and cover
const RISE_OUT_DURATION = 0.34; // seconds for one column to rise out of view
const IN_STAGGER = 0.026; // seconds between adjacent columns while covering
const OUT_STAGGER = 0.048; // seconds between adjacent columns while revealing
const WAVE_FROM = 'start'; // GSAP stagger origin: 'start', 'center', 'edges', 'end'
const FORWARD_COLORS = ['#0d172a', '#101d36', '#132444', '#162c54', '#1b3568', '#162c54', '#132444', '#101d36', '#0d172a'];
const REVERSE_COLORS = ['#dfe4de', '#e5e9e3', '#ebeeea', '#eff2ee', '#f4f6f3', '#eff2ee', '#ebeeea', '#e5e9e3', '#dfe4de'];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition-trigger]')];
const overlay = document.querySelector('[data-overlay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

overlay.style.gridTemplateColumns = `repeat(${COLUMN_COUNT}, 1fr)`;

const columns = [];
for (let index = 0; index < COLUMN_COUNT; index++) {
  const strip = document.createElement('div');
  strip.className = 'col-strip';
  overlay.appendChild(strip);
  columns.push(strip);
}

gsap.set(columns, { yPercent: 102 });

let activeIndex = 0;
let busy = false;

function paintColumns(palette) {
  columns.forEach((strip, index) => {
    strip.style.background = palette[index % palette.length];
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
  paintColumns(nextIndex === 1 ? FORWARD_COLORS : REVERSE_COLORS);
  gsap.set(columns, { yPercent: 102 });

  const nextContent = views[nextIndex].querySelectorAll('.panel > div, .media');

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(columns, { yPercent: 102 });
      busy = false;
    },
  });

  tl.to(
    columns,
    {
      yPercent: 0,
      duration: RISE_IN_DURATION,
      ease: 'power3.inOut',
      stagger: { each: IN_STAGGER, from: WAVE_FROM },
    },
    0,
  )
    .add(() => {
      swapView(nextIndex);
      gsap.fromTo(
        nextContent,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out' },
      );
    }, 0.48)
    .to(
      columns,
      {
        yPercent: -102,
        duration: RISE_OUT_DURATION,
        ease: 'power3.inOut',
        stagger: { each: OUT_STAGGER, from: WAVE_FROM },
      },
      0.5,
    );
}

triggers.forEach((button) => button.addEventListener('click', runTransition));
