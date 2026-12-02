/**
 * Stepper dots progress: advancing a step fills the completed dot with solid accent ink, sweeps
 * the connecting progress rail smoothly across to the next dot, illuminates the active halo,
 * and crossfades the step panel in sync.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RAIL_DURATION = 1.45; // seconds for the connecting progress line to travel between dots
const DOT_DURATION = 0.7; // seconds for a completed dot to fill or an active halo to bloom
const PANEL_DURATION = 1.1; // seconds for the step content panels to crossfade
const PANEL_SHIFT = 30; // horizontal travel in pixels during panel crossfade
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const stepButtons = [...document.querySelectorAll('[data-step]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const railFill = document.querySelector('[data-rail-fill]');
const stepCounter = document.querySelector('[data-step-counter]');
const progressPct = document.querySelector('[data-progress-pct]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');
const nextLabel = document.querySelector('[data-next-label]');

const NEXT_LABELS = ['Continue to Palette', 'Continue to Domain', 'Continue to Launch', 'Restart Setup'];
const LAST = stepButtons.length - 1;
const meter = { pct: 0 };
let current = 0;
let activeTimeline = null;

function applyDotState(button, state, immediate) {
  const shell = button.querySelector('.dot-shell');
  const fill = button.querySelector('.dot-fill');
  const halo = button.querySelector('.dot-halo');
  const core = button.querySelector('.dot-core');
  const label = button.querySelector('.step-label');

  const isDone = state === 'done';
  const isActive = state === 'active';

  const duration = immediate ? 0 : DOT_DURATION;
  const tl = gsap.timeline();

  tl.to(shell, {
    borderColor: isDone || isActive ? '#c84b24' : '#dcd4c6',
    scale: isActive ? 1.12 : 1,
    duration,
    ease: isActive ? 'back.out(2)' : EASE,
  }, 0);

  tl.to(fill, {
    scale: isDone ? 1 : 0,
    duration,
    ease: isDone ? 'back.out(1.8)' : 'power2.out',
  }, 0);

  tl.to(halo, {
    scale: isActive ? 1 : 0.6,
    opacity: isActive ? 1 : 0,
    duration,
    ease: 'power2.out',
  }, 0);

  tl.to(core, {
    backgroundColor: isDone ? '#ffffff' : isActive ? '#c84b24' : '#c9bfb0',
    scale: isActive ? 1.25 : 1,
    duration,
    ease: EASE,
  }, 0);

  tl.to(label, {
    color: isDone || isActive ? '#191612' : '#8f8678',
    duration,
    ease: EASE,
  }, 0);

  return tl;
}

function goToStep(nextIndex, immediate = false) {
  const previous = current;
  const forward = nextIndex >= previous;
  current = nextIndex;

  if (activeTimeline) activeTimeline.kill();

  const progress = current / LAST;
  const targetPct = Math.round(progress * 100);
  stepCounter.textContent = `Step ${current + 1} of ${stepButtons.length}`;
  prevBtn.disabled = current === 0;
  nextLabel.textContent = NEXT_LABELS[current];

  if (immediate) {
    gsap.set(railFill, { scaleX: progress });
    meter.pct = targetPct;
    progressPct.textContent = `${targetPct}%`;
    stepButtons.forEach((btn, idx) => {
      const state = idx < current ? 'done' : idx === current ? 'active' : 'todo';
      applyDotState(btn, state, true);
    });
    panels.forEach((panel, idx) => {
      gsap.set(panel, { autoAlpha: idx === current ? 1 : 0, x: 0 });
    });
    return;
  }

  const tl = gsap.timeline();
  activeTimeline = tl;

  // Sweep the progress rail across and interpolate the percentage readout live.
  tl.to(railFill, {
    scaleX: progress,
    duration: RAIL_DURATION,
    ease: EASE,
  }, 0);

  tl.to(meter, {
    pct: targetPct,
    duration: RAIL_DURATION,
    ease: EASE,
    onUpdate() {
      progressPct.textContent = `${Math.round(meter.pct)}%`;
    },
  }, 0);

  // Completed dots fill right away; the arriving active dot blooms as the rail reaches it.
  stepButtons.forEach((btn, idx) => {
    const state = idx < current ? 'done' : idx === current ? 'active' : 'todo';
    const at = state === 'active' && forward ? RAIL_DURATION * 0.58 : 0.05;
    tl.add(applyDotState(btn, state, false), at);
  });

  // Crossfade outgoing and incoming step panels.
  if (previous !== current) {
    const dir = forward ? 1 : -1;
    tl.to(panels[previous], {
      autoAlpha: 0,
      x: -PANEL_SHIFT * dir,
      duration: PANEL_DURATION * 0.65,
      ease: 'power2.inOut',
    }, 0.1);

    tl.fromTo(
      panels[current],
      { autoAlpha: 0, x: PANEL_SHIFT * dir },
      {
        autoAlpha: 1,
        x: 0,
        duration: PANEL_DURATION * 0.8,
        ease: 'power2.out',
      },
      0.42,
    );
  }
}

goToStep(0, true);

nextBtn.addEventListener('click', () => {
  goToStep(current < LAST ? current + 1 : 0);
});

prevBtn.addEventListener('click', () => {
  if (current > 0) goToStep(current - 1);
});

stepButtons.forEach((button, index) => {
  button.addEventListener('click', () => {
    if (index !== current) goToStep(index);
  });
});
