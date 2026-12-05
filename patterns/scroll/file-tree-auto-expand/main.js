/**
 * File tree auto-expand.
 *
 * A repository tree unfolds level by level as the page scrolls. Every folder's children
 * container is measured once (its own rows with deeper folders still collapsed), then
 * animated with plain pixel heights: opening a folder tweens its container to its step
 * height, and every ancestor container tweens to the running total, so nesting grows
 * correctly. Files slide out from under their chevron, indent guides light up along every
 * opened branch, and the preview pane swaps in the file the expansion just surfaced.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the tree lags behind the scroll
const INDENT = 26; // pixels of indent per depth level
const OPEN_AT = [0.05, 0.17, 0.29, 0.47, 0.59, 0.69]; // scroll progress where each folder opens
const SWAP_LAG = 0.02; // progress gap between a folder opening and its preview card
const EXPAND_SECONDS = 0.05; // share of the scroll track one folder expansion takes
const FINAL_FILE_AT = 0.8; // progress where the last opened file becomes the active one
// ---------------------------------------------------------------------------------------------

const TREE = {
  name: 'src',
  depth: 0,
  badge: '8 files',
  children: [
    { name: 'app.tsx', depth: 1, size: '2.1 KB' },
    {
      name: 'components',
      depth: 1,
      badge: '3 items',
      children: [
        { name: 'button.tsx', depth: 2, size: '1.4 KB' },
        { name: 'card.tsx', depth: 2, size: '2.8 KB' },
        {
          name: 'motion',
          depth: 2,
          badge: '2 files',
          children: [
            { name: 'reveal.ts', depth: 3, size: '1.9 KB' },
            { name: 'marquee.ts', depth: 3, size: '1.2 KB' },
          ],
        },
      ],
    },
    {
      name: 'hooks',
      depth: 1,
      badge: '1 file',
      children: [{ name: 'use-scroll.ts', depth: 2, size: '0.9 KB' }],
    },
    {
      name: 'lib',
      depth: 1,
      badge: '1 file',
      children: [{ name: 'math.ts', depth: 2, size: '0.6 KB' }],
    },
    {
      name: 'styles',
      depth: 1,
      badge: '1 file',
      children: [{ name: 'base.css', depth: 2, size: '1.7 KB' }],
    },
  ],
};

const PREVIEWS = [
  {
    name: 'workspace',
    path: 'atlas-motion',
    lines: [
      [['c', '// 6 folders · 8 files on branch main']],
      [['p', 'Scroll to descend: folders open level by level,']],
      [['p', 'files slide out, guides light along the branch.']],
    ],
  },
  {
    name: 'app.tsx',
    path: 'src',
    lines: [
      [['k', 'import'], ['p', ' { ScrollDriver } '], ['k', 'from'], ['s', ' "./components/motion/reveal"']],
      [['p', '']],
      [['k', 'export default function'], ['f', ' App'], ['p', '() {']],
      [['p', '  '], ['k', 'return'], ['p', ' <Driver chapter={4} />']],
      [['p', '}']],
    ],
  },
  {
    name: 'button.tsx',
    path: 'src/components',
    lines: [
      [['k', 'type'], ['p', ' Props = { label: '], ['s', 'string'], ['p', ' };']],
      [['p', '']],
      [['k', 'export const'], ['f', ' Button'], ['p', ' = ({ label }: Props) => (']],
      [['p', '  <button class='], ['s', '"btn"'], ['p', '>{label}</button>']],
      [['p', ');']],
    ],
  },
  {
    name: 'reveal.ts',
    path: 'src/components/motion',
    lines: [
      [['k', 'import'], ['p', ' gsap '], ['k', 'from'], ['s', ' "gsap"']],
      [['p', '']],
      [['k', 'export function'], ['f', ' reveal'], ['p', '(el: HTMLElement) {']],
      [['p', '  '], ['k', 'return'], ['p', ' gsap.from(el, { yPercent: 115 })']],
      [['p', '}']],
    ],
  },
  {
    name: 'use-scroll.ts',
    path: 'src/hooks',
    lines: [
      [['k', 'export function'], ['f', ' useScroll'], ['p', '() {']],
      [['p', '  '], ['k', 'const'], ['p', ' y = ScrollTrigger.create({']],
      [['p', '    start: '], ['s', "'top top'"], ['p', ', end: '], ['s', "'bottom bottom'"]],
      [['p', '  });']],
      [['p', '  '], ['k', 'return'], ['p', ' () => y.progress;']],
      [['p', '}']],
    ],
  },
  {
    name: 'math.ts',
    path: 'src/lib',
    lines: [
      [['k', 'export const'], ['p', ' clamp = (v: '], ['k', 'number'], ['p', ', lo: '], ['k', 'number'], ['p', ', hi: '], ['k', 'number'], ['p', ') =>']],
      [['p', '  Math.min(hi, Math.max(lo, v));']],
    ],
  },
  {
    name: 'base.css',
    path: 'src/styles',
    lines: [
      [['c', '/* the last file to surface becomes the active tab */']],
      [['p', '.stage { position: sticky; top: 0; }']],
      [['p', '.kids-inner { overflow: hidden; }']],
    ],
  },
];

