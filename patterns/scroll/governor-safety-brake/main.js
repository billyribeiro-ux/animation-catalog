import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable constants (referenced in pattern.json knobs)
const CONFIG = {
  scrub: 0.55,
  ratedSpeedMs: 2.5,
  tripSpeedMs: 4.1,
  maxBiteMm: 6.4,
  maxLoadKn: 142,
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.getElementById('shaft-svg');
const canvas = document.getElementById('fx-canvas');
const ctx = canvas.getContext('2d');

const el = (id) => document.getElementById(id);

function addSvg(parent, tag, attrs = {}) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent.appendChild(n);
  return n;
}

function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// Generate toothed outer ratchet ring on governor
const ratchetRing = el('ratchet-ring');
const teethCount = 24;
let ringD = '';
for (let i = 0; i < teethCount; i++) {
  const a0 = (i / teethCount) * Math.PI * 2;
  const a1 = ((i + 0.35) / teethCount) * Math.PI * 2;
  const a2 = ((i + 0.65) / teethCount) * Math.PI * 2;
  const rIn = 64;
  const rOut = 77;
  const p0 = `${(Math.cos(a0) * rIn).toFixed(1)},${(Math.sin(a0) * rIn).toFixed(1)}`;
  const p1 = `${(Math.cos(a1) * rOut).toFixed(1)},${(Math.sin(a1) * rOut).toFixed(1)}`;
  const p2 = `${(Math.cos(a2) * rIn).toFixed(1)},${(Math.sin(a2) * rIn).toFixed(1)}`;
  ringD += (i === 0 ? `M ${p0}` : ` L ${p0}`) + ` L ${p1} L ${p2}`;
}
ringD += ' Z';
addSvg(ratchetRing, 'path', {
  d: ringD,
  fill: '#232a32',
  stroke: '#707c87',
  'stroke-width': 1.5,
  'fill-rule': 'evenodd',
});

// Generate scrolling hoistway shaft wall datum ticks & bolts
const wallMarkers = el('wall-markers');
for (let i = -2; i <= 14; i++) {
  const y = i * 76;
  addSvg(wallMarkers, 'line', { x1: 100, y1: y, x2: 760, y2: y, stroke: '#1d252d', 'stroke-width': 1 });
  const t = addSvg(wallMarkers, 'text', {
    x: 68,
    y: y + 4,
    'text-anchor': 'middle',
    fill: '#505c68',
    'font-size': 9,
    'font-weight': 700,
    'letter-spacing': 1,
  });
  t.textContent = `-${String(Math.max(0, (i + 2) * 3)).padStart(2, '0')}m`;
  addSvg(wallMarkers, 'circle', { cx: 113, cy: y, r: 4, fill: '#353e47' });
  addSvg(wallMarkers, 'circle', { cx: 747, cy: y, r: 4, fill: '#353e47' });
}

// Seeded spark bursts for deterministic rendering
const SPARKS = Array.from({ length: 34 }, (_, i) => {
  const s1 = Math.sin(i * 53.7 + 2.3) * 10000;
  const s2 = Math.sin(i * 97.1 + 8.9) * 10000;
  const f1 = s1 - Math.floor(s1);
  const f2 = s2 - Math.floor(s2);
  return {
    ang: -Math.PI * 0.5 + (f1 - 0.5) * 1.1,
    len: 28 + f2 * 96,
    phase: f1,
    w: 1.2 + f2 * 2.2,
  };
});

const refs = {
  wallMarkers,
  govSheave: el('gov-sheave'),
  govArc: el('gov-arc'),
  fwL: el('flyweight-left'),
  fwR: el('flyweight-right'),
  fwLBody: el('fw-l-body'),
  fwRBody: el('fw-r-body'),
  pawl: el('trip-pawl'),
  pawlBody: el('pawl-body'),
  govRopeVert: el('gov-rope-vert'),
  car: el('elevator-car'),
  tripLever: el('trip-lever'),
  lamp: el('crosshead-lamp'),
  flag: el('crosshead-flag'),
  centerCam: el('center-cam'),
  centerPin: el('center-cam-pin'),
  springL: el('spring-left'),
  springR: el('spring-right'),
  capL: el('spring-cap-l'),
  capR: el('spring-cap-r'),
  coilL: el('coil-path-l'),
  coilR: el('coil-path-r'),
  wedgeL: el('wedge-left'),
  wedgeR: el('wedge-right'),
  teethL: el('teeth-left'),
  teethR: el('teeth-right'),
  scarL: el('scar-left'),
  scarR: el('scar-right'),
  pill: el('status-pill'),
  dot: el('status-dot'),
  statusText: el('status-text'),
  note0: el('note-0'),
  note1: el('note-1'),
  note2: el('note-2'),
  valSpeed: el('val-speed'),
  valGov: el('val-gov'),
  valBite: el('val-bite'),
  valLoad: el('val-load'),
  valPct: el('val-pct'),
  progFill: el('progress-fill'),
};

