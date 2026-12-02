/**
 * Breadcrumbs revealing step by step.
 *
 * Navigating into a deep directory reveals each breadcrumb segment in sequence: its container
 * expands smoothly, its chevron separator fades and shifts in, and the label slides out of its
 * clip mask while a progress underline and folder inspector step through every level.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_GAP = 0.48; // seconds between successive breadcrumb levels appearing
const STEP_DURATION = 0.56; // seconds for each breadcrumb segment to expand and slide in
const SLIDE_OFFSET = 18; // px horizontal travel as each breadcrumb emerges
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const LEVELS = [
  {
    title: 'Workspace',
    path: '/workspace',
    desc: 'Root directory for published brand primitives, component packages and semantic token builds.',
    badge: 'ROOT',
    tag: 'Level 01 · Workspace',
    node: 'workspace',
    count: '128 keys',
    rev: 'rev 410',
    status: 'Published',
    img: '/assets/abstract-02.jpg',
  },
  {
    title: 'Design System',
    path: '/workspace/design-system',
    desc: 'Core visual language, accessible UI primitives and multi-platform build artifacts.',
    badge: 'SYSTEM',
    tag: 'Level 02 · Design System',
    node: 'design-system',
    count: '94 keys',
    rev: 'rev 412',
    status: 'Synced',
    img: '/assets/abstract-04.jpg',
  },
  {
    title: 'Foundations',
    path: '/workspace/design-system/foundations',
    desc: 'Base ramps for color contrast, elevation curves, motion timings and typographic hierarchy.',
    badge: 'BASE',
    tag: 'Level 03 · Foundations',
    node: 'foundations',
    count: '62 keys',
    rev: 'rev 415',
    status: 'Verified',
    img: '/assets/abstract-06.jpg',
  },
  {
    title: 'Typography',
    path: '/workspace/design-system/foundations/typography',
    desc: 'Variable display, editorial serif and UI sans styles paired with optical tracking rules.',
    badge: 'TYPE',
    tag: 'Level 04 · Typography',
    node: 'typography',
    count: '38 keys',
    rev: 'rev 418',
    status: 'Audited',
    img: '/assets/abstract-08.jpg',
  },
  {
    title: 'Scale Tokens',
    path: '/workspace/design-system/foundations/typography/scale-tokens',
    desc: 'Fluid modular type scale exported as CSS custom properties, Swift styles and JSON tokens.',
    badge: 'LEAF',
    tag: 'Level 05 · Scale Tokens',
    node: 'scale-tokens.json',
    count: '16 keys',
    rev: 'rev 420',
    status: 'Ready to ship',
    img: '/assets/abstract-01.jpg',
  },
];

const slots = [...document.querySelectorAll('[data-slot]')];
const crumbs = [...document.querySelectorAll('[data-crumb]')];
const rows = [...document.querySelectorAll('[data-row]')];
const trailBar = document.querySelector('[data-trail-bar]');
const depthReadout = document.querySelector('[data-depth-readout]');
const triggerBtn = document.querySelector('[data-trigger]');
const resetBtn = document.querySelector('[data-reset]');

const folderTitle = document.querySelector('[data-folder-title]');
const folderPath = document.querySelector('[data-folder-path]');
const folderDesc = document.querySelector('[data-folder-desc]');
const inspectorBadge = document.querySelector('[data-inspector-badge]');
const previewImg = document.querySelector('[data-preview-img]');
const previewTag = document.querySelector('[data-preview-tag]');
const metaNode = document.querySelector('[data-meta-node]');
const metaCount = document.querySelector('[data-meta-count]');
const metaRev = document.querySelector('[data-meta-rev]');
const metaStatus = document.querySelector('[data-meta-status]');

// Preload preview images so cross-level updates never stall.
LEVELS.forEach((level) => {
  const img = new Image();
  img.src = level.img;
});

// Measure each breadcrumb slot's natural width before collapsing slots 1..4.
const slotWidths = slots.map((slot) => Math.ceil(slot.getBoundingClientRect().width));

let currentLevel = 0;
let activeTimeline = null;

function applyLevelState(index) {
  const info = LEVELS[index];
  currentLevel = index;
  depthReadout.textContent = `${index + 1} / ${LEVELS.length}`;
  folderTitle.textContent = info.title;
  folderPath.textContent = info.path;
  folderDesc.textContent = info.desc;
  inspectorBadge.textContent = info.badge;
  previewImg.src = info.img;
  previewTag.textContent = info.tag;
  metaNode.textContent = info.node;
  metaCount.textContent = info.count;
  metaRev.textContent = info.rev;
  metaStatus.textContent = info.status;

  crumbs.forEach((crumb, i) => crumb.classList.toggle('is-current', i === index));
  rows.forEach((row, i) => row.classList.toggle('is-lit', i <= index));
}

function collapseTo(targetIndex, instant = false) {
  if (activeTimeline) activeTimeline.kill();
  const dur = instant ? 0 : 0.35;

  slots.forEach((slot, index) => {
    const sep = slot.querySelector('[data-sep]');
    const btn = slot.querySelector('[data-crumb]');
    if (index <= targetIndex) {
      gsap.to(slot, { width: slotWidths[index], duration: dur, ease: EASE });
      gsap.to(btn, { opacity: 1, x: 0, duration: dur, ease: EASE });
      if (sep) gsap.to(sep, { opacity: 1, x: 0, scale: 1, duration: dur, ease: EASE });
    } else {
      gsap.to(slot, { width: 0, duration: dur, ease: 'power2.inOut' });
      gsap.to(btn, { opacity: 0, x: -SLIDE_OFFSET, duration: dur, ease: 'power2.inOut' });
      if (sep) gsap.to(sep, { opacity: 0, x: -8, scale: 0.6, duration: dur, ease: 'power2.inOut' });
    }
  });

  gsap.to(trailBar, { scaleX: (targetIndex + 1) / LEVELS.length, duration: dur, ease: EASE });
  applyLevelState(targetIndex);
}

function revealTo(targetIndex) {
  if (activeTimeline) activeTimeline.kill();
  if (targetIndex <= currentLevel) {
    collapseTo(targetIndex, false);
    return;
  }

  const tl = gsap.timeline();
  activeTimeline = tl;

  for (let i = currentLevel + 1; i <= targetIndex; i++) {
    const startAt = (i - currentLevel - 1) * STEP_GAP;
    const slot = slots[i];
    const sep = slot.querySelector('[data-sep]');
    const btn = slot.querySelector('[data-crumb]');

    tl.call(() => applyLevelState(i), null, startAt);
    tl.to(slot, { width: slotWidths[i], duration: STEP_DURATION, ease: EASE }, startAt);
    if (sep) {
      tl.fromTo(
        sep,
        { opacity: 0, x: -10, scale: 0.6 },
        { opacity: 1, x: 0, scale: 1, duration: STEP_DURATION * 0.72, ease: EASE },
        startAt + 0.04,
      );
    }
    tl.fromTo(
      btn,
      { opacity: 0, x: -SLIDE_OFFSET },
      { opacity: 1, x: 0, duration: STEP_DURATION, ease: EASE },
      startAt + 0.08,
    );
    tl.to(
      trailBar,
      { scaleX: (i + 1) / LEVELS.length, duration: STEP_DURATION, ease: EASE },
      startAt,
    );
  }
}

// Initial state: only root breadcrumb visible.
collapseTo(0, true);

triggerBtn.addEventListener('click', () => {
  if (currentLevel === LEVELS.length - 1) {
    collapseTo(0, true);
  }
  revealTo(LEVELS.length - 1);
});

resetBtn.addEventListener('click', () => collapseTo(0, false));

crumbs.forEach((crumb, index) => {
  crumb.addEventListener('click', () => collapseTo(index, false));
});

rows.forEach((row, index) => {
  row.style.cursor = 'pointer';
  row.addEventListener('click', () => revealTo(index));
});
