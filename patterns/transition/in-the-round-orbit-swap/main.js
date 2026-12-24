import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

const panoramaStrip = document.getElementById('panoramaStrip');
const degreeRail = document.getElementById('degreeRail');
const headsBack = document.getElementById('headsBack');
const headsFront = document.getElementById('headsFront');
const compassNeedle = document.getElementById('compassNeedle');
const ambientLeft = document.getElementById('ambientLeft');
const ambientRight = document.getElementById('ambientRight');
const copyOut = document.getElementById('copyOut');
const copyMid = document.getElementById('copyMid');
const copyIn = document.getElementById('copyIn');
const hudText = document.getElementById('hudText');
const hudDot = document.getElementById('hudDot');
const degLabel = document.getElementById('degLabel');
const orbitFill = document.getElementById('orbitFill');
const stageStatus = document.getElementById('stageStatus');

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

// Populate azimuth degree ticks across the 200vw panoramic rail
const TICKS = [0, 45, 90, 135, 180, 225, 270, 315, 360];
TICKS.forEach((deg) => {
  const el = document.createElement('span');
  el.className = 'degree-tick';
  // 0..360 maps evenly from 50vw (center of out panel) to 150vw (center of in panel)
  el.style.left = `${50 + (deg / 360) * 100}vw`;
  el.textContent = `${String(deg).padStart(3, '0')}°`;
  degreeRail.appendChild(el);
});

// Build ring of 16 distinct audience head-and-shoulder silhouettes around the central pit
const CX = 640;
const CY = 516;
const RX = 236;
const RY = 74;
const HEAD_COUNT = 16;

