/**
 * Radial compass dial.
 *
 * A fixed compass in the corner whose needle rotates a full 360 degrees from the top of the
 * page to the bottom — scroll progress becomes a bearing. Ticks are generated once into the
 * SVG, the needle is turned with a rotate() transform attribute, and a caption under the dial
 * reads the live bearing in degrees and a 16-wind compass point.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 360; // degrees the needle turns from page top to bottom
const TICKS = 72; // tick marks around the dial (one every 5 degrees)
const MAJOR_EVERY = 6; // every Nth tick is longer and darker (the 30-degree marks)
// ---------------------------------------------------------------------------------------------

const ticks = document.querySelector('[data-ticks]');
const needle = document.querySelector('[data-needle]');
const bearing = document.querySelector('[data-bearing]');

const WINDS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

// Draw the tick ring once: minor ticks every 5°, majors every 30°.
const NS = 'http://www.w3.org/2000/svg';
for (let i = 0; i < TICKS; i++) {
  const deg = (i * 360) / TICKS;
  const rad = (deg * Math.PI) / 180;
  const major = i % MAJOR_EVERY === 0;
  const r1 = major ? 37 : 41;
  const r2 = 44;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', (52 + Math.sin(rad) * r1).toFixed(2));
  line.setAttribute('y1', (52 - Math.cos(rad) * r1).toFixed(2));
  line.setAttribute('x2', (52 + Math.sin(rad) * r2).toFixed(2));
  line.setAttribute('y2', (52 - Math.cos(rad) * r2).toFixed(2));
  line.setAttribute('stroke-width', major ? '1.6' : '0.8');
  line.setAttribute('opacity', major ? '0.85' : '0.35');
  ticks.appendChild(line);
}

let lastDeg = -1;
let lastCaption = '';

function frame() {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  const p = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
  const deg = Math.round(p * SWEEP);
  if (deg !== lastDeg) {
    lastDeg = deg;
    needle.setAttribute('transform', `rotate(${deg} 52 52)`);
    const caption = `${String(deg).padStart(3, '0')}° · ${WINDS[Math.round((deg % 360) / 22.5) % 16]}`;
    if (caption !== lastCaption) {
      lastCaption = caption;
      bearing.textContent = caption;
    }
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
