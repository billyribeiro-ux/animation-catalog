import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const FURROW_PITCH = 18;
const RING_COUNT = 5;

const VIEW_W = 1280;
const VIEW_H = 608;
// Gravel court inset inside weathered cedar timber borders
const FIELD = { x: 48, y: 34, w: 1184, h: 536 };

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const lightLabel = document.getElementById('lightLabel');
const pctVal = document.getElementById('pctVal');
const meterFill = document.getElementById('meterFill');
const scrollCue = document.getElementById('scrollCue');

const state = { p: 0 };

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const rgb = (r, g, b, a = 1) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
const mixColor = (c0, c1, t) => [
  lerp(c0[0], c1[0], t),
  lerp(c0[1], c1[1], t),
  lerp(c0[2], c1[2], t)
];

function hash(i, seed = 1) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Three sculptural basalt garden stones placed so the rake glides along open lanes
const STONES = [
  {
    id: 0,
    x: 292,
    y: 174,
    rx: 64,
    ry: 46,
    rot: -0.22,
    ringStart: 0.14,
    ringEnd: 0.36,
    moss: [
      { dx: -36, dy: 22, r: 22 },
      { dx: 18, dy: 26, r: 19 },
      { dx: -4, dy: 30, r: 17 }
    ]
  },
  {
    id: 1,
    x: 684,
    y: 438,
    rx: 74,
    ry: 48,
    rot: 0.14,
    ringStart: 0.38,
    ringEnd: 0.68,
    moss: [
      { dx: -40, dy: 22, r: 24 },
      { dx: -14, dy: 32, r: 21 },
      { dx: 28, dy: 26, r: 22 },
      { dx: 46, dy: 12, r: 15 }
    ]
  },
  {
    id: 2,
    x: 1018,
    y: 186,
    rx: 56,
    ry: 40,
    rot: -0.32,
    ringStart: 0.68,
    ringEnd: 0.92,
    moss: [
      { dx: -26, dy: 18, r: 21 },
      { dx: 12, dy: 24, r: 18 }
    ]
  }
];

// Single vermilion Japanese maple leaf resting near foreground right stone
const MAPLE_LEAF = { x: 924, y: 486, scale: 1.08, rot: -0.58 };

// Offscreen static mineral gravel texture so frames stay crisp & fast
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 512;
grainCanvas.height = 512;
const gctx = grainCanvas.getContext('2d');
for (let i = 0; i < 6500; i++) {
  const gx = hash(i, 11) * 512;
  const gy = hash(i, 12) * 512;
  const r = 0.6 + hash(i, 13) * 1.45;
  const dark = hash(i, 14) > 0.45;
  gctx.fillStyle = dark
    ? `rgba(110, 92, 68, ${0.06 + hash(i, 15) * 0.11})`
    : `rgba(255, 250, 238, ${0.08 + hash(i, 16) * 0.12})`;
  gctx.fillRect(gx, gy, r, r);
}
const grainPattern = ctx.createPattern(grainCanvas, 'repeat');

let dpr = 1;
let cssW = VIEW_W;
let cssH = VIEW_H;

function resize() {
  const wrap = canvas.parentElement.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cssW = Math.max(1, wrap.width);
  cssH = Math.max(1, wrap.height);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  render(state.p);
}

// Compute subtle wave path y offset for parallel furrow lines
function waveY(baseY, x) {
  return (
    baseY +
    Math.sin(x * 0.0085 + baseY * 0.012) * 5.2 +
    Math.cos(x * 0.017) * 1.6
  );
}

