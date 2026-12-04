/**
 * Ticket-stub tear. The page is a full-bleed event ticket split along a jagged dashed
 * perforation. On tear, the stub hinges off and falls, the body drops away with gravity,
 * and tonight's page is revealed behind. Both halves share one jagged edge so the tear
 * line meets exactly before it parts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TEAR_AT = 30; // perforation position, % of viewport height
const JAG = 5;      // torn edge roughness, % of viewport height
// ---------------------------------------------------------------------------------------------

const halfTop = document.querySelector('[data-half-top]');
const halfBody = document.querySelector('[data-half-body]');
const perfBits = [...document.querySelectorAll('[data-perf]')];
const backEls = [...document.querySelectorAll('[data-back] [data-reveal]')];
const tearBtn = document.querySelector('[data-tear-btn]');
const againBtn = document.querySelector('[data-again]');

// One shared tear curve: y offsets around the perforation, complementary on both halves.
const N = 28;
const dip = (i) => JAG * 0.5 * Math.sin(i * 12.9898 + 4.1);
const BASE = TEAR_AT - 2; // jag crest stays inside the top half
const poly = (pts) => `polygon(${pts.map((p) => `${p[0]}% ${p[1]}%`).join(', ')})`;
const topPts = [];
const bodyPts = [];
for (let i = 0; i <= N; i++) {
  const x = (i / N) * 100;
  topPts.push([x, ((BASE + dip(i)) / TEAR_AT) * 100]);
  bodyPts.push([x, ((BASE + dip(i) - TEAR_AT) / (100 - TEAR_AT)) * 100]);
}
halfTop.style.clipPath = poly([[0, 0], [100, 0], ...topPts.slice().reverse()]);
halfBody.style.clipPath = poly([...bodyPts, [100, 100], [0, 100]]);
gsap.set(halfTop, { transformOrigin: '50% 100%' });

let playing = false;
const tl = gsap.timeline({
  paused: true,
  onComplete: () => {
    playing = false;
  },
});
tl
  // a short pull against the perforation before it gives
  .to([halfTop, halfBody], { x: (i) => (i === 0 ? -3 : 3), duration: 0.18, ease: 'power1.inOut' }, 0)
  .to(perfBits, { opacity: 0, duration: 0.25, ease: 'none' }, 0.12)
  // the stub hinges off the tear line and falls forward
  .to(halfTop, { rotationX: 76, y: 46, duration: 1.05, ease: 'power2.in' }, 0.16)
  .to(halfTop, { autoAlpha: 0, duration: 0.25, ease: 'none' }, 0.9)
  // the body drops away with gravity
  .to(halfBody, { y: () => window.innerHeight * 1.3, x: -36, rotation: 4, duration: 1.5, ease: 'power3.in' }, 0.5)
  .from(backEls, { y: 44, autoAlpha: 0, duration: 0.7, stagger: 0.09, ease: 'power3.out' }, 0.9);

const tear = () => {
  if (playing) return;
  playing = true;
  tearBtn.disabled = true;
  tl.play(0);
};
tearBtn.addEventListener('click', tear);
againBtn.addEventListener('click', () => {
  if (playing) return;
  tearBtn.disabled = false;
  tl.play(0);
});
