/**
 * Radial dial slider.
 *
 * A 270-degree SVG arc carries a glowing gradient stroke whose dash reveal is the value; the
 * numeric readout in the core tweens along. Dragging vertically anywhere inside the dial turns
 * the knob (the gesture the pointer uses at its centre), while grabbing near the ring follows
 * the pointer's angle instead — both write the same state, so scenes and drags stay in sync.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 270; // degrees the arc covers
const START_ANGLE = 135; // degrees; the arc starts bottom-left and runs clockwise
const START_PCT = 28; // brightness when the page opens
const RADIUS = 106;
const CENTER = 140;
const DRAG_RANGE_PX = 240; // vertical pixels for a full 0–100 sweep
const VALUE_DURATION = 0.5; // seconds the readout takes to glide to a new value
// ---------------------------------------------------------------------------------------------

const dial = document.querySelector('[data-dial]');
const fillArc = document.querySelector('.arc-fill');
const trackArc = document.querySelector('.arc-track');
const valueEl = document.querySelector('[data-value]');
const subEl = document.querySelector('[data-sub]');
const chips = [...document.querySelectorAll('.scene-chip')];

const polar = (deg) => {
  const a = (deg * Math.PI) / 180;
  return [CENTER + RADIUS * Math.cos(a), CENTER + RADIUS * Math.sin(a)];
};
const arcPath = (start, end) => {
  const [x1, y1] = polar(start);
  const [x2, y2] = polar(end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};
const trackD = arcPath(START_ANGLE, START_ANGLE + SWEEP);
trackArc.setAttribute('d', trackD);
fillArc.setAttribute('d', trackD);

const state = { pct: START_PCT };

function render() {
  const p = state.pct / 100;
  fillArc.setAttribute('stroke-dasharray', `${(p * 100).toFixed(2)} 100`);
  fillArc.style.opacity = p <= 0.004 ? '0' : '1';
  valueEl.textContent = String(Math.round(state.pct));
  subEl.textContent = `Warm white · ${Math.round(2200 + state.pct * 12)} K`;
}

function setPct(next, animate) {
  next = gsap.utils.clamp(0, 100, next);
  chips.forEach((chip) => chip.classList.toggle('on', Number(chip.dataset.level) === Math.round(next)));
  if (animate) {
    gsap.to(state, { pct: next, duration: VALUE_DURATION, ease: 'power3.out', overwrite: true, onUpdate: render });
  } else {
    state.pct = next;
    render();
  }
}

let mode = null;
let lastY = 0;

dial.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  const rect = dial.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  mode = Math.hypot(dx, dy) > RADIUS * 0.62 ? 'angle' : 'drag';
  lastY = event.clientY;
  const move = (ev) => {
    if (mode === 'drag') {
      setPct(state.pct + ((lastY - ev.clientY) * 100) / DRAG_RANGE_PX, false);
      lastY = ev.clientY;
    } else {
      const r = dial.getBoundingClientRect();
      const ang = (Math.atan2(ev.clientY - (r.top + r.height / 2), ev.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
      let prog = (ang - START_ANGLE + 360) % 360;
      if (prog > SWEEP) prog = prog - SWEEP < SWEEP / 2 ? SWEEP : 0;
      setPct((prog * 100) / SWEEP, false);
    }
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    mode = null;
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
});

chips.forEach((chip) => {
  chip.addEventListener('click', () => setPct(Number(chip.dataset.level), true));
});

setPct(START_PCT, false);
