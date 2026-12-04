/**
 * Accordion fold swap. Both pages are sliced into four vertical panels. Each outgoing
 * panel folds away around its leading edge — alternating hinges make the sheet zigzag
 * like a folding screen — and an incoming panel unfolds from the same hinge, so a wave
 * of folds travels left to right and the new page arrives panel by panel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD_DURATION = 0.72; // seconds for one panel to fold away to edge-on
const FOLD_EASE = 'power2.in'; // accelerating drop into the fold
const UNFOLD_DURATION = 0.85; // seconds for an incoming panel to open flat
const UNFOLD_EASE = 'power3.out'; // strong settle as the new panel lands
const STAGGER = 0.14; // seconds between successive panels
const FOLD_ANGLE = 90; // panels stop exactly edge-on, where they vanish
const SHADE_MAX = 0.55; // shadow on a panel at the moment it is edge-on
// ---------------------------------------------------------------------------------------------

const templateA = document.querySelector('[data-page-a]');
const templateB = document.querySelector('[data-page-b]');
const columns = [...document.querySelectorAll('.col')];
const count = document.querySelector('[data-count]');

const N = columns.length;
const panels = columns.map((col, index) => {
  const build = (name, template, offset) => {
    const half = document.createElement('div');
    half.className = `half half--${name}`;
    const face = document.createElement('div');
    face.className = 'half__face';
    // The face carries the full page, slid so this column shows exactly its slice.
    face.style.transform = `translateX(${offset}vw)`;
    face.appendChild(template.content.firstElementChild.cloneNode(true));
    const shade = document.createElement('div');
    shade.className = 'half__shade';
    half.append(face, shade);
    col.appendChild(half);
    return { half, shade };
  };
  const out = build('out', templateA, -index * (100 / N));
  const inn = build('in', templateB, -index * (100 / N));
  // Incoming panels start folded (edge-on) and hidden; outgoing shades start clear.
  gsap.set(inn.half, { rotationY: FOLD_ANGLE, display: 'none' });
  gsap.set(inn.shade, { opacity: SHADE_MAX });
  gsap.set(out.shade, { opacity: 0 });
  return { out: out.half, outShade: out.shade, inn: inn.half, inShade: inn.shade };
});

const tl = gsap.timeline({ paused: true });
panels.forEach((panel, index) => {
  const foldAt = index * STAGGER;
  const unfoldAt = FOLD_DURATION + index * STAGGER;
  tl.to(panel.out, { rotationY: FOLD_ANGLE, duration: FOLD_DURATION, ease: FOLD_EASE }, foldAt)
    .to(panel.outShade, { opacity: SHADE_MAX, duration: FOLD_DURATION, ease: 'power1.in' }, foldAt)
    .set(panel.out, { display: 'none' }, unfoldAt)
    .set(panel.inn, { display: 'block' }, unfoldAt)
    .to(panel.inn, { rotationY: 0, duration: UNFOLD_DURATION, ease: UNFOLD_EASE }, unfoldAt)
    .to(panel.inShade, { opacity: 0, duration: UNFOLD_DURATION, ease: 'power1.out' }, unfoldAt);
});

tl.eventCallback('onComplete', () => {
  count.textContent = '02';
});
tl.eventCallback('onReverseComplete', () => {
  count.textContent = '01';
});

const next = document.querySelector('.js-next');
const back = document.querySelector('.js-back');
next.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() < 1) tl.play();
});
back.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0) tl.reverse();
});
