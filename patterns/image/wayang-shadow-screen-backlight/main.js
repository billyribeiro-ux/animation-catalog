/**
 * Wayang kulit shadow screen. A backlit cotton kelir carries a projected photograph under a
 * breathing blencong lamp. As the page scrolls, two pierced-hide puppets glide in from the
 * wings, cross blades at mid-screen, then settle to the flanks while gold tooling lights
 * their cut lace and the photograph glows through every perforation. Puppet layers are
 * redrawn each frame so the punching, rim light and gold follow the choreography.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO_URL = '/assets/abstract-05.jpg';
const NOISE_URL = '/assets/noise.png';
const SCREEN_MARGIN = 0.045; // side margins of the screen, share of width
const FRAME_W = 14; // wood band of the gawang
const PUPPET_SHARE = 0.97; // figure height, share of the inner screen height
const KNIGHT_ENTER = -0.34; // glide start, share of inner width (offscreen left)
const KNIGHT_DUEL_X = 0.42; // share of inner width at the crossing
const KNIGHT_REST_X = 0.235;
const OGRE_ENTER = 1.34;
const OGRE_DUEL_X = 0.58;
const OGRE_REST_X = 0.765;
const DUEL_END = 0.5; // scroll progress of the blade crossing
const REST_AT = 0.85; // scroll progress by which the figures are settled
const GOLD_FROM = 0.7; // gold tooling begins
const GOLD_TO = 0.9; // gold tooling complete
const FLICKER = 0.085; // depth of the lamp's breathing
const LEATHER = '#1b1109';
const WOOD = '#26170d';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const copy = document.querySelector('.copy');
const actEl = document.querySelector('[data-act]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => t * t * (3 - 2 * t);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

let W = 2;
let H = 2;
const screen = { x: 0, y: 0, w: 0, h: 0 };
const inner = { x: 0, y: 0, w: 0, h: 0 };
let progress = 0;
let bgL = null;
let screenL = null;
const knightL = { cv: document.createElement('canvas'), c: null };
const ogreL = { cv: document.createElement('canvas'), c: null };
knightL.c = knightL.cv.getContext('2d');
ogreL.c = ogreL.cv.getContext('2d');
let photo = null;
let noise = null;

// --- Puppet geometry. Units: 100 tall from the feet at (0,0), y negative upward. -------------
const KNIGHT = {
  pivot: [6.5, -60],
  rod: [
    [24, -52],
    [-15, -2],
  ],
  body: [
    [-12.5, 0],
    [-11.5, -10],
    [-9, -22],
    [-6.2, -32],
    [-5, -38.5],
    [-7, -46],
    [-8.5, -53],
    [-9.8, -59.5],
    [-6.5, -65.5],
    [-4.2, -68.5],
    [-4.6, -73.5],
    [-3, -78.5],
    [-2.2, -83.5],
    [-1.1, -86.5],
    [-1.1, -94.5],
    [-3.2, -99.5],
    [-0.1, -102.2],
    [-0.1, -102.2],
    [1.4, -99.5],
    [0.9, -94.5],
    [1, -86.5],
    [2.3, -83.5],
    [3.4, -79.5],
    [7.6, -78.2],
    [8.6, -77.6],
    [8.6, -77.6],
    [4.8, -76.4],
    [4.4, -74.2],
    [3.6, -72.2],
    [2.4, -69.2],
    [4.8, -65.5],
    [6.8, -61.5],
    [8.2, -54.5],
    [7.6, -46.5],
    [5.2, -38.5],
    [8.2, -28],
    [10.8, -18],
    [12.8, -8],
    [13.2, 0],
  ],
  holes: [
    { t: 'e', x: 1.8, y: -80.6, rx: 2.7, ry: 0.72, rot: -0.08 },
    { t: 'e', x: 2.9, y: -73, rx: 1.5, ry: 0.42 },
    { t: 'c', x: 0.2, y: -66.5, r: 0.7 },
    { t: 'c', x: 0.6, y: -51, r: 0.95 },
    { t: 'c', x: 1.2, y: -45.5, r: 0.9 },
    { t: 'c', x: 0.4, y: -40, r: 0.85 },
    { t: 'd', x: 0, y: -34.5, s: 1.4 },
    { t: 'd', x: -5, y: -26, s: 1.6 },
    { t: 'd', x: 4.5, y: -24, s: 1.6 },
    { t: 'd', x: -3.8, y: -17.5, s: 1.4 },
    { t: 'd', x: 5.5, y: -14, s: 1.4 },
    { t: 'd', x: -1.5, y: -8.5, s: 1.7 },
    { t: 'd', x: 7.5, y: -9, s: 1.1 },
    { t: 'c', x: -6.5, y: -31, r: 1.05 },
    { t: 'c', x: 6, y: -29.5, r: 1.05 },
    { t: 'c', x: -0.1, y: -91, r: 0.5 },
  ],
  back: [],
  dots: [
    [3.2, -50],
    [-2.6, -48.5],
    [3.8, -44],
    [-2, -41],
    [4.2, -56],
    [-3.4, -55],
    [0, -27.5],
    [4, -21],
    [-4.5, -19.5],
    [2, -13],
    [-2.5, -10.5],
    [6.2, -17],
    [-6.5, -26],
    [0.5, -32],
    [5.4, -36],
    [-4.2, -36.5],
  ],
  arm: {
    lw: [3.1, 2.6],
    segs: [
      [
        [6.5, -60],
        [14.5, -66],
      ],
      [
        [14.5, -66],
        [19, -58],
      ],
    ],
    hand: [19.5, -57.5],
    handR: 1.6,
    weapon: {
      pts: [
        [20, -57],
        [23.5, -67.5],
        [22, -69.5],
        [26.5, -79.5],
        [25, -81.5],
        [29, -89.5],
      ],
      lw: 1.25,
      guard: [20.5, -59.5],
      guardR: 1.2,
    },
  },
};

const OGRE = {
  pivot: [-10.8, -60],
  rod: [
    [-24, -52],
    [15, -2],
  ],
  body: [
    [-13.5, 0],
    [-15.5, -5],
    [-14, -11],
    [-11.8, -18],
    [-11, -26],
    [-14.5, -33],
    [-16.8, -41],
    [-16.2, -50],
    [-13.8, -58],
    [-11.2, -63.5],
    [-8.6, -67.5],
    [-7.2, -70.5],
    [-5.6, -72.6],
    [0.6, -71.4],
    [0.6, -71.4],
    [-4.4, -74.6],
    [-6.9, -75.9],
    [-8.1, -77.6],
    [-7.3, -79.6],
    [-5.4, -81.6],
    [-4.6, -84.2],
    [-3.6, -87.6],
    [-2.2, -89.4],
    [-4.8, -92],
    [-7.8, -100.4],
    [-3.8, -91.8],
    [-1.4, -92.2],
    [-2.4, -104.2],
    [0.8, -91.8],
    [2.8, -92.2],
    [5.4, -101.4],
    [4.8, -90.6],
    [6.4, -89.2],
    [8.6, -86.2],
    [9.6, -81],
    [9, -75.6],
    [6.6, -70.8],
    [8.2, -65.8],
    [10.8, -59.8],
    [13.2, -51.8],
    [13.8, -43.8],
    [12.2, -35.8],
    [10.2, -29.8],
    [12.2, -21.8],
    [13.2, -11.8],
    [14.6, -4.5],
    [13.2, 0],
  ],
  holes: [
    { t: 'c', x: -2.8, y: -80.4, r: 2 },
    { t: 'c', x: -2.2, y: -44, r: 1.35 },
    { t: 'c', x: -5, y: -37.5, r: 1.1 },
    { t: 'c', x: 1.4, y: -35.5, r: 1.2 },
    { t: 'c', x: -3, y: -28.5, r: 1 },
    { t: 'c', x: 3.2, y: -45.5, r: 1 },
    { t: 'c', x: 0, y: -52, r: 0.9 },
    { t: 'e', x: 1.8, y: -9, rx: 0.55, ry: 4 },
    { t: 'e', x: -3.2, y: -9, rx: 0.55, ry: 4.2 },
    { t: 'd', x: 6.5, y: -52, s: 1.3 },
    { t: 'd', x: 5, y: -44, s: 1.1 },
    { t: 'c', x: 7, y: -62, r: 0.8 },
    { t: 'c', x: -6.2, y: -77, r: 0.55 },
  ],
  back: [
    { t: 'c', x: -2.8, y: -80.4, r: 1 },
    { t: 'p', pts: [[-3.9, -74.2], [-2.8, -74.3], [-3.3, -72.5]] },
    { t: 'p', pts: [[-4.6, -71.8], [-3.4, -71.9], [-3.9, -73.5]] },
  ],
  dots: [
    [2, -56],
    [5, -50],
    [-6.5, -52],
    [6.5, -42],
    [-6, -38],
    [2.5, -31],
    [-6.8, -30],
    [8, -56],
    [-2.5, -58],
    [0, -25],
    [5, -24],
    [-4, -16],
  ],
  arm: {
    lw: [4.6, 3.8],
    segs: [
      [
        [-10.8, -60],
        [-19.5, -66],
      ],
      [
        [-19.5, -66],
        [-24.5, -56.5],
      ],
    ],
    hand: [-25, -56],
    handR: 2.7,
    weapon: {
      pts: [
        [-25.5, -55.5],
        [-33.5, -66.5],
      ],
      lw: 1.9,
      knob: [-35, -68.5],
      knobR: 4.4,
    },
  },
};

// --- Drawing helpers --------------------------------------------------------------------------

function smoothClosed(c, pts) {
  const n = pts.length;
  c.beginPath();
  c.moveTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n];
    const q = pts[(i + 1) % n];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
}

function pathHole(c, h) {
  c.beginPath();
  if (h.t === 'c') {
    c.arc(h.x, h.y, h.r, 0, TAU);
  } else if (h.t === 'e') {
    c.ellipse(h.x, h.y, h.rx, h.ry, h.rot || 0, 0, TAU);
  } else {
    c.moveTo(h.x, h.y - h.s);
    c.lineTo(h.x + h.s, h.y);
    c.lineTo(h.x, h.y + h.s);
    c.lineTo(h.x - h.s, h.y);
    c.closePath();
  }
}

function coverDraw(c, img, x, y, w, h) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih || w < 2 || h < 2) return;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function makeLayer(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w * DPR));
  cv.height = Math.max(2, Math.round(h * DPR));
  const c = cv.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { cv, c };
}

// --- Puppet layer -----------------------------------------------------------------------------

function sizeLayer(lay, S) {
  const w = Math.ceil(100 * S * DPR);
  const h = Math.ceil(126 * S * DPR);
  if (lay.cv.width !== w || lay.cv.height !== h) {
    lay.cv.width = w;
    lay.cv.height = h;
  }
  const c = lay.c;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  c.setTransform(S * DPR, 0, 0, S * DPR, 50 * S * DPR, 114 * S * DPR);
  c.lineCap = 'round';
  c.lineJoin = 'round';
}

function drawArm(c, P, rot) {
  c.save();
  c.translate(P.pivot[0], P.pivot[1]);
  c.rotate(rot);
  c.translate(-P.pivot[0], -P.pivot[1]);
  c.strokeStyle = LEATHER;
  c.lineWidth = P.arm.lw[0];
  c.beginPath();
  c.moveTo(P.arm.segs[0][0][0], P.arm.segs[0][0][1]);
  c.lineTo(P.arm.segs[0][1][0], P.arm.segs[0][1][1]);
  c.stroke();
  c.lineWidth = P.arm.lw[1];
  c.beginPath();
  c.moveTo(P.arm.segs[1][0][0], P.arm.segs[1][0][1]);
  c.lineTo(P.arm.segs[1][1][0], P.arm.segs[1][1][1]);
  c.stroke();
  c.fillStyle = LEATHER;
  c.beginPath();
  c.arc(P.arm.hand[0], P.arm.hand[1], P.arm.handR, 0, TAU);
  c.fill();
  const w = P.arm.weapon;
  c.strokeStyle = LEATHER;
  c.lineWidth = w.lw;
  c.beginPath();
  w.pts.forEach((pt, i) => (i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])));
  c.stroke();
  if (w.guard) {
    c.beginPath();
    c.arc(w.guard[0], w.guard[1], w.guardR, 0, TAU);
    c.fillStyle = LEATHER;
    c.fill();
  }
  if (w.knob) {
    c.beginPath();
    c.arc(w.knob[0], w.knob[1], w.knobR, 0, TAU);
    c.fillStyle = LEATHER;
    c.fill();
  }
  c.restore();
}

function renderPuppet(P, lay, S, gold, rot) {
  sizeLayer(lay, S);
  const c = lay.c;
  // The sampir rod, mounted through the body.
  c.strokeStyle = LEATHER;
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(P.rod[0][0], P.rod[0][1]);
  c.lineTo(P.rod[1][0], P.rod[1][1]);
  c.stroke();
  // Body and arm with the warm halo of the backlight.
  c.save();
  c.shadowColor = 'rgba(255,178,92,0.5)';
  c.shadowBlur = 16;
  c.fillStyle = LEATHER;
  smoothClosed(c, P.body);
  c.fill();
  drawArm(c, P, rot);
  c.restore();
  // Punch the lace.
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  P.holes.forEach((h) => {
    pathHole(c, h);
    c.fill();
  });
  c.globalCompositeOperation = 'source-over';
  // Leather left inside the cuts: iris, fangs.
  c.fillStyle = LEATHER;
  P.back.forEach((f) => {
    c.beginPath();
    if (f.t === 'c') {
      c.arc(f.x, f.y, f.r, 0, TAU);
    } else {
      f.pts.forEach((pt, i) => (i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])));
      c.closePath();
    }
    c.fill();
  });
  // Rim light where the backlight wraps the hide.
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = 'rgba(255,196,120,0.30)';
  c.lineWidth = 1.5;
  smoothClosed(c, P.body);
  c.stroke();
  c.save();
  c.translate(P.pivot[0], P.pivot[1]);
  c.rotate(rot);
  c.translate(-P.pivot[0], -P.pivot[1]);
  c.lineWidth = 1;
  P.arm.segs.forEach((seg) => {
    c.beginPath();
    c.moveTo(seg[0][0], seg[0][1]);
    c.lineTo(seg[1][0], seg[1][1]);
    c.stroke();
  });
  c.restore();
  c.restore();
  // Gold tooling.
  if (gold > 0.004) {
    c.strokeStyle = `rgba(228,180,90,${(0.9 * gold).toFixed(3)})`;
    c.lineWidth = 0.9;
    smoothClosed(c, P.body);
    c.stroke();
    P.holes.forEach((h) => {
      pathHole(c, h);
      c.strokeStyle = `rgba(228,180,90,${(0.75 * gold).toFixed(3)})`;
      c.lineWidth = 0.7;
      c.stroke();
    });
    c.fillStyle = `rgba(228,180,90,${(0.55 * gold).toFixed(3)})`;
    P.dots.forEach((d) => {
      c.beginPath();
      c.arc(d[0], d[1], 0.4, 0, TAU);
      c.fill();
    });
  }
}

// --- Scene ------------------------------------------------------------------------------------

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const top = copy.getBoundingClientRect().bottom + Math.max(8, H * 0.02);
  const actTop = actEl.getBoundingClientRect().top;
  screen.x = Math.round(W * SCREEN_MARGIN);
  screen.w = Math.round(W * (1 - 2 * SCREEN_MARGIN));
  screen.y = Math.round(top);
  screen.h = Math.max(90, Math.round(actTop - 14 - screen.y));
  inner.x = screen.x + FRAME_W;
  inner.y = screen.y + FRAME_W;
  inner.w = screen.w - FRAME_W * 2;
  inner.h = screen.h - FRAME_W * 2;
  buildScene();
}

function buildScene() {
  // Backdrop: wall, floor, lamp pedestal, wooden frame.
  bgL = makeLayer(W, H);
  const c = bgL.c;
  c.fillStyle = '#130d08';
  c.fillRect(0, 0, W, H);
  if (noise) {
    c.save();
    c.globalAlpha = 0.05;
    c.globalCompositeOperation = 'overlay';
    c.fillStyle = c.createPattern(noise, 'repeat');
    c.fillRect(0, 0, W, H);
    c.restore();
  }
  const vig = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
  // Floor under the screen.
  c.fillStyle = '#180f09';
  c.fillRect(0, screen.y + screen.h, W, H - screen.y - screen.h);
  // Lamp pedestal (flame is drawn live).
  const cx = inner.x + inner.w / 2;
  const topY = screen.y + screen.h + 8;
  c.fillStyle = '#0d0805';
  c.beginPath();
  c.ellipse(cx, topY + 16, 26, 5, 0, 0, TAU);
  c.fill();
  c.fillRect(cx - 2, topY, 4, 15);
  c.beginPath();
  c.ellipse(cx, topY + 1, 13, 3.5, 0, 0, TAU);
  c.fill();
  // Wooden frame with the cotton stretched inside.
  c.beginPath();
  c.roundRect(screen.x, screen.y, screen.w, screen.h, 12);
  c.roundRect(inner.x, inner.y, inner.w, inner.h, 4);
  c.fillStyle = WOOD;
  c.fill('evenodd');
  c.strokeStyle = 'rgba(0,0,0,0.55)';
  c.lineWidth = 1;
  c.stroke();
  c.strokeStyle = 'rgba(232,176,84,0.28)';
  c.beginPath();
  c.roundRect(inner.x + 0.5, inner.y + 0.5, inner.w - 1, inner.h - 1, 4);
  c.stroke();

  // The screen: photograph under warm backlight.
  screenL = makeLayer(inner.w, inner.h);
  const s = screenL.c;
  if (photo) coverDraw(s, photo, 0, 0, inner.w, inner.h);
  else {
    s.fillStyle = '#3a2c1c';
    s.fillRect(0, 0, inner.w, inner.h);
  }
  s.save();
  s.globalCompositeOperation = 'lighter';
  s.fillStyle = 'rgba(255,180,100,0.10)';
  s.fillRect(0, 0, inner.w, inner.h);
  s.restore();
  s.save();
  s.globalCompositeOperation = 'soft-light';
  s.fillStyle = 'rgba(255,196,120,0.35)';
  s.fillRect(0, 0, inner.w, inner.h);
  s.restore();
  if (noise) {
    s.save();
    s.globalAlpha = 0.07;
    s.globalCompositeOperation = 'overlay';
    s.fillStyle = s.createPattern(noise, 'repeat');
    s.fillRect(0, 0, inner.w, inner.h);
    s.restore();
  }
  const sv = s.createRadialGradient(inner.w / 2, inner.h * 0.6, Math.min(inner.w, inner.h) * 0.25, inner.w / 2, inner.h * 0.6, Math.max(inner.w, inner.h) * 0.72);
  sv.addColorStop(0, 'rgba(0,0,0,0)');
  sv.addColorStop(1, 'rgba(70,36,12,0.42)');
  s.fillStyle = sv;
  s.fillRect(0, 0, inner.w, inner.h);
  const lamp = s.createRadialGradient(inner.w / 2, inner.h, 0, inner.w / 2, inner.h, inner.h * 0.75);
  lamp.addColorStop(0, 'rgba(255,170,90,0.12)');
  lamp.addColorStop(1, 'rgba(255,170,90,0)');
  s.fillStyle = lamp;
  s.fillRect(0, 0, inner.w, inner.h);
}

function drawLamp(flick) {
  const cx = inner.x + inner.w / 2;
  const topY = screen.y + screen.h + 8;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pg = ctx.createRadialGradient(cx, topY + 18, 0, cx, topY + 18, 110);
  pg.addColorStop(0, `rgba(255,178,92,${(0.16 * flick).toFixed(3)})`);
  pg.addColorStop(1, 'rgba(255,178,92,0)');
  ctx.fillStyle = pg;
  ctx.fillRect(cx - 110, topY - 40, 220, 150);
  const fh = 13 * (0.85 + 0.15 * flick);
  const fg = ctx.createLinearGradient(cx, topY - fh, cx, topY + 2);
  fg.addColorStop(0, '#ffd9a0');
  fg.addColorStop(1, '#ef7c1e');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(cx, topY - fh);
  ctx.quadraticCurveTo(cx + 4.5, topY - fh * 0.35, cx, topY + 2);
  ctx.quadraticCurveTo(cx - 4.5, topY - fh * 0.35, cx, topY - fh);
  ctx.fill();
  ctx.restore();
}

function drawPuppet(P, lay, S, gold, rot, xFrac, tilt) {
  const x = inner.x + xFrac * inner.w;
  const half = 50 * S;
  if (x + half < inner.x - 4 || x - half > inner.x + inner.w + 4) return;
  renderPuppet(P, lay, S, gold, rot);
  const y = inner.y + inner.h - 12;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.drawImage(lay.cv, -50 * S, -114 * S, 100 * S, 126 * S);
  ctx.restore();
}

function draw(p, tSec) {
  progress = clamp01(p);
  if (!bgL) return;
  const flick = 1 + FLICKER * (Math.sin(tSec * 6.1) * 0.5 + Math.sin(tSec * 10.7 + 1.3) * 0.3 + Math.sin(tSec * 17.3 + 2.2) * 0.2);

  ctx.drawImage(bgL.cv, 0, 0, W, H);
  ctx.drawImage(screenL.cv, inner.x, inner.y, inner.w, inner.h);

  // Breathing lamp light on the cotton.
  ctx.save();
  ctx.beginPath();
  ctx.rect(inner.x, inner.y, inner.w, inner.h);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const cx = inner.x + inner.w / 2;
  const rg = ctx.createRadialGradient(cx, inner.y + inner.h, 0, cx, inner.y + inner.h, inner.h * 0.85);
  rg.addColorStop(0, `rgba(255,186,102,${(0.2 * flick).toFixed(3)})`);
  rg.addColorStop(1, 'rgba(255,186,102,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
  ctx.restore();

  const S = Math.max(1.2, ((inner.h - 24) * PUPPET_SHARE) / 100);
  const gold = smoothstep(GOLD_FROM, GOLD_TO, progress);
  const kIn = easeInOut(clamp01(progress / DUEL_END));
  const kOut = easeInOut(clamp01((progress - DUEL_END) / (REST_AT - DUEL_END)));
  const knightX = progress <= DUEL_END ? lerp(KNIGHT_ENTER, KNIGHT_DUEL_X, kIn) : lerp(KNIGHT_DUEL_X, KNIGHT_REST_X, kOut);
  const ogreX = progress <= DUEL_END ? lerp(OGRE_ENTER, OGRE_DUEL_X, kIn) : lerp(OGRE_DUEL_X, OGRE_REST_X, kOut);
  const knightTilt = progress <= DUEL_END ? lerp(0, 0.06, kIn) : lerp(0.06, 0, kOut);
  const ogreTilt = progress <= DUEL_END ? lerp(0, -0.06, kIn) : lerp(-0.06, 0, kOut);
  const knightRot = progress <= DUEL_END ? lerp(0.04, 0.35, kIn) : lerp(0.35, 0.92, kOut);
  const ogreRot = progress <= DUEL_END ? lerp(-0.04, -0.3, kIn) : lerp(-0.3, -1.05, kOut);

  drawPuppet(KNIGHT, knightL, S, gold, knightRot, knightX, knightTilt);
  drawPuppet(OGRE, ogreL, S, gold, ogreRot, ogreX, ogreTilt);

  drawLamp(flick);

  actEl.textContent = progress < 0.3 ? 'Adé-Adé — the screen waits' : progress < 0.7 ? 'Prahara — the duel' : 'Wirama — the peace';
}

function frame(nowMs) {
  draw(progress, nowMs / 1000);
  requestAnimationFrame(frame);
}

function onScroll() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  progress = clamp01(window.scrollY / max);
}

function loadAssets() {
  const img = new Image();
  img.onload = () => {
    photo = img;
    buildScene();
  };
  img.src = PHOTO_URL;
  const nz = new Image();
  nz.onload = () => {
    noise = nz;
    buildScene();
  };
  nz.src = NOISE_URL;
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
layout();
loadAssets();
requestAnimationFrame(frame);
