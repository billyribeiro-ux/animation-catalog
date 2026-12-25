import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const FLIGHT_WINDOW = 0.16;
const TRACK_VH = 450;

const TOWNS = [
  { town: 'ABERDEEN', code: 'AB10', paper: 'paper-ivory',  stamp: '#d13b26', stampTxt: '1st' },
  { town: 'BATH',     code: 'BA1',  paper: 'paper-air',    stamp: '#235089', stampTxt: 'AIR' },
  { town: 'BRISTOL',  code: 'BS1',  paper: 'paper-manila', stamp: '#2f6045', stampTxt: '2nd' },
  { town: 'CARDIFF',  code: 'CF10', paper: 'paper-ivory',  stamp: '#9f3425', stampTxt: '1st' },
  { town: 'DUNDEE',   code: 'DD1',  paper: 'paper-manila', stamp: '#8a5a1b', stampTxt: 'EXP' },
  { town: 'EXETER',   code: 'EX1',  paper: 'paper-ivory',  stamp: '#235089', stampTxt: '1st' },
  { town: 'GLASGOW',  code: 'G1',   paper: 'paper-air',    stamp: '#d13b26', stampTxt: 'AIR' },
  { town: 'LEEDS',    code: 'LS1',  paper: 'paper-ivory',  stamp: '#2f6045', stampTxt: '2nd' },
  { town: 'NORWICH',  code: 'NR1',  paper: 'paper-manila', stamp: '#d13b26', stampTxt: '1st' },
  { town: 'OXFORD',   code: 'OX1',  paper: 'paper-air',    stamp: '#235089', stampTxt: 'AIR' },
  { town: 'PERTH',    code: 'PH1',  paper: 'paper-ivory',  stamp: '#8a5a1b', stampTxt: 'EXP' },
  { town: 'YORK',     code: 'YO1',  paper: 'paper-manila', stamp: '#2f6045', stampTxt: '1st' },
];

// Dispatch sequence mixed across rows/columns so mid-sort arcs cross cleanly and look lively
const SORT_ORDER = [2, 9, 4, 7, 0, 11, 5, 1, 8, 3, 10, 6];

const trackEl = document.querySelector('.track');
if (trackEl) trackEl.style.height = `${TRACK_VH}vh`;

const stageEl = document.getElementById('stage');
const cabinetEl = document.getElementById('cabinet');
const beltFrameEl = document.getElementById('belt-frame');
const beltSlatsEl = document.getElementById('belt-slats');
const arcLayerEl = document.getElementById('arc-layer');
const mailLayerEl = document.getElementById('mail-layer');
const ticksEl = document.getElementById('ticks');

const routeEl = document.getElementById('route-val');
const beltValEl = document.getElementById('belt-val');
const sortedValEl = document.getElementById('sorted-val');
const dispatchTagEl = document.getElementById('dispatch-tag');

const SVG_NS = 'http://www.w3.org/2000/svg';

// Build 12 pigeon-hole bays, 12 envelopes, 12 trajectory SVG paths, 12 progress ticks
const bayEls = [];
const envEls = [];
const arcEls = [];
const tickEls = [];

TOWNS.forEach((item, bayIdx) => {
  // Pigeon-hole bay
  const bay = document.createElement('div');
  bay.className = 'bay';
  bay.innerHTML = `
    <div class="bay-plate">
      <div class="bay-town-wrap">
        <span class="bay-lamp"></span>
        <span class="bay-town">${item.town}</span>
      </div>
      <span class="bay-code">${item.code}</span>
    </div>
    <div class="bay-slot">
      <div class="bay-shelf"></div>
    </div>
  `;
  cabinetEl.appendChild(bay);
  bayEls.push(bay);

  // Envelope
  const env = document.createElement('div');
  env.className = `envelope ${item.paper}`;
  env.innerHTML = `
    <div class="env-postmark"></div>
    <div class="env-top">
      <span class="env-code">${item.code}</span>
      <span class="env-stamp" style="background: ${item.stamp};">${item.stampTxt}</span>
    </div>
    <div class="env-addr">
      <span class="env-town">${item.town}</span>
      <span class="env-line"></span>
    </div>
  `;
  mailLayerEl.appendChild(env);
  envEls.push(env);

  // Parabolic arc SVG path
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#d13b26');
  path.setAttribute('stroke-width', '2.2');
  path.setAttribute('stroke-dasharray', '6 6');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('opacity', '0');
  arcLayerEl.appendChild(path);
  arcEls.push(path);

  // Bottom sequence tick
  const tick = document.createElement('span');
  tick.className = 'tick';
  ticksEl.appendChild(tick);
  tickEls.push(tick);
});

