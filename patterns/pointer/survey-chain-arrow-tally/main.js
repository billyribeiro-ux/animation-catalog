import gsap from 'gsap';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const handleEl = document.getElementById('chain-handle');

const ui = {
  chains: document.getElementById('chains-val'),
  feet: document.getElementById('feet-val'),
  bearing: document.getElementById('bearing-val'),
  pips: [...document.querySelectorAll('#arrow-pips .pip')],
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const TOTAL_CHAINS = 5;
const LINKS_PER_CHAIN = 20; // Stylized readable links per visual chain (labeled 100 Gunter links)
const DROP_BOUNCE = 'bounce.out';

// Normalized traverse station coordinates inside the lower field plat
const TRAVERSE = [
  { id: 'A', nx: 0.08, ny: 0.72, bearing: "N 58°14' E", deg: 58.2 },
  { id: 'B', nx: 0.25, ny: 0.34, bearing: "S 74°30' E", deg: 105.5 },
  { id: 'C', nx: 0.43, ny: 0.56, bearing: "N 49°12' E", deg: 49.2 },
  { id: 'D', nx: 0.61, ny: 0.26, bearing: "S 79°40' E", deg: 100.7 },
  { id: 'E', nx: 0.79, ny: 0.58, bearing: "N 66°05' E", deg: 66.1 },
  { id: 'F', nx: 0.90, ny: 0.32, bearing: "CLOSE", deg: 0 },
];

let width = 1280;
let height = 720;
let dpr = 1;
let gridLayer = null;

function getLayout() {
  const compact = width < 760;
  const padX = compact ? 16 : 42;
  const corrY = compact ? 165 : 132;
  const corrH = compact ? 165 : 196;
  const corrW = width - padX * 2;
  const groundY = corrY + corrH - (compact ? 46 : 58);

  const chainStartX = padX + (compact ? 38 : 92);
  const chainEndX = padX + corrW - (compact ? 40 : 120);
  const chainSpan = (chainEndX - chainStartX) / TOTAL_CHAINS;

  const mapY = corrY + corrH + (compact ? 18 : 24);
  const mapH = height - mapY - (compact ? 16 : 32);

  return {
    compact,
    padX,
    corr: { x: padX, y: corrY, w: corrW, h: corrH },
    groundY,
    chainStartX,
    chainEndX,
    chainSpan,
    map: { x: padX, y: mapY, w: corrW, h: mapH },
  };
}

// State
const state = {
  handleChains: 0.62, // start slightly pulled out so links, tally tags & brass handle read immediately on load
  measuredChains: 0,
  dragging: false,
  dragStartX: 0,
  dragStartChains: 0.62,
  plantedArrows: 0,
  arrowDrops: [0, 0, 0, 0], // progress 0..1 for stations B, C, D, E
  tallyClickFlash: 0,
  ambient: 0,
};

function syncHandleHitbox() {
  const layout = getLayout();
  const hx = layout.chainStartX + state.handleChains * layout.chainSpan;
  const hy = layout.groundY - 26;
  handleEl.style.left = `${hx}px`;
  handleEl.style.top = `${hy}px`;
}

function buildStaticVellum() {
  const layout = getLayout();
  gridLayer = document.createElement('canvas');
  gridLayer.width = Math.round(width * dpr);
  gridLayer.height = Math.round(height * dpr);
  const g = gridLayer.getContext('2d');
  g.scale(dpr, dpr);

  // Vellum paper base
  g.fillStyle = '#f3f1ea';
  g.fillRect(0, 0, width, height);

  // Subtle millimeter survey grid
  const step = 24;
  g.strokeStyle = 'rgba(130, 146, 138, 0.16)';
  g.lineWidth = 0.75;
  for (let x = 0; x <= width; x += step) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, height);
    g.stroke();
  }
  for (let y = 0; y <= height; y += step) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(width, y);
    g.stroke();
  }

  // Major 120px lines
  g.strokeStyle = 'rgba(92, 110, 104, 0.22)';
  g.lineWidth = 1;
  for (let x = 0; x <= width; x += step * 5) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, height);
    g.stroke();
  }
  for (let y = 0; y <= height; y += step * 5) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(width, y);
    g.stroke();
  }

  // Outer drafting sheet border
  g.strokeStyle = 'rgba(28, 37, 41, 0.42)';
  g.lineWidth = 1.5;
  g.strokeRect(16, 16, width - 32, height - 32);
  g.strokeStyle = 'rgba(102, 115, 110, 0.28)';
  g.lineWidth = 0.75;
  g.strokeRect(21, 21, width - 42, height - 42);

  // Upper Baseline Corridor Backing
  const { corr, groundY, chainStartX, chainSpan } = layout;
  g.fillStyle = 'rgba(250, 249, 244, 0.88)';
  g.fillRect(corr.x, corr.y, corr.w, corr.h);

  // Ground earth hatching strip under baseline
  g.fillStyle = '#e5e0d2';
  g.fillRect(corr.x, groundY, corr.w, corr.y + corr.h - groundY);
  g.save();
  g.beginPath();
  g.rect(corr.x, groundY, corr.w, corr.y + corr.h - groundY);
  g.clip();
  g.strokeStyle = 'rgba(102, 92, 72, 0.2)';
  g.lineWidth = 1;
  for (let x = corr.x - 40; x < corr.x + corr.w + 40; x += 9) {
    g.beginPath();
    g.moveTo(x, groundY);
    g.lineTo(x - 16, corr.y + corr.h);
    g.stroke();
  }
  g.restore();

  // Baseline crisp ink rule
  g.strokeStyle = '#253137';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(corr.x, groundY);
  g.lineTo(corr.x + corr.w, groundY);
  g.stroke();

  // Graduated chain marks along baseline
  g.font = '700 10px "Inter Var", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'top';
  for (let i = 0; i <= TOTAL_CHAINS; i++) {
    const mx = chainStartX + i * chainSpan;
    g.strokeStyle = 'rgba(28, 37, 41, 0.65)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(mx, groundY - 8);
    g.lineTo(mx, groundY + 12);
    g.stroke();

    g.fillStyle = '#1c2529';
    g.fillText(`${i} CH`, mx, groundY + 16);
    if (!layout.compact) {
      g.fillStyle = '#66736e';
      g.font = '600 8.5px "Inter Var", sans-serif';
      g.fillText(i === 0 ? 'STN A' : `${i * 66} ft`, mx, groundY + 30);
      g.font = '700 10px "Inter Var", sans-serif';
    }

    // Sub-ticks (quarter chains)
    if (i < TOTAL_CHAINS) {
      for (let q = 1; q < 4; q++) {
        const qx = mx + (chainSpan * q) / 4;
        g.strokeStyle = 'rgba(28, 37, 41, 0.28)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(qx, groundY);
        g.lineTo(qx, groundY + (q === 2 ? 9 : 5));
        g.stroke();
      }
    }
  }

  // Corridor label top-left
  g.fillStyle = '#66736e';
  g.font = '700 9.5px "Inter Var", sans-serif';
  g.textAlign = 'left';
  g.fillText('BASELINE CHAINING CORRIDOR · 1 CHAIN = 66 FT / 100 LINKS', corr.x + 14, corr.y + 12);

  g.strokeStyle = '#253137';
  g.lineWidth = 1.5;
  g.strokeRect(corr.x, corr.y, corr.w, corr.h);

  // Lower Field Map / Traverse Plat backing
  const { map } = layout;
  g.fillStyle = 'rgba(249, 248, 243, 0.94)';
  g.fillRect(map.x, map.y, map.w, map.h);

  g.save();
  g.beginPath();
  g.rect(map.x, map.y, map.w, map.h);
  g.clip();

  // Gentle topographic contour curves across field plat
  g.strokeStyle = 'rgba(130, 140, 118, 0.28)';
  g.lineWidth = 1;
  for (let k = 0; k < 6; k++) {
    const rX = 160 + k * 115;
    const rY = 75 + k * 34;
    g.beginPath();
    g.ellipse(map.x + map.w * 0.28, map.y + map.h * 0.22, rX, rY, -0.18, 0, Math.PI * 2);
    g.stroke();
  }
  for (let k = 0; k < 5; k++) {
    const rX = 120 + k * 90;
    const rY = 60 + k * 30;
    g.beginPath();
    g.ellipse(map.x + map.w * 0.78, map.y + map.h * 0.78, rX, rY, 0.22, 0, Math.PI * 2);
    g.stroke();
  }

  // Light stream band winding below parcel
  g.strokeStyle = 'rgba(116, 152, 166, 0.34)';
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(map.x - 10, map.y + map.h * 0.88);
  g.bezierCurveTo(
    map.x + map.w * 0.26,
    map.y + map.h * 0.74,
    map.x + map.w * 0.56,
    map.y + map.h * 0.94,
    map.x + map.w + 10,
    map.y + map.h * 0.72
  );
  g.stroke();

  // Preliminary pencil dashed guide polygon
  g.setLineDash([5, 6]);
  g.strokeStyle = 'rgba(54, 68, 72, 0.32)';
  g.lineWidth = 1.25;
  g.beginPath();
  TRAVERSE.forEach((pt, idx) => {
    const px = map.x + pt.nx * map.w;
    const py = map.y + pt.ny * map.h;
    if (idx === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  });
  g.stroke();
  g.setLineDash([]);

  // Small station pencil markers along guide
  TRAVERSE.forEach((pt) => {
    const px = map.x + pt.nx * map.w;
    const py = map.y + pt.ny * map.h;
    g.strokeStyle = 'rgba(28, 37, 41, 0.36)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.arc(px, py, 5, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(102, 115, 110, 0.7)';
    g.font = '700 9px "Inter Var", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(pt.id, px, py - 9);
  });

  // Plat header & miniature compass rose top-right
  g.fillStyle = '#66736e';
  g.font = '700 9.5px "Inter Var", sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText('SURVEY PLAT · PARCEL TRAVERSE & BEARINGS', map.x + 14, map.y + 12);

  if (!layout.compact) {
    const cx = map.x + map.w - 58;
    const cy = map.y + 58;
    g.strokeStyle = '#1c2529';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx, cy, 24, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(cx, cy - 30);
    g.lineTo(cx + 5, cy);
    g.lineTo(cx, cy + 20);
    g.lineTo(cx - 5, cy);
    g.closePath();
    g.fillStyle = '#c63b24';
    g.fill();
    g.fillStyle = '#1c2529';
    g.font = '700 9px "Inter Var", sans-serif';
    g.textAlign = 'center';
    g.fillText('N', cx, cy - 42);

    // Scale bar bottom-left of plat
    const sx = map.x + 22;
    const sy = map.y + map.h - 24;
    const segW = 48;
    for (let i = 0; i < 3; i++) {
      g.fillStyle = i % 2 === 0 ? '#1c2529' : '#f3f1ea';
      g.fillRect(sx + i * segW, sy, segW, 6);
      g.strokeStyle = '#1c2529';
      g.lineWidth = 1;
      g.strokeRect(sx + i * segW, sy, segW, 6);
    }
    g.fillStyle = '#464f52';
    g.font = '600 8px "Inter Var", sans-serif';
    g.textAlign = 'left';
    g.fillText('0', sx, sy - 10);
    g.textAlign = 'center';
    g.fillText('1', sx + segW, sy - 10);
    g.fillText('2', sx + segW * 2, sy - 10);
    g.textAlign = 'right';
    g.fillText('3 CHAINS (198 FT)', sx + segW * 3 + 42, sy - 10);
  }

  g.restore();

  g.strokeStyle = '#253137';
  g.lineWidth = 1.5;
  g.strokeRect(map.x, map.y, map.w, map.h);
}