const treeRoot = document.querySelector('[data-tree]');
const preview = document.querySelector('[data-preview]');
const countReadout = document.querySelector('[data-count]');
const activeReadout = document.querySelector('[data-active]');
const fill = document.querySelector('[data-fill]');

const chevronSVG =
  '<svg class="chev" viewBox="0 0 14 14" aria-hidden="true"><path d="M4 2l6 5-6 5" fill="none" stroke="#8d97a5" stroke-width="1.6"/></svg>';
const folderSVG =
  '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1.5 3h4l1.4 2H13v7H1.5z" fill="#e8a33d" stroke="#12151a" stroke-width="0.6"/></svg>';
const fileSVG =
  '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="3" y="1.5" width="8" height="11" fill="none" stroke="#6f7a88" stroke-width="1.2"/><path d="M5 5h4M5 7.5h4M5 10h2.5" stroke="#6f7a88" stroke-width="1.1" fill="none"/></svg>';

const folders = [];
const maxDepth = 3;

function buildNode(node, parentInner, ancestors) {
  const row = document.createElement('div');
  row.className = `row ${node.children ? 'folder' : 'file'}`;
  row.style.paddingLeft = `${18 + node.depth * INDENT}px`;
  if (node.children) {
    row.innerHTML = `${chevronSVG}${folderSVG}<span class="name">${node.name}/</span><span class="badge">${node.badge}</span>`;
  } else {
    row.innerHTML = `${fileSVG}<span class="name">${node.name}</span><span class="size">${node.size}</span>`;
  }
  parentInner.appendChild(row);
  const created = [row];

  if (!node.children) return created;

  const kids = document.createElement('div');
  kids.className = 'kids';
  const inner = document.createElement('div');
  inner.className = 'kids-inner';
  kids.appendChild(inner);
  parentInner.appendChild(kids);
  created.push(kids);

  // Push before recursing so `folders` lands in pre-order (parents first) and OPEN_AT,
  // which is written in descent order, lines up with this array.
  const folder = { row, kids, inner, childRows: [], depth: node.depth, chev: row.querySelector('.chev'), ancestors, targetHeight: 0 };
  folders.push(folder);

  node.children.forEach((child) => {
    folder.childRows.push(...buildNode(child, inner, [...ancestors, folder]));
  });

  return created;
}

const list = document.createElement('div');
list.style.position = 'relative';
const rootInner = document.createElement('div');
rootInner.className = 'kids-inner';
list.appendChild(rootInner);

// Indent guides behind the rows, one per depth level.
const guides = [];
for (let depth = 0; depth < maxDepth; depth++) {
  const guide = document.createElement('div');
  guide.className = 'guide';
  guide.style.left = `${24 + depth * INDENT}px`;
  list.appendChild(guide);
  guides.push(guide);
}

