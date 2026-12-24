/**
 * Static Peanuts Cling.
 *
 * A pile of S-shaped polystyrene packing peanuts rests in a workbench tray. Entering the tray
 * charges the pointer with static electricity: peanuts leap upward and tumble through the
 * electric field, then lock into a crackling cluster around the pointer while hairline sparks
 * arc to the nearest beads. Clicking discharges the field and drops the cluster back into the
 * pile.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PEANUT_COUNT = 136; // foam beads in the tray
const CHARGE_RATE = 1.45; // normalized static charge gained per second while hovering
const CHARGE_DECAY = 1.9; // charge bled per second after leaving
const ATTRACT_RADIUS = 360; // px range of electrostatic pull
const CLING_RADIUS = 72; // px cluster radius around the charged cursor
const SPARK_COUNT = 7; // max hairline arcs drawn to nearest beads
const GRAVITY = 1080; // px/s^2 downward pull on free beads
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const target = document.querySelector('[data-target]');
const kvEl = document.querySelector('[data-kv]');
const stateEl = document.querySelector('[data-state]');
const ctx = canvas.getContext('2d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Deterministic PRNG so the settled pile is always balanced and composed.
let seed = 4219;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Pre-render 4 tactile S-shaped foam peanut sprites (3 warm ivory EPS, 1 pale anti-static pink).
const PALETTES = [
  { body: '#f4efe0', hi: '#fffdf7', mid: '#e5dec8', shade: '#bfb49b', rim: '#a3977d' },
  { body: '#efe8d5', hi: '#faf6eb', mid: '#ded5bd', shade: '#b7ab90', rim: '#998d73' },
  { body: '#f7f3e8', hi: '#ffffff', mid: '#e8e2d1', shade: '#c5bca6', rim: '#a89f89' },
  { body: '#f2d9d6', hi: '#fdf0ee', mid: '#e3c0bc', shade: '#be9590', rim: '#9f7671' },
];

function makePeanutSprite(palette, variant) {
  const sw = 76;
  const sh = 44;
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const g = off.getContext('2d');

  g.save();
  g.translate(sw / 2, sh / 2);

  // Classic curved S-profile / figure-8 packing peanut contour.
  const drawShape = () => {
    g.beginPath();
    if (variant % 2 === 0) {
      g.moveTo(-26, -4);
      g.bezierCurveTo(-28, -16, -10, -17, -2, -9);
      g.bezierCurveTo(6, -1, 14, -14, 24, -8);
      g.bezierCurveTo(31, -3, 30, 12, 18, 14);
      g.bezierCurveTo(8, 15, 2, 6, -5, 11);
      g.bezierCurveTo(-15, 18, -29, 10, -26, -4);
    } else {
      g.moveTo(-25, 2);
      g.bezierCurveTo(-27, -11, -14, -16, -3, -10);
      g.bezierCurveTo(6, -5, 13, -14, 24, -7);
      g.bezierCurveTo(30, -2, 27, 12, 16, 13);
      g.bezierCurveTo(5, 14, 1, 7, -8, 12);
      g.bezierCurveTo(-18, 17, -24, 11, -25, 2);
    }
    g.closePath();
  };

  // Soft drop shadow baked slightly beneath.
  g.save();
  g.translate(1.5, 3);
  drawShape();
  g.fillStyle = 'rgba(8, 10, 14, 0.34)';
  g.fill();
  g.restore();

  // Base foam gradient.
  drawShape();
  const grad = g.createLinearGradient(-22, -16, 20, 16);
  grad.addColorStop(0, palette.hi);
  grad.addColorStop(0.45, palette.body);
  grad.addColorStop(0.82, palette.mid);
  grad.addColorStop(1, palette.shade);
  g.fillStyle = grad;
  g.fill();

  // Clip interior for EPS bead dimples and central pinch crease.
  g.save();
  g.clip();

  // Cellular polystyrene dimple texture.
  for (let i = 0; i < 18; i++) {
    const dx = ((i * 19 + variant * 11) % 52) - 26;
    const dy = ((i * 13 + variant * 7) % 24) - 12;
    const r = 2.4 + (i % 3) * 0.9;
    g.beginPath();
    g.arc(dx, dy, r, 0, Math.PI * 2);
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(130,118,96,0.12)';
    g.fill();
  }

  // Sculpted central twist crease.
  g.beginPath();
  g.moveTo(-12, -3);
  g.quadraticCurveTo(0, 3, 12, -2);
  g.strokeStyle = 'rgba(120, 108, 88, 0.28)';
  g.lineWidth = 2.2;
  g.lineCap = 'round';
  g.stroke();

  // Top specular highlight.
  g.beginPath();
  g.ellipse(-11, -7, 10, 3.6, -0.25, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255, 255, 255, 0.45)';
  g.fill();
  g.beginPath();
  g.ellipse(12, -4, 9, 3.2, 0.3, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255, 255, 255, 0.38)';
  g.fill();

  g.restore();

  // Crisp subtle edge rim.
  drawShape();
  g.strokeStyle = palette.rim;
  g.lineWidth = 0.85;
  g.stroke();

  g.restore();
  return off;
}

const sprites = PALETTES.map((p, i) => makePeanutSprite(p, i));

const peanuts = [];
const pointer = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  active: false,
  hoverTime: 0,
  charge: 0,
  flash: 0,
  moveCount: 0,
};

function trayBounds() {
  const left = width * 0.34;
  const right = width * 0.96;
  const floor = height * 0.91;
  const top = height * 0.12;
  return { left, right, floor, top, centerX: (left + right) * 0.5 };
}

function initPeanuts() {
  peanuts.length = 0;
  seed = 4219;
  const box = trayBounds();
  const span = box.right - box.left - 84;

  for (let i = 0; i < PEANUT_COUNT; i++) {
    // Mound distribution: dense heaped pile along the bottom of the tray.
    const u = (rand() + rand()) * 0.5; // bell-shaped across tray width
    const px = box.left + 42 + u * span;
    const moundPeak = Math.sin(u * Math.PI);
    const pileHeight = Math.max(24, height * (0.09 + 0.19 * moundPeak));
    const py = box.floor - 14 - rand() * pileHeight;
    const scale = (0.76 + rand() * 0.38) * Math.min(1, width / 1180);
    const spriteIdx = rand() < 0.16 ? 3 : Math.floor(rand() * 3);

    peanuts.push({
      x: px,
      y: py,
      homeX: px,
      homeY: py,
      vx: 0,
      vy: 0,
      angle: (rand() - 0.5) * Math.PI * 1.4,
      vAngle: 0,
      scale,
      spriteIdx,
      // Pre-assigned cluster slot so clinging peanuts form a crisp, bristling 3D cluster.
      slotAngle: rand() * Math.PI * 2,
      slotDist: 16 + Math.pow(rand(), 0.72) * (CLING_RADIUS - 14),
      slotTilt: (rand() - 0.5) * 1.2,
      clinging: false,
      leapDelay: rand() * 0.22,
      chargeAffinity: 0.75 + rand() * 0.55,
      layer: py,
    });
  }
  peanuts.sort((a, b) => a.homeY - b.homeY);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(320, window.innerWidth);
  height = Math.max(200, window.innerHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  initPeanuts();
  render(0);
}

function onPointerMove(e) {
  const rect = canvas.getBoundingClientRect();
  const nx = e.clientX - rect.left;
  const ny = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.x = nx;
    pointer.y = ny;
    pointer.active = true;
    pointer.hoverTime = 0;
  } else {
    pointer.vx = nx - pointer.x;
    pointer.vy = ny - pointer.y;
    pointer.x = nx;
    pointer.y = ny;
  }
  pointer.moveCount += 1;
}

function onPointerLeave() {
  pointer.active = false;
  for (const p of peanuts) {
    if (p.clinging) {
      p.clinging = false;
      p.vx += (rand() - 0.5) * 90;
      p.vy += 40;
    }
  }
}

function onPointerDown() {
  if (!pointer.active || pointer.charge < 0.15) return;
  // Static discharge crackle: scatter clinging peanuts outward.
  pointer.flash = 1;
  pointer.charge = 0.04;
  pointer.hoverTime = 0;
  for (const p of peanuts) {
    const dx = p.x - pointer.x;
    const dy = p.y - pointer.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (p.clinging || dist < ATTRACT_RADIUS * 0.7) {
      p.clinging = false;
      const burst = 340 + rand() * 280;
      p.vx = (dx / dist) * burst;
      p.vy = (dy / dist) * burst - 140;
      p.vAngle = (rand() - 0.5) * 14;
    }
  }
}

target.addEventListener('pointerenter', onPointerMove);
target.addEventListener('pointermove', onPointerMove);
target.addEventListener('pointerleave', onPointerLeave);
target.addEventListener('pointerdown', onPointerDown);

function stepPhysics(dt, timeSec) {
  const box = trayBounds();
  const scaleFactor = Math.min(1, width / 1280);
  const attractR = ATTRACT_RADIUS * Math.max(0.65, scaleFactor);
  const clingR = CLING_RADIUS * Math.max(0.65, scaleFactor);

  if (pointer.active) {
    pointer.hoverTime += dt;
    const moveBoost = Math.min(0.6, Math.hypot(pointer.vx, pointer.vy) * 0.012);
    pointer.charge = Math.min(1, pointer.charge + (CHARGE_RATE * 0.62 + moveBoost) * dt);
    pointer.vx *= 0.85;
    pointer.vy *= 0.85;
  } else {
    pointer.hoverTime = 0;
    pointer.charge = Math.max(0, pointer.charge - CHARGE_DECAY * dt);
  }
  pointer.flash = Math.max(0, pointer.flash - dt * 3.8);

  if (reduced) {
    // Reduced motion: gently pull peanuts slightly toward pointer without rapid tumbling.
    for (const p of peanuts) {
      const dx = pointer.x - p.homeX;
      const dy = pointer.y - p.homeY;
      const dist = Math.hypot(dx, dy) || 1;
      const pull = pointer.active && dist < attractR ? (1 - dist / attractR) * pointer.charge * 0.32 : 0;
      p.x = p.homeX + dx * pull;
      p.y = p.homeY + dy * pull;
      p.clinging = pointer.active && dist < clingR * 1.4 && pointer.charge > 0.5;
    }
    return;
  }

  let clingingCount = 0;
  let leapingCount = 0;

  // Stage progression:
  // Early hover (< 1.05s): peanuts leap and tumble upward toward the charged pointer.
  // Sustained hover (>= 1.05s): peanuts lock tightly into a bristling clinging cluster.
  const canCling = pointer.active && pointer.hoverTime > 1.05 && pointer.charge > 0.55;
  const maxCluster = Math.floor(14 + pointer.charge * 34);

  for (const p of peanuts) {
    const dx = pointer.x - p.x;
    const dy = pointer.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (p.clinging) {
      if (!pointer.active || pointer.charge < 0.2) {
        p.clinging = false;
      } else {
        clingingCount += 1;
        const jitter = Math.sin(timeSec * 19 + p.slotAngle * 5) * 1.4 * pointer.charge;
        const tx = pointer.x + Math.cos(p.slotAngle) * (p.slotDist * Math.max(0.65, scaleFactor)) + jitter;
        const ty = pointer.y + Math.sin(p.slotAngle) * (p.slotDist * Math.max(0.65, scaleFactor)) + jitter;
        p.vx += (tx - p.x) * 42 * dt;
        p.vy += (ty - p.y) * 42 * dt;
        p.vx *= 0.8;
        p.vy *= 0.8;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const targetAngle = p.slotAngle + p.slotTilt;
        p.angle += (targetAngle - p.angle) * Math.min(1, dt * 10);
        continue;
      }
    }

    // Electrostatic attraction when cursor is charged.
    const inField = pointer.active && pointer.charge > 0.08 && dist < attractR * p.chargeAffinity;
    if (inField && pointer.hoverTime >= p.leapDelay) {
      const proximity = 1 - dist / (attractR * p.chargeAffinity);
      const pull = (680 + 1850 * proximity * proximity) * pointer.charge * p.chargeAffinity;
      const nx = dx / dist;
      const ny = dy / dist;

      // Swirl/tumble torque as beads leap through the field.
      const swirl = Math.sin(timeSec * 7 + p.slotAngle * 3) * 140 * proximity;
      p.vx += (nx * pull - ny * swirl) * dt;
      p.vy += (ny * pull + nx * swirl - 220 * proximity * pointer.charge) * dt;
      p.vAngle += (nx * 9 - p.vAngle * 0.5) * dt;

      if (p.homeY - p.y > 18) leapingCount += 1;

      // Latch onto the clinging cluster once inside capture radius and past initial leap phase.
      if (canCling && dist < clingR * 1.25 && clingingCount < maxCluster) {
        p.clinging = true;
        clingingCount += 1;
      }
    } else {
      // Gravity and gentle return toward settled pile.
      p.vy += GRAVITY * dt;
      if (p.y >= p.homeY - 2) {
        p.vx += (p.homeX - p.x) * 4.5 * dt;
      }
    }

    // Air drag (foam peanuts are featherlight!).
    const drag = Math.exp(-3.4 * dt);
    p.vx *= drag;
    p.vy *= drag;
    p.vAngle *= Math.exp(-2.8 * dt);

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.vAngle * dt;

    // Tray floor & walls collision.
    if (p.y > p.homeY) {
      p.y = p.homeY;
      if (p.vy > 30) {
        p.vy *= -0.22;
        p.vx *= 0.72;
      } else {
        p.vy = 0;
        p.vx *= 0.82;
      }
    }
    const minX = box.left + 26;
    const maxX = box.right - 26;
    if (p.x < minX) {
      p.x = minX;
      p.vx = Math.abs(p.vx) * 0.4;
    } else if (p.x > maxX) {
      p.x = maxX;
      p.vx = -Math.abs(p.vx) * 0.4;
    }
    if (p.y < box.top + 16) {
      p.y = box.top + 16;
      p.vy = Math.abs(p.vy) * 0.3;
    }
  }

  // Update readout.
  const kv = (pointer.charge * 22.4).toFixed(1);
  kvEl.textContent = `${kv} kV`;
  if (pointer.flash > 0.2) {
    stateEl.textContent = 'DISCHARGED';
  } else if (clingingCount >= 8) {
    stateEl.textContent = `CLINGING · ${clingingCount}`;
  } else if (pointer.active && (leapingCount > 3 || pointer.charge > 0.18)) {
    stateEl.textContent = 'LEAPING SWARM';
  } else {
    stateEl.textContent = 'SETTLED';
  }
}

function drawSpark(x1, y1, x2, y2, timeSec, sparkSeed, intensity) {
  const segments = 7;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const amp = Math.min(26, len * 0.16);
  const flicker = Math.floor(timeSec * 24) + sparkSeed * 17;

  const pts = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const hash = Math.sin(flicker * 12.9898 + i * 78.233) * 43758.5453;
    const n = (hash - Math.floor(hash)) * 2 - 1;
    const env = Math.sin(t * Math.PI);
    pts.push({
      x: x1 + dx * t + px * n * amp * env,
      y: y1 + dy * t + py * n * amp * env,
    });
  }
  pts.push({ x: x2, y: y2 });

  // Outer electric cyan glow.
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.strokeStyle = `rgba(110, 215, 255, ${0.42 * intensity})`;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp hairline white-blue core.
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.strokeStyle = `rgba(235, 249, 255, ${0.95 * intensity})`;
  ctx.lineWidth = 1.35;
  ctx.stroke();

  // Secondary micro-fork from midpoint.
  const mid = pts[Math.floor(segments / 2)];
  const forkAngle = Math.atan2(dy, dx) + (sparkSeed % 2 === 0 ? 0.55 : -0.55);
  const forkLen = len * 0.22;
  ctx.beginPath();
  ctx.moveTo(mid.x, mid.y);
  ctx.lineTo(mid.x + Math.cos(forkAngle) * forkLen * 0.55, mid.y + Math.sin(forkAngle) * forkLen * 0.55 + 4);
  ctx.lineTo(mid.x + Math.cos(forkAngle) * forkLen, mid.y + Math.sin(forkAngle) * forkLen);
  ctx.strokeStyle = `rgba(165, 232, 255, ${0.7 * intensity})`;
  ctx.lineWidth = 0.9;
  ctx.stroke();
}

function drawWorkbench(box) {
  // Deep anti-static bench mat background.
  const bg = ctx.createRadialGradient(
    box.centerX,
    height * 0.48,
    30,
    box.centerX,
    height * 0.5,
    width * 0.78
  );
  bg.addColorStop(0, '#1b212c');
  bg.addColorStop(0.55, '#12161e');
  bg.addColorStop(1, '#0b0e13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle calibrated anti-static mat grid in the tray area.
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 165, 200, 0.065)';
  ctx.lineWidth = 1;
  const step = 44;
  for (let x = Math.floor(box.left / step) * step; x <= box.right; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, box.top);
    ctx.lineTo(x, box.floor + 18);
    ctx.stroke();
  }
  for (let y = Math.floor(box.top / step) * step; y <= box.floor + 18; y += step) {
    ctx.beginPath();
    ctx.moveTo(box.left, y);
    ctx.lineTo(box.right, y);
    ctx.stroke();
  }

  // Corrugated kraft packing tray ledge at the bottom of the active zone.
  const trayY = box.floor + 6;
  const trayH = Math.max(18, height - trayY - 12);
  ctx.fillStyle = '#332920';
  ctx.beginPath();
  ctx.roundRect(box.left, trayY, box.right - box.left, trayH, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(196, 155, 108, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Subtle tray boundary hairline frame.
  ctx.strokeStyle = 'rgba(145, 198, 232, 0.14)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(box.left, box.top, box.right - box.left, box.floor - box.top + 6);
  ctx.setLineDash([]);
  ctx.restore();
}

function render(timeSec) {
  ctx.save();
  ctx.scale(dpr, dpr);

  const box = trayBounds();
  drawWorkbench(box);

  // Electrostatic field halo around the charged pointer.
  if (pointer.charge > 0.04) {
    const auraR = (95 + pointer.charge * 155) * Math.min(1, width / 1280);
    const aura = ctx.createRadialGradient(pointer.x, pointer.y, 4, pointer.x, pointer.y, auraR);
    aura.addColorStop(0, `rgba(145, 228, 255, ${0.26 * pointer.charge})`);
    aura.addColorStop(0.42, `rgba(92, 168, 255, ${0.1 * pointer.charge})`);
    aura.addColorStop(1, 'rgba(92, 168, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Faint concentric equipotential field rings.
    ctx.save();
    ctx.strokeStyle = `rgba(145, 224, 255, ${0.16 * pointer.charge})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 8]);
    for (let ring = 1; ring <= 2; ring++) {
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, auraR * (0.38 * ring), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw grounded & leaping peanuts first, then clinging cluster on top.
  for (let pass = 0; pass < 2; pass++) {
    for (const p of peanuts) {
      if ((pass === 0 && p.clinging) || (pass === 1 && !p.clinging)) continue;
      if (Number.isNaN(p.x) || Number.isNaN(p.y)) continue;
      const sprite = sprites[p.spriteIdx];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.scale(p.scale, p.scale);
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();
    }
  }

  // Hairline sparks arcing from the charged cursor to the nearest leaping/nearby beads.
  if (pointer.charge > 0.14 || pointer.flash > 0.05) {
    const candidates = [];
    for (const p of peanuts) {
      const d = Math.hypot(p.x - pointer.x, p.y - pointer.y);
      if (d > 48 && d < 320) {
        candidates.push({ p, d });
      }
    }
    candidates.sort((a, b) => a.d - b.d);
    const count = Math.min(SPARK_COUNT, candidates.length);
    const intensity = Math.min(1, pointer.charge * 1.25 + pointer.flash);
    for (let i = 0; i < count; i++) {
      // Pick well-spaced beads across near and mid distances so arcs visibly leap across space.
      const idx = Math.min(candidates.length - 1, i * 3);
      const targetBead = candidates[idx].p;
      drawSpark(pointer.x, pointer.y, targetBead.x, targetBead.y, timeSec, i + 1, intensity);
      // Tiny spark contact flash on the bead edge.
      ctx.beginPath();
      ctx.arc(targetBead.x, targetBead.y, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(225, 248, 255, ${0.92 * intensity})`;
      ctx.fill();
    }

    // Charged pointer core indicator.
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 4.5 + pointer.charge * 3, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220, 246, 255, ${0.9 * intensity})`;
    ctx.fill();
  }

  ctx.restore();
}

let lastMs = performance.now();
function loop(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  const timeSec = nowMs / 1000;
  stepPhysics(dt, timeSec);
  render(timeSec);
  requestAnimationFrame(loop);
}

resize();
window.addEventListener('resize', resize);
requestAnimationFrame(loop);
