/**
 * Spotlight border glow. Every bento card gets two injected layers: an "edge" div whose
 * background is a radial glow at the pointer position, hidden behind a solid cover so only
 * the 1.5px rim shows, and a soft interior wash. The gradient strings are built in JS and
 * written directly each tick, and the glow's strength is a plain opacity, so there are no
 * CSS variables inside gradients to paint. Values ease on a ticker so the glow trails the
 * cursor slightly instead of snapping to it. The rim is 3px so the glow reads at a glance.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.14; // per-tick follow factor for the glow position (1 snaps, 0 freezes)
const SETTLE = 0.1; // per-tick factor for the glow strength fading in and out
const REACH = 340; // px radius of the border glow
const WASH_REACH = 380; // px radius of the interior wash
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-bento]');
const cards = [...grid.querySelectorAll('.card')];
const layers = [];
const state = [];
const LAYER_CSS = 'position:absolute;inset:0;pointer-events:none;z-index:0;';

cards.forEach((card) => {
  const edge = document.createElement('div');
  const cover = document.createElement('div');
  const wash = document.createElement('div');
  edge.style.cssText = `${LAYER_CSS}padding:3px;border-radius:inherit;opacity:0;`;
  cover.style.cssText = `position:absolute;inset:3px;border-radius:13px;background:#0d0f14;pointer-events:none;z-index:0;`;
  wash.style.cssText = `${LAYER_CSS}border-radius:inherit;opacity:0;`;
  card.prepend(edge, cover, wash);
  layers.push({ edge, wash });
  state.push({ x: 0, y: 0, tx: 0, ty: 0, glow: 0, tGlow: 0 });
});

let rects = [];
const measure = () => {
  rects = cards.map((card) => card.getBoundingClientRect());
};
measure();
window.addEventListener('resize', measure);
document.fonts.ready.then(measure);

window.addEventListener('pointermove', (event) => {
  cards.forEach((card, index) => {
    const rect = rects[index];
    const inside =
      event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
    state[index].tx = event.clientX - rect.left;
    state[index].ty = event.clientY - rect.top;
    state[index].tGlow = inside ? 1 : 0;
  });
});

gsap.ticker.add(() => {
  cards.forEach((card, index) => {
    const s = state[index];
    const { edge, wash } = layers[index];
    s.x += (s.tx - s.x) * FOLLOW;
    s.y += (s.ty - s.y) * FOLLOW;
    s.glow += (s.tGlow - s.glow) * SETTLE;
    const at = `at ${s.x.toFixed(1)}px ${s.y.toFixed(1)}px`;
    edge.style.opacity = s.glow.toFixed(3);
    wash.style.opacity = (s.glow * 0.9).toFixed(3);
    edge.style.backgroundImage =
      `radial-gradient(${REACH}px circle ${at}, rgba(126,231,255,0.95), rgba(139,124,246,0.55) 45%, transparent 80%)`;
    wash.style.backgroundImage =
      `radial-gradient(${WASH_REACH}px circle ${at}, rgba(126,231,255,0.22), transparent 70%)`;
  });
});
