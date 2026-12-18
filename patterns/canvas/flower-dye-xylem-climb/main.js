/**
 * Flower dye — xylem climb.
 *
 * A white carnation stands in a cut-glass jar of dyed water, drawn in a stained-glass
 * style: dark leading lines around translucent panes. The whole animation is a pure
 * function of a loop clock: rose dye climbs the stem through the xylem, saturates
 * bottom-up, the petal veins darken one petal at a time, then the ruffled edges blush
 * around the head. The finished bloom holds, fades out and the flower refills white.
 *
 * Petal geometry is baked to world coordinates each frame (no canvas transforms for the
 * bloom), and every colour is mixed numerically, so nothing depends on ctx transform or
 * colour-string parsing quirks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLIMB_START = 0.9; // second the dye leaves the water
const CLIMB_END = 5.4; // second the dye front reaches the bloom
const SAT_START = 3.4; // the climbed dye saturates bottom-up from here
const VEIN_START = 4.6; // second the first petal's veins begin to darken
const VEIN_SPAN = 1.2; // seconds from the first to the last petal's veins
const VEIN_DUR = 0.7; // seconds one petal's veins take to darken
const BLUSH_START = 5.2; // second the first petal edge begins to blush
const BLUSH_SPAN = 4.2; // seconds from the first to the last petal's blush
const BLUSH_DUR = 1.4; // seconds one petal takes to blush
const FADE_START = 14.0; // the finished head holds until here, then fades
const FADE_DUR = 0.55; // seconds the fade to paper takes
const RESET_DUR = 0.55; // seconds the white flower fades back in
const LOOP = 15.6; // full drink → hold → fade → refill cycle
const BACK_PETALS = 8;
const FRONT_PETALS = 6;
const CORE_PETALS = 5;
const SEED = 4021;
const PAL = {
  bg: '#efe7d7', stem: '#86a76b', submerged: '#a04a66',
  dyeFront: '#e0608e', dyeMid: '#c94a76', dyeDeep: '#a52a5c',
  leaf: '#93b077', leafDark: '#6f8f57',
  baseBack: '#f5edda', baseFront: '#fffdf8',
  blushHi: '#f3cede', blushDeep: '#d84f80',
  veinLo: '#d9b6bd', veinHi: '#8f1e4d',
  core: '#f2e7cb', coreBlush: '#dfae8f',
  glassA: 'rgba(206,231,226,0.42)', glassB: 'rgba(232,246,242,0.32)',
  water: 'rgba(226,64,100,0.40)', waterDeep: 'rgba(198,42,82,0.28)',
  leading: 'rgba(82,52,44,0.85)', leadingSoft: 'rgba(82,52,44,0.5)',
  rim: 'rgba(96,70,58,0.9)',
};
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const climbEl = document.querySelector('[data-climb]');
const veinsEl = document.querySelector('[data-veins]');
const blushEl = document.querySelector('[data-blush]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;
let cx = 0;
let cy = 0;
let R = 0;
let jar = null;
let stemPts = [];
let airStart = 0;
let leafIdx = 0;
let petals = [];
let core = [];
let halo = null;
let bead = null;
let glow = null;
let shade = null;
let t0 = null;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth01 = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// Numeric colour mixing: colours live as [r, g, b] arrays and only become strings at
// assignment, so no rgb() string is ever re-parsed.
const colorCache = Object.create(null);
function hexRGB(hex) {
  let c = colorCache[hex];
  if (!c) {
    const v = parseInt(hex.slice(1), 16);
    c = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    colorCache[hex] = c;
  }
  return c;
}
const PALC = {
  blushHi: hexRGB(PAL.blushHi),
  blushDeep: hexRGB(PAL.blushDeep),
  veinLo: hexRGB(PAL.veinLo),
  veinHi: hexRGB(PAL.veinHi),
};
function mixA(A, B, k) {
  const t = clamp01(k);
  return [
    Math.round(A[0] + (B[0] - A[0]) * t),
    Math.round(A[1] + (B[1] - A[1]) * t),
    Math.round(A[2] + (B[2] - A[2]) * t),
  ];
}
const rgbStr = (C) => 'rgb(' + C[0] + ',' + C[1] + ',' + C[2] + ')';

function makeRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function makeSprite(px, inner, mid) {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, px, px);
  return c;
}
function blit(spr, x, y, size, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(spr, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = 1;
}
function angleKey(a) {
  let d = a - Math.PI / 2;
  d = d - Math.floor(d / (Math.PI * 2)) * Math.PI * 2;
  return d;
}
const veinAt = (p, tt) => smooth01((tt - (VEIN_START + p.key * VEIN_SPAN)) / VEIN_DUR);
const blushAt = (p, tt) => smooth01((tt - (BLUSH_START + p.key * BLUSH_SPAN)) / BLUSH_DUR);

// One ruffled petal as a closed polyline in local space (base at origin, tip up).
function pushBezier(pts, x0, y0, x1, y1, x2, y2, x3, y3, n) {
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const mt = 1 - t;
    pts.push([
      mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3,
      mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3,
    ]);
  }
}
function petalOutline(L, Wd, ph) {
  const pts = [];
  pts.push([0, -L * 0.06]);
  pushBezier(pts, 0, -L * 0.06, -Wd * 0.62, -L * 0.14, -Wd * 1.06, -L * 0.34, -Wd * 0.88, -L * 0.66, 8);
  for (let s = 0; s <= 24; s++) {
    const th = Math.PI * (1 - s / 24);
    pts.push([
      Math.sin(th) * Wd * 0.88,
      -L * 0.78 - Math.cos(th) * L * 0.12 + Math.sin(3 * th + ph) * L * 0.075 * Math.sin(th),
    ]);
  }
  pushBezier(pts, Wd * 0.88, -L * 0.66, Wd * 1.06, -L * 0.34, Wd * 0.62, -L * 0.14, 0, -L * 0.06, 8);
  return pts;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.75, Math.min(1.35, H / 720));
  cx = Math.round(W * 0.66);
  cy = Math.round(H * 0.29);
  R = H * 0.245;

  const floorY = Math.round(H * 0.95);
  const jw = H * 0.2;
  const jh = H * 0.185;
  jar = {
    l: cx - jw / 2 - 4 * u,
    r: cx + jw / 2 - 4 * u,
    t: floorY - jh,
    b: floorY,
    waterY: floorY - jh + 50 * u,
  };

  // Stem centreline: samples of one cubic bezier from the jar mouth to the bloom base.
  const p0 = { x: cx + 6 * u, y: jar.t + 4 * u };
  const p1 = { x: cx - 30 * u, y: jar.t - 66 * u };
  const p2 = { x: cx + 34 * u, y: cy + R * 0.72 };
  const p3 = { x: cx - 2 * u, y: cy + R * 0.6 };
  const N = 130;
  stemPts = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const mt = 1 - t;
    stemPts.push({
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
    });
  }
  airStart = 0;
  for (let i = 0; i < N; i++) {
    if (stemPts[i].y <= jar.waterY) { airStart = i; break; }
  }
  leafIdx = Math.round(N * 0.24);

  // Petals: a back ring and a front ring; blush and veins sweep around the head petal by petal.
  const rand = makeRand(SEED);
  petals = [];
  const rings = [
    { n: BACK_PETALS, off: 0, lr: 1.0, lw: 0.54, base: PAL.baseBack, ring: 0 },
    { n: FRONT_PETALS, off: 0.5, lr: 0.76, lw: 0.46, base: PAL.baseFront, ring: 1 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const L = R * ring.lr * (0.94 + rand() * 0.12);
      const Wd = R * ring.lw * (0.9 + rand() * 0.2);
      petals.push({
        a: Math.PI / 2 + (i + ring.off) * ((Math.PI * 2) / ring.n) + (rand() - 0.5) * 0.14,
        L,
        Wd,
        pts: petalOutline(L, Wd, rand() * Math.PI * 2),
        baseArr: hexRGB(ring.base),
        ring: ring.ring,
        key: 0,
      });
    }
  }
  const order = petals.slice().sort((a, b) => angleKey(a.a) - angleKey(b.a));
  order.forEach((p, i) => { p.key = i / (order.length - 1); });

  core = [];
  for (let i = 0; i < CORE_PETALS; i++) {
    const L = R * 0.3;
    const Wd = R * 0.18;
    core.push({
      a: (i / CORE_PETALS) * Math.PI * 2 + 0.35,
      L,
      Wd,
      pts: petalOutline(L, Wd, rand() * 6),
    });
  }

  halo = makeSprite(360, 'rgba(233,110,150,0.55)', 'rgba(238,150,175,0.18)');
  bead = makeSprite(96, 'rgba(255,145,178,0.95)', 'rgba(238,108,150,0.4)');
  glow = makeSprite(320, 'rgba(226,64,100,0.5)', 'rgba(226,64,100,0.16)');
  shade = makeSprite(320, 'rgba(120,80,80,0.28)', 'rgba(120,80,80,0.1)');
}

function drawPetalWorld(p, ang, veinT, blushT) {
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const wx = (lx, ly) => cx + lx * cos - ly * sin;
  const wy = (lx, ly) => cy + lx * sin + ly * cos;
  const path = new Path2D();
  for (let i = 0; i < p.pts.length; i++) {
    const px = wx(p.pts[i][0], p.pts[i][1]);
    const py = wy(p.pts[i][0], p.pts[i][1]);
    if (i === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();

  // Blush climbs from the ruffled edge inward: the tip picks up colour first.
  const edge = mixA(PALC.blushHi, PALC.blushDeep, Math.min(1, blushT * 1.2));
  const g = ctx.createLinearGradient(wx(0, -p.L * 0.15), wy(0, -p.L * 0.15), wx(0, -p.L * 0.95), wy(0, -p.L * 0.95));
  g.addColorStop(0, rgbStr(p.baseArr));
  g.addColorStop(0.55, rgbStr(mixA(p.baseArr, edge, blushT * 0.45)));
  g.addColorStop(1, rgbStr(mixA(p.baseArr, edge, 0.1 + 0.9 * blushT)));
  ctx.fillStyle = g;
  ctx.fill(path);
  ctx.lineWidth = 1.3 * u;
  ctx.strokeStyle = 'rgba(150,64,88,' + (0.16 + 0.42 * blushT).toFixed(3) + ')';
  ctx.stroke(path);

  if (veinT > 0.01) {
    ctx.strokeStyle = rgbStr(mixA(PALC.veinLo, PALC.veinHi, Math.min(1, veinT * 1.3)));
    ctx.globalAlpha = 0.55 + 0.45 * veinT;
    ctx.lineWidth = 2.5 * u;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(wx(k * p.Wd * 0.1, -p.L * 0.14), wy(k * p.Wd * 0.1, -p.L * 0.14));
      ctx.quadraticCurveTo(
        wx(k * p.Wd * 0.4, -p.L * 0.52), wy(k * p.Wd * 0.4, -p.L * 0.52),
        wx(k * p.Wd * 0.52, -p.L * 0.84), wy(k * p.Wd * 0.52, -p.L * 0.84),
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawCoreWorld(tt, sway) {
  const t = smooth01((tt - (BLUSH_START + BLUSH_SPAN + 0.15)) / 1.0);
  for (const c of core) {
    const ang = c.a + sway;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const path = new Path2D();
    for (let i = 0; i < c.pts.length; i++) {
      const px = cx + c.pts[i][0] * cos - c.pts[i][1] * sin;
      const py = cy + c.pts[i][0] * sin + c.pts[i][1] * cos;
      if (i === 0) path.moveTo(px, py);
      else path.lineTo(px, py);
    }
    path.closePath();
    const g = ctx.createLinearGradient(
      cx - sin * -c.L * 0.2, cy + cos * -c.L * 0.2,
      cx - sin * -c.L * 0.95, cy + cos * -c.L * 0.95,
    );
    g.addColorStop(0, PAL.core);
    g.addColorStop(1, rgbStr(mixA(hexRGB(PAL.core), hexRGB(PAL.coreBlush), 0.15 + 0.85 * t)));
    ctx.fillStyle = g;
    ctx.fill(path);
  }
}

function drawBloom(tt, nowS) {
  const sway = Math.sin(nowS * 1.4) * 0.012 + Math.sin(nowS * 0.53) * 0.007;
  blit(shade, cx, cy + R * 0.16, R * 3.2, 0.5);
  for (const p of petals) {
    if (p.ring === 0) drawPetalWorld(p, p.a + sway, veinAt(p, tt), blushAt(p, tt));
  }
  drawCoreWorld(tt, sway);
  for (const p of petals) {
    if (p.ring === 1) drawPetalWorld(p, p.a + sway, veinAt(p, tt), blushAt(p, tt));
  }
}

function drawStem(climb, sat, nowS) {
  const n = stemPts.length;
  const front = Math.round(airStart + (n - 1 - airStart) * climb);
  const satI = Math.round(airStart + (n - 1 - airStart) * sat);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PAL.stem;
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(stemPts[airStart].x, stemPts[airStart].y);
  for (let i = airStart + 1; i < n; i++) ctx.lineTo(stemPts[i].x, stemPts[i].y);
  ctx.stroke();

  if (climb > 0.01) {
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = PAL.dyeMid;
    ctx.lineWidth = 7.2 * u;
    ctx.beginPath();
    ctx.moveTo(stemPts[airStart].x, stemPts[airStart].y);
    for (let i = airStart + 1; i <= front; i++) ctx.lineTo(stemPts[i].x, stemPts[i].y);
    ctx.stroke();
    if (satI > airStart + 1) {
      ctx.strokeStyle = PAL.dyeDeep;
      ctx.beginPath();
      ctx.moveTo(stemPts[airStart].x, stemPts[airStart].y);
      for (let i = airStart + 1; i <= satI; i++) ctx.lineTo(stemPts[i].x, stemPts[i].y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (climb < 0.995) {
      const fp = stemPts[front];
      const pulse = 0.75 + 0.25 * Math.sin(nowS * 6);
      blit(bead, fp.x, fp.y, 32 * u, 0.85 * pulse);
      ctx.fillStyle = PAL.dyeFront;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 4.2 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return front;
}

function drawLeaf(front, nowS) {
  const a = stemPts[leafIdx];
  const leafT = clamp01((front - leafIdx) / 26);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(-0.15 + Math.sin(nowS * 0.9) * 0.02);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-30 * u, -30 * u, -76 * u, -30 * u);
  ctx.quadraticCurveTo(-34 * u, -8 * u, 0, 0);
  ctx.closePath();
  ctx.fillStyle = PAL.leaf;
  ctx.fill();
  ctx.strokeStyle = PAL.leafDark;
  ctx.globalAlpha = 0.3 + 0.6 * leafT;
  ctx.lineWidth = 1.4 * u;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(-6 * u, -3 * u);
    ctx.quadraticCurveTo(-30 * u, (-14 - k * 5) * u, (-(58 + k * 6)) * u, (-22 - k * 3) * u);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function jarPath() {
  ctx.beginPath();
  ctx.moveTo(jar.l, jar.t);
  ctx.lineTo(jar.r, jar.t);
  ctx.lineTo(jar.r - 12 * u, jar.b - 12 * u);
  ctx.quadraticCurveTo(jar.r - 16 * u, jar.b, jar.r - 26 * u, jar.b);
  ctx.lineTo(jar.l + 26 * u, jar.b);
  ctx.quadraticCurveTo(jar.l + 16 * u, jar.b - 12 * u, jar.l + 12 * u, jar.b - 12 * u);
  ctx.closePath();
}

function drawJar(nowS) {
  const jw = jar.r - jar.l;
  const jcx = (jar.l + jar.r) / 2;

  // Table and shadow.
  ctx.fillStyle = 'rgba(96,64,48,0.16)';
  ctx.beginPath();
  ctx.ellipse(jcx, jar.b + 5 * u, jw * 0.78, 9 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,90,66,0.45)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(W * 0.42, jar.b + 1);
  ctx.lineTo(W * 0.965, jar.b + 1);
  ctx.stroke();

  ctx.save();
  jarPath();
  ctx.clip();

  // Glass panes.
  ctx.fillStyle = PAL.glassA;
  ctx.fillRect(jar.l, jar.t, jw, jar.b - jar.t);
  ctx.fillStyle = PAL.glassB;
  ctx.fillRect(jar.l + jw * 0.52, jar.t, jw * 0.22, jar.waterY - jar.t);

  // The dark mouth the stem stands in.
  ctx.fillStyle = 'rgba(74,46,58,0.3)';
  ctx.beginPath();
  ctx.ellipse(jcx, jar.t + 2 * u, 16 * u, 4.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // Submerged stem, seen through the dyed water.
  ctx.strokeStyle = PAL.submerged;
  ctx.lineWidth = 5.5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(stemPts[0].x, stemPts[0].y);
  for (let i = 1; i <= airStart; i++) ctx.lineTo(stemPts[i].x, stemPts[i].y);
  ctx.stroke();

  // Dyed water.
  ctx.fillStyle = PAL.water;
  ctx.fillRect(jar.l, jar.waterY, jw, jar.b - jar.waterY);
  ctx.fillStyle = PAL.waterDeep;
  ctx.fillRect(jar.l, jar.b - 26 * u, jw, 26 * u);
  ctx.strokeStyle = 'rgba(170,32,64,0.6)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(jar.l, jar.waterY);
  ctx.quadraticCurveTo(jcx, jar.waterY + 4 * u, jar.r, jar.waterY);
  ctx.stroke();

  // Bubbles rising through the dye.
  for (let i = 0; i < 3; i++) {
    const ph = (nowS * 0.35 + i * 0.37) % 1;
    const by = jar.b - 14 * u - ph * (jar.b - jar.waterY - 24 * u);
    const bx = jcx + Math.sin(nowS * 1.3 + i * 2.1) * jw * 0.16;
    ctx.strokeStyle = 'rgba(255,238,244,' + (0.55 * Math.sin(ph * Math.PI)).toFixed(3) + ')';
    ctx.lineWidth = 1.3 * u;
    ctx.beginPath();
    ctx.arc(bx, by, (2 + i * 0.6) * u, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cut-glass leading: three vertical facets and two ground bands.
  ctx.strokeStyle = PAL.leading;
  ctx.lineWidth = 2.2 * u;
  for (const f of [0.25, 0.5, 0.75]) {
    const xt = lerp(jar.l, jar.r, f);
    const xb = lerp(jar.l + 12 * u, jar.r - 12 * u, f);
    ctx.beginPath();
    ctx.moveTo(xt, jar.t + 2 * u);
    ctx.lineTo(xb, jar.b - 6 * u);
    ctx.stroke();
  }
  ctx.strokeStyle = PAL.leadingSoft;
  ctx.lineWidth = 1.4 * u;
  const bands = [
    [jar.t + 16 * u, jar.t + 46 * u],
    [jar.b - 56 * u, jar.b - 16 * u],
  ];
  for (const [bA, bB] of bands) {
    ctx.beginPath();
    ctx.moveTo(jar.l, bA);
    ctx.lineTo(jar.r, bA);
    ctx.moveTo(jar.l, bB);
    ctx.lineTo(jar.r, bB);
    ctx.stroke();
    ctx.lineWidth = 1.6 * u;
    for (let x = jar.l + 4 * u; x < jar.r; x += 24 * u) {
      ctx.beginPath();
      ctx.moveTo(x, bA);
      ctx.lineTo(x + 15 * u, bB);
      ctx.stroke();
    }
    ctx.lineWidth = 1.4 * u;
  }
  ctx.restore();

  // Outline, highlights, rim.
  jarPath();
  ctx.strokeStyle = PAL.leading;
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.roundRect(jar.l + jw * 0.1, jar.t + 10 * u, 8 * u, jar.waterY - jar.t + 26 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  ctx.beginPath();
  ctx.roundRect(jar.r - jw * 0.22, jar.t + 16 * u, 5 * u, (jar.waterY - jar.t) * 0.8, 3 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5 * u;
  const sx = jar.l + jw * 0.32;
  const sy = jar.t + 26 * u;
  ctx.beginPath();
  ctx.moveTo(sx - 6 * u, sy);
  ctx.lineTo(sx + 6 * u, sy);
  ctx.moveTo(sx, sy - 6 * u);
  ctx.lineTo(sx, sy + 6 * u);
  ctx.stroke();
  ctx.strokeStyle = PAL.rim;
  ctx.lineWidth = 4.5 * u;
  ctx.beginPath();
  ctx.ellipse(jcx, jar.t, jw / 2, 8 * u, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(236,244,240,0.45)';
  ctx.beginPath();
  ctx.ellipse(jcx, jar.t, jw / 2 - 6 * u, 5.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawScene(tt, nowS) {
  const climb = smooth01((tt - CLIMB_START) / (CLIMB_END - CLIMB_START));
  const sat = smooth01((tt - SAT_START) / (CLIMB_END - SAT_START));
  let blushSum = 0;
  for (const p of petals) blushSum += blushAt(p, tt);
  const meanBlush = petals.length ? blushSum / petals.length : 0;

  ctx.fillStyle = PAL.bg;
  ctx.fillRect(0, 0, W, H);

  const jcx = (jar.l + jar.r) / 2;
  const jw = jar.r - jar.l;
  blit(halo, cx, cy - R * 0.08, R * 4.6, 0.18 + 0.4 * meanBlush);
  blit(glow, jcx, jar.b - 26 * u, jw * 3.1, 0.2 + 0.3 * sat);

  drawJar(nowS);
  const front = drawStem(climb, sat, nowS);
  drawLeaf(front, nowS);
  drawBloom(tt, nowS);
}

function render(nowMs) {
  if (t0 === null) t0 = nowMs;
  const nowS = nowMs / 1000;
  const t = (nowMs - t0) / 1000;
  let tt = t;
  let veil = 0;
  if (t > FADE_START) {
    const p = t - FADE_START;
    if (p <= FADE_DUR) {
      tt = t;
      veil = p / FADE_DUR;
    } else {
      tt = 0;
      veil = 1 - clamp01((p - FADE_DUR) / RESET_DUR);
    }
  }
  drawScene(tt, nowS);
  if (veil > 0) {
    ctx.globalAlpha = veil;
    ctx.fillStyle = PAL.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  const climb = smooth01((tt - CLIMB_START) / (CLIMB_END - CLIMB_START));
  let vN = 0;
  let bN = 0;
  for (const p of petals) {
    if (veinAt(p, tt) > 0.98) vN++;
    if (blushAt(p, tt) > 0.98) bN++;
  }
  const total = petals.length;
  climbEl.textContent = String(Math.round(climb * 100)).padStart(3, '0') + '%';
  veinsEl.textContent = String(vN).padStart(2, '0') + '/' + total;
  blushEl.textContent = String(bN).padStart(2, '0') + '/' + total;
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

layout();
drawScene(0, 0);
new ResizeObserver(layout).observe(hero);
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
