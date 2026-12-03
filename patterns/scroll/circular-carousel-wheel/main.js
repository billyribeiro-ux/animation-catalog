/**
 * Circular carousel wheel: six upright editorial cards ride a large vertical Ferris wheel
 * on scroll, rotating smoothly into the highlighted left-hand reading slot.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds wheel rotation lags behind scroll
const ACTIVE_SCALE = 1.16; // scale of the card seated in the left-hand reading slot
const IDLE_SCALE = 0.78; // scale of cards traveling around the rest of the wheel
const CARDS = [
  { num: '01', title: 'Chromatic Drift', note: 'Soft gradients across plaster ribs study dawn attenuation.', img: '/assets/abstract-01.jpg' },
  { num: '02', title: 'Orbital Arcs', note: 'Concentric brass bands trace acoustic reflections in a hall.', img: '/assets/abstract-02.jpg' },
  { num: '03', title: 'Linear Harmonics', note: 'Ruled optical striations compress into kinetic moire depth.', img: '/assets/abstract-03.jpg' },
  { num: '04', title: 'Lattice Field', note: 'Perforated grid plates balance structure with air and shadow.', img: '/assets/abstract-04.jpg' },
  { num: '05', title: 'Dune Contours', note: 'Wind-sculpted ridges cast warm terracotta bands at dusk.', img: '/assets/abstract-05.jpg' },
  { num: '06', title: 'Signal Fracture', note: 'Phase-shifted scanlines capture high-speed motion blur.', img: '/assets/abstract-06.jpg' },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const stage = document.querySelector('[data-stage]');
const wheelSvg = document.querySelector('[data-wheel-svg]');
const frameGroup = document.querySelector('[data-wheel-frame]');
const spokesGroup = document.querySelector('[data-wheel-spokes]');
const cardsLayer = document.querySelector('[data-cards]');
const dotsEl = document.querySelector('[data-dots]');
const slotIndexEl = document.querySelector('[data-slot-index]');
const slotTitleEl = document.querySelector('[data-slot-title]');
const slotCopyEl = document.querySelector('[data-slot-copy]');

const cardEls = CARDS.map((card) => {
  const el = document.createElement('article');
  el.className = 'gondola';
  el.innerHTML = `<img src="${card.img}" alt="${card.title}" /><div class="gondola-num">Plate ${card.num}</div><h2>${card.title}</h2><p>${card.note}</p>`;
  cardsLayer.appendChild(el);
  return el;
});

const dotEls = CARDS.map(() => {
  const s = document.createElement('span');
  dotsEl.appendChild(s);
  return s;
});

const spokeLines = CARDS.map(() => {
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('stroke', 'rgba(217, 164, 91, 0.24)');
  line.setAttribute('stroke-width', '1.2');
  spokesGroup.appendChild(line);
  return line;
});

const rimOuter = document.createElementNS(SVG_NS, 'circle');
const rimInner = document.createElementNS(SVG_NS, 'circle');
const hub = document.createElementNS(SVG_NS, 'circle');
const slotRing = document.createElementNS(SVG_NS, 'circle');
const slotPointer = document.createElementNS(SVG_NS, 'line');
[rimOuter, rimInner, hub, slotRing, slotPointer].forEach((n) => frameGroup.appendChild(n));

rimOuter.setAttribute('fill', 'none');
rimOuter.setAttribute('stroke', 'rgba(217, 164, 91, 0.34)');
rimOuter.setAttribute('stroke-width', '1.5');
rimInner.setAttribute('fill', 'none');
rimInner.setAttribute('stroke', 'rgba(217, 164, 91, 0.16)');
rimInner.setAttribute('stroke-dasharray', '4 8');
hub.setAttribute('fill', '#14161d');
hub.setAttribute('stroke', '#d9a45b');
hub.setAttribute('stroke-width', '2');
slotRing.setAttribute('fill', 'rgba(217, 164, 91, 0.16)');
slotRing.setAttribute('stroke', '#d9a45b');
slotRing.setAttribute('stroke-width', '2');
slotPointer.setAttribute('stroke', '#d9a45b');
slotPointer.setAttribute('stroke-width', '1.5');
slotPointer.setAttribute('stroke-dasharray', '3 4');

let cx = 820;
let cy = 360;
let radius = 260;
const state = { progress: 0 };

function measure() {
  const w = Math.max(320, stage.clientWidth);
  const h = Math.max(320, stage.clientHeight);
  wheelSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  cx = w * 0.65;
  cy = h * 0.5;
  radius = Math.min(w * 0.245, h * 0.335);

  rimOuter.setAttribute('cx', cx);
  rimOuter.setAttribute('cy', cy);
  rimOuter.setAttribute('r', radius);
  rimInner.setAttribute('cx', cx);
  rimInner.setAttribute('cy', cy);
  rimInner.setAttribute('r', radius * 0.62);
  hub.setAttribute('cx', cx);
  hub.setAttribute('cy', cy);
  hub.setAttribute('r', 16);

  const slotX = cx - radius;
  slotRing.setAttribute('cx', slotX);
  slotRing.setAttribute('cy', cy);
  slotRing.setAttribute('r', 10);
  slotPointer.setAttribute('x1', w * 0.28);
  slotPointer.setAttribute('y1', cy);
  slotPointer.setAttribute('x2', slotX - 150);
  slotPointer.setAttribute('y2', cy);
}

const stepRad = (Math.PI * 2) / CARDS.length;

function apply(p) {
  const activeFloat = p * (CARDS.length - 1);
  const activeIdx = Math.round(activeFloat);
  const wheelDeg = Math.round(activeFloat * (360 / CARDS.length));

  slotIndexEl.textContent = `PLATE ${CARDS[activeIdx].num} / 06 · ${String(wheelDeg).padStart(3, '0')}°`;
  slotTitleEl.textContent = CARDS[activeIdx].title;
  slotCopyEl.textContent = CARDS[activeIdx].note;
  dotEls.forEach((d, i) => d.classList.toggle('is-active', i === activeIdx));

  cardEls.forEach((el, i) => {
    const theta = Math.PI + (i - activeFloat) * stepRad;
    const x = cx + Math.cos(theta) * radius;
    const y = cy + Math.sin(theta) * radius;

    // Closeness to 9 o'clock (theta === PI -> cos === -1).
    const focus = Math.max(0, (-Math.cos(theta) - 0.35) / 0.65);
    const scale = IDLE_SCALE + (ACTIVE_SCALE - IDLE_SCALE) * focus;
    const opacity = 0.42 + 0.58 * focus;

    gsap.set(el, {
      x,
      y,
      xPercent: -50,
      yPercent: -50,
      scale,
      opacity,
      zIndex: Math.round(10 + focus * 20),
    });
    el.classList.toggle('is-active', i === activeIdx);

    const line = spokeLines[i];
    line.setAttribute('x1', cx.toFixed(1));
    line.setAttribute('y1', cy.toFixed(1));
    line.setAttribute('x2', x.toFixed(1));
    line.setAttribute('y2', y.toFixed(1));
  });
}

measure();
apply(0);

window.addEventListener('resize', () => {
  measure();
  apply(state.progress);
});

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});
