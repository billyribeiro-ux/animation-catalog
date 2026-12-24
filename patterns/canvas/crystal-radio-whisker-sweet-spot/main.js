import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const VW = 1280;
const VH = 720;
const MAX_DPR = 1.5;

const CONFIG = {
  scrub: 0.6,
  crackleCount: 16,
  rippleRings: 8,
  carrierFreq: 18,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const phaseLabel = document.getElementById('phaseLabel');
const freqVal = document.getElementById('freqVal');
const snrVal = document.getElementById('snrVal');
const stateVal = document.getElementById('stateVal');
const railFill = document.getElementById('railFill');
const stateCaption = document.getElementById('stateCaption');

let dpr = 1;
let viewW = VW;
let viewH = VH;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function makeGlowSprite(size, inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeBenchTex(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#0c0f11';
  g.fillRect(0, 0, w, h);
  const rand = mulberry32(5091);
  for (let y = 0; y < h; y += 3) {
    g.strokeStyle = rand() > 0.5 ? 'rgba(66, 62, 54, 0.24)' : 'rgba(0, 0, 0, 0.5)';
    g.lineWidth = 1 + rand() * 1.4;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.35, y + (rand() - 0.5) * 4, w * 0.7, y - (rand() - 0.5) * 4, w, y);
    g.stroke();
  }
  return c;
}

const benchTex = makeBenchTex(1280, 720);
const glowAmber = makeGlowSprite(
  256,
  'rgba(255, 240, 198, 0.96)',
  'rgba(255, 138, 42, 0.48)',
  'rgba(255, 92, 20, 0)'
);
const glowMint = makeGlowSprite(
  256,
  'rgba(220, 255, 238, 0.95)',
  'rgba(98, 232, 184, 0.36)',
  'rgba(48, 178, 138, 0)'
);
const glowSteel = makeGlowSprite(
  256,
  'rgba(182, 206, 224, 0.45)',
  'rgba(94, 118, 138, 0.16)',
  'rgba(42, 56, 68, 0)'
);

// Galena cubic crystal cluster inside cup centered at (408, 444)
const CUP_X = 408;
const CUP_Y = 444;
const CUP_R = 132;
const SCOPE_X = 978;
const SCOPE_Y = 444;
const SCOPE_R = 160;
const PIVOT_X = 164;
const PIVOT_Y = 486;

const CUBES = [
  { x: -64, y: -38, s: 36, rot: 0.18, hero: false },
  { x: -32, y: -62, s: 30, rot: -0.25, hero: false },
  { x: 24, y: -56, s: 34, rot: 0.32, hero: false },
  { x: 64, y: -22, s: 32, rot: -0.14, hero: false },
  { x: -72, y: 18, s: 34, rot: -0.3, hero: false },
  { x: -42, y: 54, s: 36, rot: 0.24, hero: false },
  { x: 46, y: 46, s: 38, rot: -0.28, hero: false },
  { x: 74, y: 16, s: 26, rot: 0.4, hero: false },
  { x: -18, y: 16, s: 44, rot: 0.12, hero: false },
  { x: 18, y: -6, s: 52, rot: -0.06, hero: true }, // Sweet-spot octahedral hero facet
];

// Whisker journey across the galena face: prowling dull spot -> crackle edge -> sweet spot
const PROBE_0 = { x: 356, y: 378 };
const PROBE_1 = { x: 392, y: 472 };
const PROBE_2 = { x: 426, y: 434 };

const randC = mulberry32(7331);
const sparkRays = Array.from({ length: CONFIG.crackleCount }, (_, i) => {
  const angle = (i / CONFIG.crackleCount) * Math.PI * 2 + (randC() - 0.5) * 0.22;
  return {
    angle,
    len: 36 + randC() * 88,
    jitter1: (randC() - 0.5) * 26,
    jitter2: (randC() - 0.5) * 32,
    bright: randC() > 0.35,
  };
});

// Precomputed noise samples for scope trace
const randN = mulberry32(2117);
const NOISE_PTS = 112;
const noiseSamples = Array.from({ length: NOISE_PTS }, () => (randN() * 2 - 1));
const snowDots = Array.from({ length: 60 }, () => ({
  x: (randN() * 2 - 1) * 0.85,
  y: (randN() * 2 - 1) * 0.72,
  r: 0.8 + randN() * 1.4,
}));

function drawBakeliteChassis(c, crackleAmt, lockAmt) {
  // Subtle rounded breadboard plinth tying the detector and tuning coil together
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.6)';
  c.beginPath();
  c.roundRect(108, 286, 616, 336, 18);
  c.fill();

  const plateGrad = c.createLinearGradient(104, 278, 720, 612);
  plateGrad.addColorStop(0, '#1e2123');
  plateGrad.addColorStop(0.5, '#15181a');
  plateGrad.addColorStop(1, '#0f1213');
  c.fillStyle = plateGrad;
  c.beginPath();
  c.roundRect(102, 278, 614, 332, 16);
  c.fill();
  c.strokeStyle = 'rgba(204, 168, 102, 0.22)';
  c.lineWidth = 1.4;
  c.stroke();

  // Four corner slotted brass mounting screws
  [
    [126, 302],
    [692, 302],
    [126, 586],
    [692, 586],
  ].forEach(([sx, sy]) => {
    c.fillStyle = '#c89e52';
    c.beginPath();
    c.arc(sx, sy, 6.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#33220c';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(sx - 4.5, sy - 2);
    c.lineTo(sx + 4.5, sy + 2);
    c.stroke();
  });

  // Compact vertical copper solenoid tuning coil on right side of chassis
  const coilX = 594;
  const coilY = 334;
  const coilW = 74;
  const coilH = 220;
  c.fillStyle = '#1b120e';
  c.beginPath();
  c.roundRect(coilX - 8, coilY - 12, coilW + 16, coilH + 24, 6);
  c.fill();
  // Burnished enameled copper windings
  for (let y = coilY; y < coilY + coilH; y += 5) {
    const cg = c.createLinearGradient(coilX, y, coilX + coilW, y);
    cg.addColorStop(0, '#5a2d15');
    cg.addColorStop(0.32, '#e29456');
    cg.addColorStop(0.7, '#b5632f');
    cg.addColorStop(1, '#3f1c0b');
    c.strokeStyle = cg;
    c.lineWidth = 3.8;
    c.beginPath();
    c.moveTo(coilX, y);
    c.lineTo(coilX + coilW, y + 1.5);
    c.stroke();
  }
  // Sliding brass tuning wiper bar
  const wiperY = lerp(coilY + 42, coilY + 132, clamp(crackleAmt * 0.5 + lockAmt * 0.5));
  c.fillStyle = '#dfba6e';
  c.fillRect(coilX - 10, wiperY - 5, coilW + 20, 10);
  c.fillStyle = '#252627';
  c.beginPath();
  c.roundRect(coilX + coilW * 0.5 - 12, wiperY - 9, 24, 18, 4);
  c.fill();
  c.strokeStyle = '#f0d48e';
  c.lineWidth = 1.2;
  c.stroke();

  // Braided vintage hookup wires connecting detector -> coil -> scope
  const wireGlow = lockAmt > 0.35 ? 'rgba(126, 242, 198, 0.85)' : crackleAmt > 0.25 ? 'rgba(255, 168, 72, 0.8)' : 'rgba(116, 134, 148, 0.55)';
  c.strokeStyle = '#6c3c28';
  c.lineWidth = 4.5;
  c.beginPath();
  c.moveTo(CUP_X + CUP_R, 396);
  c.bezierCurveTo(568, 396, 560, wiperY, coilX - 8, wiperY);
  c.stroke();

  // Top signal wire arching to scope input
  c.strokeStyle = '#33423a';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(coilX + coilW + 8, 368);
  c.bezierCurveTo(750, 368, 762, 390, SCOPE_X - SCOPE_R + 4, 390);
  c.stroke();
  c.strokeStyle = wireGlow;
  c.lineWidth = 1.6;
  c.stroke();

  // Lower return wire
  c.strokeStyle = '#4c3424';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(coilX + coilW + 8, 520);
  c.bezierCurveTo(752, 520, 768, 498, SCOPE_X - SCOPE_R + 4, 498);
  c.stroke();
  c.strokeStyle = wireGlow;
  c.lineWidth = 1.4;
  c.stroke();

  // Brass binding posts flanking cup & coil
  [
    [164, 342],
    [544, 396],
    [544, 492],
  ].forEach(([bx, by]) => {
    c.fillStyle = '#c89b4d';
    c.beginPath();
    c.arc(bx, by, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f2d994';
    c.beginPath();
    c.arc(bx - 2, by - 2, 3.2, 0, Math.PI * 2);
    c.fill();
  });
  c.restore();
}

function drawCubicGalena(c, cx, cy, s, rot, isHero, crackleAmt, lockAmt) {
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);

  const hw = s * 0.68;
  const hh = s * 0.4;
  const depth = s * 0.54;

  // Top face
  const topG = c.createLinearGradient(-hw, -depth, hw, 0);
  if (isHero && lockAmt > 0.25) {
    topG.addColorStop(0, '#c8ffea');
    topG.addColorStop(0.55, '#68d4b0');
    topG.addColorStop(1, '#2f6a5e');
  } else if (crackleAmt > 0.2) {
    topG.addColorStop(0, '#dce5ee');
    topG.addColorStop(0.5, '#867872');
    topG.addColorStop(1, '#4d3a30');
  } else {
    topG.addColorStop(0, '#bcc9d6');
    topG.addColorStop(0.6, '#626f7c');
    topG.addColorStop(1, '#313840');
  }
  c.fillStyle = topG;
  c.beginPath();
  c.moveTo(0, -hh - depth * 0.45);
  c.lineTo(hw, -depth * 0.15);
  c.lineTo(0, hh - depth * 0.12);
  c.lineTo(-hw, -depth * 0.15);
  c.closePath();
  c.fill();

  // Left shaded face
  c.fillStyle = isHero && lockAmt > 0.3 ? '#3b7f70' : '#3a424b';
  c.beginPath();
  c.moveTo(-hw, -depth * 0.15);
  c.lineTo(0, hh - depth * 0.12);
  c.lineTo(0, hh + depth * 0.68);
  c.lineTo(-hw, depth * 0.55);
  c.closePath();
  c.fill();

  // Right dark metallic face
  c.fillStyle = crackleAmt > 0.25 ? '#4c362c' : '#20262c';
  c.beginPath();
  c.moveTo(hw, -depth * 0.15);
  c.lineTo(0, hh - depth * 0.12);
  c.lineTo(0, hh + depth * 0.68);
  c.lineTo(hw, depth * 0.55);
  c.closePath();
  c.fill();

  // Razor-crisp galena cleavage edges
  c.strokeStyle = isHero && lockAmt > 0.25 ? '#e4fff4' : 'rgba(226, 238, 250, 0.58)';
  c.lineWidth = isHero ? 1.8 : 1.0;
  c.beginPath();
  c.moveTo(0, -hh - depth * 0.45);
  c.lineTo(hw, -depth * 0.15);
  c.lineTo(0, hh - depth * 0.12);
  c.lineTo(-hw, -depth * 0.15);
  c.closePath();
  c.moveTo(0, hh - depth * 0.12);
  c.lineTo(0, hh + depth * 0.68);
  c.stroke();

  c.restore();
}

function drawGalenaDetectorCup(c, p, crackleAmt, lockAmt) {
  // Luminous concentric carrier signal ripples expanding off the locked crystal junction!
  if (lockAmt > 0.08) {
    c.save();
    for (let i = 0; i < CONFIG.rippleRings; i++) {
      const r = 42 + i * 52 + lockAmt * 26;
      const a = (1 - i / CONFIG.rippleRings) * 0.5 * lockAmt;
      c.strokeStyle = i % 2 === 0
        ? `rgba(126, 244, 198, ${a})`
        : `rgba(255, 228, 162, ${a * 0.8})`;
      c.lineWidth = Math.max(1, 2.8 - i * 0.3);
      c.beginPath();
      c.arc(PROBE_2.x, PROBE_2.y, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  // Jagged interference ring during first crackle
  if (crackleAmt > 0.15 && lockAmt < 0.75) {
    const cAlpha = crackleAmt * (1 - lockAmt * 0.75);
    c.save();
    c.strokeStyle = `rgba(255, 168, 72, ${0.58 * cAlpha})`;
    c.lineWidth = 1.6;
    c.setLineDash([6, 6]);
    c.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 166 + (i % 3 === 0 ? 12 : -6) * cAlpha;
      const rx = PROBE_1.x + Math.cos(a) * r;
      const ry = PROBE_1.y + Math.sin(a) * r;
      if (i === 0) c.moveTo(rx, ry);
      else c.lineTo(rx, ry);
    }
    c.closePath();
    c.stroke();
    c.restore();
  }

  // Outer brass cup rim & dark interior well
  const bezelGrad = c.createLinearGradient(CUP_X - CUP_R, CUP_Y - CUP_R, CUP_X + CUP_R, CUP_Y + CUP_R);
  bezelGrad.addColorStop(0, '#f2d590');
  bezelGrad.addColorStop(0.45, '#b6863d');
  bezelGrad.addColorStop(1, '#583b14');
  c.fillStyle = bezelGrad;
  c.beginPath();
  c.arc(CUP_X, CUP_Y, CUP_R + 12, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#0c0f12';
  c.beginPath();
  c.arc(CUP_X, CUP_Y, CUP_R, 0, Math.PI * 2);
  c.fill();

  // Clip cubic galena bed inside cup
  c.save();
  c.beginPath();
  c.arc(CUP_X, CUP_Y, CUP_R - 4, 0, Math.PI * 2);
  c.clip();

  // Ambient cavity glow inside cup
  c.save();
  c.globalCompositeOperation = 'lighter';
  if (lockAmt > 0.25) {
    c.globalAlpha = 0.55 * lockAmt;
    c.drawImage(glowMint, CUP_X - 165, CUP_Y - 165, 330, 330);
  } else if (crackleAmt > 0.2) {
    c.globalAlpha = 0.45 * crackleAmt;
    c.drawImage(glowAmber, CUP_X - 165, CUP_Y - 165, 330, 330);
  } else {
    c.globalAlpha = 0.35;
    c.drawImage(glowSteel, CUP_X - 150, CUP_Y - 150, 300, 300);
  }
  c.restore();

  // Draw metallic galena crystal cluster
  CUBES.forEach((cube) => {
    drawCubicGalena(c, CUP_X + cube.x, CUP_Y + cube.y, cube.s, cube.rot, cube.hero, crackleAmt, lockAmt);
  });

  // Search path trail showing previously probed dead spots
  if (p < 0.72) {
    c.save();
    c.strokeStyle = 'rgba(182, 206, 224, 0.45)';
    c.lineWidth = 1.4;
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(318, 392);
    c.quadraticCurveTo(340, 356, PROBE_0.x, PROBE_0.y);
    if (p > 0.12) c.lineTo(PROBE_1.x, PROBE_1.y);
    c.stroke();
    c.setLineDash([]);
    // Cold tested × markers
    [[318, 392], [336, 444], [362, 502]].forEach(([mx, my]) => {
      c.strokeStyle = 'rgba(164, 184, 198, 0.65)';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(mx - 4, my - 4);
      c.lineTo(mx + 4, my + 4);
      c.moveTo(mx + 4, my - 4);
      c.lineTo(mx - 4, my + 4);
      c.stroke();
    });
    c.restore();
  }

  c.restore();

  // Inner brass shadow ring
  c.strokeStyle = 'rgba(0,0,0,0.68)';
  c.lineWidth = 6;
  c.beginPath();
  c.arc(CUP_X, CUP_Y, CUP_R - 2, 0, Math.PI * 2);
  c.stroke();
}

function drawCatsWhisker(c, p, crackleAmt, lockAmt) {
  // Interpolate whisker needle tip: PROBE_0 -> PROBE_1 -> PROBE_2
  let tipX;
  let tipY;
  if (p <= 0.5) {
    const t = smoothstep(0.0, 0.5, p);
    tipX = lerp(PROBE_0.x, PROBE_1.x, t);
    tipY = lerp(PROBE_0.y, PROBE_1.y, t);
  } else {
    const t = smoothstep(0.5, 1.0, p);
    tipX = lerp(PROBE_1.x, PROBE_2.x, t);
    tipY = lerp(PROBE_1.y, PROBE_2.y, t);
  }

  // Ball-joint brass pivot turret on lower-left
  c.fillStyle = '#d8ae5d';
  c.beginPath();
  c.arc(PIVOT_X, PIVOT_Y, 22, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#4e3512';
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = '#262420';
  c.beginPath();
  c.arc(PIVOT_X, PIVOT_Y, 10, 0, Math.PI * 2);
  c.fill();

  // Knurled adjustment arm shaft leading toward coil mount
  const midX = lerp(PIVOT_X, tipX, 0.34);
  const midY = lerp(PIVOT_Y, tipY, 0.34) - 24;
  c.strokeStyle = '#c89c4e';
  c.lineWidth = 6.5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(PIVOT_X, PIVOT_Y);
  c.lineTo(midX, midY);
  c.stroke();

  // Helical coiled phosphor-bronze cat's whisker spring
  const coilEndX = lerp(midX, tipX, 0.5);
  const coilEndY = lerp(midY, tipY, 0.5) - 22;
  c.save();
  c.strokeStyle = lockAmt > 0.4 ? '#ffe09e' : '#e6a862';
  c.lineWidth = 2.6;
  c.beginPath();
  const dx = coilEndX - midX;
  const dy = coilEndY - midY;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 0; i <= 42; i++) {
    const u = i / 42;
    const wave = Math.sin(u * Math.PI * 9) * 11 * Math.sin(u * Math.PI);
    const x = lerp(midX, coilEndX, u) + nx * wave;
    const y = lerp(midY, coilEndY, u) + ny * wave;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();

  // Ultra-fine tapered bronze needle tip curving cleanly down onto galena facet
  c.strokeStyle = lockAmt > 0.35 ? '#fff6d8' : crackleAmt > 0.2 ? '#ffcb74' : '#f2c07a';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(coilEndX, coilEndY);
  c.quadraticCurveTo(lerp(coilEndX, tipX, 0.65), tipY - 34, tipX, tipY);
  c.stroke();
  c.restore();

  // Contact FX at whisker tip:
  // State 2: Electric amber crackle fracture sparks!
  if (crackleAmt > 0.15 && lockAmt < 0.72) {
    const sparkAlpha = crackleAmt * (1 - lockAmt * 0.8);
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.85 * sparkAlpha;
    c.drawImage(glowAmber, tipX - 88, tipY - 88, 176, 176);

    sparkRays.forEach((ray) => {
      const ex = tipX + Math.cos(ray.angle) * ray.len * sparkAlpha;
      const ey = tipY + Math.sin(ray.angle) * ray.len * sparkAlpha;
      const mx = lerp(tipX, ex, 0.5) + ray.jitter1 * sparkAlpha;
      const my = lerp(tipY, ey, 0.5) + ray.jitter2 * sparkAlpha;
      c.strokeStyle = ray.bright ? `rgba(255, 248, 210, ${0.95 * sparkAlpha})` : `rgba(255, 146, 48, ${0.8 * sparkAlpha})`;
      c.lineWidth = ray.bright ? 2.1 : 1.3;
      c.beginPath();
      c.moveTo(tipX, tipY);
      c.lineTo(mx, my);
      c.lineTo(ex, ey);
      c.stroke();
    });
    c.restore();
  }

  // State 3: Locked luminous sweet-spot emerald-gold halo!
  if (lockAmt > 0.2) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.82 * lockAmt;
    c.drawImage(glowMint, tipX - 92, tipY - 92, 184, 184);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Crisp tip marker
  c.fillStyle = lockAmt > 0.35 ? '#d4ffea' : '#ffe8b4';
  c.beginPath();
  c.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
  c.fill();
}

function drawSignalScope(c, p, crackleAmt, lockAmt) {
  // Subtle ambient backlight behind vintage scope
  c.save();
  c.globalCompositeOperation = 'lighter';
  if (lockAmt > 0.25) {
    c.globalAlpha = 0.42 * lockAmt;
    c.drawImage(glowMint, SCOPE_X - 240, SCOPE_Y - 240, 480, 480);
  } else if (crackleAmt > 0.2) {
    c.globalAlpha = 0.34 * crackleAmt;
    c.drawImage(glowAmber, SCOPE_X - 220, SCOPE_Y - 220, 440, 440);
  }
  c.restore();

  // Outer brass bezel housing
  const rimGrad = c.createLinearGradient(SCOPE_X - SCOPE_R, SCOPE_Y - SCOPE_R, SCOPE_X + SCOPE_R, SCOPE_Y + SCOPE_R);
  rimGrad.addColorStop(0, '#edd08a');
  rimGrad.addColorStop(0.5, '#a87d39');
  rimGrad.addColorStop(1, '#4b3314');
  c.fillStyle = rimGrad;
  c.beginPath();
  c.arc(SCOPE_X, SCOPE_Y, SCOPE_R + 12, 0, Math.PI * 2);
  c.fill();

  // Dark CRT / phosphor glass aperture
  const screenGrad = c.createRadialGradient(SCOPE_X, SCOPE_Y, 12, SCOPE_X, SCOPE_Y, SCOPE_R);
  if (lockAmt > 0.35) {
    screenGrad.addColorStop(0, '#102e26');
    screenGrad.addColorStop(0.7, '#091815');
    screenGrad.addColorStop(1, '#040a09');
  } else if (crackleAmt > 0.2) {
    screenGrad.addColorStop(0, '#2a1c10');
    screenGrad.addColorStop(0.7, '#150f09');
    screenGrad.addColorStop(1, '#080605');
  } else {
    screenGrad.addColorStop(0, '#191e22');
    screenGrad.addColorStop(0.7, '#0f1316');
    screenGrad.addColorStop(1, '#07090b');
  }
  c.fillStyle = screenGrad;
  c.beginPath();
  c.arc(SCOPE_X, SCOPE_Y, SCOPE_R, 0, Math.PI * 2);
  c.fill();

  c.save();
  c.beginPath();
  c.arc(SCOPE_X, SCOPE_Y, SCOPE_R - 4, 0, Math.PI * 2);
  c.clip();

  // Fine graticule grid
  c.strokeStyle = lockAmt > 0.35
    ? 'rgba(126, 240, 196, 0.14)'
    : crackleAmt > 0.2
      ? 'rgba(255, 178, 86, 0.12)'
      : 'rgba(176, 192, 206, 0.1)';
  c.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    c.beginPath();
    c.moveTo(SCOPE_X - SCOPE_R, SCOPE_Y + i * 38);
    c.lineTo(SCOPE_X + SCOPE_R, SCOPE_Y + i * 38);
    c.moveTo(SCOPE_X + i * 38, SCOPE_Y - SCOPE_R);
    c.lineTo(SCOPE_X + i * 38, SCOPE_Y + SCOPE_R);
    c.stroke();
  }
  // Concentric reference ring
  c.beginPath();
  c.arc(SCOPE_X, SCOPE_Y, 82, 0, Math.PI * 2);
  c.stroke();

  // Static snow grain when noisy
  if (lockAmt < 0.8) {
    const snowA = (1 - lockAmt) * 0.42;
    c.fillStyle = crackleAmt > 0.25 ? `rgba(255, 188, 108, ${snowA})` : `rgba(182, 198, 212, ${snowA})`;
    snowDots.forEach((d) => {
      c.beginPath();
      c.arc(SCOPE_X + d.x * SCOPE_R, SCOPE_Y + d.y * SCOPE_R, d.r, 0, Math.PI * 2);
      c.fill();
    });
  }

  // Signal waveform! Static hash -> jagged crackle spikes -> silky pure AM carrier
  const drawTrace = (ampMult, width, color, blurMode = false) => {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineJoin = 'round';
    if (blurMode) c.globalCompositeOperation = 'lighter';
    c.beginPath();
    for (let i = 0; i < NOISE_PTS; i++) {
      const u = i / (NOISE_PTS - 1);
      const x = SCOPE_X - SCOPE_R + 14 + u * (SCOPE_R * 2 - 28);
      const win = Math.sin(u * Math.PI); // taper nicely inside circular bezel

      // 0: flat ragged RF noise
      const noiseVal = noiseSamples[i] * (22 + 12 * Math.sin(u * 29)) * win;
      // 1: violent asymmetric amber crackle spikes breaking through
      const spike = i % 9 === 0 || i % 13 === 0 ? Math.sign(noiseSamples[i]) * 78 : noiseSamples[i] * 32;
      const crackleVal = (spike + Math.sin(u * Math.PI * 10) * 24) * win;
      // 2: gorgeous pure AM-modulated sine carrier!
      const env = 0.28 + 0.72 * Math.pow(Math.sin(u * Math.PI * 2), 2);
      const pureVal = Math.sin(u * Math.PI * CONFIG.carrierFreq + p * 4) * (96 * env) * (0.35 + 0.65 * win);

      let yVal;
      if (p <= 0.5) {
        yVal = lerp(noiseVal, crackleVal, smoothstep(0.08, 0.5, p));
      } else {
        yVal = lerp(crackleVal, pureVal, smoothstep(0.5, 0.96, p));
      }
      const y = SCOPE_Y + yVal * ampMult;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.restore();
  };

  if (lockAmt > 0.35) {
    // Sideband gold envelope ghost
    c.save();
    c.strokeStyle = `rgba(255, 224, 152, ${0.42 * lockAmt})`;
    c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 0; i < NOISE_PTS; i++) {
      const u = i / (NOISE_PTS - 1);
      const x = SCOPE_X - SCOPE_R + 14 + u * (SCOPE_R * 2 - 28);
      const win = Math.sin(u * Math.PI);
      const env = (0.28 + 0.72 * Math.pow(Math.sin(u * Math.PI * 2), 2)) * 96 * (0.35 + 0.65 * win);
      if (i === 0) c.moveTo(x, SCOPE_Y - env);
      else c.lineTo(x, SCOPE_Y - env);
    }
    c.stroke();
    c.beginPath();
    for (let i = 0; i < NOISE_PTS; i++) {
      const u = i / (NOISE_PTS - 1);
      const x = SCOPE_X - SCOPE_R + 14 + u * (SCOPE_R * 2 - 28);
      const win = Math.sin(u * Math.PI);
      const env = (0.28 + 0.72 * Math.pow(Math.sin(u * Math.PI * 2), 2)) * 96 * (0.35 + 0.65 * win);
      if (i === 0) c.moveTo(x, SCOPE_Y + env);
      else c.lineTo(x, SCOPE_Y + env);
    }
    c.stroke();
    c.restore();
  }

  // Glow pass + crisp core pass
  const glowCol = lockAmt > 0.35 ? 'rgba(98, 244, 194, 0.42)' : crackleAmt > 0.2 ? 'rgba(255, 138, 42, 0.45)' : 'rgba(156, 178, 194, 0.25)';
  const coreCol = lockAmt > 0.35 ? '#caffea' : crackleAmt > 0.2 ? '#ffcb74' : '#aebcc8';
  drawTrace(1.0, 6.5, glowCol, true);
  drawTrace(1.0, 2.2, coreCol, false);

  // Subtle curved glass highlight across upper-left of CRT bezel
  c.fillStyle = 'rgba(255, 255, 255, 0.05)';
  c.beginPath();
  c.ellipse(SCOPE_X - 42, SCOPE_Y - 76, 98, 48, -0.35, 0, Math.PI * 2);
  c.fill();

  c.restore();

  // Scale dial labels outside top arc
  c.save();
  c.font = '600 10px "Inter Var", system-ui, sans-serif';
  c.fillStyle = 'rgba(232, 224, 206, 0.68)';
  c.textAlign = 'center';
  c.fillText('710 kHz', SCOPE_X, SCOPE_Y - SCOPE_R - 22);
  c.fillStyle = 'rgba(177, 175, 165, 0.48)';
  c.fillText('540', SCOPE_X - 110, SCOPE_Y - SCOPE_R - 6);
  c.fillText('1100', SCOPE_X + 110, SCOPE_Y - SCOPE_R - 6);
  c.restore();
}

function drawCallout(c, x, y, tx, ty, label, sub, alpha, align = 'center', color = '#7ef0c4') {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = 1;
  if (align === 'center') {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(tx, ty + 6);
    c.stroke();
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, 3, 0, Math.PI * 2);
    c.fill();

    c.font = '600 10.5px "Inter Var", system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (sub) {
      c.fillText(label, tx, ty - 18);
      c.font = '500 10px "Inter Var", system-ui, sans-serif';
      c.fillStyle = 'rgba(243, 241, 234, 0.78)';
      c.fillText(sub, tx, ty - 4);
    } else {
      c.fillText(label, tx, ty - 8);
    }
    c.restore();
    return;
  }

  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(tx, ty);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, 3, 0, Math.PI * 2);
  c.fill();

  c.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  const lx = align === 'left' ? tx + 8 : tx - 8;
  c.fillText(label, lx, ty - (sub ? 6 : 0));
  if (sub) {
    c.font = '500 10px "Inter Var", system-ui, sans-serif';
    c.fillStyle = 'rgba(243, 241, 234, 0.78)';
    c.fillText(sub, lx, ty + 8);
  }
  c.restore();
}

function render(progress) {
  const p = clamp(progress, 0, 1);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(benchTex, 0, 0, viewW, viewH);

  const scale = Math.min(viewW / VW, viewH / VH);
  const ox = (viewW - VW * scale) * 0.5;
  const oy = (viewH - VH * scale) * 0.5;

  const crackleAmt = smoothstep(0.14, 0.5, p);
  const lockAmt = smoothstep(0.56, 0.96, p);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Subtle ambient workbench shift: cool slate -> amber spark -> mint carrier glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (lockAmt > 0.2) {
    ctx.globalAlpha = 0.28 * lockAmt;
    ctx.drawImage(glowMint, 120, 140, 1080, 620);
  } else if (crackleAmt > 0.15) {
    ctx.globalAlpha = 0.22 * crackleAmt;
    ctx.drawImage(glowAmber, 140, 180, 960, 540);
  }
  ctx.restore();

  drawBakeliteChassis(ctx, crackleAmt, lockAmt);
  drawGalenaDetectorCup(ctx, p, crackleAmt, lockAmt);
  drawCatsWhisker(ctx, p, crackleAmt, lockAmt);
  drawSignalScope(ctx, p, crackleAmt, lockAmt);

  // Subtle top dark scrim so expanding signal ripples never dim the serif copy
  const topScrim = ctx.createLinearGradient(0, 0, 0, 210);
  topScrim.addColorStop(0, 'rgba(12, 15, 17, 0.88)');
  topScrim.addColorStop(0.65, 'rgba(12, 15, 17, 0.45)');
  topScrim.addColorStop(1, 'rgba(12, 15, 17, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, VW, 210);

  // Editorial diagram callouts strictly clear of top-left copy & top-right chip
  const c0Alpha = 1 - smoothstep(0.24, 0.42, p);
  const c1Alpha = smoothstep(0.32, 0.48, p) * (1 - smoothstep(0.68, 0.84, p));
  const c2Alpha = smoothstep(0.7, 0.9, p);

  drawCallout(ctx, PROBE_0.x, PROBE_0.y, 408, 242, "CAT'S WHISKER PROWLING", 'Hunting a semiconductor facet on galena', c0Alpha, 'center', '#c2d2de');
  drawCallout(ctx, PROBE_1.x, PROBE_1.y, 408, 242, 'FIRST CONTACT CRACKLE', 'Rectifying edge sparks into static bursts', c1Alpha, 'center', '#ffba66');
  drawCallout(ctx, PROBE_2.x, PROBE_2.y, 426, 242, 'SWEET-SPOT LOCK', 'Coherent carrier ripples across the bench', c2Alpha, 'center', '#88f4c8');

  ctx.restore();
}

function updateHUD(progress) {
  const p = clamp(progress, 0, 1);
  railFill.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.3) {
    phaseLabel.textContent = '01 / Prowling Facet';
    freqVal.textContent = '710 kHz';
    snrVal.textContent = `${Math.round(lerp(-18, -11, p / 0.3))} dB`;
    stateVal.textContent = 'Seeking';
    stateCaption.textContent = 'Dull facet contact · RF noise floor';
  } else if (p < 0.72) {
    phaseLabel.textContent = '02 / First Crackle';
    freqVal.textContent = '710 kHz';
    snrVal.textContent = `+${Math.round(lerp(1, 9, (p - 0.3) / 0.42))} dB`;
    stateVal.textContent = 'Crackle';
    stateCaption.textContent = 'Rectifier spark at facet edge · carrier breaking through';
  } else {
    phaseLabel.textContent = '03 / Locked Carrier';
    freqVal.textContent = '710 kHz';
    snrVal.textContent = `+${Math.round(lerp(14, 34, (p - 0.72) / 0.28))} dB`;
    stateVal.textContent = 'Clear';
    stateCaption.textContent = 'Sweet spot locked · clean AM signal ripples';
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
}

const proxy = { p: 0 };
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

resize();
render(0);
updateHUD(0);

document.fonts?.load('600 11px "Inter Var"').then(() => {
  render(proxy.p);
});

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: prefersReduced ? true : CONFIG.scrub,
  },
  onUpdate: () => {
    render(proxy.p);
    updateHUD(proxy.p);
  },
});

window.addEventListener('resize', () => {
  resize();
  ScrollTrigger.refresh();
  render(proxy.p);
});
