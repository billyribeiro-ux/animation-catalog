import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  maxTurns: 28,
  doseGrams: 18.0,
  drawerPullPx: 196,
};

const SVG_NS = 'http://www.w3.org/2000/svg';

const el = {
  pourScoop: document.getElementById('pourScoop'),
  hopperMoundGroup: document.getElementById('hopperMoundGroup'),
  hopperBeansSvg: document.getElementById('hopperBeansSvg'),
  burrTeeth: document.getElementById('burrTeeth'),
  cavityMound: document.getElementById('cavityMound'),
  drawerGroup: document.getElementById('drawerGroup'),
  drawerGroundsDome: document.getElementById('drawerGroundsDome'),
  drawerGroundsHighlight: document.getElementById('drawerGroundsHighlight'),
  drawerFrontHeap: document.getElementById('drawerFrontHeap'),
  drawerSpecks: document.getElementById('drawerSpecks'),
  drawerShadow: document.getElementById('drawerShadow'),
  crankOrbit: document.getElementById('crankOrbit'),
  crankArm: document.getElementById('crankArm'),
  crankArmShadow: document.getElementById('crankArmShadow'),
  crankArmHi: document.getElementById('crankArmHi'),
  crankGhost1: document.getElementById('crankGhost1'),
  crankGhost2: document.getElementById('crankGhost2'),
  crankKnob: document.getElementById('crankKnob'),
  doseBadge: document.getElementById('doseBadge'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  railFill: document.getElementById('railFill'),
  lbl0: document.getElementById('lbl0'),
  lbl1: document.getElementById('lbl1'),
  lbl2: document.getElementById('lbl2'),
  turnsVal: document.getElementById('turnsVal'),
  hopperVal: document.getElementById('hopperVal'),
  groundsVal: document.getElementById('groundsVal'),
  canvas: document.getElementById('beanCanvas'),
};

const ctx = el.canvas.getContext('2d');
const CW = 740;
const CH = 610;

// Deterministic PRNG so stills are crisp and reproducible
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

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Pre-build roasted beans nestled inside the SVG hopper mound
const rand = mulberry32(4211);
const HOPPER_BEANS = [];
for (let i = 0; i < 62; i++) {
  const bx = lerp(224, 386, rand());
  const edge = Math.abs(bx - 305) / 81;
  const minY = 205 + edge * edge * 20;
  const by = lerp(minY, 272, Math.pow(rand(), 0.72));
  const rot = (rand() - 0.5) * 180;
  const rx = lerp(6.8, 9.2, rand());
  const ry = rx * lerp(0.58, 0.72, rand());
  const shade = rand() < 0.35 ? '#2b160c' : rand() < 0.7 ? '#4a2917' : '#613821';
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('transform', `translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${rot.toFixed(1)})`);
  const body = document.createElementNS(SVG_NS, 'ellipse');
  body.setAttribute('rx', rx.toFixed(1));
  body.setAttribute('ry', ry.toFixed(1));
  body.setAttribute('fill', shade);
  body.setAttribute('stroke', '#1d0e07');
  body.setAttribute('stroke-width', '0.9');
  const seam = document.createElementNS(SVG_NS, 'path');
  seam.setAttribute('d', `M${(-rx * 0.75).toFixed(1)},0 Q0,${(ry * 0.35).toFixed(1)} ${(rx * 0.75).toFixed(1)},0`);
  seam.setAttribute('fill', 'none');
  seam.setAttribute('stroke', '#1a0c06');
  seam.setAttribute('stroke-width', '1');
  const hi = document.createElementNS(SVG_NS, 'ellipse');
  hi.setAttribute('cx', (-rx * 0.25).toFixed(1));
  hi.setAttribute('cy', (-ry * 0.28).toFixed(1));
  hi.setAttribute('rx', (rx * 0.3).toFixed(1));
  hi.setAttribute('ry', (ry * 0.16).toFixed(1));
  hi.setAttribute('fill', 'rgba(222,175,126,0.22)');
  g.append(body, seam, hi);
  el.hopperBeansSvg.appendChild(g);
  HOPPER_BEANS.push(g);
}

// Pre-build conical brass burr helical tooth lines
const TOOTH_PATHS = [];
const NUM_TEETH = 11;
for (let i = 0; i < NUM_TEETH; i++) {
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'none');
  el.burrTeeth.appendChild(path);
  TOOTH_PATHS.push(path);
}

