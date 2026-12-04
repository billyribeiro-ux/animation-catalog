/**
 * A verlet rope hanging from the header, whipped by scroll velocity.
 *
 * Twenty-six knots are integrated with position-based verlet: gravity pulls, five constraint
 * iterations keep the segment lengths, and a damping factor bleeds speed each step. The page's
 * scroll velocity — measured from window.scrollY, smoothed, clamped — becomes a sideways force
 * on every knot, strongest toward the free end, so a fast scroll lashes the rope while slow
 * drift leaves it nearly still. A faint ambient breeze keeps it breathing at rest, and a brass
 * pendant at the end reads the rope's angle. The sim runs on fixed 1/120 s sub-steps fed from
 * wall-clock time, so it behaves the same at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODES = 26; // knots on the rope
const ITERATIONS = 5; // constraint relaxation passes per sub-step
const GRAVITY = 2400; // px/s^2
const DAMPING = 0.985; // share of velocity a knot keeps per sub-step
const WHIP_GAIN = 0.7; // how hard scroll velocity flings the rope sideways
const WHIP_MAX = 3400; // clamp on measured scroll velocity, px/s
const BREEZE = 9; // idle ambient sway force, px/s^2
const ROPE_DROP = 0.46; // rope length as a fraction of the viewport height
const FIXED_DT = 1 / 120; // physics sub-step
const METER_SPAN = 2200; // sway speed that fills the meter
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-rope]');
const ctx = canvas.getContext('2d');
const meterFill = document.querySelector('[data-meter-fill]');
const meterValue = document.querySelector('[data-meter-value]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 2;
let height = 2;
let nodes = [];
let segLen = 10;
const anchor = { x: 100, y: 70 };

let lastScrollY = 0;
let whip = 0;
let tSec = 0;
let acc = 0;
let lastNow = 0;

function initRope() {
  anchor.x = width * 0.7;
  anchor.y = 70;
  segLen = (height * ROPE_DROP) / (NODES - 1);
  nodes = [];
  for (let i = 0; i < NODES; i++) {
    const y = anchor.y + i * segLen;
    nodes.push({ x: anchor.x, y, px: anchor.x, py: y });
  }
}

function step(h) {
  for (let i = 1; i < NODES; i++) {
    const n = nodes[i];
    const velX = (n.x - n.px) * DAMPING;
    const velY = (n.y - n.py) * DAMPING;
    n.px = n.x;
    n.py = n.y;
    const hang = i / (NODES - 1);
    const breeze = Math.sin(tSec * 0.85 + i * 0.4) * BREEZE + Math.sin(tSec * 1.9 + i * 0.9) * BREEZE * 0.5;
    const axN = -whip * WHIP_GAIN * (0.22 + 0.78 * hang) + breeze;
    n.x += velX + axN * h * h;
    n.y += velY + GRAVITY * h * h;
  }
  for (let k = 0; k < ITERATIONS; k++) {
    for (let i = 0; i < NODES - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const diff = (d - segLen) / d;
      if (i === 0) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.5;
        a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5;
        b.y -= dy * diff * 0.5;
      }
    }
    nodes[0].x = anchor.x;
    nodes[0].y = anchor.y;
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  // Mount plate on the header.
  ctx.fillStyle = '#191d1a';
  ctx.beginPath();
  ctx.roundRect(anchor.x - 17, anchor.y - 12, 34, 15, 4);
  ctx.fill();
  ctx.fillStyle = '#a8802f';
  ctx.beginPath();
  ctx.arc(anchor.x - 8, anchor.y - 4.5, 1.6, 0, Math.PI * 2);
  ctx.arc(anchor.x + 8, anchor.y - 4.5, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // The rope as a smooth curve through the knots.
  const last = nodes[NODES - 1];
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, nodes[0].y);
  for (let i = 1; i < NODES - 1; i++) {
    const mx = (nodes[i].x + nodes[i + 1].x) / 2;
    const my = (nodes[i].y + nodes[i + 1].y) / 2;
    ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, mx, my);
  }
  ctx.lineTo(last.x, last.y);
  ctx.strokeStyle = '#191d1a';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Knot beads every fourth segment.
  ctx.fillStyle = '#191d1a';
  for (let i = 4; i < NODES - 1; i += 4) {
    ctx.beginPath();
    ctx.arc(nodes[i].x, nodes[i].y, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pendant tag, hanging along the rope's final direction.
  const prev = nodes[NODES - 2];
  const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
  ctx.save();
  ctx.translate(last.x, last.y);
  ctx.rotate(ang - Math.PI / 2);
  ctx.fillStyle = '#1f5c3d';
  ctx.strokeStyle = '#a8802f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-15, 2, 30, 44, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 10, 3.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#eef0e9';
  ctx.font = `600 13px var(--serif)`;
  ctx.textAlign = 'center';
  ctx.fillText('KV', 0, 38);
  ctx.restore();
}

function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  tSec += dt;
  const sy = window.scrollY;
  const velRaw = Math.max(-WHIP_MAX * 2, Math.min(WHIP_MAX * 2, (sy - lastScrollY) / dt));
  lastScrollY = sy;
  // Fast attack so even a single-frame scroll jump registers as a lash; slower release so
  // the rope keeps ringing while it settles.
  const attack = Math.abs(velRaw) > Math.abs(whip) ? 0.45 : 1 - Math.exp(-dt * 5);
  whip += (velRaw - whip) * attack;
  whip = Math.max(-WHIP_MAX * 2, Math.min(WHIP_MAX * 2, whip));
  acc += dt;
  while (acc >= FIXED_DT) {
    step(FIXED_DT);
    acc -= FIXED_DT;
  }
  draw();
  const mag = Math.abs(whip);
  meterFill.style.transform = `scaleX(${Math.min(1, mag / METER_SPAN).toFixed(3)})`;
  meterValue.textContent = `${(mag / 800).toFixed(1)} m/s`;
  requestAnimationFrame(frame);
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  initRope();
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame((now) => {
  lastNow = now;
  requestAnimationFrame(frame);
});
