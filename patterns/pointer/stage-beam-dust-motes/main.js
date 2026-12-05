/**
 * Stage beam: a spotlight hangs above the stage and glides after the pointer, casting a
 * volumetric cone and a pool of light on the boards. Dust motes drift through the air and
 * glitter only where the beam catches them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MOTES = 620; // dust motes in the air
const BEAM_SOURCE_Y = -0.3; // light source y, as a share of height above the stage
const POOL_Y = 0.84; // floor line where the pool of light lands, share of height
const SOURCE_HALF = 0.05; // half-width of the beam at the source, share of width
const POOL_HALF = 0.3; // half-width of the pool at the floor, share of width
const FOLLOW = 2.2; // smoothing rate of the beam toward the pointer (1/s)
const MOTE_DRIFT = 12; // px/s baseline wander of the dust
const GLOW_GAIN = 0.85; // how brightly a mote inside the beam glitters
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.theatre');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// One soft mote sprite, drawn once and blitted per mote.
const moteSprite = document.createElement('canvas');
moteSprite.width = moteSprite.height = 32;
{
  const g = moteSprite.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255, 244, 220, 1)');
  grad.addColorStop(0.4, 'rgba(255, 236, 200, 0.5)');
  grad.addColorStop(1, 'rgba(255, 236, 200, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const motes = [];
for (let i = 0; i < MOTES; i++) {
  motes.push({
    x: Math.random() * width,
    y: Math.random() * height * POOL_Y,
    vx: (Math.random() - 0.5) * 2 * MOTE_DRIFT,
    vy: (Math.random() - 0.5) * 1.2 * MOTE_DRIFT,
    s: 2 + Math.random() * 3.4, // sprite draw size in px
    baseA: 0.04 + Math.random() * 0.07,
    phase: Math.random() * Math.PI * 2,
    tw: 2 + Math.random() * 4.5, // twinkle speed
  });
}

const pointer = { x: width / 2, y: height * 0.5 };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

let beamX = pointer.x;
let last = performance.now();

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;

  beamX += (pointer.x - beamX) * (1 - Math.exp(-dt * FOLLOW));
  const sy = height * BEAM_SOURCE_Y;
  const py = height * POOL_Y;
  const sh = width * SOURCE_HALF;
  const ph = width * POOL_HALF;
  const span = py - sy;

  ctx.fillStyle = '#0a0908';
  ctx.fillRect(0, 0, width, height);
  // The boards: a dark floor with a faint edge where the light lands.
  ctx.fillStyle = '#070505';
  ctx.fillRect(0, py, width, height - py);
  ctx.fillStyle = 'rgba(255, 240, 220, 0.05)';
  ctx.fillRect(0, py, width, 1);

  // The beam: three nested cones for a soft volumetric edge.
  ctx.globalCompositeOperation = 'lighter';
  const layers = [
    [2.2, 1.35, 0.09, 0.012],
    [1.4, 1.1, 0.13, 0.03],
    [1, 1, 0.2, 0.05],
  ];
  for (const [sMul, pMul, aTop, aBot] of layers) {
    const grad = ctx.createLinearGradient(0, sy, 0, py);
    grad.addColorStop(0, `rgba(255, 236, 200, ${aTop})`);
    grad.addColorStop(1, `rgba(255, 236, 200, ${aBot})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(beamX - sh * sMul, sy);
    ctx.lineTo(beamX - ph * pMul, py);
    ctx.lineTo(beamX + ph * pMul, py);
    ctx.lineTo(beamX + sh * sMul, sy);
    ctx.closePath();
    ctx.fill();
  }
  // The pool of light on the boards.
  ctx.save();
  ctx.translate(beamX, py);
  ctx.scale(1, 0.24);
  const pool = ctx.createRadialGradient(0, 0, 10, 0, 0, ph);
  pool.addColorStop(0, 'rgba(255, 238, 205, 0.42)');
  pool.addColorStop(1, 'rgba(255, 238, 205, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(-ph, -ph, ph * 2, ph * 2);
  ctx.restore();

  // The dust: every mote wanders; only motes inside the cone (or pool) glitter.
  for (const m of motes) {
    m.x += (m.vx + Math.sin(t * 0.7 + m.phase) * 4) * dt;
    m.y += (m.vy + Math.cos(t * 0.5 + m.phase) * 2.5) * dt;
    if (m.x < -10) m.x += width + 20;
    else if (m.x > width + 10) m.x -= width + 20;
    if (m.y < -10) m.y += py + 20;
    else if (m.y > py + 10) m.y -= py + 20;

    const hw = sh + ((ph - sh) * (m.y - sy)) / span;
    const ax = Math.abs(m.x - beamX);
    let lit = 0;
    if (ax < hw && m.y > sy && m.y < py) {
      lit = 1 - ax / hw;
      lit *= lit;
    }
    if (m.y > py - 30 && ax < ph) {
      lit = Math.max(lit, 0.3 * (1 - ax / ph));
    }
    const tw = 0.5 + 0.5 * Math.sin(t * m.tw + m.phase);
    const alpha = m.baseA + lit * GLOW_GAIN * (0.3 + 0.7 * tw);
    const size = m.s * (1 + lit * 1.6);
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(moteSprite, m.x - size / 2, m.y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
