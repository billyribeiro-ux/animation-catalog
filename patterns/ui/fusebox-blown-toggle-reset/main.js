import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.55,
  toggleDropPx: 30,
};

const el = {
  healthyModules: document.getElementById('healthyModules'),
  bay3Glow: document.getElementById('bay3Glow'),
  oldFuseCartridge: document.getElementById('oldFuseCartridge'),
  oldFilamentIntact: document.getElementById('oldFilamentIntact'),
  oldFilamentGlow: document.getElementById('oldFilamentGlow'),
  oldFilamentBroken: document.getElementById('oldFilamentBroken'),
  sootOverlay: document.getElementById('sootOverlay'),
  windowScorchRing: document.getElementById('windowScorchRing'),
  bay3GlassSheen: document.getElementById('bay3GlassSheen'),
  freshFuseCartridge: document.getElementById('freshFuseCartridge'),
  lamp3Glow: document.getElementById('lamp3Glow'),
  lamp3Core: document.getElementById('lamp3Core'),
  toggleFlag: document.getElementById('toggleFlag'),
  toggleFlagText: document.getElementById('toggleFlagText'),
  toggleHandle: document.getElementById('toggleHandle'),
  incomingFuseBadge: document.getElementById('incomingFuseBadge'),
  spentTrayGroup: document.getElementById('spentTrayGroup'),
  faultBadge: document.getElementById('faultBadge'),
  ampVal: document.getElementById('ampVal'),
  voltVal: document.getElementById('voltVal'),
  breakerVal: document.getElementById('breakerVal'),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  railFill: document.getElementById('railFill'),
  lbl0: document.getElementById('lbl0'),
  lbl1: document.getElementById('lbl1'),
  lbl2: document.getElementById('lbl2'),
};

const MODULES = [
  { x: 86, label: '01 · LIGHT', rating: '6A' },
  { x: 196, label: '02 · RING', rating: '20A' },
  // x=304 reserved for hero bay 03 · KILN
  { x: 428, label: '04 · HVAC', rating: '16A' },
  { x: 538, label: '05 · PUMP', rating: '10A' },
  { x: 608, label: '06 · BENCH', rating: '16A' },
];

// Evenly spaced sibling modules across cabinet (x=84..696 excluding hero bay 304..418)
const SIDE_BAYS = [
  { x: 88, w: 98, label: '01 · LIGHT', rating: '6A' },
  { x: 196, w: 98, label: '02 · RING', rating: '20A' },
  { x: 428, w: 86, label: '04 · HVAC', rating: '16A' },
  { x: 522, w: 86, label: '05 · PUMP', rating: '10A' },
  { x: 616, w: 82, label: '06 · LAB', rating: '16A' },
];

function svgEl(tag, attrs = {}) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, String(v)));
  return n;
}

