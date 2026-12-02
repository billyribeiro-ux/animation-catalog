/**
 * Text wrapped around a helix. Every glyph is pinned to a cylinder with rotateY and
 * translateZ and lifted by its index, so the string spirals upward; scrolling spins the
 * whole cylinder around its axis. Back-facing glyphs are hidden and near-side glyphs fade
 * toward the silhouette, which keeps the coil readable.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TEXT = 'ORBITAL · EVERY VOICE IN REVOLUTION · ';
const TURNS = 1.8; // full revolutions across the whole scroll range
const TWIST = 12; // degrees between neighbouring glyphs along the coil
const PITCH = 16; // vertical rise per glyph, px (gentle screw-thread spiral)
const RADIUS = 380; // cylinder radius, px
const TILT = -10; // fixed viewing tilt of the whole helix, degrees
// ---------------------------------------------------------------------------------------------

const helix = document.querySelector('[data-helix]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const glyphs = [];

[...TEXT].forEach((letter, index) => {
  const span = document.createElement('span');
  span.className = 'char' + (letter === '·' ? ' dot' : '');
  span.textContent = letter;
  const angle = index * TWIST;
  const lift = (index - (TEXT.length - 1) / 2) * PITCH;
  span.style.transform = `translate(-50%, -50%) translateY(${lift}px) rotateY(${angle}deg) translateZ(${RADIUS}px)`;
  helix.appendChild(span);
  glyphs.push({ span, angle });
});

const spin = { value: 0 };

function render() {
  const degrees = spin.value * 360 * TURNS;
  helix.style.transform = `rotateY(${degrees}deg)`;
  for (const glyph of glyphs) {
    const facing = Math.cos(((glyph.angle + degrees) * Math.PI) / 180);
    glyph.span.style.opacity = (0.2 + 0.8 * ((facing + 1) / 2)).toFixed(3);
  }
  readout.textContent = `${String(Math.round(degrees)).padStart(3, '0')}°`;
  gsap.set(fill, { scaleX: spin.value });
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    spin.value = self.progress;
    render();
  },
});

render();
