/**
 * Sectional garage door rise. A console click starts the cycle: the motor lamp warms and a
 * chain of five ribbed panels is laid along a parametric track — up the doorway, folding
 * around the curve, then flat under the ceiling — while daylight, a light beam and a floor
 * pool grow with the opening. Every panel position is a pure function of the feed length,
 * so the drawing and the light always agree.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL = 529; // px of feed the panel chain runs along the track
const RISE = 2.05; // seconds the full open cycle takes
const PANEL_LEN = 98; // px of one panel along the run
const BLEND_AT = 441; // arclength where panels start folding onto the ceiling run
const BLEND_LEN = 88; // arclength the fold takes
const STACK_X = 280; // x of the doorway run
const BASE_Y = 640; // y of the doorway foot
const CEIL_X = 500; // x where the ceiling run starts
const CEIL_Y = 128; // y of the ceiling run
const LAMP_OFF_AT = 2.6; // seconds after the click that the motor lamp cools
// ---------------------------------------------------------------------------------------------

const state = { f: 0 };
const scaler = document.querySelector('.scaler');
const panels = [...document.querySelectorAll('.panel')];
const beam = document.querySelector('[data-beam]');
const pool = document.querySelector('[data-pool]');
const wash = document.querySelector('[data-wash]');
const spring = document.querySelector('[data-spring]');
const lampGlow = document.querySelector('[data-lampglow]');
const lampDot = document.querySelector('[data-lampdot]');
const led = document.querySelector('[data-led]');
const btn = document.querySelector('[data-open]');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);

function render() {
  const f = state.f;
  panels.forEach((p, i) => {
    const s = f + (i + 0.5) * PANEL_LEN;
    const q = smooth(clamp01((s - BLEND_AT) / BLEND_LEN));
    let x;
    let y;
    if (s <= BLEND_AT) {
      x = STACK_X;
      y = BASE_Y - s;
    } else if (s >= BLEND_AT + BLEND_LEN) {
      x = CEIL_X + (s - BLEND_AT - BLEND_LEN);
      y = CEIL_Y;
    } else {
      const wallY = BASE_Y - BLEND_AT;
      x = STACK_X + (CEIL_X - STACK_X) * q;
      y = wallY + (CEIL_Y - wallY) * q;
    }
    p.style.transform =
      'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)' +
      ' skewY(' + -8 * (1 - q) + 'deg) skewX(' + -26 * q + 'deg)' +
      ' rotate(' + -5 * q + 'deg) scale(' + (1 - 0.45 * q) + ',' + (1 - 0.58 * q) + ')';
  });
  const op = clamp01(f / TRAVEL);
  beam.style.opacity = (op * 0.9).toFixed(3);
  pool.style.opacity = op.toFixed(3);
  wash.style.opacity = op.toFixed(3);
  spring.style.transform = 'rotate(' + f * 0.85 + 'deg)';
}

let moving = false;
let lampTimer = null;

btn.addEventListener('click', () => {
  if (moving || state.f >= TRAVEL) return;
  moving = true;
  led.classList.add('open');
  lampGlow.classList.add('on');
  lampDot.classList.add('on');
  gsap.to(state, {
    f: TRAVEL,
    duration: RISE,
    ease: 'power2.inOut',
    onUpdate: render,
    onComplete() {
      moving = false;
    },
  });
  if (lampTimer) clearTimeout(lampTimer);
  lampTimer = setTimeout(() => {
    lampGlow.classList.remove('on');
    lampDot.classList.remove('on');
  }, LAMP_OFF_AT * 1000);
});

function fit() {
  const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  scaler.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
}
window.addEventListener('resize', fit);
fit();
render();
