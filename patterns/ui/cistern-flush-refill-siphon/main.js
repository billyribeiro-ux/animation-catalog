/**
 * Cistern flush-and-refill cycle, drawn in porcelain cutaway on a 2D canvas.
 *
 * Every frame is a pure function of the loop clock: the button dip, the flapper lift, the
 * tank and bowl levels, the float cup, the fill stream and the valve arm all read off one
 * timeline, so the gate's three captures land on the three named beats — press and swirl,
 * drain with the float down, refilled with the valve clicked off.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_MS = 1400; // capture 1: button held, flapper lifted, swirl at full strength
const STEP_MS = 2125; // capture 2: siphon draining, float dropped · capture 3: refilled, valve off
const LOOP_S = 7.4; // full cycle, then it stands and repeats
const PRESS_AT = 0.95; // button dips, push rod tilts, flapper starts lifting
const SWIRL_AT = 1.1; // bowl swirl ramps in
const DRAIN_AT = 1.45; // tank level starts falling
const DRAIN_LEN = 2.5; // tank full -> low
const SEAL_AT = 3.95; // flapper settles back on its seat
const FILL_AT = 4.15; // fill valve opens, stream on, float rises
const FILL_LEN = 1.4; // tank low -> full, then the valve clicks off
const BOWL_DRAIN_AT = 1.5; // bowl empties under the flush
const BOWL_DRAIN_LEN = 1.6;
const BOWL_FILL_AT = 4.35; // bowl refills to its trap waterline
const BOWL_FILL_LEN = 1.3;
const LOW = 0.12; // tank level left at the bottom of the drain
// -----------------------------------------------------------------------------------------------

const easeIO = (u) => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const C = {
  porcelain: '#fdfcf7',
  plate: '#ece5d4',
  cavity: '#f3efe2',
  outline: '#55606a',
  softLine: '#c9c2b0',
  hatch: 'rgba(122, 110, 88, 0.28)',
  copper: '#a85f33',
  copperD: '#7c421f',
  copperL: '#d99a5e',
  water: '#4a9cc4',
  waterD: '#2e6f95',
  surf: '#aad6e8',
  rubber: '#2b2f33',
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const levelEl = document.querySelector('[data-level]');
const barEl = document.querySelector('[data-bar]');
const stepEls = [...document.querySelectorAll('[data-step]')];

const M = {};
let W = 1;
let H = 1;

function layout() {
  const box = canvas.parentElement.getBoundingClientRect();
  W = Math.max(360, box.width);
  H = Math.max(300, box.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  M.cx = W * 0.5;
  M.cL = W * 0.28;
  M.cR = W * 0.72;
  M.cT = H * 0.085;
  M.cB = H * 0.635;
  M.lid = M.cT + H * 0.042;
  M.cavL = M.cL + 18;
  M.cavR = M.cR - 18;
  M.cavT = M.lid + 12;
  M.cavB = M.cB - 16;
  M.yFull = M.cavT + (M.cavB - M.cavT) * 0.22;
  M.yLow = M.cavT + (M.cavB - M.cavT) * 0.88;
  M.bx = W * 0.52;
  M.rimY = M.cB + H * 0.022;
  M.botY = H * 0.9;
  M.bw = W * 0.185;
  M.tubeX = M.cavL + 52;
  M.ovfX = M.cavR - 48;
}

// The whole cycle as a pure function of loop time.
function state(t) {
  const flap =
    t < PRESS_AT ? 0
    : t < PRESS_AT + 0.4 ? easeIO((t - PRESS_AT) / 0.4)
    : t < SEAL_AT ? 1
    : t < SEAL_AT + 0.35 ? 1 - easeIO((t - SEAL_AT) / 0.35)
    : 0;
  const btn =
    t < PRESS_AT ? 0
    : t < PRESS_AT + 0.13 ? easeIO((t - PRESS_AT) / 0.13)
    : t < PRESS_AT + 0.52 ? 1
    : t < PRESS_AT + 0.72 ? 1 - easeIO((t - PRESS_AT - 0.52) / 0.2)
    : 0;

  let tank = 1;
  if (t >= DRAIN_AT && t < DRAIN_AT + DRAIN_LEN) tank = 1 - (1 - LOW) * easeIO((t - DRAIN_AT) / DRAIN_LEN);
  else if (t >= DRAIN_AT + DRAIN_LEN && t < FILL_AT) tank = LOW;
  else if (t >= FILL_AT && t < FILL_AT + FILL_LEN) tank = LOW + (1 - LOW) * easeIO((t - FILL_AT) / FILL_LEN);

  let bowl = 1;
  if (t >= BOWL_DRAIN_AT && t < BOWL_DRAIN_AT + BOWL_DRAIN_LEN) bowl = 1 - 0.88 * easeIO((t - BOWL_DRAIN_AT) / BOWL_DRAIN_LEN);
  else if (t >= BOWL_DRAIN_AT + BOWL_DRAIN_LEN && t < BOWL_FILL_AT) bowl = 0.12;
  else if (t >= BOWL_FILL_AT && t < BOWL_FILL_AT + BOWL_FILL_LEN) bowl = 0.12 + 0.88 * easeIO((t - BOWL_FILL_AT) / BOWL_FILL_LEN);

  const swirl =
    t < SWIRL_AT ? 0
    : t < SWIRL_AT + 0.3 ? (t - SWIRL_AT) / 0.3
    : t < 2.7 ? 1
    : t < 3.1 ? 1 - (t - 2.7) / 0.4
    : 0;
  const stream = t >= FILL_AT && t < FILL_AT + FILL_LEN ? Math.min(1, (t - FILL_AT) / 0.12) : 0;
  const armOn = t >= FILL_AT - 0.05 && t < FILL_AT + FILL_LEN - 0.05;
  const draining = t >= SWIRL_AT && t < SEAL_AT; // water falls into the bowl from the first swirl
  const word =
    t < PRESS_AT ? 'STANDING'
    : t < DRAIN_AT ? 'FLUSHING'
    : t < SEAL_AT ? 'DRAINING'
    : t < FILL_AT ? 'SEALING'
    : t < FILL_AT + FILL_LEN ? 'REFILLING'
    : 'STANDING';
  const phase = word === 'STANDING' ? 3 : word === 'FLUSHING' ? 0 : word === 'REFILLING' ? 2 : 1;
  return { flap, btn, tank, bowl, swirl, stream, armOn, draining, word, phase };
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), r);
}

function copperTube(x, y0, y1, w) {
  ctx.fillStyle = C.copper;
  ctx.fillRect(x - w / 2, y0, w, y1 - y0);
  ctx.fillStyle = C.copperL;
  ctx.fillRect(x - w / 2 + 2, y0, 3, y1 - y0);
  ctx.strokeStyle = C.copperD;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - w / 2, y0, w, y1 - y0);
}

function draw(t) {
  const s = state(t);
  ctx.clearRect(0, 0, W, H);

  // Drawing plate behind the machine.
  roundRect(W * 0.14, H * 0.05, W * 0.84, H * 0.9, 18);
  ctx.fillStyle = C.plate;
  ctx.fill();

  const { cx, cL, cR, cT, cB, lid, cavL, cavR, cavT, cavB, yFull, yLow, bx, rimY, botY, bw, tubeX, ovfX } = M;
  const surfY = yFull + (yLow - yFull) * (1 - s.tank);

  // Floor shadow under the bowl.
  ctx.fillStyle = 'rgba(60, 55, 40, 0.16)';
  ctx.beginPath();
  ctx.ellipse(bx, botY + 16, bw * 1.15, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- Cistern body: outer porcelain, hatched cut wall, inner cavity -------------------------
  roundRect(cL, cT, cR - cL, cB - cT, 26);
  ctx.fillStyle = C.porcelain;
  ctx.fill();
  ctx.save();
  roundRect(cL, cT, cR - cL, cB - cT, 26);
  ctx.clip();
  // hatching on the cut wall band
  ctx.save();
  ctx.beginPath();
  roundRect(cL, cT, cR - cL, cB - cT, 26);
  roundRect(cavL, cavT, cavR - cavL, cavB - cavT, 14);
  ctx.clip('evenodd');
  ctx.strokeStyle = C.hatch;
  ctx.lineWidth = 1;
  for (let x = cL - (cB - cT); x < cR; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, cB);
    ctx.lineTo(x + (cB - cT), cT);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
  roundRect(cL, cT, cR - cL, cB - cT, 26);
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Lid band and flush button.
  ctx.fillStyle = C.porcelain;
  roundRect(cL, cT, cR - cL, lid - cT, 12);
  ctx.fill();
  ctx.strokeStyle = C.softLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cL + 6, lid);
  ctx.lineTo(cR - 6, lid);
  ctx.stroke();
  const btnDip = s.btn * 7;
  ctx.fillStyle = '#dfe4e6';
  roundRect(cx - 33, cT - 14 + btnDip, 66, 15, 7);
  ctx.fill();
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  roundRect(cx - 27, cT - 11 + btnDip, 54, 4, 2);
  ctx.fill();

  // Cavity ground (air above the water).
  roundRect(cavL, cavT, cavR - cavL, cavB - cavT, 14);
  ctx.fillStyle = C.cavity;
  ctx.fill();

  // --- Tank water -----------------------------------------------------------------------------
  ctx.save();
  roundRect(cavL, cavT, cavR - cavL, cavB - cavT, 14);
  ctx.clip();
  ctx.fillStyle = C.water;
  ctx.globalAlpha = 0.92;
  ctx.fillRect(cavL, surfY, cavR - cavL, cavB - surfY);
  ctx.globalAlpha = 1;
  // surface band, with a dip toward the outlet while the siphon pulls
  ctx.strokeStyle = C.surf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (s.draining) {
    const dip = 7 * s.flap * Math.min(1, (surfY - yFull) / 40 + 0.35);
    ctx.moveTo(cavL, surfY);
    ctx.quadraticCurveTo(cx - 40, surfY + 2, cx, surfY + dip);
    ctx.quadraticCurveTo(cx + 40, surfY + 2, cavR, surfY);
  } else if (s.stream > 0) {
    ctx.moveTo(cavL, surfY);
    for (let x = cavL; x <= cavR; x += 14) {
      ctx.lineTo(x, surfY + Math.sin(x * 0.06 + t * 9) * 1.6 * s.stream);
    }
  } else {
    ctx.moveTo(cavL, surfY);
    ctx.lineTo(cavR, surfY);
  }
  ctx.stroke();
  // tank vortex late in the drain
  if (s.draining && s.tank < 0.45) {
    const k = (0.45 - s.tank) / 0.45;
    ctx.strokeStyle = C.waterD;
    ctx.globalAlpha = 0.75 * k;
    for (const r of [15, 9]) {
      ctx.beginPath();
      ctx.ellipse(cx + Math.sin(t * 8) * 2, cavB - 26, r, r * 0.45, Math.sin(t * 6) * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Dashed waterline reference at the full mark.
  ctx.strokeStyle = 'rgba(60, 90, 110, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(cavL + 4, yFull);
  ctx.lineTo(cavR - 4, yFull);
  ctx.stroke();
  ctx.setLineDash([]);

  // --- Fill valve: copper tube, float cup, spout and stream ----------------------------------
  copperTube(tubeX, cavT + 4, cavB, 20);
  copperTube(ovfX, cavT + 26, cavB, 15);
  // float cup rides on the surface
  const cupY = Math.min(cavB - 30, surfY + 2);
  ctx.fillStyle = '#c8cdc9';
  roundRect(tubeX - 22, cupY, 44, 46, 6);
  ctx.fill();
  ctx.strokeStyle = '#6d7470';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(tubeX - 16, cupY + 6, 5, 34);
  // spout elbow + valve arm
  ctx.fillStyle = C.copper;
  roundRect(tubeX + 8, cavT + 12, 26, 12, 5);
  ctx.fill();
  ctx.strokeStyle = C.copperD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.translate(tubeX + 2, cavT + 8);
  ctx.rotate(s.armOn ? 0.55 : 0);
  ctx.strokeStyle = C.copperD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(18, -14);
  ctx.stroke();
  ctx.fillStyle = C.copperL;
  ctx.beginPath();
  ctx.arc(18, -14, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (s.stream > 0) {
    const sway = Math.sin(t * 22) * 2;
    ctx.strokeStyle = '#6db6d8';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.9 * s.stream;
    ctx.beginPath();
    ctx.moveTo(tubeX + 32, cavT + 22);
    ctx.lineTo(tubeX + 32 + sway, surfY);
    ctx.stroke();
    ctx.strokeStyle = '#c4e2f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tubeX + 32, cavT + 22);
    ctx.lineTo(tubeX + 32 + sway, surfY);
    ctx.stroke();
    // splash + ripples where the stream lands
    ctx.strokeStyle = '#d9eef6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tubeX + 32 + sway, surfY, 7, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    const ph = (t * 1.6) % 1;
    ctx.globalAlpha = (1 - ph) * 0.5 * s.stream;
    ctx.beginPath();
    ctx.ellipse(tubeX + 32, surfY, 8 + ph * 26, (8 + ph * 26) * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // --- Flapper, seat and push rod -------------------------------------------------------------
  const hingeX = cx - 30;
  const seatY = cavB - 22;
  // throat well down to the flue
  ctx.fillStyle = '#d9d2c0';
  ctx.fillRect(cx - 26, seatY, 52, cavB - seatY);
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 26, seatY, 52, cavB - seatY);
  // seat ring
  ctx.fillStyle = '#c3bcc8';
  ctx.beginPath();
  ctx.ellipse(cx, seatY, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.outline;
  ctx.stroke();
  // push rod from the button
  const rot = s.flap * 0.96;
  const tabX = hingeX + 56 * Math.cos(-rot) - Math.sin(-rot) * 2;
  const tabY = seatY - 4 + 56 * Math.sin(-rot);
  ctx.strokeStyle = '#8b939b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, lid + 4);
  ctx.lineTo(tabX, tabY - 6);
  ctx.stroke();
  // flapper disc on its hinge
  ctx.save();
  ctx.translate(hingeX, seatY - 4);
  ctx.rotate(-rot);
  ctx.fillStyle = C.rubber;
  roundRect(0, -8, 62, 16, 8);
  ctx.fill();
  ctx.strokeStyle = '#17191b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#3d4247';
  ctx.beginPath();
  ctx.arc(54, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // hinge pin
  ctx.fillStyle = '#8b939b';
  ctx.beginPath();
  ctx.arc(hingeX, seatY - 4, 4, 0, Math.PI * 2);
  ctx.fill();

  // --- Flue down to the bowl, with falling streaks while flushing ------------------------------
  ctx.fillStyle = '#e7e1d0';
  ctx.fillRect(cx - 26, cB - 2, 52, rimY - cB + 4);
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 26, cB - 2, 52, rimY - cB + 4);
  if (s.draining) {
    ctx.strokeStyle = C.waterD;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.75;
    for (let k = 0; k < 3; k++) {
      const yy = cB + (((t * 260 + k * 14) % (rimY - cB)));
      ctx.beginPath();
      ctx.moveTo(cx - 16 + k * 14, yy);
      ctx.lineTo(cx - 16 + k * 14, yy + 10);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // --- Bowl in section --------------------------------------------------------------------------
  const dh = botY - rimY;
  const inner = new Path2D();
  inner.moveTo(bx - bw + 16, rimY);
  inner.bezierCurveTo(bx - bw + 16, rimY + dh * 0.62, bx - bw * 0.4, botY - 16, bx, botY - 16);
  inner.bezierCurveTo(bx + bw * 0.4, botY - 16, bx + bw - 16, rimY + dh * 0.62, bx + bw - 16, rimY);
  // porcelain
  const outer = new Path2D();
  outer.moveTo(bx - bw, rimY);
  outer.bezierCurveTo(bx - bw, rimY + dh * 0.62, bx - bw * 0.44, botY, bx, botY);
  outer.bezierCurveTo(bx + bw * 0.44, botY, bx + bw, rimY + dh * 0.62, bx + bw, rimY);
  ctx.fillStyle = C.porcelain;
  ctx.fill(outer);
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 2.5;
  ctx.stroke(outer);
  // cavity of the bowl
  ctx.save();
  ctx.clip(inner);
  ctx.fillStyle = C.cavity;
  ctx.fill(inner);
  const yB = rimY + dh * (0.36 + (1 - s.bowl) * 0.5);
  ctx.fillStyle = C.water;
  ctx.globalAlpha = 0.92;
  ctx.fillRect(bx - bw, yB, bw * 2, botY - yB);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = C.surf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx - bw + 16, yB);
  ctx.lineTo(bx + bw - 16, yB);
  ctx.stroke();
  // swirl: rotating arcs + foam with held cores
  if (s.swirl > 0) {
    const a = s.swirl;
    const scy = rimY + dh * 0.55;
    ctx.globalAlpha = 0.65 * a;
    ctx.strokeStyle = C.waterD;
    for (let k = 0; k < 3; k++) {
      const r = 34 + k * 19;
      const a0 = t * (5.2 - k * 0.9) + k * 2.1;
      ctx.lineWidth = 5 - k;
      ctx.beginPath();
      ctx.arc(bx, scy, r, a0, a0 + 1.9);
      ctx.stroke();
    }
    ctx.globalAlpha = a;
    for (let k = 0; k < 6; k++) {
      const ang = t * 5.5 + k * 1.05;
      const fx = bx + Math.cos(ang) * 62;
      const fy = scy + Math.sin(ang) * 30;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(fx, fy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // vortex funnel over the drain late in the flush
  if (s.swirl > 0 && s.bowl < 0.5) {
    const k = (0.5 - s.bowl) / 0.5;
    ctx.strokeStyle = C.waterD;
    ctx.globalAlpha = 0.7 * k * s.swirl;
    for (const r of [11, 7, 4]) {
      ctx.beginPath();
      ctx.ellipse(bx + 8, botY - 26, r, r * 0.42, Math.sin(t * 9) * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // refill ripples
  if (t >= BOWL_FILL_AT && t < BOWL_FILL_AT + BOWL_FILL_LEN + 0.1) {
    const k = clamp01((t - BOWL_FILL_AT) / 0.2);
    const ph = (t * 1.7) % 1;
    ctx.globalAlpha = (1 - ph) * 0.55 * k;
    ctx.strokeStyle = '#d9eef6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(bx, yB, 10 + ph * 34, (10 + ph * 34) * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // --- Readouts (HTML chips) follow the same state ---------------------------------------------
  const pct = `${Math.round(s.tank * 100)}%`;
  if (stateEl.textContent !== s.word) stateEl.textContent = s.word;
  if (levelEl.textContent !== pct) levelEl.textContent = pct;
  barEl.style.width = `${Math.round(s.tank * 100)}%`;
  stepEls.forEach((el, i) => el.classList.toggle('on', i === s.phase));
}

let clock0 = null;
document.fonts.ready.then(() => {
  clock0 = performance.now();
});

new ResizeObserver(layout).observe(canvas.parentElement);
layout();
draw(0);

function frame(now) {
  const t = clock0 === null ? 0 : ((now - clock0) / 1000) % LOOP_S;
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
