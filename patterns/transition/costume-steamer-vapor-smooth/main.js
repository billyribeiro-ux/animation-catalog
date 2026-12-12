/**
 * Costume steamer vapor smooth. The old page sits wrinkled under crease overlays; on
 * click a steamer head sweeps the frame in four horizontal passes trailing a plume of
 * steam. Behind the plate the creases are clipped away and the crisp new page shows
 * through; the smoothing front rides the plate until the whole sheet lies flat.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BANDS = [             // one pass per band, yTop is the plate's line as a frame fraction
  { yTop: 0.88, dir: 1 },
  { yTop: 0.55, dir: -1 },
  { yTop: 0.20, dir: 1 },
  { yTop: 0, dir: -1 },
];
const START_AT = 0.10;      // seconds after the click before the first pass
const SWEEP_S = 0.34;       // seconds for one horizontal pass
const HOP_S = 0.03;         // seconds to hop between bands
const STEAM_RATE = 90;      // puffs per second while the plate is on stage
const STEAM_LIFE = 0.28;    // seconds a puff lives (trail length comes from the plate's speed)
const CREASES = 15;
// ---------------------------------------------------------------------------------------------

const sheetA = document.querySelector('[data-sheet-a]');
const front = document.querySelector('[data-front]');
const iron = document.querySelector('[data-iron]');
const canvas = document.querySelector('[data-steam]');
const ctx = canvas.getContext('2d');

// Crumple the old sheet: seeded crease lines with a highlight companion, soft patches.
const SEED = [
  [12, 8, 58, 24], [31, -4, 72, -18], [52, 12, 44, 30], [68, -8, 66, 14], [84, 6, 52, -26],
  [22, 46, 48, 12], [44, 38, 60, -14], [63, 52, 42, 20], [78, 44, 56, -22], [8, 72, 50, 16],
  [35, 78, 62, -10], [58, 70, 46, 24], [74, 82, 58, -18], [90, 60, 44, 26], [16, 30, 40, -8],
];
SEED.forEach(([x, y, len, angle], i) => {
  const c = document.createElement('div');
  c.className = 'crease';
  c.style.cssText = `left:${x}vw;top:${y}vh;width:2px;height:${len}vh;` +
    `transform:rotate(${angle}deg);` + (i % 3 === 0 ? 'opacity:0.85;' : '');
  c.innerHTML = '<i></i><i></i>';
  sheetA.appendChild(c);
});
[[6, 20, 44, 34], [48, 10, 50, 40], [70, 62, 42, 30], [14, 66, 48, 26], [56, 58, 40, 36]]
  .forEach(([x, y, w, h]) => {
    const p = document.createElement('div');
    p.className = 'patch';
    p.style.cssText = `left:${x}vw;top:${y}vh;width:${w}vw;height:${h}vh;`;
    sheetA.appendChild(p);
  });

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
function sizeCanvas() {
  canvas.width = Math.round(window.innerWidth * DPR);
  canvas.height = Math.round(window.innerHeight * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
sizeCanvas();

// A soft cool-grey puff sprite, dense enough to read on both paper and slate.
const sprite = document.createElement('canvas');
sprite.width = sprite.height = 64;
const sctx = sprite.getContext('2d');
const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
grad.addColorStop(0, 'rgba(236,240,246,0.95)');
grad.addColorStop(0.55, 'rgba(226,232,240,0.5)');
grad.addColorStop(1, 'rgba(226,232,240,0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 64, 64);

// The plate's state, scrubbed by the master timeline.
const sweep = { px: -0.06, band: 0, lift: 0 };
const pass = gsap.timeline({ paused: true });
pass.to(sweep, { px: 1.06, duration: SWEEP_S, ease: 'none' }, START_AT);
pass.to(sweep, { band: 1, duration: HOP_S }, START_AT + SWEEP_S);
pass.to(sweep, { px: -0.06, duration: SWEEP_S, ease: 'none' }, START_AT + SWEEP_S + HOP_S);
pass.to(sweep, { band: 2, duration: HOP_S }, START_AT + 2 * (SWEEP_S + HOP_S));
pass.to(sweep, { px: 1.06, duration: SWEEP_S, ease: 'none' }, START_AT + 2 * (SWEEP_S + HOP_S) + HOP_S);
pass.to(sweep, { band: 3, duration: HOP_S }, START_AT + 3 * SWEEP_S + 2 * HOP_S);
pass.to(sweep, { px: -0.06, duration: SWEEP_S, ease: 'none' }, START_AT + 3 * SWEEP_S + 2 * HOP_S + HOP_S);
pass.to(sweep, { lift: 1, duration: 0.16, ease: 'power2.in' }, START_AT + 4 * SWEEP_S + 2 * HOP_S);
pass.set(front, { autoAlpha: 0 }, START_AT + 4 * SWEEP_S + 2 * HOP_S);
pass.set(iron, { autoAlpha: 1 }, START_AT - 0.02);
pass.set(iron, { autoAlpha: 0 }, START_AT + 4 * SWEEP_S + 2 * HOP_S + 0.2);

// The crisp page's copy arrives after the plate has left the text zone for good.
pass.to('.view-b .rise', { autoAlpha: 1, y: 0, duration: 0.26, stagger: 0.035, ease: 'power3.out' }, 1.56);
pass.set('.view-a', { autoAlpha: 0 }, 1.9);

gsap.set('.view-b .rise', { autoAlpha: 0, y: 24 });

function bandLines() {
  return BANDS.map((b) => b.yTop * window.innerHeight);
}

// The wrinkled remainder: the single strip above the smoothing front's line. The
// front glides between band lines during the hops, so at any instant the old sheet
// is clipped to one clean horizontal edge and the crisp page shows below it.
function frontClip(frontY) {
  const W = window.innerWidth;
  return `polygon(0 0, ${W}px 0, ${W}px ${frontY.toFixed(1)}px, 0 ${frontY.toFixed(1)}px)`;
}

// Steam particles.
const puffs = [];
let spawnAcc = 0;
let lastSpawnX = null;
function spawnSteam(x, y, dir, dt) {
  spawnAcc += dt * STEAM_RATE;
  while (spawnAcc > 1) {
    spawnAcc -= 1;
    puffs.push({
      x: x + (Math.random() - 0.5) * 34,
      y: y + 6 + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 46 - dir * 24,
      vy: -50 - Math.random() * 110,
      r: 13 + Math.random() * 13,
      life: STEAM_LIFE * (0.8 + Math.random() * 0.4),
      age: 0,
    });
  }
  lastSpawnX = x;
}

let active = false;
gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(0.05, deltaMS / 1000);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const prog = pass.progress();
  const running = pass.isActive();

  // Plate position from the scrubbed state.
  const cur = Math.min(BANDS.length - 1, Math.floor(sweep.band + 0.5));
  const frac = sweep.band - Math.floor(sweep.band);
  const lines = bandLines();
  const k0 = Math.min(BANDS.length - 1, Math.floor(sweep.band));
  const k1 = Math.min(BANDS.length - 1, k0 + 1);
  const plateY = lines[k0] + (lines[k1] - lines[k0]) * frac - sweep.lift * H * 0.4;
  const frontY = lines[k0] + (lines[k1] - lines[k0]) * frac;
  const plateX = sweep.px * W;
  const dir = BANDS[cur].dir;

  if (running && prog > 0 && prog < 1) {
    if (!active) active = true;
    gsap.set(iron, { x: plateX, y: plateY, scaleX: dir, rotation: dir === 1 ? 0 : 0 });
    gsap.set(front, { y: frontY - 55, autoAlpha: 0.85 });
    sheetA.style.clipPath = frontClip(frontY);
    if (sweep.lift < 0.4) spawnSteam(plateX - dir * 46, plateY + 26, dir, dt);
  } else if (active && !running) {
    active = false;
    gsap.set(front, { autoAlpha: 0 });
    if (prog >= 1 || prog <= 0) {
      sheetA.style.clipPath = 'none';
    }
  }

  // Steam: fade, drift, draw.
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.age += dt;
    if (p.age >= p.life) { puffs.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += 34 * dt;
  }
  ctx.clearRect(0, 0, W, H);
  for (const p of puffs) {
    const t = p.age / p.life;
    ctx.globalAlpha = Math.min(1, t * 6) * (1 - t) * 0.72;
    ctx.drawImage(sprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;
});

document.querySelector('.btn-next').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 0) pass.play(0);
});
document.querySelector('.btn-back').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 1) pass.reverse();
});

window.addEventListener('resize', () => {
  sizeCanvas();
});
