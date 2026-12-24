import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 340;
const CY = 360;
const BOLT_COUNT = 12;
const WHEEL_FINAL_DEG = 450; // 1.25 turns -> spokes settle cleanly crossed in X posture

const makeSvg = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// Build outer architectural frame rivets
const frameRivets = document.getElementById('frame-rivets');
for (let i = 0; i < 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  const x = CX + Math.cos(a) * 263;
  const y = CY + Math.sin(a) * 263;
  frameRivets.appendChild(
    makeSvg('circle', {
      cx: x.toFixed(1),
      cy: y.toFixed(1),
      r: '3.2',
      fill: '#20252b',
      stroke: '#6c7580',
      'stroke-width': '1',
    })
  );
}

// Build inner recessed scale ticks
const innerTicks = document.getElementById('inner-ticks');
for (let i = 0; i < 72; i++) {
  const a = (i / 72) * Math.PI * 2;
  const r0 = i % 6 === 0 ? 168 : 176;
  const r1 = 186;
  innerTicks.appendChild(
    makeSvg('line', {
      x1: (CX + Math.cos(a) * r0).toFixed(1),
      y1: (CY + Math.sin(a) * r0).toFixed(1),
      x2: (CX + Math.cos(a) * r1).toFixed(1),
      y2: (CY + Math.sin(a) * r1).toFixed(1),
      stroke: i % 6 === 0 ? '#d5b166' : '#636c76',
      'stroke-width': i % 6 === 0 ? '1.8' : '1',
    })
  );
}

// Build 12 radial sockets, bolts, cam links, and thunk pulse rings
const boltSockets = document.getElementById('bolt-sockets');
const boltsLayer = document.getElementById('bolts-layer');
const camLinks = document.getElementById('cam-links');
const thunkRings = document.getElementById('thunk-rings');
const bolts = [];
const thunkEls = [];

for (let i = 0; i < BOLT_COUNT; i++) {
  const deg = (i / BOLT_COUNT) * 360 - 90;
  const rad = (deg * Math.PI) / 180;

  // Dark socket pocket recessed into outer steel jamb
  const sockG = makeSvg('g', { transform: `rotate(${deg} ${CX} ${CY})` });
  sockG.appendChild(
    makeSvg('rect', {
      x: CX + 210,
      y: CY - 15,
      width: 48,
      height: 30,
      rx: 4,
      fill: '#07080a',
      stroke: '#3c434b',
      'stroke-width': '1.2',
    })
  );
  sockG.appendChild(
    makeSvg('rect', {
      x: CX + 247,
      y: CY - 9,
      width: 4,
      height: 18,
      rx: 2,
      fill: '#1e2329',
      id: `socket-end-${i}`,
    })
  );
  boltSockets.appendChild(sockG);

  // Machined steel bolt rod sliding outward from behind door face
  const boltG = makeSvg('g', { transform: `rotate(${deg} ${CX} ${CY})` });
  const boltBody = makeSvg('g', { id: `bolt-${i}` });
  boltBody.appendChild(
    makeSvg('rect', {
      x: CX + 162,
      y: CY - 11.5,
      width: 58,
      height: 23,
      rx: 3,
      fill: 'url(#boltChrome)',
      stroke: '#1d2227',
      'stroke-width': '1.2',
    })
  );
  // Machined collar rings
  boltBody.appendChild(
    makeSvg('line', {
      x1: CX + 198,
      y1: CY - 11,
      x2: CX + 198,
      y2: CY + 11,
      stroke: '#3a4148',
      'stroke-width': '2',
    })
  );
  boltBody.appendChild(
    makeSvg('line', {
      x1: CX + 206,
      y1: CY - 11,
      x2: CX + 206,
      y2: CY + 11,
      stroke: '#f0f4f8',
      'stroke-width': '1',
      opacity: '0.75',
    })
  );
  // Rounded steel tip
  boltBody.appendChild(
    makeSvg('rect', {
      x: CX + 215,
      y: CY - 10,
      width: 8,
      height: 20,
      rx: 3,
      fill: '#d5dde5',
      stroke: '#404850',
      'stroke-width': '1',
    })
  );
  boltG.appendChild(boltBody);
  boltsLayer.appendChild(boltG);
  bolts.push(boltBody);

  // Cam ring brass lug & connecting arm
  const lx0 = CX + Math.cos(rad) * 144;
  const ly0 = CY + Math.sin(rad) * 144;
  const lx1 = CX + Math.cos(rad) * 188;
  const ly1 = CY + Math.sin(rad) * 188;
  camLinks.appendChild(
    makeSvg('line', {
      x1: lx0.toFixed(1),
      y1: ly0.toFixed(1),
      x2: lx1.toFixed(1),
      y2: ly1.toFixed(1),
      stroke: '#a58038',
      'stroke-width': '4',
      'stroke-linecap': 'round',
      opacity: '0.68',
    })
  );
  camLinks.appendChild(
    makeSvg('circle', {
      cx: lx0.toFixed(1),
      cy: ly0.toFixed(1),
      r: '4.5',
      fill: '#e8cb84',
      stroke: '#2c1f0b',
      'stroke-width': '1',
    })
  );

  // Subtle brass thunk shockwave at socket rim
  const ringX = CX + Math.cos(rad) * 240;
  const ringY = CY + Math.sin(rad) * 240;
  const ring = makeSvg('circle', {
    cx: ringX.toFixed(1),
    cy: ringY.toFixed(1),
    r: '12',
    fill: 'none',
    stroke: '#f2cf7e',
    'stroke-width': '2',
    opacity: '0',
  });
  thunkRings.appendChild(ring);
  thunkEls.push(ring);
}

