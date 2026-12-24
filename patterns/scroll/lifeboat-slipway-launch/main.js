import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const MAX_SPRAY = 92;
const VIEW_W = 1280;
const VIEW_H = 720;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const phaseLabel = document.getElementById('phaseLabel');
const knotVal = document.getElementById('knotVal');
const meterFill = document.getElementById('meterFill');
const scrollCue = document.getElementById('scrollCue');

const state = { p: 0 };

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Deterministic pseudo-random helper for spray/rain/clouds
function hash(i, seed = 1) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Slipway geometry in virtual 1280x720 space
const SLIP_TOP = { x: 168, y: 374 };
const SLIP_END = { x: 650, y: 556 };
const SLIP_ANGLE = Math.atan2(SLIP_END.y - SLIP_TOP.y, SLIP_END.x - SLIP_TOP.x); // ~20.7 deg
const HORIZON_Y = 446;

// Precomputed cloud puffs & rain streaks so no allocations in draw loop
const clouds = Array.from({ length: 9 }, (_, i) => ({
  x: 110 + i * 155 + (hash(i, 2) - 0.5) * 70,
  y: 120 + hash(i, 3) * 190,
  rx: 120 + hash(i, 4) * 125,
  ry: 24 + hash(i, 5) * 28,
  alpha: 0.08 + hash(i, 6) * 0.1
}));

const spraySeeds = Array.from({ length: MAX_SPRAY }, (_, i) => ({
  ang: -Math.PI * (0.18 + hash(i, 10) * 0.68),
  speed: 0.38 + hash(i, 11) * 0.85,
  size: 1.4 + hash(i, 12) * 3.0,
  lifeOffset: hash(i, 13) * 0.28,
  arcLift: 24 + hash(i, 14) * 76,
  side: hash(i, 15) > 0.25 ? 1 : -1
}));

const runoffSeeds = Array.from({ length: 18 }, (_, i) => ({
  t0: hash(i, 21) * 0.65,
  len: 0.08 + hash(i, 22) * 0.18,
  lane: (hash(i, 23) - 0.5) * 22,
  w: 1.2 + hash(i, 24) * 2.1
}));

let dpr = 1;
let cssW = VIEW_W;
let cssH = VIEW_H;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  render(state.p);
}

// Compute lifeboat world pose and carriage pose from progress p in [0..1]
function computeKinematics(p) {
  // Carriage rolls from s=0.14 down to s=0.90 during p=0..0.52, then rests empty submerged
  const slideT = smoothstep(0.0, 0.50, p);
  const carriageS = lerp(0.14, 0.90, easeInOutCubic(slideT));
  const carriageX = lerp(SLIP_TOP.x, SLIP_END.x, carriageS);
  const carriageY = lerp(SLIP_TOP.y, SLIP_END.y, carriageS);

  // Boat separates from carriage right as bow strikes water (p ~ 0.36..0.54)
  let bx, by, angle;
  if (p <= 0.40) {
    const s = lerp(0.14, 0.78, easeInOutCubic(p / 0.40));
    bx = lerp(SLIP_TOP.x, SLIP_END.x, s) + 22;
    by = lerp(SLIP_TOP.y, SLIP_END.y, s) - 24;
    angle = SLIP_ANGLE;
  } else if (p <= 0.62) {
    const t = (p - 0.40) / 0.22;
    const e = easeOutCubic(t);
    const x0 = lerp(SLIP_TOP.x, SLIP_END.x, 0.78) + 22;
    const y0 = lerp(SLIP_TOP.y, SLIP_END.y, 0.78) - 24;
    bx = lerp(x0, 720, t);
    // Dramatic dip into sea then buoyant rebound
    const dip = Math.sin(t * Math.PI) * 30;
    by = lerp(y0, 492, e) + dip;
    angle = lerp(SLIP_ANGLE, -0.075, smoothstep(0.0, 0.85, t));
  } else {
    const t = (p - 0.62) / 0.38;
    const e = easeInOutCubic(t);
    bx = lerp(720, 1068, e);
    by = lerp(492, 480, e) + Math.sin(t * Math.PI * 2.1) * 5;
    angle = lerp(-0.075, -0.055, e) + Math.sin(t * Math.PI * 2) * 0.02;
  }

  // Splash intensity peaks right at p=0.49..0.53
  const splashEnv = Math.exp(-Math.pow((p - 0.50) / 0.135, 2));
  const wakeEnv = smoothstep(0.38, 0.56, p);
  const runoffEnv = smoothstep(0.28, 0.72, p);
  const knots =
    p < 0.04
      ? 0
      : p < 0.48
        ? lerp(0.8, 17.4, easeInOutCubic(p / 0.48))
        : lerp(17.4, 24.6, smoothstep(0.48, 0.96, p));

  const phase =
    p < 0.12
      ? 'On Cradle'
      : p < 0.38
        ? 'Down Rails'
        : p < 0.64
          ? 'Bow Impact'
          : p < 0.90
            ? 'Clearing Mouth'
            : 'Open Water';

  return { bx, by, angle, carriageX, carriageY, splashEnv, wakeEnv, runoffEnv, knots, phase };
}

