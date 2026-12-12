/**
 * Chandelier crash page transition. A crystal chandelier swings down from the dome on its
 * hoist cable and crashes centre-frame; crystals spray outward, streaks of scattered light
 * sweep the room, and the glitter settles over the new page as it brightens.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IMPACT_AT = 0.9; // seconds after the click the chandelier reaches centre frame
const SWING = 0.9;     // seconds of the swing from the dome down to centre
const DROP = 0.75;     // seconds the hoist cable pays out
const REST_H = 0.083;  // cable length while the fixture hangs aloft, as a fraction of the viewport height
const HANG = 0.58;     // rest height of the fixture as a fraction of the viewport height
const CRYSTALS = 56;   // crystals on the fixture
const BURST = 230;     // crystal fragments sprayed at the impact
const RAYS = 7;        // streaks of scattered light
// ---------------------------------------------------------------------------------------------

const oldBits = [...document.querySelectorAll('[data-old]')];
const before = document.querySelector('[data-before]');
const after = document.querySelector('[data-after]');
const afterCore = document.querySelector('[data-after-core]');
const afterBits = [...document.querySelectorAll('[data-new]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('.drop-trigger');
const back = document.querySelector('.chandelier-return');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function sizeCanvas() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', sizeCanvas);
sizeCanvas();

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry(2026);
const crystals = [];
for (let i = 0; i < CRYSTALS; i++) {
  const ring = i < 34 ? 0 : 1;
  const idx = ring === 0 ? i : i - 34;
  const count = ring === 0 ? 34 : CRYSTALS - 34;
  crystals.push({
    ang: (idx / count) * Math.PI * 2,
    r: ring === 0 ? 140 : 95,
    base: ring === 0 ? 14 : 66,
    len: 24 + rand() * 30,
    size: 3.6 + rand() * 3.4,
    detaches: rand() < 0.62,
  });
}

const parts = [];
const rays = [];
let start = null;
let lastNow = null;
let impactDone = false;
let impact = { x: 0, y: 0 };
let pass = null;

function fixtureState(t) {
  const dropT = Math.min(1, t / DROP);
  const paid = 1 - (1 - dropT) ** 3;
  const L = (REST_H + (HANG - REST_H) * paid) * H;
  const omega = Math.PI / SWING;
  // The pass begins from the aloft rest pose (plumb under the hoist) and blends
  // into the swing; from 0.45 s on the path is the one the drop has always had.
  const ramp = Math.min(1, t / 0.45);
  let theta = 1.05 * Math.cos(omega * t) * (ramp * ramp * (3 - 2 * ramp));
  if (t > IMPACT_AT) {
    // The settled sway is kept small so the fixture stops short of the copy column.
    theta = 1.05 * Math.exp(-3.6 * (t - IMPACT_AT)) * Math.cos(omega * t) + 0.05 * Math.sin(t * 1.1);
  }
  return { x: W / 2 + Math.sin(theta) * L, y: Math.cos(theta) * L };
}

function spawnBurst(fx, fy) {
  parts.length = 0;
  rays.length = 0;
  for (let i = 0; i < BURST; i++) {
    const a = rand() * Math.PI * 2;
    const sp = 160 + rand() * 340;
    parts.push({
      x: fx + Math.cos(a) * (30 + rand() * 110),
      y: fy + Math.sin(a) * (12 + rand() * 40),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.55 - 110,
      size: 2 + rand() * 4,
      rot: rand() * Math.PI,
      vr: (rand() - 0.5) * 9,
      life: 1.2 + rand() * 1.4,
      age: 0,
      tint: rand() < 0.22 ? '255,214,150' : '214,234,255',
    });
  }
  for (let i = 0; i < RAYS; i++) {
    rays.push({ a: (i / RAYS) * Math.PI * 2 + rand() * 0.5, len: 280 + rand() * 340, w: 1.4 + rand() * 2 });
  }
}

function stepParts(dt) {
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.age >= p.life) continue;
    p.age += dt;
    p.vy += 320 * dt;
    p.vx *= 1 - 0.6 * dt;
    p.vy *= 1 - 0.36 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
}

function drawDiamond(x, y, s, rot, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.7, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawScene(t) {
  const flare = t - IMPACT_AT;
  ctx.globalCompositeOperation = 'lighter';

  // Impact flash.
  if (flare >= 0 && flare < 0.6) {
    const k = 1 - flare / 0.6;
    const g = ctx.createRadialGradient(impact.x, impact.y, 0, impact.x, impact.y, 160 + flare * 900);
    g.addColorStop(0, 'rgba(255,240,205,' + (0.75 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,240,205,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,238,205,' + (0.16 * k).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  // Streaks of scattered light.
  if (flare >= 0 && flare < 1.6) {
    const k = Math.sin(Math.min(1, flare / 1.6) * Math.PI);
    for (const r of rays) {
      const a = r.a + flare * 0.12;
      const ex = impact.x + Math.cos(a) * r.len;
      const ey = impact.y + Math.sin(a) * r.len * 0.72;
      const g = ctx.createLinearGradient(impact.x, impact.y, ex, ey);
      g.addColorStop(0, 'rgba(255,236,200,' + (0.5 * k).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,236,200,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = r.w;
      ctx.beginPath();
      ctx.moveTo(impact.x, impact.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  }

  // Crystal fragments.
  for (const p of parts) {
    if (p.age >= p.life) continue;
    const k = 1 - p.age / p.life;
    drawDiamond(p.x, p.y, p.size * (0.6 + 0.4 * k), p.rot, 'rgb(' + p.tint + ')', 0.85 * k);
  }
  ctx.globalCompositeOperation = 'source-over';

  // Hoist cable and drum.
  const f = fixtureState(t);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(216,201,160,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2, 0);
  ctx.lineTo(f.x, f.y);
  ctx.stroke();
  ctx.fillStyle = '#6f6250';
  ctx.beginPath();
  ctx.arc(W / 2, 6, 9, 0, Math.PI * 2);
  ctx.fill();

  // Fixture: brass rings, candles and the crystals that did not tear off.
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.strokeStyle = '#b59a63';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 14, 140, 40, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 66, 95, 27, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#b59a63';
  ctx.fillRect(-5, -24, 10, 38);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cx = Math.cos(a) * 140;
    const cy = 14 + Math.sin(a) * 40;
    ctx.fillStyle = '#d8cba4';
    ctx.fillRect(cx - 2.4, cy - 18, 4.8, 15);
    const flick = 0.55 + 0.45 * Math.sin(t * 7 + i * 2.1);
    ctx.fillStyle = 'rgba(255,196,110,' + flick.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < crystals.length; i++) {
    const c = crystals[i];
    if (impactDone && c.detaches) continue;
    const cx = Math.cos(c.ang) * c.r;
    const cy = c.base + Math.sin(c.ang) * (c.r === 140 ? 40 : 27);
    const by = cy + c.len;
    const mid = (cy + by) / 2;
    const tw = 0.45 + 0.55 * Math.sin(t * 6 + i * 1.7);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#d7e6f8';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 2);
    ctx.lineTo(cx + c.size, mid);
    ctx.lineTo(cx, by);
    ctx.lineTo(cx - c.size, mid);
    ctx.closePath();
    ctx.fill();
    if (tw > 0.78) {
      ctx.globalAlpha = Math.min(1, (tw - 0.78) * 3);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - c.size * 2.2, mid);
      ctx.lineTo(cx + c.size * 2.2, mid);
      ctx.moveTo(cx, mid - c.size * 2.2);
      ctx.lineTo(cx, mid + c.size * 2.2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** The page at rest: the unlit fixture hanging aloft on its cable, a dark silhouette
 *  with a faint sheen, rim-lit as if a street door had been left open stage left. */
