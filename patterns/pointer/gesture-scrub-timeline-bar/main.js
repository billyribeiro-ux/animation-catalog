/**
 * Timeline scrubbing. Pressing or dragging along the bar sets a target progress; the
 * playhead eases toward it so the preview glides between frames, the clip's currentTime
 * follows the playhead, and the frame chip and HH:MM:SS:FF timecode tick along. Hovering
 * the bar drops a ghost marker at the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 11; // easing rate of the playhead toward the pointer, per second
const FPS = 30; // frame rate of the dailies clip
const FRAMES = 48; // frames in the clip
// ---------------------------------------------------------------------------------------------

const scrub = document.querySelector('[data-scrub]');
const fill = document.querySelector('[data-fill]');
const head = document.querySelector('[data-head]');
const bubble = document.querySelector('[data-bubble]');
const ghost = document.querySelector('[data-ghost]');
const tc = document.querySelector('[data-tc]');
const chip = document.querySelector('[data-chip]');
const video = document.querySelector('[data-video]');

// Tick marks: one per frame, taller at every eighth.
const total = FRAMES - 1;
let tickHtml = '';
for (let i = 0; i <= total; i++) {
  tickHtml += `<i class="tick${i % 8 === 0 ? ' big' : ''}" style="left:${((i / total) * 100).toFixed(3)}%"></i>`;
}
scrub.insertAdjacentHTML('afterbegin', tickHtml);

let ready = false;
let target = 0;
let progress = 0;
let dragging = false;

video.addEventListener('loadeddata', () => {
  ready = true;
  video.currentTime = 0.01;
});

const progressAt = (clientX) => {
  const r = scrub.getBoundingClientRect();
  return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
};

scrub.addEventListener('pointerdown', (event) => {
  scrub.setPointerCapture(event.pointerId);
  dragging = true;
  target = progressAt(event.clientX);
});
scrub.addEventListener('pointermove', (event) => {
  const p = progressAt(event.clientX);
  ghost.style.left = `${(p * 100).toFixed(3)}%`;
  ghost.classList.add('on');
  if (dragging) target = p;
});
scrub.addEventListener('pointerleave', () => ghost.classList.remove('on'));
scrub.addEventListener('pointerup', () => {
  dragging = false;
});
scrub.addEventListener('pointercancel', () => {
  dragging = false;
});

const pad2 = (v) => String(v).padStart(2, '0');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  progress += (target - progress) * (1 - Math.exp(-GLIDE * dt));
  if (Math.abs(target - progress) < 0.0004) progress = target;
  if (ready) {
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : FRAMES / FPS;
    const t = progress * dur;
    if (Math.abs(video.currentTime - t) > dur / (FRAMES * 2)) video.currentTime = t;
  }
  const f = Math.round(progress * total);
  const code = `00:00:${pad2(Math.floor(f / FPS))}:${pad2(f % FPS)}`;
  tc.textContent = code;
  chip.textContent = `F ${pad2(f)} / ${total}`;
  bubble.textContent = `F ${pad2(f)}`;
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;
  head.style.left = `${(progress * 100).toFixed(3)}%`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