function drawSky(c, p) {
  const sky = c.createLinearGradient(0, 0, 0, HORIZON_Y + 12);
  sky.addColorStop(0.0, '#071320');
  sky.addColorStop(0.36, '#12283d');
  sky.addColorStop(0.68, '#2b4559');
  sky.addColorStop(0.88, '#6e6a6a');
  sky.addColorStop(1.0, '#c89b72');
  c.fillStyle = sky;
  c.fillRect(0, 0, VIEW_W, HORIZON_Y + 14);

  // Low storm sun glow near right horizon
  const glow = c.createRadialGradient(970, HORIZON_Y - 12, 10, 970, HORIZON_Y - 12, 420);
  glow.addColorStop(0, 'rgba(248, 198, 128, 0.38)');
  glow.addColorStop(0.45, 'rgba(202, 134, 88, 0.15)');
  glow.addColorStop(1, 'rgba(12, 24, 38, 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, VIEW_W, HORIZON_Y + 10);

  // Soft feathered storm stratus clouds (no hard ellipse edges)
  for (let i = 0; i < clouds.length; i++) {
    const cl = clouds[i];
    const cx = cl.x - p * (35 + i * 5);
    c.save();
    c.translate(cx, cl.y);
    c.scale(1, cl.ry / cl.rx);
    const cg = c.createRadialGradient(0, 0, cl.rx * 0.08, 0, 0, cl.rx);
    cg.addColorStop(0, `rgba(182, 204, 220, ${cl.alpha * 1.35})`);
    cg.addColorStop(0.55, `rgba(148, 174, 196, ${cl.alpha * 0.55})`);
    cg.addColorStop(1, 'rgba(148, 174, 196, 0)');
    c.fillStyle = cg;
    c.beginPath();
    c.arc(0, 0, cl.rx, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Subtle distant coastal headland silhouette on far horizon
  c.fillStyle = '#122536';
  c.beginPath();
  c.moveTo(0, HORIZON_Y);
  c.lineTo(140, HORIZON_Y - 40);
  c.lineTo(290, HORIZON_Y - 26);
  c.lineTo(430, HORIZON_Y - 58);
  c.lineTo(590, HORIZON_Y - 18);
  c.lineTo(740, HORIZON_Y - 24);
  c.lineTo(845, HORIZON_Y);
  c.closePath();
  c.fill();
}

function drawHarbourWall(c, p) {
  // Distant breakwater mole behind the open sea channel
  const bx = 795;
  const by = 434;

  // Stone wall base
  c.fillStyle = '#20313d';
  c.beginPath();
  c.moveTo(bx - 165, by + 26);
  c.lineTo(bx + 24, by + 26);
  c.lineTo(bx + 18, by - 12);
  c.lineTo(bx - 160, by - 6);
  c.closePath();
  c.fill();

  // Warm rim along stone coping
  c.strokeStyle = 'rgba(218, 178, 134, 0.36)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(bx - 158, by - 6);
  c.lineTo(bx + 18, by - 12);
  c.stroke();

  // Breakwater beacon lighthouse tower
  const lx = bx - 8;
  const topY = 318;
  const baseY = by - 10;

  // Rotating warm beacon beam sweeping rightward across the outer swell
  const beamAlpha = 0.14 + Math.sin(p * Math.PI * 2 + 0.5) * 0.05;
  const beam = c.createLinearGradient(lx, topY + 6, lx + 340, topY + 95);
  beam.addColorStop(0, `rgba(255, 224, 150, ${beamAlpha * 2.2})`);
  beam.addColorStop(0.55, `rgba(255, 206, 128, ${beamAlpha})`);
  beam.addColorStop(1, 'rgba(255, 206, 128, 0)');
  c.fillStyle = beam;
  c.beginPath();
  c.moveTo(lx + 4, topY + 4);
  c.lineTo(lx + 380, topY - 40 + p * 60);
  c.lineTo(lx + 380, topY + 125 + p * 40);
  c.lineTo(lx + 4, topY + 18);
  c.closePath();
  c.fill();

  // Tower body
  c.fillStyle = '#d4d8da';
  c.beginPath();
  c.moveTo(lx - 13, baseY);
  c.lineTo(lx - 9, topY + 18);
  c.lineTo(lx + 9, topY + 18);
  c.lineTo(lx + 13, baseY);
  c.closePath();
  c.fill();

  // Red daymark stripe
  c.fillStyle = '#be3622';
  c.beginPath();
  c.moveTo(lx - 11.4, baseY - 38);
  c.lineTo(lx - 10, baseY - 68);
  c.lineTo(lx + 10, baseY - 68);
  c.lineTo(lx + 11.4, baseY - 38);
  c.closePath();
  c.fill();

  // Lantern housing & dome
  c.fillStyle = '#1d2830';
  c.fillRect(lx - 11, topY + 14, 22, 5);
  c.fillStyle = '#ffd985';
  c.fillRect(lx - 7, topY + 2, 14, 12);
  c.fillStyle = '#202d38';
  c.beginPath();
  c.arc(lx, topY + 2, 9, Math.PI, 0);
  c.fill();

  // Lantern halo
  const halo = c.createRadialGradient(lx, topY + 8, 2, lx, topY + 8, 42);
  halo.addColorStop(0, 'rgba(255, 228, 152, 0.85)');
  halo.addColorStop(0.4, 'rgba(255, 192, 102, 0.28)');
  halo.addColorStop(1, 'rgba(255, 192, 102, 0)');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(lx, topY + 8, 42, 0, Math.PI * 2);
  c.fill();

  // Harbour mouth foam collar at mole end
  c.fillStyle = 'rgba(220, 236, 242, 0.24)';
  c.beginPath();
  c.ellipse(bx + 26, by + 26, 34 + Math.sin(p * 12) * 5, 6, 0, 0, Math.PI * 2);
  c.fill();
}

function drawBoathouseAndSlipway(c, p, runoffEnv) {
  // Masonry headland quay beneath boathouse
  c.fillStyle = '#18242e';
  c.beginPath();
  c.moveTo(0, 410);
  c.lineTo(240, 410);
  c.lineTo(685, 578);
  c.lineTo(685, VIEW_H);
  c.lineTo(0, VIEW_H);
  c.closePath();
  c.fill();

  // Wet concrete ramp deck
  const rampGrad = c.createLinearGradient(SLIP_TOP.x, SLIP_TOP.y, SLIP_END.x, SLIP_END.y + 42);
  rampGrad.addColorStop(0, '#3e4c56');
  rampGrad.addColorStop(0.55, '#2b3e4b');
  rampGrad.addColorStop(1, '#183242');
  c.fillStyle = rampGrad;
  c.beginPath();
  c.moveTo(108, 368);
  c.lineTo(192, 368);
  c.lineTo(676, 550);
  c.lineTo(656, 594);
  c.lineTo(96, 418);
  c.closePath();
  c.fill();

  // Subtle steel pilings holding slipway above surf
  c.fillStyle = '#121d26';
  for (let i = 0; i < 6; i++) {
    const t = 0.22 + i * 0.14;
    const px = lerp(160, 660, t);
    const py = lerp(420, 588, t);
    c.fillRect(px - 6, py - 8, 12, VIEW_H - py + 12);
    // Cross brace
    c.strokeStyle = 'rgba(18, 29, 38, 0.9)';
    c.lineWidth = 4;
    if (i < 5) {
      const nx = lerp(160, 660, t + 0.14);
      const ny = lerp(420, 588, t + 0.14);
      c.beginPath();
      c.moveTo(px, py + 4);
      c.lineTo(nx, ny + 48);
      c.stroke();
    }
  }

  // Twin steel rails down the slipway
  c.lineCap = 'round';
  [-9, 8].forEach((offset, idx) => {
    c.strokeStyle = idx === 0 ? '#798c98' : '#526572';
    c.lineWidth = idx === 0 ? 5.5 : 4.5;
    c.beginPath();
    c.moveTo(SLIP_TOP.x - 42, SLIP_TOP.y + offset - 10);
    c.lineTo(SLIP_END.x + 12, SLIP_END.y + offset + 4);
    c.stroke();

    // Wet specular glint along upper rail
    c.strokeStyle = 'rgba(225, 239, 248, 0.36)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(SLIP_TOP.x - 36, SLIP_TOP.y + offset - 11.5);
    c.lineTo(SLIP_END.x + 10, SLIP_END.y + offset + 2.5);
    c.stroke();
  });

  // Cross-ties along slipway
  c.strokeStyle = 'rgba(16, 26, 34, 0.72)';
  c.lineWidth = 3;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = lerp(136, 650, t);
    const y = lerp(366, 558, t);
    c.beginPath();
    c.moveTo(x - 10, y + 18);
    c.lineTo(x + 10, y - 6);
    c.stroke();
  }

  // Wet streaming runoff streaks on the empty slipway (grows strongly after boat leaves)
  if (runoffEnv > 0.02) {
    c.save();
    for (let i = 0; i < runoffSeeds.length; i++) {
      const r = runoffSeeds[i];
      const slide = (r.t0 + p * 0.65) % 0.88;
      const tA = 0.08 + slide;
      const tB = Math.min(0.99, tA + r.len);
      const ax = lerp(SLIP_TOP.x, SLIP_END.x, tA);
      const ay = lerp(SLIP_TOP.y, SLIP_END.y, tA) + r.lane;
      const bx = lerp(SLIP_TOP.x, SLIP_END.x, tB);
      const by = lerp(SLIP_TOP.y, SLIP_END.y, tB) + r.lane;
      const alpha = runoffEnv * (0.28 + 0.34 * (1 - tA));
      c.strokeStyle = `rgba(220, 238, 246, ${alpha})`;
      c.lineWidth = r.w;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.stroke();
    }
    c.restore();
  }

  // Boathouse structure at top-left edge (stays well below title block y=268)
  c.fillStyle = '#14202b';
  c.fillRect(0, 298, 178, 128);

  // Boathouse pitched slate roof
  c.fillStyle = '#243544';
  c.beginPath();
  c.moveTo(0, 266);
  c.lineTo(132, 266);
  c.lineTo(192, 304);
  c.lineTo(0, 304);
  c.closePath();
  c.fill();

  // Warm interior boathouse mouth opening
  const doorGlow = c.createLinearGradient(80, 310, 178, 412);
  doorGlow.addColorStop(0, '#5a3a1e');
  doorGlow.addColorStop(1, '#1d2730');
  c.fillStyle = doorGlow;
  c.beginPath();
  c.moveTo(106, 316);
  c.lineTo(176, 316);
  c.lineTo(176, 404);
  c.lineTo(106, 404);
  c.closePath();
  c.fill();

  // Amber station doorway lamp
  const lpx = 166;
  const lpy = 310;
  const lh = c.createRadialGradient(lpx, lpy, 2, lpx, lpy, 58);
  lh.addColorStop(0, 'rgba(255, 210, 120, 0.85)');
  lh.addColorStop(0.4, 'rgba(244, 152, 62, 0.25)');
  lh.addColorStop(1, 'rgba(244, 152, 62, 0)');
  c.fillStyle = lh;
  c.beginPath();
  c.arc(lpx, lpy, 58, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#ffdc8e';
  c.beginPath();
  c.arc(lpx, lpy, 4, 0, Math.PI * 2);
  c.fill();

  // Bollard & subtle station window glow
  c.fillStyle = 'rgba(255, 198, 108, 0.55)';
  c.fillRect(28, 326, 20, 26);
  c.fillRect(62, 326, 20, 26);
  c.strokeStyle = '#18242e';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(38, 326);
  c.lineTo(38, 352);
  c.moveTo(28, 339);
  c.lineTo(48, 339);
  c.moveTo(72, 326);
  c.lineTo(72, 352);
  c.moveTo(62, 339);
  c.lineTo(82, 339);
  c.stroke();
}

function drawCarriage(c, x, y, p) {
  c.save();
  c.translate(x, y);
  c.rotate(SLIP_ANGLE);

  // Steel cradle frame riding rails
  c.fillStyle = '#2d3b46';
  c.fillRect(-54, -8, 118, 11);
  c.strokeStyle = '#738591';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-48, -8);
  c.lineTo(-42, -22);
  c.lineTo(46, -22);
  c.lineTo(54, -8);
  c.stroke();

  // Flanged bogie wheels
  [-38, 0, 38].forEach((wx) => {
    c.fillStyle = '#121a20';
    c.beginPath();
    c.arc(wx, 5, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#6f828f';
    c.beginPath();
    c.arc(wx, 5, 2.5, 0, Math.PI * 2);
    c.fill();
  });

  // Winch cable taut behind carriage back toward boathouse
  c.restore();
  if (p < 0.56) {
    c.strokeStyle = 'rgba(220, 228, 232, 0.55)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(118, 366);
    c.lineTo(x - 42, y - 16);
    c.stroke();
  }
}

function drawLifeboat(c, bx, by, angle, p, wakeEnv) {
  c.save();
  c.translate(bx, by);
  c.rotate(angle);

  // Hull shadow / reflection directly beneath boat
  c.fillStyle = 'rgba(5, 16, 26, 0.42)';
  c.beginPath();
  c.ellipse(0, 24, 92, 12, 0, 0, Math.PI * 2);
  c.fill();

  // Propeller churning underwater boil when screw bites
  if (wakeEnv > 0.05) {
    c.fillStyle = `rgba(226, 242, 246, ${wakeEnv * 0.65})`;
    c.beginPath();
    c.ellipse(-86, 16, 24 + wakeEnv * 18, 6 + wakeEnv * 5, -0.05, 0, Math.PI * 2);
    c.fill();
  }

  // Deep royal-navy lower hull
  c.fillStyle = '#0d2b52';
  c.beginPath();
  c.moveTo(-88, -14);
  c.lineTo(66, -16);
  c.quadraticCurveTo(106, -18, 124, -30); // proud flared rescue bow
  c.quadraticCurveTo(106, 14, 60, 18);
  c.lineTo(-76, 18);
  c.quadraticCurveTo(-88, 16, -88, 2);
  c.closePath();
  c.fill();

  // High-visibility vermilion gunwale & rescue strake
  c.fillStyle = '#ea4d1d';
  c.beginPath();
  c.moveTo(-86, -14);
  c.lineTo(68, -17);
  c.quadraticCurveTo(104, -19, 124, -30);
  c.quadraticCurveTo(114, -11, 78, -6);
  c.lineTo(-84, -4);
  c.closePath();
  c.fill();

  // Cream rescue rubbing strake & RNLI-inspired station stripe
  c.strokeStyle = '#f5eee0';
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-82, 2);
  c.lineTo(84, -1);
  c.stroke();

  // Bow white pennant slash
  c.strokeStyle = '#f4f0e8';
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(74, -12);
  c.lineTo(84, 8);
  c.stroke();

  // Orange self-righting superstructure / deckhouse
  c.fillStyle = '#ef5a28';
  c.beginPath();
  c.moveTo(-64, -15);
  c.lineTo(-56, -42);
  c.lineTo(14, -42);
  c.lineTo(30, -16);
  c.closePath();
  c.fill();

  // Cream wheelhouse roof cap
  c.fillStyle = '#f2ece1';
  c.beginPath();
  c.moveTo(-58, -42);
  c.lineTo(16, -42);
  c.lineTo(12, -47);
  c.lineTo(-54, -47);
  c.closePath();
  c.fill();

  // Dark tinted wheelhouse windows with faint amber instrument glow
  c.fillStyle = '#183044';
  c.fillRect(-46, -37, 18, 12);
  c.fillRect(-23, -37, 18, 12);
  c.fillStyle = 'rgba(255, 208, 118, 0.52)';
  c.beginPath();
  c.moveTo(-1, -37);
  c.lineTo(11, -37);
  c.lineTo(20, -25);
  c.lineTo(-1, -25);
  c.closePath();
  c.fill();

  // Radar mast & navigation light
  c.strokeStyle = '#dce6ec';
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-22, -47);
  c.lineTo(-28, -76);
  c.moveTo(-36, -63);
  c.lineTo(-14, -63);
  c.stroke();

  // Masthead amber glow
  const nav = c.createRadialGradient(-28, -77, 1, -28, -77, 22);
  nav.addColorStop(0, 'rgba(255, 234, 150, 0.95)');
  nav.addColorStop(0.5, 'rgba(255, 190, 96, 0.35)');
  nav.addColorStop(1, 'rgba(255, 190, 96, 0)');
  c.fillStyle = nav;
  c.beginPath();
  c.arc(-28, -77, 22, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff1b8';
  c.beginPath();
  c.arc(-28, -77, 3, 0, Math.PI * 2);
  c.fill();

  // Deck safety rail
  c.strokeStyle = 'rgba(235, 240, 245, 0.85)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(28, -28);
  c.lineTo(86, -29);
  c.lineTo(106, -34);
  for (let rx = 34; rx <= 96; rx += 16) {
    c.moveTo(rx, -16);
    c.lineTo(rx, -29);
  }
  c.stroke();

  // Lifebuoy mounted on cabin side
  c.strokeStyle = '#f8f2e4';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(-62, -26, 6.5, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#e84d1d';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(-62, -26, 6.5, 0, Math.PI * 0.5);
  c.stroke();

  // Crew silhouettes braced along deck rails (with yellow/orange oilskin collars)
  const crew = [
    { x: 42, lean: -0.14 - p * 0.08 },
    { x: 64, lean: -0.18 - p * 0.06 },
    { x: -74, lean: -0.08 }
  ];
  crew.forEach((m) => {
    c.save();
    c.translate(m.x, -16);
    c.rotate(m.lean);
    // Torso
    c.fillStyle = '#111b24';
    c.beginPath();
    c.roundRect(-4.5, -20, 9, 18, 3);
    c.fill();
    // High-vis shoulder stripe
    c.fillStyle = '#f5ba36';
    c.fillRect(-4, -19, 8, 5);
    // Helmeted head
    c.fillStyle = '#121d27';
    c.beginPath();
    c.arc(0, -24, 4.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f5ba36';
    c.beginPath();
    c.arc(0, -25.5, 4.2, Math.PI, 0);
    c.fill();
    c.restore();
  });

  // Bow spray shield curl right onto the foredeck at impact
  const impactShield = smoothstep(0.38, 0.52, p) * (1 - smoothstep(0.58, 0.78, p));
  if (impactShield > 0.05) {
    c.fillStyle = `rgba(238, 248, 252, ${impactShield * 0.75})`;
    c.beginPath();
    c.moveTo(106, -24);
    c.quadraticCurveTo(132, -62 * impactShield - 20, 92, -68 * impactShield - 26);
    c.quadraticCurveTo(72, -46 * impactShield - 16, 106, -24);
    c.fill();
  }

  c.restore();
}

function drawSeaLayer(c, p, layerIdx) {
  const configs = [
    { baseY: HORIZON_Y + 6, amp: 5, freq: 0.011, speed: 5, color: '#102c3d', crest: 0.16 },
    { baseY: HORIZON_Y + 52, amp: 9, freq: 0.0085, speed: 7, color: '#0c2635', crest: 0.24 },
    { baseY: HORIZON_Y + 114, amp: 13, freq: 0.007, speed: 9.5, color: '#081e2c', crest: 0.34 }
  ];
  const cfg = configs[layerIdx];
  const phase = p * cfg.speed + layerIdx * 1.9;

  c.fillStyle = cfg.color;
  c.beginPath();
  c.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W + 20; x += 24) {
    const wy =
      cfg.baseY +
      Math.sin(x * cfg.freq + phase) * cfg.amp +
      Math.cos(x * cfg.freq * 2.1 - phase * 0.7) * (cfg.amp * 0.35);
    c.lineTo(x, wy);
  }
  c.lineTo(VIEW_W, VIEW_H);
  c.closePath();
  c.fill();

  // Pale Atlantic swell crest highlight
  c.strokeStyle = `rgba(216, 236, 244, ${cfg.crest})`;
  c.lineWidth = layerIdx === 2 ? 2.4 : 1.6;
  c.beginPath();
  for (let x = 0; x <= VIEW_W + 20; x += 24) {
    const wy =
      cfg.baseY +
      Math.sin(x * cfg.freq + phase) * cfg.amp +
      Math.cos(x * cfg.freq * 2.1 - phase * 0.7) * (cfg.amp * 0.35);
    if (x === 0) c.moveTo(x, wy);
    else c.lineTo(x, wy);
  }
  c.stroke();

  // Warm sunset / lighthouse shimmer streaks across mid & foreground swell
  if (layerIdx >= 1) {
    const streakCount = layerIdx === 1 ? 10 : 14;
    for (let s = 0; s < streakCount; s++) {
      const sx = 700 + hash(s, 40 + layerIdx) * 520 + Math.sin(p * 6 + s) * 18;
      const sy = cfg.baseY + 14 + hash(s, 50 + layerIdx) * (layerIdx === 1 ? 34 : 76);
      const sw = 18 + hash(s, 60 + layerIdx) * 44;
      const isWarm = sx > 800 && sx < 1160;
      c.fillStyle = isWarm
        ? `rgba(244, 198, 128, ${layerIdx === 1 ? 0.14 : 0.10})`
        : `rgba(186, 218, 232, ${layerIdx === 1 ? 0.12 : 0.08})`;
      c.fillRect(sx, sy, sw, 1.8);
    }
  }
}

function drawWakeAndSpray(c, k, p) {
  // Trailing V-wake fanning backward behind boat across the sea
  if (k.wakeEnv > 0.04) {
    const sternX = k.bx - Math.cos(k.angle) * 84;
    const sternY = k.by - Math.sin(k.angle) * 84 + 12;
    const trailLen = lerp(60, 470, smoothstep(0.42, 1.0, p));
    const wakeGrad = c.createLinearGradient(sternX, sternY, sternX - trailLen, sternY + 26);
    wakeGrad.addColorStop(0, `rgba(232, 246, 250, ${0.72 * k.wakeEnv})`);
    wakeGrad.addColorStop(0.55, `rgba(182, 218, 230, ${0.34 * k.wakeEnv})`);
    wakeGrad.addColorStop(1, 'rgba(182, 218, 230, 0)');

    c.fillStyle = wakeGrad;
    c.beginPath();
    c.moveTo(sternX, sternY - 4);
    c.lineTo(sternX - trailLen, sternY + 12);
    c.lineTo(sternX - trailLen, sternY + 64);
    c.lineTo(sternX, sternY + 18);
    c.closePath();
    c.fill();

    // Twin crisp wake foam ribbons
    c.strokeStyle = `rgba(238, 248, 252, ${0.65 * k.wakeEnv})`;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(sternX, sternY);
    c.quadraticCurveTo(
      sternX - trailLen * 0.45,
      sternY + 4,
      sternX - trailLen,
      sternY + 16
    );
    c.stroke();

    c.strokeStyle = `rgba(220, 240, 246, ${0.42 * k.wakeEnv})`;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(sternX, sternY + 10);
    c.quadraticCurveTo(
      sternX - trailLen * 0.45,
      sternY + 28,
      sternX - trailLen,
      sternY + 56
    );
    c.stroke();
  }

  // Dramatic bow impact spray fan bursting over the foredeck
  if (k.splashEnv > 0.04) {
    const bowX = k.bx + Math.cos(k.angle) * 96;
    const bowY = k.by + Math.sin(k.angle) * 96 + 8;

    // Soft feathered mist puffs fading smoothly to transparent edges
    const puffs = [
      { ox: 12, oy: -28, rx: 112, ry: 68, a: 0.56 },
      { ox: -18, oy: -48, rx: 86, ry: 52, a: 0.42 },
      { ox: 36, oy: -18, rx: 78, ry: 44, a: 0.48 }
    ];
    puffs.forEach((pf) => {
      c.save();
      c.translate(bowX + pf.ox, bowY + pf.oy * k.splashEnv);
      c.scale(1, pf.ry / pf.rx);
      const pg = c.createRadialGradient(0, 0, pf.rx * 0.06, 0, 0, pf.rx * k.splashEnv);
      pg.addColorStop(0, `rgba(244, 250, 254, ${pf.a * k.splashEnv})`);
      pg.addColorStop(0.5, `rgba(196, 226, 238, ${pf.a * 0.45 * k.splashEnv})`);
      pg.addColorStop(1, 'rgba(180, 220, 235, 0)');
      c.fillStyle = pg;
      c.beginPath();
      c.arc(0, 0, pf.rx * k.splashEnv, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    // Curved sculpted spray arcs fanning high and back over the bow
    c.lineCap = 'round';
    for (let a = 0; a < 6; a++) {
      const spread = (a - 2.5) * 24 * k.splashEnv;
      c.strokeStyle = `rgba(245, 251, 254, ${(0.76 - a * 0.08) * k.splashEnv})`;
      c.lineWidth = 3.2 - a * 0.35;
      c.beginPath();
      c.moveTo(bowX + 6, bowY + 4);
      c.quadraticCurveTo(
        bowX + 22 + spread,
        bowY - (86 + a * 12) * k.splashEnv,
        bowX - 36 + spread * 1.35,
        bowY - (34 + a * 11) * k.splashEnv
      );
      c.stroke();
    }

    // Crisp velocity-aligned spray streaks & fine mist droplets
    for (let i = 0; i < MAX_SPRAY; i++) {
      const s = spraySeeds[i];
      const localT = clamp((p - 0.34 - s.lifeOffset * 0.42) / 0.34);
      if (localT <= 0 || localT >= 1) continue;
      const arc = Math.sin(localT * Math.PI);
      const dist = localT * 145 * s.speed;
      const dx = Math.cos(s.ang) * dist * s.side + 12;
      const dy = Math.sin(s.ang) * dist - arc * s.arcLift * k.splashEnv;
      const r = s.size * (0.4 + arc * 0.72) * k.splashEnv;
      const alpha = 0.86 * arc * k.splashEnv;
      c.fillStyle = `rgba(244, 250, 254, ${alpha})`;
      c.save();
      c.translate(bowX + dx, bowY + dy);
      c.rotate(s.ang * s.side);
      c.beginPath();
      c.ellipse(0, 0, r * 1.8, r * 0.72, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
}

function drawHUD(k, p) {
  phaseLabel.textContent = k.phase;
  knotVal.textContent = k.knots.toFixed(1);
  meterFill.style.width = `${Math.round(p * 100)}%`;
  scrollCue.style.opacity = String(clamp(1 - p * 8));
}

function render(p) {
  const k = computeKinematics(p);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Uniform cover scaling from virtual 1280x720 to current viewport
  const scale = Math.max(cssW / VIEW_W, cssH / VIEW_H);
  const ox = (cssW - VIEW_W * scale) * 0.5;
  const oy = (cssH - VIEW_H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawSky(ctx, p);
  drawHarbourWall(ctx, p);
  drawSeaLayer(ctx, p, 0);
  drawBoathouseAndSlipway(ctx, p, k.runoffEnv);
  drawCarriage(ctx, k.carriageX, k.carriageY, p);
  drawSeaLayer(ctx, p, 1);
  drawLifeboat(ctx, k.bx, k.by, k.angle, p, k.wakeEnv);
  drawWakeAndSpray(ctx, k, p);
  drawSeaLayer(ctx, p, 2);

  // Soft edge-safe vignette keeping upper sky typography crisp
  const vig = ctx.createLinearGradient(0, 0, 0, 220);
  vig.addColorStop(0, 'rgba(6, 15, 25, 0.52)');
  vig.addColorStop(1, 'rgba(6, 15, 25, 0)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, 220);

  ctx.restore();
  drawHUD(k, p);
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.addEventListener('resize', resize);
resize();

if (reduceMotion) {
  state.p = 0.5;
  render(state.p);
} else {
  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(state.p),
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB
    }
  });
}
