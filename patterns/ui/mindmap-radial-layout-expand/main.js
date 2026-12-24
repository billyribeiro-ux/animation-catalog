/**
 * Radial mind-map layout expand.
 *
 * Three root nodes sit in a calm paper workspace. Clicking a root grows four cobalt child
 * nodes radially outward, drawing curved ink branches from the parent and fading labels in
 * after the stems, while the sibling roots smoothly shift aside to clear space.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAYOUT_DURATION = 1.25; // seconds for roots to shift and children to reach radial slots
const BRANCH_DURATION = 1.05; // seconds for ink branches to draw from parent to child
const LABEL_DELAY = 0.72; // seconds after click before child labels fade in
const CHILD_RADIUS = 192; // radial distance in board units from parent to children
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const BOARD_W = 900;
const BOARD_H = 640;

const board = document.querySelector('[data-board]');
const svg = document.querySelector('[data-svg]');
const nodeLayer = document.querySelector('[data-nodes]');
const statusBranch = document.querySelector('[data-status-branch]');
const statusCount = document.querySelector('[data-status-count]');
const resetBtn = document.querySelector('[data-reset]');

const ROOTS = [
  {
    id: 'research',
    label: 'Research',
    rest: { x: 295, y: 318 },
    focused: { x: 315, y: 320 },
    pushed: {
      prototype: { x: 165, y: 175 },
      launch: { x: 165, y: 465 },
    },
    angles: [-142, -52, 42, 134],
    children: ['Field Interviews', 'Benchmarks', 'User Logs', 'Synthesis'],
  },
  {
    id: 'prototype',
    label: 'Prototype',
    rest: { x: 585, y: 205 },
    focused: { x: 530, y: 318 },
    pushed: {
      research: { x: 745, y: 140 },
      launch: { x: 745, y: 170 },
    },
    angles: [-138, -42, 45, 138],
    children: ['Wireframes', 'Motion Study', 'Design Tokens', 'Pilot Build'],
  },
  {
    id: 'launch',
    label: 'Launch',
    rest: { x: 585, y: 435 },
    focused: { x: 530, y: 322 },
    pushed: {
      research: { x: 745, y: 500 },
      prototype: { x: 745, y: 495 },
    },
    angles: [-138, -42, 45, 138],
    children: ['Release Notes', 'Docs Audit', 'Press Kit', 'Telemetry'],
  },
];

// Subtle hub point tying the three roots together
const HUB = { x: 455, y: 320 };

function makeSvg(tag, attrs = {}) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

const rootEdgeGroup = makeSvg('g');
const childBranchGroup = makeSvg('g');
svg.append(rootEdgeGroup, childBranchGroup);

// Hub marker
const hubDot = makeSvg('circle', {
  cx: HUB.x,
  cy: HUB.y,
  r: 5,
  fill: '#17191f',
  opacity: 0.35,
});
rootEdgeGroup.appendChild(hubDot);

// Live animated positions of each root
const rootState = new Map();
const rootButtons = new Map();
const rootEdges = new Map();

ROOTS.forEach((r) => {
  rootState.set(r.id, { x: r.rest.x, y: r.rest.y });

  const edge = makeSvg('path', {
    d: '',
    stroke: 'rgba(23, 25, 31, 0.28)',
    'stroke-width': 1.8,
    'stroke-dasharray': '5 5',
    fill: 'none',
  });
  rootEdgeGroup.appendChild(edge);
  rootEdges.set(r.id, edge);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'root-node';
  btn.dataset.node = r.id;
  btn.innerHTML = `<span>${r.label}</span><span class="root-count">+${r.children.length}</span>`;
  btn.addEventListener('click', () => {
    expandRoot(activeId === r.id ? null : r.id);
  });
  nodeLayer.appendChild(btn);
  rootButtons.set(r.id, btn);
});

// Pool of 4 reusable cobalt child nodes + curved ink branches
const childPool = Array.from({ length: 4 }, () => {
  const branch = makeSvg('path', {
    d: '',
    stroke: '#17191f',
    'stroke-width': 2.6,
    'stroke-linecap': 'round',
    fill: 'none',
    opacity: 0,
  });
  childBranchGroup.appendChild(branch);

  const el = document.createElement('div');
  el.className = 'child-node';
  el.innerHTML = `<span class="child-dot" aria-hidden="true"></span><span class="child-label"></span>`;
  nodeLayer.appendChild(el);

  return {
    branch,
    el,
    labelEl: el.querySelector('.child-label'),
    pos: { x: 0, y: 0, draw: 0, opacity: 0, scale: 0.72 },
  };
});

function boardToPx(bx, by) {
  const rect = board.getBoundingClientRect();
  return {
    px: (bx / BOARD_W) * rect.width,
    py: (by / BOARD_H) * rect.height,
  };
}

function curvePath(x1, y1, x2, y2, bend = 0.22) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const mx = (x1 + x2) * 0.5 - dy * bend;
  const my = (y1 + y2) * 0.5 + dx * bend;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

let activeId = null;
let currentTl = null;

function syncLayout() {
  // Position root buttons and update hub-to-root ink lines
  const activeState = activeId ? rootState.get(activeId) : null;

  ROOTS.forEach((r) => {
    const st = rootState.get(r.id);
    const btn = rootButtons.get(r.id);
    const { px, py } = boardToPx(st.x, st.y);
    btn.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;

    const edge = rootEdges.get(r.id);
    edge.setAttribute('d', curvePath(HUB.x, HUB.y, st.x, st.y, 0.08));
  });

  // Position active children and update partial branch draw
  if (activeState) {
    childPool.forEach((child, i) => {
      const { px, py } = boardToPx(child.pos.x, child.pos.y);
      child.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%) scale(${child.pos.scale.toFixed(3)})`;
      child.el.style.opacity = child.pos.opacity.toFixed(3);

      const bend = i % 2 === 0 ? 0.16 : -0.16;
      const d = curvePath(activeState.x, activeState.y, child.pos.x, child.pos.y, bend);
      child.branch.setAttribute('d', d);
      const len = child.branch.getTotalLength() || 1;
      const shown = Math.max(0, Math.min(1, child.pos.draw));
      child.branch.setAttribute('stroke-dasharray', `${len.toFixed(1)}`);
      child.branch.setAttribute('stroke-dashoffset', `${(len * (1 - shown)).toFixed(1)}`);
      child.branch.setAttribute('opacity', shown > 0.01 ? '1' : '0');
    });
  } else {
    childPool.forEach((child) => {
      child.el.style.opacity = '0';
      child.branch.setAttribute('opacity', '0');
    });
  }
}

function updateChrome(id) {
  ROOTS.forEach((r) => {
    const isOpen = r.id === id;
    rootButtons.get(r.id).classList.toggle('is-open', isOpen);
    const outline = document.querySelector(`[data-outline="${r.id}"]`);
    if (outline) outline.classList.toggle('is-expanded', isOpen);
  });

  if (id) {
    const root = ROOTS.find((r) => r.id === id);
    statusBranch.textContent = root.label;
    statusCount.textContent = `3 roots · ${root.children.length} children`;
  } else {
    statusBranch.textContent = 'Overview';
    statusCount.textContent = '3 roots';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function expandRoot(targetId) {
  if (currentTl) {
    currentTl.kill();
    currentTl = null;
  }

  activeId = targetId;
  updateChrome(targetId);

  const dur = reduced ? 0.001 : LAYOUT_DURATION;
  const branchDur = reduced ? 0.001 : BRANCH_DURATION;
  const labelDelay = reduced ? 0 : LABEL_DELAY;

  const tl = gsap.timeline({
    onUpdate: syncLayout,
  });
  currentTl = tl;

  // Move all three roots to either rest or expanded/pushed-aside positions
  ROOTS.forEach((r) => {
    const st = rootState.get(r.id);
    let dest = r.rest;
    if (targetId) {
      dest = r.id === targetId ? r.focused : r.pushed[targetId];
    }
    tl.to(
      st,
      {
        x: dest.x,
        y: dest.y,
        duration: dur,
        ease: 'power2.inOut',
      },
      0
    );
  });

  if (targetId) {
    const root = ROOTS.find((r) => r.id === targetId);
    const origin = rootState.get(targetId);

    childPool.forEach((child, i) => {
      child.labelEl.textContent = root.children[i];
      gsap.set(child.labelEl, { opacity: 0 });

      const rad = (root.angles[i] * Math.PI) / 180;
      const destX = root.focused.x + Math.cos(rad) * CHILD_RADIUS;
      const destY = root.focused.y + Math.sin(rad) * (CHILD_RADIUS * 0.88);

      // Start right at the clicked parent node
      child.pos.x = origin.x;
      child.pos.y = origin.y;
      child.pos.draw = 0;
      child.pos.opacity = 0;
      child.pos.scale = 0.62;

      const stagger = reduced ? 0 : i * 0.055;

      // Branch draws progressively from parent to child (half drawn around 0.8s)
      tl.to(
        child.pos,
        {
          draw: 1,
          duration: branchDur,
          ease: 'power2.inOut',
        },
        0.18 + stagger
      );

      // Child cobalt pill flies out radially along its branch
      tl.to(
        child.pos,
        {
          x: destX,
          y: destY,
          scale: 1,
          opacity: 1,
          duration: dur * 0.88,
          ease: 'power3.out',
        },
        0.16 + stagger
      );

      // Label fades in after the branch has mostly drawn
      tl.to(
        child.labelEl,
        {
          opacity: 1,
          duration: reduced ? 0.001 : 0.42,
          ease: 'power2.out',
        },
        labelDelay + stagger
      );
    });
  } else {
    syncLayout();
  }
}

resetBtn.addEventListener('click', () => expandRoot(null));
window.addEventListener('resize', syncLayout);

// Initial paint
syncLayout();
updateChrome(null);
