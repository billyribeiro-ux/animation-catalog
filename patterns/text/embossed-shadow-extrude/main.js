/**
 * Embossed shadow extrude: orbits a virtual overhead light source and renders a multi-layered
 * 3D drop-shadow extrusion opposite the light vector, paired with a rim highlight and wall wash.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SOLARIS';
const ORBIT_PERIOD = 4.6; // seconds per complete overhead light orbit
const MAX_DEPTH = 48; // horizontal extrusion reach in pixels
const LAYERS = 28; // stepped shadow layers forming the smooth 3D bevel
const WARMUP = 0.2; // initial phase offset in seconds
// ---------------------------------------------------------------------------------------------

const titleEl = document.querySelector('[data-title]');
const orbEl = document.querySelector('[data-orb]');
const orbitEl = document.querySelector('[data-orbit]');
const washEl = document.querySelector('[data-wash]');
const azEl = document.querySelector('[data-az]');
const depthEl = document.querySelector('[data-depth]');

titleEl.textContent = WORD;

function mixChannel(a, b, t) {
  return Math.round(a + (b - a) * t);
}

const origin = performance.now();

function render(nowMs) {
  const elapsed = (nowMs - origin) / 1000 + WARMUP;
  const theta = ((elapsed % ORBIT_PERIOD) / ORBIT_PERIOD) * Math.PI * 2;

  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  // Move the overhead sun orb along the dashed elliptical track.
  const rx = orbitEl.clientWidth * 0.46;
  const ry = 32;
  const orbX = cosT * rx;
  const orbY = sinT * ry + 7;
  const orbScale = 0.82 + (sinT * 0.5 + 0.5) * 0.36;
  orbEl.style.transform = `translate3d(${orbX.toFixed(1)}px, ${orbY.toFixed(1)}px, 0) scale(${orbScale.toFixed(2)})`;

  // Shadow extrudes opposite the light azimuth and downward from the overhead elevation.
  const dx = -cosT * MAX_DEPTH;
  const dy = 18 - sinT * 16;

  // Build specular rim opposite shadow + 28 layered extrusion steps + soft cast penumbra.
  const shadows = [
    `${(-dx * 0.05).toFixed(1)}px ${(-dy * 0.06).toFixed(1)}px 0 #ffffff`,
  ];

  for (let i = 1; i <= LAYERS; i++) {
    const f = i / LAYERS;
    const x = (dx * f).toFixed(1);
    const y = (dy * f).toFixed(1);
    // Warm deep umber near the letter face transitioning into soft sandstone shadow.
    const r = mixChannel(74, 176, f ** 0.85);
    const g = mixChannel(62, 161, f ** 0.85);
    const b = mixChannel(52, 144, f ** 0.85);
    const alpha = (0.94 - f * 0.52).toFixed(2);
    shadows.push(`${x}px ${y}px 0 rgba(${r}, ${g}, ${b}, ${alpha})`);
  }

  shadows.push(
    `${(dx * 1.28).toFixed(1)}px ${(dy * 1.32).toFixed(1)}px 22px rgba(48, 38, 28, 0.24)`
  );
  titleEl.style.textShadow = shadows.join(',');

  // Shift subtle warm directional wall light to match the orbiting lamp.
  const lightX = (50 + cosT * 28).toFixed(1);
  const lightY = (24 + sinT * 10).toFixed(1);
  washEl.style.background = `radial-gradient(62% 56% at ${lightX}% ${lightY}%, rgba(255, 250, 238, 0.72), transparent 72%)`;

  const deg = Math.round(((theta * 180) / Math.PI) % 360);
  azEl.textContent = `${String(deg).padStart(3, '0')}°`;
  depthEl.textContent = `${String(Math.round(Math.hypot(dx, dy))).padStart(2, '0')}PX`;

  requestAnimationFrame(render);
}

render(origin);
requestAnimationFrame(render);