function drawChainingArrow(g, x, groundY, dropProgress, label, isAnchor) {
  if (!isAnchor && dropProgress <= 0.01) return;
  const p = isAnchor ? 1 : dropProgress;
  const liftY = (1 - p) * 90;
  const yBase = groundY - liftY;
  const pinH = 54;

  g.save();
  // Ground cast shadow
  g.fillStyle = 'rgba(28, 37, 41, 0.2)';
  g.beginPath();
  g.ellipse(x + 8, groundY + 2, 10 * p + 2, 3, 0, 0, Math.PI * 2);
  g.fill();

  // Subtle tilt for natural field planting
  g.translate(x, yBase);
  g.rotate(isAnchor ? 0 : -0.05);

  // Steel pin shaft driven into turf
  g.strokeStyle = isAnchor ? '#2b363d' : '#3a4957';
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(0, 6);
  g.lineTo(0, -pinH);
  g.stroke();

  g.strokeStyle = '#7e8f9e';
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(-0.8, 4);
  g.lineTo(-0.8, -pinH);
  g.stroke();

  // Looped steel eye ring
  g.strokeStyle = isAnchor ? '#a17932' : '#c63b24';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, -pinH - 7, 7, 0, Math.PI * 2);
  g.stroke();

  // Vermilion fluttering cloth ribbon
  if (!isAnchor) {
    const wave = Math.sin(state.ambient * 4 + x * 0.1) * 3;
    g.fillStyle = '#c63b24';
    g.beginPath();
    g.moveTo(6, -pinH - 8);
    g.lineTo(29, -pinH - 12 + wave);
    g.lineTo(23, -pinH - 4 + wave * 0.7);
    g.lineTo(31, -pinH + 3 + wave);
    g.lineTo(5, -pinH - 1);
    g.closePath();
    g.fill();
  }

  // Station badge chip above pin
  if (label && p > 0.6) {
    g.fillStyle = isAnchor ? '#1c2529' : '#c63b24';
    g.fillRect(-13, -pinH - 36, 26, 17);
    g.fillStyle = '#f8f5ee';
    g.font = '700 9.5px "Inter Var", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 0, -pinH - 27.5);
  }

  g.restore();
}

