/**
 * Ink blot corner bloom: an organic multi-lobed polygon clip-path blooms from the bottom-left
 * corner across the viewport, led by a thin dark ink fringe to unveil scene B.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // seconds for the ink blot to bloom across the viewport
const POINTS = 48; // polygon vertices along the organic ink frontier
const LOBE_AMP = 0.17; // organic irregularity of the ink silhouette
const FRINGE_LEAD = 0.055; // progress lead of the dark ink fringe ahead of scene B
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const edge = document.querySelector('[data-edge]');
const reveal = document.querySelector('[data-reveal]');
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

const state = { progress: 0 };
let open = false;
let busy = false;

function buildBlotClip(progress) {
  if (progress <= 0.001) return 'polygon(0% 100%, 0% 100%, 0% 100%)';
  const w = window.innerWidth;
  const h = window.innerHeight;
  const maxR = Math.hypot(w, h) * 1.18;
  const baseR = progress * maxR;
  const pts = ['0px ' + h + 'px'];

  for (let i = 0; i <= POINTS; i++) {
    const t = i / POINTS;
    const angle = -Math.PI * 0.55 + t * Math.PI * 0.62;
    const wobble =
      1 +
      LOBE_AMP * Math.sin(t * 9.5 + 0.6) +
      LOBE_AMP * 0.65 * Math.cos(t * 17.0 - 0.9) +
      LOBE_AMP * 0.35 * Math.sin(t * 27.0 + progress * 3.0);
    const r = baseR * wobble;
    const x = Math.cos(angle) * r;
    const y = h + Math.sin(angle) * r;
    pts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
  }
  return `polygon(${pts.join(', ')})`;
}

function render() {
  const p = state.progress;
  reveal.style.clipPath = buildBlotClip(p);
  edge.style.clipPath = buildBlotClip(Math.min(1, p > 0.001 ? p + FRINGE_LEAD : 0));
}

render();

function toggle() {
  if (busy) return;
  busy = true;
  open = !open;
  trigger.textContent = open ? 'Recede Ink' : 'Bloom Ink';
  status.textContent = open ? 'FOLIO 02' : 'FOLIO 01';

  gsap.to(state, {
    progress: open ? 1 : 0,
    duration: DURATION,
    ease: EASE,
    onUpdate: render,
    onComplete: () => {
      busy = false;
    },
  });
}

trigger.addEventListener('click', toggle);
window.addEventListener('resize', render);
