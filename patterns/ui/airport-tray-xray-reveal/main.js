import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.55,
  trayStartX: -186, // Nose enters & parts left rubber flaps (262..286)
  trayMidX: 0,      // Centered cleanly inside glowing tunnel viewport
  trayEndX: 204,    // Emerges cleanly past right rubber flaps (534..558)
};

const el = {
  beltSlats: document.getElementById('beltSlats'),
  leftFlaps: document.getElementById('leftFlaps'),
  rightFlaps: document.getElementById('rightFlaps'),
  trayPhysMover: document.getElementById('trayPhysMover'),
  trayXrayMover: document.getElementById('trayXrayMover'),
  xrayLeftRect: document.getElementById('xrayLeftRect'),
  physRightRect: document.getElementById('physRightRect'),
  tunnelScanBeam: document.getElementById('tunnelScanBeam'),
  tunnelScanLine: document.getElementById('tunnelScanLine'),
  tunnelPulseFill: document.getElementById('tunnelPulseFill'),
  beaconHalo: document.getElementById('beaconHalo'),
  beaconDome: document.getElementById('beaconDome'),
  ghostPrimary: document.getElementById('ghostPrimary'),
  ghostEcho1: document.getElementById('ghostEcho1'),
  ghostEcho2: document.getElementById('ghostEcho2'),
  ghostEcho3: document.getElementById('ghostEcho3'),
  monitorScanBar: document.getElementById('monitorScanBar'),
  monitorStatus: document.getElementById('monitorStatus'),
  clearedStamp: document.getElementById('clearedStamp'),
  scanPct: document.getElementById('scanPct'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  railFill: document.getElementById('railFill'),
  lbl0: document.getElementById('lbl0'),
  lbl1: document.getElementById('lbl1'),
  lbl2: document.getElementById('lbl2'),
};

const ns = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}) {
  const n = document.createElementNS(ns, tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, String(v)));
  return n;
}

// Build moving belt slats
const SLATS = [];
for (let i = 0; i < 24; i++) {
  const r = svgEl('rect', {
    x: 42 + i * 31, y: 468, width: 12, height: 14, rx: 1,
    fill: '#39424f', opacity: 0.72,
  });
  el.beltSlats.appendChild(r);
  SLATS.push(r);
}

// Build segmented vertical rubber lead curtains at both portals
const LEFT_FLAPS = [];
const RIGHT_FLAPS = [];
for (let i = 0; i < 5; i++) {
  const lx = 262 + i * 4.8;
  const lf = svgEl('path', {
    d: `M ${lx} 292 L ${lx + 5} 292 L ${lx + 5} 466 L ${lx} 466 Z`,
    fill: 'url(#flapGrad)', stroke: '#0f1216', 'stroke-width': 0.8, opacity: 0.92,
  });
  el.leftFlaps.appendChild(lf);
  LEFT_FLAPS.push({ el: lf, baseX: lx, idx: i });

  const rx = 534 + i * 4.8;
  const rf = svgEl('path', {
    d: `M ${rx} 292 L ${rx + 5} 292 L ${rx + 5} 466 L ${rx} 466 Z`,
    fill: 'url(#flapGrad)', stroke: '#0f1216', 'stroke-width': 0.8, opacity: 0.92,
  });
  el.rightFlaps.appendChild(rf);
  RIGHT_FLAPS.push({ el: rf, baseX: rx, idx: i });
}

// Build overhead monitor dual-energy amber ghost wireframe SVG group content
function populateAmberSilhouette(parent, stroke, fill, sw = 1.6) {
  const g = svgEl('g', { transform: 'translate(292, 82)' });
  // Tray outline
  g.appendChild(svgEl('rect', {
    x: 0, y: 46, width: 236, height: 34, rx: 5,
    fill, stroke, 'stroke-width': sw, 'stroke-dasharray': '5 3',
  }));
  // Laptop chassis + battery cells + PCB + fan
  g.appendChild(svgEl('rect', {
    x: 16, y: 20, width: 124, height: 24, rx: 3,
    fill, stroke, 'stroke-width': sw,
  }));
  g.appendChild(svgEl('rect', { x: 24, y: 25, width: 38, height: 14, rx: 1.5, fill: stroke, opacity: 0.42 }));
  g.appendChild(svgEl('rect', { x: 66, y: 25, width: 26, height: 14, rx: 1.5, fill: stroke, opacity: 0.38 }));
  g.appendChild(svgEl('rect', { x: 96, y: 25, width: 36, height: 14, rx: 1.5, fill: 'none', stroke, 'stroke-width': sw * 0.85 }));
  g.appendChild(svgEl('circle', { cx: 122, cy: 32, r: 4.5, fill: 'none', stroke, 'stroke-width': sw * 0.8 }));
  // Coiled charger + keys
  g.appendChild(svgEl('circle', { cx: 98, cy: 5, r: 12, fill: 'none', stroke, 'stroke-width': sw * 1.1 }));
  g.appendChild(svgEl('circle', { cx: 136, cy: 7, r: 5.5, fill: stroke, opacity: 0.45 }));
  // Passport pouch RF chip
  g.appendChild(svgEl('rect', { x: 148, y: 12, width: 40, height: 32, rx: 4, fill, stroke, 'stroke-width': sw * 0.9 }));
  g.appendChild(svgEl('rect', { x: 159, y: 22, width: 18, height: 12, rx: 1, fill: 'none', stroke, 'stroke-width': sw * 0.8 }));
  // Liquid bottle silhouette
  g.appendChild(svgEl('rect', { x: 196, y: -6, width: 26, height: 50, rx: 5, fill, stroke, 'stroke-width': sw }));
  g.appendChild(svgEl('line', { x1: 198, y1: 18, x2: 220, y2: 18, stroke, 'stroke-width': sw * 1.1 }));
  parent.appendChild(g);
}

