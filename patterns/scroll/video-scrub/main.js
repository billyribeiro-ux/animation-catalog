/**
 * Video scrub. A muted, preloaded clip sits in a pinned scene; scroll scrubs a playhead from zero to
 * the clip's duration and the video seeks to it. Seeks are never queued behind one another: while the
 * element is seeking, the latest playhead waits for `seeked` and is applied then.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SOURCES = ['/assets/sequence.mp4', '/assets/sequence.webm']; // tried in order; the next one is used if a source fails
const FALLBACK_DURATION = 1.6; // seconds, used only if the clip does not report its duration
const FPS = 30; // frame rate of the clip, for the frame readout
const SCRUB = 0.5; // seconds the playhead lags behind the scroll
const PIN_LENGTH = 3; // viewports of scroll the scene stays pinned
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const video = document.querySelector('[data-video]');
const timeReadouts = [...document.querySelectorAll('[data-time], [data-time-2]')];
const frameReadout = document.querySelector('[data-frame]');
const fill = document.querySelector('[data-fill]');

video.addEventListener('error', () => {
  // A clip the engine cannot decode (or cannot fetch) hands over to the next source.
  const next = SOURCES[SOURCES.indexOf(video.getAttribute('src')) + 1];
  if (next) video.setAttribute('src', next);
});

const playhead = { time: 0 };
const seek = () => {
  if (!video.seeking && Math.abs(video.currentTime - playhead.time) > 1 / 120) video.currentTime = playhead.time;
};
video.addEventListener('seeked', seek); // catch up to whatever the scroll asked for while a seek was in flight

const report = () => {
  const seconds = video.currentTime;
  timeReadouts.forEach((readout) => (readout.textContent = seconds.toFixed(2).padStart(5, '0')));
  frameReadout.textContent = String(Math.min(48, Math.floor(seconds * FPS) + 1)).padStart(2, '0');
  gsap.set(fill, { scaleX: playhead.time / duration });
};
let duration = FALLBACK_DURATION;

const ready = () => {
  duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : FALLBACK_DURATION;
  gsap.to(playhead, {
    time: duration - 0.02, // stop on the last frame rather than at the end of the clip
    ease: 'none',
    onUpdate() {
      seek();
      report();
    },
    scrollTrigger: {
      trigger: scene,
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN_LENGTH}`,
      pin: true,
      scrub: SCRUB,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
};
if (video.readyState >= 1) ready();
else video.addEventListener('loadedmetadata', ready, { once: true });
