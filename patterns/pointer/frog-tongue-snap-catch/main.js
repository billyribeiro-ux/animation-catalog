/**
 * Frog tongue snap. A click anywhere shoots the frog's tongue straight to the click
 * point; the sticky tip snags whichever fly drifts nearest, then the tongue retracts on
 * a damped spring — it overshoots the mouth and wobbles — and the frog gulps, throat
 * first. The flies keep buzzing, and one of them always loiters near the middle of the
 * pond so there is usually a snack wherever you strike.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIKE_TIME = 0.4; // seconds for the tongue to reach the click point
const HOLD_TIME = 0.18; // seconds the tip sticks at the target
const SPRING_K = 60; // retract spring stiffness (the wobble lives here)
const SPRING_D = 7.5; // retract spring damping
const GRAB_RADIUS = 120; // how far from the tip a fly is snagged
const RING_LIFE = 0.9; // seconds a snap ripple lives
const REEDS = 7; // reed silhouettes along the banks
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
const stars = [];

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  stars.length = 0;
  let s = 23;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 30; i++) {
    stars.push({ x: rand() * W, y: rand() * H * 0.4, r: 0.6 + rand() * 1.1, phase: rand() * 7 });
  }
}
window.addEventListener('resize', resize);
resize();

const frog = { x: 0, y: 0 };
function layoutFrog() {
  frog.x = W * 0.24;
  frog.y = H * 0.7;
}
layoutFrog();

const mouth = () => ({ x: frog.x + 54, y: frog.y - 10 });

// Tongue state machine: idle -> out -> hold -> back -> gulp
let tongueState = 'idle';
let stateT = 0;
let target = { x: 0, y: 0 };
let tip = { x: 0, y: 0, vx: 0, vy: 0 };
let caughtFly = null;
let gulpT = 0;
let blinkAt = 2.5;
let blinking = 0;
const rings = []; // snap ripples where the tongue lands and where the fly is swallowed

const flies = [];
function seedFlies() {
  flies.length = 0;
  for (let i = 0; i < 4; i++) {
    flies.push({
      x: W * (0.3 + Math.random() * 0.5),
      y: H * (0.3 + Math.random() * 0.4),
      heading: Math.random() * Math.PI * 2,
      phase: Math.random() * Math.PI * 2,
      loiter: i === 0,
      orbit: Math.random() * Math.PI * 2,
      caught: false,
      respawnAt: -1,
      visible: true,
    });
  }
}
seedFlies();

hero.addEventListener('pointerdown', (event) => {
  if (tongueState !== 'idle') return;
  const m = mouth();
  tip.x = m.x;
  tip.y = m.y;
  tip.vx = 0;
  tip.vy = 0;
  target = {
    x: Math.max(70, Math.min(W - 70, event.clientX)),
    y: Math.max(90, Math.min(H - 60, event.clientY)),
  };
  tongueState = 'out';
  stateT = 0;
});

function update(dt, t) {
  layoutFrog();
  const m = mouth();
  stateT += dt;

  if (tongueState === 'out') {
    const u = Math.min(1, stateT / STRIKE_TIME);
    const e = 1 - (1 - u) * (1 - u);
    tip.x = m.x + (target.x - m.x) * e;
    tip.y = m.y + (target.y - m.y) * e;
    if (u >= 1) {
      // Snap ripple where the tongue lands
      rings.push({ x: tip.x, y: tip.y, born: t });
      // Snag the closest fly near the tip
      let best = null;
      let bestD = GRAB_RADIUS;
      for (const f of flies) {
        if (!f.visible || f.caught) continue;
        const d = Math.hypot(f.x - tip.x, f.y - tip.y);
        if (d < bestD) {
          best = f;
          bestD = d;
        }
      }
      if (best) {
        best.caught = true;
        caughtFly = best;
      }
      tongueState = 'hold';
      stateT = 0;
    }
  } else if (tongueState === 'hold') {
    if (stateT >= HOLD_TIME) {
      tongueState = 'back';
      stateT = 0;
    }
  } else if (tongueState === 'back') {
    const steps = Math.max(1, Math.ceil(dt / 0.016));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      tip.vx += (m.x - tip.x) * SPRING_K * h - tip.vx * SPRING_D * h;
      tip.vy += (m.y - tip.y) * SPRING_K * h - tip.vy * SPRING_D * h;
      tip.x += tip.vx * h;
      tip.y += tip.vy * h;
    }
    const dist = Math.hypot(tip.x - m.x, tip.y - m.y);
    if (stateT > 0.32 && dist < 5 && Math.hypot(tip.vx, tip.vy) < 60) {
      tongueState = 'gulp';
      stateT = 0;
      gulpT = 0;
      rings.push({ x: m.x + 6, y: m.y + 8, born: t });
      if (caughtFly) {
        caughtFly.visible = false;
        caughtFly.caught = false;
        caughtFly.respawnAt = t + 3.5;
        caughtFly = null;
      }
    }
  } else if (tongueState === 'gulp') {
    gulpT = stateT;
    if (stateT > 0.9) tongueState = 'idle';
  }

  // Flies: one loiters near the middle of the pond, the rest wander
  for (const f of flies) {
    if (!f.visible) {
      if (t > f.respawnAt) {
        f.visible = true;
        f.x = W * (0.35 + Math.random() * 0.4);
        f.y = H * (0.35 + Math.random() * 0.3);
      }
      continue;
    }
    if (f.caught) {
      f.x = tip.x;
      f.y = tip.y;
      continue;
    }
    if (f.loiter) {
      f.orbit += dt * 0.7;
      const tx = W * 0.52 + Math.cos(f.orbit) * 120;
      const ty = H * 0.5 + Math.sin(f.orbit) * 66;
      const k = Math.min(1, dt * 1.6);
      f.x += (tx - f.x) * k;
      f.y += (ty - f.y) * k;
    } else {
      f.heading += Math.sin(t * 1.3 + f.phase) * 2.2 * dt;
      f.x += Math.cos(f.heading) * 70 * dt;
      f.y += Math.sin(f.heading) * 55 * dt;
      if (f.x < W * 0.3 || f.x > W * 0.94) f.heading = Math.PI - f.heading;
      if (f.y < H * 0.16 || f.y > H * 0.82) f.heading = -f.heading;
    }
  }

  // Blink occasionally
  if (t > blinkAt) {
    blinking = 0.16;
    blinkAt = t + 3 + Math.random() * 2.5;
  }
  if (blinking > 0) blinking -= dt;

  for (let i = rings.length - 1; i >= 0; i--) {
    if (t - rings[i].born > RING_LIFE) rings.splice(i, 1);
  }
}

function drawFly(f, t) {
  ctx.save();
  ctx.translate(f.x, f.y);
  const flap = Math.sin(t * 46 + f.phase);
  ctx.fillStyle = 'rgba(214, 232, 226, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-2.4, -3.6, 5.6, 2.5, -0.6 - flap * 0.5, 0, Math.PI * 2);
  ctx.ellipse(3.2, -3.6, 5.6, 2.5, 0.6 + flap * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#171310';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render(t) {
  // Night water
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0e242c');
  bg.addColorStop(0.55, '#0a1a20');
  bg.addColorStop(1, '#06121a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  for (const st of stars) {
    ctx.fillStyle = `rgba(214, 235, 226, ${0.25 + 0.3 * Math.sin(t * 0.8 + st.phase)})`;
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moon
  const mx = W * 0.78;
  const my = H * 0.16;
  const halo = ctx.createRadialGradient(mx, my, 6, mx, my, 130);
  halo.addColorStop(0, 'rgba(223, 233, 224, 0.5)');
  halo.addColorStop(1, 'rgba(223, 233, 224, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 130, my - 130, 260, 260);
  ctx.fillStyle = '#dfe9e0';
  ctx.beginPath();
  ctx.arc(mx, my, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e242c';
  ctx.beginPath();
  ctx.arc(mx - 12, my - 8, 22, 0, Math.PI * 2);
  ctx.fill();

  // Shimmer streaks on the water
  ctx.fillStyle = 'rgba(184, 216, 205, 0.08)';
  for (let i = 0; i < 14; i++) {
    const yy = H * 0.6 + ((i * 61 + t * 7) % (H * 0.4));
    const xx = (i * 191 + t * 10 * (i % 2 ? 1 : -0.7)) % (W + 120) - 60;
    ctx.fillRect(xx, yy, 70 + (i % 4) * 26, 2);
  }

  // Reeds along the banks
  ctx.strokeStyle = '#0a1d1c';
  ctx.lineWidth = 3;
  for (let i = 0; i < REEDS; i++) {
    const left = i % 2 === 0;
    const x = left ? W * 0.03 + (i * 13) % 60 : W * 0.97 - (i * 17) % 70;
    const top = H * 0.42 + (i * 37) % 120;
    const sway = Math.sin(t * 0.9 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + sway * 0.5, (H + top) / 2, x + sway, top);
    ctx.stroke();
    ctx.fillStyle = '#0a1d1c';
    ctx.beginPath();
    ctx.ellipse(x + sway, top - 10, 4.4, 13, sway * 0.01, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lily pads
  const pads = [
    [W * 0.21, H * 0.72, 120, 26],
    [W * 0.56, H * 0.8, 150, 32],
    [W * 0.83, H * 0.74, 110, 24],
  ];
  for (const [px, py, pr, ph] of pads) {
    ctx.fillStyle = '#26543e';
    ctx.beginPath();
    ctx.ellipse(px, py, pr, ph, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d4531';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + pr * 0.9, py - ph * 0.5);
    ctx.lineTo(px + pr * 0.96, py + ph * 0.2);
    ctx.closePath();
    ctx.fill();
  }

  // Snap ripples on the water
  for (const r of rings) {
    const k = Math.min(1, (t - r.born) / RING_LIFE);
    const e = 1 - (1 - k) * (1 - k);
    ctx.strokeStyle = `rgba(214, 240, 230, ${(1 - k) * 0.55})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, e * 62, e * 26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The frog
  drawFrog(t);

  // Tongue (over the frog, under free flies)
  if (tongueState !== 'idle') {
    const m = mouth();
    const len = Math.hypot(tip.x - m.x, tip.y - m.y);
    const wobble = tongueState === 'back' ? Math.min(1, Math.hypot(tip.vx, tip.vy) / 700) : 0;
    const sag = len * 0.16 + Math.sin(t * 32) * 9 * wobble;
    const midX = (m.x + tip.x) / 2;
    const midY = (m.y + tip.y) / 2 + sag;
    ctx.strokeStyle = '#e8608a';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 214, 226, 0.5)';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y - 1);
    ctx.quadraticCurveTo(midX, midY - 2, tip.x, tip.y - 2);
    ctx.stroke();
    ctx.fillStyle = '#e8608a';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 232, 240, 0.7)';
    ctx.beginPath();
    ctx.arc(tip.x - 3.2, tip.y - 3.2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Free flies over everything; the caught one rides the tip
  for (const f of flies) {
    if (!f.visible || f.caught) continue;
    drawFly(f, t);
  }
  if (caughtFly) drawFly(caughtFly, t);
}

function drawFrog(t) {
  const breath = 1 + 0.02 * Math.sin(t * 1.7);
  const gulp = tongueState === 'gulp' ? Math.sin(Math.min(1, gulpT / 0.9) * Math.PI) : 0;
  const shooting = tongueState === 'out' || tongueState === 'hold';

  ctx.save();
  ctx.translate(frog.x, frog.y);

  // Haunch and front foot
  ctx.fillStyle = '#3f7f4c';
  ctx.beginPath();
  ctx.ellipse(-38, 12, 27, 20, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c9459';
  ctx.beginPath();
  ctx.ellipse(46, 26, 16, 7, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Body
  const body = ctx.createLinearGradient(0, -40, 0, 40);
  body.addColorStop(0, '#63ad68');
  body.addColorStop(1, '#3d7f49');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 56 * breath, 38 * breath, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly and throat (the throat bulges on the gulp)
  ctx.fillStyle = '#cfe3b8';
  ctx.beginPath();
  ctx.ellipse(10, 16, 36, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ddebc4';
  ctx.beginPath();
  ctx.ellipse(36, 12, 15 + gulp * 18, 11 + gulp * 17, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye socket, eyeball, pupil
  ctx.fillStyle = '#4c9459';
  ctx.beginPath();
  ctx.arc(30, -32, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f3f1e4';
  ctx.beginPath();
  ctx.arc(30, -32, 12.5, 0, Math.PI * 2);
  ctx.fill();
  const lookX = Math.max(-4.5, Math.min(4.5, (tip.x - frog.x) * 0.04));
  const lookY = Math.max(-4, Math.min(4, (tip.y - frog.y) * 0.04));
  ctx.fillStyle = '#1d2a20';
  ctx.beginPath();
  ctx.arc(30 + lookX, -32 + lookY, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.beginPath();
  ctx.arc(27 + lookX, -35 + lookY, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (blinking > 0) {
    ctx.fillStyle = '#4c9459';
    ctx.beginPath();
    ctx.arc(30, -32, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d5b36';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(19, -31);
    ctx.lineTo(41, -31);
    ctx.stroke();
  }

  // Mouth: closed line at rest, open for the strike
  ctx.strokeStyle = '#2d5b36';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (shooting) {
    ctx.fillStyle = '#7a2f42';
    ctx.beginPath();
    ctx.ellipse(50, -8, 8, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(24, -8);
    ctx.quadraticCurveTo(44, -2 + gulp * 2, 58, -10);
    ctx.stroke();
  }

  // Nostril and blush
  ctx.fillStyle = '#2d5b36';
  ctx.beginPath();
  ctx.arc(54, -20, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(232, 96, 138, 0.25)';
  ctx.beginPath();
  ctx.ellipse(44, -4, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