function drawCedarFrame(c, goldT) {
  // Outer dark weathered cedar veranda surround
  const bg = mixColor([44, 34, 26], [56, 39, 24], goldT);
  c.fillStyle = rgb(bg[0], bg[1], bg[2]);
  c.fillRect(0, 0, VIEW_W, VIEW_H);

  // Subtle wood grain planks along borders
  c.strokeStyle = 'rgba(18, 12, 8, 0.35)';
  c.lineWidth = 1.5;
  for (let y = 8; y < VIEW_H; y += 16) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(VIEW_W, y);
    c.stroke();
  }

  // Sunlit bevel edge around courtyard frame
  const bevel = mixColor([118, 96, 74], [190, 140, 76], goldT);
  c.strokeStyle = rgb(bevel[0], bevel[1], bevel[2], 0.55);
  c.lineWidth = 3;
  c.strokeRect(FIELD.x - 2, FIELD.y - 2, FIELD.w + 4, FIELD.h + 4);

  // Recessed shadow lip cast inside timber border onto gravel
  c.save();
  c.beginPath();
  c.rect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
  c.clip();
  const topLip = c.createLinearGradient(0, FIELD.y, 0, FIELD.y + 22);
  topLip.addColorStop(0, 'rgba(38, 26, 16, 0.38)');
  topLip.addColorStop(1, 'rgba(38, 26, 16, 0)');
  c.fillStyle = topLip;
  c.fillRect(FIELD.x, FIELD.y, FIELD.w, 24);

  const leftLip = c.createLinearGradient(FIELD.x, 0, FIELD.x + 26, 0);
  leftLip.addColorStop(0, 'rgba(38, 26, 16, 0.32)');
  leftLip.addColorStop(1, 'rgba(38, 26, 16, 0)');
  c.fillStyle = leftLip;
  c.fillRect(FIELD.x, FIELD.y, 26, FIELD.h);
  c.restore();
}

function drawParallelFurrows(c, rakeX, goldT) {
  if (rakeX <= FIELD.x + 2) return;

  const troughCol = mixColor([168, 152, 128], [116, 82, 46], goldT);
  const crestCol = mixColor([252, 248, 238], [255, 242, 208], goldT);
  const depthScale = lerp(0.72, 1.0, goldT);

  c.save();
  // Clip cleanly to the already-raked left area
  c.beginPath();
  c.rect(FIELD.x, FIELD.y, Math.min(FIELD.w, rakeX - FIELD.x), FIELD.h);
  c.clip();

  // Exclude concentric ring discs only once a stone's rings start drawing (inside raked zone)
  for (let i = 0; i < STONES.length; i++) {
    const s = STONES[i];
    if (rakeX < s.x - s.rx * 0.4) continue;
    const outerRx = s.rx + RING_COUNT * 14 + 14;
    const outerRy = s.ry + RING_COUNT * 14 + 14;
    c.beginPath();
    c.rect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
    c.ellipse(s.x, s.y, outerRx, outerRy, s.rot, 0, Math.PI * 2, true);
    c.clip('evenodd');
  }

  for (let by = FIELD.y + 8; by <= FIELD.y + FIELD.h - 4; by += FURROW_PITCH) {
    // Deep recessed shadow trough (shifted slightly downward away from upper-left sun)
    c.strokeStyle = rgb(troughCol[0], troughCol[1], troughCol[2], 0.68 * depthScale);
    c.lineWidth = 6.2;
    c.beginPath();
    for (let x = FIELD.x - 10; x <= rakeX + 12; x += 22) {
      const y = waveY(by, x) + 3.1;
      if (x === FIELD.x - 10) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();

    // Soft secondary groove shadow for deep sculpted V-profile
    c.strokeStyle = rgb(troughCol[0] * 0.78, troughCol[1] * 0.76, troughCol[2] * 0.74, 0.38 * depthScale);
    c.lineWidth = 2.4;
    c.beginPath();
    for (let x = FIELD.x - 10; x <= rakeX + 12; x += 22) {
      const y = waveY(by, x) + 4.4;
      if (x === FIELD.x - 10) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();

    // Crisp sunlit ridge crest catching low golden hour light
    c.strokeStyle = rgb(crestCol[0], crestCol[1], crestCol[2], 0.78 * depthScale + 0.14);
    c.lineWidth = 3.2;
    c.beginPath();
    for (let x = FIELD.x - 10; x <= rakeX + 12; x += 22) {
      const y = waveY(by, x) - 2.6;
      if (x === FIELD.x - 10) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }

  c.restore();
}

function drawStoneRipples(c, p, goldT) {
  const troughCol = mixColor([164, 148, 124], [110, 76, 40], goldT);
  const crestCol = mixColor([252, 248, 238], [255, 242, 210], goldT);

  for (let i = 0; i < STONES.length; i++) {
    const s = STONES[i];
    const progress = smoothstep(s.ringStart, s.ringEnd, p);
    if (progress <= 0.01) continue;

    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.rot);

    // Individual carved concentric ripples emerging seamlessly straight out of the gravel
    for (let r = 0; r < RING_COUNT; r++) {
      const localT = clamp((progress * RING_COUNT - r) * 1.15);
      if (localT <= 0.02) continue;

      const rx = s.rx + 18 + r * 14;
      const ry = s.ry + 18 + r * 14;
      const endAngle = -Math.PI * 0.65 + localT * Math.PI * 2;

      // Shadow groove on bottom-right side (offset opposite golden sun)
      c.save();
      c.translate(2.5 + goldT * 2.2, 2.8 + goldT * 2.4);
      c.strokeStyle = rgb(troughCol[0], troughCol[1], troughCol[2], 0.72 * smoothstep(0, 0.25, localT));
      c.lineWidth = 5.4;
      c.beginPath();
      c.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.65, endAngle);
      c.stroke();
      c.restore();

      // Sunlit crest rim facing upper-left sun
      c.save();
      c.translate(-1.8, -1.8);
      c.strokeStyle = rgb(crestCol[0], crestCol[1], crestCol[2], 0.80 * smoothstep(0, 0.25, localT));
      c.lineWidth = 3.0;
      c.beginPath();
      c.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.65, endAngle);
      c.stroke();
      c.restore();
    }

    c.restore();
  }
}

