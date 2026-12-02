/**
 * Scalloped-edge curtain transition.
 *
 * A full-viewport SVG sized in real pixels draws a theater drop curtain bordered along its
 * bottom edge by semicircular scallop arches and a gilded trim stroke. On click, the curtain
 * drops over the outgoing view, swaps scenes at full cover, and lifts back up so the scalloped
 * valance rises across the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCALLOP_COUNT = 8; // semicircular arches spanning the viewport width
const SCALLOP_RATIO = 0.44; // arch height as a fraction of one scallop width
const DROP_DURATION = 0.46; // seconds for the scalloped curtain to descend
const LIFT_DURATION = 0.72; // seconds for the scalloped curtain to lift away
const FRINGE_OFFSET = 16; // px offset for the secondary shadow valance
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition-trigger]')];
const svg = document.querySelector('[data-scallop-svg]');
const shadowPath = document.querySelector('[data-scallop-shadow]');
const bodyPath = document.querySelector('[data-scallop-body]');
const trimPath = document.querySelector('[data-scallop-trim]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = window.innerWidth;
let height = window.innerHeight;
let activeIndex = 0;
let busy = false;

function syncViewport() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
}

syncViewport();
window.addEventListener('resize', syncViewport);

function buildScallopEdge(y, count, ryScale) {
  const sw = width / count;
  const rx = sw / 2;
  const ry = sw * SCALLOP_RATIO * ryScale;
  let edge = '';
  for (let index = 0; index < count; index++) {
    const nextX = (index + 1) * sw;
    edge += ` A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${nextX.toFixed(1)} ${y.toFixed(1)}`;
  }
  return edge;
}

function renderCurtain(y, ryScale) {
  const mainEdge = buildScallopEdge(y, SCALLOP_COUNT, ryScale);
  const shadowEdge = buildScallopEdge(y + FRINGE_OFFSET, SCALLOP_COUNT, ryScale * 1.04);

  bodyPath.setAttribute('d', `M 0 0 L 0 ${y.toFixed(1)}${mainEdge} L ${width} 0 Z`);
  shadowPath.setAttribute('d', `M 0 0 L 0 ${(y + FRINGE_OFFSET).toFixed(1)}${shadowEdge} L ${width} 0 Z`);
  trimPath.setAttribute('d', `M 0 ${y.toFixed(1)}${mainEdge}`);
}

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  const nextIndex = (activeIndex + 1) % views.length;

  if (reduced) {
    swapView(nextIndex);
    return;
  }

  busy = true;
  syncViewport();

  const toVelvet = nextIndex === 1;
  bodyPath.setAttribute('fill', toVelvet ? '#541425' : '#e6d8c0');
  shadowPath.setAttribute('fill', toVelvet ? '#2a0812' : '#c9b492');
  trimPath.setAttribute('stroke', toVelvet ? '#d4a056' : '#781c35');
  svg.style.visibility = 'visible';

  const archDepth = (width / SCALLOP_COUNT) * SCALLOP_RATIO + FRINGE_OFFSET + 12;
  const startY = -archDepth;
  const coveredY = height + 24;
  const state = { y: startY, scale: 1 };
  const nextContent = views[nextIndex].querySelectorAll('.copy, .arch-frame');

  renderCurtain(state.y, state.scale);

  const tl = gsap.timeline({
    onComplete() {
      svg.style.visibility = 'hidden';
      bodyPath.setAttribute('d', '');
      shadowPath.setAttribute('d', '');
      trimPath.setAttribute('d', '');
      busy = false;
    },
  });

  tl.to(state, {
    y: coveredY,
    scale: 1.08,
    duration: DROP_DURATION,
    ease: 'power2.inOut',
    onUpdate: () => renderCurtain(state.y, state.scale),
  })
    .add(() => {
      swapView(nextIndex);
      gsap.fromTo(
        nextContent,
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.48, stagger: 0.06, ease: 'power3.out' },
      );
    }, DROP_DURATION)
    .to(
      state,
      {
        y: startY,
        scale: 1,
        duration: LIFT_DURATION,
        ease: 'power2.inOut',
        onUpdate: () => renderCurtain(state.y, state.scale),
      },
      DROP_DURATION + 0.02,
    );
}

triggers.forEach((button) => button.addEventListener('click', runTransition));
