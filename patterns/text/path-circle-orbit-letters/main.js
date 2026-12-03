/**
 * Circle orbit letters: individual characters orbit continuously around a circular path at
 * mathematically uniform angular intervals (2*PI / N), rotating tangent to the perimeter while
 * a radial index needle tracks glyph 0 past the fixed degree bezel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_TEXT = '◆ SOLSTICE EDITION ◆ MERIDIAN ';
const ANGULAR_SPEED = 0.72; // radians per second clockwise
const RADIUS_RATIO = 0.378; // orbit radius as a fraction of the dial box size
const ZENITH_LIFT = 7; // subtle outward radial lift in px when a letter crosses 000 deg
const WARMUP = 0.4; // seconds pre-elapsed on open
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CHARS = [...RING_TEXT];
const COUNT = CHARS.length;
const STEP_RAD = (Math.PI * 2) / COUNT;

const dialEl = document.querySelector('[data-dial]');
const lettersEl = document.querySelector('[data-letters]');
const ticksGroup = document.querySelector('[data-ticks]');
const needleEl = document.querySelector('[data-needle]');
const degEl = document.querySelector('[data-deg]');
const zenithGlyphEl = document.querySelector('[data-zenith-glyph]');
const stepEl = document.querySelector('[data-step]');
const velEl = document.querySelector('[data-vel]');
const totalEl = document.querySelector('[data-total]');

stepEl.textContent = `${(360 / COUNT).toFixed(1)}°`;
velEl.textContent = `${Math.round((ANGULAR_SPEED * 180) / Math.PI)}° / S`;
totalEl.textContent = `${COUNT} SLOTS`;

// Draw static degree tick marks around the compass bezel matching exact angular slots.
for (let i = 0; i < COUNT; i++) {
  const angle = -Math.PI / 2 + i * STEP_RAD;
  const isMajor = i % 5 === 0;
  const r0 = isMajor ? 242 : 248;
  const r1 = 256;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('class', isMajor ? 'tick-line major' : 'tick-line');
  line.setAttribute('x1', (Math.cos(angle) * r0).toFixed(1));
  line.setAttribute('y1', (Math.sin(angle) * r0).toFixed(1));
  line.setAttribute('x2', (Math.cos(angle) * r1).toFixed(1));
  line.setAttribute('y2', (Math.sin(angle) * r1).toFixed(1));
  ticksGroup.appendChild(line);
}

// Create one positioned span per character.
const nodes = CHARS.map((char) => {
  const el = document.createElement('span');
  el.className = char === '◆' ? 'orbit-char is-sep' : 'orbit-char';
  el.textContent = char;
  lettersEl.appendChild(el);
  return { el, char };
});

let radius = 210;
function measure() {
  const box = dialEl.getBoundingClientRect();
  radius = Math.max(80, Math.min(box.width, box.height) * RADIUS_RATIO);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startMs = performance.now();

function render(elapsed) {
  const phase = reduced ? 0 : (elapsed + WARMUP) * ANGULAR_SPEED;
  let zenithIdx = 0;
  let bestTop = Infinity;

  for (let i = 0; i < COUNT; i++) {
    const angle = -Math.PI / 2 + phase + i * STEP_RAD;
    // Angular distance to top zenith (-PI/2), wrapped to [-PI, PI].
    const rawDiff = ((angle + Math.PI / 2) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const absDiff = Math.abs(rawDiff);
    if (absDiff < bestTop) {
      bestTop = absDiff;
      zenithIdx = i;
    }

    const proximity = Math.max(0, 1 - absDiff / 0.42);
    const r = radius + proximity * proximity * ZENITH_LIFT;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    const rotDeg = (angle * 180) / Math.PI + 90;

    const node = nodes[i];
    node.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${rotDeg.toFixed(2)}deg)`;
    node.el.classList.toggle('is-zenith', proximity > 0.45 && node.char !== '◆');
  }

  const phaseDeg = (((phase * 180) / Math.PI) % 360 + 360) % 360;
  needleEl.setAttribute('transform', `rotate(${phaseDeg.toFixed(2)})`);
  degEl.textContent = `${String(Math.round(phaseDeg)).padStart(3, '0')}°`;

  const topChar = CHARS[zenithIdx] === ' ' ? '·' : CHARS[zenithIdx];
  zenithGlyphEl.textContent = `${topChar} · SLOT ${String(zenithIdx + 1).padStart(2, '0')}`;
}

measure();
render(0);

new ResizeObserver(() => {
  measure();
  render((performance.now() - startMs) / 1000);
}).observe(dialEl);

if (!reduced) {
  function frame(now) {
    render((now - startMs) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
