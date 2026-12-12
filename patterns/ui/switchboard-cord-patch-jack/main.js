/**
 * A 1940s telephone exchange board. The patch cord hangs from a grommet and is simulated
 * with verlet rope physics; the brass plug rests in a holster. Grab the plug and drag it to
 * a trunk jack: the cord drapes in real time while the pointer moves, the plug magnetises
 * into the jack, the far call lamp lights amber and the connection tally clicks to 01.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_PX = 300; // px from holster to the target jack (matches the verifier drag)
const SEAT_R = 42; // px: snap the plug into the jack inside this radius
const RELEASE_R = 70; // px: pull further than this to unseat
const ROPE_N = 18; // rope segments
const ROPE_SAG = 1.32; // rest length as a factor of the pin distance
const GRAV = 1500; // px/s^2 on the rope
const ITER = 5; // constraint iterations per substep
const DT = 1 / 120; // physics substep
const TARGET_JACK = 2; // index of the jack in the trunk row the call connects to
const LAMP_INDEX = 2; // which lamp in the top bar lights when seated
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const plugEl = document.querySelector('[data-plug]');
const tallyEl = document.querySelector('[data-tally]');

let w = 1;
let h = 1;
let u = 1;
let geo = null;

const plug = { x: 0, y: 0, tx: 0, ty: 0 };
let dragging = false;
let seated = false;
let seatAt = -10;
let tally = 0;
let offX = 0;
let offY = 0;
let grabA = 0;
const pts = [];

function layout() {
  w = window.innerWidth;
  h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = h / 720;

  const rowA = [];
  const rowB = [];
  for (let i = 0; i < 5; i++) {
    rowA.push({ x: w * 0.44 + i * w * 0.125, y: h * 0.6 });
    rowB.push({ x: w * 0.44 + i * w * 0.125, y: h * 0.78 });
  }
  const jack = rowB[TARGET_JACK];
  const px = clamp(jack.x + DRAG_PX, jack.x + 240, w - 44);
  geo = {
    rowA,
    rowB,
    jack,
    grommet: { x: Math.min(w - 46, px + 70), y: h * 0.4 },
    holster: { x: px, y: h * 0.78 },
    lampY: h * 0.18,
    lamp0: w * 0.42,
    lampS: (w * 0.94 - w * 0.42) / 7,
  };
  plug.x = px;
  plug.y = jack.y;
  plug.tx = px;
  plug.ty = jack.y;
  pts.length = 0;
  for (let i = 0; i < ROPE_N; i++) {
    const t = i / (ROPE_N - 1);
    const x = geo.grommet.x + (plug.x - geo.grommet.x) * t;
    const y = geo.grommet.y + (plug.y - geo.grommet.y) * t + Math.sin(Math.PI * t) * 44 * u;
    pts.push({ x, y, ox: x, oy: y });

  }
}
layout();
window.addEventListener('resize', layout);

plugEl.addEventListener('pointerdown', (e) => {
  dragging = true;
  offX = plug.x - e.clientX;
  offY = plug.y - e.clientY;
  try {
    plugEl.setPointerCapture(e.pointerId);
  } catch (err) {
    /* capture is best-effort */
  }
  e.preventDefault();
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  plug.tx = clamp(e.clientX + offX, 40, w - 40);
  plug.ty = clamp(e.clientY + offY, 90, h - 40);
});
const release = () => {
  dragging = false;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

function step(dt, t) {
  if (dragging) {
    const k = Math.min(1, dt * 26);
    plug.x += (plug.tx - plug.x) * k;
    plug.y += (plug.ty - plug.y) * k;
    const d = Math.hypot(plug.x - geo.jack.x, plug.y - geo.jack.y);
    if (!seated && d < SEAT_R) {
      seated = true;
      seatAt = t;
      tally += 1;
      tallyEl.textContent = String(tally).padStart(2, '0');
    } else if (seated && d > RELEASE_R) {
      seated = false;
    }
    if (seated) {
      plug.x += (geo.jack.x - plug.x) * Math.min(1, dt * 20);
      plug.y += (geo.jack.y - plug.y) * Math.min(1, dt * 20);
    }
  }
  grabA += ((dragging && !seated ? 1 : 0) - grabA) * Math.min(1, dt * 10);
  plugEl.style.transform = `translate3d(${plug.x - 42}px, ${plug.y - 42}px, 0)`;
  plugEl.classList.toggle('seated', seated);
  plugEl.classList.toggle('live', dragging && !seated);

  const rest = (Math.hypot(plug.x - geo.grommet.x, plug.y - geo.grommet.y) * ROPE_SAG) / (ROPE_N - 1);
  const wind = Math.sin(t * 0.8) * 6 + Math.sin(t * 1.7) * 3;
  for (let i = 1; i < ROPE_N - 1; i++) {
    const p = pts[i];
    const vx = (p.x - p.ox) * 0.985;
    const vy = (p.y - p.oy) * 0.985;
    p.ox = p.x;
    p.oy = p.y;
    p.x += vx + wind * dt * dt * 60;
    p.y += vy + GRAV * dt * dt;
  }
  for (let it = 0; it < ITER; it++) {
    for (let i = 0; i < ROPE_N - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = ((d - rest) / d) * 0.5;
      const ox = dx * diff;
      const oy = dy * diff;
      if (i === 0) {
        b.x -= ox * 2;
        b.y -= oy * 2;
      } else if (i === ROPE_N - 2) {
        a.x += ox * 2;
        a.y += oy * 2;
      } else {
        a.x += ox;
        a.y += oy;
        b.x -= ox;
        b.y -= oy;
      }
    }
  }
  pts[0].x = geo.grommet.x;
  pts[0].y = geo.grommet.y;
  pts[ROPE_N - 1].x = plug.x;
  pts[ROPE_N - 1].y = plug.y - 14 * u;
}

function brassRadial(x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  g.addColorStop(0, '#f3ddab');
  g.addColorStop(0.55, '#cf9f52');
  g.addColorStop(1, '#6d4f22');
  return g;
}

function drawBoard(t) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2a1c10');
  g.addColorStop(0.55, '#20140b');
  g.addColorStop(1, '#150d07');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let i = 1; i < 6; i++) {
    ctx.fillRect(0, (h / 6) * i, w, 1.5);
  }
  ctx.fillStyle = 'rgba(255, 205, 140, 0.05)';
  for (let i = 0; i < 10; i++) {
    ctx.fillRect(w * 0.1 * i, 0, 1, h);
  }

  // brass furniture rails
  for (const ry of [h * 0.36, h * 0.5, h * 0.69]) {
    const rail = ctx.createLinearGradient(0, ry, 0, ry + 10 * u);
    rail.addColorStop(0, '#e8c47e');
    rail.addColorStop(0.5, '#a5793c');
    rail.addColorStop(1, '#5d421b');
    ctx.fillStyle = rail;
    ctx.fillRect(w * 0.4, ry, w * 0.62, 9 * u);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(w * (0.42 + 0.072 * i), ry + 4.5 * u, 2.2 * u, 0, TAU);
      ctx.fill();
    }
  }
  ctx.font = `500 ${Math.round(11 * u)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(214, 187, 138, 0.5)';
  ctx.fillText('EXCHANGE 4 \u00b7 40 LINE', w * 0.5, h * 0.5 + 22 * u);

  // lamp bar
  const lampR = 13 * u;
  ctx.fillStyle = 'rgba(12, 8, 5, 0.65)';
  ctx.beginPath();
  ctx.roundRect(geo.lamp0 - 30 * u, geo.lampY - 26 * u, w * 0.52 + 60 * u, 52 * u, 10 * u);
  ctx.fill();
  const scanIdx = dragging && !seated
    ? Math.max(0, Math.min(7, Math.round((plug.x - geo.lamp0) / geo.lampS)))
    : -1;
  for (let i = 0; i < 8; i++) {
    const x = geo.lamp0 + geo.lampS * i;
    const seatedHere = i === LAMP_INDEX && seated;
    const glow = seatedHere ? Math.min(1, (t - seatAt) * 6) : 0;
    const scan = scanIdx >= 0 ? Math.max(0, 0.45 - Math.abs(i - scanIdx) * 0.18) : 0;
    ctx.beginPath();
    ctx.arc(x, geo.lampY, lampR + 4 * u, 0, TAU);
    ctx.fillStyle = '#8a6a35';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, geo.lampY, lampR, 0, TAU);
    const dome = ctx.createRadialGradient(x - 4 * u, geo.lampY - 4 * u, 2, x, geo.lampY, lampR);
    if (glow > 0) {
      dome.addColorStop(0, `rgba(255, 216, 138, ${0.55 + 0.45 * glow})`);
      dome.addColorStop(1, `rgba(255, 158, 54, ${0.5 + 0.5 * glow})`);
    } else {
      dome.addColorStop(0, scan > 0 ? `rgba(230, 164, 86, ${0.6 + scan * 1.2})` : '#5d3220');
      dome.addColorStop(1, scan > 0 ? `rgba(172, 112, 48, ${0.6 + scan * 1.2})` : '#33150d');
    }
    ctx.fillStyle = dome;
    ctx.fill();
    const haloA = glow > 0.02 ? 0.4 * glow : scan * 0.6;
    if (haloA > 0.02) {
      const halo = ctx.createRadialGradient(x, geo.lampY, lampR * 0.4, x, geo.lampY, lampR * 5);
      halo.addColorStop(0, `rgba(255, 178, 74, ${haloA})`);
      halo.addColorStop(1, 'rgba(255, 178, 74, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, geo.lampY, lampR * 5, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 235, 200, 0.18)';
      ctx.beginPath();
      ctx.arc(x - lampR * 0.35, geo.lampY - lampR * 0.4, 2.5 * u, 0, TAU);
      ctx.fill();
    }
  }

  // connection tally
  const tx = w - 176 * u;
  const ty = 42 * u;
  ctx.beginPath();
  ctx.roundRect(tx, ty, 132 * u, 52 * u, 8 * u);
  ctx.fillStyle = '#8a6a35';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(tx + 10 * u, ty + 10 * u, 112 * u, 32 * u, 4 * u);
  ctx.fillStyle = '#120c07';
  ctx.fill();
  const roll = Math.min(1, (t - seatAt) * 5);
  ctx.fillStyle = '#ffd58a';
  ctx.font = `600 ${Math.round(24 * u)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const prev = String(Math.max(0, tally - 1)).padStart(2, '0');
  const curr = String(tally).padStart(2, '0');
  if (roll < 1 && tally > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx + 10 * u, ty + 10 * u, 112 * u, 32 * u);
    ctx.clip();
    ctx.fillText(prev, tx + 66 * u, ty + 26 * u + roll * 30 * u);
    ctx.fillText(curr, tx + 66 * u, ty + 26 * u - (1 - roll) * 30 * u);
    ctx.restore();
  } else {
    ctx.fillText(curr, tx + 66 * u, ty + 26 * u);
  }
  ctx.fillStyle = 'rgba(214, 187, 138, 0.6)';
  ctx.font = `500 ${Math.round(8.5 * u)}px ${MONO}`;
  ctx.fillText('CONNECTED', tx + 66 * u, ty + 48 * u);

  // dashed patch guide while the plug travels
  if (dragging && !seated) {
    ctx.setLineDash([14 * u, 10 * u]);
    ctx.strokeStyle = 'rgba(255, 207, 138, 0.55)';
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(geo.jack.x, geo.jack.y);
    ctx.lineTo(plug.x, plug.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // connected: bright call path up to the lit lamp and a sliding connection plate
  if (seated) {
    const inP = Math.min(1, (t - seatAt) * 3);
    const lampX = geo.lamp0 + geo.lampS * LAMP_INDEX;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(geo.jack.x, geo.jack.y);
    ctx.lineTo(geo.jack.x, h * 0.34);
    ctx.lineTo(lampX, geo.lampY + 26 * u);
    ctx.strokeStyle = 'rgba(255, 180, 94, 0.22)';
    ctx.lineWidth = 12 * u;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 190, 104, 0.85)';
    ctx.lineWidth = 4.5 * u;
    ctx.stroke();
    const pw = 300 * u;
    const pph = 54 * u;
    const pxp = w * 0.5 - pw / 2 + (1 - inP) * (w * 0.3);
    const pyp = h * 0.25;
    ctx.beginPath();
    ctx.roundRect(pxp, pyp, pw, pph, 8 * u);
    ctx.fillStyle = '#efe3c8';
    ctx.fill();
    ctx.strokeStyle = '#8a6a35';
    ctx.lineWidth = 3 * u;
    ctx.stroke();
    ctx.fillStyle = '#4a2c10';
    ctx.font = `700 ${Math.round(18 * u)}px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`TK-${TARGET_JACK + 1} \u00b7 CONNECTED`, pxp + pw / 2, pyp + pph / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // jacks
  const jr = 15 * u;
  const labelRows = [
    ['NY-1', 'BOS-2', 'CHI-3', 'DET-4', 'STL-5'],
    ['TK-1', 'TK-2', 'TK-3', 'TK-4', 'TK-5'],
  ];
  [geo.rowA, geo.rowB].forEach((row, r) => {
    row.forEach((j, i) => {
      ctx.beginPath();
      ctx.arc(j.x, j.y, jr + 5 * u, 0, TAU);
      ctx.fillStyle = brassRadial(j.x, j.y, jr + 5 * u);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(j.x, j.y, jr, 0, TAU);
      ctx.fillStyle = '#120b06';
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 220, 160, 0.25)';
      ctx.beginPath();
      ctx.arc(j.x - jr * 0.3, j.y - jr * 0.35, jr * 0.3, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(j.x - 21 * u, j.y + jr + 7 * u, 42 * u, 14 * u, 3 * u);
      ctx.fillStyle = '#e8dcc0';
      ctx.fill();
      ctx.fillStyle = '#4a3a22';
      ctx.font = `600 ${Math.round(9 * u)}px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelRows[r][i], j.x, j.y + jr + 14.5 * u);
    });
  });

  // the incoming call's paper ticket waits in the trunk jack until the cord seats
  if (!seated) {
    const jx = geo.jack.x;
    const jy = geo.jack.y - jr - 66 * u;
    ctx.save();
    ctx.translate(jx, jy);
    ctx.rotate(-0.06);
    ctx.beginPath();
    ctx.roundRect(-20 * u, -34 * u, 40 * u, 68 * u, 4 * u);
    ctx.fillStyle = '#f5eee0';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 80, 62, 0.5)';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
    ctx.fillStyle = 'rgba(74, 58, 34, 0.75)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(-13 * u, -22 * u + i * 12 * u, 26 * u - (i % 2) * 8 * u, 3 * u);
    }
    ctx.restore();
  }

  // an already-patched decorative cord across the top row
  const a0 = geo.rowA[0];
  const a4 = geo.rowA[4];
  ctx.strokeStyle = '#241d16';
  ctx.lineWidth = 8 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a0.x, a0.y - 6 * u);
  ctx.bezierCurveTo(a0.x + 60 * u, a0.y + 150 * u, a4.x - 60 * u, a4.y + 150 * u, a4.x, a4.y - 6 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 235, 200, 0.14)';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();

  // holster cradle under the parked plug
  const hx = geo.holster.x;
  const hy = geo.holster.y;
  ctx.fillStyle = '#0f0a06';
  ctx.beginPath();
  ctx.roundRect(hx - 52 * u, hy + 10 * u, 104 * u, 26 * u, 10 * u);
  ctx.fill();
  ctx.fillStyle = brassRadial(hx, hy + 12 * u, 16 * u);
  for (const ox of [-40 * u, 40 * u]) {
    ctx.beginPath();
    ctx.roundRect(hx + ox - 8 * u, hy + 2 * u, 16 * u, 22 * u, 6 * u);
    ctx.fill();
  }
  // hinged cradle flap droops once the plug leaves
  ctx.save();
  ctx.translate(hx + 52 * u, hy + 16 * u);
  ctx.rotate(0.6 * grabA);
  ctx.beginPath();
  ctx.roundRect(-104 * u, 0, 104 * u, 12 * u, 5 * u);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(214, 187, 138, 0.55)';
  ctx.font = `500 ${Math.round(9 * u)}px ${MONO}`;
  ctx.fillText('HOLSTER', hx, hy + 52 * u);

  // LINE OPEN lantern: lit while the cord is parked, dark once the cord is out
  const lx = hx - 118 * u;
  const ly = hy - 34 * u;
  const open = !dragging && !seated;
  ctx.beginPath();
  ctx.arc(lx, ly, 15 * u, 0, TAU);
  ctx.fillStyle = '#8a6a35';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(lx, ly, 11 * u, 0, TAU);
  const dome2 = ctx.createRadialGradient(lx - 4 * u, ly - 4 * u, 2, lx, ly, 11 * u);
  dome2.addColorStop(0, open ? 'rgba(255, 216, 138, 0.95)' : '#5d3220');
  dome2.addColorStop(1, open ? 'rgba(255, 158, 54, 0.85)' : '#33150d');
  ctx.fillStyle = dome2;
  ctx.fill();
  if (open) {
    const halo2 = ctx.createRadialGradient(lx, ly, 8 * u, lx, ly, 84 * u);
    halo2.addColorStop(0, 'rgba(255, 178, 74, 0.35)');
    halo2.addColorStop(1, 'rgba(255, 178, 74, 0)');
    ctx.fillStyle = halo2;
    ctx.beginPath();
    ctx.arc(lx, ly, 84 * u, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(214, 187, 138, 0.55)';
  ctx.font = `500 ${Math.round(9 * u)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('LINE OPEN', lx, ly - 24 * u);
  ctx.textAlign = 'left';

  // grommet the live cord hangs from
  ctx.beginPath();
  ctx.arc(geo.grommet.x, geo.grommet.y, 12 * u, 0, TAU);
  ctx.fillStyle = brassRadial(geo.grommet.x, geo.grommet.y, 12 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(geo.grommet.x, geo.grommet.y, 5 * u, 0, TAU);
  ctx.fillStyle = '#120b06';
  ctx.fill();

  drawRope();

  // soft shadow under the plug
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(plug.x, plug.y + 30 * u, 26 * u, 7 * u, 0, 0, TAU);
  ctx.fill();
}

function drawRope() {
  ctx.strokeStyle = '#241d16';
  ctx.lineWidth = 13 * u;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < ROPE_N - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  ctx.lineTo(pts[ROPE_N - 1].x, pts[ROPE_N - 1].y);
  ctx.stroke();
  ctx.strokeStyle = grabA > 0.05
    ? `rgba(255, 190, 104, ${0.16 + 0.3 * grabA})`
    : 'rgba(255, 235, 200, 0.16)';
  ctx.lineWidth = 3.5 * u;
  ctx.stroke();
}

let last = null;
let t0 = null;
function frame(now) {
  if (t0 === null) {
    t0 = now;
    last = now;
  }
  const t = (now - t0) / 1000;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const sub = Math.max(1, Math.round(dt / DT));
  const sdt = dt / sub;
  for (let i = 0; i < sub; i++) step(sdt, t);
  drawBoard(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
