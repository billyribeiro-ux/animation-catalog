import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable knobs matching pattern.json
const SCRUB = 0.6;
const GRAIN_COUNT = 12800;
const BUILD_END = 0.64;
const SWEEP_START = 0.72;
const SWEEP_END = 0.96;

const PALETTE = [
  [45, 94, 199],   // 0: mineral lapis blue
  [20, 60, 152],   // 1: deep ultramarine
  [204, 58, 43],   // 2: cinnabar red
  [158, 34, 28],   // 3: iron vermilion
  [42, 168, 165],  // 4: malachite turquoise
  [224, 168, 56],  // 5: saffron ochre
  [242, 234, 214], // 6: bone white marble
  [242, 198, 92],  // 7: gilded sparkle gold
];

const CHAPTERS = [
  {
    at: 0,
    eyebrow: 'Sacred Geometry · 01 / 04',
    name: 'Ch. I — Chalk & Seed',
    dot: '#cc3a2b',
    lead: 'White chalk establishes the four compass lines as the first lapis and cinnabar seed grains settle at the navel.',
    hint: 'Scroll to pour outward · Final drag clears slate',
  },
  {
    at: 0.24,
    eyebrow: 'Sacred Geometry · 02 / 04',
    name: 'Ch. II — Lotus Ring',
    dot: '#2d5ec7',
    lead: 'Sixteen lotus petals expand outward from the vajra star in alternating lapis, turquoise, and mineral red.',
    hint: 'Building radially from centre to palace wall',
  },
  {
    at: 0.50,
    eyebrow: 'Sacred Geometry · 03 / 04',
    name: 'Ch. III — Four Gates',
    dot: '#dca236',
    lead: 'Cardinal quadrants and stepped temple gates seal the square mandala beneath a radiant outer ring of flame.',
    hint: 'Continue scrolling to sweep the board bare',
  },
  {
    at: 0.72,
    eyebrow: 'Sacred Geometry · 04 / 04',
    name: 'Ch. IV — One Sweep',
    dot: '#989389',
    lead: 'A single rosewood blade crosses the slate in one deliberate drag, returning eight thousand grains to nothing.',
    hint: 'Impermanence complete · Slate returned bare',
  },
];

// Deterministic PRNG (mulberry32)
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

const rng = mulberry32(20261224);

// Build sacred geometry grain table in normalized board coords [-1, 1]
function classifyPoint(x, y) {
  const r = Math.hypot(x, y);
  const a = Math.atan2(y, x);
  const absX = Math.abs(x);
  const absY = Math.abs(y);
  const sq = Math.max(absX, absY);
  const diamond = absX + absY;

  // 1. Center bindu seed
  if (r < 0.055) return r < 0.025 ? 7 : 6;

  // 2. Inner 8-petal lotus core
  const innerLotus = 0.145 + 0.055 * Math.pow(Math.abs(Math.cos(4 * a)), 0.75);
  if (r < innerLotus) {
    return r < 0.11 ? 0 : Math.abs(Math.sin(4 * a)) < 0.22 ? 7 : 2;
  }

  // 3. Vajra star ring
  if (r < 0.28) {
    const wave = Math.cos(8 * a);
    if (r < 0.22 + 0.045 * wave) {
      return wave > 0.2 ? 4 : 1;
    }
    return 5;
  }

  // 4. Mid 16-petal lotus ring
  const midLotus = 0.365 + 0.072 * Math.pow(Math.abs(Math.cos(8 * a)), 0.7);
  if (r < midLotus) {
    const petal = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 16) % 4;
    if (r > midLotus - 0.018) return 6;
    if (petal === 0) return 2;
    if (petal === 1) return 0;
    if (petal === 2) return 5;
    return 4;
  }

  // 5. Inner circular pearl band
  if (r >= 0.445 && r < 0.478) {
    return Math.cos(32 * a) > 0.25 ? 6 : 1;
  }

  // 6. Square palace courtyard & 4 cardinal quadrants + 4 T-gates
  const wallOuter = 0.675;
  const wallInner = 0.595;
  const inGateX = absX < 0.11 && absY >= wallInner - 0.02 && absY <= 0.79;
  const inGateY = absY < 0.11 && absX >= wallInner - 0.02 && absX <= 0.79;
  const inGateCapX = absX < 0.18 && absY >= 0.72 && absY <= 0.79;
  const inGateCapY = absY < 0.18 && absX >= 0.72 && absX <= 0.79;

  if (inGateCapX || inGateCapY) {
    return sq > 0.76 ? 5 : 2;
  }
  if (inGateX || inGateY) {
    return (inGateX ? absX : absY) < 0.045 ? 7 : 6;
  }

  if (sq < wallInner) {
    if (r < 0.485) return 7;
    // Cardinal triangle quadrants
    if (absX > absY) {
      return x > 0 ? 0 : 4; // East blue, West turquoise
    } else {
      return y > 0 ? 2 : 5; // South red, North ochre
    }
  }

  // Multi-stripe palace wall
  if (sq >= wallInner && sq <= wallOuter) {
    const band = (sq - wallInner) / (wallOuter - wallInner);
    if (band < 0.16) return 6;
    if (band < 0.38) return 2;
    if (band < 0.56) return 7;
    if (band < 0.78) return 0;
    return 3;
  }

  // Outer corner lotus discs inside the circle
  if (sq > wallOuter && diamond < 1.18 && r < 0.81) {
    const cornerWave = Math.sin(12 * a) * Math.cos(12 * r * Math.PI);
    return cornerWave > 0 ? 4 : 1;
  }

  // 7. Outer sacred ring of flame / 32 petals
  if (r >= 0.795 && r < 0.822) {
    return 6;
  }
  if (r >= 0.822 && r < 0.945) {
    const flame = Math.pow(Math.abs(Math.cos(16 * a)), 0.85);
    const tip = 0.84 + 0.095 * flame;
    if (r < tip) {
      const idx = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 32) % 4;
      if (r > tip - 0.022) return 7;
      return idx === 0 ? 2 : idx === 1 ? 0 : idx === 2 ? 5 : 4;
    }
    return -1;
  }

  // Outer rim pearl dots
  if (r >= 0.945 && r < 0.978 && Math.cos(48 * a) > 0.32) {
    return 6;
  }

  return -1;
}

