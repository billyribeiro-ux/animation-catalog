/**
 * Neon Outline Dash Chase.
 *
 * Layered SVG text strokes simulate dual neon glass tubes (outer halo, mid glow, bright core)
 * while GSAP animates stroke-dashoffset continuously around every letter perimeter so bright
 * cyan and magenta dashes chase one another smoothly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DASH_LENGTH = 116; // length of each luminous neon dash in SVG user units
const GAP_LENGTH = 244; // unlit gap between dashes along the glyph perimeter
const CYAN_CYCLE_SEC = 2.6; // seconds for cyan dashes to advance one full dash+gap cycle
const MAGENTA_CYCLE_SEC = 3.1; // seconds for magenta dashes to advance one cycle (creates drift)
const PHASE_OFFSET = 0.5; // initial fractional separation between cyan and magenta channels
// ---------------------------------------------------------------------------------------------

const PERIOD = DASH_LENGTH + GAP_LENGTH;
const cyanNodes = [...document.querySelectorAll('[data-cyan]')];
const magentaNodes = [...document.querySelectorAll('[data-magenta]')];
const cyanDeg = document.querySelector('[data-cyan-deg]');
const magentaDeg = document.querySelector('[data-magenta-deg]');

const dashPattern = `${DASH_LENGTH} ${GAP_LENGTH}`;
for (const node of [...cyanNodes, ...magentaNodes]) {
  node.setAttribute('stroke-dasharray', dashPattern);
}

const channels = {
  cyan: 0,
  magenta: PERIOD * PHASE_OFFSET,
};

function applyOffsets() {
  const cVal = (-channels.cyan).toFixed(2);
  const mVal = (channels.magenta).toFixed(2);
  for (const node of cyanNodes) node.setAttribute('stroke-dashoffset', cVal);
  for (const node of magentaNodes) node.setAttribute('stroke-dashoffset', mVal);

  const cAngle = Math.round(((channels.cyan % PERIOD) / PERIOD) * 360);
  const mAngle = Math.round(((channels.magenta % PERIOD) / PERIOD) * 360);
  cyanDeg.textContent = `CYAN ${String(cAngle).padStart(3, '0')}°`;
  magentaDeg.textContent = `MAGENTA ${String(mAngle).padStart(3, '0')}°`;
}

document.fonts.ready.then(() => {
  applyOffsets();

  gsap.to(channels, {
    cyan: PERIOD,
    duration: CYAN_CYCLE_SEC,
    ease: 'none',
    repeat: -1,
    onUpdate: applyOffsets,
  });

  gsap.to(channels, {
    magenta: PERIOD * PHASE_OFFSET + PERIOD,
    duration: MAGENTA_CYCLE_SEC,
    ease: 'none',
    repeat: -1,
  });
});
