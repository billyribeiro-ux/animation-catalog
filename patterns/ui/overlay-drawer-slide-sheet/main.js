/**
 * Side inspection drawer. The panel glides in from the right edge on a long in-out curve
 * while a plain scrim fades under it; the header fields are filled from the clicked table
 * row before the glide starts, so the drawer always describes the row that asked for it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 2.2; // seconds for the drawer to travel in from the edge
const EASE = 'power3.inOut'; // glide curve; a symmetric in-out reads as a deliberate slide
const SCRIM = 1.3; // seconds for the scrim to fade in
const EXIT = 0.65; // seconds for the dismissal
// ---------------------------------------------------------------------------------------------

const drawer = document.querySelector('[data-drawer]');
const scrim = document.querySelector('[data-scrim]');
const inspectBtns = [...document.querySelectorAll('[data-inspect]')];
const closeBtns = [...document.querySelectorAll('[data-close]')];
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The stylesheet parks the drawer off-edge with a percentage translate; re-declare it on
// GSAP's own terms (x zeroed, xPercent carrying the offset) so the glide lands exactly at 0.
gsap.set(drawer, { x: 0, xPercent: 106 });

const fields = {
  build: drawer.querySelector('[data-field="build"]'),
  app: drawer.querySelector('[data-field="app"]'),
  branch: drawer.querySelector('[data-field="branch"]'),
  duration: drawer.querySelector('[data-field="duration"]'),
  status: drawer.querySelector('[data-status]'),
};

let flow = null;
let isOpen = false;

function fill(row) {
  const build = row.querySelector('[data-build]')?.textContent ?? '#0000';
  const app = (row.querySelector('[data-branch]')?.textContent ?? 'service').split('·')[0].trim();
  const branch = row.querySelector('[data-branch]')?.textContent.split('·')[1]?.trim() ?? 'main';
  fields.build.textContent = `Deployment ${build}`;
  fields.app.textContent = app;
  fields.branch.textContent = `· ${branch}`;
  fields.duration.textContent = row.querySelector('[data-duration]')?.textContent ?? '—';
  const state = row.querySelector('[data-status]')?.dataset.state ?? 'queued';
  fields.status.dataset.state = state;
  fields.status.textContent = state.charAt(0).toUpperCase() + state.slice(1);
}

function open(row) {
  fill(row);
  if (isOpen) return;
  isOpen = true;
  flow?.kill();
  flow = gsap
    .timeline()
    .to(scrim, { autoAlpha: 1, duration: REDUCED ? 0 : SCRIM, ease: 'power1.inOut' }, 0)
    .to(drawer, { xPercent: 0, duration: REDUCED ? 0 : GLIDE, ease: EASE }, 0);
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  flow?.kill();
  flow = gsap
    .timeline()
    .to(drawer, { xPercent: 106, duration: EXIT, ease: 'power3.in' }, 0)
    .to(scrim, { autoAlpha: 0, duration: EXIT * 0.9 }, 0.08);
}

inspectBtns.forEach((btn) => btn.addEventListener('click', () => open(btn.closest('tr'))));
closeBtns.forEach((btn) => btn.addEventListener('click', close));
scrim.addEventListener('click', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
