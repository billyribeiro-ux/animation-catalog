/**
 * Circle draw around: a hand-drawn pen loop is generated to fit the measured width and height
 * of one word, then traced on with a dash animation when the word is clicked. The loop runs a
 * little past a full turn so the tail crosses the start, the way a proofreader closes a
 * circle. Clicking again resets the dash and runs the pen once more.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 1.5; // seconds the pen takes to close the loop
const OVERLAP = 0.07; // how far past a full turn the loop continues, in turns
const WOBBLE = 0.05; // how uneven the hand-drawn radius is
const STROKE = 3; // pen stroke width, px
const TINT_OPACITY = 0.12; // faint highlight that settles inside the loop as it closes
const PAD = 10; // breathing room between the word and the ring, px
const TILT = -2; // degrees the whole ring is tilted, for a hand-held feel
const INK = '#f5c66b';
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const word = document.querySelector('[data-ring]');
const TAU = Math.PI * 2;

// A ring sampled around the word's box with a little radius noise, ending past the start.
function loopPath(width, height) {
  const cx = width / 2;
  const cy = height / 2;
  const startAngle = -Math.PI * 0.62;
  const steps = 72;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const turn = (i / steps) * TAU * (1 + OVERLAP);
    const angle = startAngle + turn;
    const noise = Math.sin(angle * 3 + 1.7) * WOBBLE + Math.sin(angle * 7) * WOBBLE * 0.5;
    const rx = (cx + PAD) * (1 + noise);
    const ry = (cy + PAD) * (1 + noise * 0.8);
    const x = cx + Math.cos(angle) * rx;
    const y = cy + Math.sin(angle) * ry;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

document.fonts.ready.then(() => {
  const box = word.getBoundingClientRect();
  const width = Math.ceil(box.width);
  const height = Math.ceil(box.height);
  const pad = PAD + STROKE * 2;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'ring-svg');
  svg.setAttribute('width', width + pad * 2);
  svg.setAttribute('height', height + pad * 2);
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`);
  svg.style.left = `${-pad}px`;
  svg.style.top = `${-pad}px`;

  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('transform', `rotate(${TILT} ${width / 2} ${height / 2})`);
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', loopPath(width, height));
  path.setAttribute('fill', INK);
  path.setAttribute('stroke', INK);
  path.setAttribute('stroke-width', STROKE);
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  path.setAttribute('pathLength', 100);
  gsap.set(path, {
    attr: { 'stroke-dasharray': 100, 'stroke-dashoffset': 100, 'fill-opacity': 0 },
  });
  group.appendChild(path);
  svg.appendChild(group);
  word.appendChild(svg);

  const draw = gsap.fromTo(
    path,
    { attr: { 'stroke-dashoffset': 100, 'fill-opacity': 0 } },
    {
      attr: { 'stroke-dashoffset': 0, 'fill-opacity': TINT_OPACITY },
      duration: DRAW_DURATION,
      ease: 'power1.inOut',
      paused: true,
    }
  );

  word.addEventListener('click', () => draw.restart(true));
});
