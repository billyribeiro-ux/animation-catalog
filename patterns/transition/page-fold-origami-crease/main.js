/**
 * Origami crease fold page transition: the spread is split along a vertical central crease.
 * As the folio pulls back slightly in perspective, the right half lifts and folds 180 degrees
 * across the spine, uncovering the incoming right half underneath while its reverse unfolds
 * over the left half to form the complete next page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.35; // seconds for the full 180-degree crease fold and unfold
const MID_SCALE = 0.88; // subtle pullback scale while the paper is mid-fold
const MID_PITCH_X = 7; // degrees of X-axis tilt so the 3D origami ridge reads clearly
const COUNTER_FOLD = 12; // degrees the stationary base halves flex along the crease mid-turn
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const tplA = document.querySelector('#tpl-page-a');
const tplB = document.querySelector('#tpl-page-b');

function mountSlice(slotName, template, stripSelector) {
  const slot = document.querySelector(`[data-slot="${slotName}"]`);
  const fragment = template.content.cloneNode(true);
  if (stripSelector) {
    fragment.querySelectorAll(stripSelector).forEach((el) => el.removeAttribute(stripSelector.slice(1, -1)));
  }
  slot.appendChild(fragment);
}

// Keep data-trigger only in the visible left half of Page A, and data-back only in right half of Page B.
mountSlice('a-left', tplA, null);
mountSlice('a-right', tplA, '[data-trigger]');
mountSlice('b-left', tplB, '[data-back]');
mountSlice('b-right', tplB, null);

const folio = document.querySelector('[data-folio]');
const leftBase = document.querySelector('[data-left-base]');
const rightBase = document.querySelector('[data-right-base]');
const leaf = document.querySelector('[data-leaf]');
const seam = document.querySelector('[data-seam]');
const shadeLeftUnder = document.querySelector('[data-shade="left-under"]');
const shadeRightUnder = document.querySelector('[data-shade="right-under"]');
const shadeLeafFront = document.querySelector('[data-shade="leaf-front"]');
const shadeLeafBack = document.querySelector('[data-shade="leaf-back"]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

const state = { progress: 0 };
let activePage = 0;
let isAnimating = false;

function render() {
  const p = state.progress;
  const bell = Math.sin(p * Math.PI);
  const leafDeg = -180 * p;
  const scale = 1 - (1 - MID_SCALE) * bell;
  const pitchX = MID_PITCH_X * bell;
  const flex = COUNTER_FOLD * bell;

  folio.style.transform = `scale(${scale.toFixed(4)}) rotateX(${pitchX.toFixed(2)}deg)`;
  leftBase.style.transform = `rotateY(${flex.toFixed(2)}deg)`;
  rightBase.style.transform = `rotateY(${(-flex).toFixed(2)}deg)`;
  leaf.style.transform = `rotateY(${leafDeg.toFixed(2)}deg)`;

  // Crease highlight and directional cast shadows track the leaf angle.
  seam.style.opacity = (bell * 0.85).toFixed(3);
  const firstHalf = Math.max(0, Math.min(1, p * 2));
  const secondHalf = Math.max(0, Math.min(1, (p - 0.5) * 2));

  shadeRightUnder.style.opacity = ((1 - firstHalf) * Math.min(1, p * 5)).toFixed(3);
  shadeLeafFront.style.opacity = (Math.sin(firstHalf * Math.PI * 0.5) * (1 - secondHalf)).toFixed(3);
  shadeLeftUnder.style.opacity = (secondHalf * Math.min(1, (1 - p) * 5)).toFixed(3);
  shadeLeafBack.style.opacity = ((1 - secondHalf) * (p > 0.5 ? 1 : 0)).toFixed(3);
}

function setInteractive(pageIndex) {
  leftBase.style.pointerEvents = pageIndex === 0 ? 'auto' : 'none';
  rightBase.style.pointerEvents = pageIndex === 1 ? 'auto' : 'none';
  leaf.style.pointerEvents = 'none';
}

function foldTo(targetPage) {
  if (isAnimating || targetPage === activePage) return;
  isAnimating = true;

  gsap.to(state, {
    progress: targetPage,
    duration: DURATION,
    ease: EASE,
    onUpdate: render,
    onComplete() {
      activePage = targetPage;
      isAnimating = false;
      setInteractive(activePage);
    },
  });
}

render();
setInteractive(0);

triggerBtn.addEventListener('click', () => foldTo(1));
backBtn.addEventListener('click', () => foldTo(0));
