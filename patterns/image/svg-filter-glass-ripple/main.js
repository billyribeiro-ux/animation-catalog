/**
 * Glass ripple. A duplicate of the portrait is distorted by an SVG feTurbulence +
 * feDisplacementMap filter, then shown through a narrow vertical pane that sweeps horizontally
 * across the clean print. Because the filtered layer only ever moves by transform, the filter
 * rasterises once and the sweep is pure compositing — a ripple that reads as travelling glass
 * while staying cheap enough for software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DISPLACEMENT_SCALE = 18; // feDisplacementMap strength, in pixels
const PANE_SHARE = 0.28; // pane width as a fraction of the portrait's width
const PERIOD = 8.5; // seconds for one full sweep there and back
// ---------------------------------------------------------------------------------------------

const figure = document.querySelector('[data-figure]');
const pane = document.querySelector('[data-pane]');
const displaced = document.querySelector('[data-displaced]');
const displaceNode = document.querySelector('[data-displace]');
const scaleRead = document.querySelector('[data-scale-read]');
const sweepRead = document.querySelector('[data-sweep]');

displaceNode.setAttribute('scale', DISPLACEMENT_SCALE);
scaleRead.textContent = String(DISPLACEMENT_SCALE);

let figureWidth = 0;
let figureHeight = 0;
let paneWidth = 0;

function layout() {
  figureWidth = figure.clientWidth;
  figureHeight = figure.clientHeight;
  paneWidth = Math.round(figureWidth * PANE_SHARE);
  pane.style.width = `${paneWidth}px`;
  // The filtered copy matches the portrait's box exactly, so it registers with the base print.
  displaced.style.width = `${figureWidth}px`;
  displaced.style.height = `${figureHeight}px`;
}

const observer = new ResizeObserver(layout);
observer.observe(figure);
layout();

function frame(now) {
  const phase = 0.5 - 0.5 * Math.cos((now / 1000) * Math.PI * 2 / PERIOD);
  const x = phase * (figureWidth - paneWidth);
  pane.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
  displaced.style.transform = `translate3d(${(-x).toFixed(1)}px, 0, 0)`;
  sweepRead.textContent = String(Math.round(phase * 100)).padStart(3, '0');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
