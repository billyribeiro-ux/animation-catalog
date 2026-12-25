import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const WORD = 'FORM';
const SCRUB = 0.6;
const FILL_COLOR = '#ff521a';
const CLAMP_TONNAGE = 180;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const phaseEl = document.getElementById('phaseVal');
const pressureEl = document.getElementById('pressureVal');
const tempEl = document.getElementById('tempVal');
const shotEl = document.getElementById('shotVal');
const meterLabel = document.getElementById('meterLabel');
const meterFill = document.getElementById('meterFill');
const specDot = document.getElementById('specDot');

const proxy = { t: 0 };

let vw = 1280;
let vh = 720;
let dpr = 1;

// Logical machine coordinate system (centered around origin)
const WORLD_W = 1040;
const WORLD_H = 600;

// Offscreen textures built once
let steelPatternCanvas = null;
let steamSprite = null;
let wordCanvas = null;
let wordMaskData = null;
const WORD_W = 620;
const WORD_H = 220;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const easeOutCubic = (t) => {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
};
const easeInOutCubic = (t) => {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

function buildBrushedSteelTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#252a33';
  g.fillRect(0, 0, c.width, c.height);

  // Horizontal brushed milling marks
  for (let y = 0; y < c.height; y += 1) {
    const n = Math.sin(y * 1.37) * 0.5 + Math.cos(y * 0.43) * 0.5;
    const alpha = 0.025 + Math.abs(n) * 0.04;
    g.fillStyle = n > 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
    g.fillRect(0, y, c.width, 1);
  }
  // Subtle micro-scratches
  for (let i = 0; i < 65; i += 1) {
    const y = (i * 19.3) % c.height;
    const x = (i * 53.7) % c.width;
    const len = 24 + (i % 5) * 20;
    g.fillStyle = 'rgba(255,255,255,0.035)';
    g.fillRect(x, y, len, 1);
  }
  steelPatternCanvas = c;
}

function buildSteamSprite() {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(80, 80, 6, 80, 80, 78);
  grad.addColorStop(0, 'rgba(228, 240, 250, 0.58)');
  grad.addColorStop(0.38, 'rgba(192, 212, 228, 0.28)');
  grad.addColorStop(0.75, 'rgba(155, 178, 198, 0.08)');
  grad.addColorStop(1, 'rgba(140, 165, 188, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 160, 160);
  steamSprite = c;
}

function buildWordBuffer() {
  const c = document.createElement('canvas');
  c.width = WORD_W;
  c.height = WORD_H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, WORD_W, WORD_H);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 166px "Mona Sans Var", "Inter Var", system-ui, sans-serif';
  // Slight tracking via manual glyph placement for architectural balance
  const letters = WORD.split('');
  const advance = 136;
  const startX = WORD_W / 2 - ((letters.length - 1) * advance) / 2;
  letters.forEach((ch, idx) => {
    g.fillText(ch, startX + idx * advance, WORD_H / 2 + 8);
  });
  wordCanvas = c;

  // Store clean mask for clipping fills and sampling gate/pin coordinates
  wordMaskData = document.createElement('canvas');
  wordMaskData.width = WORD_W;
  wordMaskData.height = WORD_H;
  wordMaskData.getContext('2d').drawImage(c, 0, 0);
}

// Reusable temp canvas for compositing the filled/molten/glossy word
const partCanvas = document.createElement('canvas');
partCanvas.width = WORD_W;
partCanvas.height = WORD_H;
const pctx = partCanvas.getContext('2d');

function drawRoundedRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

