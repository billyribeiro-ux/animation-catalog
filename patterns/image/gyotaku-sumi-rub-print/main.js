import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const MAX_DPR = 1.5;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const phaseIndexEl = document.getElementById('phase-index');
const phaseNameEl = document.getElementById('phase-name');
const inkReadoutEl = document.getElementById('ink-readout');
const pressureReadoutEl = document.getElementById('pressure-readout');
const progressFillEl = document.getElementById('progress-fill');
const pctReadoutEl = document.getElementById('pct-readout');

const proxy = { p: 0 };
let viewW = 1280;
let viewH = 720;
let dpr = 1;
let fontsReady = false;

// Deterministic PRNG for mulberry fibers, ink tooth, and scale variance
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

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// Pre-generated warm kōzo washi paper texture canvas
const paperCanvas = document.createElement('canvas');
paperCanvas.width = 512;
paperCanvas.height = 512;
(function buildPaperTexture() {
  const pctx = paperCanvas.getContext('2d');
  const rng = mulberry32(4219);
  pctx.fillStyle = '#f4eee2';
  pctx.fillRect(0, 0, 512, 512);

  // Soft warm mottling
  for (let i = 0; i < 65; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 40 + rng() * 90;
    const grad = pctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = rng() > 0.5;
    grad.addColorStop(0, warm ? 'rgba(218, 202, 176, 0.14)' : 'rgba(255, 252, 244, 0.18)');
    grad.addColorStop(1, 'rgba(244, 238, 226, 0)');
    pctx.fillStyle = grad;
    pctx.beginPath();
    pctx.arc(x, y, r, 0, Math.PI * 2);
    pctx.fill();
  }

  // Long mulberry fibers
  for (let i = 0; i < 420; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const len = 10 + rng() * 34;
    const ang = rng() * Math.PI * 2;
    const bend = (rng() - 0.5) * 14;
    pctx.strokeStyle =
      rng() > 0.35
        ? `rgba(176, 158, 130, ${0.09 + rng() * 0.14})`
        : `rgba(255, 253, 246, ${0.22 + rng() * 0.2})`;
    pctx.lineWidth = 0.5 + rng() * 0.9;
    pctx.beginPath();
    pctx.moveTo(x, y);
    pctx.quadraticCurveTo(
      x + Math.cos(ang) * len * 0.5 - Math.sin(ang) * bend,
      y + Math.sin(ang) * len * 0.5 + Math.cos(ang) * bend,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len
    );
    pctx.stroke();
  }

  // Fine deckle grain specks
  for (let i = 0; i < 1800; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const s = 0.6 + rng() * 1.1;
    pctx.fillStyle = `rgba(92, 76, 56, ${0.03 + rng() * 0.06})`;
    pctx.fillRect(x, y, s, s);
  }
})();

// Pre-generated fish anatomy geometry in normalized coordinates (-1..1 width, center 0,0)
// Fish faces left (-x) toward the viewer's left margin, tail sweeps right (+x).
const FISH_SCALES = (function buildScales() {
  const rng = mulberry32(9901);
  const scales = [];
  for (let row = -5; row <= 5; row++) {
    for (let col = -12; col <= 15; col++) {
      const stagger = row % 2 === 0 ? 0 : 0.5;
      const sx = (col + stagger) * 26.5 - 12;
      const sy = row * 21.5;

      // Keep scales inside the body hull behind the gill cover (-178) and ahead of tail peduncle (252)
      if (sx < -166 || sx > 258) continue;
      const u = (sx + 340) / 600; // 0 snout -> 1 tail base
      const halfH = Math.sin(Math.pow(clamp(u, 0.02, 0.99), 0.72) * Math.PI) * 144 * (1 - 0.1 * u) + 12;
      const normY = sy / halfH;
      if (Math.abs(normY) > 0.87) continue;

      // Slight dorsal arch offset
      const archY = -Math.sin(u * Math.PI) * 14;
      const yPos = sy + archY;
      // Scale size tapers toward tail and belly
      const radius = lerp(17.5, 11.5, clamp((sx + 140) / 400)) * lerp(1.05, 0.82, Math.abs(normY));
      const jitter = (rng() - 0.5) * 0.12;
      // Progress threshold at which this scale lifts under the rubbing hand (head -> tail)
      const revealAt = clamp((sx + 190) / 490 + (rng() - 0.5) * 0.07, 0, 1);
      scales.push({ x: sx, y: yPos, r: radius, rot: jitter, revealAt, shade: 0.72 + rng() * 0.28, row, normY });
    }
  }
  return scales;
})();

function bodyHalfHeight(x) {
  // x runs from -350 (snout) to +275 (caudal peduncle)
  const u = clamp((x + 350) / 625, 0, 1);
  return Math.sin(Math.pow(u, 0.68) * Math.PI) * 148 + (1 - u * 0.5) * 12;
}

function traceFishBody(c) {
  c.beginPath();
  c.moveTo(-348, 8);
  // Forehead -> steep sea-bream dorsal arch -> peduncle
  c.bezierCurveTo(-332, -46, -276, -116, -162, -152);
  c.bezierCurveTo(-40, -184, 112, -158, 224, -68);
  c.bezierCurveTo(252, -46, 272, -40, 294, -44);
  // Tail peduncle edge
  c.lineTo(294, 40);
  // Lower peduncle -> rounded belly -> chin -> snout
  c.bezierCurveTo(266, 36, 240, 48, 200, 74);
  c.bezierCurveTo(96, 146, -64, 166, -192, 118);
  c.bezierCurveTo(-270, 88, -326, 48, -348, 8);
  c.closePath();
}

