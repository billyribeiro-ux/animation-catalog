import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable constants
const CRANK_START = Math.PI * 0.5;     // beam left-high at rest
const CRANK_SWEEP = Math.PI * 3.0;     // 1.5 rev -> level at 0.5, opposite tilt at 1.0
const BEAM_LEFT = 216;                 // pivot -> outer linkage end
const BEAM_RIGHT = 224;                // pivot -> conrod pin
const LINK_DROP = 84;                  // vertical link length BD / AE
const CRANK_R = 58;                    // flywheel crank radius
const CONROD_L = 252;                  // connecting rod length
const FLYWHEEL_R = 156;                // outer cast-iron flywheel radius
const MAX_RPM = 42;                    // peak running speed
const MAX_PSI = 38;                    // peak live steam pressure
const PUFF_COUNT = 26;                 // pooled steam exhaust puffs

// Virtual editorial coordinate system
const VW = 1280;
const VH = 720;
const PIVOT = { x: 660, y: 238 };
const RADIUS_ANCHOR = { x: PIVOT.x, y: PIVOT.y + LINK_DROP };
const FLY_CENTER = { x: PIVOT.x + BEAM_RIGHT, y: 490 };
const CYL_X = PIVOT.x - BEAM_LEFT;
const CYL_TOP = 402;
const CYL_BOT = 586;
const FLOOR_Y = 612;
const STACK_X = 1126;
const STACK_TOP = 252;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });
const outState = document.getElementById('out-state');
const outBeam = document.getElementById('out-beam');
const outRpm = document.getElementById('out-rpm');
const outPsi = document.getElementById('out-psi');
const railFill = document.getElementById('rail-fill');

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let vw = 1280;
let vh = 720;
let dpr = 1;

// Cached offscreen textures (built once per resize / load)
const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d', { alpha: false });
const puffSprite = document.createElement('canvas');
const glowSprite = document.createElement('canvas');
const lemniscatePts = [];

// Pre-seeded exhaust puffs (zero allocation during render)
const puffs = Array.from({ length: PUFF_COUNT }, (_, i) => ({
  seed: (i * 0.6180339) % 1,
  phase: i / PUFF_COUNT,
  drift: ((i * 73) % 100) / 100 - 0.5,
  size: 20 + ((i * 29) % 24),
  tint: ((i * 19) % 10) / 10,
}));

const glandWisps = Array.from({ length: 12 }, (_, i) => ({
  phase: i / 12,
  dir: i % 2 === 0 ? 1 : -1,
  spread: 0.4 + ((i * 37) % 10) * 0.08,
}));

const dustMotes = Array.from({ length: 42 }, (_, i) => ({
  x: 780 + ((i * 97) % 440),
  y: 70 + ((i * 61) % 380),
  r: 0.9 + ((i * 17) % 14) * 0.1,
  a: 0.16 + ((i * 23) % 10) * 0.04,
}));

function buildSprites() {
  // Soft layered puff sprite (never allocate gradients per puff per frame)
  puffSprite.width = 128;
  puffSprite.height = 128;
  const pctx = puffSprite.getContext('2d');
  const pg = pctx.createRadialGradient(58, 52, 6, 64, 64, 62);
  pg.addColorStop(0, 'rgba(248, 244, 236, 0.92)');
  pg.addColorStop(0.45, 'rgba(224, 226, 224, 0.62)');
  pg.addColorStop(0.78, 'rgba(182, 189, 191, 0.24)');
  pg.addColorStop(1, 'rgba(140, 148, 152, 0)');
  pctx.fillStyle = pg;
  pctx.fillRect(0, 0, 128, 128);

  // Warm amber glow sprite for firebox & lamps
  glowSprite.width = 128;
  glowSprite.height = 128;
  const gctx = glowSprite.getContext('2d');
  const gg = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gg.addColorStop(0, 'rgba(255, 194, 112, 0.95)');
  gg.addColorStop(0.35, 'rgba(224, 113, 56, 0.45)');
  gg.addColorStop(1, 'rgba(224, 113, 56, 0)');
  gctx.fillStyle = gg;
  gctx.fillRect(0, 0, 128, 128);
}

// Circle-circle intersection helper (returns both intersections or fallback)
function circleIntersect(ax, ay, ar, bx, by, br, pickLower) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1e-6;
  const clamped = Math.min(Math.max(d, Math.abs(ar - br) + 1e-4), ar + br - 1e-4);
  const a = (ar * ar - br * br + clamped * clamped) / (2 * clamped);
  const h = Math.sqrt(Math.max(0, ar * ar - a * a));
  const ux = dx / d;
  const uy = dy / d;
  const mx = ax + a * ux;
  const my = ay + a * uy;
  const p1x = mx + h * uy;
  const p1y = my - h * ux;
  const p2x = mx - h * uy;
  const p2y = my + h * ux;
  if (pickLower) {
    return p1y >= p2y ? { x: p1x, y: p1y } : { x: p2x, y: p2y };
  }
  return p1y <= p2y ? { x: p1x, y: p1y } : { x: p2x, y: p2y };
}

