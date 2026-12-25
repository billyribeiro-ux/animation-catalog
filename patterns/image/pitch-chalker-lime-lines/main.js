import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const LINE_WIDTH = 5.5;
const DUST_COUNT = 26;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const imgPhoto = document.getElementById('img-photo');
const imgNoise = document.getElementById('img-noise');

const elDev = document.getElementById('val-dev');
const elBar = document.getElementById('bar-fill');
const elPass = document.getElementById('val-pass');
const elHopper = document.getElementById('val-hopper');
const elHaze = document.getElementById('val-haze');
const elPhase = document.getElementById('phase-text');

const proxy = { t: 0 };

const FIELD_W = 760;
const FIELD_H = 490;

const buffers = {
  ready: false,
  turf: makeCanvas(FIELD_W, FIELD_H),
  photo: makeCanvas(FIELD_W, FIELD_H),
  chalkerSprite: makeCanvas(140, 140),
  dustPuff: makeCanvas(96, 96),
};

// Precomputed deterministic dust plume offsets
const dustSeeds = Array.from({ length: DUST_COUNT }, (_, i) => {
  const s1 = Math.sin(i * 19.3 + 1.1) * 43758.5453;
  const s2 = Math.sin(i * 41.7 + 2.7) * 43758.5453;
  return {
    r1: s1 - Math.floor(s1),
    r2: s2 - Math.floor(s2),
    age: i / DUST_COUNT,
  };
});

// Normalized pitch layout coordinates inside FIELD_W × FIELD_H
const PAD_X = 48;
const PAD_Y = 44;
const PW = FIELD_W - PAD_X * 2;
const PH = FIELD_H - PAD_Y * 2;
const MID_X = FIELD_W * 0.5;
const MID_Y = FIELD_H * 0.5;
const BOX_W = 122;
const BOX_H = 224;
const CIRC_R = 68;