function drawStone(c, s, goldT) {
  c.save();
  c.translate(s.x, s.y);

  // Cast shadow lengthening diagonally down-right as sun drops toward golden hour
  const shX = lerp(12, 42, goldT);
  const shY = lerp(10, 28, goldT);
  const shCol = mixColor([118, 106, 88], [82, 56, 30], goldT);
  c.fillStyle = rgb(shCol[0], shCol[1], shCol[2], lerp(0.28, 0.48, goldT));
  c.beginPath();
  c.ellipse(shX, shY, s.rx * 1.06, s.ry * 0.96, s.rot + 0.08, 0, Math.PI * 2);
  c.fill();

  c.rotate(s.rot);

  // Velvet emerald moss cushions cradling base of stone
  s.moss.forEach((m, idx) => {
    const mGrad = c.createRadialGradient(m.dx - 5, m.dy - 6, 2, m.dx, m.dy, m.r);
    const bright = mixColor([108, 134, 62], [134, 146, 52], goldT);
    const dark = mixColor([46, 68, 34], [52, 62, 26], goldT);
    mGrad.addColorStop(0, rgb(bright[0], bright[1], bright[2]));
    mGrad.addColorStop(1, rgb(dark[0], dark[1], dark[2]));
    c.fillStyle = mGrad;
    c.beginPath();
    c.ellipse(m.dx, m.dy, m.r * 1.15, m.r * 0.82, idx * 0.5, 0, Math.PI * 2);
    c.fill();
  });

  // Sculpted angular weathered Kyoto granite/basalt body with chiseled facets
  const rockLight = mixColor([132, 128, 118], [164, 140, 106], goldT);
  const rockMid = mixColor([86, 84, 78], [94, 80, 64], goldT);
  const rockDark = mixColor([48, 47, 43], [44, 37, 30], goldT);

  const poly = () => {
    c.beginPath();
    c.moveTo(-s.rx * 0.90, s.ry * 0.10);
    c.lineTo(-s.rx * 0.68, -s.ry * 0.56);
    c.lineTo(-s.rx * 0.18, -s.ry * 0.92);
    c.lineTo(s.rx * 0.36, -s.ry * 0.78);
    c.lineTo(s.rx * 0.88, -s.ry * 0.18);
    c.lineTo(s.rx * 0.76, s.ry * 0.52);
    c.lineTo(s.rx * 0.14, s.ry * 0.78);
    c.lineTo(-s.rx * 0.54, s.ry * 0.62);
    c.closePath();
  };

  const rg = c.createLinearGradient(-s.rx * 0.8, -s.ry * 0.8, s.rx * 0.7, s.ry * 0.8);
  rg.addColorStop(0, rgb(rockLight[0], rockLight[1], rockLight[2]));
  rg.addColorStop(0.55, rgb(rockMid[0], rockMid[1], rockMid[2]));
  rg.addColorStop(1, rgb(rockDark[0], rockDark[1], rockDark[2]));
  c.fillStyle = rg;
  poly();
  c.fill();

  // Clip facets & granite texture inside boulder silhouette
  c.save();
  poly();
  c.clip();

  // Sunlit top-left plane
  c.fillStyle = rgb(rockLight[0] + 18, rockLight[1] + 14, rockLight[2] + 8, lerp(0.32, 0.52, goldT));
  c.beginPath();
  c.moveTo(-s.rx * 0.9, s.ry * 0.08);
  c.lineTo(-s.rx * 0.18, -s.ry * 0.95);
  c.lineTo(s.rx * 0.32, -s.ry * 0.75);
  c.lineTo(-s.rx * 0.05, -s.ry * 0.08);
  c.closePath();
  c.fill();

  // Deep shaded bottom-right facet
  c.fillStyle = 'rgba(26, 23, 20, 0.36)';
  c.beginPath();
  c.moveTo(-s.rx * 0.05, -s.ry * 0.08);
  c.lineTo(s.rx * 0.9, -s.ry * 0.18);
  c.lineTo(s.rx * 0.8, s.ry * 0.8);
  c.lineTo(-s.rx * 0.5, s.ry * 0.8);
  c.closePath();
  c.fill();

  // Subtle mineral speckles across stone face
  if (grainPattern) {
    c.globalAlpha = 0.65;
    c.fillStyle = grainPattern;
    c.fillRect(-s.rx, -s.ry, s.rx * 2, s.ry * 2);
    c.globalAlpha = 1;
  }

  c.restore();

  // Crisp lit crest edge
  c.strokeStyle = rgb(248, 224, 182, lerp(0.22, 0.44, goldT));
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(-s.rx * 0.66, -s.ry * 0.52);
  c.lineTo(-s.rx * 0.18, -s.ry * 0.89);
  c.lineTo(s.rx * 0.32, -s.ry * 0.75);
  c.stroke();

  c.restore();
}

