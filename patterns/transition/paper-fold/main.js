/**
 * Paper fold transition.
 *
 * The outgoing view is sliced into nested 3D hinged panels that fold into a watertight
 * concertina sheet along vertical creases, casting dynamic ridge highlights, valley shadows,
 * and a moving ground shadow onto the incoming view revealed behind it.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8; // seconds for the full fold and slide-off
const PANELS = 4; // number of vertical accordion creases
const MAX_ANGLE = 86; // peak fold angle in degrees before the folded stack slides away
const EXIT_START = 0.8; // progress fraction where the compressed stack glides off-stage
const VALLEY_DARKNESS = 0.56; // peak shadow opacity inside recessed valley panels
const RIDGE_HIGHLIGHT = 0.18; // peak paper sheen opacity on forward-tilted ridge panels
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const foldStage = document.querySelector('[data-fold-stage]');
const buttons = [...document.querySelectorAll('[data-transition]')];

let current = 0;
let busy = false;

function buildFoldTree(sourceView) {
  foldStage.innerHTML = '';

  const castShadow = document.createElement('div');
  castShadow.className = 'fold-cast';
  foldStage.appendChild(castShadow);

  const joints = [];
  const shades = [];
  const creases = [];
  let parent = foldStage;

  for (let i = 0; i < PANELS; i++) {
    const joint = document.createElement('div');
    joint.className = 'fold-joint';
    joint.style.width = i === 0 ? `${100 / PANELS}%` : '100%';
    joint.style.left = i === 0 ? '0%' : '100%';

    const face = document.createElement('div');
    face.className = 'fold-face';

    const slice = document.createElement('div');
    slice.className = 'fold-slice';
    slice.style.width = `${PANELS * 100}%`;
    slice.style.left = `${-i * 100}%`;

    const clone = sourceView.cloneNode(true);
    clone.querySelectorAll('[data-transition]').forEach((el) => el.removeAttribute('data-transition'));
    clone.classList.add('is-active');
    slice.appendChild(clone);

    const shade = document.createElement('div');
    shade.className = 'fold-shade';

    const crease = document.createElement('div');
    crease.className = 'fold-crease';

    face.appendChild(slice);
    face.appendChild(shade);
    face.appendChild(crease);
    joint.appendChild(face);
    parent.appendChild(joint);

    joints.push(joint);
    shades.push(shade);
    creases.push(crease);
    parent = joint;
  }

  return { castShadow, joints, shades, creases };
}

function setActive(index) {
  views.forEach((view, i) => view.classList.toggle('is-active', i === index));
  const bg = index === 0 ? '#f4efe6' : '#131924';
  document.documentElement.style.background = bg;
  document.body.style.background = bg;
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const outgoing = views[current];
  const incoming = views[nextIndex];
  const { castShadow, joints, shades, creases } = buildFoldTree(outgoing);

  foldStage.classList.add('is-running');
  current = nextIndex;
  setActive(current);

  gsap.set(incoming, { scale: 0.975, x: 24 });

  const state = { p: 0 };

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.p;
      const foldT = Math.min(1, p / 0.9);
      const foldEase = Math.pow(foldT, 1.45);
      const angle = foldEase * MAX_ANGLE;
      const rad = (angle * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);

      const exitT = Math.max(0, Math.min(1, (p - EXIT_START) / (1 - EXIT_START)));
      const exitEase = exitT * exitT;
      const slideX = -exitEase * 125;
      const fade = p > 0.9 ? Math.max(0, 1 - (p - 0.9) / 0.1) : 1;

      joints[0].style.transform = `translate3d(${slideX}%, 0, 0) rotateY(${-angle}deg)`;
      joints[0].style.opacity = String(fade);

      for (let i = 1; i < PANELS; i++) {
        const delta = i % 2 === 1 ? angle * 2 : -angle * 2;
        joints[i].style.transform = `rotateY(${delta}deg)`;
      }

      for (let i = 0; i < PANELS; i++) {
        if (i % 2 === 0) {
          const gloss = sinA * RIDGE_HIGHLIGHT;
          shades[i].style.background = `linear-gradient(to right, rgba(255,255,255,${(gloss * 0.3).toFixed(3)}), rgba(255,255,255,${gloss.toFixed(3)}))`;
          creases[i].style.background = `rgba(255,255,255,${(sinA * 0.38).toFixed(3)})`;
        } else {
          const dark = sinA * VALLEY_DARKNESS;
          shades[i].style.background = `linear-gradient(to right, rgba(0,0,0,${(dark * 1.15).toFixed(3)}), rgba(0,0,0,${(dark * 0.55).toFixed(3)}))`;
          creases[i].style.background = `rgba(0,0,0,${(sinA * 0.55).toFixed(3)})`;
        }
      }

      const edgePct = Math.max(0, cosA * 100 - exitEase * 32);
      castShadow.style.left = `${edgePct}%`;
      castShadow.style.opacity = String(Math.min(1, sinA * 1.35) * fade);

      const arriveT = Math.min(1, p / 0.92);
      const arriveEase = 1 - Math.pow(1 - arriveT, 2);
      gsap.set(incoming, {
        scale: 0.975 + 0.025 * arriveEase,
        x: 24 * (1 - arriveEase),
      });
    },
    onComplete() {
      gsap.set(incoming, { clearProps: 'transform' });
      foldStage.classList.remove('is-running');
      foldStage.innerHTML = '';
      busy = false;
    },
  });
}

buttons.forEach((button) => {
  button.addEventListener('click', () => transitionTo((current + 1) % views.length));
});