// Ordered chalk-marking passes (each pass has a start & end t fraction)
const PASSES = [
  // 1. Left outer touchline + top left half
  {
    t0: 0.04,
    t1: 0.22,
    pts: [
      [PAD_X, PAD_Y],
      [PAD_X, PAD_Y + PH],
      [MID_X, PAD_Y + PH],
    ],
  },
  // 2. Left top touchline & penalty box
  {
    t0: 0.22,
    t1: 0.36,
    pts: [
      [PAD_X, PAD_Y],
      [MID_X, PAD_Y],
      [PAD_X, MID_Y - BOX_H * 0.5],
      [PAD_X + BOX_W, MID_Y - BOX_H * 0.5],
      [PAD_X + BOX_W, MID_Y + BOX_H * 0.5],
      [PAD_X, MID_Y + BOX_H * 0.5],
    ],
    disjoint: [
      [
        [PAD_X, PAD_Y],
        [MID_X, PAD_Y],
      ],
      [
        [PAD_X, MID_Y - BOX_H * 0.5],
        [PAD_X + BOX_W, MID_Y - BOX_H * 0.5],
        [PAD_X + BOX_W, MID_Y + BOX_H * 0.5],
        [PAD_X, MID_Y + BOX_H * 0.5],
      ],
    ],
  },
  // 3. Center halfway line (chalker is RIGHT here around t = 0.5!)
  {
    t0: 0.36,
    t1: 0.56,
    pts: [
      [MID_X, PAD_Y],
      [MID_X, PAD_Y + PH],
    ],
  },
  // 4. Right outer touchline perimeter
  {
    t0: 0.56,
    t1: 0.72,
    pts: [
      [MID_X, PAD_Y + PH],
      [PAD_X + PW, PAD_Y + PH],
      [PAD_X + PW, PAD_Y],
      [MID_X, PAD_Y],
    ],
  },
  // 5. Right penalty box
  {
    t0: 0.72,
    t1: 0.84,
    pts: [
      [PAD_X + PW, MID_Y - BOX_H * 0.5],
      [PAD_X + PW - BOX_W, MID_Y - BOX_H * 0.5],
      [PAD_X + PW - BOX_W, MID_Y + BOX_H * 0.5],
      [PAD_X + PW, MID_Y + BOX_H * 0.5],
    ],
  },
  // 6. Center circle & final roll-off
  {
    t0: 0.84,
    t1: 0.96,
    circle: { cx: MID_X, cy: MID_Y, r: CIRC_R },
  },
];

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smooth(a, b, x) {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function waitForImage(img) {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  return new Promise((resolve) => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
}

function drawCover(tCtx, img, w, h) {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const scale = Math.max(w / iw, h / ih);
  const sw = iw * scale;
  const sh = ih * scale;
  tCtx.drawImage(img, (w - sw) * 0.5, (h - sh) * 0.5, sw, sh);
}

function prepareBuffers() {
  // 1. Lush mown-turf stadium plate
  const tc = buffers.turf.getContext('2d');
  const stripeCount = 12;
  const sw = FIELD_W / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    tc.fillStyle = i % 2 === 0 ? '#1f5a2e' : '#266b36';
    tc.fillRect(i * sw, 0, sw + 1, FIELD_H);
  }

  // Subtle horizontal cross-cut grass sheen
  const mowGrad = tc.createLinearGradient(0, 0, 0, FIELD_H);
  mowGrad.addColorStop(0, 'rgba(255, 255, 228, 0.08)');
  mowGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.04)');
  mowGrad.addColorStop(1, 'rgba(6, 20, 10, 0.22)');
  tc.fillStyle = mowGrad;
  tc.fillRect(0, 0, FIELD_W, FIELD_H);

  // Tactile grass blade grain from local noise.png
  tc.save();
  tc.globalAlpha = 0.22;
  tc.globalCompositeOperation = 'overlay';
  const pat = tc.createPattern(imgNoise, 'repeat');
  if (pat) {
    tc.fillStyle = pat;
    tc.fillRect(0, 0, FIELD_W, FIELD_H);
  }
  tc.restore();

  // Subtle outer corner edge shading
  const vig = tc.createRadialGradient(
    FIELD_W * 0.5,
    FIELD_H * 0.5,
    FIELD_H * 0.28,
    FIELD_W * 0.5,
    FIELD_H * 0.5,
    FIELD_W * 0.68
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,18,10,0.44)');
  tc.fillStyle = vig;
  tc.fillRect(0, 0, FIELD_W, FIELD_H);

  // 2. Developed photograph textured lightly into the pitch plate
  const pc = buffers.photo.getContext('2d');
  drawCover(pc, imgPhoto, FIELD_W, FIELD_H);

  // Faint mow-stripe imprint across the developed photograph so it reads ON the field
  pc.save();
  pc.globalAlpha = 0.11;
  for (let i = 0; i < stripeCount; i++) {
    if (i % 2 === 0) {
      pc.fillStyle = '#0d2614';
      pc.fillRect(i * sw, 0, sw + 1, FIELD_H);
    } else {
      pc.fillStyle = '#f8f9e6';
      pc.fillRect(i * sw, 0, sw + 1, FIELD_H);
    }
  }
  // Fine turf grain texture overlay
  pc.globalAlpha = 0.16;
  pc.globalCompositeOperation = 'soft-light';
  if (pat) {
    pc.fillStyle = pat;
    pc.fillRect(0, 0, FIELD_W, FIELD_H);
  }
  pc.restore();

  // 3. Soft pre-baked lime dust puff sprite (never allocate radial gradients per particle!)
  const dc = buffers.dustPuff.getContext('2d');
  const dg = dc.createRadialGradient(48, 48, 4, 48, 48, 44);
  dg.addColorStop(0, 'rgba(248, 252, 244, 0.72)');
  dg.addColorStop(0.42, 'rgba(232, 240, 226, 0.36)');
  dg.addColorStop(1, 'rgba(232, 240, 226, 0)');
  dc.fillStyle = dg;
  dc.fillRect(0, 0, 96, 96);

  // 4. Pre-baked top-down wheeled field chalker buggy
  bakeChalkerSprite();
  buffers.ready = true;
}

