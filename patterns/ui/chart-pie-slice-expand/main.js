/**
 * Pie slices expanding radially outward on hover. Each wedge translates along its bisecting
 * vector with an elastic pop while sibling wedges subtly dim, updating the portfolio detail
 * readout and synchronized legend row.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DISTANCE = 26; // px a hovered pie slice slides outward along its bisector
const EXPAND_DURATION = 0.45; // seconds for the outward pop-out tween
const EXPAND_EASE = 'back.out(1.8)';
const DIM_OPACITY = 0.56; // opacity of non-hovered slices while one slice is focused
const RADIUS = 166; // outer radius of the pie in SVG units
const SLICES = [
  { name: 'Global Equities', pct: 34, amount: '$816k', yield: '+14.2%', color: '#e5b254' },
  { name: 'Private Credit', pct: 19, amount: '$456k', yield: '+8.6%', color: '#d96b4c' },
  { name: 'Treasury Bonds', pct: 22, amount: '$528k', yield: '+5.4%', color: '#5b8fd9' },
  { name: 'Real Assets', pct: 15, amount: '$360k', yield: '+7.9%', color: '#5ea882' },
  { name: 'Liquidity Reserve', pct: 10, amount: '$240k', yield: '+4.8%', color: '#9c74cf' },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 220;
const CY = 220;

const stageEl = document.querySelector('[data-pie-stage]');
const slicesGroup = document.querySelector('[data-slices]');
const legendEl = document.querySelector('[data-legend]');
const detailBox = document.querySelector('[data-detail-box]');
const detailTitle = document.querySelector('[data-detail-title]');
const detailShare = document.querySelector('[data-detail-share]');
const detailVal = document.querySelector('[data-detail-val]');
const detailYield = document.querySelector('[data-detail-yield]');
const hintEl = document.querySelector('[data-hint]');

const degToRad = (deg) => (deg * Math.PI) / 180;

function polar(cx, cy, r, deg) {
  const rad = degToRad(deg);
  return { x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r };
}

function wedgePath(startDeg, endDeg, r) {
  const p1 = polar(CX, CY, r, startDeg);
  const p2 = polar(CX, CY, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${CX} ${CY} L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} Z`;
}

let cursorDeg = -90;
const items = SLICES.map((slice, index) => {
  const sweep = (slice.pct / 100) * 360;
  const startDeg = cursorDeg;
  const endDeg = cursorDeg + sweep;
  const midDeg = startDeg + sweep / 2;
  cursorDeg = endDeg;

  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', 'slice-group');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', wedgePath(startDeg, endDeg, RADIUS));
  path.setAttribute('fill', slice.color);
  path.setAttribute('stroke', '#15171c');
  path.setAttribute('stroke-width', '2.5');
  group.appendChild(path);

  const labelPos = polar(CX, CY, RADIUS * 0.64, midDeg);
  const text = document.createElementNS(SVG_NS, 'text');
  text.setAttribute('x', labelPos.x.toFixed(1));
  text.setAttribute('y', (labelPos.y + 4).toFixed(1));
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('class', 'slice-pct');
  text.textContent = `${slice.pct}%`;
  group.appendChild(text);

  slicesGroup.appendChild(group);

  const li = document.createElement('li');
  li.className = 'leg-row';
  li.innerHTML = `
    <span class="dot" style="background:${slice.color}"></span>
    <span class="leg-name">${slice.name}</span>
    <span class="leg-amt">${slice.amount}</span>
    <span class="leg-pct">${slice.pct}%</span>
  `;
  li.addEventListener('pointerenter', () => setActive(index));
  li.addEventListener('pointerleave', () => setActive(-1));
  legendEl.appendChild(li);

  return { slice, index, startDeg, endDeg, midDeg, group, path, li };
});

let activeIndex = -1;

function setActive(index) {
  if (index === activeIndex) return;
  activeIndex = index;

  items.forEach((item) => {
    const isHit = item.index === index;
    const rad = degToRad(item.midDeg);
    const tx = isHit ? Math.cos(rad) * EXPAND_DISTANCE : 0;
    const ty = isHit ? Math.sin(rad) * EXPAND_DISTANCE : 0;

    gsap.to(item.group, {
      x: tx,
      y: ty,
      opacity: index === -1 || isHit ? 1 : DIM_OPACITY,
      duration: EXPAND_DURATION,
      ease: isHit ? EXPAND_EASE : 'power2.out',
      overwrite: 'auto',
    });

    item.path.setAttribute('filter', isHit ? 'url(#sliceGlow)' : 'none');
    item.li.classList.toggle('active', isHit);
  });

  if (index === -1) {
    detailTitle.textContent = 'Total Endowment';
    detailShare.textContent = '100%';
    detailShare.style.color = '#d6a957';
    detailBox.style.borderLeftColor = '#d6a957';
    detailVal.textContent = '$2.40M';
    detailYield.textContent = '+9.8%';
    hintEl.textContent = 'Hover a slice';
  } else {
    const s = items[index].slice;
    detailTitle.textContent = s.name;
    detailShare.textContent = `${s.pct}%`;
    detailShare.style.color = s.color;
    detailBox.style.borderLeftColor = s.color;
    detailVal.textContent = s.amount;
    detailYield.textContent = s.yield;
    hintEl.textContent = `${s.name} · Expanded`;
  }
}

function hitTestPointer(event) {
  const rect = stageEl.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  const maxR = (rect.width / 2) * (RADIUS / 220) + 28;
  if (dist > maxR) {
    setActive(-1);
    return;
  }
  // Exact center resolves to the primary slice so center-point hovers always engage cleanly.
  if (dist < 10) {
    setActive(0);
    return;
  }
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg < -90) deg += 360;
  const hit = items.find((item) => deg >= item.startDeg && deg < item.endDeg);
  setActive(hit ? hit.index : 0);
}

stageEl.addEventListener('pointermove', hitTestPointer);
stageEl.addEventListener('pointerenter', hitTestPointer);
stageEl.addEventListener('pointerleave', () => setActive(-1));
