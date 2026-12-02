/**
 * Toasts thrown in with ballistic arc physics, velocity-coupled rotation, landing bounce,
 * and stack recoil. Physics is integrated in fixed wall-clock sub-steps so motion remains
 * deterministic at any frame rate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT_DURATION = 0.78; // seconds for the ballistic throw arc to reach the slot
const LAUNCH_X = 320; // horizontal throw offset from the right edge (px)
const LAUNCH_Y = 230; // vertical launch offset below the target slot (px)
const ARC_HEIGHT = 175; // peak lift above the straight line during the throw (px)
const LAUNCH_TILT = -22; // initial angular tilt in degrees while entering
const SPRING_K = 260; // landing spring stiffness
const SPRING_DAMP = 14; // landing spring damping (lower = bouncier overshoot)
const SLOT_GAP = 86; // vertical spacing between stacked toasts (px)
const MAX_TOASTS = 4; // maximum simultaneous cards kept in the stack
// ---------------------------------------------------------------------------------------------

const EVENTS = [
  { kind: 'deploy', badge: 'OK', title: 'Build #419 promoted to prod', sub: 'Zero-downtime swap completed across 14 edge nodes', tag: '38.4s' },
  { kind: 'edge', badge: 'CD', title: 'CDN edge cache invalidated', sub: 'Purged 1,284 static assets in Tokyo, Frankfurt & NYC', tag: '142ms' },
  { kind: 'check', badge: 'QA', title: 'Canary health check passed', sub: 'P99 response held at 24ms over 10k synthetic probes', tag: '99.9%' },
  { kind: 'deploy', badge: 'DB', title: 'Read replica synced', sub: 'Schema migration 084 replicated with 0ms lag', tag: 'SYNC' },
  { kind: 'edge', badge: 'TL', title: 'TLS certificate renewed', sub: 'Wildcard edge cert rotated for *.meridian.app', tag: '90d' },
];

const stackEl = document.querySelector('[data-stack]');
const triggerBtn = document.querySelector('[data-throw]');

let nextEvent = 0;
let firstClick = true;
const toasts = [];

function createToastElement(data) {
  const el = document.createElement('article');
  el.className = 'toast';
  el.innerHTML = `
    <div class="toast-icon ${data.kind}">${data.badge}</div>
    <div>
      <h2 class="toast-title">${data.title}</h2>
      <p class="toast-sub">${data.sub}</p>
    </div>
    <span class="toast-tag">${data.tag}</span>
  `;
  return el;
}

function attachDrag(item) {
  let startX = 0;
  let lastX = 0;
  let lastT = 0;
  let dragVx = 0;

  item.el.addEventListener('pointerdown', (e) => {
    item.dragging = true;
    startX = e.clientX;
    lastX = e.clientX;
    lastT = performance.now();
    dragVx = 0;
    item.el.setPointerCapture(e.pointerId);
  });

  item.el.addEventListener('pointermove', (e) => {
    if (!item.dragging) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastT) / 1000);
    dragVx = (e.clientX - lastX) / dt;
    lastX = e.clientX;
    lastT = now;
    item.x = e.clientX - startX;
    item.rot = Math.max(-18, Math.min(18, item.x * 0.08));
  });

  item.el.addEventListener('pointerup', () => {
    if (!item.dragging) return;
    item.dragging = false;
    if (Math.abs(item.x) > 95 || Math.abs(dragVx) > 520) {
      item.dismissed = true;
      item.vx = dragVx || (item.x >= 0 ? 900 : -900);
      item.vy = -180;
    }
  });
}

function spawnToast(thrown = true) {
  const data = EVENTS[nextEvent % EVENTS.length];
  nextEvent++;

  const el = createToastElement(data);
  stackEl.prepend(el);

  const now = performance.now() / 1000;
  const item = {
    el,
    thrown,
    born: now,
    landed: !thrown,
    dragging: false,
    dismissed: false,
    x: thrown ? LAUNCH_X : 0,
    y: thrown ? LAUNCH_Y : 0,
    vx: 0,
    vy: 0,
    rot: thrown ? LAUNCH_TILT : 0,
    vrot: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: thrown ? 0 : 1,
    targetY: 0,
  };

  toasts.unshift(item);
  attachDrag(item);

  // Give existing cards an impact recoil downward as the new toast claims slot 0.
  toasts.forEach((t, i) => {
    t.targetY = i * SLOT_GAP;
    if (i > 0 && thrown) {
      t.vy += 190 / i;
      t.vrot += (i % 2 === 0 ? 1 : -1) * 14;
    }
  });

  while (toasts.length > MAX_TOASTS) {
    const old = toasts.pop();
    old.el.remove();
  }
}

// Seed one calm resting toast on load.
spawnToast(false);

triggerBtn.addEventListener('click', () => {
  gsap.fromTo(triggerBtn, { scale: 0.96 }, { scale: 1, duration: 0.35, ease: 'back.out(2.4)' });
  spawnToast(true);
  // On the first click, follow with a second chained release event so the throw-and-recoil stack plays out clearly.
  if (firstClick) {
    firstClick = false;
    setTimeout(() => spawnToast(true), 760);
  }
});

let prevTime = performance.now() / 1000;

function tick(ms) {
  const now = ms / 1000;
  const elapsed = Math.min(0.18, Math.max(0.001, now - prevTime));
  prevTime = now;

  // Fixed sub-steps keep spring & throw integration crisp even under slow frame rates.
  const subStep = 1 / 120;
  const steps = Math.max(1, Math.ceil(elapsed / subStep));
  const dt = elapsed / steps;

  for (let i = toasts.length - 1; i >= 0; i--) {
    const t = toasts[i];

    if (t.dismissed) {
      for (let s = 0; s < steps; s++) {
        t.vy += 1400 * dt;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.rot += t.vx * 0.04 * dt;
      }
      t.opacity = Math.max(0, t.opacity - elapsed * 2.4);
      if (t.opacity <= 0.01) {
        t.el.remove();
        toasts.splice(i, 1);
        toasts.forEach((rem, idx) => { rem.targetY = idx * SLOT_GAP; });
        continue;
      }
    } else if (!t.landed) {
      const u = Math.min(1, (now - t.born) / FLIGHT_DURATION);
      // Ease-out horizontal glide paired with a parabolic vertical arc.
      const easeX = 1 - Math.pow(1 - u, 2.35);
      const easeY = 1 - Math.pow(1 - u, 2.1);
      const lift = Math.sin(u * Math.PI) * ARC_HEIGHT;

      t.x = LAUNCH_X * (1 - easeX);
      t.y = t.targetY + LAUNCH_Y * (1 - easeY) - lift;
      t.rot = LAUNCH_TILT * (1 - u) + Math.cos(u * Math.PI) * 9;
      t.opacity = Math.min(1, u * 4.5);

      const altitude = Math.max(0, lift / ARC_HEIGHT);
      t.scaleX = 1 + altitude * 0.04;
      t.scaleY = 1 + altitude * 0.04;

      if (u >= 1) {
        t.landed = true;
        t.vx = -220;
        t.vy = 290;
        t.vrot = 68;
        t.scaleX = 1.045;
        t.scaleY = 0.92;
      }
    } else if (!t.dragging) {
      for (let s = 0; s < steps; s++) {
        const ax = -SPRING_K * t.x - SPRING_DAMP * t.vx;
        const ay = -SPRING_K * (t.y - t.targetY) - SPRING_DAMP * t.vy;
        const arot = -SPRING_K * 0.85 * t.rot - SPRING_DAMP * 0.9 * t.vrot;
        t.vx += ax * dt;
        t.vy += ay * dt;
        t.vrot += arot * dt;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.rot += t.vrot * dt;
        t.scaleX += (1 - t.scaleX) * 14 * dt;
        t.scaleY += (1 - t.scaleY) * 14 * dt;
      }
      t.opacity = 1;
    }

    const elevation = !t.landed ? 26 : Math.min(22, 10 + Math.abs(t.vy) * 0.02);
    t.el.style.opacity = t.opacity.toFixed(3);
    t.el.style.zIndex = String(20 - i);
    t.el.style.boxShadow = `0 ${elevation.toFixed(1)}px ${(elevation * 1.8).toFixed(1)}px rgba(23, 22, 19, ${(!t.landed ? 0.18 : 0.09).toFixed(2)})`;
    t.el.style.transform = `translate3d(${t.x.toFixed(2)}px, ${t.y.toFixed(2)}px, 0) rotate(${t.rot.toFixed(2)}deg) scale(${t.scaleX.toFixed(3)}, ${t.scaleY.toFixed(3)})`;
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