function drawMapleLeaf(c, goldT) {
  c.save();
  c.translate(MAPLE_LEAF.x, MAPLE_LEAF.y);
  c.rotate(MAPLE_LEAF.rot);
  c.scale(MAPLE_LEAF.scale, MAPLE_LEAF.scale);

  // Soft golden-hour contact shadow beneath curled leaf
  c.fillStyle = rgb(90, 62, 34, lerp(0.24, 0.42, goldT));
  c.beginPath();
  c.ellipse(6 + goldT * 7, 7 + goldT * 5, 22, 14, 0.2, 0, Math.PI * 2);
  c.fill();

  // Vivid crimson momiji 7-lobed maple silhouette
  const leafGrad = c.createLinearGradient(-22, -22, 22, 22);
  leafGrad.addColorStop(0, goldT > 0.5 ? '#eb572f' : '#d6452b');
  leafGrad.addColorStop(0.55, '#b82e1e');
  leafGrad.addColorStop(1, '#7a1911');
  c.fillStyle = leafGrad;
  c.beginPath();
  c.moveTo(0, 14);
  const lobes = [
    [-22, 10, -28, 2, -12, -2],
    [-26, -12, -18, -22, -8, -9],
    [-12, -32, 0, -38, 6, -12],
    [16, -28, 26, -18, 12, -4],
    [28, -2, 22, 10, 8, 6]
  ];
  lobes.forEach(([x1, y1, x2, y2, ex, ey]) => {
    c.quadraticCurveTo(x1, y1, x2, y2);
    c.quadraticCurveTo(x1 * 0.5 + ex * 0.5, y1 * 0.4 + ey * 0.6, ex, ey);
  });
  c.lineTo(0, 14);
  c.closePath();
  c.fill();

  // Delicate stem and golden vein lines
  c.strokeStyle = '#f5c27b';
  c.globalAlpha = 0.42;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, 12);
  c.lineTo(0, -28);
  c.moveTo(0, 6);
  c.lineTo(-16, -14);
  c.moveTo(0, 6);
  c.lineTo(18, -12);
  c.stroke();

  c.globalAlpha = 1;
  c.strokeStyle = '#6f2c1c';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, 13);
  c.quadraticCurveTo(4, 24, 10, 30);
  c.stroke();

  c.restore();
}

