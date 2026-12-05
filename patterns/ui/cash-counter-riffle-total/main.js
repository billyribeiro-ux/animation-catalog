/**
 * Cash counter payout. Pressing pay out riffles sixteen notes out of the machine in a
 * motion-blurred fan; each note arcs across the tray, slaps onto the growing stack with a
 * squash, the settled total counts up, and a red PAID stamp thumps in when the last lands.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const NOTES = 16; // notes per payout
const NOTE_VALUE = 100; // dollars per note
const EJECT_START = 0.1; // seconds after the press before the first note
const EJECT_SPACING = 0.055; // seconds between notes
const FLIGHT = 0.45; // seconds of a note's arc across the tray
const FLIGHT_G = 1500; // gravity during the arc, px/s^2
const STACK_X = 700; // stack center in canvas pixels
const STACK_BASE = 448; // canvas y of the stack's bottom note
const STACK_STEP = 11; // canvas y per note in the stack
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('[data-stage]');
const machine = document.querySelector('[data-machine]');
const led = document.querySelector('[data-led]');
const pay = document.querySelector('[data-pay]');
const totalEl = document.querySelector('[data-total]');
const stamp = document.querySelector('[data-stamp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const W = stage.clientWidth || 820;
const H = 540;
canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

const NOTE_W = 180;
const NOTE_H = 76;
const MOUTH = { x: 322, y: 226 }; // where notes leave the machine, in canvas pixels

// One prerendered hundred-dollar note face, drawn bright so the fan reads at a glance.
const face = document.createElement('canvas');
face.width = NOTE_W * 2;
face.height = NOTE_H * 2;
const fx = face.getContext('2d');
fx.scale(2, 2);
fx.beginPath();
fx.roundRect(0.5, 0.5, NOTE_W - 1, NOTE_H - 1, 7);
fx.fillStyle = '#f6eed6';
fx.fill();
fx.strokeStyle = '#1d5c41';
fx.lineWidth = 2.5;
fx.stroke();
fx.beginPath();
fx.roundRect(6.5, 6.5, NOTE_W - 13, NOTE_H - 13, 5);
fx.strokeStyle = 'rgba(29,92,65,0.6)';
fx.lineWidth = 1;
fx.stroke();
fx.beginPath();
fx.ellipse(NOTE_W / 2, NOTE_H / 2, 42, 24, 0, 0, Math.PI * 2);
fx.fillStyle = 'rgba(29,92,65,0.92)';
fx.fill();
fx.fillStyle = '#f6eed6';
fx.font = 'italic 700 34px Georgia, serif';
fx.textAlign = 'center';
fx.textBaseline = 'middle';
fx.fillText('100', NOTE_W / 2, NOTE_H / 2 + 1);
fx.fillStyle = '#1d5c41';
fx.font = '700 16px Georgia, serif';
fx.fillText('100', 26, 19);
fx.fillText('100', NOTE_W - 26, 19);
fx.fillText('100', 26, NOTE_H - 17);
fx.fillText('100', NOTE_W - 26, NOTE_H - 17);
fx.beginPath();
fx.arc(44, NOTE_H - 20, 8, 0, Math.PI * 2);
fx.strokeStyle = 'rgba(160,60,40,0.75)';
fx.lineWidth = 2;
fx.stroke();
fx.beginPath();
fx.arc(NOTE_W - 44, 20, 8, 0, Math.PI * 2);
fx.stroke();

let flight = []; // notes currently in the air
let stack = []; // landed notes
let landed = 0;
let target = 0;
let display = 0;
let runStart = -1;
let ejected = 0;
let stampCall = null;
let now = 0;
let squash = 0;

pay.addEventListener('click', () => {
  if (runStart >= 0 && now - runStart < EJECT_START + NOTES * EJECT_SPACING + 0.3) return;
  runStart = now;
  ejected = 0;
  landed = 0;
  target = 0;
  display = 0;
  flight = [];
  stack = [];
  machine.classList.add('running');
  if (stampCall) stampCall.kill();
  gsap.set(stamp, { autoAlpha: 0 });
  // The stamp pops while the last notes are still landing, so it is on screen in the
  // frames anyone sees.
  stampCall = gsap.delayedCall(1.32, () => {
    machine.classList.remove('running');
    gsap.fromTo(
      stamp,
      { autoAlpha: 0, scale: 2.2, rotation: -2 },
      { autoAlpha: 0.94, scale: 1, rotation: -9, duration: 0.3, ease: 'power4.in' }
    );
  });
});

function ejectOne() {
  const jitterX = (Math.random() - 0.5) * 30;
  const jitterY = (Math.random() - 0.5) * 12;
  const stackTop = STACK_BASE - landed * STACK_STEP;
  const dx = STACK_X + jitterX - MOUTH.x;
  const dy = stackTop - STACK_STEP * 0.4 + jitterY - MOUTH.y;
  flight.push({
    t: 0,
    x0: MOUTH.x,
    y0: MOUTH.y,
    vx: dx / FLIGHT,
    vy: (dy - 0.5 * FLIGHT_G * FLIGHT * FLIGHT) / FLIGHT,
    rot0: -0.5 - Math.random() * 0.14,
    rotEnd: (Math.random() - 0.5) * 0.08,
    xJit: (Math.random() - 0.5) * 12,
  });
}

function drawNote(x, y, rot, alpha, sy) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, sy);
  ctx.globalAlpha = alpha;
  ctx.drawImage(face, -NOTE_W / 2, -NOTE_H / 2, NOTE_W, NOTE_H);
  ctx.restore();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);

  // Tray floor line and the dashed stack target.
  ctx.strokeStyle = 'rgba(255,235,190,0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(470, STACK_BASE + 48);
  ctx.lineTo(W - 24, STACK_BASE + 48);
  ctx.stroke();
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.roundRect(STACK_X - 108, STACK_BASE - 172, 216, 184, 12);
  ctx.strokeStyle = 'rgba(255,235,190,0.22)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = 'rgba(255,235,190,0.4)';
  ctx.textAlign = 'center';
  ctx.fillText('STACK', STACK_X, STACK_BASE + 38);

  // Landed stack, newest on top with a landing squash.
  for (let i = 0; i < stack.length; i++) {
    const s = stack[i];
    const isTop = i === stack.length - 1;
    drawNote(s.x, s.y, s.rot, 1, isTop ? 1 - 0.28 * squash : 1);
  }

  // A diagonal glint that sweeps the face of the stack.
  const g = t % 1.4;
  if (g < 0.45 && stack.length > 2) {
    const topY = STACK_BASE - stack.length * STACK_STEP;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(STACK_X - 100, topY - 10, 200, stack.length * STACK_STEP + 26, 10);
    ctx.clip();
    const gx = STACK_X - 140 + (g / 0.45) * 280;
    const grad = ctx.createLinearGradient(gx - 32, 0, gx + 32, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,250,230,0.28)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - 44, topY - 24, 88, stack.length * STACK_STEP + 60);
    ctx.restore();
  }

  // Notes in flight: two ghost copies trail behind for motion blur.
  for (const f of flight) {
    const p = f.t / FLIGHT;
    const x = f.x0 + f.vx * f.t + f.xJit * p;
    const y = f.y0 + f.vy * f.t + 0.5 * FLIGHT_G * f.t * f.t;
    const rot = f.rot0 + (f.rotEnd - f.rot0) * (p * p * (3 - 2 * p));
    for (let k = 2; k >= 1; k--) {
      const bt = Math.max(0, f.t - k * 0.014);
      const bx = f.x0 + f.vx * bt;
      const by = f.y0 + f.vy * bt + 0.5 * FLIGHT_G * bt * bt;
      drawNote(bx, by, rot, 0.18, 1);
    }
    drawNote(x, y, rot, 1, 1 - 0.35 * Math.sin(Math.min(1, p) * Math.PI));
  }
}

let last = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;
  now = ts / 1000;

  if (runStart >= 0) {
    const since = now - runStart;
    while (ejected < NOTES && since >= EJECT_START + ejected * EJECT_SPACING) {
      ejectOne();
      ejected++;
    }
    if (ejected >= NOTES && since > EJECT_START + NOTES * EJECT_SPACING + 0.15) {
      machine.classList.remove('running');
    }
  }
  for (let i = flight.length - 1; i >= 0; i--) {
    const f = flight[i];
    f.t += dt;
    if (f.t >= FLIGHT) {
      flight.splice(i, 1);
      stack.push({ x: STACK_X + f.xJit, y: STACK_BASE - landed * STACK_STEP, rot: f.rotEnd });
      landed++;
      target += NOTE_VALUE;
      squash = 1;
    }
  }
  squash *= Math.exp(-dt * 9);
  display += (target - display) * Math.min(1, dt * 7);
  totalEl.textContent = `$${Math.round(display).toLocaleString('en-US')}`;
  led.textContent = `NOTES ${String(landed).padStart(2, '0')}`;
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