function drawSurveyChain(g, layout) {
  const { chainStartX, chainSpan, groundY } = layout;
  const x0 = chainStartX;
  const x1 = chainStartX + state.handleChains * chainSpan;
  const y0 = groundY - 22;
  const y1 = groundY - 26;

  // Tension rises quickly once pulled past 0.8 chains
  const slack = Math.max(0, 1 - state.handleChains / 2.2);
  const totalLinks = Math.max(12, Math.round(state.handleChains * LINKS_PER_CHAIN));

  // Soft chain shadow along turf
  g.save();
  g.strokeStyle = 'rgba(28, 37, 41, 0.15)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(x0, groundY + 2);
  const sMidX = (x0 + x1) * 0.5;
  const sMidY = groundY + 3;
  g.quadraticCurveTo(sMidX, sMidY, x1, groundY + 2);
  g.stroke();

  // Compute point along catenary sag curve
  const pointOnChain = (t) => {
    const px = x0 + (x1 - x0) * t;
    const sag = Math.sin(t * Math.PI) * (30 * slack + 8);
    const wave = Math.sin(t * Math.PI * 5 + state.handleChains * 2) * (slack * 3.5);
    const py = y0 + (y1 - y0) * t + sag + wave;
    return { x: px, y: py };
  };

  // Draw individual oblong steel wire links with alternating orientations & brass coupling rings
  for (let i = 0; i < totalLinks; i++) {
    const t0 = i / totalLinks;
    const t1 = (i + 1) / totalLinks;
    const p0 = pointOnChain(t0);
    const p1 = pointOnChain(t1);
    const mx = (p0.x + p1.x) * 0.5;
    const my = (p0.y + p1.y) * 0.5;
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const len = Math.max(8, Math.hypot(p1.x - p0.x, p1.y - p0.y));

    g.save();
    g.translate(mx, my);
    g.rotate(ang);

    // Oblong steel bar link
    g.strokeStyle = i % 2 === 0 ? '#2b3844' : '#4a5a68';
    g.lineWidth = 2.6;
    g.beginPath();
    g.roundRect(-len * 0.44, -3.2, len * 0.88, 6.4, 3.2);
    g.stroke();

    // Specular metallic glint
    g.strokeStyle = 'rgba(220, 232, 240, 0.55)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(-len * 0.25, -2.5);
    g.lineTo(len * 0.25, -2.5);
    g.stroke();
    g.restore();

    // Brass coupling rings between links
    g.strokeStyle = '#9e7830';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(p1.x, p1.y, 2.8, 0, Math.PI * 2);
    g.stroke();

    // Every 4th link (representing 10-link Gunter tally interval): hang notched brass tally tag!
    if ((i + 1) % 4 === 0 && i < totalLinks - 1) {
      const rank = ((i + 1) / 4) % 5; // 1,2,3,4,5 (5 = round 50-link tag)
      g.save();
      g.translate(p1.x, p1.y + 10);
      g.fillStyle = rank === 0 ? '#c4973c' : '#a97e31';
      g.strokeStyle = '#4e3914';
      g.lineWidth = 1;
      if (rank === 0) {
        g.beginPath();
        g.arc(0, 0, 5.8, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      } else {
        g.beginPath();
        g.moveTo(-4, -5);
        g.lineTo(4, -5);
        g.lineTo(5, 5);
        g.lineTo(0, 2.5);
        g.lineTo(-5, 5);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.restore();
    }
  }

  // Heavy Cast-Brass D-Handle at leading end (x1, y1)
  g.save();
  g.translate(x1, y1);

  // Subtle drag ring highlight when resting
  if (!state.dragging && state.handleChains < 1.1) {
    const pulse = 1 + Math.sin(state.ambient * 3) * 0.09;
    g.strokeStyle = 'rgba(198, 59, 36, 0.45)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(14, 0, 32 * pulse, 0, Math.PI * 2);
    g.stroke();
  }

  // Crimson surveyor's flagging tape tied to swivel
  const tapeWave = Math.sin(state.ambient * 4.5) * 4;
  g.fillStyle = '#c63b24';
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(10, 24, 24, 34 + tapeWave);
  g.lineTo(14, 39 + tapeWave);
  g.quadraticCurveTo(4, 26, -3, 3);
  g.closePath();
  g.fill();

  // Swivel stem
  g.fillStyle = '#6f501e';
  g.fillRect(-4, -4, 14, 8);

  // Thick D-ring brass grip
  const brass = g.createLinearGradient(0, -24, 32, 24);
  brass.addColorStop(0, '#ebd082');
  brass.addColorStop(0.5, '#a87d34');
  brass.addColorStop(1, '#5e4315');
  g.strokeStyle = brass;
  g.lineWidth = 7.5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(6, -18);
  g.lineTo(20, -18);
  g.arc(20, 0, 18, -Math.PI / 2, Math.PI / 2);
  g.lineTo(6, 18);
  g.closePath();
  g.stroke();

  g.strokeStyle = '#3f2d0f';
  g.lineWidth = 1;
  g.stroke();

  // Grip cue pill right above handle
  g.fillStyle = state.dragging ? '#1c2529' : '#c63b24';
  g.fillRect(-16, -46, 62, 17);
  g.fillStyle = '#f8f5ee';
  g.font = '700 8.5px "Inter Var", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(state.dragging ? 'PULLING' : 'DRAG →', 15, -37.5);
  g.restore();

  g.restore();
}

function drawInkedTraverse(g, layout) {
  const { map, compact } = layout;
  const maxSegs = TRAVERSE.length - 1;
  const progressChains = Math.min(maxSegs, Math.max(0, state.measuredChains));

  const ptXY = (idx) => ({
    x: map.x + TRAVERSE[idx].nx * map.w,
    y: map.y + TRAVERSE[idx].ny * map.h,
  });

  // Soft translucent parcel hatching fill behind inked traverse
  if (progressChains > 0.25) {
    g.save();
    g.beginPath();
    const p0 = ptXY(0);
    g.moveTo(p0.x, map.y + map.h * 0.72);
    const full = Math.floor(progressChains);
    for (let i = 0; i <= full && i < TRAVERSE.length; i++) {
      const p = ptXY(i);
      g.lineTo(p.x, p.y);
    }
    const frac = progressChains - full;
    let tip = ptXY(Math.min(full, maxSegs));
    if (frac > 0 && full < maxSegs) {
      const a = ptXY(full);
      const b = ptXY(full + 1);
      tip = { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac };
      g.lineTo(tip.x, tip.y);
    }
    g.lineTo(tip.x, map.y + map.h * 0.72);
    g.closePath();
    g.fillStyle = 'rgba(116, 146, 134, 0.14)';
    g.fill();
    g.strokeStyle = 'rgba(54, 68, 72, 0.25)';
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(p0.x, map.y + map.h * 0.72);
    g.lineTo(tip.x, map.y + map.h * 0.72);
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }

  // Ink each completed segment + partial active segment
  const full = Math.floor(progressChains);
  const frac = progressChains - full;

  for (let i = 0; i < Math.min(maxSegs, Math.ceil(progressChains)); i++) {
    const a = ptXY(i);
    const b = ptXY(i + 1);
    const segFrac = i < full ? 1 : frac;
    const ex = a.x + (b.x - a.x) * segFrac;
    const ey = a.y + (b.y - a.y) * segFrac;

    // Bold India ink stroke
    g.strokeStyle = '#1b2429';
    g.lineWidth = i < full ? 3.4 : 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(ex, ey);
    g.stroke();

    // Bearing & distance annotations along completed segments (or mostly complete)
    if (!compact && segFrac > 0.55) {
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      let ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (ang > Math.PI / 2) ang -= Math.PI;
      if (ang < -Math.PI / 2) ang += Math.PI;

      g.save();
      g.translate(mx, my);
      g.rotate(ang);

      // Backing halo so ink label reads razor-sharp over contour lines
      g.fillStyle = 'rgba(249, 248, 243, 0.9)';
      g.fillRect(-44, -21, 88, 15);
      g.fillStyle = '#1b2429';
      g.font = '700 9.5px "Inter Var", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(TRAVERSE[i].bearing, 0, -13.5);

      g.fillStyle = '#c63b24';
      g.font = '700 8.5px "Inter Var", sans-serif';
      g.fillText(i < full ? '1.00 ch · 66 ft' : `${segFrac.toFixed(2)} ch`, 0, 12);
      g.restore();
    }

    // Active transit sightline dot at leading pen tip
    if (i === full && segFrac > 0 && segFrac < 1) {
      g.strokeStyle = 'rgba(198, 59, 36, 0.45)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(ex, ey, 11 + Math.sin(state.ambient * 5) * 2, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = '#c63b24';
      g.beginPath();
      g.arc(ex, ey, 4.2, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Inked station monuments (always draw STN A + each planted arrow station)
  for (let i = 0; i <= Math.min(maxSegs, full); i++) {
    const p = ptXY(i);
    g.fillStyle = '#f9f8f3';
    g.strokeStyle = '#c63b24';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    g.fillStyle = '#c63b24';
    g.beginPath();
    g.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
    g.fill();

    // Solid station label badge
    g.fillStyle = '#1b2429';
    g.fillRect(p.x - 10, p.y - 26, 20, 15);
    g.fillStyle = '#f8f5ee';
    g.font = '700 9px "Inter Var", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(TRAVERSE[i].id, p.x, p.y - 18.5);
  }
}

function updateUI() {
  const ch = state.measuredChains;
  ui.chains.textContent = ch.toFixed(2);
  const feet = Math.round(ch * 66);
  const links = Math.round(ch * 100);
  ui.feet.textContent = `${feet} ft · ${links} lk`;

  const segIdx = Math.min(TRAVERSE.length - 2, Math.floor(ch));
  ui.bearing.textContent = TRAVERSE[segIdx].bearing;

  ui.pips.forEach((pip, i) => {
    pip.classList.toggle('planted', i < state.plantedArrows);
  });
}

function applyHandleChains(targetChains) {
  const clamped = Math.max(0.25, Math.min(4.78, targetChains));
  state.handleChains = clamped;
  // Measured chains updates live once dragged past 0.62 baseline rest
  state.measuredChains = Math.max(0, clamped - 0.62 > 0.04 ? clamped : 0);

  const shouldPlant = Math.min(4, Math.floor(state.measuredChains));
  if (shouldPlant > state.plantedArrows) {
    for (let i = state.plantedArrows; i < shouldPlant; i++) {
      if (reducedMotion) {
        state.arrowDrops[i] = 1;
      } else {
        gsap.to(state.arrowDrops, {
          [i]: 1,
          duration: 0.36,
          ease: DROP_BOUNCE,
        });
      }
    }
    state.plantedArrows = shouldPlant;
    state.tallyClickFlash = 1;
  }

  syncHandleHitbox();
  updateUI();
}

function render(dt) {
  state.ambient += dt;
  state.tallyClickFlash = Math.max(0, state.tallyClickFlash - dt * 3);

  if (gridLayer) {
    ctx.drawImage(gridLayer, 0, 0, width, height);
  }

  const layout = getLayout();

  // Fixed anchor pin at STN A (0 ch)
  drawChainingArrow(ctx, layout.chainStartX, layout.groundY, 1, 'A', true);

  // Dropped chaining arrows at 1, 2, 3, 4 chains (B, C, D, E)
  ['B', 'C', 'D', 'E'].forEach((label, i) => {
    const ax = layout.chainStartX + (i + 1) * layout.chainSpan;
    drawChainingArrow(ctx, ax, layout.groundY, state.arrowDrops[i], label, false);
  });

  // Steel survey chain + brass tally tags + D-handle
  drawSurveyChain(ctx, layout);

  // Lower inked traverse field map
  drawInkedTraverse(ctx, layout);
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildStaticVellum();
  syncHandleHitbox();
}

// Drag interaction on the brass D-handle (listening on window so fast drags never slip off)
handleEl.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  state.dragging = true;
  state.dragStartX = event.clientX;
  state.dragStartChains = state.handleChains;
});

window.addEventListener('pointermove', (event) => {
  if (!state.dragging) return;
  const layout = getLayout();
  const dx = event.clientX - state.dragStartX;
  const deltaChains = dx / layout.chainSpan;
  applyHandleChains(state.dragStartChains + deltaChains);
});

window.addEventListener('pointerup', () => {
  state.dragging = false;
});

window.addEventListener('resize', resize);

resize();
updateUI();

let prevTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  render(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
