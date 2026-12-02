/**
 * Sequential feature coachmark with an animated canvas spotlight cutout.
 *
 * A 2D canvas draws the dimmed scrim and punches a rounded-rectangle hole with destination-out
 * compositing while GSAP smoothly interpolates the cutout geometry, glowing focus ring, and
 * anchored explanation popover between target interface elements.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPOT_DURATION = 1.65; // seconds for the spotlight cutout to glide and morph to the next target
const SPOT_EASE = 'power2.inOut'; // smooth acceleration curve across the dashboard
const SPOT_PADDING = 10; // px breathing room around the highlighted element
const SPOT_RADIUS = 16; // corner radius of the spotlight cutout
const SCRIM_COLOR = 'rgba(11, 15, 25, 0.72)'; // backdrop scrim opacity and tint
// ---------------------------------------------------------------------------------------------

const STEPS = [
  {
    selector: '[data-spot="0"]',
    place: 'right',
    title: 'Live Revenue Pulse',
    body: 'Track recurring revenue velocity in real time. Threshold alerts trigger automatically when daily growth deviates from trend.',
  },
  {
    selector: '[data-spot="1"]',
    place: 'right',
    title: 'Cohort Retention Velocity',
    body: 'Compare eight-week retention cohorts side by side to see exactly which onboarding changes lift long-term retention.',
  },
  {
    selector: '[data-spot="2"]',
    place: 'below-left',
    title: 'One-Click Executive Snapshots',
    body: 'Publish a live, read-only dashboard link or schedule weekly PDF digests directly for stakeholders.',
  },
  {
    selector: '[data-spot="3"]',
    place: 'right',
    title: 'Automated Playbooks',
    body: 'Trigger Slack alerts or CRM webhooks whenever a high-value workspace hits an activation milestone.',
  },
];

const canvas = document.querySelector('[data-scrim]');
const ctx = canvas.getContext('2d');
const ring = document.querySelector('[data-ring]');
const coachmark = document.querySelector('[data-coachmark]');
const stepEl = document.querySelector('[data-cm-step]');
const titleEl = document.querySelector('[data-cm-title]');
const bodyEl = document.querySelector('[data-cm-body]');
const dots = [...document.querySelectorAll('[data-cm-dots] span')];
const nextBtn = document.querySelector('[data-next]');
const prevBtn = document.querySelector('[data-prev]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const spot = { x: 0, y: 0, w: 0, h: 0, r: SPOT_RADIUS };
let current = 0;
let activeTl = null;

function resizeCanvas() {
  canvas.width = Math.round(window.innerWidth * DPR);
  canvas.height = Math.round(window.innerHeight * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawSpotlight() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  ctx.clearRect(0, 0, vw, vh);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = SCRIM_COLOR;
  ctx.fillRect(0, 0, vw, vh);

  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.roundRect(spot.x, spot.y, Math.max(1, spot.w), Math.max(1, spot.h), spot.r);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  gsap.set(ring, {
    x: spot.x,
    y: spot.y,
    width: spot.w,
    height: spot.h,
    borderRadius: spot.r,
  });
}

function measureTarget(index) {
  const el = document.querySelector(STEPS[index].selector);
  const rect = el.getBoundingClientRect();
  return {
    x: rect.left - SPOT_PADDING,
    y: rect.top - SPOT_PADDING,
    w: rect.width + SPOT_PADDING * 2,
    h: rect.height + SPOT_PADDING * 2,
    r: SPOT_RADIUS,
  };
}

function popoverCoords(rect, place) {
  const gap = 22;
  const popW = coachmark.offsetWidth || 320;
  const popH = coachmark.offsetHeight || 200;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let x = rect.x + rect.w + gap;
  let y = rect.y;

  if (place === 'below-left') {
    x = rect.x + rect.w - popW;
    y = rect.y + rect.h + gap;
  } else if (x + popW > vw - 20) {
    x = rect.x - popW - gap;
  }

  x = Math.max(20, Math.min(vw - popW - 20, x));
  y = Math.max(20, Math.min(vh - popH - 20, y));
  return { x, y };
}

function syncCopy(index) {
  const step = STEPS[index];
  stepEl.textContent = `Step ${index + 1} of ${STEPS.length}`;
  titleEl.textContent = step.title;
  bodyEl.textContent = step.body;
  nextBtn.textContent = index === STEPS.length - 1 ? 'Restart tour' : 'Next tip →';
  dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
  gsap.set(prevBtn, { autoAlpha: index === 0 ? 0.35 : 1 });
}

function placeInstant(index) {
  current = index;
  const rect = measureTarget(index);
  Object.assign(spot, rect);
  resizeCanvas();
  drawSpotlight();
  syncCopy(index);
  const pos = popoverCoords(rect, STEPS[index].place);
  gsap.set(coachmark, { x: pos.x, y: pos.y });
}

function goTo(index) {
  if (activeTl) activeTl.kill();
  current = index;
  const rect = measureTarget(index);
  const pos = popoverCoords(rect, STEPS[index].place);

  activeTl = gsap.timeline();

  activeTl
    .to([titleEl, bodyEl], { autoAlpha: 0, y: -6, duration: 0.28, ease: 'power2.in' }, 0)
    .to(spot, { ...rect, duration: SPOT_DURATION, ease: SPOT_EASE, onUpdate: drawSpotlight }, 0.05)
    .to(coachmark, { x: pos.x, y: pos.y, duration: SPOT_DURATION * 0.92, ease: SPOT_EASE }, 0.12)
    .call(() => syncCopy(index), null, SPOT_DURATION * 0.52)
    .fromTo(
      [titleEl, bodyEl],
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.08, ease: 'power2.out' },
      SPOT_DURATION * 0.56
    );
}

nextBtn.addEventListener('click', () => {
  goTo((current + 1) % STEPS.length);
});

prevBtn.addEventListener('click', () => {
  if (current > 0) goTo(current - 1);
});

window.addEventListener('resize', () => placeInstant(current));
placeInstant(0);