function buildHealthyModules() {
  SIDE_BAYS.forEach((m) => {
    const cx = m.x + m.w / 2;
    const g = svgEl('g');

    g.appendChild(svgEl('rect', {
      x: m.x, y: 126, width: m.w, height: 332, rx: 6,
      fill: 'url(#moduleFace)', stroke: '#a9a396', 'stroke-width': 1.4,
    }));

    // Top screw
    g.appendChild(svgEl('circle', { cx, cy: 146, r: 8.5, fill: '#c9c2b2', stroke: '#857f72', 'stroke-width': 1 }));
    g.appendChild(svgEl('circle', { cx, cy: 146, r: 5, fill: '#c89b49' }));
    g.appendChild(svgEl('line', { x1: cx - 5, y1: 146, x2: cx + 5, y2: 146, stroke: '#5c4114', 'stroke-width': 1.8 }));

    // Label strip
    g.appendChild(svgEl('rect', { x: m.x + 8, y: 164, width: m.w - 16, height: 24, rx: 3, fill: '#2c3138' }));
    const lt = svgEl('text', {
      x: cx, y: 179.5, 'text-anchor': 'middle',
      'font-family': 'Mona Sans Var, sans-serif', 'font-size': m.w < 90 ? 8.5 : 9.5,
      'font-weight': 700, 'letter-spacing': 0.7, fill: '#f2efe7',
    });
    lt.textContent = m.label;
    g.appendChild(lt);

    // Clear glass fuse window with gleaming copper caps & intact wire
    g.appendChild(svgEl('rect', { x: cx - 22, y: 196, width: 44, height: 106, rx: 5, fill: '#1b2127', stroke: '#979184', 'stroke-width': 1.4 }));
    g.appendChild(svgEl('rect', { x: cx - 15, y: 202, width: 30, height: 14, rx: 1, fill: 'url(#copperCap)' }));
    g.appendChild(svgEl('rect', { x: cx - 15, y: 280, width: 30, height: 14, rx: 1, fill: 'url(#copperCap)' }));
    g.appendChild(svgEl('line', { x1: cx, y1: 216, x2: cx, y2: 280, stroke: '#e8d08e', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
    g.appendChild(svgEl('rect', { x: cx - 17, y: 200, width: 34, height: 98, rx: 4, fill: 'url(#glassTube)' }));

    // Rating & green LED lamp
    const rt = svgEl('text', {
      x: cx - 12, y: 330, 'text-anchor': 'middle',
      'font-family': 'Mona Sans Var, sans-serif', 'font-size': 12, 'font-weight': 800, fill: '#22262c',
    });
    rt.textContent = m.rating;
    g.appendChild(rt);

    g.appendChild(svgEl('circle', { cx: cx + 18, cy: 325, r: 16, fill: 'url(#lampGreenGlow)', opacity: 0.72 }));
    g.appendChild(svgEl('circle', { cx: cx + 18, cy: 325, r: 7.5, fill: '#22262c' }));
    g.appendChild(svgEl('circle', { cx: cx + 18, cy: 325, r: 5.2, fill: '#21c56d' }));

    // Toggle UP (healthy ON)
    g.appendChild(svgEl('rect', { x: cx - 22, y: 346, width: 44, height: 70, rx: 5, fill: '#262b32', stroke: '#8f897b', 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: cx - 14, y: 392, width: 28, height: 16, rx: 2, fill: '#1ea861' }));
    const ft = svgEl('text', {
      x: cx, y: 403.5, 'text-anchor': 'middle',
      'font-family': 'Inter Var, sans-serif', 'font-size': 8.5, 'font-weight': 800, fill: '#ffffff',
    });
    ft.textContent = 'I';
    g.appendChild(ft);
    g.appendChild(svgEl('rect', { x: cx - 26, y: 352, width: 52, height: 24, rx: 4, fill: '#1d2025' }));
    g.appendChild(svgEl('rect', { x: cx - 23, y: 355, width: 46, height: 8, rx: 2, fill: '#4c535e' }));

    // Bottom screw
    g.appendChild(svgEl('circle', { cx, cy: 438, r: 8.5, fill: '#c9c2b2', stroke: '#857f72', 'stroke-width': 1 }));
    g.appendChild(svgEl('circle', { cx, cy: 438, r: 5, fill: '#c89b49' }));
    g.appendChild(svgEl('line', { x1: cx - 5, y1: 438, x2: cx + 5, y2: 438, stroke: '#5c4114', 'stroke-width': 1.8 }));

    el.healthyModules.appendChild(g);
  });
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function render(progress) {
  const p = clamp(progress);

  // Key timeline stages:
  // 0.00 - 0.24: healthy board, load climbing
  // 0.24 - 0.42: overload hits -> fuse window clouds black, toggle snaps DOWN
  // 0.42 - 0.62: blown black window state clearly held at stop 0.5
  // 0.62 - 0.86: spent blackened cartridge slides down/out, fresh fuse slides home
  // 0.86 - 1.00: toggle snaps UP, circuit lamp glows crisp emerald green

  const soot = p < 0.2 ? 0 : p < 0.36 ? smooth((p - 0.2) / 0.16) : 1;
  const blown = p >= 0.28;
  const toggleDown =
    p < 0.26
      ? 0
      : p < 0.33
      ? smooth((p - 0.26) / 0.07)
      : p < 0.8
      ? 1
      : p < 0.9
      ? 1 - smooth((p - 0.8) / 0.1)
      : 0;

  // Slide swap: 0.62..0.82
  const swap = p < 0.62 ? 0 : p < 0.82 ? smooth((p - 0.62) / 0.2) : 1;
  const oldDropY = swap * 124;
  const freshSlideY = lerp(-124, 0, swap);

  el.sootOverlay.setAttribute('opacity', soot.toFixed(2));
  el.windowScorchRing.setAttribute('opacity', (soot * (1 - swap) * 0.95).toFixed(2));
  el.bay3GlassSheen.setAttribute('opacity', (1 - soot * (1 - swap) * 0.78).toFixed(2));
  el.oldFilamentIntact.setAttribute('opacity', blown ? '0' : '1');
  el.oldFilamentGlow.setAttribute('opacity', blown ? '0' : '0.9');
  el.oldFilamentBroken.setAttribute('opacity', blown ? '1' : '0');

  el.oldFuseCartridge.setAttribute('transform', `translate(0, ${oldDropY.toFixed(1)})`);
  el.freshFuseCartridge.setAttribute('transform', `translate(0, ${freshSlideY.toFixed(1)})`);

  // Toggle handle drop & hazard flag
  el.toggleHandle.setAttribute('transform', `translate(0, ${(toggleDown * CONFIG.toggleDropPx).toFixed(1)})`);
  if (toggleDown > 0.5) {
    el.toggleFlag.setAttribute('y', '354');
    el.toggleFlag.setAttribute('fill', '#d6362c');
    el.toggleFlagText.setAttribute('y', '365');
    el.toggleFlagText.textContent = '0';
  } else {
    el.toggleFlag.setAttribute('y', '394');
    el.toggleFlag.setAttribute('fill', '#1ea861');
    el.toggleFlagText.setAttribute('y', '405');
    el.toggleFlagText.textContent = 'I';
  }

  // Lamp state + bay 03 fault outline
  const isResetGreen = p >= 0.88;
  const isFaultVisible = p >= 0.28 && p < 0.86;

  if (isFaultVisible) {
    el.lamp3Core.setAttribute('fill', '#3c302f');
    el.lamp3Glow.setAttribute('opacity', '0');
    el.bay3Glow.setAttribute('stroke', '#d6362c');
    el.bay3Glow.setAttribute('opacity', '0.88');
  } else if (isResetGreen) {
    el.lamp3Core.setAttribute('fill', '#22d474');
    el.lamp3Glow.setAttribute('fill', 'url(#lampGreenGlow)');
    el.lamp3Glow.setAttribute('opacity', '1');
    el.bay3Glow.setAttribute('stroke', '#1ea861');
    el.bay3Glow.setAttribute('opacity', '0.85');
  } else {
    el.lamp3Core.setAttribute('fill', '#22c76e');
    el.lamp3Glow.setAttribute('fill', 'url(#lampGreenGlow)');
    el.lamp3Glow.setAttribute('opacity', '0.78');
    el.bay3Glow.setAttribute('opacity', '0');
  }

  // Contextual badges
  el.faultBadge.setAttribute('opacity', p >= 0.3 && p < 0.68 ? '1' : '0');
  el.incomingFuseBadge.setAttribute('opacity', p >= 0.6 && p < 0.84 ? '1' : '0');
  el.spentTrayGroup.setAttribute('opacity', swap > 0.78 ? ((swap - 0.78) / 0.22).toFixed(2) : '0');

  // Readouts
  let amp;
  if (p < 0.28) amp = lerp(12.4, 24.8, p / 0.28);
  else if (p < 0.85) amp = 0;
  else amp = lerp(0, 11.8, (p - 0.85) / 0.15);

  el.ampVal.textContent = amp.toFixed(1);
  el.voltVal.textContent = isFaultVisible ? '0' : '230';
  el.railFill.style.width = `${(p * 100).toFixed(1)}%`;

  el.lbl0.classList.toggle('active', p < 0.3);
  el.lbl1.classList.toggle('active', p >= 0.3 && p < 0.74);
  el.lbl2.classList.toggle('active', p >= 0.74);

  if (p < 0.28) {
    el.breakerVal.textContent = 'ON';
    el.breakerVal.style.color = '#168049';
    el.statusDot.style.background = '#1ea861';
    el.statusDot.style.boxShadow = '0 0 10px rgba(30,168,97,0.65)';
    el.statusText.textContent = 'Board Nominal · Online';
  } else if (p < 0.84) {
    el.breakerVal.textContent = 'TRIP';
    el.breakerVal.style.color = '#c72e24';
    el.statusDot.style.background = '#d6362c';
    el.statusDot.style.boxShadow = '0 0 12px rgba(214,54,44,0.75)';
    el.statusText.textContent = p >= 0.62 ? 'Replacing Cartridge…' : 'Fault · Window Blown';
  } else {
    el.breakerVal.textContent = 'ON';
    el.breakerVal.style.color = '#168049';
    el.statusDot.style.background = '#1ea861';
    el.statusDot.style.boxShadow = '0 0 12px rgba(30,168,97,0.8)';
    el.statusText.textContent = 'Reset · Circuit Green';
  }
}

buildHealthyModules();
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
