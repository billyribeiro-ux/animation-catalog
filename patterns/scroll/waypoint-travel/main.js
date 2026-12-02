/**
 * Waypoint travel. One fixed image card hops between a tilted slot in each section. Its centre
 * and rotation are interpolated between neighbouring slots in document space, from a single
 * scrubbed timeline, so the card lifts off with the leaving section and lands in the next.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the card lags behind the scroll
const TRAVEL = 0.84; // share of each hop spent moving; the rest is a rest in the slot
const LAG = 0.75; // how far the card falls behind the scroll mid-hop (0 is a straight line)
const LIFT = 0.06; // how much the card shrinks at the top of its arc
// ---------------------------------------------------------------------------------------------

const slots = [...document.querySelectorAll('.slot')];
const card = document.querySelector('[data-card]');
const pictures = [...card.querySelectorAll('img')];
const readout = document.querySelector('[data-readout]');
const SEGMENT = 1 / (slots.length - 1); // one-viewport sections split the track into equal hops

// Each slot is a waypoint: its centre in document space plus the tilt the card takes there.
let waypoints = [];
let size = { w: 0, h: 0 };
const measure = () => {
  slots.forEach((slot) =>
    gsap.set(slot, { rotation: Number(slot.dataset.tilt), y: (window.innerHeight * Number(slot.dataset.shift || 0)) / 100 }),
  );
  waypoints = slots.map((slot) => {
    const box = slot.getBoundingClientRect();
    return { x: box.left + box.width / 2 + window.scrollX, y: box.top + box.height / 2 + window.scrollY, r: Number(slot.dataset.tilt) };
  });
  size = { w: card.offsetWidth, h: card.offsetHeight };
};
measure();
ScrollTrigger.addEventListener('refresh', measure);

// Every hop tweens its own progress from 0 to 1; the card's place is derived from them below.
const hops = slots.slice(1).map(() => ({ t: 0 }));
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '.story', start: 'top top', end: 'bottom bottom', scrub: SCRUB, invalidateOnRefresh: true },
});
hops.forEach((hop, i) => {
  const at = i * SEGMENT;
  timeline.fromTo(hop, { t: 0 }, { t: 1, duration: SEGMENT * TRAVEL, ease: 'none' }, at + (SEGMENT * (1 - TRAVEL)) / 2);
  timeline.fromTo(pictures[i + 1], { autoAlpha: 0 }, { autoAlpha: 1, duration: SEGMENT * 0.3, ease: 'none' }, at + SEGMENT * 0.2);
});

// The ease works in document space: the card keeps pace with the page at both ends of a hop and
// falls behind it in the middle, which reads as lifting off and then settling into the next slot.
const drift = (t) => t - LAG * t * (1 - t) * (1 - t);
const mix = (a, b, t) => a + (b - a) * t;

gsap.ticker.add(() => {
  let i = 0;
  while (i < hops.length - 1 && hops[i].t >= 1) i++;
  const from = waypoints[i];
  const to = waypoints[i + 1];
  const e = drift(hops[i].t);
  const scale = 1 - LIFT * Math.sin(Math.PI * hops[i].t);
  const x = mix(from.x, to.x, e) - window.scrollX - size.w / 2;
  const y = mix(from.y, to.y, e) - window.scrollY - size.h / 2;
  card.style.transform = `translate(${x}px, ${y}px) rotate(${mix(from.r, to.r, e)}deg) scale(${scale})`;
  readout.textContent = String(i + 1 + (hops[i].t > 0.5 ? 1 : 0)).padStart(2, '0');
});
