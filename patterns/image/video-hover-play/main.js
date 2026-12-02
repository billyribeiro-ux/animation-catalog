/**
 * Video Hover Play: each reel card reveals its looping video preview on pointer enter,
 * scales the media subtly, and drives a live progress rail from video.currentTime.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FADE_DURATION = 0.28; // seconds for the video to crossfade over the poster
const HOVER_SCALE = 1.04; // subtle media zoom while playing
const PLAYBACK_RATE = 1.0; // video playback speed on hover
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];

cards.forEach((card) => {
  const video = card.querySelector('video');
  const media = card.querySelector('.media');
  const bar = card.querySelector('[data-bar]');
  const status = card.querySelector('[data-status]');

  video.playbackRate = PLAYBACK_RATE;

  let rafId = 0;

  function syncBar() {
    if (video.duration > 0) {
      gsap.set(bar, { scaleX: video.currentTime / video.duration });
    }
    if (!video.paused) {
      rafId = requestAnimationFrame(syncBar);
    }
  }

  function start() {
    card.classList.add('is-playing');
    status.textContent = 'Playing';
    video.play().catch(() => {});
    gsap.to(video, { opacity: 1, scale: HOVER_SCALE, duration: FADE_DURATION, ease: 'power2.out' });
    gsap.to(media, { y: -4, duration: FADE_DURATION, ease: 'power2.out' });
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(syncBar);
  }

  function stop() {
    card.classList.remove('is-playing');
    status.textContent = 'Preview';
    video.pause();
    cancelAnimationFrame(rafId);
    gsap.to(video, { opacity: 0, scale: 1, duration: FADE_DURATION, ease: 'power2.inOut' });
    gsap.to(media, { y: 0, duration: FADE_DURATION, ease: 'power2.inOut' });
    gsap.to(bar, { scaleX: 0, duration: 0.2 });
  }

  card.addEventListener('pointerenter', start);
  card.addEventListener('pointerleave', stop);
});
