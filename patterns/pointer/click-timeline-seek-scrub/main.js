/**
 * Timeline seek scrub. Pressing on the timeline seeks the playhead to the press point and
 * shows a magnified time tooltip; dragging scrubs the playhead, the frame readouts, and the
 * preview image frame-by-frame. Everything renders on demand — there is no idle loop — and
 * the tooltip lifts while the pointer is down.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48; // frames in the sequence
const DURATION = 4.7; // seconds the clip runs
const START_PROGRESS = 0.34; // where the playhead rests before anyone touches it
const TICK_EVERY = 0.5; // seconds between ruler ticks
const THUMBS = 16; // filmstrip thumbnails along the track
// ---------------------------------------------------------------------------------------------

const timeline = document.querySelector('[data-timeline]');
const track = timeline.querySelector('[data-track]');
const trackCtx = track.getContext('2d');
const screen = document.querySelector('[data-screen]');
const screenCtx = screen.getContext('2d');
const tip = document.querySelector('[data-tip]');
const tipTime = tip.querySelector('[data-tip-time]');
const tipFrame = tip.querySelector('[data-tip-frame]');
const badge = document.querySelector('[data-badge]');
const current = document.querySelector('[data-current]');
const clock = document.querySelector('[data-clock]');
const playBtn = document.querySelector('[data-play]');
const playIcon = document.querySelector('[data-play-icon]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const images = [];
let ready = false;
let strip = null;
let width = 1;
let trackH = 74;
let progress = START_PROGRESS;
let dragging = false;
let playing = false;
let playRaf = 0;
let playLast = 0;

const pad = (n) => String(n).padStart(2, '0');
const timecode = (t) => `${pad(Math.floor(t / 60))}:${pad(Math.floor(t % 60))}.${pad(Math.floor((t * 100) % 100))}`;

function load() {
  const jobs = [];
  for (let i = 0; i < FRAME_COUNT; i++) {
    const img = new Image();
    img.src = `/assets/sequence/frame-${String(i).padStart(3, '0')}.jpg`;
    jobs.push(
      new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
      })
    );
    images.push(img);
  }
  Promise.all(jobs).then(() => {
    ready = true;
    buildStrip();
    render();
  });
}

function resize() {
  width = Math.max(1, timeline.clientWidth);
  trackH = Math.max(40, timeline.clientHeight);
  track.width = Math.round(width * DPR);
  track.height = Math.round(trackH * DPR);
  trackCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildStrip();
  render();
}

function buildStrip() {
  if (!ready || width < 2) return;
  strip = document.createElement('canvas');
  strip.width = Math.round(width * DPR);
  strip.height = Math.round(trackH * DPR);
  const sctx = strip.getContext('2d');
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cellW = width / THUMBS;
  const cellH = trackH;
  for (let i = 0; i < THUMBS; i++) {
    const img = images[Math.round((i * (FRAME_COUNT - 1)) / (THUMBS - 1))];
    const cropH = img.width / (cellW / cellH);
    const sy = Math.max(0, (img.height - cropH) / 2);
    sctx.globalAlpha = 0.5;
    sctx.drawImage(img, 0, sy, img.width, Math.min(img.height, cropH), i * cellW, 0, cellW, cellH);
  }
  sctx.globalAlpha = 1;
}

function drawScreen() {
  const cw = screen.width;
  const ch = screen.height;
  screenCtx.fillStyle = '#0a0c10';
  screenCtx.fillRect(0, 0, cw, ch);
  const img = images[Math.min(FRAME_COUNT - 1, Math.round(progress * (FRAME_COUNT - 1)))];
  if (!img || !img.complete || !img.naturalWidth) return;
  const scale = Math.min(cw / img.width, ch / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  screenCtx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
}

function drawTrack() {
  const w = width;
  const h = trackH;
  trackCtx.fillStyle = '#14171d';
  trackCtx.fillRect(0, 0, w, h);
  if (strip) trackCtx.drawImage(strip, 0, 0, w, h);

  // Ruler ticks along the top edge.
  const seconds = DURATION / TICK_EVERY;
  trackCtx.font = `500 9px ${MONO}`;
  trackCtx.textAlign = 'left';
  trackCtx.textBaseline = 'top';
  for (let i = 0; i <= seconds; i++) {
    const x = Math.round((i / seconds) * w) + 0.5;
    const major = i % 2 === 0;
    trackCtx.fillStyle = major ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.16)';
    trackCtx.fillRect(x, major ? 6 : 10, 1, major ? 9 : 5);
    if (major && i > 0) {
      trackCtx.fillStyle = 'rgba(255,255,255,0.42)';
      trackCtx.fillText(`0:${pad(i / 2)}`, x + 4, 7);
    }
  }

  // Played region underline.
  const px = progress * w;
  trackCtx.fillStyle = 'rgba(110, 168, 255, 0.28)';
  trackCtx.fillRect(0, h - 3, px, 3);

  // Playhead.
  trackCtx.fillStyle = '#6ea8ff';
  trackCtx.fillRect(Math.round(px) - 1, 0, 2, h);
  trackCtx.beginPath();
  trackCtx.arc(px, h - 16, 7, 0, Math.PI * 2);
  trackCtx.fill();
  trackCtx.strokeStyle = 'rgba(10, 12, 16, 0.7)';
  trackCtx.lineWidth = 2;
  trackCtx.beginPath();
  trackCtx.arc(px, h - 16, 7, 0, Math.PI * 2);
  trackCtx.stroke();
}

function render() {
  const t = progress * DURATION;
  const frameNo = Math.round(progress * (FRAME_COUNT - 1));
  drawScreen();
  drawTrack();
  const tc = timecode(t);
  const fl = `F ${String(frameNo).padStart(3, '0')} / ${String(FRAME_COUNT - 1).padStart(3, '0')}`;
  badge.textContent = fl;
  current.textContent = tc;
  clock.textContent = `${tc} / ${timecode(DURATION)}`;
  tipTime.textContent = tc;
  tipFrame.textContent = `FRAME ${fl.replace('F ', '')}`;
  tip.style.left = `${progress * width}px`;
}

function seekFromEvent(event) {
  const box = timeline.getBoundingClientRect();
  progress = Math.max(0, Math.min(1, (event.clientX - box.left) / Math.max(1, box.width)));
  render();
}

timeline.addEventListener('pointerdown', (event) => {
  dragging = true;
  timeline.setPointerCapture(event.pointerId);
  tip.classList.add('show');
  seekFromEvent(event);
});

timeline.addEventListener('pointermove', (event) => {
  if (dragging) seekFromEvent(event);
});

const endDrag = () => {
  dragging = false;
  tip.classList.remove('show');
};
timeline.addEventListener('pointerup', endDrag);
timeline.addEventListener('pointercancel', endDrag);

playBtn.addEventListener('click', () => {
  playing = !playing;
  playIcon.innerHTML = playing
    ? '<path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/>'
    : '<path d="M4 2.5l9 5.5-9 5.5z"/>';
  if (playing) {
    playLast = performance.now();
    playRaf = requestAnimationFrame(tickPlay);
  } else {
    cancelAnimationFrame(playRaf);
  }
});

function tickPlay(now) {
  if (!playing) return;
  const dt = Math.min(0.05, (now - playLast) / 1000);
  playLast = now;
  progress = (progress + dt / DURATION) % 1;
  render();
  playRaf = requestAnimationFrame(tickPlay);
}

window.addEventListener('resize', resize);
resize();
load();