function drawSteelBlock(g, x, y, w, h, r, pattern, shade = 1) {
  drawRoundedRect(g, x, y, w, h, r);
  const grad = g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#3a414f');
  grad.addColorStop(0.18, '#2b313c');
  grad.addColorStop(0.82, '#1d2129');
  grad.addColorStop(1, '#14171d');
  g.fillStyle = grad;
  g.fill();

  g.save();
  g.clip();
  if (pattern) {
    g.globalAlpha = 0.52 * shade;
    g.fillStyle = pattern;
    g.fillRect(x, y, w, h);
  }
  // Machined chamfer highlight on top edge
  g.globalAlpha = 1;
  const bevel = g.createLinearGradient(x, y, x, y + 6);
  bevel.addColorStop(0, 'rgba(255,255,255,0.22)');
  bevel.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = bevel;
  g.fillRect(x, y, w, 6);

  // Subtle vertical bolt recesses along left/right edges
  g.fillStyle = 'rgba(0,0,0,0.24)';
  g.fillRect(x, y + h - 4, w, 4);
  g.restore();

  drawRoundedRect(g, x, y, w, h, r);
  g.strokeStyle = 'rgba(220, 232, 248, 0.22)';
  g.lineWidth = 1.4;
  g.stroke();
}

function drawTieBar(g, x, yTop, yBot, width) {
  const grad = g.createLinearGradient(x - width / 2, 0, x + width / 2, 0);
  grad.addColorStop(0, '#323842');
  grad.addColorStop(0.28, '#9aa5b5');
  grad.addColorStop(0.46, '#e7edf5');
  grad.addColorStop(0.68, '#6e7887');
  grad.addColorStop(1, '#262b33');
  g.fillStyle = grad;
  g.fillRect(x - width / 2, yTop, width, yBot - yTop);

  // Fine horizontal lathe threads near top and bottom
  g.strokeStyle = 'rgba(20, 24, 30, 0.45)';
  g.lineWidth = 1;
  for (let ty = yTop + 8; ty < yTop + 34; ty += 5) {
    g.beginPath();
    g.moveTo(x - width / 2, ty);
    g.lineTo(x + width / 2, ty);
    g.stroke();
  }
  for (let ty = yBot - 34; ty < yBot - 6; ty += 5) {
    g.beginPath();
    g.moveTo(x - width / 2, ty);
    g.lineTo(x + width / 2, ty);
    g.stroke();
  }
}

function drawHexNut(g, x, y, w, h) {
  drawRoundedRect(g, x - w / 2, y - h / 2, w, h, 3);
  const grad = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  grad.addColorStop(0, '#2c323b');
  grad.addColorStop(0.35, '#8f9aab');
  grad.addColorStop(0.55, '#cfd8e4');
  grad.addColorStop(1, '#20242b');
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 1;
  g.stroke();
}

function drawCoolingPort(g, x, y, heat) {
  // Steel port collar
  g.beginPath();
  g.arc(x, y, 10, 0, Math.PI * 2);
  g.fillStyle = '#15181e';
  g.fill();
  g.strokeStyle = 'rgba(210, 224, 240, 0.35)';
  g.lineWidth = 1.5;
  g.stroke();

  // Channel interior transitions cool steel-blue -> warm amber -> cooling blue
  g.beginPath();
  g.arc(x, y, 5.8, 0, Math.PI * 2);
  const r = Math.round(lerp(82, 255, heat));
  const gr = Math.round(lerp(138, 128, heat));
  const b = Math.round(lerp(178, 42, heat));
  g.fillStyle = `rgb(${r},${gr},${b})`;
  g.fill();
}

