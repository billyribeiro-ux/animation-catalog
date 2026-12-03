/**
 * Coral reef. Rock, sand and coral branches are baked once into an offscreen
 * backdrop. Every frame only the polyps redraw: each stalk leans with a travelling
 * sway wave, and a second wave runs along the reef telling each polyp when to
 * extend its feeding tentacles. Both waves are pure functions of the clock, so
 * the scene loops and never accumulates state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLONIES = [
  { fx: 0.31, scale: 1.15, phase: 0.0, color: '#ff7a4d', tentacle: 'rgba(255, 219, 196, 0.85)' },
  { fx: 0.55, scale: 0.9, phase: 2.1, color: '#ff5e8a', tentacle: 'rgba(255, 208, 226, 0.85)' },
  { fx: 0.78, scale: 1.05, phase: 4.2, color: '#ffc247', tentacle: 'rgba(255, 238, 206, 0.85)' },
];
const BRANCHES = 6; // branches per colony
const SWAY_AMP = 7; // px a polyp head leans at full current
const SWAY_SPEED = 1.5; // rad/s of the sway wave
const SWAY_TRAVEL = 0.012; // rad/px of lag across the reef
const TENT_SPEED = 0.85; // rad/s of the feeding wave
const TENT_TRAVEL = 0.011; // rad/px of spacing along the reef
const TENTACLES = 5; // tentacles per polyp
const TENTACLE_LEN = 12; // px at full extension
const CURRENT_CYCLE = 11; // seconds for one slow and rush of the current
const SNOW = 70; // marine snow motes
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-current]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let floorY = 0;
let backdrop = null;
const colonies = [];
const snow = [];

const wrap = (v, m) => ((v % m) + m) % m;
const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  floorY = H * 0.8;

  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  snow.length = 0;
  for (let i = 0; i < SNOW; i++) {
    snow.push({ x: rand() * W, y: rand() * H, r: 0.6 + rand() * 1.3, spd: 5 + rand() * 10, ph: rand() * 7 });
  }

  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const b = backdrop.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  const water = b.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, '#0e4a5c');
  water.addColorStop(0.55, '#083242');
  water.addColorStop(1, '#05202c');
  b.fillStyle = water;
  b.fillRect(0, 0, W, H);

  b.save();
  b.globalAlpha = 0.06;
  b.fillStyle = '#dff8ff';
  for (let i = 0; i < 3; i++) {
    const x = W * (0.16 + i * 0.3);
    b.beginPath();
    b.moveTo(x - 26, 0);
    b.lineTo(x + 54, 0);
    b.lineTo(x + 210, floorY);
    b.lineTo(x + 70, floorY);
    b.closePath();
    b.fill();
  }
  b.restore();

  b.fillStyle = 'rgba(4, 24, 33, 0.85)';
  b.beginPath();
  b.moveTo(0, floorY);
  for (let x = 0; x <= W + 40; x += 40) {
    b.lineTo(x, floorY - 16 - Math.abs(Math.sin(x * 0.013)) * 44);
  }
  b.lineTo(W, floorY);
  b.closePath();
  b.fill();

  const sand = b.createLinearGradient(0, floorY - 12, 0, H);
  sand.addColorStop(0, '#2d525e');
  sand.addColorStop(1, '#1a3844');
  b.fillStyle = sand;
  b.beginPath();
  b.moveTo(0, floorY + 14);
  b.quadraticCurveTo(W * 0.5, floorY - 14, W, floorY + 10);
  b.lineTo(W, H);
  b.lineTo(0, H);
  b.closePath();
  b.fill();

  b.fillStyle = '#123039';
  for (let i = 0; i < 10; i++) {
    b.beginPath();
    b.ellipse(rand() * W, floorY + 6 + rand() * (H - floorY - 12), 12 + rand() * 26, 8 + rand() * 12, rand() * 3, 0, Math.PI * 2);
    b.fill();
  }

  colonies.length = 0;
  b.lineCap = 'round';
  for (const def of COLONIES) {
    const cx = W * def.fx;
    const baseY = floorY + 8;
    const polyps = [];
    for (let br = 0; br < BRANCHES; br++) {
      const ang = -Math.PI / 2 + (br / (BRANCHES - 1) - 0.5) * 1.9;
      const len = (80 + rand() * 80) * def.scale;
      const bend = (rand() - 0.5) * 36;
      const steps = 13;
      const pts = [];
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        pts.push([
          cx + Math.cos(ang) * len * u + Math.cos(ang + Math.PI / 2) * bend * u * u,
          baseY + Math.sin(ang) * len * u,
        ]);
      }
      for (let s = 0; s < steps; s++) {
        b.beginPath();
        b.moveTo(pts[s][0], pts[s][1]);
        b.lineTo(pts[s + 1][0], pts[s + 1][1]);
        b.lineWidth = 11 * def.scale * (1 - s / steps) + 1.6;
        b.strokeStyle = def.color;
        b.globalAlpha = 0.88;
        b.stroke();
      }
      for (let s = 5; s <= steps; s++) {
        polyps.push({ x: pts[s][0], y: pts[s][1], up: ang, len: 4 + rand() * 5, size: 2 + rand() * 1.4 });
      }
    }
    colonies.push({ phase: def.phase, color: def.color, tentacle: def.tentacle, scale: def.scale, polyps });
  }
  b.globalAlpha = 1;
}

const swayAt = (p, phase, t, current) =>
  Math.sin(t * SWAY_SPEED + p.x * SWAY_TRAVEL + phase) * SWAY_AMP * (0.4 + 0.6 * current);

let lastKn = '';

function render(now) {
  const t = now / 1000;
  const current = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / CURRENT_CYCLE);
  ctx.drawImage(backdrop, 0, 0, W, H);

  ctx.globalAlpha = 0.38;
  ctx.fillStyle = '#cfe9ee';
  ctx.beginPath();
  for (const m of snow) {
    const mx = m.x + Math.sin(t * 0.4 + m.ph) * 12;
    const my = wrap(m.y - t * m.spd, H);
    ctx.moveTo(mx + m.r, my);
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.globalAlpha = 1;

  const kn = (0.2 + 1.3 * current).toFixed(1);
  if (kn !== lastKn) {
    lastKn = kn;
    readout.textContent = `${kn} kn`;
  }

  for (const col of colonies) {
    // feeding tentacles, drawn behind the heads
    ctx.beginPath();
    for (const p of col.polyps) {
      const ext = smooth(0.15, 0.8, Math.sin(t * TENT_SPEED - p.x * TENT_TRAVEL + col.phase * 1.7));
      if (ext < 0.05) continue;
      const sway = swayAt(p, col.phase, t, current);
      const hx = p.x + Math.cos(p.up) * p.len + sway;
      const hy = p.y + Math.sin(p.up) * p.len;
      for (let k = 0; k < TENTACLES; k++) {
        const a = p.up + (k / (TENTACLES - 1) - 0.5) * 1.6;
        const reach = TENTACLE_LEN * col.scale * ext;
        const tx = hx + Math.cos(a) * reach + sway * 0.4;
        const ty = hy + Math.sin(a) * reach;
        const qx = hx + Math.cos(a) * reach * 0.5 + Math.sin(t * 2.2 + k * 1.7 + p.x * 0.05) * 2.4;
        const qy = hy + Math.sin(a) * reach * 0.5;
        ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo(qx, qy, tx, ty);
      }
    }
    ctx.strokeStyle = col.tentacle;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // stalks
    ctx.beginPath();
    for (const p of col.polyps) {
      const sway = swayAt(p, col.phase, t, current);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(p.up) * p.len + sway, p.y + Math.sin(p.up) * p.len);
    }
    ctx.strokeStyle = col.color;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.stroke();

    // heads
    ctx.beginPath();
    for (const p of col.polyps) {
      const sway = swayAt(p, col.phase, t, current);
      const hx = p.x + Math.cos(p.up) * p.len + sway;
      const hy = p.y + Math.sin(p.up) * p.len;
      ctx.moveTo(hx + p.size, hy);
      ctx.arc(hx, hy, p.size, 0, Math.PI * 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = col.color;
    ctx.fill();
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

build();
render(performance.now());
new ResizeObserver(build).observe(hero);
requestAnimationFrame(frame);
