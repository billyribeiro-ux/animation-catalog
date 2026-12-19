/**
 * A hybrid image: two portraits are blended in frequency space — the fine high-frequency ink
 * contours of a drawn profile facing left ride on the soft low-frequency tonal masses of a
 * painted profile facing right. The plate breathes between near and far on a clock: large, the
 * line face wins; at stamp size only the painted portrait survives, and both source plates
 * slide in for comparison. The blend is computed from blurred copies of the sources (no FFT:
 * low pass = blur, high pass = source minus its own blur) and kept as two layers: the
 * low-frequency masses, and the full hybrid. The high pass rides in with a strength that is a
 * pure function of the plate's scale — full close up, about a tenth at stamp size — so the
 * painted portrait takes over as the plate falls. The catalog holds no portrait photographs,
 * so both sources are drawn by the page, as pure clock-free drawings. Every frame is a pure
 * function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SRC_W = 480; // processing width
const SRC_H = 300; // processing height
const LOW_BLUR = 7; // low-pass radius, px — keeps the far portrait's masses
const HIGH_BLUR = 2.5; // high-pass radius, px — strips the near drawing's masses away
const HIGH_GAIN = 1.6; // how strongly the high-frequency detail is mixed in at full strength
const FAR_HP = 0.1; // high-pass strength left at the far state — about a tenth, portrait alone
const LOW_CONTRAST = 1.18; // contrast lift on the low-frequency masses
const PLATE_W = 600; // near plate width, px at 1280
const FAR_SCALE = 0.375; // plate scale in the far state
const NEAR_HOLD = 1.7; // the plate holds large until here
const DOWN_LEN = 1.0; // seconds of the shrink
const FAR_END = 5.6; // the far hold ends here
const UP_LEN = 1.0; // seconds of the grow back
const SRC_IN = 0.3; // seconds the source plates take to slide in
const LOOP = 7.6;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const hint = document.querySelector('.hint');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let unit = 1;
let zone = { x0: 460, x1: 1216, y0: 200, y1: 700 };
let cx = 800;
let cy = 430;
let nearW = 600;
let fontsReady = false;
let ready = false;
let srcA = null;
let srcB = null;
let hybrid = null;
let lowPlate = null;

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// --- The two sources, drawn on the page -------------------------------------------------------
// The catalog's photo library holds no portrait, so both photographs are drawn. Source A is a
// head in profile facing left as fine dark line work on cream — nested contour lines plus
// hatching for forehead, nose, lips, chin, the eye, the ear and the hair — with lines fine
// enough to vanish at stamp size. Source B is a head in profile facing right in broad tonal
// masses only, no lines — warm skin against a deep ground, a dark mass of hair, a shaded side
// to the face. Neither drawing reads the clock.

// A closed path that runs smoothly through every point of a polygon.
function smoothPath(x, pts) {
  const n = pts.length;
  x.beginPath();
  x.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  x.closePath();
}

// Fine parallel hatching clipped to a small region of the head.
function hatch(x, region, angle, gap) {
  x.save();
  smoothPath(x, region);
  x.clip();
  const bx = Math.min(...region.map((p) => p[0]));
  const by = Math.min(...region.map((p) => p[1]));
  const bw = Math.max(...region.map((p) => p[0])) - bx;
  const bh = Math.max(...region.map((p) => p[1])) - by;
  x.translate(bx + bw / 2, by + bh / 2);
  x.rotate((angle * Math.PI) / 180);
  const r = Math.hypot(bw, bh) / 2 + gap;
  x.beginPath();
  for (let d = -r; d <= r; d += gap) {
    x.moveTo(-r, d);
    x.lineTo(r, d);
  }
  x.stroke();
  x.restore();
}

// Source A — the high-frequency face, profile facing left.
function drawSourceA() {
  const c = mkCanvas(SRC_W, SRC_H);
  const x = c.getContext('2d');
  x.fillStyle = '#f5eedd';
  x.fillRect(0, 0, SRC_W, SRC_H);
  const ink = 'rgba(37, 30, 20, 0.92)';
  x.strokeStyle = ink;
  x.fillStyle = ink;
  x.lineWidth = 1;
  x.lineCap = 'round';
  x.lineJoin = 'round';

  // The outline, crown to neck.
  const head = [
    [318, 40], [288, 30], [258, 28], [232, 36], [212, 50], [196, 66], [186, 84],
    [181, 98], [184, 106], [177, 114], [165, 130], [153, 143], [161, 150], [164, 155],
    [159, 161], [162, 167], [157, 173], [162, 181], [165, 190], [171, 200], [180, 209],
    [197, 223], [218, 233], [240, 241], [246, 254], [247, 274], [247, 292], [340, 292],
    [328, 268], [319, 246], [315, 226], [331, 196], [352, 160], [357, 120], [348, 84], [331, 55]
  ];
  // Many thin nested contour lines: the outline repeated inward over the whole head.
  const fx = 268;
  const fy = 152;
  for (let k = 0; k <= 11; k++) {
    const f = (k / 11) * 0.62;
    x.globalAlpha = 1 - k * 0.03;
    smoothPath(
      x,
      head.map((p) => [p[0] + (fx - p[0]) * f, p[1] + (fy - p[1]) * f])
    );
    x.stroke();
  }
  x.globalAlpha = 1;

  // Hatch lines for forehead, cheek, nose, lips, chin and neck.
  hatch(x, [[192, 88], [202, 64], [228, 58], [238, 82], [224, 100], [200, 102]], -28, 5);
  hatch(x, [[198, 118], [228, 114], [240, 138], [232, 162], [208, 158], [196, 138]], -40, 5);
  hatch(x, [[178, 112], [186, 108], [180, 132], [172, 134]], -55, 4);
  hatch(x, [[160, 159], [176, 160], [175, 178], [162, 178]], -10, 5);
  hatch(x, [[168, 192], [182, 192], [184, 202], [172, 204]], -20, 4);
  hatch(x, [[206, 222], [244, 236], [246, 264], [224, 270], [204, 252]], 20, 6);

  // The eye: brow, crease, both lids and the iris.
  x.beginPath(); x.moveTo(184, 101); x.quadraticCurveTo(196, 93, 210, 96); x.stroke();
  x.beginPath(); x.moveTo(189, 104); x.quadraticCurveTo(197, 101, 204, 102); x.stroke();
  x.beginPath(); x.moveTo(187, 108); x.quadraticCurveTo(196, 104, 206, 107); x.stroke();
  x.beginPath(); x.moveTo(188, 111); x.quadraticCurveTo(196, 114, 205, 110); x.stroke();
  x.beginPath(); x.arc(196, 109, 2.4, 0, Math.PI * 2); x.fill();

  // Nostril, mouth line and chin crease at the profile edge.
  x.beginPath(); x.moveTo(158, 145); x.quadraticCurveTo(154, 149, 158, 151); x.stroke();
  x.beginPath(); x.moveTo(160, 163); x.lineTo(173, 165); x.stroke();
  x.beginPath(); x.moveTo(165, 184); x.quadraticCurveTo(169, 186, 174, 186); x.stroke();

  // The ear.
  x.save();
  x.translate(262, 137);
  x.rotate(-0.15);
  x.beginPath(); x.ellipse(0, 0, 9, 15, 0, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.moveTo(-3, -7); x.quadraticCurveTo(4, -2, 2, 7); x.stroke();
  x.restore();

  // The hair: flowing arcs clipped to the mass over crown and skull.
  const hair = [
    [212, 48], [234, 36], [262, 30], [296, 32], [328, 54], [346, 82], [355, 118],
    [351, 158], [331, 194], [318, 222], [316, 240], [300, 214], [288, 182], [277, 150],
    [268, 118], [256, 88], [238, 62]
  ];
  x.save();
  smoothPath(x, hair);
  x.clip();
  x.beginPath();
  for (let r = 34; r <= 96; r += 4) {
    x.moveTo(
      274 + r * Math.cos((-145 * Math.PI) / 180),
      128 + r * Math.sin((-145 * Math.PI) / 180)
    );
    x.arc(274, 128, r, (-145 * Math.PI) / 180, (70 * Math.PI) / 180);
  }
  x.stroke();
  x.restore();
  return c;
}

// Source B — the low-frequency portrait, profile facing right, tonal masses only.
function drawSourceB() {
  const c = mkCanvas(SRC_W, SRC_H);
  const x = c.getContext('2d');
  // The deep ground.
  const ground = x.createLinearGradient(0, 0, SRC_W, SRC_H);
  ground.addColorStop(0, '#2a1c13');
  ground.addColorStop(1, '#3d2a1c');
  x.fillStyle = ground;
  x.fillRect(0, 0, SRC_W, SRC_H);

  // The head in one warm skin mass.
  const head = [
    [170, 40], [204, 30], [236, 32], [262, 44], [282, 64], [293, 86], [298, 100], [296, 107],
    [303, 116], [317, 133], [329, 145], [317, 152], [313, 157], [318, 163], [314, 169],
    [319, 177], [313, 184], [309, 193], [301, 203], [291, 211], [273, 223], [253, 233],
    [235, 241], [228, 255], [226, 275], [226, 292], [138, 292], [147, 268], [153, 245],
    [157, 224], [141, 192], [127, 156], [123, 118], [131, 84], [147, 59]
  ];
  smoothPath(x, head);
  x.fillStyle = '#d09767';
  x.fill();

  // Tone across the mass: the shaded side falling away from the light, a lit front, a shadow
  // under the jaw, the ear as a slightly darker patch. No lines anywhere.
  x.save();
  smoothPath(x, head);
  x.clip();
  const shade = x.createLinearGradient(120, 0, 335, 0);
  shade.addColorStop(0, 'rgba(58, 30, 18, 0.88)');
  shade.addColorStop(0.55, 'rgba(146, 90, 56, 0.26)');
  shade.addColorStop(1, 'rgba(250, 200, 152, 0)');
  x.fillStyle = shade;
  x.fillRect(115, 0, 225, SRC_H);
  const lit = x.createRadialGradient(303, 152, 4, 303, 152, 42);
  lit.addColorStop(0, 'rgba(250, 202, 154, 0.55)');
  lit.addColorStop(1, 'rgba(250, 202, 154, 0)');
  x.fillStyle = lit;
  x.fillRect(255, 100, 95, 110);
  const jaw = x.createRadialGradient(244, 230, 6, 244, 230, 48);
  jaw.addColorStop(0, 'rgba(52, 26, 15, 0.6)');
  jaw.addColorStop(1, 'rgba(52, 26, 15, 0)');
  x.fillStyle = jaw;
  x.fillRect(190, 180, 110, 100);
  x.save();
  x.translate(224, 140);
  x.rotate(0.15);
  x.fillStyle = 'rgba(122, 72, 44, 0.5)';
  x.beginPath(); x.ellipse(0, 0, 10, 16, 0, 0, Math.PI * 2); x.fill();
  x.restore();
  x.restore();

  // The dark mass of hair, with a lighter tonal band inside it.
  const hair = [
    [262, 46], [236, 32], [204, 30], [172, 40], [147, 59], [131, 84], [123, 118],
    [127, 156], [141, 192], [157, 224], [152, 238], [166, 210], [180, 176], [192, 144],
    [204, 114], [220, 86], [240, 64]
  ];
  smoothPath(x, hair);
  x.fillStyle = '#1d120c';
  x.fill();
  x.save();
  smoothPath(x, hair);
  x.clip();
  const sheen = x.createLinearGradient(118, 60, 230, 210);
  sheen.addColorStop(0, 'rgba(128, 82, 50, 0.5)');
  sheen.addColorStop(1, 'rgba(128, 82, 50, 0)');
  x.fillStyle = sheen;
  x.fillRect(112, 24, 130, 200);
  x.restore();
  return c;
}

// ----------------------------------------------------------------------------------------------

// Blur with a bleed so the transparent edges never darken the frame of the picture.
function blurred(src, r) {
  const bleed = Math.ceil(r * 2);
  const c = mkCanvas(SRC_W, SRC_H);
  const x = c.getContext('2d');
  x.filter = `blur(${r}px)`;
  x.drawImage(src, -bleed, -bleed, SRC_W + bleed * 2, SRC_H + bleed * 2);
  x.filter = 'none';
  return c;
}

function build() {
  const a = drawSourceA();
  const b = drawSourceB();
  const low = blurred(b, LOW_BLUR).getContext('2d').getImageData(0, 0, SRC_W, SRC_H);
  const highDetail = a.getContext('2d').getImageData(0, 0, SRC_W, SRC_H);
  const lowDetail = blurred(a, HIGH_BLUR).getContext('2d').getImageData(0, 0, SRC_W, SRC_H);
  hybrid = mkCanvas(SRC_W, SRC_H);
  const out = hybrid.getContext('2d').createImageData(SRC_W, SRC_H);
  const d = out.data;
  // The low-frequency masses on their own layer: the far stop draws this picture alone, with
  // the hybrid layered over it at whatever strength the plate's scale calls for.
  lowPlate = mkCanvas(SRC_W, SRC_H);
  const lowOut = lowPlate.getContext('2d').createImageData(SRC_W, SRC_H);
  const ld = lowOut.data;
  for (let i = 0; i < d.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const mass = (low.data[i + c] - 128) * LOW_CONTRAST + 128;
      ld[i + c] = Math.max(0, Math.min(255, mass));
      const detail = (highDetail.data[i + c] - lowDetail.data[i + c]) * HIGH_GAIN;
      d[i + c] = Math.max(0, Math.min(255, mass + detail));
    }
    ld[i + 3] = 255;
    d[i + 3] = 255;
  }
  hybrid.getContext('2d').putImageData(out, 0, 0);
  lowPlate.getContext('2d').putImageData(lowOut, 0, 0);
  srcA = a;
  srcB = blurred(b, 2); // a touch of soften so the painted masses read tonal, not cut-out
  ready = true;
}
build();

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.5, Math.min(1.3, Math.min(W / 1280, H / 720)));
  if (W >= 900) {
    zone = { x0: W * 0.365, x1: W * 0.95, y0: H * 0.3, y1: H * 0.94 };
  } else {
    const box = hint.getBoundingClientRect();
    zone = { x0: W * 0.06, x1: W * 0.94, y0: Math.min(box.bottom + 16, H * 0.6), y1: H * 0.96 };
  }
  cx = (zone.x0 + zone.x1) / 2;
  cy = (zone.y0 + zone.y1) / 2;
  nearW = Math.max(120, Math.min(PLATE_W * unit, zone.x1 - zone.x0, (zone.y1 - zone.y0) * 1.45));
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};

function scaleAt(t) {
  if (t < NEAR_HOLD) return 1;
  if (t < NEAR_HOLD + DOWN_LEN) return 1 - smooth((t - NEAR_HOLD) / DOWN_LEN) * (1 - FAR_SCALE);
  if (t < FAR_END) return FAR_SCALE;
  if (t < FAR_END + UP_LEN) return FAR_SCALE + smooth((t - FAR_END) / UP_LEN) * (1 - FAR_SCALE);
  return 1;
}

// High-pass strength as a pure function of the plate's scale: full close up, plainly fading
// through the shrink, about a tenth at the far state where only the painted portrait survives.
function hpAt(s) {
  const u = clamp01((s - FAR_SCALE) / (1 - FAR_SCALE));
  return FAR_HP + (1 - FAR_HP) * Math.sqrt(smooth(u));
}

function sourcesAt(t) {
  const risen = smooth((t - (NEAR_HOLD + DOWN_LEN)) / SRC_IN);
  const leaving = 1 - smooth((t - (FAR_END - SRC_IN)) / SRC_IN);
  return risen * leaving;
}

function drawPlate(layers, x, y, w, alpha) {
  const h = w * (SRC_H / SRC_W);
  const m = 10 * unit;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(42, 33, 18, 0.38)';
  ctx.shadowBlur = 24 * unit;
  ctx.shadowOffsetY = 10 * unit;
  ctx.fillStyle = '#fcf9f2';
  ctx.fillRect(x - w / 2 - m, y - h / 2 - m, w + m * 2, h + m * 2);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  if (layers) {
    const list = Array.isArray(layers) ? layers : [{ img: layers, a: 1 }];
    for (const l of list) {
      ctx.globalAlpha = alpha * l.a;
      ctx.drawImage(l.img, x - w / 2, y - h / 2, w, h);
    }
  } else {
    ctx.fillStyle = '#e2dbca';
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
  }
  ctx.strokeStyle = 'rgba(28, 25, 19, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - w / 2 + 0.5, y - h / 2 + 0.5, w - 1, h - 1);
  ctx.restore();
}

function label(text, x, y, alpha, color) {
  if (!fontsReady || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color || '#544d3f';
  ctx.font = `600 ${Math.max(9, Math.round(11 * unit))}px "Inter Var"`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function gauge(t) {
  if (!fontsReady || unit < 0.55) return;
  const s = scaleAt(t);
  const x0 = zone.x0;
  const x1 = zone.x1;
  const gy = H - 36 * unit;
  ctx.save();
  ctx.strokeStyle = 'rgba(28, 25, 19, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, gy);
  ctx.lineTo(x1, gy);
  ctx.stroke();
  ctx.fillStyle = '#8a8273';
  ctx.font = `500 ${Math.max(9, Math.round(10 * unit))}px "Inter Var"`;
  ctx.textAlign = 'left';
  ctx.fillText('VIEWING DISTANCE', x0, gy - 26 * unit);
  for (let i = 0; i <= 8; i++) {
    const x = x0 + ((x1 - x0) * i) / 8;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x, gy - (i % 4 === 0 ? 9 : 5) * unit);
    ctx.stroke();
  }
  const u = 1 - (s - FAR_SCALE) / (1 - FAR_SCALE);
  const nx = x0 + (x1 - x0) * u;
  ctx.strokeStyle = '#b8451a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(nx, gy + 3 * unit);
  ctx.lineTo(nx, gy - 17 * unit);
  ctx.stroke();
  ctx.fillStyle = '#b8451a';
  ctx.beginPath();
  ctx.arc(nx, gy - 20 * unit, 3.2 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `600 ${Math.max(10, Math.round(12 * unit))}px "Inter Var"`;
  ctx.fillStyle = '#1c1913';
  ctx.textAlign = 'center';
  const dist = 0.3 * Math.pow(10, u);
  ctx.fillText(`${dist.toFixed(1)} m`, Math.min(x1 - 30, Math.max(x0 + 30, nx)), gy - 44 * unit);
  ctx.restore();
}

function draw(t) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(0, 0, W, H);
  // The wall section the plates hang on: a full step darker than the page ground.
  ctx.fillStyle = '#d9ccb0';
  ctx.fillRect(zone.x0, zone.y0, zone.x1 - zone.x0, zone.y1 - zone.y0);
  ctx.strokeStyle = 'rgba(28, 25, 19, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(zone.x0 + 0.5, zone.y0 + 0.5, zone.x1 - zone.x0 - 1, zone.y1 - zone.y0 - 1);
  const s = scaleAt(t);
  const sa = sourcesAt(t);
  const pw = nearW * s;
  // Two layers: the low-frequency masses of the painted portrait, with the line face's
  // contours riding on top at whatever strength this scale calls for — full near, a tenth far.
  const hp = hpAt(s);
  const main = ready ? [{ img: lowPlate, a: 1 }, { img: hybrid, a: hp }] : null;
  drawPlate(main, cx, cy, pw, 1);
  const state = s >= 0.92 ? 'NEAR' : s <= 0.4 ? 'PORTRAIT' : 'BOTH';
  label(
    ready ? `PLATE I — FREQUENCY BLEND · ${state}` : 'PREPARING THE PLATE',
    cx,
    cy + (pw * (SRC_H / SRC_W)) / 2 + 24 * unit,
    1 - sa
  );
  if (sa > 0.01) {
    const fw = nearW * FAR_SCALE;
    const rise = (1 - sa) * 14 * unit;
    const gap = 25 * unit;
    const ly = cy + rise + (fw * (SRC_H / SRC_W)) / 2 + 20 * unit;
    drawPlate(ready ? srcA : null, cx - fw - gap, cy + rise, fw, sa);
    drawPlate(ready ? srcB : null, cx + fw + gap, cy + rise, fw, sa);
    label('HIGH-FREQUENCY SOURCE', cx - fw - gap, ly, sa);
    label('HYBRID PORTRAIT', cx, cy + (fw * (SRC_H / SRC_W)) / 2 + 20 * unit, sa, '#b8451a');
    label('LOW-FREQUENCY SOURCE', cx + fw + gap, ly, sa);
  }
  gauge(t);
}

let t0 = performance.now();
document.fonts.ready.then(() => {
  fontsReady = true;
  t0 = performance.now();
});
new ResizeObserver(layout).observe(hero);
layout();
function frame(now) {
  const t = ((now - t0) / 1000) % LOOP;
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
