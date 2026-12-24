import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const STAVE_COUNT = 18; // visible front-to-back stave arcs in perspective
const HOOP_COUNT = 6;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const els = {
  kicker: document.getElementById('kicker'),
  headline: document.getElementById('headline'),
  subcopy: document.getElementById('subcopy'),
  temp: document.getElementById('spec-temp'),
  hoops: document.getElementById('spec-hoops'),
  fill: document.getElementById('progress-fill'),
  st0: document.getElementById('st-0'),
  st1: document.getElementById('st-1'),
  st2: document.getElementById('st-2'),
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BEATS = [
  {
    kicker: 'Step 01 · Raising',
    headline: 'Staves around the hoop.',
    sub: 'Thirty-two quarter-sawn white oak staves stand flared in a single black iron truss hoop, waiting for heat to soften the grain.',
  },
  {
    kicker: 'Step 02 · Toasting',
    headline: 'Fire bends the oak.',
    sub: 'An oak-scrap cresset roars inside the skirt, caramelizing sugars into dark amber toast while curling blue-grey smoke rises past the rim.',
  },
  {
    kicker: 'Step 03 · Finishing',
    headline: 'Tight cask, bung tapped.',
    sub: 'Six black iron hoops are hammered flush over the bilge and a tapered oak bung seals the stave belly against leak or breath.',
  },
];

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(1853);
const smokeSeeds = Array.from({ length: 28 }, (_, i) => ({
  phase: i / 28,
  ox: (rng() - 0.5) * 1.15,
  drift: (rng() - 0.2) * 1.6,
  r: 0.6 + rng() * 1.0,
}));

const shavings = Array.from({ length: 24 }, () => ({
  ox: (rng() - 0.5) * 2.1,
  oy: rng() * 0.4,
  r: 6 + rng() * 11,
  ang: rng() * Math.PI * 2,
  shade: 0.72 + rng() * 0.3,
}));

const staveTone = Array.from({ length: STAVE_COUNT }, () => rng() - 0.5);

let W = 1280;
let H = 720;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function lerpRGB(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgb(c, a = 1) {
  return a === 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

// Compute barrel profile radius at vertical fraction t (0 = bottom, 1 = top)
function barrelRadius(t, closeAmt, baseR) {
  // At closeAmt = 0: flared open skirt (bottom tight in hoop, top wide splayed petals)
  const openR = baseR * (0.76 + 0.58 * Math.pow(t, 1.35));
  // At closeAmt = 1: classic plump coopered cask bilge
  const bilge = Math.sin(t * Math.PI);
  const closedR = baseR * (0.78 + 0.25 * Math.pow(bilge, 0.85));
  return lerp(openR, closedR, closeAmt);
}

function drawWorkshop(cx, floorY, fireAmt, p) {
  // Dark warm timber workshop wall
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, '#140f0c');
  wall.addColorStop(0.55, '#241a13');
  wall.addColorStop(1, '#312319');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, floorY);

  // Subtle vertical aged oak wall slats on right two-thirds
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  const slatW = Math.max(44, W * 0.045);
  for (let x = W * 0.32; x < W; x += slatW) {
    ctx.fillRect(x, 0, 2, floorY);
  }

  // Soft hearth light wash on workshop wall driven by fireAmt
  const glowR = Math.min(W, H) * (0.62 + fireAmt * 0.22);
  const warmGlow = ctx.createRadialGradient(cx, floorY - H * 0.34, 16, cx, floorY - H * 0.34, glowR);
  if (fireAmt > 0.05) {
    warmGlow.addColorStop(0, `rgba(255, 134, 38, ${0.48 * fireAmt})`);
    warmGlow.addColorStop(0.45, `rgba(196, 82, 22, ${0.26 * fireAmt})`);
    warmGlow.addColorStop(1, 'rgba(24, 15, 10, 0)');
  } else {
    warmGlow.addColorStop(0, 'rgba(222, 178, 118, 0.2)');
    warmGlow.addColorStop(0.55, 'rgba(130, 92, 52, 0.08)');
    warmGlow.addColorStop(1, 'rgba(24, 15, 10, 0)');
  }
  ctx.fillStyle = warmGlow;
  ctx.fillRect(0, 0, W, floorY);

  // Daylight/gallery soft spotlight shaft when raw or finished
  const spotAlpha = 1 - fireAmt * 0.72;
  if (spotAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = spotAlpha * 0.14;
    const beam = ctx.createLinearGradient(cx - 180, 0, cx + 80, floorY);
    beam.addColorStop(0, '#ffe8bf');
    beam.addColorStop(1, 'rgba(255, 232, 191, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx - 210, 0);
    ctx.lineTo(cx + 120, 0);
    ctx.lineTo(cx + 260, floorY);
    ctx.lineTo(cx - 180, floorY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Planked floor
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, H);
  floorGrad.addColorStop(0, '#2f2217');
  floorGrad.addColorStop(0.4, '#21170f');
  floorGrad.addColorStop(1, '#120c08');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, W, H - floorY);

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(W, floorY);
  ctx.stroke();

  // Floor oak sheen pool
  const floorPool = ctx.createRadialGradient(cx, floorY + 26, 20, cx, floorY + 26, 280);
  floorPool.addColorStop(0, fireAmt > 0.1 ? `rgba(255, 130, 40, ${0.28 * fireAmt})` : 'rgba(218, 174, 108, 0.14)');
  floorPool.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = floorPool;
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 28, 280, 54, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curled wood shavings scattered on shop floor
  for (const s of shavings) {
    const sx = cx + s.ox * 210;
    const sy = floorY + 22 + s.oy * 82;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(s.ang);
    ctx.strokeStyle = `rgba(${Math.round(205 * s.shade)}, ${Math.round(156 * s.shade)}, ${Math.round(86 * s.shade)}, 0.72)`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, s.r, 0, Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
  }

  // Spare unmounted black iron hoops leaning on far right background at step 0
  const spareAlpha = 1 - smooth(0.55, 0.9, p);
  if (spareAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = spareAlpha * 0.75;
    ctx.strokeStyle = '#18191b';
    ctx.lineWidth = 10;
    const rx = cx + Math.min(265, W * 0.22);
    ctx.beginPath();
    ctx.ellipse(rx, floorY + 12, 74, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#3b3e42';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rx, floorY + 9, 74, 18, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSmoke(cx, topY, fireAmt, p, layer = 'back') {
  const trail = smooth(0.22, 0.5, p) * (1 - smooth(0.84, 1.0, p));
  if (trail <= 0.02) return;
  ctx.save();
  for (const s of smokeSeeds) {
    const isBack = s.ox < 0;
    if ((layer === 'back' && !isBack) || (layer === 'front' && isBack)) continue;
    const age = (s.phase + p * 1.8) % 1;
    const sy = topY - age * (H * 0.58) + 18;
    const sx = cx + s.ox * 58 + s.drift * age * 115 + Math.sin(age * Math.PI * 3 + p * 8) * 18;
    const r = (24 + age * 88) * s.r * (H / 720);
    const alpha = Math.sin(age * Math.PI) * 0.24 * trail * (0.45 + fireAmt * 0.7);
    const col = lerpRGB([120, 126, 134], [214, 174, 134], fireAmt * (1 - age) * 0.6);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, rgb(col, alpha));
    g.addColorStop(1, rgb(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFireBrazier(cx, botY, topY, baseR, fireAmt, p) {
  if (fireAmt <= 0.02) return;
  ctx.save();

  // Glowing inner charred wall bloom
  const innerH = botY - topY;
  const ember = ctx.createRadialGradient(cx, botY - innerH * 0.26, 10, cx, botY - innerH * 0.45, baseR * 1.2);
  ember.addColorStop(0, `rgba(255, 224, 128, ${0.95 * fireAmt})`);
  ember.addColorStop(0.35, `rgba(255, 118, 24, ${0.85 * fireAmt})`);
  ember.addColorStop(0.75, `rgba(118, 32, 8, ${0.65 * fireAmt})`);
  ember.addColorStop(1, 'rgba(30, 10, 4, 0)');
  ctx.fillStyle = ember;
  ctx.fillRect(cx - baseR * 1.35, topY - 40, baseR * 2.7, innerH + 60);

  // Cast-iron cresset grate silhouette
  ctx.fillStyle = '#14100d';
  ctx.fillRect(cx - baseR * 0.28, botY - 46, baseR * 0.56, 38);
  ctx.fillStyle = '#ff8c24';
  ctx.globalAlpha = fireAmt;
  for (let i = -3; i <= 3; i++) {
    ctx.fillRect(cx + i * (baseR * 0.075) - 3, botY - 42, 6, 26);
  }

  // Animated organic flame tongues licking upward inside stave ring
  const flicker = Math.sin(p * 34) * 14;
  const flames = [
    { ox: -28, h: 155 + flicker * 0.7, w: 32, c: '#ff6614' },
    { ox: 26, h: 142 - flicker * 0.8, w: 30, c: '#ff7018' },
    { ox: -6, h: 210 + flicker, w: 42, c: '#ff9d28' },
    { ox: 6, h: 172 - flicker * 0.5, w: 28, c: '#ffe280' },
  ];

  for (const f of flames) {
    const fy = botY - 38;
    ctx.fillStyle = f.c;
    ctx.globalAlpha = 0.88 * fireAmt;
    ctx.beginPath();
    ctx.moveTo(cx + f.ox - f.w, fy);
    ctx.quadraticCurveTo(
      cx + f.ox - f.w * 0.65,
      fy - f.h * 0.55,
      cx + f.ox + Math.sin(p * 42 + f.ox) * 16,
      fy - f.h * fireAmt
    );
    ctx.quadraticCurveTo(cx + f.ox + f.w * 0.7, fy - f.h * 0.45, cx + f.ox + f.w, fy);
    ctx.closePath();
    ctx.fill();
  }

  // Floating embers rising from the toasted mouth
  ctx.globalAlpha = fireAmt;
  for (let i = 0; i < 16; i++) {
    const ePhase = (i / 16 + p * 3.1) % 1;
    const ex = cx + Math.sin(i * 11.4 + p * 12) * baseR * 0.58;
    const ey = topY + 60 - ePhase * 220;
    const er = 1.5 + (1 - ePhase) * 2.4;
    ctx.fillStyle = ePhase < 0.45 ? '#ffe694' : '#ff7b24';
    ctx.globalAlpha = fireAmt * (1 - ePhase);
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawStaveLayer(cx, botY, bH, baseR, closeAmt, toastAmt, front) {
  const N = STAVE_COUNT;
  const bands = 10;

  // Palette shifts from raw pale golden white oak -> rich toasted honey amber
  const rawBase = [212, 168, 98];
  const toastBase = [174, 108, 46];
  const insideRaw = [144, 102, 54];
  const insideChar = [56, 26, 12];

  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2;
    const a1 = ((i + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const sinM = Math.sin(am);
    // front draws staves with sin >= 0; back draws staves with sin < 0
    if (front ? sinM < 0 : sinM >= 0) continue;

    // Slight separation gap when staves are open/fanned, zero gap when tight cask!
    const gap = lerp(0.068, 0.0, closeAmt);
    const sa0 = a0 + gap;
    const sa1 = a1 - gap;

    // Lighting across barrel circumference (warm left-center highlight, deep right shadow)
    const light = 0.5 + 0.5 * Math.cos(am - Math.PI * 0.62);
    const variation = staveTone[i] * 14;
    const baseCol = front
      ? lerpRGB(rawBase, toastBase, toastAmt)
      : lerpRGB(insideRaw, insideChar, toastAmt);

    const shadeFactor = front ? 0.58 + light * 0.52 : 0.72 + (1 - light) * 0.25;
    const c = baseCol.map((v) => clamp(Math.round(v * shadeFactor + variation), 10, 246));

    ctx.beginPath();
    for (let s = 0; s <= bands; s++) {
      const t = s / bands;
      const r = barrelRadius(t, closeAmt, baseR);
      const y = botY - t * bH;
      const x = cx + Math.cos(sa0) * r;
      const perspY = y + Math.sin(sa0) * (r * 0.14);
      if (s === 0) ctx.moveTo(x, perspY);
      else ctx.lineTo(x, perspY);
    }
    for (let s = bands; s >= 0; s--) {
      const t = s / bands;
      const r = barrelRadius(t, closeAmt, baseR);
      const y = botY - t * bH;
      const x = cx + Math.cos(sa1) * r;
      const perspY = y + Math.sin(sa1) * (r * 0.14);
      ctx.lineTo(x, perspY);
    }
    ctx.closePath();

    ctx.fillStyle = rgb(c);
    ctx.fill();

    // Subtle oak stave seam hairline
    ctx.strokeStyle = front ? 'rgba(26, 16, 8, 0.58)' : 'rgba(12, 7, 4, 0.55)';
    ctx.lineWidth = front ? 1.2 : 1;
    ctx.stroke();

    // Subtle wood grain longitudinal streak
    if (front) {
      ctx.strokeStyle = `rgba(62, 36, 16, ${0.14 + toastAmt * 0.12})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const gm = (sa0 + sa1) * 0.5 + staveTone[i] * 0.04;
      for (let s = 0; s <= bands; s++) {
        const t = s / bands;
        const r = barrelRadius(t, closeAmt, baseR);
        const y = botY - t * bH;
        const x = cx + Math.cos(gm) * r;
        const perspY = y + Math.sin(gm) * (r * 0.14);
        if (s === 0) ctx.moveTo(x, perspY);
        else ctx.lineTo(x, perspY);
      }
      ctx.stroke();
    }
  }
}

function drawIronHoop(cx, botY, bH, baseR, closeAmt, tPos, thickness = 18, alpha = 1) {
  if (alpha <= 0.01) return;
  const r = barrelRadius(tPos, closeAmt, baseR) + 2.5;
  const yCenter = botY - tPos * bH;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Front half-arc band curving tightly around barrel bilge
  const grad = ctx.createLinearGradient(cx - r, yCenter, cx + r, yCenter);
  grad.addColorStop(0, '#0d0e10');
  grad.addColorStop(0.28, '#2d3035');
  grad.addColorStop(0.55, '#191b1e');
  grad.addColorStop(0.84, '#292b2f');
  grad.addColorStop(1, '#0b0c0e');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, yCenter - thickness / 2, r, r * 0.14, 0, 0, Math.PI, false);
  ctx.lineTo(cx - r, yCenter + thickness / 2);
  ctx.ellipse(cx, yCenter + thickness / 2, r, r * 0.14, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  // Sharp specular metallic top rim edge
  ctx.strokeStyle = 'rgba(224, 214, 198, 0.38)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, yCenter - thickness / 2 + 1, r - 1, r * 0.14, 0, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();

  // Pair of forged iron rivets on front face
  for (const ang of [Math.PI * 0.32, Math.PI * 0.37]) {
    const rx = cx + Math.cos(ang) * r;
    const ry = yCenter + Math.sin(ang) * (r * 0.14);
    ctx.fillStyle = '#53575e';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBungAndMallet(cx, botY, bH, baseR, closeAmt, p) {
  const showT = smooth(0.76, 0.9, p);
  if (showT <= 0.01) return;

  const bungY = botY - bH * 0.5;
  const rMid = barrelRadius(0.5, closeAmt, baseR);
  const bungX = cx + rMid * 0.18;

  ctx.save();
  ctx.globalAlpha = showT;

  // Cooperage stencil stamp on clean bilge band left of the bung
  ctx.fillStyle = `rgba(34, 18, 8, ${0.84 * showT})`;
  ctx.font = '700 20px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('53 GAL', cx - 48, botY - bH * 0.56);
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.fillText('CHAR NO. 4', cx - 48, botY - bH * 0.515);

  // Dark recessed bunghole collar positioned on right-mid clear bilge band
  ctx.fillStyle = '#1b1108';
  ctx.beginPath();
  ctx.ellipse(bungX, bungY, 17, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tapered oak bung tapping flush inward as p -> 1
  const drive = smooth(0.84, 0.98, p);
  const pop = lerp(18, 0, drive);
  ctx.fillStyle = '#c49048';
  ctx.beginPath();
  ctx.ellipse(bungX + pop * 0.4, bungY + pop * 0.15, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6c421c';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Concentric impact ring pulsing right at tap finish
  const ringT = smooth(0.86, 1.0, p);
  if (ringT > 0.05 && ringT < 0.98) {
    ctx.strokeStyle = `rgba(255, 222, 168, ${(1 - ringT) * 0.55})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bungX, bungY, 16 + ringT * 52, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Wooden cooper's bung mallet swinging down toward the bung
  const swing = lerp(-0.55, -0.06, drive);
  const malletX = bungX + 44 + pop * 0.8;
  const malletY = bungY - 8 - pop * 0.4;
  ctx.save();
  ctx.translate(malletX, malletY);
  ctx.rotate(swing);
  // Ash handle
  ctx.fillStyle = '#d3b27e';
  ctx.fillRect(0, -6, 145, 12);
  // Turned dark-oak mallet head
  ctx.fillStyle = '#7c4c24';
  ctx.beginPath();
  ctx.roundRect(-24, -40, 40, 80, 7);
  ctx.fill();
  ctx.fillStyle = '#3b2110';
  ctx.fillRect(-24, -40, 40, 8);
  ctx.fillRect(-24, 32, 40, 8);
  // Striking face highlight
  ctx.fillStyle = '#c49354';
  ctx.fillRect(-26, -34, 4, 68);
  ctx.restore();

  ctx.restore();
}

function drawTopLid(cx, botY, bH, baseR, closeAmt, toastAmt, p) {
  const lidT = smooth(0.68, 0.88, p);
  if (lidT <= 0.01) return;
  const rTop = barrelRadius(1.0, closeAmt, baseR);
  const yTop = botY - bH;

  ctx.save();
  ctx.globalAlpha = lidT;
  const lidGrad = ctx.createRadialGradient(cx - 24, yTop - 6, 8, cx, yTop, rTop);
  lidGrad.addColorStop(0, rgb(lerpRGB([212, 168, 102], [176, 114, 52], toastAmt)));
  lidGrad.addColorStop(1, '#583416');
  ctx.fillStyle = lidGrad;
  ctx.beginPath();
  ctx.ellipse(cx, yTop, rTop - 2, rTop * 0.145, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head plank seams
  ctx.strokeStyle = 'rgba(30, 18, 8, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, yTop, rTop - 2, rTop * 0.145, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const proxy = { p: 0 };
let lastBeat = -1;

function updateHUD(p) {
  const beat = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
  if (beat !== lastBeat) {
    lastBeat = beat;
    const b = BEATS[beat];
    els.kicker.textContent = b.kicker;
    els.headline.textContent = b.headline;
    els.subcopy.textContent = b.sub;
    [els.st0, els.st1, els.st2].forEach((el, idx) => {
      el.classList.toggle('active', idx === beat);
      el.classList.toggle('done', idx < beat);
    });
  }

  const temp = p < 0.5
    ? Math.round(lerp(68, 435, smooth(0.15, 0.5, p)))
    : Math.round(lerp(435, 112, smooth(0.55, 0.96, p)));
  els.temp.textContent = `${temp}°F`;

  const hoopsOn = p < 0.25 ? 1 : p < 0.55 ? 2 : p < 0.72 ? 4 : p < 0.86 ? 5 : 6;
  els.hoops.textContent = `${hoopsOn} / ${HOOP_COUNT}`;
  els.fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

function render(p) {
  const pp = clamp(p, 0, 1);

  const cx = W * 0.67;
  const floorY = H * 0.84;
  const bH = Math.min(410, H * 0.59);
  const baseR = Math.min(168, H * 0.245, W * 0.15);
  const topY = floorY - bH;

  // Animation curves across 0..1
  const closeAmt = smooth(0.14, 0.78, pp);
  const fireAmt = smooth(0.18, 0.44, pp) * (1 - smooth(0.62, 0.84, pp));
  const toastAmt = smooth(0.22, 0.75, pp);

  drawWorkshop(cx, floorY, fireAmt, pp);

  // Soft cast shadow beneath cask plinth
  const sh = ctx.createRadialGradient(cx, floorY + 8, 22, cx, floorY + 8, baseR * 1.48);
  sh.addColorStop(0, 'rgba(6, 4, 2, 0.76)');
  sh.addColorStop(1, 'rgba(6, 4, 2, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 12, baseR * 1.48, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back smoke layer + rear barrel interior staves
  drawSmoke(cx, topY, fireAmt, pp, 'back');
  drawStaveLayer(cx, floorY, bH, baseR, closeAmt, toastAmt, false);

  // Roaring fire inside the open barrel ring during mid beat
  drawFireBrazier(cx, floorY, topY, baseR, fireAmt, pp);

  // Front staves curving across viewport
  drawStaveLayer(cx, floorY, bH, baseR, closeAmt, toastAmt, true);

  // Closed top head settles into the croze groove at end
  drawTopLid(cx, floorY, bH, baseR, closeAmt, toastAmt, pp);

  // Iron hoops driving down onto final barrel positions (leaving wide clean bilge band 0.38..0.70):
  // Truss hoop always holds base (t=0.06)
  drawIronHoop(cx, floorY, bH, baseR, closeAmt, 0.06, 22, 1);
  // Secondary lower hoop rises/tightens for bending step
  drawIronHoop(cx, floorY, bH, baseR, closeAmt, lerp(0.20, 0.21, closeAmt), 18, smooth(0.28, 0.46, pp));
  // Lower bilge quarter hoop
  drawIronHoop(cx, floorY, bH, baseR, closeAmt, lerp(0.42, 0.36, smooth(0.6, 0.78, pp)), 16, smooth(0.56, 0.68, pp));
  // Upper bilge quarter hoop
  drawIronHoop(cx, floorY, bH, baseR, closeAmt, lerp(0.84, 0.72, smooth(0.6, 0.8, pp)), 16, smooth(0.6, 0.72, pp));
  // Upper chime hoop driven near crown
  drawIronHoop(cx, floorY, bH, baseR, closeAmt, 0.85, 17, smooth(0.66, 0.8, pp));
  // Top chime hoop flush along rim
  drawIronHoop(cx, floorY, bH, baseR, closeAmt, 0.94, 21, smooth(0.7, 0.84, pp));

  // Bung + mallet finishing blow
  drawBungAndMallet(cx, floorY, bH, baseR, closeAmt, pp);

  // Foreground smoke drifting cleanly across upper right of rim
  drawSmoke(cx, topY, fireAmt, pp, 'front');

  updateHUD(pp);
}

resize();
window.addEventListener('resize', resize);

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate: () => render(proxy.p),
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : SCRUB,
  },
});
