/**
 * Guided onboarding tooltip sequence with a gliding spotlight ring.
 *
 * Advancing smoothly interpolates the spotlight frame from the previous UI anchor to the next,
 * moves the popover card alongside it with directional pointer placement, and updates step progress.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE_DURATION = 1.05; // seconds for the spotlight and tooltip to travel to the next anchor
const CONTENT_DURATION = 0.65; // seconds for the new step copy and progress bar to settle
const SPOTLIGHT_PAD = 8; // px breathing room around the highlighted UI target
const TOOLTIP_GAP = 18; // px separation between the spotlight edge and tooltip card
const PULSE_PERIOD = 1.4; // seconds per ambient halo pulse on the spotlight frame
// ---------------------------------------------------------------------------------------------

const STEPS = [
  {
    anchor: '[data-anchor="pipelines"]',
    side: 'right',
    title: 'Connect live data pipelines',
    copy: 'Monitor warehouse syncs and inspect row-level freshness across all 14 connected sources.',
  },
  {
    anchor: '[data-anchor="range"]',
    side: 'bottom',
    title: 'Compare cohort windows',
    copy: 'Switch between 7, 30, and 90 day rolling views to isolate activation lifts after each release.',
  },
  {
    anchor: '[data-anchor="create"]',
    side: 'bottom-left',
    title: 'Author SQL or visual queries',
    copy: 'Launch a new query canvas with autocomplete, version history, and instant chart previews.',
  },
  {
    anchor: '[data-anchor="feed"]',
    side: 'left',
    title: 'Track workspace activity',
    copy: 'Review team annotations, automated sync summaries, and alert changes in one timeline.',
  },
];

const spotlight = document.querySelector('[data-spotlight]');
const pulse = document.querySelector('[data-pulse]');
const tooltip = document.querySelector('[data-tooltip]');
const arrow = document.querySelector('[data-arrow]');
const badge = document.querySelector('[data-badge]');
const titleEl = document.querySelector('[data-title]');
const copyEl = document.querySelector('[data-copy]');
const bodyEl = document.querySelector('[data-body]');
const fillEl = document.querySelector('[data-fill]');
const dotsWrap = document.querySelector('[data-dots]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

const dots = STEPS.map((_, i) => {
  const dot = document.createElement('span');
  dot.className = 'dot' + (i === 0 ? ' active' : '');
  dotsWrap.appendChild(dot);
  return dot;
});

let current = 0;
let activeTl = null;

function computePlacement(step) {
  const el = document.querySelector(step.anchor);
  const r = el.getBoundingClientRect();
  const spot = {
    x: r.left - SPOTLIGHT_PAD,
    y: r.top - SPOTLIGHT_PAD,
    width: r.width + SPOTLIGHT_PAD * 2,
    height: r.height + SPOTLIGHT_PAD * 2,
  };
  const tw = tooltip.offsetWidth;
  const th = tooltip.offsetHeight;
  let tx = spot.x;
  let ty = spot.y + spot.height + TOOLTIP_GAP;
  let ax = 28;
  let ay = -6;

  if (step.side === 'right') {
    tx = spot.x + spot.width + TOOLTIP_GAP;
    ty = Math.max(24, spot.y - 16);
    ax = -6;
    ay = Math.min(th - 28, Math.max(20, spot.y + spot.height / 2 - ty - 6));
  } else if (step.side === 'bottom') {
    tx = Math.min(window.innerWidth - tw - 24, Math.max(24, spot.x + spot.width / 2 - tw / 2));
    ty = spot.y + spot.height + TOOLTIP_GAP;
    ax = Math.min(tw - 28, Math.max(20, spot.x + spot.width / 2 - tx - 6));
    ay = -6;
  } else if (step.side === 'bottom-left') {
    tx = Math.min(window.innerWidth - tw - 24, spot.x + spot.width - tw);
    ty = spot.y + spot.height + TOOLTIP_GAP;
    ax = Math.min(tw - 28, Math.max(20, spot.x + spot.width / 2 - tx - 6));
    ay = -6;
  } else if (step.side === 'left') {
    tx = Math.max(24, spot.x - tw - TOOLTIP_GAP);
    ty = Math.max(24, spot.y + 12);
    ax = tw - 6;
    ay = 30;
  }

  return { spot, tx, ty, ax, ay };
}

function setContent(index) {
  const step = STEPS[index];
  badge.textContent = `Step ${index + 1} of ${STEPS.length}`;
  titleEl.textContent = step.title;
  copyEl.textContent = step.copy;
  dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
  prevBtn.style.visibility = index === 0 ? 'hidden' : 'visible';
  nextBtn.textContent = index === STEPS.length - 1 ? 'Restart tour ↺' : 'Next step →';
}

function placeInstant(index) {
  setContent(index);
  const { spot, tx, ty, ax, ay } = computePlacement(STEPS[index]);
  gsap.set(spotlight, { left: spot.x, top: spot.y, width: spot.width, height: spot.height });
  gsap.set(tooltip, { left: tx, top: ty, scale: 1, opacity: 1 });
  gsap.set(arrow, { left: ax, top: ay });
  gsap.set(fillEl, { scaleX: (index + 1) / STEPS.length });
}

function goTo(index) {
  current = (index + STEPS.length) % STEPS.length;
  if (activeTl) activeTl.kill();
  const nextStep = STEPS[current];
  const targetRatio = (current + 1) / STEPS.length;

  activeTl = gsap.timeline();
  activeTl.to(bodyEl, { opacity: 0, y: -6, duration: 0.22, ease: 'power2.in' }, 0);
  activeTl.add(() => {
    setContent(current);
    const { spot, tx, ty, ax, ay } = computePlacement(nextStep);
    gsap.to(spotlight, {
      left: spot.x,
      top: spot.y,
      width: spot.width,
      height: spot.height,
      duration: GLIDE_DURATION,
      ease: 'power3.inOut',
    });
    gsap.to(tooltip, {
      left: tx,
      top: ty,
      duration: GLIDE_DURATION,
      ease: 'power3.inOut',
    });
    gsap.to(arrow, { left: ax, top: ay, duration: GLIDE_DURATION * 0.7, ease: 'power2.out' });
  }, 0.16);
  activeTl.fromTo(
    tooltip,
    { scale: 0.96 },
    { scale: 1, duration: CONTENT_DURATION, ease: 'back.out(1.6)' },
    GLIDE_DURATION * 0.75,
  );
  activeTl.fromTo(
    bodyEl,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: CONTENT_DURATION, ease: 'power3.out' },
    GLIDE_DURATION * 0.65,
  );
  activeTl.to(
    fillEl,
    { scaleX: targetRatio, duration: CONTENT_DURATION + 0.3, ease: 'power2.out' },
    GLIDE_DURATION * 0.45,
  );
}

nextBtn.addEventListener('click', () => goTo(current + 1));
prevBtn.addEventListener('click', () => goTo(current - 1));
window.addEventListener('resize', () => placeInstant(current));

placeInstant(0);
gsap.fromTo(
  pulse,
  { scale: 0.98, opacity: 0.75 },
  { scale: 1.07, opacity: 0, duration: PULSE_PERIOD, ease: 'power2.out', repeat: -1 },
);
