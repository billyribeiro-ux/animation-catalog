/**
 * Subway transit line: an octilinear metro route draws station-by-station on scroll, moving a
 * live train beacon along the SVG path while activating transfer lines and an LED arrival board.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the route draw lags behind scroll
const ROUTE_KM = 14.8; // total route distance displayed on the arrival board
const STATIONS = [
  { code: 'M01', name: 'West Pier', x: 76, y: 110, at: 0.0, km: 0.0, labelDy: -24, desc: 'Ferry concourse and western waterfront terminal.', xfers: [{ id: 'L4', color: '#d93829' }] },
  { code: 'M02', name: 'Foundry Sq', x: 210, y: 110, at: 0.19, km: 2.8, labelDy: -24, desc: 'Brickworks market hall and regional bus hub.', xfers: [{ id: 'L4', color: '#d93829' }] },
  { code: 'M03', name: 'Central Hub', x: 320, y: 220, at: 0.41, km: 6.1, labelDy: 34, desc: 'Primary four-level interchange for Blue and Green trunk lines.', xfers: [{ id: 'L4', color: '#d93829' }, { id: 'B2', color: '#1e5bb8' }, { id: 'G1', color: '#1b8a5a' }], lineKey: 'blue' },
  { code: 'M04', name: 'Civic Arcade', x: 455, y: 220, at: 0.60, km: 8.9, labelDy: -24, desc: 'Underground gallery walk beneath the concert plaza.', xfers: [{ id: 'L4', color: '#d93829' }, { id: 'G1', color: '#1b8a5a' }], lineKey: 'green' },
  { code: 'M05', name: 'East Bridge', x: 590, y: 355, at: 0.81, km: 12.0, labelDy: 34, desc: 'Elevated span transfer to the Amber Airport Express.', xfers: [{ id: 'L4', color: '#d93829' }, { id: 'A9', color: '#d48a14' }], lineKey: 'amber' },
  { code: 'M06', name: 'Harbor End', x: 744, y: 355, at: 1.0, km: 14.8, labelDy: -24, desc: 'Deep-water container docks and coastal rail link.', xfers: [{ id: 'L4', color: '#d93829' }] },
];
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const routePath = document.querySelector('[data-route-path]');
const stationsGroup = document.querySelector('[data-stations]');
const trainMarker = document.querySelector('[data-train]');
const stopListEl = document.querySelector('[data-stop-list]');
const stopCodeEl = document.querySelector('[data-stop-code]');
const stopNameEl = document.querySelector('[data-stop-name]');
const stopDescEl = document.querySelector('[data-stop-desc]');
const transfersEl = document.querySelector('[data-transfers]');
const kmEl = document.querySelector('[data-km]');
const etaEl = document.querySelector('[data-eta]');
const statusEl = document.querySelector('[data-status]');
const pctEl = document.querySelector('[data-pct]');

const totalLength = routePath.getTotalLength();
routePath.setAttribute('stroke-dasharray', String(totalLength));
routePath.setAttribute('stroke-dashoffset', String(totalLength));

const xferLines = {
  blue: document.querySelector('[data-xfer-line="blue"]'),
  green: document.querySelector('[data-xfer-line="green"]'),
  amber: document.querySelector('[data-xfer-line="amber"]'),
};

// Build SVG station nodes and arrival-board rows.
const stationNodes = STATIONS.map((s) => {
  const g = document.createElementNS(NS, 'g');
  const isTransfer = s.xfers.length > 1;
  const ring = document.createElementNS(NS, 'circle');
  ring.setAttribute('cx', String(s.x));
  ring.setAttribute('cy', String(s.y));
  ring.setAttribute('r', isTransfer ? '13' : '8.5');
  ring.setAttribute('fill', '#fbfaf6');
  ring.setAttribute('stroke', '#b5bac2');
  ring.setAttribute('stroke-width', isTransfer ? '4' : '3');

  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('cx', String(s.x));
  dot.setAttribute('cy', String(s.y));
  dot.setAttribute('r', isTransfer ? '4.5' : '3');
  dot.setAttribute('fill', '#d93829');
  dot.setAttribute('opacity', '0');

  const label = document.createElementNS(NS, 'text');
  label.setAttribute('x', String(s.x));
  label.setAttribute('y', String(s.y + s.labelDy));
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('class', 'station-label');
  label.textContent = s.name;

  const code = document.createElementNS(NS, 'text');
  code.setAttribute('x', String(s.x));
  code.setAttribute('y', String(s.y + s.labelDy + (s.labelDy < 0 ? -13 : 14)));
  code.setAttribute('text-anchor', 'middle');
  code.setAttribute('class', 'station-code');
  code.textContent = s.code;

  g.append(ring, dot, label, code);
  stationsGroup.appendChild(g);

  const row = document.createElement('div');
  row.className = 'stop-row';
  row.innerHTML = `<span class="code">${s.code}</span><span>${s.name}</span><span class="eta">${s.km.toFixed(1)} km</span>`;
  stopListEl.appendChild(row);

  return { s, ring, dot, label, row };
});

function render(progress) {
  const drawOffset = totalLength * (1 - progress);
  routePath.setAttribute('stroke-dashoffset', drawOffset.toFixed(2));

  const pt = routePath.getPointAtLength(progress * totalLength);
  trainMarker.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);

  let activeIdx = 0;
  for (let i = 0; i < STATIONS.length; i++) {
    if (progress + 0.02 >= STATIONS[i].at) activeIdx = i;
  }

  stationNodes.forEach(({ s, ring, dot, label, row }, idx) => {
    const reached = progress + 0.02 >= s.at;
    ring.setAttribute('stroke', reached ? '#15171a' : '#b5bac2');
    dot.setAttribute('opacity', reached ? '1' : '0');
    label.classList.toggle('reached', reached);
    row.classList.toggle('reached', reached);
    row.classList.toggle('active', idx === activeIdx);
    if (s.lineKey && xferLines[s.lineKey]) {
      xferLines[s.lineKey].setAttribute('opacity', reached ? '0.85' : '0.2');
    }
  });

  const cur = STATIONS[activeIdx];
  stopCodeEl.textContent = `STATION ${cur.code} · ${cur.km.toFixed(1)} KM`;
  stopNameEl.textContent = cur.name;
  stopDescEl.textContent = cur.desc;
  transfersEl.innerHTML = cur.xfers
    .map((x) => `<span class="xfer" style="background:${x.color}">${x.id}</span>`)
    .join('');

  kmEl.textContent = `${(progress * ROUTE_KM).toFixed(1).padStart(4, '0')} km`;
  const remainingStops = Math.max(0, STATIONS.length - 1 - activeIdx);
  etaEl.textContent = remainingStops === 0 ? 'ARRIVED' : `${String(remainingStops * 3).padStart(2, '0')} min`;
  statusEl.textContent = progress < 0.04 ? 'BOARDING' : progress > 0.96 ? 'TERMINUS' : 'IN TRANSIT';
  pctEl.textContent = `Route ${String(Math.round(progress * 100)).padStart(3, '0')}%`;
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
