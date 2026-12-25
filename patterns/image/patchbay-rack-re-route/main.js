import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.getElementById('patch-svg');
const silkLayer = document.getElementById('bay-silkscreen');
const jackLayer = document.getElementById('bay-jacks');
const cordLayer = document.getElementById('bay-cords');
const plugLayer = document.getElementById('bay-plugs');

const monACanvas = document.getElementById('mon-a');
const monBCanvas = document.getElementById('mon-b');
const monACtx = monACanvas.getContext('2d');
const monBCtx = monBCanvas.getContext('2d');

const snrChip = document.getElementById('snr-chip');
const stateLabel = document.getElementById('state-label');
const tallyDot = document.getElementById('tally-dot');
const ledA = document.getElementById('led-a');
const ledB = document.getElementById('led-b');
const metaA = document.getElementById('meta-a');
const metaB = document.getElementById('meta-b');
const pills = [
  document.getElementById('pill-0'),
  document.getElementById('pill-1'),
  document.getElementById('pill-2'),
];

const JACK_COLS = [148, 312, 476, 640, 804, 968];
const TOP_Y = 76;
const BOT_Y = 148;

const TOP_JACKS = [
  { id: 'CAM1', label: 'CAM 1', sub: 'DUNES PLATE', x: JACK_COLS[0], y: TOP_Y, metal: 'brass' },
  { id: 'CAM2', label: 'CAM 2', sub: 'ARCS PLATE', x: JACK_COLS[1], y: TOP_Y, metal: 'brass' },
  { id: 'BARS', label: 'BARS', sub: 'SMPTE TEST', x: JACK_COLS[2], y: TOP_Y, metal: 'nickel' },
  { id: 'GENL', label: 'GENLOCK', sub: 'TRI-LEVEL', x: JACK_COLS[3], y: TOP_Y, metal: 'brass' },
  { id: 'SYNC', label: 'NOISE', sub: 'OFF-PHASE', x: JACK_COLS[4], y: TOP_Y, metal: 'nickel' },
  { id: 'RET', label: 'AUX RET', sub: 'LOOPBACK', x: JACK_COLS[5], y: TOP_Y, metal: 'nickel' },
];

const BOT_JACKS = [
  { id: 'PGM', label: 'PGM IN', sub: 'MON A FEED', x: JACK_COLS[0], y: BOT_Y, metal: 'brass' },
  { id: 'PRV', label: 'PRV IN', sub: 'MON B FEED', x: JACK_COLS[1], y: BOT_Y, metal: 'brass' },
  { id: 'KEY', label: 'KEYER', sub: 'CROSS-MOD', x: JACK_COLS[2], y: BOT_Y, metal: 'nickel' },
  { id: 'REF', label: 'REF IN', sub: 'SYNC LOCK', x: JACK_COLS[3], y: BOT_Y, metal: 'brass' },
  { id: 'AUX', label: 'AUX IN', sub: 'SCRAMBLE', x: JACK_COLS[4], y: BOT_Y, metal: 'nickel' },
  { id: 'PARK', label: 'PARK', sub: 'TERMINATED', x: JACK_COLS[5], y: BOT_Y, metal: 'nickel' },
];

const ALL_JACKS = [...TOP_JACKS, ...BOT_JACKS];
const jackMap = Object.fromEntries(ALL_JACKS.map((j) => [j.id, j]));

const PARK_SLOTS = {
  orange: { x: 46, y: 120 },
  cobalt: { x: 1074, y: 104 },
  teal: { x: 1074, y: 152 },
};

const CORDS = [
  { id: 'orange', color: '#ff5a1f', braid: '#ff9366', dark: '#8c2808', from: 'CAM1', to: 'PGM' },
  { id: 'cobalt', color: '#3b82f6', braid: '#8dbaff', dark: '#13377a', from: 'CAM2', to: 'PRV' },
  { id: 'teal', color: '#2dd4bf', braid: '#99f6e4', dark: '#0d5e56', from: 'GENL', to: 'REF' },
];

