import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const VW = 1280;
const VH = 720;
const MAX_DPR = 1.5;

const CONFIG = {
  scrub: 0.6,
  bowlCount: 14,
  peakRpm: 64,
  shimmerCount: 140,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const phaseLabel = document.getElementById('phaseLabel');
const rpmVal = document.getElementById('rpmVal');
const chordVal = document.getElementById('chordVal');
const bloomVal = document.getElementById('bloomVal');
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
  grad.addColorStop(0.36, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeWoodTexture(w, h, baseHex, dark, light, seed) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = baseHex;
  g.fillRect(0, 0, w, h);
  const rand = mulberry32(seed);
  for (let y = 0; y < h; y += 2) {
    const wave = Math.sin(y * 0.06) * 3;
    g.strokeStyle = rand() > 0.5 ? light : dark;
    g.globalAlpha = 0.09 + rand() * 0.14;
    g.lineWidth = 0.8 + rand() * 1.4;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + wave, w * 0.7, y - wave, w, y);
    g.stroke();
  }
  g.globalAlpha = 1;
  return c;
}

const mahoganyTex = makeWoodTexture(
  1020,
  110,
  '#2d1a14',
  'rgba(10, 4, 2, 0.85)',
  'rgba(116, 62, 42, 0.55)',
  4123
);
const glowIce = makeGlowSprite(
  256,
  'rgba(220, 248, 255, 0.92)',
  'rgba(96, 198, 242, 0.35)',
  'rgba(48, 130, 190, 0)'
);
const glowGold = makeGlowSprite(
  256,
  'rgba(255, 244, 208, 0.9)',
  'rgba(232, 186, 108, 0.32)',
  'rgba(200, 130, 48, 0)'
);
const glowAqua = makeGlowSprite(
  256,
  'rgba(206, 255, 242, 0.85)',
  'rgba(90, 224, 212, 0.3)',
  'rgba(40, 160, 180, 0)'
);

// Build 14 graduated nested lead-crystal bowls along horizontal spindle
const ACCIDENTALS = new Set([1, 4, 6, 9, 11]);
const ACTIVE_INDICES = [2, 5, 8, 11]; // Touched chord bowls
const SPINDLE_Y = 398;