function composeMoltenOrCuredWord(fillProgress, heatLevel, glossStrength) {
  pctx.clearRect(0, 0, WORD_W, WORD_H);

  // Base white mask silhouette
  pctx.globalCompositeOperation = 'source-over';
  pctx.drawImage(wordMaskData, 0, 0);

  // Fill inside the word mask
  pctx.globalCompositeOperation = 'source-in';

  // Dark cold cavity base underneath molten polymer
  pctx.fillStyle = '#181c24';
  pctx.fillRect(0, 0, WORD_W, WORD_H);

  // Switch to source-atop so subsequent radial fills, flowlines, and sheen clip cleanly to the word alpha
  pctx.globalCompositeOperation = 'source-atop';

  if (fillProgress > 0.005) {
    // Central runner gate sits at top-center (x = WORD_W/2, y = 26)
    const maxR = Math.hypot(WORD_W * 0.58, WORD_H * 1.05);
    const radius = maxR * fillProgress;

    const grad = pctx.createRadialGradient(
      WORD_W / 2,
      18,
      12,
      WORD_W / 2,
      WORD_H * 0.48,
      Math.max(50, radius)
    );

    if (heatLevel > 0.15) {
      // Incandescent molten thermoplastic
      grad.addColorStop(0, '#fff4b0');
      grad.addColorStop(0.22, '#ffbc3a');
      grad.addColorStop(0.56, '#ff591c');
      grad.addColorStop(0.86, '#d4310c');
      grad.addColorStop(1, '#851806');
    } else {
      // Cooled glossy vermilion ABS-PC part
      grad.addColorStop(0, '#ff854f');
      grad.addColorStop(0.45, FILL_COLOR);
      grad.addColorStop(1, '#b82208');
    }

    pctx.save();
    pctx.beginPath();
    pctx.arc(WORD_W / 2, 18, radius, 0, Math.PI * 2);
    pctx.fillStyle = grad;
    pctx.fill();

    // Pressure flowline isobars inside molten polymer
    if (heatLevel > 0.08) {
      pctx.strokeStyle = `rgba(255, 245, 200, ${0.46 * heatLevel})`;
      pctx.lineWidth = 3.0;
      for (let i = 1; i <= 7; i += 1) {
        const rr = i * 52 + ((fillProgress * 38) % 52);
        if (rr < radius - 4) {
          pctx.beginPath();
          pctx.arc(WORD_W / 2, 18, rr, 0.06 * Math.PI, 0.94 * Math.PI);
          pctx.stroke();
        }
      }
    }
    pctx.restore();
  }

  // Glossy specular studio sweep across cured plastic
  if (glossStrength > 0.01) {
    pctx.save();
    const sheen = pctx.createLinearGradient(60, 0, WORD_W - 60, WORD_H);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.32, `rgba(255,232,216,${0.28 * glossStrength})`);
    sheen.addColorStop(0.42, `rgba(255,255,255,${0.56 * glossStrength})`);
    sheen.addColorStop(0.49, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.76, `rgba(255,195,155,${0.24 * glossStrength})`);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    pctx.fillStyle = sheen;
    pctx.fillRect(0, 0, WORD_W, WORD_H);

    // Crisp upper highlight band
    const topBand = pctx.createLinearGradient(0, 30, 0, WORD_H - 30);
    topBand.addColorStop(0, `rgba(255,248,238,${0.42 * glossStrength})`);
    topBand.addColorStop(0.22, 'rgba(255,255,255,0)');
    topBand.addColorStop(0.84, 'rgba(0,0,0,0)');
    topBand.addColorStop(1, `rgba(40,6,0,${0.36 * glossStrength})`);
    pctx.fillStyle = topBand;
    pctx.fillRect(0, 0, WORD_W, WORD_H);
    pctx.restore();
  }

  pctx.globalCompositeOperation = 'source-over';
}

