/**
 * Nested accordion that indents progressively as each level opens.
 *
 * Opening a branch expands its height while sliding direct nested items inward by INDENT_PX and
 * drawing a vertical depth rail beside them. Branches that name a default child cascade open one
 * beat later so multi-level indentation unfolds clearly in sequence.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INDENT_PX = 36; // horizontal pixels each opened nested tier indents inward
const OPEN_DURATION = 0.72; // seconds for one level to expand and glide into its indented slot
const CLOSE_DURATION = 0.42; // seconds for a level to un-indent and collapse
const ITEM_STAGGER = 0.08; // seconds between sibling nested items gliding into their indent
const CASCADE_DELAY = 0.76; // seconds after a parent opens before its featured nested child opens
// ---------------------------------------------------------------------------------------------

const tierRows = [...document.querySelectorAll('[data-tier]')];
const nodeMap = new Map();

document.querySelectorAll('[data-node]').forEach((el) => {
  const id = el.dataset.node;
  const depth = Number(el.dataset.depth || 0);
  const trigger = el.querySelector(':scope > [data-trigger]');
  const chev = trigger.querySelector('[data-chev]');
  const clip = el.querySelector(':scope > [data-clip]');
  const inner = clip.querySelector(':scope > .children-inner');
  const rail = inner.querySelector(':scope > [data-rail]');
  const indentItems = [...inner.querySelectorAll(':scope > [data-indent-item]')];

  gsap.set(indentItems, { paddingLeft: 0, opacity: 0, x: -12 });
  gsap.set(rail, { scaleY: 0 });

  nodeMap.set(id, {
    id,
    el,
    depth,
    trigger,
    chev,
    clip,
    rail,
    indentItems,
    cascadeTarget: el.dataset.cascade || null,
    open: false,
    tl: null,
    cascadeCall: null,
  });
});

function updateTierReadout() {
  let maxDepth = 0;
  nodeMap.forEach((node) => {
    if (node.open) maxDepth = Math.max(maxDepth, node.depth + 1);
  });
  tierRows.forEach((row) => {
    const tier = Number(row.dataset.tier);
    row.classList.toggle('is-reached', tier <= maxDepth);
  });
}

function setNodeOpen(node, shouldOpen, allowCascade = true) {
  if (node.open === shouldOpen) return;
  if (node.tl) node.tl.kill();
  if (node.cascadeCall) {
    node.cascadeCall.kill();
    node.cascadeCall = null;
  }

  node.open = shouldOpen;
  node.el.classList.toggle('is-open', shouldOpen);
  node.trigger.setAttribute('aria-expanded', String(shouldOpen));
  updateTierReadout();

  if (shouldOpen) {
    const tl = gsap.timeline();
    tl.to(node.chev, { rotation: 180, duration: OPEN_DURATION * 0.6, ease: 'power2.out' }, 0);
    tl.to(node.clip, { height: 'auto', duration: OPEN_DURATION, ease: 'power3.out' }, 0);
    tl.to(node.rail, { scaleY: 1, duration: OPEN_DURATION * 0.85, ease: 'power2.out' }, 0.08);
    tl.to(
      node.indentItems,
      {
        paddingLeft: INDENT_PX,
        x: 0,
        opacity: 1,
        duration: OPEN_DURATION * 0.9,
        stagger: ITEM_STAGGER,
        ease: 'power3.out',
      },
      0.06,
    );
    node.tl = tl;

    if (allowCascade && node.cascadeTarget && nodeMap.has(node.cascadeTarget)) {
      const child = nodeMap.get(node.cascadeTarget);
      if (!child.open) {
        node.cascadeCall = gsap.delayedCall(CASCADE_DELAY, () => {
          if (node.open) setNodeOpen(child, true, false);
        });
      }
    }
  } else {
    // Collapse any open nested child branches first so height stays clean
    node.el.querySelectorAll('[data-node]').forEach((childEl) => {
      const child = nodeMap.get(childEl.dataset.node);
      if (child && child.open) setNodeOpen(child, false, false);
    });

    const tl = gsap.timeline();
    tl.to(node.chev, { rotation: 0, duration: CLOSE_DURATION * 0.7, ease: 'power2.inOut' }, 0);
    tl.to(node.indentItems, { paddingLeft: 0, x: -12, opacity: 0, duration: CLOSE_DURATION * 0.7, ease: 'power2.in' }, 0);
    tl.to(node.rail, { scaleY: 0, duration: CLOSE_DURATION * 0.65, ease: 'power2.in' }, 0);
    tl.to(node.clip, { height: 0, duration: CLOSE_DURATION, ease: 'power3.inOut' }, 0.04);
    node.tl = tl;
  }
}

nodeMap.forEach((node) => {
  node.trigger.addEventListener('click', () => {
    setNodeOpen(node, !node.open, true);
  });
});

updateTierReadout();