function drawWoodenRake(c, rakeX, p, goldT) {
  // Rake glides down the clear central gravel corridor between all 3 stones,
  // resting peacefully on the right timber margin at p = 1.0
  const restBlend = smoothstep(0.92, 1.0, p);
  const rx = lerp(rakeX, FIELD.x + FIELD.w - 30, restBlend);
  const laneY = p < 0.45 ? lerp(392, 278, smoothstep(0.08, 0.45, p)) : lerp(278, 304, smoothstep(0.45, 0.9, p));
  const ry = lerp(laneY, 446, restBlend);
  const tilt = lerp(-0.03, 0.32, restBlend);

  c.save();
  c.translate(rx, ry);
  c.rotate(tilt);

  // Soft raking contact shadow cast diagonally across gravel
  c.fillStyle = rgb(92, 66, 36, lerp(0.22, 0.36, goldT));
  c.fillRect(4 + goldT * 10, -64 + goldT * 6, 15, 132);
  c.beginPath();
  c.roundRect(-20 + goldT * 8, -4 + goldT * 8, 224, 12, 6);
  c.fill();

  // Wide toothed oak rake bar
  const barGrad = c.createLinearGradient(-10, -72, 10, 72);
  barGrad.addColorStop(0, '#c69963');
  barGrad.addColorStop(0.5, '#9d7140');
  barGrad.addColorStop(1, '#7a542d');
  c.fillStyle = barGrad;
  c.beginPath();
  c.roundRect(-7, -72, 14, 144, 4);
  c.fill();

  // Carved wooden tines contacting the gravel furrows
  c.fillStyle = '#6f4b28';
  for (let ty = -62; ty <= 62; ty += FURROW_PITCH) {
    c.fillRect(-13, ty - 2.2, 8, 4.4);
  }

  // Twin brass/iron collar braces
  c.strokeStyle = '#3a2b1d';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(6, -34);
  c.lineTo(44, -4);
  c.moveTo(6, 34);
  c.lineTo(44, 4);
  c.stroke();

  // Long slender bamboo handle trailing to the right
  const hGrad = c.createLinearGradient(0, -6, 0, 6);
  hGrad.addColorStop(0, '#d8b27c');
  hGrad.addColorStop(0.5, '#ab814e');
  hGrad.addColorStop(1, '#7c5830');
  c.fillStyle = hGrad;
  c.beginPath();
  c.roundRect(4, -5.5, 215, 11, 5.5);
  c.fill();

  // Bamboo node rings
  c.strokeStyle = 'rgba(72, 48, 24, 0.52)';
  c.lineWidth = 2;
  [68, 128, 184].forEach((nx) => {
    c.beginPath();
    c.moveTo(nx, -5.5);
    c.lineTo(nx, 5.5);
    c.stroke();
  });

  c.restore();
}

