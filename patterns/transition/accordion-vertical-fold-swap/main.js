/**
 * Accordion vertical fold swap transition.
 * Slices the active viewport into four horizontal strips joined along three creases, folds
 * them together in true 3D hinge geometry with directional shading, swaps views at peak
 * compression, and unfolds flat onto the incoming scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_COUNT = 4; // 4 panels create 3 horizontal letter creases
const MAX_ANGLE = 68; // peak fold angle in degrees (stays shy of 90deg edge-on collapse)
const FOLD_DURATION = 0.96; // seconds to fold the viewport shut
const HOLD_DURATION = 0.08; // brief beat while swapping views at peak fold
const UNFOLD_DURATION = 0.86; // seconds to unfold flat onto the incoming view
const PERSPECTIVE = 1200; // px CSS perspective on the fold stage
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const stage = document.querySelector('[data-stage]');

stage.style.perspective = `${PERSPECTIVE}px`;

let activeIndex = 0;
let busy = false;

function buildStrips(sourceScene) {
  stage.innerHTML = '';
  const vh = window.innerHeight;
  const stripH = vh / PANEL_COUNT;
  const sourceInner = sourceScene.querySelector('.scene-inner');
  const className = sourceScene.classList.contains('scene--washi') ? 'scene--washi' : 'scene--sumi';
  const strips = [];

  for (let i = 0; i < PANEL_COUNT; i++) {
    const strip = document.createElement('div');
    strip.className = `fold-strip ${className}`;
    strip.style.height = `${Math.ceil(stripH) + 1}px`;

    const holder = document.createElement('div');
    holder.className = 'fold-strip-inner';
    holder.style.top = `${-i * stripH}px`;

    const clone = sourceInner.cloneNode(true);
    clone.querySelectorAll('[data-trigger]').forEach((btn) => btn.removeAttribute('data-trigger'));
    holder.appendChild(clone);

    const shade = document.createElement('div');
    shade.className = 'fold-shade';

    strip.appendChild(holder);
    strip.appendChild(shade);
    if (i < PANEL_COUNT - 1) {
      const line = document.createElement('div');
      line.className = 'fold-crease-line';
      strip.appendChild(line);
    }

    stage.appendChild(strip);
    strips.push({ strip, shade, index: i });
  }
  return strips;
}

function applyAccordion(strips, angleDeg) {
  const vh = window.innerHeight;
  const H = vh / PANEL_COUNT;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const totalH = PANEL_COUNT * H * cos;
  const y0 = (vh - totalH) / 2;

  strips.forEach(({ strip, shade, index }) => {
    const even = index % 2 === 0;
    const topY = y0 + index * H * cos;
    const topZ = even ? 0 : -H * sin;
    const rotX = even ? -angleDeg : angleDeg;

    strip.style.transform = `translate3d(0px, ${topY.toFixed(2)}px, ${topZ.toFixed(2)}px) rotateX(${rotX.toFixed(2)}deg)`;

    if (even) {
      // Panels tilting away catch warm shadow deepening toward the valley crease
      shade.style.background = `linear-gradient(180deg, rgba(0, 0, 0, ${(0.08 * sin).toFixed(3)}) 0%, rgba(0, 0, 0, ${(0.48 * sin).toFixed(3)}) 100%)`;
    } else {
      // Panels tilting upward catch subtle ridge highlight and valley shadow at top
      shade.style.background = `linear-gradient(180deg, rgba(0, 0, 0, ${(0.32 * sin).toFixed(3)}) 0%, rgba(255, 255, 255, ${(0.14 * sin).toFixed(3)}) 100%)`;
    }
  });
}

function runTransition() {
  if (busy) return;
  busy = true;

  const fromScene = scenes[activeIndex];
  const nextIndex = (activeIndex + 1) % scenes.length;
  const toScene = scenes[nextIndex];

  let strips = buildStrips(fromScene);
  const state = { angle: 0 };
  applyAccordion(strips, 0);
  stage.style.visibility = 'visible';

  const unfoldAt = FOLD_DURATION + HOLD_DURATION;

  const tl = gsap.timeline({
    onUpdate() {
      applyAccordion(strips, state.angle);
    },
    onComplete() {
      fromScene.classList.remove('is-active');
      toScene.classList.add('is-active');
      activeIndex = nextIndex;
      stage.style.visibility = 'hidden';
      stage.innerHTML = '';
      busy = false;
    },
  });

  tl.to(state, { angle: MAX_ANGLE, duration: FOLD_DURATION, ease: 'power2.inOut' }, 0)
    .call(
      () => {
        strips = buildStrips(toScene);
        applyAccordion(strips, state.angle);
      },
      null,
      FOLD_DURATION + HOLD_DURATION * 0.5,
    )
    .to(state, { angle: 0, duration: UNFOLD_DURATION, ease: 'power2.out' }, unfoldAt);
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});
