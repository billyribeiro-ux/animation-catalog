/**
 * Link arrow nudge: each index link declares a cardinal or diagonal direction (`e`, `ne`, `s`,
 * `w`) and nudges its arrow strictly along that pointing vector on hover, holding a gentle
 * beckoning pulse while leaving a faint ghost arrow at the origin so the travel reads clearly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const NUDGE_DISTANCE = 7; // px base offset along the arrow's pointing vector on hover
const PULSE_AMPLITUDE = 10; // px beckoning travel added during the hovered oscillation
const PULSE_PERIOD = 1.45; // seconds per beckoning cycle
const ENTER_DURATION = 0.55; // seconds for the initial directional thrust
const LEAVE_DURATION = 0.4; // seconds to settle back to origin on exit
// ---------------------------------------------------------------------------------------------

const DIRS = {
  e: { vx: 1, vy: 0, rot: 0, label: 'E' },
  ne: { vx: Math.SQRT1_2, vy: -Math.SQRT1_2, rot: -45, label: 'NE' },
  s: { vx: 0, vy: 1, rot: 90, label: 'S' },
  w: { vx: -1, vy: 0, rot: 180, label: 'W' },
};

function arrowMarkup(rot) {
  return (
    `<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke-width="2.4" ` +
    `stroke-linecap="round" stroke-linejoin="round" style="transform: rotate(${rot}deg)">` +
    `<line x1="5" y1="14" x2="21" y2="14" />` +
    `<polyline points="14,7 21,14 14,21" />` +
    `</svg>`
  );
}

const links = [...document.querySelectorAll('[data-arrow-link]')].map((el) => {
  const dir = DIRS[el.dataset.dir] || DIRS.e;
  const ghost = el.querySelector('.arrow-ghost');
  const live = el.querySelector('.arrow-live');
  const vec = el.querySelector('[data-vec]');

  ghost.innerHTML = arrowMarkup(dir.rot);
  live.innerHTML = arrowMarkup(dir.rot);

  const state = {
    el,
    dir,
    live,
    vec,
    hovered: false,
    hoverAge: 0,
    base: 0,
    rule: 0,
  };

  el.addEventListener('click', (e) => e.preventDefault());

  el.addEventListener('pointerenter', (e) => {
    state.hovered = true;
    state.hoverAge = 0;
    el.classList.add('is-hovered');
    updatePointer(e);
    gsap.killTweensOf(state, 'base,rule');
    gsap.to(state, { base: NUDGE_DISTANCE, duration: ENTER_DURATION, ease: 'power3.out' });
    gsap.to(state, {
      rule: 1,
      duration: 1.45,
      ease: 'power1.out',
      onUpdate: () => el.style.setProperty('--rule', state.rule.toFixed(3)),
    });
  });

  el.addEventListener('pointermove', updatePointer);

  el.addEventListener('pointerleave', () => {
    state.hovered = false;
    el.classList.remove('is-hovered');
    gsap.killTweensOf(state, 'base,rule');
    gsap.to(state, { base: 0, duration: LEAVE_DURATION, ease: 'power2.out' });
    gsap.to(state, {
      rule: 0,
      duration: LEAVE_DURATION,
      ease: 'power2.out',
      onUpdate: () => el.style.setProperty('--rule', state.rule.toFixed(3)),
    });
  });

  function updatePointer(e) {
    const r = el.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    el.style.setProperty('--mx', `${(rx * 100).toFixed(1)}%`);
  }

  return state;
});

function tick(_time, deltaMs) {
  const dt = Math.min(deltaMs / 1000, 0.25);

  for (const s of links) {
    if (s.hovered) s.hoverAge += dt;
    const wave = s.hovered
      ? Math.sin((s.hoverAge / PULSE_PERIOD) * Math.PI * 2 - Math.PI * 0.5) * 0.5 + 0.5
      : 0;
    const dist = s.base + wave * PULSE_AMPLITUDE;
    const tx = s.dir.vx * dist;
    const ty = s.dir.vy * dist;

    s.live.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;

    const sx = (tx >= 0 ? '+' : '−') + String(Math.round(Math.abs(tx))).padStart(2, '0');
    const sy = (ty >= 0 ? '+' : '−') + String(Math.round(Math.abs(ty))).padStart(2, '0');
    s.vec.textContent = `${s.dir.label} · ${sx} , ${sy}`;
  }
}

gsap.ticker.add(tick);
