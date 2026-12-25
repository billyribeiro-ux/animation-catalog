import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Exact letter-identical rebracketing pairs: zero letters move, only the gap slides.
const PAIRS = [
  {
    num: '01',
    letters: 'NOWHERE',
    startGap: 3, // NOW | HERE
    endGap: 2,   // NO | WHERE
    readA: 'NOW · HERE',
    readB: 'NO · WHERE',
    glossA: 'Present at this place',
    glossB: 'Absent everywhere',
    pivot: 2,    // 'W'
  },
  {
    num: '02',
    letters: 'NOTABLE',
    startGap: 3, // NOT | ABLE
    endGap: 2,   // NO | TABLE
    readA: 'NOT · ABLE',
    readB: 'NO · TABLE',
    glossA: 'Unable to complete',
    glossB: 'Without a seat',
    pivot: 2,    // 'T'
  },
  {
    num: '03',
    letters: 'ANICE',
    startGap: 1, // A | NICE
    endGap: 2,   // AN | ICE
    readA: 'A · NICE',
    readB: 'AN · ICE',
    glossA: 'Pleasant in manner',
    glossB: 'Frozen crystalline mass',
    pivot: 1,    // 'N'
  },
  {
    num: '04',
    letters: 'STARSINK',
    startGap: 5, // STARS | INK
    endGap: 4,   // STAR | SINK
    readA: 'STARS · INK',
    readB: 'STAR · SINK',
    glossA: 'Celestial pigment',
    glossB: 'A dying sun descends',
    pivot: 4,    // 'S'
  },
];

const specimensEl = document.getElementById('specimens');
const statPhase = document.getElementById('stat-phase');
const statState = document.getElementById('stat-state');
const statPct = document.getElementById('stat-pct');
const progressFill = document.getElementById('progressFill');

const CELL_W = 58;
const CELL_GAP = 14;
const PITCH = CELL_W + CELL_GAP;

function gapCenterX(gapIndex) {
  return gapIndex * PITCH - CELL_GAP / 2;
}