const ROUTE_STATES = {
  standby: {
    orange: { ax: PARK_SLOTS.orange.x, ay: PARK_SLOTS.orange.y, bx: jackMap.BARS.x, by: jackMap.BARS.y, toId: 'BARS' },
    cobalt: { ax: PARK_SLOTS.cobalt.x, ay: PARK_SLOTS.cobalt.y, bx: jackMap.PARK.x, by: jackMap.PARK.y, toId: 'PARK' },
    teal: { ax: PARK_SLOTS.teal.x, ay: PARK_SLOTS.teal.y, bx: jackMap.SYNC.x, by: jackMap.SYNC.y, toId: 'SYNC' },
  },
  fault: {
    orange: { ax: jackMap.CAM1.x, ay: jackMap.CAM1.y, bx: jackMap.KEY.x, by: jackMap.KEY.y, toId: 'KEY' },
    cobalt: { ax: jackMap.SYNC.x, ay: jackMap.SYNC.y, bx: jackMap.PRV.x, by: jackMap.PRV.y, toId: 'PRV' },
    teal: { ax: jackMap.CAM2.x, ay: jackMap.CAM2.y, bx: jackMap.AUX.x, by: jackMap.AUX.y, toId: 'AUX' },
  },
  locked: {
    orange: { ax: jackMap.CAM1.x, ay: jackMap.CAM1.y, bx: jackMap.PGM.x, by: jackMap.PGM.y, toId: 'PGM' },
    cobalt: { ax: jackMap.CAM2.x, ay: jackMap.CAM2.y, bx: jackMap.PRV.x, by: jackMap.PRV.y, toId: 'PRV' },
    teal: { ax: jackMap.GENL.x, ay: jackMap.GENL.y, bx: jackMap.REF.x, by: jackMap.REF.y, toId: 'REF' },
  },
};

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

// Build silkscreen & jack faceplates
function buildPatchbay() {
  // Engraved horizontal framing lines
  el('rect', { x: 18, y: 14, width: 1084, height: 200, rx: 4, fill: 'none', stroke: 'rgba(244,241,234,0.09)', 'stroke-width': 1 }, silkLayer);
  el('line', { x1: 86, y1: 120, x2: 1034, y2: 120, stroke: 'rgba(244,241,234,0.12)', 'stroke-dasharray': '4 5', 'stroke-width': 1 }, silkLayer);

  const mkRowLabel = (text, x, y, anchor = 'middle', size = 10, fill = 'rgba(244,241,234,0.52)') => {
    const t = el('text', {
      x,
      y,
      fill,
      'font-size': size,
      'font-weight': 700,
      'letter-spacing': '0.14em',
      'text-anchor': anchor,
      'font-family': 'Inter Var, system-ui, sans-serif',
    }, silkLayer);
    t.textContent = text;
  };

  mkRowLabel('OUT / SRC', 46, 36, 'middle', 9, 'rgba(244,241,234,0.44)');
  mkRowLabel('IN / DST', 46, 204, 'middle', 9, 'rgba(244,241,234,0.44)');
  mkRowLabel('TT-BANTAM 48', 1072, 36, 'middle', 8.5, 'rgba(244,241,234,0.38)');
  mkRowLabel('NORMALISED', 1072, 204, 'middle', 8.5, 'rgba(244,241,234,0.38)');

  // Park holster sockets on edges
  for (const [key, pt] of Object.entries(PARK_SLOTS)) {
    el('circle', { cx: pt.x, cy: pt.y, r: 10, fill: '#0b0c0f', stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 1.5 }, jackLayer);
    el('circle', { cx: pt.x, cy: pt.y, r: 4, fill: '#050507', 'data-park': key }, jackLayer);
  }

  for (const jack of ALL_JACKS) {
    const isTop = jack.y === TOP_Y;
    // Silkscreen label well clear of rings
    mkRowLabel(jack.label, jack.x, isTop ? 33 : 201, 'middle', 11.5, '#f4f1ea');
    mkRowLabel(jack.sub, jack.x, isTop ? 46 : 213, 'middle', 8.5, 'rgba(244,241,234,0.45)');

    const g = el('g', { class: 'jack-hit', 'data-jack': jack.id }, jackLayer);
    // Subtle recessed well
    el('circle', { cx: jack.x, cy: jack.y, r: 21, fill: '#0e1014', stroke: 'rgba(255,255,255,0.08)', 'stroke-width': 1 }, g);
    // Status halo ring
    el('circle', { cx: jack.x, cy: jack.y, r: 20, fill: 'none', stroke: 'transparent', 'stroke-width': 2.5, 'data-ring': jack.id }, g);
    // Hex retaining nut
    const hexPts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      hexPts.push(`${(jack.x + Math.cos(a) * 16).toFixed(1)},${(jack.y + Math.sin(a) * 16).toFixed(1)}`);
    }
    el('polygon', { points: hexPts.join(' '), fill: '#2a2e37', stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 1 }, g);
    // Metallic sleeve
    el('circle', { cx: jack.x, cy: jack.y, r: 12.2, fill: `url(#${jack.metal})` }, g);
    // Bore
    el('circle', { cx: jack.x, cy: jack.y, r: 6.8, fill: '#07080a' }, g);
    el('circle', { cx: jack.x, cy: jack.y, r: 6.8, fill: 'none', stroke: 'rgba(255,255,255,0.18)', 'stroke-width': 0.8 }, g);
  }
}