let vw = 1280;
let vh = 720;
let dpr = 1;
let currentP = 0;

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  render(currentP);
}

function getMapper() {
  const rect = svg.getBoundingClientRect();
  const s = Math.min(rect.width / 860, rect.height / 672);
  const ox = rect.left + (rect.width - 860 * s) * 0.5;
  const oy = rect.top + (rect.height - 672 * s) * 0.5;
  return { s, pt: (x, y) => ({ x: ox + x * s, y: oy + y * s }) };
}

function render(p) {
  currentP = clamp(p);

  // Mechanical phases across 0 -> 1
  const overspeed = smooth(0.16, 0.44, currentP);
  const bite = smooth(0.32, 0.72, currentP);
  const lock = smooth(0.70, 0.96, currentP);
  const springComp = smooth(0.40, 0.92, currentP);

  // Car travels smoothly down hoistway then slides to a hard arrest well above buffers
  const carY = lerp(268, 342, smooth(0, 0.48, currentP)) + lerp(0, 52, smooth(0.48, 0.88, currentP));
  refs.car.setAttribute('transform', `translate(0, ${carY.toFixed(1)})`);

  // Hoistway walls scroll upward as car descends, halting dead after arrest
  const wallScroll = lerp(0, -196, smooth(0, 0.82, currentP));
  refs.wallMarkers.setAttribute('transform', `translate(0, ${wallScroll.toFixed(1)})`);
  refs.govRopeVert.setAttribute('stroke-dashoffset', (wallScroll * 0.9).toFixed(1));

  // Governor sheave spins faster until slammed locked by pawl!
  const sheaveSpin = lerp(0, 420, smooth(0, 0.56, currentP));
  refs.govSheave.setAttribute('transform', `rotate(${sheaveSpin.toFixed(1)})`);

  // Flyweights tucked tight at 0%, FLING WIDE OUTWARD toward ratchet ring at overspeed & lock!
  const fling = smooth(0.24, 0.52, currentP);
  const fwRot = lerp(-14, 54, fling);
  const fwRad = lerp(0, 12, fling);
  refs.fwL.setAttribute('transform', `translate(${(-fwRad).toFixed(1)}, ${(-fwRad * 0.4).toFixed(1)}) rotate(${fwRot.toFixed(1)})`);
  refs.fwR.setAttribute('transform', `translate(${fwRad.toFixed(1)}, ${(-fwRad * 0.4).toFixed(1)}) rotate(${(-fwRot).toFixed(1)})`);

  const fwColor = lock > 0.35 ? '#ff441e' : overspeed > 0.35 ? '#f59e1c' : '#96a5b4';
  refs.fwLBody.setAttribute('fill', fwColor);
  refs.fwRBody.setAttribute('fill', fwColor);

  // Overspeed arc fills and turns cyan -> amber -> crimson
  const arcOffset = lerp(210, 0, clamp(overspeed * 0.65 + lock * 0.35));
  refs.govArc.setAttribute('stroke-dashoffset', arcOffset.toFixed(1));
  refs.govArc.setAttribute('stroke', lock > 0.4 ? '#ff3b1a' : overspeed > 0.35 ? '#f0a419' : '#5cc7ea');

  // Trip pawl slams down deep into toothed ratchet ring
  const pawlEngage = smooth(0.32, 0.52, currentP);
  refs.pawl.setAttribute('transform', `translate(96, -24) rotate(${lerp(-28, 12, pawlEngage).toFixed(1)})`);
  refs.pawlBody.setAttribute('fill', pawlEngage > 0.6 ? '#ff5124' : '#98a4b0');

  // Right trip bell-crank lever yanks upward when governor locks
  refs.tripLever.setAttribute('transform', `translate(678, 118) rotate(${lerp(0, -34, pawlEngage).toFixed(1)})`);

  // Serrated wedges drive sharply UP and LEFT/RIGHT into inner rail face (x=148 / x=712)
  const wx = lerp(12, 0, bite);
  const wy = lerp(20, -4, bite);
  refs.wedgeL.setAttribute('transform', `translate(${wx.toFixed(1)}, ${wy.toFixed(1)})`);
  refs.wedgeR.setAttribute('transform', `translate(${(-wx).toFixed(1)}, ${wy.toFixed(1)})`);
  const teethGlow = bite > 0.4 ? '#ffcfb0' : '#e8eef4';
  refs.teethL.setAttribute('fill', teethGlow);
  refs.teethR.setAttribute('fill', teethGlow);

  // Heavy duplex helical coil springs compress sharply absorbing load
  const sy = lerp(1.0, 0.42, springComp);
  refs.springL.setAttribute('transform', `scale(1, ${sy.toFixed(3)})`);
  refs.springR.setAttribute('transform', `scale(1, ${sy.toFixed(3)})`);
  const capY = -76 * sy;
  refs.capL.setAttribute('y', capY.toFixed(1));
  refs.capR.setAttribute('y', capY.toFixed(1));
  const springStroke = lock > 0.4 ? '#ff8b66' : bite > 0.35 ? '#f5b856' : '#cfd8e0';
  refs.coilL.setAttribute('stroke', springStroke);
  refs.coilR.setAttribute('stroke', springStroke);

  // Glowing friction score scars etched up both rails above the wedge teeth
  const scarH = smooth(0.38, 0.94, currentP) * 188;
  const scarTopY = carY + 146 - scarH;
  const scarAlpha = smooth(0.38, 0.56, currentP) * 0.96;
  refs.scarL.setAttribute('y', scarTopY.toFixed(1));
  refs.scarL.setAttribute('height', scarH.toFixed(1));
  refs.scarL.setAttribute('opacity', scarAlpha.toFixed(2));
  refs.scarR.setAttribute('y', scarTopY.toFixed(1));
  refs.scarR.setAttribute('height', scarH.toFixed(1));
  refs.scarR.setAttribute('opacity', scarAlpha.toFixed(2));

  // Crosshead lamp & mechanical status flag
  if (currentP < 0.32) {
    refs.lamp.setAttribute('fill', '#3e9ec2');
    refs.flag.textContent = 'DESCENDING';
    refs.flag.setAttribute('fill', '#688ea3');
    refs.centerPin.setAttribute('fill', '#68cae8');
    refs.centerCam.setAttribute('stroke', '#7a8a98');
  } else if (currentP < 0.72) {
    refs.lamp.setAttribute('fill', '#f09c19');
    refs.flag.textContent = 'OVERSPEED TRIP';
    refs.flag.setAttribute('fill', '#f5a938');
    refs.centerPin.setAttribute('fill', '#f5a938');
    refs.centerCam.setAttribute('stroke', '#f09c19');
  } else {
    refs.lamp.setAttribute('fill', '#ff3b1a');
    refs.flag.textContent = 'ARRESTED · LOCKED';
    refs.flag.setAttribute('fill', '#ff5b3b');
    refs.centerPin.setAttribute('fill', '#ff3b1a');
    refs.centerCam.setAttribute('stroke', '#ff3b1a');
  }

  // Telemetry & copy swap
  const speed =
    currentP < 0.45
      ? lerp(CONFIG.ratedSpeedMs, CONFIG.tripSpeedMs, smooth(0.12, 0.44, currentP))
      : lerp(CONFIG.tripSpeedMs, 0, smooth(0.45, 0.84, currentP));
  const biteMm = lerp(0, CONFIG.maxBiteMm, bite);
  const loadKn = Math.round(lerp(0, CONFIG.maxLoadKn, springComp));

  refs.valSpeed.textContent = speed.toFixed(1);
  refs.valGov.textContent = currentP < 0.32 ? 'ARMED' : currentP < 0.72 ? 'TRIPPED' : 'LOCKED';
  refs.valGov.style.color = currentP < 0.32 ? '#7ad6f5' : currentP < 0.72 ? '#f5b13b' : '#ff5533';
  refs.valBite.textContent = biteMm.toFixed(1);
  refs.valLoad.textContent = String(loadKn);
  refs.valPct.textContent = `${String(Math.round(currentP * 100)).padStart(2, '0')}%`;
  refs.progFill.style.transform = `scaleX(${currentP.toFixed(4)})`;

  const stateIdx = currentP < 0.32 ? 0 : currentP < 0.72 ? 1 : 2;
  const pillMeta = [
    { txt: 'Rated Descent', col: '#6fd3f2', border: 'rgba(111,211,242,0.34)', fg: '#9be0f7' },
    { txt: 'Overspeed · Bite', col: '#f0a419', border: 'rgba(240,164,25,0.45)', fg: '#ffd07d' },
    { txt: 'Halted · Locked', col: '#ff3b1a', border: 'rgba(255,59,26,0.52)', fg: '#ff8a73' },
  ][stateIdx];
  refs.statusText.textContent = pillMeta.txt;
  refs.dot.style.background = pillMeta.col;
  refs.dot.style.boxShadow = `0 0 9px ${pillMeta.col}`;
  refs.pill.style.borderColor = pillMeta.border;
  refs.pill.style.color = pillMeta.fg;

  [refs.note0, refs.note1, refs.note2].forEach((n, i) => {
    const active = i === stateIdx;
    n.style.opacity = active ? '1' : '0';
    n.style.transform = active ? 'translateY(0)' : 'translateY(6px)';
    n.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
  });

  // --- Canvas FX: Velocity descent streaks (0%) + violent wedge friction sparks (50%) + heat shimmer (100%) ---
  const map = getMapper();
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, vw, vh);

  // Subtle vertical motion blur streaks during normal/fast descent
  const speedStreakVis = (1 - smooth(0.56, 0.78, currentP)) * lerp(0.5, 1.0, overspeed);
  if (speedStreakVis > 0.04) {
    ctx.strokeStyle = overspeed > 0.35 ? `rgba(240,164,25,${(0.22 * speedStreakVis).toFixed(3)})` : `rgba(111,211,242,${(0.18 * speedStreakVis).toFixed(3)})`;
    ctx.lineWidth = 1.5 * map.s;
    for (let i = 0; i < 8; i++) {
      const sx = i < 4 ? 172 + i * 16 : 642 + (i - 4) * 16;
      const sy = ((i * 110 + currentP * 520) % 520) + 60;
      const p0 = map.pt(sx, sy);
      const p1 = map.pt(sx, sy + (26 + overspeed * 42));
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  // Intense incandescent spark sprays blasting upward from BOTH wedge bite points!
  const sparkIntensity = Math.exp(-Math.pow((currentP - 0.54) / 0.19, 2));
  if (sparkIntensity > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    const leftContact = map.pt(146, carY + 170);
    const rightContact = map.pt(714, carY + 170);

    for (const origin of [leftContact, rightContact]) {
      const dirSign = origin === leftContact ? 1 : -1;
      // Core incandescent contact flash
      const fg = ctx.createRadialGradient(origin.x, origin.y, 1, origin.x, origin.y, 38 * map.s * sparkIntensity);
      fg.addColorStop(0, `rgba(255, 250, 214, ${(0.95 * sparkIntensity).toFixed(3)})`);
      fg.addColorStop(0.4, `rgba(255, 118, 28, ${(0.75 * sparkIntensity).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(255, 60, 10, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 38 * map.s * sparkIntensity, 0, Math.PI * 2);
      ctx.fill();

      // Fanning hot spark streaks shooting upward & inward
      for (let i = 0; i < SPARKS.length; i++) {
        const sp = SPARKS[i];
        const len = sp.len * sparkIntensity * map.s;
        const dx = Math.cos(sp.ang) * len * dirSign + dirSign * 14 * map.s * sp.phase;
        const dy = Math.sin(sp.ang) * len - 18 * map.s * sp.phase;
        const x1 = origin.x + dx * 0.22;
        const y1 = origin.y + dy * 0.22;
        const x2 = origin.x + dx;
        const y2 = origin.y + dy;
        ctx.strokeStyle = i % 3 === 0
          ? `rgba(255, 244, 184, ${(0.92 * sparkIntensity).toFixed(3)})`
          : `rgba(255, 102, 24, ${(0.88 * sparkIntensity).toFixed(3)})`;
        ctx.lineWidth = sp.w * map.s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Residual settled crimson heat glow at both locked jaws at end stop (100%)
  if (lock > 0.1) {
    ctx.globalCompositeOperation = 'lighter';
    const leftContact = map.pt(146, carY + 166);
    const rightContact = map.pt(714, carY + 166);
    for (const origin of [leftContact, rightContact]) {
      const hg = ctx.createRadialGradient(origin.x, origin.y, 2, origin.x, origin.y, 48 * map.s);
      hg.addColorStop(0, `rgba(255, 92, 34, ${(0.62 * lock).toFixed(3)})`);
      hg.addColorStop(0.55, `rgba(255, 42, 16, ${(0.24 * lock).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(180, 18, 6, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 48 * map.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.restore();
}

resize();
window.addEventListener('resize', resize);

const state = { p: 0 };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : CONFIG.scrub,
  },
});

tl.to(state, {
  p: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => render(state.p),
});

render(0);