const rows = PAIRS.map((pair, idx) => {
  const rowEl = document.createElement('article');
  rowEl.className = 'row';

  const metaEl = document.createElement('div');
  metaEl.className = 'row-meta';
  metaEl.innerHTML = `
    <span class="row-num">Specimen ${pair.num}</span>
    <span class="row-gloss">${pair.glossA}</span>
    <span class="row-reading">${pair.readA}</span>
  `;

  const railBox = document.createElement('div');
  railBox.className = 'rail-box';

  const n = pair.letters.length;
  const totalW = n * CELL_W + (n - 1) * CELL_GAP;

  const lineInner = document.createElement('div');
  lineInner.className = 'line-inner';
  lineInner.style.width = `${totalW}px`;

  // Word highlight plates behind stationary letters
  const plateLeft = document.createElement('div');
  plateLeft.className = 'plate plate-left';
  const plateRight = document.createElement('div');
  plateRight.className = 'plate plate-right';

  // Fixed origin & destination dashed guide ticks
  const originTick = document.createElement('div');
  originTick.className = 'guide-tick';
  originTick.style.left = `${gapCenterX(pair.startGap)}px`;

  const targetTick = document.createElement('div');
  targetTick.className = 'guide-tick';
  targetTick.style.left = `${gapCenterX(pair.endGap)}px`;

  const x0 = gapCenterX(pair.startGap);
  const x1 = gapCenterX(pair.endGap);
  const travelTrack = document.createElement('div');
  travelTrack.className = 'travel-track';
  travelTrack.style.left = `${Math.min(x0, x1)}px`;
  travelTrack.style.width = `${Math.abs(x1 - x0)}px`;

  // Moving space caliper
  const caliper = document.createElement('div');
  caliper.className = 'caliper';
  caliper.innerHTML = `
    <div class="caliper-glow"></div>
    <div class="caliper-shaft"></div>
    <div class="caliper-cap top"></div>
    <div class="caliper-cap bot"></div>
  `;

  // Letters layer: EVERY glyph has a permanent fixed pixel left coordinate
  const lettersLayer = document.createElement('div');
  lettersLayer.className = 'letters-layer';
  const glyphs = [];
  for (let i = 0; i < n; i++) {
    const g = document.createElement('span');
    g.className = 'glyph';
    g.textContent = pair.letters[i];
    g.style.left = `${i * PITCH}px`;
    g.style.width = `${CELL_W}px`;
    lettersLayer.appendChild(g);
    glyphs.push(g);

    const tick = document.createElement('div');
    tick.className = 'col-tick';
    tick.style.left = `${i * PITCH + CELL_W / 2}px`;
    lineInner.appendChild(tick);
  }

  lineInner.appendChild(plateLeft);
  lineInner.appendChild(plateRight);
  lineInner.appendChild(originTick);
  lineInner.appendChild(targetTick);
  lineInner.appendChild(travelTrack);
  lineInner.appendChild(lettersLayer);
  lineInner.appendChild(caliper);
  railBox.appendChild(lineInner);

  const dir = pair.endGap - pair.startGap;
  const dirLabel = dir < 0 ? 'Δ −1 col' : 'Δ +1 col';
  const rightEl = document.createElement('div');
  rightEl.className = 'row-right';
  rightEl.innerHTML = `
    <span class="delta-badge">${dirLabel}</span>
    <span class="slot-readout">Slot ${pair.startGap} → ${pair.endGap}</span>
  `;

  rowEl.appendChild(metaEl);
  rowEl.appendChild(railBox);
  rowEl.appendChild(rightEl);
  specimensEl.appendChild(rowEl);

  return {
    pair,
    idx,
    totalW,
    x0,
    x1,
    plateLeft,
    plateRight,
    travelTrack,
    caliper,
    glyphs,
    glossEl: metaEl.querySelector('.row-gloss'),
    readingEl: metaEl.querySelector('.row-reading'),
    deltaEl: rightEl.querySelector('.delta-badge'),
    slotEl: rightEl.querySelector('.slot-readout'),
    lineInner,
    railBox,
  };
});

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function scaleRows() {
  for (const r of rows) {
    const avail = Math.max(260, r.railBox.clientWidth);
    const s = Math.min(1, avail / (r.totalW + 12));
    r.lineInner.style.transformOrigin = 'left center';
    r.lineInner.style.transform = `scale(${s.toFixed(4)})`;
  }
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const halfGap = 11; // crisp visible dark chasm between word plates

  for (const r of rows) {
    // Stagger subtly across rows while ensuring at p=0 all are at start, p=0.5 all are clearly mid-travel, p=1 all locked
    const stagger = (r.idx - 1.5) * 0.06;
    const localP = Math.max(0, Math.min(1, (p - Math.max(0, stagger)) / (1 - Math.abs(stagger) * 1.4)));
    // Wait: simpler symmetric window keeps p=0.5 unmistakably mid-flight for every single row
    const symT = easeInOutCubic(Math.max(0, Math.min(1, p + Math.sin(p * Math.PI) * (r.idx - 1.5) * 0.055)));
    void localP;

    const gx = lerp(r.x0, r.x1, symT);

    // Plates split cleanly around the moving space gap
    const leftEdge = -8;
    const leftWidth = Math.max(12, gx - halfGap - leftEdge);
    const rightLeft = gx + halfGap;
    const rightWidth = Math.max(12, r.totalW + 8 - rightLeft);

    r.plateLeft.style.left = `${leftEdge.toFixed(1)}px`;
    r.plateLeft.style.width = `${leftWidth.toFixed(1)}px`;
    r.plateRight.style.left = `${rightLeft.toFixed(1)}px`;
    r.plateRight.style.width = `${rightWidth.toFixed(1)}px`;

    // Color state: bone ivory (start) -> vermilion pulse (mid-travel) -> cool teal (locked end)
    const midAmount = Math.sin(symT * Math.PI);
    const endAmount = Math.max(0, (symT - 0.5) * 2);

    const borderR = Math.round(lerp(lerp(242, 255, midAmount), 94, endAmount * (1 - midAmount)));
    const borderG = Math.round(lerp(lerp(237, 90, midAmount), 234, endAmount * (1 - midAmount)));
    const borderB = Math.round(lerp(lerp(227, 31, midAmount), 212, endAmount * (1 - midAmount)));
    const plateBgAlpha = (0.11 + midAmount * 0.09 + endAmount * 0.03).toFixed(3);
    const borderColor = `rgba(${borderR}, ${borderG}, ${borderB}, ${(0.48 + midAmount * 0.42).toFixed(2)})`;
    const sideBorder = `rgba(${borderR}, ${borderG}, ${borderB}, ${(0.28 + midAmount * 0.35).toFixed(2)})`;
    const bgColor = `rgba(${borderR}, ${borderG}, ${borderB}, ${plateBgAlpha})`;

    r.plateLeft.style.borderTopColor = borderColor;
    r.plateLeft.style.borderBottomColor = borderColor;
    r.plateLeft.style.borderLeftColor = sideBorder;
    r.plateLeft.style.borderRightColor = sideBorder;
    r.plateLeft.style.backgroundColor = bgColor;
    r.plateRight.style.borderTopColor = borderColor;
    r.plateRight.style.borderBottomColor = borderColor;
    r.plateRight.style.borderLeftColor = sideBorder;
    r.plateRight.style.borderRightColor = sideBorder;
    r.plateRight.style.backgroundColor = bgColor;

    // Position the moving space caliper
    r.caliper.style.left = `${gx.toFixed(1)}px`;
    const calColor = symT > 0.85 ? '#5eead4' : '#ff5a1f';
    const shaft = r.caliper.querySelector('.caliper-shaft');
    shaft.style.background = calColor;
    shaft.style.boxShadow =
      symT > 0.85
        ? '0 0 16px rgba(94, 234, 212, 0.45)'
        : `0 0 ${(14 + midAmount * 14).toFixed(0)}px rgba(255, 90, 31, ${(0.45 + midAmount * 0.45).toFixed(2)})`;
    for (const cap of r.caliper.querySelectorAll('.caliper-cap')) {
      cap.style.borderColor = calColor;
    }

    // Travel rail reveals progress across the migration
    r.travelTrack.style.opacity = (0.28 + midAmount * 0.72).toFixed(2);
    r.travelTrack.style.background = symT > 0.85 ? 'rgba(94, 234, 212, 0.5)' : 'rgba(255, 90, 31, 0.65)';

    // Highlight contested pivot letter purely in color (zero X/Y motion!)
    for (let i = 0; i < r.glyphs.length; i++) {
      const g = r.glyphs[i];
      if (i === r.pair.pivot && midAmount > 0.12) {
        const pr = Math.round(lerp(242, 255, midAmount));
        const pg = Math.round(lerp(237, 118, midAmount));
        const pb = Math.round(lerp(227, 66, midAmount));
        g.style.color = `rgb(${pr}, ${pg}, ${pb})`;
      } else {
        g.style.color = symT > 0.86 && i === r.pair.pivot ? '#5eead4' : '#f2ede3';
      }
    }

    // Update reading labels cleanly around midpoint
    const isSecond = symT >= 0.52;
    const isMid = symT > 0.18 && symT < 0.82;
    r.glossEl.textContent = isMid ? 'Boundary migrating…' : isSecond ? r.pair.glossB : r.pair.glossA;
    r.readingEl.textContent = isSecond ? r.pair.readB : r.pair.readA;
    r.readingEl.style.color = isMid ? '#ff5a1f' : isSecond ? '#5eead4' : '#8a867c';

    const curSlot = lerp(r.pair.startGap, r.pair.endGap, symT).toFixed(2);
    r.slotEl.textContent = `Gap @ ${curSlot}`;
    r.deltaEl.style.borderColor = isMid
      ? 'rgba(255, 90, 31, 0.65)'
      : isSecond
        ? 'rgba(94, 234, 212, 0.55)'
        : 'rgba(242, 237, 227, 0.22)';
    r.deltaEl.style.color = isMid ? '#ff5a1f' : isSecond ? '#5eead4' : '#f2ede3';
  }

  statPhase.textContent = p.toFixed(2);
  statPct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  progressFill.style.width = `${(p * 100).toFixed(2)}%`;

  if (p < 0.12) {
    statState.textContent = 'Reading I';
    statState.style.color = '#f2ede3';
  } else if (p < 0.88) {
    statState.textContent = 'Gaps In Transit';
    statState.style.color = '#ff5a1f';
  } else {
    statState.textContent = 'Reading II';
    statState.style.color = '#5eead4';
  }
}

async function init() {
  await document.fonts.ready;
  scaleRows();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { p: 0 };

  if (reduced) {
    render(1);
    return;
  }

  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.55,
    },
    onUpdate: () => render(proxy.p),
  });

  window.addEventListener('resize', () => {
    scaleRows();
    render(proxy.p);
  });
}

init();