buildPatchbay();

// Create cord SVG elements
const cordNodes = {};
for (const cord of CORDS) {
  const pathBase = el('path', { fill: 'none', stroke: cord.dark, 'stroke-width': 11.5, 'stroke-linecap': 'round' }, cordLayer);
  const pathCore = el('path', { fill: 'none', stroke: cord.color, 'stroke-width': 8.2, 'stroke-linecap': 'round' }, cordLayer);
  const pathBraid = el('path', { fill: 'none', stroke: cord.braid, 'stroke-width': 2.2, 'stroke-dasharray': '5 8', 'stroke-linecap': 'round', opacity: 0.72 }, cordLayer);

  const mkPlug = (end) => {
    const g = el('g', { class: 'cord-handle', 'data-cord': cord.id, 'data-end': end }, plugLayer);
    el('circle', { r: 15.5, fill: '#121318', stroke: 'rgba(255,255,255,0.22)', 'stroke-width': 1 }, g);
    el('circle', { r: 11.5, fill: cord.color }, g);
    el('circle', { r: 6.2, fill: cord.dark }, g);
    el('circle', { r: 2.8, fill: '#f4f1ea', opacity: 0.85, cx: -1.8, cy: -1.8 }, g);
    return g;
  };

  cordNodes[cord.id] = {
    pathBase,
    pathCore,
    pathBraid,
    plugA: mkPlug('a'),
    plugB: mkPlug('b'),
  };
}

// Images for monitors
const imgDunes = new Image();
imgDunes.src = '/assets/abstract-05.jpg';
const imgArcs = new Image();
imgArcs.src = '/assets/abstract-02.jpg';

const imagesReady = Promise.all([
  new Promise((res) => (imgDunes.onload = res)),
  new Promise((res) => (imgArcs.onload = res)),
]);

// Reusable noise strip canvas for analog snow
const noiseCanvas = document.createElement('canvas');
noiseCanvas.width = 240;
noiseCanvas.height = 135;
const noiseCtx = noiseCanvas.getContext('2d');
const noiseData = noiseCtx.createImageData(240, 135);

function fillNoise(seed, alpha = 1) {
  let s = seed | 0;
  const d = noiseData.data;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1664525 + 1013904223) | 0;
    const v = (s >>> 24) & 255;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = Math.round(v * alpha * 0.65);
  }
  noiseCtx.putImageData(noiseData, 0, 0);
}

// State
const proxy = { p: 0 };
let userOverride = null; // { orange: { ax, ay, bx, by, fromId, toId }, ... }
let activeDrag = null;
let rafTime = 0;
let lastRenderedP = -1;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function getCordEndpoints(p) {
  if (userOverride) return userOverride;

  const out = {};
  for (const cord of CORDS) {
    const s0 = ROUTE_STATES.standby[cord.id];
    const s1 = ROUTE_STATES.fault[cord.id];
    const s2 = ROUTE_STATES.locked[cord.id];

    let ax, ay, bx, by;
    if (p <= 0.5) {
      const t = easeInOut(p / 0.5);
      // Slight arc lift when cables re-plug
      const lift = Math.sin(t * Math.PI) * 28;
      ax = lerp(s0.ax, s1.ax, t);
      ay = lerp(s0.ay, s1.ay, t) - lift;
      bx = lerp(s0.bx, s1.bx, t);
      by = lerp(s0.by, s1.by, t) + lift * 0.6;
    } else {
      const t = easeInOut((p - 0.5) / 0.5);
      const lift = Math.sin(t * Math.PI) * 26;
      ax = lerp(s1.ax, s2.ax, t);
      ay = lerp(s1.ay, s2.ay, t) - lift;
      bx = lerp(s1.bx, s2.bx, t);
      by = lerp(s1.by, s2.by, t) + lift * 0.55;
    }
    out[cord.id] = { ax, ay, bx, by };
  }
  return out;
}

