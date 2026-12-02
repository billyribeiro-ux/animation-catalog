/**
 * Scroll-driven radial index dial with tick detents and crossfading center chapters.
 *
 * A 60-tick SVG dial rotates counter-clockwise beneath a fixed 12-o'clock vernier index as
 * scroll scrubs a normalized timeline from 0 to 1. A soft tick-detent transfer function gives
 * mechanical tick-by-tick snapping while center chapter metrics crossfade smoothly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the dial lags behind scroll
const TICK_COUNT = 60; // total perimeter graduation ticks around 360 degrees
const ACTIVE_TICKS = 48; // ticks swept across 0..100% scroll (288 degrees, 5 equal chapters)
const DETENT_STRENGTH = 0.42; // 0 = continuous spin, 1 = hard stepped tick clicks
const ARC_RADIUS = 242; // SVG radius of the outer sweep indicator arc
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const rotor = document.querySelector('[data-rotor]');
const progressArc = document.querySelector('[data-progress-arc]');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const legendItems = [...document.querySelectorAll('[data-legend]')];
const angleEl = document.querySelector('[data-angle]');
const tickEl = document.querySelector('[data-tick]');
const pctEl = document.querySelector('[data-pct]');

const circumference = 2 * Math.PI * ARC_RADIUS;
progressArc.setAttribute('stroke-dasharray', `${circumference.toFixed(2)}`);
progressArc.setAttribute('stroke-dashoffset', `${circumference.toFixed(2)}`);

const chapterCount = chapters.length;
const ticksPerChapter = ACTIVE_TICKS / (chapterCount - 1);
const tickNodes = [];

for (let i = 0; i < TICK_COUNT; i++) {
  const deg = (i / TICK_COUNT) * 360;
  const rad = ((deg - 90) * Math.PI) / 180;
  const isChapter = i <= ACTIVE_TICKS && i % ticksPerChapter === 0;
  const isMajor = i % 3 === 0;
  const inner = isChapter ? 196 : isMajor ? 208 : 215;
  const outer = 226;

  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (Math.cos(rad) * inner).toFixed(2));
  line.setAttribute('y1', (Math.sin(rad) * inner).toFixed(2));
  line.setAttribute('x2', (Math.cos(rad) * outer).toFixed(2));
  line.setAttribute('y2', (Math.sin(rad) * outer).toFixed(2));
  line.setAttribute('stroke', isChapter ? '#edf0f4' : isMajor ? 'rgba(237,240,244,0.45)' : 'rgba(237,240,244,0.2)');
  line.setAttribute('stroke-width', isChapter ? '2.4' : isMajor ? '1.3' : '1');
  rotor.appendChild(line);
  tickNodes.push({ line, isChapter, isMajor });

  if (isChapter) {
    const chapNum = String(Math.round(i / ticksPerChapter) + 1).padStart(2, '0');
    const labelR = 172;
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', (Math.cos(rad) * labelR).toFixed(2));
    text.setAttribute('y', (Math.sin(rad) * labelR).toFixed(2));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    text.setAttribute('fill', '#c6ced8');
    text.setAttribute('font-size', '12');
    text.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
    text.setAttribute('font-weight', '600');
    text.setAttribute('transform', `rotate(${deg}, ${(Math.cos(rad) * labelR).toFixed(2)}, ${(Math.sin(rad) * labelR).toFixed(2)})`);
    text.textContent = chapNum;
    rotor.appendChild(text);
  }
}

const state = { progress: 0 };

function detentValue(rawTick) {
  const whole = Math.floor(rawTick);
  const frac = rawTick - whole;
  const snapped = frac * frac * (3 - 2 * frac);
  const shaped = whole + (frac * (1 - DETENT_STRENGTH) + snapped * DETENT_STRENGTH);
  return shaped;
}

function render() {
  const p = Math.max(0, Math.min(1, state.progress));
  const rawTick = p * ACTIVE_TICKS;
  const shapedTick = detentValue(rawTick);
  const angleDeg = (shapedTick / TICK_COUNT) * 360;
  const activeTick = Math.round(rawTick);

  rotor.setAttribute('transform', `rotate(${(-angleDeg).toFixed(3)})`);

  const arcShare = angleDeg / 360;
  progressArc.setAttribute('stroke-dashoffset', (circumference * (1 - arcShare)).toFixed(2));

  tickNodes.forEach((node, idx) => {
    if (idx === activeTick) {
      node.line.setAttribute('stroke', '#ff562c');
    } else if (idx < activeTick && idx <= ACTIVE_TICKS) {
      node.line.setAttribute('stroke', node.isChapter ? '#ff8b6d' : 'rgba(255, 86, 44, 0.45)');
    } else {
      node.line.setAttribute(
        'stroke',
        node.isChapter ? '#edf0f4' : node.isMajor ? 'rgba(237,240,244,0.45)' : 'rgba(237,240,244,0.2)',
      );
    }
  });

  const cursor = p * (chapterCount - 1);
  const activeChap = Math.round(cursor);

  chapters.forEach((el, idx) => {
    const dist = Math.abs(cursor - idx);
    const alpha = Math.max(0, 1 - dist * 1.65);
    const smooth = alpha * alpha * (3 - 2 * alpha);
    const yShift = (idx - cursor) * 20;
    const scale = 0.94 + smooth * 0.06;
    el.style.opacity = smooth.toFixed(3);
    el.style.transform = `translate3d(0, ${yShift.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  });

  legendItems.forEach((item, idx) => {
    item.classList.toggle('is-active', idx === activeChap);
  });

  angleEl.textContent = `${angleDeg.toFixed(1).padStart(5, '0')}°`;
  tickEl.textContent = `${String(activeTick).padStart(2, '0')} / ${ACTIVE_TICKS}`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

render();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0,
);