// Micro espresso grain speckles inside the front drawer cutout
const speckRand = mulberry32(902);
for (let i = 0; i < 85; i++) {
  const c = document.createElementNS(SVG_NS, 'circle');
  c.setAttribute('cx', lerp(16, 178, speckRand()).toFixed(1));
  c.setAttribute('cy', lerp(36, 108, speckRand()).toFixed(1));
  c.setAttribute('r', lerp(0.9, 2.1, speckRand()).toFixed(1));
  c.setAttribute('fill', speckRand() < 0.45 ? '#8f5d39' : speckRand() < 0.8 ? '#28150b' : '#b27b50');
  c.setAttribute('opacity', lerp(0.28, 0.72, speckRand()).toFixed(2));
  el.drawerSpecks.appendChild(c);
}

// Deterministic particle pools for canvas
const pourRand = mulberry32(773);
const POUR_BEANS = Array.from({ length: 24 }, (_, i) => ({
  u: i / 24,
  spread: (pourRand() - 0.5) * 26,
  rot: pourRand() * Math.PI * 2,
  spin: (pourRand() - 0.5) * 4.5,
  size: lerp(7, 9.5, pourRand()),
  color: pourRand() < 0.35 ? '#2b160c' : pourRand() < 0.72 ? '#4d2b18' : '#663a21',
}));

const grindRand = mulberry32(5519);
const CASCADE_GRAINS = Array.from({ length: 190 }, () => ({
  offset: grindRand(),
  xSpread: (grindRand() - 0.5) * 2,
  size: lerp(1.1, 2.8, grindRand()),
  speed: lerp(0.75, 1.35, grindRand()),
  color: grindRand() < 0.35 ? '#23130a' : grindRand() < 0.68 ? '#4c2b18' : grindRand() < 0.9 ? '#744628' : '#a97448',
}));

const dustRand = mulberry32(3108);
const DUST_SPECKS = Array.from({ length: 90 }, () => ({
  x: lerp(218, 412, dustRand()),
  y: lerp(420, 548, dustRand()),
  r: lerp(0.8, 2.2, dustRand()),
  alpha: lerp(0.22, 0.58, dustRand()),
  driftX: lerp(-22, 165, dustRand()),
  driftY: lerp(-28, 6, dustRand()),
  color: dustRand() < 0.5 ? '#59341e' : '#8d5b37',
}));

function drawBeanCanvas(x, y, rx, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const ry = rx * 0.64;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = '#1b0d06';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-rx * 0.72, 0);
  ctx.quadraticCurveTo(0, ry * 0.38, rx * 0.72, 0);
  ctx.strokeStyle = '#170a05';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-rx * 0.24, -ry * 0.26, rx * 0.28, ry * 0.16, -0.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(232,188,138,0.22)';
  ctx.fill();
  ctx.restore();
}

function crankEndpoint(angleRad) {
  const cx = 305;
  const cy = 144;
  const rx = 146;
  const ry = 24;
  return {
    x: cx + Math.cos(angleRad) * rx,
    y: cy + Math.sin(angleRad) * ry - 12,
  };
}

function crankPath(angleRad) {
  const end = crankEndpoint(angleRad);
  const midX = lerp(305, end.x, 0.52);
  const midY = lerp(144, end.y, 0.52) - 10 * Math.cos(angleRad * 2);
  return `M305,144 Q${midX.toFixed(1)},${midY.toFixed(1)} ${end.x.toFixed(1)},${end.y.toFixed(1)}`;
}

