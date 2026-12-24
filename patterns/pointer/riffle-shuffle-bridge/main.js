import gsap from 'gsap';

const TOTAL_CARDS = 52;
const HALF_CARDS = TOTAL_CARDS / 2;
const SPLIT_GAP = 228;
const BRIDGE_FLEX = 122;
const DRAG_MAX_PX = 300;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = document.getElementById('stage');
const canvas = document.getElementById('table-canvas');
const ctx = canvas.getContext('2d');
const leftHit = document.getElementById('left-deck-hit');
const rightHit = document.getElementById('right-deck-hit');
const phaseLabel = document.getElementById('phase-label');
const weaveLabel = document.getElementById('weave-label');
const flexLabel = document.getElementById('flex-label');
const hintLabel = document.getElementById('hint-label');
const progressFill = document.getElementById('progress-fill');
const resetBtn = document.getElementById('reset-btn');

const state = {
  width: 1280,
  height: 720,
  dpr: 1,
  progress: 0,
  targetProgress: 0,
  dragging: false,
  dragSide: 'left',
  dragStartX: 0,
  dragStartProgress: 0,
  pointerX: 0,
  pointerY: 0,
  ripplePhase: 0,
  cardW: 162,
  cardH: 224,
  scale: 1,
};

let feltPatternCanvas = null;
let leftCardSprite = null;
let rightCardSprite = null;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function buildFeltCanvas() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#122a24';
  g.fillRect(0, 0, 256, 256);

  // Subtle woven baize diagonal fibers
  for (let i = 0; i < 4800; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137 + ((i >> 4) * 17)) % 256;
    const light = (i % 3 === 0);
    g.fillStyle = light ? 'rgba(218, 226, 206, 0.032)' : 'rgba(5, 12, 10, 0.055)';
    g.fillRect(x, y, 2, 1);
  }
  g.strokeStyle = 'rgba(214, 198, 160, 0.018)';
  g.lineWidth = 1;
  for (let y = 0; y < 256; y += 4) {
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(256, y + 0.5);
    g.stroke();
  }
  return c;
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function buildCardSprite(variant) {
  const w = 220;
  const h = 304;
  const r = 16;
  const pad = 10;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');

  const isLeft = variant === 'left';
  const primary = isLeft ? '#8b2626' : '#1f3d5c';
  const primaryDark = isLeft ? '#5c1717' : '#14283d';
  const gold = '#d8b46d';
  const ivory = '#f5efe3';

  // Cream linen cardstock base
  roundRectPath(g, 0, 0, w, h, r);
  g.fillStyle = ivory;
  g.fill();

  // Outer card edge bevel
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(130, 114, 92, 0.35)';
  g.stroke();

  // Woven linen crosshatch overlay on border
  g.save();
  roundRectPath(g, 0, 0, w, h, r);
  g.clip();
  g.strokeStyle = 'rgba(120, 102, 74, 0.08)';
  g.lineWidth = 1;
  for (let i = 0; i < w; i += 4) {
    g.beginPath();
    g.moveTo(i + 0.5, 0);
    g.lineTo(i + 0.5, h);
    g.stroke();
  }
  for (let j = 0; j < h; j += 4) {
    g.beginPath();
    g.moveTo(0, j + 0.5);
    g.lineTo(w, j + 0.5);
    g.stroke();
  }

  // Main printed back field
  roundRectPath(g, pad, pad, w - pad * 2, h - pad * 2, 10);
  const bgGrad = g.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, primary);
  bgGrad.addColorStop(1, primaryDark);
  g.fillStyle = bgGrad;
  g.fill();

  // Clip inner ornament
  g.save();
  roundRectPath(g, pad, pad, w - pad * 2, h - pad * 2, 10);
  g.clip();

  // Diagonal art-deco diamond lattice
  g.strokeStyle = 'rgba(216, 180, 109, 0.24)';
  g.lineWidth = 1;
  const step = 18;
  for (let i = -h; i < w + h; i += step) {
    g.beginPath();
    g.moveTo(i, pad);
    g.lineTo(i + h, h - pad);
    g.stroke();
    g.beginPath();
    g.moveTo(i, h - pad);
    g.lineTo(i + h, pad);
    g.stroke();
  }

  // Linen weave over ink
  g.fillStyle = 'rgba(255, 248, 232, 0.035)';
  for (let y = pad; y < h - pad; y += 3) {
    g.fillRect(pad, y, w - pad * 2, 1);
  }
  g.restore();

  // Inner double gold rule
  roundRectPath(g, pad + 6, pad + 6, w - (pad + 6) * 2, h - (pad + 6) * 2, 6);
  g.strokeStyle = gold;
  g.lineWidth = 1.6;
  g.stroke();

  roundRectPath(g, pad + 12, pad + 12, w - (pad + 12) * 2, h - (pad + 12) * 2, 4);
  g.strokeStyle = 'rgba(245, 239, 227, 0.45)';
  g.lineWidth = 0.8;
  g.stroke();

  // Center medallion & compass sunburst
  const cx = w / 2;
  const cy = h / 2;

  // Vertical oval plaque
  g.save();
  g.translate(cx, cy);
  g.beginPath();
  g.ellipse(0, 0, 44, 62, 0, 0, Math.PI * 2);
  g.fillStyle = primaryDark;
  g.fill();
  g.lineWidth = 1.8;
  g.strokeStyle = gold;
  g.stroke();

  // Starburst rays
  g.strokeStyle = 'rgba(245, 239, 227, 0.72)';
  g.lineWidth = 1;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const inner = 10;
    const outer = i % 2 === 0 ? 34 : 22;
    g.beginPath();
    g.moveTo(Math.cos(a) * inner, Math.sin(a) * inner * 1.28);
    g.lineTo(Math.cos(a) * outer, Math.sin(a) * outer * 1.28);
    g.stroke();
  }

  // Center diamond crest
  g.beginPath();
  g.moveTo(0, -18);
  g.lineTo(13, 0);
  g.lineTo(0, 18);
  g.lineTo(-13, 0);
  g.closePath();
  g.fillStyle = ivory;
  g.fill();
  g.strokeStyle = gold;
  g.lineWidth = 1.4;
  g.stroke();

  g.beginPath();
  g.arc(0, 0, 4.2, 0, Math.PI * 2);
  g.fillStyle = primary;
  g.fill();
  g.restore();

  // Corner suit pips
  const corners = [
    [pad + 24, pad + 26],
    [w - pad - 24, pad + 26],
    [pad + 24, h - pad - 26],
    [w - pad - 24, h - pad - 26],
  ];
  g.fillStyle = gold;
  for (const [qx, qy] of corners) {
    g.beginPath();
    if (isLeft) {
      g.moveTo(qx, qy - 7);
      g.lineTo(qx + 5.5, qy);
      g.lineTo(qx, qy + 7);
      g.lineTo(qx - 5.5, qy);
      g.closePath();
    } else {
      g.arc(qx, qy, 5, 0, Math.PI * 2);
    }
    g.fill();
  }

  // Subtle corner flourish line
  g.strokeStyle = 'rgba(216, 180, 109, 0.48)';
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(cx - 28, pad + 38);
  g.lineTo(cx + 28, pad + 38);
  g.moveTo(cx - 28, h - pad - 38);
  g.lineTo(cx + 28, h - pad - 38);
  g.stroke();

  // Top gloss sheen
  const sheen = g.createLinearGradient(0, 0, w * 0.85, h * 0.7);
  sheen.addColorStop(0, 'rgba(255, 250, 240, 0.14)');
  sheen.addColorStop(0.45, 'rgba(255, 250, 240, 0.02)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, w, h);

  g.restore();
  return c;
}

