/**
 * Throw images: draggable photo prints with GSAP InertiaPlugin that glide and settle across
 * a tabletop. Hovering the table scatters the stack outward so the motion reads cleanly.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const RESISTANCE = 320; // inertia drag resistance when throwing prints
const SCATTER_DURATION = 1.4; // seconds for the hover scatter to glide and settle
const SCATTER_STAGGER = 0.08; // seconds between each print launching
const MAX_TILT = 16; // degrees of resting rotation when scattered
// ---------------------------------------------------------------------------------------------

const table = document.querySelector('[data-table]');
const prints = [...table.querySelectorAll('[data-print]')];

// Tight initial stack at center.
prints.forEach((el, i) => {
  gsap.set(el, {
    x: (i - 2.5) * 8,
    y: (i - 2.5) * 5,
    rotation: (i - 2.5) * 2.4,
    zIndex: 5 + i,
  });
});

let topZ = 20;

prints.forEach((el) => {
  Draggable.create(el, {
    bounds: table,
    inertia: true,
    throwResistance: RESISTANCE,
    edgeResistance: 0.72,
    onPress() {
      topZ += 1;
      gsap.set(el, { zIndex: topZ });
      gsap.to(el, { scale: 1.04, duration: 0.2, ease: 'power2.out' });
    },
    onRelease() {
      const vx = InertiaPlugin.getVelocity(el, 'x') || 0;
      gsap.to(el, {
        scale: 1,
        rotation: `+=${gsap.utils.clamp(-18, 18, vx * 0.012)}`,
        duration: 0.6,
        ease: 'power3.out',
      });
    },
  });
});

let scattered = false;
table.addEventListener('pointerenter', () => {
  if (scattered) return;
  scattered = true;
  const rx = Math.min(table.clientWidth * 0.34, 420);
  const ry = Math.min(table.clientHeight * 0.24, 175);
  const targets = [
    [-rx, -ry * 0.65, -MAX_TILT],
    [rx * 0.92, -ry * 0.55, MAX_TILT * 0.85],
    [-rx * 0.85, ry * 0.82, MAX_TILT * 0.6],
    [rx * 0.88, ry * 0.75, -MAX_TILT * 0.75],
    [-rx * 0.12, -ry * 0.88, -6],
    [rx * 0.14, ry * 0.68, 9],
  ];
  prints.forEach((el, i) => {
    const [tx, ty, rot] = targets[i % targets.length];
    gsap.to(el, {
      x: tx,
      y: ty,
      rotation: rot,
      duration: SCATTER_DURATION,
      delay: i * SCATTER_STAGGER,
      ease: 'power3.out',
    });
  });
});
