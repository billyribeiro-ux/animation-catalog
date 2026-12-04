/**
 * Wire-hung sway. Each print is a damped pendulum hanging from a nail on a sagging wire.
 * Scroll velocity kicks angular velocity into every frame; stiffness and damping bring the
 * wall back to plumb, so fast scrolls leave it swinging and a rest lets it settle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const KICK = 0.00034;  // angular velocity (rad/s) added per px/s of scroll velocity
const MAX_KICK = 0.55; // largest single kick
const MAX_SWING = 0.9; // hard clamp on angular velocity, rad/s
const TENSION = 3.1;   // pendulum stiffness, rad/s
const DAMP = 0.2;      // damping ratio; lower swings longer
const SAG = [24, 270, 24]; // quadratic bezier of the wire, in a 1000 x 170 viewbox
// ---------------------------------------------------------------------------------------------

const clamp = gsap.utils.clamp;
const nailY = (t) => (1 - t) * (1 - t) * SAG[0] + 2 * (1 - t) * t * SAG[1] + t * t * SAG[2];

const hangs = [];

document.querySelectorAll('.wall').forEach((wall, wallIndex) => {
  const strip = wall.querySelector('.wire-strip');
  strip.querySelector('path').setAttribute('d', `M 0 ${SAG[0]} Q 500 ${SAG[1]} 1000 ${SAG[2]}`);
  wall.querySelectorAll('.hang').forEach((el, i) => {
    const t = parseFloat(el.dataset.t);
    const nail = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    nail.setAttribute('cx', String(t * 1000));
    nail.setAttribute('cy', String(nailY(t)));
    nail.setAttribute('r', '4.5');
    nail.setAttribute('fill', '#2c261c');
    strip.querySelector('svg').appendChild(nail);
    const jitter = ((wallIndex * 7 + i * 13) % 10) / 10;
    hangs.push({
      el,
      strip,
      t,
      a: 0,
      av: 0,
      written: 1,
      w: TENSION * (0.9 + 0.25 * jitter),
      z: DAMP * (0.85 + 0.4 * jitter),
    });
  });
});

function seat() {
  hangs.forEach((hang) => {
    const stripBox = hang.strip.getBoundingClientRect();
    const wallBox = hang.el.parentElement.getBoundingClientRect();
    hang.el.style.left = `${stripBox.left - wallBox.left + hang.t * stripBox.width - hang.el.offsetWidth / 2}px`;
    hang.el.style.top = `${nailY(hang.t) + stripBox.top - wallBox.top - 3}px`;
  });
}
seat();
window.addEventListener('resize', seat);

ScrollTrigger.create({
  trigger: '.page',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const velocity = self.getVelocity();
    if (!velocity) return;
    const kick = clamp(-MAX_KICK, MAX_KICK, velocity * KICK);
    hangs.forEach((hang) => {
      hang.av = clamp(-MAX_SWING, MAX_SWING, hang.av - kick * (0.7 + hang.t * 0.6));
    });
  },
});

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(deltaMS, 50) / 1000;
  hangs.forEach((hang) => {
    hang.av += (-(hang.w * hang.w) * hang.a - 2 * hang.z * hang.w * hang.av) * dt;
    hang.a += hang.av * dt;
    if (Math.abs(hang.a - hang.written) > 0.0006) {
      hang.written = hang.a;
      hang.el.style.transform = `rotate(${((hang.a * 180) / Math.PI).toFixed(3)}deg)`;
    }
  });
});
