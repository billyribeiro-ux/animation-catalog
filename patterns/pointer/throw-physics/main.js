/**
 * Throw physics: grab and flick discs inside a bounded chamber using GSAP Physics2DPlugin
 * with gravity, friction and wall ricochet. Hovering the chamber launches a burst of throws.
 */
import gsap from 'gsap';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';

gsap.registerPlugin(Physics2DPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 520; // px/s^2 downward pull
const FRICTION = 0.018; // air/surface drag inside Physics2D
const BOUNCE = 0.78; // velocity retained on wall impact
const PUCK_SIZE = 96; // px diameter of each disc
const DEMO_BURST_SPEED = 680; // px/s launch speed for the hover burst
// ---------------------------------------------------------------------------------------------

const arena = document.querySelector('[data-arena]');
const pucks = [...arena.querySelectorAll('[data-puck]')];
const activeTweens = new Map();

function bounds() {
  return {
    w: Math.max(PUCK_SIZE, arena.clientWidth - PUCK_SIZE),
    h: Math.max(PUCK_SIZE, arena.clientHeight - PUCK_SIZE),
  };
}

function placeInitial() {
  const { w, h } = bounds();
  pucks.forEach((puck, i) => {
    const x = ((i + 0.5) / pucks.length) * w;
    const y = h * (i % 2 === 0 ? 0.34 : 0.62);
    gsap.set(puck, { x, y, rotation: 0 });
  });
}

function launch(puck, vx, vy, depth = 0) {
  const prev = activeTweens.get(puck);
  if (prev) prev.kill();

  const speed = Math.hypot(vx, vy);
  if (speed < 35 || depth > 10) return;

  const angle = (Math.atan2(vy, vx) * 180) / Math.PI;
  let lastX = Number(gsap.getProperty(puck, 'x'));
  let lastY = Number(gsap.getProperty(puck, 'y'));
  let lastT = performance.now();

  const tween = gsap.to(puck, {
    duration: 3.2,
    rotation: `+=${vx * 0.35}`,
    physics2D: {
      velocity: speed,
      angle,
      gravity: GRAVITY,
      friction: FRICTION,
    },
    onUpdate() {
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastT) / 1000);
      const x = Number(gsap.getProperty(puck, 'x'));
      const y = Number(gsap.getProperty(puck, 'y'));
      const curVx = (x - lastX) / dt;
      const curVy = (y - lastY) / dt;
      lastX = x;
      lastY = y;
      lastT = now;

      const { w, h } = bounds();
      let hit = false;
      let nx = x;
      let ny = y;
      let nvx = curVx;
      let nvy = curVy;

      if (x <= 0) {
        nx = 0;
        nvx = Math.abs(curVx) * BOUNCE;
        hit = true;
      } else if (x >= w) {
        nx = w;
        nvx = -Math.abs(curVx) * BOUNCE;
        hit = true;
      }
      if (y <= 0) {
        ny = 0;
        nvy = Math.abs(curVy) * BOUNCE;
        hit = true;
      } else if (y >= h) {
        ny = h;
        nvy = -Math.abs(curVy) * BOUNCE;
        hit = true;
      }

      if (hit) {
        gsap.set(puck, { x: nx, y: ny });
        launch(puck, nvx, nvy, depth + 1);
      }
    },
  });

  activeTweens.set(puck, tween);
}

pucks.forEach((puck) => {
  let down = false;
  let startX = 0;
  let startY = 0;
  let ox = 0;
  let oy = 0;
  let vx = 0;
  let vy = 0;
  let lastT = 0;

  puck.addEventListener('pointerdown', (event) => {
    const prev = activeTweens.get(puck);
    if (prev) prev.kill();
    down = true;
    puck.setPointerCapture(event.pointerId);
    startX = event.clientX;
    startY = event.clientY;
    ox = Number(gsap.getProperty(puck, 'x'));
    oy = Number(gsap.getProperty(puck, 'y'));
    vx = 0;
    vy = 0;
    lastT = performance.now();
  });

  puck.addEventListener('pointermove', (event) => {
    if (!down) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastT) / 1000);
    const { w, h } = bounds();
    const nx = Math.max(0, Math.min(w, ox + (event.clientX - startX)));
    const ny = Math.max(0, Math.min(h, oy + (event.clientY - startY)));
    const prevX = Number(gsap.getProperty(puck, 'x'));
    const prevY = Number(gsap.getProperty(puck, 'y'));
    vx = (nx - prevX) / dt;
    vy = (ny - prevY) / dt;
    lastT = now;
    gsap.set(puck, { x: nx, y: ny });
  });

  puck.addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    launch(puck, vx, vy);
  });
});

let burstRan = false;
arena.addEventListener('pointerenter', () => {
  if (burstRan) return;
  burstRan = true;
  const angles = [-65, -40, -125, -25, -145, -80];
  pucks.forEach((puck, i) => {
    const rad = (angles[i % angles.length] * Math.PI) / 180;
    const speed = DEMO_BURST_SPEED * (0.82 + (i % 3) * 0.16);
    launch(puck, Math.cos(rad) * speed, Math.sin(rad) * speed);
  });
});

placeInitial();
window.addEventListener('resize', placeInitial);
