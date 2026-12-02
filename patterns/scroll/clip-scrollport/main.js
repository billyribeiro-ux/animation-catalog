/**
 * Clip scrollport. The gallery is a genuinely nested horizontal scroller; the outer page only
 * ever scrolls the window. One scrubbed tween maps window progress onto the scrollport's
 * clip-path — inset margins and corner radius opening from porthole to full bleed — and then
 * onto the strip's scrollLeft, because a nested scroller never moves on its own when only the
 * window scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the clip and the strip lag behind the scroll
const OPEN_AT = 0.85; // share of the scroll spent opening the clip
const SLIDE_AT = 0.3; // window progress where the strip starts to slide
const INSET_V = 0.16; // porthole top/bottom margin, in viewport heights
const INSET_H = 0.115; // porthole side margin, in viewport widths
const RADIUS = 28; // porthole corner radius, px
// ---------------------------------------------------------------------------------------------

const journey = document.querySelector('[data-journey]');
const port = document.querySelector('[data-port]');
const indexLabel = document.querySelector('[data-index]');
const bar = document.querySelector('[data-bar]');
const cells = [...port.querySelectorAll('.cell')];

const smooth = (t) => t * t * (3 - 2 * t);
let progress = 0;

function apply() {
  const open = smooth(Math.min(1, progress / OPEN_AT));
  const slide = Math.max(0, Math.min(1, (progress - SLIDE_AT) / (1 - SLIDE_AT)));
  const insetY = INSET_V * window.innerHeight * (1 - open);
  const insetX = INSET_H * window.innerWidth * (1 - open);
  const radius = RADIUS * (1 - open);
  port.style.clipPath = `inset(${insetY.toFixed(1)}px ${insetX.toFixed(1)}px ${insetY.toFixed(1)}px ${insetX.toFixed(1)}px round ${radius.toFixed(1)}px)`;
  const max = Math.max(0, port.scrollWidth - port.clientWidth);
  port.scrollLeft = slide * max;
  const shown = Math.round(slide * (cells.length - 1)) + 1;
  indexLabel.textContent = `${String(shown).padStart(2, '0')} / ${String(cells.length).padStart(2, '0')}`;
  bar.style.transform = `scaleX(${slide.toFixed(3)})`;
}

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: { trigger: journey, start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    progress = state.progress;
    apply();
  },
});

window.addEventListener('resize', apply);
apply();
