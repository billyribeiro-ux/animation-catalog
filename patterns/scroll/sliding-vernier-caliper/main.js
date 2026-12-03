/**
 * Sliding vernier caliper: a precision vernier carriage slides horizontally across a main
 * millimeter beam on scroll, measuring a featured machined specimen with live readouts.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the caliper carriage trails scroll
const MAX_MM = 96; // maximum millimeter span measured
const PX_PER_MM = 5; // SVG pixels per millimeter (96 * 5 = 480px)
// ---------------------------------------------------------------------------------------------

const carriage = document.querySelector('[data-carriage]');
const spanBar = document.querySelector('[data-span]');
const mainTicks = document.querySelector('[data-main-ticks]');
const vernierTicks = document.querySelector('[data-vernier-ticks]');
const mmEl = document.querySelector('[data-mm]');
const inchEl = document.querySelector('[data-inch]');
const zoneEl = document.querySelector('[data-zone]');

const SVG_NS = 'http://www.w3.org/2000/svg';

// Draw main beam millimeter graduations (0..130 mm)
for (let mm = 0; mm <= 130; mm++) {
  const x = 154 + mm * PX_PER_MM;
  if (x > 928) break;
  const isTen = mm % 10 === 0;
  const isFive = mm % 5 === 0;
  const h = isTen ? 20 : isFive ? 14 : 9;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', x);
  line.setAttribute('y1', 146 - h);
  line.setAttribute('x2', x);
  line.setAttribute('y2', 146);
  mainTicks.appendChild(line);

  if (isTen) {
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', x);
    label.setAttribute('y', 116);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('font-size', '11');
    label.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
    label.setAttribute('fill', '#1c2126');
    label.textContent = String(mm);
    mainTicks.appendChild(label);
  }
}

// Draw 10 vernier sub-scale ticks inside the carriage window
for (let i = 0; i <= 10; i++) {
  const x = 154 + i * 13.2;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', x.toFixed(1));
  line.setAttribute('y1', 122);
  line.setAttribute('x2', x.toFixed(1));
  line.setAttribute('y2', i % 5 === 0 ? 138 : 132);
  vernierTicks.appendChild(line);
}

function updateReadout(mm) {
  const px = mm * PX_PER_MM;
  gsap.set(carriage, { x: px });
  spanBar.setAttribute('width', px.toFixed(1));
  mmEl.textContent = `${mm.toFixed(2).padStart(5, '0')} mm`;
  inchEl.textContent = `${(mm / 25.4).toFixed(3)} in`;
  if (mm < 10) {
    zoneEl.textContent = 'Zero Datum';
  } else if (mm < 56) {
    zoneEl.textContent = 'Inner Flange Step';
  } else {
    zoneEl.textContent = 'Full Chassis Span';
  }
}

updateReadout(0);

const proxy = { mm: 0 };
gsap.to(proxy, {
  mm: MAX_MM,
  ease: 'none',
  onUpdate() {
    updateReadout(proxy.mm);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