function drawFish(c, mode, opts = {}) {
  // mode: 'wet' | 'rubbing' | 'print' | 'spent'
  const finFlick = opts.finFlick || 0;
  const reveal = opts.reveal ?? 1; // 0..1 head-to-tail print reveal
  const inkAlpha = opts.alpha ?? 1;
  const isPrint = mode === 'print' || mode === 'rubbing';
  const isWet = mode === 'wet';
  const isSpent = mode === 'spent';

  c.save();
  c.globalAlpha = inkAlpha;

  const baseSumi = isSpent ? '72, 66, 60' : isWet ? '16, 14, 13' : '22, 20, 18';

  // Helper: reveal factor at fish-local x coordinate
  const visAt = (x) => {
    if (mode !== 'rubbing') return 1;
    const u = clamp((x + 370) / 860, 0, 1);
    return smoothstep(u - 0.16, u + 0.04, reveal);
  };

  // --- Caudal (forked tail) fin with dynamic flick ---
  c.save();
  c.translate(284, -2);
  c.rotate(finFlick * 0.12);
  const tailVis = mode === 'rubbing' ? visAt(360) : 1;
  if (tailVis > 0.01) {
    c.save();
    c.globalAlpha *= tailVis;
    // Soft webbing silhouette
    c.beginPath();
    c.moveTo(0, -40);
    c.quadraticCurveTo(108, -96, 206, -138 + finFlick * 14);
    c.quadraticCurveTo(160, -48, 130, -2);
    c.quadraticCurveTo(166, 46, 210, 132 + finFlick * 18);
    c.quadraticCurveTo(102, 86, 0, 38);
    c.closePath();
    c.fillStyle = isWet
      ? 'rgba(18, 16, 15, 0.88)'
      : isSpent
        ? 'rgba(72, 66, 60, 0.24)'
        : 'rgba(26, 23, 20, 0.19)';
    c.fill();

    // Individual radiating fin rays (dry-brush tips for print!)
    const rayCount = 24;
    for (let i = 0; i < rayCount; i++) {
      const t = i / (rayCount - 1);
      const a = lerp(-0.68, 0.66, t);
      const forkPull = 1 - 0.36 * Math.exp(-Math.pow((t - 0.5) * 4.5, 2));
      const len = (182 + Math.sin(t * Math.PI) * 32) * forkPull;
      const sx = 6;
      const sy = lerp(-34, 34, t);
      const ex = sx + Math.cos(a) * len;
      const ey = sy + Math.sin(a) * len + finFlick * lerp(14, 18, t);
      const mx = sx + Math.cos(a) * len * 0.52;
      const my = sy + Math.sin(a) * len * 0.52 + (t - 0.5) * -10;

      c.strokeStyle = `rgba(${baseSumi}, ${isSpent ? 0.34 : isWet ? 0.94 : 0.78 + (i % 3) * 0.06})`;
      c.lineWidth = isWet ? 3.2 - Math.abs(t - 0.5) * 1.4 : 2.3 + (i % 2) * 0.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sx, sy);
      c.quadraticCurveTo(mx, my, ex, ey);
      c.stroke();

      // Secondary dry-brush hair splits on print
      if (isPrint && i % 2 === 0) {
        c.strokeStyle = `rgba(${baseSumi}, 0.28)`;
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(mx, my);
        c.lineTo(ex + 6, ey + (t < 0.5 ? -5 : 5));
        c.stroke();
      }
    }
    c.restore();
  }
  c.restore();

  // --- Spiny Dorsal Fin ---
  const dorsalSpines = 19;
  for (let i = 0; i < dorsalSpines; i++) {
    const t = i / (dorsalSpines - 1);
    const bx = lerp(-154, 198, t);
    const v = mode === 'rubbing' ? visAt(bx) : 1;
    if (v <= 0.01) continue;
    const by = -Math.sin(Math.pow((bx + 350) / 625, 0.68) * Math.PI) * 144 - 16;
    const h = i < 11 ? lerp(76, 86, i / 11) : lerp(82, 34, (i - 11) / 8);
    const angle = lerp(-1.26, -0.58, t) + finFlick * 0.05;
    const ex = bx + Math.cos(angle) * h;
    const ey = by + Math.sin(angle) * h;

    c.save();
    c.globalAlpha *= v;
    // Webbing membrane between adjacent spines
    if (i < dorsalSpines - 1) {
      const nt = (i + 1) / (dorsalSpines - 1);
      const nbx = lerp(-154, 198, nt);
      const nby = -Math.sin(Math.pow((nbx + 350) / 625, 0.68) * Math.PI) * 144 - 16;
      const nh = i + 1 < 11 ? lerp(76, 86, (i + 1) / 11) : lerp(82, 34, (i + 1 - 11) / 8);
      const nAng = lerp(-1.26, -0.58, nt) + finFlick * 0.05;
      c.fillStyle = isWet
        ? 'rgba(18, 16, 14, 0.64)'
        : isSpent
          ? 'rgba(72, 66, 60, 0.14)'
          : 'rgba(28, 25, 22, 0.24)';
      c.beginPath();
      c.moveTo(bx, by + 6);
      c.lineTo(ex, ey);
      c.quadraticCurveTo((ex + nbx + Math.cos(nAng) * nh) * 0.5, (ey + nby + Math.sin(nAng) * nh) * 0.5 + 10, nbx + Math.cos(nAng) * nh, nby + Math.sin(nAng) * nh);
      c.lineTo(nbx, nby + 6);
      c.closePath();
      c.fill();
    }

    c.strokeStyle = `rgba(${baseSumi}, ${isSpent ? 0.36 : 0.88})`;
    c.lineWidth = i < 10 ? 3.1 : 2.1;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(bx, by + 8);
    c.quadraticCurveTo(bx + Math.cos(angle) * h * 0.5 - 3, by + Math.sin(angle) * h * 0.5 - 4, ex, ey);
    c.stroke();
    c.restore();
  }

  // --- Anal Fin ---
  const analRays = 11;
  for (let i = 0; i < analRays; i++) {
    const t = i / (analRays - 1);
    const bx = lerp(52, 186, t);
    const v = mode === 'rubbing' ? visAt(bx) : 1;
    if (v <= 0.01) continue;
    const by = lerp(136, 76, t);
    const len = lerp(54, 24, t);
    const ang = lerp(1.06, 0.72, t) - finFlick * 0.04;
    c.save();
    c.globalAlpha *= v;
    c.strokeStyle = `rgba(${baseSumi}, ${isSpent ? 0.3 : 0.76})`;
    c.lineWidth = i < 3 ? 2.8 : 1.9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(bx, by - 4);
    c.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
    c.stroke();
    c.restore();
  }

  // --- Pelvic Fin ---
  c.save();
  const pelvVis = mode === 'rubbing' ? visAt(-70) : 1;
  c.globalAlpha *= pelvVis;
  c.translate(-118, 126);
  c.rotate(-0.18 - finFlick * 0.06);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const a = lerp(0.5, 1.05, t);
    const len = lerp(88, 42, t);
    c.strokeStyle = `rgba(${baseSumi}, ${isSpent ? 0.28 : 0.78})`;
    c.lineWidth = i === 0 ? 3.2 : 1.9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5 + 8, Math.cos(a) * len, Math.sin(a) * len);
    c.stroke();
  }
  c.restore();

  // --- Main Fish Body ---
  c.save();
  traceFishBody(c);
  if (mode === 'rubbing') {
    // Soft head-to-tail reveal clip on the paper contact side
    const clipX = lerp(-390, 490, reveal);
    const bodyGrad = c.createLinearGradient(clipX - 110, 0, clipX + 26, 0);
    bodyGrad.addColorStop(0, 'rgba(22, 20, 18, 0.90)');
    bodyGrad.addColorStop(0.55, 'rgba(28, 25, 22, 0.54)');
    bodyGrad.addColorStop(1, 'rgba(28, 25, 22, 0)');
    c.fillStyle = bodyGrad;
    c.fill();
  } else if (isWet) {
    const wetGrad = c.createLinearGradient(0, -172, 0, 152);
    wetGrad.addColorStop(0, '#0e0d0c');
    wetGrad.addColorStop(0.45, '#191614');
    wetGrad.addColorStop(0.76, '#272320');
    wetGrad.addColorStop(1, '#39332d');
    c.fillStyle = wetGrad;
    c.fill();

    // Wet specular sheen on the freshly inked fish body
    const sheen = c.createLinearGradient(-220, -140, 160, 40);
    sheen.addColorStop(0, 'rgba(255, 250, 240, 0.14)');
    sheen.addColorStop(0.35, 'rgba(255, 250, 240, 0.24)');
    sheen.addColorStop(0.58, 'rgba(255, 250, 240, 0.04)');
    sheen.addColorStop(1, 'rgba(255, 250, 240, 0)');
    c.fillStyle = sheen;
    c.fill();
  } else if (isSpent) {
    const spentGrad = c.createLinearGradient(0, -172, 0, 152);
    spentGrad.addColorStop(0, 'rgba(84, 77, 70, 0.36)');
    spentGrad.addColorStop(0.55, 'rgba(104, 96, 86, 0.24)');
    spentGrad.addColorStop(1, 'rgba(128, 118, 106, 0.14)');
    c.fillStyle = spentGrad;
    c.fill();
  } else {
    // Classic gyotaku archival matte sumi gradient: deep dorsal -> lighter belly tooth
    const printGrad = c.createLinearGradient(0, -172, 0, 154);
    printGrad.addColorStop(0, 'rgba(18, 16, 15, 0.94)');
    printGrad.addColorStop(0.42, 'rgba(24, 22, 20, 0.88)');
    printGrad.addColorStop(0.76, 'rgba(38, 35, 31, 0.66)');
    printGrad.addColorStop(1, 'rgba(56, 51, 45, 0.34)');
    c.fillStyle = printGrad;
    c.fill();
  }

  // --- Scale-by-scale texture clipped inside body ---
  c.clip();
  for (let i = 0; i < FISH_SCALES.length; i++) {
    const s = FISH_SCALES[i];
    const sVis = mode === 'rubbing' ? smoothstep(s.revealAt - 0.08, s.revealAt + 0.06, reveal) : 1;
    if (sVis <= 0.02) continue;

    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.rot);
    if (isWet) {
      // Dark embossed wet scales catching faint warm studio glint on the ridge
      c.strokeStyle = `rgba(255, 248, 236, ${0.14 * s.shade})`;
      c.lineWidth = 1.15;
      c.beginPath();
      c.arc(0, 0, s.r, -Math.PI * 0.42, Math.PI * 0.42);
      c.stroke();

      c.strokeStyle = `rgba(5, 4, 4, ${0.62 * s.shade})`;
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(2, 0, s.r * 0.94, -Math.PI * 0.44, Math.PI * 0.44);
      c.stroke();
    } else if (isSpent) {
      c.strokeStyle = `rgba(232, 223, 208, ${0.26 * s.shade})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(0, 0, s.r, -Math.PI * 0.44, Math.PI * 0.44);
      c.stroke();
    } else {
      // Print / Rubbing: authentic negative-space crescent separation between black inked scales!
      c.strokeStyle = `rgba(245, 239, 227, ${0.78 * sVis * s.shade})`;
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(0, 0, s.r, -Math.PI * 0.43, Math.PI * 0.43);
      c.stroke();

      // Thick dark ink lip right inside the scale rim
      c.strokeStyle = `rgba(14, 12, 11, ${0.88 * sVis})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(-1.8, 0, s.r * 0.96, -Math.PI * 0.39, Math.PI * 0.39);
      c.stroke();
    }
    c.restore();
  }

  // Subtle lateral line dotted arc
  const latVis = mode === 'rubbing' ? smoothstep(0.08, 0.72, reveal) : 1;
  if (latVis > 0.04) {
    c.strokeStyle = isWet ? 'rgba(255, 248, 236, 0.16)' : `rgba(245, 239, 227, ${0.46 * latVis})`;
    c.lineWidth = 2.0;
    c.setLineDash([4, 7]);
    c.beginPath();
    c.moveTo(-175, -24);
    c.bezierCurveTo(-50, -82, 110, -70, 286, -4);
    c.stroke();
    c.setLineDash([]);
  }

  // Negative-space operculum (gill cover) crease
  const gillVis = mode === 'rubbing' ? visAt(-175) : 1;
  if (gillVis > 0.02) {
    c.strokeStyle = isWet
      ? 'rgba(255, 248, 236, 0.24)'
      : `rgba(245, 239, 227, ${0.86 * gillVis})`;
    c.lineWidth = isWet ? 2.4 : 4.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-188, -108);
    c.bezierCurveTo(-150, -40, -148, 42, -206, 108);
    c.stroke();

    // Inner pre-opercle curve
    c.lineWidth = isWet ? 1.4 : 2.6;
    c.beginPath();
    c.moveTo(-228, -56);
    c.bezierCurveTo(-206, -4, -214, 48, -248, 86);
    c.stroke();
  }

  // Subtle un-inked negative-space belly wash on print
  if (!isWet && !isSpent) {
    const bellyWash = c.createRadialGradient(-20, 128, 12, -20, 128, 210);
    bellyWash.addColorStop(0, 'rgba(245, 239, 227, 0.42)');
    bellyWash.addColorStop(1, 'rgba(245, 239, 227, 0)');
    c.fillStyle = bellyWash;
    c.fillRect(-360, -190, 680, 380);
  }
  c.restore();

  // Crisp silhouette edge line for definition
  traceFishBody(c);
  c.strokeStyle = isSpent
    ? 'rgba(72, 66, 60, 0.28)'
    : isWet
      ? 'rgba(12, 10, 9, 0.92)'
      : `rgba(20, 18, 16, ${mode === 'rubbing' ? 0.5 * reveal : 0.72})`;
  c.lineWidth = isWet ? 1.8 : 1.2;
  c.stroke();

  // --- Pectoral Fin (raised slightly above the flank with delicate flick) ---
  c.save();
  const pecVis = mode === 'rubbing' ? visAt(-120) : 1;
  c.globalAlpha *= pecVis;
  c.translate(-156, 36);
  c.rotate(-0.14 + finFlick * 0.16);
  c.beginPath();
  c.moveTo(0, -12);
  c.quadraticCurveTo(96, -34, 178, 14);
  c.quadraticCurveTo(106, 52, 0, 22);
  c.closePath();
  c.fillStyle = isWet
    ? 'rgba(16, 14, 13, 0.78)'
    : isSpent
      ? 'rgba(72, 66, 60, 0.18)'
      : 'rgba(24, 21, 19, 0.34)';
  c.fill();

  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const ex = lerp(172, 106, t);
    const ey = lerp(-2 + t * 28, 38, t);
    c.strokeStyle = isWet
      ? `rgba(255, 248, 236, ${0.22 - t * 0.1})`
      : `rgba(${baseSumi}, ${isSpent ? 0.3 : 0.85 - t * 0.22})`;
    c.lineWidth = i === 0 ? 2.6 : 1.5;
    c.beginPath();
    c.moveTo(2, lerp(-8, 16, t));
    c.quadraticCurveTo(ex * 0.5, lerp(-14, 22, t), ex, ey);
    c.stroke();
  }
  c.restore();

  // --- Expressive Mouth & Eye ---
  const headVis = mode === 'rubbing' ? visAt(-285) : 1;
  if (headVis > 0.02) {
    c.save();
    c.globalAlpha *= headVis;

    // Mouth crease
    c.strokeStyle = isWet ? 'rgba(255, 248, 236, 0.24)' : 'rgba(245, 239, 227, 0.82)';
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-346, 12);
    c.quadraticCurveTo(-318, 24, -296, 36);
    c.stroke();

    // Eye socket ring (left blank in classic gyotaku, wet bead on fresh specimen)
    const ex = -268;
    const ey = -34;
    if (isWet) {
      c.fillStyle = '#070606';
      c.beginPath();
      c.arc(ex, ey, 22, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(214, 200, 178, 0.38)';
      c.lineWidth = 2.4;
      c.stroke();
      // Wet specular highlight
      c.fillStyle = 'rgba(255, 250, 240, 0.72)';
      c.beginPath();
      c.ellipse(ex - 7, ey - 8, 7, 4.5, -0.5, 0, Math.PI * 2);
      c.fill();
    } else if (isSpent) {
      c.fillStyle = '#d4c8b4';
      c.beginPath();
      c.arc(ex, ey, 21, 0, Math.PI * 2);
      c.fill();
    } else {
      // Classic un-inked blank ring with hand-painted ink pupil dot on final print
      c.fillStyle = '#f4eee2';
      c.beginPath();
      c.arc(ex, ey, 23, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(22, 20, 18, 0.88)';
      c.lineWidth = 3.2;
      c.stroke();
      // Hand-dotted pupil once lifted
      if (mode === 'print') {
        const dotAlpha = opts.eyeDot ?? 1;
        c.fillStyle = `rgba(18, 16, 15, ${0.92 * dotAlpha})`;
        c.beginPath();
        c.arc(ex - 1, ey - 1, 10.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = `rgba(244, 238, 226, ${0.88 * dotAlpha})`;
        c.beginPath();
        c.arc(ex - 4, ey - 4, 2.8, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }

  c.restore();
}

// Draw the studio brush & inkstone prop on the left lower margin during wet/rubbing phases
function drawInkProps(c, w, h, alpha) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;

  const baseX = Math.max(66, w * 0.08);
  const baseY = h * 0.83;

  // Slate sumi inkstone (suzuri)
  c.save();
  c.translate(baseX, baseY);
  c.rotate(-0.18);
  c.shadowColor = 'rgba(24, 18, 12, 0.22)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 8;
  c.fillStyle = '#262422';
  c.beginPath();
  c.roundRect(-48, -28, 96, 56, 8);
  c.fill();
  c.shadowColor = 'transparent';
  // Pool of wet glossy sumi ink
  c.fillStyle = '#0e0d0c';
  c.beginPath();
  c.roundRect(-34, -18, 62, 36, 12);
  c.fill();
  c.strokeStyle = 'rgba(255, 248, 232, 0.24)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(-14, -4, 12, Math.PI * 1.05, Math.PI * 1.55);
  c.stroke();
  c.restore();

  // Bamboo fude brush resting beside the inkstone
  c.save();
  c.translate(baseX + 108, baseY + 12);
  c.rotate(-0.42);
  c.shadowColor = 'rgba(24, 18, 12, 0.18)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 5;
  // Bamboo shaft
  const shaftGrad = c.createLinearGradient(-75, -5, -75, 5);
  shaftGrad.addColorStop(0, '#c8ab7c');
  shaftGrad.addColorStop(0.5, '#a88959');
  shaftGrad.addColorStop(1, '#785e3a');
  c.fillStyle = shaftGrad;
  c.beginPath();
  c.roundRect(-84, -4.5, 134, 9, 4);
  c.fill();
  c.shadowColor = 'transparent';
  // Ferrule collar
  c.fillStyle = '#23201c';
  c.fillRect(46, -5.2, 12, 10.4);
  // Sumi-soaked bristle tip
  c.fillStyle = '#141210';
  c.beginPath();
  c.moveTo(58, -5.5);
  c.quadraticCurveTo(80, -8, 96, 0);
  c.quadraticCurveTo(80, 8, 58, 5.5);
  c.closePath();
  c.fill();
  c.restore();

  c.restore();
}

// Draw minimalist editorial rubbing palm with concentric pressure rings
function drawRubbingPalm(c, x, y, pressure, alpha) {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.globalAlpha = alpha;

  // Concentric tactile pressure waves pulsing across the washi
  for (let i = 0; i < 3; i++) {
    const r = 46 + i * 32 + pressure * 18;
    c.strokeStyle = `rgba(184, 53, 36, ${(0.28 - i * 0.08) * (0.65 + pressure * 0.35)})`;
    c.lineWidth = i === 0 ? 1.8 : 1.0;
    c.setLineDash(i === 2 ? [4, 6] : []);
    c.beginPath();
    c.ellipse(0, 12, r * 1.15, r * 0.78, -0.18, 0, Math.PI * 2);
    c.stroke();
  }
  c.setLineDash([]);

  // Contact shadow right beneath the palm heel pressing into the paper
  const contact = c.createRadialGradient(0, 14, 10, 0, 14, 98);
  contact.addColorStop(0, 'rgba(30, 24, 18, 0.24)');
  contact.addColorStop(0.55, 'rgba(30, 24, 18, 0.09)');
  contact.addColorStop(1, 'rgba(30, 24, 18, 0)');
  c.fillStyle = contact;
  c.beginPath();
  c.arc(0, 14, 98, 0, Math.PI * 2);
  c.fill();

  // Elegant drawn hand pressing gently down onto the fish scales (ink-and-ochre wash)
  c.save();
  c.rotate(-0.24);
  c.translate(-8, -6);

  // Soft wrist sleeve tapering and fading gracefully away from the palm
  const sleeveGrad = c.createLinearGradient(0, 48, 92, 165);
  sleeveGrad.addColorStop(0, 'rgba(46, 41, 36, 0.85)');
  sleeveGrad.addColorStop(0.55, 'rgba(46, 41, 36, 0.48)');
  sleeveGrad.addColorStop(1, 'rgba(46, 41, 36, 0)');
  c.fillStyle = sleeveGrad;
  c.beginPath();
  c.moveTo(-16, 60);
  c.lineTo(44, 52);
  c.lineTo(106, 178);
  c.lineTo(22, 198);
  c.closePath();
  c.fill();

  // Warm parchment-toned palm silhouette
  c.fillStyle = '#e7ccb2';
  c.strokeStyle = 'rgba(42, 33, 25, 0.85)';
  c.lineWidth = 2.0;
  c.lineJoin = 'round';
  c.lineCap = 'round';

  c.beginPath();
  // Wrist -> heel -> outer pinky -> fingers pressing flat
  c.moveTo(-12, 74);
  c.bezierCurveTo(-36, 52, -46, 18, -42, -16);
  // Thumb pressed out left
  c.bezierCurveTo(-68, -6, -86, -24, -74, -44);
  c.bezierCurveTo(-64, -56, -44, -42, -30, -32);
  // Index finger
  c.lineTo(-34, -92);
  c.quadraticCurveTo(-32, -110, -18, -108);
  c.quadraticCurveTo(-8, -106, -8, -88);
  c.lineTo(-6, -40);
  // Middle finger
  c.lineTo(-4, -104);
  c.quadraticCurveTo(-2, -122, 12, -120);
  c.quadraticCurveTo(22, -118, 22, -100);
  c.lineTo(22, -40);
  // Ring finger
  c.lineTo(26, -96);
  c.quadraticCurveTo(28, -112, 40, -110);
  c.quadraticCurveTo(50, -108, 48, -90);
  c.lineTo(44, -36);
  // Pinky
  c.lineTo(52, -74);
  c.quadraticCurveTo(56, -88, 66, -84);
  c.quadraticCurveTo(75, -80, 72, -62);
  c.lineTo(62, -4);
  c.bezierCurveTo(60, 26, 50, 48, 40, 62);
  c.closePath();
  c.fill();
  c.stroke();

  // Delicate knuckle/pressure shading contours
  c.strokeStyle = 'rgba(130, 88, 62, 0.42)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-24, -84);
  c.lineTo(-14, -84);
  c.moveTo(4, -96);
  c.lineTo(14, -96);
  c.moveTo(32, -88);
  c.lineTo(42, -88);
  c.moveTo(54, -64);
  c.lineTo(64, -62);
  c.moveTo(-18, 12);
  c.quadraticCurveTo(10, -4, 38, 14);
  c.stroke();

  c.restore();
  c.restore();
}

// Traditional vermilion hanko artist stamp on the lifted print
function drawHankoSeal(c, x, y, alpha) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y);
  c.rotate(0.03);

  c.fillStyle = '#b83524';
  c.beginPath();
  c.roundRect(-22, -22, 44, 44, 4);
  c.fill();

  // Carved seal inner lines
  c.strokeStyle = '#f4eee2';
  c.lineWidth = 2.4;
  c.strokeRect(-16, -16, 32, 32);

  // Stylized geometric seal glyph (inspired by 魚 / gyotaku seal carving)
  c.beginPath();
  c.moveTo(-8, -9);
  c.lineTo(8, -9);
  c.moveTo(0, -9);
  c.lineTo(0, 9);
  c.moveTo(-10, -1);
  c.lineTo(10, -1);
  c.moveTo(-8, 7);
  c.lineTo(8, 7);
  c.moveTo(-9, -4);
  c.lineTo(-9, 10);
  c.moveTo(9, -4);
  c.lineTo(9, 10);
  c.stroke();

  c.restore();
}

// Draw a deckle-edged translucent or archival washi sheet
function drawWashiSheet(c, x, y, w, h, alpha, shadowStrength, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);

  if (shadowStrength > 0.01) {
    c.shadowColor = `rgba(38, 28, 18, ${0.24 * shadowStrength})`;
    c.shadowBlur = 22 + shadowStrength * 26;
    c.shadowOffsetY = 8 + shadowStrength * 14;
    c.shadowOffsetX = shadowStrength * 6;
  }

  // Softly irregular deckle rectangle
  c.beginPath();
  c.moveTo(-w * 0.5, -h * 0.5);
  c.lineTo(w * 0.5, -h * 0.5);
  c.lineTo(w * 0.5, h * 0.5);
  c.lineTo(-w * 0.5, h * 0.5);
  c.closePath();

  c.globalAlpha = alpha;
  const pat = c.createPattern(paperCanvas, 'repeat');
  c.fillStyle = pat || '#f4eee2';
  c.fill();

  c.shadowColor = 'transparent';
  c.strokeStyle = `rgba(110, 94, 72, ${0.24 * alpha})`;
  c.lineWidth = 1.2;
  c.stroke();

  // Inner subtle mounting rule on the sheet
  c.strokeStyle = `rgba(23, 21, 19, ${0.08 * alpha})`;
  c.lineWidth = 1;
  c.strokeRect(-w * 0.5 + 16, -h * 0.5 + 16, w - 32, h - 32);

  c.restore();
}

