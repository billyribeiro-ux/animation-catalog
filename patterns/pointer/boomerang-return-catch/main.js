/**
 * Boomerang throw and catch. The first pointer movement over the field is the flick: the
 * plywood round leaves the thrower's hand on a wide elliptical circuit — fast off the arm,
 * floating over the apex, banking edge-on, swooping home low — auto-rotating all the way,
 * then snapping back into the hand with a flash. After a short hold it throws again on its
 * own, so the circuit keeps running without input; a person can also flick again to re-throw.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT = 1.9;       // seconds airborne, hand to hand
const HOLD = 1.1;         // seconds the catch pose holds before the next throw
const ARC = { cx: 606, cy: 428, a: 350, b: 185 }; // the elliptical circuit
const PARK = { x: 256, y: 428 }; // the thrower's hand
// flight fraction -> circuit fraction: launch, then float up to the apex, swoop home low
const ARC_KEYS = [
  [0, 0],
  [0.45, 0.25],
  [0.84, 0.92],
  [1, 1],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const boom = document.querySelector('[data-boom]');
const armWrap = document.querySelector('[data-thrower]');
const flash = document.querySelector('[data-flash]');
const trailDots = [...document.querySelectorAll('[data-trail] i')];
const throwsEl = document.querySelector('[data-throws]');
const returnsEl = document.querySelector('[data-returns]');

const history = [];
let phase = 'held'; // held -> flight -> caught -> flight ...
let t = 0;
let throws = 0;
let returns = 0;
let armDownAt = 0;

const posAt = (u) => {
  const ang = Math.PI + u * Math.PI * 2;
  return { x: ARC.cx + ARC.a * Math.cos(ang), y: ARC.cy + ARC.b * Math.sin(ang) };
};
const ease = (u) => {
  for (let i = 1; i < ARC_KEYS.length; i++) {
    if (u <= ARC_KEYS[i][0]) {
      const [u0, e0] = ARC_KEYS[i - 1];
      const [u1, e1] = ARC_KEYS[i];
      const k = (u - u0) / (u1 - u0);
      return e0 + (e1 - e0) * (k * k * (3 - 2 * k));
    }
  }
  return 1;
};

function parkBoom() {
  boom.style.transform = `translate(${PARK.x}px, ${PARK.y}px) rotate(18deg)`;
}
parkBoom();

function throwNow() {
  phase = 'flight';
  t = 0;
  throws += 1;
  throwsEl.textContent = String(throws).padStart(2, '0');
  armWrap.classList.add('up');
  armDownAt = t + 0.32;
}

window.addEventListener('pointermove', () => {
  if (phase === 'held') throwNow();
});
window.addEventListener('pointerdown', () => {
  if (phase === 'held') throwNow();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (phase === 'flight') {
    t += dt;
    if (armDownAt && t > armDownAt) {
      armWrap.classList.remove('up');
      armDownAt = 0;
    }
    const u = Math.min(1, t / FLIGHT);
    const ue = ease(u);
    const p = posAt(ue);
    const q = posAt(Math.min(1, ue + 0.012));
    const tangent = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
    const rot = tangent + 70 + ue * 560;
    const bank = 0.5 + 0.5 * Math.cos(ue * Math.PI * 2);
    boom.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scaleX(${bank.toFixed(2)})`;

    history.unshift({ x: p.x, y: p.y });
    if (history.length > 20) history.pop();
    trailDots.forEach((dot, i) => {
      const h = history[(i + 1) * 2];
      if (!h) {
        dot.style.opacity = '0';
        return;
      }
      dot.style.transform = `translate(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px)`;
      dot.style.opacity = (0.6 * (1 - i / trailDots.length)).toFixed(2);
    });

    if (u >= 1) {
      phase = 'caught';
      t = 0;
      returns += 1;
      returnsEl.textContent = String(returns).padStart(2, '0');
      parkBoom();
      armWrap.classList.add('up');
      armDownAt = t + 0.3;
    }
  } else if (phase === 'caught') {
    t += dt;
    if (armDownAt && t > armDownAt) {
      armWrap.classList.remove('up');
      armDownAt = 0;
    }
    const f = Math.max(0, 1 - t / 0.7);
    flash.style.left = `${PARK.x}px`;
    flash.style.top = `${PARK.y}px`;
    flash.style.opacity = f.toFixed(2);
    flash.style.transform = `scale(${(0.55 + (1 - f) * 0.8).toFixed(2)})`;
    trailDots.forEach((dot, i) => {
      dot.style.opacity = Math.max(0, (0.6 * (1 - i / trailDots.length)) - t * 0.8).toFixed(2);
    });
    if (t > HOLD) {
      flash.style.opacity = '0';
      history.length = 0;
      throwNow();
    }
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
