/**
 * RGB shadow split: opposing red and cyan text-shadow channels pull diagonally away from the
 * core typography in punchy bursts and snap sharply back to optical alignment.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPLIT_X = 24; // peak horizontal channel separation in pixels
const MAX_SPLIT_Y = 7; // peak vertical channel separation in pixels
const RED_COLOR = '255, 30, 66'; // RGB values for the warm chromatic channel
const CYAN_COLOR = '0, 229, 255'; // RGB values for the cool chromatic channel
const BURST_DURATION = 2.1; // seconds of active split-and-snap impulses per cycle
const REST_DURATION = 0.55; // seconds of clean locked convergence
// ---------------------------------------------------------------------------------------------

const CYCLE = BURST_DURATION + REST_DURATION;
const title = document.querySelector('[data-split]');
const redOut = document.querySelector('[data-red]');
const cyanOut = document.querySelector('[data-cyan]');
const statusOut = document.querySelector('[data-status]');

// Multi-beat split choreography inside each burst: sharp shear out, brief hold, crisp snap back.
const IMPULSES = [
  { start: 0.0, dur: 0.62, dirX: 1, dirY: -0.55, amp: 0.92 },
  { start: 0.68, dur: 0.72, dirX: -1, dirY: 0.85, amp: 1.0 },
  { start: 1.48, dur: 0.58, dirX: 0.85, dirY: 0.45, amp: 0.72 },
];

let timeBias = 0.12;

function formatSigned(value) {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}${Math.abs(value).toFixed(1).padStart(4, '0')}`;
}

function envelope(u) {
  // Fast attack (0..0.18), energetic jittered plateau (0.18..0.68), sharp snap-back (0.68..1).
  if (u < 0.18) return Math.pow(u / 0.18, 0.55);
  if (u < 0.68) return 0.86 + 0.14 * Math.sin(u * 42);
  const back = (u - 0.68) / 0.32;
  return Math.max(0, Math.pow(1 - back, 2.8));
}

function render(seconds) {
  const phase = (seconds + timeBias) % CYCLE;
  let rx = 0;
  let ry = 0;
  let strength = 0;

  if (phase < BURST_DURATION) {
    for (const beat of IMPULSES) {
      if (phase >= beat.start && phase <= beat.start + beat.dur) {
        const u = (phase - beat.start) / beat.dur;
        strength = envelope(u) * beat.amp;
        rx = beat.dirX * MAX_SPLIT_X * strength;
        ry = beat.dirY * MAX_SPLIT_Y * strength;
        break;
      }
    }
  }

  const cx = -rx * 0.96;
  const cy = -ry * 0.96;

  if (strength > 0.02) {
    const coreA = (0.95 * Math.min(1, strength + 0.15)).toFixed(2);
    const glowA = (0.42 * strength).toFixed(2);
    title.style.textShadow = [
      `${rx.toFixed(1)}px ${ry.toFixed(1)}px 0 rgba(${RED_COLOR}, ${coreA})`,
      `${(rx * 0.55).toFixed(1)}px ${(ry * 0.55).toFixed(1)}px 16px rgba(${RED_COLOR}, ${glowA})`,
      `${cx.toFixed(1)}px ${cy.toFixed(1)}px 0 rgba(${CYAN_COLOR}, ${coreA})`,
      `${(cx * 0.55).toFixed(1)}px ${(cy * 0.55).toFixed(1)}px 16px rgba(${CYAN_COLOR}, ${glowA})`,
    ].join(', ');
    gsap.set(title, { x: rx * 0.08, skewX: rx * 0.08 });
    statusOut.textContent = strength > 0.65 ? 'PEAK SPLIT' : 'SNAPPING';
  } else {
    title.style.textShadow = 'none';
    gsap.set(title, { x: 0, skewX: 0 });
    statusOut.textContent = 'CONVERGED';
  }

  redOut.textContent = `ΔX ${formatSigned(rx)}PX · ΔY ${formatSigned(ry)}PX`;
  cyanOut.textContent = `ΔX ${formatSigned(cx)}PX · ΔY ${formatSigned(cy)}PX`;
}

title.addEventListener('click', () => {
  timeBias += 0.65;
});

render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
