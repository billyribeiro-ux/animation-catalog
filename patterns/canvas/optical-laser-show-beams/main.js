/**
 * Concert laser fans in haze. Each fixture owns one baked beam sprite — a soft-edged taper
 * that fades along its length — rotated and scaled per beam every frame, so the whole show
 * is a handful of drawImage calls. Sweeping fans intersect a baked floor, drop light pools
 * where they land, and a slow crowd of haze blobs and silhouettes gives the light something
 * to hit.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIXTURE_U = [0.1, 0.3, 0.5, 0.7, 0.9]; // truss positions, fraction of width
const COLORS = ['#ff2d78', '#22d3ee', '#ffb020', '#8b5cf6', '#4ade80'];
const BEAMS_PER = 3;        // beams in each fan
const FAN_SPREAD = 0.16;    // radians between neighbouring beams
const SWEEP = 0.85;         // max swing of a fan, radians
const TRUSS = 0.1;          // truss height, fraction of height
const FLOOR = 0.86;         // floor line, fraction of height
const HAZE_BLOBS = 6;
const BEAM_PULSE = 2.3;     // rad/s of each fan's brightness pulse
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const fixtures = FIXTURE_U.map((u, i) => ({
  u,
  color: COLORS[i % COLORS.length],
  base: (0.5 - u) * 1.15,
  amp: SWEEP * (0.55 + rand() * 0.45),
  speed: 0.27 + rand() * 0.2,
  phase: i * 2.4,
  sprite: null,
}));

// One beam sprite per colour: bright at the head, gone by the tail, soft at the edges.
function bakeBeam(color) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 64;
  const g = c.getContext('2d');
  const along = g.createLinearGradient(0, 0, 320, 0);
  along.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  along.addColorStop(0.18, 'rgba(255, 255, 255, 0.4)');
  along.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  along.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = along;
  g.fillRect(0, 0, 320, 64);
  g.globalCompositeOperation = 'destination-in';
  const across = g.createLinearGradient(0, 0, 0, 64);
  across.addColorStop(0, 'rgba(0, 0, 0, 0)');
  across.addColorStop(0.5, 'rgba(0, 0, 0, 1)');
  across.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = across;
  g.fillRect(0, 0, 320, 64);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, 320, 64);
  return c;
}
fixtures.forEach((f) => {
  f.sprite = bakeBeam(f.color);
});

const hazeSprite = document.createElement('canvas');
hazeSprite.width = 256;
hazeSprite.height = 256;
{
  const g = hazeSprite.getContext('2d');
  const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, 'rgba(200, 205, 235, 0.5)');
  rg.addColorStop(0.5, 'rgba(200, 205, 235, 0.16)');
  rg.addColorStop(1, 'rgba(200, 205, 235, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 256, 256);
}

const poolSprite = document.createElement('canvas');
poolSprite.width = 160;
poolSprite.height = 48;
{
  const g = poolSprite.getContext('2d');
  g.translate(80, 24);
  g.scale(1, 0.3);
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 78);
  rg.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  rg.addColorStop(0.6, 'rgba(255, 255, 255, 0.18)');
  rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = rg;
  g.fillRect(-80, -80, 160, 160);
}

const haze = [];
for (let i = 0; i < HAZE_BLOBS; i++) {
  haze.push({
    u: rand(),
    v: 0.45 + rand() * 0.45,
    size: 0.5 + rand() * 0.55,
    alpha: 0.05 + rand() * 0.045,
    wx: 0.4 + rand() * 0.5,
    wy: 0.3 + rand() * 0.4,
    p1: rand() * TAU,
    p2: rand() * TAU,
  });
}

let W = 1;
let H = 1;
let unit = 1;
let crowd = null;
const bg = document.createElement('canvas');
const bctx = bg.getContext('2d');

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.4, Math.min(W / 1280, H / 720)));
  const floorY = H * FLOOR;
  bg.width = canvas.width;
  bg.height = canvas.height;
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = bctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#06070d');
  sky.addColorStop(0.7, '#0a0b14');
  sky.addColorStop(1, '#120e1c');
  bctx.fillStyle = sky;
  bctx.fillRect(0, 0, W, H);
  const glow = bctx.createRadialGradient(W * 0.5, floorY, 0, W * 0.5, floorY, W * 0.42);
  glow.addColorStop(0, 'rgba(110, 90, 190, 0.16)');
  glow.addColorStop(1, 'rgba(110, 90, 190, 0)');
  bctx.fillStyle = glow;
  bctx.fillRect(0, 0, W, H);
  crowd = new Path2D();
  crowd.moveTo(-30, H + 30);
  let x = -30;
  while (x < W + 60) {
    const r = (11 + rand() * 15) * unit;
    const topY = floorY - r * (0.15 + rand() * 0.45);
    crowd.lineTo(x, topY + r * 0.7);
    crowd.arc(x + r, topY + r * 0.7, r, Math.PI, 0, false);
    x += r * 2 + (2 + rand() * 12) * unit;
    crowd.lineTo(x, topY + r * 0.7);
  }
  crowd.lineTo(W + 60, H + 30);
  crowd.closePath();
}

function paint(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(bg, 0, 0, W, H);
  const floorY = H * FLOOR;
  const trussY = H * TRUSS;

  ctx.globalCompositeOperation = 'lighter';
  for (const h of haze) {
    const hx = (h.u + 0.06 * Math.sin(t * h.wx + h.p1)) * W;
    const hy = (h.v + 0.04 * Math.sin(t * h.wy + h.p2)) * H;
    const size = h.size * W;
    ctx.globalAlpha = h.alpha;
    ctx.drawImage(hazeSprite, hx - size / 2, hy - size / 2, size, size);
  }

  for (const f of fixtures) {
    const ox = f.u * W;
    const pulse = 0.5 + 0.5 * Math.sin(t * BEAM_PULSE + f.phase * 2);
    for (let j = 0; j < BEAMS_PER; j++) {
      const th = f.base + f.amp * Math.sin(t * f.speed + f.phase) + (j - 1) * FAN_SPREAD;
      const dirX = Math.sin(th);
      const dirY = Math.cos(th);
      const L = Math.min((floorY - trussY) / Math.max(0.25, dirY), Math.hypot(W, H) * 1.1);
      const thick = (j === 1 ? 26 : 18) * unit;
      ctx.save();
      ctx.translate(ox, trussY);
      ctx.rotate(Math.atan2(dirY, dirX));
      ctx.globalAlpha = (0.3 + 0.3 * pulse) * (j === 1 ? 1 : 0.72);
      ctx.drawImage(f.sprite, 0, -thick / 2, L, thick);
      ctx.restore();
      if (dirY > 0.22) {
        const tt = (floorY - trussY) / dirY;
        const poolX = ox + dirX * tt;
        if (poolX > -120 && poolX < W + 120) {
          const pw = (90 + tt * 0.16) * unit;
          ctx.globalAlpha = 0.4 * dirY * (0.3 + 0.3 * pulse);
          ctx.drawImage(poolSprite, poolX - pw / 2, floorY - 12 * unit, pw, 24 * unit);
        }
      }
    }
  }

  // Crowd and hardware sit over the light so silhouettes read against the haze.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#04050a';
  ctx.fill(crowd);
  ctx.fillStyle = '#10141c';
  ctx.fillRect(0, trussY - 4 * unit, W, 7 * unit);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(0, trussY - 4 * unit, W, 1);
  for (const f of fixtures) {
    const ox = f.u * W;
    const fw = 30 * unit;
    ctx.fillStyle = '#171b24';
    ctx.beginPath();
    ctx.roundRect(ox - fw / 2, trussY + 2 * unit, fw, 17 * unit, 4 * unit);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(t * BEAM_PULSE + f.phase * 2);
    ctx.globalAlpha = 0.5 + 0.5 * pulse;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(ox, trussY + 19 * unit, 3.4 * unit, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

let last = 0;
function frame(now) {
  const t = now / 1000;
  last = t;
  paint(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
paint(0);
requestAnimationFrame(frame);
