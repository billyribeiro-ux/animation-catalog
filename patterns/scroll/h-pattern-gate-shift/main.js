/**
 * The H-gate, taught by scroll. A shift knob walks a machined gate plate — neutral out
 * to first, up through the gears, second into third with its synchro cone lit, on out to
 * fifth — while a tachometer dial and a road-speed readout follow the revs. Every mark on
 * the page is a pure function of scroll progress, so the captured stops land exactly on
 * the driving beats, and brass dots trace the road the lever has travelled.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 640; // scroll length of the stage, in viewport heights (see .track)
const TACH_MAX = 8000; // rpm at the dial's end of travel
const REDLINE = 6600; // rpm where the dial's red arc begins
// The drive: scroll windows for each hold and shift, with revs and road speed at both ends.
const STAGES = [
  { kind: 'hold', gear: 'N', p: [0.0, 0.06], rpm: [900, 900], spd: [0, 0] },
  { kind: 'shift', from: 'N', to: '1', p: [0.06, 0.13], rpm: [900, 900], spd: [0, 0] },
  { kind: 'hold', gear: '1', p: [0.13, 0.21], rpm: [900, 3100], spd: [0, 45] },
  { kind: 'shift', from: '1', to: '2', p: [0.21, 0.3], rpm: [3100, 1900], spd: [45, 45] },
  { kind: 'hold', gear: '2', p: [0.3, 0.34], rpm: [1900, 3350], spd: [45, 78] },
  // long on purpose: the gate's 50% stop lands mid-climb, knob clearly entering third
  { kind: 'shift', from: '2', to: '3', p: [0.34, 0.545], rpm: [3350, 2050], spd: [78, 78] },
  { kind: 'hold', gear: '3', p: [0.545, 0.62], rpm: [2050, 3400], spd: [78, 112] },
  { kind: 'shift', from: '3', to: '4', p: [0.62, 0.7], rpm: [3400, 2250], spd: [112, 112] },
  { kind: 'hold', gear: '4', p: [0.7, 0.77], rpm: [2250, 3250], spd: [112, 142] },
  { kind: 'shift', from: '4', to: '5', p: [0.77, 0.86], rpm: [3250, 2480], spd: [142, 142] },
  { kind: 'hold', gear: '5', p: [0.86, 1.0], rpm: [2480, 2150], spd: [142, 158] },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const els = {
  gear: document.querySelector('[data-gear]'),
  rpm: document.querySelector('[data-rpm]'),
  speed: document.querySelector('[data-speed]'),
};
let W = 1;
let H = 1;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function geometry() {
  const gate = { x: W * 0.5, y: H * 0.16, w: Math.min(W * 0.235, 316), h: H * 0.66 };
  const xs = [gate.x + gate.w * 0.12, gate.x + gate.w * 0.5, gate.x + gate.w * 0.88];
  const railY = gate.y + gate.h * 0.5;
  const G = {
    1: [xs[0], gate.y + gate.h * 0.17],
    2: [xs[0], gate.y + gate.h * 0.83],
    3: [xs[1], gate.y + gate.h * 0.17],
    4: [xs[1], gate.y + gate.h * 0.83],
    5: [xs[2], gate.y + gate.h * 0.17],
    R: [xs[2], gate.y + gate.h * 0.83],
    N: [xs[1], railY],
  };
  return { gate, xs, railY, G, tach: { x: W * 0.868, y: H * 0.42, r: Math.min(H * 0.185, 128) } };
}

// The polyline a shift travels: out of the old slot to the rail, along it, into the new one.
function route(from, to, G) {
  const pts = [G[from].slice()];
  if (from !== 'N') pts.push([G[from][0], G.N[1]]);
  const rail = [G[to][0], G.N[1]];
  const last = pts[pts.length - 1];
  if (last[0] !== rail[0] || last[1] !== rail[1]) pts.push(rail);
  pts.push(G[to].slice());
  return pts;
}
function segLen(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}
function polyLen(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += segLen(pts[i - 1], pts[i]);
  return s;
}
function pointAt(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const sl = segLen(pts[i - 1], pts[i]);
    if (d <= sl || i === pts.length - 1) {
      const t = sl === 0 ? 0 : Math.min(1, d / sl);
      return [lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)];
    }
    d -= sl;
  }
  return pts[pts.length - 1].slice();
}

function evaluate(p, geo) {
  const segs = [];
  let dist = 0;
  for (const s of STAGES) {
    if (s.kind === 'shift') {
      const pts = route(s.from, s.to, geo.G);
      segs.push({ s, pts, d0: dist, len: polyLen(pts) });
      dist += segs[segs.length - 1].len;
    }
  }
  let stage = STAGES[STAGES.length - 1];
  for (const s of STAGES) if (p >= s.p[0] && p <= s.p[1]) { stage = s; break; }
  const q = Math.min(1, Math.max(0, (p - stage.p[0]) / (stage.p[1] - stage.p[0])));
  const rpm = lerp(stage.rpm[0], stage.rpm[1], q);
  const spd = lerp(stage.spd[0], stage.spd[1], q);
  const label = stage.kind === 'hold' ? stage.gear : `${stage.from} → ${stage.to}`;
  let pos, traveled = 0, cone = 0, conePt = null;
  if (stage.kind === 'hold') {
    pos = geo.G[stage.gear].slice();
    for (const seg of segs) if (seg.s.p[1] <= stage.p[0] + 1e-6) traveled = seg.d0 + seg.len;
  } else {
    const seg = segs.find((x) => x.s === stage);
    const d = q * seg.len;
    pos = pointAt(seg.pts, d);
    traveled = seg.d0 + d;
    let acc = 0;
    for (let i = 1; i < seg.pts.length; i++) {
      const sl = segLen(seg.pts[i - 1], seg.pts[i]);
      if (i === seg.pts.length - 1) break;
      acc += sl;
    }
    const lastLen = segLen(seg.pts[seg.pts.length - 2], seg.pts[seg.pts.length - 1]);
    const legQ = lastLen > 0 ? (d - (seg.len - lastLen)) / lastLen : 1;
    conePt = [geo.G[stage.to][0], geo.railY];
    cone = legQ > 0 ? Math.min(1, 0.62 + legQ * 0.5) : 0;
  }
  return { pos, rpm, spd, label, traveled, cone, conePt, segs };
}

function drawGrid(gate) {
  ctx.strokeStyle = 'rgba(236,231,219,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const x0 = gate.x - 60;
  for (let x = x0; x < W; x += 46) {
    ctx.moveTo(x, H * 0.06);
    ctx.lineTo(x, H * 0.94);
  }
  for (let y = H * 0.06; y < H * 0.95; y += 46) {
    ctx.moveTo(x0, y);
    ctx.lineTo(W - 12, y);
  }
  ctx.stroke();
}

function drawGate(geo, activeGear, activePos) {
  const { gate, xs, railY, G } = geo;
  ctx.fillStyle = '#15181d';
  rr(gate.x - 16, gate.y - 16, gate.w + 32, gate.h + 32, 18);
  ctx.fill();
  ctx.strokeStyle = '#2e333b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1b1f25';
  rr(gate.x, gate.y, gate.w, gate.h, 12);
  ctx.fill();
  // Warm instrument lamp pool following the lever across the gate plate
  if (activePos) {
    ctx.save();
    rr(gate.x, gate.y, gate.w, gate.h, 12);
    ctx.clip();
    const lamp = ctx.createRadialGradient(activePos[0], activePos[1], 12, activePos[0], activePos[1], 190);
    lamp.addColorStop(0, 'rgba(217, 179, 106, 0.24)');
    lamp.addColorStop(0.55, 'rgba(217, 179, 106, 0.08)');
    lamp.addColorStop(1, 'rgba(217, 179, 106, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
    ctx.restore();
  }
  for (const [bx, by] of [
    [gate.x - 8, gate.y - 8],
    [gate.x + gate.w + 8, gate.y - 8],
    [gate.x - 8, gate.y + gate.h + 8],
    [gate.x + gate.w + 8, gate.y + gate.h + 8],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#39404a';
    ctx.fill();
  }
  // channels: the rail first, then the three slots over it
  const slot = (x, y, w, h) => {
    ctx.fillStyle = '#0d0f13';
    rr(x, y, w, h, 19);
    ctx.fill();
    ctx.strokeStyle = 'rgba(236,231,219,0.07)';
    ctx.lineWidth = 1;
    rr(x + 0.5, y + 0.5, w - 1, h - 1, 19);
    ctx.stroke();
  };
  const yTop = gate.y + gate.h * 0.17;
  const yBot = gate.y + gate.h * 0.83;
  slot(xs[0] - 21, railY - 21, xs[2] - xs[0] + 42, 42);
  for (const x of xs) slot(x - 21, yTop - 30, 42, yBot - yTop + 60);
  // detent seats
  for (const k of ['1', '2', '3', '4', '5', 'R']) {
    const isHit = activeGear === k;
    ctx.beginPath();
    ctx.arc(G[k][0], G[k][1], isHit ? 8 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = isHit ? 'rgba(217,179,106,0.22)' : '#08090b';
    ctx.fill();
    ctx.strokeStyle = isHit ? 'rgba(236,204,126,0.85)' : 'rgba(217,179,106,0.35)';
    ctx.lineWidth = isHit ? 1.8 : 1;
    ctx.stroke();
  }
  // numerals beside their slots
  ctx.font = '600 23px "Inter Var"';
  ctx.textBaseline = 'alphabetic';
  for (const k of ['1', '2', '3', '4', '5']) {
    const [x, y] = G[k];
    const rightSide = x >= xs[2] - 1;
    const isActive = activeGear === k;
    ctx.textAlign = rightSide ? 'right' : 'left';
    ctx.fillStyle = isActive ? '#e8c474' : 'rgba(236,231,219,0.78)';
    ctx.fillText(k, rightSide ? x - 31 : x + 31, y + 8);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(201,106,74,0.85)';
  ctx.fillText('R', G.R[0] - 31, G.R[1] + 8);
  ctx.font = '600 14px "Inter Var"';
  ctx.textAlign = 'left';
  ctx.fillStyle = activeGear === 'N' ? '#e8c474' : 'rgba(236,231,219,0.48)';
  ctx.fillText('N', xs[1] + 30, railY - 30);
  // plate caption
  ctx.font = '500 11px "Inter Var"';
  ctx.letterSpacing = '0.14em';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(236,231,219,0.4)';
  ctx.fillText('H PATTERN — FOUR FORWARD · ONE REVERSE', gate.x + gate.w / 2, gate.y + gate.h - 14);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function drawTrace(segs, traveled) {
  const strokeSegs = (dash, width, style) => {
    ctx.save();
    ctx.setLineDash(dash);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    for (const seg of segs) {
      const end = seg.d0 + seg.len;
      if (end <= traveled) {
        ctx.beginPath();
        seg.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      } else if (seg.d0 < traveled) {
        const d = traveled - seg.d0;
        const trimmed = [seg.pts[0]];
        let acc = 0;
        for (let i = 1; i < seg.pts.length; i++) {
          const sl = segLen(seg.pts[i - 1], seg.pts[i]);
          if (acc + sl <= d) {
            trimmed.push(seg.pts[i]);
            acc += sl;
          } else {
            const t = sl === 0 ? 0 : (d - acc) / sl;
            trimmed.push([lerp(seg.pts[i - 1][0], seg.pts[i][0], t), lerp(seg.pts[i - 1][1], seg.pts[i][1], t)]);
            break;
          }
        }
        ctx.beginPath();
        trimmed.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
        break;
      } else break;
    }
    ctx.restore();
  };
  strokeSegs([], 22, 'rgba(201, 163, 92, 0.2)');
  strokeSegs([1.8, 7.2], 3, 'rgba(232, 196, 116, 0.96)');
}

function drawCone(geo, conePt, cone) {
  ctx.save();
  ctx.globalAlpha = cone;
  ctx.strokeStyle = '#d9b36a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(conePt[0], conePt[1], 27, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = cone * 0.55;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(conePt[0], conePt[1], 19, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  // load ticks
  ctx.globalAlpha = cone * 0.85;
  ctx.lineWidth = 2;
  for (const off of [-14, 0, 14]) line(conePt[0] + off, conePt[1] - 14, conePt[0] + off, conePt[1] - 26);
  // label under the ring, kept inside the plate
  ctx.globalAlpha = cone * 0.92;
  ctx.fillStyle = '#ece7db';
  ctx.font = '500 12px "Inter Var"';
  ctx.letterSpacing = '0.16em';
  const lx = conePt[0] <= geo.xs[0] + 60 ? conePt[0] + 30 : conePt[0] >= geo.xs[2] - 60 ? conePt[0] - 30 : conePt[0];
  ctx.textAlign = conePt[0] <= geo.xs[0] + 60 ? 'left' : conePt[0] >= geo.xs[2] - 60 ? 'right' : 'center';
  ctx.fillText('SYNCHRO CONE', lx, geo.railY + 52);
  ctx.letterSpacing = '0px';
  ctx.globalAlpha = cone * 0.5;
  ctx.strokeStyle = 'rgba(217,179,106,0.9)';
  ctx.lineWidth = 1;
  line(conePt[0], conePt[1] + 12, conePt[0], geo.railY + 38);
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawKnob(pos) {
  const [x, y] = pos;
  ctx.fillStyle = '#0b0d10';
  rr(x - 6, y - 4, 12, 46, 5);
  ctx.fill();
  const ky = y - 10;
  ctx.fillStyle = '#14161a';
  ctx.beginPath();
  ctx.arc(x, ky, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9a35c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, ky, 17, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(201,163,92,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // the H, engraved on the knob face
  ctx.strokeStyle = 'rgba(236,231,219,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const vx of [-5, 0, 5]) {
    ctx.moveTo(x + vx, ky - 8);
    ctx.lineTo(x + vx, ky + 8);
  }
  ctx.moveTo(x - 5, ky);
  ctx.lineTo(x + 5, ky);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, ky, 20, Math.PI * 1.05, Math.PI * 1.45);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTach(t, rpm, spd) {
  const { x, y, r } = t;
  const ang = (v) => ((135 + (270 * v) / TACH_MAX) * Math.PI) / 180;
  ctx.beginPath();
  ctx.arc(x, y, r + 12, 0, Math.PI * 2);
  ctx.fillStyle = '#171a1f';
  ctx.fill();
  ctx.strokeStyle = '#2e333b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Outer brass bezel arc showing road speed (0 → 160 km/h)
  const spdFrac = Math.min(1, Math.max(0, spd / 160));
  if (spdFrac > 0.005) {
    ctx.beginPath();
    ctx.arc(x, y, r + 12, ang(0), ang(TACH_MAX * spdFrac));
    ctx.strokeStyle = '#d9b36a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#efe8d6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(138,106,56,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Swept amber rev sector behind the needle
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, r - 20, ang(0), ang(rpm));
  ctx.closePath();
  ctx.fillStyle = 'rgba(201, 148, 56, 0.2)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r - 8, ang(0), ang(rpm));
  ctx.strokeStyle = 'rgba(184, 128, 42, 0.72)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r - 8, ang(REDLINE), ang(TACH_MAX));
  ctx.strokeStyle = '#a8402c';
  ctx.lineWidth = 5;
  ctx.stroke();
  for (let v = 0; v <= TACH_MAX; v += 250) {
    const a = ang(v);
    const major = v % 1000 === 0;
    const r1 = r - (major ? 18 : 11);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.lineTo(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8));
    ctx.strokeStyle = major ? '#33342e' : 'rgba(51,52,46,0.45)';
    ctx.lineWidth = major ? 2.2 : 1;
    ctx.stroke();
  }
  ctx.fillStyle = '#33342e';
  ctx.font = '600 17px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= TACH_MAX; v += 1000) {
    const a = ang(v);
    ctx.fillText(String(v / 1000), x + Math.cos(a) * (r - 34), y + Math.sin(a) * (r - 34));
  }
  ctx.font = '500 10px "Inter Var"';
  ctx.letterSpacing = '0.16em';
  ctx.fillStyle = '#8a8272';
  ctx.fillText('r / min × 1000', x, y + r * 0.44);
  ctx.font = 'italic 400 12px "Lora Var"';
  ctx.letterSpacing = '0.02em';
  ctx.fillStyle = 'rgba(51,52,46,0.55)';
  ctx.fillText('Velox Instruments', x, y - r * 0.36);
  ctx.letterSpacing = '0px';
  const a = ang(rpm);
  ctx.strokeStyle = '#23262c';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(a) * 16, y - Math.sin(a) * 16);
  ctx.lineTo(x + Math.cos(a) * (r - 22), y + Math.sin(a) * (r - 22));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#a8402c';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#efe8d6';
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

const setText = (el, s) => {
  if (el.textContent !== s) el.textContent = s;
};

function draw(p) {
  const geo = geometry();
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.62, H * 0.08, 10, W * 0.62, H * 0.08, W * 0.55);
  glow.addColorStop(0, 'rgba(214,178,112,0.07)');
  glow.addColorStop(1, 'rgba(214,178,112,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  drawGrid(geo.gate);
  const st = evaluate(p, geo);
  const activeGear = st.label.includes('→') ? st.label.split('→')[1].trim() : st.label;
  drawGate(geo, activeGear, st.pos);
  drawTrace(st.segs, st.traveled);
  if (st.cone > 0 && st.conePt) drawCone(geo, st.conePt, st.cone);
  drawKnob(st.pos);
  drawTach(geo.tach, st.rpm, st.spd);
  setText(els.gear, st.label);
  setText(els.rpm, String(Math.round(st.rpm)).padStart(4, '0'));
  setText(els.speed, String(Math.round(st.spd)));
}

function frame() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  draw(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
