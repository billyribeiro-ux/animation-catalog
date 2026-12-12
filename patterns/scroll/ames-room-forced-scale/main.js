/**
 * Ames room, forced scale. The room's true plan is a wedge: its two back corners sit on the
 * same sight-rays an honest cuboid would project, so from the peephole every wall, tile and
 * edge still lands exactly where a rectangular room's would — while two 1.70 m figures
 * project at wildly different sizes. Scroll flies the camera from an honest elevated plan
 * into the peephole; ruler lines then expose the trick.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;       // scroll range, viewport heights
const HW = 3.2;             // half width of the cuboid the room pretends to be
const Z_FRONT = 1.2;        // front of the room (peephole sits at z = 0)
const Z_BACK = 9.2;         // depth of the honest cuboid
const WALL_H = 3.0;         // cuboid height
const EYE = [0, 1.45, 0];   // the peephole
const DEPTH_L = 2.0;        // true back-left corner, in sight-ray lengths
const DEPTH_R = 0.55;       // true back-right corner
const FOV = 46;             // vertical field of view, degrees
const HONEST_POS = [12.9, 9.3, -10.2];
const HONEST_TGT = [-1.4, 0.2, 8];
const OPEN_PULL = 6;        // scroll-0 dolly-in along the sight-line, world units
const OPEN_PAN = [145, 45]; // scroll-0 recentring of the plan on the plate, screen units
const FIG_H = 1.7;
const FIG_L_UV = [0.2, 0.85]; // where each figure stands, in floor coordinates
const FIG_R_UV = [0.55, 0.34];
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const caps = [...document.querySelectorAll('[data-cap]')];
document.querySelector('[data-track]').style.height = TRACK_VH + 'vh';

let W = 1, H = 1, unit = 1, fl = 700;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.72, Math.min(1.4, W / 1280));
  fl = (H / 2) / Math.tan(((FOV * Math.PI) / 180) / 2);
}
layout();
window.addEventListener('resize', layout);

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const lerpV = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// True room corners: each back corner sits along the peephole's sight-ray through the
// cuboid corner it impersonates, so the projection stays a perfect cuboid from EYE.
const ray = (c, t) => EYE.map((e, i) => e + (c[i] - e) * t);
const FL = [-HW, 0, Z_FRONT];
const FR = [HW, 0, Z_FRONT];
const FLt = [-HW, WALL_H, Z_FRONT];
const FRt = [HW, WALL_H, Z_FRONT];
const BL = ray([-HW, 0, Z_BACK], DEPTH_L);
const BR = ray([HW, 0, Z_BACK], DEPTH_R);
const BLt = ray([-HW, WALL_H, Z_BACK], DEPTH_L);
const BRt = ray([HW, WALL_H, Z_BACK], DEPTH_R);

const floorPoint = (u, v) => lerpV(lerpV(FL, FR, u), lerpV(BL, BR, u), v);
const rule2 = (a, b, c, d, t, s) => lerpV(lerpV(a, b, t), lerpV(c, d, t), s);

function cameraBasis(pos, tgt) {
  const f = norm(sub(tgt, pos));
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  return { pos, f, r, u };
}
let panX = 0, panY = 0; // opening-stop recentring, eased to 0 before the dive
function proj(K, P) {
  const d = sub(P, K.pos);
  const z = Math.max(dot(d, K.f), 0.06);
  return [W / 2 + panX + (dot(d, K.r) / z) * fl, H / 2 + panY - (dot(d, K.u) / z) * fl, z];
}

function poly(pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
}
function seg(a, b) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}
function tag(text, x, y, alpha, align = 'left') {
  if (alpha <= 0.02) return;
  ctx.font = `500 ${Math.round(12 * unit)}px ${MONO}`;
  const w = ctx.measureText(text).width;
  const x0 = align === 'left' ? x : x - w;
  ctx.fillStyle = `rgba(243, 238, 226, ${0.85 * alpha})`;
  ctx.fillRect(x0 - 6, y - 13, w + 12, 18);
  ctx.fillStyle = `rgba(158, 62, 24, ${alpha})`;
  ctx.textAlign = 'left';
  ctx.fillText(text, x0, y);
}

function drawFigure(f2, h2) {
  const ph = f2[1] - h2[1];
  if (ph < 5) return;
  const cx = f2[0];
  const w = ph * 0.23;
  ctx.fillStyle = 'rgba(38, 34, 25, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx, f2[1] + ph * 0.012, w * 1.15, ph * 0.025, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26221a';
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.42, h2[1] + ph * 0.15, w * 0.84, ph * 0.44, w * 0.38);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, h2[1] + ph * 0.088, ph * 0.082, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#26221a';
  ctx.lineWidth = Math.max(1.5, ph * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.18, f2[1] - ph * 0.42); ctx.lineTo(cx - w * 0.22, f2[1]);
  ctx.moveTo(cx + w * 0.18, f2[1] - ph * 0.42); ctx.lineTo(cx + w * 0.22, f2[1]);
  ctx.moveTo(cx - w * 0.4, h2[1] + ph * 0.2); ctx.lineTo(cx - w * 0.52, f2[1] - ph * 0.44);
  ctx.moveTo(cx + w * 0.4, h2[1] + ph * 0.2); ctx.lineTo(cx + w * 0.52, f2[1] - ph * 0.44);
  ctx.stroke();
}

function draw(p) {
  const q = smooth(p);
  // final stop rests just in front of the peephole with the gaze a touch upward, so the
  // ceiling edge passes below the headline block instead of through its letterforms
  const pos = lerpV(HONEST_POS, [0, 1.45, -0.5], q);
  const tgt = lerpV(HONEST_TGT, [0, 2.1, 8], q);
  // opening stop only: dolly in and recentre so the wedge plan fills the free right
  // side of the plate; both ease out before mid-scroll, leaving the later stops as-is
  const open = 1 - smooth(p / 0.35);
  panX = OPEN_PAN[0] * unit * open;
  panY = OPEN_PAN[1] * unit * open;
  const dir = norm(sub(tgt, pos));
  const K = cameraBasis([pos[0] + dir[0] * OPEN_PULL * open, pos[1] + dir[1] * OPEN_PULL * open, pos[2] + dir[2] * OPEN_PULL * open], tgt);
  const Pr = (v) => proj(K, v);
  const P = { FL: Pr(FL), FR: Pr(FR), FLt: Pr(FLt), FRt: Pr(FRt), BL: Pr(BL), BR: Pr(BR), BLt: Pr(BLt), BRt: Pr(BRt) };
  const figL = floorPoint(FIG_L_UV[0], FIG_L_UV[1]);
  const figR = floorPoint(FIG_R_UV[0], FIG_R_UV[1]);
  const fL2 = Pr(figL), hL2 = Pr([figL[0], figL[1] + FIG_H, figL[2]]);
  const fR2 = Pr(figR), hR2 = Pr([figR[0], figR[1] + FIG_H, figR[2]]);
  const alphaA = 1 - smooth((p - 0.02) / 0.28);
  const alphaB = smooth((p - 0.7) / 0.22);

  ctx.fillStyle = '#efe9dd';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#d2bf94'; poly([P.FL, P.FR, P.BR, P.BL]); ctx.fill();
  ctx.fillStyle = '#a88e5e';
  for (let iu = 0; iu < 9; iu++) {
    for (let jv = 0; jv < 12; jv++) {
      if ((iu + jv) % 2) continue;
      poly([Pr(floorPoint(iu / 9, jv / 12)), Pr(floorPoint((iu + 1) / 9, jv / 12)), Pr(floorPoint((iu + 1) / 9, (jv + 1) / 12)), Pr(floorPoint(iu / 9, (jv + 1) / 12))]);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#d0bf99'; poly([P.FLt, P.FRt, P.BRt, P.BLt]); ctx.fill();
  ctx.fillStyle = 'rgba(74, 66, 46, 0.30)'; poly([P.BL, P.BR, P.BRt, P.BLt]); ctx.fill();
  ctx.fillStyle = 'rgba(74, 66, 46, 0.24)'; poly([P.FL, P.BL, P.BLt, P.FLt]); ctx.fill();
  ctx.fillStyle = 'rgba(74, 66, 46, 0.20)'; poly([P.FR, P.BR, P.BRt, P.FRt]); ctx.fill();

  ctx.strokeStyle = 'rgba(58, 52, 38, 0.26)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 9; i++) seg(Pr(floorPoint(i / 9, 0)), Pr(floorPoint(i / 9, 1)));
  for (let j = 1; j < 12; j++) seg(Pr(floorPoint(0, j / 12)), Pr(floorPoint(1, j / 12)));
  for (let i = 1; i < 8; i++) seg(Pr(rule2(BL, BR, BLt, BRt, i / 8, 0)), Pr(rule2(BL, BR, BLt, BRt, i / 8, 1)));
  for (let j = 1; j < 3; j++) seg(Pr(rule2(BL, BR, BLt, BRt, 0, j / 3)), Pr(rule2(BL, BR, BLt, BRt, 1, j / 3)));
  for (let i = 1; i < 6; i++) seg(Pr(rule2(FL, BL, FLt, BLt, i / 6, 0)), Pr(rule2(FL, BL, FLt, BLt, i / 6, 1)));
  for (let i = 1; i < 6; i++) seg(Pr(rule2(FR, BR, FRt, BRt, i / 6, 0)), Pr(rule2(FR, BR, FRt, BRt, i / 6, 1)));

  ctx.strokeStyle = 'rgba(38, 34, 25, 0.9)';
  ctx.lineWidth = 2.4 * unit;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  poly([P.FL, P.FR, P.BR, P.BL]); ctx.stroke();
  poly([P.FLt, P.FRt, P.BRt, P.BLt]); ctx.stroke();
  seg(P.FL, P.FLt);
  seg(P.FR, P.FRt);
  seg(P.BL, P.BLt);
  seg(P.BR, P.BRt);

  drawFigure(fL2, hL2);
  drawFigure(fR2, hR2);

  // honest plate annotations: true plan depths and true figure heights
  if (alphaA > 0.02) {
    ctx.strokeStyle = `rgba(184, 69, 26, ${0.7 * alphaA})`;
    ctx.lineWidth = 1;
    seg(Pr(lerpV(BL, BR, 0.5)), Pr(lerpV(BLt, BRt, 0.5)));
    const bwt = Pr(lerpV(BLt, BRt, 0.75));
    tag('back wall · not parallel', bwt[0] + 14 * unit, bwt[1], alphaA);
    const midL = Pr(lerpV(FL, BL, 0.2));
    tag(`left run ${dist3(FL, BL).toFixed(1)} m`, midL[0] + 12 * unit, midL[1] + 2 * unit, alphaA);
    const midR = Pr(lerpV(FR, BR, 0.55));
    tag(`right run ${dist3(FR, BR).toFixed(1)} m`, midR[0] + 14 * unit, midR[1] + 8 * unit, alphaA);
    tag('1.70 m', hL2[0] - 10 * unit, hL2[1] - 14 * unit, alphaA, 'right');
    tag('1.70 m', hR2[0] + 10 * unit, hR2[1] - 14 * unit, alphaA);
  }

  // illusion annotations: rulers and sight-lines expose the wedge
  if (alphaB > 0.02) {
    const lens = [W / 2, H * 0.88];
    ctx.strokeStyle = `rgba(184, 69, 26, ${0.85 * alphaB})`;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 6]);
    seg(lens, [hL2[0], hL2[1]]);
    seg(lens, [hR2[0], hR2[1]]);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(lens[0], lens[1], 6 * unit, 0, Math.PI * 2);
    ctx.stroke();
    tag('LENS', lens[0] + 12 * unit, lens[1] + 4, alphaB);
    // sight-distance chips rest beside the figures, tied to their sight-lines by leaders
    ctx.strokeStyle = `rgba(184, 69, 26, ${0.85 * alphaB})`;
    ctx.lineWidth = 1;
    const wx = lerp(lens[0], hL2[0], 0.48), wy = lerp(lens[1], hL2[1], 0.48);
    const lx = wx + 34 * unit;
    seg([lx, wy + 13 * unit], [lx, lerp(lens[1], hL2[1], (lx - lens[0]) / (hL2[0] - lens[0])) + 2]);
    seg([hR2[0] - 30 * unit, hR2[1] - 8 * unit], [hR2[0] - 16 * unit, hR2[1] + 6]);
    tag(`${dist3(EYE, [figL[0], figL[1] + FIG_H, figL[2]]).toFixed(1)} m of wedge`, wx, wy + 26 * unit, alphaB);
    tag(`${dist3(EYE, [figR[0], figR[1] + FIG_H, figR[2]]).toFixed(1)} m`, hR2[0] - 36 * unit, hR2[1] - 10 * unit, alphaB, 'right');
    const ruler = (f2, h2, align, labelT) => {
      const x = align === 'left' ? f2[0] - (f2[1] - h2[1]) * 0.34 : f2[0] + (f2[1] - h2[1]) * 0.34;
      ctx.strokeStyle = `rgba(184, 69, 26, ${alphaB})`;
      ctx.lineWidth = 1.4;
      seg([x, h2[1]], [x, f2[1]]);
      seg([x - 6 * unit, h2[1]], [x + 6 * unit, h2[1]]);
      seg([x - 6 * unit, f2[1]], [x + 6 * unit, f2[1]]);
      const ly = lerp(h2[1], f2[1], labelT);
      tag('1.70 m', x + (align === 'left' ? -10 : 10) * unit, ly + 4, alphaB, align === 'left' ? 'right' : 'left');
    };
    ruler(fL2, hL2, 'left', 0.5);
    ruler(fR2, hR2, 'right', 0.16);
  }
}

const CAP_WINDOWS = [[-1, -0.5, 0.24, 0.32], [0.4, 0.46, 0.56, 0.62], [0.72, 0.78, 2, 3]];
function win(p, a, b, c, d) {
  if (p <= a || p >= d) return 0;
  if (p < b) return (p - a) / (b - a);
  if (p <= c) return 1;
  return 1 - (p - c) / (d - c);
}
function updateCaps(p) {
  caps.forEach((el, i) => {
    const o = win(p, ...CAP_WINDOWS[i]);
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translateY(${((1 - o) * 16).toFixed(1)}px)`;
    el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
  });
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 0;
}

function frame() {
  const p = progress();
  draw(p);
  updateCaps(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
