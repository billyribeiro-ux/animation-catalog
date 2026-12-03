/**
 * Film reel vertical whip: a 35mm film-strip track with a central black frame-line gate bar
 * and perforated sprocket rails whips vertically upward with directional Y-axis motion-blur
 * streaks and locks the incoming frame cleanly into the gate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // total seconds for the vertical film-gate whip and lock-in settle
const BLUR_SPREAD_PX = 54; // peak vertical directional motion-blur smear distance (px)
const BLUR_SAMPLES = 7; // directional vertical streak samples composited at peak speed
const STRETCH_Y = 0.08; // subtle vertical gate elongation at peak whip velocity
const SPROCKET_TRAVEL = 440; // pixels the side film perforations whip upward during the cut
const BUFFER_W = 480; // lightweight offscreen motion-blur canvas width
const BUFFER_H = 270;
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const slot0 = document.querySelector('[data-slot="0"]');
const slot1 = document.querySelector('[data-slot="1"]');
const sprockets = [...document.querySelectorAll('[data-sprocket]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const topbar = document.querySelector('[data-topbar]');
const reelLabel = document.querySelector('[data-reel-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const templates = [...document.querySelectorAll('template[data-scene]')];

const META = [
  { light: false, bg: '#0b0a0e', reel: 'REEL 01A · 24 FPS', label: 'Advance Reel 02', src: '/assets/abstract-01.jpg' },
  { light: true, bg: '#ebe6dc', reel: 'REEL 02B · 24 FPS', label: 'Advance Reel 01', src: '/assets/abstract-06.jpg' },
];

const textures = [null, null];
META.forEach((scene, i) => {
  const c = document.createElement('canvas');
  c.width = BUFFER_W;
  c.height = BUFFER_H;
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d');
    g.fillStyle = scene.bg;
    g.fillRect(0, 0, BUFFER_W, BUFFER_H);
    const scale = Math.max(BUFFER_W / img.naturalWidth, BUFFER_H / img.naturalHeight);
    g.globalAlpha = scene.light ? 0.56 : 0.7;
    g.drawImage(img, (BUFFER_W - img.naturalWidth * scale) / 2, (BUFFER_H - img.naturalHeight * scale) / 2, img.naturalWidth * scale, img.naturalHeight * scale);
    g.globalAlpha = 1;
  };
  img.src = scene.src;
  textures[i] = c;
});

let active = 0;
let busy = false;
let bw = BUFFER_W;
let bh = BUFFER_H;

function resize() {
  bw = BUFFER_W;
  bh = BUFFER_H;
  canvas.width = bw;
  canvas.height = bh;
}
window.addEventListener('resize', resize);
resize();

function mountSlots(fromIdx, toIdx) {
  slot0.innerHTML = '';
  slot1.innerHTML = '';
  slot0.appendChild(templates[fromIdx].content.cloneNode(true));
  slot1.appendChild(templates[toIdx].content.cloneNode(true));
  gsap.set(track, { y: 0, scaleY: 1 });
}

function drawMotionStreak(fromIdx, toIdx, p, vel) {
  ctx.clearRect(0, 0, bw, bh);
  if (vel < 0.03) return;

  const gateH = bh * 0.18;
  const totalShift = bh + gateH;
  const yOffset = -p * totalShift;
  const spread = (BLUR_SPREAD_PX * bh / 720) * vel;

  // Composite vertically smeared samples of the moving two-frame film strip.
  const texA = textures[fromIdx];
  const texB = textures[toIdx];
  const alphaPer = (0.68 * vel) / BLUR_SAMPLES;

  for (let s = 0; s < BLUR_SAMPLES; s++) {
    const t = BLUR_SAMPLES === 1 ? 0 : (s / (BLUR_SAMPLES - 1)) * 2 - 1;
    const dy = yOffset + t * spread;
    ctx.globalAlpha = alphaPer;
    if (texA) ctx.drawImage(texA, 0, dy, bw, bh);
    ctx.fillStyle = '#060608';
    ctx.fillRect(0, dy + bh, bw, gateH);
    if (texB) ctx.drawImage(texB, 0, dy + bh + gateH, bw, bh);
  }

  // Crisp vertical luminance speed streaks emphasizing the high-speed gate whip.
  ctx.globalAlpha = vel * 0.28;
  for (let i = 0; i < 14; i++) {
    const x = ((i * 73 + 29) % 100) * 0.01 * bw;
    const h = bh * (0.25 + ((i * 19) % 45) * 0.01);
    const y = (((i * 41) % 100) * 0.01 * bh - p * bh * 2.2 + bh * 4) % (bh + h) - h;
    ctx.fillStyle = i % 3 === 0 ? '#f0a856' : '#ffffff';
    ctx.fillRect(x, y, 1.5, h);
  }
  ctx.globalAlpha = 1;
}

function whipReel() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  mountSlots(from, to);

  const vh = window.innerHeight;
  const gateH = vh * 0.18;
  const travel = vh + gateH;
  const state = { p: 0 };
  let flippedTheme = false;

  gsap.set(canvas, { opacity: 1 });

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'power2.inOut',
    onUpdate() {
      const p = state.p;
      const vel = Math.pow(Math.sin(p * Math.PI), 0.78);
      // Slight mechanical gate-lock rebound right at the final 8% of travel.
      const overshoot = p > 0.88 ? Math.sin(((p - 0.88) / 0.12) * Math.PI) * 14 : 0;
      gsap.set(track, { y: -(p * travel + overshoot), scaleY: 1 + STRETCH_Y * vel });

      const spY = -((p * SPROCKET_TRAVEL) % 44);
      sprockets.forEach((el) => gsap.set(el, { y: spY }));

      drawMotionStreak(from, to, p, vel);
      gsap.set(canvas, { opacity: vel * 0.82 });

      if (!flippedTheme && p >= 0.54) {
        flippedTheme = true;
        document.documentElement.style.background = META[to].bg;
        document.body.style.background = META[to].bg;
        topbar.classList.toggle('is-light', META[to].light);
        trigger.classList.toggle('is-light', META[to].light);
        reelLabel.textContent = META[to].reel;
        triggerLabel.textContent = META[to].label;
      }
    },
    onComplete() {
      active = to;
      busy = false;
      mountSlots(active, 1 - active);
      sprockets.forEach((el) => gsap.set(el, { y: 0 }));
      gsap.set(canvas, { opacity: 0 });
      ctx.clearRect(0, 0, bw, bh);
    },
  });
}

mountSlots(active, 1 - active);
trigger.addEventListener('click', whipReel);
