/**
 * Alphabet glyph ancestry. Phoenician aleph, Greek alpha and the Roman A are three
 * hand-set stroke skeletons that share the same three strokes and the same sampled
 * point count, so the scroll can morph one into the next in place while a marker
 * steps down a ruled, dated strip. Every frame is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;        // scroll range in viewport heights
const GLYPH_CX = 0.58;       // glyph centre, viewport width fraction
const GLYPH_CY = 0.44;       // glyph centre, viewport height fraction
const GLYPH_H = 0.56;        // glyph box height, viewport height fraction
const STRIP_X = 0.885;       // ruled strip x, viewport width fraction
const STRIP_Y0 = 0.20;       // first rung y, viewport height fraction
const STRIP_Y1 = 0.68;       // last rung y, viewport height fraction
const MORPH0 = [0.1, 0.42];  // aleph → alpha morph window
const MORPH1 = [0.58, 0.9];  // alpha → A morph window
const STROKE_W = 7.4;        // glyph stroke width in glyph units
const N_PTS = 18;            // sampled points per stroke
// ---------------------------------------------------------------------------------------------

const INK = '#221c13';
const SHADOW = 'rgba(46, 36, 22, 0.2)';
const ACCENT = '#b8451a';
const DIM = '#5f5140';
const NAMES = ['Aleph — the ox', 'Alpha — the ox, turned', 'A — the Roman capital'];
const SUBS = ['PHOENICIA · C. 1050 BCE', 'IONIA · C. 700 BCE', 'ROME · C. 100 CE'];
const DATES = ['c. 1050 BCE', 'c. 700 BCE', 'c. 100 CE'];

// Three stages, three strokes each, in a 0–100 glyph box (y down). Stroke A and B are the
// horns that become the legs; stroke C is the muzzle that becomes the crossbar.
const STAGES = [
  // Phoenician aleph: a crude ox skull — two upswept horns over an oval muzzle.
  [
    [[46, 42], [34, 36], [22, 32], [12, 24], [10, 12]],
    [[54, 42], [66, 36], [78, 32], [88, 24], [90, 12]],
    [[38, 42], [36, 58], [42, 74], [50, 80], [58, 74], [64, 58], [62, 42]],
  ],
  // Early Greek alpha: the ox abstracted and turned on its side — apex to the right, one
  // vestigial horn curl, the muzzle become the bar.
  [
    [[80, 48], [58, 34], [38, 22], [24, 16], [16, 22]],
    [[80, 48], [58, 58], [38, 68], [20, 74], [12, 78]],
    [[35, 22], [35, 38], [35, 54], [35, 69]],
  ],
  // Roman A: the capital at rest.
  [
    [[50, 8], [43, 30], [35, 52], [26, 74], [19, 86]],
    [[50, 8], [57, 30], [65, 52], [74, 74], [81, 86]],
    [[31, 58], [44, 58], [56, 58], [69, 58]],
  ],
];

// Catmull-Rom resample so every stroke holds exactly N_PTS points and morphs point-for-point.
function sampleStroke(ctrl, n) {
  const pts = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  const segs = pts.length - 3;
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * segs;
    const k = Math.min(segs - 1, Math.floor(t));
    const f = t - k;
    const p0 = pts[k], p1 = pts[k + 1], p2 = pts[k + 2], p3 = pts[k + 3];
    const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * f + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * f * f + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * f * f * f);
    const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * f + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * f * f + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * f * f * f);
    out.push([x, y]);
  }
  return out;
}

const RES = STAGES.map((stage) => stage.map((s) => sampleStroke(s, N_PTS)));

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
const mixStages = (A, B, e) =>
  A.map((s, i) => s.map((q, j) => [q[0] + (B[i][j][0] - q[0]) * e, q[1] + (B[i][j][1] - q[1]) * e]));

function glyphAt(p) {
  const e0 = smooth(MORPH0[0], MORPH0[1], p);
  const e1 = smooth(MORPH1[0], MORPH1[1], p);
  let g = RES[0];
  if (e0 > 0) g = mixStages(RES[0], RES[1], e0);
  if (e1 > 0) g = mixStages(RES[1], RES[2], e1);
  return { g, e0, e1 };
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let width = 1;
let height = 1;
let P = 0;

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw(P);
}

function draw(p) {
  const w = width;
  const h = height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#efe9dd';
  ctx.fillRect(0, 0, w, h);

  // Ruled field.
  ctx.strokeStyle = 'rgba(46, 38, 26, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 32; x < w; x += 64) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = 32; y < h; y += 64) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  // Stone plates: the specimen plate behind the glyph and the strip column. Both sit a
  // step darker than the paper so no frame reads as empty parchment.
  const plateFill = (x, y, pw, ph) => {
    const pg = ctx.createLinearGradient(0, y, 0, y + ph);
    pg.addColorStop(0, '#cfbd9f');
    pg.addColorStop(1, '#c2b091');
    ctx.fillStyle = pg;
    roundRectPath(ctx, x, y, pw, ph, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70, 55, 35, 0.35)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, x + 0.5, y + 0.5, pw - 1, ph - 1, 10);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(70, 55, 35, 0.08)';
    ctx.beginPath();
    for (let yy = y + 26; yy < y + ph - 12; yy += 26) {
      ctx.moveTo(x + 10, yy + 0.5);
      ctx.lineTo(x + pw - 10, yy + 0.5);
    }
    ctx.stroke();
  };
  plateFill(0.4 * w, 0.1 * h, 0.39 * w, 0.76 * h);
  plateFill(0.815 * w, 0.1 * h, 0.17 * w, 0.78 * h);

  const s = (GLYPH_H * h) / 100;
  const cx = GLYPH_CX * w;
  const cy = GLYPH_CY * h;

  // Carving guides behind the glyph.
  ctx.strokeStyle = 'rgba(70, 55, 35, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const f of [-0.38, -0.13, 0.13, 0.38]) {
    const y = cy + f * 100 * s;
    ctx.moveTo(cx - 52 * s, y);
    ctx.lineTo(cx + 52 * s, y);
  }
  ctx.moveTo(cx, cy - 46 * s);
  ctx.lineTo(cx, cy + 46 * s);
  ctx.stroke();

  const { g, e0, e1 } = glyphAt(p);
  const lw = STROKE_W * s;
  const strokeSet = (color, ox, oy) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const st of g) {
      ctx.moveTo(cx + (st[0][0] - 50) * s + ox, cy + (st[0][1] - 50) * s + oy);
      for (let i = 1; i < st.length; i++) {
        ctx.lineTo(cx + (st[i][0] - 50) * s + ox, cy + (st[i][1] - 50) * s + oy);
      }
    }
    ctx.stroke();
  };
  strokeSet(SHADOW, 3, 4);
  strokeSet(INK, 0, 0);

  // Stage name above the glyph; each handover finishes inside a morph window, so every
  // stop shows exactly one name.
  const a0 = 1 - smooth(0.18, 0.26, p);
  const a1 = smooth(0.26, 0.34, p) * (1 - smooth(0.74, 0.82, p));
  const a2 = smooth(0.82, 0.9, p);
  const nx = cx - 52 * s;
  const ny = cy - 46 * s - 20;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  NAMES.forEach((nm, i) => {
    const a = [a0, a1, a2][i];
    if (a <= 0.01) return;
    ctx.globalAlpha = a;
    ctx.fillStyle = INK;
    ctx.font = 'italic 400 23px "Lora Var", Georgia, serif';
    ctx.fillText(nm, nx, ny);
    ctx.fillStyle = DIM;
    ctx.font = '500 12px "Inter Var", sans-serif';
    ctx.fillText(SUBS[i], nx, ny + 20);
  });
  ctx.globalAlpha = 1;

  // The ruled, dated strip. The marker steps down it as the glyph morphs.
  const sx = STRIP_X * w;
  const y0 = STRIP_Y0 * h;
  const y1 = STRIP_Y1 * h;
  const ym = (y0 + y1) / 2;
  ctx.strokeStyle = 'rgba(46, 38, 26, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx + 0.5, y0 - 18);
  ctx.lineTo(sx + 0.5, y1 + 30);
  ctx.stroke();
  const rungs = [y0, ym, y1];
  const stageNow = e1 > 0.5 ? 2 : e0 > 0.5 ? 1 : 0;
  ctx.font = '500 12px "Inter Var", sans-serif';
  rungs.forEach((ry, i) => {
    const passed = stageNow >= i || (i === 1 && e0 > 0.5);
    ctx.strokeStyle = passed ? ACCENT : 'rgba(46, 38, 26, 0.3)';
    ctx.lineWidth = passed ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(sx - 26, ry + 0.5);
    ctx.lineTo(sx + 26, ry + 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, ry, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = passed ? ACCENT : 'rgba(46, 38, 26, 0.3)';
    ctx.fill();
    ctx.fillStyle = passed ? INK : DIM;
    ctx.fillText(DATES[i], sx + 34, ry + 4);
  });
  const my = p <= 0.5 ? y0 + (ym - y0) * (p / 0.5) : ym + (y1 - ym) * ((p - 0.5) / 0.5);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + 0.5, y0 - 18);
  ctx.lineTo(sx + 0.5, my);
  ctx.stroke();
  ctx.save();
  ctx.translate(sx, my);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText(`STAGE ${stageNow + 1} / 3`, sx + 34, y1 + 30);
}

layout();
window.addEventListener('resize', layout);
document.fonts.ready.then(() => draw(P));

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    P = self.progress;
    draw(P);
  },
});
