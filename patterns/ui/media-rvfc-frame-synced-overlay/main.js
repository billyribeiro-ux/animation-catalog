/**
 * Scroll-scrubbed race clip with frame-synced telemetry.
 *
 * The scroll position sets video.currentTime directly, and the black telemetry strip is
 * repainted inside requestVideoFrameCallback: speed, distance and the frame-time chip are
 * all derived from the metadata of the frame the screen actually presents (its mediaTime),
 * so the numbers change with the picture and never run ahead of or behind it. The race
 * model here is the same one the clip was baked with, so the boards and the finish line in
 * the picture always agree with the readouts. If the browser offers no frame callback, a
 * seek-driven fallback keeps the strip honest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FPS = 12; // frame rate of the baked clip
const DUR = 10; // seconds of the baked clip
const V = 9.55; // raw top speed of the race model (shared with the clip bake)
const T1 = 2.2; // seconds the runner spends accelerating
const T2 = 6.8; // seconds the runner holds top speed until
const TR = 9.4; // second the hips cross the 100 m line
const PEAK = 13.4; // full-scale of the speed bar, m/s
const FRAMES = Math.round(DUR * FPS); // frames in the baked clip
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- the race model, identical to the bake -----------------------------------------------
function rawV(t) {
  if (t <= 0) return 0;
  if (t < T1) return V * Math.pow(t / T1, 1.7);
  if (t < T2) return V;
  if (t < TR) return V * (1 - 0.28 * Math.pow((t - T2) / (TR - T2), 1.5));
  return V * (1 - 0.28) * Math.exp(-(t - TR) * 1.6);
}
const STEP = 1 / 240;
const table = [0];
for (let t = STEP; t <= DUR + 1e-9; t += STEP) {
  table.push(table[table.length - 1] + rawV(t - STEP / 2) * STEP);
}
function distRaw(t) {
  const i = Math.min(table.length - 2, Math.max(0, Math.floor(t / STEP)));
  const f = Math.min(1, Math.max(0, t / STEP - i));
  return table[i] + (table[i + 1] - table[i]) * f;
}
const K = 100 / distRaw(TR); // metres per raw unit: the hips cross the line at TR
const speedAt = (t) => rawV(t) * K;
const distAt = (t) => Math.min(100, distRaw(t) * K);

// --- elements --------------------------------------------------------------------------------
const reel = document.querySelector('.reel');
const video = document.querySelector('.clip');
const strip = document.querySelector('.strip');
const sctx = strip.getContext('2d');

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = 'Inter, system-ui, sans-serif';
const GREEN = '#58c98a';
const PAPER = '#f4f2ea';
const DIM = '#8fae9c';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let SW = 8;
let SH = 78;

function sizeStrip() {
  SW = Math.max(8, reel.clientWidth);
  SH = window.matchMedia('(max-width: 700px), (max-height: 480px)').matches ? 62 : 78;
  strip.width = Math.round(SW * DPR);
  strip.height = Math.round(SH * DPR);
  strip.style.height = SH + 'px';
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// --- the telemetry strip ---------------------------------------------------------------------
let shown = { t: -1, n: -1 };

function paint(mediaTime, frameNo) {
  if (mediaTime === shown.t && frameNo === shown.n) return;
  shown = { t: mediaTime, n: frameNo };

  const speed = speedAt(mediaTime);
  const dist = distAt(mediaTime);
  const big = SW < 620 ? 20 : 30;
  const gap = SW < 620 ? 14 : 26;

  sctx.fillStyle = '#0b0e0c';
  sctx.fillRect(0, 0, SW, SH);

  // speed
  const lx = gap;
  sctx.fillStyle = DIM;
  sctx.font = `600 ${SW < 620 ? 9 : 10}px ${SANS}`;
  sctx.textAlign = 'left';
  sctx.textBaseline = 'alphabetic';
  sctx.fillText('SPEED', lx, SH * 0.27);
  sctx.fillStyle = PAPER;
  sctx.font = `700 ${big}px ${MONO}`;
  sctx.fillText(speed.toFixed(1), lx, SH * 0.72);
  const vx = lx + sctx.measureText(speed.toFixed(1)).width + 7;
  sctx.fillStyle = DIM;
  sctx.font = `500 ${SW < 620 ? 11 : 13}px ${SANS}`;
  sctx.fillText('m/s', vx, SH * 0.72);
  const barW = Math.min(150, SW * 0.2);
  sctx.fillStyle = 'rgba(244,242,234,0.16)';
  sctx.fillRect(lx, SH * 0.82, barW, 4);
  sctx.fillStyle = GREEN;
  sctx.fillRect(lx, SH * 0.82, barW * Math.min(1, speed / PEAK), 4);

  // distance
  const dx = Math.max(lx + barW + gap * 1.6, SW * 0.4);
  sctx.fillStyle = DIM;
  sctx.font = `600 ${SW < 620 ? 9 : 10}px ${SANS}`;
  sctx.fillText('DISTANCE', dx, SH * 0.27);
  sctx.fillStyle = PAPER;
  sctx.font = `700 ${big}px ${MONO}`;
  sctx.fillText(dist.toFixed(1), dx, SH * 0.72);
  const dW = dx + sctx.measureText(dist.toFixed(1)).width + 7;
  sctx.fillStyle = DIM;
  sctx.font = `500 ${SW < 620 ? 11 : 13}px ${SANS}`;
  sctx.fillText('m', dW, SH * 0.72);
  const trackW = Math.min(200, SW - dx - gap * 3.4);
  if (trackW > 40) {
    sctx.fillStyle = 'rgba(244,242,234,0.16)';
    sctx.fillRect(dx, SH * 0.82, trackW, 4);
    sctx.fillStyle = GREEN;
    sctx.fillRect(dx, SH * 0.82, trackW * Math.min(1, dist / 100), 4);
    sctx.fillStyle = PAPER;
    sctx.fillRect(dx + trackW - 2, SH * 0.82 - 3, 2, 10);
  }

  // the chip that reads the presented frame's own time
  const label = `t ${mediaTime.toFixed(2)} s · frame ${String(frameNo).padStart(3, '0')}`;
  sctx.font = `600 ${SW < 620 ? 11 : 13}px ${MONO}`;
  const tw = sctx.measureText(label).width;
  const chW = tw + 26;
  const chH = SW < 620 ? 28 : 36;
  const chX = SW - gap - chW;
  const chY = (SH - chH) / 2;
  sctx.fillStyle = GREEN;
  sctx.beginPath();
  sctx.roundRect(chX, chY, chW, chH, chH / 2);
  sctx.fill();
  sctx.fillStyle = '#0b0e0c';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText(label, chX + chW / 2, chY + chH / 2 + 1);
  sctx.textAlign = 'left';
  sctx.textBaseline = 'alphabetic';
}

// --- scrubbing and the frame callback --------------------------------------------------------
let duration = DUR;
let lastProgress = 0;

function seek(progress) {
  lastProgress = progress;
  if (!duration) return;
  const t = Math.min(duration - 0.001, Math.max(0, progress * duration));
  if (Math.abs(video.currentTime - t) > 0.004) video.currentTime = t;
}

function onMeta() {
  if (video.duration > 0) duration = video.duration;
  seek(lastProgress);
}
if (video.readyState >= 1) onMeta();
else {
  video.addEventListener('loadedmetadata', onMeta, { once: true });
  video.addEventListener('loadeddata', onMeta, { once: true });
}

const canRvfc = typeof video.requestVideoFrameCallback === 'function';
let lastPresented = -1e9;
if (canRvfc) {
  const onFrame = (now, meta) => {
    lastPresented = performance.now();
    paint(meta.mediaTime, Math.min(FRAMES, Math.max(1, Math.round(meta.mediaTime * FPS) + 1)));
    video.requestVideoFrameCallback(onFrame);
  };
  video.requestVideoFrameCallback(onFrame);
}
// Fallback for browsers without the frame callback: repaint from the seek target.
video.addEventListener('seeked', () => {
  setTimeout(() => {
    if (performance.now() - lastPresented > 350) {
      const t = video.currentTime;
      paint(t, Math.min(FRAMES, Math.max(1, Math.round(t * FPS) + 1)));
    }
  }, 140);
});

ScrollTrigger.create({
  trigger: '.scroller',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    seek(self.progress);
  },
});

const ro = new ResizeObserver(() => {
  const { t, n } = shown;
  sizeStrip();
  shown = { t: -1, n: -1 };
  paint(t === -1 ? 0 : t, n === -1 ? 1 : n);
});
ro.observe(reel);
sizeStrip();
paint(0, 1);
seek(0);
