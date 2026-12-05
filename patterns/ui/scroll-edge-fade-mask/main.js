/**
 * Edge fade masks driven by scroll position. Two paper-coloured gradients are pinned to
 * the viewport's top and bottom edges; their heights are a direct function of scroll
 * progress. The top mask grows in once content starts moving beneath it, the bottom mask
 * melts away as the end of the page approaches, and the "keep reading" hint inside it
 * fades with it — so the page always says where more content waits, and when it is done.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the masks lag behind the scroll
const FADE_MAX = 110; // px height of a fully grown edge mask
const RAMP = 0.14; // fraction of the scroll range over which a mask grows or melts
// ---------------------------------------------------------------------------------------------

const topFade = document.querySelector('[data-fade-top]');
const bottomFade = document.querySelector('[data-fade-bottom]');
const hint = bottomFade.querySelector('[data-hint]');
const prog = { p: 0 };

const smooth = (t) => {
  const c = gsap.utils.clamp(0, 1, t);
  return c * c * (3 - 2 * c);
};

function render() {
  const p = prog.p;
  const topK = smooth(p / RAMP);
  const bottomK = 1 - smooth((p - (1 - RAMP)) / RAMP);
  topFade.style.height = `${Math.round(FADE_MAX * topK)}px`;
  bottomFade.style.height = `${Math.round(FADE_MAX * bottomK)}px`;
  hint.style.opacity = bottomK.toFixed(3);
  hint.style.visibility = bottomK <= 0.02 ? 'hidden' : 'visible';
}

render();

gsap.timeline({
  scrollTrigger: { trigger: '.page', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate: render,
}).to(prog, { p: 1, ease: 'none', duration: 1 }, 0);
