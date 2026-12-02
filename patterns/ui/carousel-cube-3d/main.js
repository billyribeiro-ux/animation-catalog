/**
 * 3D cube transition carousel.
 *
 * Four faces are positioned around a central Y axis at translateZ(width / 2). Rotating the
 * cube in 90-degree increments pulls it briefly along -Z so corners stay framed in perspective
 * while each face receives directional cosine shading as it turns toward or away from view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds per 90-degree cube turn
const EASE = 'sine.inOut'; // smooth turn that stays clearly mid-flight across the turn
const DEPTH_PULLBACK = 120; // extra px pullback along -Z at the midpoint of each rotation
const SHADE_MAX = 0.68; // maximum darkening opacity on a face turned away from front
// ---------------------------------------------------------------------------------------------

const FACES_META = [
  {
    kicker: 'Face 01 / 04 · North',
    plane: '01 · FRONT',
    title: 'Chromatic Drift',
    desc: 'Four exhibition plates wrap a rigid CSS 3D cube. Each turn pulls the volume back along Z and shades every face according to its angle to the front plane.',
  },
  {
    kicker: 'Face 02 / 04 · East',
    plane: '02 · EAST',
    title: 'Thermal Horizon',
    desc: 'Warm translucent pigments meet the incoming plane as the previous face rotates into side shadow, making the shared vertical edge read as solid geometry.',
  },
  {
    kicker: 'Face 03 / 04 · South',
    plane: '03 · SOUTH',
    title: 'Signal Fracture',
    desc: 'High-contrast horizontal banding accentuates perspective foreshortening across the cube corners during the 90-degree sweep.',
  },
  {
    kicker: 'Face 04 / 04 · West',
    plane: '04 · WEST',
    title: 'Tessera Relief',
    desc: 'Modular grid facets close the loop back into North, allowing continuous turns in either direction without resetting geometry.',
  },
];

const sceneEl = document.querySelector('[data-scene]');
const cubeEl = document.querySelector('[data-cube]');
const faceEls = [...document.querySelectorAll('[data-face]')];
const shadeEls = [...document.querySelectorAll('[data-shade]')];
const shadowEl = document.querySelector('[data-shadow]');
const pills = [...document.querySelectorAll('[data-face-btn]')];
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');
const kickerEl = document.querySelector('[data-kicker]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');
const angleEl = document.querySelector('[data-angle]');
const planeEl = document.querySelector('[data-plane]');

const state = { angle: 0, pullback: 0 };
let stepIndex = 0;
let depth = 240;
let activeTween = null;

function wrapDeg(deg) {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  return a;
}

function layoutCube() {
  const width = sceneEl.clientWidth || 460;
  depth = width / 2;
  faceEls.forEach((face, i) => {
    face.style.transform = `rotateY(${i * 90}deg) translateZ(${depth}px)`;
  });
  renderCube();
}

function renderCube() {
  const z = -(depth + state.pullback);
  cubeEl.style.transform = `translateZ(${z.toFixed(1)}px) rotateY(${state.angle.toFixed(2)}deg)`;

  const normAngle = ((Math.round(-state.angle) % 360) + 360) % 360;
  angleEl.textContent = `${String(normAngle).padStart(3, '0')}°`;

  const shadowScale = 1 + (state.pullback / Math.max(1, DEPTH_PULLBACK)) * 0.14;
  shadowEl.style.transform = `scaleX(${shadowScale.toFixed(3)})`;
  shadowEl.style.opacity = String((0.92 - (state.pullback / Math.max(1, DEPTH_PULLBACK)) * 0.28).toFixed(2));

  shadeEls.forEach((shade, i) => {
    const facing = wrapDeg(i * 90 + state.angle);
    const light = Math.max(0, Math.cos((facing * Math.PI) / 180));
    shade.style.opacity = String(((1 - light) * SHADE_MAX).toFixed(3));
  });
}

function updateMetadata(faceIndex) {
  const meta = FACES_META[faceIndex];
  kickerEl.textContent = meta.kicker;
  titleEl.textContent = meta.title;
  descEl.textContent = meta.desc;
  planeEl.textContent = meta.plane;
  pills.forEach((pill, i) => pill.classList.toggle('is-active', i === faceIndex));
}

function rotateToStep(nextStep) {
  stepIndex = nextStep;
  const faceIndex = ((stepIndex % 4) + 4) % 4;
  const targetAngle = -stepIndex * 90;
  const startAngle = state.angle;
  const progressObj = { p: 0 };

  if (activeTween) activeTween.kill();

  updateMetadata(faceIndex);

  activeTween = gsap.to(progressObj, {
    p: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      const p = progressObj.p;
      state.angle = startAngle + (targetAngle - startAngle) * p;
      state.pullback = Math.sin(p * Math.PI) * DEPTH_PULLBACK;
      renderCube();
    },
    onComplete() {
      state.angle = targetAngle;
      state.pullback = 0;
      renderCube();
    },
  });
}

nextBtn.addEventListener('click', () => rotateToStep(stepIndex + 1));
prevBtn.addEventListener('click', () => rotateToStep(stepIndex - 1));
pills.forEach((pill) => {
  pill.addEventListener('click', () => {
    const targetFace = Number(pill.dataset.faceBtn);
    const currentFace = ((stepIndex % 4) + 4) % 4;
    let delta = targetFace - currentFace;
    if (delta > 2) delta -= 4;
    if (delta < -2) delta += 4;
    if (delta !== 0) rotateToStep(stepIndex + delta);
  });
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') rotateToStep(stepIndex + 1);
  if (event.key === 'ArrowLeft') rotateToStep(stepIndex - 1);
});

new ResizeObserver(layoutCube).observe(sceneEl);
layoutCube();
updateMetadata(0);
