/**
 * Split vertical zipper transition.
 *
 * Pre-builds ten horizontal strips containing both views. On click, alternating even/odd bands
 * sweep inward from left and right edges in staggered sequence, interlocking across center like
 * a zipper to swap the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIPS = 10; // number of interlocking horizontal bands
const STRIP_DURATION = 1.15; // seconds for each band to cross the viewport
const STAGGER = 0.095; // seconds between consecutive strips
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const baseStage = document.querySelector('[data-base]');
const zipperStage = document.querySelector('[data-zipper]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const issueEl = document.querySelector('[data-issue]');

const templates = [
  { el: document.querySelector('#scene-swiss'), issue: 'Index 01 / 02 · Raster', btn: 'Zip to Modular Mosaic' },
  { el: document.querySelector('#scene-carbon'), issue: 'Index 02 / 02 · Mosaic', btn: 'Zip to Raster Interlock' },
];

let active = 0;
let busy = false;

function cloneScene(index) {
  return templates[index].el.content.firstElementChild.cloneNode(true);
}

// Pre-build both scene variants inside all ten horizontal strips for instant click response.
const strips = Array.from({ length: STRIPS }, (_, i) => {
  const heightPct = 100 / STRIPS;
  const topPct = i * heightPct;
  const fromLeft = i % 2 === 0;

  const strip = document.createElement('div');
  strip.className = `strip ${fromLeft ? 'strip--left' : 'strip--right'}`;
  strip.style.top = `${topPct}vh`;
  strip.style.height = `${heightPct + 0.18}vh`;

  const inner = document.createElement('div');
  inner.className = 'strip-inner';
  inner.style.top = `${-topPct}vh`;

  const a = cloneScene(0);
  const b = cloneScene(1);
  inner.append(a, b);

  const tooth = document.createElement('div');
  tooth.className = 'strip-tooth';

  strip.append(inner, tooth);
  zipperStage.appendChild(strip);

  return { strip, scenes: [a, b], fromLeft };
});

function setBase(index) {
  baseStage.replaceChildren(cloneScene(index));
  document.body.classList.toggle('is-carbon', index === 1);
  issueEl.textContent = templates[index].issue;
  labelEl.textContent = templates[index].btn;
}

setBase(0);

function runZipper() {
  if (busy) return;
  busy = true;
  const to = 1 - active;

  strips.forEach(({ strip, scenes, fromLeft }) => {
    scenes[0].style.display = to === 0 ? '' : 'none';
    scenes[1].style.display = to === 1 ? '' : 'none';
    gsap.set(strip, { xPercent: fromLeft ? -102 : 102 });
  });

  gsap.set(zipperStage, { autoAlpha: 1 });

  const tl = gsap.timeline({
    onComplete() {
      active = to;
      setBase(to);
      gsap.set(zipperStage, { autoAlpha: 0 });
      busy = false;
    },
  });

  strips.forEach(({ strip }, i) => {
    tl.to(strip, { xPercent: 0, duration: STRIP_DURATION, ease: EASE }, i * STAGGER);
  });
}

trigger.addEventListener('click', runZipper);
