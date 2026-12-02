/**
 * Dot trail cursor: a lead dot eases after the pointer and sheds a dot every few pixels of
 * travel on a full-screen canvas. Each dot keeps a share of the pointer's speed, glides, shrinks
 * and fades over its life. When the pointer rests it keeps dropping slow embers, so the trail
 * never freezes. Over data-cursor="link" the lead dot swells; over data-cursor="quiet" the
 * dots shrink to keep reading text clear. The native cursor stays visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 9; // pointer travel in px between two trail dots
const LIFE = 1.8; // seconds a trail dot lives
const HOLD = 0.3; // share of its life a dot keeps full opacity before fading
const FADE_POWER = 1.6; // curve of the fade; higher keeps dots brighter for longer
const SHRINK = 0.55; // share of its radius a dot has lost by the end of its life
const MIN_RADIUS = 3; // px, dot radius at a slow pointer
const MAX_RADIUS = 8.5; // px, dot radius at a fast pointer
const SPEED_GROWTH = 0.004; // extra radius per px/s of pointer speed
const DRIFT = 0.12; // share of the pointer's velocity a dot keeps
const DRAG = 0.86; // velocity a dot keeps per frame at 60fps
const LEAD_SNAP = 0.05; // seconds; how quickly the lead dot closes on the pointer
const LEAD_RADIUS = 7; // px, lead dot at rest
const LINK_LEAD_RADIUS = 24; // px, lead dot over a link
const QUIET_SCALE = 0.45; // dot size over reading text
const REST_AFTER = 0.09; // seconds of stillness before embers start
const EMBER_EVERY = 0.1; // seconds between embers under a resting pointer
const EMBER_LIFE = 1.1; // seconds an ember lives
const EMBER_RADIUS = 2.6; // px
const EMBER_SPEED = 38; // px/s an ember drifts
const PRESS_BURST = 16; // dots thrown out by a click
const MAX_DOTS = 600; // oldest dots are dropped beyond this
const DOT_COLOR = '#ff3d1f';
const LEAD_COLOR = '#ff3d1f';
const LINK_COLOR = '#f5efe2';
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer && !reducedMotion) {
  const canvas = document.querySelector('.trail');
  const context = canvas.getContext('2d');
  const clamp = gsap.utils.clamp;
  const random = gsap.utils.random;

  let width = 0;
  let height = 0;
  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const dots = [];
  const pointer = { x: 0, y: 0, at: 0 };
  const lead = { x: 0, y: 0, r: LEAD_RADIUS };
  let last = null; // where the previous move event landed
  let travelled = 0; // px since the last dot
  let seen = false;
  let state = '';
  let emberClock = 0;

  const trailScale = () => (state === 'quiet' ? QUIET_SCALE : 1);

  const add = (x, y, radius, life, vx, vy, color = DOT_COLOR) => {
    if (dots.length >= MAX_DOTS) dots.shift();
    dots.push({ x, y, r: radius, life, age: 0, vx, vy, color });
  };

  /** A dot shed along the path, sized by how fast the pointer is moving. */
  const shed = (x, y, speed, dirX, dirY) => {
    const radius = clamp(MIN_RADIUS, MAX_RADIUS, MIN_RADIUS + speed * SPEED_GROWTH) * random(0.8, 1.15) * trailScale();
    add(x, y, radius, LIFE * random(0.8, 1.2), dirX * speed * DRIFT, dirY * speed * DRIFT);
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.at = event.timeStamp;
      if (!seen) {
        seen = true;
        lead.x = event.clientX;
        lead.y = event.clientY;
        last = { x: event.clientX, y: event.clientY };
      }
      const dx = event.clientX - last.x;
      const dy = event.clientY - last.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 400) {
        travelled += dist;
        const dirX = dx / dist;
        const dirY = dy / dist;
        while (travelled >= SPACING) {
          travelled -= SPACING;
          const back = (travelled / dist) * SPACING; // how far along the segment this dot sits
          shed(event.clientX - dirX * back, event.clientY - dirY * back, dist * 60, dirX, dirY);
        }
      } else {
        travelled = 0;
      }
      last = { x: event.clientX, y: event.clientY };
      state = event.target instanceof Element ? (event.target.closest('[data-cursor]')?.dataset.cursor ?? '') : '';
    },
    { passive: true },
  );

  // A click throws a ring of dots out from under the pointer.
  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || !seen) return;
    for (let i = 0; i < PRESS_BURST; i++) {
      const angle = (i / PRESS_BURST) * Math.PI * 2 + random(-0.2, 0.2);
      const speed = random(150, 290);
      add(pointer.x, pointer.y, random(2.5, 5), random(0.7, 1), Math.cos(angle) * speed, Math.sin(angle) * speed);
    }
  });

  const circle = (x, y, radius) => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  };

  gsap.ticker.add((_time, deltaMS) => {
    const dt = Math.min(deltaMS / 1000, 0.05);
    context.clearRect(0, 0, width, height);
    if (!seen) return;

    lead.x += (pointer.x - lead.x) * (1 - Math.exp(-dt / LEAD_SNAP));
    lead.y += (pointer.y - lead.y) * (1 - Math.exp(-dt / LEAD_SNAP));
    const goal = state === 'link' ? LINK_LEAD_RADIUS : LEAD_RADIUS;
    lead.r += (goal - lead.r) * (1 - Math.exp(-dt / 0.12));

    // Under a resting pointer the lead dot keeps dropping slow embers.
    if (state !== 'quiet' && performance.now() - pointer.at > REST_AFTER * 1000) {
      emberClock += dt;
      while (emberClock >= EMBER_EVERY) {
        emberClock -= EMBER_EVERY;
        const angle = random(0, Math.PI * 2);
        const speed = EMBER_SPEED * random(0.4, 1);
        add(lead.x, lead.y, EMBER_RADIUS * random(0.7, 1.3), EMBER_LIFE * random(0.7, 1.2), Math.cos(angle) * speed, Math.sin(angle) * speed);
      }
    } else {
      emberClock = 0;
    }

    const drag = Math.pow(DRAG, dt * 60);
    context.fillStyle = DOT_COLOR;
    for (let i = dots.length - 1; i >= 0; i--) {
      const dot = dots[i];
      dot.age += dt;
      if (dot.age >= dot.life) {
        dots.splice(i, 1);
        continue;
      }
      dot.x += dot.vx * dt;
      dot.y += dot.vy * dt;
      dot.vx *= drag;
      dot.vy *= drag;
      const t = dot.age / dot.life;
      context.globalAlpha = t < HOLD ? 1 : Math.pow(1 - (t - HOLD) / (1 - HOLD), FADE_POWER);
      circle(dot.x, dot.y, dot.r * (1 - SHRINK * t));
    }

    context.globalAlpha = 1;
    context.fillStyle = state === 'link' ? LINK_COLOR : LEAD_COLOR;
    circle(lead.x, lead.y, lead.r);
    if (state === 'link') {
      // Keep a trace of the trail colour inside the swollen lead dot.
      context.fillStyle = DOT_COLOR;
      circle(lead.x, lead.y, LEAD_RADIUS * 0.6);
    }
  });
}
