/**
 * Alternating horizontal zipper transition.
 *
 * Clones the incoming view into N horizontal strips that slide in from alternating left and
 * right viewport edges, locking into a seamless full-screen composition before promoting the
 * real incoming view underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 8; // number of alternating horizontal strips
const DURATION = 1.45; // seconds for each strip to travel from offscreen to locked
const STAGGER = 0.08; // seconds between successive strips
const OVERLAP_PX = 1; // tiny vertical overlap to prevent hairline subpixel seams
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const zipperStage = document.querySelector('[data-zipper]');
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const statusLabel = document.querySelector('[data-status]');

let activeIndex = 0;
let animating = false;

function buildStrips(nextIndex) {
  zipperStage.innerHTML = '';
  const stageW = window.innerWidth;
  const stageH = window.innerHeight;
  const sliceH = stageH / STRIP_COUNT;
  const source = views[nextIndex];
  const strips = [];

  for (let i = 0; i < STRIP_COUNT; i++) {
    const slice = document.createElement('div');
    slice.className = 'strip-slice';
    const top = Math.floor(i * sliceH);
    const height = Math.ceil(sliceH) + OVERLAP_PX;
    slice.style.top = `${top}px`;
    slice.style.height = `${height}px`;

    const inner = document.createElement('div');
    inner.className = 'strip-inner';
    inner.style.top = `${-top}px`;
    inner.style.width = `${stageW}px`;
    inner.style.height = `${stageH}px`;

    const clone = source.cloneNode(true);
    clone.classList.add('is-active');
    inner.appendChild(clone);
    slice.appendChild(inner);
    zipperStage.appendChild(slice);

    const fromX = i % 2 === 0 ? -104 : 104;
    gsap.set(slice, { xPercent: fromX });
    strips.push(slice);
  }
  return strips;
}

function runZipper() {
  if (animating) return;
  animating = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const strips = buildStrips(nextIndex);

  statusLabel.textContent = nextIndex === 0 ? 'Unit 01 / 02' : 'Unit 02 / 02';
  btnLabel.textContent = nextIndex === 0 ? 'Interlock Next Unit ⇄' : 'Return to Unit 01 ⇄';
  trigger.classList.toggle('is-chalk', nextIndex === 1);

  gsap.to(strips, {
    xPercent: 0,
    duration: DURATION,
    stagger: STAGGER,
    ease: EASE,
    onComplete() {
      views[activeIndex].classList.remove('is-active');
      views[nextIndex].classList.add('is-active');
      activeIndex = nextIndex;
      zipperStage.innerHTML = '';
      animating = false;
    },
  });
}

trigger.addEventListener('click', runZipper);
