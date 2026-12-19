/**
 * Roman aqueduct cutaway, driven by scroll. A section line marks the fourth pier, the
 * scroll opens it into hatch and cavity, gradient elevations ink in station by station as
 * shallow water runs the crown, and at the end the barrel seals and the arcade delivers to
 * the castellum. Every mark is a pure function of scroll progress, so the readouts and the
 * drawing can never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;   // scroll track height, in viewports
const STATIONS = 6;     // pier stations, numbered left to right
const CUT_PIER = 3;     // which station the section line cuts (the fourth pier)
const PIER_M = 60;      // pier spacing, in metres
const GRADIENT = 500;   // fall of the channel, 1 : GRADIENT
const HEAD_M = 142.62;  // water surface elevation at the first station
const FLOW_LPS = 486;   // steady delivery once the castellum is charged
const LINE_IN = 0.16;   // progress where the marked section starts opening
const LINE_OUT = 0.3;   // progress where the section line has gone
const SEAL_OUT = 0.82;  // progress where the section is sealed again
const FLOW_START = 0.3; // progress where water enters the channel
const FLOW_FULL = 0.74; // progress where water reaches the castellum head
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fallEl = document.querySelector('[data-fall]');
const flowEl = document.querySelector('[data-flow]');
const stateEl = document.querySelector('[data-state]');
fallEl.textContent = `${(((STATIONS - 1) * PIER_M) / GRADIENT).toFixed(2)} m`;

const TAU = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let U = 1;

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.6, Math.min(1.35, Math.min(W / 1280, H / 720)));
}
resize();
window.addEventListener('resize', resize);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(23);
const BIRDS = Array.from({ length: 3 }, () => ({ x: 0.36 + rnd() * 0.3, y: 0.1 + rnd() * 0.1, s: 0.8 + rnd() * 0.6 }));
const SPLASH = Array.from({ length: 4 }, () => ({ x: rnd() * 2 - 1, y: rnd() }));

function draw(p) {
  const xA = W * 0.348;
  const xB = W * 0.844;
  const bay = (xB - xA) / (STATIONS - 1);
  const pierW = Math.max(14, 30 * U);
  const abutW = Math.max(20, 44 * U);
  const halfAt = (i) => (i === 0 || i === STATIONS - 1 ? abutW / 2 : pierW / 2);
  const ground = H * 0.885;
  const spring = H * 0.66;
  const archR = (bay - pierW) / 2;
  const deckT = H * 0.555;
  const deckB = spring - archR;
  const waterY = deckT + 8 * U;
  const floorY = deckB - 2 * U;
  const castX = xB + 26 * U;
  const castW = Math.min(132 * U, W - castX - 40);
  const cTop = deckT - 14 * U;

  // States.
  const cutLineA = p < LINE_OUT ? clamp(1 - (p - LINE_IN) / (LINE_OUT - LINE_IN), 0, 1) : 0;
  const openA = clamp((p - LINE_IN) / 0.1, 0, 1) * clamp((SEAL_OUT - p) / 0.12, 0, 1);
  const wa = clamp((p - FLOW_START) / 0.06, 0, 1);
  let wf = xA;
  if (p >= FLOW_START) wf = lerp(xA + 14 * U, xB, smooth(clamp((p - FLOW_START) / (FLOW_FULL - FLOW_START), 0, 1)));
  if (p > FLOW_FULL) wf = lerp(xB, castX + 20 * U, clamp((p - FLOW_FULL) / 0.1, 0, 1));
  const castT = clamp((p - FLOW_FULL - 0.02) / 0.16, 0, 1);
  const xC = xA + CUT_PIER * bay;

  // Paper, sun and birds — all drawing lives right of the copy rule.
  ctx.fillStyle = '#f2ecdc';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(176, 67, 24, 0.55)';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.arc(W * 0.36, H * 0.17, 34 * U, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(51, 43, 32, 0.5)';
  ctx.lineWidth = 1.2 * U;
  BIRDS.forEach((b) => {
    const bx = b.x * W;
    const by = b.y * H;
    const s = 6 * U * b.s;
    ctx.beginPath();
    ctx.moveTo(bx - s, by);
    ctx.quadraticCurveTo(bx - s / 2, by - s * 0.7, bx, by);
    ctx.quadraticCurveTo(bx + s / 2, by - s * 0.7, bx + s, by);
    ctx.stroke();
  });

  // Valley hills behind the arcade.
  ctx.fillStyle = '#eae1c8';
  ctx.strokeStyle = 'rgba(51, 43, 32, 0.28)';
  ctx.beginPath();
  ctx.moveTo(W * 0.32, H * 0.6);
  ctx.lineTo(W * 0.32, H * 0.5);
  ctx.lineTo(W * 0.44, H * 0.47);
  ctx.lineTo(W * 0.56, H * 0.505);
  ctx.lineTo(W * 0.7, H * 0.46);
  ctx.lineTo(W * 0.84, H * 0.5);
  ctx.lineTo(W, H * 0.485);
  ctx.lineTo(W, H * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ground line.
  ctx.fillStyle = '#e6dab9';
  ctx.fillRect(0, ground, W, H - ground);
  ctx.strokeStyle = '#332b20';
  ctx.lineWidth = 1.6 * U;
  ctx.beginPath();
  ctx.moveTo(W * 0.32, ground);
  ctx.lineTo(W, ground);
  ctx.stroke();

  // Piers and abutments with ashlar joints.
  for (let i = 0; i < STATIONS; i++) {
    const x = xA + i * bay;
    const hw = halfAt(i);
    ctx.fillStyle = '#ece2c8';
    ctx.fillRect(x - hw, spring, hw * 2, ground - spring);
    ctx.strokeStyle = '#332b20';
    ctx.lineWidth = 1.6 * U;
    ctx.strokeRect(x - hw, spring, hw * 2, ground - spring);
    ctx.strokeStyle = 'rgba(51, 43, 32, 0.16)';
    ctx.lineWidth = 1;
    for (let y = spring + 18 * U; y < ground - 8; y += 20 * U) {
      ctx.beginPath();
      ctx.moveTo(x - hw + 2, y);
      ctx.lineTo(x + hw - 2, y);
      ctx.stroke();
    }
  }

  // Arch barrels with keystones.
  for (let i = 0; i < STATIONS - 1; i++) {
    const x0 = xA + i * bay + halfAt(i);
    const x1 = xA + (i + 1) * bay - halfAt(i + 1);
    const r = (x1 - x0) / 2;
    const cx = (x0 + x1) / 2;
    ctx.strokeStyle = '#332b20';
    ctx.lineWidth = 2.4 * U;
    ctx.beginPath();
    ctx.arc(cx, spring, r, Math.PI, TAU, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, spring);
    ctx.lineTo(x1, spring);
    ctx.stroke();
    ctx.fillStyle = '#332b20';
    ctx.fillRect(cx - 3.5 * U, spring - r - 5 * U, 7 * U, 10 * U);
  }

  // Deck band carrying the specus.
  ctx.fillStyle = '#e6dabc';
  ctx.fillRect(xA - abutW / 2, deckT, xB - xA + abutW, deckB - deckT);
  ctx.strokeStyle = '#332b20';
  ctx.lineWidth = 2 * U;
  ctx.strokeRect(xA - abutW / 2, deckT, xB - xA + abutW, deckB - deckT);
  ctx.strokeStyle = 'rgba(51, 43, 32, 0.15)';
  ctx.lineWidth = 1;
  for (let i = 1; i < (STATIONS - 1) * 2; i++) {
    const x = xA + (i * bay) / 2;
    ctx.beginPath();
    ctx.moveTo(x, deckT + 2);
    ctx.lineTo(x, floorY);
    ctx.stroke();
  }

  // Shallow water running the crown, left to right.
  if (wa > 0.01) {
    const wx1 = xA + 8 * U;
    const wx2 = Math.min(wf, xB);
    if (wx2 > wx1) {
      ctx.fillStyle = `rgba(176, 67, 24, ${0.3 * wa})`;
      ctx.fillRect(wx1, waterY, wx2 - wx1, floorY - waterY);
      ctx.strokeStyle = `rgba(160, 61, 20, ${0.9 * wa})`;
      ctx.lineWidth = 1.6 * U;
      ctx.beginPath();
      ctx.moveTo(wx1, waterY);
      ctx.lineTo(wx2, waterY);
      ctx.stroke();
      ctx.strokeStyle = `rgba(160, 61, 20, ${0.55 * wa})`;
      ctx.lineWidth = 1.2 * U;
      for (let x = wx1 + 16 * U; x < wx2 - 14 * U; x += 34 * U) {
        ctx.beginPath();
        ctx.moveTo(x, waterY + 4 * U);
        ctx.lineTo(x + 9 * U, waterY + 8 * U);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(160, 61, 20, ${0.9 * wa})`;
      ctx.lineWidth = 2 * U;
      ctx.beginPath();
      ctx.arc(wx2, waterY + (floorY - waterY) / 2, (floorY - waterY) / 2, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
  }

  // Gradient numbers inked in station by station, each ticked to the water it names.
  ctx.font = `600 ${Math.round(11.5 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < STATIONS; i++) {
    const x = xA + i * bay;
    const aNum = clamp((wf - x) / 45, 0, 1) * wa;
    if (aNum <= 0.02) continue;
    const py = deckT - 38 * U;
    const pw = 58 * U;
    const ph = 19 * U;
    ctx.globalAlpha = aNum;
    ctx.fillStyle = '#f2ecdc';
    ctx.fillRect(x - pw / 2, py - ph / 2, pw, ph);
    ctx.fillStyle = '#332b20';
    ctx.fillText((HEAD_M - (i * PIER_M) / GRADIENT).toFixed(2), x, py + 0.5);
    ctx.strokeStyle = 'rgba(51, 43, 32, 0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, py + ph / 2);
    ctx.lineTo(x, waterY - 2);
    ctx.stroke();
    ctx.fillStyle = '#a03d14';
    ctx.beginPath();
    ctx.arc(x, waterY, 2 * U, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Section line A–A over the fourth pier.
  if (cutLineA > 0.02) {
    ctx.save();
    ctx.globalAlpha = cutLineA;
    ctx.strokeStyle = '#332b20';
    ctx.lineWidth = 1.6 * U;
    ctx.setLineDash([8 * U, 7 * U]);
    ctx.beginPath();
    ctx.moveTo(xC, deckT - 42 * U);
    ctx.lineTo(xC, ground + 14 * U);
    ctx.stroke();
    ctx.setLineDash([]);
    [deckT - 56 * U, ground + 26 * U].forEach((fy) => {
      ctx.fillStyle = '#f2ecdc';
      ctx.beginPath();
      ctx.arc(xC, fy, 11 * U, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#332b20';
      ctx.font = `700 ${Math.round(11 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText('A', xC, fy + 0.5);
    });
    ctx.restore();
  }

  // The opened pier: cut face in hatch, specus cavity with water.
  if (openA > 0.01) {
    const px0 = xC - pierW / 2;
    const px1 = xC + pierW / 2;
    ctx.save();
    ctx.globalAlpha = openA;
    ctx.fillStyle = '#e2d5b2';
    ctx.fillRect(px0, deckB, pierW, ground - deckB);
    ctx.save();
    ctx.beginPath();
    ctx.rect(px0, deckB, pierW, ground - deckB);
    ctx.clip();
    ctx.strokeStyle = 'rgba(51, 43, 32, 0.45)';
    ctx.lineWidth = 1;
    const hgt = ground - deckB;
    for (let d = -hgt; d < pierW + 4; d += 9) {
      ctx.beginPath();
      ctx.moveTo(px0 + d, ground + 2);
      ctx.lineTo(px0 + d + hgt, deckB - 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#f7f1e0';
    ctx.fillRect(px0, deckT, pierW, floorY - deckT);
    if (wf > xC) {
      ctx.fillStyle = 'rgba(176, 67, 24, 0.55)';
      ctx.fillRect(px0 + 2, waterY, pierW - 4, floorY - waterY);
      ctx.strokeStyle = '#a03d14';
      ctx.lineWidth = 1.5 * U;
      ctx.beginPath();
      ctx.moveTo(px0 + 2, waterY);
      ctx.lineTo(px1 - 2, waterY);
      ctx.stroke();
    }
    ctx.strokeStyle = '#332b20';
    ctx.lineWidth = 2.5 * U;
    ctx.beginPath();
    ctx.moveTo(px0, deckT);
    ctx.lineTo(px0, floorY);
    ctx.moveTo(px1, deckT);
    ctx.lineTo(px1, floorY);
    ctx.stroke();
    ctx.restore();
    if (openA > 0.5) {
      ctx.globalAlpha = openA;
      const bx2 = px0 - 40 * U;
      const bx1 = bx2 - 160 * U;
      const by = H * 0.462;
      ctx.fillStyle = '#f2ecdc';
      ctx.fillRect(bx1, by - 12 * U, bx2 - bx1, 24 * U);
      ctx.strokeStyle = '#332b20';
      ctx.lineWidth = 1.2 * U;
      ctx.strokeRect(bx1, by - 12 * U, bx2 - bx1, 24 * U);
      ctx.fillStyle = '#332b20';
      ctx.font = `600 ${Math.round(11.5 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'right';
      ctx.fillText('SPECUS 1.42 × 1.82 m', bx2 - 8 * U, by + 0.5);
      ctx.textAlign = 'center';
      ctx.beginPath();
      ctx.moveTo(bx2, by);
      ctx.lineTo(px0 - 2, waterY - 3 * U);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Castellum: entry channel, waterhouse, basin and delivery.
  ctx.fillStyle = '#e6dabc';
  ctx.fillRect(xB, deckT, castX - xB + 6 * U, deckB - deckT);
  if (wf > xB) {
    ctx.fillStyle = 'rgba(176, 67, 24, 0.3)';
    ctx.fillRect(xB, waterY, Math.min(wf, castX + 8 * U) - xB, floorY - waterY);
  }
  ctx.fillStyle = '#eadfc6';
  ctx.fillRect(castX, cTop, castW, ground - cTop);
  ctx.strokeStyle = '#332b20';
  ctx.lineWidth = 2 * U;
  ctx.strokeRect(castX, cTop, castW, ground - cTop);
  ctx.fillStyle = '#d9cba6';
  ctx.fillRect(castX - 8 * U, cTop - 12 * U, castW + 16 * U, 12 * U);
  ctx.strokeRect(castX - 8 * U, cTop - 12 * U, castW + 16 * U, 12 * U);
  for (let k = 0; k < 3; k++) {
    const ax = castX + 16 * U + k * 40 * U;
    const aw = 26 * U;
    const ayTop = cTop + 58 * U;
    ctx.fillStyle = '#d3c39c';
    ctx.beginPath();
    ctx.moveTo(ax, ground);
    ctx.lineTo(ax, ayTop + aw / 2);
    ctx.arc(ax + aw / 2, ayTop + aw / 2, aw / 2, Math.PI, TAU, false);
    ctx.lineTo(ax + aw, ground);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = '#332b20';
  ctx.lineWidth = 1.4 * U;
  ctx.strokeRect(castX + 6 * U, ground - 40 * U, castW - 12 * U, 40 * U);
  if (castT > 0.01) {
    const level = lerp(ground - 8 * U, ground - 34 * U, castT);
    const sx = castX + 29 * U;
    const fall = () => {
      ctx.beginPath();
      ctx.moveTo(sx, floorY + 2);
      ctx.bezierCurveTo(sx - 4 * U, floorY + 60 * U, sx + 5 * U, level - 60 * U, sx - U, level - 4 * U);
      ctx.stroke();
    };
    ctx.strokeStyle = `rgba(176, 67, 24, ${0.5 * castT})`;
    ctx.lineWidth = 5 * U;
    fall();
    ctx.strokeStyle = `rgba(160, 61, 20, ${0.9 * castT})`;
    ctx.lineWidth = 1.8 * U;
    fall();
    ctx.fillStyle = `rgba(176, 67, 24, ${0.45 * castT})`;
    ctx.fillRect(castX + 6 * U, level, castW - 12 * U, ground - level);
    ctx.strokeStyle = `rgba(160, 61, 20, ${0.9 * castT})`;
    ctx.lineWidth = 1.4 * U;
    ctx.beginPath();
    ctx.moveTo(castX + 6 * U, level);
    ctx.lineTo(castX + castW - 6 * U, level);
    ctx.stroke();
    ctx.strokeStyle = `rgba(160, 61, 20, ${0.55 * castT})`;
    [1, 1.7].forEach((m) => {
      ctx.beginPath();
      ctx.ellipse(sx - U, level + 2, 14 * U * m, 4.5 * U * m, 0, 0, TAU);
      ctx.stroke();
    });
    ctx.fillStyle = `rgba(176, 67, 24, ${0.8 * castT})`;
    SPLASH.forEach((s) => {
      ctx.beginPath();
      ctx.arc(sx - U + s.x * 16 * U, level - 4 * U - s.y * 10 * U, 1.6 * U, 0, TAU);
      ctx.fill();
    });
  }

  // Copy margin rule.
  ctx.strokeStyle = 'rgba(51, 43, 32, 0.55)';
  ctx.lineWidth = 1.5 * U;
  ctx.beginPath();
  ctx.moveTo(W * 0.32, 46);
  ctx.lineTo(W * 0.32, H - 60);
  ctx.stroke();
  ctx.fillStyle = '#b04318';
  ctx.fillRect(W * 0.32 - 4, 46, 8, 8);

  // Readouts from the same values that drew the scene.
  flowEl.textContent = castT > 0.02 ? `${FLOW_LPS} L/s` : wa > 0.02 ? 'CHARGING' : 'DRY';
  stateEl.textContent =
    p < LINE_IN
      ? 'SECTION A–A MARKED'
      : p < SEAL_OUT - 0.12
        ? 'PIER OPEN · GRADIENT INKING'
        : p < FLOW_FULL + 0.12
          ? 'SEALING · CHANNEL CHARGING'
          : 'SEALED · DELIVERING';
}

function frame() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  draw(max > 0 ? clamp(window.scrollY / max, 0, 1) : 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
