/**
 * Throw physics. The card is a rigid body with velocity and exponential friction: released
 * with a fling it flies, bounces off the viewport walls with a squash-and-recover, tilts
 * with its own velocity and settles as the decay eats the speed. The demo throws the card
 * on a loop so the physics plays by itself; grabbing it and releasing throws it by hand.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FRICTION = 0.55; // exponential velocity decay per second
const RESTITUTION = 0.75; // share of speed kept after a wall bounce
const WALL_PAD = 8; // px between the card and the viewport edge
const THROW_EVERY = 2.7; // seconds between automatic throws
const THROW_SPEED = [850, 1350]; // px/s range of automatic throws
const IDLE_SPEED = 60; // below this the card counts as settled
const MAX_GRAB_SPEED = 2400; // px/s cap on a hand throw
const SQUASH = 0.16; // wall-hit deformation
const MAX_TILT = 14; // degrees of velocity tilt
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('.card');
const speedEl = document.querySelector('[data-speed]');
const throwsEl = document.querySelector('[data-throws]');
const wallsEl = document.querySelector('[data-walls]');

const CARD_W = 300;
const CARD_H = 392;
const pos = { x: (window.innerWidth - CARD_W) / 2, y: (window.innerHeight - CARD_H) / 2 };
const vel = { x: 0, y: 0 };
let rot = 0;
let thrown = 0;
let walls = 0;
let grabbing = false;
let samples = [];
let grabOffset = { x: 0, y: 0 };
let nextThrow = 0.45;

const squash = (axis) => {
  const from =
    axis === 'x'
      ? { scaleX: 1 - SQUASH, scaleY: 1 + SQUASH }
      : { scaleX: 1 + SQUASH, scaleY: 1 - SQUASH };
  gsap.fromTo(card, from, { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'elastic.out(1.1, 0.42)', overwrite: 'auto' });
};

function throwCard() {
  const speed = THROW_SPEED[0] + Math.random() * (THROW_SPEED[1] - THROW_SPEED[0]);
  const angle = Math.random() * Math.PI * 2;
  vel.x = Math.cos(angle) * speed;
  vel.y = Math.sin(angle) * speed;
  thrown += 1;
  throwsEl.textContent = String(thrown);
}

function integrate(dt) {
  const steps = Math.hypot(vel.x, vel.y) > 900 ? 3 : 2;
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    pos.x += vel.x * h;
    pos.y += vel.y * h;
    const maxX = window.innerWidth - CARD_W - WALL_PAD;
    const maxY = window.innerHeight - CARD_H - WALL_PAD;
    if (pos.x < WALL_PAD) {
      pos.x = WALL_PAD;
      vel.x = -vel.x * RESTITUTION;
      vel.y *= 0.96;
      walls += 1;
      squash('x');
    } else if (pos.x > maxX) {
      pos.x = maxX;
      vel.x = -vel.x * RESTITUTION;
      vel.y *= 0.96;
      walls += 1;
      squash('x');
    }
    if (pos.y < WALL_PAD) {
      pos.y = WALL_PAD;
      vel.y = -vel.y * RESTITUTION;
      vel.x *= 0.96;
      walls += 1;
      squash('y');
    } else if (pos.y > maxY) {
      pos.y = maxY;
      vel.y = -vel.y * RESTITUTION;
      vel.x *= 0.96;
      walls += 1;
      squash('y');
    }
  }
  wallsEl.textContent = String(walls);
  const decay = Math.exp(-FRICTION * dt);
  vel.x *= decay;
  vel.y *= decay;
}

let last = performance.now();

// Physics steps on a wall-clock timer: the headless compositor's rAF timestamps can repeat
// (half of all frames report a 0 ms delta), so elapsed time comes from performance.now()
// rather than the frame argument. The settle check reads the live speed each time, never a
// value captured before a throw may have set the velocity.
function step() {
  const now = performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const speed = () => Math.hypot(vel.x, vel.y);

  if (!grabbing) {
    nextThrow -= dt;
    if (nextThrow <= 0) {
      if (speed() < IDLE_SPEED) {
        throwCard();
        nextThrow = THROW_EVERY * (0.85 + Math.random() * 0.5);
      } else {
        nextThrow = 0.3;
      }
    }
    if (speed() > 0) integrate(dt);
    if (speed() < 6) {
      vel.x = 0;
      vel.y = 0;
    }
  }

  const tilt = gsap.utils.clamp(-MAX_TILT, MAX_TILT, vel.x * 0.012);
  rot += (tilt - rot) * Math.min(1, dt * 8);
  gsap.set(card, { x: pos.x, y: pos.y, rotation: rot });
  speedEl.textContent = String(Math.round(speed())).padStart(4, '0');
}

setInterval(step, 16);

card.addEventListener('pointerdown', (event) => {
  grabbing = true;
  card.classList.add('grabbed');
  card.setPointerCapture(event.pointerId);
  gsap.killTweensOf(card);
  samples = [{ t: performance.now(), x: event.clientX, y: event.clientY }];
  grabOffset = { x: event.clientX - pos.x, y: event.clientY - pos.y };
  gsap.to(card, { scale: 1.06, duration: 0.2 });
});

card.addEventListener('pointermove', (event) => {
  if (!grabbing) return;
  pos.x = gsap.utils.clamp(WALL_PAD, window.innerWidth - CARD_W - WALL_PAD, event.clientX - grabOffset.x);
  pos.y = gsap.utils.clamp(WALL_PAD, window.innerHeight - CARD_H - WALL_PAD, event.clientY - grabOffset.y);
  const last = samples[samples.length - 1];
  vel.x = (event.clientX - last.x) * 8;
  vel.y = (event.clientY - last.y) * 8;
  samples.push({ t: performance.now(), x: event.clientX, y: event.clientY });
  if (samples.length > 8) samples.shift();
});

function release() {
  if (!grabbing) return;
  grabbing = false;
  card.classList.remove('grabbed');
  gsap.to(card, { scale: 1, duration: 0.3 });
  const first = samples[0];
  const last = samples[samples.length - 1];
  const seconds = Math.max(0.016, (last.t - first.t) / 1000);
  let vx = (last.x - first.x) / seconds;
  let vy = (last.y - first.y) / seconds;
  const speed = Math.hypot(vx, vy);
  if (speed > MAX_GRAB_SPEED) {
    vx *= MAX_GRAB_SPEED / speed;
    vy *= MAX_GRAB_SPEED / speed;
  }
  vel.x = vx;
  vel.y = vy;
  if (Math.hypot(vel.x, vel.y) > 200) {
    thrown += 1;
    throwsEl.textContent = String(thrown);
  }
}

card.addEventListener('pointerup', release);
card.addEventListener('pointercancel', release);
