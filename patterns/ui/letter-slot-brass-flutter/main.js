import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const FLAP_OPEN_DEG = -78;
const FLUTTER_SWAY = 44;

const SVG_NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

// Populate floating golden dust motes inside the sunbeam cone
const dustGroup = document.getElementById('dustMotes');
const motes = [];
for (let i = 0; i < 24; i++) {
  const baseX = 560 + ((i * 79) % 520);
  const progressX = (baseX - 524) / 700;
  const baseY = 290 + progressX * 260 + (((i * 37) % 100) - 42) * (0.45 + progressX * 0.9);
  const r = 1.1 + (i % 3) * 0.85;
  const c = svgEl('circle', {
    cx: baseX.toFixed(1),
    cy: baseY.toFixed(1),
    r: r.toFixed(1),
    fill: '#ffe6a3',
    opacity: (0.25 + (i % 4) * 0.14).toFixed(2),
  });
  dustGroup.appendChild(c);
  motes.push({ el: c, baseX, baseY, phase: i * 0.9 });
}

const springFlap = document.getElementById('springFlap');
const flapSweepArc = document.getElementById('flapSweepArc');
const clapRings = document.getElementById('clapRings');
const envelope = document.getElementById('envelope');
const envShadow = document.getElementById('envShadow');
const daylightShaft = document.getElementById('daylightShaft');
const beamPolygon = document.getElementById('beamPolygon');
const beamCore = document.getElementById('beamCore');
const closedSeam = document.getElementById('closedSeam');
const floorLightPool = document.getElementById('floorLightPool');
const transomWash = document.getElementById('transomWash');
const flutterTrail = document.getElementById('flutterTrail');

const specFlap = document.getElementById('specFlap');
const specBeam = document.getElementById('specBeam');
const specDrop = document.getElementById('specDrop');
const hallDot = document.getElementById('hallDot');
const hallState = document.getElementById('hallState');
const railFill = document.getElementById('railFill');
const railFill2 = document.getElementById('railFill2');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;

