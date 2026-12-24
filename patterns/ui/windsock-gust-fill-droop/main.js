import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const track = document.getElementById('track');
const skyOverlay = document.getElementById('skyOverlay');
const clouds = document.getElementById('clouds');
const windStreaks = document.getElementById('windStreaks');
const grassBlades = document.getElementById('grassBlades');
const groundShadow = document.getElementById('groundShadow');

const sockShroudLines = document.getElementById('sockShroudLines');
const sockBands = document.getElementById('sockBands');
const sockRibs = document.getElementById('sockRibs');
const sockCreases = document.getElementById('sockCreases');
const sockTailFringe = document.getElementById('sockTailFringe');

const gustArc = document.getElementById('gustArc');
const gaugeTicks = document.getElementById('gaugeTicks');
const gaugeNeedle = document.getElementById('gaugeNeedle');
const liveBead = document.getElementById('liveBead');
const peakBead = document.getElementById('peakBead');
const gaugeKnots = document.getElementById('gaugeKnots');

const statusState = document.getElementById('statusState');
const statusVal = document.getElementById('statusVal');

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

// Build static wind streaks
const streaksData = [
  { x: 140, y: 170, len: 180, o: 0.42 },
  { x: 420, y: 146, len: 210, o: 0.35 },
  { x: 760, y: 184, len: 190, o: 0.44 },
  { x: 260, y: 290, len: 160, o: 0.32 },
  { x: 890, y: 318, len: 220, o: 0.48 },
  { x: 650, y: 376, len: 195, o: 0.34 },
  { x: 160, y: 410, len: 145, o: 0.28 },
];
const streakEls = streaksData.map((s) => {
  const l = el('line', {
    x1: s.x,
    y1: s.y,
    x2: s.x + s.len,
    y2: s.y,
    'stroke-width': s.len > 190 ? 2.4 : 1.6,
    opacity: s.o,
  });
  windStreaks.appendChild(l);
  return { el: l, ...s };
});

// Build grass blades along airfield foreground
const bladeEls = [];
for (let i = 0; i < 64; i++) {
  const x = (i / 63) * 1260 + 10;
  const row = i % 3;
  const baseY = 556 + row * 52 + (i % 5) * 4;
  const h = 18 + (i % 4) * 5;
  const col = row === 0 ? '#6f9254' : row === 1 ? '#577840' : '#3a572c';
  const p = el('path', { fill: 'none', stroke: col, 'stroke-width': row === 2 ? 2.4 : 1.8 });
  grassBlades.appendChild(p);
  bladeEls.push({ el: p, x, baseY, h, phase: i * 0.43 });
}

// Build gauge dial ticks & gust arc (-135° to +135° covering 0..30 KT)
const polar = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
};
const ktToDeg = (kt) => -135 + (kt / 30) * 270;

const gStart = polar(74, ktToDeg(18));
const gEnd = polar(74, ktToDeg(30));
gustArc.setAttribute('d', `M ${gStart.x.toFixed(1)} ${gStart.y.toFixed(1)} A 74 74 0 0 1 ${gEnd.x.toFixed(1)} ${gEnd.y.toFixed(1)}`);

for (let kt = 0; kt <= 30; kt += 2) {
  const major = kt % 5 === 0;
  const deg = ktToDeg(kt);
  const p0 = polar(major ? 62 : 67, deg);
  const p1 = polar(74, deg);
  gaugeTicks.appendChild(
    el('line', {
      x1: p0.x.toFixed(1),
      y1: p0.y.toFixed(1),
      x2: p1.x.toFixed(1),
      y2: p1.y.toFixed(1),
      stroke: kt >= 18 ? '#ff7c4d' : major ? '#f0ede6' : 'rgba(240,237,230,0.45)',
      'stroke-width': major ? 2.2 : 1.2,
    })
  );
  if (major && kt % 10 === 0) {
    const pt = polar(48, deg);
    const tx = el('text', {
      x: pt.x.toFixed(1),
      y: (pt.y + 4).toFixed(1),
      'text-anchor': 'middle',
      fill: 'rgba(244,241,234,0.75)',
      'font-family': 'Inter Var, sans-serif',
      'font-size': '10',
      'font-weight': '600',
    });
    tx.textContent = String(kt);
    gaugeTicks.appendChild(tx);
  }
}