function solveKinematics(p) {
  const phi = CRANK_START + p * CRANK_SWEEP;
  const kx = FLY_CENTER.x + Math.cos(phi) * CRANK_R;
  const ky = FLY_CENTER.y + Math.sin(phi) * CRANK_R;

  // Solve right beam pin R = intersection(circle(PIVOT, BEAM_RIGHT), circle(K, CONROD_L))
  const rPin = circleIntersect(PIVOT.x, PIVOT.y, BEAM_RIGHT, kx, ky, CONROD_L, false);
  // Make sure we pick the rightward solution (x > PIVOT.x)
  const dx = kx - PIVOT.x;
  const dy = ky - PIVOT.y;
  const d = Math.hypot(dx, dy);
  const a = (BEAM_RIGHT * BEAM_RIGHT - CONROD_L * CONROD_L + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, BEAM_RIGHT * BEAM_RIGHT - a * a));
  const ux = dx / d;
  const uy = dy / d;
  const mx = PIVOT.x + a * ux;
  const my = PIVOT.y + a * uy;
  const c1 = { x: mx + h * uy, y: my - h * ux };
  const c2 = { x: mx - h * uy, y: my + h * ux };
  const R = c1.x >= c2.x ? c1 : c2;
  const theta = Math.atan2(R.y - PIVOT.y, R.x - PIVOT.x);

  // Left beam end A and midpoint B
  const A = {
    x: PIVOT.x - Math.cos(theta) * BEAM_LEFT,
    y: PIVOT.y - Math.sin(theta) * BEAM_LEFT,
  };
  const B = {
    x: PIVOT.x - Math.cos(theta) * (BEAM_LEFT * 0.5),
    y: PIVOT.y - Math.sin(theta) * (BEAM_LEFT * 0.5),
  };

  // Watt's three-bar linkage joint D: |D - B| = LINK_DROP, |D - RADIUS_ANCHOR| = BEAM_LEFT/2
  const D = circleIntersect(B.x, B.y, LINK_DROP, RADIUS_ANCHOR.x, RADIUS_ANCHOR.y, BEAM_LEFT * 0.5, true);
  // Pantograph outer pin E (piston rod top): parallelogram ABDE => E = A + (D - B)
  const E = { x: A.x + (D.x - B.x), y: A.y + (D.y - B.y) };
  // Midpoint M of back link BD traces the classic lemniscate inflection point
  const M = { x: (B.x + D.x) * 0.5, y: (B.y + D.y) * 0.5 };

  // Piston head position inside cutaway cylinder (locked to vertical offset from E)
  const pistonY = E.y + 174;

  return { phi, theta, K: { x: kx, y: ky }, R, A, B, D, E, M, pistonY, _unused: rPin };
}

function precomputeLemniscate() {
  lemniscatePts.length = 0;
  for (let i = 0; i <= 72; i++) {
    const th = -0.38 + (i / 72) * 0.76;
    const B = {
      x: PIVOT.x - Math.cos(th) * (BEAM_LEFT * 0.5),
      y: PIVOT.y - Math.sin(th) * (BEAM_LEFT * 0.5),
    };
    const D = circleIntersect(B.x, B.y, LINK_DROP, RADIUS_ANCHOR.x, RADIUS_ANCHOR.y, BEAM_LEFT * 0.5, true);
    lemniscatePts.push({ x: (B.x + D.x) * 0.5, y: (B.y + D.y) * 0.5 });
  }
}

