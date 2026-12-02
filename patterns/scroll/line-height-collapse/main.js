/**
 * Line height collapse: a contents list is pinned in view while scroll drives its leading
 * from a quarter-viewport apart down to a tight index. The gaps between lines and the type
 * size are written to two CSS custom properties on the list, so the whole stack appears to
 * breathe in as the reader scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the collapse lags behind the scroll
const GAP_FROM = 0.18; // gap between lines at the start, as a multiple of viewport height
const GAP_TO = 12; // gap between lines when collapsed, in px
const FS_FROM = 18; // line type size at the start, in px
const FS_TO = 46; // line type size when collapsed, in px
const LEAD_FROM = 260; // leading percentage shown in the footer at the start
const LEAD_TO = 112; // leading percentage shown when collapsed
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const read = document.querySelector('[data-read]');

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t); // dwell at both ends of the collapse

function apply(progress) {
  const t = smooth(progress);
  list.style.setProperty('--gap', `${lerp(GAP_FROM * window.innerHeight, GAP_TO, t).toFixed(1)}px`);
  list.style.setProperty('--fs', `${lerp(FS_FROM, FS_TO, t).toFixed(1)}px`);
  read.textContent = `${Math.round(lerp(LEAD_FROM, LEAD_TO, t))}%`;
}

const state = { progress: 0 };
gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-stage]',
    start: 'top top',
    end: '+=300%',
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
  },
}).to(state, { progress: 1, onUpdate: () => apply(state.progress) }, 0);
apply(0);
