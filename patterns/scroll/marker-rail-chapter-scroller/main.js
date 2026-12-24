import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scroller = document.getElementById('scroller');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const proxy = { progress: 0 };

function syncScroll(p) {
  const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
  scroller.scrollTo({
    left: p * maxScroll,
    behavior: 'instant',
  });
}

// Only page scroll drives the horizontal scroller position.
// The marker rail ticks, active length/accent, and scroll button disabled states are pure CSS.
gsap.to(proxy, {
  progress: 1,
  ease: 'none',
  onUpdate: () => syncScroll(proxy.progress),
  scrollTrigger: {
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduceMotion ? false : 0.6,
    onRefresh: () => syncScroll(proxy.progress),
  },
});

window.addEventListener('resize', () => syncScroll(proxy.progress));
syncScroll(0);