function bakeChalkerSprite() {
  const c = buffers.chalkerSprite;
  const g = c.getContext('2d');
  const cx = 70;
  const cy = 70;

  // Cast shadow on turf
  g.fillStyle = 'rgba(4, 14, 7, 0.48)';
  g.beginPath();
  g.ellipse(cx + 6, cy + 8, 28, 34, 0, 0, Math.PI * 2);
  g.fill();

  // Tubular push handlebars extending rear (-x side)
  g.strokeStyle = '#333b35';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - 10, cy - 16);
  g.lineTo(cx - 46, cy - 20);
  g.moveTo(cx - 10, cy + 16);
  g.lineTo(cx - 46, cy + 20);
  g.stroke();

  // Dark rubber grips
  g.strokeStyle = '#141816';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(cx - 38, cy - 19);
  g.lineTo(cx - 48, cy - 20);
  g.moveTo(cx - 38, cy + 19);
  g.lineTo(cx - 48, cy + 20);
  g.stroke();

  // Side rubber wheels
  g.fillStyle = '#181c19';
  g.fillRect(cx - 12, cy - 28, 24, 9);
  g.fillRect(cx - 12, cy + 19, 24, 9);
  g.strokeStyle = '#5a635c';
  g.lineWidth = 1;
  g.strokeRect(cx - 12, cy - 28, 24, 9);
  g.strokeRect(cx - 12, cy + 19, 24, 9);

  // Enamel rust-orange steel hopper body
  g.fillStyle = '#c85c28';
  g.fillRect(cx - 16, cy - 18, 36, 36);
  g.strokeStyle = '#f2d6c1';
  g.lineWidth = 1.5;
  g.strokeRect(cx - 16, cy - 18, 36, 36);

  // Mounded bright white calcium carbonate lime inside hopper
  const mound = g.createRadialGradient(cx + 2, cy - 2, 2, cx + 2, cy, 18);
  mound.addColorStop(0, '#ffffff');
  mound.addColorStop(0.75, '#e6ede0');
  mound.addColorStop(1, '#c3cebc');
  g.fillStyle = mound;
  g.fillRect(cx - 10, cy - 12, 24, 24);

  // Front brass dispensing chute pouring white chalk line
  g.fillStyle = '#c9a35f';
  g.fillRect(cx + 20, cy - 7, 12, 14);
  g.fillStyle = '#f8fbf5';
  g.fillRect(cx + 28, cy - 4, 10, 8);
}

function polylineLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return len;
}

function samplePolyline(pts, frac) {
  const total = polylineLength(pts);
  let target = clamp(frac, 0, 1) * total;
  let head = { x: pts[0][0], y: pts[0][1], angle: 0 };
  const drawn = [pts[0]];

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (target >= seg) {
      drawn.push(b);
      target -= seg;
      head = { x: b[0], y: b[1], angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    } else {
      const k = seg > 0 ? target / seg : 0;
      const hx = lerp(a[0], b[0], k);
      const hy = lerp(a[1], b[1], k);
      drawn.push([hx, hy]);
      head = { x: hx, y: hy, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
      break;
    }
  }
  return { drawn, head };
}

function strokeChalkPolyline(targetCtx, pts, widthScale = 1) {
  if (pts.length < 2) return;
  targetCtx.save();
  targetCtx.lineCap = 'round';
  targetCtx.lineJoin = 'round';

  // Soft lime dust scatter edge halo
  targetCtx.strokeStyle = 'rgba(238, 246, 232, 0.28)';
  targetCtx.lineWidth = LINE_WIDTH * 2.5 * widthScale;
  targetCtx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? targetCtx.moveTo(x, y) : targetCtx.lineTo(x, y)));
  targetCtx.stroke();

  // Crisp bright white lime core
  targetCtx.strokeStyle = '#f6faf2';
  targetCtx.lineWidth = LINE_WIDTH * widthScale;
  targetCtx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? targetCtx.moveTo(x, y) : targetCtx.lineTo(x, y)));
  targetCtx.stroke();
  targetCtx.restore();
}

function strokeChalkCircle(targetCtx, cx, cy, r, frac, widthScale = 1) {
  if (frac <= 0.001) return;
  const start = -Math.PI * 0.5;
  const end = start + Math.PI * 2 * frac;
  targetCtx.save();
  targetCtx.strokeStyle = 'rgba(238, 246, 232, 0.28)';
  targetCtx.lineWidth = LINE_WIDTH * 2.5 * widthScale;
  targetCtx.beginPath();
  targetCtx.arc(cx, cy, r, start, end);
  targetCtx.stroke();

  targetCtx.strokeStyle = '#f6faf2';
  targetCtx.lineWidth = LINE_WIDTH * widthScale;
  targetCtx.beginPath();
  targetCtx.arc(cx, cy, r, start, end);
  targetCtx.stroke();
  targetCtx.restore();
}

