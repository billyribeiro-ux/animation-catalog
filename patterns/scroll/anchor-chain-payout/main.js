/**
 * Anchor chain payout. A nautical cross-section driven entirely by scroll progress: the
 * ship drifts while the anchor drops from the hawse, the chain pays out into a catenary
 * and piles into a bight on the seabed, then comes bar-taut as the flukes bite and the
 * hull swings to the tide. Every frame is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;    // scroll track length, in viewport heights
const WATERLINE = 0.36;  // sea surface, fraction of stage height
const SEABED = 0.87;     // seabed line, fraction of stage height
const SHIP_X0 = 0.615;   // hull centre at scroll 0, fraction of width
const SHIP_X1 = 0.74;    // hull centre at scroll 1
const DROP_START = 0.06; // the anchor lets go
const DROP_END = 0.34;   // the anchor touches down
const PILE_END = 0.78;   // the bight is fully heaped
const TAUT_START = 0.78; // the chain begins to straighten
const SHIP_TILT = 2.5;   // degrees the hull pitches when the chain bites
const M_PER_PX = 0.11;   // readout: metres of chain per drawn pixel
const LINKS = 54;        // links drawn along the cable
// ---------------------------------------------------------------------------------------------

const SKY = '#f2ead8';
const SAND = '#cfa96e';
const CREAM = '#e8dcc2';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a || 1), 0, 1);
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) * (1 - t);

function makeRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const rnd = makeRand(7);
// seabed pebbles, fixed once
const PEBBLES = Array.from({ length: 26 }, () => ({
  x: rnd(), y: 0.5 + rnd() * 0.5, rx: 3 + rnd() * 6, ry: 1.6 + rnd() * 2.4,
  c: ['#b28c55', '#a07a48', '#8a6a3c'][Math.floor(rnd() * 3)],
}));
// loose links of the bight pile, fixed once
const HEAP_LINKS = [];
while (HEAP_LINKS.length < 40) {
  const dx = rnd() * 2 - 1;
  const dy = rnd() * 0.92;
  if (dx * dx + (dy * 1.25) * (dy * 1.25) <= 1) HEAP_LINKS.push([dx, dy, rnd() * Math.PI, 0.7 + rnd() * 0.6]);
}
// bubbles, fixed once
const BUB = Array.from({ length: 14 }, () => rnd());
// bite spray flecks, fixed once
const SPRAY = Array.from({ length: 10 }, () => [rnd() * 2 - 1, rnd()]);

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const labelEl = document.querySelector('[data-chip-label]');
const pctEl = document.querySelector('[data-pct]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1280;
let H = 720;
let U = 1;
let wl = 0;
let sb = 0;

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.6, 1.3);
  wl = WATERLINE * H;
  sb = SEABED * H;
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawChain(pts, nLinks) {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cum.push(total);
  }
  const segLen = total / nLinks;
  let j = 0;
  for (let k = 0; k < nLinks; k++) {
    const target = segLen * (k + 0.5);
    while (j + 2 < pts.length - 1 && cum[j + 1] < target) j++;
    const span = cum[j + 1] - cum[j] || 1;
    const t = (target - cum[j]) / span;
    const x = lerp(pts[j][0], pts[j + 1][0], t);
    const y = lerp(pts[j][1], pts[j + 1][1], t);
    const ang = Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]);
    const len = segLen * 1.02;
    const wid = k % 2 ? segLen * 0.42 : segLen * 0.56;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = '#232a32';
    ctx.beginPath();
    ctx.roundRect(-len / 2, -wid / 2, len, wid, wid / 2);
    ctx.fill();
    ctx.strokeStyle = '#10151b';
    ctx.lineWidth = 1.3 * U;
    ctx.stroke();
    if (k % 2 === 0) {
      ctx.fillStyle = 'rgba(190,200,212,0.5)';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.2, wid * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawAnchorBody() {
  const sl = 0.085 * H;
  ctx.strokeStyle = '#1b2129';
  ctx.lineWidth = 4.5 * U;
  ctx.beginPath();
  ctx.arc(0, 0, 7 * U, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2b323b';
  ctx.beginPath();
  ctx.roundRect(-5 * U, 4 * U, 10 * U, sl, 4 * U);
  ctx.fill();
  ctx.strokeStyle = '#141920';
  ctx.lineWidth = 1.4 * U;
  ctx.stroke();
  const sy = sl * 0.22;
  ctx.fillStyle = '#39414c';
  ctx.beginPath();
  ctx.roundRect(-14 * U, sy, 28 * U, 7 * U, 3 * U);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-14 * U, sy + 3.5 * U, 4.5 * U, 0, Math.PI * 2);
  ctx.arc(14 * U, sy + 3.5 * U, 4.5 * U, 0, Math.PI * 2);
  ctx.fill();
  const cy0 = 4 * U + sl;
  ctx.beginPath();
  ctx.arc(0, cy0, 7 * U, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#2b323b';
  ctx.lineWidth = 8 * U;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, cy0);
  ctx.quadraticCurveTo(-26 * U, cy0 - 6 * U, -34 * U, cy0 - 34 * U);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, cy0);
  ctx.quadraticCurveTo(26 * U, cy0 - 6 * U, 34 * U, cy0 - 34 * U);
  ctx.stroke();
  ctx.fillStyle = '#39414c';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 34 * U, cy0 - 34 * U);
    ctx.lineTo(s * 21 * U, cy0 - 45 * U);
    ctx.lineTo(s * 29 * U, cy0 - 19 * U);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#141920';
    ctx.lineWidth = 1.2 * U;
    ctx.lineCap = 'butt';
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(200,210,222,0.4)';
  ctx.lineWidth = 1.6 * U;
  ctx.beginPath();
  ctx.moveTo(-2.6 * U, 9 * U);
  ctx.lineTo(-2.6 * U, sl);
  ctx.stroke();
}

function drawShip(sx, tilt, p) {
  const hl = 0.15 * W;
  const deckY = -0.095 * H;
  const keelY = 0.055 * H;
  ctx.save();
  ctx.translate(sx, wl);
  ctx.rotate(tilt);
  // hull
  ctx.beginPath();
  ctx.moveTo(-hl, deckY);
  ctx.lineTo(hl * 0.98, deckY - 0.02 * H);
  ctx.quadraticCurveTo(hl * 1.02, deckY + 0.035 * H, hl * 0.78, keelY * 0.92);
  ctx.lineTo(-hl * 0.8, keelY);
  ctx.quadraticCurveTo(-hl * 1.04, keelY * 0.72, -hl, deckY);
  ctx.closePath();
  ctx.fillStyle = '#26394e';
  ctx.fill();
  ctx.strokeStyle = '#131f2b';
  ctx.lineWidth = 1.8 * U;
  ctx.stroke();
  // cream waterline band, clipped to the hull
  ctx.save();
  ctx.clip();
  ctx.fillStyle = CREAM;
  ctx.fillRect(-hl, -4 * U, 2.2 * hl, 7 * U);
  ctx.restore();
  // portholes
  ctx.fillStyle = 'rgba(232,220,194,0.9)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-hl * 0.52 + i * 26 * U, deckY + 0.026 * H, 3.6 * U, 0, Math.PI * 2);
    ctx.fill();
  }
  // superstructure
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(-hl * 0.78, deckY - 0.05 * H, hl * 0.6, 0.05 * H);
  ctx.strokeStyle = '#131f2b';
  ctx.lineWidth = 1.4 * U;
  ctx.strokeRect(-hl * 0.78, deckY - 0.05 * H, hl * 0.6, 0.05 * H);
  ctx.fillStyle = '#223144';
  for (let i = 0; i < 3; i++) ctx.fillRect(-hl * 0.7 + i * 30 * U, deckY - 0.038 * H, 16 * U, 12 * U);
  // windlass at the bow
  ctx.fillStyle = '#39434f';
  ctx.beginPath();
  ctx.roundRect(hl * 0.5, deckY + 2 * U, 36 * U, 10 * U, 3 * U);
  ctx.fill();
  // mast and pennant
  ctx.strokeStyle = '#131f2b';
  ctx.lineWidth = 2.6 * U;
  line(-hl * 0.16, deckY, -hl * 0.16, deckY - 0.155 * H);
  ctx.fillStyle = '#b3452a';
  ctx.beginPath();
  ctx.moveTo(-hl * 0.16, deckY - 0.155 * H);
  ctx.lineTo(-hl * 0.16 + 34 * U, deckY - 0.147 * H);
  ctx.lineTo(-hl * 0.16, deckY - 0.139 * H);
  ctx.closePath();
  ctx.fill();
  // hawse
  ctx.fillStyle = '#0e1822';
  ctx.beginPath();
  ctx.ellipse(0.118 * W, -0.015 * H, 8.5 * U, 6.5 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  // housed anchor with its stub of cable
  if (p < DROP_START) {
    ctx.save();
    ctx.translate(hl * 0.42, 0.02 * H);
    ctx.rotate(1.9);
    drawAnchorBody();
    ctx.restore();
    const ax0 = hl * 0.42;
    const ay0 = 0.02 * H;
    for (let k = 0; k < 3; k++) {
      const t = (k + 0.5) / 3;
      const x = lerp(0.118 * W, ax0, t);
      const y = lerp(-0.015 * H, ay0, t);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.5);
      ctx.fillStyle = '#232a32';
      ctx.beginPath();
      ctx.roundRect(-7 * U, -4 * U, 14 * U, 8 * U, 4 * U);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawHeap(x, groundY, amt) {
  const r = lerp(0.015, 0.085, amt) * H;
  ctx.fillStyle = 'rgba(90,64,30,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, groundY, r * 1.25, 6 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy, rot, s] of HEAP_LINKS) {
    ctx.save();
    ctx.translate(x + dx * r, groundY - 4 * U - dy * r * 0.72);
    ctx.rotate(rot);
    const len = 13 * U * s;
    const wid = 7 * U * s;
    ctx.fillStyle = '#262d35';
    ctx.beginPath();
    ctx.roundRect(-len / 2, -wid / 2, len, wid, wid / 2);
    ctx.fill();
    ctx.strokeStyle = '#12171d';
    ctx.lineWidth = 1 * U;
    ctx.stroke();
    ctx.restore();
  }
}

function label(text, boxX, boxY, toX, toY, show) {
  if (show <= 0) return;
  ctx.globalAlpha = show;
  ctx.font = `600 ${11.5 * U}px 'Inter', sans-serif`;
  const w = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(10,40,48,0.62)';
  ctx.beginPath();
  ctx.roundRect(boxX - 5 * U, boxY - 10 * U, w + 10 * U, 17 * U, 3 * U);
  ctx.fill();
  ctx.fillStyle = '#eef2e9';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, boxX, boxY - 1);
  ctx.textBaseline = 'alphabetic';
  ctx.strokeStyle = 'rgba(238,242,233,0.8)';
  ctx.lineWidth = 1.1;
  line(boxX - 5 * U, boxY + 6 * U, toX, toY);
  ctx.globalAlpha = 1;
}

function chipFor(p, metres) {
  if (p < 0.06) return `Chain ${metres} m · Anchor housed`;
  if (p < 0.34) return `Chain ${metres} m · Running out`;
  if (p < 0.78) return `Chain ${metres} m · Bight on the bottom`;
  if (p < 0.97) return `Chain ${metres} m · Flukes biting`;
  return `Chain ${metres} m · Bitten, bar-taut`;
}

function draw(p) {
  // sky and chart grid (right of the copy block)
  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, W, wl);
  ctx.strokeStyle = 'rgba(93,78,52,0.1)';
  ctx.lineWidth = 1;
  for (let x = 0.48 * W; x < W; x += 0.08 * W) line(x, 0.12 * H, x, wl);
  line(0.48 * W, 0.16 * H, W, 0.16 * H);
  line(0.48 * W, 0.26 * H, W, 0.26 * H);
  // water
  const g = ctx.createLinearGradient(0, wl, 0, sb);
  g.addColorStop(0, '#357079');
  g.addColorStop(0.55, '#25606c');
  g.addColorStop(1, '#16414c');
  ctx.fillStyle = g;
  ctx.fillRect(0, wl, W, sb - wl);
  // light shafts
  ctx.fillStyle = 'rgba(240,246,238,0.05)';
  for (const sxr of [0.3, 0.55]) {
    ctx.beginPath();
    ctx.moveTo(sxr * W, wl);
    ctx.lineTo((sxr + 0.05) * W, wl);
    ctx.lineTo((sxr + 0.1) * W, sb);
    ctx.lineTo((sxr + 0.02) * W, sb);
    ctx.closePath();
    ctx.fill();
  }
  // soundings
  ctx.fillStyle = 'rgba(8,40,48,0.45)';
  ctx.font = `italic 400 ${15 * U}px 'Lora', serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('9', 0.28 * W, 0.5 * H);
  ctx.fillText('14', 0.36 * W, 0.645 * H);
  ctx.fillText('21', 0.27 * W, 0.775 * H);
  // seabed
  ctx.fillStyle = SAND;
  ctx.fillRect(0, sb, W, H - sb);
  ctx.fillStyle = 'rgba(122,88,40,0.5)';
  ctx.fillRect(0, sb, W, 2);
  for (const peb of PEBBLES) {
    ctx.fillStyle = peb.c;
    ctx.beginPath();
    ctx.ellipse(peb.x * W, sb + peb.y * (H - sb), peb.rx * U, peb.ry * U, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(90,62,26,0.14)';
  ctx.lineWidth = 1.2 * U;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc((0.12 + i * 0.19) * W, sb + 18 * U + i * 12 * U, 26 * U, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  // ship state
  const sx = lerp(SHIP_X0, SHIP_X1, p) * W;
  const tilt = ((SHIP_TILT * Math.PI) / 180) * seg(p, TAUT_START, TAUT_START + 0.15);
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const hx = 0.118 * W;
  const hy = -0.015 * H;
  const hawseX = sx + hx * cosT - hy * sinT;
  const hawseY = wl + hx * sinT + hy * cosT;

  // anchor position
  const dropT = smooth(seg(p, DROP_START, DROP_END));
  const axRest = lerp(SHIP_X0, SHIP_X1, DROP_END) * W + 0.118 * W;
  const ax = p < DROP_END ? lerp(SHIP_X0, SHIP_X1, p) * W + 0.118 * W : axRest;
  const ay = lerp(wl + 0.02 * H, sb - 0.135 * H, dropT);
  const anchorAng = lerp(0.1, 0.46, seg(p, TAUT_START, TAUT_START + 0.15));

  // heap, anchor, bite mound
  const heapA = seg(p, DROP_END - 0.06, PILE_END);
  if (p >= DROP_START - 0.02 && heapA > 0) drawHeap(ax, sb, heapA);
  if (p >= DROP_START) {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(anchorAng);
    drawAnchorBody();
    ctx.restore();
    const bite = seg(p, TAUT_START + 0.02, TAUT_START + 0.18);
    if (bite > 0) {
      ctx.globalAlpha = bite;
      ctx.fillStyle = '#d2ac70';
      ctx.beginPath();
      ctx.ellipse(ax, sb - 4 * U, 34 * U, 13 * U, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(122,88,40,0.45)';
      ctx.beginPath();
      ctx.ellipse(ax, sb - 13 * U, 26 * U, 6 * U, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // spray as the flukes dig, gone again once the chain holds
    const sprayA = seg(p, TAUT_START, TAUT_START + 0.08) * (1 - seg(p, TAUT_START + 0.1, TAUT_START + 0.22));
    if (sprayA > 0.01) {
      ctx.fillStyle = `rgba(226,196,140,${0.8 * sprayA})`;
      for (const [dx, f] of SPRAY) {
        ctx.beginPath();
        ctx.arc(ax + dx * 40 * U, sb - 8 * U - f * 26 * U * sprayA, 2.4 * U, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawShip(sx, tilt, p);

  // the cable
  if (p >= DROP_START) {
    const chordMidY = (hawseY + ay) / 2;
    let sag = lerp(8 * U, 0.235 * H, easeOut(seg(p, DROP_START, PILE_END)));
    sag = Math.min(sag, Math.max(6 * U, (sb - 10 * U - chordMidY) * 1.5));
    if (p > TAUT_START) sag = lerp(sag, 3 * U, seg(p, TAUT_START, TAUT_START + 0.12));
    const pts = [];
    for (let i = 0; i <= 110; i++) {
      const t = i / 110;
      pts.push([lerp(hawseX, ax, t), lerp(hawseY, ay, t) + 4 * sag * t * (1 - t)]);
    }
    drawChain(pts, LINKS);
    // rumble marks along the paying-out cable
    const rumble = seg(p, 0.08, 0.14) * (1 - seg(p, 0.56, 0.62));
    if (rumble > 0.01) {
      ctx.strokeStyle = `rgba(232,220,194,${0.5 * rumble})`;
      ctx.lineWidth = 1.6 * U;
      for (let k = 1; k < 12; k++) {
        const i = Math.round((110 * k) / 12);
        const px = pts[i][0];
        const py = pts[i][1];
        const qxp = pts[i + 1][0] - pts[i - 1][0];
        const qyp = pts[i + 1][1] - pts[i - 1][1];
        const nl = Math.hypot(qxp, qyp) || 1;
        const nx = -qyp / nl;
        const ny = qxp / nl;
        for (const s of [-1, 1]) line(px + nx * 7 * U * s, py + ny * 7 * U * s, px + nx * 13 * U * s, py + ny * 13 * U * s);
      }
    }
    // bubbles while the anchor sinks
    const bubA = 1 - seg(p, 0.44, 0.52);
    if (bubA > 0.01) {
      ctx.strokeStyle = `rgba(232,240,232,${0.55 * bubA})`;
      ctx.lineWidth = 1.2 * U;
      for (let k = 0; k < BUB.length; k++) {
        const ph = ((p - DROP_START) * 2.2 + BUB[k]) % 1;
        const bxx = ax + (BUB[k] * 2 - 1) * 24 * U;
        const byy = lerp(ay - 12 * U, wl + 8 * U, ph);
        ctx.globalAlpha = bubA * (1 - ph);
        ctx.beginPath();
        ctx.arc(bxx, byy, (1.6 + BUB[k] * 2.4) * U, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // surface lines and bow foam
  ctx.strokeStyle = 'rgba(232,240,232,0.5)';
  ctx.lineWidth = 1.6 * U;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 14) {
    const y = wl + 2 + Math.sin(x * 0.02 + p * 90) * 3 * U;
    if (x) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232,240,232,0.22)';
  ctx.lineWidth = 1.2 * U;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 14) {
    const y = wl + 11 + Math.sin(x * 0.017 + p * 60 + 2) * 2.5 * U;
    if (x) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  const taut = seg(p, TAUT_START + 0.05, TAUT_START + 0.2);
  if (taut > 0.01) {
    ctx.strokeStyle = `rgba(232,240,232,${0.6 * taut})`;
    ctx.lineWidth = 2 * U;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(sx + 0.165 * W + i * 16 * U, wl + 4 * U + (i % 2) * 5 * U, 9 * U, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }

  // tidal stream, top right on clear sky
  ctx.fillStyle = 'rgba(58,50,38,0.8)';
  ctx.font = `600 ${12 * U}px 'Inter', sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('TIDAL STREAM', 0.99 * W, 0.285 * H);
  ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgba(58,50,38,0.75)';
  ctx.lineWidth = 1.6 * U;
  for (const ay2 of [0.315, 0.345]) {
    const y2 = ay2 * H;
    line(0.92 * W, y2, 0.978 * W, y2);
    ctx.beginPath();
    ctx.moveTo(0.978 * W, y2);
    ctx.lineTo(0.966 * W, y2 - 4 * U);
    ctx.moveTo(0.978 * W, y2);
    ctx.lineTo(0.966 * W, y2 + 4 * U);
    ctx.stroke();
  }

  // labels beside their features
  const r = lerp(0.015, 0.085, heapA) * H;
  label('BIGHT', 0.6 * W, 0.8 * H, ax - r * 0.55, sb - r * 0.5, seg(p, 0.42, 0.5) * (1 - seg(p, TAUT_START + 0.02, TAUT_START + 0.14)));
  label('FLUKES BITE', ax + 0.02 * W, 0.945 * H, ax + 4 * U, sb - 12 * U, seg(p, TAUT_START + 0.12, TAUT_START + 0.24));
}

// --- Scroll wiring ----------------------------------------------------------------------------
function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}

let last = -1;
function onScroll() {
  const p = progress();
  if (p === last) return;
  last = p;
  draw(p);
  const metres = Math.round(lerp(2, 41, easeOut(seg(p, DROP_START, PILE_END))));
  labelEl.textContent = chipFor(p, metres);
  pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => {
  resize();
  last = -1;
  onScroll();
});
resize();
onScroll();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
  last = -1;
  onScroll();
});