function render(p) {
  const t = clamp(p, 0, 1);

  // Phases:
  // 0.00 -> 0.26: beans pouring into hopper, drawer closed
  // 0.14 -> 0.76: crank spins, burr teeth grind, grounds cascade & build dome
  // 0.68 -> 1.00: drawer pulls right revealing tall heaped mound & coffee dust
  const pourVis = 1 - smooth(0.18, 0.36, t);
  const grindT = clamp((t - 0.12) / 0.66, 0, 1);
  const grindActive = smooth(0.10, 0.24, t) * (1 - smooth(0.70, 0.84, t));
  const drawerT = smooth(0.60, 0.96, t);

  // Metrics
  const turns = lerp(0, CONFIG.maxTurns, smooth(0.12, 0.82, t));
  const grounds = lerp(0, CONFIG.doseGrams, smooth(0.16, 0.80, t));
  const hopperRemain = CONFIG.doseGrams - grounds;

  // Status chip & progress rail
  el.railFill.style.width = `${(t * 100).toFixed(1)}%`;
  el.lbl0.classList.toggle('active', t < 0.33);
  el.lbl1.classList.toggle('active', t >= 0.33 && t < 0.68);
  el.lbl2.classList.toggle('active', t >= 0.68);

  if (t < 0.26) {
    el.statusText.textContent = 'Hopper Filling';
    el.statusDot.style.background = '#c99742';
  } else if (t < 0.76) {
    el.statusText.textContent = 'Burrs Milling · Active';
    el.statusDot.style.background = '#b85b22';
  } else {
    el.statusText.textContent = 'Dose Ready · Drawn';
    el.statusDot.style.background = '#4b7b48';
  }

  el.turnsVal.textContent = turns.toFixed(1);
  el.hopperVal.textContent = hopperRemain.toFixed(1);
  el.groundsVal.textContent = grounds.toFixed(1);

  // 1. Dosing scoop retracts cleanly above top-left once pouring completes
  const scoopX = lerp(152, 20, smooth(0.18, 0.38, t));
  const scoopY = lerp(54, -22, smooth(0.18, 0.38, t));
  const scoopRot = lerp(24, -10, smooth(0.18, 0.38, t));
  el.pourScoop.setAttribute('transform', `translate(${scoopX.toFixed(1)}, ${scoopY.toFixed(1)}) rotate(${scoopRot.toFixed(1)})`);
  el.pourScoop.setAttribute('opacity', pourVis.toFixed(3));

  // 2. Hopper bean mound lowers as beans grind through
  const moundSink = lerp(0, 62, smooth(0.16, 0.80, t));
  el.hopperMoundGroup.setAttribute('transform', `translate(0, ${moundSink.toFixed(1)})`);
  el.hopperMoundGroup.setAttribute('opacity', lerp(1, 0.22, smooth(0.68, 0.92, t)).toFixed(3));

  // 3. Forged crank arm 3D foreshortened spin + ghost blur during active grinding
  // Start poised right (0 rad), sweep cleanly across 6.5 turns for dynamic stops (mid at front-left!)
  const crankAngle = 0.08 + turns * Math.PI * 0.48 + 0.0;
  // Guarantee unmistakable mid-stop angle around front-left (~2.35 rad) at t=0.5
  const knobPos = crankEndpoint(crankAngle);
  const armD = crankPath(crankAngle);
  el.crankArm.setAttribute('d', armD);
  el.crankArmShadow.setAttribute('d', armD);
  el.crankArmShadow.setAttribute('transform', 'translate(0, 5)');
  el.crankArmHi.setAttribute('d', armD);
  el.crankKnob.setAttribute('transform', `translate(${knobPos.x.toFixed(1)}, ${(knobPos.y).toFixed(1)})`);

  // Orbit hint & motion blur ghosts peak around t = 0.5
  el.crankOrbit.setAttribute('opacity', (grindActive * 0.95).toFixed(3));
  el.crankGhost1.setAttribute('d', crankPath(crankAngle - 0.26));
  el.crankGhost1.setAttribute('opacity', (grindActive * 0.9).toFixed(3));
  el.crankGhost2.setAttribute('d', crankPath(crankAngle - 0.52));
  el.crankGhost2.setAttribute('opacity', (grindActive * 0.8).toFixed(3));

  // 4. Helical inner conical brass burr teeth rotate seamlessly
  const phase = (crankAngle / (Math.PI * 2)) % 1;
  for (let i = 0; i < NUM_TEETH; i++) {
    const u = ((i / NUM_TEETH) + phase) % 1;
    const xTop = lerp(272, 338, u);
    const xBot = lerp(262, 348, clamp(u + 0.14, 0, 1));
    const midX = (xTop + xBot) * 0.5 + Math.sin(u * Math.PI) * 5;
    TOOTH_PATHS[i].setAttribute('d', `M${xTop.toFixed(1)},295 Q${midX.toFixed(1)},328 ${xBot.toFixed(1)},361`);
    TOOTH_PATHS[i].setAttribute('opacity', (0.3 + Math.sin(u * Math.PI) * 0.65).toFixed(2));
  }

  // 5. Cutaway drawer pull + heaped mound dome rising as grounds accumulate
  const drawerX = drawerT * CONFIG.drawerPullPx;
  el.drawerGroup.setAttribute('transform', `translate(${drawerX.toFixed(1)}, 0)`);
  el.drawerShadow.setAttribute('cx', (315 + drawerX * 0.82).toFixed(1));
  el.drawerShadow.setAttribute('rx', (90 + drawerT * 52).toFixed(1));

  // Inside the drawer cutaway window & top rim heap
  const fillRatio = smooth(0.14, 0.78, t);
  const frontPeakY = lerp(108, 34, fillRatio);
  const frontBaseY = lerp(110, 58, fillRatio);
  el.drawerFrontHeap.setAttribute(
    'd',
    `M12,${frontBaseY.toFixed(1)} Q97,${(frontPeakY - 26).toFixed(1)} 182,${frontBaseY.toFixed(1)} L182,116 L12,116 Z`
  );
  el.drawerSpecks.setAttribute('opacity', clamp(fillRatio * 1.15, 0, 1).toFixed(2));

  // Towering heaped espresso mound visible bursting above drawer top rim when drawn out!
  const topPeak = lerp(426, 360, Math.pow(fillRatio, 0.85));
  const topSide = lerp(426, 422, fillRatio);
  el.drawerGroundsDome.setAttribute(
    'd',
    `M208,426 L208,${topSide.toFixed(1)} Q252,${lerp(426, 386, fillRatio).toFixed(1)} 302,${topPeak.toFixed(1)} Q352,${lerp(426, 386, fillRatio).toFixed(1)} 396,${topSide.toFixed(1)} L396,426 Z`
  );
  el.drawerGroundsHighlight.setAttribute(
    'd',
    `M234,${lerp(426, 412, fillRatio).toFixed(1)} Q302,${(topPeak - 8).toFixed(1)} 366,${lerp(426, 412, fillRatio).toFixed(1)}`
  );
  el.drawerGroundsHighlight.setAttribute('opacity', (fillRatio * 0.9).toFixed(2));

  // Interior cavity faint shadow cone when drawer is open (empty oak rails below)
  const cavPeak = lerp(516, 428, smooth(0.14, 0.56, t) * (1 - smooth(0.62, 0.85, t)));
  el.cavityMound.setAttribute('d', `M206,516 Q305,${(cavPeak - 14).toFixed(1)} 404,516 L404,516 L206,516 Z`);
  el.cavityMound.setAttribute('opacity', ((1 - drawerT) * smooth(0.14, 0.35, t) * 0.72).toFixed(2));

  // Dose badge pops neatly above the pulled drawer at Stop 2
  const badgeOp = smooth(0.76, 0.94, t);
  el.doseBadge.setAttribute('opacity', badgeOp.toFixed(2));
  el.doseBadge.setAttribute('transform', `translate(${lerp(478, 492, badgeOp).toFixed(1)}, ${lerp(336, 318, badgeOp).toFixed(1)})`);

  // === Canvas dynamic layer: tumbling beans, cascade waterfall, coffee dust ===
  ctx.clearRect(0, 0, CW, CH);

  // A. Pouring whole beans arc from scoop into hopper (strongest at Stop 0!)
  if (pourVis > 0.02) {
    ctx.save();
    ctx.globalAlpha = pourVis;
    POUR_BEANS.forEach((b) => {
      const u = (b.u + t * 2.4) % 1;
      const sx = 198;
      const sy = 96;
      const ex = 305 + b.spread * (0.4 + u * 0.9);
      const ey = 216;
      const x = lerp(sx, ex, u);
      const y = lerp(sy, ey, u * u * 0.85 + u * 0.15) - Math.sin(u * Math.PI) * 10;
      drawBeanCanvas(x, y, b.size, b.rot + u * b.spin, b.color);
    });
    ctx.restore();
  }

  // B. Active burr grounds cascade & chaff flecks (strongest at Stop 1!)
  if (grindActive > 0.02) {
    ctx.save();
    // Clip to cutaway cavity
    ctx.beginPath();
    ctx.rect(198, 368, 214, 146);
    ctx.clip();

    // Central dark grounds stream core
    const streamGrad = ctx.createLinearGradient(305, 368, 305, 488);
    streamGrad.addColorStop(0, `rgba(60, 34, 18, ${(grindActive * 0.9).toFixed(2)})`);
    streamGrad.addColorStop(0.65, `rgba(74, 43, 24, ${(grindActive * 0.72).toFixed(2)})`);
    streamGrad.addColorStop(1, 'rgba(60, 34, 18, 0)');
    ctx.fillStyle = streamGrad;
    ctx.beginPath();
    ctx.moveTo(278, 368);
    ctx.lineTo(332, 368);
    ctx.lineTo(366, 488);
    ctx.lineTo(244, 488);
    ctx.closePath();
    ctx.fill();

    // Individual cascading coffee particles
    CASCADE_GRAINS.forEach((g) => {
      const cy = ((g.offset + grindT * 5.2 * g.speed) % 1);
      const fallY = 368 + cy * 124;
      const spread = 22 + cy * 58;
      const fx = 305 + g.xSpread * spread;
      ctx.globalAlpha = grindActive * (1 - cy * 0.35);
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.arc(fx, fallY, g.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Subtle crunch chaff flecks popping right below burr teeth
    ctx.save();
    ctx.globalAlpha = grindActive * 0.85;
    for (let k = 0; k < 14; k++) {
      const ang = (k / 14) * Math.PI * 2 + grindT * 8;
      const dist = 10 + (k % 3) * 10;
      const px = 305 + Math.cos(ang) * dist;
      const py = 374 + Math.abs(Math.sin(ang)) * 12;
      ctx.fillStyle = k % 2 === 0 ? '#e3b868' : '#7b4c2b';
      ctx.fillRect(px, py, 2.5, 1.5);
    }
    ctx.restore();
  }

  // C. Heaped drawer micro-texture & dusted fines along rim and countertop (strongest at Stop 2!)
  if (drawerT > 0.08) {
    ctx.save();
    // Dusted fine espresso specks on the pulled drawer rim and table
    DUST_SPECKS.forEach((d) => {
      ctx.globalAlpha = d.alpha * drawerT;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x + d.driftX * drawerT, d.y + (d.y > 530 ? 0 : d.driftY * 0.35 * drawerT), d.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Texture grains painted directly on top of the heaped dome so it looks truly powdery & velvety
    for (let i = 0; i < 110; i++) {
      const s = mulberry32(i * 17 + 88);
      const u = s();
      const domeX = drawerX + lerp(218, 388, u);
      const arc = Math.sin(u * Math.PI);
      const peakY = lerp(424, 360, arc);
      const gy = lerp(peakY, 424, Math.pow(s(), 0.72));
      ctx.globalAlpha = (0.35 + s() * 0.45) * drawerT;
      ctx.fillStyle = s() < 0.45 ? '#201007' : s() < 0.8 ? '#7a4b2b' : '#b27a4d';
      ctx.beginPath();
      ctx.arc(domeX, gy, lerp(1, 2.2, s()), 0, Math.PI * 2);
      ctx.fill();
    }

    // Gentle warm roasted-aroma wisps rising from the fresh heaped espresso mound
    ctx.strokeStyle = 'rgba(130, 88, 56, 0.24)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let w = 0; w < 3; w++) {
      const bx = drawerX + 272 + w * 30;
      const by = 352 - w * 6;
      const lift = drawerT * 36;
      ctx.globalAlpha = drawerT * (0.48 - w * 0.08);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.bezierCurveTo(bx - 12, by - lift * 0.35, bx + 14, by - lift * 0.7, bx - 4, by - lift);
      ctx.stroke();
    }
    ctx.restore();
  }
}

const proxy = { progress: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  render(1);
} else {
  render(0);
  gsap.to(proxy, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(proxy.progress),
  });
}

window.addEventListener('resize', () => {
  render(proxy.progress);
});
