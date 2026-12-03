/**
 * Chromatic flash cut: splits the viewport image and display typography into offset RGB
 * channels with horizontal scan micro-shifts and a luminous flash peak before snapping
 * cleanly into the incoming scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // total seconds for the chromatic split, flash cut and convergence
const MAX_SPLIT_PX = 48; // peak horizontal separation of red and blue channels (px)
const MICRO_SHIFT_PX = 32; // peak horizontal scan-strip displacement (px)
const SLICE_COUNT = 8; // horizontal micro-shift scan strips during the cut
const FLASH_STRENGTH = 0.28; // peak luminous flash overlay opacity at the cut point
const BUFFER_W = 480; // offscreen RGB channel width for lightweight software compositing
const BUFFER_H = 270;
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const copies = views.map((v) => v.querySelector('[data-copy]'));
const topbar = document.querySelector('[data-topbar]');
const readout = document.querySelector('[data-channel-readout]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const SCENES = [
  { src: '/assets/abstract-01.jpg', bg: '#090a0f', light: false, nextLabel: 'Cut to Session 02', readout: 'CH 01 / 02 — 48KHZ' },
  { src: '/assets/abstract-06.jpg', bg: '#ece8df', light: true, nextLabel: 'Cut to Session 01', readout: 'CH 02 / 02 — 96KHZ' },
];

const channels = [null, null];
let active = 0;
let busy = false;
let cw = 1;
let ch = 1;

function makeChannel(img, tint) {
  const c = document.createElement('canvas');
  c.width = BUFFER_W;
  c.height = BUFFER_H;
  const g = c.getContext('2d');
  const scale = Math.max(BUFFER_W / img.naturalWidth, BUFFER_H / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  g.drawImage(img, (BUFFER_W - dw) / 2, (BUFFER_H - dh) / 2, dw, dh);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = tint;
  g.fillRect(0, 0, BUFFER_W, BUFFER_H);
  g.globalCompositeOperation = 'source-over';
  return c;
}

SCENES.forEach((scene, idx) => {
  const img = new Image();
  img.onload = () => {
    channels[idx] = {
      r: makeChannel(img, '#ff1028'),
      g: makeChannel(img, '#14ff48'),
      b: makeChannel(img, '#1840ff'),
    };
  };
  img.src = scene.src;
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = Math.max(1, window.innerWidth);
  ch = Math.max(1, window.innerHeight);
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function drawChroma(sceneIdx, progress, direction) {
  const chSet = channels[sceneIdx];
  const env = Math.sin(progress * Math.PI);
  const power = Math.pow(Math.max(0, env), 0.72);
  const jitter = Math.sin(progress * Math.PI * 11) * 0.22;
  const split = (MAX_SPLIT_PX * power + MAX_SPLIT_PX * 0.18 * jitter * power) * direction;
  const baseShift = Math.sin(progress * Math.PI * 5) * MICRO_SHIFT_PX * 0.55 * power;

  // Always composite additive R + G + B channels against black so the sum reconstructs
  // true image tones instead of clipping to solid white on light scenes.
  ctx.clearRect(0, 0, cw, ch);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, cw, ch);

  if (chSet) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.96;
    ctx.drawImage(chSet.r, baseShift - split, 0, cw, ch);
    ctx.drawImage(chSet.g, baseShift * 0.35, 0, cw, ch);
    ctx.drawImage(chSet.b, baseShift + split, 0, cw, ch);

    // Horizontal scan strips with heightened micro-shifts and RGB fringe.
    const bandH = ch / SLICE_COUNT;
    for (let i = 0; i < SLICE_COUNT; i++) {
      const wave = Math.sin(i * 2.7 + progress * 19);
      if (Math.abs(wave) < 0.32) continue;
      const sy = i * bandH;
      const offset = wave * MICRO_SHIFT_PX * 1.55 * power;
      const extraSplit = split * 1.5;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, sy, cw, bandH * 0.76);
      ctx.clip();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#07080c';
      ctx.fillRect(0, sy, cw, bandH * 0.76);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(chSet.r, offset - extraSplit, 0, cw, ch);
      ctx.drawImage(chSet.g, offset * 0.5, 0, cw, ch);
      ctx.drawImage(chSet.b, offset + extraSplit, 0, cw, ch);
      ctx.restore();
    }
  }

  // Prismatic flash flare and horizontal cut bar near the midpoint without washing out.
  const flash = Math.exp(-(((progress - 0.5) / 0.14) ** 2)) * FLASH_STRENGTH;
  ctx.globalCompositeOperation = 'source-over';
  if (flash > 0.01) {
    const grad = ctx.createLinearGradient(0, 0, cw, 0);
    grad.addColorStop(0, `rgba(255, 34, 84, ${flash * 0.85})`);
    grad.addColorStop(0.5, `rgba(255, 255, 255, ${flash * 0.75})`);
    grad.addColorStop(1, `rgba(0, 232, 255, ${flash * 0.85})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.65, flash * 1.8)})`;
    const barH = Math.max(3, ch * 0.05 * flash);
    ctx.fillRect(0, ch * 0.5 - barH / 2, cw, barH);
  }
  ctx.globalAlpha = 1;
}

function applyCopySplit(el, progress, direction) {
  const env = Math.sin(progress * Math.PI);
  const power = Math.pow(Math.max(0, env), 0.78);
  const dx = Math.sin(progress * Math.PI * 4) * 18 * power * direction;
  const rgb = Math.round(24 * power);
  gsap.set(el, { x: dx, skewX: dx * 0.22 });
  el.style.textShadow = rgb > 1
    ? `${-rgb}px 0 rgba(255, 36, 86, 0.85), ${rgb}px 0 rgba(0, 232, 255, 0.85)`
    : '';
}

function cutToNext() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const direction = to === 1 ? 1 : -1;
  const state = { p: 0 };
  let swapped = false;

  views[from].classList.add('is-transitioning');
  gsap.set(canvas, { opacity: 1 });
  gsap.set(views[from].querySelector('.view__bg'), { opacity: 0 });
  gsap.set(views[from].querySelector('.view__scrim'), { opacity: 0.45 });

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'power2.inOut',
    onUpdate() {
      const p = state.p;
      if (!swapped && p >= 0.5) {
        swapped = true;
        views[from].classList.remove('is-active', 'is-transitioning');
        views[to].classList.add('is-active', 'is-transitioning');
        gsap.set(views[to].querySelector('.view__bg'), { opacity: 0 });
        gsap.set(views[to].querySelector('.view__scrim'), { opacity: 0.55 });
        topbar.classList.toggle('is-light', SCENES[to].light);
        trigger.classList.toggle('is-light', SCENES[to].light);
        triggerLabel.textContent = SCENES[to].nextLabel;
        readout.textContent = SCENES[to].readout;
        copies[from].style.textShadow = '';
        gsap.set(copies[from], { x: 0, skewX: 0 });
      }
      const currentIdx = swapped ? to : from;
      drawChroma(currentIdx, p, direction);
      applyCopySplit(copies[currentIdx], p, direction);

      // Crossfade crisp DOM back in cleanly at the tail of the cut.
      const tail = p > 0.78 ? (p - 0.78) / 0.22 : 0;
      if (tail > 0) {
        gsap.set(canvas, { opacity: 1 - tail });
        gsap.set(views[to].querySelector('.view__bg'), { opacity: (SCENES[to].light ? 0.62 : 0.72) * tail });
        gsap.set(views[to].querySelector('.view__scrim'), { opacity: 0.55 + 0.45 * tail });
      }
    },
    onComplete() {
      active = to;
      busy = false;
      views[to].classList.remove('is-transitioning');
      gsap.set(canvas, { opacity: 0 });
      gsap.set(views[from].querySelector('.view__bg'), { clearProps: 'opacity' });
      gsap.set(views[from].querySelector('.view__scrim'), { clearProps: 'opacity' });
      gsap.set(views[to].querySelector('.view__bg'), { clearProps: 'opacity' });
      gsap.set(views[to].querySelector('.view__scrim'), { clearProps: 'opacity' });
      copies[to].style.textShadow = '';
      gsap.set(copies[to], { x: 0, skewX: 0 });
    },
  });
}

trigger.addEventListener('click', cutToNext);