function drawRunnerTree(g, cx, topY, color, alpha, includeSprueSlug) {
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // Horizontal runner bar above the letters
  const runY = topY - 12;
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(cx - 204, runY);
  g.lineTo(cx + 204, runY);
  g.stroke();

  // Four tapered gate stems feeding F, O, R, M
  const gateXs = [cx - 204, cx - 68, cx + 68, cx + 204];
  gateXs.forEach((gx) => {
    g.beginPath();
    g.moveTo(gx - 5, runY);
    g.lineTo(gx + 5, runY);
    g.lineTo(gx + 2.5, topY + 12);
    g.lineTo(gx - 2.5, topY + 12);
    g.closePath();
    g.fill();
  });

  // Central tapered sprue slug
  if (includeSprueSlug) {
    g.beginPath();
    g.moveTo(cx - 5, runY - 46);
    g.lineTo(cx + 5, runY - 46);
    g.lineTo(cx + 9.5, runY);
    g.lineTo(cx - 9.5, runY);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawSteamPlumes(g, openAmt, t) {
  if (openAmt <= 0.02 || !steamSprite) return;
  g.save();
  const puffs = [
    { side: -1, ox: -255, oy: -48, s: 1.45, sp: 1.0, ph: 0.1 },
    { side: -1, ox: -315, oy: -82, s: 1.75, sp: 1.25, ph: 0.25 },
    { side: -1, ox: -372, oy: -102, s: 1.55, sp: 1.4, ph: 0.35 },
    { side: -1, ox: -290, oy: -28, s: 1.15, sp: 0.9, ph: 0.0 },
    { side: 1, ox: 255, oy: -48, s: 1.45, sp: 1.0, ph: 0.12 },
    { side: 1, ox: 315, oy: -82, s: 1.75, sp: 1.25, ph: 0.28 },
    { side: 1, ox: 372, oy: -102, s: 1.55, sp: 1.4, ph: 0.38 },
    { side: 1, ox: 290, oy: -28, s: 1.15, sp: 0.9, ph: 0.02 },
  ];

  puffs.forEach((p) => {
    const k = clamp01((openAmt - p.ph * 0.25) * 1.15);
    const drift = k * 36 * p.sp;
    const x = p.ox + p.side * drift + Math.sin(t * 9 + p.ph * 10) * 6;
    const y = p.oy - k * 28;
    const sz = 132 * p.s * (0.6 + 0.55 * k);
    g.globalAlpha = 0.56 * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.72);
    g.drawImage(steamSprite, x - sz / 2, y - sz / 2, sz, sz);
  });
  g.restore();
}

function drawEjectorPins(g, pinBaseCoords, ejectDist) {
  // Draw machined steel ejector rods extending from B-plate cavity sockets to lifted part
  const dx = ejectDist * 30;
  const dy = -ejectDist * 58;
  pinBaseCoords.forEach((pt) => {
    // Empty socket inside dark cavity
    g.beginPath();
    g.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
    g.fillStyle = '#07080a';
    g.fill();
    g.strokeStyle = 'rgba(200, 215, 232, 0.34)';
    g.lineWidth = 1.2;
    g.stroke();

    if (ejectDist > 0.02) {
      const ex = pt.x + dx;
      const ey = pt.y + dy;
      // Rod body gradient
      const nx = -(ey - pt.y);
      const ny = ex - pt.x;
      const len = Math.hypot(nx, ny) || 1;
      const ux = (nx / len) * 5.2;
      const uy = (ny / len) * 5.2;

      const grad = g.createLinearGradient(pt.x - ux, pt.y - uy, pt.x + ux, pt.y + uy);
      grad.addColorStop(0, '#414957');
      grad.addColorStop(0.35, '#dce5f0');
      grad.addColorStop(0.62, '#8b96a8');
      grad.addColorStop(1, '#262b33');

      g.beginPath();
      g.moveTo(pt.x - ux, pt.y - uy);
      g.lineTo(ex - ux, ey - uy);
      g.lineTo(ex + ux, ey + uy);
      g.lineTo(pt.x + ux, pt.y + uy);
      g.closePath();
      g.fillStyle = grad;
      g.fill();

      // Contact tip ring
      g.beginPath();
      g.arc(ex, ey, 5.2, 0, Math.PI * 2);
      g.fillStyle = '#cfd8e4';
      g.fill();
      g.strokeStyle = 'rgba(30,36,44,0.6)';
      g.lineWidth = 1;
      g.stroke();
    }
  });
}

function updateTelemetry(t) {
  let phase = 'CLAMPED';
  let pressure = 0;
  let temp = 82;
  let shot = 0;
  let stageText = 'STAGE 01 / 03 · CLOSED TOOL';
  let dotColor = '#93b7cc';

  if (t < 0.08) {
    phase = 'CLAMPED';
    pressure = Math.round(lerp(0, 60, t / 0.08));
    temp = 82;
    shot = 0;
    stageText = 'STAGE 01 / 03 · CLOSED TOOL';
    dotColor = '#93b7cc';
  } else if (t < 0.52) {
    const f = (t - 0.08) / 0.44;
    phase = f < 0.85 ? 'INJECTING' : 'PACKED';
    pressure = Math.round(lerp(60, 1420, easeOutCubic(f)));
    temp = Math.round(lerp(82, 268, smooth(f)));
    shot = Math.round(lerp(0, 100, easeInOutCubic(Math.min(1, f * 1.1))));
    stageText = 'STAGE 02 / 03 · FILLED CAVITY';
    dotColor = '#ff5a1f';
  } else if (t < 0.72) {
    const c = (t - 0.52) / 0.2;
    phase = 'COOLING';
    pressure = Math.round(lerp(1420, 40, easeInOutCubic(c)));
    temp = Math.round(lerp(268, 96, smooth(c)));
    shot = 100;
    stageText = 'STAGE 02 / 03 · VENTING';
    dotColor = '#ffb038';
  } else {
    const e = (t - 0.72) / 0.28;
    phase = e < 0.4 ? 'OPENING' : 'EJECTED';
    pressure = 0;
    temp = Math.round(lerp(96, 62, smooth(e)));
    shot = 100;
    stageText = 'STAGE 03 / 03 · EJECTED PART';
    dotColor = '#34d399';
  }

  phaseEl.textContent = phase;
  phaseEl.style.color = dotColor;
  pressureEl.textContent = `${pressure} BAR`;
  tempEl.textContent = `${temp}\u00B0C`;
  shotEl.textContent = `${shot}%`;
  meterLabel.textContent = stageText;
  meterFill.style.width = `${Math.round(t * 100)}%`;
  specDot.style.background = dotColor;
  specDot.style.boxShadow = `0 0 10px ${dotColor}`;
}

function render(rawT) {
  const t = clamp01(rawT);
  updateTelemetry(t);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  // Subtle architectural blueprint crosshairs in background
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.045)';
  ctx.lineWidth = 1;
  const cxBg = vw / 2;
  const cyBg = vh * 0.49;
  ctx.beginPath();
  ctx.moveTo(0, cyBg);
  ctx.lineTo(vw, cyBg);
  ctx.moveTo(cxBg, 0);
  ctx.lineTo(cxBg, vh);
  ctx.stroke();
  ctx.restore();

  // Fit world cleanly between top bar and bottom copy rail
  const topPad = vw < 640 ? 40 : 78;
  const botPad = vw < 640 ? 34 : 96;
  const availH = Math.max(120, vh - topPad - botPad);
  const availW = Math.max(220, vw - 48);
  const scale = Math.min(availW / WORLD_W, availH / WORLD_H);

  ctx.save();
  ctx.translate(vw / 2, topPad + availH / 2 + 34 * scale);
  ctx.scale(scale, scale);

  const steelPattern = steelPatternCanvas ? ctx.createPattern(steelPatternCanvas, 'repeat') : null;

  // Phase curves across 0..1 timeline
  // 0.00 -> 0.50: tightly closed tool fills completely with molten polymer
  // 0.54 -> 0.86: mold cracks open along tie-bars, venting steam
  // 0.68 -> 1.00: ejector pins push glossy cooled part free
  const fillProgress = easeInOutCubic((t - 0.03) / 0.43);
  const coolFactor = smooth((t - 0.54) / 0.28);
  const heatLevel = t < 0.04 ? 0 : (1 - coolFactor) * smooth((t - 0.04) / 0.16);
  const openAmt = easeInOutCubic((t - 0.56) / 0.28);
  const ejectAmt = easeOutCubic((t - 0.66) / 0.31);
  const glossStrength = lerp(0.15, 1.0, smooth((t - 0.55) / 0.3));

  const tieX = 398;
  const basePlateY = 186;

  // Faint ground datum shadow under machine
  const floorGrad = ctx.createRadialGradient(0, basePlateY + 34, 40, 0, basePlateY + 34, 480);
  floorGrad.addColorStop(0, 'rgba(0,0,0,0.68)');
  floorGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-490, basePlateY + 6, 980, 70);

  // Outer vertical chrome tie-bars (background columns span full travel height)
  drawTieBar(ctx, -tieX, -310, basePlateY + 26, 26);
  drawTieBar(ctx, tieX, -310, basePlateY + 26, 26);

  // Bottom stationary machine bolster platen
  drawSteelBlock(ctx, -448, basePlateY, 896, 38, 6, steelPattern, 0.9);
  drawHexNut(ctx, -tieX, basePlateY + 19, 44, 24);
  drawHexNut(ctx, tieX, basePlateY + 19, 44, 24);

  // Warm orange ambient glow behind the mold when molten polymer is packed
  if (heatLevel > 0.02) {
    const glow = ctx.createRadialGradient(0, 12, 60, 0, 12, 420);
    glow.addColorStop(0, `rgba(255, 92, 24, ${0.42 * heatLevel})`);
    glow.addColorStop(0.55, `rgba(255, 62, 16, ${0.14 * heatLevel})`);
    glow.addColorStop(1, 'rgba(255, 50, 10, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-430, -220, 860, 410);
  }

  // Lower B-Plate (stationary half housing recessed FORM cavity)
  const bX = -356;
  const bY = -98;
  const bW = 712;
  const bH = 284;
  drawSteelBlock(ctx, bX, bY, bW, bH, 8, steelPattern, 1);

  // Cooling channel ports along left/right flanks
  drawCoolingPort(ctx, bX + 30, bY + 72, heatLevel * 0.9);
  drawCoolingPort(ctx, bX + 30, bY + 214, heatLevel * 0.65);
  drawCoolingPort(ctx, bX + bW - 30, bY + 72, heatLevel * 0.9);
  drawCoolingPort(ctx, bX + bW - 30, bY + 214, heatLevel * 0.65);

  // Inner machined cavity recess pocket
  const cavX = -302;
  const cavY = -66;
  const cavW = 604;
  const cavH = 220;
  drawRoundedRect(ctx, cavX, cavY, cavW, cavH, 10);
  const pocketGrad = ctx.createLinearGradient(0, cavY, 0, cavY + cavH);
  pocketGrad.addColorStop(0, '#0a0c10');
  pocketGrad.addColorStop(0.5, '#12161d');
  pocketGrad.addColorStop(1, '#1a2029');
  ctx.fillStyle = pocketGrad;
  ctx.fill();
  ctx.strokeStyle =
    heatLevel > 0.05
      ? `rgba(255, 130, 56, ${0.28 + 0.52 * heatLevel})`
      : 'rgba(215, 228, 244, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle recessed datum crosshairs inside cavity pocket
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.06)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(cavX + 18, 44);
  ctx.lineTo(cavX + cavW - 18, 44);
  ctx.moveTo(0, cavY + 14);
  ctx.lineTo(0, cavY + cavH - 14);
  ctx.stroke();
  ctx.restore();

  // Cold engraved cavity silhouette inside the B-plate pocket (stays behind when part ejects!)
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.drawImage(wordMaskData, -WORD_W / 2, 44 - WORD_H / 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();

  // Darken silhouette inside cavity to read as recessed pocket
  ctx.save();
  ctx.translate(-WORD_W / 2, 44 - WORD_H / 2);
  ctx.globalAlpha = 0.72;
  ctx.filter = 'brightness(0.08)';
  ctx.drawImage(wordMaskData, 0, 0);
  ctx.filter = 'none';
  ctx.restore();

  // Engraved runner groove inside cavity
  drawRunnerTree(ctx, 0, cavY + 46, '#050608', 0.9, false);

  // Subtle etched guide-pin circles in B-plate corners
  [
    [bX + 30, bY + 28],
    [bX + bW - 30, bY + 28],
    [bX + 30, bY + bH - 28],
    [bX + bW - 30, bY + bH - 28],
  ].forEach(([gx, gy]) => {
    ctx.beginPath();
    ctx.arc(gx, gy, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1015';
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 220, 238, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, gy, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = '#2c3340';
    ctx.fill();
  });

  // 6 machined ejector pin positions embedded behind the word strokes
  const pinBaseCoords = [
    { x: -206, y: 12 },
    { x: -206, y: 80 },
    { x: -72, y: 46 },
    { x: 64, y: 12 },
    { x: 198, y: 16 },
    { x: 198, y: 80 },
  ];

  // Draw steel ejector pins connecting cavity sockets to the ejected part
  drawEjectorPins(ctx, pinBaseCoords, ejectAmt);

  // Upper moving A-plate + crown platen (lifts high along chrome tie-bars on openAmt)
  const liftY = -openAmt * 88;
  const aBottomY = bY + liftY;
  const aTopY = aBottomY - 78;

  // Steam wisps billowing out of the parting seam as the tool breaks open
  if (openAmt > 0.04) {
    drawSteamPlumes(ctx, openAmt, t);
  }

  // Moving A-Plate (clamping header jaw)
  drawSteelBlock(ctx, bX, aTopY, bW, 78, 8, steelPattern, 1.05);

  // Guide pins hanging downward from A-plate
  [bX + 30, bX + bW - 30].forEach((px) => {
    const pinH = 22 + openAmt * 10;
    const gPin = ctx.createLinearGradient(px - 6, 0, px + 6, 0);
    gPin.addColorStop(0, '#3a414e');
    gPin.addColorStop(0.45, '#e2eaf3');
    gPin.addColorStop(1, '#262b34');
    ctx.fillStyle = gPin;
    ctx.fillRect(px - 5.5, aBottomY, 11, pinH);
  });

  // Upper cooling ports
  drawCoolingPort(ctx, bX + 86, aTopY + 41, heatLevel * 0.72);
  drawCoolingPort(ctx, bX + bW - 86, aTopY + 41, heatLevel * 0.72);

  // Hydraulic press collar & nuts on upper moving platen
  drawSteelBlock(ctx, -448, aTopY - 34, 896, 34, 6, steelPattern, 0.9);
  drawHexNut(ctx, -tieX, aTopY - 17, 44, 22);
  drawHexNut(ctx, tieX, aTopY - 17, 44, 22);

  // Brass sprue bushing & central injection nozzle docked on upper plate
  const sprueGrad = ctx.createLinearGradient(-34, 0, 34, 0);
  sprueGrad.addColorStop(0, '#6e4f1e');
  sprueGrad.addColorStop(0.35, '#e6b85c');
  sprueGrad.addColorStop(0.6, '#b88631');
  sprueGrad.addColorStop(1, '#4f3711');
  ctx.fillStyle = sprueGrad;
  ctx.beginPath();
  ctx.moveTo(-26, aTopY - 58);
  ctx.lineTo(26, aTopY - 58);
  ctx.lineTo(16, aBottomY + 8);
  ctx.lineTo(-16, aBottomY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 228, 168, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Subtle glowing molten orifice tip at bottom of sprue nozzle
  ctx.beginPath();
  ctx.ellipse(0, aBottomY + 8, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = t < 0.04 ? '#ff7c3a' : heatLevel > 0.1 ? '#ffeb9e' : '#5e2212';
  ctx.fill();

  // Engraved parting-line clamp indicator bar (zero gap when clamped)
  if (openAmt < 0.06) {
    ctx.strokeStyle = heatLevel > 0.1 ? 'rgba(255, 130, 52, 0.6)' : 'rgba(244, 241, 234, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bX, bY);
    ctx.lineTo(bX + bW, bY);
    ctx.stroke();
  }

  // Molded polymer part (sits inside B-plate cavity during fill, then lifts cleanly out on pins!)
  const partShiftX = ejectAmt * 30;
  const partShiftY = -ejectAmt * 58;

  if (fillProgress > 0.01) {
    composeMoltenOrCuredWord(fillProgress, heatLevel, glossStrength);

    ctx.save();
    ctx.translate(partShiftX, partShiftY);

    // Offset shadow thrown onto the dark cavity pocket behind the ejected headline
    if (ejectAmt > 0.05) {
      ctx.save();
      ctx.translate(-ejectAmt * 18, ejectAmt * 32);
      ctx.globalAlpha = 0.52 * ejectAmt;
      ctx.filter = 'brightness(0)';
      ctx.drawImage(wordMaskData, -WORD_W / 2, 44 - WORD_H / 2);
      ctx.filter = 'none';
      ctx.restore();
    }

    // Runner tree + sprue slug attached to top edge of the headline shot
    const runnerCol = heatLevel > 0.2 ? '#ff6f28' : '#e03e12';
    drawRunnerTree(
      ctx,
      0,
      cavY + 46,
      runnerCol,
      clamp01(fillProgress * 3.5),
      openAmt > 0.05
    );

    // Thick 3D extruded sidewall depth on the molded glossy part
    const extrudeSteps = Math.round(4 + ejectAmt * 12);
    for (let s = extrudeSteps; s >= 1; s -= 1) {
      const f = s / extrudeSteps;
      ctx.save();
      ctx.translate(-s * 0.72, s * 1.15);
      ctx.globalAlpha = 0.85;
      ctx.filter = `brightness(${0.22 + (1 - f) * 0.3})`;
      ctx.drawImage(partCanvas, -WORD_W / 2, 44 - WORD_H / 2);
      ctx.filter = 'none';
      ctx.restore();
    }

    // Main front glossy/molten face of the word
    ctx.drawImage(partCanvas, -WORD_W / 2, 44 - WORD_H / 2);

    // Subtle crisp molten bloom halo during peak fill pressure
    if (heatLevel > 0.15) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.2 * heatLevel;
      ctx.drawImage(partCanvas, -WORD_W / 2, 44 - WORD_H / 2);
      ctx.restore();
    }

    ctx.restore();
  }

  // Side steel callout ticks (parting line label & clamp tonnage mark)
  ctx.save();
  ctx.font = '600 10px ui-monospace, "SFMono-Regular", Menlo, monospace';
  ctx.fillStyle = 'rgba(244, 241, 234, 0.42)';
  ctx.textAlign = 'left';
  ctx.fillText('PARTING LINE', bX + bW + 58, bY + 4);
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bX + bW + 10, bY);
  ctx.lineTo(bX + bW + 50, bY);
  ctx.stroke();

  if (openAmt > 0.25) {
    ctx.fillStyle = 'rgba(147, 183, 204, 0.85)';
    ctx.fillText(`DAYLIGHT +${Math.round(openAmt * 88)} MM`, bX + bW + 58, bY - openAmt * 44 + 4);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244, 241, 234, 0.36)';
  ctx.fillText(`${CLAMP_TONNAGE}T CLAMP`, bX - 58, bY + 4);
  ctx.beginPath();
  ctx.moveTo(bX - 10, bY);
  ctx.lineTo(bX - 50, bY);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  render(proxy.t);
}

async function init() {
  await document.fonts.ready;
  await document.fonts.load('900 166px "Mona Sans Var"');
  buildBrushedSteelTexture();
  buildSteamSprite();
  buildWordBuffer();
  resize();
  window.addEventListener('resize', resize);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    proxy.t = 1;
    render(1);
    return;
  }

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });
}

init();
