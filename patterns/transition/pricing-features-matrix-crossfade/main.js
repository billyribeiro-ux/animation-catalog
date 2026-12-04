/**
 * Pricing matrix crossfade: every feature cell holds a two-line window (check above, dash
 * below). Switching plans rolls each cell's inner stack to the line matching the chosen
 * plan, one staggered beat after the next, so the whole matrix resolves cell by cell while
 * the active column head and plan button re-emphasise in the same moment.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_DURATION = 0.7; // seconds one cell takes to roll between its two lines
const STAGGER = 0.024; // seconds between successive cells
const EASE = 'power3.inOut';
const PLANS = ['draft', 'studio', 'atelier'];
const GROUPS = [
  ['Compose', [
    ['Unlimited boards', [1, 1, 1]],
    ['Custom templates', [0, 1, 1]],
    ['Field-level version history', [1, 1, 1]],
    ['Advanced field types', [0, 1, 1]],
    ['Rule-based automations', [0, 0, 1]],
  ]],
  ['Collaborate', [
    ['Guest reviewers', [1, 1, 1]],
    ['Shared workspaces', [0, 1, 1]],
    ['Live cursors and presence', [0, 1, 1]],
    ['Granular permissions', [0, 0, 1]],
    ['Comments and mentions', [1, 1, 1]],
  ]],
  ['Ship', [
    ['Roadmap timeline', [0, 1, 1]],
    ['API and webhooks', [0, 0, 1]],
    ['Single sign-on (SAML)', [0, 0, 1]],
    ['Audit log export', [0, 0, 1]],
    ['Priority support lane', [0, 1, 1]],
  ]],
];
// ---------------------------------------------------------------------------------------------

const matrix = document.querySelector('[data-matrix]');
const colHeads = [...document.querySelectorAll('.h-col')];
const buttons = [...document.querySelectorAll('[data-plan]')];
const stacks = [];
let current = 0;
let roll = null;

// Per plan, the stack either rests on the check (0) or rolls up to the dash (-50% of its
// own two-line height).
const yFor = (plan) => (i, el) => (el.dataset.inc[plan] === '1' ? 0 : -50);

GROUPS.forEach(([title, items]) => {
  const head = document.createElement('div');
  head.className = 'm-group';
  head.textContent = title;
  matrix.appendChild(head);
  items.forEach(([name, tiers]) => {
    const row = document.createElement('div');
    row.className = 'm-row';
    const label = document.createElement('span');
    label.className = 'name';
    label.textContent = name;
    row.appendChild(label);
    tiers.forEach((included, column) => {
      const cell = document.createElement('span');
      cell.className = 'cell';
      cell.innerHTML =
        '<span class="win"><span class="stack"><span class="mark yes">✓</span><span class="mark no">—</span></span></span>';
      const stack = cell.querySelector('.stack');
      stack.dataset.inc = tiers.join('');
      stacks.push(stack);
      row.appendChild(cell);
    });
    matrix.appendChild(row);
  });
});

function apply(plan, animate) {
  if (roll) roll.kill();
  const y = yFor(plan);
  roll = animate
    ? gsap.to(stacks, { yPercent: y, duration: ROLL_DURATION, ease: EASE, stagger: STAGGER })
    : gsap.set(stacks, { yPercent: y });
}

buttons.forEach((button, index) => {
  button.addEventListener('click', () => {
    if (index === current) return;
    current = index;
    buttons.forEach((b, i) => b.classList.toggle('is-active', i === current));
    colHeads.forEach((h, i) => h.classList.toggle('is-active', i === current));
    apply(current, true);
  });
});

apply(0, false);
