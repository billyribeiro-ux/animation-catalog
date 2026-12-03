/**
 * Glitch slice cut transition.
 *
 * Splits the viewport into five horizontal bands that shear outward with red/cyan chromatic
 * ghost layers, swap their content at peak displacement, and snap back into alignment as the
 * incoming scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLICES = 5; // horizontal viewport slices
const DURATION = 2.85; // total seconds for split, swap and snap-back
const MAX_JITTER = 185; // max horizontal displacement in px at peak glitch
const CHROMA_SHIFT = 44; // horizontal RGB chromatic ghost separation in px
const STAGGER = 0.08; // seconds between adjacent slices
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sliceStage = document.querySelector('[data-slices]');
const trigger = document.querySelector('[data-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const statusEl = document.querySelector('[data-status]');

const templates = [
  { el: document.querySelector('#scene-a'), title: 'Signal Rupture', next: 'Switch to Spectral Lattice' },
  { el: document.querySelector('#scene-b'), title: 'Spectral Lattice', next: 'Return to Signal Rupture' },
];

let active = 0;
let busy = false;

function cloneScene(index) {
  return templates[index].el.content.firstElementChild.cloneNode(true);
}

function mountBase(index) {
  stage.replaceChildren(cloneScene(index));
  btnLabel.textContent = templates[index].next;
  statusEl.textContent = `Feed 0${index + 1} / 02 · Locked`;
}

// Pre-build both scene variants inside all five slices so click triggers with zero DOM cloning.
const sliceNodes = Array.from({ length: SLICES }, (_, i) => {
  const heightPct = 100 / SLICES;
  const topPct = i * heightPct;
  const slice = document.createElement('div');
  slice.className = 'slice';
  slice.style.top = `${topPct}vh`;
  slice.style.height = `${heightPct + 0.15}vh`;

  const offsetStyle = `top: ${-topPct}vh;`;
  const makePair = (cls) => {
    const wrap = document.createElement('div');
    wrap.className = cls;
    wrap.style.cssText = offsetStyle;
    const a = cloneScene(0);
    const b = cloneScene(1);
    b.style.display = 'none';
    wrap.append(a, b);
    return { wrap, scenes: [a, b] };
  };

  const main = makePair('slice-content');
  const ghostR = makePair('slice-ghost slice-ghost--r');
  const ghostC = makePair('slice-ghost slice-ghost--c');

  const seam = document.createElement('div');
  seam.className = 'slice-seam';

  slice.append(main.wrap, ghostR.wrap, ghostC.wrap, seam);
  sliceStage.appendChild(slice);
  return { slice, main, ghostR, ghostC, seam, dir: i % 2 === 0 ? 1 : -1 };
});

function showSliceScene(index) {
  sliceNodes.forEach(({ main, ghostR, ghostC }) => {
    [main, ghostR, ghostC].forEach(({ scenes }) => {
      scenes[0].style.display = index === 0 ? '' : 'none';
      scenes[1].style.display = index === 1 ? '' : 'none';
    });
  });
}

mountBase(0);

function runCut() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const half = DURATION * 0.52;

  showSliceScene(from);
  gsap.set(sliceStage, { autoAlpha: 1 });
  gsap.set(stage, { autoAlpha: 0 });
  statusEl.textContent = `Cutting · 0${from + 1} → 0${to + 1}`;

  const tl = gsap.timeline({
    onComplete() {
      active = to;
      mountBase(to);
      gsap.set(stage, { autoAlpha: 1 });
      gsap.set(sliceStage, { autoAlpha: 0 });
      busy = false;
    },
  });

  // Phase 1: horizontal jitter shear and chromatic separation.
  sliceNodes.forEach(({ slice, ghostR, ghostC, seam, dir }, i) => {
    const start = i * STAGGER;
    const peakX = dir * MAX_JITTER * (0.72 + ((i * 37) % 10) * 0.04);
    const kickX = -dir * MAX_JITTER * 0.35;
    const chroma = dir * CHROMA_SHIFT * (0.8 + (i % 3) * 0.18);

    tl.to(slice, { x: kickX, duration: half * 0.28, ease: 'steps(3)' }, start)
      .to(slice, { x: peakX, duration: half * 0.72, ease: 'power2.inOut' }, start + half * 0.28)
      .to(ghostR.wrap, { x: chroma, opacity: 0.72, duration: half * 0.85, ease: 'power2.out' }, start)
      .to(ghostC.wrap, { x: -chroma, opacity: 0.68, duration: half * 0.85, ease: 'power2.out' }, start)
      .to(seam, { opacity: 1, duration: half * 0.6, ease: 'power1.in' }, start);
  });

  // Swap slice contents at peak displacement while bands are widely split apart.
  tl.call(() => showSliceScene(to), null, half + STAGGER * 1.5);

  // Phase 2: incoming slices snap back together and chromatic ghosts converge.
  sliceNodes.forEach(({ slice, ghostR, ghostC, seam, dir }, i) => {
    const resume = half + STAGGER * 2 + (SLICES - 1 - i) * STAGGER * 0.7;
    const overshoot = -dir * 26;
    const settleDur = DURATION - half - STAGGER * 3.5;

    tl.to(slice, { x: overshoot, duration: settleDur * 0.56, ease: 'power3.out' }, resume)
      .to(slice, { x: 0, duration: settleDur * 0.44, ease: 'power2.out' }, resume + settleDur * 0.56)
      .to(ghostR.wrap, { x: 0, opacity: 0, duration: settleDur * 0.88, ease: 'power3.out' }, resume)
      .to(ghostC.wrap, { x: 0, opacity: 0, duration: settleDur * 0.88, ease: 'power3.out' }, resume)
      .to(seam, { opacity: 0, duration: settleDur * 0.7, ease: 'power2.out' }, resume);
  });
}

trigger.addEventListener('click', runCut);
