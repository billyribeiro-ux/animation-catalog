/**
 * Accordion Vertical Pleats: six vertical strips of a single photograph articulate along
 * exact concertina hinge kinematics in CSS 3D perspective, unfolding smoothly on scroll from
 * a tightly pleated brochure into a flat, seamless spread.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PLEAT_COUNT = 6; // number of vertical brochure folds
const MAX_FOLD_DEG = 64; // starting concertina fold angle at scroll 0
const SCRUB = 0.65; // scroll scrub lag in seconds
const SHADE_STRENGTH = 0.56; // peak crease shadow contrast on shaded fold faces
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const shadow = document.querySelector('[data-shadow]');
const angleEl = document.querySelector('[data-angle]');
const spreadEl = document.querySelector('[data-spread]');

const pleats = [];
for (let i = 0; i < PLEAT_COUNT; i++) {
  const el = document.createElement('div');
  el.className = 'pleat';
  const shade = document.createElement('div');
  shade.className = 'shade';
  el.appendChild(shade);
  stage.appendChild(el);
  pleats.push({ el, shade, index: i });
}

const state = { unfold: 0 };
let stageW = 1;
let stageH = 1;
let stripW = 1;

function layout() {
  stageW = Math.max(1, stage.clientWidth);
  stageH = Math.max(1, stage.clientHeight);
  stripW = stageW / PLEAT_COUNT;

  pleats.forEach(({ el, index }) => {
    el.style.width = `${stripW + 0.5}px`;
    el.style.backgroundSize = `${stageW}px ${stageH}px`;
    el.style.backgroundPosition = `${-index * stripW}px 0px`;
  });
  render();
}

function render() {
  const u = Math.max(0, Math.min(1, state.unfold));
  const deg = MAX_FOLD_DEG * (1 - u);
  const rad = (deg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  const projectedStrip = stripW * cosA;
  const totalW = projectedStrip * PLEAT_COUNT;
  const startX = (stageW - totalW) * 0.5;
  const depthOffset = stripW * sinA;

  shadow.style.width = `${Math.max(120, totalW * 1.04)}px`;
  shadow.style.opacity = `${(0.28 + 0.55 * sinA).toFixed(3)}`;

  for (let i = 0; i < PLEAT_COUNT; i++) {
    const { el, shade } = pleats[i];
    const even = i % 2 === 0;
    const x = startX + i * projectedStrip;
    // Even strips start at z=0 and fold backward (+deg); odd strips start at z=-depthOffset
    // and fold forward (-deg) so every shared crease meets exactly in 3D space.
    const z = even ? depthOffset * 0.5 : -depthOffset * 0.5;
    const rotY = even ? deg : -deg;

    el.style.transform = `translate3d(${x.toFixed(2)}px, 0px, ${z.toFixed(2)}px) rotateY(${rotY.toFixed(2)}deg)`;

    const creaseDark = sinA * SHADE_STRENGTH;
    if (even) {
      shade.style.background = `linear-gradient(90deg, rgba(255,250,242,${(sinA * 0.16).toFixed(3)}), rgba(20,14,10,${(creaseDark * 0.25).toFixed(3)}))`;
    } else {
      shade.style.background = `linear-gradient(90deg, rgba(16,12,9,${(creaseDark * 0.92).toFixed(3)}), rgba(16,12,9,${(creaseDark * 0.42).toFixed(3)}))`;
    }
  }

  angleEl.textContent = `${deg.toFixed(1)}°`;
  spreadEl.textContent = `${String(Math.round(cosA * 100)).padStart(3, '0')}%`;
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate: render,
  },
});
timeline.to(state, { unfold: 1, ease: 'none', duration: 1, onUpdate: render }, 0);

layout();
new ResizeObserver(layout).observe(stage);
