/**
 * Isometric city layers: blocks are projected onto three SVG groups (ground plates,
 * mid-rise district, tower cluster). A scrubbed timeline lifts the upper plates away
 * from the ground along Z, exploding the stack so each stratum reads on its own.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the separation lags behind the scroll
const TILE_W = 60; // projected width of one grid tile, px
const TILE_H = 30; // projected height of one grid tile (TILE_W / 2 for a 2:1 iso)
const ORIGIN = [600, 475]; // screen point where grid (0, 0, 0) projects
const LIFT_SCALE = 1; // multiplier on each layer's data-lift distance
const PALETTES = {
  ground: { top: '#e2d5b4', left: '#cdbb92', right: '#b2a177' },
  mid: { top: '#e0967a', left: '#cf7f5d', right: '#b06348' },
  top: { top: '#7fb0aa', left: '#5d938f', right: '#487672' },
};
// Grid blocks: [gx, gy, width, depth, baseZ, height] per layer.
const CITY = {
  ground: {
    z: 0,
    blocks: [
      [-5, -4, 3, 3, 0, 14], [-1, -4, 4, 3, 0, 10], [3, -4, 2, 3, 0, 18],
      [-5, 0, 3, 4, 0, 12], [-1, 0, 4, 4, 0, 8], [3, 0, 2, 4, 0, 22],
      [-5, 5, 3, 2, 0, 16], [-1, 5, 4, 2, 0, 12], [3, 5, 2, 2, 0, 10],
    ],
  },
  mid: {
    z: 60,
    blocks: [
      [-3, -2, 2, 2, 0, 52], [0, -2, 2, 2, 0, 64], [2, -2, 1, 2, 0, 44],
      [-3, 1, 2, 2, 0, 40], [0, 1, 2, 2, 0, 56], [2, 1, 1, 2, 0, 36],
    ],
  },
  top: {
    z: 140,
    blocks: [
      [-2, -1, 1, 1, 0, 96], [0, -1, 1, 1, 0, 120], [2, -1, 1, 1, 0, 76],
      [-2, 1, 1, 1, 0, 104], [0, 1, 1, 1, 0, 134], [2, 1, 1, 1, 0, 86],
    ],
  },
};
const LABELS = { ground: 'Ground plane', mid: 'Mid-rise', top: 'Towers' };
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const project = (gx, gy, z) => [
  ORIGIN[0] + ((gx - gy) * TILE_W) / 2,
  ORIGIN[1] + ((gx + gy) * TILE_H) / 2 - z,
];
const polygon = (group, points, fill) => {
  const el = document.createElementNS(SVG_NS, 'polygon');
  el.setAttribute('points', points.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
  el.setAttribute('fill', fill);
  el.setAttribute('stroke', 'rgba(42, 37, 27, 0.28)');
  el.setAttribute('stroke-width', '1');
  group.appendChild(el);
};
const block = (group, [gx, gy, w, d, baseZ, h], pal) => {
  const tA = project(gx, gy, baseZ + h);
  const tB = project(gx + w, gy, baseZ + h);
  const tC = project(gx + w, gy + d, baseZ + h);
  const tD = project(gx, gy + d, baseZ + h);
  const bB = project(gx + w, gy, baseZ);
  const bC = project(gx + w, gy + d, baseZ);
  const bD = project(gx, gy + d, baseZ);
  polygon(group, [tB, tC, bC, bB], pal.right); // east face
  polygon(group, [tD, tC, bC, bD], pal.left); // south face
  polygon(group, [tA, tB, tC, tD], pal.top); // top face
};

const groups = {};
for (const name of Object.keys(CITY)) {
  const g = document.querySelector(`[data-layer="${name}"]`);
  groups[name] = g;
  const pal = PALETTES[name];
  [...CITY[name].blocks]
    .sort((a, b) => a[0] + a[1] + (a[2] + a[3]) / 2 - (b[0] + b[1] + (b[2] + b[3]) / 2))
    .forEach((spec) => block(g, spec, pal));
  const label = document.createElementNS(SVG_NS, 'text');
  const spot = name === 'ground' ? [72, 640] : name === 'mid' ? [72, 470] : [1046, 548];
  label.setAttribute('x', String(spot[0]));
  label.setAttribute('y', String(spot[1]));
  label.setAttribute('font-size', '14');
  label.setAttribute('fill', 'rgba(42, 37, 27, 0.62)');
  label.textContent = LABELS[name].toUpperCase();
  g.appendChild(label);
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

for (const name of Object.keys(groups)) {
  const lift = parseFloat(groups[name].dataset.lift) * LIFT_SCALE;
  if (lift > 0) timeline.to(groups[name], { y: -lift, ease: 'none', duration: 1 }, 0);
}

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
});
