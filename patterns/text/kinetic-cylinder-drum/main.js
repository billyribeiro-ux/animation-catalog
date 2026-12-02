/**
 * Kinetic cylinder drum: places editorial lines around a CSS 3D cylindrical drum and
 * rotates continuously with subtle per-face dwell, sharpening whichever phrase faces forward.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = [
  'Spatial Rhythm',
  'Optical Balance',
  'Axial Tension',
  'Modular Grid',
  'Tactile Surface',
  'Chromatic Shift',
  'Kinetic Silence',
  'Structural Form',
];
const RADIUS_PX = 215; // cylinder radius in pixels
const SPEED_DEG_PER_SEC = 34; // average angular velocity in degrees per second
const DWELL_STRENGTH = 0.28; // sinusoidal hesitation near each front-facing line (0–0.45)
const MAX_BLUR_PX = 3.2; // subtle optical defocus on receding top/bottom faces
// ---------------------------------------------------------------------------------------------

const drumEl = document.querySelector('[data-drum]');
const angleEl = document.querySelector('[data-angle]');
const activeIndexEl = document.querySelector('[data-active-index]');

const stepDeg = 360 / PHRASES.length;
const faces = PHRASES.map((phrase, idx) => {
  const face = document.createElement('div');
  face.className = 'drum-face';
  face.innerHTML = `<span class="num">${String(idx + 1).padStart(2, '0')}</span><span class="phrase">${phrase}</span>`;
  const faceAngle = -idx * stepDeg;
  face.style.transform = `rotateX(${faceAngle}deg) translateZ(${RADIUS_PX}px)`;
  drumEl.appendChild(face);
  return { el: face, faceAngle, idx };
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function render(nowMs) {
  const t = reduced ? 0 : (nowMs - startTime) / 1000;
  const linearDeg = t * SPEED_DEG_PER_SEC;
  // Smooth dwell modulation slows rotation gently as each face passes 0°
  const phaseRad = (linearDeg / stepDeg) * Math.PI * 2;
  const drumAngle = linearDeg - DWELL_STRENGTH * (stepDeg / (Math.PI * 2)) * Math.sin(phaseRad);

  drumEl.style.transform = `translateZ(${-RADIUS_PX}px) rotateX(${drumAngle.toFixed(2)}deg)`;

  let bestFocus = -1;
  let activeIdx = 0;

  for (let i = 0; i < faces.length; i++) {
    const face = faces[i];
    let rel = ((face.faceAngle + drumAngle) % 360 + 540) % 360 - 180;
    const rad = (rel * Math.PI) / 180;
    const cos = Math.cos(rad);
    const focus = Math.max(0, cos);

    if (focus > bestFocus) {
      bestFocus = focus;
      activeIdx = face.idx;
    }

    const opacity = (0.12 + 0.88 * Math.pow(focus, 1.5)).toFixed(3);
    const blur = (MAX_BLUR_PX * Math.pow(1 - focus, 1.8)).toFixed(2);
    const shade = Math.round(130 - 110 * Math.pow(focus, 1.6));

    face.el.style.opacity = opacity;
    face.el.style.filter = `blur(${blur}px)`;
    face.el.style.color = `rgb(${shade}, ${shade + 1}, ${shade + 4})`;
  }

  const wrapped = ((drumAngle % 360) + 360) % 360;
  angleEl.textContent = `θ ${wrapped.toFixed(1).padStart(5, '0')}°`;
  activeIndexEl.textContent = `${String(activeIdx + 1).padStart(2, '0')} / ${String(PHRASES.length).padStart(2, '0')}`;

  if (!reduced) requestAnimationFrame(render);
}

render(performance.now());
