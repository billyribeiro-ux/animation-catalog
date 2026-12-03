/**
 * Kinetic Pendulum Chars.
 * Characters split via SplitText hang from an invisible top hinge above each crown and swing
 * smoothly in a staggered phase-shifted harmonic wave, accompanied by quiet per-glyph deflection
 * meters below.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 2.8; // seconds for one full harmonic pendulum oscillation
const MAX_ANGLE = 21; // peak swing deflection in degrees from vertical
const PHASE_STEP = 0.64; // phase lag in radians between consecutive characters
const ARC_DRIFT = 6; // subtle horizontal pixel shift accentuating the top hinge pivot
const WARMUP = 0.18; // seconds offset on load
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const metersWrap = document.querySelector('[data-meters]');

let items = [];

function render(now) {
  const omega = (Math.PI * 2) / PERIOD;
  const t = now + WARMUP;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const phase = omega * t - i * PHASE_STEP;
    const swing = Math.sin(phase);
    const angle = MAX_ANGLE * swing;
    const rad = (angle * Math.PI) / 180;
    const driftX = -Math.sin(rad) * ARC_DRIFT;
    const liftY = (1 - Math.cos(rad)) * 6;
    const shade = 0.78 + 0.22 * Math.cos(rad);

    item.setRotate(angle);
    item.setX(driftX);
    item.setY(-liftY);
    item.setOpacity(shade);

    const offsetPct = 50 + swing * 44;
    item.dot.style.left = `${offsetPct.toFixed(1)}%`;
    item.val.textContent = `${angle >= 0 ? '+' : ''}${Math.round(angle)}°`;
  }
}

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, { type: 'chars', charsClass: 'pendulum-char' });
  metersWrap.textContent = '';

  items = split.chars.map((ch) => {
    const meter = document.createElement('div');
    meter.className = 'arc-meter';
    meter.innerHTML = '<div class="arc-track"><div class="arc-dot"></div></div><span class="arc-val">0°</span>';
    metersWrap.appendChild(meter);
    return {
      el: ch,
      setRotate: gsap.quickSetter(ch, 'rotation', 'deg'),
      setX: gsap.quickSetter(ch, 'x', 'px'),
      setY: gsap.quickSetter(ch, 'y', 'px'),
      setOpacity: gsap.quickSetter(ch, 'opacity'),
      dot: meter.querySelector('.arc-dot'),
      val: meter.querySelector('.arc-val'),
    };
  });

  render(0);
  gsap.ticker.add((time) => render(time));
});