// Build 6 spokes for the great capstan wheel
const wheelSpokes = document.getElementById('wheel-spokes');
for (let i = 0; i < 6; i++) {
  const deg = i * 60;
  const spokeG = makeSvg('g', { transform: `rotate(${deg} ${CX} ${CY})` });
  spokeG.appendChild(
    makeSvg('rect', {
      x: CX - 8,
      y: CY - 114,
      width: 16,
      height: 82,
      rx: 4,
      fill: 'url(#boltChrome)',
      stroke: '#22262b',
      'stroke-width': '1.2',
    })
  );
  // Turned brass capstan handle projecting past wheel rim
  spokeG.appendChild(
    makeSvg('rect', {
      x: CX - 5.5,
      y: CY - 140,
      width: 11,
      height: 24,
      rx: 4.5,
      fill: 'url(#brassRim)',
      stroke: '#2c1e0a',
      'stroke-width': '1',
    })
  );
  wheelSpokes.appendChild(spokeG);
}

// Build 24-hour time-lock dial graduation ticks
const dialTicks = document.getElementById('dial-ticks');
const DX = 738;
const DY = 212;
for (let h = 0; h < 24; h++) {
  const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
  const major = h % 6 === 0;
  if (major) {
    const label = h === 0 ? '24' : String(h).padStart(2, '0');
    const tx = DX + Math.cos(a) * 62;
    const ty = DY + Math.sin(a) * 62 + 3.5;
    const text = makeSvg('text', {
      x: tx.toFixed(1),
      y: ty.toFixed(1),
      'text-anchor': 'middle',
      fill: '#f0d491',
      style: 'font-family: var(--sans); font-size: 9.5px; font-weight: 700;',
    });
    text.textContent = label;
    dialTicks.appendChild(text);
  } else {
    const r0 = 61;
    const r1 = 68;
    dialTicks.appendChild(
      makeSvg('line', {
        x1: (DX + Math.cos(a) * r0).toFixed(1),
        y1: (DY + Math.sin(a) * r0).toFixed(1),
        x2: (DX + Math.cos(a) * r1).toFixed(1),
        y2: (DY + Math.sin(a) * r1).toFixed(1),
        stroke: '#7b6b4c',
        'stroke-width': '1.1',
      })
    );
  }
}

