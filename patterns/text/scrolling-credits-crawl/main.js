/**
 * Scrolling credits crawl: a centered film-style credit column glides continuously upward
 * through a calibrated top-and-bottom opacity mask and vignette, driven by a pure wall-clock
 * loop so the roll wraps seamlessly without jumps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED_PX_PER_SEC = 72; // upward glide speed in CSS pixels per second
const START_OFFSET_PX = 80; // initial vertical offset so credits are already centered on load
const BASE_TC_SECONDS = 6492; // starting timecode (01:48:12)
// ---------------------------------------------------------------------------------------------

const crawl = document.querySelector('[data-crawl]');
const reel = document.querySelector('[data-reel]');
const tc = document.querySelector('[data-tc]');

// Duplicate the reel once so the upward crawl loops seamlessly with no blank gap.
const clone = reel.cloneNode(true);
clone.setAttribute('aria-hidden', 'true');
crawl.appendChild(clone);

let reelHeight = 1;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function measure() {
  reelHeight = Math.max(1, reel.getBoundingClientRect().height);
}

function formatTimecode(seconds) {
  const whole = Math.floor(seconds);
  const hh = String(Math.floor(whole / 3600)).padStart(2, '0');
  const mm = String(Math.floor((whole % 3600) / 60)).padStart(2, '0');
  const ss = String(whole % 60).padStart(2, '0');
  const ff = String(Math.floor((seconds - whole) * 24)).padStart(2, '0');
  return `${hh}:${mm}:${ss}:${ff}`;
}

function render(now) {
  const elapsed = (now - startTime) / 1000;
  const distance = reduced ? START_OFFSET_PX : (START_OFFSET_PX + elapsed * SPEED_PX_PER_SEC) % reelHeight;
  crawl.style.transform = `translate3d(0, ${-distance.toFixed(2)}px, 0)`;
  tc.textContent = formatTimecode(BASE_TC_SECONDS + elapsed);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  measure();
  render(performance.now());
  requestAnimationFrame(frame);
});

new ResizeObserver(measure).observe(reel);
