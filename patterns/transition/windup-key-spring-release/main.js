/**
 * Windup key spring release.
 *
 * A giant wind-up key cranks in the page centre while the mainspring visibly coils tighter
 * behind glass. At full wind the escapement lets go: the key pops off, the spring whirls
 * back, and the page itself unwinds in one accelerating, braking spin onto the next view.
 * The pass ends about 1.18 s after the click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START_MS = 50; // delay after the click
const CRANK_AT = 50; // the key starts cranking
const CRANK_MS = 450; // two turns of the key
const CRANK_TURNS = 720; // degrees the key turns
const RELEASE_AT = 500; // the escapement lets go
const KEY_POP_AT = 620; // the key flies off the dial
const KEY_POP_MS = 300;
const SPRING_MS = 300; // the spring whirls back
const SPIN_AT = 500; // the page spin begins
const SPIN_MS = 620; // one full accelerating spin, braked at the end
const ACCEL_SHARE = 0.45; // fraction of the spin spent accelerating
const ACCEL_DEG = 205; // degrees gained during acceleration, the rest is the brake
const HANDOVER_DEG = 180; // the card's half turn: old face out, new face in
const BLUR_MAX = 7; // px of motion blur at the fastest point of the spin
const SLACK_TURNS = 3; // spring coils before the wind
const FULL_TURNS = 7.5; // spring coils at full wind
// ----------------------------------------------------------------------------------------------

const views = {
  atelier: document.querySelector('[data-view="atelier"]'),
  registre: document.querySelector('[data-view="registre"]'),
};
const machine = document.querySelector('[data-machine]');
const keyEl = document.querySelector('[data-key]');
const gauge = document.querySelector('[data-gauge]');
const canvas = document.querySelector('[data-spring]');
const ctx = canvas.getContext('2d');

let running = false;
let cur = 'atelier';
let canvasSize = 302;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function measure() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(canvasSize * dpr);
  canvas.height = Math.round(canvasSize * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// The mainspring: an Archimedean spiral from the outside post to the hub.
function drawSpring(turns, rot) {
  const c = canvasSize / 2;
  const rMax = c - 14;
  const rMin = 16;
  ctx.clearRect(0, 0, canvasSize, canvasSize);
  const total = turns * Math.PI * 2;
  ctx.beginPath();
  for (let a = 0; a <= total; a += 0.12) {
    const r = rMax - (rMax - rMin) * (a / total);
    const x = c + Math.cos(a + rot) * r;
    const y = c + Math.sin(a + rot) * r;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#e8c47e';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  const endR = rMax;
  ctx.fillStyle = '#8a6f3c';
  ctx.beginPath();
  ctx.arc(c + Math.cos(rot) * endR, c + Math.sin(rot) * endR, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c1e0e';
  ctx.beginPath();
  ctx.arc(c, c, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c47e';
  ctx.beginPath();
  ctx.arc(c, c, 5, 0, Math.PI * 2);
  ctx.fill();
}

function run() {
  if (running) return;
  running = true;
  const to = cur === 'atelier' ? 'registre' : 'atelier';
  const from = cur;
  measure();
  views[to].style.visibility = 'visible';
  views[to].style.zIndex = '2';
  views[from].style.zIndex = '1';
  machine.style.visibility = 'visible';
  machine.style.opacity = '1';
  machine.style.transform = 'none';
  gauge.textContent = 'WIND 000%';
  let swapped = false;
  let prevA = null;
  let prevT = 0;
  const t0 = performance.now() + START_MS;

  const frame = (now) => {
    const el = now - t0;
    if (el < 0) {
      requestAnimationFrame(frame);
      return;
    }

    // Crank: the key turns two full turns, the spring coils tighter behind the glass.
    const cp = clamp01((el - CRANK_AT) / CRANK_MS);
    const keyDeg = CRANK_TURNS * easeInOut(cp);
    keyEl.style.transform = `translate(-50%, -50%) rotate(${keyDeg.toFixed(1)}deg)`;
    drawSpring(SLACK_TURNS + (FULL_TURNS - SLACK_TURNS) * cp, 0.3 + cp * 0.5);
    if (el < RELEASE_AT) gauge.textContent = `WIND ${String(Math.round(cp * 100)).padStart(3, '0')}%`;

    // Release: the spring whirls back…
    if (el >= RELEASE_AT) {
      const sp = clamp01((el - RELEASE_AT) / SPRING_MS);
      drawSpring(FULL_TURNS - (FULL_TURNS - SLACK_TURNS) * sp, 0.8 - outCubic(sp) * 14);
      gauge.textContent = '— RELEASED —';
    }
    // …and a beat later the key pops off the dial.
    if (el >= KEY_POP_AT) {
      const kp = clamp01((el - KEY_POP_AT) / KEY_POP_MS);
      const e = kp * kp;
      machine.style.transform = `translate(${(90 * e).toFixed(1)}px, ${(-180 * e).toFixed(1)}px) rotate(${(30 * e).toFixed(1)}deg) scale(${(1 - 0.5 * e).toFixed(3)})`;
      machine.style.opacity = (1 - clamp01((el - KEY_POP_AT) / (KEY_POP_MS * 0.8))).toFixed(3);
    }

    // The page unwinds on a two-faced wheel: the old face rides the first half-turn, the new
    // face the second, each rigid with the card at full brightness. Angular speed becomes
    // motion blur, and the faces hand over at the card's half turn.
    const sp = clamp01((el - SPIN_AT) / SPIN_MS);
    const a = sp < ACCEL_SHARE ? ACCEL_DEG * (sp / ACCEL_SHARE) ** 2 : ACCEL_DEG + (360 - ACCEL_DEG) * outCubic((sp - ACCEL_SHARE) / (1 - ACCEL_SHARE));
    const vel = prevA === null ? 0 : (a - prevA) / Math.max(1, now - prevT); // deg per ms
    prevA = a;
    prevT = now;
    const blur = Math.min(BLUR_MAX, vel * 3.5).toFixed(2);
    const bump = 1 + Math.sin(sp * Math.PI) * 0.07;
    if (a < HANDOVER_DEG) {
      // First half-turn: the old face alone, spinning out.
      views[from].style.visibility = 'visible';
      views[from].style.opacity = '1';
      views[from].style.transform = `rotate(${a.toFixed(2)}deg) scale(${bump.toFixed(4)})`;
      views[from].style.filter = `blur(${blur}px)`;
      views[to].style.visibility = 'hidden';
    } else {
      // Second half-turn: the new face alone, rigid with the card, braking upright.
      if (!swapped) {
        swapped = true;
        views[from].style.visibility = 'hidden';
        views[from].style.filter = 'none';
        views[from].style.transform = 'none';
        views[to].style.visibility = 'visible';
      }
      views[to].style.opacity = '1';
      views[to].style.transform = `rotate(${(a - 360).toFixed(2)}deg) scale(${(0.97 + 0.03 * sp).toFixed(4)})`;
      views[to].style.filter = `blur(${blur}px)`;
    }

    if (el < SPIN_AT + SPIN_MS + 60) {
      requestAnimationFrame(frame);
      return;
    }
    // Settle: the new view at rest, the machine off the bench.
    views[from].style.visibility = 'hidden';
    views[from].style.opacity = '1';
    views[from].style.transform = 'none';
    views[from].style.filter = 'none';
    views[to].style.transform = 'none';
    views[to].style.opacity = '1';
    views[to].style.filter = 'none';
    views[to].style.zIndex = '1';
    machine.style.visibility = 'hidden';
    cur = to;
    running = false;
  };
  requestAnimationFrame(frame);
}

document.querySelector('#wind-btn').addEventListener('click', run);
document.querySelector('#return-btn').addEventListener('click', run);

// The bench opens with the slack spring already visible behind the glass.
measure();
drawSpring(SLACK_TURNS, 0.3);
