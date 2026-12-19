/**
 * Slot car throttle. The throttle lever is dragged: power feeds the slot car around a
 * club circuit, scrubbing it out of the grid, through a sliding hairpin with the tail
 * out, and across the start/finish line into the lap lights. Car position is a pure
 * function of lever travel, so the lap holds wherever the drag stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL_PX = 250;      // px of downward drag from rest to full power
const LAP_OFFSET = -0.04;   // laps: the grid sits this far behind the line
const LAP_SCALE = 1.09;     // laps covered at full power
const LAP_EXP = 1.25;       // power curve of the lever: mid travel lands mid-hairpin
const RUNOUT = 0.04;        // laps of slide run-out past the hairpin exit
const LIGHTS_LAP = 0.957;   // lap lights come on once the line is crossed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const knob = document.querySelector('[data-knob]');
const roPower = document.querySelector('[data-power]');
const roLap = document.querySelector('[data-lap]');
const roLights = document.querySelector('[data-lights]');
const hint = document.querySelector('[data-hint]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DESIGN_W = 1280;
const DESIGN_H = 720;
const view = { scale: 1, ox: 0, oy: 0 };

const WPTS = [
  [280, 620], [560, 648], [880, 630], [1070, 560], [1150, 450],
  [1165, 375], [1225, 300], [1145, 215], [1000, 200], [680, 210],
  [470, 380], [270, 480],
];
const TRACK_HALF = 44;

// Closed Catmull-Rom sampling.
const N = 900;
const pts = [];
const tans = [];
const cums = [];
(function sample() {
  const at = (i) => {
    const j = ((i % WPTS.length) + WPTS.length) % WPTS.length;
    return WPTS[j];
  };
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const p0 = at(Math.floor(t * WPTS.length) - 1);
    const p1 = at(Math.floor(t * WPTS.length));
    const p2 = at(Math.floor(t * WPTS.length) + 1);
    const p3 = at(Math.floor(t * WPTS.length) + 2);
    // Catmull-Rom on the segment between p1 and p2.
    const local = t * WPTS.length - Math.floor(t * WPTS.length);
    const pt = (a, b, c, d, u) => {
      const u2 = u * u;
      const u3 = u2 * u;
      return [
        0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3),
        0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3),
      ];
    };
    const [x, y] = pt(p0[0], p1[0], p2[0], p3[0], local);
    const [, yy] = pt(p0[1], p1[1], p2[1], p3[1], local);
    pts.push([x, yy]);
  }
  let total = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % N];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    cums.push(total);
    total += Math.max(0.0001, Math.hypot(dx, dy));
  }
  const LAP_LEN = total;
  for (let i = 0; i < N; i++) {
    const a = pts[(i - 1 + N) % N];
    const b = pts[(i + 1) % N];
    tans.push(Math.atan2(b[1] - a[1], b[0] - a[0]));
    cums[i] = cums[i] / LAP_LEN;
  }
})();

function nearestFrac(x, y, fromFrac = 0) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < N; i++) {
    const d = Math.hypot(pts[i][0] - x, pts[i][1] - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return cums[best];
}

const F_LINE = nearestFrac(420, 638);
const F_HP_IN = nearestFrac(1150, 450);
const F_HP_OUT = nearestFrac(1000, 200);
const Z_L = F_HP_IN - F_LINE;               // hairpin entry, in laps from the line
const Z_R = F_HP_OUT - F_LINE + RUNOUT;     // hairpin exit plus run-out

function poseAt(frac) {
  const i = ((Math.round(frac * N) % N) + N) % N;
  return { x: pts[i][0], y: pts[i][1], a: tans[i] };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lapOf = (throttle) => LAP_OFFSET + LAP_SCALE * Math.pow(Math.max(0, throttle), LAP_EXP);

let throttle = 0;

// --- Static layer ------------------------------------------------------------------------------
let staticLayer = null;

function trackLateral(frac, side) {
  const p = poseAt(frac);
  const nx = -Math.sin(p.a);
  const ny = Math.cos(p.a);
  return [p.x + nx * side * TRACK_HALF, p.y + ny * side * TRACK_HALF];
}

function buildStatic() {
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.max(2, canvas.width);
  staticLayer.height = Math.max(2, canvas.height);
  const g = staticLayer.getContext('2d');
  g.setTransform(view.scale * DPR, 0, 0, view.scale * DPR, view.ox, view.oy);
  const W = DESIGN_W;
  const H = DESIGN_H;

  // Outfield grass with mow stripes.
  g.fillStyle = '#2c5238';
  g.fillRect(-4, -4, W + 8, H + 8);
  g.save();
  g.globalAlpha = 0.05;
  g.fillStyle = '#ffffff';
  for (let x = -200; x < W + 200; x += 96) {
    g.beginPath();
    g.moveTo(x, -10);
    g.lineTo(x + 48, -10);
    g.lineTo(x + 48 - 240, H + 10);
    g.lineTo(x - 240, H + 10);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Tarmac ribbon.
  g.beginPath();
  for (let i = 0; i <= N; i++) {
    const [x, y] = trackLateral(i / N, 1);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  for (let i = N; i >= 0; i--) {
    const [x, y] = trackLateral(i / N, -1);
    g.lineTo(x, y);
  }
  g.closePath();
  const tarmac = g.createLinearGradient(300, 100, 900, 700);
  tarmac.addColorStop(0, '#43474f');
  tarmac.addColorStop(0.5, '#3c4046');
  tarmac.addColorStop(1, '#34373d');
  g.fillStyle = tarmac;
  g.fill();

  // Slot channel down the middle.
  g.save();
  g.strokeStyle = 'rgba(14, 15, 18, 0.85)';
  g.lineWidth = 3;
  g.setLineDash([10, 9]);
  g.beginPath();
  for (let i = 0; i <= N; i++) {
    const p = poseAt(i / N);
    if (i === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  }
  g.stroke();
  g.restore();

  // Edge lines.
  [1, -1].forEach((side) => {
    g.save();
    g.strokeStyle = 'rgba(240, 240, 235, 0.75)';
    g.lineWidth = 2.4;
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const [x, y] = trackLateral(i / N, side * 0.92);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.restore();
  });

  // Kerbs where the corner tightens (hairpin and turn one).
  const kerbRanges = [[F_HP_IN - 0.01, F_HP_OUT + 0.01], [0.20, 0.27]];
  kerbRanges.forEach(([fa, fb]) => {
    for (let f = fa; f < fb; f += 0.006) {
      const i = Math.round(((f % 1) + 1) % 1 * N) % N;
      const p = poseAt(i / N);
      const nx = -Math.sin(p.a);
      const ny = Math.cos(p.a);
      // Kerb on the outer edge (left of travel on this clockwise circuit).
      const side = -1;
      g.fillStyle = Math.round(f * 1000) % 2 === 0 ? '#c2452f' : '#e8e2d2';
      g.beginPath();
      g.moveTo(p.x + nx * side * TRACK_HALF, p.y + ny * side * TRACK_HALF);
      g.lineTo(p.x + nx * side * (TRACK_HALF + 13), p.y + ny * side * (TRACK_HALF + 13));
      const p2 = poseAt((i + 5) / N);
      const nx2 = -Math.sin(p2.a);
      const ny2 = Math.cos(p2.a);
      g.lineTo(p2.x + nx2 * side * (TRACK_HALF + 13), p2.y + ny2 * side * (TRACK_HALF + 13));
      g.lineTo(p2.x + nx2 * side * TRACK_HALF, p2.y + ny2 * side * TRACK_HALF);
      g.closePath();
      g.fill();
    }
  });

  // Start/finish: chequer strip across the track at the line.
  {
    const p = poseAt(F_LINE);
    const nx = -Math.sin(p.a);
    const ny = Math.cos(p.a);
    const tx = Math.cos(p.a);
    const ty = Math.sin(p.a);
    for (let row = 0; row < 2; row++) {
      for (let col = -5; col < 5; col++) {
        const lat = col * 9 + 4;
        const along = row * 9 - 4;
        g.fillStyle = (row + col + 10) % 2 === 0 ? '#ececec' : '#26282d';
        g.beginPath();
        g.moveTo(p.x + nx * lat + tx * along, p.y + ny * lat + ty * along);
        g.lineTo(p.x + nx * (lat + 9) + tx * along, p.y + ny * (lat + 9) + ty * along);
        g.lineTo(p.x + nx * (lat + 9) + tx * (along + 9), p.y + ny * (lat + 9) + ty * (along + 9));
        g.lineTo(p.x + nx * lat + tx * (along + 9), p.y + ny * lat + ty * (along + 9));
        g.closePath();
        g.fill();
      }
    }
    // Grid box behind the line.
    const gp = poseAt(F_LINE - 0.03);
    const gnx = -Math.sin(gp.a);
    const gny = Math.cos(gp.a);
    const gtx = Math.cos(gp.a);
    const gty = Math.sin(gp.a);
    g.strokeStyle = 'rgba(240, 240, 235, 0.6)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(gp.x + gnx * 30 + gtx * 34, gp.y + gny * 30 + gty * 34);
    g.lineTo(gp.x - gnx * 30 + gtx * 34, gp.y - gny * 30 + gty * 34);
    g.lineTo(gp.x - gnx * 30 - gtx * 34, gp.y - gny * 30 - gty * 34);
    g.lineTo(gp.x + gnx * 30 - gtx * 34, gp.y + gny * 30 - gty * 34);
    g.closePath();
    g.stroke();
  }

  // Painted sponsor decals on the tarmac.
  const decal = (frac, text, size) => {
    const p = poseAt(frac);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.a);
    g.fillStyle = 'rgba(235, 235, 230, 0.4)';
    g.font = `700 ${size}px "Mona Sans Var", sans-serif`;
    g.textAlign = 'center';
    g.letterSpacing = '6px';
    g.fillText(text, 0, size * 0.34);
    g.restore();
  };
  decal(0.14, 'MONA OIL', 26);
  decal(0.28, 'LORA TYRES', 26);
  // Chevron arrows into the hairpin.
  for (let i = 0; i < 3; i++) {
    const f = 0.345 + i * 0.012;
    const p = poseAt(f);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.a);
    g.strokeStyle = 'rgba(235, 235, 230, 0.5)';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(-8, -8);
    g.lineTo(4, 0);
    g.lineTo(-8, 8);
    g.stroke();
    g.restore();
  }

  // Billboards on the outfield.
  const board = (x, y, w, h, bg, l1, l2) => {
    g.save();
    g.translate(x, y);
    g.rotate(-0.02);
    g.fillStyle = 'rgba(10, 24, 14, 0.4)';
    g.beginPath();
    g.roundRect(6, 8, w, h, 6);
    g.fill();
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(0, 0, w, h, 6);
    g.fill();
    g.strokeStyle = 'rgba(255, 240, 210, 0.4)';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#f4eedd';
    g.textAlign = 'center';
    if (l2) {
      g.font = '700 20px "Mona Sans Var", sans-serif';
      g.fillText(l1, w / 2, h / 2 - 3);
      g.font = '500 11px "Inter Var", sans-serif';
      g.letterSpacing = '3px';
      g.fillText(l2, w / 2, h / 2 + 14);
      g.letterSpacing = '0px';
    } else {
      g.font = '700 22px "Mona Sans Var", sans-serif';
      g.fillText(l1, w / 2, h / 2 + 8);
    }
    // Legs.
    g.fillStyle = '#1c2a1f';
    g.fillRect(w * 0.18, h, 6, 12);
    g.fillRect(w * 0.76, h, 6, 12);
    g.restore();
  };
  board(520, 92, 200, 46, '#1d3557', 'PEERLESS', 'GRAND PRIX 500');
  board(900, 84, 210, 46, '#7d1f1a', 'MONA OIL', 'OFFICIAL LUBRICANT');

  // SLOW board on the grass before the hairpin.
  {
    g.save();
    g.translate(1005, 490);
    g.fillStyle = '#ececec';
    g.beginPath();
    g.roundRect(-34, -18, 68, 36, 5);
    g.fill();
    g.strokeStyle = '#26282d';
    g.lineWidth = 2.4;
    g.stroke();
    g.fillStyle = '#26282d';
    g.font = '800 20px "Mona Sans Var", sans-serif';
    g.textAlign = 'center';
    g.fillText('SLOW', 0, 7);
    g.fillStyle = '#3a3f45';
    g.fillRect(-3, 18, 6, 16);
    g.restore();
  }

  // Start/finish gantry: beam across the track, posts to both sides.
  {
    const p = poseAt(F_LINE);
    const nx = -Math.sin(p.a);
    const ny = Math.cos(p.a);
    const tx = Math.cos(p.a);
    const ty = Math.sin(p.a);
    g.fillStyle = '#20242a';
    g.fillRect(p.x + nx * 56 - tx * 4 - 4, p.y + ny * 56 - ty * 4 - 4, 8, 8);
    g.fillRect(p.x - nx * 56 - tx * 4 - 4, p.y - ny * 56 - ty * 4 - 4, 8, 8);
    g.strokeStyle = '#20242a';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(p.x + nx * 56, p.y + ny * 56);
    g.lineTo(p.x - nx * 56, p.y - ny * 56);
    g.stroke();
  }
}

// --- Dynamic -----------------------------------------------------------------------------------
function drawMarks(lap) {
  if (lap <= Z_L) return;
  const end = Math.min(lap, Z_R);
  ctx.save();
  ctx.strokeStyle = 'rgba(16, 18, 22, 0.5)';
  ctx.lineWidth = 4.4;
  [1, -1].forEach((side) => {
    ctx.beginPath();
    let first = true;
    for (let f = Z_L; f <= end; f += 0.004) {
      const u = clamp01((f - Z_L) / (Z_R - Z_L - RUNOUT));
      const push = -12 * Math.sin(Math.PI * Math.min(1, u));
      const p = poseAt(F_LINE + f);
      const nx = -Math.sin(p.a);
      const ny = Math.cos(p.a);
      const x = p.x + nx * (side * 13 + push);
      const y = p.y + ny * (side * 13 + push);
      if (first) {
        ctx.moveTo(x, y);
        first = false;
      } else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
  ctx.restore();
}

function drawCar(lap) {
  const frac = F_LINE + lap;
  const p = poseAt(frac);
  let drift = 0;
  let push = 0;
  if (lap > Z_L && lap < Z_R) {
    const u = clamp01((lap - Z_L) / (Z_R - Z_L - RUNOUT));
    const s = Math.sin(Math.PI * Math.min(1, u));
    drift = 0.42 * s;
    push = -12 * s;
  }
  const nx = -Math.sin(p.a);
  const ny = Math.cos(p.a);
  const x = p.x + nx * push;
  const y = p.y + ny * push;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.a + drift);
  // Shadow.
  ctx.fillStyle = 'rgba(10, 14, 10, 0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 34, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#17181c';
  [[-22, -17], [-22, 12], [16, -17], [16, 12]].forEach(([wx, wy]) => {
    ctx.beginPath();
    ctx.roundRect(wx, wy, 12, 6, 3);
    ctx.fill();
  });
  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -15, 0, 15);
  bodyGrad.addColorStop(0, '#e85a3a');
  bodyGrad.addColorStop(0.5, '#d43a26');
  bodyGrad.addColorStop(1, '#a12a1a');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-30, -13, 62, 26, 9);
  ctx.fill();
  // Nose stripe and wing.
  ctx.fillStyle = 'rgba(248, 244, 232, 0.9)';
  ctx.beginPath();
  ctx.roundRect(16, -8, 13, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#22242a';
  ctx.beginPath();
  ctx.roundRect(-33, -14, 6, 28, 3);
  ctx.fill();
  // Roundel and number.
  ctx.beginPath();
  ctx.arc(-8, 0, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f8f4e8';
  ctx.fill();
  ctx.fillStyle = '#1e2418';
  ctx.font = '800 12px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('9', -8, 4);
  // Guide flag down into the slot.
  ctx.fillStyle = '#101216';
  ctx.beginPath();
  ctx.roundRect(24, -3, 9, 6, 2);
  ctx.fill();
  ctx.restore();
}

function drawLights(lap) {
  const p = poseAt(F_LINE);
  const nx = -Math.sin(p.a);
  const ny = Math.cos(p.a);
  const tx = Math.cos(p.a);
  const ty = Math.sin(p.a);
  const lit = lap >= LIGHTS_LAP;
  for (let i = -1; i <= 1; i++) {
    const x = p.x + nx * -22 + tx * i * 17;
    const y = p.y + ny * -22 + ty * i * 17;
    if (lit) {
      ctx.save();
      ctx.fillStyle = 'rgba(98, 226, 110, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#62e26e' : '#3a2f28';
    ctx.fill();
    ctx.strokeStyle = '#14171b';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function render() {
  const lap = lapOf(throttle);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (staticLayer) ctx.drawImage(staticLayer, 0, 0);
  ctx.setTransform(view.scale * DPR, 0, 0, view.scale * DPR, view.ox, view.oy);

  drawMarks(lap);
  drawCar(lap);
  drawLights(lap);

  roPower.textContent = `${Math.round(throttle * 100)}%`;
  roLap.textContent = `${Math.round(clamp01(lap) * 100)}%`;
  roLights.textContent = lap >= LIGHTS_LAP ? 'LAP' : 'OUT';
  hint.classList.toggle('gone', throttle > 0.04);
  knob.style.top = `${throttle * TRAVEL_PX}px`;
}

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  view.scale = Math.max(w / DESIGN_W, h / DESIGN_H);
  view.ox = (w - DESIGN_W * view.scale) / 2;
  view.oy = (h - DESIGN_H * view.scale) / 2;
  buildStatic();
}

// --- Pointer ----------------------------------------------------------------------------------
let dragging = false;
let pressY = 0;
let pressThrottle = 0;
knob.addEventListener('pointerdown', (e) => {
  dragging = true;
  pressY = e.clientY;
  pressThrottle = throttle;
  e.preventDefault();
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  throttle = clamp01(pressThrottle + (e.clientY - pressY) / TRAVEL_PX);
});
const release = () => {
  dragging = false;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

new ResizeObserver(layout).observe(stage);

async function start() {
  try {
    await Promise.all([
      document.fonts.load('700 26px "Mona Sans Var"'),
      document.fonts.load('500 11px "Inter Var"'),
      document.fonts.ready,
    ]);
  } catch (err) {
    /* fall back to default faces */
  }
  layout();
  render();
  requestAnimationFrame(function frame() {
    render();
    requestAnimationFrame(frame);
  });
}

start();
