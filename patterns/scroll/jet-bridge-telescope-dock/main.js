/**
 * From stowed to sealed: a jet bridge docking to an airliner, drawn on canvas.
 *
 * Scroll swings the rotunda's stowed arm up to level, telescopes the outer tunnel out to
 * Door 1L, raises the cab to the sill on its support column, and squashes the orange
 * bellows canopy against the fuselage, at which point the door lamp goes green. EXTEND and
 * LEVEL in the readout are computed from the same geometry the drawing uses, so the
 * numbers always agree with the picture. Every frame is a pure function of scroll
 * progress, so each captured stop settles instantly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620; // scroll track height, in viewport heights
const DESIGN_W = 1280; // design space all drawing is laid out in
const DESIGN_H = 720;
const APRON_Y = 560; // apron line
const PIVOT = { x: 150, y: 352 }; // rotunda turret centre
const ANGLE_STOW = (16 * Math.PI) / 180; // stowed arm angle below horizontal
const REACH_MIN = 300; // pivot-to-cab distance when stowed
const REACH_MAX = 616; // pivot-to-cab distance when docked
const CORR_H = 58; // corridor height
const SILL_PX_PER_M = 45; // scale for the LEVEL readout
const SEAL_X = 878; // canopy front reaches the door wrap here
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
const extEl = document.querySelector('[data-ext]');
const lvlEl = document.querySelector('[data-lvl]');
const stEl = document.querySelector('[data-st]');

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

function draw(p) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * u, 0, 0, dpr * u, dpr * ox, dpr * oy);

  // Docking geometry — everything below reads from these values.
  const reach = lerp(REACH_MIN, REACH_MAX, p);
  const th = ANGLE_STOW * Math.pow(1 - p, 1.5);
  const Ex = PIVOT.x + reach * Math.cos(th);
  const Ey = PIVOT.y + reach * Math.sin(th);
  const floorY = Ey + CORR_H / 2; // corridor floor at the cab = cab sill
  const levelM = (APRON_Y - floorY) / SILL_PX_PER_M;
  const extend = (reach - REACH_MIN) / (REACH_MAX - REACH_MIN);
  const canopyD = lerp(36, 20, p);
  const sealed = Ex + 98 + canopyD >= SEAL_X;

  // Sky, sun, clouds, distant tower.
  const sky = ctx.createLinearGradient(0, 0, 0, APRON_Y);
  sky.addColorStop(0, '#dce7e4');
  sky.addColorStop(1, '#f2efe4');
  ctx.fillStyle = sky;
  ctx.fillRect(-ox / u, -oy / u, DESIGN_W + (2 * ox) / u, APRON_Y + (2 * oy) / u);
  ctx.fillStyle = 'rgba(255, 244, 214, 0.9)';
  ctx.beginPath();
  ctx.arc(64, 208, 30, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.5)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(64, 208, 44, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (const [cx, cy] of [[430, 118], [760, 224]]) {
    for (const [dx, dy, r] of [[0, 0, 26], [30, 6, 20], [-28, 8, 18]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + dy, r, r * 0.55, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#b6c2c4';
  rr(1180, 470, 16, 86, 2);
  ctx.fill();
  ctx.fillStyle = '#c3cdcf';
  ctx.beginPath();
  ctx.moveTo(1172, 446);
  ctx.lineTo(1204, 446);
  ctx.lineTo(1198, 472);
  ctx.lineTo(1178, 472);
  ctx.closePath();
  ctx.fill();

  // Apron slab with joints, lead-in line and stop bar.
  ctx.fillStyle = '#b3b8bd';
  ctx.fillRect(-ox / u, APRON_Y, DESIGN_W + (2 * ox) / u, DESIGN_H - APRON_Y + (2 * oy) / u);
  ctx.strokeStyle = '#a6abb1';
  ctx.lineWidth = 2;
  for (const jx of [160, 400, 640, 880, 1120]) {
    ctx.beginPath();
    ctx.moveTo(jx, APRON_Y);
    ctx.lineTo(jx, DESIGN_H);
    ctx.stroke();
  }
  ctx.strokeStyle = '#a9aeb4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-ox / u, 640);
  ctx.lineTo(DESIGN_W, 640);
  ctx.stroke();
  ctx.strokeStyle = '#e5b83b';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 18]);
  ctx.beginPath();
  ctx.moveTo(DESIGN_W, 648);
  ctx.lineTo(940, 648);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#e5b83b';
  rr(976, 630, 72, 8, 2);
  ctx.fill();
  rr(1006, 638, 12, 22, 2);
  ctx.fill();

  // Terminal glass wall behind the rotunda.
  ctx.fillStyle = '#d8e2dc';
  ctx.fillRect(0, 168, 108, APRON_Y - 168);
  ctx.strokeStyle = '#bcc9c2';
  ctx.lineWidth = 2;
  for (let mx = 27; mx < 108; mx += 27) {
    ctx.beginPath();
    ctx.moveTo(mx, 168);
    ctx.lineTo(mx, APRON_Y);
    ctx.stroke();
  }
  ctx.fillStyle = '#0a5f5e';
  ctx.fillRect(0, 162, 116, 10);
  ctx.fillStyle = '#464b52';
  ctx.fillRect(0, 548, 108, 12);
  ctx.fillStyle = '#9fb0aa';
  rr(30, 470, 34, 78, 3);
  ctx.fill();

  // Shadows on the apron.
  ctx.fillStyle = 'rgba(40, 45, 50, 0.16)';
  ctx.beginPath();
  ctx.ellipse(650, 566, 420, 12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 45, 50, 0.2)';
  ctx.beginPath();
  ctx.ellipse(560, 566, 60, 8, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1004, 566, 44, 7, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(150, 566, 46, 7, 0, 0, TAU);
  ctx.fill();

  // --- The airliner (nose right) -------------------------------------------------
  ctx.fillStyle = '#cfd5da'; // tailplane
  ctx.beginPath();
  ctx.moveTo(336, 346);
  ctx.lineTo(216, 328);
  ctx.lineTo(200, 334);
  ctx.lineTo(214, 342);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1c3a5e'; // fin
  ctx.beginPath();
  ctx.moveTo(352, 328);
  ctx.lineTo(302, 150);
  ctx.lineTo(246, 150);
  ctx.lineTo(214, 322);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.arc(288, 226, 13, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#c4cad0'; // far engine pylon
  ctx.beginPath();
  ctx.moveTo(706, 462);
  ctx.lineTo(734, 462);
  ctx.lineTo(730, 448);
  ctx.lineTo(710, 448);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f4f5f7'; // fuselage
  ctx.strokeStyle = '#b9c1c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(208, 372);
  ctx.quadraticCurveTo(240, 330, 300, 326);
  ctx.lineTo(1010, 320);
  ctx.quadraticCurveTo(1068, 322, 1092, 378);
  ctx.quadraticCurveTo(1090, 414, 1006, 442);
  ctx.lineTo(330, 454);
  ctx.quadraticCurveTo(250, 448, 208, 415);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d4d9de'; // belly shade
  ctx.beginPath();
  ctx.moveTo(1006, 442);
  ctx.lineTo(330, 454);
  ctx.quadraticCurveTo(250, 448, 208, 415);
  ctx.lineTo(214, 404);
  ctx.quadraticCurveTo(260, 432, 340, 438);
  ctx.lineTo(990, 428);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1c3a5e'; // cheatline
  ctx.fillRect(300, 372, 706, 8);
  txt('MERIDIAN', 436, 344, 15, '#1c3a5e', 'center', 700, '0.3em');

  ctx.fillStyle = '#26333d'; // window row
  for (let wx = 316; wx <= 860; wx += 34) {
    rr(wx, 352, 16, 14, 5);
    ctx.fill();
  }
  ctx.beginPath(); // cockpit glass
  ctx.moveTo(1012, 336);
  ctx.lineTo(1062, 330);
  ctx.lineTo(1076, 352);
  ctx.lineTo(1024, 360);
  ctx.closePath();
  ctx.fillStyle = '#22303c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1030, 334);
  ctx.lineTo(1036, 358);
  ctx.moveTo(1048, 332);
  ctx.lineTo(1054, 356);
  ctx.stroke();

  ctx.fillStyle = '#cfd5da'; // far engine pod
  rr(680, 458, 76, 54, 14);
  ctx.fill();
  ctx.fillStyle = '#3a4750';
  ctx.beginPath();
  ctx.ellipse(750, 485, 8, 20, 0, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = '#6f7880'; // main gear
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(560, 448);
  ctx.lineTo(560, 536);
  ctx.stroke();
  ctx.fillStyle = '#353a40';
  ctx.beginPath();
  ctx.arc(574, 539, 18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#23262b';
  ctx.beginPath();
  ctx.arc(560, 539, 21, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#cfd5da';
  ctx.beginPath();
  ctx.arc(560, 539, 8, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = '#6f7880'; // nose gear
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(1004, 436);
  ctx.lineTo(1004, 540);
  ctx.stroke();
  ctx.fillStyle = '#23262b';
  ctx.beginPath();
  ctx.arc(1004, 543, 17, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#cfd5da';
  ctx.beginPath();
  ctx.arc(1004, 543, 7, 0, TAU);
  ctx.fill();

  // Door 1L: frame, wrap plate, open leaf.
  ctx.fillStyle = '#eef0f3';
  ctx.strokeStyle = '#9aa3ac';
  ctx.lineWidth = 2;
  rr(886, 311, 40, 70, 6);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(926, 316);
  ctx.rotate(0.9);
  rr(0, 0, 34, 64, 4);
  ctx.fillStyle = '#f4f5f7';
  ctx.fill();
  ctx.strokeStyle = '#9aa3ac';
  ctx.stroke();
  rr(9, 10, 16, 18, 4);
  ctx.fillStyle = '#26333d';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#4c545c';
  ctx.lineWidth = 5;
  rr(882, 302, 48, 84, 8);
  ctx.stroke();

  // --- The bridge -----------------------------------------------------------------
  ctx.fillStyle = '#5f666d'; // rotunda pillar
  rr(128, 312, 44, 236, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(133, 316, 5, 228);
  ctx.fillStyle = '#464b52';
  rr(118, 548, 64, 12, 3);
  ctx.fill();

  ctx.save(); // rotating arm: inner corridor + telescoping outer tube
  ctx.translate(PIVOT.x, PIVOT.y);
  ctx.rotate(th);
  ctx.fillStyle = '#636a71';
  rr(8, -29, 300, 58, 6);
  ctx.fill();
  ctx.fillStyle = '#565d64';
  ctx.fillRect(8, -29, 300, 7);
  const outLen = Math.max(30, reach + 6 - 256);
  ctx.fillStyle = '#7a828a';
  rr(256, -33, outLen, 66, 6);
  ctx.fill();
  ctx.strokeStyle = '#565d64';
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(266 + k * 9, -33);
    ctx.lineTo(262 + k * 9, 33);
    ctx.stroke();
  }
  ctx.fillStyle = '#26333d';
  for (let wx = 320; wx < 256 + outLen - 26; wx += 62) {
    rr(wx, -13, 16, 24, 4);
    ctx.fill();
  }
  ctx.restore();

  // Angle dial on the turret, needle riding with the arm.
  ctx.strokeStyle = '#8f979e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(PIVOT.x, PIVOT.y, 46, 0, ANGLE_STOW);
  ctx.stroke();
  for (const a of [0, ANGLE_STOW / 2, ANGLE_STOW]) {
    ctx.beginPath();
    ctx.moveTo(PIVOT.x + Math.cos(a) * 42, PIVOT.y + Math.sin(a) * 42);
    ctx.lineTo(PIVOT.x + Math.cos(a) * 50, PIVOT.y + Math.sin(a) * 50);
    ctx.stroke();
  }
  ctx.strokeStyle = '#e8862e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PIVOT.x + Math.cos(th) * 12, PIVOT.y + Math.sin(th) * 12);
  ctx.lineTo(PIVOT.x + Math.cos(th) * 56, PIVOT.y + Math.sin(th) * 56);
  ctx.stroke();
  ctx.fillStyle = '#464b52';
  ctx.beginPath();
  ctx.arc(PIVOT.x, PIVOT.y, 26, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8f979e';
  ctx.beginPath();
  ctx.arc(PIVOT.x, PIVOT.y, 9, 0, TAU);
  ctx.fill();

  // Support column under the cab (two stages, extends as the cab rises).
  const colX = Ex + 30;
  ctx.fillStyle = '#565d64';
  rr(colX - 10, APRON_Y - 96, 20, 96, 3);
  ctx.fill();
  ctx.fillStyle = '#8f979e';
  const upH = Math.max(4, APRON_Y - 92 - (floorY + 4));
  rr(colX - 7, floorY + 4, 14, upH, 2);
  ctx.fill();
  ctx.fillStyle = '#464b52';
  rr(colX - 16, APRON_Y - 8, 32, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#23262b';
  ctx.beginPath();
  ctx.arc(colX - 8, APRON_Y - 5, 5, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(colX + 8, APRON_Y - 5, 5, 0, TAU);
  ctx.fill();

  // Cab.
  const cabX = Ex - 6;
  const cabY = Ey - 56;
  ctx.fillStyle = '#d9dde1';
  rr(cabX, cabY, 104, 85, 8);
  ctx.fill();
  ctx.strokeStyle = '#9aa3ac';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#aeb6bd';
  rr(cabX + 2, Ey + 12, 100, 15, 4);
  ctx.fill();
  ctx.fillStyle = '#26333d';
  rr(cabX + 12, cabY + 12, 58, 30, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cabX + 18, cabY + 38);
  ctx.lineTo(cabX + 40, cabY + 14);
  ctx.stroke();

  // Orange bellows canopy: loose while travelling, squashed at the fuselage.
  const cf = Ex + 98;
  const topY = Ey - 50;
  const botY = Ey + 29;
  const loose = sealed ? 0 : 1;
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.moveTo(cf, topY);
  ctx.lineTo(cf + canopyD, topY + 3 * loose);
  ctx.quadraticCurveTo(cf + canopyD + 5 * loose, (topY + botY) / 2, cf + canopyD, botY - 4 * loose);
  ctx.lineTo(cf, botY + 6 * loose);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#b3641c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let k = 1; k <= 4; k++) {
    const px = cf + (canopyD * k) / 5;
    const sag = Math.sin((k / 5) * Math.PI) * 5 * loose;
    ctx.beginPath();
    ctx.moveTo(px, topY + 2 + sag * 0.4);
    ctx.lineTo(px, botY - 2 - sag * 0.4);
    ctx.stroke();
  }

  // Door lamp: red while approaching, green when sealed.
  ctx.fillStyle = '#565d64';
  rr(Ex + 72, Ey - 78, 24, 15, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(Ex + 84, Ey - 70, 6, 0, TAU);
  ctx.fillStyle = sealed ? '#2fae5f' : '#d43a2f';
  ctx.fill();
  if (sealed) {
    ctx.beginPath();
    ctx.arc(Ex + 84, Ey - 70, 12, 0, TAU);
    ctx.strokeStyle = 'rgba(47, 174, 95, 0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Labels that name the parts.
  txt('ROTUNDA', 150, 594, 11, '#3f4a55', 'center', 600, '0.18em');
  txt('DOOR 1L', 988, 308, 11, '#3f4a55', 'left', 600, '0.18em');
  ctx.strokeStyle = '#3f4a55';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(984, 304);
  ctx.lineTo(934, 310);
  ctx.stroke();
  ctx.fillStyle = '#3f4a55';
  ctx.beginPath();
  ctx.arc(934, 310, 2.5, 0, TAU);
  ctx.fill();

  // Readout, set from the same geometry as the drawing.
  extEl.textContent = `${String(Math.round(extend * 100)).padStart(3, '0')}%`;
  lvlEl.textContent = `${levelM.toFixed(1)} m`;
  stEl.textContent = sealed ? 'DOCKED' : extend > 0.02 ? 'EXTENDING' : 'STOWED';
  stEl.classList.toggle('green', sealed);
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