function buildBackground() {
  bgCanvas.width = Math.max(1, Math.round(vw * dpr));
  bgCanvas.height = Math.max(1, Math.round(vh * dpr));
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Dark warm soot-brick engine house base gradient
  const grad = bgCtx.createLinearGradient(0, 0, vw, vh);
  grad.addColorStop(0, '#14110f');
  grad.addColorStop(0.55, '#1d1713');
  grad.addColorStop(1, '#120f0d');
  bgCtx.fillStyle = grad;
  bgCtx.fillRect(0, 0, vw, vh);

  // Subtle brick masonry courses across full viewport
  const scale = Math.min(vw / VW, vh / VH);
  const ox = (vw - VW * scale) * 0.5;
  const oy = (vh - VH * scale) * 0.5;
  const bw = 46 * scale;
  const bh = 18 * scale;

  bgCtx.save();
  for (let row = 0; row * bh < vh + bh; row++) {
    const y = row * bh;
    const shift = (row % 2) * (bw * 0.5);
    for (let col = -1; col * bw < vw + bw; col++) {
      const x = col * bw + shift;
      const hash = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
      const f = hash - Math.floor(hash);
      const tone = 24 + Math.floor(f * 16);
      bgCtx.fillStyle = `rgb(${tone + 5}, ${tone - 1}, ${tone - 5})`;
      bgCtx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
    }
  }
  bgCtx.restore();

  // Architectural vaulted framing in virtual coords
  bgCtx.save();
  bgCtx.translate(ox, oy);
  bgCtx.scale(scale, scale);

  // Arched Victorian clerestory window on upper right
  bgCtx.save();
  bgCtx.beginPath();
  bgCtx.moveTo(918, 368);
  bgCtx.lineTo(918, 134);
  bgCtx.arc(1018, 134, 100, Math.PI, 0, false);
  bgCtx.lineTo(1118, 368);
  bgCtx.closePath();
  const winGrad = bgCtx.createLinearGradient(918, 34, 1118, 368);
  winGrad.addColorStop(0, '#506478');
  winGrad.addColorStop(0.55, '#6e6a5c');
  winGrad.addColorStop(1, '#c58f55');
  bgCtx.fillStyle = winGrad;
  bgCtx.fill();

  // Mullions
  bgCtx.clip();
  bgCtx.strokeStyle = '#1b1714';
  bgCtx.lineWidth = 6;
  for (const mx of [968, 1018, 1068]) {
    bgCtx.beginPath();
    bgCtx.moveTo(mx, 28);
    bgCtx.lineTo(mx, 368);
    bgCtx.stroke();
  }
  for (const my of [134, 212, 290]) {
    bgCtx.beginPath();
    bgCtx.moveTo(918, my);
    bgCtx.lineTo(1118, my);
    bgCtx.stroke();
  }
  bgCtx.restore();

  // Stone arch surround
  bgCtx.strokeStyle = '#332b24';
  bgCtx.lineWidth = 10;
  bgCtx.beginPath();
  bgCtx.moveTo(913, 368);
  bgCtx.lineTo(913, 134);
  bgCtx.arc(1018, 134, 105, Math.PI, 0, false);
  bgCtx.lineTo(1123, 368);
  bgCtx.stroke();

  // Horizontal masonry cornice beam
  bgCtx.fillStyle = '#26201b';
  bgCtx.fillRect(-140, 362, 1560, 14);
  bgCtx.fillStyle = '#3a3028';
  bgCtx.fillRect(-140, 362, 1560, 2);

  // Subtle recessed wall arch behind the beam engine
  bgCtx.strokeStyle = 'rgba(217, 160, 91, 0.08)';
  bgCtx.lineWidth = 2;
  bgCtx.beginPath();
  bgCtx.arc(660, 362, 285, Math.PI, 0, false);
  bgCtx.stroke();

  // Stone engine house floor deck & recessed flywheel pit
  const floorGrad = bgCtx.createLinearGradient(0, FLOOR_Y, 0, VH + 80);
  floorGrad.addColorStop(0, '#2c2621');
  floorGrad.addColorStop(0.28, '#1e1916');
  floorGrad.addColorStop(1, '#100d0b');
  bgCtx.fillStyle = floorGrad;
  bgCtx.fillRect(-300, FLOOR_Y, 1880, 260);

  // Floor edge bevel highlight
  bgCtx.fillStyle = '#4c3f34';
  bgCtx.fillRect(-300, FLOOR_Y, 1880, 3);

  // Stone flywheel pit cutaway (so bottom of flywheel runs below floor)
  bgCtx.fillStyle = '#090808';
  bgCtx.fillRect(722, FLOOR_Y, 326, 86);
  bgCtx.strokeStyle = '#3e332b';
  bgCtx.lineWidth = 3;
  bgCtx.strokeRect(722, FLOOR_Y, 326, 86);

  // Wall rivets / timber wainscot lines
  bgCtx.strokeStyle = 'rgba(0,0,0,0.45)';
  bgCtx.lineWidth = 1.5;
  for (let x = -120; x < 1400; x += 64) {
    bgCtx.beginPath();
    bgCtx.moveTo(x, FLOOR_Y + 3);
    bgCtx.lineTo(x, VH + 60);
    bgCtx.stroke();
  }

  bgCtx.restore();

  // Soft cinematic edge vignette
  const vig = bgCtx.createRadialGradient(vw * 0.56, vh * 0.48, vw * 0.14, vw * 0.5, vh * 0.5, vw * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,6,5,0.58)');
  bgCtx.fillStyle = vig;
  bgCtx.fillRect(0, 0, vw, vh);
}

