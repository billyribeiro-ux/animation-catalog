/**
 * Multi-step form with a continuous animated progress line, node completion states,
 * and horizontally choreographed step panels.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINE_DURATION = 1.25; // seconds for the progress rail to travel between steps
const PANEL_SLIDE_X = 48; // horizontal px travel for exiting and entering step panels
const FIELD_STAGGER = 0.1; // seconds between fields entering on the new step
const HALO_DURATION = 0.7; // seconds for the active step node ring pulse
const EASE_LINE = 'power2.inOut';
const EASE_ENTER = 'power3.out';
// ---------------------------------------------------------------------------------------------

const STEP_NAMES = ['Project Scope', 'Schedule & Budget', 'Deliverables', 'Review Brief'];
const NEXT_LABELS = ['Continue to Schedule', 'Continue to Deliverables', 'Review Brief', 'Start Over'];

const railFill = document.querySelector('[data-rail-fill]');
const stepCounter = document.querySelector('[data-step-counter]');
const stepCaption = document.querySelector('[data-step-caption]');
const nodes = [...document.querySelectorAll('[data-step-node]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');
const nextLabel = document.querySelector('[data-next-label]');

let current = 0;
let activeTimeline = null;

function syncButtons(index) {
  prevBtn.disabled = index === 0;
  nextLabel.textContent = NEXT_LABELS[index];
  stepCounter.textContent = `STEP 0${index + 1} / 0${panels.length}`;
  stepCaption.textContent = STEP_NAMES[index];
}

function goToStep(nextIndex) {
  if (nextIndex === current) return;
  const targetIndex = (nextIndex + panels.length) % panels.length;
  const direction = targetIndex > current ? 1 : -1;
  const outgoing = panels[current];
  const incoming = panels[targetIndex];
  const incomingItems = [...incoming.querySelectorAll('[data-stagger]')];

  if (activeTimeline) activeTimeline.kill();

  const progress = targetIndex / (panels.length - 1);
  const tl = gsap.timeline();
  activeTimeline = tl;

  // Update node classes cleanly as the progress line reaches the target.
  nodes.forEach((node, idx) => {
    node.classList.toggle('is-done', idx < targetIndex);
    node.classList.toggle('is-active', idx === targetIndex);
  });

  // Animate the continuous progress line across the stepper rail.
  tl.to(railFill, { scaleX: progress, duration: LINE_DURATION, ease: EASE_LINE }, 0);

  // Slide out the current panel.
  tl.to(
    outgoing,
    {
      x: -PANEL_SLIDE_X * direction,
      autoAlpha: 0,
      duration: 0.5,
      ease: 'power2.in',
      onComplete() {
        outgoing.classList.remove('is-current');
        gsap.set(outgoing, { x: 0 });
      },
    },
    0.05
  );

  // Prepare incoming panel and stagger its title and fields into view.
  gsap.set(incoming, { x: PANEL_SLIDE_X * direction, autoAlpha: 0 });
  gsap.set(incomingItems, { y: 14, opacity: 0 });
  incoming.classList.add('is-current');

  tl.to(
    incoming,
    { x: 0, autoAlpha: 1, duration: 0.72, ease: EASE_ENTER },
    0.48
  );

  tl.to(
    incomingItems,
    { y: 0, opacity: 1, duration: 0.65, stagger: FIELD_STAGGER, ease: EASE_ENTER },
    0.62
  );

  // Pulse the newly active node halo as the progress rail arrives.
  const activeHalo = nodes[targetIndex].querySelector('[data-halo]');
  gsap.set(activeHalo, { scale: 0.75, opacity: 0 });
  tl.fromTo(
    activeHalo,
    { scale: 0.75, opacity: 0.85 },
    { scale: 1.48, opacity: 0, duration: HALO_DURATION, ease: 'power2.out' },
    LINE_DURATION * 0.72
  );

  current = targetIndex;
  syncButtons(current);
}

nextBtn.addEventListener('click', () => goToStep(current + 1));
prevBtn.addEventListener('click', () => goToStep(Math.max(0, current - 1)));
nodes.forEach((node, idx) => {
  node.addEventListener('click', () => goToStep(idx));
});

syncButtons(0);
