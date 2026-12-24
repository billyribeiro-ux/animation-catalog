import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable knobs matching pattern.json
const SCRUB = 0.55;
const BLAST_PEAK = 0.46;
const DEBRIS_COUNT = 78;
const DUST_PUFFS = 46;

const STAGE_TEXT = [
  {
    at: 0,
    eyebrow: 'Civil Section · Pass 01 / 03',
    badge: 'CH. I',
    name: 'Drilled & Charged',
    lead: 'Six rotary boreholes slice into tilted sandstone and shale; delay charges wire back to the firing box.',
    badgeColor: '#d94a26',
  },
  {
    at: 0.28,
    eyebrow: 'Civil Section · Pass 02 / 03',
    badge: 'CH. II',
    name: 'Detonation & Lift',
    lead: 'Millisecond delays heave the face outward along bedding planes while pressure rings race through the cut.',
    badgeColor: '#e57c23',
  },
  {
    at: 0.72,
    eyebrow: 'Civil Section · Pass 03 / 03',
    badge: 'CH. III',
    name: 'Deepened Cut & Haulage',
    lead: 'Spoil wagons draw blasted limestone west along the new bench grade as the hillside steps further back.',
    badgeColor: '#2d7a72',
  },
];

// Deterministic PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(847291);

// Virtual drafting space 1280 x 720 (scaled cleanly to any viewport)
const VW = 1280;
const VH = 720;

// Strata palette from upper crust down to bedrock
const STRATA = [
  { color: '#6b7550', edge: '#4d5739', dy: 0 },    // thin highland turf
  { color: '#c49d70', edge: '#9c7850', dy: 24 },   // buff weathered sandstone
  { color: '#9c5a40', edge: '#75402b', dy: 96 },   // terracotta siltstone
  { color: '#d1c8b4', edge: '#aba18c', dy: 162 },  // pale limestone seam
  { color: '#68737d', edge: '#48525b', dy: 204 },  // blue-grey shale
  { color: '#454a52', edge: '#2f343b', dy: 288 },  // fractured basalt
  { color: '#2b2f36', edge: '#1d2025', dy: 382 },  // deep granite base
];

// Precompute flying blast rock chunks (normalized blast time tb in 0..1)
const debris = [];
for (let i = 0; i < DEBRIS_COUNT; i++) {
  const ox = 590 + rng() * 235;
  const oy = 250 + rng() * 255;
  const angle = -Math.PI * (0.58 + rng() * 0.36); // biased upward-left & upward
  const speed = 260 + rng() * 440;
  const size = 9 + rng() * 24;
  const sides = 4 + Math.floor(rng() * 3);
  const poly = [];
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const rr = size * (0.62 + rng() * 0.55);
    poly.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const stColors = ['#c49d70', '#9c5a40', '#d1c8b4', '#68737d', '#454a52'];
  debris.push({
    ox,
    oy,
    vx: Math.cos(angle) * speed * (rng() > 0.3 ? 0.95 : -0.45),
    vy: Math.sin(angle) * speed * 1.15 - 120,
    rot0: rng() * Math.PI * 2,
    vrot: (rng() - 0.5) * 9,
    color: stColors[Math.floor(rng() * stColors.length)],
    poly,
    delay: rng() * 0.14,
  });
}

// Precompute layered dust cloud puffs
const dustPuffs = [];
for (let i = 0; i < DUST_PUFFS; i++) {
  const isDark = rng() > 0.58;
  dustPuffs.push({
    ox: 575 + rng() * 280,
    oy: 255 + rng() * 230,
    vx: -40 - rng() * 145 + (rng() > 0.65 ? 160 : 0),
    vy: -60 - rng() * 175,
    r0: 28 + rng() * 52,
    rGrow: 90 + rng() * 135,
    alpha: 0.25 + rng() * 0.28,
    delay: rng() * 0.12,
    kind: isDark ? 1 : 0, // 0 warm sandstone, 1 slate smoke
  });
}

// Pre-render soft dust sprites ONCE (never call createRadialGradient per particle!)
function makeDustSprite(r, g, b) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const gctx = c.getContext('2d');
  const grad = gctx.createRadialGradient(80, 80, 12, 80, 80, 78);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.88)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.42)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 160, 160);
  return c;
}
const dustWarmSprite = makeDustSprite(208, 184, 152);
const dustCoolSprite = makeDustSprite(126, 122, 118);
const flashSprite = makeDustSprite(255, 224, 148);

