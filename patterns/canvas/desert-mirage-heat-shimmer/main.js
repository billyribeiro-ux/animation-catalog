/**
 * Desert mirage heat shimmer.
 *
 * A crisp desert landscape (blazing sun, distant mesas, layered dunes and an inverted mirage
 * sky band) is baked onto an offscreen canvas on resize. Each frame slices the lower horizon
 * into thin horizontal strips displaced by rising multi-frequency refraction waves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHIMMER_AMPLITUDE = 22; // max horizontal displacement in px at the horizon
const WAVE_SPEED = 4.6; // upward speed of refraction ripples
const WAVE_FREQ = 0.085; // vertical spatial frequency of shimmer bands
const SLICE_HEIGHT = 3; // height in px of each refracted horizon strip
const HORIZON_RATIO = 0.56; // vertical position of the desert horizon (0..1)
const PLUME_COUNT = 26; // rising translucent heat-plume streaks
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const offscreen = document.createElement('canvas');
const octx = offscreen.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

const plumes = Array.from({ length: PLUME_COUNT }, (_, i) => ({
  x: (i + 0.5) / PLUME_COUNT,
  w: 0.03 + ((i * 37) % 10) * 0.005,
  phase: i * 1.7,
  speed: 0.35 + ((i * 19) % 7) * 0.06,
}));

function bakeBackdrop() {
  const w = width;
  const h = height;
  const hy = h * HORIZON_RATIO;

  // Blazing desert sky gradient.
  const sky = octx.createLinearGradient(0, 0, 0, hy + h * 0.08);
  sky.addColorStop(0, '#e5b272');
  sky.addColorStop(0.45, '#f2cf97');
  sky.addColorStop(0.85, '#fbe7be');
  sky.addColorStop(1, '#fff4d6');
  octx.fillStyle = sky;
  octx.fillRect(0, 0, w, h);

  // Low desert sun and soft halo.
  const sunX = w * 0.72;
  const sunY = hy - h * 0.14;
  const halo = octx.createRadialGradient(sunX, sunY, h * 0.02, sunX, sunY, h * 0.28);
  halo.addColorStop(0, 'rgba(255, 250, 232, 0.95)');
  halo.addColorStop(0.25, 'rgba(255, 224, 152, 0.55)');
  halo.addColorStop(1, 'rgba(255, 224, 152, 0)');
  octx.fillStyle = halo;
  octx.fillRect(0, 0, w, hy + h * 0.1);

  octx.fillStyle = '#fff9e6';
  octx.beginPath();
  octx.arc(sunX, sunY, h * 0.055, 0, Math.PI * 2);
  octx.fill();

  // Distant mesa silhouettes.
  octx.fillStyle = '#c8834b';
  octx.beginPath();
  octx.moveTo(0, hy);
  octx.lineTo(w * 0.08, hy - h * 0.05);
  octx.lineTo(w * 0.2, hy - h * 0.05);
  octx.lineTo(w * 0.24, hy - h * 0.01);
  octx.lineTo(w * 0.36, hy - h * 0.08);
  octx.lineTo(w * 0.52, hy - h * 0.08);
  octx.lineTo(w * 0.57, hy - h * 0.015);
  octx.lineTo(w * 0.78, hy - h * 0.065);
  octx.lineTo(w * 0.9, hy - h * 0.065);
  octx.lineTo(w, hy - h * 0.02);
  octx.lineTo(w, hy + h * 0.04);
  octx.lineTo(0, hy + h * 0.04);
  octx.closePath();
  octx.fill();

  // Mirage reflection pool along the flat salt-pan horizon.
  const mirage = octx.createLinearGradient(0, hy - h * 0.01, 0, hy + h * 0.09);
  mirage.addColorStop(0, 'rgba(255, 245, 218, 0.92)');
  mirage.addColorStop(0.45, 'rgba(210, 232, 240, 0.62)');
  mirage.addColorStop(1, 'rgba(209, 134, 68, 0)');
  octx.fillStyle = mirage;
  octx.fillRect(0, hy - h * 0.01, w, h * 0.1);

  // Layered sand dunes.
  const layers = [
    { y: hy + h * 0.04, amp: h * 0.032, freq: 2.2, phase: 0.4, c1: '#d99351', c2: '#b86830' },
    { y: hy + h * 0.14, amp: h * 0.045, freq: 1.7, phase: 2.1, c1: '#c47437', c2: '#944a1f' },
    { y: hy + h * 0.27, amp: h * 0.055, freq: 1.3, phase: 4.0, c1: '#9f5222', c2: '#632c11' },
  ];
  for (const layer of layers) {
    const grad = octx.createLinearGradient(0, layer.y - layer.amp, 0, h);
    grad.addColorStop(0, layer.c1);
    grad.addColorStop(1, layer.c2);
    octx.fillStyle = grad;
    octx.beginPath();
    octx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const nx = x / w;
      const dy =
        Math.sin(nx * Math.PI * layer.freq + layer.phase) * layer.amp +
        Math.sin(nx * Math.PI * layer.freq * 2.3 + layer.phase * 1.4) * layer.amp * 0.28;
      octx.lineTo(x, layer.y + dy);
    }
    octx.lineTo(w, h);
    octx.closePath();
    octx.fill();
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  offscreen.width = Math.round(width * DPR);
  offscreen.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bakeBackdrop();
}

function render(now) {
  const hy = height * HORIZON_RATIO;
  const bandTop = Math.max(0, Math.floor(hy - height * 0.14));
  const bandBottom = Math.min(height, Math.ceil(hy + height * 0.26));

  // Draw un-distorted upper sky and lower foreground first.
  ctx.drawImage(offscreen, 0, 0, width * DPR, bandTop * DPR, 0, 0, width, bandTop);
  ctx.drawImage(
    offscreen,
    0,
    bandBottom * DPR,
    width * DPR,
    (height - bandBottom) * DPR,
    0,
    bandBottom,
    width,
    height - bandBottom
  );

  // Refract horizontal strips around the horizon with rising wave displacement.
  // Vertical wobble moves the mesa / mirage / dune edges, which horizontal shear
  // alone cannot do over the near-uniform sky and pool bands.
  for (let y = bandTop; y < bandBottom; y += SLICE_HEIGHT) {
    const dist = Math.abs(y - hy) / (height * 0.2);
    const envelope = Math.max(0, 1 - dist * dist);
    const wave =
      Math.sin(y * WAVE_FREQ + now * WAVE_SPEED) * 0.65 +
      Math.sin(y * WAVE_FREQ * 1.9 - now * WAVE_SPEED * 1.35) * 0.35;
    const wave2 =
      Math.sin(y * WAVE_FREQ * 0.8 + now * WAVE_SPEED * 1.7 + 1.3) * 0.6 +
      Math.sin(y * WAVE_FREQ * 2.6 - now * WAVE_SPEED * 0.9) * 0.4;
    const dx = wave * SHIMMER_AMPLITUDE * envelope;
    const dy = wave2 * SHIMMER_AMPLITUDE * 0.24 * envelope;
    const sh = Math.min(SLICE_HEIGHT, bandBottom - y);
    ctx.drawImage(
      offscreen,
      0,
      y * DPR,
      width * DPR,
      sh * DPR,
      dx - 16,
      y + dy,
      width + 32,
      sh + 1
    );
  }

  // Rising translucent heat-plume ripples above the horizon.
  ctx.save();
  for (let i = 0; i < plumes.length; i++) {
    const p = plumes[i];
    const progress = (now * p.speed + p.phase) % 1;
    const py = hy + height * 0.08 - progress * height * 0.28;
    const px = p.x * width + Math.sin(now * 2.4 + p.phase) * 18;
    const alpha = Math.sin(progress * Math.PI) * 0.34;
    // Alternate pale and dark streaks so plumes read against both the pale
    // sky and the sand bands.
    ctx.fillStyle =
      i % 2 === 0
        ? `rgba(255, 252, 240, ${alpha.toFixed(3)})`
        : `rgba(122, 70, 32, ${alpha.toFixed(3)})`;
    ctx.fillRect(px, py, p.w * width, 3);
  }
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
