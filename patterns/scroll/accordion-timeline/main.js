/**
 * Scroll-scrubbed editorial accordion timeline.
 *
 * A single scrubbed ScrollTrigger timeline drives a normalized progress value from 0 to 1.
 * Adjacent chapter weights sum strictly to 1 via smoothstep interpolation, so expanding one
 * band collapses its siblings while holding the total viewport height rock-steady.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the accordion lags behind scroll
const HEADER_HEIGHT = 58; // collapsed height in px of each chapter strip
const IMAGE_ZOOM = 0.14; // extra scale on collapsed images that eases out as the band opens
const CONTENT_SHIFT = 18; // vertical px lift applied to chapter copy as it reveals
// ---------------------------------------------------------------------------------------------

const accordion = document.querySelector('[data-accordion]');
const bands = [...document.querySelectorAll('[data-band]')];
const bodies = bands.map((band) => band.querySelector('[data-body]'));
const images = bands.map((band) => band.querySelector('[data-img]'));
const chapterLabel = document.querySelector('[data-chapter-label]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const count = bands.length;
const state = { progress: 0 };

const smoothstep = (t) => t * t * (3 - 2 * t);

function render() {
  const p = Math.max(0, Math.min(1, state.progress));
  const totalHeight = accordion.clientHeight || window.innerHeight - 54;
  const expandRoom = Math.max(120, totalHeight - count * HEADER_HEIGHT);
  const cursor = p * (count - 1);
  const lower = Math.min(count - 2, Math.floor(cursor));
  const blend = smoothstep(cursor - lower);
  const activeIndex = Math.round(cursor);

  bands.forEach((band, index) => {
    let open = 0;
    if (index === lower) open = 1 - blend;
    else if (index === lower + 1) open = blend;

    const bandHeight = HEADER_HEIGHT + open * expandRoom;
    band.style.height = `${bandHeight.toFixed(2)}px`;
    band.classList.toggle('is-active', index === activeIndex);

    const contentAlpha = Math.max(0, Math.min(1, (open - 0.16) / 0.72));
    const yShift = (1 - open) * CONTENT_SHIFT;
    bodies[index].style.opacity = contentAlpha.toFixed(3);
    bodies[index].style.transform = `translate3d(0, ${yShift.toFixed(2)}px, 0)`;

    const imgScale = 1 + (1 - open) * IMAGE_ZOOM;
    images[index].style.transform = `scale(${imgScale.toFixed(4)})`;
  });

  chapterLabel.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  gsap.set(fillEl, { scaleX: p });
}

render();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0,
);

window.addEventListener('resize', render);