buildNode(TREE, rootInner, []);
treeRoot.appendChild(list);

function buildPreviewCard(entry) {
  const card = document.createElement('article');
  card.className = 'pcard';
  const tab = document.createElement('div');
  tab.className = 'tab';
  tab.innerHTML = `<i></i><span>${entry.name}</span><span class="path">${entry.path}</span>`;
  const code = document.createElement('div');
  code.className = 'code';
  entry.lines.forEach((tokens, index) => {
    const line = document.createElement('div');
    line.className = 'line';
    const ln = document.createElement('span');
    ln.className = 'ln';
    ln.textContent = String(index + 1);
    line.appendChild(ln);
    const body = document.createElement('span');
    tokens.forEach(([cls, text]) => {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = text === '' ? ' ' : text;
      body.appendChild(span);
    });
    line.appendChild(body);
    code.appendChild(line);
  });
  card.append(tab, code);
  preview.appendChild(card);
  return card;
}

const cards = PREVIEWS.map(buildPreviewCard);

gsap.set(cards, { autoAlpha: 0 });
gsap.set(cards[0], { autoAlpha: 1 });

// Guide depth d lights when the shallowest folder at that depth has opened.
const depthOpenAt = new Map();
folders.forEach((folder, index) => {
  if (!depthOpenAt.has(folder.depth)) depthOpenAt.set(folder.depth, OPEN_AT[index]);
});

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '.stage-wrap',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const progress = self.progress;
      const opened = OPEN_AT.filter((at) => progress >= at).length;
      countReadout.textContent = `expanded ${opened} / ${folders.length}`;
      gsap.set(fill, { scaleX: progress });
      folders.forEach((folder, index) => {
        folder.row.classList.toggle('current', index === opened - 1 && progress < 0.995);
      });
      guides.forEach((guide, depth) => {
        const at = depthOpenAt.get(depth);
        guide.classList.toggle('lit', at !== undefined && progress >= at);
      });
      const lastOpened = opened === folders.length && progress >= FINAL_FILE_AT;
      activeReadout.textContent = lastOpened
        ? 'active file: base.css'
        : opened > 0
          ? 'reading src/…'
          : 'no active file';
    },
  },
});

// Collapse every folder, then measure each container's own step height (its rows with all
// deeper folders still collapsed). Heights are measured after the fonts settle so row
// heights are final.
document.fonts.ready.then(() => {
  gsap.set(folders.map((folder) => folder.kids), { height: 0 });
  const stepHeights = folders.map((folder) => folder.inner.scrollHeight);

  folders.forEach((folder, index) => {
    const at = OPEN_AT[index];
    folder.targetHeight = stepHeights[index];
    timeline.to(folder.kids, { height: stepHeights[index], duration: EXPAND_SECONDS, ease: 'power2.inOut' }, at);
    folder.ancestors.forEach((ancestor) => {
      ancestor.targetHeight += stepHeights[index];
      timeline.to(
        ancestor.kids,
        { height: ancestor.targetHeight, duration: EXPAND_SECONDS, ease: 'power2.inOut' },
        at
      );
    });
    timeline.to(folder.chev, { rotation: 90, duration: 0.035, ease: 'power2.out' }, at);
    timeline.fromTo(
      folder.childRows,
      { autoAlpha: 0, x: -18 },
      { autoAlpha: 1, x: 0, duration: 0.035, ease: 'power2.out', stagger: 0.012 },
      at + 0.01
    );
  });

  // The preview card for folder k swaps in just after folder k opens.
  cards.forEach((card, index) => {
    if (index === 0) return;
    const at = OPEN_AT[index - 1] - SWAP_LAG;
    timeline.to(cards[index - 1], { autoAlpha: 0, y: -26, duration: 0.03, ease: 'power2.in' }, at);
    timeline.fromTo(
      card,
      { autoAlpha: 0, y: 30 },
      { autoAlpha: 1, y: 0, duration: 0.045, ease: 'power2.out' },
      at + 0.015
    );
  });

  ScrollTrigger.refresh();
});
