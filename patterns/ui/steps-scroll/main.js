/**
 * Process steps that light up as you scroll. The section stays sticky for the height of its
 * track; one scrubbed timeline draws a rail from left to right and, each time the rail's head
 * reaches a step, fills its number, gives it a small pop and brings its copy up to full
 * strength. A counter in the corner names the step that was reached last.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK = 2400; // px of scroll spent walking through the steps
const SCRUB = 0.6; // seconds the rail lags behind the scroll
const LIGHT = 0.05; // share of the track in which a step lights up
const NODE_POP = 1.22; // scale a step's number jumps to when the rail reaches it
const ACCENT = '#e2452b';
const PAPER = '#f7f5f0';
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const steps = gsap.utils.toArray('[data-step]');
const rail = track.querySelector('.rail');
const fill = track.querySelector('[data-fill]');
const head = track.querySelector('[data-head]');
const count = track.querySelector('[data-count]');
const name = track.querySelector('[data-name]');
track.style.height = `calc(100vh + ${TRACK}px)`;

let active = 1;
// The counter rolls to the step that was reached last.
function setActive(index) {
  if (index === active) return;
  active = index;
  gsap
    .timeline()
    .to([count, name], { yPercent: -30, autoAlpha: 0, duration: 0.16, ease: 'power2.in' })
    .add(() => {
      count.textContent = String(index).padStart(2, '0');
      name.textContent = steps[index - 1].dataset.step;
    })
    .fromTo([count, name], { yPercent: 30, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.34, ease: 'power3.out' });
}

const walk = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate: (self) => setActive(Math.min(steps.length, Math.floor(self.progress * steps.length) + 1)),
  },
});
walk
  .fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0)
  .fromTo(head, { x: 0 }, { x: () => rail.clientWidth, duration: 1 }, 0);

// The first step is lit from the start; each of the others lights when the head arrives.
steps.forEach((step, index) => {
  if (!index) return;
  const at = index / steps.length;
  const node = step.querySelector('.node');
  walk
    .to(node, { backgroundColor: ACCENT, borderColor: ACCENT, color: PAPER, duration: LIGHT, ease: 'power1.out' }, at)
    .to(node, { scale: NODE_POP, duration: LIGHT, ease: 'power2.out' }, at)
    .to(node, { scale: 1, duration: LIGHT, ease: 'power2.inOut' }, at + LIGHT)
    .to(step, { opacity: 1, duration: LIGHT }, at);
});