const silhouettes = [];
for (let i = 0; i < HEAD_COUNT; i++) {
  const angle = (i / HEAD_COUNT) * Math.PI * 2 + Math.PI * 0.06;
  const x = CX + Math.cos(angle) * RX;
  const y = CY + Math.sin(angle) * RY;
  const isFront = Math.sin(angle) >= 0;
  const depthScale = isFront ? 1.0 + Math.sin(angle) * 0.24 : 0.78 + (1 + Math.sin(angle)) * 0.12;
  const shoulderW = 24 + (i % 3) * 4;
  const headR = 13 + (i % 2) * 1.5;

  const g = svgEl('g', {
    transform: `translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${depthScale.toFixed(3)})`,
  });

  // Backlit rim stroke (color shifts smoothly as panorama orbits from blue to amber)
  const rim = svgEl('path', {
    d: `M ${-shoulderW},24 C ${-shoulderW},2 -12,-6 0,-6 C 12,-6 ${shoulderW},2 ${shoulderW},24`,
    fill: 'none',
    stroke: '#72bfff',
    'stroke-width': '2.4',
    'stroke-opacity': isFront ? '0.62' : '0.88',
  });

  const shoulders = svgEl('path', {
    d: `M ${-shoulderW},32 L ${-shoulderW},22 C ${-shoulderW},2 -12,-6 0,-6 C 12,-6 ${shoulderW},2 ${shoulderW},22 L ${shoulderW},32 Z`,
    fill: isFront ? '#0b090d' : '#120e14',
  });

  const head = svgEl('ellipse', {
    cx: 0,
    cy: -22,
    rx: headR,
    ry: headR * 1.15,
    fill: isFront ? '#080609' : '#100c12',
  });

  const headRim = svgEl('path', {
    d: `M ${-headR},-22 A ${headR},${headR * 1.15} 0 0 1 ${headR},-22`,
    fill: 'none',
    stroke: '#72bfff',
    'stroke-width': '1.8',
    'stroke-opacity': isFront ? '0.52' : '0.85',
  });

  // Slight varied hair bun / hat accent on alternating spectators
  if (i % 5 === 1) {
    g.appendChild(svgEl('circle', { cx: 0, cy: -36, r: 5.5, fill: '#0b090d' }));
  } else if (i % 5 === 3) {
    g.appendChild(svgEl('rect', { x: -16, y: -33, width: 32, height: 3, rx: 1.5, fill: '#0b090d' }));
  }

  g.append(shoulders, rim, head, headRim);
  (isFront ? headsFront : headsBack).appendChild(g);

  silhouettes.push({ g, rim, headRim, x, y, depthScale, isFront, cosA: Math.cos(angle) });
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const range = (p, a, b) => smooth(clamp01((p - a) / (b - a)));

function blendColor(t) {
  // Cool cyan (#72bfff) -> warm gold-amber (#f5aa48)
  const r = Math.round(lerp(114, 245, t));
  const g = Math.round(lerp(191, 170, t));
  const b = Math.round(lerp(255, 72, t));
  return `rgb(${r},${g},${b})`;
}

function render(p) {
  const c = clamp01(p);
  const eased = smooth(c);

  // Orbit panorama strip smoothly 100vw left (-100vw = full circle 360° home)
  const shiftVw = -eased * 100;
  panoramaStrip.style.transform = `translate3d(${shiftVw.toFixed(3)}vw, 0, 0)`;
  degreeRail.style.transform = `translate3d(${shiftVw.toFixed(3)}vw, 0, 0)`;

  // Compass needle rotates smoothly inside the clear inner ring without crossing labels
  const theta = eased * Math.PI * 2;
  const nx = Math.sin(theta) * 58;
  const ny = -Math.cos(theta) * 16;
  compassNeedle.innerHTML = `
    <line x1="0" y1="0" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#ffcf70" stroke-width="2.5" stroke-linecap="round" />
    <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="3.5" fill="#ffcf70" />
  `;

  // Ambient rim lighting transitions smoothly left->right as warm horizon rotates around
  ambientLeft.setAttribute('opacity', lerp(0.72, 0.08, eased).toFixed(3));
  ambientRight.setAttribute('opacity', lerp(0.08, 0.78, eased).toFixed(3));

  silhouettes.forEach((s) => {
    // Spectators on right catch amber earlier than left as incoming east panorama sweeps past
    const localBias = (s.cosA + 1) * 0.5; // 0 left, 1 right
    const warmT = clamp01(eased * 1.45 - (1 - localBias) * 0.45);
    const col = blendColor(warmT);
    s.rim.setAttribute('stroke', col);
    s.headRim.setAttribute('stroke', col);
    // Subtle leaning sway as scene orbits around them
    const sway = Math.sin(eased * Math.PI) * (s.cosA * 4.5);
    s.g.setAttribute(
      'transform',
      `translate(${(s.x + sway).toFixed(1)}, ${s.y.toFixed(1)}) scale(${s.depthScale.toFixed(3)})`
    );
  });

  // Clean non-overlapping header copy crossfade across 3 distinct beats
  const outOp = 1 - range(c, 0.14, 0.30);
  const midOp = range(c, 0.28, 0.42) * (1 - range(c, 0.60, 0.74));
  const inOp = range(c, 0.72, 0.88);

  copyOut.style.opacity = outOp.toFixed(3);
  copyOut.style.transform = `translateY(${(-range(c, 0.14, 0.30) * 14).toFixed(1)}px)`;

  copyMid.style.opacity = midOp.toFixed(3);
  copyMid.style.transform = `translateY(${((1 - range(c, 0.28, 0.42)) * 12).toFixed(1)}px)`;

  copyIn.style.opacity = inOp.toFixed(3);
  copyIn.style.transform = `translateY(${((1 - range(c, 0.72, 0.88)) * 14).toFixed(1)}px)`;

  // Readouts
  const deg = Math.round(eased * 360);
  const degStr = `${String(deg).padStart(3, '0')}°`;
  degLabel.textContent = degStr;
  orbitFill.style.width = `${(eased * 100).toFixed(1)}%`;

  if (c < 0.26) {
    hudText.textContent = `ORBIT ${degStr} · ACT I`;
    stageStatus.textContent = 'ACT I · NORTH ARC';
    hudDot.style.background = '#6ab7f5';
  } else if (c < 0.74) {
    hudText.textContent = `ORBIT ${degStr} · TURN`;
    stageStatus.textContent = 'ROTATING · SEAM PASS';
    hudDot.style.background = '#d4a657';
  } else {
    hudText.textContent = `ORBIT ${degStr} · ACT II`;
    stageStatus.textContent = 'ACT II · FULL CIRCLE';
    hudDot.style.background = '#f5aa48';
  }
}

render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reducedMotion) {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress >= 0.65 ? 1 : self.progress >= 0.28 ? 0.5 : 0),
  });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
