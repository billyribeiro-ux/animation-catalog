/**
 * Circular radial spectrum. A ring of bars bounces around a spinning vinyl centre; the
 * spectrum is synthesised from layered oscillators and a slow beat pulse swells the ring
 * and the centre glow. Every frame is a pure function of the clock, so the page warms up,
 * runs and restarts without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BARS = 96;          // bars around the ring
const PULSE_CYCLE = 1.5;  // seconds per beat pulse
const SPIN_RPM = 33;      // vinyl rotation speed
const SCENE_R = 0.3;      // ring radius as a fraction of the smaller viewport side
const VINYL_FRAC = 0.46;  // vinyl radius as a fraction of the ring radius
const CENTER_X = 0.63;    // ring centre across the viewport
const CENTER_Y = 0.53;    // ring centre down the viewport
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const WIDE = '"Mona Sans Var", "Inter Var", sans-serif';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, cx = 0, cy = 0, ringR = 0, vinylR = 0, barW = 0, r0 = 0, maxLen = 0;
let bgGrad = null, glowSprite = null;
const jitter = new Float32Array(BARS);
for (let i = 0; i < BARS; i++) jitter[i] = 0.86 + Math.random() * 0.28;
const barColor = new Array(BARS);
const capColor = new Array(BARS);

function makeGlow(rgb) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${rgb},0.5)`);
  grad.addColorStop(0.4, `rgba(${rgb},0.15)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * CENTER_X;
  cy = H * CENTER_Y;
  ringR = Math.min(W, H) * SCENE_R;
  vinylR = ringR * VINYL_FRAC;
  r0 = vinylR + 12;
  maxLen = ringR - r0 - 8;
  barW = ((TAU * r0) / BARS) * 0.52;
  bgGrad = ctx.createRadialGradient(cx, cy, vinylR * 0.5, cx, cy, Math.max(W, H) * 0.8);
  bgGrad.addColorStop(0, 'rgba(255,148,68,0.12)');
  bgGrad.addColorStop(0.5, 'rgba(150,80,220,0.05)');
  bgGrad.addColorStop(1, 'rgba(13,10,18,0)');
  for (let i = 0; i < BARS; i++) {
    const hue = 16 + (i / BARS) * 62;
    barColor[i] = `hsla(${hue},95%,60%,0.9)`;
    capColor[i] = `hsla(${hue + 10},100%,78%,1)`;
  }
  glowSprite = makeGlow('255,158,84');
}

function spectrum(i, t, beat) {
  const a = (i / BARS) * TAU;
  const swell = 0.5 + 0.5 * Math.sin(a * 2 + t * 0.9);
  const body = 0.5 + 0.5 * Math.sin(a * 5 - t * 2.1 + Math.sin(a * 2 + t * 0.7) * 1.4);
  const sparkle = 0.5 + 0.5 * Math.sin(i * 2.4 + t * 5.3);
  const band = 1.04 - (i / BARS) * 0.42;
  const v = (0.16 + 0.3 * swell + 0.28 * body + 0.26 * sparkle) * band * jitter[i];
  return Math.min(1, Math.max(0.05, v * (0.74 + 0.26 * beat)));
}

let peakV = 0;

function render(now) {
  const t = now / 1000;
  const beat = Math.pow(Math.abs(Math.sin((t * Math.PI) / PULSE_CYCLE)), 1.8);
  const spin = (t * SPIN_RPM * TAU) / 60;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Centre glow behind the vinyl, breathing with the beat.
  const gs = vinylR * (3.2 + beat * 1.6);
  ctx.drawImage(glowSprite, cx - gs / 2, cy - gs / 2, gs, gs);

  // Vinyl disc, grooves, counter-rotating label.
  ctx.beginPath();
  ctx.arc(cx, cy, vinylR, 0, TAU);
  ctx.fillStyle = '#151019';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.stroke();
  for (let k = 0; k < 26; k++) {
    const gr = vinylR * (0.4 + (k / 25) * 0.56);
    ctx.beginPath();
    ctx.arc(cx, cy, gr, 0, TAU);
    ctx.strokeStyle = k % 6 === 5 ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.028)';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, vinylR * 0.35, 0, TAU);
  ctx.fillStyle = '#ff9454';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,16,4,0.4)';
  ctx.stroke();
  // A notch on the label edge makes the spin legible.
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(spin) * vinylR * 0.4, cy + Math.sin(spin) * vinylR * 0.4);
  ctx.lineTo(cx + Math.cos(spin) * vinylR * 0.92, cy + Math.sin(spin) * vinylR * 0.92);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, TAU);
  ctx.fillStyle = '#0d0a12';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(46,20,6,0.9)';
  ctx.font = `800 ${Math.round(vinylR * 0.16)}px ${WIDE}`;
  ctx.fillText('45', cx, cy + vinylR * 0.02);
  ctx.font = `600 ${Math.max(8, Math.round(vinylR * 0.052))}px ${WIDE}`;
  ctx.fillText('GOLDEN HOUR · SIDE A', cx, cy + vinylR * 0.15);

  // Faint guide rings.
  ctx.beginPath();
  ctx.arc(cx, cy, r0 + maxLen * (0.33 + beat * 0.06), 0, TAU);
  ctx.strokeStyle = 'rgba(255,190,140,0.10)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, ringR + 4, 0, TAU);
  ctx.strokeStyle = 'rgba(255,190,140,0.07)';
  ctx.stroke();

  // The bar ring.
  ctx.lineWidth = barW;
  ctx.lineCap = 'round';
  peakV = 0;
  for (let i = 0; i < BARS; i++) {
    const a = (i / BARS) * TAU - Math.PI / 2;
    const v = spectrum(i, t, beat);
    if (v > peakV) peakV = v;
    const len = maxLen * (0.1 + 0.9 * v);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(cx + ca * r0, cy + sa * r0);
    ctx.lineTo(cx + ca * (r0 + len), cy + sa * (r0 + len));
    ctx.strokeStyle = barColor[i];
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + ca * (r0 + len), cy + sa * (r0 + len), barW * 0.32, 0, TAU);
    ctx.fillStyle = capColor[i];
    ctx.fill();
  }

  // Telemetry readouts.
  const mins = Math.floor(t / 60);
  const secs = (t % 60).toFixed(1).padStart(4, '0');
  ctx.textAlign = 'right';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(226,206,184,0.9)';
  ctx.fillText('SIDE A — GOLDEN HOUR (EXTENDED)', W - 44, H - 92);
  ctx.fillStyle = 'rgba(226,206,184,0.6)';
  ctx.fillText(`PEAK ${peakV.toFixed(2)} · ${Math.round(60 / PULSE_CYCLE)} BPM · VINYL ${SPIN_RPM} RPM`, W - 44, H - 68);
  ctx.fillStyle = 'rgba(255,158,84,0.95)';
  ctx.fillText(`${String(mins).padStart(2, '0')}:${secs}`, W - 44, H - 44);
  ctx.textAlign = 'left';
}

layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) document.fonts.load('800 40px "Mona Sans Var"');

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