// Create 5 alternating orange/white sleeve bands & 6 structural hoops
const BANDS = 5;
const bandColors = [
  { fill: '#ec511a', shade: '#b9370b', hi: '#ff8a5e' },
  { fill: '#f7f4ec', shade: '#c8c4ba', hi: '#ffffff' },
  { fill: '#ec511a', shade: '#b9370b', hi: '#ff8a5e' },
  { fill: '#f7f4ec', shade: '#c8c4ba', hi: '#ffffff' },
  { fill: '#ec511a', shade: '#b9370b', hi: '#ff8a5e' },
];

const bandPolys = [];
const bandHiPolys = [];
for (let i = 0; i < BANDS; i++) {
  const poly = el('path', { fill: bandColors[i].fill, stroke: bandColors[i].shade, 'stroke-width': '1' });
  const hi = el('path', { fill: bandColors[i].hi, opacity: '0.32' });
  sockBands.appendChild(poly);
  sockBands.appendChild(hi);
  bandPolys.push(poly);
  bandHiPolys.push(hi);
}

const ribEls = [];
for (let i = 0; i <= BANDS; i++) {
  const rib = el('ellipse', {
    fill: i === 0 ? 'rgba(30,38,46,0.36)' : 'none',
    stroke: i === 0 ? '#4d5863' : 'rgba(40,46,52,0.42)',
    'stroke-width': i === 0 ? '3.4' : '1.4',
  });
  sockRibs.appendChild(rib);
  ribEls.push(rib);
}

const creaseEls = [];
for (let i = 0; i < BANDS; i++) {
  const c = el('path', {
    fill: 'none',
    stroke: 'rgba(32,20,16,0.28)',
    'stroke-width': '2',
    'stroke-linecap': 'round',
  });
  sockCreases.appendChild(c);
  creaseEls.push(c);
}

const shroudEls = [];
for (let i = 0; i < 3; i++) {
  const s = el('line');
  sockShroudLines.appendChild(s);
  shroudEls.push(s);
}