function resize() {
  const rect = stage.getBoundingClientRect();
  state.width = Math.max(320, rect.width);
  state.height = Math.max(200, rect.height);
  state.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(state.width * state.dpr);
  canvas.height = Math.round(state.height * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  state.scale = clamp(Math.min(state.width / 1280, state.height / 720), 0.36, 1.15);
  state.cardW = 166 * state.scale;
  state.cardH = 228 * state.scale;

  updateHitZones();
}

function updateHitZones() {
  const cx = state.width * 0.5;
  const cy = state.height * 0.575;
  const gap = SPLIT_GAP * state.scale;
  const pad = 26 * state.scale;
  const w = state.cardW + pad * 2;
  const h = state.cardH + pad * 2;
  const shift = state.progress * gap * 0.88;

  leftHit.style.width = `${w}px`;
  leftHit.style.height = `${h}px`;
  leftHit.style.left = `${cx - gap + shift - w / 2}px`;
  leftHit.style.top = `${cy - h / 2}px`;

  rightHit.style.width = `${w}px`;
  rightHit.style.height = `${h}px`;
  rightHit.style.left = `${cx + gap - shift - w / 2}px`;
  rightHit.style.top = `${cy - h / 2}px`;
}

// Draw a curved card bent along a horizontal quadratic arc using smooth sliced strips
function drawBentCard(sprite, x, y, w, h, angle, bendX, bendY, shadeAlpha, isLeft) {
  const strips = 28;
  const sw = sprite.width / strips;
  const dw = w / strips;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Drop shadow underneath flexed card
  ctx.save();
  ctx.fillStyle = `rgba(4, 10, 8, ${0.18 + shadeAlpha * 0.22})`;
  ctx.beginPath();
  for (let i = 0; i <= strips; i++) {
    const t = i / strips;
    const u = t - 0.5;
    const px = -w / 2 + t * w;
    const py = -h / 2 + bendY * (1 - 4 * u * u) + 14 * state.scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = strips; i >= 0; i--) {
    const t = i / strips;
    const u = t - 0.5;
    const px = -w / 2 + t * w;
    const py = h / 2 + bendY * (1 - 4 * u * u) + 16 * state.scale;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Render fine card slices along bend parabola so linen card flexes smoothly
  for (let i = 0; i < strips; i++) {
    const t0 = i / strips;
    const t1 = (i + 1) / strips;
    const tm = (t0 + t1) * 0.5;
    const um = tm - 0.5;
    const flexOff = bendY * (1 - 4 * um * um);
    const slope = -8 * bendY * um / Math.max(w, 1);
    const edgeShift = bendX * (1 - 4 * um * um);

    const sx = i * sw;
    const dx = -w / 2 + i * dw + edgeShift;
    const dy = -h / 2 + flexOff;

    ctx.save();
    ctx.transform(1, slope * 0.52, 0, 1, dx, dy);
    ctx.drawImage(sprite, sx, 0, sw + 0.5, sprite.height, 0, 0, dw + 1.0, h);

    // Specular highlight across arch crest, shadow near bent ends
    const crest = Math.max(0, 1 - Math.abs(um) * 2.8);
    if (Math.abs(bendY) > 2) {
      const lit = bendY < 0 ? crest * 0.22 : -crest * 0.08;
      if (lit > 0.01) {
        ctx.fillStyle = `rgba(255, 250, 236, ${lit * Math.min(1, Math.abs(bendY) / 55)})`;
        ctx.fillRect(0, 0, dw + 0.9, h);
      } else {
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.24, Math.abs(um) * 0.26 * (Math.abs(bendY) / 70))})`;
        ctx.fillRect(0, 0, dw + 0.9, h);
      }
    }

    // Subtle linen side edge thickness along bottom edge of slice
    ctx.fillStyle = isLeft ? '#e6dcc8' : '#dcd2bd';
    ctx.fillRect(0, h - 1.5, dw + 0.9, 2.2);
    ctx.restore();
  }

  ctx.restore();
}

function drawTableMarkings(cx, cy, gap, p) {
  const s = state.scale;

  // Centerline brass guide & bridge arc marker
  ctx.save();
  ctx.strokeStyle = `rgba(210, 171, 102, ${lerp(0.32, 0.14, p)})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([4 * s, 6 * s]);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 175 * s);
  ctx.lineTo(cx, cy + 175 * s);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle inlaid ellipse framing the shuffle mat
  ctx.strokeStyle = 'rgba(210, 171, 102, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10 * s, 430 * s, 210 * s, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Registration brackets for resting split packets
  const bracketFade = 1 - smoothstep(0.18, 0.52, p);
  if (bracketFade > 0.02) {
    ctx.strokeStyle = `rgba(210, 171, 102, ${0.42 * bracketFade})`;
    ctx.lineWidth = 1.25;
    const hw = state.cardW * 0.5 + 14 * s;
    const hh = state.cardH * 0.5 + 14 * s;
    const bl = 18 * s;

    for (const side of [-1, 1]) {
      const bx = cx + side * gap;
      ctx.save();
      ctx.translate(bx, cy);
      ctx.rotate(side * 0.075);
      // Four corners
      const corners = [
        [-hw, -hh, 1, 1],
        [hw, -hh, -1, 1],
        [-hw, hh, 1, -1],
        [hw, hh, -1, -1],
      ];
      for (const [x, y, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(x + dx * bl, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + dy * bl);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle directional chevron guide between split halves
    const chevX = lerp(-62 * s, 62 * s, (Math.sin(state.ripplePhase * 2.2) + 1) * 0.5);
    ctx.strokeStyle = `rgba(210, 171, 102, ${0.52 * bracketFade})`;
    ctx.lineWidth = 1.6;
    for (let k = -1; k <= 1; k++) {
      const ox = cx + k * 24 * s + chevX * 0.14;
      const alpha = (1 - Math.abs(k) * 0.25) * bracketFade;
      ctx.strokeStyle = `rgba(210, 171, 102, ${0.62 * alpha})`;
      ctx.beginPath();
      ctx.moveTo(ox - 8 * s, cy - 10 * s);
      ctx.lineTo(ox + 2 * s, cy);
      ctx.lineTo(ox - 8 * s, cy + 10 * s);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(244, 239, 228, ${0.64 * bracketFade})`;
    ctx.font = `600 ${Math.round(10 * s)}px "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('DRAG RIGHT', cx, cy + 32 * s);
  }

  // Labels under resting packets drawn separately above shadow layer later
  // Subtle riffle arc guide during mid phase
  const midGlow = smoothstep(0.28, 0.5, p) * (1 - smoothstep(0.68, 0.88, p));
  if (midGlow > 0.02) {
    ctx.strokeStyle = `rgba(210, 171, 102, ${0.32 * midGlow})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 210 * s, cy + 28 * s);
    ctx.quadraticCurveTo(cx, cy - 120 * s, cx + 210 * s, cy + 28 * s);
    ctx.stroke();

    ctx.fillStyle = `rgba(244, 239, 228, ${0.68 * midGlow})`;
    ctx.font = `600 ${Math.round(10.5 * s)}px "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('INTERWOVEN RIFFLE · ALTERNATING TEETH', cx, cy + state.cardH * 0.5 + 52 * s);
  }

  // Bridge cascade arc hint
  const bridgeGlow = smoothstep(0.7, 0.96, p);
  if (bridgeGlow > 0.02) {
    ctx.strokeStyle = `rgba(210, 171, 102, ${0.34 * bridgeGlow})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 170 * s, cy - 95 * s);
    ctx.quadraticCurveTo(cx, cy - 185 * s, cx + 170 * s, cy - 95 * s);
    ctx.stroke();

    ctx.fillStyle = `rgba(244, 239, 228, ${0.68 * bridgeGlow})`;
    ctx.font = `600 ${Math.round(10.5 * s)}px "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SPRING BRIDGE · WATERFALL CASCADE', cx, cy + 206 * s);
  }

  ctx.restore();
}

function drawPacketThickness(x, y, w, h, angle, count, s, isLeft) {
  const depth = count * 1.15 * s;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Soft cast shadow on baize
  ctx.fillStyle = 'rgba(2, 8, 6, 0.45)';
  roundRectPath(ctx, -w / 2 + (isLeft ? -10 : 12) * s, -h / 2 + depth + 16 * s, w, h, 10 * s);
  ctx.fill();

  // Layered cream linen cardstock edges
  for (let i = Math.min(count, 20); i >= 1; i--) {
    const oy = i * 1.2 * s;
    const tone = i % 2 === 0 ? '#ede4d2' : '#d8ccb4';
    ctx.fillStyle = tone;
    roundRectPath(ctx, -w / 2, -h / 2 + oy, w, h, 9 * s);
    ctx.fill();
  }
  ctx.restore();
}

function drawWaterfallBridge(cx, cy, p) {
  const s = state.scale;
  const bridgeT = smoothstep(0.62, 1.0, p);
  const cascadeCards = 32;

  // Landing deck shadow far beneath waterfall
  ctx.save();
  ctx.fillStyle = `rgba(2, 8, 6, ${0.46 * bridgeT})`;
  roundRectPath(ctx, cx - state.cardW * 0.62, cy + 92 * s, state.cardW * 1.24, state.cardH * 0.46, 14 * s);
  ctx.fill();
  ctx.restore();

  // Unified arched spring bridge spanning gently above the waterfall cascade
  const bridgeSpan = 164 * s;
  const upperArchY = cy - 108 * s;
  ctx.save();
  for (let k = -4; k <= 4; k++) {
    const u = k / 4;
    const isLeft = k % 2 === 0;
    const sprite = isLeft ? leftCardSprite : rightCardSprite;
    const ax = cx + u * bridgeSpan * 0.72;
    const ay = upperArchY + u * u * 26 * s;
    const ang = u * 0.28 * bridgeT;
    drawBentCard(sprite, ax, ay, state.cardW * 0.92, state.cardH * 0.62, ang, 0, -48 * s * bridgeT, 0.35, isLeft);
  }
  ctx.restore();

  // Bottom-to-top ribbon of cascading linen cards spilling down into neat pile
  for (let i = cascadeCards - 1; i >= 0; i--) {
    const frac = i / (cascadeCards - 1);
    const isLeft = i % 2 === 0;
    const sprite = isLeft ? leftCardSprite : rightCardSprite;

    const wave = Math.sin(frac * Math.PI * 1.3 + state.ripplePhase * 1.4);
    const fanSpread = lerp(0, (isLeft ? -1 : 1) * 16 * s, Math.pow(frac, 0.85) * (1 - frac * 0.55));
    const sway = Math.sin(frac * Math.PI) * 6 * s * Math.cos(state.ripplePhase * 1.1);
    const x = cx + fanSpread + sway * (isLeft ? 1 : -1) * 0.3;

    const yTop = cy - 78 * s;
    const yBot = cy + 104 * s;
    const y = lerp(yTop, yBot, Math.pow(frac, 1.1));

    const sc = lerp(1.04, 0.92, frac);
    const w = state.cardW * sc * 1.06;
    const h = state.cardH * sc * 0.5;

    const flexAmount = lerp(-BRIDGE_FLEX * 0.56 * s, -4 * s, Math.pow(frac, 0.76)) * bridgeT;
    const tilt = (isLeft ? -1 : 1) * (1 - frac) * 0.06 + wave * 0.014;

    drawBentCard(sprite, x, y, w, h, tilt, 0, flexAmount, 0.32 + (1 - frac) * 0.34, isLeft);
  }

  // Subtle brass arch tension indicator over flexed bridge crest
  ctx.save();
  ctx.strokeStyle = `rgba(216, 180, 109, ${0.46 * bridgeT})`;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3 * s, 4 * s]);
  ctx.beginPath();
  ctx.moveTo(cx - bridgeSpan * 1.02, cy - 132 * s);
  ctx.quadraticCurveTo(cx, cy - 210 * s, cx + bridgeSpan * 1.02, cy - 132 * s);
  ctx.stroke();
  ctx.restore();
}

function updateTelemetry(p) {
  let phase = 'Split';
  let weaveCount = 0;
  let flexDeg = 0;
  let hint = 'Drag crimson packet across the brass centerline';

  if (p < 0.16) {
    phase = 'Split';
    weaveCount = 0;
    flexDeg = Math.round(p * 30);
  } else if (p < 0.7) {
    const t = smoothstep(0.16, 0.62, p);
    phase = 'Interwoven';
    weaveCount = Math.round(t * TOTAL_CARDS);
    flexDeg = Math.round(lerp(5, 38, t));
    hint = 'Keep dragging right to arch the bridge';
  } else {
    const t = smoothstep(0.7, 1.0, p);
    phase = t > 0.82 ? 'Cascade' : 'Bridge';
    weaveCount = TOTAL_CARDS;
    flexDeg = Math.round(lerp(38, 64, t));
    hint = 'Waterfall active · Release or split deck to replay';
  }

  phaseLabel.textContent = phase;
  weaveLabel.textContent = `${weaveCount} / ${TOTAL_CARDS}`;
  flexLabel.textContent = `${flexDeg}\u00B0`;
  hintLabel.textContent = hint;
  progressFill.style.width = `${(p * 100).toFixed(1)}%`;
  leftHit.setAttribute('aria-valuenow', String(Math.round(p * 100)));
}

function render() {
  const { width, height, scale: s, progress: p } = state;
  const cx = width * 0.5;
  const cy = height * 0.575;
  const gap = SPLIT_GAP * s;

  // Base green baize gradient
  const grad = ctx.createRadialGradient(cx, cy - 20 * s, 40 * s, cx, cy, Math.max(width, height) * 0.72);
  grad.addColorStop(0, '#1d4037');
  grad.addColorStop(0.55, '#122923');
  grad.addColorStop(1, '#091512');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Tiled woven baize texture
  if (feltPatternCanvas) {
    const pat = ctx.createPattern(feltPatternCanvas, 'repeat');
    if (pat) {
      ctx.globalAlpha = 0.52;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }
  }

  // Table markings & centerline
  drawTableMarkings(cx, cy, gap, p);

  // Transition between 3 signature stages:
  // 0.0 -> 0.5: Split packets approach & interlace into dramatic interwoven riffle fan
  // 0.5 -> 1.0: Interwoven seam lifts, bows upward into spring bridge, and cascades downward like a waterfall
  const riffleIn = smoothstep(0.06, 0.52, p);
  const cascadeBlend = smoothstep(0.66, 0.92, p);

  if (cascadeBlend < 0.98) {
    ctx.save();
    ctx.globalAlpha = 1 - cascadeBlend;

    // Closing packet gap
    const curGap = lerp(gap, 42 * s, smoothstep(0, 0.52, p));
    const liftY = lerp(0, -18 * s, riffleIn);
    const tiltBase = lerp(0.075, 0.24, riffleIn);

    // Draw packet stack thickness underneath separated halves
    const stackAlpha = 1 - smoothstep(0.18, 0.54, p);
    if (stackAlpha > 0.04) {
      ctx.save();
      ctx.globalAlpha = stackAlpha * (1 - cascadeBlend);
      drawPacketThickness(cx - curGap, cy + liftY, state.cardW, state.cardH, -tiltBase, HALF_CARDS, s, true);
      drawPacketThickness(cx + curGap, cy + liftY, state.cardW, state.cardH, tiltBase, HALF_CARDS, s, false);
      ctx.restore();
    }

    // Draw individual interwoven cards alternating Left / Right from bottom to top
    const drawCount = 16; // Crisp visible alternating linen teeth per half
    for (let i = 0; i < drawCount; i++) {
      const f = i / (drawCount - 1); // 0 bottom, 1 top

      // Left card interlace curve
      const lWave = Math.sin(f * Math.PI + state.ripplePhase * 2.0) * 3 * s * riffleIn;
      const lx = lerp(cx - curGap - f * 2 * s, cx - lerp(118 * s, 26 * s, f * 0.45) + f * 64 * s, riffleIn);
      const ly = cy + liftY + (drawCount - 1 - i) * lerp(1.6 * s, -4.6 * s, riffleIn) + lWave;
      const lAngle = lerp(-tiltBase, lerp(-0.32, -0.05, f), riffleIn);
      const lFlex = lerp(0, -48 * s * (0.45 + 0.55 * f), riffleIn);

      drawBentCard(leftCardSprite, lx, ly, state.cardW * lerp(1, 0.94, riffleIn), state.cardH * lerp(1, 0.92, riffleIn), lAngle, 0, lFlex, 0.25 + f * 0.35, true);

      // Right card interlace curve (slightly offset vertically so alternating teeth clearly interlock!)
      const rWave = Math.sin(f * Math.PI + state.ripplePhase * 2.0 + 1.2) * 3 * s * riffleIn;
      const rx = lerp(cx + curGap + f * 2 * s, cx + lerp(118 * s, 26 * s, f * 0.45) - f * 64 * s, riffleIn);
      const ry = cy + liftY + (drawCount - 1 - i - 0.5) * lerp(1.6 * s, -4.6 * s, riffleIn) + rWave;
      const rAngle = lerp(tiltBase, lerp(0.32, 0.05, f), riffleIn);
      const rFlex = lerp(0, -48 * s * (0.45 + 0.55 * f), riffleIn);

      drawBentCard(rightCardSprite, rx, ry, state.cardW * lerp(1, 0.94, riffleIn), state.cardH * lerp(1, 0.92, riffleIn), rAngle, 0, rFlex, 0.25 + f * 0.35, false);
    }

    // Subtle brass interlace seam line flashing across the woven teeth
    if (riffleIn > 0.25) {
      ctx.save();
      ctx.globalAlpha = riffleIn * (1 - cascadeBlend) * 0.5;
      const seamGrad = ctx.createLinearGradient(cx, cy - 135 * s, cx, cy + 95 * s);
      seamGrad.addColorStop(0, 'rgba(216, 180, 109, 0)');
      seamGrad.addColorStop(0.5, 'rgba(216, 180, 109, 0.95)');
      seamGrad.addColorStop(1, 'rgba(216, 180, 109, 0)');
      ctx.strokeStyle = seamGrad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 135 * s);
      ctx.lineTo(cx, cy + 95 * s);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // Waterfall spring bridge layer
  if (cascadeBlend > 0.02) {
    ctx.save();
    ctx.globalAlpha = cascadeBlend;
    drawWaterfallBridge(cx, cy, p);
    ctx.restore();
  }

  // Packet labels drawn cleanly above shadows when resting apart
  const restLabelAlpha = 1 - smoothstep(0.18, 0.5, p);
  if (restLabelAlpha > 0.04) {
    ctx.save();
    ctx.fillStyle = `rgba(218, 186, 122, ${0.88 * restLabelAlpha})`;
    ctx.font = `600 ${Math.round(11 * s)}px "Inter Var", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('PACKET A · 26', cx - gap, cy + state.cardH * 0.5 + 64 * s);
    ctx.fillText('PACKET B · 26', cx + gap, cy + state.cardH * 0.5 + 64 * s);
    ctx.restore();
  }

  // Subtle ambient lamp vignette on top
  const vig = ctx.createRadialGradient(cx, cy - 40 * s, Math.min(width, height) * 0.26, cx, cy, Math.max(width, height) * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3, 9, 7, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  updateTelemetry(p);
}

function tick(_, dtMs) {
  const dt = Math.min(dtMs || 16.67, 50) / 1000;
  if (!REDUCED) {
    state.ripplePhase += dt * (state.progress > 0.3 ? 1.85 : 1.0);
  }
  const follow = state.dragging ? 0.34 : 0.14;
  if (REDUCED) {
    state.progress = state.targetProgress;
  } else {
    state.progress += (state.targetProgress - state.progress) * follow;
  }
  if (Math.abs(state.targetProgress - state.progress) < 0.0008) {
    state.progress = state.targetProgress;
  }
  updateHitZones();
  render();
}

function startDrag(side, e) {
  e.preventDefault();
  state.dragging = true;
  state.dragSide = side;
  state.dragStartX = e.clientX;
  state.dragStartProgress = state.targetProgress;
  const el = side === 'left' ? leftHit : rightHit;
  el.setPointerCapture?.(e.pointerId);
}

function moveDrag(e) {
  if (!state.dragging) return;
  const dx = e.clientX - state.dragStartX;
  const dir = state.dragSide === 'left' ? 1 : -1;
  const delta = (dx * dir) / (DRAG_MAX_PX * Math.min(1, state.width / 1280 + 0.1));
  state.targetProgress = clamp(state.dragStartProgress + delta, 0, 1);
  if (REDUCED) state.progress = state.targetProgress;
}

function endDrag() {
  state.dragging = false;
}

leftHit.addEventListener('pointerdown', (e) => startDrag('left', e));
rightHit.addEventListener('pointerdown', (e) => startDrag('right', e));
window.addEventListener('pointermove', moveDrag);
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

leftHit.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') {
    state.targetProgress = clamp(state.targetProgress + 0.25, 0, 1);
  } else if (e.key === 'ArrowLeft') {
    state.targetProgress = clamp(state.targetProgress - 0.25, 0, 1);
  }
});

resetBtn.addEventListener('click', () => {
  if (REDUCED) {
    state.targetProgress = 0;
    state.progress = 0;
  } else {
    gsap.to(state, { targetProgress: 0, duration: 0.72, ease: 'power3.inOut' });
  }
});

window.addEventListener('resize', resize);

feltPatternCanvas = buildFeltCanvas();
leftCardSprite = buildCardSprite('left');
rightCardSprite = buildCardSprite('right');
resize();
render();
gsap.ticker.add(tick);
