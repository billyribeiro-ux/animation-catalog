/**
 * Overlapping cluster of user avatars that fans smoothly apart on hover or toggle,
 * revealing staggered name tooltips and tracking pointer focus across members.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSED_SPACING = 34; // px center-to-center overlap when stacked
const EXPANDED_SPACING = 98; // px center-to-center spacing when fanned apart
const EXPAND_DURATION = 0.62; // seconds for the fan-out spring
const EXPAND_EASE = 'back.out(1.45)'; // spring curve for avatar spread
const MEMBERS = [
  { initials: 'MK', name: 'Maya Kim', role: 'Design Systems', activity: 'Editing Button / Primary token', bg: 'linear-gradient(135deg, #6366f1, #4338ca)' },
  { initials: 'DR', name: 'Devon Reid', role: 'Motion Lead', activity: 'Tuning spring physics curve', bg: 'linear-gradient(135deg, #ec4899, #be185d)' },
  { initials: 'SL', name: 'Sora Lin', role: 'Staff Engineer', activity: 'Reviewing focus ring contrast', bg: 'linear-gradient(135deg, #0ea5e9, #0369a1)' },
  { initials: 'TC', name: 'Tomas Cruz', role: 'Product Designer', activity: 'Laying out mobile sheet specs', bg: 'linear-gradient(135deg, #f59e0b, #b45309)' },
  { initials: 'AN', name: 'Amara Ndiaye', role: 'Accessibility', activity: 'Auditing ARIA keyboard states', bg: 'linear-gradient(135deg, #10b981, #047857)' },
  { initials: 'JH', name: 'Jonas Holm', role: 'Design Engineer', activity: 'Exporting Figma variables JSON', bg: 'linear-gradient(135deg, #8b5cf6, #5b21b6)' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-avatar-stack]');
const cluster = document.querySelector('[data-cluster]');
const hint = document.querySelector('[data-hint]');
const pinBtn = document.querySelector('[data-pin-btn]');
const focusBadge = document.querySelector('[data-focus-badge]');
const focusName = document.querySelector('[data-focus-name]');
const focusRole = document.querySelector('[data-focus-role]');

const nodes = MEMBERS.map((member, idx) => {
  const el = document.createElement('div');
  el.className = 'avatar-node';
  el.style.zIndex = String(MEMBERS.length - idx);
  el.innerHTML = `
    <div class="tooltip" data-tip>
      <strong>${member.name}</strong>
      <span>${member.role}</span>
    </div>
    <div class="avatar-disc" style="background:${member.bg}">
      ${member.initials}
      <span class="presence"></span>
    </div>
  `;
  cluster.appendChild(el);
  return { el, tip: el.querySelector('[data-tip]'), member };
});

let isExpanded = false;
let isPinned = false;
let focusedIdx = -1;
let fanTl = null;

function slotX(idx, spacing) {
  const center = (MEMBERS.length - 1) / 2;
  return (idx - center) * spacing;
}

function setFocus(idx) {
  if (idx === focusedIdx) return;
  focusedIdx = idx;
  nodes.forEach((node, i) => {
    const active = i === idx;
    node.el.classList.toggle('is-focused', active);
    node.el.style.zIndex = active ? '20' : String(MEMBERS.length - i);
    gsap.to(node.el, {
      y: active ? -9 : 0,
      scale: active ? 1.1 : 1,
      duration: 0.32,
      ease: 'back.out(2)',
      overwrite: 'auto',
    });
  });

  if (idx >= 0) {
    const m = MEMBERS[idx];
    focusBadge.textContent = m.initials;
    focusBadge.style.background = m.bg;
    focusName.textContent = `${m.name} · ${m.role}`;
    focusRole.textContent = m.activity;
  } else {
    focusBadge.textContent = String(MEMBERS.length);
    focusBadge.style.background = '#4f46e5';
    focusName.textContent = `${MEMBERS.length} editors active in Components.fig`;
    focusRole.textContent = 'Move across the fanned stack to inspect each contributor';
  }
}

function expandStack(focusIndex = 3) {
  if (isExpanded) {
    setFocus(focusIndex);
    return;
  }
  isExpanded = true;
  if (fanTl) fanTl.kill();
  hint.textContent = 'Expanded · 6 contributors visible';
  pinBtn.textContent = isPinned ? 'Collapse Stack' : 'Pin Expanded';

  fanTl = gsap.timeline();
  nodes.forEach((node, idx) => {
    fanTl.to(
      node.el,
      { x: slotX(idx, EXPANDED_SPACING), duration: EXPAND_DURATION, ease: EXPAND_EASE },
      idx * 0.025
    );
    fanTl.to(
      node.tip,
      { opacity: 1, y: -4, scale: 1, duration: 0.38, ease: 'back.out(1.7)' },
      0.12 + idx * 0.045
    );
  });
  setFocus(focusIndex);
}

function collapseStack() {
  if (!isExpanded || isPinned) return;
  isExpanded = false;
  if (fanTl) fanTl.kill();
  setFocus(-1);
  hint.textContent = 'Hover or move across stack to expand members';
  pinBtn.textContent = 'Fan Stack';

  fanTl = gsap.timeline();
  nodes.forEach((node, idx) => {
    fanTl.to(node.tip, { opacity: 0, y: 8, scale: 0.88, duration: 0.2, ease: 'power2.in' }, 0);
    fanTl.to(
      node.el,
      { x: slotX(idx, COLLAPSED_SPACING), y: 0, scale: 1, duration: 0.45, ease: 'power3.inOut' },
      0.04
    );
  });
}

function nearestIndex(clientX) {
  const rect = cluster.getBoundingClientRect();
  const relX = clientX - (rect.left + rect.width / 2);
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < MEMBERS.length; i++) {
    const d = Math.abs(relX - slotX(i, EXPANDED_SPACING));
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

stage.addEventListener('pointerenter', (e) => {
  expandStack(nearestIndex(e.clientX));
});

stage.addEventListener('pointermove', (e) => {
  if (!isExpanded) expandStack(nearestIndex(e.clientX));
  else setFocus(nearestIndex(e.clientX));
});

stage.addEventListener('pointerleave', () => {
  collapseStack();
});

pinBtn.addEventListener('click', () => {
  isPinned = !isPinned;
  if (isPinned) {
    expandStack(2);
    pinBtn.textContent = 'Collapse Stack';
  } else {
    collapseStack();
  }
});

// Initial stacked placement
nodes.forEach((node, idx) => {
  gsap.set(node.el, { x: slotX(idx, COLLAPSED_SPACING), y: 0, scale: 1 });
  gsap.set(node.tip, { opacity: 0, y: 8, scale: 0.88 });
});
