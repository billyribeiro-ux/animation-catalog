import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const MAX_HEEL_DEG = 26;
const SPRAY_COUNT = 180;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const els = {
  kicker: document.getElementById('kicker'),
  headline: document.getElementById('headline'),
  subcopy: document.getElementById('subcopy'),
  heel: document.getElementById('read-heel'),
  sub: document.getElementById('read-sub'),
  fill: document.getElementById('rail-fill'),
  knob: document.getElementById('rail-knob'),
  lbl0: document.getElementById('lbl-0'),
  lbl1: document.getElementById('lbl-1'),
  lbl2: document.getElementById('lbl-2'),
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BEATS = [
  {
    kicker: 'Slipway 02 · Menominee River',
    headline: 'Held on greased ways.',
    sub: 'Fourteen thousand tons of welded steel rest upright on tallow-coated timber skids above a narrow channel.',
  },
  {
    kicker: 'Drop & Broadside Entry',
    headline: 'Mass meets water.',
    sub: 'Release triggers part at once. The hull drops off the apron, heeling hard as a towering wall of wake erupts.',
  },
  {
    kicker: 'Channel Settled · +02:14',
    headline: 'Settled under tow.',
    sub: 'Recoil dies across the basin. Twin harbor tugs nose through the fading foam to take bow and stern lines.',
  },
];

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(4182);
const droplets = Array.from({ length: SPRAY_COUNT }, () => ({
  u: rng(),
  v: rng(),
  size: 1.5 + rng() * 5.2,
  arc: 0.4 + rng() * 0.9,
  side: rng() - 0.35,
  alpha: 0.4 + rng() * 0.55,
}));

const foamPuffs = Array.from({ length: 34 }, (_, i) => ({
  t: i / 33,
  h: 0.55 + rng() * 0.85,
  w: 0.7 + rng() * 0.9,
  lean: (rng() - 0.2) * 0.65,
}));

const clouds = Array.from({ length: 6 }, (_, i) => ({
  x: 0.1 + i * 0.18 + (rng() - 0.5) * 0.08,
  y: 0.12 + rng() * 0.18,
  w: 0.16 + rng() * 0.14,
  h: 0.024 + rng() * 0.022,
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

// ---------- BACKGROUND SKY & SHIPYARD ----------
function drawBackdrop(waterY, p) {
  // Crisp Great Lakes daylight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, waterY);
  sky.addColorStop(0, '#183247');
  sky.addColorStop(0.45, '#3e6d8c');
  sky.addColorStop(0.84, '#92b4c6');
  sky.addColorStop(1, '#dce3df');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, waterY + 2);

  // Soft sunlit cirrus clouds
  ctx.fillStyle = 'rgba(244, 248, 250, 0.16)';
  for (const c of clouds) {
    const cx = c.x * W + p * 22;
    const cy = c.y * H;
    const rx = c.w * W * 0.44;
    const ry = c.h * H * 0.75;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + rx * 0.42, cy - ry * 0.35, rx * 0.56, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far opposite shore low industrial silhouette
  ctx.fillStyle = '#334d5f';
  ctx.fillRect(0, waterY - 14, W, 16);
  ctx.fillStyle = '#253948';
  ctx.fillRect(W * 0.68, waterY - 36, W * 0.08, 24);
  ctx.fillRect(W * 0.78, waterY - 28, W * 0.14, 18);

  // Towering shipyard gantry cranes on slipway bank (cleanly clear of copy block)
  drawGantryCrane(W * 0.41, waterY - 6, 0.82, '#c48528');
  drawGantryCrane(W * 0.55, waterY - 6, 0.98, '#d69731');
}

function drawGantryCrane(baseX, groundY, scale, color) {
  ctx.save();
  ctx.translate(baseX, groundY);
  ctx.scale(scale, scale);

  // Vertical lattice tower legs
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-14, -220);
  ctx.moveTo(26, 0);
  ctx.lineTo(14, -220);
  ctx.stroke();

  // X bracing
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let y = 0; y > -200; y -= 34) {
    const w0 = lerp(26, 14, -y / 220);
    const w1 = lerp(26, 14, -(y - 34) / 220);
    ctx.moveTo(-w0, y);
    ctx.lineTo(w1, y - 34);
    ctx.moveTo(w0, y);
    ctx.lineTo(-w1, y - 34);
  }
  ctx.stroke();

  // Machinery cab
  ctx.fillStyle = '#293744';
  ctx.fillRect(-18, -242, 36, 24);
  ctx.fillStyle = '#f2ede2';
  ctx.fillRect(-14, -236, 12, 9);

  // Angled jib boom reaching out over the slipway
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-10, -226);
  ctx.lineTo(118, -304);
  ctx.lineTo(114, -290);
  ctx.lineTo(-6, -214);
  ctx.stroke();

  // Counter-jib cable
  ctx.strokeStyle = 'rgba(30, 42, 54, 0.7)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-6, -242);
  ctx.lineTo(118, -304);
  ctx.moveTo(118, -304);
  ctx.lineTo(118, -218);
  ctx.stroke();

  ctx.restore();
}

// ---------- SLIPWAY CONCRETE BANK & GREASED WAYS ----------
function drawSlipway(waterY) {
  ctx.save();
  const bankTopX = W * 0.0;
  const bankTopY = waterY - H * 0.145;
  const apronX = W * 0.37;
  const apronY = waterY + 6;

  // Concrete embankment wedge sloping straight down into river
  const conc = ctx.createLinearGradient(0, bankTopY, apronX, apronY);
  conc.addColorStop(0, '#7c848a');
  conc.addColorStop(0.65, '#626b72');
  conc.addColorStop(1, '#39434b');
  ctx.fillStyle = conc;
  ctx.beginPath();
  ctx.moveTo(bankTopX, waterY + 34);
  ctx.lineTo(bankTopX, bankTopY);
  ctx.lineTo(apronX - W * 0.11, bankTopY + 12);
  ctx.lineTo(apronX, apronY);
  ctx.lineTo(apronX - 8, waterY + 42);
  ctx.closePath();
  ctx.fill();

  // Timber piling vertical faces along lower seawall apron
  ctx.fillStyle = '#262d32';
  for (let px = W * 0.02; px < apronX - 24; px += 44) {
    ctx.fillRect(px, waterY + 14, 6, 22);
  }

  // Timber launching ways skids reaching out to support the hull before drop
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x0 = lerp(W * 0.05, W * 0.24, t);
    const y0 = lerp(bankTopY + 6, bankTopY + 14, t);
    const x1 = lerp(W * 0.18, apronX - 4, t);
    const y1 = lerp(waterY + 12, apronY + 10, t);

    // Dark creosote timber sleeper
    ctx.strokeStyle = '#332418';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Gleaming yellow-ivory tallow grease top ribbon
    ctx.strokeStyle = '#ded3a8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 3);
    ctx.lineTo(x1, y1 - 3);
    ctx.stroke();
  }

  ctx.restore();
}

