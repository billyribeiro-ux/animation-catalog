import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const GRAVEL_COUNT = 520;
const TRACK_LINKS = 16;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const els = {
  kicker: document.getElementById('stage-kicker'),
  title: document.getElementById('stage-title'),
  sub: document.getElementById('stage-sub'),
  dist: document.getElementById('tele-dist'),
  meta: document.getElementById('tele-meta'),
  fill: document.getElementById('route-fill'),
  dot: document.getElementById('route-dot'),
  cue: document.getElementById('scroll-cue'),
  lbl0: document.getElementById('lbl-0'),
  lbl1: document.getElementById('lbl-1'),
  lbl2: document.getElementById('lbl-2'),
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BEATS = [
  {
    kicker: 'Bay 03 · 04:42 EST',
    title: 'Loaded for the pad.',
    sub: 'Eighteen million pounds balanced dead-level on hydraulic jacks as the stack clears the assembly hall doors.',
  },
  {
    kicker: 'Crawlerway · Mile 1.7',
    title: 'Car-sized steel links.',
    sub: 'Each track shoe weighs a ton, crushing rounded Alabama river rock to keep sparks off the causeway.',
  },
  {
    kicker: 'Pad 39A · 14:18 EST',
    title: 'Pad in sight.',
    sub: 'A steady walking pace climbs the five-degree concrete ramp toward the lightning towers and ocean haze.',
  },
];

// Deterministic PRNG for repeatable gravel & clouds
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(3901);
const gravel = Array.from({ length: GRAVEL_COUNT }, () => ({
  u: rng(),
  v: rng(),
  rx: 2 + rng() * 5.2,
  ry: 1.4 + rng() * 3.1,
  rot: rng() * Math.PI,
  shade: 0.72 + rng() * 0.42,
  warm: rng(),
}));

const dustSeed = Array.from({ length: 44 }, () => ({
  x: rng(),
  y: rng(),
  r: 0.6 + rng() * 1.4,
  a: 0.25 + rng() * 0.55,
}));

const skyBands = Array.from({ length: 7 }, (_, i) => ({
  x: rng(),
  y: 0.14 + i * 0.048,
  w: 0.18 + rng() * 0.24,
  h: 0.018 + rng() * 0.025,
}));

let W = 1280;
let H = 720;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function lerpColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgb(c, a = 1) {
  return a === 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

// ---------- SHARED VEHICLE + TOWER ----------
function drawCrawlerStack(x, y, scale, beltPhase, tilt = 0, groundDust = 0, showFlag = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Cast shadow on gravel lane
  const sh = ctx.createRadialGradient(0, 12, 12, 0, 12, 175);
  sh.addColorStop(0, 'rgba(18, 16, 14, 0.58)');
  sh.addColorStop(0.7, 'rgba(18, 16, 14, 0.25)');
  sh.addColorStop(1, 'rgba(18, 16, 14, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(6, 14, 176, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear track pair (slightly higher/farther)
  drawMiniTruck(-78, -8, 1.0, beltPhase + 0.1, '#262b30');
  drawMiniTruck(78, -8, 1.0, beltPhase + 0.1, '#262b30');

  // Front track pair
  drawMiniTruck(-88, 2, 1.08, beltPhase, '#1a1f24');
  drawMiniTruck(88, 2, 1.08, beltPhase, '#1a1f24');

  // Crawler main deck (remains dead-level via hydraulics!)
  ctx.save();
  ctx.rotate(tilt);

  // Hydraulic steering cylinders & corner columns
  ctx.fillStyle = '#d2d4d2';
  for (const cx of [-88, -68, 68, 88]) {
    ctx.fillRect(cx - 5, -36, 10, 26);
    ctx.fillStyle = '#4c5259';
    ctx.fillRect(cx - 7, -40, 14, 11);
    ctx.fillStyle = '#d2d4d2';
  }

  // Chassis slab (light steel gray with heavy truss ribs)
  ctx.fillStyle = '#8b939b';
  ctx.fillRect(-130, -56, 260, 22);
  ctx.fillStyle = '#626a73';
  ctx.fillRect(-130, -40, 260, 6);
  // Caution chevron stripe
  ctx.fillStyle = '#df8d2d';
  ctx.fillRect(-124, -53, 248, 3);
  // Cab window
  ctx.fillStyle = '#1f2c36';
  ctx.fillRect(102, -62, 22, 14);
  ctx.fillStyle = '#9fd3e8';
  ctx.fillRect(106, -59, 14, 6);
  // Exhaust louvers
  ctx.fillStyle = '#333940';
  for (let i = -92; i <= 42; i += 22) {
    ctx.fillRect(i, -50, 14, 7);
  }

  // Mobile Launcher base platform
  ctx.fillStyle = '#c9cdd0';
  ctx.fillRect(-118, -82, 236, 26);
  ctx.fillStyle = '#8a9198';
  ctx.fillRect(-118, -62, 236, 6);
  // Dark flame trench cutout indicator
  ctx.fillStyle = '#252a30';
  ctx.fillRect(-28, -82, 56, 18);
  // Deck railing
  ctx.strokeStyle = '#ecebe6';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-118, -89);
  ctx.lineTo(118, -89);
  ctx.stroke();

  // Umbilical launch tower (left side of platform)
  ctx.fillStyle = '#b9c0c6';
  ctx.fillRect(-98, -330, 44, 248);
  ctx.fillStyle = '#6f7780';
  ctx.fillRect(-98, -330, 8, 248);
  // Open steel lattice cross-bracing
  ctx.strokeStyle = '#3f474f';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let ly = -84; ly > -328; ly -= 28) {
    ctx.moveTo(-98, ly);
    ctx.lineTo(-54, ly - 28);
    ctx.moveTo(-54, ly);
    ctx.lineTo(-98, ly - 28);
    ctx.moveTo(-98, ly);
    ctx.lineTo(-54, ly);
  }
  ctx.stroke();
  // Swing arms connecting to rocket
  ctx.strokeStyle = '#d8dce0';
  ctx.lineWidth = 2.6;
  for (const ay of [-152, -206, -264]) {
    ctx.beginPath();
    ctx.moveTo(-54, ay);
    ctx.lineTo(-2, ay);
    ctx.stroke();
    ctx.fillStyle = '#e65a28';
    ctx.fillRect(-38, ay - 2.5, 10, 5);
  }
  // Lightning mast atop tower
  ctx.strokeStyle = '#dce2e7';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-76, -330);
  ctx.lineTo(-76, -365);
  ctx.stroke();
  ctx.fillStyle = '#ff5029';
  ctx.beginPath();
  ctx.arc(-76, -366, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Heavy lift rocket core + twin solid boosters
  // Core stage (orange tank)
  const coreGrad = ctx.createLinearGradient(-16, 0, 16, 0);
  coreGrad.addColorStop(0, '#9e431a');
  coreGrad.addColorStop(0.32, '#df7435');
  coreGrad.addColorStop(0.7, '#c75a23');
  coreGrad.addColorStop(1, '#6f2c12');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(-15, -268, 30, 178);

  // Interstage & upper stage (crisp white)
  ctx.fillStyle = '#e8e7e2';
  ctx.fillRect(-15, -310, 30, 42);
  ctx.fillStyle = '#202429';
  ctx.fillRect(-15, -274, 30, 6);
  ctx.fillRect(-15, -314, 30, 4);

  // Spacecraft capsule & abort tower
  ctx.fillStyle = '#f2f0ea';
  ctx.beginPath();
  ctx.moveTo(-14, -314);
  ctx.lineTo(-8, -338);
  ctx.lineTo(8, -338);
  ctx.lineTo(14, -314);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-5, -338);
  ctx.lineTo(0, -372);
  ctx.lineTo(5, -338);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d4d8dc';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -372);
  ctx.lineTo(0, -390);
  ctx.stroke();

  // Twin side boosters
  for (const bx of [-27, 13]) {
    const bGrad = ctx.createLinearGradient(bx, 0, bx + 14, 0);
    bGrad.addColorStop(0, '#c2c5c8');
    bGrad.addColorStop(0.35, '#f6f5f1');
    bGrad.addColorStop(1, '#989da3');
    ctx.fillStyle = bGrad;
    ctx.fillRect(bx, -238, 14, 152);
    // Nosecone
    ctx.beginPath();
    ctx.moveTo(bx, -238);
    ctx.quadraticCurveTo(bx + 7, -264, bx + 7, -266);
    ctx.quadraticCurveTo(bx + 7, -264, bx + 14, -238);
    ctx.closePath();
    ctx.fill();
    // Black roll-pattern bands
    ctx.fillStyle = '#1b1f23';
    ctx.fillRect(bx, -220, 14, 7);
    ctx.fillRect(bx, -135, 14, 5);
    // Nozzle bell
    ctx.fillStyle = '#2d3136';
    ctx.beginPath();
    ctx.moveTo(bx + 2, -86);
    ctx.lineTo(bx - 1, -76);
    ctx.lineTo(bx + 15, -76);
    ctx.lineTo(bx + 12, -86);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle flag badge
  if (showFlag) {
    ctx.fillStyle = '#1d4487';
    ctx.fillRect(-10, -296, 8, 5);
    ctx.fillStyle = '#c83b2b';
    ctx.fillRect(-2, -296, 10, 2);
    ctx.fillRect(-2, -293, 10, 2);
  }

  ctx.restore();

  // Warm dust trailing low behind treads
  if (groundDust > 0.01) {
    for (let i = 0; i < 6; i++) {
      const dx = -120 - i * 24 - (beltPhase * 18) % 22;
      const dy = 10 - (i % 3) * 5;
      const r = 18 + i * 7;
      const g = ctx.createRadialGradient(dx, dy, 0, dx, dy, r);
      g.addColorStop(0, `rgba(214, 198, 174, ${0.24 * groundDust * (1 - i / 7)})`);
      g.addColorStop(1, 'rgba(214, 198, 174, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawMiniTruck(cx, cy, s, phase, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-42, -16, 84, 24, 11);
  ctx.fill();
  // Highlight steel shoes along belt
  ctx.fillStyle = '#676e75';
  const count = 8;
  for (let i = 0; i < count; i++) {
    const t = ((i / count) + (phase % 1) + 1) % 1;
    const lx = -34 + t * 68;
    ctx.fillRect(lx - 3, -18, 5, 4);
    ctx.fillRect(lx - 3, 6, 5, 4);
  }
  // Drive rollers
  ctx.fillStyle = '#40474f';
  for (const rx of [-28, -14, 0, 14, 28]) {
    ctx.beginPath();
    ctx.arc(rx, -4, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- SCENE 0: VAB ROLLOUT (WIDE ESTABLISHING) ----------
function drawSceneVAB(p, alpha) {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const horizon = H * 0.67;

  // Dawn sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#102135');
  sky.addColorStop(0.45, '#2b4b69');
  sky.addColorStop(0.78, '#8a7a78');
  sky.addColorStop(1, '#e8b384');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 2);

  // Soft dawn sun glow on horizon right
  const sun = ctx.createRadialGradient(W * 0.78, horizon - 8, 8, W * 0.78, horizon - 8, W * 0.36);
  sun.addColorStop(0, 'rgba(255, 224, 178, 0.85)');
  sun.addColorStop(0.28, 'rgba(244, 174, 118, 0.38)');
  sun.addColorStop(1, 'rgba(244, 174, 118, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, horizon + 2);

  // Cirrus clouds
  ctx.fillStyle = 'rgba(255, 229, 204, 0.16)';
  for (const b of skyBands) {
    ctx.beginPath();
    ctx.ellipse(b.x * W + p * 35, b.y * H, b.w * W * 0.5, b.h * H, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Coastal scrubland & distant lagoon
  ctx.fillStyle = '#334851';
  ctx.fillRect(0, horizon, W, H * 0.05);
  ctx.fillStyle = '#253629';
  ctx.fillRect(0, horizon + H * 0.03, W, H - horizon);

  // Massive Vehicle Assembly Building (left-mid background, cleanly clear of copy top-left)
  const vabX = W * 0.32 - p * W * 0.22;
  const vabW = Math.min(300, W * 0.23);
  const vabH = H * 0.52;
  const vabY = horizon + H * 0.03 - vabH;

  // Main facade
  ctx.fillStyle = '#cfd3d4';
  ctx.fillRect(vabX, vabY, vabW, vabH);
  // Shadowed side plane
  ctx.fillStyle = '#7e8992';
  ctx.fillRect(vabX - vabW * 0.14, vabY + 12, vabW * 0.14, vabH - 12);
  // Tall black vertical door bay
  const doorW = vabW * 0.26;
  const doorX = vabX + vabW * 0.58;
  ctx.fillStyle = '#15191e';
  ctx.fillRect(doorX, vabY + vabH * 0.06, doorW, vabH * 0.94);
  // Interior warm work light spill
  const spill = ctx.createLinearGradient(doorX, 0, doorX + doorW, 0);
  spill.addColorStop(0, 'rgba(255, 196, 118, 0.22)');
  spill.addColorStop(0.5, 'rgba(255, 196, 118, 0.05)');
  spill.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spill;
  ctx.fillRect(doorX, vabY + vabH * 0.06, doorW, vabH * 0.94);

  // Classic vertical stripe accents on VAB
  ctx.fillStyle = '#204578';
  ctx.fillRect(vabX + vabW * 0.12, vabY + vabH * 0.14, vabW * 0.14, vabH * 0.12);
  ctx.fillStyle = '#c43e2d';
  for (let s = 0; s < 5; s++) {
    ctx.fillRect(vabX + vabW * 0.26, vabY + vabH * 0.14 + s * (vabH * 0.025), vabW * 0.22, vabH * 0.014);
  }
  ctx.fillStyle = '#53606c';
  ctx.fillRect(vabX + vabW * 0.12, vabY + vabH * 0.34, vabW * 0.36, 4);

  // Crawlerway twin gravel lanes stretching across frame
  const laneTop = horizon + H * 0.03;
  const laneBot = H;
  const laneGrad = ctx.createLinearGradient(0, laneTop, 0, laneBot);
  laneGrad.addColorStop(0, '#8d8272');
  laneGrad.addColorStop(0.55, '#a89c8a');
  laneGrad.addColorStop(1, '#6f6559');
  ctx.fillStyle = laneGrad;
  ctx.fillRect(0, laneTop, W, laneBot - laneTop);

  // Subtle center median grass strip
  const medY = laneTop + (laneBot - laneTop) * 0.42;
  ctx.fillStyle = '#3d4c39';
  ctx.fillRect(0, medY, W, (laneBot - laneTop) * 0.065);

  // Gravel pebbles foreground
  for (const g of gravel) {
    const gx = ((g.u * W - p * W * 0.35) % W + W) % W;
    const gy = laneTop + 6 + g.v * (laneBot - laneTop - 10);
    if (gy > medY && gy < medY + (laneBot - laneTop) * 0.065) continue;
    const depth = (gy - laneTop) / (laneBot - laneTop);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(g.rot);
    const base = Math.round(140 * g.shade);
    ctx.fillStyle = `rgb(${base + 14}, ${base + 4}, ${base - 10})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, g.rx * (0.45 + depth * 0.9), g.ry * (0.4 + depth * 0.75), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hero Crawler + Rocket stack riding dead-level right-of-center
  const scale = Math.min(W / 1180, H / 640) * 1.16;
  const cx = W * 0.64 + p * W * 0.14;
  const cy = horizon + H * 0.145;
  drawCrawlerStack(cx, cy, scale, p * 4.5, 0, 0.4 + p * 0.5, true);

  // Thin foreground distance mile-markers along bottom edge of crawlerway
  ctx.fillStyle = 'rgba(244, 241, 234, 0.42)';
  for (let i = 0; i < 6; i++) {
    const mx = ((i * W * 0.22 - p * W * 0.5) % W + W) % W;
    ctx.fillRect(mx, H - 16, 2, 16);
  }

  ctx.restore();
}

// ---------- SCENE 1: LOW-ANGLE CAR-SIZED TREADS CHURNING GRAVEL ----------
function drawSceneTreads(p, alpha) {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const groundY = H * 0.73;

  // Under-deck bright atmospheric backdrop (warm dusty gold sky under massive shadow)
  const bg = ctx.createLinearGradient(0, 0, 0, groundY);
  bg.addColorStop(0, '#171d24');
  bg.addColorStop(0.28, '#364452');
  bg.addColorStop(0.7, '#8f897e');
  bg.addColorStop(1, '#cbb99e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, groundY + 4);

  // Massive underside steel crawler chassis spanning top of frame
  const deckH = H * 0.19;
  const deckGrad = ctx.createLinearGradient(0, 0, 0, deckH);
  deckGrad.addColorStop(0, '#2a3036');
  deckGrad.addColorStop(0.75, '#464e57');
  deckGrad.addColorStop(1, '#22272c');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(0, 0, W, deckH);

  // Diagonal caution stripe bar on right side of deck edge
  ctx.save();
  ctx.beginPath();
  ctx.rect(W * 0.36, deckH - 22, W * 0.64, 22);
  ctx.clip();
  ctx.fillStyle = '#c47b21';
  ctx.fillRect(W * 0.36, deckH - 22, W * 0.64, 22);
  ctx.fillStyle = '#1b2026';
  for (let sx = W * 0.34; sx < W + 40; sx += 44) {
    ctx.beginPath();
    ctx.moveTo(sx, deckH);
    ctx.lineTo(sx + 18, deckH - 22);
    ctx.lineTo(sx + 36, deckH - 22);
    ctx.lineTo(sx + 18, deckH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Giant hydraulic leveling columns linking deck down to the massive bogie truck
  const bogieX = W * 0.59;
  const bogieW = Math.min(620, W * 0.56);
  const bogieH = Math.min(240, H * 0.34);
  const bogieY = groundY - bogieH + 14;

  for (const ox of [-bogieW * 0.28, bogieW * 0.22]) {
    const px = bogieX + ox;
    ctx.fillStyle = '#8b939b';
    ctx.fillRect(px - 26, deckH, 52, bogieY - deckH + 34);
    ctx.fillStyle = '#d3d7da';
    ctx.fillRect(px - 18, deckH + 22, 10, bogieY - deckH + 8);
    ctx.fillStyle = '#333940';
    ctx.fillRect(px - 34, deckH + 8, 68, 18);
  }

  // Far second track truck in deep dusty haze (adds monumental depth)
  ctx.save();
  ctx.globalAlpha = alpha * 0.52;
  ctx.translate(W * 0.28, bogieY + 34);
  ctx.fillStyle = '#252b31';
  ctx.beginPath();
  ctx.roundRect(-165, 16, 330, bogieH * 0.72, bogieH * 0.36);
  ctx.fill();
  ctx.restore();

  // Swirling thick backlit limestone gravel dust cloud behind tread
  for (const d of dustSeed) {
    const dx = bogieX - bogieW * 0.58 + d.x * bogieW * 0.78 - ((p * 260) % 140);
    const dy = groundY - d.y * H * 0.28 + 10;
    const r = (36 + d.r * 64) * (W / 1280);
    const g = ctx.createRadialGradient(dx, dy, 0, dx, dy, r);
    g.addColorStop(0, `rgba(218, 200, 174, ${d.a * 0.35})`);
    g.addColorStop(1, 'rgba(218, 200, 174, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thick gravel roadbed floor
  const roadGrad = ctx.createLinearGradient(0, groundY - 22, 0, H);
  roadGrad.addColorStop(0, '#a69882');
  roadGrad.addColorStop(0.24, '#8b7d69');
  roadGrad.addColorStop(0.7, '#5c5244');
  roadGrad.addColorStop(1, '#2b2620');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, groundY - 12, W, H - groundY + 12);

  // Dark deep groove ruts left behind the crawler treads
  ctx.fillStyle = 'rgba(24, 20, 16, 0.52)';
  ctx.beginPath();
  ctx.moveTo(0, groundY + 18);
  ctx.lineTo(bogieX, groundY + 12);
  ctx.lineTo(bogieX, groundY + 52);
  ctx.lineTo(0, groundY + 72);
  ctx.closePath();
  ctx.fill();

  // Giant Hero Crawler Track Truck Assembly
  ctx.save();
  ctx.translate(bogieX, bogieY);
  const rEnd = bogieH * 0.48;
  const flatW = bogieW - rEnd * 2;
  const cxLeft = -flatW / 2;
  const cxRight = flatW / 2;
  const cyMid = bogieH * 0.5;

  // Heavy outer dark track shadow
  ctx.fillStyle = 'rgba(12, 10, 8, 0.65)';
  ctx.beginPath();
  ctx.ellipse(0, bogieH + 4, bogieW * 0.54, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer belt core
  ctx.fillStyle = '#1b1f24';
  ctx.beginPath();
  ctx.moveTo(cxLeft, cyMid - rEnd);
  ctx.lineTo(cxRight, cyMid - rEnd);
  ctx.arc(cxRight, cyMid, rEnd, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(cxLeft, cyMid + rEnd);
  ctx.arc(cxLeft, cyMid, rEnd, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  // Articulated car-sized steel grouser shoes looping smoothly around perimeter
  const perim = flatW * 2 + 2 * Math.PI * rEnd;
  const phaseDist = ((p - 0.5) * 900) % perim;
  for (let i = 0; i < TRACK_LINKS; i++) {
    const sDist = (((i / TRACK_LINKS) * perim + phaseDist) % perim + perim) % perim;
    let lx = 0;
    let ly = 0;
    let ang = 0;
    const arcLen = Math.PI * rEnd;
    if (sDist < flatW) {
      lx = cxLeft + sDist;
      ly = cyMid - rEnd;
      ang = 0;
    } else if (sDist < flatW + arcLen) {
      const a = -Math.PI / 2 + ((sDist - flatW) / arcLen) * Math.PI;
      lx = cxRight + Math.cos(a) * rEnd;
      ly = cyMid + Math.sin(a) * rEnd;
      ang = a + Math.PI / 2;
    } else if (sDist < flatW * 2 + arcLen) {
      lx = cxRight - (sDist - flatW - arcLen);
      ly = cyMid + rEnd;
      ang = Math.PI;
    } else {
      const a = Math.PI / 2 + ((sDist - flatW * 2 - arcLen) / arcLen) * Math.PI;
      lx = cxLeft + Math.cos(a) * rEnd;
      ly = cyMid + Math.sin(a) * rEnd;
      ang = a + Math.PI / 2;
    }

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    // Steel track shoe plate
    const shoeGrad = ctx.createLinearGradient(0, -14, 0, 12);
    shoeGrad.addColorStop(0, '#9098a0');
    shoeGrad.addColorStop(0.5, '#596169');
    shoeGrad.addColorStop(1, '#2a2f35');
    ctx.fillStyle = shoeGrad;
    ctx.fillRect(-32, -14, 64, 24);
    // Grouser cleats biting into gravel
    ctx.fillStyle = '#adb4ba';
    ctx.fillRect(-28, -19, 56, 5);
    // Link pin bolt eyes
    ctx.fillStyle = '#1b1f24';
    ctx.beginPath();
    ctx.arc(-20, -2, 4, 0, Math.PI * 2);
    ctx.arc(20, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d3b289';
    ctx.fillRect(-28, -21, 56, 2); // dust on cleat tip
    ctx.restore();
  }

  // Heavy inner steel track frame beam
  const frameGrad = ctx.createLinearGradient(0, cyMid - rEnd * 0.6, 0, cyMid + rEnd * 0.6);
  frameGrad.addColorStop(0, '#6a727b');
  frameGrad.addColorStop(0.5, '#3b424a');
  frameGrad.addColorStop(1, '#23282e');
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(cxLeft - 14, cyMid - rEnd * 0.56, flatW + 28, rEnd * 1.12, 24);
  ctx.fill();

  // Inner drive sprockets & bogie rollers
  const rollerCount = 7;
  for (let i = 0; i < rollerCount; i++) {
    const rx = cxLeft + (flatW / (rollerCount - 1)) * i;
    const isDrive = i === 0 || i === rollerCount - 1;
    const rr = isDrive ? rEnd * 0.52 : rEnd * 0.27;
    ctx.fillStyle = '#202429';
    ctx.beginPath();
    ctx.arc(rx, cyMid + (isDrive ? 0 : rEnd * 0.26), rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#737c86';
    ctx.lineWidth = isDrive ? 4 : 2.5;
    ctx.stroke();

    // Rotating hub spoke
    const spokeAng = p * Math.PI * 5;
    ctx.strokeStyle = '#b4bac0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(rx, cyMid + (isDrive ? 0 : rEnd * 0.26));
    ctx.lineTo(
      rx + Math.cos(spokeAng) * rr * 0.72,
      cyMid + (isDrive ? 0 : rEnd * 0.26) + Math.sin(spokeAng) * rr * 0.72
    );
    ctx.stroke();
  }

  // Painted fleet mark & stencil on side beam (clear above rollers)
  ctx.fillStyle = 'rgba(244, 241, 234, 0.84)';
  ctx.font = '700 18px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CT-2 · UNIT 04', 0, cyMid - 44);
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.fillStyle = 'rgba(255, 146, 82, 0.95)';
  ctx.fillText('1,000 KG / SHOE', 0, cyMid - 26);

  ctx.restore();

  // Tiny human-scale safety technician silhouette beside the tread (instantly sells the immensity!)
  const techX = bogieX - bogieW * 0.58;
  const techY = groundY + 12;
  ctx.fillStyle = '#1b2026';
  ctx.fillRect(techX - 5, techY - 36, 10, 22);
  ctx.fillRect(techX - 4, techY - 14, 3.5, 14);
  ctx.fillRect(techX + 1, techY - 14, 3.5, 14);
  ctx.fillStyle = '#ff6b2c'; // high-vis vest
  ctx.fillRect(techX - 5.5, techY - 34, 11, 13);
  ctx.fillStyle = '#f2f0ea'; // hard hat
  ctx.beginPath();
  ctx.arc(techX, techY - 40, 5.2, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(techX - 6, techY - 40, 12, 2);

  // Foreground oversized river-rock pebbles churning under contact patch
  for (let i = 0; i < 220; i++) {
    const g = gravel[i];
    const gx = ((g.u * W - p * W * 0.85) % W + W) % W;
    const gy = groundY - 6 + g.v * (H - groundY - 38);
    const depth = (gy - groundY + 6) / (H - groundY - 30);
    const s = 0.8 + depth * 2.1;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(g.rot);
    const lit = Math.round((130 + g.warm * 65) * g.shade);
    ctx.fillStyle = `rgb(${lit + 12}, ${lit}, ${lit - 14})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, g.rx * s, g.ry * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny dark shadow under stone
    ctx.fillStyle = 'rgba(18, 15, 12, 0.35)';
    ctx.beginPath();
    ctx.ellipse(1, g.ry * s * 0.65, g.rx * s * 0.8, g.ry * s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Ground footer scrim so progress rail labels stay crisp over dark gravel
  const footScrim = ctx.createLinearGradient(0, H - 84, 0, H);
  footScrim.addColorStop(0, 'rgba(14, 16, 18, 0)');
  footScrim.addColorStop(1, 'rgba(14, 16, 18, 0.72)');
  ctx.fillStyle = footScrim;
  ctx.fillRect(0, H - 84, W, 84);

  ctx.restore();
}

// ---------- SCENE 2: LAUNCH PAD 39A IN SIGHT (GOLDEN APPROACH) ----------
function drawScenePad(p, alpha) {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const horizon = H * 0.62;

  // Golden afternoon coastal sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#13283f');
  sky.addColorStop(0.42, '#3d637d');
  sky.addColorStop(0.76, '#c29873');
  sky.addColorStop(1, '#f0be82');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 2);

  // Atlantic ocean band glowing bright on right horizon
  const sea = ctx.createLinearGradient(0, horizon - 2, 0, horizon + H * 0.06);
  sea.addColorStop(0, '#d8aa7d');
  sea.addColorStop(0.35, '#466a82');
  sea.addColorStop(1, '#1d3242');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon - 2, W, H * 0.065);

  // Low sun shimmer disk over ocean
  const sunX = W * 0.83;
  const sunY = horizon - 18;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, W * 0.25);
  sunGlow.addColorStop(0, 'rgba(255, 244, 214, 0.92)');
  sunGlow.addColorStop(0.24, 'rgba(255, 194, 122, 0.42)');
  sunGlow.addColorStop(1, 'rgba(255, 194, 122, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, W, horizon + 40);

  // Far VAB silhouette anchored on the left marsh horizon (sense of immense distance traveled)
  const vabFarX = W * 0.08;
  const marshTop = horizon + H * 0.045;
  ctx.fillStyle = '#485562';
  ctx.fillRect(vabFarX, marshTop - 40, 44, 42);
  ctx.fillStyle = '#252f3a';
  ctx.fillRect(vabFarX + 26, marshTop - 36, 9, 38);
  ctx.fillStyle = '#2f3d49';
  ctx.fillRect(vabFarX - 7, marshTop - 37, 7, 39);

  // Coastal marshland ground plane
  ctx.fillStyle = '#2c3d30';
  ctx.fillRect(0, marshTop, W, H - horizon);

  // Launch Pad 39A mound & earthen ramp on right side
  const padX = W * 0.78;
  const padBaseY = horizon + H * 0.075;
  const padTopY = horizon - H * 0.02;

  ctx.fillStyle = '#5c584e';
  ctx.beginPath();
  ctx.moveTo(padX - W * 0.23, padBaseY);
  ctx.lineTo(padX - W * 0.08, padTopY);
  ctx.lineTo(padX + W * 0.14, padTopY);
  ctx.lineTo(padX + W * 0.22, padBaseY);
  ctx.closePath();
  ctx.fill();

  // Concrete pad deck lip
  ctx.fillStyle = '#9aa0a3';
  ctx.fillRect(padX - W * 0.08, padTopY - 6, W * 0.22, 8);
  // Water deluge tower (tall crisp white pillar with service collar)
  ctx.fillStyle = '#e6e4dc';
  ctx.fillRect(padX + W * 0.085, padTopY - 128, 18, 122);
  ctx.beginPath();
  ctx.arc(padX + W * 0.085 + 9, padTopY - 128, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9aa2a8';
  ctx.fillRect(padX + W * 0.085 - 2, padTopY - 94, 22, 4);
  ctx.fillRect(padX + W * 0.085 - 2, padTopY - 52, 22, 4);

  // Four towering slender lightning masts framing Pad 39A
  ctx.strokeStyle = 'rgba(232, 236, 240, 0.85)';
  for (const [mx, mh] of [
    [-W * 0.075, 198],
    [-W * 0.025, 224],
    [W * 0.045, 228],
    [W * 0.115, 194],
  ]) {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(padX + mx, padTopY);
    ctx.lineTo(padX + mx, padTopY - mh);
    ctx.stroke();
    ctx.fillStyle = '#ff5a2a';
    ctx.beginPath();
    ctx.arc(padX + mx, padTopY - mh, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint catenary lightning-arrestor cables between masts
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX - W * 0.075, padTopY - 198);
  ctx.quadraticCurveTo(padX - W * 0.05, padTopY - 186, padX - W * 0.025, padTopY - 224);
  ctx.quadraticCurveTo(padX + W * 0.01, padTopY - 204, padX + W * 0.045, padTopY - 228);
  ctx.quadraticCurveTo(padX + W * 0.08, padTopY - 192, padX + W * 0.115, padTopY - 194);
  ctx.stroke();

  // Sweeping perspective twin crawlerway converging toward the Pad 39A ramp
  ctx.fillStyle = '#8b806f';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, horizon + H * 0.16);
  ctx.lineTo(padX - W * 0.19, padBaseY - 12);
  ctx.lineTo(padX - W * 0.06, padBaseY - 2);
  ctx.lineTo(W * 0.56, H);
  ctx.closePath();
  ctx.fill();

  // Perspective median strip
  ctx.fillStyle = '#384635';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.87);
  ctx.lineTo(padX - W * 0.125, padBaseY - 7);
  ctx.lineTo(padX - W * 0.115, padBaseY - 5);
  ctx.lineTo(0, H * 0.92);
  ctx.closePath();
  ctx.fill();

  // Gravel speckle along perspective approach road
  for (let i = 0; i < 200; i++) {
    const g = gravel[i];
    const t = g.v;
    const gx = lerp(0, padX - W * 0.12, t) + (g.u - 0.5) * lerp(W * 0.55, 80, t);
    const gy = lerp(H, padBaseY - 4, t);
    if (gx < 0 || gx > W) continue;
    ctx.fillStyle = `rgba(218, 202, 178, ${0.28 + 0.35 * (1 - t)})`;
    ctx.fillRect(gx, gy, lerp(5, 1.5, t), lerp(2.2, 1, t));
  }

  // Hero Crawler + Rocket stack approaching the ramp, scaled down to honor the vast landscape
  const approachT = smooth(0.66, 1.0, p);
  const scale = Math.min(W / 1280, H / 720) * lerp(0.95, 0.82, approachT);
  const cx = lerp(W * 0.34, W * 0.45, approachT);
  const cy = lerp(H * 0.78, H * 0.72, approachT);
  drawCrawlerStack(cx, cy, scale, p * 6.0, 0, 0.35, true);

  ctx.restore();
}

const proxy = { p: 0 };
let lastBeat = -1;

function updateHUD(p) {
  const beat = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
  if (beat !== lastBeat) {
    lastBeat = beat;
    const b = BEATS[beat];
    els.kicker.textContent = b.kicker;
    els.title.textContent = b.title;
    els.sub.textContent = b.sub;
    els.lbl0.classList.toggle('active', beat === 0);
    els.lbl1.classList.toggle('active', beat === 1);
    els.lbl2.classList.toggle('active', beat === 2);
  }

  const remaining = Math.max(0.18, 3.4 - p * 3.22);
  els.dist.textContent = `${remaining.toFixed(2)} mi`;
  const speed = p < 0.12 ? lerp(0.2, 0.8, p / 0.12) : p > 0.88 ? lerp(0.8, 0.4, (p - 0.88) / 0.12) : 0.8;
  const tilt = (Math.sin(p * Math.PI * 6) * 0.03 + 0.02).toFixed(2);
  els.meta.textContent = `${speed.toFixed(1)} mph · Tilt ${tilt}°`;

  els.fill.style.transform = `scaleX(${p.toFixed(4)})`;
  els.dot.style.left = `${(p * 100).toFixed(2)}%`;

  const station = Math.round(p * 180);
  els.cue.textContent = `STN ${String(station).padStart(3, '0')}+00 / 180+00`;
}

function render(p) {
  const pp = clamp(p, 0, 1);
  ctx.clearRect(0, 0, W, H);

  // Clean cross-dissolve between the 3 unmistakable hero frames
  const aVab = 1 - smooth(0.22, 0.42, pp);
  const aTread = smooth(0.24, 0.44, pp) * (1 - smooth(0.6, 0.8, pp));
  const aPad = smooth(0.62, 0.82, pp);

  // Deep base tone prevents transparency flash during transition
  ctx.fillStyle = '#0e1318';
  ctx.fillRect(0, 0, W, H);

  drawSceneVAB(pp, aVab);
  drawSceneTreads(pp, aTread);
  drawScenePad(pp, aPad);

  updateHUD(pp);
}

resize();
window.addEventListener('resize', resize);

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate: () => render(proxy.p),
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : SCRUB,
  },
});
