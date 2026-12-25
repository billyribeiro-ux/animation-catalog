import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.55,
  specklesPerZone: 120,
  backgroundCpm: 18,
};

// Five hotspots seated on organic sector intersections (clear of corners/HUD)
const HOTSPOTS = [
  { id: 'Z-01', x: 0.34, y: 0.36, radius: 118, cpm: 2840, uSv: '8.4', revealAt: 0.28 },
  { id: 'Z-02', x: 0.64, y: 0.28, radius: 98, cpm: 1620, uSv: '4.7', revealAt: 0.58 },
  { id: 'Z-03', x: 0.55, y: 0.56, radius: 92, cpm: 1180, uSv: '3.5', revealAt: 0.68 },
  { id: 'Z-04', x: 0.25, y: 0.58, radius: 78, cpm: 690, uSv: '2.0', revealAt: 0.78 },
  { id: 'Z-05', x: 0.79, y: 0.54, radius: 72, cpm: 430, uSv: '1.2', revealAt: 0.86 },
];

// Deterministic PRNG for speckled particles
function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pre-generate particle clouds once (zero allocation in frame loop)
const zoneClouds = HOTSPOTS.map((h, zIdx) => {
  const rng = mulberry32(1409 + zIdx * 97);
  const pts = [];
  for (let i = 0; i < CONFIG.specklesPerZone; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = Math.pow(rng(), 0.68); // denser toward core
    const size = 1.6 + rng() * 4.4 * (1 - dist * 0.5);
    const kind = dist < 0.35 ? 0 : dist < 0.7 ? 1 : 2;
    pts.push({
      dx: Math.cos(angle) * dist,
      dy: Math.sin(angle) * dist,
      size,
      kind,
      alpha: 0.45 + rng() * 0.55,
    });
  }
  return pts;
});

// Pre-bake offscreen glow sprite once (no createRadialGradient in draw loop!)
const glowSprite = document.createElement('canvas');
glowSprite.width = 256;
glowSprite.height = 256;
{
  const gctx = glowSprite.getContext('2d');
  const grad = gctx.createRadialGradient(128, 128, 4, 128, 128, 124);
  grad.addColorStop(0, 'rgba(255, 224, 165, 0.85)');
  grad.addColorStop(0.22, 'rgba(255, 56, 66, 0.68)');
  grad.addColorStop(0.55, 'rgba(205, 24, 42, 0.28)');
  grad.addColorStop(1, 'rgba(120, 0, 12, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 256, 256);
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}, text) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (text !== undefined) n.textContent = text;
  return n;
}

// Build subtle architectural survey grid
const gridGroup = document.getElementById('survey-grid');
const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
for (let i = 1; i < 6; i++) {
  const x = (i / 6) * 1280;
  gridGroup.appendChild(
    svgEl('line', {
      x1: x,
      y1: 0,
      x2: x,
      y2: 720,
      stroke: 'rgba(244,241,234,0.09)',
      'stroke-width': 1,
      'stroke-dasharray': '4 8',
    })
  );
  gridGroup.appendChild(
    svgEl(
      'text',
      {
        x: x - 106,
        y: 696,
        fill: 'rgba(244,241,234,0.22)',
        'font-family': 'var(--sans)',
        'font-size': 10,
        'letter-spacing': 1.5,
      },
      cols[i - 1]
    )
  );
}
for (let j = 1; j < 4; j++) {
  const y = (j / 4) * 720;
  gridGroup.appendChild(
    svgEl('line', {
      x1: 0,
      y1: y,
      x2: 1280,
      y2: y,
      stroke: 'rgba(244,241,234,0.09)',
      'stroke-width': 1,
      'stroke-dasharray': '4 8',
    })
  );
}

