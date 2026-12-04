/**
 * Tree branch unfold.
 *
 * Clicking a folder eases its child container from zero height to auto while the nested
 * rows fade in with a staggered slide along the connector lines, and the chevron swings
 * from pointing right to pointing down. Clicking again folds the branch back. Files open
 * in the preview pane.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const UNFOLD = 1.0;       // seconds the container takes to ease from zero height to auto
const ROW_STAGGER = 0.09; // seconds between child rows arriving
const ROW_FADE = 0.55;    // seconds one child row takes to fade and slide in
// ---------------------------------------------------------------------------------------------

const FILES = {
  'Button.tsx': { meta: 'TypeScript React · 4.1 KB', text: [
    'import { cx } from "./utils";',
    'import { surface, focusRing } from "./primitives";',
    '',
    'export function Button({ tone = "accent", size = "md" }) {',
    '  return <button className={cx(surface(tone), focusRing)} />;',
    '}',
  ] },
  'Card.tsx': { meta: 'TypeScript React · 2.8 KB', text: [
    'import { cx } from "./utils";',
    '',
    'export function Card({ pad = true, raised = false }) {',
    '  return <section className={cx("card", raised && "up")}>;</section>',
    '}',
  ] },
  'tokens.css': { meta: 'CSS · 1.9 KB', text: [
    ':root {',
    '  --radius-sm: 6px;',
    '  --radius-lg: 14px;',
    '  --accent: #4f63d2;',
    '  --ink: #16202c;',
    '}',
  ] },
  'global.css': { meta: 'CSS · 0.8 KB', text: [
    '@layer base {',
    '  body { font-family: var(--sans); color: var(--ink); }',
    '  * { box-sizing: border-box; }',
    '}',
  ] },
  'index.ts': { meta: 'TypeScript · 0.6 KB', text: [
    'export { Button } from "./components/Button";',
    'export { Card } from "./components/Card";',
    'export { tokens } from "./styles/tokens";',
  ] },
  'theme.ts': { meta: 'TypeScript · 1.2 KB', text: [
    'export const theme = {',
    '  colorScheme: "auto",',
    '  density: "comfortable",',
    '} as const;',
  ] },
  'overview.md': { meta: 'Markdown · 3.4 KB', text: [
    '# Atlas design system',
    '',
    'Atlas is the component library behind Northwind Studio. Tokens ship',
    'first, components follow, and every release is documented here.',
  ] },
  'changelog.md': { meta: 'Markdown · 5.1 KB', text: [
    '## 3.2.0 — June',
    '',
    '- Added focus-ring tokens for keyboard navigation',
    '- Card now supports the `raised` prop',
  ] },
  'package.json': { meta: 'JSON · 0.7 KB', text: [
    '{',
    '  "name": "atlas-design-system",',
    '  "version": "3.2.0",',
    '  "sideEffects": false',
    '}',
  ] },
  'README.md': { meta: 'Markdown · 2.2 KB', text: [
    '# atlas-design-system',
    '',
    'Tokens, components and docs for Northwind products.',
    'Run `npm run dev` to start the sandbox.',
  ] },
  'cover.png': { meta: 'PNG · 2400 × 1500 · 1.2 MB', src: '/assets/abstract-04.jpg' },
  'grain.png': { meta: 'PNG · 512 × 512 · 84 KB', src: '/assets/noise.png' },
};

const tree = document.querySelector('.tree');
const nameEl = document.querySelector('[data-file-name]');
const metaEl = document.querySelector('[data-file-meta]');
const frame = document.querySelector('[data-file-frame]');
const imgEl = frame.querySelector('img');
const prose = document.querySelector('[data-file-prose]');

function selectFile(row) {
  tree.querySelectorAll('.row.sel').forEach((el) => el.classList.remove('sel'));
  row.classList.add('sel');
  const name = row.dataset.file;
  const file = FILES[name];
  nameEl.textContent = name;
  metaEl.textContent = file.meta;
  if (file.src) {
    imgEl.src = file.src;
    frame.hidden = false;
    prose.hidden = true;
  } else {
    prose.textContent = file.text.join('\n');
    prose.hidden = false;
    frame.hidden = true;
  }
}

function toggleFolder(row) {
  const node = row.closest('.node');
  const children = node.querySelector(':scope > .children');
  if (node.dataset.busy) return;
  node.dataset.busy = '1';
  const rows = children.querySelectorAll(':scope > li');
  const chev = row.querySelector('.chev');
  const opening = !node.classList.contains('open');
  const timeline = gsap.timeline({ onComplete: () => { delete node.dataset.busy; } });
  if (opening) {
    node.classList.add('open');
    gsap.set(rows, { autoAlpha: 0, x: -14 });
    timeline
      .fromTo(children, { height: 0 }, { height: 'auto', duration: UNFOLD, ease: 'power3.inOut' }, 0)
      .to(rows, { autoAlpha: 1, x: 0, duration: ROW_FADE, stagger: ROW_STAGGER, ease: 'power2.out' }, 0.18)
      .to(chev, { rotation: 0, duration: 0.5, ease: 'power2.inOut' }, 0);
  } else {
    node.classList.remove('open');
    timeline
      .to(rows, { autoAlpha: 0, x: -14, duration: 0.3, stagger: 0.04, ease: 'power2.in' }, 0)
      .to(children, { height: 0, duration: 0.65, ease: 'power3.inOut' }, 0.14)
      .to(chev, { rotation: -90, duration: 0.5, ease: 'power2.inOut' }, 0);
  }
}

tree.addEventListener('click', (event) => {
  const folder = event.target.closest('.row[data-folder]');
  if (folder) {
    toggleFolder(folder);
    return;
  }
  const file = event.target.closest('.row[data-file]');
  if (file) selectFile(file);
});

// Closed folders start with the chevron swung to point right. The stylesheet never sets
// this transform, so GSAP owns it and nothing fights over the value.
gsap.utils.toArray('.node:not(.open) > .row .chev').forEach((chev) => gsap.set(chev, { rotation: -90 }));