const fringeEls = [];
for (let i = 0; i < 5; i++) {
  const f = el('line', { stroke: '#ec511a', 'stroke-width': '2.4', 'stroke-linecap': 'round' });
  sockTailFringe.appendChild(f);
  fringeEls.push(f);
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

const KNOBS = {
  scrub: 0.65,
  peakGustKt: 22,
  lullKt: 11,
};

const MOUTH_X = 626;
const MOUTH_Y = 210;
const SEG_LEN = 74;
const RADII = [52, 46, 40, 34, 27, 20];

function render(p) {
  const t = clamp(p, 0, 1);

  // Wind profile across scroll:
  // p=0.00 -> calm 2 KT (drooped)
  // p=0.50 -> peak gust 22 KT (full horizontal fill)
  // p=1.00 -> subsiding eddy lull 11 KT (half-mast spiral)
  const rise = smooth(0.02, 0.48, t);
  const drop = smooth(0.54, 1.0, t);
  const gustKt = lerp(2, KNOBS.peakGustKt, rise) - lerp(0, KNOBS.peakGustKt - KNOBS.lullKt, drop);
  const fill = clamp((gustKt - 1) / 21);
  const spiralAmount = smooth(0.56, 1.0, t);

  // Build ring-by-ring spine coordinates (0..5)
  const rings = [];
  let cx = MOUTH_X;
  let cy = MOUTH_Y;

  const baseAngleDeg = lerp(82, -2, rise) + lerp(0, 38, drop);
  for (let i = 0; i <= BANDS; i++) {
    const frac = i / BANDS;
    // Progressive ring droop & spiral curl in lull
    const localAngleDeg =
      baseAngleDeg +
      frac * lerp(14, -4, fill) +
      spiralAmount * Math.sin(frac * Math.PI * 2.15) * 26;
    const rad = (localAngleDeg * Math.PI) / 180;

    if (i > 0) {
      const segWave = Math.sin(t * 14 - i * 1.15) * (fill * 6 + spiralAmount * 4);
      cx += Math.cos(rad) * SEG_LEN;
      cy += Math.sin(rad) * SEG_LEN + segWave * 0.45;
    }

    // Cross-section vertical radius pinches flat when calm, rounds fully in gust, twists corkscrew in spiral!
    const twistPhase = spiralAmount * frac * Math.PI * 2.6;
    const pinch = lerp(0.56, 1.0, fill) * (1 - spiralAmount * 0.36 * Math.abs(Math.sin(twistPhase)));
    const ry = RADII[i] * pinch;
    const rx = RADII[i] * lerp(0.28, 0.36, fill) * (0.65 + 0.35 * Math.cos(twistPhase));

    // Normal vector perpendicular to sleeve axis for top/bottom fabric edges
    const nx = -Math.sin(rad);
    const ny = Math.cos(rad);

    rings.push({
      x: cx,
      y: cy,
      nx,
      ny,
      ry,
      rx,
      angleDeg: localAngleDeg,
      twistPhase,
      topX: cx + nx * -ry,
      topY: cy + ny * -ry,
      botX: cx + nx * ry,
      botY: cy + ny * ry,
    });
  }

  // Shroud harness cables attaching swivel yoke (606, 210) to mouth ring
  const r0 = rings[0];
  shroudEls[0].setAttribute('x1', '606');
  shroudEls[0].setAttribute('y1', '210');
  shroudEls[0].setAttribute('x2', r0.topX.toFixed(1));
  shroudEls[0].setAttribute('y2', r0.topY.toFixed(1));

  shroudEls[1].setAttribute('x1', '606');
  shroudEls[1].setAttribute('y1', '210');
  shroudEls[1].setAttribute('x2', r0.botX.toFixed(1));
  shroudEls[1].setAttribute('y2', r0.botY.toFixed(1));

  shroudEls[2].setAttribute('x1', '606');
  shroudEls[2].setAttribute('y1', '210');
  shroudEls[2].setAttribute('x2', (r0.x - r0.rx * 0.4).toFixed(1));
  shroudEls[2].setAttribute('y2', r0.y.toFixed(1));

  // Render sleeve bands with catenary sag curve between hoops
  for (let i = 0; i < BANDS; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    const sag = (1 - fill) * 14 + spiralAmount * 9 * (i % 2 === 0 ? 1 : -0.6);

    const midTopX = (a.topX + b.topX) * 0.5;
    const midTopY = (a.topY + b.topY) * 0.5 + sag * 0.85;
    const midBotX = (a.botX + b.botX) * 0.5;
    const midBotY = (a.botY + b.botY) * 0.5 + sag * 1.1;

    bandPolys[i].setAttribute(
      'd',
      `M ${a.topX.toFixed(1)} ${a.topY.toFixed(1)} Q ${midTopX.toFixed(1)} ${midTopY.toFixed(1)} ${b.topX.toFixed(1)} ${b.topY.toFixed(1)} L ${b.botX.toFixed(1)} ${b.botY.toFixed(1)} Q ${midBotX.toFixed(1)} ${midBotY.toFixed(1)} ${a.botX.toFixed(1)} ${a.botY.toFixed(1)} Z`
    );

    // Upper sunlight strip highlight along top third of each band
    const hiA_Y = lerp(a.topY, a.botY, 0.3);
    const hiA_X = lerp(a.topX, a.botX, 0.3);
    const hiB_Y = lerp(b.topY, b.botY, 0.3);
    const hiB_X = lerp(b.topX, b.botX, 0.3);
    bandHiPolys[i].setAttribute(
      'd',
      `M ${a.topX.toFixed(1)} ${a.topY.toFixed(1)} Q ${midTopX.toFixed(1)} ${midTopY.toFixed(1)} ${b.topX.toFixed(1)} ${b.topY.toFixed(1)} L ${hiB_X.toFixed(1)} ${hiB_Y.toFixed(1)} Q ${midTopX.toFixed(1)} ${(midTopY + (midBotY - midTopY) * 0.28).toFixed(1)} ${hiA_X.toFixed(1)} ${hiA_Y.toFixed(1)} Z`
    );

    // Diagonal helical crease lines accentuate spiral twisting during half-mast lull
    const creaseVis = clamp(spiralAmount * 1.0 + (1 - fill) * 0.5);
    creaseEls[i].setAttribute('opacity', creaseVis.toFixed(3));
    creaseEls[i].setAttribute('stroke-width', lerp(1.6, 2.8, spiralAmount).toFixed(1));
    const cStart = lerp(0.18, 0.78, (i % 2) * 0.65 + spiralAmount * 0.3);
    const cEnd = lerp(0.82, 0.22, (i % 2) * 0.65 + spiralAmount * 0.3);
    creaseEls[i].setAttribute(
      'd',
      `M ${lerp(a.topX, a.botX, cStart).toFixed(1)} ${lerp(a.topY, a.botY, cStart).toFixed(1)} Q ${((a.x + b.x) * 0.5).toFixed(1)} ${(((a.y + b.y) * 0.5) + sag * 0.5).toFixed(1)} ${lerp(b.topX, b.botX, cEnd).toFixed(1)} ${lerp(b.topY, b.botY, cEnd).toFixed(1)}`
    );
  }

  // Render structural hoops at each ring boundary
  for (let i = 0; i <= BANDS; i++) {
    const r = rings[i];
    ribEls[i].setAttribute('cx', r.x.toFixed(1));
    ribEls[i].setAttribute('cy', r.y.toFixed(1));
    ribEls[i].setAttribute('rx', Math.max(3, r.rx).toFixed(1));
    ribEls[i].setAttribute('ry', Math.max(5, r.ry).toFixed(1));
    ribEls[i].setAttribute('transform', `rotate(${r.angleDeg.toFixed(1)}, ${r.x.toFixed(1)}, ${r.y.toFixed(1)})`);
  }

  // Trailing fluttering tail fringe ribbons
  const tail = rings[BANDS];
  fringeEls.forEach((f, idx) => {
    const frac = idx / 4;
    const fx = lerp(tail.topX, tail.botX, frac);
    const fy = lerp(tail.topY, tail.botY, frac);
    const len = 18 + fill * 18;
    const ang = ((tail.angleDeg + Math.sin(t * 20 + idx * 1.3) * (8 + fill * 12)) * Math.PI) / 180;
    f.setAttribute('x1', fx.toFixed(1));
    f.setAttribute('y1', fy.toFixed(1));
    f.setAttribute('x2', (fx + Math.cos(ang) * len).toFixed(1));
    f.setAttribute('y2', (fy + Math.sin(ang) * len).toFixed(1));
  });

  // Ground shadow elongates rightward as sock fills
  const shadowLen = lerp(38, 340, fill * 0.85 + spiralAmount * 0.15);
  groundShadow.setAttribute('d', `M576 594 L${(576 + shadowLen).toFixed(1)} ${(602 + spiralAmount * 8).toFixed(1)}`);

  // Sky mood & cloud drift
  skyOverlay.style.opacity = (fill * 0.85).toFixed(3);
  clouds.setAttribute('transform', `translate(${(t * 95).toFixed(1)}, 0)`);

  // Wind streaks flash across sky during strong gust
  const streakAlpha = clamp((gustKt - 8) / 12);
  windStreaks.setAttribute('opacity', (streakAlpha * 0.92).toFixed(3));
  streakEls.forEach((s, i) => {
    const dx = ((t * (160 + i * 28)) % 220) - 90;
    s.el.setAttribute('transform', `translate(${dx.toFixed(1)}, 0)`);
  });

  // Grass blades bend right proportionally to wind speed
  bladeEls.forEach((b) => {
    const bend = fill * 28 + Math.sin(t * 16 + b.phase) * (2 + fill * 6);
    const topX = b.x + bend;
    const topY = b.baseY - b.h * (1 - fill * 0.25);
    b.el.setAttribute('d', `M${b.x.toFixed(1)} ${b.baseY.toFixed(1)} Q${(b.x + bend * 0.4).toFixed(1)} ${(b.baseY - b.h * 0.55).toFixed(1)} ${topX.toFixed(1)} ${topY.toFixed(1)}`);
  });

  // Update aviation gauge needle, live bead, and peak ghost bead
  const needleDeg = ktToDeg(gustKt);
  gaugeNeedle.setAttribute('transform', `rotate(${needleDeg.toFixed(2)})`);
  const lb = polar(74, needleDeg);
  liveBead.setAttribute('cx', lb.x.toFixed(1));
  liveBead.setAttribute('cy', lb.y.toFixed(1));

  // Peak gust marker arc & ghost bead linger once gust has passed
  const peakPt = polar(74, ktToDeg(KNOBS.peakGustKt));
  peakBead.setAttribute('cx', peakPt.x.toFixed(1));
  peakBead.setAttribute('cy', peakPt.y.toFixed(1));
  peakBead.setAttribute('opacity', smooth(0.56, 0.72, t).toFixed(3));

  gaugeKnots.textContent = String(Math.round(gustKt)).padStart(2, '0');

  const label = t < 0.2 ? 'Calm' : t < 0.62 ? 'Gust Fill' : 'Half-Mast Spiral';
  const fillPct = Math.round(lerp(12, 96, fill));
  statusState.textContent = label;
  statusVal.textContent = `${String(Math.round(gustKt)).padStart(2, '0')} KT · ${fillPct}% fill`;
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  window.addEventListener(
    'scroll',
    () => {
      const max = Math.max(1, track.offsetHeight - window.innerHeight);
      render(window.scrollY / max);
    },
    { passive: true }
  );
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: KNOBS.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
