import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const WING_COUNT = 6;
const CX = 826;
const CY = 360;
const DEG = Math.PI / 180;

const RINGS = [
  { rIn: 94, rOut: 140 },
  { rIn: 148, rOut: 196 },
  { rIn: 204, rOut: 252 },
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

const SVG_NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

const polar = (r, deg) => ({
  x: CX + Math.cos(deg * DEG) * r,
  y: CY + Math.sin(deg * DEG) * r,
});

function sectorPath(rIn, rOut, a0, a1) {
  const p0 = polar(rOut, a0);
  const p1 = polar(rOut, a1);
  const p2 = polar(rIn, a1);
  const p3 = polar(rIn, a0);
  return [
    `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 0 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `L ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 0 0 ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

const draftingLayer = document.getElementById('drafting-frame');
const wingsLayer = document.getElementById('wings-layer');
const sightlinesLayer = document.getElementById('sightlines-layer');
const labelsLayer = document.getElementById('labels-layer');
const towerGroup = document.getElementById('tower-group');
const radialAura = document.getElementById('radial-aura');
const watchBeam = document.getElementById('watch-beam');
const beamEdgeA = document.getElementById('beam-edge-a');
const beamEdgeB = document.getElementById('beam-edge-b');
const beamAxis = document.getElementById('beam-axis');

const statBearing = document.getElementById('stat-bearing');
const statWings = document.getElementById('stat-wings');
const statCells = document.getElementById('stat-cells');
const ringRows = [0, 1, 2].map((i) => document.getElementById(`ring-row-${i}`));
const ringCounts = [0, 1, 2].map((i) => document.getElementById(`ring-count-${i}`));

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function mixHex(c1, c2, t) {
  const a = parseInt(c1.slice(1), 16);
  const b = parseInt(c2.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

// Build static compass rings & degree ticks
const ringProgressArcs = [];
function buildFrame() {
  draftingLayer.appendChild(
    el('circle', {
      cx: CX,
      cy: CY,
      r: 280,
      fill: 'none',
      stroke: 'rgba(235,229,216,0.16)',
      'stroke-width': 1,
    })
  );
  draftingLayer.appendChild(
    el('circle', {
      cx: CX,
      cy: CY,
      r: 264,
      fill: 'none',
      stroke: 'rgba(235,229,216,0.1)',
      'stroke-width': 0.8,
      'stroke-dasharray': '2 6',
    })
  );
  // Annular courtyard walkway around the tower
  draftingLayer.appendChild(
    el('circle', {
      cx: CX,
      cy: CY,
      r: 86,
      fill: 'rgba(18, 24, 30, 0.72)',
      stroke: 'rgba(235,229,216,0.2)',
      'stroke-width': 1.2,
    })
  );

  // Subtle concentric watch progress ring at r = 272
  const watchRing = el('circle', {
    cx: CX,
    cy: CY,
    r: 272,
    fill: 'none',
    stroke: '#e6ac4e',
    'stroke-width': 2.2,
    'stroke-linecap': 'round',
    transform: `rotate(-90 ${CX} ${CY})`,
    'stroke-dasharray': (2 * Math.PI * 272).toFixed(2),
    'stroke-dashoffset': (2 * Math.PI * 272).toFixed(2),
  });
  draftingLayer.appendChild(watchRing);
  ringProgressArcs.push(watchRing);

  // Crosshair axes extending lightly beyond the plan
  for (const ang of [0, 60, 120]) {
    const a = polar(292, ang - 90);
    const b = polar(292, ang + 90);
    draftingLayer.appendChild(
      el('line', {
        x1: a.x.toFixed(1),
        y1: a.y.toFixed(1),
        x2: b.x.toFixed(1),
        y2: b.y.toFixed(1),
        stroke: 'rgba(235,229,216,0.08)',
        'stroke-width': 0.8,
        'stroke-dasharray': '6 6',
      })
    );
  }

  // Fine compass degree ticks around outer bezel
  for (let d = 0; d < 360; d += 5) {
    const major = d % 30 === 0;
    const p1 = polar(280, d - 90);
    const p2 = polar(major ? 289 : 284, d - 90);
    draftingLayer.appendChild(
      el('line', {
        x1: p1.x.toFixed(1),
        y1: p1.y.toFixed(1),
        x2: p2.x.toFixed(1),
        y2: p2.y.toFixed(1),
        stroke: major ? 'rgba(235,229,216,0.42)' : 'rgba(235,229,216,0.16)',
        'stroke-width': major ? 1.2 : 0.7,
      })
    );
    if (d % 90 === 0) {
      const lp = polar(316, d - 90);
      const t = el('text', {
        x: (lp.x + (d === 90 ? 18 : d === 270 ? -18 : 0)).toFixed(1),
        y: (lp.y + (d === 0 ? -4 : d === 180 ? 10 : 3)).toFixed(1),
        'text-anchor': 'middle',
        class: 'svg-tick-label',
      });
      t.textContent = `${String(d).padStart(3, '0')}°`;
      labelsLayer.appendChild(t);
    }
  }
}

const cells = [];
const wingLabels = [];

function buildWings() {
  for (let w = 0; w < WING_COUNT; w++) {
    const centerDeg = -90 + w * 60;
    const halfSpan = 23.5;

    // Wing masonry outer frame backing
    const bgWall = el('path', {
      d: sectorPath(88, 258, centerDeg - halfSpan - 1.6, centerDeg + halfSpan + 1.6),
      fill: 'rgba(13, 18, 24, 0.92)',
      stroke: 'rgba(235,229,216,0.2)',
      'stroke-width': 1,
    });
    wingsLayer.appendChild(bgWall);

    // Wing Roman numeral label cleanly inside outer cardinal band
    const lp = polar(294, centerDeg);
    const label = el('text', {
      x: lp.x.toFixed(1),
      y: (lp.y + 4).toFixed(1),
      'text-anchor': 'middle',
      class: 'svg-label',
    });
    label.textContent = ROMAN[w];
    labelsLayer.appendChild(label);
    wingLabels.push(label);

    // 3 concentric rings × 2 bays per wing
    for (let r = 0; r < RINGS.length; r++) {
      const ring = RINGS[r];
      for (let b = 0; b < 2; b++) {
        const a0 = b === 0 ? centerDeg - halfSpan : centerDeg + 1.2;
        const a1 = b === 0 ? centerDeg - 1.2 : centerDeg + halfSpan;
        const midA = (a0 + a1) * 0.5;
        const midR = (ring.rIn + ring.rOut) * 0.5;

        const path = el('path', {
          d: sectorPath(ring.rIn, ring.rOut, a0, a1),
          fill: '#131a21',
          stroke: 'rgba(235,229,216,0.22)',
          'stroke-width': 1,
        });
        wingsLayer.appendChild(path);

        // Pivoting iron shutter leaf hinged at a0 edge on inner face of cell, sized to stay inside the cell bay
        const hinge = polar(ring.rIn + 2.5, a0 + 0.8);
        const leafEnd = polar(ring.rIn + 2.5, a1 - 0.8);
        const rawLen = Math.hypot(leafEnd.x - hinge.x, leafEnd.y - hinge.y);
        const ringDepth = ring.rOut - ring.rIn;
        const shutterLen = Math.min(rawLen, ringDepth * 0.78);
        const baseAngle = (Math.atan2(leafEnd.y - hinge.y, leafEnd.x - hinge.x) * 180) / Math.PI;
        const shutter = el('line', {
          x1: 0,
          y1: 0,
          x2: shutterLen.toFixed(2),
          y2: 0,
          stroke: '#94a6b3',
          'stroke-width': 3.2,
          'stroke-linecap': 'round',
          transform: `translate(${hinge.x.toFixed(2)} ${hinge.y.toFixed(2)}) rotate(${baseAngle.toFixed(2)})`,
        });
        wingsLayer.appendChild(shutter);

        // Inspection pip inside each cell bay
        const pipPt = polar(midR + 4, midA);
        const pip = el('circle', {
          cx: pipPt.x.toFixed(2),
          cy: pipPt.y.toFixed(2),
          r: 3.4,
          fill: '#e6ac4e',
          opacity: 0,
        });
        wingsLayer.appendChild(pip);

        // Radial sightline ray from hub to cell pip
        const rayStart = polar(60, midA);
        const ray = el('line', {
          x1: rayStart.x.toFixed(2),
          y1: rayStart.y.toFixed(2),
          x2: pipPt.x.toFixed(2),
          y2: pipPt.y.toFixed(2),
          stroke: '#e6ac4e',
          'stroke-width': 0.85,
          'stroke-dasharray': '2 4',
          opacity: 0,
        });
        sightlinesLayer.appendChild(ray);

        cells.push({
          w,
          r,
          b,
          centerDeg,
          path,
          shutter,
          hinge,
          baseAngle,
          pip,
          ray,
        });
      }
    }
  }
}

buildFrame();
buildWings();

const state = { p: 0 };

function render(p) {
  // Tower sweeps from North (-90°) a full 360° back to North (+270°)
  const sweepDeg = p * 360;
  const towerAngle = -90 + sweepDeg;
  towerGroup.setAttribute('transform', `translate(${CX} ${CY}) rotate(${towerAngle.toFixed(2)})`);

  // End reveal blooms into full radial illuminated plan
  const finalBurst = smoothstep(0.82, 0.99, p);
  radialAura.setAttribute('opacity', (finalBurst * 0.95).toFixed(3));

  // Beam slightly widens and softens into radial equilibrium at final stop
  const beamOpacity = lerp(1, 0.25, finalBurst);
  watchBeam.setAttribute('opacity', beamOpacity.toFixed(3));
  beamEdgeA.setAttribute('opacity', (1 - finalBurst * 0.65).toFixed(3));
  beamEdgeB.setAttribute('opacity', (1 - finalBurst * 0.65).toFixed(3));
  beamAxis.setAttribute('opacity', (1 - finalBurst * 0.45).toFixed(3));

  // Watch progress bezel arc
  const circ = 2 * Math.PI * 272;
  ringProgressArcs[0].setAttribute('stroke-dashoffset', (circ * (1 - p)).toFixed(2));

  // Determine how many shutter rings unlock with progress
  const ringOpenCounts = [0, 0, 0];
  let checkedCount = 0;
  const litWings = new Set();

  for (const c of cells) {
    const wingPos = c.w * 60; // 0..300
    // Distance from current sweep angle (0..360) to this wing
    const rawDiff = Math.abs(sweepDeg - wingPos);
    const wrapDiff = Math.min(rawDiff, Math.abs(sweepDeg - (wingPos + 360)));
    const underBeam = Math.max(0, 1 - wrapDiff / 36);

    // A wing becomes swept once beam reaches it; ring A opens first, B mid-pass, C full sweep
    const ringThreshold = c.r === 0 ? 0.0 : c.r === 1 ? 0.22 : 0.48;
    const wingPass = wingPos / 360;
    const sweptState =
      c.w === 0 && c.r === 0 && p < 0.08
        ? 1
        : smoothstep(wingPass - 0.05, wingPass + 0.03, p);
    const ringUnlock =
      c.r === 0
        ? 1
        : smoothstep(ringThreshold - 0.06, ringThreshold + 0.08, p);
    const activeFinal = finalBurst;

    // Shutter swings open up to 62° inward when cell is unlocked & lit/checked
    const shutterOpen = Math.max(
      underBeam * (c.r === 0 ? 1 : ringUnlock),
      sweptState * ringUnlock,
      activeFinal
    );
    const swingAngle = c.baseAngle - shutterOpen * 62;
    c.shutter.setAttribute(
      'transform',
      `translate(${c.hinge.x.toFixed(2)} ${c.hinge.y.toFixed(2)}) rotate(${swingAngle.toFixed(2)})`
    );
    c.shutter.setAttribute('stroke', shutterOpen > 0.45 ? '#e6c078' : '#586977');

    // Cell fill blends: dark blueprint -> warm amber under active beam -> cool checked slate-teal -> radiant inspected amber-teal at end
    let fill = '#131a21';
    let stroke = 'rgba(235,229,216,0.18)';
    if (finalBurst > 0.1) {
      const endFill = c.r === 0 ? '#5c4928' : c.r === 1 ? '#294c5a' : '#1e3c47';
      fill = mixHex('#131a21', endFill, Math.max(sweptState * ringUnlock, finalBurst));
      stroke = `rgba(230, 172, 78, ${(0.28 + finalBurst * 0.44).toFixed(2)})`;
    } else if (underBeam > 0.15) {
      const litAmt = underBeam * (c.r === 0 ? 1 : Math.max(0.28, ringUnlock));
      fill = mixHex('#131a21', '#705124', litAmt);
      stroke = `rgba(246, 200, 110, ${(0.28 + litAmt * 0.65).toFixed(2)})`;
    } else if (sweptState * ringUnlock > 0.2) {
      fill = mixHex('#131a21', c.r === 0 ? '#2b4f5c' : '#1e3b46', sweptState * ringUnlock);
      stroke = `rgba(120, 180, 198, ${(0.24 + sweptState * ringUnlock * 0.36).toFixed(2)})`;
    }
    c.path.setAttribute('fill', fill);
    c.path.setAttribute('stroke', stroke);

    // Checked state pip & sightline ray
    const isChecked = shutterOpen > 0.55;
    if (isChecked) {
      ringOpenCounts[c.r] += 1;
      checkedCount += 1;
      litWings.add(c.w);
    }

    const pipOpacity = Math.max(underBeam * 0.9 * (c.r === 0 ? 1 : ringUnlock), isChecked ? 0.85 : 0, finalBurst);
    c.pip.setAttribute('opacity', pipOpacity.toFixed(2));
    c.pip.setAttribute('fill', underBeam > 0.45 ? '#ffe09c' : finalBurst > 0.6 ? '#f3c674' : '#7ec2d4');

    const rayOp = finalBurst > 0.05 ? lerp(isChecked ? 0.22 : 0, 0.52, finalBurst) : underBeam * 0.45 * (c.r === 0 ? 1 : ringUnlock);
    c.ray.setAttribute('opacity', rayOp.toFixed(2));
    c.ray.setAttribute('stroke', underBeam > 0.4 ? '#f6cf7e' : '#e6ac4e');
  }

  // Wing numeral emphasis
  wingLabels.forEach((lbl, idx) => {
    const active = litWings.has(idx) || finalBurst > 0.5;
    lbl.setAttribute('fill', active ? '#f3c674' : 'rgba(235, 229, 216, 0.34)');
  });

  // Update DOM HUD readouts
  const bearing = Math.round(sweepDeg) % 360;
  statBearing.textContent = `${String(finalBurst > 0.95 ? 360 : bearing).padStart(3, '0')}°`;
  statWings.textContent = `${finalBurst > 0.9 ? 6 : Math.max(1, litWings.size)} / 6`;
  statCells.textContent = `${checkedCount} / 36`;

  ringOpenCounts.forEach((cnt, r) => {
    ringCounts[r].textContent = `${String(cnt).padStart(2, '0')} / 12`;
    ringRows[r].classList.toggle('is-lit', cnt > 0);
    ringRows[r].classList.toggle('is-done', cnt === 12);
  });
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(state.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
