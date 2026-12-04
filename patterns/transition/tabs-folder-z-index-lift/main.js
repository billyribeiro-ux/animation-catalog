/**
 * Skeuomorphic folder tabs: the dossier's sheets are stacked with a visible paper depth
 * (each one slid right, dropped down and cocked a little), and clicking a tab lifts that
 * sheet to the foreground — above its siblings, squared up to the folder — while the
 * displaced sheet falls back into the stack. Stacking order is swapped at the right
 * moments so the lift always reads on top.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = 1.8; // seconds the chosen sheet takes to settle into the foreground
const DROP = 1.4; // seconds a displaced sheet takes to fall back into the stack
const STEP_X = 22; // px each depth level slides a sheet right
const STEP_Y = 16; // px each depth level drops a sheet down
const STEP_ROT = 0.9; // degrees per depth level
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('.tab')];
const sheets = tabs.map((tab) => document.querySelector(`[data-sheet="${tab.dataset.tab}"]`));
let current = 0;
let busy = false;

const rest = (depth) => ({ x: depth * STEP_X, y: depth * STEP_Y, rotation: depth * STEP_ROT });

function applyDepth(sheet, depth) {
  gsap.set(sheet, { ...rest(depth), zIndex: 30 - depth * 10 });
}

// Initial stack: active sheet squared up, the rest stepped behind it.
sheets.forEach((sheet, index) => {
  applyDepth(sheet, index === current ? 0 : index);
});

function select(next) {
  if (next === current || busy) return;
  busy = true;
  const out = sheets[current];
  const inn = sheets[next];
  current = next;
  tabs.forEach((tab, index) => tab.classList.toggle('is-active', index === next));

  // The chosen sheet rises above everything first, then squares up with a soft overshoot.
  gsap.set(inn, { zIndex: 40 });
  gsap.to(inn, {
    x: 0,
    y: 0,
    rotation: 0,
    duration: LIFT,
    ease: 'power1.inOut',
    onComplete: () => {
      busy = false;
    },
  });

  // The sheet it displaces falls back one level; the rest shuffle behind it.
  gsap.to(out, {
    ...rest(1),
    duration: DROP,
    ease: 'power2.inOut',
    onComplete: () => gsap.set(out, { zIndex: 20 }),
  });
  sheets
    .filter((sheet) => sheet !== inn && sheet !== out)
    .forEach((sheet, index) => {
      const depth = index + 2;
      gsap.to(sheet, {
        ...rest(depth),
        duration: DROP,
        ease: 'power2.inOut',
        delay: 0.1 * index,
        onComplete: () => gsap.set(sheet, { zIndex: 30 - depth * 10 }),
      });
    });
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
