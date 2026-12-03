/**
 * Echo Stack Vertical Fan.
 * Five translucent copies of a bold display word fan symmetrically upward and downward from
 * the center axis like an optical echo, with subtle layer phase lag, scale falloff, and
 * opacity modulation driven continuously by a wall clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 3.8; // seconds per complete collapse -> vertical fan -> collapse loop
const STEP_Y = 82; // max vertical offset in pixels between adjacent echo layers
const PHASE_LAG = 0.08; // normalized lag per outer ring for a trailing optical feel
const SCALE_DECAY = 0.045; // slight scale reduction per step from center
const WARMUP = 0.15; // seconds offset at load
// ---------------------------------------------------------------------------------------------

const echoes = [...document.querySelectorAll('.echo')].map((el) => ({
  el,
  slot: Number(el.dataset.slot),
  dist: Math.abs(Number(el.dataset.slot)),
  setY: gsap.quickSetter(el, 'y', 'px'),
  setScale: gsap.quickSetter(el, 'scale'),
  setOpacity: gsap.quickSetter(el, 'opacity'),
}));
const spreadEl = document.querySelector('[data-spread]');

function fanCurve(phase) {
  const wrapped = ((phase % 1) + 1) % 1;
  const wave = 0.5 - 0.5 * Math.cos(wrapped * Math.PI * 2);
  // Slight S-curve emphasis so both tight center and wide optical fan linger cleanly.
  return wave * wave * (3 - 2 * wave);
}

function render(now) {
  const basePhase = (now + WARMUP) / CYCLE;
  let outerSpread = 0;

  for (let i = 0; i < echoes.length; i++) {
    const layer = echoes[i];
    const open = fanCurve(basePhase - layer.dist * PHASE_LAG);
    const y = layer.slot * STEP_Y * open;
    const scale = 1 - layer.dist * SCALE_DECAY * open;
    const baseOpacity = layer.dist === 0 ? 0.96 : layer.dist === 1 ? 0.62 : 0.36;
    const opacity = layer.dist === 0 ? baseOpacity : baseOpacity * (0.28 + 0.72 * open);

    layer.setY(y);
    layer.setScale(scale);
    layer.setOpacity(opacity);

    if (layer.slot === 2) outerSpread = Math.abs(y);
  }

  spreadEl.textContent = `±${String(Math.round(outerSpread)).padStart(3, '0')} px`;
}

render(0);
gsap.ticker.add((time) => render(time));
