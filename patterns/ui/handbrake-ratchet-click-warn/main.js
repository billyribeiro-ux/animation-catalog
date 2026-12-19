/**
 * Handbrake on a hill: drag the lever up and the pawl walks a five-notch ratchet, drawn in
 * cutaway beside the lever; at the fifth notch the red P lamp flares on the dash cluster.
 *
 * The gate presses the pill under the grip and drags up: the pull is quantised to notches
 * (a ratchet holds where it is put, and it still holds after release), so the three captures
 * read as resting -> mid-ratchet -> parked with the lamp lit. A quick click without dragging
 * drops the lever back down for a person.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_PX = 280; // pointer travel from the pill to a full pull
const NOTCHES = 5; // teeth on the ratchet
const REST_DEG = 22; // lever angle off horizontal, at rest
const FULL_DEG = 66; // lever angle at the fifth notch
const SNAP_RATE = 14; // how fast the lever snaps to the next notch
const PIVOT = [0.578, 0.842]; // pivot point, fractions of the stage
const ARM_LEN = 0.41; // lever length, fraction of stage height
// -----------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const D2R = Math.PI / 180;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const zone = document.querySelector('[data-zone]');
const lampEl = document.querySelector('[data-lamp]');
const lampStateEl = document.querySelector('[data-lampstate]');
const notchEl = document.querySelector('[data-notch]');
const brakeEl = document.querySelector('[data-brake]');

let W = 1;
let H = 1;
const M = {};

function layout() {
  const box = canvas.parentElement.getBoundingClientRect();
  W = Math.max(400, box.width);
  H = Math.max(300, box.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  M.px = W * PIVOT[0];
  M.py = H * PIVOT[1];
  M.arm = H * ARM_LEN;
  M.conL = W * 0.5;
  M.conR = W * 0.672;
  M.conT = M.py + 6;
  M.conB = H * 0.96;
  M.cardL = W * 0.359;
  M.cardR = W * 0.547;
  M.cardT = H * 0.445;
  M.cardB = H * 0.815;
  M.rackX = M.cardR - 80;
  M.rackB = M.cardB - 27;
  // tooth pitch kept short so the pawl can hold one rigid length over the whole travel
  M.pitch = (M.cardB - M.cardT) * 0.129;
  M.rackT = M.rackB - 30 - (NOTCHES - 1) * M.pitch; // bar ends just past the top tooth
  M.anchor = [M.rackX - 62, M.cardT + 28]; // fixed bracket the pawl spring hangs from
  // pawl: one rigid length; its arc is pinned so the seated tip reaches the fifth notch in-card
  const tipX = M.rackX - 12;
  const tipTopY = M.rackB - 10 - (NOTCHES - 1) * M.pitch - 6;
  const reachX = tipX - (M.cardL + 12);
  const reachY = tipTopY - (M.cardT + 30);
  M.pawlLen = Math.hypot(reachX, reachY);
  M.pawlA0 = 24 * D2R; // arm angle off vertical, at rest
  M.pawlA1 = Math.atan2(reachX, reachY); // arm angle at the fifth notch
  // park the pull pill just under the grip at rest
  const a = REST_DEG * D2R;
  M.gripRest = [M.px + M.arm * Math.cos(a), M.py - M.arm * Math.sin(a)];
  zone.style.left = `${Math.round(M.gripRest[0] - 64)}px`;
  zone.style.top = `${Math.round(M.gripRest[1] + 48)}px`;
}

// pointer state
let targetPull = 0;
let dispPull = 0;
let down = false;
let startY = 0;
let moved = 0;

zone.addEventListener('pointerdown', (e) => {
  down = true;
  moved = 0;
  startY = e.clientY;
  zone.classList.add('grabbed');
  zone.setPointerCapture(e.pointerId);
});
zone.addEventListener('pointermove', (e) => {
  if (!down) return;
  moved = Math.max(moved, Math.abs(startY - e.clientY));
  targetPull = clamp01((startY - e.clientY) / DRAG_PX);
});
const release = (e) => {
  if (!down) return;
  down = false;
  zone.classList.remove('grabbed');
  if (moved < 6) targetPull = 0; // a quick click drops the lever; a drag holds, ratchet-style
};
zone.addEventListener('pointerup', release);
zone.addEventListener('pointercancel', release);

const C = {
  bg: '#17130f',
  band: '#120e0b',
  floor: '#100d0a',
  panel: '#131009',
  panelEdge: '#3a332c',
  leather: '#8a5a32',
  leatherD: '#6e4526',
  silver: '#b9bec6',
  silverD: '#8f969f',
  chrome: '#e2e6ea',
  red: '#e5352b',
};

function draw() {
  ctx.clearRect(0, 0, W, H);
  const { px, py, arm, conL, conR, conT, conB, cardL, cardR, cardT, cardB, rackX, rackT, rackB, pitch, anchor } = M;
  const notch = Math.round(dispPull * NOTCHES);

  // dash band above, floor band below
  ctx.fillStyle = C.band;
  ctx.fillRect(0, 0, W, H * 0.16);
  ctx.fillStyle = C.floor;
  ctx.fillRect(0, H * 0.955, W, H * 0.045);

  const a = (REST_DEG + dispPull * (FULL_DEG - REST_DEG)) * D2R;
  const dir = [Math.cos(a), -Math.sin(a)];
  const nor = [-dir[1], -dir[0]]; // points up-left of the arm
  const grip = [px + dir[0] * arm, py + dir[1] * arm];

  // --- ratchet cutaway card -------------------------------------------------------------------
  ctx.fillStyle = C.panel;
  ctx.beginPath();
  ctx.roundRect(cardL, cardT, cardR - cardL, cardB - cardT, 16);
  ctx.fill();
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // rack bar with five notch teeth
  ctx.fillStyle = '#4a4238';
  ctx.beginPath();
  ctx.roundRect(rackX, rackT, 26, rackB - rackT, 5);
  ctx.fill();
  ctx.strokeStyle = '#5c5346';
  ctx.stroke();
  for (let n = 0; n < NOTCHES; n++) {
    const ny = rackB - 10 - n * pitch;
    const held = dispPull * NOTCHES >= n + 0.9; // teeth the pawl has walked past
    ctx.fillStyle = held ? '#2b241c' : '#6b5f4f';
    ctx.beginPath();
    ctx.moveTo(rackX, ny);
    ctx.lineTo(rackX - 18, ny - 6);
    ctx.lineTo(rackX, ny - 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8d7f6f';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // pawl: the tip seats notch by notch (a ratchet holds where it is put) while the stud rides a
  // small arc up the card; the arm is one rigid length and the spring stretches from its bracket
  const seat = Math.max(0, notch - 1);
  const th = M.pawlA0 + (M.pawlA1 - M.pawlA0) * (seat / (NOTCHES - 1));
  const tip = [rackX - 12, rackB - 10 - seat * pitch - 6];
  const stud = [tip[0] - M.pawlLen * Math.sin(th), tip[1] - M.pawlLen * Math.cos(th)];
  // spring from the fixed bracket to the riding stud
  ctx.strokeStyle = '#8d7f6f';
  ctx.lineWidth = 2;
  const slen = Math.hypot(stud[0] - anchor[0], stud[1] - anchor[1]);
  const sux = (stud[0] - anchor[0]) / slen;
  const suy = (stud[1] - anchor[1]) / slen;
  const coils = Math.max(4, Math.round(slen / 16));
  ctx.beginPath();
  ctx.moveTo(anchor[0], anchor[1]);
  for (let k = 1; k < coils; k++) {
    const f = k / coils;
    const s = k % 2 ? 6 : -6;
    ctx.lineTo(anchor[0] + sux * slen * f - suy * s, anchor[1] + suy * slen * f + sux * s);
  }
  ctx.lineTo(stud[0], stud[1]);
  ctx.stroke();
  // mount nub for the fixed spring end
  ctx.fillStyle = '#3a332c';
  ctx.beginPath();
  ctx.roundRect(anchor[0] - 7, anchor[1] - 4, 14, 8, 3);
  ctx.fill();
  // pawl arm, one length in every still
  ctx.strokeStyle = C.silver;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(stud[0], stud[1]);
  ctx.lineTo(tip[0], tip[1]);
  ctx.stroke();
  ctx.fillStyle = C.chrome;
  ctx.beginPath();
  ctx.arc(tip[0], tip[1], 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.silverD;
  ctx.beginPath();
  ctx.arc(stud[0], stud[1], 6, 0, Math.PI * 2);
  ctx.fill();
  // leader from the card to the console where the mechanism lives
  ctx.strokeStyle = 'rgba(156, 143, 128, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo((cardL + cardR) / 2, cardB);
  ctx.lineTo(conL + 30, conT + 8);
  ctx.stroke();
  ctx.setLineDash([]);

  // --- console ---------------------------------------------------------------------------------
  ctx.fillStyle = '#241d16';
  ctx.beginPath();
  ctx.roundRect(conL, conT, conR - conL, conB - conT, 14);
  ctx.fill();
  ctx.strokeStyle = '#38302a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(conL + 6, conT + 4, conR - conL - 12, 3);
  // stitch dashes along the console top
  ctx.strokeStyle = '#4d4033';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 7]);
  ctx.beginPath();
  ctx.moveTo(conL + 12, conT + 14);
  ctx.lineTo(conR - 12, conT + 14);
  ctx.stroke();
  ctx.setLineDash([]);

  // --- leather gaiter --------------------------------------------------------------------------
  const g0 = [px + dir[0] * 24 - nor[0] * 17, py + dir[1] * 24 - nor[1] * 17];
  const g1 = [px + dir[0] * 24 + nor[0] * 17, py + dir[1] * 24 + nor[1] * 17];
  ctx.fillStyle = C.leather;
  ctx.beginPath();
  ctx.moveTo(g0[0], g0[1]);
  ctx.lineTo(g1[0], g1[1]);
  ctx.lineTo(conL + (conR - conL) * 0.72, conT + 16);
  ctx.lineTo(conL + (conR - conL) * 0.28, conT + 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.leatherD;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  for (let k = 1; k <= 3; k++) {
    const fx = g0[0] + ((conL + (conR - conL) * 0.28 - g0[0]) * k) / 4;
    const fy = g0[1] + ((conT + 16 - g0[1]) * k) / 4;
    const fx2 = g1[0] + ((conL + (conR - conL) * 0.72 - g1[0]) * k) / 4;
    const fy2 = g1[1] + ((conT + 16 - g1[1]) * k) / 4;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx2, fy2);
    ctx.stroke();
  }

  // --- worn silver lever arm -------------------------------------------------------------------
  const base = [px, py];
  const end = [px + dir[0] * (arm - 16), py + dir[1] * (arm - 16)];
  const grad = ctx.createLinearGradient(base[0], base[1], end[0], end[1]);
  grad.addColorStop(0, '#cdd2d8');
  grad.addColorStop(0.55, C.silver);
  grad.addColorStop(1, C.silverD);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(base[0], base[1]);
  ctx.lineTo(end[0], end[1]);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70, 76, 84, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(base[0], base[1]);
  ctx.lineTo(end[0], end[1]);
  ctx.stroke();
  // wear scratches along the arm
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  for (const [f0, f1, off] of [[0.18, 0.34, -6], [0.42, 0.6, 5], [0.66, 0.8, -3]]) {
    ctx.beginPath();
    ctx.moveTo(base[0] + dir[0] * arm * f0 + nor[0] * off, base[1] + dir[1] * arm * f0 + nor[1] * off);
    ctx.lineTo(base[0] + dir[0] * arm * f1 + nor[0] * off * 0.6, base[1] + dir[1] * arm * f1 + nor[1] * off * 0.6);
    ctx.stroke();
  }
  // pivot bolt
  ctx.fillStyle = C.chrome;
  ctx.beginPath();
  ctx.arc(px, py, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.silverD;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = C.silverD;
  ctx.beginPath();
  ctx.arc(px, py, 4, 0, Math.PI * 2);
  ctx.fill();

  // --- grip with chrome release button -----------------------------------------------------------
  const gc = [grip[0] + dir[0] * 30, grip[1] + dir[1] * 30];
  const gA = Math.atan2(dir[1], dir[0]);
  ctx.save();
  ctx.translate(gc[0], gc[1]);
  ctx.rotate(gA);
  ctx.fillStyle = '#26221e';
  ctx.beginPath();
  ctx.roundRect(-52, -19, 104, 38, 19);
  ctx.fill();
  ctx.strokeStyle = '#3f382f';
  ctx.lineWidth = 2;
  ctx.stroke();
  // finger grooves
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 3;
  for (const gx of [-24, -4, 16]) {
    ctx.beginPath();
    ctx.moveTo(gx, -16);
    ctx.lineTo(gx, -6);
    ctx.stroke();
  }
  ctx.restore();
  // chrome button on top of the grip
  const btn = [gc[0] + dir[0] * 34 + nor[0] * 17, gc[1] + dir[1] * 34 + nor[1] * 17];
  ctx.save();
  ctx.translate(btn[0], btn[1]);
  ctx.rotate(gA);
  ctx.fillStyle = C.chrome;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9aa1aa';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(-3, -3, 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- readouts follow the drawn state -----------------------------------------------------------
  const on = notch === NOTCHES;
  lampEl.classList.toggle('on', on);
  const lsText = on ? 'ON — HILL HOLD' : notch > 0 ? `DRAGGING ${notch}` : 'OFF';
  if (lampStateEl.textContent !== lsText) lampStateEl.textContent = lsText;
  lampStateEl.classList.toggle('on', on);
  const nText = `${notch} / ${NOTCHES}`;
  if (notchEl.textContent !== nText) notchEl.textContent = nText;
  const bText = on ? 'PARKED' : notch > 0 ? 'HOLDING' : 'OFF';
  if (brakeEl.textContent !== bText) brakeEl.textContent = bText;
}

new ResizeObserver(layout).observe(canvas.parentElement);
layout();
draw();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const goal = Math.round(targetPull * NOTCHES) / NOTCHES;
  const diff = goal - dispPull;
  if (Math.abs(diff) < 0.0015) dispPull = goal;
  else dispPull += diff * (1 - Math.exp(-dt * SNAP_RATE));
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