// Build SVG iso-contour + stamp badge for each hotspot
const stampsLayer = document.getElementById('stamps-layer');
const hotspotEls = HOTSPOTS.map((h) => {
  const cx = h.x * 1280;
  const cy = h.y * 720;
  const g = svgEl('g', { opacity: '0' });

  const rOuter = svgEl('circle', {
    cx,
    cy,
    r: h.radius * 0.92,
    fill: 'none',
    stroke: 'rgba(255,76,84,0.68)',
    'stroke-width': 1.3,
    'stroke-dasharray': '7 6',
  });
  const rInner = svgEl('circle', {
    cx,
    cy,
    r: h.radius * 0.48,
    fill: 'none',
    stroke: 'rgba(255,190,115,0.78)',
    'stroke-width': 1.1,
  });

  // Leader stamp offset cleanly away from center & wand head
  const ox = h.x > 0.66 ? -144 : 62;
  const oy = h.y < 0.34 ? 54 : -48;
  const bx = cx + ox;
  const by = cy + oy;
  const anchorX = ox < 0 ? bx + 108 : bx;
  const anchorY = by + 16;
  const edgeDirX = anchorX - cx;
  const edgeDirY = anchorY - cy;
  const edgeDist = Math.hypot(edgeDirX, edgeDirY) || 1;
  const startR = Math.min(h.radius * 0.48, edgeDist - 4);

  const leader = svgEl('line', {
    x1: (cx + (edgeDirX / edgeDist) * startR).toFixed(1),
    y1: (cy + (edgeDirY / edgeDist) * startR).toFixed(1),
    x2: anchorX.toFixed(1),
    y2: anchorY.toFixed(1),
    stroke: 'rgba(255,157,59,0.82)',
    'stroke-width': 1.1,
  });

  const rect = svgEl('rect', {
    x: bx,
    y: by,
    width: 108,
    height: 32,
    fill: 'rgba(18,10,12,0.88)',
    stroke: '#ff4c54',
    'stroke-width': 1.1,
  });

  const txtTop = svgEl(
    'text',
    {
      x: bx + 8,
      y: by + 13,
      fill: '#ff9d3b',
      'font-family': 'var(--sans)',
      'font-size': 9,
      'font-weight': 700,
      'letter-spacing': 1.1,
    },
    `${h.id} · ${h.uSv} µSv/h`
  );
  const txtVal = svgEl(
    'text',
    {
      x: bx + 8,
      y: by + 26,
      fill: '#fff3e8',
      'font-family': 'var(--sans)',
      'font-size': 11,
      'font-weight': 700,
      'letter-spacing': 0.5,
    },
    `${h.cpm.toLocaleString('en-US')} CPM`
  );

  g.append(rOuter, rInner, leader, rect, txtTop, txtVal);
  stampsLayer.appendChild(g);
  return { g, rOuter };
});

const canvas = document.getElementById('hotspot-canvas');
const ctx = canvas.getContext('2d');
const waveCanvas = document.getElementById('wave-canvas');
const wctx = waveCanvas.getContext('2d');

const dom = {
  wand: document.getElementById('geiger-wand'),
  wandCable: document.getElementById('wand-cable'),
  wandCableHi: document.getElementById('wand-cable-hi'),
  wandLed: document.getElementById('wand-led'),
  wandPulse: document.getElementById('wand-pulse'),
  probeBadge: document.getElementById('probe-badge'),
  probeBadgeText: document.getElementById('probe-badge-text'),
  badgeDot: document.getElementById('badge-dot'),
  badgeText: document.getElementById('badge-text'),
  clickLamp: document.getElementById('click-lamp'),
  cpmVal: document.getElementById('cpm-val'),
  doseVal: document.getElementById('dose-val'),
  kicker: document.getElementById('kicker'),
  desc: document.getElementById('desc'),
  zonesCount: document.getElementById('zones-count'),
};

let vw = window.innerWidth;
let vh = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}

const state = {
  t: 0,
  pointerActive: false,
  pointerX: 0.14,
  pointerY: 0.5,
  activeStage: -1,
};

