/**
 * Topographic contour-line SVG layers separating in Z-depth on scroll.
 *
 * Seven procedurally shaped organic elevation strata begin stacked tightly as a flat contour
 * map and separate smoothly upward along the vertical axis as scroll progresses from 0 to 1,
 * unveiling per-stratum elevation tags and a rising summit plumb pin.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the layer separation lags behind scroll
const MIN_GAP = 3; // vertical px spacing between stacked strata at scroll 0
const MAX_GAP = 50; // vertical px spacing between strata at full scroll separation
const TILT_START = 46; // initial isometric X tilt in degrees when stacked
const TILT_END = 61; // deeper isometric X tilt in degrees when exploded in Z
const ROT_Z = -26; // constant azimuth rotation of the topographic sheet
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const STRATA = [
  { elev: '1,200 M', zone: 'Valley Floor', scale: 1.0, stroke: '#4d987e', fill: 'rgba(26, 62, 50, 0.26)', spur: true },
  { elev: '1,600 M', zone: 'Timberline', scale: 0.87, stroke: '#5aa98d', fill: 'rgba(30, 74, 60, 0.24)', spur: true },
  { elev: '2,000 M', zone: 'Alpine Meadow', scale: 0.74, stroke: '#69bc9e', fill: 'rgba(35, 86, 70, 0.24)', spur: true },
  { elev: '2,400 M', zone: 'Scree Basin', scale: 0.61, stroke: '#7cd0b1', fill: 'rgba(42, 98, 80, 0.24)', spur: true },
  { elev: '2,800 M', zone: 'Glacial Cirque', scale: 0.48, stroke: '#97dfc3', fill: 'rgba(56, 114, 94, 0.24)', spur: true },
  { elev: '3,200 M', zone: 'West Arete', scale: 0.34, stroke: '#c7d99b', fill: 'rgba(130, 140, 86, 0.22)', spur: false },
  { elev: '3,642 M', zone: 'Summit Crown', scale: 0.2, stroke: '#e9c47c', fill: 'rgba(233, 196, 124, 0.26)', spur: false, peak: true },
];

const stackEl = document.querySelector('[data-stack]');
const legendEl = document.querySelector('[data-legend]');
const peakPin = document.querySelector('[data-peak-pin]');
const peakFlag = document.querySelector('[data-peak-flag]');
const dzEl = document.querySelector('[data-dz]');
const pctEl = document.querySelector('[data-pct]');

function makeContourPath(cx, cy, rx, ry, seed, points = 36) {
  const coords = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const wobble =
      1 +
      0.13 * Math.sin(a * 2 + seed) +
      0.08 * Math.cos(a * 3 - seed * 1.4) +
      0.045 * Math.sin(a * 5 + seed * 0.7);
    coords.push([cx + Math.cos(a) * rx * wobble, cy + Math.sin(a) * ry * wobble]);
  }
  let d = '';
  for (let i = 0; i < points; i++) {
    const p0 = coords[i];
    const p1 = coords[(i + 1) % points];
    const mx = (p0[0] + p1[0]) * 0.5;
    const my = (p0[1] + p1[1]) * 0.5;
    if (i === 0) {
      const prev = coords[points - 1];
      d += `M ${((prev[0] + p0[0]) * 0.5).toFixed(1)} ${((prev[1] + p0[1]) * 0.5).toFixed(1)} `;
    }
    d += `Q ${p0[0].toFixed(1)} ${p0[1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)} `;
  }
  return `${d}Z`;
}

const layerNodes = [];
const legendRows = [];

// Build legend from highest summit to valley floor.
[...STRATA].reverse().forEach((item, revIdx) => {
  const realIdx = STRATA.length - 1 - revIdx;
  const li = document.createElement('li');
  li.className = `strata-row${item.peak ? ' peak' : ''}`;
  li.innerHTML = `<span>${item.elev}</span><span class="strata-dot"></span><span>${item.zone}</span>`;
  legendEl.appendChild(li);
  legendRows[realIdx] = li;
});

STRATA.forEach((item, idx) => {
  const wrap = document.createElement('div');
  wrap.className = 'topo-layer';
  wrap.style.zIndex = String(10 + idx);

  const plate = document.createElement('div');
  plate.className = 'topo-plate';

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 520 370');

  // Subtle sheet frame so separated strata clearly read as translucent relief plates.
  const border = document.createElementNS(SVG_NS, 'rect');
  border.setAttribute('x', '16');
  border.setAttribute('y', '16');
  border.setAttribute('width', '488');
  border.setAttribute('height', '338');
  border.setAttribute('rx', '8');
  border.setAttribute('fill', idx === 0 ? 'rgba(13, 24, 20, 0.72)' : 'rgba(13, 24, 20, 0.18)');
  border.setAttribute('stroke', item.peak ? 'rgba(233, 196, 124, 0.34)' : 'rgba(124, 212, 178, 0.18)');
  border.setAttribute('stroke-width', '1');
  svg.appendChild(border);

  // Main mountain massif contour + inner intermediate sub-contour.
  const mainD = makeContourPath(214, 184, 178 * item.scale, 124 * item.scale, 0.8 + idx * 0.22);
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', mainD);
  path.setAttribute('fill', item.fill);
  path.setAttribute('stroke', item.stroke);
  path.setAttribute('stroke-width', item.peak ? '2.2' : '1.6');
  svg.appendChild(path);

  const subD = makeContourPath(214, 184, 146 * item.scale, 100 * item.scale, 0.8 + idx * 0.22);
  const subPath = document.createElementNS(SVG_NS, 'path');
  subPath.setAttribute('d', subD);
  subPath.setAttribute('fill', 'none');
  subPath.setAttribute('stroke', item.stroke);
  subPath.setAttribute('stroke-opacity', '0.42');
  subPath.setAttribute('stroke-width', '0.9');
  subPath.setAttribute('stroke-dasharray', '4 4');
  svg.appendChild(subPath);

  // Secondary East Spur peak contour on lower five strata.
  if (item.spur) {
    const spurScale = Math.max(0.18, item.scale - 0.16);
    const spurD = makeContourPath(368, 224, 96 * spurScale, 72 * spurScale, 2.4 + idx * 0.3);
    const spurPath = document.createElementNS(SVG_NS, 'path');
    spurPath.setAttribute('d', spurD);
    spurPath.setAttribute('fill', item.fill);
    spurPath.setAttribute('stroke', item.stroke);
    spurPath.setAttribute('stroke-width', '1.25');
    svg.appendChild(spurPath);
  }

  // Summit crosshair datum mark.
  const mark = document.createElementNS(SVG_NS, 'circle');
  mark.setAttribute('cx', '214');
  mark.setAttribute('cy', '184');
  mark.setAttribute('r', item.peak ? '4.5' : '2.2');
  mark.setAttribute('fill', item.peak ? '#e9c47c' : 'rgba(124, 212, 178, 0.55)');
  svg.appendChild(mark);

  plate.appendChild(svg);
  wrap.appendChild(plate);

  // Elevation callout label anchored to the right edge of this layer.
  const tag = document.createElement('div');
  tag.className = `elev-tag${item.peak ? ' peak' : ''}`;
  tag.innerHTML = `<span class="elev-line"></span><span class="elev-pill">${item.elev} · ${item.zone}</span>`;
  wrap.appendChild(tag);

  stackEl.appendChild(wrap);
  layerNodes.push({ wrap, plate, tag });
});

const state = { progress: 0 };
const mid = (STRATA.length - 1) / 2;

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const smoothstep = (t) => t * t * (3 - 2 * t);

function render() {
  const p = clamp(state.progress, 0, 1);
  const eased = smoothstep(p);
  const gap = MIN_GAP + (MAX_GAP - MIN_GAP) * eased;
  const tilt = TILT_START + (TILT_END - TILT_START) * eased;

  layerNodes.forEach(({ wrap, plate, tag }, idx) => {
    const yOffset = (mid - idx) * gap;
    wrap.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
    plate.style.transform = `rotateX(${tilt.toFixed(2)}deg) rotateZ(${ROT_Z}deg)`;

    // Reveal elevation tags progressively as strata separate vertically.
    const revealAt = 0.14 + (idx / (STRATA.length - 1)) * 0.44;
    const tagAlpha = smoothstep(clamp((p - revealAt) / 0.28, 0, 1));
    const tagShift = (1 - tagAlpha) * -14;
    tag.style.opacity = tagAlpha.toFixed(3);
    tag.style.transform = `translate3d(${tagShift.toFixed(1)}px, -50%, 0)`;

    legendRows[idx].classList.toggle('is-lit', p >= revealAt - 0.05 || idx === 0);
  });

  // Stretch vertical summit plumb line from valley floor datum up through the summit crown.
  const bottomY = mid * gap;
  const topY = -mid * gap - 32 * eased;
  const pinHeight = Math.max(12, bottomY - topY);
  const pinAlpha = smoothstep(clamp((p - 0.12) / 0.35, 0, 1));

  peakPin.style.zIndex = '30';
  peakPin.style.height = `${pinHeight.toFixed(1)}px`;
  peakPin.style.transform = `translate3d(0, ${topY.toFixed(1)}px, 0)`;
  peakPin.style.opacity = pinAlpha.toFixed(3);

  peakFlag.style.zIndex = '31';
  peakFlag.style.transform = `translate3d(-50%, calc(-100% + ${(topY - 8).toFixed(1)}px), 0)`;
  peakFlag.style.opacity = smoothstep(clamp((p - 0.32) / 0.32, 0, 1)).toFixed(3);

  dzEl.textContent = `${String(Math.round(gap)).padStart(2, '0')} px`;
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
