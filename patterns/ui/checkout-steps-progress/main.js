/**
 * Checkout steps advancing with a continuous progress line.
 *
 * One GSAP timeline drives the horizontal progress fill, leading pulse dot, node checkmarks,
 * halo rings, and sliding step panels so every stage change stays choreographed in lockstep.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_DURATION = 2.0; // seconds for the progress line and step transition
const LINE_EASE = 'power1.inOut'; // smooth sweep across the horizontal progress track
const PANEL_SHIFT = 44; // px horizontal travel for incoming and outgoing step panels
const STAGGER = 0.14; // seconds between staggered rows inside the arriving step
// ---------------------------------------------------------------------------------------------

const nodes = [...document.querySelectorAll('[data-step]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const fill = document.querySelector('[data-fill]');
const head = document.querySelector('[data-head]');
const nextBtn = document.querySelector('[data-next]');
const prevBtn = document.querySelector('[data-prev]');
const stepLabel = document.querySelector('[data-step-label]');
const pctLabel = document.querySelector('[data-pct]');
const shippingLabel = document.querySelector('[data-shipping]');
const totalLabel = document.querySelector('[data-total]');

const CTA_TEXT = ['Continue to Payment', 'Review Order', 'Restart Checkout'];
const SHIPPING_TEXT = ['Calculated next', '$18.00', '$18.00'];
const TOTAL_TEXT = ['$240.00', '$258.00', '$258.00'];

let current = 0;
let activeTl = null;
const progress = { value: 0 };

// Set initial panel positions explicitly before any interaction.
panels.forEach((panel, index) => {
  gsap.set(panel, { autoAlpha: index === 0 ? 1 : 0, x: index === 0 ? 0 : PANEL_SHIFT });
});
gsap.set(prevBtn, { autoAlpha: 0.35 });

function updateProgressVisuals() {
  const pct = Math.round(progress.value * 100);
  gsap.set(fill, { scaleX: progress.value });
  gsap.set(head, { left: `${progress.value * 100}%` });
  pctLabel.textContent = `${pct}%`;
  stepLabel.textContent = `Step ${current + 1} of ${nodes.length} · ${pct}%`;
}

function syncNodeStates(target) {
  nodes.forEach((node, index) => {
    node.classList.toggle('is-done', index < target);
    node.classList.toggle('is-active', index === target);
  });
}

function goToStep(target) {
  if (target === current) return;
  if (activeTl) activeTl.kill();

  const from = current;
  const direction = target > from ? 1 : -1;
  current = target;

  const targetProgress = target / (nodes.length - 1);
  const outgoing = panels[from];
  const incoming = panels[target];
  const staggerItems = incoming.querySelectorAll('[data-stagger]');
  const targetHalo = nodes[target].querySelector('[data-halo]');

  // Mark completed steps immediately when moving forward so the checkmark pops at start.
  if (direction > 0) {
    nodes[from].classList.remove('is-active');
    nodes[from].classList.add('is-done');
  } else {
    syncNodeStates(target);
  }

  nextBtn.textContent = CTA_TEXT[target];
  gsap.to(prevBtn, { autoAlpha: target === 0 ? 0.35 : 1, duration: 0.3 });

  activeTl = gsap.timeline({
    onComplete() {
      syncNodeStates(target);
      gsap.to(head, { scale: 0, duration: 0.25, ease: 'power2.in' });
    },
  });

  // 1. Pop the leading indicator dot and sweep the progress line smoothly across the track.
  activeTl
    .to(head, { scale: 1, duration: 0.25, ease: 'back.out(2)' }, 0)
    .to(
      progress,
      {
        value: targetProgress,
        duration: STEP_DURATION * 0.78,
        ease: LINE_EASE,
        onUpdate: updateProgressVisuals,
      },
      0.08
    );

  // 2. Slide out the previous step panel and usher in the next step panel.
  activeTl
    .to(outgoing, { x: -PANEL_SHIFT * direction, autoAlpha: 0, duration: STEP_DURATION * 0.38, ease: 'power2.in' }, 0.18)
    .fromTo(
      incoming,
      { x: PANEL_SHIFT * direction, autoAlpha: 0 },
      { x: 0, autoAlpha: 1, duration: STEP_DURATION * 0.45, ease: 'power3.out' },
      STEP_DURATION * 0.44
    );

  // 3. Stagger options or review rows inside the newly revealed step.
  if (staggerItems.length) {
    activeTl.fromTo(
      staggerItems,
      { y: 14, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.48, stagger: STAGGER, ease: 'power2.out' },
      STEP_DURATION * 0.56
    );
  }

  // 4. Activate destination step node with an expanding halo ring and update totals.
  activeTl.call(
    () => {
      syncNodeStates(target);
      shippingLabel.textContent = SHIPPING_TEXT[target];
      totalLabel.textContent = TOTAL_TEXT[target];
    },
    null,
    STEP_DURATION * 0.72
  );

  activeTl.fromTo(
    targetHalo,
    { scale: 0.72, opacity: 0.9 },
    { scale: 1.35, opacity: 0, duration: 0.65, ease: 'power2.out' },
    STEP_DURATION * 0.72
  );
}

nextBtn.addEventListener('click', () => {
  goToStep((current + 1) % nodes.length);
});

prevBtn.addEventListener('click', () => {
  if (current > 0) goToStep(current - 1);
});

nodes.forEach((node, index) => {
  node.addEventListener('click', () => goToStep(index));
});
