/**
 * Rotating cube word roller: continuously turns a four-sided 3D CSS prism embedded inside a
 * headline sentence, with cubic eased quarter-turns and angle-dependent directional shading.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TERMS = ['effortless', 'tactile', 'luminous', 'resilient'];
const FACE_SEC = 1.25; // seconds per 90-degree face step
const DWELL = 0.14; // fraction of each step resting flush before rotating
const TILT = 14; // constant degrees the prism leans, so neighbour faces stay visible at rest
const WARMUP = 0.22; // initial time offset in seconds
// ---------------------------------------------------------------------------------------------

const cubeEl = document.querySelector('[data-cube]');
const faceEls = [...document.querySelectorAll('[data-face]')];
const dotEls = [...document.querySelectorAll('[data-dots] .dot')];
const labelEl = document.querySelector('[data-label]');

faceEls.forEach((el, i) => {
  el.textContent = TERMS[i];
});

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

const origin = performance.now();

function render(nowMs) {
  const elapsed = (nowMs - origin) / 1000 + WARMUP;
  const stepFloat = elapsed / FACE_SEC;
  const stepIndex = Math.floor(stepFloat);
  const local = stepFloat - stepIndex;

  // Hold briefly on each face, then roll smoothly 90 degrees to the next face.
  const move = local < DWELL ? 0 : easeInOutCubic((local - DWELL) / (1 - DWELL));
  const angleDeg = (stepIndex + move) * 90;

  // The constant lean keeps the prism reading as a 3D drum even in a still frame.
  cubeEl.style.transform = `rotateX(${(angleDeg + TILT).toFixed(2)}deg)`;

  // Shade each face by its cosine alignment with the viewer for convincing 3D lighting;
  // its label fades with the same alignment, so leaning faces read as plain shaded bands.
  for (let i = 0; i < 4; i++) {
    const faceDeg = i * 90;
    const rad = ((angleDeg - faceDeg) * Math.PI) / 180;
    const facing = Math.max(0, Math.cos(rad));
    const lightness = 14 + facing * 17; // deep forest green turning bright emerald facing front
    const sat = 62 + facing * 14;
    faceEls[i].style.backgroundColor = `hsl(161, ${sat.toFixed(0)}%, ${lightness.toFixed(1)}%)`;
    faceEls[i].style.color = `rgba(246, 248, 244, ${(0.08 + facing * 0.92).toFixed(2)})`;
  }

  const activeIndex = Math.round(stepIndex + move) % 4;
  for (let i = 0; i < 4; i++) {
    dotEls[i].className = i === activeIndex ? 'dot active' : 'dot';
  }
  labelEl.textContent = `${String(activeIndex + 1).padStart(2, '0')} / 04 · ${TERMS[activeIndex].toUpperCase()}`;

  requestAnimationFrame(render);
}

render(origin);
requestAnimationFrame(render);
