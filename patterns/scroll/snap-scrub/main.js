/**
 * Snap + scrub. CSS scroll snapping on the root scroller locks each gesture onto one of five
 * full-screen states, while a single scrubbed timeline keeps the page continuous between the
 * snaps: the giant word stack rolls through the five state words, the background wash
 * interpolates between the five state colours, and each panel's copy slides in as the panel
 * arrives and out as it leaves. Between two snap points everything is mid-flight; at rest it
 * always settles exactly on a state.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the wash and the word stack lag behind the scroll
// One background wash per state; the timeline crossfades between neighbours.
const COLORS = ['#111a33', '#0d2a24', '#2c1330', '#30160b', '#0d0e13'];
// ---------------------------------------------------------------------------------------------

const wash = document.querySelector('[data-wash]');
const roll = document.querySelector('[data-roll]');
const stack = document.querySelector('[data-stack]');
const words = [...stack.children];
const counter = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '.story',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const index = Math.min(words.length, 1 + Math.floor(self.progress * words.length * 0.999));
      counter.textContent = String(index).padStart(2, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

const segments = COLORS.length - 1;
for (let i = 1; i < COLORS.length; i++) {
  timeline.to(wash, { backgroundColor: COLORS[i], duration: 1 / segments }, (i - 1) / segments);
}
timeline.fromTo(
  stack,
  { y: 0 },
  { y: () => -roll.clientHeight * (words.length - 1) },
  0
);

gsap.utils.toArray('.panel').forEach((panel) => {
  const copy = panel.querySelector('.copy');
  gsap.fromTo(
    copy,
    { autoAlpha: 0, y: 90 },
    {
      autoAlpha: 1,
      y: 0,
      ease: 'none',
      scrollTrigger: { trigger: panel, start: 'top bottom', end: 'top 25%', scrub: true },
    }
  );
  gsap.to(copy, {
    autoAlpha: 0,
    y: -70,
    ease: 'none',
    scrollTrigger: { trigger: panel, start: 'bottom 85%', end: 'bottom 35%', scrub: true },
  });
});
