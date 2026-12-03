/**
 * Polar radar sweep: a pinned SVG radar beam sweeps 360 degrees with scroll, dynamically lighting
 * up directional contact blips with phosphor persistence and illuminating sector telemetry cards.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the radar beam lags behind scroll
const START_AZIMUTH = 18; // starting compass bearing in degrees at scroll zero
const SWEEP_SPAN = 320; // degrees swept across the full scroll track
const CONTACTS = [
  { id: 'ALFA-01', sector: 'SECTOR NE', az: 24, r: 142, color: '#38f2a8' },
  { id: 'ORION-07', sector: 'SECTOR SE', az: 118, r: 190, color: '#ffb347' },
  { id: 'DELTA-04', sector: 'SECTOR SW', az: 202, r: 112, color: '#38f2a8' },
  { id: 'REEF-12', sector: 'SECTOR NW', az: 326, r: 168, color: '#38f2a8' },
];
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const ticksGroup = document.querySelector('[data-ticks]');
const blipsGroup = document.querySelector('[data-blips]');
const sweepGroup = document.querySelector('[data-sweep]');
const azEl = document.querySelector('[data-az]');
const lockEl = document.querySelector('[data-lock]');
const sweepPctEl = document.querySelector('[data-sweep-pct]');
const sectorCodeEl = document.querySelector('[data-sector-code]');
const sectorCards = [...document.querySelectorAll('[data-sector]')];
const sigFills = [...document.querySelectorAll('[data-sig]')];

// Draw 72 compass ticks around the outer perimeter.
for (let deg = 0; deg < 360; deg += 5) {
  const rad = ((deg - 90) * Math.PI) / 180;
  const major = deg % 30 === 0;
  const r1 = major ? 231 : 237;
  const r2 = 244;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', (280 + Math.cos(rad) * r1).toFixed(1));
  line.setAttribute('y1', (280 + Math.sin(rad) * r1).toFixed(1));
  line.setAttribute('x2', (280 + Math.cos(rad) * r2).toFixed(1));
  line.setAttribute('y2', (280 + Math.sin(rad) * r2).toFixed(1));
  line.setAttribute('stroke', major ? 'rgba(56,242,168,0.52)' : 'rgba(56,242,168,0.2)');
  line.setAttribute('stroke-width', major ? '1.5' : '1');
  ticksGroup.appendChild(line);
}

// Create radar contact blip groups at exact polar coordinates.
const blipNodes = CONTACTS.map((c) => {
  const rad = ((c.az - 90) * Math.PI) / 180;
  const x = 280 + Math.cos(rad) * c.r;
  const y = 280 + Math.sin(rad) * c.r;

  const g = document.createElementNS(NS, 'g');
  g.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);

  const halo = document.createElementNS(NS, 'circle');
  halo.setAttribute('r', '22');
  halo.setAttribute('fill', 'none');
  halo.setAttribute('stroke', c.color);
  halo.setAttribute('stroke-width', '1.4');

  const core = document.createElementNS(NS, 'circle');
  core.setAttribute('r', '5.5');
  core.setAttribute('fill', c.color);

  const tag = document.createElementNS(NS, 'text');
  tag.setAttribute('x', '14');
  tag.setAttribute('y', '4');
  tag.setAttribute('fill', c.color);
  tag.setAttribute('font-size', '10');
  tag.setAttribute('font-family', 'ui-monospace, Menlo, monospace');
  tag.textContent = c.id;

  g.append(halo, core, tag);
  blipsGroup.appendChild(g);
  return { c, halo, core, tag };
});

function angularDelta(beam, target) {
  let diff = (beam - target + 360) % 360;
  if (diff > 180) diff -= 360;
  return diff;
}

function render(progress) {
  const az = (START_AZIMUTH + progress * SWEEP_SPAN) % 360;
  sweepGroup.setAttribute('transform', `rotate(${az.toFixed(2)} 280 280)`);

  let bestIdx = 0;
  let bestScore = -1;

  blipNodes.forEach(({ c, halo, core, tag }, idx) => {
    const delta = angularDelta(az, c.az);
    const absDist = Math.abs(delta);
    // Phosphor flare peaks when beam is close or has recently swept past the contact.
    const behind = delta >= 0 && delta < 95 ? 1 - delta / 95 : 0;
    const proximity = Math.max(0, 1 - absDist / 52);
    const energy = Math.max(0.22, Math.max(proximity, behind * 0.85));

    halo.setAttribute('r', (11 + energy * 15).toFixed(1));
    halo.setAttribute('opacity', (energy * 0.9).toFixed(2));
    core.setAttribute('opacity', Math.min(1, 0.3 + energy * 0.85).toFixed(2));
    tag.setAttribute('opacity', Math.min(1, 0.25 + energy * 0.85).toFixed(2));

    gsap.set(sigFills[idx], { scaleX: 0.18 + energy * 0.82 });

    if (energy > bestScore) {
      bestScore = energy;
      bestIdx = idx;
    }
  });

  sectorCards.forEach((card, idx) => card.classList.toggle('active', idx === bestIdx));

  const active = CONTACTS[bestIdx];
  azEl.textContent = `${String(Math.round(az)).padStart(3, '0')}°`;
  lockEl.textContent = active.id;
  sectorCodeEl.textContent = active.sector;
  sweepPctEl.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;
}

render(0);

const proxy = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(proxy.progress);
  },
}, 0);
