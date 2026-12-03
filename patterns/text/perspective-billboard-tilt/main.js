/**
 * Perspective billboard tilt: a three-line poster headline tilts smoothly in 3D perspective
 * between left and right vanishing points with layered z-depth per line.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_ROTATE_Y = 28; // degrees of horizontal perspective swing
const MAX_ROTATE_X = 6; // degrees of subtle vertical pitch
const PERIOD = 3.2; // seconds for one full left-right-left cycle
const DEPTH_STEP = 28; // px of z-axis separation between lines
// ---------------------------------------------------------------------------------------------

const billboard = document.querySelector('[data-billboard]');
const lines = [...document.querySelectorAll('[data-line]')];
const axis = document.querySelector('[data-axis]');

lines.forEach((line, i) => {
  const z = (i - 1) * DEPTH_STEP;
  gsap.set(line, { z });
});

function update(time) {
  const angle = (time / PERIOD) * Math.PI * 2;
  const ry = Math.sin(angle) * MAX_ROTATE_Y;
  const rx = Math.cos(angle * 2) * MAX_ROTATE_X;

  gsap.set(billboard, {
    rotationY: ry,
    rotationX: rx,
    transformOrigin: '50% 50%',
  });

  const sign = ry >= 0 ? '+' : '-';
  axis.textContent = `YAW ${sign}${Math.abs(ry).toFixed(1).padStart(4, '0')}°`;
}

gsap.ticker.add((time) => update(time));
update(0);
