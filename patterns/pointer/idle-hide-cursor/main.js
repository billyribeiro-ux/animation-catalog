/**
 * Idle hide cursor.
 *
 * Tracks the time since the last pointer or keyboard event. While active, the cursor ring and
 * cinema HUD remain crisp and a circular countdown arc shows the remaining grace window. Once
 * inactivity passes IDLE_MS, the cursor reticle and HUD dissolve over FADE_MS and the stage
 * applies `cursor: none`, leaving an unobstructed screening frame. Any movement wakes it again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_MS = 1350; // milliseconds of stillness before hiding begins
const FADE_MS = 750; // milliseconds for cursor and chrome to fade away
const RING_RADIUS = 26; // radius of the SVG countdown arc
const CURSOR_LERP = 18; // exponential tracking speed for the custom ring
// ---------------------------------------------------------------------------------------------

const cinema = document.querySelector('[data-cinema]');
const film = document.querySelector('[data-film]');
const scrim = document.querySelector('[data-scrim]');
const chrome = document.querySelector('[data-chrome]');
const subtitle = document.querySelector('[data-subtitle]');
const statusText = document.querySelector('[data-status]');
const statusDot = document.querySelector('[data-dot]');
const cursorEl = document.querySelector('[data-cursor]');
const cursorLabel = document.querySelector('[data-cursor-label]');
const ring = document.querySelector('[data-ring]');
const progressFill = document.querySelector('[data-progress]');
const timecode = document.querySelector('[data-timecode]');

const circumference = 2 * Math.PI * RING_RADIUS;
ring.setAttribute('stroke-dasharray', `${circumference.toFixed(2)}`);
ring.setAttribute('stroke-dashoffset', '0');

let startTime = performance.now();
let lastActivity = startTime;
let targetX = window.innerWidth * 0.56;
let targetY = window.innerHeight * 0.44;
let curX = targetX;
let curY = targetY;

function wake(x, y) {
  lastActivity = performance.now();
  if (typeof x === 'number' && typeof y === 'number') {
    targetX = x;
    targetY = y;
  }
}

window.addEventListener('pointermove', (event) => wake(event.clientX, event.clientY));
window.addEventListener('pointerdown', (event) => wake(event.clientX, event.clientY));
window.addEventListener('keydown', () => wake());
window.addEventListener('resize', () => {
  targetX = Math.min(targetX, window.innerWidth - 40);
  targetY = Math.min(targetY, window.innerHeight - 40);
});

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

let prevNow = startTime;
function frame(now) {
  const dt = Math.min(0.1, (now - prevNow) / 1000);
  prevNow = now;
  const elapsed = (now - startTime) / 1000;
  const idleFor = now - lastActivity;

  // Smooth cursor ring follow.
  const follow = 1 - Math.exp(-CURSOR_LERP * dt);
  curX += (targetX - curX) * follow;
  curY += (targetY - curY) * follow;

  // Compute remaining countdown and fade visibility (1 = awake, 0 = hidden).
  const remaining = Math.max(0, IDLE_MS - idleFor);
  const ratio = remaining / IDLE_MS;
  const fadeProgress = idleFor <= IDLE_MS ? 0 : Math.min(1, (idleFor - IDLE_MS) / FADE_MS);
  const visibility = 1 - fadeProgress * fadeProgress * (3 - 2 * fadeProgress);
  const isIdle = fadeProgress > 0.65;

  cinema.classList.toggle('is-idle', isIdle);

  // Update countdown SVG arc.
  ring.setAttribute('stroke-dashoffset', `${(circumference * (1 - ratio)).toFixed(2)}`);

  // Apply visibility to cursor and screening chrome.
  const cursorScale = 0.62 + 0.38 * visibility;
  cursorEl.style.opacity = visibility.toFixed(3);
  cursorEl.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) scale(${cursorScale.toFixed(3)})`;

  chrome.style.opacity = visibility.toFixed(3);
  chrome.style.transform = `translate3d(0, ${((1 - visibility) * 14).toFixed(1)}px, 0)`;
  scrim.style.opacity = visibility.toFixed(3);

  // Shift subtitle gently downward into the cleared space when controls hide.
  subtitle.style.transform = `translate3d(-50%, ${((1 - visibility) * 34).toFixed(1)}px, 0)`;

  if (remaining > 0) {
    const secs = (remaining / 1000).toFixed(1);
    statusText.textContent = `POINTER ACTIVE · ${secs}s`;
    cursorLabel.textContent = `HIDE IN ${secs}s`;
    statusDot.style.background = '#6ee7b7';
  } else {
    statusText.textContent = 'IDLE · HIDING CURSOR';
    cursorLabel.textContent = 'IDLE';
    statusDot.style.background = '#f59e0b';
  }

  // Subtle ambient film playback so the screening frame stays alive while chrome fades.
  const filmScale = 1.03 + Math.sin(elapsed * 0.25) * 0.025;
  const filmShiftX = Math.sin(elapsed * 0.18) * 14;
  film.style.transform = `translate3d(${filmShiftX.toFixed(1)}px, 0, 0) scale(${filmScale.toFixed(4)})`;

  const playSec = 74 + (elapsed % 154);
  timecode.textContent = formatTime(playSec);
  progressFill.style.transform = `scaleX(${(playSec / 228).toFixed(4)})`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
