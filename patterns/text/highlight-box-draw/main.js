/**
 * Highlight box draw: key terms in an article get a rectangle traced around them by scroll.
 * Each term owns a small SVG sized to the word; the rect's stroke is a dash that runs off
 * (dashoffset 100) and draws on as the scrubbed timeline advances, then a faint fill fades in
 * behind the term. Geometry is measured after the fonts are ready and re-measured on resize.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STROKE = 2; // stroke width of the drawn box, px
const PAD_X = 9; // extra box padding left and right of the term, px
const PAD_Y = 7; // extra box padding above and below the term, px
const RADIUS = 7; // corner radius of the box, px
const COLOR = '#0e6f5c'; // box ink; the highlight fill uses the same color faintly
const FILL_OPACITY = 0.12; // highlight that remains behind the term once drawn
const STARTS = [0.02, 0.36, 0.66]; // timeline moment each annotation begins to draw
const DRAW = 0.16; // timeline span one box takes to trace
const SCRUB = 0.6; // seconds the drawing lags the scroll
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const marks = gsap.utils.toArray('[data-box]');
const boxes = [];

function sizeBox(box) {
  const boxRect = box.mark.getBoundingClientRect();
  const width = Math.ceil(boxRect.width) + PAD_X * 2 + STROKE;
  const height = Math.ceil(boxRect.height) + PAD_Y * 2 + STROKE;
  box.svg.setAttribute('width', width);
  box.svg.setAttribute('height', height);
  box.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  box.svg.style.width = `${width}px`;
  box.svg.style.height = `${height}px`;
  box.rect.setAttribute('x', STROKE / 2);
  box.rect.setAttribute('y', STROKE / 2);
  box.rect.setAttribute('width', width - STROKE);
  box.rect.setAttribute('height', height - STROKE);
}

document.fonts.ready.then(() => {
  for (const mark of marks) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'mark-svg');
    svg.style.left = `${-(PAD_X + STROKE / 2)}px`;
    svg.style.top = `${-(PAD_Y + STROKE / 2)}px`;
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('rx', RADIUS);
    rect.setAttribute('pathLength', 100);
    svg.appendChild(rect);
    mark.appendChild(svg);
    const box = { mark, svg, rect };
    boxes.push(box);
    sizeBox(box);
    // Starting state lives outside the scrubbed timeline so the first frame can't flash it.
    gsap.set(rect, {
      attr: {
        fill: COLOR,
        'fill-opacity': 0,
        stroke: COLOR,
        'stroke-width': STROKE,
        'stroke-dasharray': 100,
        'stroke-dashoffset': 100,
      },
    });
  }

  // One timeline spans the whole article, so every box draws against the same progress.
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.article',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });

  boxes.forEach((box, index) => {
    const at = STARTS[index % STARTS.length];
    timeline.to(box.rect, { attr: { 'stroke-dashoffset': 0 }, duration: DRAW }, at);
    timeline.to(
      box.rect,
      { attr: { 'fill-opacity': FILL_OPACITY }, duration: DRAW * 0.4 },
      at + DRAW * 0.8
    );
  });

  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      boxes.forEach(sizeBox);
    });
  });
});
