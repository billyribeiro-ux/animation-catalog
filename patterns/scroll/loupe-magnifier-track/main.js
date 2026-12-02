/**
 * Optical loupe magnifier gliding along a blueprint spline on scroll.
 *
 * The exact blueprint SVG is mirrored inside the circular loupe scaled by MAGNIFICATION and
 * offset by (radius - loupePos * MAGNIFICATION), producing mathematically exact optical
 * registration as scroll moves the loupe across three annotated inspection checkpoints.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the optical loupe lags behind scroll
const MAGNIFICATION = 2.1; // optical zoom factor inside the circular loupe
const LOUPE_RADIUS = 122; // half the 244px diameter of the circular loupe
const STOPS = [
  { u: (640 - 330) / 1280, v: (368 + 80) / 720, tag: '01 · BEARING RING' },
  { u: 640 / 1280, v: (368 - 91) / 720, tag: '02 · SHUTTER TRUSS' },
  { u: (640 + 344) / 1280, v: (368 + 68) / 720, tag: '03 · AZIMUTH DRIVE' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const blueprintBase = document.querySelector('[data-blueprint-base]');
const loupe = document.querySelector('[data-loupe]');
const loupeInner = document.querySelector('[data-loupe-inner]');
const loupeTag = document.querySelector('[data-loupe-tag]');
const coordEl = document.querySelector('[data-coord]');
const callouts = [...document.querySelectorAll('[data-callout]')];

// Clone the blueprint vector markup verbatim so magnified lines stay identically registered.
loupeInner.innerHTML = blueprintBase.innerHTML;

const state = { progress: 0 };

function mapBlueprintPoint(u, v, width, height) {
  // Match SVG preserveAspectRatio="xMidYMid slice" mapping from 1280x720 to stage dimensions.
  const scale = Math.max(width / 1280, height / 720);
  const offsetX = (width - 1280 * scale) * 0.5;
  const offsetY = (height - 720 * scale) * 0.5;
  return {
    x: offsetX + u * 1280 * scale,
    y: offsetY + v * 720 * scale,
  };
}

function samplePath(t, width, height) {
  const p0 = mapBlueprintPoint(STOPS[0].u, STOPS[0].v, width, height);
  const p1 = mapBlueprintPoint(STOPS[1].u, STOPS[1].v, width, height);
  const p2 = mapBlueprintPoint(STOPS[2].u, STOPS[2].v, width, height);

  if (t <= 0.5) {
    const s = t * 2;
    const smooth = s * s * (3 - 2 * s);
    const c1 = mapBlueprintPoint((640 - 195) / 1280, (368 + 45) / 720, width, height);
    const c2 = mapBlueprintPoint((640 - 145) / 1280, (368 - 92) / 720, width, height);
    const inv = 1 - smooth;
    return {
      x: inv ** 3 * p0.x + 3 * inv ** 2 * smooth * c1.x + 3 * inv * smooth ** 2 * c2.x + smooth ** 3 * p1.x,
      y: inv ** 3 * p0.y + 3 * inv ** 2 * smooth * c1.y + 3 * inv * smooth ** 2 * c2.y + smooth ** 3 * p1.y,
    };
  }

  const s = (t - 0.5) * 2;
  const smooth = s * s * (3 - 2 * s);
  const c1 = mapBlueprintPoint((640 + 155) / 1280, (368 - 90) / 720, width, height);
  const c2 = mapBlueprintPoint((640 + 210) / 1280, (368 + 56) / 720, width, height);
  const inv = 1 - smooth;
  return {
    x: inv ** 3 * p1.x + 3 * inv ** 2 * smooth * c1.x + 3 * inv * smooth ** 2 * c2.x + smooth ** 3 * p2.x,
    y: inv ** 3 * p1.y + 3 * inv ** 2 * smooth * c1.y + 3 * inv * smooth ** 2 * c2.y + smooth ** 3 * p2.y,
  };
}

function render() {
  const p = Math.max(0, Math.min(1, state.progress));
  const width = stage.clientWidth || window.innerWidth;
  const height = stage.clientHeight || window.innerHeight;

  loupeInner.style.width = `${width}px`;
  loupeInner.style.height = `${height}px`;

  const pos = samplePath(p, width, height);
  loupe.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;

  const innerX = LOUPE_RADIUS - pos.x * MAGNIFICATION;
  const innerY = LOUPE_RADIUS - pos.y * MAGNIFICATION;
  loupeInner.style.transform = `translate3d(${innerX.toFixed(1)}px, ${innerY.toFixed(1)}px, 0) scale(${MAGNIFICATION})`;

  const activeIdx = Math.round(p * (STOPS.length - 1));
  loupeTag.textContent = STOPS[activeIdx].tag;
  coordEl.textContent = `X ${String(Math.round(pos.x)).padStart(4, '0')} · Y ${String(Math.round(pos.y)).padStart(3, '0')} MM`;

  callouts.forEach((card, idx) => {
    card.classList.toggle('is-active', idx === activeIdx);
  });
}

render();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0,
);

window.addEventListener('resize', render);
