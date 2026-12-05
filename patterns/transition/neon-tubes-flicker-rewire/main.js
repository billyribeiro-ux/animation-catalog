/**
 * Neon tubes flicker rewire. Nine glowing tubes frame the venue sign; flipping the master
 * switch kills the power for a strobing flicker, then every tube rewires itself across the
 * wall - travelling, rotating and resizing - trailing sparks, and settles into the next
 * view's sign with one last startup flicker. Geometry is computed from the sign box, so
 * resize keeps the sign framed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLICKER_AT = 0.08; // timeline second the tubes start strobing
const TRAVEL_AT = 0.5; // second the first tube leaves its terminal
const TRAVEL_STAGGER = 0.06; // seconds between tubes leaving
const TRAVEL_TIME = 0.95; // seconds each tube spends in the wall
const TEXT_OUT_AT = 0.15; // second the old sign's words flicker out
const TEXT_IN_AT = 1.35; // second the new words start their startup flicker
const BOOST_AT = 2.0; // second every tube settles to a steady bright glow
const TUBE_GEO = [
  // geometry A: a closed frame with an underline and four accent diagonals
  { a: { xf: 0.5, yf: 0.06, lf: 0.9, rot: 0 }, b: { xf: 0.5, yf: 0.1, lf: 0.66, rot: 0 } },
  { a: { xf: 0.5, yf: 0.94, lf: 0.9, rot: 0 }, b: { xf: 0.62, yf: 0.94, lf: 0.76, rot: 0 } },
  { a: { xf: 0.06, yf: 0.5, lf: 0.88, rot: 90, vertical: true }, b: { xf: 0.1, yf: 0.56, lf: 0.78, rot: 90, vertical: true } },
  { a: { xf: 0.94, yf: 0.5, lf: 0.88, rot: 90, vertical: true }, b: { xf: 0.97, yf: 0.44, lf: 0.66, rot: 90, vertical: true } },
  { a: { xf: 0.5, yf: 0.78, lf: 0.62, rot: 0 }, b: { xf: 0.32, yf: 0.16, lf: 0.4, rot: 0 } },
  { a: { xf: 0.14, yf: 0.22, lf: 0.24, rot: 32 }, b: { xf: 0.2, yf: 0.74, lf: 0.5, rot: -24 } },
  { a: { xf: 0.86, yf: 0.78, lf: 0.24, rot: 32 }, b: { xf: 0.78, yf: 0.3, lf: 0.5, rot: 24 } },
  { a: { xf: 0.86, yf: 0.22, lf: 0.24, rot: -32 }, b: { xf: 0.72, yf: 0.66, lf: 0.34, rot: -40 } },
  { a: { xf: 0.14, yf: 0.78, lf: 0.24, rot: -32 }, b: { xf: 0.28, yf: 0.3, lf: 0.3, rot: 40 } },
];
// ---------------------------------------------------------------------------------------------

const sign = document.querySelector('[data-sign]');
const tubes = [...document.querySelectorAll('[data-tube]')];
const textA = document.querySelector('[data-text="a"]');
const textB = document.querySelector('[data-text="b"]');
const sparkLayer = document.querySelector('[data-sparks]');
const switchBtn = document.querySelector('[data-switch]');
const lever = document.querySelector('[data-lever]');
const led = document.querySelector('[data-led]');
const replayBtn = document.querySelector('[data-replay]');

let signRect = null;
let playing = false;

function geoPx(g) {
  const base = g.vertical ? signRect.height : signRect.width;
  return { x: g.xf * signRect.width, y: g.yf * signRect.height, len: g.lf * base, rot: g.rot };
}

function applyGeo(which, instant) {
  tubes.forEach((tube, i) => {
    const p = geoPx(TUBE_GEO[i][which]);
    const vars = { x: p.x, y: p.y, width: p.len, rotation: p.rot, xPercent: -50, yPercent: -50 };
    if (instant) gsap.set(tube, vars);
    else gsap.to(tube, { ...vars, duration: TRAVEL_TIME, ease: 'power2.inOut' });
  });
}

function layout() {
  signRect = sign.getBoundingClientRect();
  if (!playing) applyGeo('a', true);
}

function sparksFor(tube, color) {
  const x = signRect.left + parseFloat(gsap.getProperty(tube, 'x'));
  const y = signRect.top + parseFloat(gsap.getProperty(tube, 'y'));
  for (let i = 0; i < 2; i++) {
    const dot = document.createElement('span');
    dot.className = `spark ${color}`;
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    sparkLayer.appendChild(dot);
    gsap.fromTo(
      dot,
      { x: 0, y: 0, opacity: 1, scale: 1 },
      {
        x: (Math.random() - 0.5) * 46,
        y: -14 - Math.random() * 28,
        opacity: 0,
        scale: 0.4,
        duration: 0.45 + Math.random() * 0.25,
        ease: 'power2.out',
        onComplete: () => dot.remove(),
      }
    );
  }
}

function reset() {
  playing = false;
  tl.pause(0);
  gsap.set(lever, { y: 0 });
  led.classList.add('live');
  textA.style.visibility = 'visible';
  textB.style.visibility = 'hidden';
  gsap.set(textA, { opacity: 1 });
  gsap.set(textB, { opacity: 0 });
  gsap.set(tubes, { opacity: 1 });
  tubes.forEach((t) => t.classList.remove('boost'));
  applyGeo('a', true);
}

layout();

function flicker(target, position) {
  tl.to(
    target,
    {
      keyframes: [
        { opacity: 0.15, duration: 0.07 },
        { opacity: 1, duration: 0.05 },
        { opacity: 0.3, duration: 0.06 },
        { opacity: 1, duration: 0.05 },
      ],
    },
    position
  );
}

const tl = gsap.timeline({
  paused: true,
  onComplete: () => {
    playing = false;
  },
});
tl.to(lever, { y: 22, duration: 0.16, ease: 'power2.in' }, 0)
  .call(() => led.classList.remove('live'), null, 0)
  .to(
    textA,
    {
      keyframes: [
        { opacity: 0.25, duration: 0.08 },
        { opacity: 0.75, duration: 0.08 },
        { opacity: 0, duration: 0.1 },
      ],
    },
    TEXT_OUT_AT
  );
tubes.forEach((tube, i) => {
  flicker(tube, FLICKER_AT + i * 0.04);
  tl.call(() => sparksFor(tube, tube.classList.contains('cyan') ? 'cyan' : tube.classList.contains('magenta') ? 'magenta' : 'amber'), null, TRAVEL_AT + i * TRAVEL_STAGGER);
  tl.to(
    tube,
    {
      x: geoPx(TUBE_GEO[i].b).x,
      y: geoPx(TUBE_GEO[i].b).y,
      width: geoPx(TUBE_GEO[i].b).len,
      rotation: TUBE_GEO[i].b.rot,
      duration: TRAVEL_TIME,
      ease: 'power2.inOut',
    },
    TRAVEL_AT + i * TRAVEL_STAGGER
  );
  flicker(tube, TRAVEL_AT + i * TRAVEL_STAGGER + TRAVEL_TIME * 0.8);
});
tl.set(textB, { visibility: 'visible' }, TEXT_IN_AT)
  .to(
    textB,
    {
      keyframes: [
        { opacity: 1, duration: 0.09 },
        { opacity: 0.12, duration: 0.07 },
        { opacity: 1, duration: 0.09 },
        { opacity: 0.35, duration: 0.07 },
        { opacity: 1, duration: 0.12 },
      ],
    },
    TEXT_IN_AT + 0.02
  )
  .call(() => {
    tubes.forEach((t) => t.classList.add('boost'));
    led.classList.add('live');
  }, null, BOOST_AT)
  .to(lever, { y: 0, duration: 0.2, ease: 'power2.out' }, BOOST_AT);

switchBtn.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  tl.restart();
});
replayBtn.addEventListener('click', reset);

window.addEventListener('resize', layout);
