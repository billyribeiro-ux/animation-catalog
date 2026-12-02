/**
 * Drag hold lift with dynamic elevation shadow.
 *
 * Pressing and holding any folio lifts it off the surface with scaled geometry, a multi-layered
 * directional cast shadow, specular sheen and smooth pointer dragging. Hovering a card previews
 * the lifted weight with pointer-reactive shadow offset and subtle ambient sway.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_SCALE = 1.09; // scale factor when fully lifted
const LIFT_Y = -28; // vertical rise in px while lifted
const MAX_TILT = 8; // degrees of 3D tilt driven by pointer position or drag velocity
const HOVER_DRIFT = 28; // px the lifted card follows the pointer during hover preview
const SHADOW_OFFSET = 32; // directional cast shadow shift at full elevation
const HOLD_DELAY = 90; // ms press duration before committing to a lifted hold
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const elevationReadout = document.querySelector('[data-elevation]');

function attachLiftCard(card) {
  const sheen = card.querySelector('[data-sheen]');
  const badge = card.querySelector('[data-badge]');

  const state = {
    lift: 0,
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    trx: 0,
    try: 0,
    trz: 0,
    hovered: false,
    holding: false,
    dragging: false,
    pointerNx: 0,
    pointerNy: 0,
    startX: 0,
    startY: 0,
    holdTimer: null,
  };

  function setStatus(label) {
    if (elevationReadout) elevationReadout.textContent = label;
  }

  function updateShadowAndTransform(timeSec) {
    const targetLift = state.holding || state.dragging ? 1 : state.hovered ? 0.88 : 0;
    state.lift += (targetLift - state.lift) * 0.16;

    if (state.hovered && !state.dragging) {
      const swayX = Math.sin(timeSec * 1.9) * 4;
      const swayY = Math.cos(timeSec * 2.2) * 3;
      state.tx = state.pointerNx * HOVER_DRIFT + swayX;
      state.ty = state.pointerNy * (HOVER_DRIFT * 0.7) + swayY;
      state.trx = -state.pointerNy * MAX_TILT;
      state.try = state.pointerNx * MAX_TILT;
      state.trz = state.pointerNx * 3.8;
    } else if (!state.dragging) {
      state.tx = 0;
      state.ty = 0;
      state.trx = 0;
      state.try = 0;
      state.trz = 0;
    }

    const follow = state.dragging ? 0.32 : 0.15;
    state.x += (state.tx - state.x) * follow;
    state.y += (state.ty - state.y) * follow;
    state.rx += (state.trx - state.rx) * 0.16;
    state.ry += (state.try - state.ry) * 0.16;
    state.rz += (state.trz - state.rz) * 0.16;

    const lift = state.lift;
    const scale = 1 + (LIFT_SCALE - 1) * lift;
    const riseY = LIFT_Y * lift;

    gsap.set(card, {
      x: state.x,
      y: state.y + riseY,
      scale,
      rotationX: state.rx,
      rotationY: state.ry,
      rotation: state.rz,
      transformPerspective: 1000,
    });

    const sx = (-state.pointerNx * 14 + 6) * lift;
    const sy = 4 + SHADOW_OFFSET * lift;
    const blur = 8 + 46 * lift;
    const spread = -2 - 8 * lift;
    const ambientBlur = 4 + 18 * lift;
    card.style.boxShadow =
      `${sx.toFixed(1)}px ${sy.toFixed(1)}px ${blur.toFixed(1)}px ${spread.toFixed(1)}px rgba(24, 20, 15, ${(0.08 + 0.28 * lift).toFixed(3)}), ` +
      `0 ${(2 + 12 * lift).toFixed(1)}px ${ambientBlur.toFixed(1)}px rgba(24, 20, 15, ${(0.06 + 0.12 * lift).toFixed(3)})`;

    if (sheen) {
      sheen.style.opacity = (lift * 0.72).toFixed(3);
      sheen.style.transform = `translateX(${(state.pointerNx * 28).toFixed(1)}px)`;
    }

    const mm = Math.round(lift * 28);
    if (badge) {
      badge.textContent = lift > 0.15 ? `+${String(mm).padStart(2, '0')} mm` : '00 mm';
    }
    card.classList.toggle('is-lifted', lift > 0.2);
  }

  function updateNormalizedPointer(event) {
    const rect = card.getBoundingClientRect();
    state.pointerNx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
    state.pointerNy = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
  }

  card.addEventListener('pointerenter', (event) => {
    state.hovered = true;
    updateNormalizedPointer(event);
    setStatus('HOVER LIFT · +25 mm');
  });

  card.addEventListener('pointermove', (event) => {
    if (state.dragging) {
      const dx = event.clientX - state.startX;
      const dy = event.clientY - state.startY;
      const vx = dx - state.tx;
      const vy = dy - state.ty;
      state.tx = dx;
      state.ty = dy;
      state.trz = Math.max(-10, Math.min(10, vx * 0.35));
      state.trx = Math.max(-MAX_TILT, Math.min(MAX_TILT, -vy * 0.25));
      state.try = Math.max(-MAX_TILT, Math.min(MAX_TILT, vx * 0.25));
      state.pointerNx = Math.max(-1, Math.min(1, dx / 180));
      setStatus(`DRAGGING · +28 mm (${Math.round(dx)}, ${Math.round(dy)})`);
      return;
    }
    updateNormalizedPointer(event);
    if (state.hovered) {
      setStatus(`HOVER LIFT · +25 mm (${Math.round(state.pointerNx * 100)}%, ${Math.round(state.pointerNy * 100)}%)`);
    }
  });

  card.addEventListener('pointerleave', () => {
    if (state.dragging) return;
    state.hovered = false;
    state.holding = false;
    clearTimeout(state.holdTimer);
    setStatus('RESTING · 00 mm');
  });

  card.addEventListener('pointerdown', (event) => {
    card.setPointerCapture(event.pointerId);
    state.startX = event.clientX - state.tx;
    state.startY = event.clientY - state.ty;
    state.holdTimer = setTimeout(() => {
      state.holding = true;
      setStatus('HELD · +28 mm');
    }, HOLD_DELAY);
    state.dragging = true;
    state.holding = true;
    card.classList.add('is-dragging');
    setStatus('HELD · +28 mm');
  });

  function release(event) {
    if (!state.dragging) return;
    clearTimeout(state.holdTimer);
    state.dragging = false;
    state.holding = false;
    card.classList.remove('is-dragging');
    if (event.pointerId !== undefined && card.hasPointerCapture(event.pointerId)) {
      card.releasePointerCapture(event.pointerId);
    }
    setStatus(state.hovered ? 'HOVER LIFT · +25 mm' : 'RESTING · 00 mm');
  }

  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);

  return { update: updateShadowAndTransform };
}

const controllers = cards.map(attachLiftCard);

gsap.ticker.add((time) => {
  for (let i = 0; i < controllers.length; i++) {
    controllers[i].update(time);
  }
});
