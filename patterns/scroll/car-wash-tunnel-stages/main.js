/**
 * The tunnel wash, stage by stage.
 *
 * Scroll drives a side-on car wash drawn on canvas: a cherry-red car crosses a teal tunnel
 * while six stations light in turn — pre-rinse arch, waving mitter curtains, wheel
 * blasters, foam wax, rinse bars and dryer nozzles. The car's own surface carries the
 * state (rinse droplets, then lather, then rinse-off and gleam) and a stage strip reads
 * the station under the nose. Every frame is a pure function of scroll progress, so each
 * captured stop settles instantly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620; // scroll track height, in viewport heights
const DESIGN_W = 1280; // design space all drawing is laid out in
const DESIGN_H = 720;
const FLOOR_Y = 650; // tunnel floor line
const CEIL_Y = 245; // tunnel ceiling top
const CAR_L = 560; // car length, design px
const F_START = 430; // nose x at scroll 0 (entering under the pre-rinse arch)
const F_END = 1230; // nose x at scroll 100 (in the dryer jets at the tunnel mouth)
const STAGES = [
  { x: 420, name: 'PRE-RINSE ARCH', short: 'PRE-RINSE' },
  { x: 760, name: 'MITTER CURTAINS', short: 'MITTERS' },
  { x: 945, name: 'WHEEL BLASTERS', short: 'WHEELS' },
  { x: 1030, name: 'FOAM WAX', short: 'WAX' },
  { x: 1120, name: 'RINSE BARS', short: 'RINSE' },
  { x: 1235, name: 'DRYER NOZZLES', short: 'DRYERS' },
];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
const numEl = document.querySelector('[data-stage-num]');
const nameEl = document.querySelector('[data-stage-name]');
const ticksEl = document.querySelector('[data-ticks]');
const tickEls = STAGES.map(() => {
  const el = document.createElement('span');
  el.className = 'tick';
  ticksEl.appendChild(el);
  return el;
});

const C = {
  page: '#f4f1e8', interior: '#e0ebe5', foundation: '#e8e3d3',
  teal: '#0e7c7b', tealDark: '#0a5f5e', label: '#1f5455', active: '#c8102e',
  body: '#c8102e', shade: '#8f0b21', glass: '#22333b', tire: '#1d1f22', rim: '#d9dade',
  foam: '#fdfdfa', foamEdge: '#bcd8d0', cloth: '#f7f6f1', clothEdge: '#ccd6cf',
  cream: '#f4f1e8', steel: '#3d8b89', steelDark: '#2b6b69', lampOff: '#8fb5b2',
};

let dpr = 1, u = 1, ox = 0, oy = 0;

function layout() {
  const w = Math.max(1, canvas.clientWidth);
  const h = Math.max(1, canvas.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  u = Math.max(0.05, Math.min(w / DESIGN_W, h / DESIGN_H));
  ox = (w - DESIGN_W * u) / 2;
  oy = (h - DESIGN_H * u) / 2;
}

function rr(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function txt(str, x, y, size, color, align = 'center', weight = 600, ls = '0.14em') {
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`;
  ctx.letterSpacing = ls;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
  ctx.letterSpacing = '0em';
}

function lamp(x, y, active) {
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, TAU);
  ctx.fillStyle = active ? C.active : C.lampOff;
  ctx.fill();
  if (active) {
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, TAU);
    ctx.strokeStyle = 'rgba(200, 16, 46, 0.4)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

// Upper body line of the car, relative to the tail x0 — shared by the foam band and the
// mitter strips so everything that touches the car lands on the same silhouette.
const TOP_PTS = [[26, 372], [78, 336], [322, 330], [412, 398], [540, 426], [556, 448]];
function carTop(x0, x) {
  const lx = x - x0;
  if (lx <= TOP_PTS[0][0]) return TOP_PTS[0][1];
  for (let i = 1; i < TOP_PTS.length; i++) {
    if (lx <= TOP_PTS[i][0]) {
      const [ax, ay] = TOP_PTS[i - 1];
      const [bx, by] = TOP_PTS[i];
      return lerp(ay, by, (lx - ax) / (bx - ax));
    }
  }
  return TOP_PTS[TOP_PTS.length - 1][1];
}

function draw(p) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * u, 0, 0, dpr * u, dpr * ox, dpr * oy);

  const f = lerp(F_START, F_END, p);
  const x0 = f - CAR_L;

  const stageIdx = clamp(STAGES.filter((s) => f >= s.x - 55).length, 1, STAGES.length);
  const isActive = (s) => f >= s.x - 55 && f <= s.x + 95;
  const isDone = (s) => f > s.x + 95;

  // Surface state of the car, derived from where it stands in the tunnel.
  const wiped = clamp(f - 500, 0, 420); // roof length the mitters have already wiped
  const rinseT = clamp((f - 1065) / 115, 0, 1); // rinse bars washing the lather off
  const foamOn = wiped > 6 && rinseT < 1;
  const foamBack = f - wiped;
  const foamFront = f - 8;
  const gleam = rinseT;

  // Page ground (covers letterbox margins too), tunnel interior, foundation.
  ctx.fillStyle = C.page;
  ctx.fillRect(-ox / u, -oy / u, DESIGN_W + (2 * ox) / u, DESIGN_H + (2 * oy) / u);
  ctx.fillStyle = C.interior;
  ctx.fillRect(108, CEIL_Y, 1160, FLOOR_Y - CEIL_Y);
  ctx.fillStyle = 'rgba(14, 124, 123, 0.08)';
  ctx.fillRect(108, 468, 1160, 44);
  ctx.fillStyle = C.foundation;
  ctx.fillRect(-ox / u, FLOOR_Y, DESIGN_W + (2 * ox) / u, DESIGN_H - FLOOR_Y + (2 * oy) / u);
  ctx.fillStyle = C.tealDark;
  ctx.fillRect(-ox / u, FLOOR_Y, DESIGN_W + (2 * ox) / u, 3);

  // Entry chevrons on the apron left of the tunnel mouth.
  ctx.strokeStyle = C.teal;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(28 + i * 18, 598);
    ctx.lineTo(44 + i * 18, 612);
    ctx.lineTo(28 + i * 18, 626);
    ctx.stroke();
  }

  // Stage labels on the foundation, lighting as their station passes.
  STAGES.forEach((s, i) => {
    const active = isActive(s);
    ctx.strokeStyle = active ? C.active : C.label;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x, FLOOR_Y + 4);
    ctx.lineTo(s.x, FLOOR_Y + 15);
    ctx.stroke();
    txt(`0${i + 1}  ${s.short}`, s.x, FLOOR_Y + 34, 12.5, active ? C.active : C.label);
  });

  // Ceiling beam.
  ctx.fillStyle = C.teal;
  ctx.fillRect(108, CEIL_Y, 1160, 24);
  ctx.fillStyle = C.tealDark;
  ctx.fillRect(108, CEIL_Y + 24, 1160, 3);
  ctx.fillStyle = 'rgba(244, 241, 232, 0.35)';
  for (let x = 140; x < 1268; x += 60) {
    ctx.beginPath();
    ctx.arc(x, CEIL_Y + 12, 2.2, 0, TAU);
    ctx.fill();
  }
  txt('TEAL LINE WASH CO.', 688, CEIL_Y + 17, 13, 'rgba(244, 241, 232, 0.8)', 'center', 700, '0.3em');

  // Station structures that live above the car path.
  rr(380, CEIL_Y, 84, 26, 5); // 01 pre-rinse crown
  ctx.fillStyle = C.teal;
  ctx.fill();
  ctx.fillStyle = C.tealDark;
  for (const nx of [398, 417, 436, 452]) rr(nx - 3, CEIL_Y + 26, 6, 8, 2), ctx.fill();
  lamp(474, CEIL_Y + 13, isActive(STAGES[0]));

  rr(540, CEIL_Y + 24, 364, 16, 5); // 02 mitter header
  ctx.fillStyle = C.teal;
  ctx.fill();
  ctx.strokeStyle = C.tealDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(588, CEIL_Y); ctx.lineTo(588, CEIL_Y + 24);
  ctx.moveTo(852, CEIL_Y); ctx.lineTo(852, CEIL_Y + 24);
  ctx.stroke();
  lamp(914, CEIL_Y + 32, isActive(STAGES[1]));

  rr(1000, CEIL_Y, 62, 26, 5); // 04 foam wax crown
  ctx.fillStyle = C.teal;
  ctx.fill();
  ctx.fillStyle = C.tealDark;
  rr(1016, CEIL_Y + 26, 30, 8, 2);
  ctx.fill();
  lamp(1070, CEIL_Y + 13, isActive(STAGES[3]));

  rr(1080, CEIL_Y + 24, 84, 13, 5); // 05 rinse bar
  ctx.fillStyle = C.teal;
  ctx.fill();
  ctx.strokeStyle = C.tealDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1100, CEIL_Y); ctx.lineTo(1100, CEIL_Y + 24);
  ctx.moveTo(1144, CEIL_Y); ctx.lineTo(1144, CEIL_Y + 24);
  ctx.stroke();
  ctx.fillStyle = C.tealDark;
  for (const nx of [1094, 1112, 1130, 1148]) rr(nx - 2.5, CEIL_Y + 37, 5, 7, 2), ctx.fill();
  lamp(1064, CEIL_Y + 52, isActive(STAGES[4]));

  rr(1180, CEIL_Y + 12, 84, 42, 6); // 06 dryer manifold
  ctx.fillStyle = C.teal;
  ctx.fill();
  ctx.fillStyle = C.tealDark;
  for (const nx of [1194, 1216, 1238]) rr(nx - 4, CEIL_Y + 54, 9, 10, 3), ctx.fill();
  lamp(1172, CEIL_Y + 33, isActive(STAGES[5]));

  // 03 wheel blaster — a far-side unit, so the car passes in front of it.
  ctx.fillStyle = C.steelDark;
  rr(916, FLOOR_Y - 14, 62, 14, 3);
  ctx.fill();
  ctx.fillStyle = C.steel;
  rr(938, 520, 15, FLOOR_Y - 34 - 520, 3);
  ctx.fill();
  ctx.strokeStyle = C.steel;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(950, 540);
  ctx.lineTo(972, 566);
  ctx.stroke();
  const spin = isActive(STAGES[2]) ? f * 0.25 : 0.7;
  for (const dx of [978, 1000]) {
    ctx.fillStyle = C.steelDark;
    ctx.beginPath();
    ctx.ellipse(dx, 600, 8, 30, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#7fb3b0';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const a = spin + (k * TAU) / 3;
      ctx.beginPath();
      ctx.ellipse(dx, 600, 8, 30, 0, a, a + 1.1);
      ctx.stroke();
    }
  }
  lamp(945, 506, isActive(STAGES[2]));

  // --- The car -----------------------------------------------------------------
  ctx.fillStyle = 'rgba(23, 50, 47, 0.13)';
  ctx.beginPath();
  ctx.ellipse(x0 + CAR_L / 2, FLOOR_Y + 6, 268, 9, 0, 0, TAU);
  ctx.fill();

  ctx.beginPath(); // body with wheel arches
  ctx.moveTo(x0 + 4, 470);
  ctx.lineTo(x0 + 4, 404);
  ctx.quadraticCurveTo(x0 + 6, 386, x0 + 26, 372);
  ctx.quadraticCurveTo(x0 + 48, 344, x0 + 78, 336);
  ctx.lineTo(x0 + 322, 330);
  ctx.quadraticCurveTo(x0 + 372, 334, x0 + 412, 398);
  ctx.quadraticCurveTo(x0 + 470, 412, x0 + 540, 426);
  ctx.quadraticCurveTo(x0 + 554, 430, x0 + 556, 448);
  ctx.lineTo(x0 + 556, 500);
  ctx.quadraticCurveTo(x0 + 556, 528, x0 + 536, 540);
  ctx.lineTo(x0 + 500, 566);
  ctx.lineTo(x0 + 480, 566);
  ctx.arc(x0 + 438, 566, 42, 0, Math.PI, true);
  ctx.lineTo(x0 + 160, 566);
  ctx.arc(x0 + 118, 566, 42, 0, Math.PI, true);
  ctx.lineTo(x0 + 34, 566);
  ctx.quadraticCurveTo(x0 + 6, 560, x0 + 4, 530);
  ctx.closePath();
  ctx.fillStyle = C.body;
  ctx.fill();

  ctx.fillStyle = C.shade; // wheel wells
  for (const wx of [x0 + 118, x0 + 438]) {
    ctx.beginPath();
    ctx.arc(wx, 600, 36, Math.PI, TAU);
    ctx.fill();
  }

  ctx.strokeStyle = C.glass; // windshield and rear glass edges
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0 + 328, 342);
  ctx.lineTo(x0 + 404, 394);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0 + 82, 342);
  ctx.lineTo(x0 + 40, 372);
  ctx.stroke();

  ctx.beginPath(); // side glass
  ctx.moveTo(x0 + 92, 348);
  ctx.lineTo(x0 + 316, 344);
  ctx.lineTo(x0 + 388, 394);
  ctx.lineTo(x0 + 96, 396);
  ctx.closePath();
  ctx.fillStyle = C.glass;
  ctx.fill();
  ctx.fillStyle = C.body; // B-pillar
  ctx.fillRect(x0 + 196, 344, 10, 52);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; // beltline
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + 92, 398);
  ctx.lineTo(x0 + 388, 396);
  ctx.stroke();

  ctx.fillStyle = C.shade; // door seams and handles
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.moveTo(x0 + 206, 400); ctx.lineTo(x0 + 206, 556);
  ctx.moveTo(x0 + 344, 402); ctx.lineTo(x0 + 344, 556);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  rr(x0 + 220, 408, 26, 5, 2.5);
  ctx.fill();
  rr(x0 + 358, 408, 26, 5, 2.5);
  ctx.fill();

  ctx.fillStyle = '#ffd9a0'; // headlight
  rr(x0 + 534, 432, 18, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#7f0a1e'; // taillight
  rr(x0 + 6, 410, 10, 16, 3);
  ctx.fill();
  ctx.fillStyle = C.shade; // mirror
  ctx.beginPath();
  ctx.moveTo(x0 + 348, 390);
  ctx.lineTo(x0 + 364, 384);
  ctx.lineTo(x0 + 364, 394);
  ctx.lineTo(x0 + 350, 396);
  ctx.closePath();
  ctx.fill();

  for (const wx of [x0 + 118, x0 + 438]) { // wheels
    ctx.fillStyle = C.tire;
    ctx.beginPath();
    ctx.arc(wx, 619, 31, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.rim;
    ctx.beginPath();
    ctx.arc(wx, 619, 17, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#8f939a';
    ctx.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      const a = 0.6 + (k * TAU) / 5;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(a) * 5, 619 + Math.sin(a) * 5);
      ctx.lineTo(wx + Math.cos(a) * 14, 619 + Math.sin(a) * 14);
      ctx.stroke();
    }
    ctx.fillStyle = '#55595e';
    ctx.beginPath();
    ctx.arc(wx, 619, 4, 0, TAU);
    ctx.fill();
  }

  if (f < 700) { // rinse droplets on the front of the car
    ctx.fillStyle = 'rgba(70, 130, 140, 0.75)';
    for (let i = 0; i < 26; i++) {
      const sx = x0 + 60 + ((i * 97) % 380);
      const sy = carTop(x0, sx) + 10 + ((i * 53) % 70);
      if (sy < 560) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.9, 0, TAU);
        ctx.fill();
      }
    }
  }

  if (foamOn) { // lather band along the wiped part of the upper body
    ctx.beginPath();
    ctx.moveTo(foamBack, carTop(x0, foamBack) - 2);
    for (let x = foamBack; x <= foamFront; x += 16) ctx.lineTo(x, carTop(x0, x) - 17);
    ctx.lineTo(foamFront, carTop(x0, foamFront) - 2);
    ctx.closePath();
    ctx.fillStyle = C.foam;
    ctx.fill();
    ctx.strokeStyle = C.foamEdge;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = C.foam;
    for (let x = foamBack + 8; x < foamFront; x += 22) {
      ctx.beginPath();
      ctx.arc(x, carTop(x0, x) - 16, 8 + 3 * Math.sin(x * 0.13), 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = C.foam; // drips
    rr(foamBack + 44, carTop(x0, foamBack + 44) + 2, 8, 26, 4);
    ctx.fill();
    rr(foamBack + 190, carTop(x0, foamBack + 190) + 2, 8, 34, 4);
    ctx.fill();
    ctx.strokeStyle = C.foamEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(foamBack + 48, carTop(x0, foamBack + 44) + 26);
    ctx.lineTo(foamBack + 48, carTop(x0, foamBack + 44) + 30);
    ctx.stroke();
  }

  if (gleam > 0) { // rinse shine along the roofline
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * gleam})`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + 84, 336);
    ctx.lineTo(x0 + 318, 330);
    ctx.lineTo(x0 + 398, 392);
    ctx.lineTo(x0 + 518, 422);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (const [sx, sy, r] of [[x0 + 300, 330, 14], [x0 + 470, 418, 9]]) {
      ctx.beginPath();
      ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
      ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${gleam})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, TAU);
      ctx.fill();
    }
  }

  // --- Near-side parts: portal legs, arch legs, draping strips, sprays ----------
  const leg = (x) => {
    ctx.fillStyle = C.tealDark;
    ctx.fillRect(x, CEIL_Y, 14, FLOOR_Y - CEIL_Y);
    ctx.fillStyle = C.teal;
    ctx.fillRect(x + 3, CEIL_Y, 3, FLOOR_Y - CEIL_Y);
  };
  leg(108);
  leg(413);
  leg(1023);
  leg(1248);

  const inCar = (sx) => sx >= x0 + 8 && sx <= f - 6;
  for (let i = 0; i < 11; i++) { // mitter curtains
    const sx = 565 + i * 30;
    const sway = 9 * Math.sin(p * 26 + i * 0.9);
    const contact = inCar(sx) && !isDone(STAGES[1]);
    const bottomY = contact ? carTop(x0, sx) - 2 : CEIL_Y + 146 + sway;
    const bend = contact ? 13 : sway * 0.5;
    ctx.beginPath();
    ctx.moveTo(sx - 6, CEIL_Y + 40);
    ctx.quadraticCurveTo(sx - 2 + bend * 0.4, (CEIL_Y + 40 + bottomY) / 2, sx + bend, bottomY);
    ctx.quadraticCurveTo(sx + 3 + bend * 0.4, (CEIL_Y + 40 + bottomY) / 2, sx + 6, CEIL_Y + 40);
    ctx.closePath();
    ctx.fillStyle = C.cloth;
    ctx.fill();
    ctx.strokeStyle = C.clothEdge;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (contact) {
      ctx.beginPath();
      ctx.arc(sx + bend, bottomY - 3, 7, 0, TAU);
      ctx.fillStyle = C.foam;
      ctx.fill();
    }
  }

  if (isActive(STAGES[0])) { // pre-rinse spray cones
    for (const nx of [398, 417, 436, 452]) {
      const target = inCar(nx) ? carTop(x0, nx) : FLOOR_Y - 8;
      const g = ctx.createLinearGradient(nx, CEIL_Y + 34, nx, target);
      g.addColorStop(0, 'rgba(120, 190, 200, 0)');
      g.addColorStop(0.35, 'rgba(120, 190, 200, 0.6)');
      g.addColorStop(1, 'rgba(120, 190, 200, 0.25)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(nx - 3, CEIL_Y + 34);
      ctx.lineTo(nx - 15, target);
      ctx.lineTo(nx + 15, target);
      ctx.lineTo(nx + 3, CEIL_Y + 34);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(nx, CEIL_Y + 36);
      ctx.lineTo(nx, target - 4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90, 150, 165, 0.8)';
      for (let k = 0; k < 4; k++) {
        const t = 0.3 + k * 0.18;
        ctx.beginPath();
        ctx.arc(nx + (k % 2 ? 7 : -7) * t, CEIL_Y + 34 + (target - CEIL_Y - 34) * t, 2, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(90, 150, 165, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(nx, target, 8, -Math.PI * 0.9, -Math.PI * 0.1);
      ctx.stroke();
    }
  }

  if (isActive(STAGES[3])) { // foam wax curtain
    ctx.fillStyle = C.foam;
    ctx.beginPath();
    ctx.moveTo(1010, CEIL_Y + 34);
    ctx.quadraticCurveTo(1031, CEIL_Y + 60, 1012, 360);
    ctx.quadraticCurveTo(1032, 396, 1050, 356);
    ctx.quadraticCurveTo(1054, CEIL_Y + 60, 1052, CEIL_Y + 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.foamEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (isActive(STAGES[4])) { // rinse jets
    for (const nx of [1094, 1112, 1130, 1148]) {
      const target = inCar(nx) ? carTop(x0, nx) : FLOOR_Y - 10;
      const g = ctx.createLinearGradient(nx, CEIL_Y + 44, nx, target);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      g.addColorStop(1, 'rgba(120, 190, 200, 0.35)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(nx, CEIL_Y + 44);
      ctx.lineTo(nx, target - 3);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90, 150, 165, 0.8)';
      ctx.beginPath();
      ctx.arc(nx + 4, target - 10, 2, 0, TAU);
      ctx.arc(nx - 5, target - 22, 2, 0, TAU);
      ctx.fill();
    }
  }

  if (isActive(STAGES[5])) { // dryer jets over the gleaming nose
    for (const [nx, dip] of [[1194, 12], [1216, 26], [1238, 40]]) {
      const ex = nx - 128;
      const ey = carTop(x0, Math.max(x0 + 10, ex)) - 4;
      ctx.beginPath();
      ctx.moveTo(nx, CEIL_Y + 68);
      ctx.quadraticCurveTo(nx - 64, CEIL_Y + 82 + dip, ex, ey + 8);
      ctx.lineTo(ex, ey - 8);
      ctx.quadraticCurveTo(nx - 60, CEIL_Y + 60 + dip, nx, CEIL_Y + 46);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(154, 196, 189, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex - 4, ey + 3, 7, -1.2, 2.6);
      ctx.stroke();
    }
  }

  // Stage strip, read from the same values as the drawing.
  numEl.textContent = `0${stageIdx} / 06`;
  nameEl.textContent = STAGES[stageIdx - 1].name;
  STAGES.forEach((s, i) => {
    tickEls[i].className = 'tick' + (isDone(s) ? ' done' : isActive(s) ? ' active' : '');
  });
}

let maxScroll = 1;
function measure() {
  maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
}
let lastP = -1;
function frame() {
  const p = clamp(window.scrollY / maxScroll, 0, 1);
  if (Math.abs(p - lastP) > 0.0004) {
    lastP = p;
    draw(p);
  }
  requestAnimationFrame(frame);
}
function rebuild() {
  layout();
  measure();
  draw(lastP < 0 ? 0 : lastP);
}
window.addEventListener('resize', rebuild);
rebuild();
document.fonts.ready.then(() => draw(lastP < 0 ? 0 : lastP));
requestAnimationFrame(frame);
