/**
 * Balloons floating and popping on click.
 *
 * Pre-rendered glossy balloon sprites float upward on gentle sinusoidal currents with
 * swaying curled strings. Clicking pops the targeted balloon into expanding shockwave rings,
 * fluttering confetti ribbons, and a radial blast wave that jostles neighboring balloons
 * while fresh balloons rise from below.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BALLOON_COUNT = 16; // simultaneous floating balloons on screen
const RISE_SPEED = 42; // average upward drift in px/s
const SWAY_AMPLITUDE = 16; // horizontal breeze sway speed in px/s
const CONFETTI_PER_POP = 38; // fluttering ribbons & latex shards per burst
const BLAST_RADIUS = 260; // distance neighbors recoil from a pop
const SUBSTEP = 1 / 60; // fixed wall-clock integration step
const PALETTE = [
  ['#ea4b36', '#ff927d', '#9e2112'],
  ['#2b64e8', '#7ba9ff', '#163890'],
  ['#f2aa24', '#ffe082', '#a86707'],
  ['#1f9d6e', '#74dbb2', '#0f5c3f'],
  ['#eb6282', '#ffa6bc', '#9c2544'],
  ['#6c53d8', '#b1a0ff', '#3a278b'],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const copyEl = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const poppedEl = document.querySelector('[data-popped]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let skyGrad = null;
let copySafe = { right: 440, bottom: 350 };
let poppedTotal = 0;
let simTime = 0;
let accumulator = 0;
let lastFrameMs = 0;
let seed = 42;

function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

// Pre-render one glossy balloon sprite per palette entry (zero per-frame gradient allocations).
const sprites = PALETTE.map(([mid, hi, dark]) => {
  const c = document.createElement('canvas');
  c.width = 140;
  c.height = 170;
  const sctx = c.getContext('2d');
  const cx = 70;
  const cy = 68;
  const rx = 50;
  const ry = 60;

  // Balloon knot at bottom.
  sctx.fillStyle = dark;
  sctx.beginPath();
  sctx.moveTo(cx - 7, cy + ry + 5);
  sctx.lineTo(cx + 7, cy + ry + 5);
  sctx.lineTo(cx + 3, cy + ry - 3);
  sctx.lineTo(cx - 3, cy + ry - 3);
  sctx.closePath();
  sctx.fill();

  // Main glossy latex oval body.
  const grad = sctx.createRadialGradient(cx - 17, cy - 22, 6, cx + 6, cy + 8, ry * 1.15);
  grad.addColorStop(0, hi);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, dark);

  sctx.fillStyle = grad;
  sctx.beginPath();
  sctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  sctx.fill();

  // Soft bounced light rim on lower-right edge.
  sctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  sctx.lineWidth = 3;
  sctx.beginPath();
  sctx.arc(cx + 4, cy + 8, rx * 0.84, 0.35, 1.35);
  sctx.stroke();

  // Crisp studio specular crescent.
  sctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  sctx.beginPath();
  sctx.ellipse(cx - 21, cy - 24, 10, 21, 0.32, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  sctx.beginPath();
  sctx.arc(cx - 28, cy + 4, 4, 0, Math.PI * 2);
  sctx.fill();

  return c;
});

const balloons = [];
const confetti = [];
const rings = [];

function createBalloon(idx, fromBottom) {
  const isHeroCenter = idx === 0 && !fromBottom;
  const radius = isHeroCenter ? 54 : 36 + rand() * 19;
  // Spread across the open field, biasing away from the top-left editorial copy zone.
  let x = isHeroCenter ? width * 0.5 : width * (0.34 + rand() * 0.6);
  let y = isHeroCenter
    ? height * 0.5
    : fromBottom
      ? height + radius * 1.1 + rand() * 70
      : height * (0.18 + rand() * 0.86);

  // Allow lower-left balloons beneath the copy while keeping the top-left headline clean.
  if (!isHeroCenter && !fromBottom && idx % 5 === 0) {
    x = width * (0.1 + rand() * 0.24);
    y = Math.max(copySafe.bottom + radius * 1.4, height * (0.64 + rand() * 0.34));
  }

  return {
    x,
    y,
    vx: 0,
    vy: isHeroCenter ? -6 : -(RISE_SPEED * (0.72 + rand() * 0.6)),
    radius,
    colorIdx: isHeroCenter ? 0 : Math.floor(rand() * PALETTE.length),
    phase: rand() * Math.PI * 2,
    swayFreq: 1.1 + rand() * 0.9,
    tilt: 0,
    heroAnchored: isHeroCenter,
    scale: fromBottom ? 0.85 : 1,
  };
}

function initBalloons() {
  balloons.length = 0;
  seed = 42;
  for (let i = 0; i < BALLOON_COUNT; i++) {
    const b = createBalloon(i, false);
    // Cluster companion balloons around center and lower half so recoil and rising motion stay rich.
    if (i === 1) {
      b.x = width * 0.5 - 98;
      b.y = height * 0.5 + 54;
      b.colorIdx = 1;
      b.radius = 48;
    } else if (i === 2) {
      b.x = width * 0.5 + 108;
      b.y = height * 0.5 - 18;
      b.colorIdx = 2;
      b.radius = 46;
    } else if (i === 3) {
      b.x = width * 0.5 + 42;
      b.y = height * 0.5 + 132;
      b.colorIdx = 3;
      b.radius = 45;
    } else if (i === 4) {
      b.x = width * 0.5 + 18;
      b.y = height * 0.5 - 122;
      b.colorIdx = 4;
      b.radius = 44;
    } else if (i === 5) {
      b.x = width * 0.68;
      b.y = height * 0.78;
      b.colorIdx = 5;
      b.radius = 47;
    } else if (i === 6) {
      b.x = width * 0.82;
      b.y = height * 0.66;
      b.colorIdx = 0;
      b.radius = 43;
    } else if (i === 7) {
      b.x = width * 0.42;
      b.y = height * 0.84;
      b.colorIdx = 2;
      b.radius = 44;
    }
    balloons.push(b);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const box = copyEl.getBoundingClientRect();
  const heroBox = hero.getBoundingClientRect();
  copySafe.right = box.right - heroBox.left + 44;
  copySafe.bottom = box.bottom - heroBox.top + 36;

  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#f8f5ef');
  skyGrad.addColorStop(0.65, '#eef2f7');
  skyGrad.addColorStop(1, '#e1eaf4');

  initBalloons();
}

function popBalloon(index) {
  const b = balloons[index];
  if (!b) return;
  const [mid, hi] = PALETTE[b.colorIdx];
  poppedTotal++;
  poppedEl.textContent = String(poppedTotal).padStart(2, '0');

  // Dual expanding shockwave rings + starburst spikes.
  rings.push({ x: b.x, y: b.y, r: b.radius * 0.55, maxR: b.radius * 3.8, color: mid, age: 0, maxAge: 1.35, spikes: true });
  rings.push({ x: b.x, y: b.y, r: b.radius * 0.3, maxR: b.radius * 2.5, color: hi, age: 0, maxAge: 0.95, spikes: false });

  // Confetti ribbons and curved latex shreds bursting outward.
  for (let i = 0; i < CONFETTI_PER_POP; i++) {
    const angle = (i / CONFETTI_PER_POP) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    const speed = 170 + rand() * 340;
    const useOwn = i % 3 !== 0;
    const color = useOwn ? (i % 2 === 0 ? mid : hi) : PALETTE[i % PALETTE.length][0];
    confetti.push({
      x: b.x + Math.cos(angle) * b.radius * 0.32,
      y: b.y + Math.sin(angle) * b.radius * 0.32,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 65,
      w: 8 + rand() * 9,
      h: 4 + rand() * 5,
      rot: rand() * Math.PI * 2,
      vrot: (rand() - 0.5) * 14,
      flutter: rand() * Math.PI * 2,
      color,
      age: 0,
      maxAge: 1.85 + rand() * 0.9,
    });
  }

  // Radial pressure wave jostles all nearby balloons.
  for (let i = 0; i < balloons.length; i++) {
    if (i === index) continue;
    const other = balloons[i];
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < BLAST_RADIUS && d > 1) {
      const push = (1 - d / BLAST_RADIUS) * 340;
      other.vx += (dx / d) * push;
      other.vy += (dy / d) * push;
      other.heroAnchored = false;
    }
  }

  // Respawn a fresh balloon rising smoothly from the bottom edge.
  balloons[index] = createBalloon(index, true);
}

function stepPhysics(dt) {
  simTime += dt;

  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i];
    b.scale += (1 - b.scale) * Math.min(1, dt * 3.5);

    if (b.heroAnchored) {
      // Gently hover around viewport center until clicked so the hero balloon stays poised.
      const tx = width * 0.5 + Math.cos(simTime * 1.15) * 10;
      const ty = height * 0.5 + Math.sin(simTime * 1.7) * 9;
      b.vx += (tx - b.x) * 4.5 * dt;
      b.vy += (ty - b.y) * 4.5 * dt;
      b.vx *= Math.pow(0.88, dt * 60);
      b.vy *= Math.pow(0.88, dt * 60);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.tilt = Math.sin(simTime * 1.15) * 0.08;
      continue;
    }

    const targetVy = -(RISE_SPEED * (0.78 + (i % 5) * 0.13));
    const sway = Math.sin(simTime * b.swayFreq + b.phase) * SWAY_AMPLITUDE;
    b.vx += (sway - b.vx) * Math.min(1, dt * 2.4);
    b.vy += (targetVy - b.vy) * Math.min(1, dt * 1.9);

    // Soft breeze deflection around the top-left editorial copy block so typography stays clear.
    const safeR = copySafe.right + b.radius;
    const safeB = copySafe.bottom + b.radius * 1.15;
    if (b.x < safeR && b.y < safeB) {
      const pushX = (safeR - b.x) * 3.8;
      b.vx += pushX * dt;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.tilt = Math.max(-0.28, Math.min(0.28, b.vx * 0.0045));

    // Wrap smoothly back to the bottom once clear of the top edge.
    if (b.y + b.radius * 2.6 < -40) {
      b.y = height + b.radius * 1.4;
      b.x = width * (0.34 + rand() * 0.58);
      b.vx = 0;
    }
    if (b.x < b.radius) {
      b.x = b.radius;
      b.vx = Math.abs(b.vx) * 0.5;
    } else if (b.x > width - b.radius) {
      b.x = width - b.radius;
      b.vx = -Math.abs(b.vx) * 0.5;
    }
  }

  // Gentle balloon-to-balloon soft repulsion so clusters stay sculptural.
  for (let i = 0; i < balloons.length; i++) {
    for (let j = i + 1; j < balloons.length; j++) {
      const a = balloons[i];
      const b = balloons[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minD = (a.radius + b.radius) * 0.92;
      const d = Math.hypot(dx, dy);
      if (d < minD && d > 0.1) {
        const push = ((minD - d) / minD) * 90 * dt;
        const nx = dx / d;
        const ny = dy / d;
        if (!a.heroAnchored) {
          a.vx -= nx * push;
          a.vy -= ny * push;
        }
        if (!b.heroAnchored) {
          b.vx += nx * push;
          b.vy += ny * push;
        }
      }
    }
  }

  // Update shockwave rings.
  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i].age += dt;
    if (rings[i].age >= rings[i].maxAge) rings.splice(i, 1);
  }

  // Update confetti ribbons with aerodynamic drag, gravity and flutter.
  const drag = Math.pow(0.955, dt * 60);
  for (let i = confetti.length - 1; i >= 0; i--) {
    const p = confetti[i];
    p.age += dt;
    if (p.age >= p.maxAge) {
      confetti.splice(i, 1);
      continue;
    }
    p.vx *= drag;
    p.vy = p.vy * drag + 230 * dt;
    p.x += (p.vx + Math.sin(simTime * 7 + p.flutter) * 24) * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;
  }
}

function render() {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle sunlit paper horizon bands.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.beginPath();
  ctx.ellipse(width * 0.72, height * 0.22, width * 0.32, height * 0.16, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Draw curled strings and pre-rendered glossy balloons.
  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i];
    const rx = b.radius * b.scale;
    const ry = rx * 1.2;

    // Swaying cotton string beneath knot.
    const knotX = b.x - Math.sin(b.tilt) * ry;
    const knotY = b.y + Math.cos(b.tilt) * ry;
    const wave = Math.sin(simTime * 2.6 + b.phase) * 14;
    ctx.strokeStyle = 'rgba(24, 26, 32, 0.24)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(knotX, knotY);
    ctx.bezierCurveTo(
      knotX + wave,
      knotY + ry * 0.55,
      knotX - wave * 0.9,
      knotY + ry * 1.15,
      knotX + wave * 0.45,
      knotY + ry * 1.7
    );
    ctx.stroke();

    // Glossy balloon body sprite.
    const sprite = sprites[b.colorIdx];
    const drawW = rx * 2.8;
    const drawH = drawW * (170 / 140);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.tilt);
    ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.44, drawW, drawH);
    ctx.restore();
  }

  // Expanding pop shockwave rings and radial starburst ticks.
  for (let i = 0; i < rings.length; i++) {
    const rg = rings[i];
    const t = rg.age / rg.maxAge;
    const ease = 1 - Math.pow(1 - t, 3);
    const curR = rg.r + (rg.maxR - rg.r) * ease;
    const alpha = Math.max(0, 1 - t);

    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = rg.color;
    ctx.lineWidth = 3.2 * (1 - t * 0.7);
    ctx.beginPath();
    ctx.arc(rg.x, rg.y, curR, 0, Math.PI * 2);
    ctx.stroke();

    if (rg.spikes) {
      ctx.lineWidth = 2.4;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + 0.15;
        const r0 = curR * 0.82;
        const r1 = curR * 1.12;
        ctx.beginPath();
        ctx.moveTo(rg.x + Math.cos(a) * r0, rg.y + Math.sin(a) * r0);
        ctx.lineTo(rg.x + Math.cos(a) * r1, rg.y + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Fluttering confetti ribbons.
  for (let i = 0; i < confetti.length; i++) {
    const p = confetti[i];
    const alpha = Math.min(1, (1 - p.age / p.maxAge) * 2.2);
    const flip = Math.cos(simTime * 11 + p.flutter);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, Math.max(0.22, Math.abs(flip)));
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
    ctx.restore();
  }
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;

  // Hit-test topmost balloon first (reverse draw order).
  for (let i = balloons.length - 1; i >= 0; i--) {
    const b = balloons[i];
    const dx = (px - b.x) / (b.radius * 1.08);
    const dy = (py - b.y) / (b.radius * 1.26);
    if (dx * dx + dy * dy <= 1.15) {
      popBalloon(i);
      return;
    }
  }

  // Fallback to closest nearby balloon for forgiving taps.
  let best = -1;
  let bestDist = 140;
  for (let i = 0; i < balloons.length; i++) {
    const d = Math.hypot(px - balloons[i].x, py - balloons[i].y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  if (best >= 0) popBalloon(best);
});

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(nowMs) {
  if (!lastFrameMs) lastFrameMs = nowMs;
  const dt = Math.min(0.3, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  accumulator += dt;
  let steps = 0;
  while (accumulator >= SUBSTEP && steps < 20) {
    stepPhysics(SUBSTEP);
    accumulator -= SUBSTEP;
    steps++;
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
