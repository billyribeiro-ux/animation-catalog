/**
 * Rope bridge swaying in crosswind.
 *
 * Deck planks, upper handrail cables, vertical suspender cords and hanging amber lanterns
 * are simulated as a coupled 2D Verlet constraint graph. Travelling gust waves drive bold
 * undulating motion across the span, and pointer movement applies local footstep weight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 22; // number of deck rope spans between pylons
const GRAVITY = 880; // downward acceleration in px/s^2
const DAMPING = 0.991; // per-step velocity retention
const CONSTRAINT_ITERS = 10; // relaxation passes per physics step
const WIND_FORCE = 560; // travelling crosswind lift/sway strength
const WIND_SPEED = 2.6; // angular speed of gust wave
const SLACK = 1.075; // rope length multiplier giving natural catenary sag
const SUBSTEP = 1 / 90; // fixed simulation step in seconds
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gustEl = document.querySelector('[data-gust]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let skyGrad = null;
let mistGrad = null;

// Pre-rendered warm lantern glow sprite (no per-frame gradient allocations).
const glowSprite = document.createElement('canvas');
glowSprite.width = 96;
glowSprite.height = 96;
const glowCtx = glowSprite.getContext('2d');
{
  const g = glowCtx.createRadialGradient(48, 48, 2, 48, 48, 46);
  g.addColorStop(0, 'rgba(255, 224, 152, 0.95)');
  g.addColorStop(0.28, 'rgba(244, 168, 76, 0.45)');
  g.addColorStop(1, 'rgba(244, 168, 76, 0)');
  glowCtx.fillStyle = g;
  glowCtx.fillRect(0, 0, 96, 96);
}

const nodes = [];
const links = [];
const deckIdx = [];
const railIdx = [];
const lanterns = [];
const streaks = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 193) % 1400,
  y: 0.28 + ((i * 71) % 100) * 0.0056,
  len: 46 + (i % 5) * 26,
  speed: 220 + (i % 7) * 55,
  alpha: 0.08 + (i % 4) * 0.045,
}));

const pointer = { x: -9999, y: -9999, active: false };
let leftX = 0;
let rightX = 0;
let deckAnchorY = 0;
let railAnchorY = 0;
let simTime = 0;
let accumulator = 0;
let lastFrameMs = 0;

function addNode(x, y, pinned = false, mass = 1) {
  const idx = nodes.length;
  nodes.push({ x, y, px: x, py: y, pinned, mass });
  return idx;
}

function addLink(a, b, rest, stiffness = 1) {
  links.push({ a, b, rest, stiffness });
}

function buildBridge() {
  nodes.length = 0;
  links.length = 0;
  deckIdx.length = 0;
  railIdx.length = 0;
  lanterns.length = 0;

  leftX = Math.round(width * 0.085);
  rightX = Math.round(width * 0.915);
  const span = rightX - leftX;
  deckAnchorY = Math.round(height * 0.65);
  railAnchorY = Math.round(height * 0.5);
  const stepX = span / SEGMENTS;
  const deckRest = stepX * SLACK;
  const railRest = stepX * (SLACK * 0.992);
  const railHeight = deckAnchorY - railAnchorY;

  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    const x = leftX + t * span;
    const sag = Math.sin(t * Math.PI) * span * 0.115;
    const pinned = i === 0 || i === SEGMENTS;
    const di = addNode(x, deckAnchorY + sag, pinned, 1.3);
    const ri = addNode(x, railAnchorY + sag * 0.86, pinned, 0.7);
    deckIdx.push(di);
    railIdx.push(ri);

    // Vertical suspender cord between handrail and deck.
    if (!pinned) {
      addLink(ri, di, railHeight * (0.98 - Math.sin(t * Math.PI) * 0.12), 0.92);
    }
  }

  for (let i = 0; i < SEGMENTS; i++) {
    addLink(deckIdx[i], deckIdx[i + 1], deckRest, 1);
    addLink(railIdx[i], railIdx[i + 1], railRest, 1);
  }

  // Hanging lanterns attached to 5 interior rail stations.
  const stations = [4, 8, 11, 14, 18];
  const cordLen = Math.max(24, Math.min(38, height * 0.048));
  for (let i = 0; i < stations.length; i++) {
    const rIdx = railIdx[stations[i]];
    const rNode = nodes[rIdx];
    const lIdx = addNode(rNode.x + (i % 2 === 0 ? 12 : -12), rNode.y + cordLen, false, 0.45);
    addLink(rIdx, lIdx, cordLen, 1);
    lanterns.push({ top: rIdx, bob: lIdx, phase: i * 1.1 });
  }

  // Warm up simulation with a travelling wave already active so frame 0 reads dynamically.
  simTime = 0.6;
  for (let step = 0; step < 55; step++) {
    stepPhysics(SUBSTEP);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#0a111a');
  skyGrad.addColorStop(0.54, '#182636');
  skyGrad.addColorStop(0.82, '#2d3740');
  skyGrad.addColorStop(1, '#121820');

  mistGrad = ctx.createLinearGradient(0, height * 0.62, 0, height);
  mistGrad.addColorStop(0, 'rgba(38, 52, 66, 0)');
  mistGrad.addColorStop(0.65, 'rgba(24, 34, 46, 0.55)');
  mistGrad.addColorStop(1, 'rgba(12, 18, 26, 0.92)');

  buildBridge();
}

function stepPhysics(dt) {
  simTime += dt;
  const dt2 = dt * dt;
  const span = Math.max(1, rightX - leftX);

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.pinned) continue;
    const vx = (n.x - n.px) * DAMPING;
    const vy = (n.y - n.py) * DAMPING;
    n.px = n.x;
    n.py = n.y;

    const u = (n.x - leftX) / span;
    const envelope = Math.sin(Math.max(0, Math.min(1, u)) * Math.PI);
    const wave1 = Math.sin(simTime * WIND_SPEED - u * 5.2);
    const wave2 = Math.cos(simTime * WIND_SPEED * 1.65 + u * 8.4) * 0.55;
    const gustX = WIND_FORCE * (0.55 + 0.45 * Math.sin(simTime * 1.4)) * (wave1 * 0.8 + wave2 * 0.4) * envelope;
    const liftY = -WIND_FORCE * 1.15 * (wave1 * 0.9 + wave2 * 0.5) * envelope;

    let pointerDown = 0;
    let pointerPush = 0;
    if (pointer.active) {
      const dx = n.x - pointer.x;
      const dy = n.y - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < 150) {
        const w = 1 - d / 150;
        pointerDown = 1400 * w * w;
        pointerPush = dx * 4.5 * w;
      }
    }

    n.x += vx + (gustX + pointerPush) * dt2;
    n.y += vy + (GRAVITY + liftY + pointerDown) * dt2;
  }

  for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      const a = nodes[l.a];
      const b = nodes[l.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = ((dist - l.rest) / dist) * l.stiffness;

      if (a.pinned && b.pinned) continue;
      if (a.pinned) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else if (b.pinned) {
        a.x += dx * diff;
        a.y += dy * diff;
      } else {
        const sum = a.mass + b.mass;
        const wa = b.mass / sum;
        const wb = a.mass / sum;
        a.x += dx * diff * wa;
        a.y += dy * diff * wa;
        b.x -= dx * diff * wb;
        b.y -= dy * diff * wb;
      }
    }
  }

  // Advance ambient wind streaks across the gorge.
  const gustSpeed = 1 + 0.4 * Math.sin(simTime * 1.4);
  for (let i = 0; i < streaks.length; i++) {
    const s = streaks[i];
    s.x += s.speed * gustSpeed * dt;
    if (s.x - s.len > width + 40) s.x = -s.len - 40;
  }
}

function drawRidge(points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i < points.length; i++) {
    ctx.lineTo(points[i][0] * width, points[i][1] * height);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

function drawPylon(x, anchorTopY, anchorBotY, side) {
  const dir = side === 'left' ? -1 : 1;
  // Cliff shoulder under the tower.
  ctx.fillStyle = '#0c1118';
  ctx.beginPath();
  ctx.moveTo(side === 'left' ? 0 : width, height);
  ctx.lineTo(side === 'left' ? 0 : width, anchorBotY - 12);
  ctx.lineTo(x + dir * -12, anchorBotY + 8);
  ctx.lineTo(x + dir * -46, height);
  ctx.closePath();
  ctx.fill();

  // Heavy timber pylon posts.
  const postW = 14;
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(x - postW * 0.5, anchorTopY - 20, postW, height - anchorTopY + 20);
  ctx.fillStyle = '#332c28';
  ctx.fillRect(x - postW * 0.5 + 2, anchorTopY - 20, 4, height - anchorTopY + 20);

  // Anchor crossbeam & guy wire back into cliff.
  ctx.strokeStyle = 'rgba(182, 168, 150, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, anchorTopY);
  ctx.lineTo(x + dir * 110, anchorBotY + 70);
  ctx.stroke();

  ctx.fillStyle = '#e6a964';
  ctx.beginPath();
  ctx.arc(x, anchorTopY, 4, 0, Math.PI * 2);
  ctx.arc(x, anchorBotY, 4, 0, Math.PI * 2);
  ctx.fill();
}

function render() {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Distant alpine ridge silhouettes.
  drawRidge(
    [[0, 0.72], [0.16, 0.56], [0.33, 0.67], [0.54, 0.49], [0.74, 0.64], [0.89, 0.52], [1, 0.66]],
    '#141f2c'
  );
  drawRidge(
    [[0, 0.81], [0.22, 0.72], [0.48, 0.84], [0.76, 0.74], [1, 0.83]],
    '#0e1620'
  );

  // Wind ribbons streaming through the canyon.
  ctx.lineWidth = 1.2;
  for (let i = 0; i < streaks.length; i++) {
    const s = streaks[i];
    const y = s.y * height + Math.sin(simTime * 2.2 + i) * 6;
    ctx.strokeStyle = `rgba(205, 222, 238, ${s.alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(s.x, y);
    ctx.lineTo(s.x + s.len, y - 4);
    ctx.stroke();
  }

  // Far-side handrail silhouette for depth.
  ctx.strokeStyle = 'rgba(148, 162, 178, 0.25)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= SEGMENTS; i++) {
    const n = nodes[railIdx[i]];
    const ox = n.x + 8;
    const oy = n.y - 11;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
  }
  ctx.stroke();

  // Vertical suspender cords.
  ctx.strokeStyle = 'rgba(205, 190, 168, 0.42)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 1; i < SEGMENTS; i++) {
    const r = nodes[railIdx[i]];
    const d = nodes[deckIdx[i]];
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(d.x, d.y);
  }
  ctx.stroke();

  // Lower deck cables.
  ctx.strokeStyle = '#9b8870';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= SEGMENTS; i++) {
    const n = nodes[deckIdx[i]];
    if (i === 0) ctx.moveTo(n.x, n.y + 4);
    else ctx.lineTo(n.x, n.y + 4);
  }
  ctx.stroke();

  // Wooden bridge planks aligned to each deck segment tangent.
  for (let i = 0; i < SEGMENTS; i++) {
    const a = nodes[deckIdx[i]];
    const b = nodes[deckIdx[i + 1]];
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const len = Math.hypot(b.x - a.x, b.y - a.y) * 0.84;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(angle);
    // Plank underside shadow.
    ctx.fillStyle = '#2d1c12';
    ctx.fillRect(-len * 0.5, 1, len, 7);
    // Sun/lantern-lit timber deck top.
    ctx.fillStyle = '#8b5c38';
    ctx.fillRect(-len * 0.5, -5, len, 6.5);
    ctx.fillStyle = 'rgba(245, 200, 132, 0.55)';
    ctx.fillRect(-len * 0.5, -5, len, 1.5);
    ctx.restore();
  }

  // Primary foreground handrail cable.
  ctx.strokeStyle = '#d4bf9f';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i <= SEGMENTS; i++) {
    const n = nodes[railIdx[i]];
    if (i === 0) ctx.moveTo(n.x, n.y);
    else ctx.lineTo(n.x, n.y);
  }
  ctx.stroke();

  // Hanging lanterns with pre-rendered amber glow halos.
  for (let i = 0; i < lanterns.length; i++) {
    const l = lanterns[i];
    const top = nodes[l.top];
    const bob = nodes[l.bob];
    ctx.strokeStyle = 'rgba(218, 200, 174, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bob.x, bob.y);
    ctx.stroke();

    const pulse = 0.88 + 0.12 * Math.sin(simTime * 5.2 + l.phase);
    const size = 84 * pulse;
    ctx.drawImage(glowSprite, bob.x - size * 0.5, bob.y - size * 0.5, size, size);

    ctx.fillStyle = '#ffdf9b';
    ctx.beginPath();
    ctx.arc(bob.x, bob.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3c2a1b';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Abutment pylons framing both ends of the gorge.
  drawPylon(leftX, railAnchorY, deckAnchorY, 'left');
  drawPylon(rightX, railAnchorY, deckAnchorY, 'right');

  // Valley mist wash along the bottom.
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, height * 0.62, width, height * 0.38);

  const kmh = Math.round(32 + 18 * Math.sin(simTime * 1.4) + 6 * Math.cos(simTime * 3.1));
  gustEl.textContent = `${kmh} km/h`;
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
  pointer.active = true;
});
canvas.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(nowMs) {
  if (!lastFrameMs) lastFrameMs = nowMs;
  const dt = Math.min(0.35, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  accumulator += dt;
  let steps = 0;
  while (accumulator >= SUBSTEP && steps < 36) {
    stepPhysics(SUBSTEP);
    accumulator -= SUBSTEP;
    steps++;
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
