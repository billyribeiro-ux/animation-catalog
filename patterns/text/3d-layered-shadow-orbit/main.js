/**
 * Circular shadow stack behind bold display letters. Copies of the word ride a ring in the
 * x/z plane behind it: each frame the ring advances, every copy's depth and horizontal swing
 * come from its angle on the circle, so echoes swell, darken and sharpen as they swing near,
 * then shrink and fade behind. A gentle tilt on the whole stack adds camera drift.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'Orbit';
const COPY_COUNT = 7; // echoes on the ring
const ORBIT_SPEED = 26; // degrees per second the ring turns
const RING_RADIUS = 210; // px of horizontal swing either side of the word
const DEPTH_NEAR = 70; // px behind the word at the nearest point of the ring
const DEPTH_FAR = 530; // px behind the word at the far point of the ring
const BOB = 16; // px of vertical wander per echo
const TILT = 7; // degrees of yaw drift on the whole stack
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const word = document.querySelector('[data-word]');
const phaseReadout = document.querySelector('[data-phase]');
const DEG = Math.PI / 180;

const shadows = [];
for (let i = 0; i < COPY_COUNT; i++) {
  const el = document.createElement('div');
  el.className = 'display shadow';
  el.setAttribute('aria-hidden', 'true');
  el.textContent = WORD;
  stack.appendChild(el);
  shadows.push(el);
}

function frame(now) {
  const t = now / 1000;
  const theta = t * ORBIT_SPEED;

  shadows.forEach((el, i) => {
    const a = (theta + (i * 360) / COPY_COUNT) * DEG;
    const near = 0.5 + 0.5 * Math.cos(a); // 0 at the far point, 1 at the nearest
    const x = Math.sin(a) * RING_RADIUS;
    const y = Math.sin(a * 1.7 + i * 1.3) * BOB;
    const z = -(DEPTH_NEAR + (1 - near) * (DEPTH_FAR - DEPTH_NEAR));
    const scale = 0.8 + 0.28 * near;
    const alpha = 0.08 + 0.24 * near;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) scale(${scale.toFixed(3)})`;
    el.style.color =
      i % 2 === 0
        ? `rgba(186, 168, 255, ${alpha.toFixed(3)})`
        : `rgba(255, 150, 214, ${(alpha * 0.8).toFixed(3)})`;
  });

  const yaw = Math.sin(t * 0.37) * TILT;
  const pitch = Math.sin(t * 0.29) * 4;
  stack.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg)`;
  word.style.transform = `translateZ(90px) translateY(${(Math.sin(t * 0.8) * 7).toFixed(1)}px)`;

  const phase = ((theta % 360) + 360) % 360;
  phaseReadout.textContent = `phase ${(phase / 360).toFixed(2)} · ${String(Math.round(phase)).padStart(3, '0')}°`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