// Pre-render distant sky & mountain backdrop ONCE
const bgCanvas = document.createElement('canvas');
bgCanvas.width = VW;
bgCanvas.height = VH;
const bgCtx = bgCanvas.getContext('2d');
(function buildStaticBackdrop() {
  const sky = bgCtx.createLinearGradient(0, 0, 0, VH * 0.85);
  sky.addColorStop(0, '#aec0cd');
  sky.addColorStop(0.46, '#d3d9db');
  sky.addColorStop(0.82, '#e6ded0');
  sky.addColorStop(1, '#ddd1bc');
  bgCtx.fillStyle = sky;
  bgCtx.fillRect(0, 0, VW, VH);

  // Subtle architectural engineering drafting grid in sky
  bgCtx.strokeStyle = 'rgba(28, 38, 48, 0.045)';
  bgCtx.lineWidth = 1;
  for (let x = 80; x < VW; x += 80) {
    bgCtx.beginPath();
    bgCtx.moveTo(x, 0);
    bgCtx.lineTo(x, VH);
    bgCtx.stroke();
  }
  for (let y = 80; y < VH; y += 80) {
    bgCtx.beginPath();
    bgCtx.moveTo(0, y);
    bgCtx.lineTo(VW, y);
    bgCtx.stroke();
  }

  // Distant atmospheric ridge layers
  bgCtx.fillStyle = '#c4ccd1';
  bgCtx.beginPath();
  bgCtx.moveTo(0, 440);
  bgCtx.lineTo(140, 392);
  bgCtx.lineTo(310, 412);
  bgCtx.lineTo(480, 344);
  bgCtx.lineTo(660, 360);
  bgCtx.lineTo(860, 290);
  bgCtx.lineTo(1080, 315);
  bgCtx.lineTo(1280, 250);
  bgCtx.lineTo(1280, VH);
  bgCtx.lineTo(0, VH);
  bgCtx.closePath();
  bgCtx.fill();

  bgCtx.fillStyle = '#b4bcc2';
  bgCtx.beginPath();
  bgCtx.moveTo(0, 480);
  bgCtx.lineTo(190, 445);
  bgCtx.lineTo(370, 460);
  bgCtx.lineTo(540, 405);
  bgCtx.lineTo(740, 422);
  bgCtx.lineTo(950, 370);
  bgCtx.lineTo(1280, 345);
  bgCtx.lineTo(1280, VH);
  bgCtx.lineTo(0, VH);
  bgCtx.closePath();
  bgCtx.fill();

  // Horizontal elevation datum ticks on right margin
  bgCtx.strokeStyle = 'rgba(22, 25, 30, 0.16)';
  bgCtx.lineWidth = 1;
  bgCtx.fillStyle = 'rgba(22, 25, 30, 0.48)';
  bgCtx.font = '500 10px "Inter Var", system-ui, sans-serif';
  const marks = [
    { y: 210, label: '+162m' },
    { y: 310, label: '+150m' },
    { y: 410, label: '+138m' },
    { y: 492, label: '+126m' },
    { y: 554, label: '+114m' },
  ];
  for (const m of marks) {
    bgCtx.setLineDash([4, 6]);
    bgCtx.beginPath();
    bgCtx.moveTo(40, m.y);
    bgCtx.lineTo(VW - 68, m.y);
    bgCtx.stroke();
    bgCtx.setLineDash([]);
    bgCtx.textAlign = 'left';
    bgCtx.fillText(m.label, VW - 62, m.y + 3);
  }
})();

// Original hill profile height y(x)
function hillTopY(x) {
  if (x <= 540) return 492;
  if (x < 600) return 492 - ((x - 540) / 60) * 238; // steep pre-cut bench face
  if (x < 940) return 254 - Math.sin(((x - 600) / 340) * Math.PI * 0.52) * 90;
  return 164 + ((x - 940) / 340) * -28;
}

