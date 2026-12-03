/**
 * Circular dial timer: a pinned precision stopwatch advances its central sweep hand,
 * perimeter arc, synchronized sub-dials, and digital split readout with scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the chronometer hands lag behind scroll
const TOTAL_SECONDS = 60; // full-revolution duration mapped across the scroll track
const TENTH_TURNS = 6; // revolutions of the 1/10th-second sub-dial per full sweep
const SECTOR_TURNS = 2; // revolutions of the sector sub-dial per full sweep
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const ticksGroup = document.querySelector('[data-ticks]');
const subLeftGroup = document.querySelector('[data-sub-left-ticks]');
const subRightGroup = document.querySelector('[data-sub-right-ticks]');
const arc = document.querySelector('[data-arc]');
const mainHand = document.querySelector('[data-hand-main]');
const tenthHand = document.querySelector('[data-hand-tenth]');
const sectorHand = document.querySelector('[data-hand-sector]');
const timecode = document.querySelector('[data-timecode]');
const splits = [...document.querySelectorAll('[data-split]')];

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

// Build 60 perimeter ticks and 12 five-second numerals.
for (let i = 0; i < 60; i++) {
  const major = i % 5 === 0;
  const angle = (i * 6 - 90) * (Math.PI / 180);
  const rOut = 180;
  const rIn = major ? 164 : 172;
  ticksGroup.appendChild(
    svgEl('line', {
      x1: (230 + Math.cos(angle) * rIn).toFixed(2),
      y1: (230 + Math.sin(angle) * rIn).toFixed(2),
      x2: (230 + Math.cos(angle) * rOut).toFixed(2),
      y2: (230 + Math.sin(angle) * rOut).toFixed(2),
      stroke: major ? '#eef1f6' : 'rgba(238,241,246,0.34)',
      'stroke-width': major ? 2.2 : 1.1,
      'stroke-linecap': 'round',
    }),
  );
  if (major) {
    const label = i === 0 ? '60' : String(i).padStart(2, '0');
    const rText = 144;
    const text = svgEl('text', {
      x: (230 + Math.cos(angle) * rText).toFixed(2),
      y: (230 + Math.sin(angle) * rText).toFixed(2),
      class: 'dial-num',
    });
    text.textContent = label;
    ticksGroup.appendChild(text);
  }
}

// Build sub-dial tick rings.
function buildSubTicks(group, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i * (360 / count) - 90) * (Math.PI / 180);
    const major = i % (count / 4) === 0;
    group.appendChild(
      svgEl('line', {
        x1: (Math.cos(angle) * (major ? 32 : 35)).toFixed(2),
        y1: (Math.sin(angle) * (major ? 32 : 35)).toFixed(2),
        x2: (Math.cos(angle) * 40).toFixed(2),
        y2: (Math.sin(angle) * 40).toFixed(2),
        stroke: major ? '#d7deea' : 'rgba(215,222,234,0.3)',
        'stroke-width': major ? 1.5 : 1,
      }),
    );
  }
}
buildSubTicks(subLeftGroup, 20);
buildSubTicks(subRightGroup, 12);

const ARC_CIRCUMFERENCE = 2 * Math.PI * 190;
arc.setAttribute('stroke-dasharray', ARC_CIRCUMFERENCE.toFixed(2));
arc.setAttribute('stroke-dashoffset', ARC_CIRCUMFERENCE.toFixed(2));

function renderDial(progress) {
  const secs = progress * TOTAL_SECONDS;
  const wholeMin = Math.floor(secs / 60);
  const remSec = secs % 60;
  const wholeSec = Math.floor(remSec);
  const hundredths = Math.floor((remSec - wholeSec) * 100);
  timecode.textContent = `${String(wholeMin).padStart(2, '0')}:${String(wholeSec).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;

  arc.setAttribute('stroke-dashoffset', (ARC_CIRCUMFERENCE * (1 - progress)).toFixed(2));
  gsap.set(mainHand, { rotation: progress * 360, svgOrigin: '230 230' });
  gsap.set(tenthHand, { rotation: progress * 360 * TENTH_TURNS, svgOrigin: '0 0' });
  gsap.set(sectorHand, { rotation: progress * 360 * SECTOR_TURNS, svgOrigin: '0 0' });

  splits.forEach((el) => {
    const threshold = Number(el.dataset.split);
    el.classList.toggle('reached', progress >= threshold);
  });
}

// Render initial resting state cleanly before ScrollTrigger binds.
renderDial(0);

const dial = { progress: 0 };
gsap.to(dial, {
  progress: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    renderDial(dial.progress);
  },
});
