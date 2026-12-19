/**
 * Unboxing, Print No. 014 — one pass, drawn as a pure function of a clock that starts when
 * the fonts are ready. A box-cutter slits the tape seam under tension, the four flaps spring
 * open in stagger with the cut tape halves riding them, tissue billows out onto the floor,
 * and the framed print slides up out of the kraft box and holds with a gentle bob.
 *
 * Stills land on: taped box · slice with flaps cracking · print raised.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_AT = 1.9;    // s, blade starts the cut
const SLICE_END = 3.3;   // s, cut complete
const FLAP_LEFT = 2.72;  // s, side flaps swing out while the blade is still at the seam
const FLAP_RIGHT = 2.8;  // s, then the right side flap
const FLAP_BACK = 3.32;  // s, back flap springs as the blade leaves
const FLAP_FRONT = 3.44; // s, then the front flap
const TISSUE_AT = 3.6;   // s, tissue billows out
const RISE_AT = 3.8;     // s, the framed print starts to rise
const RISE_END = 4.55;   // s, print settled at its raised height
const FRONT_ANG = 97;   // deg, front flap target
const BACK_ANG = 84;    // deg, back flap target
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (seed) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const outBack = (k) => {
  const s = k - 1;
  return 1 + 2.2 * s * s * s + 1.2 * s * s;
};

const BOX = { x: 380, y: 312, w: 520, h: 322 };
const BAND = { y: 264, h: 48 };
const CUT0 = 385;
const CUT1 = 895;

let W = 1, H = 1, u = 1, ox = 0, oy = 0;
let t0 = null;
let chipStage = '';

const STAGES = [
  [0, 'Sealed for transit'],
  [SLICE_AT, 'Slicing the seam'],
  [FLAP_LEFT, 'Slicing, flaps cracking'],
  [SLICE_END, 'Flaps cracking open'],
  [TISSUE_AT, 'Tissue aside'],
  [RISE_AT, 'Print No. 014 raised'],
];

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  u = Math.min(W / 1280, H / 720);
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
}

const flapAngle = (t, at, target) => {
  if (t < at) return 0;
  const k = clamp((t - at) / 0.55, 0, 1);
  return target * outBack(k) + (k < 1 ? 3.5 * Math.sin(k * 19) * Math.exp(-2.8 * k) : 0);
};

const cutX = (t) => {
  if (t < SLICE_AT) return 0;
  if (t > SLICE_END) return CUT1;
  const k = (t - SLICE_AT) / (SLICE_END - SLICE_AT);
  return CUT0 + (CUT1 - CUT0) * (k * k * (3 - 2 * k));
};

function crumple(g, cx, cy, rx, ry, seed, rot) {
  const r = rand(seed);
  const pts = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const jr = 0.72 + r() * 0.5;
    pts.push([cx + Math.cos(a) * rx * jr, cy + Math.sin(a) * ry * jr]);
  }
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  g.translate(-cx, -cy);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = '#f4e9d2';
  g.fill();
  g.strokeStyle = 'rgba(150,124,84,0.55)';
  g.lineWidth = 1.4;
  g.stroke();
  g.strokeStyle = 'rgba(180,150,100,0.5)';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(cx - rx * (0.5 - i * 0.3), cy - ry * 0.6);
    g.quadraticCurveTo(cx + (i - 1) * rx * 0.4, cy, cx - rx * (0.4 - i * 0.35), cy + ry * 0.6);
    g.stroke();
  }
  g.fillStyle = 'rgba(120,90,50,0.14)';
  g.beginPath();
  g.ellipse(cx + rx * 0.2, cy + ry * 0.35, rx * 0.6, ry * 0.4, 0.3, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawBackdrop(t) {
  const wg = ctx.createLinearGradient(0, 0, 0, 720);
  wg.addColorStop(0, '#f1eadd');
  wg.addColorStop(1, '#e4d9c4');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, 1280, 720);
  // soft light from upper right
  const lg = ctx.createRadialGradient(1120, 60, 40, 1120, 60, 900);
  lg.addColorStop(0, 'rgba(255,250,236,0.55)');
  lg.addColorStop(1, 'rgba(255,250,236,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, 1280, 720);
  // floor
  const fg = ctx.createLinearGradient(0, 596, 0, 720);
  fg.addColorStop(0, '#a5794e');
  fg.addColorStop(1, '#8d6440');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 596, 1280, 124);
  ctx.fillStyle = 'rgba(60,36,16,0.5)';
  ctx.fillRect(0, 596, 1280, 3);
  ctx.fillStyle = 'rgba(60,36,16,0.16)';
  for (let y = 622; y < 720; y += 26) ctx.fillRect(0, y, 1280, 1.5);
  // box shadow
  const sg = ctx.createRadialGradient(640, 642, 30, 640, 642, 340);
  sg.addColorStop(0, 'rgba(40,24,8,0.34)');
  sg.addColorStop(1, 'rgba(40,24,8,0)');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.ellipse(640, 642, 330, 26, 0, 0, Math.PI * 2); ctx.fill();
}

function drawBoxFront(t) {
  const bg = ctx.createLinearGradient(BOX.x, 0, BOX.x + BOX.w, 0);
  bg.addColorStop(0, '#b2894f');
  bg.addColorStop(0.12, '#c49c64');
  bg.addColorStop(0.88, '#c49c64');
  bg.addColorStop(1, '#a9814a');
  ctx.fillStyle = bg;
  ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
  // creases
  ctx.strokeStyle = 'rgba(90,60,24,0.16)';
  ctx.lineWidth = 1.6;
  const r = rand(17);
  for (let i = 0; i < 5; i++) {
    const cx = BOX.x + 60 + i * 95 + r() * 30;
    ctx.beginPath();
    for (let y = BOX.y; y <= BOX.y + BOX.h; y += 30) {
      const wob = Math.sin(y * 0.03 + i * 5) * 3;
      if (y === BOX.y) ctx.moveTo(cx + wob, y);
      else ctx.lineTo(cx + wob, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(60,36,16,0.4)';
  ctx.fillRect(BOX.x, BOX.y + BOX.h - 5, BOX.w, 5);
  // label
  ctx.save();
  ctx.translate(640, 470);
  ctx.rotate(-0.01);
  ctx.fillStyle = '#f0e6cf';
  ctx.fillRect(-143, -42, 286, 84);
  ctx.strokeStyle = '#8a6a3e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-143, -42, 286, 84);
  ctx.fillStyle = '#2a2118';
  ctx.font = '800 30px "Mona Sans","Inter",sans-serif';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '5px';
  ctx.fillText('ATELIER', 0, -8);
  ctx.letterSpacing = '1px';
  ctx.font = '500 12.5px ui-monospace,Menlo,monospace';
  ctx.fillStyle = '#6b5433';
  ctx.fillText('PRINT No. 014 — WINTER RUN', 0, 18);
  ctx.letterSpacing = '0px';
  ctx.restore();
  // FRAGILE stamp on the face
  ctx.save();
  ctx.translate(826, 560);
  ctx.rotate(-0.05);
  ctx.strokeStyle = 'rgba(179,32,42,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(-62, -22, 124, 44, 5); ctx.stroke();
  ctx.fillStyle = 'rgba(179,32,42,0.9)';
  ctx.font = '800 17px "Mona Sans","Inter",sans-serif';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '2px';
  ctx.fillText('FRAGILE', 0, 6);
  ctx.letterSpacing = '0px';
  ctx.restore();
  // packing strap (near the left edge, clear of the label)
  ctx.fillStyle = 'rgba(111,88,54,0.92)';
  ctx.fillRect(440, BOX.y, 40, BOX.h);
  ctx.fillStyle = 'rgba(255,240,210,0.15)';
  ctx.fillRect(444, BOX.y, 3, BOX.h);
  ctx.fillRect(473, BOX.y, 3, BOX.h);
  ctx.fillStyle = '#9aa0a8';
  ctx.beginPath(); ctx.roundRect(434, 498, 52, 30, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(40,40,46,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawBand(t, thF, thB) {
  // closed flap surface, fades as the flaps crack
  const alpha = 1 - clamp((thF + thB) / 12, 0, 1);
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ad8752';
  ctx.fillRect(BOX.x, BAND.y, BOX.w, BAND.h);
  ctx.fillStyle = 'rgba(60,36,16,0.35)';
  ctx.fillRect(BOX.x, BAND.y, BOX.w, 3);
  ctx.fillStyle = 'rgba(255,240,210,0.2)';
  ctx.fillRect(BOX.x, BAND.y + BAND.h - 4, BOX.w, 4);
  ctx.restore();
}

function drawFlatTape(t, thF, thB) {
  if (thF + thB > 6) return;
  const y = 276;
  const h = 24;
  const cut = cutX(t);
  const drawSheen = (x, w, yy) => {
    const sx = 470 + 90 * Math.sin(t * 0.5);
    if (sx > x && sx < x + w - 70) {
      const gg = ctx.createLinearGradient(sx, 0, sx + 70, 0);
      gg.addColorStop(0, 'rgba(255,255,255,0)');
      gg.addColorStop(0.5, 'rgba(255,255,255,0.4)');
      gg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(sx, yy, 70, h);
    }
  };
  ctx.fillStyle = 'rgba(227,207,169,0.95)';
  if (cut <= CUT0) {
    ctx.fillRect(BOX.x, y, BOX.w, h);
    drawSheen(BOX.x, BOX.w, y);
  } else {
    const lift = Math.min(6, (t - SLICE_AT) * 12);
    // slit halves
    ctx.fillStyle = 'rgba(227,207,169,0.95)';
    ctx.fillRect(BOX.x, y - lift * 0.5, cut - BOX.x, h / 2 - 1);
    ctx.fillRect(BOX.x, y + h / 2 + 1 + lift * 0.5, cut - BOX.x, h / 2 - 1);
    // curled tab at the travelling tip
    ctx.fillStyle = '#dcc79c';
    ctx.beginPath();
    ctx.moveTo(cut - 10, y - lift * 0.5);
    ctx.quadraticCurveTo(cut + 8, y - 10 - lift, cut + 4, y - 16 - lift);
    ctx.lineTo(cut + 10, y - 6 - lift);
    ctx.closePath();
    ctx.fill();
    // intact tape right of the blade
    ctx.fillStyle = 'rgba(227,207,169,0.95)';
    ctx.fillRect(cut, y, BOX.x + BOX.w - cut, h);
    drawSheen(cut, BOX.x + BOX.w - cut, y);
  }
  ctx.strokeStyle = 'rgba(150,116,70,0.7)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(BOX.x, y, BOX.w, h);
}

function drawMouth(t, thF, thB) {
  const open = Math.min(thF, thB);
  if (open < 8) return;
  const hm = 30 * Math.min(1, (thF + thB) / 180);
  const g = ctx.createLinearGradient(0, BAND.y - hm, 0, BAND.y + BAND.h);
  g.addColorStop(0, '#1f1206');
  g.addColorStop(1, '#5a3413');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(BOX.x + 26, BAND.y - hm);
  ctx.lineTo(BOX.x + BOX.w - 26, BAND.y - hm);
  ctx.lineTo(BOX.x + BOX.w - 26, BAND.y + BAND.h);
  ctx.lineTo(BOX.x + 26, BAND.y + BAND.h);
  ctx.closePath();
  ctx.fill();
  if (t > TISSUE_AT - 0.1) crumple(ctx, 560, BAND.y - hm + 12, 46, 22, 61, 0.2);
}

function drawFlapBack(th, t) {
  if (th <= 0.5) return;
  const a = (th * Math.PI) / 180;
  const L = 138 * Math.sin(a);
  const ins = 26 * Math.min(1, th / 90);
  const x0 = BOX.x + 2;
  const x1 = BOX.x + BOX.w - 2;
  const hy = BAND.y;
  ctx.beginPath();
  ctx.moveTo(x0 + ins, hy - L);
  ctx.lineTo(x1 - ins, hy - L);
  ctx.lineTo(x1, hy);
  ctx.lineTo(x0, hy);
  ctx.closePath();
  ctx.fillStyle = th > 38 ? '#e2c493' : '#b78e58';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,24,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (th > 38) {
    ctx.strokeStyle = 'rgba(160,120,60,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo((x0 + x1) / 2, hy - L + 8);
    ctx.lineTo((x0 + x1) / 2, hy - 6);
    ctx.stroke();
  }
  // cut tape upper half riding this flap
  const q1 = 3 / Math.max(24, L);
  const q2 = Math.min(0.9, 16 / Math.max(24, L));
  const px = (s, q) => {
    const bx = s ? x1 : x0;
    const tx = s ? x1 - ins : x0 + ins;
    return bx + (tx - bx) * q;
  };
  const py = (s, q) => hy - L * q;
  ctx.fillStyle = 'rgba(227,207,169,0.95)';
  ctx.beginPath();
  ctx.moveTo(px(0, q1), py(0, q1));
  ctx.lineTo(px(1, q1), py(1, q1));
  ctx.lineTo(px(1, q2), py(1, q2));
  ctx.lineTo(px(0, q2), py(0, q2));
  ctx.closePath();
  ctx.fill();
}

function drawFlapFront(th, t) {
  if (th <= 0.5) return;
  const a = (th * Math.PI) / 180;
  const L = 158 * Math.sin(a);
  const ins = 30 * Math.min(1, th / 90);
  const x0 = BOX.x;
  const x1 = BOX.x + BOX.w;
  const hy = BOX.y;
  ctx.beginPath();
  ctx.moveTo(x0 + ins, hy - L);
  ctx.lineTo(x1 - ins, hy - L);
  ctx.lineTo(x1, hy);
  ctx.lineTo(x0, hy);
  ctx.closePath();
  ctx.fillStyle = th > 35 ? '#f0d8aa' : '#c49c64';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,24,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (th > 35) {
    ctx.strokeStyle = 'rgba(170,128,66,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo((x0 + x1) / 2, hy - L + 10);
    ctx.lineTo((x0 + x1) / 2, hy - 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(60,36,16,0.12)';
    ctx.beginPath();
    ctx.moveTo(x0 + ins, hy - L);
    ctx.lineTo(x0 + 24, hy);
    ctx.lineTo(x0, hy);
    ctx.lineTo(x0, hy - L * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  // cut tape lower half riding this flap
  const q1 = 3 / Math.max(26, L);
  const q2 = Math.min(0.9, 17 / Math.max(26, L));
  const px = (s, q) => {
    const bx = s ? x1 : x0;
    const tx = s ? x1 - ins : x0 + ins;
    return bx + (tx - bx) * q;
  };
  const py = (s, q) => hy - L * q;
  ctx.fillStyle = 'rgba(227,207,169,0.95)';
  ctx.beginPath();
  ctx.moveTo(px(0, q1), py(0, q1));
  ctx.lineTo(px(1, q1), py(1, q1));
  ctx.lineTo(px(1, q2), py(1, q2));
  ctx.lineTo(px(0, q2), py(0, q2));
  ctx.closePath();
  ctx.fill();
}

function drawFlapSide(th, side) {
  if (th <= 0.5) return;
  const a = (th * Math.PI) / 180;
  const ext = 92 * Math.sin(a);
  const xh = side < 0 ? BOX.x : BOX.x + BOX.w;
  const dir = side < 0 ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(xh, BAND.y);
  ctx.lineTo(xh, BOX.y);
  ctx.lineTo(xh + dir * ext, BOX.y - 16 * Math.sin(a));
  ctx.lineTo(xh + dir * ext, BAND.y + 16 * Math.sin(a));
  ctx.closePath();
  ctx.fillStyle = th > 35 ? '#e2c493' : '#b78e58';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,24,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function bladePose(t) {
  if (t < SLICE_AT - 0.18) return null;
  if (t < SLICE_AT) {
    const k = (t - (SLICE_AT - 0.18)) / 0.18;
    return { x: -90 + (CUT0 + 90) * k, y: 244 - 16 * k, rot: -0.06 };
  }
  if (t < SLICE_END + 0.05) {
    const cx = cutX(t);
    return { x: cx, y: 262, rot: -0.06 };
  }
  if (t < SLICE_END + 0.45) {
    const k = clamp((t - SLICE_END - 0.05) / 0.3, 0, 1);
    const ex = 348;
    const ey = 630;
    return {
      x: 895 + (ex - 895) * k,
      y: 262 + (ey - 262) * k - Math.sin(k * Math.PI) * 70,
      rot: -0.06 + 0.28 * k,
    };
  }
  return { x: 348, y: 630, rot: 0.22 };
}

function drawBlade(t) {
  const p = bladePose(t);
  if (!p) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  // blade
  const bg = ctx.createLinearGradient(-60, -36, 0, 0);
  bg.addColorStop(0, '#c9ced6');
  bg.addColorStop(1, '#eef1f5');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9, -36);
  ctx.lineTo(-60, -36);
  ctx.lineTo(-60, -20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,96,104,0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-38, -36);
  ctx.lineTo(-38, -22);
  ctx.stroke();
  // handle
  ctx.save();
  ctx.translate(-58, -34);
  ctx.rotate(0.32);
  ctx.fillStyle = '#2e2a26';
  ctx.beginPath(); ctx.roundRect(-36, -13, 48, 26, 10); ctx.fill();
  ctx.fillStyle = '#8a8f96';
  ctx.beginPath(); ctx.arc(-14, 0, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawTissue(t) {
  // piece A: mouth to floor left
  const kA = clamp((t - TISSUE_AT) / 0.6, 0, 1);
  if (kA > 0) {
    const e = 1 - Math.pow(1 - kA, 2);
    const x = 600 + (225 - 600) * e;
    const y = 272 + (598 - 272) * e - Math.sin(kA * Math.PI) * 70;
    crumple(ctx, x, y, 62, 34 - 8 * e, 22, -0.24 * e);
  }
  // piece B: mouth to floor right
  const kB = clamp((t - TISSUE_AT - 0.15) / 0.6, 0, 1);
  if (kB > 0) {
    const e = 1 - Math.pow(1 - kB, 2);
    const x = 700 + (1042 - 700) * e;
    const y = 274 + (612 - 274) * e - Math.sin(kB * Math.PI) * 64;
    crumple(ctx, x, y, 56, 30 - 7 * e, 47, 0.18 * e);
  }
}

function drawPrint(t) {
  const k = clamp((t - RISE_AT) / (RISE_END - RISE_AT), 0, 1);
  if (k <= 0) return;
  const bob = k >= 1 ? 3 * Math.sin((t - RISE_END) * 1.6) : 0;
  const yTop = 290 - (290 - 96) * outBack(k) + bob;
  const x = 490;
  const w = 300;
  const h = 380;
  ctx.fillStyle = 'rgba(40,24,8,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 10, yTop + 12, w, h, 6); ctx.fill();
  ctx.fillStyle = '#4a2f1c';
  ctx.beginPath(); ctx.roundRect(x, yTop, w, h, 6); ctx.fill();
  ctx.strokeStyle = '#c9a44a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x + 10, yTop + 10, w - 20, h - 20, 3); ctx.stroke();
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(x + 14, yTop + 14, w - 28, h - 28);
  // the print: terracotta arch over a cream horizon on deep teal
  const ax = x + 44;
  const ay = yTop + 44;
  const aw = w - 88;
  const ah = h - 88;
  ctx.fillStyle = '#274b52';
  ctx.fillRect(ax, ay, aw, ah);
  const base = ay + ah * 0.44;
  ctx.fillStyle = '#b0552e';
  ctx.beginPath();
  ctx.moveTo(ax, base);
  ctx.lineTo(ax, ay + ah * 0.3);
  ctx.arc(ax + aw / 2, ay + ah * 0.3, aw / 2, Math.PI, 0);
  ctx.lineTo(ax + aw, base);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(ax, base - 2, aw, 3);
  ctx.fillStyle = '#1c2b30';
  ctx.fillRect(ax + aw * 0.62, ay + ah * 0.16, 11, 24);
  // glass glare
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 14, yTop + 14, w - 28, h - 28, 2); ctx.clip();
  const gg = ctx.createLinearGradient(x, yTop + h, x + w, yTop);
  gg.addColorStop(0.35, 'rgba(255,255,255,0)');
  gg.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  gg.addColorStop(0.65, 'rgba(255,255,255,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(x, yTop, w, h);
  ctx.restore();
}

function render(nowMs) {
  if (t0 === null) return;
  const t = (nowMs - t0) / 1000;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.setTransform(u * DPR, 0, 0, u * DPR, ox * DPR, oy * DPR);

  const thF = flapAngle(t, FLAP_FRONT, FRONT_ANG);
  const thB = flapAngle(t, FLAP_BACK, BACK_ANG);
  const thL = flapAngle(t, FLAP_LEFT, 76);
  const thR = flapAngle(t, FLAP_RIGHT, 82);

  drawBackdrop(t);
  drawBoxFront(t);
  drawBand(t, thF, thB);
  drawFlatTape(t, thF, thB);
  drawMouth(t, thF, thB);
  drawFlapBack(thB, t);
  drawFlapFront(thF, t);
  drawFlapSide(thL, -1);
  drawFlapSide(thR, 1);
  drawPrint(t);
  drawTissue(t);
  drawBlade(t);

  let stage = STAGES[0][1];
  for (const [at, label] of STAGES) if (t >= at) stage = label;
  if (stage !== chipStage) {
    chipStage = stage;
    chip.textContent = stage;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
document.fonts.ready.then(() => {
  layout();
  t0 = performance.now();
  render(t0);
  requestAnimationFrame(frame);
});