const bowls = Array.from({ length: CONFIG.bowlCount }, (_, i) => {
  const t = i / (CONFIG.bowlCount - 1);
  // Nonlinear x spacing so nested bass bowls overlap naturally
  const x = 230 + Math.pow(t, 0.92) * 760;
  const r = lerp(128, 39, Math.pow(t, 0.78));
  const rx = r * 0.33;
  const tint = ACCIDENTALS.has(i) ? 'gold' : i % 3 === 0 ? 'aqua' : 'ice';
  return {
    index: i,
    x,
    r,
    rx,
    isAccidental: ACCIDENTALS.has(i),
    isTouched: ACTIVE_INDICES.includes(i),
    tint,
    note: ['C4', 'C#', 'D4', 'E4', 'F4', 'F#', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5'][i],
  };
});

// Pre-allocated harmonic shimmer motes rising above active rims
const randS = mulberry32(9913);
const shimmerMotes = Array.from({ length: CONFIG.shimmerCount }, (_, i) => {
  const b = bowls[i % bowls.length];
  return {
    bowlIdx: b.index,
    phase: randS(),
    driftX: (randS() - 0.5) * 44,
    height: 55 + randS() * 145,
    size: 1.0 + randS() * 2.5,
    kind: i % 3,
  };
});

function drawMahoganyTrough(c, spinAmt, shimmerAmt) {
  const x = 108;
  const y = 542;
  const w = 1012;
  const h = 88;

  // Cast shadow beneath trough
  c.fillStyle = 'rgba(0,0,0,0.62)';
  c.beginPath();
  c.ellipse(x + w * 0.5, y + h + 22, w * 0.49, 20, 0, 0, Math.PI * 2);
  c.fill();

  // Turned brass feet
  [x + 68, x + w - 68].forEach((fx) => {
    const fg = c.createLinearGradient(fx - 18, y + h, fx + 18, y + h);
    fg.addColorStop(0, '#6a4d22');
    fg.addColorStop(0.45, '#e8c474');
    fg.addColorStop(1, '#543b16');
    c.fillStyle = fg;
    c.beginPath();
    c.roundRect(fx - 14, y + h - 4, 28, 22, 6);
    c.fill();
  });

  // Back wall lip & mirror water surface inside trough
  c.fillStyle = '#0e1924';
  c.beginPath();
  c.roundRect(x + 12, y - 10, w - 24, 34, 8);
  c.fill();

  // Rippling luminous caustic reflections on the dark water surface
  c.save();
  c.beginPath();
  c.roundRect(x + 18, y - 6, w - 36, 26, 6);
  c.clip();
  bowls.forEach((b) => {
    const activeGlow = b.isTouched ? Math.max(spinAmt * 0.65, shimmerAmt) : shimmerAmt * 0.72;
    if (activeGlow <= 0.04) return;
    const wg = c.createLinearGradient(b.x, y - 6, b.x, y + 20);
    const col = b.tint === 'gold' ? '255, 226, 152' : b.tint === 'aqua' ? '156, 248, 232' : '152, 224, 255';
    wg.addColorStop(0, `rgba(${col}, ${0.52 * activeGlow})`);
    wg.addColorStop(1, `rgba(${col}, 0)`);
    c.fillStyle = wg;
    c.fillRect(b.x - b.rx * 1.15, y - 6, b.rx * 2.3, 28);
  });
  // Fine horizontal water ripple sheen
  for (let i = 0; i < 6; i++) {
    const ry = y + 1 + i * 3.8;
    c.strokeStyle = `rgba(216, 244, 255, ${0.08 + shimmerAmt * 0.22})`;
    c.lineWidth = 1;
    c.beginPath();
    for (let rx = x + 22; rx <= x + w - 22; rx += 22) {
      const wave = Math.sin(rx * 0.035 + i * 1.4 + spinAmt * 8) * (0.4 + shimmerAmt * 2.0);
      if (rx === x + 22) c.moveTo(rx, ry + wave);
      else c.lineTo(rx, ry + wave);
    }
    c.stroke();
  }
  c.restore();

  // Front mahogany panel
  c.save();
  c.beginPath();
  c.roundRect(x, y + 14, w, h - 14, 10);
  c.clip();
  c.drawImage(mahoganyTex, x, y, w, h);
  const mg = c.createLinearGradient(x, y + 14, x, y + h);
  mg.addColorStop(0, 'rgba(255, 220, 180, 0.14)');
  mg.addColorStop(0.25, 'rgba(0,0,0,0)');
  mg.addColorStop(1, 'rgba(0,0,0,0.58)');
  c.fillStyle = mg;
  c.fillRect(x, y + 14, w, h - 14);
  c.restore();

  // Brass inlay trim rails
  c.strokeStyle = '#d8b265';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + 12, y + 16);
  c.lineTo(x + w - 12, y + 16);
  c.stroke();
  c.strokeStyle = 'rgba(216, 178, 101, 0.35)';
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(x + 14, y + 28, w - 28, h - 40, 6);
  c.stroke();
}

