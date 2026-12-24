import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.55,
  baseTally: 147,
};

const el = {
  canvas: document.getElementById('wellCanvas'),
  depthVal: document.getElementById('depthVal'),
  tallyVal: document.getElementById('tallyVal'),
  stateVal: document.getElementById('stateVal'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  railFill: document.getElementById('railFill'),
  lbl0: document.getElementById('lbl0'),
  lbl1: document.getElementById('lbl1'),
  lbl2: document.getElementById('lbl2'),
};

const ctx = el.canvas.getContext('2d');
const W = 820;
const H = 620;

// Well architectural geometry
const CX = 410;
const RIM_Y = 266;
const WATER_Y = 272;
const INNER_RX = 222;
const INNER_RY = 40;
const OUTER_RX = 276;
const OUTER_RY = 56;
const SHAFT_TOP = 272;
const SHAFT_BOT = 562;

// Deterministic PRNG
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

// Precompute mossy stone blocks on cutaway walls
const rand = mulberry32(9021);
const LEFT_STONES = [];
const RIGHT_STONES = [];
const ROWS = 9;
for (let r = 0; r < ROWS; r++) {
  const y = SHAFT_TOP + 2 + r * 32;
  LEFT_STONES.push({
    x: CX - OUTER_RX + 6,
    y,
    w: OUTER_RX - INNER_RX - 10,
    h: 29,
    tone: 56 + rand() * 24,
    moss: rand() > 0.36 ? 0.5 + rand() * 0.5 : 0,
  });
  RIGHT_STONES.push({
    x: CX + INNER_RX + 4,
    y,
    w: OUTER_RX - INNER_RX - 10,
    h: 29,
    tone: 52 + rand() * 24,
    moss: rand() > 0.34 ? 0.5 + rand() * 0.5 : 0,
  });
}

// Precompute mossy tufts around coping rim & cutaway walls (organic uneven lichen clusters)
const mossRand = mulberry32(3177);
const RIM_MOSS = Array.from({ length: 44 }, (_, i) => {
  const a = (i / 44) * Math.PI * 2 + (mossRand() - 0.5) * 0.08;
  const rScale = 0.89 + mossRand() * 0.14;
  return {
    x: CX + Math.cos(a) * OUTER_RX * rScale,
    y: RIM_Y + Math.sin(a) * OUTER_RY * rScale - 2,
    rx: 6 + mossRand() * 9,
    ry: 3.5 + mossRand() * 4.5,
    hue: 82 + mossRand() * 32,
    light: 26 + mossRand() * 16,
  };
});

// Precompute glinting pile of coins on well bed
const coinRand = mulberry32(5512);
const PILE_COINS = [];
for (let i = 0; i < 64; i++) {
  const spread = (coinRand() - 0.5) * 2;
  const x = CX + spread * 148 * (0.35 + coinRand() * 0.65);
  const mound = Math.exp(-Math.pow((x - CX) / 86, 2)) * 42;
  const y = SHAFT_BOT - 10 - coinRand() * mound;
  const tintPick = coinRand();
  const palette =
    tintPick > 0.42
      ? { face: '#efc15b', rim: '#fff0aa', dark: '#7c5514' }
      : tintPick > 0.16
      ? { face: '#c98856', rim: '#f2ba8b', dark: '#5e3418' }
      : { face: '#b7c7cc', rim: '#eef6f8', dark: '#4c595e' };
  PILE_COINS.push({
    x,
    y,
    rx: 9 + coinRand() * 5,
    ry: 3.4 + coinRand() * 2.2,
    rot: (coinRand() - 0.5) * 0.45,
    glint: coinRand() > 0.65,
    phase: coinRand() * Math.PI * 2,
    ...palette,
  });
}
PILE_COINS.sort((a, b) => a.y - b.y);

// Precompute twilight ambient stars/fireflies above well (keep clear of top header captions)
const starRand = mulberry32(7331);
const STARS = Array.from({ length: 24 }, () => ({
  x: 40 + starRand() * 740,
  y: 54 + starRand() * 145,
  r: 0.9 + starRand() * 1.5,
  a: 0.25 + starRand() * 0.5,
}));

// Offscreen caustics canvas for fast shimmering interference mesh
const CAUSTIC_W = 220;
const CAUSTIC_H = 145;
const causticCanvas = document.createElement('canvas');
causticCanvas.width = CAUSTIC_W;
causticCanvas.height = CAUSTIC_H;
const cctx = causticCanvas.getContext('2d');
const causticImg = cctx.createImageData(CAUSTIC_W, CAUSTIC_H);

function renderCaustics(phase) {
  const data = causticImg.data;
  for (let y = 0; y < CAUSTIC_H; y++) {
    const ny = y / CAUSTIC_H;
    const depthFade = 1 - ny * 0.45;
    for (let x = 0; x < CAUSTIC_W; x++) {
      const nx = x / CAUSTIC_W;
      // Layered wave interference creates crisp organic caustic webbing
      const w1 = Math.sin(nx * 24 + Math.cos(ny * 14 + phase * 1.3) * 1.7 + phase * 0.9);
      const w2 = Math.sin(ny * 20 - Math.sin(nx * 16 - phase * 1.1) * 1.6 - phase * 0.7);
      const w3 = Math.cos((nx + ny) * 18 + phase * 0.8);
      const net = Math.abs(w1 + w2) * 0.45 + Math.abs(w3) * 0.16;
      const ridge = Math.pow(Math.max(0, 1 - net), 3.6) * depthFade;

      const idx = (y * CAUSTIC_W + x) * 4;
      data[idx] = Math.min(255, Math.round(90 + ridge * 155));
      data[idx + 1] = Math.min(255, Math.round(205 + ridge * 50));
      data[idx + 2] = Math.min(255, Math.round(188 + ridge * 62));
      data[idx + 3] = Math.min(255, Math.round(ridge * 168));
    }
  }
  cctx.putImageData(causticImg, 0, 0);
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function drawStarGlint(x, y, size, alpha, color = '#fff8d4') {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(size * 0.12, -size * 0.12, size, 0);
  ctx.quadraticCurveTo(size * 0.12, size * 0.12, 0, size);
  ctx.quadraticCurveTo(-size * 0.12, size * 0.12, -size, 0);
  ctx.quadraticCurveTo(-size * 0.12, -size * 0.12, 0, -size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeroCoin(x, y, rx, ry, tilt, sparkle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Soft gold aura
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * 2.1);
  halo.addColorStop(0, 'rgba(255, 224, 128, 0.55)');
  halo.addColorStop(1, 'rgba(240, 192, 90, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Coin thickness edge
  ctx.fillStyle = '#996a1c';
  ctx.beginPath();
  ctx.ellipse(0, 3, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Coin face
  const face = ctx.createLinearGradient(-rx, -ry, rx, ry);
  face.addColorStop(0, '#fff4bf');
  face.addColorStop(0.42, '#f0be4d');
  face.addColorStop(0.78, '#c98e27');
  face.addColorStop(1, '#ffe594');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Inner embossed ring
  ctx.strokeStyle = 'rgba(130, 82, 16, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp highlight crescent
  ctx.strokeStyle = 'rgba(255, 255, 240, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.88, ry * 0.88, 0, Math.PI * 1.1, Math.PI * 1.78);
  ctx.stroke();

  ctx.restore();

  if (sparkle > 0.05) {
    drawStarGlint(x + rx * 0.45, y - ry * 0.45, 16 * sparkle, sparkle);
  }
}

function drawBrassTallyChit(progress, flipped) {
  // Mounted right on the front-right stone rim coping
  const tx = 602;
  const ty = 224;

  ctx.save();
  ctx.translate(tx, ty);

  // Brass bracket shadow & mounting plate
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.roundRect(-2, 4, 128, 56, 8);
  ctx.fill();

  const plate = ctx.createLinearGradient(0, 0, 0, 52);
  plate.addColorStop(0, '#4f4024');
  plate.addColorStop(0.5, '#2b2213');
  plate.addColorStop(1, '#1c160c');
  ctx.fillStyle = plate;
  ctx.strokeStyle = flipped ? '#f7d16c' : '#b78e42';
  ctx.lineWidth = flipped ? 2.4 : 1.6;
  ctx.beginPath();
  ctx.roundRect(0, 0, 124, 52, 7);
  ctx.fill();
  ctx.stroke();

  // Corner brass rivets
  ctx.fillStyle = '#e5bd66';
  [[8, 8], [116, 8], [8, 44], [116, 44]].forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Title caption
  ctx.fillStyle = '#c8b489';
  ctx.font = '700 8.5px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RIM TALLY CHIT', 62, 16);

  // Flip card window (clamped so final frame is crisp full-height 148!)
  const flipPhase = progress < 0.78 ? 0 : smooth(clamp((progress - 0.78) / 0.16));
  const scaleY = Math.max(0.18, Math.abs(Math.cos(flipPhase * Math.PI)));
  const shownNum = flipPhase >= 0.5 ? CONFIG.baseTally + 1 : CONFIG.baseTally;

  ctx.save();
  ctx.translate(62, 33);
  ctx.scale(1, scaleY);
  ctx.fillStyle = flipped ? '#3b2e13' : '#1b1811';
  ctx.strokeStyle = flipped ? '#f4cd67' : '#856733';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-34, -12, 68, 24, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flipped ? '#fff2bc' : '#ebd08a';
  ctx.font = '700 17px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(shownNum), 0, 1);
  ctx.restore();

  // '+1' chit pop sparkle when flipped at end
  if (flipped && progress > 0.85) {
    const pop = clamp((progress - 0.85) / 0.12);
    ctx.save();
    ctx.globalAlpha = pop;
    ctx.fillStyle = '#f7d16c';
    ctx.beginPath();
    ctx.roundRect(92, -16, 36, 19, 9);
    ctx.fill();
    ctx.fillStyle = '#18130a';
    ctx.font = '800 10px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+1', 110, -6);
    ctx.restore();
  }

  ctx.restore();
}

function drawRipples(plungeX, p) {
  // Wave strength peaks around 0.35..0.65 (crossing ripples clearly visible at stop 0.5)
  const hit = clamp((p - 0.22) / 0.78);
  if (hit <= 0.01) {
    // Gentle tranquil ambient rings before coin hits
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 224, 210, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(CX, WATER_Y, 108, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  // Clip ripples strictly inside the water ellipse
  ctx.beginPath();
  ctx.ellipse(CX, WATER_Y, INNER_RX - 2, INNER_RY - 2, 0, 0, Math.PI * 2);
  ctx.clip();

  const energy = p < 0.6 ? smooth(clamp((p - 0.22) / 0.22)) : lerp(1.0, 0.42, (p - 0.6) / 0.4);

  // Primary concentric ripples spreading from impact point (plungeX, WATER_Y)
  for (let i = 0; i < 6; i++) {
    const t = clamp(hit * 1.65 - i * 0.16);
    if (t <= 0) continue;
    const rx = 14 + t * 230;
    const ry = rx * (INNER_RY / INNER_RX) * 1.05;
    const alpha = (1 - t * 0.72) * energy * 0.78;
    ctx.strokeStyle = i % 2 === 0
      ? `rgba(176, 250, 238, ${alpha.toFixed(3)})`
      : `rgba(255, 226, 148, ${(alpha * 0.72).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.1, (3.4 - t * 2.1) * energy);
    ctx.beginPath();
    ctx.ellipse(plungeX, WATER_Y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Secondary reflected/crossing interference waves bouncing off stone rim walls
  if (p > 0.34) {
    const crossT = clamp((p - 0.34) / 0.66);
    const crossAlpha = (p < 0.65 ? smooth((p - 0.34) / 0.18) : lerp(0.82, 0.28, (p - 0.65) / 0.35)) * 0.68;
    // Left wall echo
    for (let i = 0; i < 3; i++) {
      const r = 34 + (crossT * 140 + i * 34);
      ctx.strokeStyle = `rgba(124, 228, 218, ${(crossAlpha * (1 - i * 0.24)).toFixed(3)})`;
      ctx.lineWidth = 2.0 - i * 0.4;
      ctx.beginPath();
      ctx.ellipse(CX - INNER_RX + 6, WATER_Y, r, r * 0.24, 0, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
    }
    // Right wall echo crossing primary rings
    for (let i = 0; i < 3; i++) {
      const r = 28 + (crossT * 145 + i * 36);
      ctx.strokeStyle = `rgba(245, 212, 130, ${(crossAlpha * 0.78 * (1 - i * 0.24)).toFixed(3)})`;
      ctx.lineWidth = 1.9 - i * 0.4;
      ctx.beginPath();
      ctx.ellipse(CX + INNER_RX - 6, WATER_Y, r, r * 0.24, 0, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function render(progress) {
  const p = clamp(progress);
  ctx.clearRect(0, 0, W, H);

  // Subtle twilight sky backdrop above the well
  const sky = ctx.createLinearGradient(0, 0, 0, 290);
  sky.addColorStop(0, '#0e191d');
  sky.addColorStop(0.55, '#16282a');
  sky.addColorStop(1, '#122120');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 295);

  // Soft moonlit glow above basin
  const moonGlow = ctx.createRadialGradient(410, 96, 12, 410, 120, 290);
  moonGlow.addColorStop(0, 'rgba(130, 206, 194, 0.16)');
  moonGlow.addColorStop(1, 'rgba(130, 206, 194, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, W, 300);

  // Faint twilight fireflies / stars
  STARS.forEach((s) => {
    ctx.fillStyle = `rgba(242, 238, 220, ${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Back wrought-iron wishing well arch silhouette
  ctx.save();
  ctx.strokeStyle = 'rgba(16, 20, 20, 0.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(186, 236);
  ctx.lineTo(186, 138);
  ctx.quadraticCurveTo(410, -28, 634, 138);
  ctx.lineTo(634, 236);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(104, 128, 122, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Plate annotation
  ctx.fillStyle = 'rgba(242, 238, 227, 0.44)';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTION A-A · LIMESTONE BASIN', 28, 34);
  ctx.textAlign = 'right';
  ctx.fillText('CAUSTIC DEPTH 2.8 M', W - 28, 34);

  // Subterranean earth around cutaway shaft
  const earth = ctx.createLinearGradient(0, 266, 0, H);
  earth.addColorStop(0, '#131d19');
  earth.addColorStop(1, '#09100e');
  ctx.fillStyle = earth;
  ctx.fillRect(0, 266, W, H - 266);

  // Cutaway stone outer shell shadow
  ctx.fillStyle = '#070e0d';
  ctx.fillRect(CX - OUTER_RX - 6, SHAFT_TOP, (OUTER_RX + 6) * 2, SHAFT_BOT - SHAFT_TOP + 24);

  // Water column gradient
  const waterGrad = ctx.createLinearGradient(0, SHAFT_TOP, 0, SHAFT_BOT);
  waterGrad.addColorStop(0, '#1e6e68');
  waterGrad.addColorStop(0.28, '#145353');
  waterGrad.addColorStop(0.68, '#0c373b');
  waterGrad.addColorStop(1, '#072227');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(CX - INNER_RX, SHAFT_TOP, INNER_RX * 2, SHAFT_BOT - SHAFT_TOP);

  // Underwater light shafts / god-rays descending through water
  ctx.save();
  ctx.beginPath();
  ctx.rect(CX - INNER_RX, SHAFT_TOP, INNER_RX * 2, SHAFT_BOT - SHAFT_TOP);
  ctx.clip();
  for (let i = 0; i < 5; i++) {
    const xTop = CX - 135 + i * 68;
    const sway = Math.sin(p * 4 + i * 1.4) * 18;
    const rayGrad = ctx.createLinearGradient(xTop, SHAFT_TOP, xTop + 40, SHAFT_BOT);
    rayGrad.addColorStop(0, 'rgba(130, 238, 224, 0.2)');
    rayGrad.addColorStop(0.55, 'rgba(84, 196, 186, 0.08)');
    rayGrad.addColorStop(1, 'rgba(84, 196, 186, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(xTop - 18, SHAFT_TOP);
    ctx.lineTo(xTop + 26, SHAFT_TOP);
    ctx.lineTo(xTop + 66 + sway, SHAFT_BOT);
    ctx.lineTo(xTop - 32 + sway, SHAFT_BOT);
    ctx.closePath();
    ctx.fill();
  }

  // Render shimmering organic water caustics onto water column
  renderCaustics(p * 4.2 + 0.5);
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.72;
  ctx.drawImage(causticCanvas, CX - INNER_RX, SHAFT_TOP + 6, INNER_RX * 2, SHAFT_BOT - SHAFT_TOP - 8);
  ctx.restore();

  // Submerged floor & stone bottom lip
  const floorGrad = ctx.createLinearGradient(0, SHAFT_BOT - 24, 0, SHAFT_BOT + 22);
  floorGrad.addColorStop(0, '#0e2829');
  floorGrad.addColorStop(1, '#18211f');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(CX - OUTER_RX, SHAFT_BOT, OUTER_RX * 2, 24);

  // Subtle floor mound shadow beneath coin pile
  ctx.fillStyle = 'rgba(20, 42, 36, 0.72)';
  ctx.beginPath();
  ctx.ellipse(CX, SHAFT_BOT - 2, 165, 22, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Glinting submerged coin pile
  PILE_COINS.forEach((c) => {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.ellipse(0, 2, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.face;
    ctx.beginPath();
    ctx.ellipse(0, 0, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.rim;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, c.rx * 0.75, c.ry * 0.75, 0, Math.PI * 1.05, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();

    if (c.glint) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(p * 6 + c.phase));
      drawStarGlint(c.x + 2, c.y - 2, 7.5 * pulse, pulse * 0.85, '#fff4bf');
    }
  });

  // Back cutaway mossy stone masonry walls
  const drawWall = (stones) => {
    stones.forEach((st) => {
      const g = ctx.createLinearGradient(st.x, st.y, st.x + st.w, st.y + st.h);
      g.addColorStop(0, `rgb(${st.tone + 18}, ${st.tone + 20}, ${st.tone + 16})`);
      g.addColorStop(1, `rgb(${st.tone - 12}, ${st.tone - 8}, ${st.tone - 10})`);
      ctx.fillStyle = g;
      ctx.strokeStyle = '#18201e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(st.x, st.y, st.w, st.h, 3);
      ctx.fill();
      ctx.stroke();

      if (st.moss > 0) {
        ctx.fillStyle = `rgba(92, 134, 62, ${(0.55 + st.moss * 0.35).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(st.x + st.w * 0.5, st.y + 3, st.w * 0.44, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  };
  drawWall(LEFT_STONES);
  drawWall(RIGHT_STONES);

  // Back half of mossy limestone coping rim
  const rimGrad = ctx.createLinearGradient(0, RIM_Y - OUTER_RY, 0, RIM_Y + OUTER_RY);
  rimGrad.addColorStop(0, '#788074');
  rimGrad.addColorStop(0.5, '#596157');
  rimGrad.addColorStop(1, '#39403a');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.ellipse(CX, RIM_Y, OUTER_RX, OUTER_RY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#242c27';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner well water surface ellipse
  const surfGrad = ctx.createRadialGradient(CX, WATER_Y - 6, 12, CX, WATER_Y, INNER_RX);
  surfGrad.addColorStop(0, '#2ea89b');
  surfGrad.addColorStop(0.55, '#196f6b');
  surfGrad.addColorStop(1, '#0b3235');
  ctx.fillStyle = surfGrad;
  ctx.beginPath();
  ctx.ellipse(CX, WATER_Y, INNER_RX, INNER_RY, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle surface caustic shimmer ellipse
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(CX, WATER_Y, INNER_RX - 2, INNER_RY - 2, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.35;
  ctx.drawImage(causticCanvas, CX - INNER_RX, WATER_Y - INNER_RY, INNER_RX * 2, INNER_RY * 2);
  ctx.restore();

  // Mossy stone coping block joints & moss tufts
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 26, 22, 0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(a) * INNER_RX, RIM_Y + Math.sin(a) * INNER_RY);
    ctx.lineTo(CX + Math.cos(a) * OUTER_RX, RIM_Y + Math.sin(a) * OUTER_RY);
    ctx.stroke();
  }
  RIM_MOSS.forEach((m) => {
    ctx.fillStyle = `hsl(${m.hue}, 36%, ${m.light}%)`;
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // --- HERO COIN TRAJECTORY ---
  // 0.00 - 0.28: parabolic arc soaring over mossy left rim -> plunge at (424, 272)
  // 0.28 - 0.86: wobbling sinusoidal sink through water column -> crest at (414, 522)
  // 0.86 - 1.00: rests glinting atop coin pile + rim tally chits 147 -> 148
  const plungeX = 424;

  // Draw crossing surface ripples
  drawRipples(plungeX, p);

  let coinX;
  let coinY;
  let coinRx;
  let coinRy;
  let coinTilt;
  let sparkle = 0.7;
  let depthMeters = 0;

  if (p < 0.28) {
    // At p=0.0 coin hangs prominently mid-arc over the left stone rim
    const t = p / 0.28;
    const tArc = lerp(0.32, 1.0, t);
    const sx = 128;
    const sy = 158;
    const ctrlX = 292;
    const ctrlY = -12;
    coinX = (1 - tArc) * (1 - tArc) * sx + 2 * (1 - tArc) * tArc * ctrlX + tArc * tArc * plungeX;
    coinY = (1 - tArc) * (1 - tArc) * sy + 2 * (1 - tArc) * tArc * ctrlY + tArc * tArc * WATER_Y;
    coinRx = 16;
    coinRy = lerp(12, 7.5, Math.abs(Math.sin(t * Math.PI * 1.4)));
    coinTilt = lerp(-0.35, 0.25, t);
    sparkle = 0.95;
    depthMeters = 0;

    // Draw elegant dotted parabolic arc path & motion trail behind coin
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 192, 90, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(ctrlX, ctrlY, plungeX, WATER_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bright gold ribbon tail immediately behind the coin
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.58)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const trailStart = Math.max(0.06, tArc - 0.16);
    for (let k = 0; k <= 12; k++) {
      const tk = lerp(trailStart, tArc, k / 12);
      const px = (1 - tk) * (1 - tk) * sx + 2 * (1 - tk) * tk * ctrlX + tk * tk * plungeX;
      const py = (1 - tk) * (1 - tk) * sy + 2 * (1 - tk) * tk * ctrlY + tk * tk * WATER_Y;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  } else if (p < 0.86) {
    // Wobbling underwater descent along S-curve
    const t = (p - 0.28) / 0.58;
    const wobbleAmp = (1 - t * 0.65) * 44;
    coinX = lerp(plungeX, 414, smooth(t)) + Math.sin(t * Math.PI * 3.1) * wobbleAmp;
    coinY = lerp(WATER_Y + 6, 520, Math.pow(t, 0.88));
    coinRx = 16;
    coinRy = 5.5 + Math.abs(Math.cos(t * Math.PI * 3.1)) * 7.5;
    coinTilt = Math.cos(t * Math.PI * 3.1) * 0.42;
    sparkle = 0.62;
    depthMeters = t * 2.8;

    // Dotted wobble descent guide + rising silver micro-bubbles
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 232, 220, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const tk = (k / 24) * t;
      const bx = lerp(plungeX, 414, smooth(tk)) + Math.sin(tk * Math.PI * 3.1) * ((1 - tk * 0.65) * 44);
      const by = lerp(WATER_Y + 6, 520, Math.pow(tk, 0.88));
      if (k === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Rising micro-bubbles along trail
    for (let b = 0; b < 9; b++) {
      const bt = clamp(t - b * 0.045);
      if (bt <= 0.02) continue;
      const bx = lerp(plungeX, 414, smooth(bt)) + Math.sin(bt * Math.PI * 3.1 + b * 0.4) * ((1 - bt * 0.65) * 44) + (b % 2 === 0 ? 7 : -7);
      const by = lerp(WATER_Y + 8, 520, Math.pow(bt, 0.88)) - 8 - b * 9;
      if (by < WATER_Y + 4) continue;
      ctx.strokeStyle = 'rgba(204, 252, 246, 0.72)';
      ctx.fillStyle = 'rgba(180, 248, 240, 0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bx, by, 2.2 + (b % 3) * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Settled flat atop glinting golden pile crest
    coinX = 414;
    coinY = 520;
    coinRx = 16;
    coinRy = 6.2;
    coinTilt = -0.06;
    sparkle = 1.25;
    depthMeters = 2.8;

    // Warm golden settled halo illuminating adjacent pile coins
    const settleHalo = ctx.createRadialGradient(coinX, coinY, 4, coinX, coinY, 72);
    settleHalo.addColorStop(0, 'rgba(255, 224, 130, 0.45)');
    settleHalo.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = settleHalo;
    ctx.beginPath();
    ctx.arc(coinX, coinY, 72, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHeroCoin(coinX, coinY, coinRx, coinRy, coinTilt, sparkle);

  // Brass mechanical tally counter & flip chit on front-right mossy rim
  const flipped = p >= 0.84;
  drawBrassTallyChit(p, flipped);

  // Telemetry & UI updates
  el.depthVal.textContent = depthMeters.toFixed(1);
  el.tallyVal.textContent = String(flipped ? CONFIG.baseTally + 1 : CONFIG.baseTally);
  el.railFill.style.width = `${(p * 100).toFixed(1)}%`;

  el.lbl0.classList.toggle('active', p < 0.3);
  el.lbl1.classList.toggle('active', p >= 0.3 && p < 0.8);
  el.lbl2.classList.toggle('active', p >= 0.8);

  if (p < 0.28) {
    el.stateVal.textContent = 'ARC';
    el.statusDot.style.background = '#f0c05a';
    el.statusDot.style.boxShadow = '0 0 12px #f0c05a';
    el.statusText.textContent = 'Coin In Flight · Mid-Arc';
  } else if (p < 0.84) {
    el.stateVal.textContent = 'SINK';
    el.statusDot.style.background = '#6cd8c9';
    el.statusDot.style.boxShadow = '0 0 12px #6cd8c9';
    el.statusText.textContent = 'Ripples Crossing · Sinking';
  } else {
    el.stateVal.textContent = 'REST';
    el.statusDot.style.background = '#f0c05a';
    el.statusDot.style.boxShadow = '0 0 14px #f0c05a';
    el.statusText.textContent = `Sunk · Rim Tally #${CONFIG.baseTally + 1}`;
  }
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  ScrollTrigger.create({
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress),
  });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
