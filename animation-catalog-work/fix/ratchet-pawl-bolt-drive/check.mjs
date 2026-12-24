/**
 * Pointer-driven socket ratchet. The handle's angle chases the pointer around the fixed
 * ratchet head. A stroke that turns counterclockwise on screen is the power stroke: the
 * pawl stays seated and the hex bolt turns with the handle, one click per tooth pitch.
 * The return stroke lifts the pawl, which chatters over the teeth while the bolt holds.
 * The bolt starts most of the way out of its thread, so a short run of strokes winds it
 * off the socket: it spins free and settles loose beside the head.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 12;                        // how hard the handle chases the pointer (per second)
const HEAD_POS = [881, 396];              // head centre, design px
const HEAD_R = 166;                       // knurled head radius, design px
const HANDLE_LEN = 371;                   // handle length beyond the head rim, design px
const TOOTH = (Math.PI * 2) / 72;         // bolt radians per pawl click (72-tooth ring)
const REST_ANGLE = (160 * Math.PI) / 180; // handle angle before the pointer arrives
const ARC_SPAN = [2.653, 3.281];          // dashed swing guide, radians (152 deg..188 deg)
const START_TURNS = 0.93;                 // the bolt begins most of the way out of its thread
const OFF_AT = 0.965;                     // turns at which the bolt spins off the socket
const OFF_FLIGHT = 0.28;                  // seconds the spun-off bolt takes to settle beside the head
const OFF_REST = [HEAD_POS[0] + HEAD_R + 92, HEAD_POS[1] + 44]; // where the loose bolt lands
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clicksEl = document.querySelector('[data-clicks]');
const turnsEl = document.querySelector('[data-turns]');
const pawlEl = document.querySelector('[data-pawl]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let unit = 1;
let DW = 1280;
let DH = 720;
let spot = null;
let headGrad = null;

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  unit = Math.max(0.7, Math.min(1.35, Math.min(w / 1280, h / 720)));
  DW = w / unit;
  DH = h / unit;
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, 0, 0);
  spot = ctx.createRadialGradient(HEAD_POS[0], HEAD_POS[1], 0, HEAD_POS[0], HEAD_POS[1], Math.max(DW, DH) * 0.62);
  spot.addColorStop(0, 'rgba(64, 76, 92, 0.55)');
  spot.addColorStop(0.55, 'rgba(36, 43, 53, 0.16)');
  spot.addColorStop(1, 'rgba(13, 16, 20, 0)');
  headGrad = ctx.createRadialGradient(-56, -66, 20, 0, 0, HEAD_R);
  headGrad.addColorStop(0, '#5d6774');
  headGrad.addColorStop(0.62, '#3a424d');
  headGrad.addColorStop(1, '#242b34');
}

let targetAngle = REST_ANGLE;
let angle = REST_ANGLE;
let boltAngle = START_TURNS * Math.PI * 2;
let wound = boltAngle;
let clicks = 0;
let clickAcc = 0;
let pawl = 0;
let pawlTarget = 0;
let chatter = 0;
let flashAt = -10;
let spunOff = false;
let offT = 0;
let sceneT = 0;
let last = 0;

function aim(cx, cy) {
  const dx = cx / unit - HEAD_POS[0];
  const dy = cy / unit - HEAD_POS[1];
  if (dx * dx + dy * dy > 1600) targetAngle = Math.atan2(dy, dx);
}
window.addEventListener('pointermove', (e) => aim(e.clientX, e.clientY));
window.addEventListener('mousemove', (e) => aim(e.clientX, e.clientY));

function wrap(d) {
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function drawBoltFace(HR) {
  // hex faces, rotation notch and centre cap, drawn in the current transform
  for (let f = 0; f < 6; f++) {
    const a0 = (f / 6) * Math.PI * 2 + Math.PI / 6;
    const a1 = a0 + Math.PI / 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a0) * HR, Math.sin(a0) * HR);
    ctx.lineTo(Math.cos(a1) * HR, Math.sin(a1) * HR);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = f % 2 ? '#7a848f' : '#5f6975';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(HR * 0.8, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#d8e0e8';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, HR * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#20262e';
  ctx.fill();
}

function draw(now) {
  const R = HEAD_R;
  const HL = HANDLE_LEN;

  ctx.fillStyle = '#0d1014';
  ctx.fillRect(0, 0, DW, DH);
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, DW, DH);

  // swing guide arc
  ctx.beginPath();
  ctx.arc(HEAD_POS[0], HEAD_POS[1], R + HL, ARC_SPAN[0], ARC_SPAN[1]);
  ctx.setLineDash([2, 10]);
  ctx.strokeStyle = 'rgba(186, 197, 212, 0.26)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);

  // click flash: an expanding amber arc off the head rim
  const fl = now - flashAt;
  if (fl >= 0 && fl < 0.42) {
    const k = fl / 0.42;
    ctx.beginPath();
    ctx.arc(HEAD_POS[0], HEAD_POS[1], R + 26 + 60 * k, angle - 0.3, angle + 0.3);
    ctx.strokeStyle = `rgba(255, 180, 84, ${0.65 * (1 - k)})`;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  // handle, root tucked under the head
  ctx.save();
  ctx.translate(HEAD_POS[0], HEAD_POS[1]);
  ctx.rotate(angle);
  const root = R - 10;
  const bar = ctx.createLinearGradient(0, -15, 0, 15);
  bar.addColorStop(0, '#39414d');
  bar.addColorStop(0.45, '#d0d8e2');
  bar.addColorStop(0.6, '#b6bfca');
  bar.addColorStop(1, '#2b323c');
  ctx.beginPath();
  ctx.moveTo(root, -15);
  ctx.lineTo(root + HL, -7.5);
  ctx.lineTo(root + HL, 7.5);
  ctx.lineTo(root, 15);
  ctx.closePath();
  ctx.fillStyle = bar;
  ctx.fill();
  ctx.fillStyle = 'rgba(23, 28, 36, 0.85)';
  for (let i = 0; i < 4; i++) ctx.fillRect(root + 24 + i * 15, -14, 5, 28);
  ctx.beginPath();
  ctx.arc(root + HL - 26, 0, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1014';
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 20, 26, 0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // head: knurled rim, disc, direction switch
  ctx.save();
  ctx.translate(HEAD_POS[0], HEAD_POS[1]);
  ctx.strokeStyle = '#525d6b';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.moveTo(c * (R + 2), s * (R + 2));
    ctx.lineTo(c * (R + 11), s * (R + 11));
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R + 2, 0, Math.PI * 2);
  ctx.fillStyle = headGrad;
  ctx.fill();
  ctx.save();
  ctx.rotate((-55 * Math.PI) / 180);
  ctx.fillStyle = '#171c23';
  ctx.beginPath();
  ctx.roundRect(R - 16, -9, 34, 18, 8);
  ctx.fill();
  ctx.strokeStyle = '#0e1218';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(10, 13, 17, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // pawl lever at the handle root: lies flat when winding, stands and chatters when riding
  const wob = Math.sin(now * 42) * chatter * 0.5;
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(R - 20, 0);
  ctx.rotate(-(0.62 * pawl + wob));
  ctx.fillStyle = '#d7dee6';
  ctx.beginPath();
  ctx.roundRect(-8, -32, 16, 36, 6);
  ctx.fill();
  ctx.strokeStyle = '#1a2029';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#20262e';
  ctx.fill();
  ctx.restore();

  // the bolt: washer well, then the hex bolt itself — it lifts out of its thread as the
  // count nears the end, and at the end it spins off, leaving the socket empty
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = '#1b2129';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.46, 0, Math.PI * 2);
  ctx.fillStyle = spunOff ? '#151b23' : '#39414c';
  ctx.fill();
  if (spunOff) {
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(96, 106, 118, 0.4)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(96, 106, 118, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1014';
    ctx.fill();
  } else {
    const turns = wound / (Math.PI * 2);
    const lift = Math.max(0, Math.min(1, (turns - START_TURNS) / (OFF_AT - START_TURNS)));
    if (lift > 0.02) {
      // the bolt backing out of its thread: a gap shadow opens under its lower edge
      ctx.beginPath();
      ctx.ellipse(6 * lift, 7 * lift, R * 0.5, R * 0.46, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(7, 10, 14, ${0.6 * lift})`;
      ctx.fill();
    }
    ctx.save();
    ctx.translate(-5 * lift, -6 * lift);
    ctx.rotate(boltAngle);
    drawBoltFace(R * 0.36);
    ctx.restore();
  }
  if (!spunOff) {
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.74, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 180, 84, 0.15)';
    ctx.lineWidth = 4;
    ctx.stroke();
    const swept = wound % (Math.PI * 2);
    if (swept > 0.01) {
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.74, 0, -swept, true);
      ctx.strokeStyle = 'rgba(255, 180, 84, 0.85)';
      ctx.stroke();
    }
  }
  ctx.restore();

  // the spun-off bolt, loose beside its head
  if (spunOff) {
    const k = Math.max(0, Math.min(1, (now - offT) / OFF_FLIGHT));
    const e = 1 - Math.pow(1 - k, 3);
    const hop = Math.sin(k * Math.PI) * 30;
    const bx = HEAD_POS[0] + (OFF_REST[0] - HEAD_POS[0]) * e;
    const by = HEAD_POS[1] + (OFF_REST[1] - HEAD_POS[1]) * e - hop;
    ctx.beginPath();
    ctx.ellipse(OFF_REST[0] + 8, OFF_REST[1] + 40, 60, 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(4, 6, 9, ${0.55 * e})`;
    ctx.fill();
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(boltAngle + e * Math.PI * 1.5);
    drawBoltFace(R * 0.36);
    ctx.restore();
  }

  const cStr = String(clicks).padStart(2, '0');
  if (clicksEl.textContent !== cStr) clicksEl.textContent = cStr;
  const tStr = (wound / (Math.PI * 2)).toFixed(2);
  if (turnsEl.textContent !== tStr) turnsEl.textContent = tStr;
  const pStr = spunOff ? 'bolt spun off' : pawl > 0.5 ? 'pawl riding · free spin' : 'pawl seated';
  if (pawlEl.textContent !== pStr) pawlEl.textContent = pStr;
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, last ? now - last : 0.016);
  last = now;
  sceneT = now;

  const prev = angle;
  angle += wrap(targetAngle - angle) * (1 - Math.exp(-FOLLOW * dt));
  const d = wrap(angle - prev);

  if (!spunOff && d < -0.00001) {
    boltAngle += d;      // power stroke: the bolt turns with the handle
    wound -= d;
    clickAcc -= d;
    while (clickAcc >= TOOTH) {
      clickAcc -= TOOTH;
      clicks += 1;
      flashAt = now;
    }
    pawlTarget = 0;
    if (wound >= OFF_AT * Math.PI * 2) {
      wound = OFF_AT * Math.PI * 2; // the last turn runs the bolt off the socket
      spunOff = true;
      offT = now;
      clickAcc = 0;
    }
  } else if (d > 0.00001) {
    chatter = Math.min(1, chatter + d * 5);
    pawlTarget = 1;
  }
  chatter = Math.max(0, chatter - dt * 2.4);
  pawl += (pawlTarget - pawl) * (1 - Math.exp(-16 * dt));

  draw(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
