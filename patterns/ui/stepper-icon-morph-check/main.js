/**
 * Stepper icon morph check: each step's vector numeral path morphs seamlessly into a checkmark
 * path via MorphSVGPlugin as the step completes, paired with an emerald badge fill, a ripple
 * ring pulse, and a synchronized connector draw into the next active stage.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.65; // seconds for the numeral stroke to morph into a checkmark
const CONNECTOR_DURATION = 1.1; // seconds for the connector line to fill toward the next step
const RING_SCALE = 1.38; // expansion multiplier of the completion ring burst
const EASE = 'power2.inOut';
const CHECK_PATH = 'M8.5 16.8 L14 22.2 L23.8 10.2';
// ---------------------------------------------------------------------------------------------

const steps = [...document.querySelectorAll('[data-step-item]')];
const connectors = [...document.querySelectorAll('[data-connector]')];
const details = [...document.querySelectorAll('[data-detail]')];
const statusPill = document.querySelector('[data-status]');
const completeBtn = document.querySelector('[data-complete]');
const ctaLabel = document.querySelector('[data-cta-label]');
const resetBtn = document.querySelector('[data-reset]');

// Preserve each step's original geometric numeral path so Reset can morph checks back cleanly.
const numeralPaths = steps.map((step) => step.querySelector('[data-glyph]').getAttribute('d'));
let completed = 0;

function setActiveStyling(index, immediate = false) {
  const duration = immediate ? 0 : 0.7;
  steps.forEach((step, idx) => {
    if (idx < completed) return;
    const isActive = idx === index;
    const badge = step.querySelector('[data-badge]');
    const glyph = step.querySelector('[data-glyph]');
    const title = step.querySelector('.step-title');

    gsap.to(badge, {
      borderColor: isActive ? '#34d399' : 'rgba(237, 243, 240, 0.18)',
      backgroundColor: isActive ? '#172b25' : '#17211f',
      scale: isActive ? 1.06 : 1,
      duration,
      ease: EASE,
    });
    gsap.to(glyph, {
      stroke: isActive ? '#edf3f0' : '#7b9088',
      duration,
      ease: EASE,
    });
    gsap.to(title, {
      color: isActive ? '#edf3f0' : '#859891',
      duration,
      ease: EASE,
    });
  });
}

function showDetail(index, immediate = false) {
  const safeIndex = Math.min(index, details.length - 1);
  details.forEach((panel, idx) => {
    const active = idx === safeIndex;
    if (immediate) {
      gsap.set(panel, { autoAlpha: active ? 1 : 0, y: 0 });
    } else if (active) {
      gsap.fromTo(
        panel,
        { autoAlpha: 0, y: 18 },
        { autoAlpha: 1, y: 0, duration: 0.9, delay: 0.45, ease: 'power2.out' },
      );
    } else {
      gsap.to(panel, { autoAlpha: 0, y: -14, duration: 0.55, ease: 'power2.in' });
    }
  });
}

function updateLabels() {
  statusPill.textContent = `${completed} / ${steps.length} verified`;
  ctaLabel.textContent = completed < steps.length ? `Complete Step ${completed + 1}` : 'All Steps Verified';
}

function completeCurrentStep() {
  if (completed >= steps.length) {
    resetAll();
    return;
  }

  const idx = completed;
  completed += 1;

  const step = steps[idx];
  const badge = step.querySelector('[data-badge]');
  const ring = step.querySelector('[data-ring]');
  const glyph = step.querySelector('[data-glyph]');
  const title = step.querySelector('.step-title');
  const connector = connectors[idx];

  const tl = gsap.timeline();

  // Morph the vector numeral path directly into a checkmark while shifting badge to emerald.
  tl.to(
    glyph,
    {
      morphSVG: CHECK_PATH,
      stroke: '#071912',
      duration: MORPH_DURATION,
      ease: EASE,
    },
    0,
  );

  tl.to(
    badge,
    {
      backgroundColor: '#34d399',
      borderColor: '#34d399',
      scale: 1,
      duration: MORPH_DURATION * 0.85,
      ease: EASE,
    },
    0,
  );

  tl.fromTo(
    ring,
    { scale: 0.85, opacity: 0.85 },
    { scale: RING_SCALE, opacity: 0, duration: MORPH_DURATION, ease: 'power2.out' },
    0.15,
  );

  tl.to(title, { color: '#6ee7b7', duration: 0.8, ease: EASE }, 0.2);

  if (connector) {
    tl.to(
      connector,
      {
        scaleX: 1,
        duration: CONNECTOR_DURATION,
        ease: EASE,
      },
      0.35,
    );
  }

  updateLabels();
  setActiveStyling(completed, false);
  if (completed < steps.length) {
    showDetail(completed, false);
  }
}

function resetAll() {
  completed = 0;
  steps.forEach((step, idx) => {
    const glyph = step.querySelector('[data-glyph]');
    const ring = step.querySelector('[data-ring]');
    gsap.to(glyph, {
      morphSVG: numeralPaths[idx],
      duration: 0.9,
      ease: EASE,
    });
    gsap.set(ring, { opacity: 0, scale: 0.82 });
  });
  gsap.to(connectors, { scaleX: 0, duration: 0.7, ease: EASE });
  updateLabels();
  setActiveStyling(0, false);
  showDetail(0, false);
}

// Initial state: Step 1 active with crisp vector numerals 1–4.
setActiveStyling(0, true);
showDetail(0, true);
updateLabels();

completeBtn.addEventListener('click', completeCurrentStep);
resetBtn.addEventListener('click', resetAll);
