import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const LAMP_COUNT = 6;
const BLOOM_POWER = 1.15;
const VIEW_W = 1280;
const VIEW_H = 720;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const litVal = document.getElementById('litVal');
const chipDots = document.getElementById('chipDots');
const scrollCue = document.getElementById('scrollCue');

const state = { p: 0 };

const dotEls = [];
for (let i = 0; i < LAMP_COUNT; i++) {
  const d = document.createElement('span');
  d.className = 'dot' + (i === 0 ? ' lit' : '');
  chipDots.appendChild(d);
  dotEls.push(d);
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function hash(i, seed = 1) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Perspective projection down the terrace street
// Vanishing point sits cleanly lower-right so upper-right sky is wide open for copy
const VP_X = 1045;
const VP_Y = 408;

// 6 lamp stations receding cleanly from foreground left to far terrace
const LAMP_Z = [0.0, 0.24, 0.44, 0.60, 0.73, 0.84];
const lamps = LAMP_Z.map((z, i) => {
  const scale = 1 - z * 0.68;
  return {
    i,
    z,
    scale,
    x: lerp(180, VP_X - 74, z * 0.96),
    baseY: lerp(624, VP_Y + 46, z * 0.94),
    lanternY: lerp(262, VP_Y - 12, z * 0.94),
    // Lamp 0 starts lit; Lamps 1..5 ignite at spaced intervals across scroll p
    igniteAt: i === 0 ? -0.2 : 0.14 + (i - 1) * 0.165
  };
});

// Precomputed stars & dusk clouds
const stars = Array.from({ length: 46 }, (_, i) => ({
  x: hash(i, 4) * VIEW_W,
  y: hash(i, 5) * 290,
  r: 0.7 + hash(i, 6) * 1.3,
  a: 0.25 + hash(i, 7) * 0.5
}));

const clouds = Array.from({ length: 6 }, (_, i) => ({
  x: 180 + i * 210,
  y: 80 + hash(i, 12) * 190,
  rx: 150 + hash(i, 13) * 120,
  ry: 20 + hash(i, 14) * 22
}));

// Deterministic window warm-light flags along terrace houses
const windowLit = Array.from({ length: 36 }, (_, i) => hash(i, 31) > 0.76);

let dpr = 1;
let cssW = VIEW_W;
let cssH = VIEW_H;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  render(state.p);
}

// Compute each lamp's flame intensity & gas bloom burst from p
function computeLighting(p) {
  const on = new Array(LAMP_COUNT);
  const bloom = new Array(LAMP_COUNT);
  let litCount = 0;

  for (let i = 0; i < LAMP_COUNT; i++) {
    if (i === 0) {
      on[i] = 1;
      bloom[i] = 0;
      litCount++;
    } else {
      const t = lamps[i].igniteAt;
      on[i] = smoothstep(t - 0.025, t + 0.035, p);
      // Gas bloom peaks right when the pole touches the mantle
      bloom[i] = Math.exp(-Math.pow((p - t) / 0.055, 2)) * BLOOM_POWER;
      if (on[i] > 0.45) litCount++;
    }
  }

  return { on, bloom, litCount };
}