populateAmberSilhouette(el.ghostEcho3, '#d97706', 'none', 1.4);
populateAmberSilhouette(el.ghostEcho2, '#e58e14', 'rgba(245,165,36,0.04)', 1.5);
populateAmberSilhouette(el.ghostEcho1, '#f5a524', 'rgba(245,165,36,0.08)', 1.6);
populateAmberSilhouette(el.ghostPrimary, '#ffd173', 'rgba(245,165,36,0.12)', 1.8);

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function bendFlap(flapObj, bendPx) {
  const x = flapObj.baseX;
  const shift = bendPx * (0.75 + flapObj.idx * 0.08);
  const d = `M ${x} 292 L ${x + 5} 292 C ${x + 5 + shift * 0.35} 348, ${x + 5 + shift} 418, ${x + 5 + shift * 1.15} 466 L ${x + shift * 1.15} 466 C ${x + shift} 418, ${x + shift * 0.35} 348, ${x} 292 Z`;
  flapObj.el.setAttribute('d', d);
}

function render(progress) {
  const p = clamp(progress);

  // Smooth tray translation:
  // 0.00 -> -186 (tray nose right inside left rubber flaps!)
  // 0.50 -> 0    (tray dead-center inside glowing tunnel viewport!)
  // 1.00 -> +204 (tray fully emerged past right rubber flaps!)
  const tx = lerp(CONFIG.trayStartX, CONFIG.trayEndX, p);
  el.trayPhysMover.setAttribute('transform', `translate(${tx.toFixed(1)}, 0)`);
  el.trayXrayMover.setAttribute('transform', `translate(${tx.toFixed(1)}, 0)`);

  // Animate moving conveyor belt slats proportional to scroll progress
  const beltShift = (p * 180) % 31;
  SLATS.forEach((slat, i) => {
    const sx = 34 + ((i * 31 + beltShift) % 744);
    slat.setAttribute('x', sx.toFixed(1));
  });

  // Bend rubber flaps physically as the tray pushes through either portal
  const trayLeft = 292 + tx;
  const trayRight = 528 + tx;

  const leftHit = clamp(1 - Math.abs((trayLeft + trayRight) * 0.5 - 266) / 140);
  const rightHit = clamp(1 - Math.abs((trayLeft + trayRight) * 0.5 - 554) / 140);
  LEFT_FLAPS.forEach((f) => bendFlap(f, leftHit * 32));
  RIGHT_FLAPS.forEach((f) => bendFlap(f, rightHit * 34));

  // X-ray reveal clip split inside tunnel:
  // Only reveal wireframe inside the tunnel region (274..546) as the sweep crosses the tray
  // At p=0.0: beam inactive; at p=0.5: beam squarely bisects tray at x=414 so LEFT half is wireframe X-ray & RIGHT half is solid physical laptop!
  // At p=1.0: tray has exited right flaps cleanly with solid laptop fully restored!
  const inTunnel = p > 0.16 && p < 0.84;
  let scanX;
  let xrayLeftX = 0;
  let xrayW = 0;
  let physStartX = 0;
  let physW = 820;

  if (inTunnel) {
    // At p=0.5, scanX lands right at x=414 inside the centered tray (292..528)
    const st = (p - 0.16) / 0.68;
    scanX = lerp(290, 538, st);
    xrayLeftX = 274;
    xrayW = Math.max(0, Math.min(scanX, 546) - 274);
    physStartX = 0;
    // Keep physical tray visible to the left of tunnel (exiting flaps) and right of sweep line
    el.xrayLeftRect.setAttribute('x', String(xrayLeftX));
    el.xrayLeftRect.setAttribute('width', xrayW.toFixed(1));
    el.physRightRect.setAttribute('x', scanX.toFixed(1));
    el.physRightRect.setAttribute('width', Math.max(0, 820 - scanX).toFixed(1));
    el.tunnelScanBeam.setAttribute('x', (scanX - 30).toFixed(1));
    el.tunnelScanBeam.setAttribute('opacity', '0.9');
    el.tunnelScanLine.setAttribute('x1', scanX.toFixed(1));
    el.tunnelScanLine.setAttribute('x2', scanX.toFixed(1));
    el.tunnelScanLine.setAttribute('opacity', '0.95');
  } else {
    el.xrayLeftRect.setAttribute('x', '274');
    el.xrayLeftRect.setAttribute('width', '0');
    el.physRightRect.setAttribute('x', String(physStartX));
    el.physRightRect.setAttribute('width', String(physW));
    el.tunnelScanBeam.setAttribute('opacity', '0');
    el.tunnelScanLine.setAttribute('opacity', '0');
  }

  // Tunnel ambient glow & beacon lamp
  const activeScan = inTunnel ? Math.sin(((p - 0.16) / 0.68) * Math.PI) : 0;
  el.tunnelPulseFill.setAttribute('opacity', (0.04 + activeScan * 0.14).toFixed(2));
  el.beaconHalo.setAttribute('opacity', (0.28 + activeScan * 0.62).toFixed(2));
  if (p >= 0.84) {
    el.beaconDome.setAttribute('fill', '#30c97e');
  } else {
    el.beaconDome.setAttribute('fill', '#f5a524');
  }

  const scanPercent = p < 0.16 ? 0 : p > 0.84 ? 100 : Math.round(((p - 0.16) / 0.68) * 100);

  // Overhead dual-energy amber monitor with HORIZONTAL AMBER SCREEN GHOSTING
  if (p < 0.22) {
    // Standby leading sweep
    el.ghostPrimary.setAttribute('opacity', '0.14');
    el.ghostPrimary.setAttribute('transform', 'translate(-56, 0)');
    el.ghostEcho1.setAttribute('opacity', '0');
    el.ghostEcho2.setAttribute('opacity', '0');
    el.ghostEcho3.setAttribute('opacity', '0');
    el.monitorScanBar.setAttribute('x', lerp(206, 260, p / 0.22).toFixed(1));
    el.monitorScanBar.setAttribute('opacity', '0.45');
    el.monitorStatus.textContent = 'INBOUND · STANDBY';
    el.clearedStamp.setAttribute('opacity', '0');
  } else if (p < 0.82) {
    // Peak scan with vivid lagging amber phosphor ghost echoes!
    const t = (p - 0.22) / 0.6;
    const shift = lerp(-24, 18, t);
    el.ghostPrimary.setAttribute('opacity', '0.96');
    el.ghostPrimary.setAttribute('transform', `translate(${shift.toFixed(1)}, 0)`);
    el.ghostEcho1.setAttribute('opacity', '0.52');
    el.ghostEcho1.setAttribute('transform', `translate(${(shift - 20).toFixed(1)}, 0)`);
    el.ghostEcho2.setAttribute('opacity', '0.32');
    el.ghostEcho2.setAttribute('transform', `translate(${(shift - 42).toFixed(1)}, 0)`);
    el.ghostEcho3.setAttribute('opacity', '0.18');
    el.ghostEcho3.setAttribute('transform', `translate(${(shift - 66).toFixed(1)}, 0)`);
    el.monitorScanBar.setAttribute('x', lerp(260, 560, t).toFixed(1));
    el.monitorScanBar.setAttribute('opacity', '0.88');
    el.monitorStatus.textContent = `SCANNING · ${scanPercent}%`;
    el.clearedStamp.setAttribute('opacity', '0');
  } else {
    // Cleared exit: lingering faded phosphor ghosting + green CLEARED stamp
    const fade = smooth(clamp((p - 0.82) / 0.18));
    el.ghostPrimary.setAttribute('opacity', lerp(0.85, 0.42, fade).toFixed(2));
    el.ghostPrimary.setAttribute('transform', 'translate(18, 0)');
    el.ghostEcho1.setAttribute('opacity', lerp(0.45, 0.22, fade).toFixed(2));
    el.ghostEcho1.setAttribute('transform', 'translate(-4, 0)');
    el.ghostEcho2.setAttribute('opacity', lerp(0.26, 0.12, fade).toFixed(2));
    el.ghostEcho2.setAttribute('transform', 'translate(-26, 0)');
    el.ghostEcho3.setAttribute('opacity', '0');
    el.monitorScanBar.setAttribute('opacity', '0.15');
    el.monitorStatus.textContent = 'VERIFIED · CLEAR';
    el.clearedStamp.setAttribute('opacity', fade.toFixed(2));
  }

  // Telemetry & copy updates
  el.scanPct.textContent = String(scanPercent);
  el.railFill.style.width = `${(p * 100).toFixed(1)}%`;

  el.lbl0.classList.toggle('active', p < 0.28);
  el.lbl1.classList.toggle('active', p >= 0.28 && p < 0.78);
  el.lbl2.classList.toggle('active', p >= 0.78);

  if (p < 0.24) {
    el.statusDot.style.background = '#f5a524';
    el.statusDot.style.boxShadow = '0 0 12px #f5a524';
    el.statusText.textContent = 'Entering Rubber Flaps';
  } else if (p < 0.8) {
    el.statusDot.style.background = '#54d6ed';
    el.statusDot.style.boxShadow = '0 0 14px #54d6ed';
    el.statusText.textContent = 'X-Ray Sweep · Wireframe';
  } else {
    el.statusDot.style.background = '#30c97e';
    el.statusDot.style.boxShadow = '0 0 12px #30c97e';
    el.statusText.textContent = 'Tray Cleared · Restored';
  }
}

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
