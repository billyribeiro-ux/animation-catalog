/**
 * Stepped progress wizard: advancing through the 4-step onboarding stepper animates connecting
 * progress bars, draws emerald SVG checkmark strokes, blooms active step rings, and slides
 * contextual step panels into view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_DURATION = 0.72; // seconds for the connecting bar between steps to fill
const CHECK_DURATION = 0.55; // seconds for a completed step's SVG checkmark to draw
const RING_EASE = 'back.out(1.7)'; // spring curve for the active step's outer focus ring
const PANEL_SHIFT = 22; // px horizontal travel when the step body swaps
// ---------------------------------------------------------------------------------------------

const STEPS = [
  {
    title: 'Verify team owner account',
    desc: 'Confirm your primary identity and SSO domain before provisioning compute seats.',
    nextLabel: 'Continue to Workspace →',
    fields: [
      ['Owner Email', 'claire@atelier.design'],
      ['SSO Provider', 'Okta · SAML 2.0'],
    ],
  },
  {
    title: 'Configure workspace cluster',
    desc: 'Choose your default deployment region and enable automated preview environments.',
    nextLabel: 'Continue to Billing →',
    fields: [
      ['Workspace Slug', 'atelier-prod-eu'],
      ['Primary Region', 'Frankfurt · eu-central-1'],
    ],
  },
  {
    title: 'Select billing & seat allocation',
    desc: 'Lock in annual committed usage with pooled build minutes across every team.',
    nextLabel: 'Review & Launch →',
    fields: [
      ['Plan Tier', 'Scale · 25 Seats'],
      ['Payment Method', 'Corporate Visa •••• 4242'],
    ],
  },
  {
    title: 'Ready to launch workspace',
    desc: 'All checks passed. Your custom edge domain and CI runner tokens are provisioned.',
    nextLabel: 'Restart Wizard ↺',
    fields: [
      ['Provisioned URL', 'https://atelier.cloud'],
      ['Status', 'Verified · Ready to deploy'],
    ],
  },
];

const nodes = [...document.querySelectorAll('[data-step]')];
const bars = [...document.querySelectorAll('[data-bar]')];
const countEl = document.querySelector('[data-step-count]');
const panelTitle = document.querySelector('[data-panel-title]');
const panelDesc = document.querySelector('[data-panel-desc]');
const fieldsEl = document.querySelector('[data-fields]');
const nextBtn = document.querySelector('[data-next]');
const prevBtn = document.querySelector('[data-prev]');

const checkLengths = nodes.map((node) => {
  const check = node.querySelector('[data-check]');
  const length = check.getTotalLength();
  gsap.set(check, { strokeDasharray: length, strokeDashoffset: length });
  return length;
});

let currentStep = 0;
let wizardTl = null;

function applyStepVisuals(targetStep, animate = true) {
  const direction = targetStep >= currentStep ? 1 : -1;
  currentStep = targetStep;
  countEl.textContent = `STEP ${currentStep + 1} OF ${STEPS.length}`;
  nextBtn.textContent = STEPS[currentStep].nextLabel;

  if (wizardTl) wizardTl.kill();
  wizardTl = gsap.timeline();

  nodes.forEach((node, index) => {
    const isDone = index < currentStep;
    const isActive = index === currentStep;
    node.classList.toggle('is-done', isDone);
    node.classList.toggle('is-active', isActive);

    const badge = node.querySelector('[data-badge]');
    const ring = node.querySelector('[data-ring]');
    const num = node.querySelector('[data-num]');
    const check = node.querySelector('[data-check]');
    const len = checkLengths[index];

    const bg = isDone ? '#10b981' : isActive ? '#2563eb' : '#faf9f6';
    const border = isDone ? '#10b981' : isActive ? '#2563eb' : '#dcd7cc';
    const color = isDone || isActive ? '#ffffff' : '#7c766b';

    if (!animate) {
      gsap.set(badge, { backgroundColor: bg, borderColor: border, color });
      gsap.set(ring, { opacity: isActive ? 1 : 0, scale: isActive ? 1 : 0.72 });
      gsap.set(num, { opacity: isDone ? 0 : 1, scale: isDone ? 0.5 : 1 });
      gsap.set(check, { strokeDashoffset: isDone ? 0 : len });
      return;
    }

    const activeDelay = isActive ? BAR_DURATION * 0.85 : 0;

    wizardTl
      .to(
        badge,
        { backgroundColor: bg, borderColor: border, color, duration: 0.42, ease: 'power2.out' },
        isActive ? activeDelay : 0
      )
      .to(
        num,
        { opacity: isDone ? 0 : 1, scale: isDone ? 0.4 : 1, duration: 0.28, ease: 'power2.out' },
        0
      )
      .to(
        check,
        { strokeDashoffset: isDone ? 0 : len, duration: CHECK_DURATION, ease: 'power2.out' },
        isDone ? 0.14 : 0
      )
      .to(
        ring,
        {
          opacity: isActive ? 1 : 0,
          scale: isActive ? 1 : 0.72,
          duration: 0.65,
          ease: RING_EASE,
        },
        isActive ? activeDelay + 0.08 : 0
      );
  });

  bars.forEach((bar, index) => {
    const filled = index < currentStep ? 1 : 0;
    if (!animate) {
      gsap.set(bar, { scaleX: filled });
    } else {
      wizardTl.to(
        bar,
        { scaleX: filled, duration: BAR_DURATION, ease: 'power2.inOut' },
        0.22
      );
    }
  });

  if (animate) {
    const stepData = STEPS[currentStep];
    wizardTl
      .to(
        [panelTitle, panelDesc, fieldsEl],
        { opacity: 0.15, x: -direction * PANEL_SHIFT, duration: 0.34, ease: 'power2.in' },
        0.18
      )
      .add(() => {
        panelTitle.textContent = stepData.title;
        panelDesc.textContent = stepData.desc;
        fieldsEl.innerHTML = stepData.fields
          .map(([label, val]) => `<div class="field"><span>${label}</span><strong>${val}</strong></div>`)
          .join('');
      }, 0.54)
      .fromTo(
        [panelTitle, panelDesc, fieldsEl],
        { opacity: 0.15, x: direction * PANEL_SHIFT },
        { opacity: 1, x: 0, duration: 0.72, stagger: 0.08, ease: 'power3.out' },
        0.56
      );
  }
}

nextBtn.addEventListener('click', () => {
  const next = currentStep < STEPS.length - 1 ? currentStep + 1 : 0;
  applyStepVisuals(next, true);
});

prevBtn.addEventListener('click', () => {
  const prev = currentStep > 0 ? currentStep - 1 : 0;
  if (prev !== currentStep) applyStepVisuals(prev, true);
});

nodes.forEach((node, index) => {
  node.addEventListener('click', () => {
    if (index !== currentStep) applyStepVisuals(index, true);
  });
});

applyStepVisuals(0, false);