function drawSky(c, p) {
  const sky = c.createLinearGradient(0, 0, 0, VP_Y + 40);
  sky.addColorStop(0.0, '#050c1d');
  sky.addColorStop(0.42, '#0f2042');
  sky.addColorStop(0.76, '#1f3761');
  sky.addColorStop(1.0, '#3e5274');
  c.fillStyle = sky;
  c.fillRect(0, 0, VIEW_W, VP_Y + 50);

  // Subtle warm horizon lift as the terrace lights up
  const duskWarmth = smoothstep(0.25, 1.0, p) * 0.24;
  const hGlow = c.createRadialGradient(VP_X - 40, VP_Y + 12, 20, VP_X - 40, VP_Y + 12, 460);
  hGlow.addColorStop(0, `rgba(248, 178, 86, ${0.14 + duskWarmth})`);
  hGlow.addColorStop(0.6, `rgba(198, 118, 54, ${0.05 + duskWarmth * 0.4})`);
  hGlow.addColorStop(1, 'rgba(18, 30, 56, 0)');
  c.fillStyle = hGlow;
  c.fillRect(0, 0, VIEW_W, VP_Y + 50);

  // Faint twilight stars
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    c.fillStyle = `rgba(232, 240, 255, ${s.a * (0.85 + 0.15 * Math.sin(p * 12 + i))})`;
    c.beginPath();
    c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    c.fill();
  }

  // Thin crescent moon high center-left clear of chip and headline
  c.save();
  c.translate(470, 96);
  c.fillStyle = 'rgba(246, 238, 214, 0.85)';
  c.beginPath();
  c.arc(0, 0, 14, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#0c1a36';
  c.beginPath();
  c.arc(6, -3, 12.5, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Soft feathered evening cloud wisps
  for (let i = 0; i < clouds.length; i++) {
    const cl = clouds[i];
    c.save();
    c.translate(cl.x - p * 18, cl.y);
    c.scale(1, cl.ry / cl.rx);
    const cg = c.createRadialGradient(0, 0, cl.rx * 0.08, 0, 0, cl.rx);
    cg.addColorStop(0, 'rgba(92, 122, 168, 0.22)');
    cg.addColorStop(0.55, 'rgba(66, 94, 138, 0.09)');
    cg.addColorStop(1, 'rgba(66, 94, 138, 0)');
    c.fillStyle = cg;
    c.beginPath();
    c.arc(0, 0, cl.rx, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}

function drawTerraceHouses(c, on) {
  // Georgian/Victorian terrace rowhouses sweeping from left edge down to VP
  const bays = 6;
  for (let b = 0; b < bays; b++) {
    const z0 = b * 0.155;
    const z1 = z0 + 0.155;
    const x0 = lerp(-10, VP_X - 75, z0);
    const x1 = lerp(-10, VP_X - 75, z1);
    const roof0 = lerp(228, VP_Y - 36, z0);
    const roof1 = lerp(228, VP_Y - 36, z1);
    const foot0 = lerp(612, VP_Y + 46, z0);
    const foot1 = lerp(612, VP_Y + 46, z1);

    // Subtle facade tone alternation
    const shade = b % 2 === 0 ? '#122038' : '#162742';
    c.fillStyle = shade;
    c.beginPath();
    c.moveTo(x0, roof0);
    c.lineTo(x1, roof1);
    c.lineTo(x1, foot1);
    c.lineTo(x0, foot0);
    c.closePath();
    c.fill();

    // Warm golden rim wash from the nearest streetlamp onto the masonry
    const lampLevel = on[Math.min(b, LAMP_COUNT - 1)];
    if (lampLevel > 0.05) {
      const wash = c.createLinearGradient(x0, lerp(roof0, foot0, 0.25), x1, foot1);
      wash.addColorStop(0, `rgba(248, 178, 72, ${0.15 * lampLevel})`);
      wash.addColorStop(1, `rgba(232, 146, 52, ${0.04 * lampLevel})`);
      c.fillStyle = wash;
      c.beginPath();
      c.moveTo(x0, roof0);
      c.lineTo(x1, roof1);
      c.lineTo(x1, foot1);
      c.lineTo(x0, foot0);
      c.closePath();
      c.fill();
    }

    // Cornice molding line
    c.strokeStyle = lampLevel > 0.2 ? 'rgba(245, 200, 118, 0.32)' : 'rgba(94, 126, 168, 0.26)';
    c.lineWidth = Math.max(1, 3.2 - b * 0.4);
    c.beginPath();
    c.moveTo(x0, roof0 + (foot0 - roof0) * 0.04);
    c.lineTo(x1, roof1 + (foot1 - roof1) * 0.04);
    c.stroke();

    // Chimney pots on skyline
    const cx = lerp(x0, x1, 0.34);
    const cy = lerp(roof0, roof1, 0.34);
    const cw = Math.max(8, 22 - b * 2.5);
    const ch = Math.max(10, 26 - b * 3);
    c.fillStyle = '#0e192c';
    c.fillRect(cx - cw * 0.5, cy - ch, cw, ch);

    // Tall Georgian sash windows (2 floors x 2 columns)
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const u = 0.22 + col * 0.38;
        const v0 = 0.19 + row * 0.32;
        const v1 = v0 + 0.18;
        const ux0 = lerp(x0, x1, u);
        const ux1 = lerp(x0, x1, u + 0.2);
        const wy00 = lerp(lerp(roof0, foot0, v0), lerp(roof1, foot1, v0), u);
        const wy01 = lerp(lerp(roof0, foot0, v0), lerp(roof1, foot1, v0), u + 0.2);
        const wy10 = lerp(lerp(roof0, foot0, v1), lerp(roof1, foot1, v1), u);
        const wy11 = lerp(lerp(roof0, foot0, v1), lerp(roof1, foot1, v1), u + 0.2);

        const isLit = windowLit[(b * 4 + row * 2 + col) % windowLit.length];
        c.fillStyle = isLit ? 'rgba(248, 198, 112, 0.62)' : 'rgba(26, 46, 78, 0.85)';
        c.beginPath();
        c.moveTo(ux0, wy00);
        c.lineTo(ux1, wy01);
        c.lineTo(ux1, wy11);
        c.lineTo(ux0, wy10);
        c.closePath();
        c.fill();

        // Warm outer sash glint if adjacent lamp lit
        if (lampLevel > 0.15 && !isLit) {
          c.strokeStyle = `rgba(247, 195, 92, ${0.18 * lampLevel})`;
          c.lineWidth = 1;
          c.stroke();
        }
      }
    }

    // House divider line
    c.strokeStyle = 'rgba(7, 14, 28, 0.72)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x1, roof1);
    c.lineTo(x1, foot1);
    c.stroke();
  }

  // Opposite-side garden wall & low hedges far right (below VP so sky stays clean)
  c.fillStyle = '#0e192c';
  c.beginPath();
  c.moveTo(VP_X - 18, VP_Y + 34);
  c.lineTo(VIEW_W, 474);
  c.lineTo(VIEW_W, VIEW_H);
  c.lineTo(VP_X - 18, VP_Y + 62);
  c.closePath();
  c.fill();

  // Subtle wrought-iron garden railings along terrace plinths
  c.strokeStyle = 'rgba(10, 18, 34, 0.78)';
  c.lineWidth = 1.6;
  for (let i = 0; i < 28; i++) {
    const z = i / 28 * 0.88;
    const rx = lerp(4, VP_X - 70, z);
    const ry = lerp(612, VP_Y + 46, z);
    const rh = lerp(26, 6, z);
    c.beginPath();
    c.moveTo(rx, ry);
    c.lineTo(rx, ry - rh);
    c.stroke();
  }

  // Soft silhouette foliage crowns along right garden wall
  c.fillStyle = '#091222';
  [
    { x: 1110, y: 416, r: 34 },
    { x: 1142, y: 400, r: 40 },
    { x: 1185, y: 398, r: 46 },
    { x: 1230, y: 382, r: 52 },
    { x: 1272, y: 390, r: 44 }
  ].forEach((tr) => {
    c.beginPath();
    c.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
    c.fill();
  });
}

function drawWetCobblesAndReflections(c, on, bloom, p) {
  // Street bed plane
  const roadGrad = c.createLinearGradient(0, VP_Y + 32, 0, VIEW_H);
  roadGrad.addColorStop(0.0, '#101d32');
  roadGrad.addColorStop(0.42, '#0c182a');
  roadGrad.addColorStop(1.0, '#070f1d');
  c.fillStyle = roadGrad;
  c.beginPath();
  c.moveTo(0, 610);
  c.lineTo(VP_X - 42, VP_Y + 42);
  c.lineTo(VP_X + 20, VP_Y + 42);
  c.lineTo(VIEW_W, 488);
  c.lineTo(VIEW_W, VIEW_H);
  c.lineTo(0, VIEW_H);
  c.closePath();
  c.fill();

  // Raised stone kerb along terrace left edge
  c.fillStyle = '#1b2b44';
  c.beginPath();
  c.moveTo(0, 608);
  c.lineTo(VP_X - 66, VP_Y + 44);
  c.lineTo(VP_X - 42, VP_Y + 44);
  c.lineTo(245, VIEW_H);
  c.lineTo(0, VIEW_H);
  c.closePath();
  c.fill();

  // Wet cobblestone perspective seams
  c.strokeStyle = 'rgba(130, 160, 200, 0.12)';
  c.lineWidth = 1;
  for (let row = 0; row < 20; row++) {
    const t = Math.pow(row / 19, 1.55);
    const y = lerp(VP_Y + 46, VIEW_H, t);
    c.beginPath();
    c.moveTo(lerp(VP_X - 58, 0, t), y);
    c.lineTo(lerp(VP_X + 22, VIEW_W, t), y);
    c.stroke();
  }
  for (let fan = -5; fan <= 7; fan++) {
    const bottomX = fan * 135 + 140;
    c.beginPath();
    c.moveTo(VP_X - 18, VP_Y + 44);
    c.lineTo(bottomX, VIEW_H);
    c.stroke();
  }

  // Golden reflection pools shimmering organically on the wet cobbles under each lit lamp
  for (let i = 0; i < LAMP_COUNT; i++) {
    const l = lamps[i];
    const lvl = on[i] + bloom[i] * 0.65;
    if (lvl <= 0.02) continue;

    // Seamless warm amber puddle pool wrapping around lamp plinth onto wet street
    const poolRx = 128 * l.scale * (1 + bloom[i] * 0.25);
    const poolRy = 42 * l.scale + 22 * (1 - l.z);
    const px = l.x + 58 * l.scale;
    const py = l.baseY + 26 * l.scale;

    c.save();
    c.translate(px, py);
    c.scale(1, poolRy / poolRx);
    const grad = c.createRadialGradient(0, 0, 2, 0, 0, poolRx);
    grad.addColorStop(0.0, `rgba(255, 224, 134, ${clamp(0.46 * lvl)})`);
    grad.addColorStop(0.38, `rgba(246, 174, 64, ${clamp(0.26 * lvl)})`);
    grad.addColorStop(0.74, `rgba(198, 114, 34, ${clamp(0.10 * lvl)})`);
    grad.addColorStop(1.0, 'rgba(198, 114, 34, 0)');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(0, 0, poolRx, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Soft vertical wet-stone reflection streak (feathered radial column, no hard top edge)
    const stRx = 42 * l.scale * (1 + bloom[i] * 0.2);
    const stRy = 78 * l.scale + 28 * (1 - l.z);
    const sx = l.x + 42 * l.scale;
    const sy = l.baseY + 52 * l.scale;
    c.save();
    c.translate(sx, sy);
    c.rotate(0.14);
    c.scale(1, stRy / stRx);
    const sGrad = c.createRadialGradient(0, 0, 2, 0, 0, stRx);
    sGrad.addColorStop(0.0, `rgba(255, 232, 152, ${clamp(0.36 * lvl)})`);
    sGrad.addColorStop(0.45, `rgba(248, 184, 72, ${clamp(0.18 * lvl)})`);
    sGrad.addColorStop(1.0, 'rgba(240, 148, 44, 0)');
    c.fillStyle = sGrad;
    c.beginPath();
    c.arc(0, 0, stRx, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Irregular tapered wet cobblestone specular glints fanning softly beneath lamp
    for (let g = 0; g < 18; g++) {
      const gt = g / 17;
      const gy = l.baseY + 8 + gt * (stRy * 1.18);
      const spread = (hash(g, i * 11 + 3) - 0.5) * (62 + gt * 42) * l.scale;
      const gx = l.x + (38 + gt * 26) * l.scale + spread;
      const gw = (10 + hash(g, i * 13 + 7) * 24) * l.scale;
      const gh = Math.max(1.1, (1.5 + hash(g, i * 17) * 1.8) * l.scale);
      const edgeFade = Math.sin(gt * Math.PI);
      const ga = edgeFade * clamp((0.28 + hash(g, i * 19) * 0.28) * lvl);
      c.save();
      c.translate(gx, gy);
      c.fillStyle = `rgba(255, 236, 166, ${ga})`;
      c.beginPath();
      c.ellipse(0, 0, gw * 0.5, gh * 0.5, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
}

function drawLamp(c, l, lit, bloom, p) {
  const s = l.scale;
  const postW = Math.max(2.5, 8.5 * s);

  // Cast-iron fluted shaft
  c.fillStyle = '#09111f';
  c.fillRect(l.x - postW * 0.5, l.lanternY + 26 * s, postW, l.baseY - l.lanternY - 26 * s);

  // Ornate stepped plinth base
  c.beginPath();
  c.moveTo(l.x - postW * 1.5, l.baseY);
  c.lineTo(l.x - postW * 0.9, l.baseY - 46 * s);
  c.lineTo(l.x + postW * 0.9, l.baseY - 46 * s);
  c.lineTo(l.x + postW * 1.5, l.baseY);
  c.closePath();
  c.fill();

  // Lamplighter ladder cross-bar just beneath lantern
  c.strokeStyle = '#18263b';
  c.lineWidth = Math.max(1.5, 4 * s);
  c.beginPath();
  c.moveTo(l.x - 18 * s, l.lanternY + 34 * s);
  c.lineTo(l.x + 18 * s, l.lanternY + 34 * s);
  c.stroke();

  // Gas halo bloom expanding outward when flame catches
  if (lit > 0.02 || bloom > 0.02) {
    const outerR = (108 + bloom * 130) * s;
    const halo = c.createRadialGradient(l.x, l.lanternY + 6 * s, 2, l.x, l.lanternY + 6 * s, outerR);
    halo.addColorStop(0.0, `rgba(255, 250, 214, ${clamp(0.95 * lit + bloom * 0.6)})`);
    halo.addColorStop(0.18, `rgba(255, 210, 96, ${clamp(0.68 * lit + bloom * 0.45)})`);
    halo.addColorStop(0.48, `rgba(240, 146, 40, ${clamp(0.28 * lit + bloom * 0.22)})`);
    halo.addColorStop(1.0, 'rgba(240, 146, 40, 0)');
    c.fillStyle = halo;
    c.beginPath();
    c.arc(l.x, l.lanternY + 6 * s, outerR, 0, Math.PI * 2);
    c.fill();
  }

  // Victorian trapezoidal glass lantern cage
  const lw = 24 * s;
  const lh = 34 * s;
  const topY = l.lanternY - 10 * s;
  c.fillStyle =
    lit > 0.05
      ? `rgba(${Math.round(lerp(36, 255, lit))}, ${Math.round(lerp(56, 224, lit))}, ${Math.round(lerp(92, 130, lit))}, 0.94)`
      : 'rgba(54, 82, 120, 0.52)';
  c.beginPath();
  c.moveTo(l.x - lw * 0.68, topY);
  c.lineTo(l.x + lw * 0.68, topY);
  c.lineTo(l.x + lw * 0.46, topY + lh);
  c.lineTo(l.x - lw * 0.46, topY + lh);
  c.closePath();
  c.fill();

  // Iron lantern bars & copper cap
  c.strokeStyle = '#09111e';
  c.lineWidth = Math.max(1, 2.2 * s);
  c.stroke();
  c.fillStyle = '#09111e';
  c.beginPath();
  c.moveTo(l.x - lw * 0.85, topY + 2 * s);
  c.lineTo(l.x, topY - 14 * s);
  c.lineTo(l.x + lw * 0.85, topY + 2 * s);
  c.closePath();
  c.fill();

  // Finial tip
  c.beginPath();
  c.arc(l.x, topY - 16 * s, Math.max(1.5, 3.2 * s), 0, Math.PI * 2);
  c.fill();

  // Bright mantle core flame
  if (lit > 0.06) {
    const flicker = 1 + Math.sin(p * 34 + l.i * 3.1) * 0.08 + bloom * 0.5;
    c.fillStyle = '#fff9df';
    c.beginPath();
    c.ellipse(
      l.x,
      l.lanternY + 9 * s,
      4.2 * s * flicker,
      8.5 * s * flicker * lit,
      0,
      0,
      Math.PI * 2
    );
    c.fill();
  }
}

function drawLamplighter(c, p) {
  // Position lamplighter smoothly marching down the kerb from Lamp 0 toward just past Lamp 5
  const idxFloat = lerp(0.18, 5.28, smoothstep(0.02, 0.96, p));
  const i0 = Math.min(LAMP_COUNT - 1, Math.floor(idxFloat));
  const i1 = Math.min(LAMP_COUNT - 1, i0 + 1);
  const f = idxFloat - i0;

  let wx, wy, sc;
  if (i0 === LAMP_COUNT - 1) {
    const last = lamps[LAMP_COUNT - 1];
    wx = lerp(last.x + 22, VP_X - 38, clamp(idxFloat - 4.95));
    wy = lerp(last.baseY, VP_Y + 46, clamp(idxFloat - 4.95));
    sc = last.scale * lerp(1, 0.82, clamp(idxFloat - 4.95));
  } else {
    wx = lerp(lamps[i0].x, lamps[i1].x, f) + 28 * lerp(lamps[i0].scale, lamps[i1].scale, f);
    wy = lerp(lamps[i0].baseY, lamps[i1].baseY, f) + 4;
    sc = lerp(lamps[i0].scale, lamps[i1].scale, f);
  }

  // Check if he is currently reaching up to ignite any lamp
  let reachTarget = null;
  let reachStrength = 0;
  for (let i = 1; i < LAMP_COUNT; i++) {
    const d = Math.abs(p - lamps[i].igniteAt);
    if (d < 0.085) {
      const env = Math.cos((d / 0.085) * Math.PI * 0.5);
      if (env > reachStrength) {
        reachStrength = env;
        reachTarget = lamps[i];
      }
    }
  }

  // Contact shadow on wet kerb
  c.fillStyle = 'rgba(4, 9, 18, 0.58)';
  c.beginPath();
  c.ellipse(wx, wy + 2, 22 * sc, 5.5 * sc, 0, 0, Math.PI * 2);
  c.fill();

  const h = 152 * sc;
  const stride = Math.sin(p * Math.PI * 16) * (1 - reachStrength * 0.85) * 14 * sc;

  // Walking legs
  c.strokeStyle = '#070e1a';
  c.lineWidth = Math.max(3, 11 * sc);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(wx - 4 * sc, wy - h * 0.44);
  c.lineTo(wx - stride, wy - 3 * sc);
  c.moveTo(wx + 4 * sc, wy - h * 0.44);
  c.lineTo(wx + stride, wy - 3 * sc);
  c.stroke();

  // Long wool Victorian overcoat silhouette
  c.fillStyle = '#0a1322';
  c.beginPath();
  c.moveTo(wx - 15 * sc, wy - h * 0.78);
  c.lineTo(wx + 14 * sc, wy - h * 0.78);
  c.lineTo(wx + 24 * sc, wy - h * 0.24);
  c.lineTo(wx - 22 * sc, wy - h * 0.24);
  c.closePath();
  c.fill();

  // Subtle brass shoulder coat trim / rim light
  c.strokeStyle = 'rgba(247, 195, 92, 0.42)';
  c.lineWidth = Math.max(1, 2.2 * sc);
  c.beginPath();
  c.moveTo(wx + 12 * sc, wy - h * 0.78);
  c.lineTo(wx + 22 * sc, wy - h * 0.26);
  c.stroke();

  // Head & bowler/peaked cap
  c.fillStyle = '#070d18';
  c.beginPath();
  c.arc(wx + 1 * sc, wy - h * 0.88, 12.5 * sc, 0, Math.PI * 2);
  c.fill();
  c.fillRect(wx - 14 * sc, wy - h * 0.94, 30 * sc, 5 * sc);
  c.beginPath();
  c.arc(wx + 1 * sc, wy - h * 0.95, 11 * sc, Math.PI, 0);
  c.fill();

  // Brass lighting pole extending from gloved hand
  const handX = wx + 13 * sc;
  const handY = wy - h * 0.64;
  let tipX, tipY;
  if (reachTarget && reachStrength > 0.15) {
    tipX = lerp(handX + 86 * sc, reachTarget.x, reachStrength);
    tipY = lerp(handY - 124 * sc, reachTarget.lanternY + 8 * reachTarget.scale, reachStrength);
  } else {
    tipX = handX + 78 * sc;
    tipY = handY - 118 * sc;
  }

  // Raising arm toward pole
  c.strokeStyle = '#091220';
  c.lineWidth = Math.max(2.5, 9 * sc);
  c.beginPath();
  c.moveTo(wx + 6 * sc, wy - h * 0.72);
  c.lineTo(handX, handY);
  c.stroke();

  // Tapered brass lamplighter pole
  c.strokeStyle = '#c89b44';
  c.lineWidth = Math.max(1.8, 3.8 * sc);
  c.beginPath();
  c.moveTo(handX - 18 * sc, handY + 30 * sc);
  c.lineTo(tipX, tipY);
  c.stroke();

  // Pilot flame at tip of pole
  const pilotR = 26 * sc;
  const pg = c.createRadialGradient(tipX, tipY, 1, tipX, tipY, pilotR);
  pg.addColorStop(0, 'rgba(255, 248, 206, 0.95)');
  pg.addColorStop(0.35, 'rgba(255, 190, 74, 0.55)');
  pg.addColorStop(1, 'rgba(255, 160, 48, 0)');
  c.fillStyle = pg;
  c.beginPath();
  c.arc(tipX, tipY, pilotR, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#fff5ca';
  c.beginPath();
  c.arc(tipX, tipY, Math.max(1.8, 3.5 * sc), 0, Math.PI * 2);
  c.fill();
}

function render(p) {
  const { on, bloom, litCount } = computeLighting(p);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scale = Math.max(cssW / VIEW_W, cssH / VIEW_H);
  const ox = (cssW - VIEW_W * scale) * 0.5;
  const oy = (cssH - VIEW_H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawSky(ctx, p);
  drawTerraceHouses(ctx, on);
  drawWetCobblesAndReflections(ctx, on, bloom, p);

  // Draw lamps from back to front so depth overlap is true
  for (let i = LAMP_COUNT - 1; i >= 0; i--) {
    drawLamp(ctx, lamps[i], on[i], bloom[i], p);
  }

  drawLamplighter(ctx, p);

  // Subtle top dusk vignette protecting chip + headline readability
  const vig = ctx.createLinearGradient(0, 0, 0, 210);
  vig.addColorStop(0, 'rgba(4, 10, 24, 0.48)');
  vig.addColorStop(1, 'rgba(4, 10, 24, 0)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, 210);

  ctx.restore();

  litVal.textContent = String(litCount);
  for (let i = 0; i < LAMP_COUNT; i++) {
    dotEls[i].classList.toggle('lit', on[i] > 0.45);
  }
  scrollCue.style.opacity = String(clamp(1 - p * 8));
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.addEventListener('resize', resize);
resize();

if (reduceMotion) {
  state.p = 0.5;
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