function updateHUD(p) {
  const pct = Math.round(p * 100);
  progressFillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  pctReadoutEl.textContent = `${String(pct).padStart(2, '0')}%`;

  const rub = smoothstep(0.18, 0.80, p);
  const transferPct = Math.round(rub * 100);

  if (p < 0.25) {
    phaseIndexEl.textContent = 'Phase 01 / 03';
    phaseNameEl.textContent = 'Inked Specimen';
    inkReadoutEl.textContent = '0% · Wet Sumi';
    pressureReadoutEl.textContent = 'Standby';
  } else if (p < 0.78) {
    phaseIndexEl.textContent = 'Phase 02 / 03';
    phaseNameEl.textContent = 'Palm Rubbing';
    inkReadoutEl.textContent = `${transferPct}% · Transferring`;
    pressureReadoutEl.textContent = 'Active · 1.8 kgf';
  } else {
    phaseIndexEl.textContent = 'Phase 03 / 03';
    phaseNameEl.textContent = 'Lifted Ghost Print';
    inkReadoutEl.textContent = '100% · Archival';
    pressureReadoutEl.textContent = 'Released';
  }
}

function render() {
  const p = clamp(proxy.p);
  const w = viewW;
  const h = viewH;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Warm studio paper table surface
  const bgPat = ctx.createPattern(paperCanvas, 'repeat');
  ctx.fillStyle = bgPat || '#e8dfd0';
  ctx.fillRect(0, 0, w, h);

  // Soft warm table vignette & top lighting gradient
  const tableGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.12, w * 0.5, h * 0.5, w * 0.78);
  tableGrad.addColorStop(0, 'rgba(232, 223, 208, 0.18)');
  tableGrad.addColorStop(1, 'rgba(176, 158, 132, 0.52)');
  ctx.fillStyle = tableGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle cedar/linen cutting mat frame beneath the specimen
  const matW = Math.min(w * 0.84, 1020);
  const matH = Math.min(h * 0.58, 416);
  const matX = (w - matW) * 0.5;
  const matY = h * 0.56 - matH * 0.5;

  ctx.fillStyle = 'rgba(182, 166, 142, 0.32)';
  ctx.beginPath();
  ctx.roundRect(matX, matY, matW, matH, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 78, 60, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Registration corner crop marks on the mat
  const mark = 16;
  ctx.strokeStyle = 'rgba(23, 21, 19, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(matX - 10, matY + mark); ctx.lineTo(matX - 10, matY - 10); ctx.lineTo(matX + mark, matY - 10);
  ctx.moveTo(matX + matW - mark, matY - 10); ctx.lineTo(matX + matW + 10, matY - 10); ctx.lineTo(matX + matW + 10, matY + mark);
  ctx.moveTo(matX - 10, matY + matH - mark); ctx.lineTo(matX - 10, matY + matH + 10); ctx.lineTo(matX + mark, matY + matH + 10);
  ctx.moveTo(matX + matW - mark, matY + matH + 10); ctx.lineTo(matX + matW + 10, matY + matH + 10); ctx.lineTo(matX + matW + 10, matY + matH - mark);
  ctx.stroke();

  // Common specimen geometry (kept comfortably inside the mat & lifted sheet rule)
  const scale = Math.min((matW * 0.66) / 860, (matH * 0.66) / 360);
  const fishCX = w * 0.5 - 12 * scale;
  const fishCY = h * 0.565;

  // Phase interpolation curves
  const layT = smoothstep(0.08, 0.28, p); // washi descends over fish
  const rubT = smoothstep(0.24, 0.76, p); // rubbing sweeps snout -> tail
  const liftT = smoothstep(0.72, 1.0, p); // finished print lifts off specimen
  const finFlick = Math.sin(p * Math.PI * 5) * (0.28 + 0.72 * Math.sin(p * Math.PI));

  // Studio brush & inkstone fade smoothly as sheet covers & lifts
  drawInkProps(ctx, w, h, 1 - smoothstep(0.32, 0.72, p));

  // --- Layer 1: Physical fish specimen on the mat ---
  ctx.save();
  // When the finished print lifts upward-left, the spent specimen peeks visibly downward-right
  const spentShiftX = liftT * (w * 0.085);
  const spentShiftY = liftT * (h * 0.068);
  ctx.translate(fishCX + spentShiftX, fishCY + spentShiftY);
  ctx.scale(scale, scale);

  // Soft grounded shadow under the physical fish
  ctx.save();
  ctx.shadowColor = 'rgba(26, 20, 14, 0.26)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 12;
  traceFishBody(ctx);
  ctx.fillStyle = liftT > 0.3 ? 'rgba(90, 82, 72, 0.14)' : 'rgba(20, 18, 16, 0.2)';
  ctx.fill();
  ctx.restore();

  const specimenMode = p < 0.72 ? 'wet' : 'spent';
  const specimenAlpha = lerp(1, 0.56, liftT);
  drawFish(ctx, specimenMode, { finFlick, alpha: specimenAlpha });
  ctx.restore();

  // Subtle spent-fish annotation when lifted
  if (liftT > 0.45 && fontsReady) {
    ctx.save();
    ctx.globalAlpha = smoothstep(0.45, 0.85, liftT) * 0.78;
    ctx.font = '600 10px "Inter Var", sans-serif';
    ctx.fillStyle = '#5e5549';
    ctx.textAlign = 'right';
    ctx.fillText('SPENT SPECIMEN', matX + matW - 14, matY + matH - 12);
    ctx.restore();
  }

  // --- Layer 2: Kōzo Washi Sheet (lays flat -> lifts into gallery relief) ---
  const sheetW = matW * lerp(0.95, 0.90, liftT);
  const sheetH = matH * lerp(0.97, 0.94, liftT);
  const sheetY = lerp(-sheetH * 0.55, fishCY - 6, layT) - liftT * (h * 0.024);
  const sheetX = w * 0.5 - liftT * (w * 0.032);
  const sheetRot = lerp(0.014, 0, layT) - liftT * 0.018;
  // Translucent while rubbing so the fish silhouette peeks through, opaque archival paper once lifted
  const sheetAlpha = lerp(0.76, 0.985, liftT);

  if (layT > 0.01) {
    drawWashiSheet(ctx, sheetX, sheetY, sheetW, sheetH, sheetAlpha, lerp(0.2, 1.0, liftT), sheetRot);

    ctx.save();
    ctx.translate(sheetX, sheetY);
    ctx.rotate(sheetRot);

    // Impression drawn on the washi sheet itself
    const printScale = scale * lerp(1, 0.92, liftT);
    ctx.save();
    ctx.translate(-12 * printScale, 12);
    ctx.scale(printScale, printScale);

    if (liftT > 0.04) {
      drawFish(ctx, 'print', {
        finFlick: finFlick * (1 - liftT),
        alpha: 0.96,
        eyeDot: smoothstep(0.78, 0.95, p),
      });
    } else {
      // During palm contact: crisp black scales emerge progressively behind the rubbing palm!
      drawFish(ctx, 'rubbing', {
        finFlick,
        reveal: clamp(0.14 + rubT * 0.88, 0, 1),
        alpha: 0.94,
      });
    }
    ctx.restore();

    // Vertical calligraphy caption & vermilion hanko seal reveal as print lifts
    const sealAlpha = smoothstep(0.72, 0.94, p);
    if (sealAlpha > 0.02) {
      drawHankoSeal(ctx, sheetW * 0.5 - 64, sheetH * 0.5 - 58, sealAlpha);
      if (fontsReady) {
        ctx.save();
        ctx.globalAlpha = sealAlpha * 0.82;
        ctx.fillStyle = '#1d1a17';
        ctx.font = '600 13px "Lora Var", serif';
        ctx.textAlign = 'left';
        ctx.fillText('Pagrus major — Sea Bream', -sheetW * 0.5 + 34, sheetH * 0.5 - 62);
        ctx.fillStyle = '#5e5549';
        ctx.font = '500 10.5px "Inter Var", sans-serif';
        ctx.fillText('Sumi ink on kōzo washi · Impression I', -sheetW * 0.5 + 34, sheetH * 0.5 - 42);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // --- Layer 3: Rubbing Palm sweeps smoothly across the fish body during Phase II ---
  const palmEnter = smoothstep(0.18, 0.30, p);
  const palmExit = 1 - smoothstep(0.72, 0.84, p);
  const palmAlpha = palmEnter * palmExit;
  if (palmAlpha > 0.01) {
    const palmX = fishCX + lerp(-285, 315, rubT) * scale;
    const palmY = fishCY + Math.sin(rubT * Math.PI * 3) * 34 * scale - 10;
    const pressure = 0.5 + 0.5 * Math.sin(rubT * Math.PI * 6);
    drawRubbingPalm(ctx, palmX, palmY, pressure, palmAlpha);
  }

  // Subtle top-corner editorial rule line on paper edge
  if (p < 0.25 && fontsReady) {
    ctx.save();
    ctx.globalAlpha = 1 - smoothstep(0.12, 0.25, p);
    ctx.font = '600 10px "Inter Var", sans-serif';
    ctx.fillStyle = '#5e5549';
    ctx.textAlign = 'center';
    ctx.fillText('FRESHLY INKED ON BOARD · SCROLL TO PRESS WASHI', w * 0.5, matY + matH - 12);
    ctx.restore();
  }

  ctx.restore();
  updateHUD(p);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  render();
}

window.addEventListener('resize', resize);

// Immediate first paint so frame 0 is never blank
resize();

// Load fonts cleanly for canvas typography
Promise.all([
  document.fonts.load('600 13px "Lora Var"'),
  document.fonts.load('600 10px "Inter Var"'),
]).then(() => {
  fontsReady = true;
  render();
}).catch(() => {
  fontsReady = true;
  render();
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  proxy.p = 1;
  render();
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: render,
  });
}