// Helper for SVG arc path
const arcPath = (cx, cy, r, startDeg, endDeg) => {
  if (Math.abs(endDeg - startDeg) < 0.5) return '';
  const a0 = ((startDeg - 90) * Math.PI) / 180;
  const a1 = ((endDeg - 90) * Math.PI) / 180;
  const x0 = cx + Math.cos(a0) * r;
  const y0 = cy + Math.sin(a0) * r;
  const x1 = cx + Math.cos(a1) * r;
  const y1 = cy + Math.sin(a1) * r;
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};

// DOM references
const doorGroup = document.getElementById('vault-door-group');
const doorEdge = document.getElementById('door-edge');
const chamberLight = document.getElementById('chamber-light');
const wheel = document.getElementById('capstan-wheel');
const camRing = document.getElementById('cam-ring');
const wheelSweepArc = document.getElementById('wheel-sweep-arc');
const pawlLed = document.getElementById('pawl-led');
const dialHand = document.getElementById('dial-hand');
const dialSweepArc = document.getElementById('dial-sweep-arc');
const dialReadout = document.getElementById('dial-readout');
const dialDetent = document.getElementById('dial-detent');
const dialDetentLabel = document.getElementById('dial-detent-label');
const plateRevealRect = document.getElementById('plate-reveal-rect');
const platePending = document.getElementById('plate-pending');
const engraverBeam = document.getElementById('engraver-beam');
const waxSeal = document.getElementById('wax-seal');

const valWheel = document.getElementById('val-wheel');
const valBolts = document.getElementById('val-bolts');
const valTime = document.getElementById('val-time');
const valPlate = document.getElementById('val-plate');
const valPct = document.getElementById('val-pct');
const statusChip = document.getElementById('status-chip');
const statusText = document.getElementById('status-text');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (v) => 1 - Math.pow(1 - v, 3);
const easeInOutCubic = (v) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);

