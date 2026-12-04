/**
 * Video scrubber preview. Hovering the timeline pops a thumbnail card above the playhead and
 * it glides with the pointer; a hidden second copy of the video seeks to the hovered
 * timestamp and paints its frame into the card, the way big players generate hover previews.
 * Pressing the timeline scrubs the main video; without hover, playback just runs.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.25;         // how quickly the preview card chases the pointer (0..1)
const POP_TIME = 0.35;       // seconds for the pop in / out
const THUMB_W = 192;         // preview canvas width in px
const THUMB_H = 108;         // preview canvas height in px
// ---------------------------------------------------------------------------------------------

const player = document.querySelector('[data-player]');
const video = document.querySelector('[data-video]');
const seeker = document.querySelector('[data-seek]');
const timeline = document.querySelector('[data-timeline]');
const preview = document.querySelector('[data-preview]');
const thumb = document.querySelector('[data-thumb]');
const stamp = document.querySelector('[data-stamp]');
const fill = document.querySelector('[data-fill]');
const knob = document.querySelector('[data-knob]');
const currentLabel = document.querySelector('[data-current]');
const totalLabel = document.querySelector('[data-total]');
const playButton = document.querySelector('[data-pbtn]');
const iconPlay = document.querySelector('[data-i-play]');
const iconPause = document.querySelector('[data-i-pause]');
const ctx = thumb.getContext('2d');

const format = (s) => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0');
let duration = 0;
let hoverFrac = null;    // hovered fraction along the timeline
let previewFrac = 0.5;   // eased fraction the card sits at
let visible = false;

// Metadata may already be in by the time this module runs, or arrive later.
function initDuration() {
  if (Number.isFinite(video.duration) && video.duration > 0) {
    duration = video.duration;
    totalLabel.textContent = format(duration);
  }
}
if (video.readyState >= 1) initDuration();
else video.addEventListener('loadedmetadata', initDuration);

video.play().catch(() => {});
seeker.addEventListener('seeked', () => {
  if (seeker.readyState < 2) return;
  // Cover-fit the 1200x750 frame into the 16:9 thumbnail window.
  const srcAspect = video.videoWidth / video.videoHeight;
  const dstAspect = THUMB_W / THUMB_H;
  let sw = video.videoWidth;
  let sh = video.videoHeight;
  let sx = 0;
  let sy = 0;
  if (srcAspect > dstAspect) {
    sw = sh * dstAspect;
    sx = (video.videoWidth - sw) / 2;
  } else {
    sh = sw / dstAspect;
    sy = (video.videoHeight - sh) / 2;
  }
  ctx.drawImage(seeker, sx, sy, sw, sh, 0, 0, THUMB_W, THUMB_H);
});

gsap.set(preview, { scale: 0.85, y: 8 });
function showPreview() {
  visible = true;
  gsap.killTweensOf(preview);
  gsap.to(preview, { autoAlpha: 1, scale: 1, y: 0, duration: POP_TIME, ease: 'power3.out' });
}
function hidePreview() {
  visible = false;
  gsap.killTweensOf(preview);
  gsap.to(preview, { autoAlpha: 0, scale: 0.85, y: 8, duration: POP_TIME, ease: 'power3.in' });
}

function fractionFrom(event) {
  const r = timeline.getBoundingClientRect();
  return Math.min(1, Math.max(0, (event.clientX - r.left) / r.width));
}

timeline.addEventListener('pointerenter', (event) => {
  hoverFrac = fractionFrom(event);
  previewFrac = hoverFrac;
  showPreview();
});
timeline.addEventListener('pointermove', (event) => {
  hoverFrac = fractionFrom(event);
});
timeline.addEventListener('pointerleave', hidePreview);

let scrubbing = false;
timeline.addEventListener('pointerdown', (event) => {
  scrubbing = true;
  timeline.setPointerCapture(event.pointerId);
  if (duration) video.currentTime = fractionFrom(event) * duration;
});
timeline.addEventListener('pointermove', (event) => {
  if (scrubbing && duration) video.currentTime = fractionFrom(event) * duration;
});
function endScrub() {
  scrubbing = false;
}
timeline.addEventListener('pointerup', endScrub);
timeline.addEventListener('pointercancel', endScrub);

playButton.addEventListener('click', () => {
  if (video.paused) {
    video.play().catch(() => {});
  } else {
    video.pause();
  }
});
function syncIcon() {
  const paused = video.paused;
  iconPlay.style.display = paused ? 'block' : 'none';
  iconPause.style.display = paused ? 'none' : 'block';
  playButton.setAttribute('aria-label', paused ? 'Play' : 'Pause');
}
video.addEventListener('play', syncIcon);
video.addEventListener('pause', syncIcon);

function frame() {
  if (duration) {
    const p = video.currentTime / duration;
    fill.style.width = p * 100 + '%';
    knob.style.left = p * 100 + '%';
    currentLabel.textContent = format(video.currentTime);
  }
  if (visible && hoverFrac !== null && duration) {
    previewFrac += (hoverFrac - previewFrac) * FOLLOW;
    // The card is positioned relative to the player; keep it inside the player's width.
    const playerRect = player.getBoundingClientRect();
    const tlRect = timeline.getBoundingClientRect();
    const minX = THUMB_W / 2 + 6;
    const maxX = playerRect.width - THUMB_W / 2 - 6;
    const x = Math.min(maxX, Math.max(minX, tlRect.left - playerRect.left + previewFrac * tlRect.width));
    preview.style.left = x - THUMB_W / 2 + 'px';
    const t = hoverFrac * duration;
    stamp.textContent = format(t);
    if (!seeker.seeking && Math.abs(seeker.currentTime - t) > 0.02) {
      seeker.currentTime = t;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
