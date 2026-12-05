/**
 * Wizard branch rail fork. The stepper rail is an SVG track. Choosing one of the two paths
 * redraws the base line bright, draws a fork out of it (stroke-dash tweens), commits the
 * chosen branch in colour at full weight while the other branch and its option card fade
 * back, then slides the chosen branch's panel in over the reserved slot.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_DRAW = 0.5; // seconds the base line takes to redraw bright
const BRANCH_DRAW = 0.8; // seconds each branch takes to draw out
const BRANCH_GAP = 0.12; // seconds the second branch lags the first
const FORK_AT = 0.35; // timeline moment the branches start drawing
const COMMIT_AT = 1.0; // timeline moment the chosen branch commits in colour
const PANEL_AT = 1.2; // timeline moment the chosen panel starts sliding in
const PANEL_SLIDE = 1.05; // seconds the panel takes to arrive
// ---------------------------------------------------------------------------------------------

const base = document.querySelector('.rail-base');
const branches = gsap.utils.toArray('.rail-branch');
const tags = gsap.utils.toArray('.rail-tag');
const options = gsap.utils.toArray('.branch-option');
const panels = gsap.utils.toArray('.panel');
const resetButton = document.querySelector('[data-reset]');

// Park every rail segment on its own dash length so drawing is a dash-offset tween away.
const stroked = [base, ...branches];
const lengthOf = new Map();
stroked.forEach((path) => {
  const len = path.getTotalLength();
  lengthOf.set(path, len);
  path.style.strokeDasharray = String(len);
  path.style.strokeDashoffset = '0';
});
gsap.set(branches, { opacity: 0 });
gsap.set(tags, { autoAlpha: 0, y: 5 });
gsap.set(panels, { autoAlpha: 0, x: 72 });

function initial() {
  gsap.set(base, { strokeDashoffset: 0, stroke: '#3a4150', strokeWidth: 2 });
  branches.forEach((path) => {
    gsap.set(path, { strokeDashoffset: lengthOf.get(path), opacity: 0, strokeWidth: 2 });
  });
  gsap.set(tags, { autoAlpha: 0, y: 5 });
  gsap.set(panels, { autoAlpha: 0, x: 72 });
  gsap.set(options, { autoAlpha: 1, scale: 1 });
  options.forEach((option) => {
    gsap.set(option.querySelector('.check-badge'), { autoAlpha: 0, scale: 0.4 });
    option.style.pointerEvents = 'auto';
  });
}

let current = null;

function choose(branchKey) {
  if (current) current.kill();
  initial();

  const chosenBranch = branches.find((path) => path.dataset.branch === branchKey);
  const lostBranch = branches.find((path) => path !== chosenBranch);
  const chosenTag = tags.find((tag) => tag.dataset.branch === branchKey);
  const lostTag = tags.find((tag) => tag !== chosenTag);
  const chosenPanel = panels.find((panel) => panel.dataset.panel === branchKey);
  const chosenOption = options.find((option) => option.dataset.branch === branchKey);
  const lostOption = options.find((option) => option !== chosenOption);

  const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
  current = tl;

  tl.set(base, { strokeDashoffset: lengthOf.get(base) }, 0)
    .to(base, { strokeDashoffset: 0, stroke: '#99a2b4', duration: BASE_DRAW }, 0.02)
    .to(branches, { opacity: 1, duration: 0.25, ease: 'none' }, FORK_AT)
    .to(chosenBranch, { strokeDashoffset: 0, duration: BRANCH_DRAW, ease: 'power2.out' }, FORK_AT)
    .to(lostBranch, { strokeDashoffset: 0, duration: BRANCH_DRAW, ease: 'power2.out' }, FORK_AT + BRANCH_GAP)
    .to(chosenTag, { autoAlpha: 1, y: 0, duration: 0.4 }, FORK_AT + BRANCH_DRAW * 0.7)
    .to(lostTag, { autoAlpha: 1, y: 0, duration: 0.4 }, FORK_AT + BRANCH_GAP + BRANCH_DRAW * 0.7)
    // Commit the chosen path; retire the other one.
    .to(chosenBranch, { strokeWidth: 3.5, duration: 0.45 }, COMMIT_AT)
    .to(lostBranch, { opacity: 0.12, duration: 0.45 }, COMMIT_AT)
    .to(lostTag, { autoAlpha: 0, duration: 0.35 }, COMMIT_AT)
    .to(lostOption, { autoAlpha: 0.45, scale: 0.985, duration: 0.5 }, COMMIT_AT)
    .to(chosenOption.querySelector('.check-badge'), { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'back.out(2.2)' }, COMMIT_AT)
    // The chosen branch's panel slides in over the reserved slot.
    .to(chosenPanel, { autoAlpha: 1, x: 0, duration: PANEL_SLIDE, ease: 'power3.out' }, PANEL_AT);

  options.forEach((option) => {
    option.style.pointerEvents = 'none';
  });
}

options.forEach((option) => {
  option.addEventListener('click', () => choose(option.dataset.branch));
});
resetButton.addEventListener('click', () => {
  if (current) current.kill();
  current = null;
  initial();
});

initial();