const applyState = (p) => {
  // 1. Door swings flush into circular frame (0..0.22)
  const seat = easeOutCubic(clamp01(p / 0.22));
  const scaleX = 0.90 + seat * 0.10;
  const shiftX = (1 - seat) * 26;
  doorGroup.setAttribute('transform', `translate(${(CX * (1 - scaleX) + shiftX).toFixed(2)} 0) scale(${scaleX.toFixed(4)} 1)`);
  doorEdge.setAttribute('cx', (340 + (1 - seat) * 14).toFixed(1));
  chamberLight.setAttribute('opacity', (1 - seat).toFixed(3));

  // 2. Great wheel spins smoothly to crossed X-lock (0.06..0.88)
  const spinP = easeInOutCubic(clamp01((p - 0.06) / 0.82));
  const wheelDeg = spinP * WHEEL_FINAL_DEG;
  wheel.setAttribute('transform', `rotate(${wheelDeg.toFixed(2)} ${CX} ${CY})`);
  camRing.setAttribute('transform', `rotate(${(spinP * 38).toFixed(2)} ${CX} ${CY})`);
  wheelSweepArc.setAttribute('d', arcPath(CX, CY, 162, 0, Math.min(358, wheelDeg)));
  valWheel.textContent = `${Math.round(wheelDeg)}°`;

  // 3. Twelve radial bolts shoot out into outer jamb sockets one after another (0.14..0.78)
  let seatedCount = 0;
  for (let i = 0; i < BOLT_COUNT; i++) {
    const start = 0.14 + (i / BOLT_COUNT) * 0.54;
    const local = clamp01((p - start) / 0.085);
    const travel = easeOutCubic(local) * 32; // pushes bolt head cleanly into dark outer pocket
    bolts[i].setAttribute('transform', `translate(${travel.toFixed(2)} 0)`);
    if (local >= 0.95) seatedCount++;

    // Thunk pulse ring flashes around socket mouth right as bolt hits bottom
    const pulse = local > 0.65 && local < 1.0 ? Math.sin(((local - 0.65) / 0.35) * Math.PI) : 0;
    const ring = thunkEls[i];
    if (pulse > 0.01) {
      ring.setAttribute('opacity', (pulse * 0.85).toFixed(2));
      ring.setAttribute('r', (12 + (1 - pulse) * 18).toFixed(1));
    } else if (i === seatedCount - 1 && p > 0.2 && p < 0.85) {
      ring.setAttribute('opacity', '0.32');
      ring.setAttribute('r', '18');
    } else {
      ring.setAttribute('opacity', '0');
    }
  }
  valBolts.textContent = `${seatedCount} / ${BOLT_COUNT}`;

  // 4. Time-lock dial rotates from 18:00 (270°) through midnight (360°/0°) to 08:00 (480°/120°)
  const lockP = easeInOutCubic(clamp01((p - 0.18) / 0.68));
  const dialHours = 18 + lockP * 14; // 18:00 -> 32:00 (08:00 next day)
  const displayHour = Math.floor(dialHours) % 24;
  const displayMin = Math.floor((dialHours - Math.floor(dialHours)) * 60);
  const timeStr = `${String(displayHour).padStart(2, '0')}:${String(displayMin).padStart(2, '0')}`;
  const handDeg = (dialHours / 24) * 360;
  dialHand.setAttribute('transform', `rotate(${handDeg.toFixed(2)} ${DX} ${DY})`);
  dialSweepArc.setAttribute('d', arcPath(DX, DY, 60, 270, 270 + Math.min(209.9, lockP * 210)));
  dialReadout.textContent = timeStr;
  valTime.textContent = p >= 0.88 ? `${timeStr} · Armed` : timeStr;

  if (p >= 0.86) {
    dialDetent.setAttribute('fill', '#c24234');
    dialDetent.setAttribute('stroke', '#f3b7ad');
    dialDetentLabel.textContent = 'Armed · Tomorrow';
    dialDetentLabel.setAttribute('fill', '#f0c4bc');
  } else if (p > 0.22) {
    dialDetent.setAttribute('fill', '#e39a40');
    dialDetent.setAttribute('stroke', '#f7d8a8');
    dialDetentLabel.textContent = 'Setting Dial';
    dialDetentLabel.setAttribute('fill', '#d5b166');
  } else {
    dialDetent.setAttribute('fill', '#3a3328');
    dialDetent.setAttribute('stroke', '#6c5933');
    dialDetentLabel.textContent = 'Disarmed';
    dialDetentLabel.setAttribute('fill', '#9a9386');
  }

  // 5. Record plate engraving sweep & crimson wax seal (0.64..0.98)
  const plateP = clamp01((p - 0.62) / 0.3);
  const sweepW = easeInOutCubic(plateP) * 208;
  plateRevealRect.setAttribute('width', sweepW.toFixed(1));
  platePending.setAttribute('opacity', Math.max(0, 1 - plateP * 2.2).toFixed(2));
  const beamX = 634 + sweepW;
  engraverBeam.setAttribute('x1', beamX.toFixed(1));
  engraverBeam.setAttribute('x2', beamX.toFixed(1));
  engraverBeam.setAttribute('opacity', plateP > 0.02 && plateP < 0.98 ? '0.85' : '0');

  const sealP = easeOutCubic(clamp01((p - 0.88) / 0.1));
  waxSeal.setAttribute('opacity', sealP.toFixed(2));
  waxSeal.setAttribute('transform', `translate(808 518) scale(${(0.65 + sealP * 0.35).toFixed(3)})`);

  // 6. Status chip & ledger summary
  valPct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  if (p >= 0.92) {
    statusChip.classList.add('is-sealed');
    statusText.textContent = 'Sealed';
    pawlLed.setAttribute('fill', '#c24234');
    valPlate.textContent = 'Engraved';
  } else if (p > 0.15) {
    statusChip.classList.remove('is-sealed');
    statusText.textContent = 'Engaging';
    pawlLed.setAttribute('fill', '#e39a40');
    valPlate.textContent = plateP > 0.05 ? 'Engraving' : 'Pending';
  } else {
    statusChip.classList.remove('is-sealed');
    statusText.textContent = 'Open';
    pawlLed.setAttribute('fill', '#e39a40');
    valPlate.textContent = 'Pending';
  }
};

// Initial frame
applyState(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyState(proxy.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
  });
} else {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => applyState(self.progress),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