function drawDustPlume(targetCtx, x, y, angle, intensity) {
  if (intensity <= 0.02) return;
  targetCtx.save();
  // Cross-wind blows lime powder slightly right-upward
  const bx = -Math.cos(angle);
  const by = -Math.sin(angle);
  for (let i = 0; i < dustSeeds.length; i++) {
    const s = dustSeeds[i];
    const dist = s.age * 118 + s.r1 * 18;
    const spread = (s.r2 - 0.5) * (18 + s.age * 68);
    const windX = s.age * 38;
    const windY = -s.age * 20;
    const px = x + bx * dist - by * spread + windX;
    const py = y + by * dist + bx * spread + windY;
    const sz = lerp(22, 82, s.age) * (0.75 + s.r1 * 0.5);
    targetCtx.globalAlpha = (1 - s.age) * 0.55 * intensity;
    targetCtx.drawImage(buffers.dustPuff, px - sz * 0.5, py - sz * 0.5, sz, sz);
  }
  targetCtx.restore();
}

function drawCornerPegs(targetCtx) {
  targetCtx.save();
  const pegs = [
    [PAD_X, PAD_Y, 'A1'],
    [PAD_X + PW, PAD_Y, 'B1'],
    [PAD_X, PAD_Y + PH, 'A2'],
    [PAD_X + PW, PAD_Y + PH, 'B2'],
  ];
  targetCtx.font = '600 9px "Inter Var", system-ui, sans-serif';
  for (const [x, y, tag] of pegs) {
    targetCtx.fillStyle = '#e07b39';
    targetCtx.beginPath();
    targetCtx.arc(x, y, 4, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.fillStyle = 'rgba(244, 247, 241, 0.65)';
    targetCtx.fillText(tag, x + (x < MID_X ? 7 : -18), y + (y < MID_Y ? -8 : 14));
  }
  targetCtx.restore();
}

function render(t) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  if (!buffers.ready) return;

  const compact = vw < 720;
  const railRight = compact ? 168 : 352;
  const availW = vw - railRight - (compact ? 18 : 54);
  const availH = vh - (compact ? 38 : 140);
  const aspect = FIELD_W / FIELD_H;
  let fw = Math.min(availW, availH * aspect, compact ? 260 : 790);
  let fh = fw / aspect;
  if (fh > availH) {
    fh = availH;
    fw = fh * aspect;
  }
  const fx = railRight + (availW - fw) * 0.5;
  const fy = (vh - fh) * 0.5 + (compact ? 0 : 12);
  const sc = fw / FIELD_W;

  ctx.save();
  // Outer framed plate drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(fx - 8, fy - 8, fw + 16, fh + 16);

  ctx.translate(fx, fy);
  ctx.scale(sc, sc);

  // 1. Bare mown green turf base plate
  ctx.drawImage(buffers.turf, 0, 0);

  // 2. Developed photographic zones revealed strictly inside completed chalk zones!
  const leftZoneAlpha = smooth(0.24, 0.48, t);
  const rightZoneAlpha = smooth(0.62, 0.88, t);
  const centerDiscAlpha = smooth(0.84, 0.98, t);

  // Left half field zone
  if (leftZoneAlpha > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD_X, PAD_Y, MID_X - PAD_X, PH);
    ctx.clip();
    ctx.globalAlpha = leftZoneAlpha;
    ctx.drawImage(buffers.photo, 0, 0);
    ctx.restore();
  }

  // Right half field zone
  if (rightZoneAlpha > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(MID_X, PAD_Y, MID_X - PAD_X, PH);
    ctx.clip();
    ctx.globalAlpha = rightZoneAlpha;
    ctx.drawImage(buffers.photo, 0, 0);
    ctx.restore();
  }

  // Crisp subtle lime-bright center-circle emphasis when fully developed
  if (centerDiscAlpha > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 240, ${centerDiscAlpha * 0.22})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, CIRC_R - 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Corner surveyor pegs (always visible on raw plate)
  drawCornerPegs(ctx);

  // 3. Draw chalked lime lines up to current scroll t & find chalker position
  let chalker = { x: PAD_X - 2, y: PAD_Y - 2, angle: Math.PI * 0.5 };
  let activePass = 0;
  let plumeIntensity = 0;

  for (let i = 0; i < PASSES.length; i++) {
    const p = PASSES[i];
    if (t < p.t0) continue;
    activePass = i + 1;
    const f = clamp((t - p.t0) / (p.t1 - p.t0), 0, 1);

    if (p.circle) {
      strokeChalkCircle(ctx, p.circle.cx, p.circle.cy, p.circle.r, f);
      const a = -Math.PI * 0.5 + Math.PI * 2 * f;
      chalker = {
        x: p.circle.cx + Math.cos(a) * p.circle.r,
        y: p.circle.cy + Math.sin(a) * p.circle.r,
        angle: a + Math.PI * 0.5,
      };
      if (f > 0 && f < 1) plumeIntensity = 0.9;
    } else if (p.disjoint) {
      const s0 = samplePolyline(p.disjoint[0], clamp(f * 2, 0, 1));
      strokeChalkPolyline(ctx, s0.drawn);
      if (f <= 0.5) {
        chalker = s0.head;
        plumeIntensity = 0.85;
      } else {
        const s1 = samplePolyline(p.disjoint[1], clamp((f - 0.5) * 2, 0, 1));
        strokeChalkPolyline(ctx, s1.drawn);
        chalker = s1.head;
        if (f < 1) plumeIntensity = 0.85;
      }
    } else {
      const s = samplePolyline(p.pts, f);
      strokeChalkPolyline(ctx, s.drawn);
      chalker = s.head;
      if (f > 0 && f < 1) plumeIntensity = 1.0;
    }
  }

  // Park chalker cleanly off lower-right apron clear of B2 peg & plate corner
  if (t >= 0.96) {
    const k = smooth(0.96, 1.0, t);
    chalker.x = lerp(chalker.x, PAD_X + PW + 18, k);
    chalker.y = lerp(chalker.y, PAD_Y + PH - 42, k);
    chalker.angle = lerp(chalker.angle, Math.PI * 0.28, k);
    plumeIntensity = (1 - k) * 0.4;
  }

  // Center spot dot once circle starts
  if (t > 0.86) {
    ctx.fillStyle = '#f6faf2';
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Residual floating lime dust haze softly warming the air over the green
  const hazeAmt = smooth(0.18, 0.55, t) * (1 - 0.35 * smooth(0.88, 1.0, t));
  if (hazeAmt > 0.02) {
    ctx.save();
    ctx.globalAlpha = hazeAmt * 0.22;
    ctx.drawImage(buffers.dustPuff, MID_X - 240, MID_Y - 190, 480, 380);
    ctx.drawImage(buffers.dustPuff, PAD_X + 60, MID_Y - 140, 300, 280);
    ctx.restore();
  }

  // 5. Active billowing lime dust plume behind the moving chalker chute!
  if (t > 0.03 && t < 0.99) {
    drawDustPlume(ctx, chalker.x, chalker.y, chalker.angle, Math.max(plumeIntensity, 0.38));
  }

  // 6. Draw the wheeled lime field chalker sprite
  ctx.save();
  ctx.translate(chalker.x, chalker.y);
  ctx.rotate(chalker.angle);
  ctx.drawImage(buffers.chalkerSprite, -52, -52, 104, 104);
  ctx.restore();

  // Crisp subtle hairline border framing the turf plate
  ctx.strokeStyle = 'rgba(244, 247, 241, 0.26)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.75, 0.75, FIELD_W - 1.5, FIELD_H - 1.5);

  ctx.restore();

  // Plate caption below bottom edge
  if (!compact) {
    ctx.save();
    ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(198, 224, 200, 0.72)';
    ctx.fillText('TURF PLATE · 105 × 68 M SCALE', fx, fy - 12);
    ctx.textAlign = 'right';
    ctx.fillText('CALCIUM CARBONATE CHALK', fx + fw, fy - 12);
    ctx.restore();
  }

  // Update telemetry readouts
  const devPct = Math.round(clamp((leftZoneAlpha * 0.5 + rightZoneAlpha * 0.5) * 100, 0, 100));
  elDev.textContent = `${devPct}%`;
  elBar.style.width = `${devPct}%`;
  elPass.textContent = `${String(activePass).padStart(2, '0')} / 06`;

  if (t < 0.14) {
    elPhase.textContent = 'BARE TURF';
    elHopper.textContent = 'FULL · CaCO₃';
    elHaze.textContent = 'CALM';
  } else if (t < 0.84) {
    elPhase.textContent = 'CHALKER MID-LINE';
    elHopper.textContent = 'DISPENSING';
    elHaze.textContent = 'PLUMING';
  } else {
    elPhase.textContent = 'CHALKED IMAGE';
    elHopper.textContent = 'PARKED';
    elHaze.textContent = 'SETTLING';
  }
}

async function init() {
  await Promise.all([waitForImage(imgPhoto), waitForImage(imgNoise)]);
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  prepareBuffers();

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    proxy.t = 1;
    render(1);
    return;
  }

  render(0);

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });

  window.addEventListener('resize', () => render(proxy.t));
}

init();