// Timber cribbing trestle visible beneath the hull strictly on slipway (fades on launch)
function drawSlipwayTrestle(cx, waterY, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const topY = waterY - H * 0.105;
  ctx.fillStyle = '#3d2a1b';
  ctx.fillRect(cx - 195, topY - 4, 390, 12);
  ctx.fillStyle = '#dcd1a4';
  ctx.fillRect(cx - 195, topY - 7, 390, 3);
  // Heavy vertical timber piling bents standing solidly into river bed
  ctx.fillStyle = '#2a1d13';
  for (const ox of [-160, -96, -32, 32, 96, 160]) {
    ctx.fillRect(cx + ox - 5, topY + 6, 10, waterY - topY + 14);
  }
  // Cross bracing
  ctx.strokeStyle = '#4a3423';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (const ox of [-160, -32, 96]) {
    ctx.moveTo(cx + ox, topY + 8);
    ctx.lineTo(cx + ox + 64, waterY + 8);
    ctx.moveTo(cx + ox + 64, topY + 8);
    ctx.lineTo(cx + ox, waterY + 8);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------- HERO VESSEL (BROADSIDE / END-THREE-QUARTER HULL) ----------
function drawHeroShip(cx, cy, scale, heelRad, splashAlpha) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.rotate(heelRad);

  // Wooden launch cradle visible ONLY on ways (fades as ship hits water)
  if (splashAlpha < 0.5) {
    ctx.save();
    ctx.globalAlpha = 1 - splashAlpha * 2;
    ctx.fillStyle = '#47301c';
    ctx.fillRect(-130, 12, 260, 16);
    for (const bx of [-110, -66, -22, 22, 66, 110]) {
      ctx.fillStyle = '#6d4b2b';
      ctx.fillRect(bx - 10, -4, 20, 22);
    }
    ctx.restore();
  }

  // Deep rust-oxide anti-fouling lower hull
  const redGrad = ctx.createLinearGradient(0, -14, 0, 24);
  redGrad.addColorStop(0, '#a63322');
  redGrad.addColorStop(1, '#681c14');
  ctx.fillStyle = redGrad;
  ctx.beginPath();
  ctx.moveTo(-185, -14);
  ctx.lineTo(188, -14);
  ctx.quadraticCurveTo(176, 14, 152, 20);
  ctx.lineTo(-162, 20);
  ctx.quadraticCurveTo(-178, 12, -185, -14);
  ctx.closePath();
  ctx.fill();

  // Crisp boot-top white waterline stripe
  ctx.fillStyle = '#eff2f4';
  ctx.fillRect(-186, -18, 375, 5);

  // Navy-slate welded steel upper hull / freeboard
  const hullGrad = ctx.createLinearGradient(0, -62, 0, -18);
  hullGrad.addColorStop(0, '#2c4154');
  hullGrad.addColorStop(0.5, '#1d2c3b');
  hullGrad.addColorStop(1, '#121d28');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(-194, -56);
  ctx.lineTo(-174, -56);
  ctx.lineTo(-168, -46);
  ctx.lineTo(156, -46);
  ctx.lineTo(182, -62);
  ctx.lineTo(208, -62);
  ctx.lineTo(189, -18);
  ctx.lineTo(-186, -18);
  ctx.closePath();
  ctx.fill();

  // Hull plating highlight line + draft marks + vessel name
  ctx.strokeStyle = 'rgba(220, 232, 240, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-180, -34);
  ctx.lineTo(194, -34);
  ctx.stroke();

  // Crisp hull registration marks
  ctx.fillStyle = 'rgba(243, 246, 248, 0.85)';
  ctx.font = '700 10px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ALGOMA MARINER', -144, -27);
  ctx.textAlign = 'right';
  ctx.fillText('418', 176, -44);

  // Aft white deckhouse & bridge superstructure (left-rear side)
  ctx.fillStyle = '#e7eaec';
  ctx.fillRect(-156, -98, 72, 52);
  ctx.fillStyle = '#c4cbd0';
  ctx.fillRect(-156, -98, 12, 52);
  ctx.fillRect(-146, -124, 52, 26);
  ctx.fillStyle = '#f2f4f5';
  ctx.fillRect(-136, -142, 34, 18);

  // Bridge windows
  ctx.fillStyle = '#1b2c3a';
  ctx.fillRect(-132, -136, 26, 6);
  ctx.fillRect(-142, -116, 44, 5);
  ctx.fillRect(-150, -84, 58, 4);

  // Painted steel funnel stack (ochre with black cap)
  ctx.fillStyle = '#d48d2d';
  ctx.beginPath();
  ctx.moveTo(-152, -124);
  ctx.lineTo(-146, -162);
  ctx.lineTo(-124, -162);
  ctx.lineTo(-120, -124);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c242c';
  ctx.fillRect(-146, -162, 22, 10);

  // Cargo hatches along midships deck
  ctx.fillStyle = '#53606c';
  for (let hx = -64; hx <= 112; hx += 38) {
    ctx.fillRect(hx, -56, 30, 10);
    ctx.fillStyle = '#73828f';
    ctx.fillRect(hx + 2, -56, 26, 3);
    ctx.fillStyle = '#53606c';
  }

  // Forward radar mast & bunting line
  ctx.strokeStyle = '#dde2e6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(164, -62);
  ctx.lineTo(164, -110);
  ctx.moveTo(-119, -142);
  ctx.lineTo(-119, -184);
  ctx.stroke();

  // Launch celebration pennants draped from mast to bow
  ctx.strokeStyle = 'rgba(244, 246, 248, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-119, -178);
  ctx.quadraticCurveTo(20, -120, 164, -104);
  ctx.lineTo(206, -62);
  ctx.stroke();

  // Tiny red/gold signal flags along bow line
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const fx = lerp(-105, 152, t);
    const fy = lerp(-165, -104, t) + Math.sin(t * Math.PI) * 18;
    ctx.fillStyle = i % 2 === 0 ? '#e05a36' : '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 5, fy + 8);
    ctx.lineTo(fx + 9, fy + 1);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// ---------- HARBOR TUGBOAT ----------
function drawTug(x, y, scale, dir = 1, wakeAmt = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);

  // Soft white bow wake ribbon
  if (wakeAmt > 0.05) {
    ctx.strokeStyle = `rgba(244, 250, 255, ${0.7 * wakeAmt})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(46, 4);
    ctx.quadraticCurveTo(0, 12, -88, 7);
    ctx.stroke();
    ctx.strokeStyle = `rgba(210, 234, 246, ${0.42 * wakeAmt})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(42, 7);
    ctx.quadraticCurveTo(-18, 17, -104, 14);
    ctx.stroke();
  }

  // Black rubber fender hull
  ctx.fillStyle = '#18222b';
  ctx.beginPath();
  ctx.moveTo(-42, -12);
  ctx.lineTo(38, -12);
  ctx.quadraticCurveTo(48, -10, 46, 2);
  ctx.lineTo(-38, 4);
  ctx.quadraticCurveTo(-46, -2, -42, -12);
  ctx.closePath();
  ctx.fill();

  // Tire fenders hanging off side
  ctx.fillStyle = '#0e1318';
  for (const fx of [-22, -4, 14, 30]) {
    ctx.beginPath();
    ctx.arc(fx, -3, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold ochre red waterline & bulwark stripe
  ctx.fillStyle = '#c8502c';
  ctx.fillRect(-40, -14, 80, 4);

  // Compact white wheelhouse
  ctx.fillStyle = '#eff2f4';
  ctx.fillRect(-20, -34, 34, 20);
  ctx.fillStyle = '#1f3344';
  ctx.fillRect(-14, -30, 22, 6);

  // Stout funnel
  ctx.fillStyle = '#d48d2d';
  ctx.fillRect(-22, -52, 12, 18);
  ctx.fillStyle = '#18222b';
  ctx.fillRect(-22, -52, 12, 5);

  ctx.restore();
}

// ---------- GIGANTIC SIDEWAYS WALL OF WAKE ----------
function drawSplashWall(cx, waterY, intensity) {
  if (intensity <= 0.02) return;
  ctx.save();

  const wallW = Math.min(540, W * 0.46);
  const wallH = Math.min(270, H * 0.38) * intensity;

  // Soft billowing spray plumes building a sweeping translucent curtain of white water
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const env = Math.sin(t * Math.PI);
    const px = cx - wallW * 0.45 + t * wallW * 1.0 + Math.sin(i * 3.7) * 22;
    const py = waterY - wallH * (0.08 + env * 0.62) * (0.62 + (i % 4) * 0.15);
    const r = (28 + env * 58 + (i % 3) * 12) * intensity;
    const g = ctx.createRadialGradient(px, py, r * 0.08, px, py, r);
    g.addColorStop(0, `rgba(248, 253, 255, ${(0.72 + env * 0.2) * intensity})`);
    g.addColorStop(0.45, `rgba(202, 232, 244, ${0.46 * intensity})`);
    g.addColorStop(1, 'rgba(130, 188, 212, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Higher frothy crest wisps fanned smoothly skyward & rightward
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const env = Math.sin(t * Math.PI);
    const px = cx - wallW * 0.3 + t * wallW * 0.8 + Math.cos(i * 2.5) * 18;
    const py = waterY - wallH * (0.48 + env * 0.56) * (0.78 + (i % 3) * 0.14);
    const r = (18 + env * 32) * intensity;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${0.62 * intensity})`);
    g.addColorStop(1, 'rgba(220, 240, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Foaming boiling waterline wave ridge feathered smoothly into river surface
  const foamBase = ctx.createRadialGradient(cx + 16, waterY + 14, 24, cx + 16, waterY + 14, wallW * 0.6);
  foamBase.addColorStop(0, `rgba(248, 253, 255, ${0.84 * intensity})`);
  foamBase.addColorStop(0.55, `rgba(196, 228, 242, ${0.45 * intensity})`);
  foamBase.addColorStop(1, 'rgba(32, 82, 112, 0)');
  ctx.fillStyle = foamBase;
  ctx.beginPath();
  ctx.ellipse(cx + 16, waterY + 18, wallW * 0.6, 46 * intensity, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp fine airborne water droplets arcing naturally outward
  for (let i = 0; i < droplets.length; i++) {
    const d = droplets[i];
    const px = cx - wallW * 0.42 + d.u * wallW * 1.06 + d.side * 125 * intensity;
    const arcLift = Math.sin(d.u * Math.PI);
    const py = waterY - (d.v * wallH * 1.24 * d.arc * (0.45 + arcLift * 0.72));
    ctx.fillStyle = `rgba(248, 253, 255, ${d.alpha * 0.85 * intensity})`;
    ctx.beginPath();
    ctx.arc(px, py, d.size * (0.38 + intensity * 0.36), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ---------- RIVER SURFACE ----------
function drawWater(waterY, p, splashIntensity, rippleAmt) {
  const water = ctx.createLinearGradient(0, waterY, 0, H);
  water.addColorStop(0, '#3a6e8c');
  water.addColorStop(0.28, '#234c67');
  water.addColorStop(0.7, '#122c3f');
  water.addColorStop(1, '#0a1824');
  ctx.fillStyle = water;
  ctx.fillRect(0, waterY, W, H - waterY);

  // Subtle horizontal river glint streaks
  ctx.strokeStyle = 'rgba(218, 236, 246, 0.14)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 18; i++) {
    const ry = waterY + 10 + Math.pow(i / 17, 1.5) * (H - waterY - 18);
    const rx = ((i * 197 + p * 85) % (W + 180)) - 90;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 60 + i * 8, ry);
    ctx.stroke();
  }

  // Concentric settling wake rings across basin in end beat
  if (rippleAmt > 0.02) {
    ctx.save();
    for (let r = 0; r < 5; r++) {
      const rx = 180 + r * 72 + rippleAmt * 90;
      const ry = 10 + r * 7.5;
      ctx.strokeStyle = `rgba(224, 242, 250, ${(0.34 - r * 0.05) * rippleAmt})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(W * 0.62, waterY + 26 + r * 6, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dark foreground turbulence shadow when splash hits
  if (splashIntensity > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.14 * splashIntensity})`;
    ctx.fillRect(0, waterY, W, 6);
  }
}

const proxy = { p: 0 };
let lastBeat = -1;

function updateHUD(p) {
  const beat = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
  if (beat !== lastBeat) {
    lastBeat = beat;
    const b = BEATS[beat];
    els.kicker.textContent = b.kicker;
    els.headline.textContent = b.headline;
    els.subcopy.textContent = b.sub;
    els.lbl0.classList.toggle('active', beat === 0);
    els.lbl1.classList.toggle('active', beat === 1);
    els.lbl2.classList.toggle('active', beat === 2);
  }

  // Heel curve spikes to 26 deg around p=0.5 then damps to 0
  const splashT = smooth(0.18, 0.5, p) * (1 - smooth(0.56, 0.88, p));
  const recoil = Math.sin(clamp((p - 0.62) / 0.25) * Math.PI) * -4.2 * (1 - smooth(0.82, 0.96, p));
  const heelDeg = splashT * MAX_HEEL_DEG + recoil;
  els.heel.textContent = `${Math.abs(heelDeg).toFixed(1)}°`;

  const speedKn = (splashT * 14.2 + smooth(0.65, 1, p) * 0.6).toFixed(1);
  const status = p < 0.2 ? 'Triggers locked' : p < 0.68 ? 'Broadside entry' : 'Lines standby';
  els.sub.textContent = `${status} · ${speedKn} kn`;

  els.fill.style.transform = `scaleX(${p.toFixed(4)})`;
  els.knob.style.left = `${(p * 100).toFixed(2)}%`;
}

function render(p) {
  const pp = clamp(p, 0, 1);
  const waterY = H * 0.67;

  // Ship trajectory across the 3 beats:
  // 0.0 -> resting high on left-center greased ways
  // 0.5 -> slamming down & rightward into water at dramatic 26° heel
  // 1.0 -> upright floating serenely right-center in wide channel
  const slideT = smooth(0.08, 0.55, pp);
  const driftT = smooth(0.52, 1.0, pp);
  const shipX = lerp(W * 0.45, W * 0.58, slideT) + driftT * W * 0.08;
  const shipY = lerp(waterY - H * 0.13, waterY + 10, slideT) - driftT * 12;
  const shipScale = Math.min(W / 1220, H / 660) * lerp(1.06, 0.94, smooth(0.2, 0.95, pp));

  const splashIntensity = smooth(0.26, 0.48, pp) * (1 - smooth(0.58, 0.84, pp));
  const recoil = Math.sin(clamp((pp - 0.62) / 0.25) * Math.PI) * -4.2 * (1 - smooth(0.82, 0.96, pp));
  const heelRad = ((splashIntensity * MAX_HEEL_DEG + recoil) * Math.PI) / 180;
  const rippleAmt = smooth(0.62, 0.95, pp);

  drawBackdrop(waterY, pp);
  drawWater(waterY, pp, splashIntensity, rippleAmt);
  drawSlipway(waterY);
  drawSlipwayTrestle(W * 0.45, waterY, 1 - smooth(0.18, 0.45, pp));

  // Subtle soft reflection beneath floating hull once settled
  if (pp > 0.62) {
    ctx.save();
    ctx.globalAlpha = smooth(0.62, 0.9, pp) * 0.24;
    ctx.fillStyle = '#0e1e2b';
    ctx.beginPath();
    ctx.ellipse(shipX, waterY + 24, 175 * shipScale, 16 * shipScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hero vessel (behind foreground splash wall!)
  drawHeroShip(shipX, shipY, shipScale, heelRad, smooth(0.22, 0.55, pp));

  // Gigantic towering broadside wake wall erupting in front of lower hull
  drawSplashWall(shipX + 18, waterY, splashIntensity);

  // Twin harbor tugboats steaming in smoothly over open river water during final beat
  const tugT = smooth(0.68, 1.0, pp);
  if (tugT > 0.01) {
    const tScale = Math.min(W / 1280, H / 720) * 1.0;
    drawTug(lerp(W * 0.42, W * 0.45, tugT), waterY + 52, tScale, 1, tugT);
    drawTug(lerp(W * 0.98, W * 0.87, tugT), waterY + 34, tScale * 0.92, -1, tugT);
  }

  // Soft foreground low mist line across bottom bank
  const bankShadow = ctx.createLinearGradient(0, H - 70, 0, H);
  bankShadow.addColorStop(0, 'rgba(10, 22, 32, 0)');
  bankShadow.addColorStop(1, 'rgba(10, 22, 32, 0.52)');
  ctx.fillStyle = bankShadow;
  ctx.fillRect(0, H - 70, W, 70);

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
