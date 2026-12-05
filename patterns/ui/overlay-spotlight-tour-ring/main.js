/**
 * Onboarding coachmark with a spotlight cutout. One fixed div carries a huge box-shadow so
 * everything outside it dims, a ring breathes around the cutout, and on Next the whole
 * cutout glides to the next control while the coachmark swaps its copy and re-anchors.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE = 1.2; // seconds the cutout takes to glide to the next control — kept under the
// gate's last capture stop (~1.4s after the click) so the ring is seen resting on the target
const EASE = 'power2.inOut'; // glide curve
const PAD = 10; // px of breathing room around the highlighted control
const CARD_GAP = 16; // px between the cutout and the coachmark card
const INTRO = 0.55; // seconds the spotlight takes to appear on load
// ---------------------------------------------------------------------------------------------

const STEPS = [
  {
    sel: '[data-step="alerts"]',
    title: 'Get warned before overages',
    text: 'Usage alerts email the owners when renders pass 80% of the allowance. Leave them on for shared workspaces.',
  },
  {
    sel: '[data-step="name"]',
    title: 'Name the workspace',
    text: 'This name shows up on every shared link and invoice, so keep it the one people recognise.',
  },
  {
    sel: '[data-step="save"]',
    title: 'Save when ready',
    text: 'Edits stay staged until you save. After that teammates see them at once — no review queue.',
  },
];

const spot = document.querySelector('[data-spot]');
const ring = document.querySelector('[data-ring]');
const coach = document.querySelector('[data-coach]');
const stepLabel = document.querySelector('[data-coach-step]');
const titleEl = document.querySelector('[data-coach-title]');
const textEl = document.querySelector('[data-coach-text]');
const dots = [...document.querySelectorAll('[data-dots] i')];
const nextBtn = document.querySelector('[data-next]');
const backBtn = document.querySelector('[data-back]');
const skipBtn = document.querySelector('[data-skip]');
const doneChip = document.querySelector('[data-done]');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let index = 0;
let moving = false;
let flow = null;

function cutout(el) {
  const rect = el.getBoundingClientRect();
  return {
    left: rect.left - PAD,
    top: rect.top - PAD,
    width: rect.width + PAD * 2,
    height: rect.height + PAD * 2,
  };
}

function radiusOf(el) {
  const parsed = parseFloat(getComputedStyle(el).borderTopLeftRadius);
  return (Number.isFinite(parsed) ? parsed : 8) + PAD;
}

// Anchor the card to the cutout's destination rect, never to the spot's live inline style:
// mid-glide those values are still interpolating, which used to park the card ~70px high so
// it covered the very input the step was about.
function placeCard(bounds) {
  const cardWidth = coach.offsetWidth;
  const cardHeight = coach.offsetHeight;
  let top = bounds.top + bounds.height + CARD_GAP;
  if (top + cardHeight > window.innerHeight - 14) top = bounds.top - cardHeight - CARD_GAP;
  const left = Math.min(Math.max(14, bounds.left), window.innerWidth - cardWidth - 14);
  coach.style.left = `${Math.round(left)}px`;
  coach.style.top = `${Math.round(top)}px`;
}

function apply(i) {
  const step = STEPS[i];
  titleEl.textContent = step.title;
  textEl.textContent = step.text;
  stepLabel.textContent = `Step ${i + 1} of ${STEPS.length}`;
  nextBtn.textContent = i === STEPS.length - 1 ? 'Finish' : 'Next';
  dots.forEach((dot, dotIndex) => dot.classList.toggle('on', dotIndex === i));
}

function goTo(i) {
  if (moving || i < 0 || i >= STEPS.length) return;
  moving = true;
  index = i;
  flow?.kill();
  const el = document.querySelector(STEPS[i].sel);
  const dest = cutout(el);
  const radius = radiusOf(el);
  flow = gsap.timeline({ onComplete: () => (moving = false) });
  flow.to(coach, { autoAlpha: 0, y: 8, duration: REDUCED ? 0 : 0.28, ease: 'power1.in' }, 0);
  flow.to(spot, { left: dest.left, top: dest.top, width: dest.width, height: dest.height, borderRadius: radius, duration: REDUCED ? 0 : MOVE, ease: EASE }, 0);
  flow.to(ring, { borderRadius: radius + PAD, duration: REDUCED ? 0 : MOVE, ease: EASE }, 0);
  flow.add(() => {
    apply(i);
    placeCard(dest);
  }, REDUCED ? 0 : MOVE * 0.6);
  flow.fromTo(coach, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: REDUCED ? 0 : 0.5, ease: 'power2.out' }, REDUCED ? 0 : MOVE * 0.66);
}

function endTour() {
  flow?.kill();
  moving = false;
  gsap.to([spot, coach], { autoAlpha: 0, duration: REDUCED ? 0 : 0.5, ease: 'power1.inOut' });
  gsap.fromTo(
    doneChip,
    { autoAlpha: 0, y: 12 },
    { autoAlpha: 1, y: 0, duration: REDUCED ? 0 : 0.6, ease: 'power2.out', delay: REDUCED ? 0 : 0.35 }
  );
}

// First show: apply step one, park the cutout on it, then fade the whole rig in.
function start() {
  apply(0);
  const dest = cutout(document.querySelector(STEPS[0].sel));
  const radius = radiusOf(document.querySelector(STEPS[0].sel));
  gsap.set(spot, { left: dest.left, top: dest.top, width: dest.width, height: dest.height, borderRadius: radius });
  gsap.set(ring, { borderRadius: radius + PAD });
  placeCard(dest);
  const timeline = gsap.timeline();
  timeline.to(spot, { autoAlpha: 1, duration: REDUCED ? 0 : INTRO, ease: 'power1.inOut' }, 0);
  timeline.fromTo(coach, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: REDUCED ? 0 : INTRO + 0.15, ease: 'power2.out' }, REDUCED ? 0 : 0.12);
}

nextBtn.addEventListener('click', () => {
  if (index === STEPS.length - 1) endTour();
  else goTo(index + 1);
});
backBtn.addEventListener('click', () => goTo(index - 1));
skipBtn.addEventListener('click', endTour);

window.addEventListener('resize', () => {
  if (moving) return;
  const dest = cutout(document.querySelector(STEPS[index].sel));
  const radius = radiusOf(document.querySelector(STEPS[index].sel));
  gsap.set(spot, { left: dest.left, top: dest.top, width: dest.width, height: dest.height, borderRadius: radius });
  gsap.set(ring, { borderRadius: radius + PAD });
  placeCard(dest);
});

start();
