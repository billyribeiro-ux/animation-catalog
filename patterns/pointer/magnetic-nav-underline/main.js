/**
 * Magnetic Nav Underline.
 * Dual-edge spring dynamics drive the leading and trailing edges of a glowing underline at
 * slightly staggered stiffnesses, so it stretches organically toward whichever navigation
 * link the pointer approaches and snaps elastically beneath its label.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LEAD_STIFFNESS = 195; // spring stiffness of the edge moving toward the target
const TRAIL_STIFFNESS = 92; // trailing edge lags behind, creating elastic stretch
const DAMPING = 16.5; // spring damping controlling elastic overshoot
const MAGNETIC_PULL = 14; // horizontal magnetic drift of the underline toward pointer (px)
const LABEL_PULL = 7; // subtle magnetic translation on hovered nav labels (px)
const PAD_X = 14; // extra glow width beyond the text label on each side (px)
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-nav]');
const links = [...document.querySelectorAll('[data-link]')];
const bar = document.querySelector('[data-bar]');
const glow = document.querySelector('[data-glow]');
const titleEl = document.querySelector('.context-title');
const copyEl = document.querySelector('.context-copy');
const activeNameEl = document.querySelector('[data-active-name]');
const spanReadout = document.querySelector('[data-span-readout]');

let activeIndex = 0;
let metrics = [];
let hoverActive = false;
let pointerX = 0;
let pointerY = 0;

// Left and right edges of the underline are simulated independently for fluid stretching.
const edge = {
  left: 0,
  right: 120,
  vLeft: 0,
  vRight: 0,
  tLeft: 0,
  tRight: 120,
};

const labelOffset = links.map(() => ({ x: 0, y: 0, tx: 0, ty: 0 }));

function measure() {
  const navRect = nav.getBoundingClientRect();
  metrics = links.map((link) => {
    const label = link.querySelector('.label');
    const r = label.getBoundingClientRect();
    const cell = link.getBoundingClientRect();
    return {
      left: r.left - navRect.left - PAD_X,
      right: r.right - navRect.left + PAD_X,
      cx: cell.left - navRect.left + cell.width * 0.5,
      cy: cell.top - navRect.top + cell.height * 0.5,
      width: cell.width,
    };
  });
  setTargetIndex(activeIndex, !hoverActive);
}

function setTargetIndex(index, snapImmediately = false) {
  activeIndex = index;
  const m = metrics[index];
  if (!m) return;

  links.forEach((el, i) => el.classList.toggle('is-active', i === index));
  const link = links[index];
  titleEl.textContent = link.dataset.title;
  copyEl.textContent = link.dataset.copy;
  activeNameEl.textContent = `${String(index + 1).padStart(2, '0')} · ${link.querySelector('.label').textContent.toUpperCase()}`;

  edge.tLeft = m.left;
  edge.tRight = m.right;
  if (snapImmediately) {
    edge.left = m.left;
    edge.right = m.right;
    edge.vLeft = 0;
    edge.vRight = 0;
    paint();
  }
}

function findNearestIndex(localX) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < metrics.length; i++) {
    const d = Math.abs(localX - metrics[i].cx);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

function onPointer(e) {
  const navRect = nav.getBoundingClientRect();
  pointerX = e.clientX - navRect.left;
  pointerY = e.clientY - navRect.top;
  hoverActive = true;

  const nearest = findNearestIndex(pointerX);
  if (nearest !== activeIndex) {
    setTargetIndex(nearest, false);
  }
}

nav.addEventListener('pointerenter', onPointer);
nav.addEventListener('pointermove', onPointer);
nav.addEventListener('pointerleave', () => {
  hoverActive = false;
  labelOffset.forEach((o) => {
    o.tx = 0;
    o.ty = 0;
  });
});

links.forEach((link, idx) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    setTargetIndex(idx, false);
  });
});

function stepPhysics(dt) {
  const m = metrics[activeIndex];
  if (!m) return;

  let pullX = 0;
  if (hoverActive) {
    const norm = Math.max(-1, Math.min(1, (pointerX - m.cx) / (m.width * 0.55)));
    pullX = norm * MAGNETIC_PULL;
  }

  const desiredLeft = m.left + pullX;
  const desiredRight = m.right + pullX;
  const movingRight = desiredRight > edge.right;

  // Leading edge pulls with higher stiffness than trailing edge -> fluid elastic stretch.
  const kLeft = movingRight ? TRAIL_STIFFNESS : LEAD_STIFFNESS;
  const kRight = movingRight ? LEAD_STIFFNESS : TRAIL_STIFFNESS;

  const fLeft = (desiredLeft - edge.left) * kLeft - edge.vLeft * DAMPING;
  const fRight = (desiredRight - edge.right) * kRight - edge.vRight * DAMPING;

  edge.vLeft += fLeft * dt;
  edge.vRight += fRight * dt;
  edge.left += edge.vLeft * dt;
  edge.right += edge.vRight * dt;

  // Magnetic label drift
  for (let i = 0; i < links.length; i++) {
    const o = labelOffset[i];
    if (hoverActive && i === activeIndex) {
      const lm = metrics[i];
      const dx = Math.max(-1, Math.min(1, (pointerX - lm.cx) / (lm.width * 0.5)));
      const dy = Math.max(-1, Math.min(1, (pointerY - lm.cy) / 60));
      o.tx = dx * LABEL_PULL;
      o.ty = dy * (LABEL_PULL * 0.65);
    } else {
      o.tx = 0;
      o.ty = 0;
    }
    const lerp = Math.min(1, dt * 12);
    o.x += (o.tx - o.x) * lerp;
    o.y += (o.ty - o.y) * lerp;
  }
}

function paint() {
  const left = Math.min(edge.left, edge.right - 24);
  const width = Math.max(24, edge.right - left);
  const stretch = Math.abs(edge.vRight - edge.vLeft) * 0.0004;

  bar.style.transform = `translate3d(${left.toFixed(1)}px, 0, 0) scaleY(${(1 + Math.min(0.45, stretch)).toFixed(3)})`;
  bar.style.width = `${width.toFixed(1)}px`;

  const glowPad = 24;
  glow.style.transform = `translate3d(${(left - glowPad).toFixed(1)}px, 0, 0)`;
  glow.style.width = `${(width + glowPad * 2).toFixed(1)}px`;

  for (let i = 0; i < links.length; i++) {
    const label = links[i].querySelector('.label');
    label.style.transform = `translate3d(${labelOffset[i].x.toFixed(2)}px, ${labelOffset[i].y.toFixed(2)}px, 0)`;
  }

  spanReadout.textContent = `SPAN ${Math.round(width)} PX · MAGNETIC SNAP`;
}

document.fonts.ready.then(measure);
new ResizeObserver(measure).observe(nav);
measure();

gsap.ticker.add((_, deltaMs) => {
  let remaining = Math.min(0.18, Math.max(0.001, deltaMs / 1000));
  while (remaining > 0) {
    const step = Math.min(remaining, 1 / 120);
    stepPhysics(step);
    remaining -= step;
  }
  paint();
});
