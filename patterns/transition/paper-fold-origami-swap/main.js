/**
 * Paper fold origami swap: splits the viewport along its exact diagonal crease into upper
 * and lower triangular wings, folds both wings inward around the diagonal axis in 3D
 * perspective, swaps the wing artwork at peak fold, and unfolds cleanly onto the next scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD_DURATION = 1.65; // seconds to fold both triangular wings inward along the diagonal
const UNFOLD_DURATION = 1.3; // seconds to unfold flat onto the alternate scene
const MAX_ANGLE = 74; // degrees each wing folds around the diagonal crease
const DEPTH_PULL = 170; // px Z-pull back during the fold so the 3D V-trough stays well framed
const WING_SHADE = 0.24; // directional shading added to the lower wing as it tilts away
const EASE = 'power2.inOut'; // origami fold/unfold easing
// ---------------------------------------------------------------------------------------------

const liveStage = document.querySelector('[data-live]');
const foldStage = document.querySelector('[data-fold]');
const upperWing = document.querySelector('[data-wing="upper"]');
const lowerWing = document.querySelector('[data-wing="lower"]');
const creaseLine = document.querySelector('[data-crease]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const templates = [document.querySelector('#tpl-a'), document.querySelector('#tpl-b')];
const labels = ['Fold to Indigo Sheet', 'Fold to Washi Sheet'];

let current = 0;
let activeTimeline = null;
const fold = { angle: 0, glow: 0 };

// Unit vector along the top-left to bottom-right viewport diagonal.
let ux = 0.87;
let uy = 0.49;

function updateDiagonalAxis() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const len = Math.hypot(w, h) || 1;
  ux = w / len;
  uy = h / len;
}

function renderWings() {
  const frac = fold.angle / MAX_ANGLE;
  const pull = frac * DEPTH_PULL;
  upperWing.style.transform = `translateZ(${-pull}px) rotate3d(${ux.toFixed(4)}, ${uy.toFixed(4)}, 0, ${(-fold.angle).toFixed(2)}deg)`;
  lowerWing.style.transform = `translateZ(${-pull}px) rotate3d(${ux.toFixed(4)}, ${uy.toFixed(4)}, 0, ${fold.angle.toFixed(2)}deg)`;
  upperWing.style.setProperty('--shade', (frac * WING_SHADE * 0.45).toFixed(3));
  lowerWing.style.setProperty('--shade', (frac * WING_SHADE).toFixed(3));
  creaseLine.style.opacity = fold.glow.toFixed(3);
}

function mountLive(index) {
  liveStage.innerHTML = '';
  liveStage.appendChild(templates[index].content.cloneNode(true));
  label.textContent = labels[index];
}

function loadWings(index) {
  const html = templates[index].innerHTML;
  upperWing.innerHTML = html;
  lowerWing.innerHTML = html;
}

function runOrigamiFold() {
  if (activeTimeline) activeTimeline.kill();

  const next = current === 0 ? 1 : 0;
  updateDiagonalAxis();
  loadWings(current);

  fold.angle = 0;
  fold.glow = 0;
  renderWings();

  liveStage.style.visibility = 'hidden';
  foldStage.classList.add('is-active');

  activeTimeline = gsap.timeline({
    onComplete() {
      foldStage.classList.remove('is-active');
      upperWing.innerHTML = '';
      lowerWing.innerHTML = '';
      creaseLine.style.opacity = '0';
      liveStage.style.visibility = 'visible';
      activeTimeline = null;
    },
  });

  // Fold both triangular wings inward around the diagonal crease.
  activeTimeline.to(
    fold,
    {
      angle: MAX_ANGLE,
      glow: 0.9,
      duration: FOLD_DURATION,
      ease: EASE,
      onUpdate: renderWings,
    },
    0,
  );

  // Swap the sheet artwork at peak origami fold.
  activeTimeline.call(
    () => {
      current = next;
      mountLive(current);
      loadWings(current);
      renderWings();
    },
    null,
    FOLD_DURATION,
  );

  // Unfold smoothly back to flat onto the alternate scene.
  activeTimeline.to(
    fold,
    {
      angle: 0,
      glow: 0,
      duration: UNFOLD_DURATION,
      ease: EASE,
      onUpdate: renderWings,
    },
    FOLD_DURATION + 0.04,
  );
}

trigger.addEventListener('click', runOrigamiFold);
window.addEventListener('resize', () => {
  updateDiagonalAxis();
  if (foldStage.classList.contains('is-active')) renderWings();
});

updateDiagonalAxis();
mountLive(0);
