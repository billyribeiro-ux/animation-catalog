import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

const PORTS = [
  { id: 'PWR', x: 372 },
  { id: 'SYS', x: 432 },
  { id: 'WAN', x: 492 },
  { id: 'LAN 1', x: 552 },
  { id: 'LAN 2', x: 612 },
  { id: '5 GHz', x: 672 },
  { id: 'MESH', x: 732 },
];

const ledRow = document.getElementById('ledRow');
const ledReflections = document.getElementById('ledReflections');
const barGroup = document.getElementById('barGroup');
const waveLine = document.getElementById('waveLine');
const poolBlue = document.getElementById('poolBlue');
const poolAmber = document.getElementById('poolAmber');
const poolGreen = document.getElementById('poolGreen');
const innerVentGlow = document.getElementById('innerVentGlow');
const ventStop0 = document.getElementById('ventStop0');
const ventStop1 = document.getElementById('ventStop1');
const teleRate = document.getElementById('teleRate');
const teleState = document.getElementById('teleState');
const kicker = document.getElementById('kicker');
const stageCopy = document.getElementById('stageCopy');
const steps = [...document.querySelectorAll('.step')];

// Create optical LED light pipes + desk mirror streaks
const ledNodes = PORTS.map((port) => {
  const g = document.createElementNS(SVG_NS, 'g');

  const halo = document.createElementNS(SVG_NS, 'circle');
  halo.setAttribute('cx', port.x);
  halo.setAttribute('cy', 236);
  halo.setAttribute('r', 26);
  halo.setAttribute('fill', '#2f9cff');
  halo.setAttribute('opacity', '0');
  halo.setAttribute('filter', 'url(#glowBlur)');

  const lensRing = document.createElementNS(SVG_NS, 'rect');
  lensRing.setAttribute('x', port.x - 13);
  lensRing.setAttribute('y', 229);
  lensRing.setAttribute('width', 26);
  lensRing.setAttribute('height', 12);
  lensRing.setAttribute('rx', 6);
  lensRing.setAttribute('fill', '#0d121a');
  lensRing.setAttribute('stroke', 'rgba(255,255,255,0.16)');
  lensRing.setAttribute('stroke-width', '0.8');

  const core = document.createElementNS(SVG_NS, 'rect');
  core.setAttribute('x', port.x - 9);
  core.setAttribute('y', 232);
  core.setAttribute('width', 18);
  core.setAttribute('height', 6);
  core.setAttribute('rx', 3);
  core.setAttribute('fill', '#1c2430');

  const spec = document.createElementNS(SVG_NS, 'line');
  spec.setAttribute('x1', port.x - 6);
  spec.setAttribute('x2', port.x + 6);
  spec.setAttribute('y1', 233.6);
  spec.setAttribute('y2', 233.6);
  spec.setAttribute('stroke', '#ffffff');
  spec.setAttribute('stroke-width', '1.4');
  spec.setAttribute('stroke-linecap', 'round');
  spec.setAttribute('opacity', '0');

  const label = document.createElementNS(SVG_NS, 'text');
  label.setAttribute('x', port.x);
  label.setAttribute('y', 253);
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('font-size', '8.2');
  label.setAttribute('font-weight', '700');
  label.setAttribute('letter-spacing', '0.1em');
  label.setAttribute('fill', '#6f7e94');
  label.textContent = port.id;

  g.append(halo, lensRing, core, spec, label);
  ledRow.appendChild(g);

  // Desk vertical light smear directly underneath each LED
  const ref = document.createElementNS(SVG_NS, 'ellipse');
  ref.setAttribute('cx', port.x);
  ref.setAttribute('cy', 302);
  ref.setAttribute('rx', 20);
  ref.setAttribute('ry', 26);
  ref.setAttribute('fill', '#2f9cff');
  ref.setAttribute('opacity', '0');
  ref.setAttribute('filter', 'url(#glowBlur)');
  ledReflections.appendChild(ref);

  return { port, halo, core, spec, label, ref };
});

// Create throughput spectrum bars
const BAR_COUNT = 26;
const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const r = document.createElementNS(SVG_NS, 'rect');
  r.setAttribute('x', i * 9.8);
  r.setAttribute('width', 6.5);
  r.setAttribute('rx', 1.5);
  r.setAttribute('y', 40);
  r.setAttribute('height', 4);
  r.setAttribute('fill', '#2f9cff');
  r.setAttribute('opacity', '0.35');
  barGroup.appendChild(r);
  bars.push(r);
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(t) {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
}

function applyLed(node, color, intensity) {
  const v = clamp(intensity);
  node.core.setAttribute('fill', v > 0.08 ? color : '#181e28');
  node.halo.setAttribute('fill', color);
  node.halo.setAttribute('opacity', String(v * 0.92));
  node.halo.setAttribute('r', String(18 + v * 22));
  node.spec.setAttribute('opacity', String(v * 0.95));
  node.label.setAttribute('fill', v > 0.3 ? '#e8f0fc' : '#657388');
  node.ref.setAttribute('fill', color);
  node.ref.setAttribute('opacity', String(v * 0.56));
  node.ref.setAttribute('ry', String(18 + v * 28));
}