// Flat typed arrays for zero-allocation frame loop
const gx = new Float32Array(GRAIN_COUNT);
const gy = new Float32Array(GRAIN_COUNT);
const gColor = new Uint8Array(GRAIN_COUNT);
const gSize = new Float32Array(GRAIN_COUNT);
const gBirth = new Float32Array(GRAIN_COUNT);
const gSparkle = new Float32Array(GRAIN_COUNT);
const gJitterX = new Float32Array(GRAIN_COUNT);
const gJitterY = new Float32Array(GRAIN_COUNT);

let placed = 0;
let attempts = 0;

// Seed dense core first so frame 0 reads vividly as the mandala's beginning
while (placed < GRAIN_COUNT && attempts < GRAIN_COUNT * 18) {
  attempts++;
  let x, y;
  if (placed < 1400) {
    const rr = Math.pow(rng(), 0.72) * 0.24;
    const aa = rng() * Math.PI * 2;
    x = Math.cos(aa) * rr;
    y = Math.sin(aa) * rr;
  } else {
    const rr = Math.pow(rng(), 0.56) * 0.98;
    const aa = rng() * Math.PI * 2;
    x = Math.cos(aa) * rr;
    y = Math.sin(aa) * rr;
  }

  const col = classifyPoint(x, y);
  if (col < 0) continue;

  const r = Math.hypot(x, y);
  const angleNorm = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);

  gx[placed] = x;
  gy[placed] = y;
  gColor[placed] = col;
  gSize[placed] = 1.6 + rng() * 2.1;
  // Center seed visible from p = 0 (~14% radius already settled)
  const rawBirth = r < 0.14 ? (r / 0.14) * 0.01 : ((r - 0.14) / 0.85) * BUILD_END;
  gBirth[placed] = Math.max(0, Math.min(BUILD_END, rawBirth + (rng() - 0.5) * 0.032 + angleNorm * 0.01));
  gSparkle[placed] = rng();
  gJitterX[placed] = (rng() - 0.5) * 0.018;
  gJitterY[placed] = (rng() - 0.5) * 0.018;
  placed++;
}
const TOTAL_GRAINS = placed;

// DOM refs
const canvas = document.getElementById('mandala-canvas');
const ctx = canvas.getContext('2d');
const eyebrowLabel = document.getElementById('eyebrow-label');
const phaseDot = document.getElementById('phase-dot');
const chapterLead = document.getElementById('chapter-lead');
const chapterName = document.getElementById('chapter-name');
const grainCountEl = document.getElementById('grain-count');
const progressFill = document.getElementById('progress-fill');
const phaseHint = document.getElementById('phase-hint');