// Precompute target bay centers & conveyor slot positions relative to .stage
let stageW = 1280;
let stageH = 720;
let envW = 120;
let envH = 70;
let beltSlots = [];
let bayTargets = [];

function measureLayout() {
  const sRect = stageEl.getBoundingClientRect();
  stageW = sRect.width;
  stageH = sRect.height;

  arcLayerEl.setAttribute('viewBox', `0 0 ${stageW} ${stageH}`);

  const sampleEnvRect = envEls[0].getBoundingClientRect();
  envW = sampleEnvRect.width || 120;
  envH = sampleEnvRect.height || 70;

  const bRect = beltFrameEl.getBoundingClientRect();
  const beltPad = Math.max(envW * 0.56, 20);
  const usableW = Math.max(80, bRect.width - beltPad * 2);
  const beltCenterY = bRect.top - sRect.top + bRect.height * 0.50;

  // Map each bay index to its deterministic conveyor slot order (shuffled nicely)
  beltSlots = new Array(TOWNS.length);
  // Distribute envelopes cleanly with zero overlap on desktop
  SORT_ORDER.forEach((bayIdx, orderPos) => {
    const frac = orderPos / (TOWNS.length - 1);
    // Distribute right-to-left so earliest sorted letters flick off the leading right side
    const x = bRect.left - sRect.left + beltPad + (1 - frac) * usableW;
    const tilt = Math.sin(bayIdx * 2.7) * 2.4;
    const yOff = Math.cos(bayIdx * 3.3) * (stageW < 720 ? 1.0 : 2.5);
    beltSlots[bayIdx] = { x, y: beltCenterY + yOff, rot: tilt };
  });

  bayTargets = bayEls.map((bay, bayIdx) => {
    const slot = bay.querySelector('.bay-slot').getBoundingClientRect();
    const cx = slot.left - sRect.left + slot.width * 0.5;
    const cy = slot.top - sRect.top + slot.height * 0.54;
    const rot = Math.sin(bayIdx * 4.1) * 4.2;
    return { x: cx, y: cy, rot };
  });
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function render(progress) {
  const p = clamp01(progress);

  // Drive conveyor belt slat motion continuously across scroll
  const beltShift = p * 260;
  beltSlatsEl.style.backgroundPositionX = `${beltShift.toFixed(1)}px`;

  // Timing layout:
  // 0.00 -> 0.06: Full conveyor standing loaded, all 12 bays unlit
  // 0.06 -> 0.94: Letters flick sequentially along staggered arcs (2 letters in flight around p=0.5!)
  // 0.94 -> 1.00: Conveyor empty, all 12 bays lit and sorted
  const startOffset = 0.06;
  const endLimit = 0.96 - FLIGHT_WINDOW;
  const stepGap = (endLimit - startOffset) / Math.max(1, SORT_ORDER.length - 1);

  let sortedCount = 0;
  let onBeltCount = 0;
  let activeLabels = [];

  SORT_ORDER.forEach((bayIdx, orderPos) => {
    const env = envEls[bayIdx];
    const bay = bayEls[bayIdx];
    const arc = arcEls[bayIdx];
    const tick = tickEls[orderPos];

    const tStart = startOffset + orderPos * stepGap;
    const rawFlight = (p - tStart) / FLIGHT_WINDOW;

    const from = beltSlots[bayIdx];
    const to = bayTargets[bayIdx];

    if (rawFlight <= 0) {
      // Waiting on the moving conveyor belt
      onBeltCount++;
      const creep = clamp01(p / Math.max(0.01, tStart)) * (stageW < 720 ? 4 : 12);
      const x = from.x + creep;
      const y = from.y;
      env.classList.remove('is-flying');
      env.style.zIndex = String(10 + orderPos);
      env.style.transform = `translate3d(${(x - envW / 2).toFixed(1)}px, ${(y - envH / 2).toFixed(1)}px, 0) rotate(${from.rot.toFixed(1)}deg) scale(1)`;

      bay.classList.remove('is-sorted', 'is-active');
      arc.setAttribute('opacity', '0');
      tick.classList.remove('is-active', 'is-done');
    } else if (rawFlight < 1) {
      // Mid-air flick along parabolic routing curve
      const t = easeOutCubic(rawFlight);
      const cx = (from.x + to.x) * 0.5 + (to.x > from.x ? -24 : 24);
      const cy = Math.min(from.y, to.y) - (stageW < 720 ? 22 : 52);

      const omt = 1 - t;
      const x = omt * omt * from.x + 2 * omt * t * cx + t * t * to.x;
      const y = omt * omt * from.y + 2 * omt * t * cy + t * t * to.y;

      const rot = from.rot + (to.rot - from.rot) * t + Math.sin(t * Math.PI) * (to.x >= from.x ? 14 : -14);
      const scale = 1 + Math.sin(t * Math.PI) * 0.14 - t * 0.16;

      env.classList.add('is-flying');
      env.style.zIndex = String(60 + orderPos);
      env.style.transform = `translate3d(${(x - envW / 2).toFixed(1)}px, ${(y - envH / 2).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale.toFixed(3)})`;

      bay.classList.remove('is-sorted');
      bay.classList.add('is-active');

      // Show dashed trajectory arc behind the soaring envelope
      arc.setAttribute('d', `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`);
      arc.setAttribute('opacity', (Math.sin(rawFlight * Math.PI) * 0.92).toFixed(2));
      tick.classList.add('is-active');
      tick.classList.remove('is-done');

      activeLabels.push(`${TOWNS[bayIdx].town} · ${TOWNS[bayIdx].code}`);
    } else {
      // Filed cleanly inside its destination pigeon-hole bay
      sortedCount++;
      const settledScale = stageW < 720 ? 0.85 : 1.18;
      env.classList.remove('is-flying');
      env.style.zIndex = String(20 + bayIdx);
      env.style.transform = `translate3d(${(to.x - envW / 2).toFixed(1)}px, ${(to.y - envH / 2).toFixed(1)}px, 0) rotate(${to.rot.toFixed(1)}deg) scale(${settledScale})`;

      bay.classList.add('is-sorted');
      bay.classList.remove('is-active');
      arc.setAttribute('opacity', '0');
      tick.classList.remove('is-active');
      tick.classList.add('is-done');
    }
  });

  // Update split-flap counters
  beltValEl.textContent = String(onBeltCount);
  sortedValEl.textContent = `${sortedCount} / ${TOWNS.length}`;
  dispatchTagEl.textContent = `BAY STATUS · ${String(Math.round((sortedCount / TOWNS.length) * 100)).padStart(2, '0')}%`;

  if (sortedCount === 0 && activeLabels.length === 0) {
    routeEl.textContent = 'Full Conveyor';
  } else if (activeLabels.length > 0) {
    routeEl.textContent = activeLabels[activeLabels.length - 1];
  } else if (sortedCount === TOWNS.length) {
    routeEl.textContent = 'Wall Sorted';
  } else {
    routeEl.textContent = 'Routing...';
  }
}

async function init() {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  measureLayout();

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { p: prefersReduced ? 1 : 0 };
  render(proxy.p);

  window.addEventListener('resize', () => {
    measureLayout();
    render(proxy.p);
  });

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: prefersReduced ? false : SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}

init();
