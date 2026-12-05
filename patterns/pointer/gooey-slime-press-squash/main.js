/**
 * Gooey press-squash. Gloop is a soft-body dome drawn on a canvas and driven by one
 * squash value on a spring. Pressing snaps it flat — wide, low, with gooey bulges
 * welling up around the contact point and a few drips popping loose. Releasing lets a
 * slow, underdamped spring pull the dome back up, so it wobbles slightly taller than
 * it was and settles. Hold the press and it stays melted. The dome also flinches partway
 * flat as the pointer closes in on it, so the squash shows on a hover; the pupils track
 * the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLOB_SCALE = 0.17; // blob radius as a fraction of the smaller viewport side
const PRESS_K = 190; // spring stiffness while the pointer is down (fast squash)
const PRESS_D = 15; // spring damping while pressed
const RELEASE_K = 4.5; // stiffness on release — the slow recovery
const RELEASE_D = 2.6; // damping on release — low enough for a wobble
const BULGE_OFFSETS = [-0.34, -0.13, 0.15, 0.36]; // bulge positions across the contact
const DRIP_COUNT = 6; // droplets that pop loose on a press
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let R = 0;
let bx = 0;
let by = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  R = Math.min(W, H) * BLOB_SCALE;
  bx = W * 0.52;
  by = H * 0.74;
}
window.addEventListener('resize', resize);
resize();

// Squash spring
let s = 0; // 0 = resting dome, 1 = fully squashed
let sv = 0;
let pressed = false;
let pressX = 0;
let pressAge = 0;

// Hover proximity: the slime flinches as the pointer closes in, before any press.
let pointerX = -1e4;
let pointerY = -1e4;
hero.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});

// Face state
let blinkAt = 2.8;
let blinking = 0;

const drips = [];
const puddles = [];

hero.addEventListener('pointerdown', (event) => {
  pressed = true;
  pressAge = 0;
  pressX = Math.max(bx - R, Math.min(bx + R, event.clientX));
  for (let i = 0; i < DRIP_COUNT; i++) {
    drips.push({
      x: pressX + (Math.random() - 0.5) * R,
      y: by - R * 0.55 - Math.random() * R * 0.4,
      vx: (Math.random() - 0.5) * 300,
      vy: -160 - Math.random() * 220,
      r: 3 + Math.random() * 3.5,
      landed: false,
      age: 0,
    });
  }
});
const release = () => {
  pressed = false;
};
hero.addEventListener('pointerup', release);
hero.addEventListener('pointercancel', release);
hero.addEventListener('pointerleave', release);

function update(dt, t) {
  // Proximity squash: hovering near the dome melts it partway (a flinch), pressing melts
  // it fully. It snaps flat fast and recovers slowly, so a passing pointer leaves a wobble.
  const hoverD = Math.hypot(pointerX - bx, pointerY - (by - R * 0.8));
  const near = Math.max(0, 1 - hoverD / (R * 2.5));
  const target = pressed ? 1 : 0.85 * near;
  const K = pressed || target > s ? PRESS_K : RELEASE_K;
  const D = pressed || target > s ? PRESS_D : RELEASE_D;
  const steps = Math.max(1, Math.ceil(dt / 0.016));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    sv += (K * (target - s) - D * sv) * h;
    s += sv * h;
  }
  s = Math.max(-0.06, Math.min(1.2, s));
  if (pressed) pressAge += dt;

  if (t > blinkAt) {
    blinking = 0.14;
    blinkAt = t + 2.6 + Math.random() * 2.4;
  }
  if (blinking > 0) blinking -= dt;

  for (let i = drips.length - 1; i >= 0; i--) {
    const d = drips[i];
    d.age += dt;
    if (d.landed) {
      if (d.age > 1.3) drips.splice(i, 1);
      continue;
    }
    d.vy += 1500 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.y >= by - 4) {
      d.landed = true;
      d.y = by - 2;
      puddles.push({ x: d.x, r: d.r * 1.8, born: t });
      drips.splice(i, 1);
    }
  }
  for (let i = puddles.length - 1; i >= 0; i--) {
    if (t - puddles[i].born > 1.6) puddles.splice(i, 1);
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);

  // Deep plum backdrop with a faint mint glow behind the blob
  const bg = ctx.createRadialGradient(bx, by - R * 1.4, 20, bx, by, H * 0.9);
  bg.addColorStop(0, '#232a2b');
  bg.addColorStop(0.45, '#191423');
  bg.addColorStop(1, '#120e1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const breathe = 1 + 0.015 * Math.sin(t * 1.9);
  const sc = Math.max(0, Math.min(1.15, s));
  const w = R * 2.35 * (1 + 0.6 * sc);
  const h = Math.max(R * 0.3, R * 1.55 * (1 - 0.7 * sc)) * breathe;
  const left = bx - w / 2;
  const right = bx + w / 2;
  const top = by - h;

  // Contact shadow widens with the squash
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(bx, by + 12, w * 0.56, R * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pedestal
  ctx.fillStyle = '#2a2130';
  ctx.beginPath();
  ctx.roundRect(bx - R * 1.8, by + 2, R * 3.6, 16, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(164, 232, 94, 0.35)';
  ctx.fillRect(bx - R * 1.8, by + 2, R * 3.6, 1.6);

  const fill = ctx.createLinearGradient(0, top, 0, by);
  fill.addColorStop(0, '#c8f36e');
  fill.addColorStop(0.55, '#7cc94e');
  fill.addColorStop(1, '#4d9a45');

  // Gooey bulges around the contact point (drawn under the dome, same palette)
  if (sc > 0.12) {
    ctx.fillStyle = '#5aa848';
    for (let i = 0; i < BULGE_OFFSETS.length; i++) {
      const off = BULGE_OFFSETS[i] * w;
      const rb = R * (0.3 + 0.08 * Math.sin(t * 12 + i * 2.1)) * Math.min(1, sc * 1.4);
      ctx.beginPath();
      ctx.arc(bx + off, by - rb * 0.45, rb, 0, Math.PI * 2);
      ctx.fill();
    }
    // Meniscus blobs at the ends of the flattened base
    for (const side of [-1, 1]) {
      const rb = R * 0.26 * Math.min(1, sc * 1.2);
      ctx.beginPath();
      ctx.arc(side * w * 0.52 + bx, by - rb * 0.55, rb, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The dome
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(left, by);
  ctx.bezierCurveTo(left - R * 0.05, by - h * 1.38, bx - w * 0.37, top + h * 0.07, bx, top);
  ctx.bezierCurveTo(bx + w * 0.37, top + h * 0.07, right + R * 0.05, by - h * 1.38, right, by);
  ctx.quadraticCurveTo(bx, by + 8, left, by);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 74, 38, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Gloss highlight riding the upper-left of the dome
  ctx.save();
  ctx.translate(bx - w * 0.21, top + h * 0.2);
  ctx.rotate(-0.32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.13, Math.max(4, h * 0.12), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.arc(w * 0.2, h * 0.1, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Face: pupils track the pointer, eyes squint under pressure
  const eyeY = by - h * 0.62;
  const eyeDX = R * 0.4;
  const squint = Math.max(0.32, 1 - sc * 0.65);
  const lookX = Math.max(-4, Math.min(4, (pointerX - bx) * 0.05));
  const lookY = pressed ? 3 : Math.max(-3, Math.min(3, sv * -0.004));
  for (const side of [-1, 1]) {
    const ex = bx + side * eyeDX;
    ctx.fillStyle = '#fdfbf2';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, R * 0.14, R * 0.16 * squint, 0, 0, Math.PI * 2);
    ctx.fill();
    if (blinking <= 0) {
      ctx.fillStyle = '#22301f';
      ctx.beginPath();
      ctx.arc(ex + lookX, eyeY + lookY, R * 0.062, 0, Math.PI * 2);
      ctx.ellipse(ex + lookX, eyeY + lookY, R * 0.062, R * 0.062 * squint, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(ex + lookX - 2, eyeY + lookY - 2.4, 1.7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#22301f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - R * 0.1, eyeY);
      ctx.lineTo(ex + R * 0.1, eyeY);
      ctx.stroke();
    }
  }

  // Mouth: smile at rest, a squeezed 'o' under pressure, a wobble on the way back
  ctx.strokeStyle = '#22301f';
  ctx.lineWidth = 2.6;
  if (pressed || sc > 0.3) {
    ctx.fillStyle = '#33502c';
    ctx.beginPath();
    ctx.ellipse(bx + lookX * 0.5, by - h * 0.32, R * 0.08, R * 0.1 * (1 - sc * 0.35), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (Math.abs(sv) > 0.4) {
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const px = bx - R * 0.16 + (i / 12) * R * 0.32;
      const py = by - h * 0.3 + Math.sin(i * 2.1 + t * 18) * 2.4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(bx, by - h * 0.38, R * 0.14, 0.35, Math.PI - 0.35);
    ctx.stroke();
  }

  // Loose drips and the puddles they leave
  for (const d of drips) {
    ctx.fillStyle = '#8ed356';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of puddles) {
    const fade = Math.max(0, 1 - (t - p.born) / 1.6);
    ctx.fillStyle = `rgba(142, 211, 86, ${fade * 0.8})`;
    ctx.beginPath();
    ctx.ellipse(p.x, by - 1, p.r * (1.6 - fade * 0.6), p.r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  update(dt, now / 1000);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
