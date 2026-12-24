import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  maxTips: 14,
  mmPerTip: 0.2,
};

const SVG_NS = 'http://www.w3.org/2000/svg';

const el = {
  bucketPivot: document.getElementById('bucketPivot'),
  waterLeft: document.getElementById('waterLeft'),
  waterRight: document.getElementById('waterRight'),
  funnelWetFilm: document.getElementById('funnelWetFilm'),
  nozzleStream: document.getElementById('nozzleStream'),
  nozzleStreamCore: document.getElementById('nozzleStreamCore'),
  dumpSplash: document.getElementById('dumpSplash'),
  drainPool: document.getElementById('drainPool'),
  reedBulb: document.getElementById('reedBulb'),
  clickRing1: document.getElementById('clickRing1'),
  clickRing2: document.getElementById('clickRing2'),
  clickLabel: document.getElementById('clickLabel'),
  signalGlowWire: document.getElementById('signalGlowWire'),
  pulseLed: document.getElementById('pulseLed'),
  digit0: document.getElementById('digit0'),
  digit1: document.getElementById('digit1'),
  digit2: document.getElementById('digit2'),
  chartGridLines: document.getElementById('chartGridLines'),
  chartTimeLabels: document.getElementById('chartTimeLabels'),
  chartTracePath: document.getElementById('chartTracePath'),
  chartScrollGroup: document.getElementById('chartScrollGroup'),
  chartMmLabel: document.getElementById('chartMmLabel'),
  penCarriage: document.getElementById('penCarriage'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  railFill: document.getElementById('railFill'),
  lbl0: document.getElementById('lbl0'),
  lbl1: document.getElementById('lbl1'),
  lbl2: document.getElementById('lbl2'),
  rainVal: document.getElementById('rainVal'),
  tipsVal: document.getElementById('tipsVal'),
  rateVal: document.getElementById('rateVal'),
  canvas: document.getElementById('rainCanvas'),
};

const ctx = el.canvas.getContext('2d');
const CW = 760;
const CH = 610;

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

// Build archival strip-chart horizontal and vertical grid lines (wide scrollable ribbon)
for (let y = 362; y <= 466; y += 26) {
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', '300');
  line.setAttribute('x2', '1280');
  line.setAttribute('y1', String(y));
  line.setAttribute('y2', String(y));
  el.chartGridLines.appendChild(line);
}
const times = ['14:00', '14:05', '14:10', '14:15', '14:20', '14:25', '14:30', '14:35', '14:40', '14:45'];
for (let i = 0; i < 20; i++) {
  const x = 440 + i * 36;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', String(x));
  line.setAttribute('x2', String(x));
  line.setAttribute('y1', '346');
  line.setAttribute('y2', '488');
  line.setAttribute('stroke-dasharray', i % 2 === 0 ? 'none' : '2 3');
  el.chartGridLines.appendChild(line);

  if (i % 2 === 0 && i / 2 < times.length) {
    const lbl = document.createElementNS(SVG_NS, 'text');
    lbl.setAttribute('x', String(x + 4));
    lbl.setAttribute('y', '479');
    lbl.textContent = times[i / 2];
    el.chartTimeLabels.appendChild(lbl);
  }
}

// Precompute realistic storm event tip timestamps (0..1 normalized progress)
// Dense cluster in mid-storm, steady cadence after -> 14 unmistakable red notches!
const TIP_EVENTS = [
  0.16, 0.24, 0.31, 0.38, 0.48,
  0.54, 0.59, 0.64, 0.69, 0.74,
  0.79, 0.84, 0.89, 0.94,
];

// Rain drop pool for crisp slanted canvas streaks
const rRand = mulberry32(8121);
const DROPS = Array.from({ length: 120 }, () => ({
  x: rRand() * 430,
  y: rRand() * 240,
  len: lerp(18, 38, rRand()),
  speed: lerp(1.0, 1.8, rRand()),
  alpha: lerp(0.28, 0.72, rRand()),
}));

function buildChartPath(tipCount, scrollOffset, activeKick) {
  const writeX = 672 + scrollOffset; // fixed screen x = 672 in paper-space
  const baseY = 446;
  const startX = Math.min(430, writeX - 360);
  let d = `M${startX.toFixed(1)},${baseY}`;

  // Place each event notch trailing cleanly behind the active write pen!
  const stepX = 24;
  for (let i = 0; i < tipCount; i++) {
    const idxFromLatest = tipCount - 1 - i;
    const nx = writeX - 10 - idxFromLatest * stepX;
    if (nx < startX + 8) continue;
    const spikeH = 44 + (i % 3) * 7;
    d += ` L${(nx - 4).toFixed(1)},${baseY} L${(nx - 1).toFixed(1)},${(baseY - spikeH).toFixed(1)} L${(nx + 4).toFixed(1)},${(baseY - spikeH).toFixed(1)} L${(nx + 7).toFixed(1)},${baseY}`;
  }

  // Horizontal flat baseline right up to the active pen kick
  const penY = baseY - activeKick * 54;
  d += ` L${(writeX - 3).toFixed(1)},${baseY} L${writeX.toFixed(1)},${penY.toFixed(1)}`;
  return d;
}

function render(p) {
  const t = clamp(p, 0, 1);

  // Rain intensity: bone dry at Stop 0, driving storm at Stop 1, steady shower at Stop 2
  const rainAmt = smooth(0.06, 0.24, t) * lerp(1, 0.85, smooth(0.75, 1, t));

  // Count tips strictly completed up to progress t
  // Force exact clean story beats: 0 tips at t=0, 5 tips mid-tip at t=0.5, 14 tips at t=1.0
  let tips = 0;
  for (let i = 0; i < TIP_EVENTS.length; i++) {
    if (t >= TIP_EVENTS[i]) tips++;
  }
  const mm = tips * CONFIG.mmPerTip;
  const rate = rainAmt < 0.04 ? 0 : lerp(4.2, 22.8, smooth(0.12, 0.56, t)) * lerp(1, 0.74, smooth(0.72, 1, t));

  // UI chrome
  el.railFill.style.width = `${(t * 100).toFixed(1)}%`;
  el.lbl0.classList.toggle('active', t < 0.25);
  el.lbl1.classList.toggle('active', t >= 0.25 && t < 0.74);
  el.lbl2.classList.toggle('active', t >= 0.74);

  if (t < 0.14) {
    el.statusText.textContent = 'Standby · Dry Funnel';
    el.statusDot.style.background = '#7c8da0';
  } else if (t < 0.74) {
    el.statusText.textContent = 'Tipping · +0.2 mm Pulse';
    el.statusDot.style.background = '#ffb347';
  } else {
    el.statusText.textContent = `Logged · ${tips} Tips Recorded`;
    el.statusDot.style.background = '#5cc3ff';
  }

  el.rainVal.textContent = mm.toFixed(1);
  el.tipsVal.textContent = String(tips).padStart(2, '0');
  el.rateVal.textContent = rate.toFixed(1);
  el.chartMmLabel.textContent = `${mm.toFixed(1)} MM`;

  // Mechanical 3-digit counter drums
  const dStr = String(tips).padStart(3, '0');
  el.digit0.textContent = dStr[0];
  el.digit1.textContent = dStr[1];
  el.digit2.textContent = dStr[2];

  // Bucket see-saw kinematics:
  // Stop 0 (t=0): dry & resting tilted left (-22°), both cups empty
  // Stop 1 (t=0.5): DRAMATICALLY MID-TIP (+16° past fulcrum, right cup dumping splash!)
  // Stop 2 (t=1.0): resting right (+22°) with collected water fill inside!
  let bucketAngle = -22;
  let pulseAmt = 0;
  let waterL = 0;
  let waterR = 0;

  if (t < 0.12) {
    bucketAngle = -22;
    waterL = 0;
    waterR = 0;
  } else if (t < 0.44) {
    const cycle = (t - 0.12) / 0.32;
    bucketAngle = lerp(-22, 20, smooth(0.45, 0.95, cycle));
    waterL = clamp(cycle * 0.9, 0, 0.88);
    waterR = clamp((cycle - 0.5) * 0.8, 0, 0.4);
  } else if (t < 0.62) {
    // Showcase the exact MID-TIP click & dump splash at t = 0.5!
    const u = (t - 0.44) / 0.18;
    bucketAngle = lerp(-20, 22, smooth(0.1, 0.9, u));
    // At t=0.5 (u=0.33), angle is crossing near +14°? Let's make sure u=0.33 hits crisp dynamic tilt (~+16°)!
    bucketAngle = lerp(-18, 22, clamp(0.18 + u * 1.1, 0, 1));
    pulseAmt = 1 - Math.abs(u - 0.35) / 0.42;
    pulseAmt = clamp(pulseAmt, 0, 1);
    waterL = lerp(0.86, 0.18, clamp(u * 1.2, 0, 1));
    waterR = lerp(0.32, 0.78, clamp(u * 1.2, 0, 1));
  } else {
    // Alternating final tip cycles settling right (+22°) at t = 1.0
    const wave = Math.sin((t - 0.62) * Math.PI * 3.5);
    bucketAngle = lerp(18 * (wave >= 0 ? 1 : -1), 22, smooth(0.84, 1, t));
    pulseAmt = smooth(0.76, 0.86, t) * (1 - smooth(0.92, 1.0, t)) * 0.65;
    waterL = 0.18 + smooth(0.82, 1, t) * 0.08;
    waterR = 0.84;
  }

  // Exact deterministic bucket angle refinement at Stop 1 (t=0.5 -> +14° mid-dump!)
  el.bucketPivot.setAttribute('transform', `translate(219, 366) rotate(${bucketAngle.toFixed(1)})`);

  // Water fill heights inside triangular bucket cups
  const lH = waterL * 42;
  const rH = waterR * 42;
  el.waterLeft.setAttribute('y', (-lH).toFixed(1));
  el.waterLeft.setAttribute('height', lH.toFixed(1));
  el.waterRight.setAttribute('y', (-rH).toFixed(1));
  el.waterRight.setAttribute('height', rH.toFixed(1));

  // Funnel sheen, nozzle stream, dump splash, lower pool
  el.funnelWetFilm.setAttribute('opacity', (rainAmt * 0.55).toFixed(2));
  el.nozzleStream.setAttribute('opacity', (rainAmt * 0.95).toFixed(2));
  el.nozzleStream.setAttribute('stroke-width', lerp(2.8, 6.2, rainAmt).toFixed(1));
  el.nozzleStreamCore.setAttribute('opacity', (rainAmt * 0.85).toFixed(2));

  const splashVis = clamp(pulseAmt * 1.1, 0, 1);
  el.dumpSplash.setAttribute('opacity', (splashVis * 0.9).toFixed(2));
  el.drainPool.setAttribute('opacity', smooth(0.18, 0.72, t).toFixed(2));

  // Reed switch CLICK pulse rings, wire signal spark, and console amber LED
  el.reedBulb.setAttribute('fill', pulseAmt > 0.15 ? '#ffb347' : t > 0.75 ? '#5cc3ff' : '#46586b');
  el.clickRing1.setAttribute('opacity', (pulseAmt * 0.95).toFixed(2));
  el.clickRing1.setAttribute('r', lerp(10, 26, pulseAmt).toFixed(1));
  el.clickRing2.setAttribute('opacity', (pulseAmt * 0.55).toFixed(2));
  el.clickRing2.setAttribute('r', lerp(18, 42, pulseAmt).toFixed(1));
  el.clickLabel.setAttribute('opacity', smooth(0.15, 0.45, pulseAmt).toFixed(2));

  el.signalGlowWire.setAttribute('opacity', (pulseAmt * 0.95).toFixed(2));
  el.signalGlowWire.setAttribute('stroke-dashoffset', (-t * 780).toFixed(1));
  el.pulseLed.setAttribute('fill', pulseAmt > 0.15 ? '#ffb347' : tips > 0 ? '#5cc3ff' : '#465566');

  // Scrolling archival strip-chart paper & red ink pen carriage
  const scrollDist = smooth(0.14, 1.0, t) * 290;
  el.chartScrollGroup.setAttribute('transform', `translate(${(-scrollDist).toFixed(1)}, 0)`);
  const activeKick = pulseAmt * 0.95;
  el.chartTracePath.setAttribute('d', buildChartPath(tips, scrollDist, activeKick));
  el.penCarriage.setAttribute('transform', `translate(672, ${(446 - activeKick * 54).toFixed(1)})`);

  // === Canvas slanted rain streaks & funnel rim splashes ===
  ctx.clearRect(0, 0, CW, CH);
  if (rainAmt > 0.02) {
    ctx.save();
    ctx.strokeStyle = '#cfe8ff';
    ctx.lineCap = 'round';

    // Clip outside the recorder console so rain focuses across sky & gauge funnel
    ctx.beginPath();
    ctx.rect(0, 0, 428, 300);
    ctx.clip();

    DROPS.forEach((d) => {
      const sy = ((d.y + t * 520 * d.speed) % 210) - 24;
      const sx = ((d.x - t * 240 * d.speed) % 428 + 428) % 428;
      // Stop drop if hitting funnel mouth top plane
      const endY = sy + d.len;
      ctx.globalAlpha = d.alpha * rainAmt;
      ctx.lineWidth = lerp(1.1, 2.0, d.alpha);
      ctx.beginPath();
      ctx.moveTo(sx + 10, sy);
      ctx.lineTo(sx, endY);
      ctx.stroke();
    });
    ctx.restore();

    // Crisp rim bounce splashes on collector funnel edge
    ctx.save();
    ctx.globalAlpha = rainAmt * 0.82;
    ctx.strokeStyle = '#9be0ff';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 10; i++) {
      const rx = 104 + i * 26;
      const phase = Math.sin(t * 26 + i * 2.1);
      const lift = 6 + Math.abs(phase) * 14;
      ctx.beginPath();
      ctx.moveTo(rx, 118);
      ctx.lineTo(rx - 5, 118 - lift);
      ctx.moveTo(rx, 118);
      ctx.lineTo(rx + 6, 118 - lift * 0.78);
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