function drawRest() {
  const fx = W / 2;
  const fy = REST_H * H;
  ctx.globalCompositeOperation = 'source-over';

  // Hoist cable running up out of the top of the frame, and the dark hoist wheel.
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(203,197,180,0.3)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(fx, 0);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.fillStyle = '#14161d';
  ctx.beginPath();
  ctx.arc(fx, 7, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(203,197,180,0.38)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(fx, 7, 6.4, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();

  ctx.save();
  ctx.translate(fx, fy);
  // Dim door light from stage left, dying out across the fixture.
  const rim = ctx.createLinearGradient(-150, 0, 150, 0);
  rim.addColorStop(0, 'rgba(214,205,180,0.42)');
  rim.addColorStop(0.5, 'rgba(214,205,180,0.12)');
  rim.addColorStop(1, 'rgba(214,205,180,0.03)');

  // Rings: near-black brass with the rim catching what light there is.
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(41,39,33,0.95)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 140, 40, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = rim;
  ctx.beginPath();
  ctx.ellipse(0, 14, 140, 40, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(41,39,33,0.95)';
  ctx.beginPath();
  ctx.ellipse(0, 66, 95, 27, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = rim;
  ctx.beginPath();
  ctx.ellipse(0, 66, 95, 27, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Crown stem, dark with a lit left edge.
  ctx.fillStyle = '#191712';
  ctx.fillRect(-5, -24, 10, 38);
  ctx.fillStyle = rim;
  ctx.fillRect(-5, -24, 1.8, 38);

  // Candles, unlit: dark wicks, the door-side ones catching the rim.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cx = Math.cos(a) * 140;
    const cy = 14 + Math.sin(a) * 40;
    ctx.fillStyle = '#151310';
    ctx.fillRect(cx - 2.4, cy - 18, 4.8, 15);
    if (Math.cos(a) < 0.3) {
      ctx.fillStyle = rim;
      ctx.fillRect(cx - 2.4, cy - 18, 1.3, 15);
    }
  }

  // Crystals: dark glass, a faint sheen along the door-lit facet, the odd glint.
  for (let i = 0; i < crystals.length; i++) {
    const c = crystals[i];
    const cx = Math.cos(c.ang) * c.r;
    const cy = c.base + Math.sin(c.ang) * (c.r === 140 ? 40 : 27);
    const by = cy + c.len;
    const mid = (cy + by) / 2;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#333d49';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 2);
    ctx.lineTo(cx + c.size, mid);
    ctx.lineTo(cx, by);
    ctx.lineTo(cx - c.size, mid);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 2);
    ctx.lineTo(cx - c.size, mid);
    ctx.lineTo(cx, by);
    ctx.stroke();
    if (i % 7 === 0) {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = 'rgba(226,233,244,0.5)';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 2);
      ctx.lineTo(cx - c.size, mid);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dtReal = lastNow === null ? 0.016 : Math.min(0.12, (now - lastNow) / 1000);
  lastNow = now;
  ctx.clearRect(0, 0, W, H);
  if (start === null) {
    drawRest();
    return;
  }
  const t = (now - start) / 1000;
  if (!impactDone && t >= IMPACT_AT) {
    impactDone = true;
    impact = fixtureState(IMPACT_AT);
    spawnBurst(impact.x, impact.y);
  }
  const steps = Math.max(1, Math.min(6, Math.ceil(dtReal / 0.033)));
  for (let s = 0; s < steps; s++) stepParts(dtReal / steps);
  drawScene(t);
}
requestAnimationFrame(frame);

function toStart() {
  if (pass) {
    pass.kill();
    pass = null;
  }
  start = null;
  impactDone = false;
  parts.length = 0;
  rays.length = 0;
  gsap.set(before, { autoAlpha: 1, filter: 'brightness(1)' });
  gsap.set(oldBits, { autoAlpha: 1, y: 0 });
  gsap.set(after, { autoAlpha: 0 });
  gsap.set(afterCore, { filter: 'brightness(0.55)' });
  gsap.set(afterBits, { autoAlpha: 0, y: 18 });
}

toStart();

function runPass() {
  if (pass) return;
  start = performance.now();
  impactDone = false;
  pass = gsap.timeline({
    onComplete() {
      pass = null;
    },
  });
  pass
    .to(oldBits, { autoAlpha: 0, y: -14, duration: 0.26, stagger: 0.04, ease: 'power2.in' }, 0)
    .to(before, { filter: 'brightness(0.45)', duration: 0.5, ease: 'power1.inOut' }, 0)
    .set(before, { autoAlpha: 0 }, IMPACT_AT + 0.05)
    .to(after, { autoAlpha: 1, duration: 0.32, ease: 'power1.out' }, IMPACT_AT + 0.04)
    .to(afterCore, { filter: 'brightness(1)', duration: 0.34, ease: 'power2.out' }, IMPACT_AT + 0.04)
    .to(afterBits, { autoAlpha: 1, y: 0, duration: 0.24, stagger: 0.04, ease: 'power2.out' }, IMPACT_AT + 0.34);
}

trigger.addEventListener('click', runPass);
back.addEventListener('click', toStart);
