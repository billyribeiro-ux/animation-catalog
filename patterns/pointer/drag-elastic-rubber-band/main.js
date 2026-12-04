/**
 * Elastic rubber band tether. While held, the bob is welded to the pointer — but
 * past the band's natural length the tether resists: the bob follows only part
 * of the extra pull, never all of it, and the band draws taut with a fine
 * vibration. On release a damped spring drives the bob home so it overshoots
 * and oscillates like real elastic. The band is an SVG quadratic curve rebuilt
 * every frame from the anchor and bob positions, sagging when slack.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NATURAL = 170;     // px: band length with no tension (the dashed guide ring)
const RESIST = 0.45;     // share of the extra pull the bob actually follows
const MAX_STRETCH = 420; // px of pull past NATURAL the band tolerates
const SPRING_K = 120;    // release spring stiffness (1/s²)
const SPRING_C = 7;      // release spring damping; lower means more overshoot
const SAG = 0.4;         // px of downward sag per px of slack
const WOBBLE = 21;       // Hz of the taut-band vibration
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const guide = document.querySelector('[data-guide]');
const anchorG = document.querySelector('[data-anchor]');
const bandOuter = document.querySelector('[data-band]');
const bandInner = document.querySelector('[data-band-inner]');
const bob = document.querySelector('[data-bob]');
const stretchOut = document.querySelector('[data-stretch]');
const forceOut = document.querySelector('[data-force]');
const stateOut = document.querySelector('[data-state]');

const anchor = { x: 0, y: 0 };
const rest = { x: 0, y: 0 };
const body = { x: 0, y: 0, vx: 0, vy: 0 };
let held = false;
let springing = false;
let lastPX = 0;
let lastPY = 0;
let lastMoveAt = 0;

function measure() {
  anchor.x = window.innerWidth * 0.5;
  anchor.y = window.innerHeight * 0.46;
  rest.x = anchor.x + 150;
  rest.y = anchor.y + 40;
  guide.setAttribute('cx', anchor.x.toFixed(1));
  guide.setAttribute('cy', anchor.y.toFixed(1));
  guide.setAttribute('r', String(NATURAL));
  anchorG.setAttribute('transform', `translate(${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)})`);
  if (!held && !springing) {
    body.x = rest.x;
    body.y = rest.y;
  }
}
measure();
new ResizeObserver(measure).observe(stage);

bob.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  held = true;
  springing = false;
  body.vx = 0;
  body.vy = 0;
  lastPX = event.clientX;
  lastPY = event.clientY;
  lastMoveAt = event.timeStamp;
  bob.classList.add('is-held');
  stateOut.textContent = 'held';
  follow(event.clientX, event.clientY);
});

function follow(px, py) {
  const dx = px - anchor.x;
  const dy = py - anchor.y;
  const d = Math.hypot(dx, dy) || 0.001;
  // Slack: the bob rides the pointer freely. Tension: it only follows RESIST of
  // the extra pull, hard-capped at NATURAL + MAX_STRETCH.
  const r = d <= NATURAL ? d : NATURAL + Math.min(d - NATURAL, MAX_STRETCH) * RESIST;
  body.x = anchor.x + (dx / d) * r;
  body.y = anchor.y + (dy / d) * r;
}

window.addEventListener('pointermove', (event) => {
  if (!held) return;
  const dt = Math.max(0.004, (event.timeStamp - lastMoveAt) / 1000);
  lastMoveAt = event.timeStamp;
  follow(event.clientX, event.clientY);
  const ivx = (event.clientX - lastPX) / dt;
  const ivy = (event.clientY - lastPY) / dt;
  body.vx += (ivx - body.vx) * 0.4;
  body.vy += (ivy - body.vy) * 0.4;
  lastPX = event.clientX;
  lastPY = event.clientY;
});

function endDrag() {
  if (!held) return;
  held = false;
  bob.classList.remove('is-held');
  springing = true;
  body.vx *= 0.55;
  body.vy *= 0.55;
  stateOut.textContent = 'snapping';
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
window.addEventListener('blur', endDrag);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (springing) {
    const h = dt / 2; // two sub-steps keep the stiff spring stable
    for (let step = 0; step < 2; step++) {
      const ax = -SPRING_K * (body.x - rest.x) - SPRING_C * body.vx;
      const ay = -SPRING_K * (body.y - rest.y) - SPRING_C * body.vy;
      body.vx += ax * h;
      body.vy += ay * h;
      body.x += body.vx * h;
      body.y += body.vy * h;
    }
    if (Math.hypot(body.x - rest.x, body.y - rest.y) < 0.5 && Math.hypot(body.vx, body.vy) < 4) {
      body.x = rest.x;
      body.y = rest.y;
      body.vx = 0;
      body.vy = 0;
      springing = false;
      stateOut.textContent = 'resting';
    }
  }

  const ddx = body.x - anchor.x;
  const ddy = body.y - anchor.y;
  const dist = Math.hypot(ddx, ddy) || 0.001;
  const ux = ddx / dist;
  const uy = ddy / dist;
  const slack = Math.max(0, NATURAL - dist);
  const stretch = Math.max(0, dist - NATURAL);
  const speed = Math.hypot(body.vx, body.vy);

  // Control point: sag downward when slack, buzz perpendicular when taut.
  let midX = anchor.x + ddx / 2;
  let midY = anchor.y + ddy / 2 + Math.min(26, slack * SAG);
  const tautWobble =
    held && stretch > 6
      ? Math.sin((now * WOBBLE * Math.PI * 2) / 1000) * Math.min(3, stretch * 0.015)
      : 0;
  const springWobble = springing ? Math.sin(now * 0.045) * Math.min(4, speed * 0.02) : 0;
  const wobble = tautWobble + springWobble;
  midX += -uy * wobble;
  midY += ux * wobble;
  const d = `M ${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${body.x.toFixed(1)} ${body.y.toFixed(1)}`;
  bandOuter.setAttribute('d', d);
  bandInner.setAttribute('d', d);

  bob.style.transform = `translate3d(${body.x.toFixed(2)}px, ${body.y.toFixed(2)}px, 0)`;
  stretchOut.textContent = String(Math.round(stretch * 1.5)).padStart(3, '0');
  forceOut.textContent = (stretch * 0.028).toFixed(1);
  if (held && stateOut.textContent !== 'held') stateOut.textContent = 'held';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