const STAGES = [
  {
    badge: 'SECTOR 04 · BASELINE QUIET',
    dot: '#8ee09e',
    kicker: 'Survey Pass 01 · Background',
    desc: 'Baseline plate prior to pancake-probe sweep. Scroll or move pointer to inspect sector counts.',
  },
  {
    badge: 'ACTIVE ALERT · HOTSPOT Z-01',
    dot: '#ff9d3b',
    kicker: 'Survey Pass 02 · Peak Reading',
    desc: 'Probe detects elevated emission directly over Z-01, driving click rate and speckled bloom.',
  },
  {
    badge: 'MAP COMPLETE · 5 ZONES FLAGGED',
    dot: '#ff3842',
    kicker: 'Survey Pass 03 · Contamination Map',
    desc: 'All five sectors stamped with iso-contour rings and calibrated counts per minute.',
  },
];

function clamp01(v) {
  return Math.min(Math.max(v, 0), 1);
}

// Compute wand position in normalized coords from scroll t
function scriptedWandPos(t) {
  if (t <= 0.5) {
    // Smooth sweep from left margin directly onto Hotspot Z-01 (0.34, 0.36)
    const p = t / 0.5;
    const ease = p * p * (3 - 2 * p);
    return {
      x: 0.12 + (0.34 - 0.12) * ease,
      y: 0.48 + (0.36 - 0.48) * ease,
    };
  }
  // Sweep across Z-02 -> Z-03 -> right park
  const p = (t - 0.5) / 0.5;
  const ease = p * p * (3 - 2 * p);
  return {
    x: 0.34 + (0.91 - 0.34) * ease,
    y: 0.36 + Math.sin(p * Math.PI) * 0.10 + (0.37 - 0.36) * ease,
  };
}

function drawWaveform(cpm) {
  const w = waveCanvas.width;
  const h = waveCanvas.height;
  wctx.clearRect(0, 0, w, h);

  const norm = clamp01((cpm - 18) / 2822);
  const bars = 38;
  const step = w / bars;
  const color = norm > 0.65 ? '#ff3842' : norm > 0.25 ? '#ff9d3b' : '#8ee09e';
  wctx.fillStyle = color;

  const seed = Math.floor(state.t * 100) + 1;
  for (let i = 0; i < bars; i++) {
    const spike = Math.abs(Math.sin((i + seed) * 1.9) * Math.cos((i + seed) * 0.7));
    const bh = Math.max(2, (0.14 + norm * 0.86) * spike * (h - 4));
    wctx.fillRect(i * step + 1, h - bh, step - 2.2, bh);
  }
}

