/**
 * Hover icon bounce: hovering an action tile launches its icon into a continuous squash-and-
 * stretch parabolic bounce cycle synced to wall-clock time, pairing elevation with a reactive
 * ground shadow, an impact ripple ring and subtle horizontal lean toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BOUNCE_HEIGHT = 54; // px peak vertical lift at the top of the bounce arc
const CYCLE_DURATION = 1.65; // seconds per full arc-and-impact bounce cycle
const SQUASH_X = 1.24; // horizontal expansion on floor impact
const SQUASH_Y = 0.76; // vertical compression on floor impact
const STRETCH_X = 0.88; // horizontal narrowing during rapid climb/drop
const STRETCH_Y = 1.15; // vertical stretch during rapid climb/drop
const LEAN_DEG = 11; // max rotational lean steered by pointer x inside the tile
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tiles = [...document.querySelectorAll('[data-bounce]')];

const state = tiles.map((tile) => ({
  tile,
  icon: tile.querySelector('[data-icon]'),
  shadow: tile.querySelector('[data-shadow]'),
  ring: tile.querySelector('[data-ring]'),
  elev: tile.querySelector('[data-elev]'),
  hovered: false,
  enterTime: 0,
  lean: 0,
  targetLean: 0,
  shiftX: 0,
  targetShiftX: 0,
}));

function evaluateBounce(elapsed) {
  const u = (elapsed % CYCLE_DURATION) / CYCLE_DURATION;
  let y = 0;
  let sx = 1;
  let sy = 1;
  let ringProgress = 0;

  if (u < 0.08) {
    // Brief anticipation push-off on the floor.
    const k = Math.sin((u / 0.08) * Math.PI);
    y = 6 * k;
    sx = 1 + (SQUASH_X - 1) * 0.65 * k;
    sy = 1 - (1 - SQUASH_Y) * 0.65 * k;
  } else if (u < 0.72) {
    // High parabolic arc peaking near u = 0.40 (t ~ 0.65s).
    const arc = (u - 0.08) / 0.64;
    const height = Math.sin(arc * Math.PI);
    const shaped = Math.pow(height, 0.82);
    y = -BOUNCE_HEIGHT * shaped;
    const velocity = Math.abs(Math.cos(arc * Math.PI));
    sx = 1 - (1 - STRETCH_X) * velocity;
    sy = 1 + (STRETCH_Y - 1) * velocity;
  } else if (u < 0.9) {
    // Floor contact squash and impact ring expansion.
    const hit = (u - 0.72) / 0.18;
    const squash = Math.sin(hit * Math.PI);
    y = 10 * squash;
    sx = 1 + (SQUASH_X - 1) * squash;
    sy = 1 - (1 - SQUASH_Y) * squash;
    ringProgress = hit;
  } else {
    // Short elastic settle hop before next cycle.
    const hop = (u - 0.9) / 0.1;
    const lift = Math.sin(hop * Math.PI);
    y = -12 * lift;
    sx = 1 - 0.05 * lift;
    sy = 1 + 0.06 * lift;
    ringProgress = Math.min(1, 0.85 + hop * 0.15);
  }

  return { y, sx, sy, ringProgress };
}

function applyPose(item, pose) {
  const scale = reduced ? 0.35 : 1;
  const y = pose.y * scale;
  const sx = 1 + (pose.sx - 1) * scale;
  const sy = 1 + (pose.sy - 1) * scale;
  const rot = item.lean * scale;
  const x = item.shiftX * scale;

  item.icon.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

  const liftRatio = Math.max(0, -y / BOUNCE_HEIGHT);
  const shadowScale = 1.05 - liftRatio * 0.56 + Math.max(0, y / 10) * 0.25;
  const shadowAlpha = 0.82 - liftRatio * 0.55;
  item.shadow.style.transform = `translateX(${(x * 0.65).toFixed(1)}px) scale(${shadowScale.toFixed(3)}, ${(0.85 + (1 - liftRatio) * 0.25).toFixed(3)})`;
  item.shadow.style.opacity = shadowAlpha.toFixed(3);

  if (pose.ringProgress > 0 && pose.ringProgress < 1) {
    const rScale = 0.65 + pose.ringProgress * 1.35;
    const rAlpha = (1 - pose.ringProgress) * 0.95;
    item.ring.style.transform = `translateX(${(x * 0.65).toFixed(1)}px) scale(${rScale.toFixed(3)})`;
    item.ring.style.opacity = rAlpha.toFixed(3);
  } else {
    item.ring.style.opacity = '0';
  }

  const liftPx = Math.max(0, Math.round(-y));
  item.elev.textContent = `+${String(liftPx).padStart(2, '0')}px`;
}

function updatePointer(item, event) {
  const rect = item.tile.getBoundingClientRect();
  const nx = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / Math.max(1, rect.width));
  item.targetLean = (nx - 0.5) * LEAN_DEG * 2;
  item.targetShiftX = (nx - 0.5) * 26;
}

state.forEach((item) => {
  item.tile.addEventListener('pointerenter', (event) => {
    gsap.killTweensOf([item.icon, item.shadow, item.ring]);
    item.hovered = true;
    item.enterTime = performance.now() / 1000;
    item.tile.classList.add('is-hot');
    updatePointer(item, event);
  });

  item.tile.addEventListener('pointermove', (event) => {
    if (!item.hovered) return;
    updatePointer(item, event);
  });

  item.tile.addEventListener('pointerleave', () => {
    item.hovered = false;
    item.tile.classList.remove('is-hot');
    item.elev.textContent = '+00px';
    gsap.to(item.icon, {
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      duration: 0.5,
      ease: 'elastic.out(1, 0.55)',
    });
    gsap.to(item.shadow, { x: 0, scaleX: 1, scaleY: 1, opacity: 0.72, duration: 0.4, ease: 'power2.out' });
    gsap.to(item.ring, { opacity: 0, duration: 0.25 });
  });
});

function frame(nowMs) {
  const now = nowMs / 1000;
  state.forEach((item) => {
    if (!item.hovered) return;
    item.lean += (item.targetLean - item.lean) * 0.16;
    item.shiftX += (item.targetShiftX - item.shiftX) * 0.16;
    const pose = evaluateBounce(Math.max(0, now - item.enterTime));
    applyPose(item, pose);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