// Interpolate excavated profile cleanly across progress
function buildHillPath(ctx, cutMix) {
  // cutMix = 0 (initial drilled face at x=580, bench y=492)
  // cutMix = 1 (deepened stepped cutting back to x=910, lower bench y=554)
  const toeX = 560 + cutMix * 315;
  const benchY = 492 + cutMix * 62;
  const crestX = 602 + cutMix * 348;

  ctx.beginPath();
  ctx.moveTo(0, VH);
  ctx.lineTo(0, benchY);
  ctx.lineTo(toeX, benchY);

  if (cutMix < 0.08) {
    ctx.lineTo(600, 254);
  } else {
    // Stepped double engineering rock bench profile
    const midBenchX = toeX + 26;
    const midBenchY = benchY - 122;
    const stepRightX = midBenchX + 42;
    ctx.lineTo(midBenchX, midBenchY);
    ctx.lineTo(stepRightX, midBenchY);
    ctx.lineTo(crestX, hillTopY(crestX));
  }

  for (let x = Math.ceil(crestX) + 12; x <= VW; x += 24) {
    ctx.lineTo(x, hillTopY(x));
  }
  ctx.lineTo(VW, hillTopY(VW));
  ctx.lineTo(VW, VH);
  ctx.closePath();
}

function drawStrataGeology(ctx, cutMix) {
  ctx.save();
  buildHillPath(ctx, cutMix);
  ctx.clip();

  // Base fill
  ctx.fillStyle = '#2b2f36';
  ctx.fillRect(0, 0, VW, VH);

  // Tilted geological bedding bands dipping left-to-right (start high so crest never exposes dark base)
  for (let i = 0; i < STRATA.length; i++) {
    const s = STRATA[i];
    const topDy = i === 0 ? -120 : s.dy;
    const nextDy = i < STRATA.length - 1 ? STRATA[i + 1].dy : 600;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    for (let x = 0; x <= VW + 20; x += 32) {
      const dip = (x - 560) * 0.11 + Math.sin(x * 0.011 + i) * 7;
      const y = 188 + topDy + dip;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = VW + 20; x >= 0; x -= 32) {
      const dip = (x - 560) * 0.11 + Math.sin(x * 0.011 + i) * 7;
      const y = 188 + nextDy + dip;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // Crisp geological ink bedding line
    if (i > 0) {
      ctx.strokeStyle = s.edge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= VW + 20; x += 32) {
        const dip = (x - 560) * 0.11 + Math.sin(x * 0.011 + i) * 7;
        const y = 188 + s.dy + dip;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // Diagonal rock fracture hatching across the limestone/shale seam
  ctx.strokeStyle = 'rgba(20, 22, 26, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 320; x < VW; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 300);
    ctx.lineTo(x - 18, 660);
    ctx.stroke();
  }

  // Highland topsoil turf ribbon following natural crest
  ctx.strokeStyle = '#4e5d38';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const turfStartX = 600 + cutMix * 348;
  for (let x = turfStartX; x <= VW; x += 18) {
    if (x === turfStartX) ctx.moveTo(x, hillTopY(x) + 4);
    else ctx.lineTo(x, hillTopY(x) + 4);
  }
  ctx.stroke();

  // Horizontal cut roadbed base layer & crushed gravel ballast
  const benchY = 492 + cutMix * 62;
  const toeX = 560 + cutMix * 315;
  ctx.fillStyle = '#3b3c3f';
  ctx.fillRect(0, benchY, toeX + 14, 16);
  ctx.fillStyle = '#6f695e';
  ctx.fillRect(0, benchY + 16, toeX + 14, 10);

  // Subtle dark rock face shading right on newly exposed vertical cut
  const faceGrad = ctx.createLinearGradient(toeX - 8, 220, toeX + 42, benchY);
  faceGrad.addColorStop(0, 'rgba(0,0,0,0.34)');
  faceGrad.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = faceGrad;
  ctx.fillRect(toeX - 4, 220, 52, benchY - 220);

  ctx.restore();

  // Crisp architectural outer silhouette stroke
  ctx.save();
  buildHillPath(ctx, cutMix);
  ctx.strokeStyle = '#1b1e23';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawDrillSetup(ctx, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Planned future cut outline dashed in safety vermilion
  ctx.strokeStyle = '#d94a26';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(560, 492);
  ctx.lineTo(560, 554);
  ctx.lineTo(875, 554);
  ctx.lineTo(901, 432);
  ctx.lineTo(943, 432);
  ctx.lineTo(950, hillTopY(950));
  ctx.stroke();
  ctx.setLineDash([]);

  // 6 Vertical boreholes with orange explosive primers & top flags
  const holes = [636, 686, 736, 786, 836, 886];
  ctx.strokeStyle = '#16191e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Wire line connecting firing box on safe bench -> up face -> across holes
  ctx.moveTo(312, 480);
  ctx.lineTo(552, 486);
  ctx.lineTo(598, 250);
  ctx.lineTo(886, 174);
  ctx.stroke();

  for (let i = 0; i < holes.length; i++) {
    const hx = holes[i];
    const hyTop = hillTopY(hx);
    const hyBot = 486 + i * 7;

    // Borehole shaft
    ctx.strokeStyle = 'rgba(20, 22, 26, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hx, hyTop);
    ctx.lineTo(hx, hyBot);
    ctx.stroke();

    // Primer explosive sticks near bottom
    ctx.fillStyle = '#e65028';
    for (let k = 0; k < 3; k++) {
      ctx.fillRect(hx - 2.5, hyBot - 22 - k * 28, 5, 16);
    }

    // Yellow stem cap & hole flag
    ctx.fillStyle = '#f2b82e';
    ctx.beginPath();
    ctx.arc(hx, hyTop, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#16191e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hx, hyTop);
    ctx.lineTo(hx, hyTop - 24);
    ctx.stroke();
    ctx.fillStyle = '#d94a26';
    ctx.beginPath();
    ctx.moveTo(hx, hyTop - 24);
    ctx.lineTo(hx + 16, hyTop - 19);
    ctx.lineTo(hx, hyTop - 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#16191e';
    ctx.font = '700 9px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`H${i + 1}`, hx, hyTop - 30);
  }

  // Firing plunger box on safe left bench
  ctx.fillStyle = '#b93622';
  ctx.fillRect(284, 466, 30, 26);
  ctx.strokeStyle = '#16191e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(284, 466, 30, 26);
  // T-handle plunger
  ctx.beginPath();
  ctx.moveTo(299, 466);
  ctx.lineTo(299, 446);
  ctx.moveTo(289, 446);
  ctx.lineTo(309, 446);
  ctx.stroke();

  // Rotary surface drill rig perched on upper right bench
  const rx = 955;
  const ry = hillTopY(rx + 20);
  ctx.save();
  ctx.translate(rx, ry);
  // Crawler tracks
  ctx.fillStyle = '#26292e';
  ctx.beginPath();
  ctx.roundRect(-24, -12, 52, 13, 6);
  ctx.fill();
  // Yellow cab body
  ctx.fillStyle = '#e5a928';
  ctx.fillRect(-16, -34, 38, 22);
  ctx.fillStyle = '#2c3d4b';
  ctx.fillRect(2, -30, 14, 12);
  // Tall vertical mast
  ctx.fillStyle = '#33373d';
  ctx.fillRect(-26, -98, 7, 86);
  ctx.fillStyle = '#d94a26';
  ctx.fillRect(-28, -98, 11, 8);
  // Drill steel pipe down into rock
  ctx.strokeStyle = '#c9ccd1';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-22.5, -14);
  ctx.lineTo(-22.5, 42);
  ctx.stroke();
  ctx.restore();

  // Crisp high-contrast architectural callout inside bedrock cutaway
  ctx.fillStyle = '#f4ede1';
  ctx.font = '700 10.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PLANNED CUT LINE  −12.0 m', 580, 576);

  ctx.restore();
}

function drawBlastEffects(ctx, p) {
  // Blast active roughly between p = 0.18 and p = 0.78, peaking at 0.46
  if (p < 0.16 || p > 0.84) return;
  const tb = Math.max(0, Math.min(1, (p - 0.16) / 0.64)); // 0..1 across blast arc

  // 1. Incandescent fracture flash right at the face (strongest around tb = 0.15..0.55)
  const flashLife = Math.max(0, 1 - Math.abs(tb - 0.32) / 0.35);
  if (flashLife > 0.02) {
    ctx.save();
    ctx.globalAlpha = flashLife * 0.92;
    ctx.drawImage(flashSprite, 490, 210, 340, 340);
    ctx.globalAlpha = flashLife * 0.72;
    ctx.drawImage(flashSprite, 640, 270, 260, 260);
    ctx.restore();
  }

  // 2. Expanding concentric shockwave pressure arcs
  ctx.save();
  for (let k = 0; k < 3; k++) {
    const wt = (tb - k * 0.14) / 0.72;
    if (wt <= 0 || wt >= 1) continue;
    const rad = 60 + wt * 460;
    const alpha = (1 - wt) * 0.56;
    ctx.strokeStyle = k === 0 ? `rgba(255, 246, 224, ${alpha})` : `rgba(22, 25, 30, ${alpha * 0.42})`;
    ctx.lineWidth = (1 - wt) * (k === 0 ? 5.5 : 2.5);
    ctx.beginPath();
    ctx.arc(680, 360, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Layered billowing dust & smoke plumes (soft cached sprites)
  ctx.save();
  for (let i = 0; i < dustPuffs.length; i++) {
    const d = dustPuffs[i];
    const dt = (tb - d.delay) / 0.88;
    if (dt <= 0 || dt >= 1.15) continue;
    const env = Math.min(1, dt * 3.2) * Math.max(0, 1 - Math.pow(dt / 1.15, 1.55));
    if (env <= 0.02) continue;

    // Keep upper-left headline zone legible
    const px = d.ox + d.vx * dt;
    const py = d.oy + d.vy * dt + dt * dt * 42;
    const r = d.r0 + d.rGrow * Math.pow(dt, 0.72);
    ctx.globalAlpha = d.alpha * env;
    const sprite = d.kind === 1 ? dustCoolSprite : dustWarmSprite;
    ctx.drawImage(sprite, px - r, py - r, r * 2, r * 2);
  }
  ctx.restore();

  // 4. Angular stratified flying rock chunks on ballistic arcs
  ctx.save();
  const gravity = 860;
  for (let i = 0; i < debris.length; i++) {
    const ch = debris[i];
    const dt = (tb - ch.delay) * 1.18;
    if (dt <= 0) continue;
    const x = ch.ox + ch.vx * dt;
    const y = ch.oy + ch.vy * dt + 0.5 * gravity * dt * dt;
    if (y > 600 || x < -40 || x > VW + 40) continue;

    // Fade gently as blast ends
    const alpha = tb > 0.72 ? Math.max(0, 1 - (tb - 0.72) / 0.28) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(ch.rot0 + ch.vrot * dt);
    ctx.fillStyle = ch.color;
    ctx.strokeStyle = '#1b1d21';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let s = 0; s < ch.poly.length; s++) {
      const [vx, vy] = ch.poly[s];
      if (s === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawHaulageStage(ctx, cutMix, p) {
  if (p < 0.52) return;
  const ha = Math.min(1, (p - 0.52) / 0.28);
  const benchY = 492 + cutMix * 62;
  const toeX = 560 + cutMix * 315;

  ctx.save();
  ctx.globalAlpha = ha;

  // Rubble / talus heap piled against right toe of deepened cut
  ctx.fillStyle = '#8b7a67';
  ctx.strokeStyle = '#202328';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(toeX - 185, benchY);
  ctx.lineTo(toeX - 115, benchY - 46);
  ctx.lineTo(toeX - 52, benchY - 82);
  ctx.lineTo(toeX + 12, benchY - 108);
  ctx.lineTo(toeX + 26, benchY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Angular boulders dotting the spoil heap
  const rockPts = [
    [-125, -18, 16], [-86, -42, 18], [-44, -64, 15],
    [-98, -14, 22], [-56, -24, 19], [-18, -56, 20],
    [-20, -22, 17], [-145, -8, 12],
  ];
  const rCols = ['#c49d70', '#d1c8b4', '#68737d', '#9c5a40'];
  for (let i = 0; i < rockPts.length; i++) {
    const [ox, oy, sz] = rockPts[i];
    ctx.fillStyle = rCols[i % rCols.length];
    ctx.beginPath();
    ctx.moveTo(toeX + ox - sz, benchY + oy + sz * 0.4);
    ctx.lineTo(toeX + ox - sz * 0.3, benchY + oy - sz * 0.6);
    ctx.lineTo(toeX + ox + sz * 0.8, benchY + oy - sz * 0.25);
    ctx.lineTo(toeX + ox + sz * 0.65, benchY + oy + sz * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Narrow-gauge steel rail track along the new roadbed
  ctx.fillStyle = '#4c463d';
  for (let x = 20; x < toeX - 110; x += 22) {
    ctx.fillRect(x, benchY - 2, 12, 4);
  }
  ctx.fillStyle = '#adb4bc';
  ctx.fillRect(0, benchY - 4, toeX - 104, 3);

  // Hydraulic excavator loading from the spoil pile
  const ex = toeX - 170;
  const ey = benchY;
  ctx.save();
  ctx.translate(ex, ey);
  // Tracks
  ctx.fillStyle = '#22262b';
  ctx.beginPath();
  ctx.roundRect(-28, -13, 56, 13, 6);
  ctx.fill();
  // Cab
  ctx.fillStyle = '#e5a424';
  ctx.fillRect(-20, -39, 40, 26);
  ctx.fillStyle = '#1f2d38';
  ctx.fillRect(0, -35, 16, 14);
  // Boom arm extending right toward heap
  ctx.strokeStyle = '#e5a424';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(12, -32);
  ctx.lineTo(54, -84);
  ctx.lineTo(96, -42);
  ctx.stroke();
  ctx.strokeStyle = '#1c1f24';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Bucket gripping rubble
  ctx.fillStyle = '#333840';
  ctx.beginPath();
  ctx.moveTo(96, -42);
  ctx.lineTo(116, -34);
  ctx.lineTo(108, -18);
  ctx.lineTo(90, -24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Haulage train moving left along the deepened bench
  const travel = Math.min(1, Math.max(0, (p - 0.56) / 0.44));
  const locoX = 390 - travel * 205; // finishes clearly visible at x ~185 with 3 wagons trailing to ~575
  const railY = benchY - 4;

  // Compact rail locomotive (teal & safety orange)
  ctx.save();
  ctx.translate(locoX, railY);
  // Wheels
  ctx.fillStyle = '#1c1f24';
  for (const wx of [18, 48, 76]) {
    ctx.beginPath();
    ctx.arc(wx, -6, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chassis
  ctx.fillStyle = '#252b31';
  ctx.fillRect(4, -15, 88, 9);
  // Hood & cab
  ctx.fillStyle = '#246664';
  ctx.fillRect(8, -42, 46, 27);
  ctx.fillRect(54, -56, 36, 41);
  // Cab window
  ctx.fillStyle = '#d8e3e8';
  ctx.fillRect(62, -49, 20, 16);
  // Safety stripe & lamp
  ctx.fillStyle = '#e5682a';
  ctx.fillRect(8, -22, 82, 5);
  ctx.fillStyle = '#ffe18a';
  ctx.fillRect(2, -34, 6, 8);
  // Exhaust stack
  ctx.fillStyle = '#1b1f24';
  ctx.fillRect(22, -52, 7, 10);
  ctx.restore();

  // 3 Spoil dump wagons heaped with angular limestone & siltstone
  for (let w = 0; w < 3; w++) {
    const wx = locoX + 104 + w * 108;
    ctx.save();
    ctx.translate(wx, railY);

    // Coupling bar
    ctx.fillStyle = '#22262b';
    ctx.fillRect(-12, -13, 12, 4);

    // Wheels
    for (const ax of [18, 74]) {
      ctx.beginPath();
      ctx.arc(ax, -6, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#252b31';
    ctx.fillRect(4, -14, 86, 7);

    // Heaped blasted rock load protruding above rim
    const loadColors = ['#c49d70', '#d1c8b4', '#68737d', '#9c5a40'];
    ctx.fillStyle = loadColors[w % loadColors.length];
    ctx.strokeStyle = '#1e2126';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, -38);
    ctx.lineTo(24, -56);
    ctx.lineTo(48, -62 - (w % 2) * 5);
    ctx.lineTo(74, -52);
    ctx.lineTo(86, -38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ribbed steel dump tub
    ctx.fillStyle = '#474f57';
    ctx.beginPath();
    ctx.moveTo(2, -40);
    ctx.lineTo(92, -40);
    ctx.lineTo(84, -14);
    ctx.lineTo(10, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vertical stiffener ribs
    ctx.strokeStyle = '#2d3338';
    ctx.lineWidth = 2;
    for (const rx of [26, 47, 68]) {
      ctx.beginPath();
      ctx.moveTo(rx, -40);
      ctx.lineTo(rx - 2, -14);
      ctx.stroke();
    }
    // Warning stripe
    ctx.fillStyle = '#e5a424';
    ctx.fillRect(8, -22, 78, 3);
    ctx.restore();
  }

  // Crisp high-contrast survey callout inside bedrock cutaway
  ctx.fillStyle = '#f4ede1';
  ctx.font = '700 10.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CUT −12.0 m  ·  FINAL GRADE +114.0 m', 34, benchY + 42);

  ctx.restore();
}

function drawGroundDatumStrip(ctx) {
  ctx.fillStyle = 'rgba(18, 21, 26, 0.95)';
  ctx.fillRect(0, VH - 66, VW, 66);
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, VH - 66);
  ctx.lineTo(VW, VH - 66);
  ctx.stroke();

  // Engineering chainage ticks tucked cleanly inside the open center space between HUD chips
  ctx.fillStyle = 'rgba(244, 241, 234, 0.52)';
  ctx.font = '500 9.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
    const x = 355 + i * 106;
    ctx.beginPath();
    ctx.moveTo(x, VH - 66);
    ctx.lineTo(x, VH - 57);
    ctx.stroke();
    ctx.fillText(`STA ${i}+00`, x, VH - 28);
  }
}

// DOM refs
const canvas = document.getElementById('blast-canvas');
const ctx = canvas.getContext('2d');
const eyebrowText = document.getElementById('eyebrow-text');
const chapterLead = document.getElementById('chapter-lead');
const stageBadge = document.getElementById('stage-badge');
const stageName = document.getElementById('stage-name');
const cutDepthEl = document.getElementById('cut-depth');
const spoilMetricEl = document.getElementById('spoil-metric');
const progressFill = document.getElementById('progress-fill');

let lastIdx = -1;
let dpr = 1;
let cw = 1280;
let ch = 720;

function resize() {
  cw = window.innerWidth;
  ch = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
}

function updateUI(p, cutMix) {
  let idx = 0;
  for (let i = STAGE_TEXT.length - 1; i >= 0; i--) {
    if (p >= STAGE_TEXT[i].at) {
      idx = i;
      break;
    }
  }
  if (idx !== lastIdx) {
    lastIdx = idx;
    const t = STAGE_TEXT[idx];
    eyebrowText.textContent = t.eyebrow;
    stageBadge.textContent = t.badge;
    stageBadge.style.background = t.badgeColor;
    stageName.textContent = t.name;
    chapterLead.textContent = t.lead;
  }
  const el = (126 - cutMix * 12).toFixed(1);
  const spoil = Math.round(cutMix * 2400);
  cutDepthEl.textContent = `Bench EL. +${el} m`;
  spoilMetricEl.textContent = `${spoil.toLocaleString('en-US')} m³ spoil`;
  progressFill.style.width = `${Math.round(p * 100)}%`;
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));

  // Cut deepens rapidly across blast -> haulage
  const rawCut = Math.max(0, Math.min(1, (p - 0.34) / 0.36));
  const cutMix = rawCut * rawCut * (3 - 2 * rawCut);

  // Subtle camera micro-jolt right around blast peak
  let shakeX = 0;
  let shakeY = 0;
  const distPeak = Math.abs(p - BLAST_PEAK);
  if (distPeak < 0.08) {
    const mag = (1 - distPeak / 0.08) * 5.5;
    shakeX = Math.sin(p * 260) * mag;
    shakeY = Math.cos(p * 340) * mag;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Cover-fit virtual 1280x720 drafting space to viewport
  const scale = Math.max(cw / VW, ch / VH);
  const ox = (cw - VW * scale) * 0.5 + shakeX;
  const oy = (ch - VH * scale) * 0.5 + shakeY;

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // 1. Sky & distant ridges
  ctx.drawImage(bgCanvas, 0, 0);

  // 2. Stratified rock cutting hillside
  drawStrataGeology(ctx, cutMix);

  // 3. Drill holes, charges, rig & firing wire (fades out once blast fires)
  const drillAlpha = p < 0.24 ? 1 : Math.max(0, 1 - (p - 0.24) / 0.14);
  drawDrillSetup(ctx, drillAlpha);

  // 4. Haulage excavator, spoil heap & loaded wagons on deepened cutting
  drawHaulageStage(ctx, cutMix, p);

  // 5. Blast flashes, shockwaves, flying strata chunks & soft dust plumes
  drawBlastEffects(ctx, p);

  // 6. Clean engineering bottom datum strip
  drawGroundDatumStrip(ctx);

  ctx.restore();

  updateUI(p, cutMix);
}

resize();
render(0);

const proxy = { p: 0 };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduceMotion ? true : SCRUB,
    invalidateOnRefresh: true,
  },
  onUpdate: () => render(proxy.p),
});

window.addEventListener('resize', () => {
  resize();
  ScrollTrigger.refresh();
  render(proxy.p);
});

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => render(proxy.p));
}