function render() {
  const t = state.t;
  ctx.clearRect(0, 0, vw, vh);

  const wandN = state.pointerActive
    ? { x: state.pointerX, y: state.pointerY }
    : scriptedWandPos(t);

  // Measure live CPM at wand position + reveal zones
  let wandCpm = CONFIG.backgroundCpm;
  let flaggedCount = 0;

  for (let i = 0; i < HOTSPOTS.length; i++) {
    const h = HOTSPOTS[i];
    const hx = h.x * vw;
    const hy = h.y * vh;
    const wx = wandN.x * vw;
    const wy = wandN.y * vh;
    const dist = Math.hypot(wx - hx, wy - hy);
    const falloff = Math.exp(-(dist * dist) / (h.radius * h.radius * 0.95));
    wandCpm += h.cpm * falloff;

    // Reveal logic: at t=0 quiet (0), at t=0.5 only Z-01 fully bloomed, at t=1 all 5 bloomed
    let reveal = 0;
    if (i === 0) {
      reveal = clamp01((t - 0.18) / 0.24);
    } else if (t > 0.52) {
      reveal = clamp01((t - h.revealAt + 0.08) / 0.14);
    }
    if (state.pointerActive && falloff > 0.25) {
      reveal = Math.max(reveal, falloff);
    }

    if (reveal > 0.25) flaggedCount++;

    if (reveal > 0.01) {
      // Soft glowing radioactive bloom via pre-baked sprite
      const drawR = h.radius * (1.28 + reveal * 0.22);
      ctx.globalAlpha = reveal * 0.88;
      ctx.drawImage(glowSprite, hx - drawR, hy - drawR, drawR * 2, drawR * 2);

      // Crisp speckled red/amber/cream contamination particles
      const cloud = zoneClouds[i];
      for (let p = 0; p < cloud.length; p++) {
        const pt = cloud[p];
        const px = hx + pt.dx * h.radius * (0.4 + 0.6 * reveal);
        const py = hy + pt.dy * h.radius * (0.4 + 0.6 * reveal);
        ctx.globalAlpha = reveal * pt.alpha;
        ctx.fillStyle = pt.kind === 0 ? '#ffd7b0' : pt.kind === 1 ? '#ff3a45' : '#b81a28';
        ctx.beginPath();
        ctx.arc(px, py, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    hotspotEls[i].g.setAttribute('opacity', reveal.toFixed(3));
  }
  ctx.globalAlpha = 1;

  // Position articulated SVG wand in 1280x720 coordinate space
  const sx = wandN.x * 1280;
  const sy = wandN.y * 720;
  dom.wand.setAttribute('transform', `translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`);

  // Coiled cable flowing gently from probe handle off right/bottom edge
  const endX = sx + 120;
  const endY = sy + 64;
  const cPath = `M ${endX.toFixed(1)} ${endY.toFixed(1)} C ${(endX + 120).toFixed(1)} ${(endY + 75).toFixed(1)}, 1160 720, 1280 715`;
  dom.wandCable.setAttribute('d', cPath);
  dom.wandCableHi.setAttribute('d', cPath);

  const clampedCpm = Math.round(wandCpm);
  const uSv = (clampedCpm / 338).toFixed(2);
  dom.cpmVal.textContent = String(clampedCpm).padStart(3, '0');
  dom.doseVal.textContent = `${uSv} µSv/h`;
  dom.zonesCount.textContent = `${flaggedCount} / ${HOTSPOTS.length} Hotspots Flagged`;

  const hotLevel = clamp01((clampedCpm - 60) / 1800);
  const ledColor = hotLevel > 0.55 ? '#ff3842' : hotLevel > 0.18 ? '#ff9d3b' : '#46464a';
  dom.wandLed.setAttribute('fill', ledColor);
  dom.clickLamp.style.background = hotLevel > 0.2 ? ledColor : '#3a3a3e';
  dom.clickLamp.style.boxShadow = hotLevel > 0.2 ? `0 0 10px ${ledColor}` : 'none';
  dom.wandPulse.setAttribute('opacity', (hotLevel * 0.85).toFixed(3));
  dom.wandPulse.setAttribute('r', (38 + hotLevel * 22).toFixed(1));

  // Show live reading badge directly on the wand when elevated
  const showBadge = hotLevel > 0.16 && t < 0.92;
  dom.probeBadge.setAttribute('opacity', showBadge ? '1' : '0');
  dom.probeBadgeText.textContent = `${clampedCpm.toLocaleString('en-US')} CPM`;

  drawWaveform(clampedCpm);

  const stageIdx = t >= 0.72 ? 2 : t >= 0.28 ? 1 : 0;
  if (stageIdx !== state.activeStage) {
    state.activeStage = stageIdx;
    const s = STAGES[stageIdx];
    dom.badgeText.textContent = s.badge;
    dom.badgeDot.style.background = s.dot;
    dom.badgeDot.style.boxShadow = `0 0 9px ${s.dot}`;
    dom.kicker.textContent = s.kicker;
    dom.kicker.style.color = s.dot;
    dom.desc.textContent = s.desc;
  }
}

const stageEl = document.getElementById('stage');
stageEl.addEventListener('pointermove', (e) => {
  const rect = stageEl.getBoundingClientRect();
  state.pointerActive = true;
  state.pointerX = clamp01((e.clientX - rect.left) / rect.width);
  state.pointerY = clamp01((e.clientY - rect.top) / rect.height);
  render();
});
stageEl.addEventListener('pointerleave', () => {
  state.pointerActive = false;
  render();
});

window.addEventListener('resize', resize);
resize();

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(state, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: render,
  });
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      state.t = self.progress;
      render();
    },
  });
}