function drawSunShaft(p) {
  const intensity = 0.22 + p * 0.34;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sg = ctx.createLinearGradient(1080, 70, 560, 610);
  sg.addColorStop(0, `rgba(248, 198, 128, ${intensity.toFixed(3)})`);
  sg.addColorStop(0.55, `rgba(222, 152, 86, ${(intensity * 0.42).toFixed(3)})`);
  sg.addColorStop(1, 'rgba(200, 120, 60, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(930, 82);
  ctx.lineTo(1118, 92);
  ctx.lineTo(845, 612);
  ctx.lineTo(540, 612);
  ctx.closePath();
  ctx.fill();

  // Dust motes floating inside sunbeam
  for (let i = 0; i < dustMotes.length; i++) {
    const m = dustMotes[i];
    const mx = m.x - Math.sin(p * 4.5 + i) * 14 - p * 32;
    const my = m.y + Math.cos(p * 3.8 + i * 0.7) * 12;
    ctx.fillStyle = `rgba(255, 224, 174, ${(m.a * (0.55 + p * 0.65)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEntablatureAndPipes(p) {
  // Background boiler steam supply pipe & firebox glow behind column
  const fireGlow = 0.14 + p * 0.72;
  ctx.save();
  ctx.globalAlpha = fireGlow;
  ctx.drawImage(glowSprite, 300, 480, 220, 180);
  ctx.restore();

  // Horizontal live-steam pipe feeding cylinder valve chest
  ctx.fillStyle = '#4e392a';
  ctx.fillRect(306, 512, 100, 18);
  const steamHeat = ctx.createLinearGradient(306, 512, 306, 530);
  steamHeat.addColorStop(0, `rgba(235, 142, 74, ${(0.2 + p * 0.65).toFixed(3)})`);
  steamHeat.addColorStop(0.5, 'rgba(130, 88, 52, 0.25)');
  steamHeat.addColorStop(1, 'rgba(30, 20, 14, 0.6)');
  ctx.fillStyle = steamHeat;
  ctx.fillRect(306, 514, 100, 14);

  // Brass boiler shut-off flange & handwheel
  ctx.fillStyle = '#c8924d';
  ctx.fillRect(346, 507, 10, 28);
  ctx.fillStyle = '#8b5f2c';
  ctx.fillRect(349, 492, 4, 18);
  ctx.strokeStyle = '#d9a05b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(351, 491, 14, 4, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rear copper exhaust header running from cylinder right to exhaust stack
  const exGrad = ctx.createLinearGradient(0, 566, 0, 588);
  exGrad.addColorStop(0, '#9d6243');
  exGrad.addColorStop(0.4, '#6b3e28');
  exGrad.addColorStop(1, '#311c12');
  ctx.fillStyle = exGrad;
  ctx.fillRect(486, 566, STACK_X - 486, 22);
  ctx.fillStyle = `rgba(220, 228, 232, ${(p * 0.26).toFixed(3)})`;
  ctx.fillRect(486, 571, STACK_X - 486, 6);

  // Brass pipe collars along exhaust header
  ctx.fillStyle = '#c8924d';
  for (const cx of [548, 702, 888, 1066]) {
    ctx.fillRect(cx, 562, 8, 30);
  }

  // Tall riveted copper exhaust stack (far right)
  const stGrad = ctx.createLinearGradient(STACK_X - 24, 0, STACK_X + 24, 0);
  stGrad.addColorStop(0, '#3a2216');
  stGrad.addColorStop(0.32, '#b06d4a');
  stGrad.addColorStop(0.55, '#d1926a');
  stGrad.addColorStop(0.85, '#593320');
  stGrad.addColorStop(1, '#2a170e');
  ctx.fillStyle = stGrad;
  ctx.fillRect(STACK_X - 22, STACK_TOP, 44, FLOOR_Y - STACK_TOP);

  // Flared brass exhaust crown
  ctx.fillStyle = '#c8924d';
  ctx.beginPath();
  ctx.moveTo(STACK_X - 26, STACK_TOP);
  ctx.lineTo(STACK_X + 26, STACK_TOP);
  ctx.lineTo(STACK_X + 32, STACK_TOP - 10);
  ctx.lineTo(STACK_X - 32, STACK_TOP - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#20130c';
  ctx.fillRect(STACK_X - 22, STACK_TOP - 10, 44, 3);

  // Stack bands
  ctx.fillStyle = '#8b5f2c';
  for (let y = 304; y < FLOOR_Y; y += 68) {
    ctx.fillRect(STACK_X - 24, y, 48, 6);
  }

  // Granite pedestal & Doric cast-iron central column supporting beam pivot
  const colGrad = ctx.createLinearGradient(PIVOT.x - 32, 0, PIVOT.x + 32, 0);
  colGrad.addColorStop(0, '#1e2825');
  colGrad.addColorStop(0.32, '#3d514b');
  colGrad.addColorStop(0.55, '#50675f');
  colGrad.addColorStop(0.85, '#25312d');
  colGrad.addColorStop(1, '#141b19');
  ctx.fillStyle = colGrad;
  ctx.fillRect(PIVOT.x - 24, PIVOT.y + 18, 48, FLOOR_Y - PIVOT.y - 38);

  // Fluting lines on column
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.lineWidth = 2;
  for (const dx of [-13, -5, 5, 13]) {
    ctx.beginPath();
    ctx.moveTo(PIVOT.x + dx, PIVOT.y + 42);
    ctx.lineTo(PIVOT.x + dx, FLOOR_Y - 40);
    ctx.stroke();
  }

  // Entablature side brace for Watt's radius rod fixed anchor C
  ctx.fillStyle = '#33443f';
  ctx.fillRect(PIVOT.x - 38, RADIUS_ANCHOR.y - 10, 76, 20);
  ctx.strokeStyle = '#627c74';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(PIVOT.x - 38, RADIUS_ANCHOR.y - 10, 76, 20);

  // Column capital & trunnion pillow block
  ctx.fillStyle = '#2d3b37';
  ctx.fillRect(PIVOT.x - 42, PIVOT.y + 8, 84, 18);
  ctx.fillStyle = '#4c625b';
  ctx.fillRect(PIVOT.x - 48, PIVOT.y + 2, 96, 8);

  // Column base plinth on floor
  ctx.fillStyle = '#383029';
  ctx.fillRect(PIVOT.x - 54, FLOOR_Y - 26, 108, 26);
  ctx.fillStyle = '#55473b';
  ctx.fillRect(PIVOT.x - 46, FLOOR_Y - 34, 92, 9);

  // Flywheel axle pedestal A-frame (right)
  ctx.fillStyle = '#2a3632';
  ctx.beginPath();
  ctx.moveTo(FLY_CENTER.x - 42, FLOOR_Y);
  ctx.lineTo(FLY_CENTER.x - 16, FLY_CENTER.y - 12);
  ctx.lineTo(FLY_CENTER.x + 16, FLY_CENTER.y - 12);
  ctx.lineTo(FLY_CENTER.x + 42, FLOOR_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4d615a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Horizontal upper entablature cast-iron beam tying engine frame
  ctx.fillStyle = '#2b3833';
  ctx.fillRect(496, 360, 424, 12);
  ctx.fillStyle = '#526a62';
  ctx.fillRect(496, 360, 424, 2);
}

function drawFlywheel(k, p) {
  ctx.save();
  ctx.translate(FLY_CENTER.x, FLY_CENTER.y);

  // Rotational motion blur streaks when engine runs briskly
  const blurAlpha = Math.max(0, (p - 0.3) / 0.7) * 0.72;
  if (blurAlpha > 0.01) {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const a = k.phi + (i / 6) * Math.PI * 2;
      ctx.strokeStyle = `rgba(217, 160, 91, ${(blurAlpha * 0.65).toFixed(3)})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, FLYWHEEL_R - 10, a - 0.48, a - 0.04);
      ctx.stroke();

      ctx.strokeStyle = `rgba(218, 86, 56, ${(blurAlpha * 0.56).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, FLYWHEEL_R - 2, a - 0.68, a - 0.05);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(k.phi);

  // Six classical tapered Victorian spokes
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2);
    const sp = ctx.createLinearGradient(0, -10, 0, 10);
    sp.addColorStop(0, '#4d5257');
    sp.addColorStop(0.5, '#2a2d30');
    sp.addColorStop(1, '#181a1c');
    ctx.fillStyle = sp;
    ctx.beginPath();
    ctx.moveTo(16, -12);
    ctx.lineTo(FLYWHEEL_R - 14, -7.5);
    ctx.lineTo(FLYWHEEL_R - 14, 7.5);
    ctx.lineTo(16, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Heavy cast-iron outer rim
  ctx.strokeStyle = '#232629';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(0, 0, FLYWHEEL_R - 10, 0, Math.PI * 2);
  ctx.stroke();

  // Machined metallic outer face highlight
  ctx.strokeStyle = '#70777e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, FLYWHEEL_R + 1, 0, Math.PI * 2);
  ctx.stroke();

  // Victorian crimson enamel pinstripe on rim face
  ctx.strokeStyle = '#a44332';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, FLYWHEEL_R - 10, 0, Math.PI * 2);
  ctx.stroke();

  // Rim segment bolt rivets
  ctx.fillStyle = '#c8924d';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (FLYWHEEL_R - 10), Math.sin(a) * (FLYWHEEL_R - 10), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crank throw arm & counterweight lobe
  ctx.fillStyle = '#3a3f44';
  ctx.beginPath();
  ctx.moveTo(-24, -15);
  ctx.lineTo(CRANK_R + 14, -10);
  ctx.lineTo(CRANK_R + 14, 10);
  ctx.lineTo(-24, 15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d9a05b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();

  // Central hub & brass bearing cap
  ctx.fillStyle = '#2d3135';
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a05b';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#201812';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGovernor(k, p) {
  // Watt centrifugal flyball governor mounted atop the live-steam boiler line (clear of linkage)
  const gx = 326;
  const gy = 512;
  const lift = 0.16 + p * 0.7; // rad angle outward raises with speed
  const armLen = 46;
  const spin = k.phi * 2.1;

  ctx.save();
  // Vertical pedestal shaft rising from boiler line manifold
  ctx.fillStyle = '#756650';
  ctx.fillRect(gx - 3, gy - 92, 6, 92);
  ctx.fillStyle = '#c8924d';
  ctx.fillRect(gx - 10, gy - 6, 20, 9);
  ctx.beginPath();
  ctx.arc(gx, gy - 92, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Two brass flyballs lifting smoothly as p rises
  const spreadX = Math.sin(lift) * armLen;
  const dropY = Math.cos(lift) * armLen;
  const foreshorten = 0.62 + 0.38 * Math.abs(Math.cos(spin));
  const collarY = gy - 92 + dropY * 0.52 + 12;

  for (const side of [-1, 1]) {
    const bx = gx + side * spreadX * foreshorten;
    const by = gy - 92 + dropY;
    ctx.strokeStyle = '#c8924d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 92);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Lower return link to sliding collar
    ctx.strokeStyle = '#9aa1a4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(gx, collarY);
    ctx.stroke();

    // Brass flyball sphere
    ctx.fillStyle = '#e0a960';
    ctx.beginPath();
    ctx.arc(bx, by, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0cf';
    ctx.beginPath();
    ctx.arc(bx - 2.3, by - 2.3, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sliding governor collar & thin throttle rod to valve chest
  ctx.fillStyle = '#d9a05b';
  ctx.fillRect(gx - 7, collarY - 4, 14, 8);
  ctx.strokeStyle = 'rgba(217, 160, 91, 0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(gx + 7, collarY);
  ctx.lineTo(CYL_X - 70, collarY + 26);
  ctx.stroke();
  ctx.restore();
}

function drawCutawayCylinder(k, p) {
  const cx = CYL_X;
  const halfW = 46;
  const innerW = 36;
  const cylH = CYL_BOT - CYL_TOP;

  // Mahogany lagging exterior jacket
  const wood = ctx.createLinearGradient(cx - halfW - 14, 0, cx + halfW + 14, 0);
  wood.addColorStop(0, '#2c170f');
  wood.addColorStop(0.2, '#693420');
  wood.addColorStop(0.5, '#824229');
  wood.addColorStop(0.85, '#472115');
  wood.addColorStop(1, '#1f0f09');
  ctx.fillStyle = wood;
  ctx.fillRect(cx - halfW - 12, CYL_TOP, (halfW + 12) * 2, cylH);

  // Brass retaining straps around mahogany casing
  ctx.fillStyle = '#c8924d';
  for (const sy of [CYL_TOP + 22, CYL_TOP + 98, CYL_BOT - 24]) {
    ctx.fillRect(cx - halfW - 14, sy, (halfW + 14) * 2, 5);
  }

  // Cutaway inner brass cylinder bore
  ctx.fillStyle = '#181a1c';
  ctx.fillRect(cx - innerW, CYL_TOP + 10, innerW * 2, cylH - 20);

  // Steam / exhaust chambers split by piston head
  const pistonClamped = Math.max(CYL_TOP + 30, Math.min(CYL_BOT - 34, k.pistonY));
  const strokeDir = Math.sin(k.phi) >= 0 ? -1 : 1; // +1 going down

  // Upper chamber (live amber steam on downstroke, cool exhaust on upstroke)
  const upperH = pistonClamped - (CYL_TOP + 10);
  if (upperH > 0) {
    const isLiveUpper = strokeDir > 0 || p < 0.08;
    const ug = ctx.createLinearGradient(cx - innerW, CYL_TOP + 10, cx + innerW, CYL_TOP + 10);
    if (isLiveUpper) {
      const a = 0.22 + p * 0.58;
      ug.addColorStop(0, `rgba(218, 98, 42, ${(a * 0.5).toFixed(3)})`);
      ug.addColorStop(0.5, `rgba(255, 168, 88, ${a.toFixed(3)})`);
      ug.addColorStop(1, `rgba(200, 82, 34, ${(a * 0.5).toFixed(3)})`);
    } else {
      const a = 0.14 + p * 0.44;
      ug.addColorStop(0, `rgba(120, 146, 160, ${(a * 0.45).toFixed(3)})`);
      ug.addColorStop(0.5, `rgba(198, 218, 226, ${a.toFixed(3)})`);
      ug.addColorStop(1, `rgba(110, 134, 148, ${(a * 0.45).toFixed(3)})`);
    }
    ctx.fillStyle = ug;
    ctx.fillRect(cx - innerW, CYL_TOP + 10, innerW * 2, upperH);
  }

  // Lower chamber
  const lowerY = pistonClamped + 18;
  const lowerH = CYL_BOT - 10 - lowerY;
  if (lowerH > 0) {
    const isLiveLower = strokeDir < 0 && p > 0.08;
    const lg = ctx.createLinearGradient(cx - innerW, lowerY, cx + innerW, lowerY);
    if (isLiveLower) {
      const a = 0.24 + p * 0.56;
      lg.addColorStop(0, `rgba(218, 98, 42, ${(a * 0.5).toFixed(3)})`);
      lg.addColorStop(0.5, `rgba(255, 168, 88, ${a.toFixed(3)})`);
      lg.addColorStop(1, `rgba(200, 82, 34, ${(a * 0.5).toFixed(3)})`);
    } else {
      const a = 0.16 + p * 0.42;
      lg.addColorStop(0, `rgba(120, 146, 160, ${(a * 0.45).toFixed(3)})`);
      lg.addColorStop(0.5, `rgba(198, 218, 226, ${a.toFixed(3)})`);
      lg.addColorStop(1, `rgba(110, 134, 148, ${(a * 0.45).toFixed(3)})`);
    }
    ctx.fillStyle = lg;
    ctx.fillRect(cx - innerW, lowerY, innerW * 2, lowerH);
  }

  // Cutaway cast-iron wall thickness outline
  ctx.strokeStyle = '#7e8487';
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - innerW, CYL_TOP + 10, innerW * 2, cylH - 20);

  // Slide-valve steam chest bolted to left side of cylinder
  ctx.fillStyle = '#33383c';
  ctx.fillRect(cx - halfW - 28, CYL_TOP + 48, 20, 108);
  ctx.strokeStyle = '#6c7378';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - halfW - 28, CYL_TOP + 48, 20, 108);
  // Sliding D-valve moving out of phase with piston
  const dv = Math.cos(k.phi) * 20;
  ctx.fillStyle = '#d9a05b';
  ctx.fillRect(cx - halfW - 24, CYL_TOP + 92 + dv, 12, 24);

  // Cylinder top cover & brass stuffing-box gland
  ctx.fillStyle = '#3a3f44';
  ctx.fillRect(cx - halfW - 18, CYL_TOP - 8, (halfW + 18) * 2, 16);
  ctx.fillStyle = '#d9a05b';
  ctx.fillRect(cx - 16, CYL_TOP - 22, 32, 15);
  ctx.fillStyle = '#8b5f2c';
  ctx.fillRect(cx - 20, CYL_TOP - 10, 40, 4);

  // Cylinder bottom plinth & floor bolts
  ctx.fillStyle = '#36302a';
  ctx.fillRect(cx - halfW - 24, CYL_BOT, (halfW + 24) * 2, FLOOR_Y - CYL_BOT);
  ctx.fillStyle = '#5d5146';
  ctx.fillRect(cx - halfW - 24, CYL_BOT, (halfW + 24) * 2, 4);

  // Piston head + brass seal rings
  ctx.fillStyle = '#b4bcc2';
  ctx.fillRect(cx - innerW + 2, pistonClamped, innerW * 2 - 4, 18);
  ctx.fillStyle = '#d9a05b';
  ctx.fillRect(cx - innerW + 2, pistonClamped + 3, innerW * 2 - 4, 3);
  ctx.fillRect(cx - innerW + 2, pistonClamped + 12, innerW * 2 - 4, 3);

  // Vertical machined steel piston rod extending up to pantograph pin E
  const rodGrad = ctx.createLinearGradient(cx - 5, 0, cx + 5, 0);
  rodGrad.addColorStop(0, '#5a6066');
  rodGrad.addColorStop(0.45, '#e2e6ea');
  rodGrad.addColorStop(1, '#464b50');
  ctx.fillStyle = rodGrad;
  ctx.fillRect(k.E.x - 4.5, k.E.y, 9, pistonClamped - k.E.y + 4);
}

function drawBeamAndLinkage(k, p) {
  // Subtle Watt parallel-motion educational trace (strongest mid-stroke!)
  const guideAlpha = p < 0.08 ? 0.14 : p < 0.8 ? 0.62 : 0.36;
  ctx.save();
  ctx.strokeStyle = `rgba(217, 160, 91, ${(guideAlpha * 0.7).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  // Vertical straight line locus of piston pin E
  ctx.beginPath();
  ctx.moveTo(CYL_X, 140);
  ctx.lineTo(CYL_X, CYL_TOP - 16);
  ctx.stroke();

  // Traced lemniscate curve of midpoint M
  ctx.strokeStyle = `rgba(116, 200, 210, ${(guideAlpha * 0.85).toFixed(3)})`;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let i = 0; i < lemniscatePts.length; i++) {
    const pt = lemniscatePts[i];
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();
  ctx.restore();

  // Connecting rod from beam pin R to flywheel crankpin K
  ctx.save();
  ctx.strokeStyle = '#33383c';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(k.R.x, k.R.y);
  ctx.lineTo(k.K.x, k.K.y);
  ctx.stroke();
  ctx.strokeStyle = '#aeb6bc';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(k.R.x, k.R.y);
  ctx.lineTo(k.K.x, k.K.y);
  ctx.stroke();
  ctx.restore();

  // Massive sculpted Victorian cast-iron walking beam
  ctx.save();
  ctx.translate(PIVOT.x, PIVOT.y);
  ctx.rotate(k.theta);

  // Beam drop shadow for crisp depth
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.moveTo(-BEAM_LEFT - 12, -8);
  ctx.quadraticCurveTo(0, -34, BEAM_RIGHT + 12, -8);
  ctx.lineTo(BEAM_RIGHT + 12, 16);
  ctx.quadraticCurveTo(0, 38, -BEAM_LEFT - 12, 16);
  ctx.closePath();
  ctx.fill();

  const bGrad = ctx.createLinearGradient(0, -32, 0, 32);
  bGrad.addColorStop(0, '#5a6368');
  bGrad.addColorStop(0.25, '#343b3f');
  bGrad.addColorStop(0.75, '#202427');
  bGrad.addColorStop(1, '#121517');
  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.moveTo(-BEAM_LEFT - 14, -10);
  ctx.quadraticCurveTo(0, -38, BEAM_RIGHT + 14, -10);
  ctx.lineTo(BEAM_RIGHT + 14, 10);
  ctx.quadraticCurveTo(0, 38, -BEAM_LEFT - 14, 10);
  ctx.closePath();
  ctx.fill();

  // Molded flange edge & crimson pinstripe
  ctx.strokeStyle = '#8b9499';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = '#b45238';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-BEAM_LEFT + 18, 0);
  ctx.lineTo(BEAM_RIGHT - 18, 0);
  ctx.stroke();

  // Recessed lightening hollows on each arm
  ctx.fillStyle = '#181c1e';
  ctx.beginPath();
  ctx.moveTo(-BEAM_LEFT + 28, -5);
  ctx.quadraticCurveTo(-BEAM_LEFT * 0.45, -16, -34, -10);
  ctx.lineTo(-34, 10);
  ctx.quadraticCurveTo(-BEAM_LEFT * 0.45, 16, -BEAM_LEFT + 28, 5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(BEAM_RIGHT - 28, -5);
  ctx.quadraticCurveTo(BEAM_RIGHT * 0.45, -16, 34, -10);
  ctx.lineTo(34, 10);
  ctx.quadraticCurveTo(BEAM_RIGHT * 0.45, 16, BEAM_RIGHT - 28, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Watt's Parallel Motion linkage rods (highlight warm brass when mid-stroke!)
  const linkHighlight = p > 0.14 && p < 0.86 ? 1 : 0.45;
  const rodColor = linkHighlight > 0.7 ? '#f1c984' : '#bcc4c9';
  const drawLink = (p1, p2, w, color) => {
    ctx.strokeStyle = '#1b1d1f';
    ctx.lineWidth = w + 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  };

  drawLink(RADIUS_ANCHOR, k.D, 4.5, rodColor);   // radius rod CD
  drawLink(k.B, k.D, 4.5, rodColor);             // back link BD
  drawLink(k.A, k.E, 5, rodColor);               // outer hanger AE
  drawLink(k.D, k.E, 4.5, rodColor);             // parallel bar DE

  // Highlighted pin joints with brass bushes
  const drawPin = (pt, r, accent = '#d9a05b') => {
    ctx.fillStyle = '#1a1510';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r + 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0cf';
    ctx.beginPath();
    ctx.arc(pt.x - r * 0.25, pt.y - r * 0.25, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  };

  drawPin(PIVOT, 10);
  drawPin(RADIUS_ANCHOR, 5.5);
  drawPin(k.R, 6.5);
  drawPin(k.K, 7);
  drawPin(k.A, 5.5);
  drawPin(k.B, 5.5);
  drawPin(k.D, 5.5);
  drawPin(k.E, 6, '#e07138');
  // Tiny cyan midpoint marker on lemniscate
  ctx.fillStyle = '#74c8d2';
  ctx.beginPath();
  ctx.arc(k.M.x, k.M.y, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Crisp subtle annotation tag beside Watt's linkage
  if (p >= 0.22 && p <= 0.85) {
    const labelAlpha = Math.sin(((p - 0.22) / 0.63) * Math.PI);
    ctx.save();
    ctx.globalAlpha = Math.min(1, labelAlpha * 1.15);
    ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
    ctx.fillStyle = '#f3ede2';
    ctx.textAlign = 'right';
    ctx.fillText('PARALLEL MOTION', k.A.x - 18, k.E.y - 26);
    ctx.strokeStyle = 'rgba(241, 201, 132, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(k.A.x - 14, k.E.y - 29);
    ctx.lineTo(k.A.x + 8, k.E.y - 29);
    ctx.lineTo(k.A.x + 26, (k.A.y + k.E.y) * 0.5);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSteamExhaust(p) {
  // No exhaust puffs at rest; wispy launch mid-stroke; billowing plume running
  const strength = Math.max(0, (p - 0.18) / 0.82);
  if (strength <= 0.01) return;

  ctx.save();
  for (let i = 0; i < puffs.length; i++) {
    const pf = puffs[i];
    const age = (pf.phase + p * 0.9) % 1;
    if (age > strength * 1.05) continue;

    const rise = age * (135 + strength * 170);
    const sx = STACK_X + age * 58 + Math.sin(age * 6.5 + pf.seed * 8) * (10 + age * 22) + pf.drift * age * 40;
    const sy = STACK_TOP - 14 - rise;
    const rad = (pf.size + age * 64) * (0.45 + strength * 0.75);
    const alpha = Math.sin(age * Math.PI) * (0.28 + strength * 0.62);

    ctx.globalAlpha = Math.max(0, Math.min(0.88, alpha));
    ctx.drawImage(puffSprite, sx - rad, sy - rad, rad * 2, rad * 2);
  }

  // Faint steam hiss escaping from cylinder stuffing-box gland at high pressure
  if (p > 0.52) {
    const hiss = (p - 0.52) / 0.48;
    for (let i = 0; i < glandWisps.length; i++) {
      const w = glandWisps[i];
      const age = (w.phase + p * 1.7) % 1;
      const wx = CYL_X + w.dir * (10 + age * 46 * w.spread);
      const wy = CYL_TOP - 22 - age * 34;
      const wr = 8 + age * 22;
      ctx.globalAlpha = Math.sin(age * Math.PI) * hiss * 0.48;
      ctx.drawImage(puffSprite, wx - wr, wy - wr, wr * 2, wr * 2);
    }
  }
  ctx.restore();
}

function updateTelemetry(p) {
  const k = solveKinematics(p);
  const deg = (k.theta * 180) / Math.PI;
  const sign = deg >= 0 ? '+' : '';
  outBeam.textContent = `${sign}${deg.toFixed(1)}°`;
  outRpm.textContent = `${Math.round(Math.pow(p, 0.85) * MAX_RPM)} rpm`;
  outPsi.textContent = `${Math.round(6 + p * (MAX_PSI - 6))} psi`;
  outState.textContent = p < 0.2 ? 'At rest' : p < 0.72 ? 'Mid-stroke' : 'Full exhaust';
  railFill.style.transform = `scaleY(${p.toFixed(4)})`;
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  const k = solveKinematics(clamped);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(bgCanvas, 0, 0, vw, vh);

  const scale = Math.min(vw / VW, vh / VH);
  const ox = (vw - VW * scale) * 0.5;
  const oy = (vh - VH * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawSunShaft(clamped);
  drawEntablatureAndPipes(clamped);
  drawFlywheel(k, clamped);
  drawGovernor(k, clamped);
  drawCutawayCylinder(k, clamped);
  drawBeamAndLinkage(k, clamped);
  drawSteamExhaust(clamped);

  ctx.restore();
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(vw * dpr));
  canvas.height = Math.max(1, Math.round(vh * dpr));
  buildBackground();
  render(proxy.p);
}

const proxy = { p: 0 };

async function init() {
  buildSprites();
  precomputeLemniscate();
  await Promise.all([
    document.fonts.load('600 10px "Inter Var"'),
    document.fonts.load('620 38px "Mona Sans Var"'),
  ]);
  resize();
  updateTelemetry(0);

  if (prefersReduced) {
    ScrollTrigger.create({
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        proxy.p = self.progress;
        updateTelemetry(proxy.p);
        render(proxy.p);
      },
    });
  } else {
    gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
      },
      onUpdate: () => {
        updateTelemetry(proxy.p);
        render(proxy.p);
      },
    });
  }

  window.addEventListener('resize', resize, { passive: true });
}

init();