function render(progress) {
  const p = clamp(progress);

  // Three distinct envelopes: POST march (0..0.34), Data flood strobe (0.34..0.72), Calm breathing (0.72..1.0)
  const floodMix = smooth((p - 0.16) / 0.24) * (1 - smooth((p - 0.62) / 0.24));
  const steadyMix = smooth((p - 0.68) / 0.28);
  const postMix = clamp(1 - floodMix - steadyMix * 0.9);

  // Blue lens glow strong in POST + steady, amber & green blazing during flood
  poolBlue.setAttribute('opacity', String(lerp(0.58, 0.95, steadyMix) * (1 - floodMix * 0.55)));
  poolAmber.setAttribute('opacity', String(floodMix * 0.95));
  poolGreen.setAttribute('opacity', String(floodMix * 0.88));

  const ventColor = floodMix > 0.45 ? '#ff9c1f' : '#2f9cff';
  ventStop0.setAttribute('stop-color', ventColor);
  ventStop1.setAttribute('stop-color', floodMix > 0.45 ? '#22f584' : '#2f9cff');
  innerVentGlow.setAttribute('opacity', String(0.32 + floodMix * 0.72 + steadyMix * 0.18));

  // Individual LED patterns per stage
  const floodPalette = ['#22f584', '#ff9c1f', '#ff9c1f', '#22f584', '#ff9c1f', '#22f584', '#2f9cff'];

  ledNodes.forEach((node, idx) => {
    // Stage 0: POST march across first 3 LEDs
    const marchCenter = p * 10;
    const postDist = Math.abs(idx - Math.min(2.2, marchCenter));
    const postVal = idx === 0 ? 0.95 : Math.max(0.06, 1 - postDist * 0.72);
    const postCol = idx === 0 ? '#5ad1ff' : '#2f9cff';

    // Stage 1: Data flood strobing amber & green at vivid varying peaks
    const strobe = 0.62 + 0.38 * Math.abs(Math.sin(p * 34 + idx * 1.9));
    const floodVal = clamp(strobe * (idx === 0 ? 1 : 0.88 + 0.12 * Math.cos(idx * 2.1)));
    const floodCol = floodPalette[idx];

    // Stage 2: Calm uniform breathing blue on active ports, soft cyan on mesh
    const breath = 0.68 + 0.22 * Math.sin(p * Math.PI * 3);
    const steadyActive = idx === 0 || idx === 2 || idx === 5 || idx === 6;
    const steadyVal = steadyActive ? breath : 0.22 * breath;
    const steadyCol = idx === 6 ? '#3bd6ff' : '#2f9cff';

    // Pick dominant stage appearance cleanly
    if (floodMix > 0.35) {
      applyLed(node, floodCol, Math.max(floodVal * floodMix, 0.2));
    } else if (steadyMix > 0.35) {
      applyLed(node, steadyCol, steadyVal);
    } else {
      applyLed(node, postCol, postVal * Math.max(postMix, 0.45));
    }
  });

  // Update waveform bars & path
  let d = '';
  for (let i = 0; i < BAR_COUNT; i++) {
    const x = i * 9.8 + 3.2;
    let h;
    let col;
    if (floodMix > 0.35) {
      h = 12 + 30 * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + p * 22)));
      col = i % 2 === 0 ? '#ff9c1f' : '#22f584';
    } else if (steadyMix > 0.35) {
      h = 9 + 7 * Math.sin(i * 0.42 + p * 8);
      col = '#2f9cff';
    } else {
      h = i < 7 ? 16 - i * 1.6 : 4;
      col = '#4ab4ff';
    }
    const y = 43 - h;
    bars[i].setAttribute('y', y.toFixed(1));
    bars[i].setAttribute('height', h.toFixed(1));
    bars[i].setAttribute('fill', col);
    bars[i].setAttribute('opacity', floodMix > 0.35 ? '0.88' : '0.45');
    d += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${(y - 1).toFixed(1)} `;
  }
  waveLine.setAttribute('d', d);
  const liveCol = floodMix > 0.35 ? '#ff9c1f' : steadyMix > 0.35 ? '#2f9cff' : '#52b8ff';
  waveLine.setAttribute('stroke', liveCol);
  document.documentElement.style.setProperty('--accent-live', liveCol);

  // Editorial readout copy
  let activeIdx = 0;
  if (floodMix > 0.35) {
    activeIdx = 1;
    const rate = Math.round(680 + 262.8 * floodMix + Math.sin(p * 18) * 38);
    teleRate.textContent = `${rate}.8 Mbps`;
    teleState.textContent = 'BURST FLOOD';
    kicker.textContent = 'AX-9400 · Peak Traffic';
    stageCopy.textContent = 'A sudden data flood drives every port strobe hot in amber and green while light pours through the perforated top grille.';
  } else if (steadyMix > 0.35) {
    activeIdx = 2;
    teleRate.textContent = '18.4 Mbps';
    teleState.textContent = 'STEADY STATE';
    kicker.textContent = 'AX-9400 · Calm Link';
    stageCopy.textContent = 'Traffic subsides into a quiet steady-state link: sapphire blue lenses breathe softly across the glossy tabletop.';
  } else {
    activeIdx = 0;
    teleRate.textContent = '0.4 Mbps';
    teleState.textContent = 'POST MARCH';
    kicker.textContent = 'AX-9400 · Power-On Self Test';
    stageCopy.textContent = 'Boot diagnostics march a single blue pulse across the optical light pipes while downstream ports wait in standby.';
  }
  steps.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
}

const proxy = { t: 0 };
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
} else {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.t),
  });
}
