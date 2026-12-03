/**
 * Pinned side nav highlight with a live-drawn SVG leader line.
 *
 * A sticky navigation column tracks the active editorial chapter via scroll position,
 * highlights its label, and dynamically draws an orthogonal/elbow SVG leader path from the
 * active nav dot across the gutter directly to the active chapter's live datum marker.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 0.55; // seconds for the leader line to draw in on chapter switch
const ELBOW_RATIO = 0.46; // horizontal position across the gutter where the elbow bends
const ACTIVE_LINE = 0.45; // viewport height fraction deciding the active chapter
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-svg]');
const guidePath = document.querySelector('[data-guide]');
const activePath = document.querySelector('[data-line]');
const startRing = document.querySelector('[data-start-ring]');
const endRing = document.querySelector('[data-end-ring]');
const activeLabel = document.querySelector('[data-active-label]');

const navItems = [...document.querySelectorAll('[data-nav]')];
const navDots = navItems.map((btn) => btn.querySelector('[data-nav-dot]'));
const sections = [...document.querySelectorAll('[data-section]')];
const targetDots = sections.map((sec) => sec.querySelector('[data-target-dot]'));
const names = navItems.map((btn) => `${btn.querySelector('.num').textContent} · ${btn.querySelector('.name').textContent}`);

let activeIndex = 0;
const drawState = { progress: 1 };
let drawTween = null;

function syncViewBox() {
  svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
}

function buildConnectorD(ax, ay, bx, by) {
  const elbowX = ax + (bx - ax) * ELBOW_RATIO;
  const radius = Math.min(14, Math.abs(by - ay) * 0.45, Math.abs(bx - ax) * 0.2);

  if (Math.abs(by - ay) < 2) {
    return `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }

  const sign = by > ay ? 1 : -1;
  return [
    `M ${ax.toFixed(1)} ${ay.toFixed(1)}`,
    `L ${(elbowX - radius).toFixed(1)} ${ay.toFixed(1)}`,
    `Q ${elbowX.toFixed(1)} ${ay.toFixed(1)} ${elbowX.toFixed(1)} ${(ay + sign * radius).toFixed(1)}`,
    `L ${elbowX.toFixed(1)} ${(by - sign * radius).toFixed(1)}`,
    `Q ${elbowX.toFixed(1)} ${by.toFixed(1)} ${(elbowX + radius).toFixed(1)} ${by.toFixed(1)}`,
    `L ${bx.toFixed(1)} ${by.toFixed(1)}`,
  ].join(' ');
}

function updateLineGeometry() {
  const fromRect = navDots[activeIndex].getBoundingClientRect();
  const toRect = targetDots[activeIndex].getBoundingClientRect();

  const ax = fromRect.left + fromRect.width * 0.5;
  const ay = fromRect.top + fromRect.height * 0.5;
  const bx = toRect.left + toRect.width * 0.5;
  const by = toRect.top + toRect.height * 0.5;

  const d = buildConnectorD(ax, ay, bx, by);
  guidePath.setAttribute('d', d);
  activePath.setAttribute('d', d);

  const length = Math.max(1, activePath.getTotalLength());
  activePath.setAttribute('stroke-dasharray', length.toFixed(2));
  activePath.setAttribute('stroke-dashoffset', (length * (1 - drawState.progress)).toFixed(2));

  startRing.setAttribute('cx', ax.toFixed(1));
  startRing.setAttribute('cy', ay.toFixed(1));
  startRing.setAttribute('r', (8 * drawState.progress).toFixed(2));

  endRing.setAttribute('cx', bx.toFixed(1));
  endRing.setAttribute('cy', by.toFixed(1));
  endRing.setAttribute('r', (11 * drawState.progress).toFixed(2));
}

function setActive(nextIndex, animateDraw) {
  if (nextIndex === activeIndex && !animateDraw) return;
  activeIndex = nextIndex;

  navItems.forEach((btn, i) => btn.classList.toggle('is-active', i === activeIndex));
  sections.forEach((sec, i) => sec.classList.toggle('is-active', i === activeIndex));
  activeLabel.textContent = names[activeIndex];

  if (drawTween) drawTween.kill();

  if (animateDraw) {
    drawState.progress = 0;
    drawTween = gsap.to(drawState, {
      progress: 1,
      duration: DRAW_DURATION,
      ease: 'power3.out',
      onUpdate: updateLineGeometry,
    });
  } else {
    drawState.progress = 1;
    updateLineGeometry();
  }
}

function detectActiveSection() {
  const probeY = window.innerHeight * ACTIVE_LINE;
  let bestIndex = 0;
  let bestDist = Infinity;

  sections.forEach((section, index) => {
    const rect = section.getBoundingClientRect();
    const center = rect.top + rect.height * 0.42;
    const dist = Math.abs(center - probeY);
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = index;
    }
  });

  if (bestIndex !== activeIndex) {
    setActive(bestIndex, true);
  } else {
    updateLineGeometry();
  }
}

syncViewBox();
setActive(0, false);

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate: detectActiveSection,
});

navItems.forEach((btn, index) => {
  btn.addEventListener('click', () => {
    const targetTop = sections[index].getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  });
});

window.addEventListener('resize', () => {
  syncViewBox();
  ScrollTrigger.refresh();
  detectActiveSection();
});
