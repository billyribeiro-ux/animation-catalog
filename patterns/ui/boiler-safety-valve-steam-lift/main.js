import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.55,
  minBar: 0,
  maxBar: 12,
  redBar: 9.0,
  maxLiftPx: 30,
  maxLiftMm: 9.6,
};

const el = {
  gaugeTicks: document.getElementById('gaugeTicks'),
  arcSafe: document.getElementById('arcSafe'),
  arcWarn: document.getElementById('arcWarn'),
  arcRed: document.getElementById('arcRed'),
  setMarker: document.getElementById('setMarker'),
  gaugeNeedle: document.getElementById('gaugeNeedle'),
  valvePoppet: document.getElementById('valvePoppet'),
  valveSpring: document.getElementById('valveSpring'),
  valveSpringSpec: document.getElementById('valveSpringSpec'),
  testLever: document.getElementById('testLever'),
  cavitySteamGroup: document.getElementById('cavitySteamGroup'),
  ventSteamCore: document.getElementById('ventSteamCore'),
  inletSteamGlow: document.getElementById('inletSteamGlow'),
  dangerHaloGauge: document.getElementById('dangerHaloGauge'),
  dangerHaloValve: document.getElementById('dangerHaloValve'),
  deckLampBulb: document.getElementById('deckLampBulb'),
  deckLampGlow: document.getElementById('deckLampGlow'),
  furnaceGlowRect: document.getElementById('furnaceGlowRect'),
  liftMarkerLine: document.getElementById('liftMarkerLine'),
  liftCalloutWrap: document.getElementById('liftCalloutWrap'),
  liftCallout: document.getElementById('liftCallout'),
  barVal: document.getElementById('barVal'),
  liftVal: document.getElementById('liftVal'),
  tempVal: document.getElementById('tempVal'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  railFill: document.getElementById('railFill'),
  lbl0: document.getElementById('lbl0'),
  lbl1: document.getElementById('lbl1'),
  lbl2: document.getElementById('lbl2'),
  canvas: document.getElementById('steamCanvas'),
};

const ctx = el.canvas.getContext('2d');
const CW = 820;
const CH = 620;

// Deterministic PRNG for repeatable volumetric steam puff clusters
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Prebuild deterministic steam puff descriptors
const jetRand = mulberry32(4109);
const JET_PUFFS = Array.from({ length: 42 }, (_, i) => {
  const t = i / 41;
  return {
    t,
    spread: (jetRand() - 0.42) * 1.4,
    driftX: (jetRand() - 0.25) * 95,
    baseR: 15 + jetRand() * 26,
    growR: 28 + jetRand() * 44,
    alpha: 0.34 + jetRand() * 0.46,
    seedPhase: jetRand() * Math.PI * 2,
  };
});

const sideRand = mulberry32(8221);
const SIDE_PUFFS = Array.from({ length: 18 }, (_, i) => ({
  t: i / 17,
  yJitter: (sideRand() - 0.5) * 24,
  r: 10 + sideRand() * 24,
  alpha: 0.28 + sideRand() * 0.38,
}));

const hissRand = mulberry32(1973);
const HISS_WISPS = Array.from({ length: 12 }, (_, i) => ({
  t: i / 11,
  xOff: (hissRand() - 0.5) * 58,
  yOff: hissRand() * 140,
  r: 16 + hissRand() * 28,
  alpha: 0.14 + hissRand() * 0.2,
}));

// Gauge geometry helpers: 0 bar = -215 deg, 12 bar = +35 deg
function barToDeg(bar) {
  return -125 + (bar / CONFIG.maxBar) * 250;
}

function polarToXY(r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [r * Math.cos(rad), r * Math.sin(rad)];
}

function arcPath(r, startBar, endBar) {
  const d0 = barToDeg(startBar);
  const d1 = barToDeg(endBar);
  const [x0, y0] = polarToXY(r, d0);
  const [x1, y1] = polarToXY(r, d1);
  const large = d1 - d0 > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function buildGaugeFace() {
  el.arcSafe.setAttribute('d', arcPath(91, 0, 6.8));
  el.arcWarn.setAttribute('d', arcPath(91, 6.8, 9.0));
  el.arcRed.setAttribute('d', arcPath(90, 9.0, 12.0));
  el.setMarker.setAttribute('transform', `rotate(${barToDeg(CONFIG.redBar).toFixed(2)})`);

  const ns = 'http://www.w3.org/2000/svg';
  for (let i = 0; i <= 24; i++) {
    const val = i * 0.5;
    const deg = barToDeg(val);
    const major = i % 2 === 0;
    const rOut = 97;
    const rIn = major ? 81 : 88;
    const [x0, y0] = polarToXY(rIn, deg);
    const [x1, y1] = polarToXY(rOut, deg);
    const tick = document.createElementNS(ns, 'line');
    tick.setAttribute('x1', x0.toFixed(2));
    tick.setAttribute('y1', y0.toFixed(2));
    tick.setAttribute('x2', x1.toFixed(2));
    tick.setAttribute('y2', y1.toFixed(2));
    tick.setAttribute('stroke', val >= 9 ? '#8f1f18' : '#26231d');
    tick.setAttribute('stroke-width', major ? '2.4' : '1.2');
    el.gaugeTicks.appendChild(tick);

    if (major && i % 4 === 0) {
      const [lx, ly] = polarToXY(67, deg);
      const txt = document.createElementNS(ns, 'text');
      txt.setAttribute('x', lx.toFixed(2));
      txt.setAttribute('y', (ly + 4.5).toFixed(2));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('font-family', 'Mona Sans Var, sans-serif');
      txt.setAttribute('font-size', '14');
      txt.setAttribute('font-weight', '700');
      txt.setAttribute('fill', val >= 9 ? '#a6261d' : '#1e1b16');
      txt.textContent = String(val);
      el.gaugeTicks.appendChild(txt);
    }
  }
}

// Compute realistic spring coil path between fixed upper retainer (266) and moving follower (330 - liftPx)
function updateSpring(liftPx) {
  const yTop = 267;
  const yBot = 330 - liftPx;
  const coils = 7;
  const left = 505;
  const right = 561;
  let d = `M 533 ${yTop.toFixed(1)}`;
  const step = (yBot - yTop) / coils;
  for (let i = 0; i < coils; i++) {
    const ya = yTop + step * (i + 0.25);
    const yb = yTop + step * (i + 0.75);
    const sideA = i % 2 === 0 ? right : left;
    const sideB = i % 2 === 0 ? left : right;
    d += ` L ${sideA} ${ya.toFixed(1)} L ${sideB} ${yb.toFixed(1)}`;
  }
  d += ` L 533 ${yBot.toFixed(1)}`;
  el.valveSpring.setAttribute('d', d);
  el.valveSpringSpec.setAttribute('d', d);
}

// Smooth interpolation helpers
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function stateAt(p) {
  // Pressure curve:
  // 0.0 -> 8.2 bar (climbing toward red band)
  // 0.28 -> peaks at 10.9 bar inside red band
  // 0.50 -> 10.6 bar (deep in red, valve wide open, massive white steam jet)
  // 0.78 -> drops back across 8.0 bar
  // 1.0 -> 5.6 bar (safely reseated below red)
  let bar;
  if (p < 0.35) {
    bar = lerp(8.2, 10.9, smooth(p / 0.35));
  } else if (p < 0.55) {
    bar = lerp(10.9, 10.5, (p - 0.35) / 0.2);
  } else {
    bar = lerp(10.5, 5.6, smooth((p - 0.55) / 0.45));
  }

  // Valve lift (0..1): opens sharply around 0.25..0.42, holds wide around 0.50, reseats by 0.85
  let liftNorm;
  if (p < 0.2) {
    liftNorm = 0;
  } else if (p < 0.42) {
    liftNorm = smooth((p - 0.2) / 0.22);
  } else if (p < 0.62) {
    liftNorm = 1.0 - 0.06 * ((p - 0.42) / 0.2);
  } else if (p < 0.86) {
    liftNorm = lerp(0.94, 0, smooth((p - 0.62) / 0.24));
  } else {
    liftNorm = 0;
  }

  // Residual hiss curls near reseat (0.72..1.0)
  const hissStrength = p < 0.65 ? 0 : p < 0.88 ? lerp(0.85, 0.42, (p - 0.65) / 0.23) : lerp(0.42, 0.24, (p - 0.88) / 0.12);
  // Subtle pre-lift shimmer wisps at 0.0..0.22
  const simmer = p < 0.25 ? lerp(0.18, 0.35, p / 0.25) : 0;

  return { bar, liftNorm, hissStrength, simmer };
}

// Pre-rendered soft radial puff sprites for fast software-safe blitting
function createPuffSprite(size, innerAlpha, coolTint) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, size * 0.04, r, r, r);
  grad.addColorStop(0, `rgba(255, 255, 255, ${innerAlpha})`);
  grad.addColorStop(0.42, `rgba(${coolTint}, ${innerAlpha * 0.72})`);
  grad.addColorStop(0.75, `rgba(205, 220, 232, ${innerAlpha * 0.24})`);
  grad.addColorStop(1, 'rgba(205, 220, 232, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const BRIGHT_PUFF = createPuffSprite(128, 0.92, '240, 246, 252');
const SOFT_PUFF = createPuffSprite(128, 0.56, '218, 230, 240');

function drawSteam(p, liftNorm, hissStrength, simmer) {
  ctx.clearRect(0, 0, CW, CH);

  // Subtle shimmer wisps rising from vent mouth before opening
  if (simmer > 0.01) {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const x = 533 + Math.sin(i * 2.1 + p * 8) * (10 + t * 18);
      const y = 186 - t * 68;
      const r = 16 + t * 24;
      ctx.globalAlpha = simmer * (1 - t * 0.55);
      ctx.drawImage(SOFT_PUFF, x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // Primary vertical volumetric steam jet blasts straight from vent mouth (533, 196)
  if (liftNorm > 0.01) {
    ctx.save();
    // Crisp white jet core cone
    const coreGrad = ctx.createLinearGradient(533, 196, 533, 16);
    coreGrad.addColorStop(0, `rgba(255,255,255,${0.92 * liftNorm})`);
    coreGrad.addColorStop(0.35, `rgba(244,249,255,${0.78 * liftNorm})`);
    coreGrad.addColorStop(0.72, `rgba(220,232,244,${0.32 * liftNorm})`);
    coreGrad.addColorStop(1, 'rgba(210,225,240,0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(498, 196);
    ctx.quadraticCurveTo(474, 110, 412, 16);
    ctx.lineTo(668, 16);
    ctx.quadraticCurveTo(598, 110, 568, 196);
    ctx.closePath();
    ctx.fill();

    // Soft layered velocity plumes emerging from vent rim (no harsh spiky lines)
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.28 * liftNorm})`;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.lineWidth = (9 - Math.abs(i) * 1.4) * liftNorm;
      ctx.beginPath();
      ctx.moveTo(533 + i * 10, 194);
      ctx.quadraticCurveTo(
        533 + i * 20,
        122,
        533 + i * 32 + Math.sin(p * 12 + i) * 5,
        42 + Math.abs(i) * 14
      );
      ctx.stroke();
    }

    // Layered volumetric billow clouds
    for (let i = 0; i < JET_PUFFS.length; i++) {
      const pf = JET_PUFFS[i];
      const y = 192 - pf.t * (172 * (0.45 + 0.55 * liftNorm));
      const coneW = 24 + pf.t * 140 * liftNorm;
      const x = 533 + pf.spread * coneW + pf.driftX * pf.t * 0.42;
      const r = (pf.baseR + pf.growR * pf.t) * (0.55 + 0.55 * liftNorm);
      ctx.globalAlpha = clamp(pf.alpha * liftNorm * (1 - pf.t * 0.38));
      ctx.drawImage(pf.t < 0.48 ? BRIGHT_PUFF : SOFT_PUFF, x - r, y - r, r * 2, r * 2);
    }

    // Side discharge exhaust nozzle plume (628, 334) -> rightward jet
    for (let i = 0; i < SIDE_PUFFS.length; i++) {
      const sp = SIDE_PUFFS[i];
      const x = 632 + sp.t * 158 * liftNorm;
      const y = 330 + sp.yJitter * (0.35 + sp.t * 1.1) - sp.t * 62;
      const r = sp.r * (0.45 + sp.t * 1.05) * liftNorm;
      ctx.globalAlpha = clamp(sp.alpha * liftNorm * (1 - sp.t * 0.48));
      ctx.drawImage(sp.t < 0.4 ? BRIGHT_PUFF : SOFT_PUFF, x - r, y - r, r * 2, r * 2);
    }

    ctx.restore();
  }

  // Soft residual hiss curls after reseating
  if (hissStrength > 0.01) {
    ctx.save();
    for (let i = 0; i < HISS_WISPS.length; i++) {
      const hw = HISS_WISPS[i];
      const x = 533 + hw.xOff + hw.t * 58;
      const y = 186 - hw.yOff * (0.55 + hw.t * 0.55);
      const r = hw.r * (0.7 + hw.t * 0.75);
      ctx.globalAlpha = clamp(hw.alpha * hissStrength * (1 - hw.t * 0.5));
      ctx.drawImage(SOFT_PUFF, x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }
}

function render(progress) {
  const p = clamp(progress);
  const { bar, liftNorm, hissStrength, simmer } = stateAt(p);
  const liftPx = liftNorm * CONFIG.maxLiftPx;
  const liftMm = liftNorm * CONFIG.maxLiftMm;
  const temp = Math.round(112 + bar * 7.2);

  // Bourdon needle
  const deg = barToDeg(bar);
  el.gaugeNeedle.setAttribute('transform', `rotate(${deg.toFixed(2)})`);

  // Valve poppet + spring + weighted lever arm
  el.valvePoppet.setAttribute('transform', `translate(0, ${(-liftPx).toFixed(2)})`);
  updateSpring(liftPx);
  const leverDeg = -liftNorm * 16;
  el.testLever.setAttribute('transform', `translate(606, 266) rotate(${leverDeg.toFixed(2)})`);

  // Lift marker line callout
  const ySeat = 358;
  const yDisc = ySeat - liftPx;
  el.liftMarkerLine.setAttribute('y1', yDisc.toFixed(1));
  el.liftMarkerLine.setAttribute('y2', yDisc.toFixed(1));
  el.liftCalloutWrap.setAttribute('transform', `translate(0, ${(yDisc - 328).toFixed(1)})`);
  el.liftCalloutWrap.setAttribute('opacity', liftNorm > 0.12 ? '1' : '0');
  el.liftCallout.textContent = `LIFT ${liftMm.toFixed(1)} MM`;

  // Internal steam glows + danger halos
  const overRed = clamp((bar - CONFIG.redBar) / 1.8);
  el.cavitySteamGroup.setAttribute('opacity', clamp(liftNorm * 1.1).toFixed(2));
  el.ventSteamCore.setAttribute('opacity', clamp(liftNorm * 0.95).toFixed(2));
  el.inletSteamGlow.setAttribute('opacity', lerp(0.18, 0.72, clamp(bar / 11)).toFixed(2));
  el.dangerHaloGauge.setAttribute('opacity', (overRed * 0.65).toFixed(2));
  el.dangerHaloValve.setAttribute('opacity', (liftNorm * 0.55).toFixed(2));

  // Vessel furnace glow
  const fire = p < 0.5 ? lerp(0.75, 1.0, p / 0.5) : lerp(1.0, 0.34, (p - 0.5) / 0.5);
  el.furnaceGlowRect.setAttribute('opacity', fire.toFixed(2));

  // Deck warning lamp
  if (overRed > 0.12 || liftNorm > 0.12) {
    el.deckLampBulb.setAttribute('fill', '#ff4d3d');
    el.deckLampGlow.setAttribute('opacity', (Math.max(overRed, liftNorm) * 0.9).toFixed(2));
  } else if (p > 0.72) {
    el.deckLampBulb.setAttribute('fill', '#46b08f');
    el.deckLampGlow.setAttribute('opacity', '0');
  } else {
    el.deckLampBulb.setAttribute('fill', '#b87b29');
    el.deckLampGlow.setAttribute('opacity', '0');
  }

  // Telemetry & copy status
  el.barVal.textContent = bar.toFixed(1);
  el.liftVal.textContent = liftMm.toFixed(1);
  el.tempVal.textContent = String(temp);
  el.railFill.style.width = `${(p * 100).toFixed(1)}%`;

  el.lbl0.classList.toggle('active', p < 0.34);
  el.lbl1.classList.toggle('active', p >= 0.34 && p < 0.74);
  el.lbl2.classList.toggle('active', p >= 0.74);

  if (p < 0.32) {
    el.statusDot.style.background = '#e89b2d';
    el.statusDot.style.boxShadow = '0 0 12px #e89b2d';
    el.statusText.textContent = bar >= CONFIG.redBar ? 'Entering Red Band' : 'Pressure Climbing';
  } else if (p < 0.74) {
    el.statusDot.style.background = '#e04338';
    el.statusDot.style.boxShadow = '0 0 14px #e04338';
    el.statusText.textContent = 'Valve Lifting · Venting';
  } else {
    el.statusDot.style.background = '#58b89b';
    el.statusDot.style.boxShadow = '0 0 12px #58b89b';
    el.statusText.textContent = 'Reseated · Below Red';
  }

  drawSteam(p, liftNorm, hissStrength, simmer);
}

buildGaugeFace();
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  ScrollTrigger.create({
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress),
  });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