// Offscreen slate board cache (rebuilt on resize)
const boardCanvas = document.createElement('canvas');
const boardCtx = boardCanvas.getContext('2d');

let vw = 1280;
let vh = 720;
let dpr = 1;
let cx = 820;
let cy = 360;
let boardSize = 590;
let radius = 265;
let lastChapterIdx = -1;

function buildBoardTexture() {
  const pad = Math.round(boardSize * 0.06);
  const full = Math.round(boardSize + pad * 2);
  boardCanvas.width = Math.max(1, Math.round(full * dpr));
  boardCanvas.height = Math.max(1, Math.round(full * dpr));
  boardCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  boardCtx.clearRect(0, 0, full, full);

  const bx = pad;
  const by = pad;
  const bs = boardSize;
  const half = bs / 2;
  const bCx = bx + half;
  const bCy = by + half;

  // Drop shadow behind raised ritual board
  boardCtx.save();
  boardCtx.shadowColor = 'rgba(0,0,0,0.65)';
  boardCtx.shadowBlur = 42;
  boardCtx.shadowOffsetY = 18;
  boardCtx.fillStyle = '#18191e';
  boardCtx.fillRect(bx - 12, by - 12, bs + 24, bs + 24);
  boardCtx.restore();

  // Outer lacquered rosewood bezel frame
  const woodGrad = boardCtx.createLinearGradient(bx - 12, by - 12, bx + bs + 12, by + bs + 12);
  woodGrad.addColorStop(0, '#3a2720');
  woodGrad.addColorStop(0.5, '#261a15');
  woodGrad.addColorStop(1, '#1b120e');
  boardCtx.fillStyle = woodGrad;
  boardCtx.fillRect(bx - 12, by - 12, bs + 24, bs + 24);

  // Subtle brass corner brackets
  boardCtx.strokeStyle = 'rgba(205, 168, 96, 0.55)';
  boardCtx.lineWidth = 1.5;
  const br = 22;
  const corners = [
    [bx - 11, by - 11, 1, 1],
    [bx + bs + 11, by - 11, -1, 1],
    [bx - 11, by + bs + 11, 1, -1],
    [bx + bs + 11, by + bs + 11, -1, -1],
  ];
  for (const [qx, qy, dx, dy] of corners) {
    boardCtx.beginPath();
    boardCtx.moveTo(qx, qy + dy * br);
    boardCtx.lineTo(qx, qy);
    boardCtx.lineTo(qx + dx * br, qy);
    boardCtx.stroke();
  }

  // Deep matte slate sand-board interior
  const slateGrad = boardCtx.createRadialGradient(bCx, bCy, bs * 0.05, bCx, bCy, bs * 0.72);
  slateGrad.addColorStop(0, '#1f232c');
  slateGrad.addColorStop(0.62, '#161920');
  slateGrad.addColorStop(1, '#111319');
  boardCtx.fillStyle = slateGrad;
  boardCtx.fillRect(bx, by, bs, bs);

  // Fine mineral grain sheen across bare slate
  const tRng = mulberry32(99117);
  for (let i = 0; i < 2400; i++) {
    const px = bx + tRng() * bs;
    const py = by + tRng() * bs;
    const light = tRng() > 0.5;
    boardCtx.fillStyle = light ? 'rgba(220,215,200,0.03)' : 'rgba(0,0,0,0.08)';
    boardCtx.fillRect(px, py, 1.5, 1.5);
  }

  // Subtle brushed horizontal texture lines
  boardCtx.fillStyle = 'rgba(255,255,255,0.014)';
  for (let y = by; y < by + bs; y += 6) {
    boardCtx.fillRect(bx, y, bs, 1);
  }

  // Etched chalk compass construction lines (visible on bare board & early build)
  const rLocal = bs * 0.445;
  boardCtx.strokeStyle = 'rgba(232, 224, 206, 0.14)';
  boardCtx.lineWidth = 1;

  // Concentric guide circles
  for (const frac of [0.22, 0.46, 0.81, 0.96]) {
    boardCtx.beginPath();
    boardCtx.arc(bCx, bCy, rLocal * frac, 0, Math.PI * 2);
    boardCtx.stroke();
  }

  // Inner palace square guide
  const sqSide = rLocal * 0.675 * 2;
  boardCtx.strokeRect(bCx - sqSide / 2, bCy - sqSide / 2, sqSide, sqSide);

  // Cardinal and diagonal compass lines
  boardCtx.beginPath();
  for (let k = 0; k < 4; k++) {
    const ang = (k * Math.PI) / 4;
    boardCtx.moveTo(bCx - Math.cos(ang) * (half - 10), bCy - Math.sin(ang) * (half - 10));
    boardCtx.lineTo(bCx + Math.cos(ang) * (half - 10), bCy + Math.sin(ang) * (half - 10));
  }
  boardCtx.stroke();

  // Subtle inset rim shadow
  boardCtx.strokeStyle = 'rgba(0,0,0,0.55)';
  boardCtx.lineWidth = 3;
  boardCtx.strokeRect(bx + 1.5, by + 1.5, bs - 3, bs - 3);
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(vw * dpr));
  canvas.height = Math.max(1, Math.round(vh * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (vw <= 720) {
    boardSize = Math.min(vw * 0.86, vh * 0.82);
    cx = vw * 0.5;
    cy = vh * 0.5;
  } else {
    const leftClear = Math.min(390, vw * 0.34);
    const availW = vw - leftClear - 48;
    const availH = vh - 86;
    boardSize = Math.max(260, Math.min(availW, availH, 620));
    cx = leftClear + availW * 0.5;
    cy = vh * 0.5;
  }
  radius = boardSize * 0.445;
  buildBoardTexture();
}

function updateCopy(p, activeGrains) {
  let idx = 0;
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    if (p >= CHAPTERS[i].at) {
      idx = i;
      break;
    }
  }
  if (idx !== lastChapterIdx) {
    lastChapterIdx = idx;
    const ch = CHAPTERS[idx];
    eyebrowLabel.textContent = ch.eyebrow;
    phaseDot.style.background = ch.dot;
    phaseDot.style.boxShadow = `0 0 10px ${ch.dot}`;
    chapterLead.textContent = ch.lead;
    chapterName.textContent = ch.name;
    phaseHint.textContent = ch.hint;
  }
  grainCountEl.textContent = `${activeGrains.toLocaleString('en-US')} grains`;
  progressFill.style.width = `${Math.round(p * 100)}%`;
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  ctx.clearRect(0, 0, vw, vh);

  // Subtle architectural aura behind the board
  const auraAlpha = p < SWEEP_START ? 0.22 + 0.14 * (p / BUILD_END) : Math.max(0.08, 0.36 * (1 - (p - SWEEP_START) / (1 - SWEEP_START)));
  const aura = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, boardSize * 0.9);
  aura.addColorStop(0, `rgba(45, 94, 199, ${auraAlpha * 0.55})`);
  aura.addColorStop(0.55, `rgba(204, 58, 43, ${auraAlpha * 0.22})`);
  aura.addColorStop(1, 'rgba(11, 13, 18, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, vw, vh);

  // Draw cached slate ritual board
  const pad = Math.round(boardSize * 0.06);
  const full = Math.round(boardSize + pad * 2);
  ctx.drawImage(boardCanvas, cx - full / 2, cy - full / 2, full, full);

  // Sweep position across the board (left-to-right drag in final chapter)
  const sweepT = p <= SWEEP_START ? 0 : Math.min(1, (p - SWEEP_START) / (SWEEP_END - SWEEP_START));
  const easedSweep = sweepT < 1 ? 1 - Math.pow(1 - sweepT, 1.8) : 1;
  const boardLeft = cx - boardSize / 2;
  const boardRight = cx + boardSize / 2;
  const brushX = boardLeft - 24 + easedSweep * (boardSize + 58);
  const isSweeping = p > SWEEP_START && p < 0.99;

  // Draw subtle chalk ghost ring / residue trail on bare board after sweep
  if (sweepT > 0.05) {
    const residueW = Math.min(boardSize, Math.max(0, brushX - boardLeft));
    if (residueW > 4) {
      const dustGrad = ctx.createLinearGradient(brushX - 50, cy, brushX + 12, cy);
      dustGrad.addColorStop(0, 'rgba(182, 165, 138, 0)');
      dustGrad.addColorStop(0.85, `rgba(182, 165, 138, ${0.14 * (1 - sweepT * 0.72)})`);
      dustGrad.addColorStop(1, 'rgba(182, 165, 138, 0)');
      ctx.fillStyle = dustGrad;
      ctx.fillRect(boardLeft, cy - boardSize / 2 + 2, residueW, boardSize - 4);
    }
  }

  // Soft under-bed pigment glow behind poured mineral rings so sacred gates read vividly
  if (p > 0.08 && sweepT < 0.98) {
    const revealR = Math.min(radius * 0.98, Math.max(radius * 0.12, (p / BUILD_END) * radius));
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.max(boardLeft, brushX), cy - boardSize / 2, Math.max(0, boardRight - Math.max(boardLeft, brushX)), boardSize);
    ctx.clip();
    ctx.beginPath();
    ctx.arc(cx, cy, revealR, 0, Math.PI * 2);
    ctx.clip();

    // Subtle concentric mineral tint rings beneath the crisp grains
    const sqHalf = radius * 0.635;
    ctx.fillStyle = 'rgba(45, 94, 199, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.93, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(204, 58, 43, 0.14)';
    ctx.fillRect(cx - sqHalf, cy - sqHalf, sqHalf * 2, sqHalf * 2);

    ctx.strokeStyle = 'rgba(224, 168, 56, 0.34)';
    ctx.lineWidth = Math.max(2, radius * 0.032);
    ctx.strokeRect(cx - sqHalf, cy - sqHalf, sqHalf * 2, sqHalf * 2);

    // 4 stepped temple gate footprints
    const gw = radius * 0.22;
    const gd = radius * 0.16;
    ctx.fillStyle = 'rgba(204, 58, 43, 0.22)';
    ctx.fillRect(cx - gw / 2, cy - sqHalf - gd, gw, gd);
    ctx.fillRect(cx - gw / 2, cy + sqHalf, gw, gd);
    ctx.fillRect(cx - sqHalf - gd, cy - gw / 2, gd, gw);
    ctx.fillRect(cx + sqHalf, cy - gw / 2, gd, gw);

    ctx.restore();
  }

  // Draw settled mineral grains (fast batched path per color)
  const scaleFactor = Math.max(0.55, radius / 260);
  let activeCount = 0;

  // Batch arrays by color for high-speed canvas rendering
  for (let c = 0; c < PALETTE.length; c++) {
    const [cr, cg, cb] = PALETTE[c];
    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;

    for (let i = 0; i < TOTAL_GRAINS; i++) {
      if (gColor[i] !== c) continue;
      if (p < gBirth[i]) continue;

      const x = cx + gx[i] * radius;
      const y = cy + gy[i] * radius;

      // Swept away behind the moving wooden blade
      if (sweepT > 0) {
        if (x < brushX - 10) {
          // Completely swept to bare board except rare stray speck near end
          continue;
        }
        // Narrow crest of mixed mineral sand pushed right ahead of the blade
        if (x < brushX + 26 && sweepT < 0.995) {
          const push = (brushX + 26 - x) / 36;
          const sx = brushX + 6 + gJitterX[i] * radius * 0.9 + push * 14;
          const sy = y + gJitterY[i] * radius * 1.4;
          if (sx < boardRight + 20) {
            ctx.fillRect(sx, sy, gSize[i] * scaleFactor, gSize[i] * scaleFactor);
            activeCount++;
          }
          continue;
        }
      }

      // Freshly landing grains show slight scatter right at build front
      const age = p - gBirth[i];
      let px = x;
      let py = y;
      let sz = gSize[i] * scaleFactor;
      if (age < 0.045 && p < BUILD_END + 0.04 && p > 0.02) {
        const settle = 1 - age / 0.045;
        px += gJitterX[i] * radius * settle * 0.8;
        py += gJitterY[i] * radius * settle * 0.8;
        sz *= 1 + settle * 0.55;
      }

      ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
      activeCount++;
    }
  }

  // Grain sparkle highlights on mineral facets (most luminous at peak mandala)
  const sparkleGain = p < BUILD_END
    ? 0.45 + 0.55 * (p / BUILD_END)
    : p < SWEEP_START
      ? 1
      : Math.max(0, 1 - sweepT * 1.25);

  if (sparkleGain > 0.06) {
    ctx.save();
    for (let i = 0; i < TOTAL_GRAINS; i += 24) {
      if (p < gBirth[i]) continue;
      const x = cx + gx[i] * radius;
      const y = cy + gy[i] * radius;
      if (sweepT > 0 && x < brushX + 20) continue;

      const glint = 0.5 + 0.5 * Math.sin(gSparkle[i] * 62.0 + p * 18.0);
      if (glint < 0.68) continue;
      const alpha = ((glint - 0.68) / 0.32) * sparkleGain * 0.88;
      const s = (1.6 + glint * 2.2) * scaleFactor;

      ctx.fillStyle = `rgba(255, 248, 224, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(x, y - s * 1.4);
      ctx.lineTo(x + s * 0.35, y - s * 0.35);
      ctx.lineTo(x + s * 1.4, y);
      ctx.lineTo(x + s * 0.35, y + s * 0.35);
      ctx.lineTo(x, y + s * 1.4);
      ctx.lineTo(x - s * 0.35, y + s * 0.35);
      ctx.lineTo(x - s * 1.4, y);
      ctx.lineTo(x - s * 0.35, y - s * 0.35);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Active Chak-pur funnel indicator during pouring (early chapter only, clean completed mandala at stop 1)
  if (p < BUILD_END - 0.02) {
    const activeR = Math.max(0.12, Math.min(0.95, 0.12 + (p / BUILD_END) * 0.83));
    const tipAngle = -Math.PI * 0.28 + p * Math.PI * 2.2;
    const tx = cx + Math.cos(tipAngle) * activeR * radius;
    const ty = cy + Math.sin(tipAngle) * activeR * radius;

    // Fine pouring hairline & brass funnel tip
    ctx.save();
    ctx.strokeStyle = 'rgba(242, 204, 118, 0.52)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, activeR * radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small brass funnel shadow & body hovering at active ring
    ctx.translate(tx, ty);
    ctx.rotate(tipAngle + Math.PI * 0.65);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(14, 34);
    ctx.lineTo(-4, 38);
    ctx.closePath();
    ctx.fill();

    const funnelGrad = ctx.createLinearGradient(-6, 0, 12, 42);
    funnelGrad.addColorStop(0, '#f3d284');
    funnelGrad.addColorStop(0.5, '#c48f3e');
    funnelGrad.addColorStop(1, '#714d1c');
    ctx.fillStyle = funnelGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(11, 44);
    ctx.lineTo(-5, 44);
    ctx.closePath();
    ctx.fill();

    // Specular tip dot
    ctx.fillStyle = '#fff3d1';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sweeping rosewood blade during sweep & resting cleanly beyond board rim after
  if (p >= SWEEP_START) {
    const bladeTop = cy - boardSize / 2 - 22;
    const bladeH = boardSize + 44;
    const bxDraw = Math.min(boardRight + 18, brushX);

    ctx.save();
    // Moving shadow thrown onto slate
    const shGrad = ctx.createLinearGradient(bxDraw - 26, cy, bxDraw + 4, cy);
    shGrad.addColorStop(0, 'rgba(0,0,0,0)');
    shGrad.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(bxDraw - 26, bladeTop + 6, 30, bladeH - 12);

    // Subtle mixed-pigment heap collected on final rest edge
    if (sweepT > 0.72) {
      const heapAlpha = 0.28 + (isSweeping ? 0.22 : 0.08);
      const heapGrad = ctx.createLinearGradient(boardRight - 14, cy, boardRight + 14, cy);
      heapGrad.addColorStop(0, 'rgba(0,0,0,0)');
      heapGrad.addColorStop(0.55, `rgba(118, 92, 114, ${heapAlpha})`);
      heapGrad.addColorStop(1, 'rgba(204, 152, 92, 0)');
      ctx.fillStyle = heapGrad;
      ctx.fillRect(boardRight - 14, cy - boardSize * 0.44, 28, boardSize * 0.88);
    }

    // Rosewood & brass brush bar
    const barGrad = ctx.createLinearGradient(bxDraw - 6, cy, bxDraw + 10, cy);
    barGrad.addColorStop(0, '#5c3c2e');
    barGrad.addColorStop(0.42, '#8b5e44');
    barGrad.addColorStop(0.75, '#c9a25c');
    barGrad.addColorStop(1, '#34221a');
    ctx.fillStyle = barGrad;
    ctx.fillRect(bxDraw - 5, bladeTop, 12, bladeH);

    ctx.restore();
  }

  // Minimal corner coordinate ticks on outer board frame
  ctx.fillStyle = 'rgba(201, 183, 150, 0.55)';
  ctx.font = '500 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - boardSize / 2 - 20);
  ctx.fillText('S', cx, cy + boardSize / 2 + 28);
  ctx.textAlign = 'right';
  ctx.fillText('W', cx - boardSize / 2 - 20, cy + 4);
  ctx.textAlign = 'left';
  ctx.fillText('E', cx + boardSize / 2 + 20, cy + 4);

  updateCopy(p, activeCount);
}

resize();
render(0);

const proxy = { p: 0 };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const tween = gsap.to(proxy, {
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
