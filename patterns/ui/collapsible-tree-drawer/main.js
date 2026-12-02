/**
 * Collapsible tree drawer: nested file-tree branches smoothly animate container height, rotate
 * chevrons, draw luminous active vertical guide rails, and stagger child rows alongside a
 * synchronized module inspector.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HEIGHT_DURATION = 0.92; // seconds for a branch container to expand or collapse
const CHEVRON_DURATION = 0.45; // seconds for the folder chevron to rotate 90 degrees
const CHILD_STAGGER = 0.1; // seconds between staggered child rows entering a branch
const TREE_EASE = 'power3.inOut'; // smooth height interpolation curve
// ---------------------------------------------------------------------------------------------

const DETAILS = {
  src: {
    crumb: 'prism-ui / src',
    title: 'Package Source Root',
    desc: 'Primary TypeScript and CSS modules compiled into dual ESM bundles for production workspaces.',
    rows: [
      ['components/', 'Accessible interactive UI primitives', '12.4 KB'],
      ['hooks/', 'Pointer, spring & focus management hooks', '3.1 KB'],
      ['tokens/', 'Semantic color and motion tokens', '2.3 KB'],
    ],
  },
  components: {
    crumb: 'prism-ui / src / components',
    title: 'UI Components',
    desc: 'Composable, keyboard-accessible interactive widgets with zero external style dependencies and spring choreography.',
    rows: [
      ['Button.tsx', 'Magnetic surface & loading states', '2.1 KB'],
      ['CommandBar.tsx', 'Expandable search palette & chips', '4.2 KB'],
      ['Dialog.tsx', 'Focus-trapped modal with backdrop blur', '3.4 KB'],
      ['Tooltip.tsx', 'Collision-aware floating pointer label', '2.7 KB'],
    ],
  },
  hooks: {
    crumb: 'prism-ui / src / hooks',
    title: 'Motion & Focus Hooks',
    desc: 'Low-level state hooks synchronizing spring physics, reduced-motion preferences and modal focus containment.',
    rows: [
      ['useSpring.ts', 'Critically damped spring interpolator', '1.8 KB'],
      ['useFocusTrap.ts', 'Accessible keyboard tab cycle guard', '1.3 KB'],
    ],
  },
  tokens: {
    crumb: 'prism-ui / src / tokens',
    title: 'Design Tokens',
    desc: 'Core color scales, elevation curves and spring timing presets shared across every interactive component package.',
    rows: [
      ['colors.css', 'Semantic surface & ink variables', '1.4 KB'],
      ['motion.ts', 'Spring easings & duration tokens', '0.9 KB'],
    ],
  },
};

const branches = [...document.querySelectorAll('[data-node-branch]')];
const allRows = [...document.querySelectorAll('.node-row')];
const crumbEl = document.querySelector('[data-crumb]');
const titleEl = document.querySelector('[data-insp-title]');
const descEl = document.querySelector('[data-insp-desc]');
const manRowsEl = document.querySelector('[data-man-rows]');
const footLeftEl = document.querySelector('[data-foot-left]');

function setActiveRow(targetRow, branchEl) {
  allRows.forEach((row) => row.classList.remove('is-active'));
  branches.forEach((b) => b.classList.remove('is-highlighted'));
  targetRow.classList.add('is-active');
  if (branchEl) branchEl.classList.add('is-highlighted');
}

function updateInspector(key) {
  const data = DETAILS[key];
  if (!data) return;

  const tl = gsap.timeline();
  tl.to([crumbEl, titleEl, descEl, manRowsEl], { opacity: 0.2, y: 8, duration: 0.24, ease: 'power2.in' }, 0.14)
    .add(() => {
      crumbEl.textContent = data.crumb;
      titleEl.textContent = data.title;
      descEl.textContent = data.desc;
      footLeftEl.textContent = `${data.rows.length} exported modules`;
      manRowsEl.innerHTML = data.rows
        .map(
          ([file, role, size]) =>
            `<div class="man-row"><span class="man-file">${file}</span><span class="man-role">${role}</span><span class="man-size">${size}</span></div>`
        )
        .join('');
    }, 0.4)
    .fromTo(
      [crumbEl, titleEl, descEl],
      { opacity: 0.2, y: 10 },
      { opacity: 1, y: 0, duration: 0.55, stagger: 0.06, ease: 'power3.out' },
      0.42
    )
    .fromTo(
      manRowsEl.children,
      { opacity: 0, x: -10 },
      { opacity: 1, x: 0, duration: 0.52, stagger: 0.08, ease: 'power3.out' },
      0.52
    )
    .set(manRowsEl, { opacity: 1, y: 0 }, 0.42);
}

// Initialize initial open/closed heights cleanly before interaction.
branches.forEach((branch) => {
  const isOpen = branch.classList.contains('is-open');
  const chev = branch.querySelector(':scope > .node-row [data-chev]');
  const container = branch.querySelector(':scope > [data-children]');
  const rail = container.querySelector(':scope > [data-rail]');
  const directChildren = [...container.querySelectorAll(':scope > .node-row, :scope > .branch')];

  gsap.set(chev, { rotation: isOpen ? 90 : 0 });
  gsap.set(rail, { scaleY: isOpen ? 1 : 0 });
  if (isOpen) {
    gsap.set(container, { height: 'auto' });
    gsap.set(directChildren, { opacity: 1, y: 0 });
  } else {
    gsap.set(container, { height: 0 });
    gsap.set(directChildren, { opacity: 0, y: -10 });
  }

  const trigger = branch.querySelector(':scope > .node-row');
  trigger.addEventListener('click', () => {
    const nextOpen = !branch.classList.contains('is-open');
    branch.classList.toggle('is-open', nextOpen);
    trigger.setAttribute('aria-expanded', String(nextOpen));
    setActiveRow(trigger, branch);
    updateInspector(branch.dataset.nodeBranch);

    gsap.killTweensOf([container, chev, rail, ...directChildren]);

    if (nextOpen) {
      const targetHeight = container.scrollHeight;
      gsap.to(chev, { rotation: 90, duration: CHEVRON_DURATION, ease: 'back.out(1.7)' });
      gsap.fromTo(
        container,
        { height: container.offsetHeight },
        {
          height: targetHeight,
          duration: HEIGHT_DURATION,
          ease: TREE_EASE,
          onComplete: () => gsap.set(container, { height: 'auto' }),
        }
      );
      gsap.to(rail, { scaleY: 1, duration: HEIGHT_DURATION * 0.85, delay: 0.08, ease: 'power2.out' });
      gsap.to(directChildren, {
        opacity: 1,
        y: 0,
        duration: 0.56,
        stagger: CHILD_STAGGER,
        delay: 0.14,
        ease: 'power3.out',
      });
    } else {
      gsap.to(chev, { rotation: 0, duration: CHEVRON_DURATION, ease: 'power2.out' });
      gsap.to(rail, { scaleY: 0, duration: 0.38, ease: 'power2.in' });
      gsap.to(directChildren, { opacity: 0, y: -8, duration: 0.3, stagger: 0.03, ease: 'power2.in' });
      gsap.fromTo(
        container,
        { height: container.offsetHeight },
        { height: 0, duration: HEIGHT_DURATION * 0.72, ease: TREE_EASE }
      );
    }
  });
});

document.querySelectorAll('[data-file]').forEach((fileRow) => {
  fileRow.addEventListener('click', () => {
    const parentBranch = fileRow.closest('[data-node-branch]');
    setActiveRow(fileRow, parentBranch);
    crumbEl.textContent = `prism-ui / src / ${parentBranch.dataset.nodeBranch} / ${fileRow.dataset.file}`;
    titleEl.textContent = fileRow.dataset.file;
  });
});