function cordPath(ax, ay, bx, by, index) {
  const dx = bx - ax;
  const dist = Math.hypot(dx, by - ay);
  // Keep vertical genlock cords slightly arched inside the central channel
  // and keep fault cross-patch cords clear of the bottom silkscreen row (y = 201).
  if (Math.abs(dx) < 8) {
    const bow = index === 1 ? 18 : -18;
    const midY = (ay + by) * 0.5;
    return `M ${ax.toFixed(1)} ${ay.toFixed(1)} C ${(ax + bow).toFixed(1)} ${(ay + 18).toFixed(1)}, ${(bx + bow).toFixed(1)} ${(midY + 8).toFixed(1)}, ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const sag = Math.min(34, 14 + dist * 0.045);
  const c1x = ax + dx * 0.28;
  const c1y = Math.max(ay, by) + sag * 0.85;
  const c2x = bx - dx * 0.28;
  const c2y = Math.max(ay, by) + sag * 0.55;
  return `M ${ax.toFixed(1)} ${ay.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${bx.toFixed(1)} ${by.toFixed(1)}`;
}

// Compute routing quality metric from either scroll progress or live dragged jacks
function evaluateSignal(p) {
  if (!userOverride) {
    // 0 -> standby, 0.5 -> max fault, 1.0 -> clean genlock
    const faultWeight = Math.exp(-Math.pow((p - 0.5) / 0.26, 2));
    const lockWeight = Math.max(0, Math.min(1, (p - 0.62) / 0.34));
    const standbyWeight = Math.max(0, 1 - faultWeight - lockWeight);
    return {
      mode: lockWeight > 0.6 ? 'locked' : faultWeight > 0.45 ? 'fault' : 'standby',
      faultWeight,
      lockWeight,
      standbyWeight,
      snrDb: Math.round(lerp(-42, -18, faultWeight) * (1 - lockWeight) + 64 * lockWeight),
    };
  }
  const o = userOverride.orange;
  const c = userOverride.cobalt;
  const t = userOverride.teal;
  const goodA = (o.fromId === 'CAM1' && o.toId === 'PGM') || (o.fromId === 'PGM' && o.toId === 'CAM1');
  const goodB = (c.fromId === 'CAM2' && c.toId === 'PRV') || (c.fromId === 'PRV' && c.toId === 'CAM2');
  const goodT = (t.fromId === 'GENL' && t.toId === 'REF') || (t.fromId === 'REF' && t.toId === 'GENL');
  const score = (goodA ? 1 : 0) + (goodB ? 1 : 0) + (goodT ? 1 : 0);
  if (score === 3) return { mode: 'locked', faultWeight: 0, lockWeight: 1, standbyWeight: 0, snrDb: 64 };
  if (score === 0) return { mode: 'standby', faultWeight: 0.15, lockWeight: 0, standbyWeight: 0.85, snrDb: -40 };
  return { mode: 'fault', faultWeight: 0.92, lockWeight: 0.08 * score, standbyWeight: 0, snrDb: -22 + score * 12 };
}

function resizeMonitors() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  for (const canvas of [monACanvas, monBCanvas]) {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = Math.max(240, Math.round(rect.width * dpr));
    canvas.height = Math.max(135, Math.round(rect.height * dpr));
  }
}

function drawCover(ctx, img, w, h, ox = 0, oy = 0, scale = 1) {
  if (!img.naturalWidth) return;
  const ir = img.naturalWidth / img.naturalHeight;
  const cr = w / h;
  let dw = w;
  let dh = h;
  if (ir > cr) {
    dh = h * scale;
    dw = dh * ir;
  } else {
    dw = w * scale;
    dh = dw / ir;
  }
  ctx.drawImage(img, (w - dw) / 2 + ox, (h - dh) / 2 + oy, dw, dh);
}

function drawColorBars(ctx, w, h, alpha = 1) {
  const bars = ['#c4beb2', '#c8a832', '#3aa8a8', '#3da65a', '#9c4e98', '#b83c32', '#324eb8'];
  const bw = w / bars.length;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < bars.length; i++) {
    ctx.fillStyle = bars[i];
    ctx.fillRect(i * bw, 0, Math.ceil(bw) + 1, h * 0.72);
  }
  ctx.fillStyle = '#181b22';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  const sub = ['#0d1838', '#e8e4da', '#241838', '#15181e'];
  for (let i = 0; i < sub.length; i++) {
    ctx.fillStyle = sub[i];
    ctx.fillRect(i * (w / 4), h * 0.72, w / 4 + 1, h * 0.14);
  }
  ctx.restore();
}

function drawScanlines(ctx, w, h, opacity = 0.22) {
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${opacity})`;
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
  ctx.restore();
}

function drawSafeFrame(ctx, w, h, color, label, timecode, showCross = true) {
  ctx.save();
  const mx = w * 0.08;
  const my = h * 0.1;
  const L = 18;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  // Corners
  const corners = [
    [mx, my, 1, 1],
    [w - mx, my, -1, 1],
    [mx, h - my, 1, -1],
    [w - mx, h - my, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * L);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * L, cy);
    ctx.stroke();
  }
  // Center cross (hidden behind standby slate card so it never strikes through type)
  if (showCross) {
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 10, h / 2);
    ctx.lineTo(w / 2 + 10, h / 2);
    ctx.moveTo(w / 2, h / 2 - 10);
    ctx.lineTo(w / 2, h / 2 + 10);
    ctx.stroke();
  }

  // HUD pill
  ctx.globalAlpha = 1;
  ctx.font = '700 12px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(10,11,14,0.78)';
  ctx.fillRect(mx + 6, my + 6, 126, 22);
  ctx.fillStyle = color;
  ctx.fillText(label, mx + 14, my + 21);

  if (timecode) {
    ctx.fillStyle = 'rgba(10,11,14,0.78)';
    ctx.fillRect(w - mx - 118, h - my - 28, 112, 22);
    ctx.fillStyle = '#f4f1ea';
    ctx.fillText(timecode, w - mx - 110, h - my - 13);
  }
  ctx.restore();
}

