/**
 * Doppler emitter. A source glides back and forth along a track at V_FACTOR·c, emitting a
 * wavefront circle every EMIT seconds. Each front expands at c from the emitter's position
 * at its own emission instant — so fronts bunch up ahead of the motion and stretch out
 * behind it. The whole scene is a pure function of the clock, pre-rolled so the field is
 * full from the first frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const C = 240; // wavefront speed, px/s
const V_FACTOR = 0.55; // emitter speed as a share of c
const EMIT = 0.42; // seconds between wavefronts
const LIFE = 3.4; // seconds a wavefront stays visible
const TRACK_L = 0.16; // track start, share of width
const TRACK_R = 0.84; // track end, share of width
const PREROLL = 10; // seconds of simulated time before the page opens
const YOUNG = [141, 240, 255]; // fresh wavefront colour
const OLD = [74, 96, 226]; // dying wavefront colour
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const OBSERVERS = [0.07, 0.93];
const AHEAD = 1 / (1 - V_FACTOR); // frequency factor in front of the emitter
const BEHIND = 1 / (1 + V_FACTOR); // frequency factor behind it
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const read = document.querySelector('[data-read]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// the emitter glow, drawn once to an offscreen sprite
const sprite = document.createElement('canvas');
sprite.width = 96;
sprite.height = 96;
const spriteCtx = sprite.getContext('2d');
const glow = spriteCtx.createRadialGradient(48, 48, 0, 48, 48, 48);
glow.addColorStop(0, 'rgba(255, 216, 160, 0.95)');
glow.addColorStop(0.3, 'rgba(255, 168, 92, 0.32)');
glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
spriteCtx.fillStyle = glow;
spriteCtx.fillRect(0, 0, 96, 96);

let W = 1;
let H = 1;
let trackY = 0;
let halfTrack = 0;
let speedV = 0;
let fx = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  trackY = H * 0.54;
  halfTrack = (W * (TRACK_R - TRACK_L)) / 2;
  speedV = C * V_FACTOR;
}

// ping-pong along the track; leaves fx at the emitter's x and returns its direction
function emitterAt(tIn) {
  const period = 2 * halfTrack;
  const phase = (tIn * speedV) % period;
  const dir = phase < halfTrack ? 1 : -1;
  const along = dir === 1 ? phase : period - phase;
  fx = W * TRACK_L + along;
  return dir;
}

function frame(now) {
  const t = now / 1000 + PREROLL;
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(0, 0, W, H);

  // track
  ctx.strokeStyle = 'rgba(150, 170, 205, 0.18)';
  ctx.setLineDash([3, 7]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W * (TRACK_L - 0.05), trackY);
  ctx.lineTo(W * (TRACK_R + 0.05), trackY);
  ctx.stroke();
  ctx.setLineDash([]);

  // observer rings
  ctx.lineWidth = 1.2;
  for (let i = 0; i < OBSERVERS.length; i++) {
    const x = W * OBSERVERS[i];
    ctx.strokeStyle = 'rgba(190, 205, 230, 0.5)';
    ctx.beginPath();
    ctx.arc(x, trackY, 7, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(190, 205, 230, 0.6)';
    ctx.beginPath();
    ctx.arc(x, trackY, 2, 0, TAU);
    ctx.fill();
  }

  // wavefronts, oldest first, additive so crossings glow
  ctx.globalCompositeOperation = 'lighter';
  const first = Math.max(0, Math.ceil((t - LIFE) / EMIT));
  const last = Math.floor(t / EMIT);
  for (let k = first; k <= last; k++) {
    const te = k * EMIT;
    const age = t - te;
    const share = 1 - age / LIFE;
    emitterAt(te);
    const mixp = 1 - share;
    const cr = Math.round(YOUNG[0] + (OLD[0] - YOUNG[0]) * mixp);
    const cg = Math.round(YOUNG[1] + (OLD[1] - YOUNG[1]) * mixp);
    const cb = Math.round(YOUNG[2] + (OLD[2] - YOUNG[2]) * mixp);
    ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${(0.5 * Math.pow(share, 1.3)).toFixed(3)})`;
    ctx.lineWidth = 0.8 + 1.4 * share;
    ctx.beginPath();
    ctx.arc(fx, trackY, C * age, 0, TAU);
    ctx.stroke();
  }

  // the emitter
  const dir = emitterAt(t);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(sprite, fx - 36, trackY - 36, 72, 72);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.arc(fx, trackY, 4.5, 0, TAU);
  ctx.fillStyle = '#fff6e8';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(fx + dir * 24, trackY);
  ctx.lineTo(fx + dir * 12, trackY - 5);
  ctx.lineTo(fx + dir * 12, trackY + 5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 214, 150, 0.8)';
  ctx.fill();

  if (read) {
    read.innerHTML = `<b>v = 0.55 c</b> · x ${String(Math.round(fx)).padStart(4, '0')} px · ${dir === 1 ? '→' : '←'} · f′ ahead ${AHEAD.toFixed(2)} f₀ · behind ${BEHIND.toFixed(2)} f₀`;
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