function render(p) {
  // 1. Flap rotation: wide open (-78°) at p=0 -> half-shut (-34°) at p=0.5 -> clapped closed (0°) by p=0.78
  let flapDeg;
  if (p < 0.25) {
    flapDeg = lerp(FLAP_OPEN_DEG, -68, easeInOut(p / 0.25));
  } else if (p < 0.5) {
    flapDeg = lerp(-68, -34, seg(p, 0.25, 0.5));
  } else if (p < 0.82) {
    const t = seg(p, 0.5, 0.82);
    flapDeg = lerp(-34, 0, easeOut(t));
  } else {
    // Micro bounce on brass strike plate settling to dead 0°
    const t = seg(p, 0.82, 0.96);
    flapDeg = -Math.sin(t * Math.PI * 2) * (1 - t) * 4;
  }
  if (p >= 0.98) flapDeg = 0;
  springFlap.setAttribute('transform', `rotate(${flapDeg.toFixed(2)})`);

  const openness = clamp01(Math.abs(flapDeg) / Math.abs(FLAP_OPEN_DEG));

  // 2. Daylight beam narrowing directly with flap opening
  const topY = lerp(318, 430, 1 - openness);
  const rightTopY = lerp(340, 620, 1 - openness);
  beamPolygon.setAttribute(
    'points',
    `524,264 1280,${(450 + (1 - openness) * 180).toFixed(1)} 1280,720 ${(650 + (1 - openness) * 200).toFixed(1)},720 524,${topY.toFixed(1)}`
  );
  beamCore.setAttribute(
    'points',
    `524,270 ${(1190 - (1 - openness) * 320).toFixed(1)},${rightTopY.toFixed(1)} ${(1020 - (1 - openness) * 220).toFixed(1)},684 524,312`
  );
  daylightShaft.setAttribute('opacity', Math.pow(openness, 0.72).toFixed(3));
  floorLightPool.setAttribute('opacity', (openness * 0.28).toFixed(3));
  closedSeam.setAttribute('opacity', openness < 0.08 ? ((0.08 - openness) / 0.08 * 0.72).toFixed(3) : '0');
  transomWash.setAttribute('opacity', lerp(0.55, 0.18, openness).toFixed(3));

  // 3. Dust motes gently drift and dim with beam
  dustGroup.setAttribute('opacity', Math.max(0.02, openness * 0.95).toFixed(3));
  for (const m of motes) {
    const mx = m.baseX + Math.sin(p * Math.PI * 2 + m.phase) * 14;
    const my = m.baseY + Math.cos(p * Math.PI * 1.5 + m.phase) * 10;
    m.el.setAttribute('cx', mx.toFixed(1));
    m.el.setAttribute('cy', my.toFixed(1));
  }

  // 4. Envelope trajectory: wedged at brass slot (0) -> tumbling flutter mid-hall (0.5) -> flat on doormat (1.0)
  let ex, ey, erot, eskew, esy, esx;
  if (p < 0.22) {
    const t = easeInOut(p / 0.22);
    ex = lerp(500, 566, t);
    ey = lerp(290, 304, t);
    erot = lerp(-7, 6, t);
    eskew = 0;
    esx = 1;
    esy = 0.72;
  } else if (p < 0.88) {
    const t = seg(p, 0.22, 0.88);
    const fallEase = easeInOut(t);
    const flutter = Math.sin(t * Math.PI * 2.5) * FLUTTER_SWAY * (1 - t * 0.3);
    ex = lerp(566, 814, fallEase) + flutter * 0.55;
    ey = lerp(304, 636, Math.pow(t, 1.08));
    erot = lerp(6, -3, t) + Math.sin(t * Math.PI * 2.5) * 26;
    eskew = Math.sin(t * Math.PI * 3) * -12;
    esx = lerp(1, 0.96, t);
    esy = lerp(0.76, 0.38, Math.pow(t, 1.2)) + Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.14;
  } else {
    const t = easeOut(seg(p, 0.88, 1.0));
    ex = lerp(814, 816, t);
    ey = lerp(636, 641, t);
    erot = lerp(-4, -2, t);
    eskew = lerp(-4, -14, t);
    esx = 1.02;
    esy = 0.32;
  }

  envelope.setAttribute(
    'transform',
    `translate(${ex.toFixed(2)} ${ey.toFixed(2)}) rotate(${erot.toFixed(2)}) skewX(${eskew.toFixed(2)}) scale(${esx.toFixed(3)} ${esy.toFixed(3)})`
  );

  // Floor contact shadow grows stronger as envelope nears the doormat
  const nearFloor = clamp01((ey - 380) / 276);
  envShadow.setAttribute('cx', ex.toFixed(1));
  envShadow.setAttribute('rx', lerp(36, 78, nearFloor).toFixed(1));
  envShadow.setAttribute('ry', lerp(4, 10, nearFloor).toFixed(1));
  envShadow.setAttribute('opacity', (nearFloor * nearFloor * 0.72).toFixed(3));

  // 5. Kinetic cues: mid-fall sweep & flutter trails, closing clap chime rings
  const midCue = Math.max(0, 1 - Math.abs(p - 0.5) / 0.24);
  flutterTrail.setAttribute('opacity', (midCue * 0.92).toFixed(3));
  flapSweepArc.setAttribute('opacity', (midCue * 0.85).toFixed(3));

  const clapAmt = easeOut(seg(p, 0.84, 0.98));
  clapRings.setAttribute('opacity', clapAmt.toFixed(3));

  // 6. Editorial specs & HUD
  specFlap.textContent = `${Math.round(Math.abs(flapDeg))}°`;
  specBeam.textContent = openness > 0.58 ? 'OPEN' : openness > 0.08 ? 'SLIT' : 'SHUT';
  specDrop.textContent = `${Math.round(clamp01((ey - 290) / 366) * 108)} CM`;

  if (p < 0.28) {
    hallState.textContent = 'At the Slot';
    hallDot.style.background = '#f1cf7a';
  } else if (p < 0.8) {
    hallState.textContent = 'Mid-Fall · Flutter';
    hallDot.style.background = '#f5a623';
  } else {
    hallState.textContent = 'Flap Closed';
    hallDot.style.background = '#d5a24a';
  }

  railFill.style.width = `${Math.min(100, p * 200).toFixed(1)}%`;
  railFill2.style.width = `${Math.max(0, (p - 0.5) * 200).toFixed(1)}%`;
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduceMotion) {
  render(0.5);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