function drawSpindleSupportsAndCrank(c, spinAngle, spinAmt, shimmerAmt) {
  // Left & Right turned brass bearing pillars
  [124, 1094].forEach((px) => {
    const pg = c.createLinearGradient(px - 18, 0, px + 18, 0);
    pg.addColorStop(0, '#5a3f1a');
    pg.addColorStop(0.4, '#e6c477');
    pg.addColorStop(0.75, '#9d7432');
    pg.addColorStop(1, '#3d2a0f');
    c.fillStyle = pg;
    c.beginPath();
    c.moveTo(px - 18, 542);
    c.lineTo(px - 11, SPINDLE_Y - 12);
    c.lineTo(px + 11, SPINDLE_Y - 12);
    c.lineTo(px + 18, 542);
    c.closePath();
    c.fill();
    // Bearing collar cap
    c.fillStyle = '#e7c67b';
    c.beginPath();
    c.roundRect(px - 15, SPINDLE_Y - 16, 30, 32, 6);
    c.fill();
    c.strokeStyle = '#4e3514';
    c.lineWidth = 1.4;
    c.stroke();
  });

  // Central horizontal brass spindle rod passing through all bowls
  const sg = c.createLinearGradient(0, SPINDLE_Y - 8, 0, SPINDLE_Y + 8);
  sg.addColorStop(0, '#6a4b1f');
  sg.addColorStop(0.35, '#f4d993');
  sg.addColorStop(0.7, '#b5883b');
  sg.addColorStop(1, '#432e12');
  c.fillStyle = sg;
  c.fillRect(108, SPINDLE_Y - 7, 1020, 14);

  // Right-side brass hand crank flywheel
  const fx = 1142;
  const fy = SPINDLE_Y;
  const fr = 64;

  // Rotational shimmer streaks around flywheel when spinning fast
  if (shimmerAmt > 0.1) {
    c.save();
    c.strokeStyle = `rgba(180, 232, 255, ${0.42 * shimmerAmt})`;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(fx, fy, fr + 14, spinAngle - 1.7, spinAngle);
    c.stroke();
    c.strokeStyle = `rgba(255, 232, 168, ${0.35 * shimmerAmt})`;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(fx, fy, fr + 24, spinAngle - 1.1, spinAngle + 0.15);
    c.stroke();
    c.restore();
  }

  // Outer brass flywheel ring
  c.strokeStyle = '#d8b263';
  c.lineWidth = 8;
  c.beginPath();
  c.ellipse(fx, fy, fr * 0.48, fr, 0, 0, Math.PI * 2);
  c.stroke();

  // Rotating flywheel spokes
  for (let i = 0; i < 6; i++) {
    const a = spinAngle + (i / 6) * Math.PI * 2;
    c.strokeStyle = '#e8c97e';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(fx, fy);
    c.lineTo(fx + Math.cos(a) * fr * 0.45, fy + Math.sin(a) * fr * 0.94);
    c.stroke();
  }

  // Handle knob on crank arm
  const hx = fx + Math.cos(spinAngle) * fr * 0.48;
  const hy = fy + Math.sin(spinAngle) * fr;
  c.fillStyle = '#f2e8d4';
  c.beginPath();
  c.arc(hx, hy, 9, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#6c4d21';
  c.lineWidth = 1.6;
  c.stroke();

  // Motion indicator arrow tick on flywheel during middle stage
  if (spinAmt > 0.1 && shimmerAmt < 0.7) {
    c.strokeStyle = `rgba(148, 224, 255, ${0.55 * spinAmt * (1 - shimmerAmt * 0.7)})`;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(fx, fy, fr + 14, spinAngle - 0.95, spinAngle);
    c.stroke();
  }
}

function drawGlassBowls(c, spinAngle, touchAmt, shimmerAmt) {
  // Draw from largest (left) to smallest (right) for authentic nested overlap
  for (let i = 0; i < bowls.length; i++) {
    const b = bowls[i];
    const isLit = b.isTouched ? Math.max(touchAmt, shimmerAmt) : shimmerAmt;

    // Harmonic bloom aura behind active/spinning bowls
    if (isLit > 0.08) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = (b.isTouched ? 0.28 : 0.18) * isLit + 0.16 * shimmerAmt;
      const sprite = b.tint === 'gold' ? glowGold : b.tint === 'aqua' ? glowAqua : glowIce;
      const gs = b.r * (2.5 + shimmerAmt * 0.9);
      c.drawImage(sprite, b.x - gs * 0.5, SPINDLE_Y - gs * 0.5, gs, gs);
      c.restore();
    }

    // Rising vertical standing-wave shimmer plume in Stop 2 (clear of top-left copy!)
    if (shimmerAmt > 0.12 && b.index >= 2) {
      const h = (b.r * 0.75 + 64) * shimmerAmt * (b.isTouched ? 1.15 : 0.72);
      const pg = c.createLinearGradient(b.x, SPINDLE_Y - b.r, b.x, SPINDLE_Y - b.r - h);
      const col = b.tint === 'gold' ? '255, 228, 158' : b.tint === 'aqua' ? '148, 248, 232' : '152, 224, 255';
      pg.addColorStop(0, `rgba(${col}, ${0.34 * shimmerAmt})`);
      pg.addColorStop(0.55, `rgba(${col}, ${0.14 * shimmerAmt})`);
      pg.addColorStop(1, `rgba(${col}, 0)`);
      c.fillStyle = pg;
      c.fillRect(b.x - b.rx * 0.75, Math.max(198, SPINDLE_Y - b.r - h), b.rx * 1.5, h);
    }

    // Hemisphere dome curving to the LEFT behind its open elliptical rim
    const domeSpan = b.r * 0.58;
    const bodyGrad = c.createRadialGradient(
      b.x - domeSpan * 0.45,
      SPINDLE_Y - b.r * 0.45,
      b.r * 0.1,
      b.x - domeSpan * 0.15,
      SPINDLE_Y,
      b.r * 1.05
    );
    bodyGrad.addColorStop(0, `rgba(225, 246, 255, ${0.28 + isLit * 0.2})`);
    bodyGrad.addColorStop(0.45, `rgba(116, 186, 226, ${0.12 + isLit * 0.16})`);
    bodyGrad.addColorStop(0.85, `rgba(38, 86, 128, ${0.18 + isLit * 0.1})`);
    bodyGrad.addColorStop(1, 'rgba(12, 26, 44, 0.28)');

    c.beginPath();
    c.ellipse(b.x, SPINDLE_Y, b.rx, b.r, 0, -Math.PI * 0.5, Math.PI * 0.5, true);
    c.bezierCurveTo(
      b.x - domeSpan * 1.05,
      SPINDLE_Y + b.r * 0.92,
      b.x - domeSpan * 1.05,
      SPINDLE_Y - b.r * 0.92,
      b.x,
      SPINDLE_Y - b.r
    );
    c.closePath();
    c.fillStyle = bodyGrad;
    c.fill();

    // Subtle rotating crystal refraction arcs inside the dome
    c.save();
    c.clip();
    const arcCount = shimmerAmt > 0.25 ? 5 : 2;
    for (let k = 0; k < arcCount; k++) {
      const a = spinAngle * (1.2 + k * 0.25) + b.index * 0.7 + k * 1.3;
      const ay = SPINDLE_Y + Math.sin(a) * b.r * 0.85;
      const alpha = (0.14 + 0.34 * isLit) * (0.45 + 0.55 * Math.cos(a));
      if (alpha > 0.03) {
        c.strokeStyle = k % 2 === 0
          ? `rgba(255, 250, 236, ${alpha})`
          : `rgba(130, 224, 255, ${alpha})`;
        c.lineWidth = shimmerAmt > 0.3 ? 2.4 : 1.4;
        c.beginPath();
        c.ellipse(b.x - domeSpan * 0.25, ay, domeSpan * 0.65, Math.max(4, b.r * 0.11), -0.1, 0, Math.PI * 2);
        c.stroke();
      }
    }
    c.restore();

    // Double-exposure shimmer rings on fast spinning rim (Stop 2)
    if (shimmerAmt > 0.18) {
      c.save();
      for (let g = 1; g <= 3; g++) {
        c.strokeStyle = g === 2
          ? `rgba(255, 234, 174, ${0.28 * shimmerAmt})`
          : `rgba(136, 226, 255, ${0.3 * shimmerAmt})`;
        c.lineWidth = 1.3;
        c.beginPath();
        c.ellipse(b.x + g * 2.5, SPINDLE_Y, b.rx + g * 3.5, b.r + g * 4.2, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }

    // Crisp outer glass rim ellipse
    c.strokeStyle = b.isAccidental
      ? `rgba(242, 206, 126, ${0.65 + isLit * 0.35})`
      : `rgba(182, 232, 252, ${0.52 + isLit * 0.44})`;
    c.lineWidth = b.isTouched && touchAmt > 0.3 ? 3.2 : 2.1;
    c.beginPath();
    c.ellipse(b.x, SPINDLE_Y, b.rx, b.r, 0, 0, Math.PI * 2);
    c.stroke();

    // Specular window-light glint on upper front rim
    c.strokeStyle = `rgba(255, 255, 255, ${0.42 + isLit * 0.45})`;
    c.lineWidth = 2.0;
    c.beginPath();
    c.ellipse(b.x, SPINDLE_Y, b.rx - 1, b.r - 1, 0, -Math.PI * 0.62, -Math.PI * 0.25);
    c.stroke();

    // Nascent concentric pitch rings expanding from touched bowls
    if (b.isTouched && isLit > 0.25) {
      const rings = shimmerAmt > 0.3 ? 3 : 2;
      for (let rr = 1; rr <= rings; rr++) {
        const expand = rr * 14 + shimmerAmt * 18;
        c.strokeStyle = b.tint === 'gold'
          ? `rgba(255, 224, 146, ${(0.36 / rr) * isLit})`
          : `rgba(136, 228, 255, ${(0.42 / rr) * isLit})`;
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(b.x, SPINDLE_Y, b.rx + expand * 0.55, b.r + expand, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
  }
}

function drawMusicianHands(c, touchAmt, shimmerAmt) {
  // Two graceful sculpted hand silhouettes entering organically from the bottom foreground
  // (clear of bottom HUD labels at left and right).
  const pullback = (1 - touchAmt) * 52;

  const hands = [
    {
      side: 'left',
      // Unified wrist/hand contour rising smoothly into bowls[2] & bowls[5]
      wristL: 468,
      wristR: 544,
      palmTopL: 448,
      palmTopR: 534,
      knuckleY: 602 + pullback * 0.42,
      // Finger origins spaced smoothly across the top of the palm
      fingers: [
        { bowl: bowls[2], bx: 454, by: 608 + pullback * 0.42, curve: -28, w0: 15, w1: 6.8 },
        { bowl: bowls[5], bx: 492, by: 598 + pullback * 0.42, curve: 4, w0: 15.5, w1: 6.8 },
      ],
      tucked: [
        { bx: 520, by: 604 + pullback * 0.42, mx: 540, my: 580 + pullback * 0.52, tx: 536, ty: 562 + pullback * 0.62, w0: 13.5 },
      ],
    },
    {
      side: 'right',
      wristL: 688,
      wristR: 764,
      palmTopL: 694,
      palmTopR: 778,
      knuckleY: 602 + pullback * 0.42,
      fingers: [
        { bowl: bowls[8], bx: 708, by: 600 + pullback * 0.42, curve: -6, w0: 15, w1: 6.8 },
        { bowl: bowls[11], bx: 746, by: 606 + pullback * 0.42, curve: 26, w0: 14.5, w1: 6.6 },
      ],
      tucked: [
        { bx: 692, by: 606 + pullback * 0.42, mx: 670, my: 582 + pullback * 0.52, tx: 674, ty: 564 + pullback * 0.62, w0: 13 },
      ],
    },
  ];

  // Helper to stroke a smoothly tapered organic finger path
  const drawTaperedFinger = (bx, by, mx, my, tx, ty, w0, w1, fillStyle, rimAlpha) => {
    const steps = 14;
    const L = [];
    const R = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const omt = 1 - u;
      const px = omt * omt * bx + 2 * omt * u * mx + u * u * tx;
      const py = omt * omt * by + 2 * omt * u * my + u * u * ty;
      const dx = 2 * omt * (mx - bx) + 2 * u * (tx - mx);
      const dy = 2 * omt * (my - by) + 2 * u * (ty - my);
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      // Subtle organic narrowing at knuckle-waist then soft pad swell at tip
      const swell = Math.sin(u * Math.PI) * 0.8 + (u > 0.8 ? 0.6 : 0);
      const half = lerp(w0 * 0.5, w1 * 0.5, u) + swell * 0.5;
      L.push([px + nx * half, py + ny * half]);
      R.push([px - nx * half, py - ny * half]);
    }
    c.beginPath();
    L.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.arc(tx, ty, w1 * 0.52, 0, Math.PI * 2);
    for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
    c.closePath();
    c.fillStyle = fillStyle;
    c.fill();

    // Soft glass-lit rim edge on wet side
    c.strokeStyle = `rgba(176, 232, 255, ${rimAlpha})`;
    c.lineWidth = 1.6;
    c.beginPath();
    L.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.stroke();
  };

  hands.forEach((h) => {
    const baseY = VH + 14;
    // Soft ambient skin-to-midnight gradient unifying wrist, palm, and fingers
    const bodyGrad = c.createLinearGradient(
      (h.palmTopL + h.palmTopR) * 0.5,
      h.knuckleY - 56,
      (h.wristL + h.wristR) * 0.5,
      baseY
    );
    bodyGrad.addColorStop(0, touchAmt > 0.35 ? '#d8bfa9' : '#968780');
    bodyGrad.addColorStop(0.32, touchAmt > 0.35 ? '#8e776c' : '#5e5556');
    bodyGrad.addColorStop(0.68, '#2d2932');
    bodyGrad.addColorStop(1, '#0b0e17');

    // Draw tucked thumb silhouette softly behind palm edge
    h.tucked.forEach((tk) => {
      const tkGrad = c.createLinearGradient(tk.tx, tk.ty, tk.bx, tk.by);
      tkGrad.addColorStop(0, touchAmt > 0.35 ? '#b99f8c' : '#7a6f6b');
      tkGrad.addColorStop(1, '#26232d');
      drawTaperedFinger(tk.bx, tk.by, tk.mx, tk.my, tk.tx, tk.ty, tk.w0, 7.6, tkGrad, 0.14 + touchAmt * 0.25);
    });

    // Draw active extended fingers reaching to glass rims
    h.fingers.forEach((f) => {
      const b = f.bowl;
      const tipX = b.x + b.rx * 0.52;
      const tipY = SPINDLE_Y + b.r * 0.85 + pullback;
      const midX = lerp(f.bx, tipX, 0.5) + f.curve;
      const midY = lerp(f.by, tipY, 0.52);

      const fg = c.createLinearGradient(tipX, tipY, f.bx, f.by);
      fg.addColorStop(0, touchAmt > 0.35 ? '#f5e4d4' : '#beada2');
      fg.addColorStop(0.35, touchAmt > 0.35 ? '#c8ad98' : '#857771');
      fg.addColorStop(1, touchAmt > 0.35 ? '#7c675d' : '#4d4648');

      drawTaperedFinger(f.bx, f.by, midX, midY, tipX, tipY, f.w0, f.w1, fg, 0.22 + touchAmt * 0.48);

      // Soft warm fingertip highlight pad
      c.fillStyle = touchAmt > 0.35 ? '#fff1e4' : '#cab9b0';
      c.beginPath();
      c.ellipse(tipX, tipY + 1, 6.2, 7.4, f.curve * 0.008, 0, Math.PI * 2);
      c.fill();

      // Glistening water meniscus droplet & contact halo on active touch!
      if (touchAmt > 0.35) {
        const mAlpha = smoothstep(0.35, 0.85, touchAmt);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = mAlpha * (0.58 + shimmerAmt * 0.38);
        c.drawImage(b.tint === 'gold' ? glowGold : glowIce, tipX - 42, tipY - 42, 84, 84);
        c.restore();

        c.fillStyle = `rgba(220, 248, 255, ${0.88 * mAlpha})`;
        c.beginPath();
        c.arc(tipX + 5, tipY - 5, 3.0, 0, Math.PI * 2);
        c.arc(tipX - 5, tipY - 1, 2.0, 0, Math.PI * 2);
        c.arc(tipX + 9, tipY + 1, 1.8, 0, Math.PI * 2);
        c.fill();
      }
    });

    // Unified organic forearm & back-of-hand silhouette (seamless blend over finger bases!)
    c.save();
    c.beginPath();
    c.moveTo(h.wristL, baseY);
    c.bezierCurveTo(
      h.wristL - 6,
      h.knuckleY + 66,
      h.palmTopL - 12,
      h.knuckleY + 28,
      h.palmTopL,
      h.knuckleY + 6
    );
    // Soft knuckle arch spanning smoothly into palmTopR
    c.quadraticCurveTo(
      (h.palmTopL + h.palmTopR) * 0.5,
      h.knuckleY - 16,
      h.palmTopR,
      h.knuckleY + 6
    );
    c.bezierCurveTo(
      h.palmTopR + 10,
      h.knuckleY + 28,
      h.wristR + 6,
      h.knuckleY + 66,
      h.wristR,
      baseY
    );
    c.closePath();
    c.fillStyle = bodyGrad;
    c.fill();

    // Subtle cool moonlight edge highlight tracing the curved back of hand
    c.strokeStyle = `rgba(176, 232, 255, ${0.14 + touchAmt * 0.28})`;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(h.palmTopL, h.knuckleY + 6);
    c.quadraticCurveTo(
      (h.palmTopL + h.palmTopR) * 0.5,
      h.knuckleY - 16,
      h.palmTopR,
      h.knuckleY + 6
    );
    c.stroke();
    c.restore();
  });
}

function drawShimmerParticles(c, shimmerAmt) {
  if (shimmerAmt <= 0.04) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < shimmerMotes.length; i++) {
    const m = shimmerMotes[i];
    const b = bowls[m.bowlIdx];
    const u = (m.phase + shimmerAmt * 1.1) % 1;
    const px = b.x + Math.sin(u * Math.PI * 3 + b.index) * m.driftX * (0.5 + u);
    const py = Math.max(242, SPINDLE_Y - b.r * 0.85 - u * m.height * shimmerAmt);
    // Keep upper-left lead text & callout label band cleanly legible
    if (px < 460 && py < 260) continue;
    if (px > 790 && px < 1070 && py < 252) continue;
    const alpha = Math.sin(u * Math.PI) * 0.72 * shimmerAmt;
    if (alpha <= 0.02) continue;
    c.fillStyle = m.kind === 0
      ? `rgba(255, 242, 198, ${alpha})`
      : m.kind === 1
        ? `rgba(154, 232, 255, ${alpha})`
        : `rgba(168, 255, 236, ${alpha})`;
    c.beginPath();
    c.arc(px, py, m.size * (0.7 + (1 - u) * 0.5), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawCallout(c, x, y, tx, ty, label, sub, alpha, align = 'center', color = '#9be0f9') {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = 1;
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
  const lx = align === 'left' ? tx + 8 : align === 'right' ? tx - 8 : tx;
  c.fillText(label, lx, ty - (sub ? 6 : 0));
  if (sub) {
    c.font = '500 10px "Inter Var", system-ui, sans-serif';
    c.fillStyle = 'rgba(241, 246, 252, 0.72)';
    c.fillText(sub, lx, ty + 8);
  }
  c.restore();
}

function render(progress) {
  const p = clamp(progress, 0, 1);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Subtle salon backdrop shift from still midnight indigo -> luminous cerulean shimmer
  const bgGrad = ctx.createRadialGradient(viewW * 0.56, viewH * 0.5, 40, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.78);
  bgGrad.addColorStop(0, p > 0.55 ? '#162b3d' : '#101b29');
  bgGrad.addColorStop(0.55, '#0b121d');
  bgGrad.addColorStop(1, '#06090f');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  const scale = Math.min(viewW / VW, viewH / VH);
  const ox = (viewW - VW * scale) * 0.5;
  const oy = (viewH - VH * scale) * 0.5;

  const touchAmt = smoothstep(0.12, 0.5, p);
  const shimmerAmt = smoothstep(0.55, 0.96, p);
  const spinAngle = p * Math.PI * 2 * 2.25;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // Soft behind-tier atmospheric radiance growing with harmonic bloom
  if (p > 0.1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = lerp(0.08, 0.45, shimmerAmt);
    ctx.drawImage(glowIce, 260, 170, 760, 460);
    if (shimmerAmt > 0.25) {
      ctx.globalAlpha = 0.28 * shimmerAmt;
      ctx.drawImage(glowGold, 500, 190, 560, 380);
    }
    ctx.restore();
  }

  drawMahoganyTrough(ctx, touchAmt, shimmerAmt);
  drawSpindleSupportsAndCrank(ctx, spinAngle, touchAmt, shimmerAmt);
  drawGlassBowls(ctx, spinAngle, touchAmt, shimmerAmt);
  drawShimmerParticles(ctx, shimmerAmt);
  drawMusicianHands(ctx, touchAmt, shimmerAmt);

  // Clean editorial callouts (never overlapping copy or readout)
  const c0Alpha = 1 - smoothstep(0.24, 0.42, p);
  const c1Alpha = smoothstep(0.32, 0.48, p) * (1 - smoothstep(0.68, 0.84, p));
  const c2Alpha = smoothstep(0.7, 0.9, p);

  drawCallout(ctx, 560, 292, 650, 232, 'NESTED LEAD-CRYSTAL TIER', '14 tuned hemispheres on brass spindle', c0Alpha, 'left', '#9be0f9');
  drawCallout(ctx, 1142, 330, 1086, 268, 'HAND CRANK', '0 RPM · ready to spin', c0Alpha, 'right', '#e8c47a');

  drawCallout(ctx, bowls[5].x + bowls[5].rx * 0.52, SPINDLE_Y + bowls[5].r * 0.85, bowls[5].x + 28, 250, 'WETTED RIM CONTACT', 'Meniscus friction excites F#4 · B4 · E5', c1Alpha, 'left', '#c8f2ff');

  drawCallout(ctx, 792, 272, 830, 224, 'HARMONIC SHIMMER BLOOM', '64 RPM · iridescent caustics & overtones', c2Alpha, 'left', '#f4dc9e');

  ctx.restore();
}

function updateHUD(progress) {
  const p = clamp(progress, 0, 1);
  railFill.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.3) {
    phaseLabel.textContent = '01 / Still Crystal';
    rpmVal.textContent = `${Math.round(lerp(0, 12, p / 0.3))} RPM`;
    chordVal.textContent = 'Silent';
    bloomVal.textContent = `${Math.round(p * 30)}%`;
    stateCaption.textContent = 'Bowls at rest · hands poised clear';
  } else if (p < 0.72) {
    phaseLabel.textContent = '02 / Rim Contact';
    rpmVal.textContent = `${Math.round(lerp(12, 36, (p - 0.3) / 0.42))} RPM`;
    chordVal.textContent = 'D4 · F#4 · B4';
    bloomVal.textContent = `${Math.round(lerp(15, 58, (p - 0.3) / 0.42))}%`;
    stateCaption.textContent = 'Wet fingertips kiss glass rims · nascent rings';
  } else {
    phaseLabel.textContent = '03 / Harmonic Bloom';
    rpmVal.textContent = `${Math.round(lerp(36, CONFIG.peakRpm, (p - 0.72) / 0.28))} RPM`;
    chordVal.textContent = 'D maj9';
    bloomVal.textContent = `${Math.round(lerp(58, 100, (p - 0.72) / 0.28))}%`;
    stateCaption.textContent = 'Spinning tier shimmers · full water-trough caustics';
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
