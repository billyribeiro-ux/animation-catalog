/**
 * Bayonet twist glow.
 *
 * A pendant brass socket screws in a glass bulb on its own clock: the bulb is presented below
 * the empty socket, pushes in so its two pins reach the channels cut in the skirt, seats with
 * a quarter-turn twist, and the filament flashes bright before warming to a steady amber that
 * washes the wall and pools on the bench. Every frame is a pure function of the clock, which
 * latches when the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.7; // seconds for the full present, light and reset cycle
const RISE = [0.85, 1.25]; // push-in: the pins travel up to the channel mouths
const TWIST = [1.25, 1.9]; // quarter-turn: the pins ride along the channels
const IGNITE = 1.9; // the filament flashes on as the pins seat
const FLASH_TAU = 0.26; // decay constant of the bright flash overshoot
const WARM = [1.9, 2.6]; // seconds the white flash takes to settle into steady amber
const LIGHT_OFF = 6.42; // the filament dies as the bulb unscrews
const UNTWIST = [6.3, 6.95]; // reverse quarter-turn
const DROP = [6.95, 7.4]; // the bulb lowers back to the presented pose
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const io = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let u = 1;
let cx = 0;
let sTop = 0;
let skirtTop = 0;
let skirtBot = 0;
let slotY = 0;
let presCap = 0;
let benchTop = 0;
let bg = null;

function buildBg() {
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const off = document.createElement('canvas');
  off.width = Math.round(W * DPR);
  off.height = Math.round(H * DPR);
  const o = off.getContext('2d');
  o.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wall = o.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#1a130d');
  wall.addColorStop(0.6, '#241a12');
  wall.addColorStop(1, '#150f0a');
  o.fillStyle = wall;
  o.fillRect(0, 0, W, H);
  const sheen = o.createRadialGradient(W * 0.72, H * 0.2, 30, W * 0.72, H * 0.2, H * 1.2);
  sheen.addColorStop(0, 'rgba(255, 210, 150, 0.07)');
  sheen.addColorStop(1, 'rgba(255, 210, 150, 0)');
  o.fillStyle = sheen;
  o.fillRect(0, 0, W, H);
  // bench
  const surf = o.createLinearGradient(0, benchTop, 0, benchTop + 26 * u);
  surf.addColorStop(0, '#63472e');
  surf.addColorStop(1, '#4a3421');
  o.fillStyle = surf;
  o.fillRect(0, benchTop, W, 26 * u);
  o.fillStyle = 'rgba(255, 214, 160, 0.22)';
  o.fillRect(0, benchTop, W, 1.6);
  o.fillStyle = '#312117';
  o.fillRect(0, benchTop + 26 * u, W, H - benchTop - 26 * u);
  o.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  o.lineWidth = 1.2;
  for (let y = benchTop + 40 * u; y < H; y += 13 * u) {
    o.beginPath();
    o.moveTo(0, y);
    o.lineTo(W, y + 2);
    o.stroke();
  }
  const vg = o.createRadialGradient(W * 0.5, H * 0.45, H * 0.4, W * 0.5, H * 0.45, H * 1.1);
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
  o.fillStyle = vg;
  o.fillRect(0, 0, W, H);
  return off;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = clamp(Math.min(W / 1280, H / 720), 0.65, 1.25);
  cx = W * 0.64;
  sTop = Math.round(H * 0.125);
  skirtTop = sTop + 96 * u;
  skirtBot = skirtTop + 46 * u;
  slotY = skirtTop + 24 * u;
  presCap = skirtBot + 34 * u;
  benchTop = Math.round(H * 0.865);
  bg = buildBg();
}

function envPath(capTop, scy, rE) {
  ctx.beginPath();
  ctx.moveTo(cx - 21 * u, capTop + 46 * u);
  ctx.bezierCurveTo(cx - 56 * u, capTop + 62 * u, cx - rE, capTop + 108 * u, cx - rE, scy);
  ctx.bezierCurveTo(cx - rE, scy + 64 * u, cx - 52 * u, capTop + 242 * u, cx, capTop + 242 * u);
  ctx.bezierCurveTo(cx + 52 * u, capTop + 242 * u, cx + rE, scy + 64 * u, cx + rE, scy);
  ctx.bezierCurveTo(cx + 56 * u, capTop + 108 * u, cx + 21 * u, capTop + 62 * u, cx + 21 * u, capTop + 46 * u);
  ctx.closePath();
}

function draw(tt) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  const riseE = io(seg(tt, RISE[0], RISE[1])) * (1 - io(seg(tt, DROP[0], DROP[1])));
  const rotE = io(seg(tt, TWIST[0], TWIST[1])) * (1 - io(seg(tt, UNTWIST[0], UNTWIST[1])));
  const on = tt >= IGNITE && tt < LIGHT_OFF;
  const b = on ? 0.97 + 0.03 * Math.sin(performance.now() * 0.011) : 0;
  const flash = on ? Math.exp(-(tt - IGNITE) / FLASH_TAU) : 0;
  const wt = on ? seg(tt, WARM[0], WARM[1]) : 0;
  const capTop = presCap - 60 * u * riseE;
  const scy = capTop + 138 * u;
  const rE = 104 * u;

  // pool of light on the bench
  if (b > 0) {
    const poolA = 0.4 * b * wt + 0.18 * b * flash;
    const pool = ctx.createRadialGradient(cx, benchTop + 10 * u, 6, cx, benchTop + 10 * u, 340 * u);
    pool.addColorStop(0, `rgba(255, 190, 100, ${poolA.toFixed(3)})`);
    pool.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, benchTop - 20 * u, W, H - benchTop + 20 * u);
  }

  // cord and socket shell
  ctx.fillStyle = '#0d0a07';
  ctx.fillRect(cx - 2.5 * u, 0, 5 * u, sTop + 6 * u);
  const shell = ctx.createLinearGradient(cx - 48 * u, 0, cx + 48 * u, 0);
  shell.addColorStop(0, '#6e5523');
  shell.addColorStop(0.4, '#cfae52');
  shell.addColorStop(1, '#7a5f26');
  ctx.beginPath();
  ctx.roundRect(cx - 48 * u, sTop, 96 * u, skirtTop - sTop + 8 * u, 8 * u);
  ctx.fillStyle = shell;
  ctx.fill();
  ctx.strokeStyle = 'rgba(46, 30, 8, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 1; i <= 4; i++) {
    const ry = sTop + (i * (skirtTop - sTop)) / 5;
    ctx.strokeStyle = 'rgba(58, 40, 10, 0.55)';
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.moveTo(cx - 46 * u, ry);
    ctx.lineTo(cx + 46 * u, ry);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 230, 160, 0.3)';
    ctx.lineWidth = 1 * u;
    ctx.beginPath();
    ctx.moveTo(cx - 46 * u, ry + 2.4 * u);
    ctx.lineTo(cx + 46 * u, ry + 2.4 * u);
    ctx.stroke();
  }

  // halo behind the glass
  if (b > 0) {
    const glowA = b * (0.14 + 0.12 * flash + 0.1 * wt);
    const halo = ctx.createRadialGradient(cx, scy, 10, cx, scy, 330 * u);
    halo.addColorStop(0, `rgba(255, 180, 80, ${glowA.toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 360 * u, scy - 360 * u, 720 * u, 720 * u);
  }

  // glass envelope
  const glass = ctx.createRadialGradient(cx - 34 * u, scy - 44 * u, 8, cx - 34 * u, scy - 44 * u, 150 * u);
  glass.addColorStop(0, 'rgba(226, 238, 244, 0.23)');
  glass.addColorStop(1, 'rgba(188, 204, 214, 0.07)');
  envPath(capTop, scy, rE);
  ctx.fillStyle = glass;
  ctx.fill();
  if (b > 0) {
    envPath(capTop, scy, rE);
    ctx.fillStyle = `rgba(255, 170, 72, ${(0.1 + 0.16 * wt * b).toFixed(3)})`;
    ctx.fill();
  }
  envPath(capTop, scy, rE);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - rE * 0.25, scy - rE * 0.3, rE * 0.42, -2.6, -1.7);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // mould seam and rating mark rotate with the twist
  const theta = rotE * 1.25;
  const sn = Math.sin(theta);
  const cs = Math.cos(theta);
  if (cs > 0.08) {
    const sx = sn * rE * 0.86;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.26 * cs).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + sx * 0.82, capTop + 64 * u);
    ctx.quadraticCurveTo(cx + sx * 1.12, scy, cx + sx * 0.78, scy + 92 * u);
    ctx.stroke();
  }
  if (cs > 0.1) {
    ctx.save();
    ctx.translate(cx, scy + 64 * u);
    ctx.scale(Math.max(0.08, cs), 1);
    ctx.font = `600 ${20 * u}px "Inter Var"`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(226, 236, 242, ${(0.62 * cs * (1 - 0.5 * b)).toFixed(3)})`;
    ctx.fillText('60 W', 0, 0);
    ctx.restore();
  }

  // filament: posts and coil
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(cx - 12 * u, capTop + 8 * u);
  ctx.lineTo(cx - 12 * u, scy - 4 * u);
  ctx.moveTo(cx + 12 * u, capTop + 8 * u);
  ctx.lineTo(cx + 12 * u, scy - 4 * u);
  ctx.stroke();
  const coils = 24;
  ctx.beginPath();
  for (let i = 0; i <= coils; i++) {
    const yy = scy - 30 * u + (56 * u * i) / coils;
    const xx = cx + Math.cos((i / coils) * Math.PI * 6) * 12 * u;
    if (i === 0) ctx.moveTo(xx, yy);
    else ctx.lineTo(xx, yy);
  }
  const fg = Math.round(lerp(lerp(246, 176, wt), 255, flash * 0.5));
  const fb = Math.round(lerp(lerp(220, 84, wt), 242, flash * 0.5));
  ctx.strokeStyle = `rgb(255, ${fg}, ${fb})`;
  ctx.lineWidth = 3 * u;
  ctx.lineCap = 'round';
  if (b > 0) {
    ctx.shadowColor = 'rgba(255, 190, 90, 0.9)';
    ctx.shadowBlur = 20 * u * (0.5 + 0.5 * wt + flash);
  }
  ctx.stroke();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;

  // brass cap and side pins
  const capGrad = ctx.createLinearGradient(0, capTop, 0, capTop + 46 * u);
  capGrad.addColorStop(0, '#8a6a2c');
  capGrad.addColorStop(0.45, '#e8c86e');
  capGrad.addColorStop(1, '#6e521e');
  ctx.beginPath();
  ctx.roundRect(cx - 37 * u, capTop, 74 * u, 46 * u, 5 * u);
  ctx.fillStyle = capGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 38, 8, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 235, 180, 0.3)';
  ctx.lineWidth = 1 * u;
  for (const k of [0.3, 0.62]) {
    ctx.beginPath();
    ctx.moveTo(cx - 35 * u, capTop + 46 * u * k);
    ctx.lineTo(cx + 35 * u, capTop + 46 * u * k);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8c86e';
  ctx.strokeStyle = 'rgba(56, 38, 8, 0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cx - 46 * u, capTop + 9 * u, 9 * u, 8 * u, 2 * u);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(cx + 37 * u, capTop + 9 * u, 9 * u, 8 * u, 2 * u);
  ctx.fill();
  ctx.stroke();

  // skirt ring drawn over the cap, with the two seating channels
  const skirt = ctx.createLinearGradient(0, skirtTop, 0, skirtBot);
  skirt.addColorStop(0, '#d8b45e');
  skirt.addColorStop(1, '#8a6a2c');
  ctx.beginPath();
  ctx.moveTo(cx - 54 * u, skirtTop);
  ctx.lineTo(cx - 48 * u, skirtBot);
  ctx.lineTo(cx + 48 * u, skirtBot);
  ctx.lineTo(cx + 54 * u, skirtTop);
  ctx.closePath();
  ctx.fillStyle = skirt;
  ctx.fill();
  ctx.strokeStyle = 'rgba(46, 30, 8, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(40, 26, 8, 0.9)';
  ctx.fillRect(cx - 48 * u, skirtBot - 6 * u, 96 * u, 6 * u);
  const pinY = capTop + 13 * u;
  for (const side of [-1, 1]) {
    const slotCx = cx + side * 30 * u;
    ctx.beginPath();
    ctx.roundRect(slotCx - 15 * u, slotY - 13 * u, 30 * u, 26 * u, 3 * u);
    ctx.fillStyle = '#2a1c0c';
    ctx.fill();
    if (pinY > slotY - 11 * u) {
      const nY = clamp(pinY, slotY - 9 * u, slotY + 9 * u);
      const nX = slotCx + (-9 * u + 18 * u * rotE) - 4.5 * u;
      ctx.beginPath();
      ctx.roundRect(nX, nY - 4 * u, 9 * u, 8 * u, 2 * u);
      ctx.fillStyle = '#e8c86e';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 38, 8, 0.9)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // amber wash over the whole wall
  if (b > 0) {
    const washA = 0.2 * b * (0.35 + 0.65 * wt) + 0.1 * b * flash;
    const wash = ctx.createRadialGradient(cx, scy, 20, cx, scy, 640 * u);
    wash.addColorStop(0, `rgba(255, 178, 88, ${washA.toFixed(3)})`);
    wash.addColorStop(1, 'rgba(255, 178, 88, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, W, H);
  }
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  draw(((now - t0) / 1000) % LOOP);
  requestAnimationFrame(frame);
}

layout();
draw(0);
document.fonts.ready.then(() => {
  layout();
  draw(0);
  requestAnimationFrame(frame);
});
window.addEventListener('resize', layout);
