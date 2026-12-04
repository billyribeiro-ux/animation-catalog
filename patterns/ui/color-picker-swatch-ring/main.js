/**
 * Swatch row with an outer selection ring. The ring glides to the tapped swatch and pops
 * over it, the large preview chip slowly repaints to the new hue while a sheen sweeps
 * across it, and the chip label and hex roll to the new values. Clicks that land between
 * swatches resolve to the nearest one, and a slow rotating aura plus a gentle ring breath
 * keep the panel alive between picks.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RING_SIZE = 68; // px, diameter of the outer selection ring
const TRAVEL = 0.7; // seconds the ring takes to glide to the tapped swatch
const CHIP_FADE = 1.9; // seconds the preview chip takes to repaint
const BREATHE = 1.5; // seconds of one ring breath while idle
const SWATCHES = [
  { name: 'Clay', hex: '#D96C4F' },
  { name: 'Ochre', hex: '#DFA640' },
  { name: 'Moss', hex: '#8FAE6A' },
  { name: 'Tide', hex: '#5D93A8' },
  { name: 'Iris', hex: '#7A6FD1' },
  { name: 'Orchid', hex: '#C4649B' },
];
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-swatches]');
const ring = document.querySelector('[data-ring]');
const chip = document.querySelector('[data-chip]');
const sheen = document.querySelector('[data-sheen]');
const nameEl = document.querySelector('[data-chip-name]');
const hexEl = document.querySelector('[data-chip-hex]');

const buttons = SWATCHES.map((swatch) => {
  const button = document.createElement('button');
  button.className = 'swatch';
  button.type = 'button';
  button.style.background = swatch.hex;
  button.setAttribute('aria-label', swatch.name);
  row.insertBefore(button, ring);
  return button;
});

let current = 0;
let breathe = null;

function centerOf(button) {
  return button.offsetLeft + button.offsetWidth / 2 - RING_SIZE / 2;
}

function startBreathe() {
  breathe = gsap.to(ring, { scale: 1.04, duration: BREATHE, yoyo: true, repeat: -1, ease: 'sine.inOut' });
}

function flip(el, text) {
  el.textContent = text;
  gsap.fromTo(el, { yPercent: 110 }, { yPercent: 0, duration: 0.55, ease: 'power3.out' });
}

function select(index) {
  if (index === current) return;
  current = index;
  const swatch = SWATCHES[index];

  if (breathe) breathe.kill();

  gsap
    .timeline()
    .to(ring, { x: centerOf(buttons[index]), duration: TRAVEL, ease: 'power3.inOut' }, 0)
    .to(ring, { scale: 1.2, duration: 0.3, ease: 'power2.out' }, TRAVEL * 0.45)
    .to(ring, { scale: 1, duration: 0.45, ease: 'back.out(2.6)' }, TRAVEL * 0.45 + 0.3)
    .add(startBreathe, TRAVEL * 0.45 + 0.78)
    .to(chip, { backgroundColor: swatch.hex, duration: CHIP_FADE, ease: 'power2.inOut' }, 0.05)
    .fromTo(sheen, { xPercent: -10 }, { xPercent: 420, duration: 1.05, ease: 'power2.inOut' }, 0.25);

  buttons.forEach((button, j) => {
    gsap.to(button, { scale: j === index ? 1.14 : 1, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
  });

  flip(nameEl, swatch.name);
  flip(hexEl, swatch.hex.toUpperCase());
}

row.addEventListener('click', (event) => {
  const button = event.target.closest('.swatch');
  if (button) {
    select(buttons.indexOf(button));
    return;
  }
  const rect = row.getBoundingClientRect();
  const x = event.clientX - rect.left;
  let best = 0;
  let bestDist = Infinity;
  buttons.forEach((button, i) => {
    const dist = Math.abs(button.offsetLeft + button.offsetWidth / 2 - x);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  select(best);
});

gsap.set(ring, { x: centerOf(buttons[0]) });
gsap.set(buttons[0], { scale: 1.14 });
startBreathe();