function drawGoldenSunOverlay(c, goldT) {
  // Warm diagonal sunlight wash sweeping across finished garden at golden hour
  if (goldT > 0.02) {
    const sun = c.createLinearGradient(0, 0, VIEW_W, VIEW_H);
    sun.addColorStop(0.0, `rgba(255, 224, 152, ${0.22 * goldT})`);
    sun.addColorStop(0.45, `rgba(242, 186, 98, ${0.12 * goldT})`);
    sun.addColorStop(1.0, `rgba(116, 72, 34, ${0.2 * goldT})`);
    c.fillStyle = sun;
    c.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
  }

  // Subtle bamboo leaf shadow dapples sweeping in from far right edge late afternoon
  const dapple = smoothstep(0.45, 1.0, goldT);
  if (dapple > 0.05) {
    c.save();
    c.beginPath();
    c.rect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
    c.clip();
    c.fillStyle = `rgba(98, 66, 30, ${0.14 * dapple})`;
    [
      { x: 1180, y: 120, rx: 120, ry: 22, r: -0.48 },
      { x: 1135, y: 178, rx: 95, ry: 18, r: -0.42 },
      { x: 1210, y: 245, rx: 110, ry: 20, r: -0.52 },
      { x: 1190, y: 420, rx: 140, ry: 24, r: -0.46 }
    ].forEach((b) => {
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.r);
      c.beginPath();
      c.ellipse(0, 0, b.rx, b.ry, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });
    c.restore();
  }
}

function render(p) {
  const goldT = smoothstep(0.1, 1.0, p);
  const rakeX = lerp(FIELD.x + 28, FIELD.x + FIELD.w + 16, smoothstep(0.0, 0.94, p));

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scale = Math.max(cssW / VIEW_W, cssH / VIEW_H);
  const ox = (cssW - VIEW_W * scale) * 0.5;
  const oy = (cssH - VIEW_H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawCedarFrame(ctx, goldT);

  // Cream gravel field base warming smoothly into golden hour honey-cream
  const g0 = mixColor([240, 233, 220], [238, 200, 140], goldT);
  const g1 = mixColor([225, 217, 202], [216, 170, 108], goldT);
  const fieldGrad = ctx.createLinearGradient(FIELD.x, FIELD.y, FIELD.x + FIELD.w, FIELD.y + FIELD.h);
  fieldGrad.addColorStop(0, rgb(g0[0], g0[1], g0[2]));
  fieldGrad.addColorStop(1, rgb(g1[0], g1[1], g1[2]));
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);

  // Mineral gravel speckles across entire field
  if (grainPattern) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
    ctx.clip();
    ctx.fillStyle = grainPattern;
    ctx.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
    ctx.restore();
  }

  drawParallelFurrows(ctx, rakeX, goldT);
  drawStoneRipples(ctx, p, goldT);
  STONES.forEach((s) => drawStone(ctx, s, goldT));
  drawMapleLeaf(ctx, goldT);
  drawWoodenRake(ctx, rakeX, p, goldT);
  drawGoldenSunOverlay(ctx, goldT);

  ctx.restore();

  lightLabel.textContent = p < 0.3 ? 'Morning' : p < 0.72 ? 'Afternoon' : 'Golden Hr';
  pctVal.textContent = `${Math.round(p * 100)}%`;
  meterFill.style.width = `${Math.round(p * 100)}%`;
  scrollCue.style.opacity = String(clamp(1 - p * 8));
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.addEventListener('resize', resize);
resize();

if (reduceMotion) {
  state.p = 1;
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
