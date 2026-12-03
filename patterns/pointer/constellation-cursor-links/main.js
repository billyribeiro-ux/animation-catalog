/**
 * Constellation cursor links: ambient drifting stars form glowing temporary constellation
 * lines to the pointer (and cross-bridges between captured neighbors) inside a capture radius.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COLS = 11; // jittered grid columns for even sky coverage
const STAR_ROWS = 8; // jittered grid rows
const DRIFT_SPEED = 14; // base px/s ambient drift speed
const LINK_RADIUS = 230; // px distance within which stars lock onto the pointer
const NEIGHBOR_RADIUS = 135; // px distance for cross-links between captured stars
const FOLLOW_SPEED = 16; // pointer smoothing rate
const GLOW_SPRITE_SIZE = 48; // offscreen sprite diameter for zero-allocation glows
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const linksReadout = document.querySelector('[data-links]');
const radiusReadout = document.querySelector('[data-radius]');
const sectorReadout = document.querySelector('[data-sector]');
radiusReadout.textContent = `${LINK_RADIUS}px`;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Pre-bake two radial glow sprites once so the render loop allocates nothing.
function makeGlowSprite(inner, mid) {
  const off = document.createElement('canvas');
  off.width = GLOW_SPRITE_SIZE;
  off.height = GLOW_SPRITE_SIZE;
  const octx = off.getContext('2d');
  const c = GLOW_SPRITE_SIZE / 2;
  const g = octx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = g;
  octx.fillRect(0, 0, GLOW_SPRITE_SIZE, GLOW_SPRITE_SIZE);
  return off;
}

const blueGlow = makeGlowSprite('rgba(175, 224, 255, 0.95)', 'rgba(92, 174, 255, 0.34)');
const goldGlow = makeGlowSprite('rgba(255, 234, 185, 0.95)', 'rgba(246, 194, 108, 0.32)');

// Seeded PRNG for deterministic star placement with guaranteed rich density across the frame.
let seed = 4217;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stars = [];
const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false, strength: 0 };

function buildStars() {
  stars.length = 0;
  seed = 4217;
  const cellW = width / STAR_COLS;
  const cellH = height / STAR_ROWS;
  for (let row = 0; row < STAR_ROWS; row++) {
    for (let col = 0; col < STAR_COLS; col++) {
      const angle = rand() * Math.PI * 2;
      const speed = DRIFT_SPEED * (0.45 + rand() * 0.9);
      const warm = rand() > 0.66;
      stars.push({
        x: (col + 0.18 + rand() * 0.64) * cellW,
        y: (row + 0.18 + rand() * 0.64) * cellH,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.2 + rand() * 1.9,
        phase: rand() * Math.PI * 2,
        warm,
        energy: 0,
      });
    }
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!stars.length) buildStars();
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (!pointer.active) {
    pointer.x = x;
    pointer.y = y;
  }
  pointer.tx = x;
  pointer.ty = y;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(resize).observe(stage);
resize();

const captured = [];
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  const followK = 1 - Math.exp(-FOLLOW_SPEED * dt);
  pointer.x += (pointer.tx - pointer.x) * followK;
  pointer.y += (pointer.ty - pointer.y) * followK;
  const targetStrength = pointer.active ? 1 : 0;
  pointer.strength += (targetStrength - pointer.strength) * (1 - Math.exp(-8 * dt));

  ctx.clearRect(0, 0, width, height);

  // Subtle background starfield arcs and drifting stars
  captured.length = 0;
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    s.x = (s.x + s.vx * dt + width) % width;
    s.y = (s.y + s.vy * dt + height) % height;

    let proximity = 0;
    if (pointer.strength > 0.01) {
      const dx = s.x - pointer.x;
      const dy = s.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < LINK_RADIUS) {
        proximity = Math.pow(1 - dist / LINK_RADIUS, 1.35) * pointer.strength;
        captured.push({ star: s, dist, proximity });
      }
    }
    const energyK = 1 - Math.exp(-9 * dt);
    s.energy += (proximity - s.energy) * energyK;
  }

  // Faint ambient constellation hints between very close stars
  ctx.lineWidth = 0.7;
  for (let i = 0; i < stars.length; i++) {
    const a = stars[i];
    for (let j = i + 1; j < stars.length; j++) {
      const b = stars[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 86 * 86) {
        const alpha = (1 - Math.sqrt(d2) / 86) * 0.14;
        ctx.strokeStyle = `rgba(140, 178, 232, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  // Captured constellation cross-links and radiant pointer links
  if (pointer.strength > 0.02) {
    // Capture halo ring around pointer
    ctx.save();
    ctx.strokeStyle = `rgba(124, 200, 255, ${(0.18 * pointer.strength).toFixed(3)})`;
    ctx.setLineDash([4, 8]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, LINK_RADIUS * (0.94 + 0.06 * pointer.strength), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Cross-links between stars inside the capture circle
    for (let i = 0; i < captured.length; i++) {
      const a = captured[i];
      for (let j = i + 1; j < captured.length; j++) {
        const b = captured[j];
        const dist = Math.hypot(a.star.x - b.star.x, a.star.y - b.star.y);
        if (dist < NEIGHBOR_RADIUS) {
          const alpha = (1 - dist / NEIGHBOR_RADIUS) * Math.min(a.proximity, b.proximity) * 0.55;
          ctx.strokeStyle = `rgba(246, 207, 138, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.star.x, a.star.y);
          ctx.lineTo(b.star.x, b.star.y);
          ctx.stroke();
        }
      }
    }

    // Glowing spokes directly from each captured star to the pointer
    for (let i = 0; i < captured.length; i++) {
      const { star, proximity } = captured[i];
      ctx.strokeStyle = star.warm
        ? `rgba(248, 212, 146, ${(0.18 + proximity * 0.72).toFixed(3)})`
        : `rgba(130, 206, 255, ${(0.18 + proximity * 0.76).toFixed(3)})`;
      ctx.lineWidth = 0.8 + proximity * 1.4;
      ctx.beginPath();
      ctx.moveTo(star.x, star.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.stroke();
    }

    // Soft pointer star core
    const pGlow = 42 * pointer.strength;
    ctx.drawImage(blueGlow, pointer.x - pGlow / 2, pointer.y - pGlow / 2, pGlow, pGlow);
    ctx.strokeStyle = `rgba(214, 238, 255, ${(0.75 * pointer.strength).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Render stars with twinkle and proximity glow
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const twinkle = 0.72 + 0.28 * Math.sin(time * 2.1 + s.phase);
    const radius = s.r * (0.9 + twinkle * 0.18) + s.energy * 2.2;
    const glowSize = (10 + s.energy * 26) * (0.85 + twinkle * 0.2);

    ctx.globalAlpha = 0.35 + s.energy * 0.65;
    ctx.drawImage(s.warm ? goldGlow : blueGlow, s.x - glowSize / 2, s.y - glowSize / 2, glowSize, glowSize);

    ctx.globalAlpha = Math.min(1, 0.58 * twinkle + s.energy * 0.5);
    ctx.fillStyle = s.warm ? '#fff0cf' : '#e8f5ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  linksReadout.textContent = String(captured.length).padStart(2, '0');
  sectorReadout.textContent = pointer.active
    ? `RA ${String(Math.round((pointer.x / width) * 360)).padStart(3, '0')}° · DEC ${String(Math.round((0.5 - pointer.y / height) * 180)).padStart(3, ' ')}°`
    : 'Field Idle';

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