function renderMonitors(sig, t) {
  const { faultWeight, lockWeight, standbyWeight } = sig;

  // --- MON A: PROGRAM ---
  const wA = monACanvas.width;
  const hA = monACanvas.height;
  monACtx.fillStyle = '#07080a';
  monACtx.fillRect(0, 0, wA, hA);

  if (standbyWeight > 0.15) {
    drawColorBars(monACtx, wA, hA, 0.85 * standbyWeight);
    drawScanlines(monACtx, wA, hA, 0.25);
    // Warm editorial slate card center
    if (standbyWeight > 0.45) {
      monACtx.save();
      monACtx.fillStyle = 'rgba(12, 13, 17, 0.86)';
      monACtx.fillRect(wA * 0.24, hA * 0.36, wA * 0.52, hA * 0.28);
      monACtx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      monACtx.lineWidth = 2;
      monACtx.strokeRect(wA * 0.24, hA * 0.36, wA * 0.52, hA * 0.28);
      monACtx.fillStyle = '#f4f1ea';
      monACtx.textAlign = 'center';
      monACtx.font = `700 ${Math.round(hA * 0.085)}px "Mona Sans Var", sans-serif`;
      monACtx.fillText('NO INPUT ROUTED', wA / 2, hA * 0.49);
      monACtx.fillStyle = '#f59e0b';
      monACtx.font = `600 ${Math.round(hA * 0.042)}px "Inter Var", sans-serif`;
      monACtx.fillText('PATCH CAM 1 → PGM IN', wA / 2, hA * 0.58);
      monACtx.restore();
    }
  }

  // Draw dunes plate when fault or locked
  const imgAlpha = Math.max(0, 1 - standbyWeight * 0.92);
  if (imgAlpha > 0.02 && imgDunes.naturalWidth) {
    monACtx.save();
    monACtx.globalAlpha = imgAlpha;
    if (faultWeight > 0.15) {
      // Mis-patched noisy feed: horizontal slices tearing + RGB offset
      const slices = 18;
      const sh = hA / slices;
      for (let i = 0; i < slices; i++) {
        const tear = Math.sin(i * 2.1 + t * 5.0) * Math.cos(i * 0.7 - t * 2.4);
        const shift = tear * wA * 0.095 * faultWeight;
        monACtx.save();
        monACtx.beginPath();
        monACtx.rect(0, i * sh, wA, sh + 1);
        monACtx.clip();
        drawCover(monACtx, imgDunes, wA, hA, shift, Math.sin(t * 2.2) * 14 * faultWeight, 1.08);
        monACtx.restore();
      }
      // Chromatic ghost pass
      monACtx.globalCompositeOperation = 'screen';
      monACtx.globalAlpha = 0.34 * faultWeight;
      drawCover(monACtx, imgDunes, wA, hA, 16 * faultWeight, -4 * faultWeight, 1.06);
      monACtx.fillStyle = `rgba(239, 68, 68, ${0.18 * faultWeight})`;
      monACtx.fillRect(0, 0, wA, hA);
      monACtx.globalCompositeOperation = 'source-over';
      // Rolling sync hum bar
      const barY = ((t * 95) % (hA + 60)) - 30;
      const grad = monACtx.createLinearGradient(0, barY - 26, 0, barY + 26);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, `rgba(248, 240, 224, ${0.42 * faultWeight})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      monACtx.fillStyle = grad;
      monACtx.fillRect(0, barY - 26, wA, 52);
      // Analog static snow
      fillNoise(Math.floor(t * 24) + 17, faultWeight);
      monACtx.globalAlpha = 0.42 * faultWeight;
      monACtx.drawImage(noiseCanvas, 0, 0, wA, hA);
    } else {
      drawCover(monACtx, imgDunes, wA, hA, 0, 0, 1.0);
    }
    monACtx.restore();
    drawScanlines(monACtx, wA, hA, 0.08 + faultWeight * 0.24);
  }

  if (lockWeight > 0.65) {
    drawSafeFrame(monACtx, wA, hA, '#4ade80', 'PGM · LOCKED', '01:14:22:08', true);
  } else if (faultWeight > 0.45) {
    drawSafeFrame(monACtx, wA, hA, '#f87171', 'SYNC FAULT', 'ERR · H-LOCK', true);
  } else {
    drawSafeFrame(monACtx, wA, hA, '#fbbf24', 'STANDBY', '00:00:00:00', false);
  }

  // --- MON B: PREVIEW / SCOPE ---
  const wB = monBCanvas.width;
  const hB = monBCanvas.height;
  monBCtx.fillStyle = '#07090b';
  monBCtx.fillRect(0, 0, wB, hB);

  if (imgArcs.naturalWidth) {
    monBCtx.save();
    if (standbyWeight > 0.5) {
      monBCtx.globalAlpha = 0.14;
      drawCover(monBCtx, imgArcs, wB, hB, 0, 0, 1.0);
    } else if (faultWeight > 0.15) {
      monBCtx.globalAlpha = 0.62;
      const slices = 14;
      const sh = hB / slices;
      for (let i = 0; i < slices; i++) {
        const shift = Math.cos(i * 1.7 + t * 4.2) * wB * 0.08 * faultWeight;
        monBCtx.save();
        monBCtx.beginPath();
        monBCtx.rect(0, i * sh, wB, sh + 1);
        monBCtx.clip();
        drawCover(monBCtx, imgArcs, wB, hB, shift, ((t * 50) % hB) * 0.18 * faultWeight, 1.12);
        monBCtx.restore();
      }
      monBCtx.fillStyle = `rgba(18, 22, 28, ${0.42})`;
      monBCtx.fillRect(0, 0, wB, hB);
    } else {
      monBCtx.globalAlpha = 0.94;
      drawCover(monBCtx, imgArcs, wB, hB, 0, 0, 1.0);
      // Slight bottom dark band so scope trace reads crisply
      const g = monBCtx.createLinearGradient(0, hB * 0.45, 0, hB);
      g.addColorStop(0, 'rgba(6,8,10,0.0)');
      g.addColorStop(1, 'rgba(6,8,10,0.72)');
      monBCtx.fillStyle = g;
      monBCtx.fillRect(0, 0, wB, hB);
    }
    monBCtx.restore();
  }

  // Phosphor waveform monitor overlay
  const scopeColor = lockWeight > 0.6 ? '#4ade80' : faultWeight > 0.45 ? '#f87171' : '#f59e0b';
  monBCtx.save();
  // Graticule lines
  const gx = wB * 0.08;
  const gy = hB * 0.56;
  const gw = wB * 0.84;
  const gh = hB * 0.34;
  monBCtx.fillStyle = 'rgba(7, 9, 12, 0.56)';
  monBCtx.fillRect(gx, gy, gw, gh);
  monBCtx.strokeStyle = 'rgba(244, 241, 234, 0.18)';
  monBCtx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const yy = gy + (gh / 4) * i;
    monBCtx.beginPath();
    monBCtx.moveTo(gx, yy);
    monBCtx.lineTo(gx + gw, yy);
    monBCtx.stroke();
  }
  monBCtx.font = '600 10px "Inter Var", sans-serif';
  monBCtx.fillStyle = 'rgba(244, 241, 234, 0.55)';
  monBCtx.fillText('100 IRE', gx + 6, gy + 11);
  monBCtx.fillText('0 IRE', gx + 6, gy + gh - 5);

  // Waveform trace
  monBCtx.strokeStyle = scopeColor;
  monBCtx.lineWidth = 2;
  monBCtx.beginPath();
  const samples = 96;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const x = gx + u * gw;
    let yVal;
    if (standbyWeight > 0.5) {
      yVal = 0.78 + Math.sin(u * 26 + t * 1.4) * 0.025;
    } else if (faultWeight > 0.45) {
      const spike = Math.sin(u * 48 + t * 9) * 0.28 + Math.cos(u * 13 - t * 5) * 0.18;
      yVal = Math.max(0.06, Math.min(0.95, 0.48 + spike));
    } else {
      yVal = 0.46 + Math.sin(u * Math.PI * 3) * 0.18 + Math.sin(u * 16 + t * 0.8) * 0.06;
    }
    const y = gy + yVal * gh;
    if (i === 0) monBCtx.moveTo(x, y);
    else monBCtx.lineTo(x, y);
  }
  monBCtx.stroke();
  monBCtx.restore();

  drawScanlines(monBCtx, wB, hB, 0.12);
  drawSafeFrame(
    monBCtx,
    wB,
    hB,
    scopeColor,
    lockWeight > 0.6 ? 'PRV · GENLOCK' : faultWeight > 0.45 ? 'PHASE ERROR' : 'SCOPE · IDLE',
    lockWeight > 0.6 ? '75 Ω TERM' : faultWeight > 0.45 ? 'UNTERM' : 'OPEN BUS'
  );
}

function updateUI(sig, endpoints) {
  const { mode, snrDb } = sig;
  const color = mode === 'locked' ? '#22c55e' : mode === 'fault' ? '#ef4444' : '#f59e0b';
  tallyDot.style.background = color;
  tallyDot.style.boxShadow = `0 0 10px ${color}`;
  ledA.style.background = color;
  ledA.style.boxShadow = `0 0 8px ${color}`;
  ledB.style.background = color;
  ledB.style.boxShadow = `0 0 8px ${color}`;

  snrChip.textContent = `SNR ${snrDb >= 0 ? '+' : ''}${snrDb} dB`;
  if (mode === 'locked') {
    stateLabel.textContent = 'Genlock · Clean Plate';
    metaA.textContent = 'CAM 1 → PGM IN · +64 dB';
    metaB.textContent = 'CAM 2 → PRV · REF LOCKED';
  } else if (mode === 'fault') {
    stateLabel.textContent = 'Sync Fault · Wrong Patch';
    metaA.textContent = 'KEYER CROSS-MOD · TEARING';
    metaB.textContent = 'OFF-PHASE NOISE · UNLOCKED';
  } else {
    stateLabel.textContent = 'Standby · Open Bus';
    metaA.textContent = 'BARS · NO INPUT';
    metaB.textContent = 'REF UNLOCKED';
  }

  pills.forEach((pill, i) => {
    const active = (i === 0 && mode === 'standby') || (i === 1 && mode === 'fault') || (i === 2 && mode === 'locked');
    pill.classList.toggle('active', active);
  });

  // Update jack halo rings
  for (const jack of ALL_JACKS) {
    const ring = jackLayer.querySelector(`[data-ring="${jack.id}"]`);
    if (ring) {
      ring.setAttribute('stroke', 'transparent');
      ring.removeAttribute('filter');
    }
  }
  const activeColor = mode === 'locked' ? '#22c55e' : mode === 'fault' ? '#ef4444' : '#f59e0b';
  const activeFilter = mode === 'locked' ? 'url(#glow-green)' : 'url(#glow-red)';
  for (const cord of CORDS) {
    const ep = endpoints[cord.id];
    for (const jack of ALL_JACKS) {
      const da = Math.hypot(ep.ax - jack.x, ep.ay - jack.y);
      const db = Math.hypot(ep.bx - jack.x, ep.by - jack.y);
      if (da < 10 || db < 10) {
        const ring = jackLayer.querySelector(`[data-ring="${jack.id}"]`);
        if (ring) {
          ring.setAttribute('stroke', activeColor);
          if (mode !== 'standby') ring.setAttribute('filter', activeFilter);
        }
      }
    }
  }

  // Update braided cables & plugs
  CORDS.forEach((cord, idx) => {
    const ep = endpoints[cord.id];
    const d = cordPath(ep.ax, ep.ay, ep.bx, ep.by, idx);
    const node = cordNodes[cord.id];
    node.pathBase.setAttribute('d', d);
    node.pathCore.setAttribute('d', d);
    node.pathBraid.setAttribute('d', d);
    node.plugA.setAttribute('transform', `translate(${ep.ax.toFixed(1)}, ${ep.ay.toFixed(1)})`);
    node.plugB.setAttribute('transform', `translate(${ep.bx.toFixed(1)}, ${ep.by.toFixed(1)})`);
  });
}

function render(p) {
  const endpoints = getCordEndpoints(p);
  const sig = evaluateSignal(p);
  updateUI(sig, endpoints);
  renderMonitors(sig, rafTime);
  lastRenderedP = p;
}

// Interactive pointer drag on patch plug ends
function svgPoint(evt) {
  const pt = svg.createSVGPoint();
  pt.x = evt.clientX;
  pt.y = evt.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}

function findNearestJack(x, y, maxDist = 42) {
  let best = null;
  let bestD = maxDist;
  for (const j of ALL_JACKS) {
    const d = Math.hypot(x - j.x, y - j.y);
    if (d < bestD) {
      bestD = d;
      best = j;
    }
  }
  return best;
}

plugLayer.addEventListener('pointerdown', (e) => {
  const handle = e.target.closest('.cord-handle');
  if (!handle) return;
  e.preventDefault();
  const cordId = handle.getAttribute('data-cord');
  const end = handle.getAttribute('data-end');
  if (!userOverride) {
    const snap = getCordEndpoints(proxy.p);
    userOverride = {};
    for (const c of CORDS) {
      const ep = snap[c.id];
      const ja = findNearestJack(ep.ax, ep.ay, 28);
      const jb = findNearestJack(ep.bx, ep.by, 28);
      userOverride[c.id] = {
        ax: ep.ax,
        ay: ep.ay,
        bx: ep.bx,
        by: ep.by,
        fromId: ja?.id ?? null,
        toId: jb?.id ?? null,
      };
    }
  }
  activeDrag = { cordId, end };
  handle.setPointerCapture(e.pointerId);
});

window.addEventListener('pointermove', (e) => {
  if (!activeDrag || !userOverride) return;
  const pt = svgPoint(e);
  const state = userOverride[activeDrag.cordId];
  const x = Math.max(24, Math.min(1096, pt.x));
  const y = Math.max(24, Math.min(204, pt.y));
  if (activeDrag.end === 'a') {
    state.ax = x;
    state.ay = y;
  } else {
    state.bx = x;
    state.by = y;
  }
  render(proxy.p);
});

window.addEventListener('pointerup', () => {
  if (!activeDrag || !userOverride) return;
  const state = userOverride[activeDrag.cordId];
  if (activeDrag.end === 'a') {
    const j = findNearestJack(state.ax, state.ay, 48);
    if (j) {
      state.ax = j.x;
      state.ay = j.y;
      state.fromId = j.id;
    }
  } else {
    const j = findNearestJack(state.bx, state.by, 48);
    if (j) {
      state.bx = j.x;
      state.by = j.y;
      state.toId = j.id;
    }
  }
  activeDrag = null;
  render(proxy.p);
});

// Clear manual drag override when user scrolls back through choreography
window.addEventListener(
  'scroll',
  () => {
    if (userOverride && !activeDrag) userOverride = null;
  },
  { passive: true }
);

resizeMonitors();
window.addEventListener('resize', () => {
  resizeMonitors();
  render(proxy.p);
});

imagesReady.then(() => {
  render(0);

  if (reducedMotion) {
    window.addEventListener('scroll', () => {
      const max = Math.max(1, document.scrollingElement.scrollHeight - innerHeight);
      proxy.p = Math.min(1, Math.max(0, window.scrollY / max));
      render(proxy.p);
    });
    return;
  }

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.55,
    },
    onUpdate: () => {
      rafTime += 0.045;
      render(proxy.p);
    },
  });

  // Gentle live signal shimmer only when paused near fault/standby
  gsap.ticker.add((_, dt) => {
    if (Math.abs(proxy.p - lastRenderedP) > 0.0005) {
      rafTime += dt * 0.001;
      render(proxy.p);
    }
  });
});
