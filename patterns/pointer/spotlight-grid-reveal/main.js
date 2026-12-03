/**
 * Spotlight Grid Reveal: an architectural blueprint SVG remains dim across the stage while
 * a second high-contrast blueprint layer is revealed through a soft circular radial mask
 * smoothly following the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LANTERN_RADIUS = 285; // px radius of the illuminated blueprint circle
const FOLLOW_EASE = 0.18; // smoothing factor per 60fps frame for lantern lag
const MINOR_STEP = 32; // px spacing between minor drafting grid lines
const MAJOR_STEP = 128; // px spacing between major structural axes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dimSvg = document.querySelector('[data-blueprint-dim]');
const litSvg = document.querySelector('[data-blueprint-lit]');
const ring = document.querySelector('[data-ring]');
const sectorEl = document.querySelector('[data-sector]');
const xEl = document.querySelector('[data-x]');
const yEl = document.querySelector('[data-y]');

function buildBlueprintMarkup(lit) {
  const minorStroke = lit ? 'rgba(96, 198, 255, 0.28)' : 'rgba(130, 178, 224, 0.24)';
  const majorStroke = lit ? 'rgba(154, 228, 255, 0.62)' : 'rgba(140, 188, 232, 0.44)';
  const accentStroke = lit ? '#b8ebff' : '#80b0db';
  const textFill = lit ? '#a8e2ff' : '#7398bd';

  const parts = [];
  for (let x = 0; x <= 1280; x += MINOR_STEP) {
    const major = x % MAJOR_STEP === 0;
    parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="720" stroke="${major ? majorStroke : minorStroke}" stroke-width="${major ? 1.15 : 0.75}" />`);
  }
  for (let y = 0; y <= 720; y += MINOR_STEP) {
    const major = y % MAJOR_STEP === 0;
    parts.push(`<line x1="0" y1="${y}" x2="1280" y2="${y}" stroke="${major ? majorStroke : minorStroke}" stroke-width="${major ? 1.15 : 0.75}" />`);
  }

  // Axis labels along top and left structural lines
  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'];
  cols.forEach((label, index) => {
    const x = (index + 1) * MAJOR_STEP;
    if (x < 1260) {
      parts.push(`<circle cx="${x}" cy="84" r="10" fill="none" stroke="${majorStroke}" stroke-width="1" />`);
      parts.push(`<text x="${x}" y="88" text-anchor="middle" fill="${textFill}" font-family="ui-monospace, monospace" font-size="10">${label}</text>`);
    }
  });
  for (let row = 1; row <= 5; row++) {
    const y = row * MAJOR_STEP;
    parts.push(`<circle cx="72" cy="${y}" r="10" fill="none" stroke="${majorStroke}" stroke-width="1" />`);
    parts.push(`<text x="72" y="${y + 4}" text-anchor="middle" fill="${textFill}" font-family="ui-monospace, monospace" font-size="10">0${row}</text>`);
  }

  // Architectural pavilion floorplan geometry spanning center and quadrants
  parts.push(`
    <g fill="none" stroke="${accentStroke}" stroke-linecap="round">
      <rect x="256" y="128" width="768" height="448" stroke-width="1.5" />
      <rect x="276" y="148" width="728" height="408" stroke-width="0.9" stroke-dasharray="6 6" opacity="0.8" />
      <circle cx="640" cy="352" r="168" stroke-width="1.4" />
      <circle cx="640" cy="352" r="112" stroke-width="1" stroke-dasharray="4 5" />
      <circle cx="640" cy="352" r="52" stroke-width="1.2" />
      <line x1="416" y1="352" x2="864" y2="352" stroke-width="1" />
      <line x1="640" y1="140" x2="640" y2="564" stroke-width="1" />
      <circle cx="384" cy="496" r="88" stroke-width="1.3" />
      <circle cx="384" cy="496" r="44" stroke-width="0.9" stroke-dasharray="3 4" />
      <path d="M 256 496 L 512 496 M 384 368 L 384 612" stroke-width="0.9" />
      <path d="M 288 416 L 480 416 L 480 556 L 288 556 Z" stroke-width="1.15" />
      <circle cx="896" cy="240" r="76" stroke-width="1.2" />
      <path d="M 810 164 L 982 316 M 982 164 L 810 316" stroke-width="0.85" opacity="0.7" />
      <path d="M 528 240 L 752 240 M 528 464 L 752 464" stroke-width="1" stroke-dasharray="8 4" />
      <path d="M 256 256 A 128 128 0 0 1 384 128" stroke-width="1.1" />
      <path d="M 1024 448 A 128 128 0 0 1 896 576" stroke-width="1.1" />
    </g>
  `);

  // Crosshair ticks at major structural nodes
  for (let gx = 256; gx <= 1024; gx += MAJOR_STEP) {
    for (let gy = 128; gy <= 512; gy += MAJOR_STEP) {
      parts.push(`<path d="M ${gx - 6} ${gy} H ${gx + 6} M ${gx} ${gy - 6} V ${gy + 6}" stroke="${accentStroke}" stroke-width="1.1" />`);
    }
  }

  // Fine blueprint callouts
  parts.push(`
    <g fill="${textFill}" font-family="ui-monospace, monospace" font-size="10" letter-spacing="1.4">
      <text x="652" y="176">ROTUNDA CORE · R 16.8M</text>
      <text x="396" y="484">WEST ATRIUM · SEC 04</text>
      <text x="804" y="156">NORTH CANTILEVER</text>
      <text x="272" y="592">DATUM 0.00 / AXIS B-4</text>
      <text x="888" y="544">LOAD BEARING GRID</text>
    </g>
  `);

  return parts.join('');
}

dimSvg.innerHTML = buildBlueprintMarkup(false);
litSvg.innerHTML = buildBlueprintMarkup(true);

const state = {
  tx: window.innerWidth * 0.5,
  ty: window.innerHeight * 0.5,
  x: window.innerWidth * 0.5,
  y: window.innerHeight * 0.5,
  radius: 0,
  glow: 0,
  active: false,
};

function updateReadout(px, py) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, px / Math.max(1, rect.width)));
  const ny = Math.max(0, Math.min(1, py / Math.max(1, rect.height)));
  const colIndex = Math.min(8, Math.floor(nx * 9));
  const rowIndex = Math.min(5, Math.floor(ny * 5) + 1);
  const colLetter = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'][colIndex];
  sectorEl.textContent = `${colLetter}-0${rowIndex}`;
  xEl.textContent = `${String(Math.round(nx * 1280)).padStart(4, '0')} mm`;
  yEl.textContent = `${String(Math.round(ny * 720)).padStart(4, '0')} mm`;
}

function activate(event) {
  const rect = stage.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  if (!state.active) {
    state.active = true;
    state.x = px;
    state.y = py;
    gsap.to(state, { radius: LANTERN_RADIUS, glow: 1, duration: 0.42, ease: 'power3.out', overwrite: true });
    gsap.to(ring, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out', overwrite: true });
  }
  state.tx = px;
  state.ty = py;
  updateReadout(px, py);
}

function deactivate() {
  state.active = false;
  sectorEl.textContent = 'IDLE';
  gsap.to(state, { radius: 0, glow: 0, duration: 0.5, ease: 'power2.out', overwrite: true });
  gsap.to(ring, { opacity: 0, scale: 0.7, duration: 0.35, ease: 'power2.out', overwrite: true });
}

stage.addEventListener('pointerenter', activate);
stage.addEventListener('pointermove', activate);
stage.addEventListener('pointerleave', deactivate);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const blend = 1 - Math.pow(1 - FOLLOW_EASE, dt * 60);
  state.x += (state.tx - state.x) * blend;
  state.y += (state.ty - state.y) * blend;

  stage.style.setProperty('--lx', `${state.x.toFixed(1)}px`);
  stage.style.setProperty('--ly', `${state.y.toFixed(1)}px`);
  stage.style.setProperty('--lr', `${state.radius.toFixed(1)}px`);
  stage.style.setProperty('--glow-alpha', state.glow.toFixed(3));
  ring.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
