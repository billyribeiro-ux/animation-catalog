/**
 * Hover video preview. Each card holds a muted loop under a still of its first frame. On
 * hover the still fades as the loop starts, the thumbnail eases slightly larger and a
 * timecode and progress line follow the playhead; on leave it pauses and settles on the still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START = [0, 16 / 30, 32 / 30]; // where each card's loop begins, in seconds (matches its still)
const SCALE = 1.045; // how far the thumbnail grows while it plays
const STILL_FADE = 0.35; // seconds for the still to give way to the loop
// ---------------------------------------------------------------------------------------------

const stamp = (seconds) => `00:${String(Math.floor(seconds)).padStart(2, '0')}.${String(Math.floor((seconds % 1) * 100)).padStart(2, '0')}`;

const cards = [...document.querySelectorAll('[data-card]')].map((card, at) => ({
  card,
  video: card.querySelector('video'),
  still: card.querySelector('.poster'),
  state: card.querySelector('[data-state]'),
  time: card.querySelector('[data-time]'),
  progress: card.querySelector('[data-progress]'),
  start: START[at],
  playing: false,
}));

cards.forEach((entry) => {
  // Each card parks on its own moment of the clip so the three read as different shots.
  entry.video.addEventListener('loadedmetadata', () => {
    entry.video.currentTime = entry.start;
  });

  entry.card.addEventListener('pointerenter', () => {
    entry.playing = true;
    entry.card.classList.add('is-playing');
    entry.state.textContent = 'Playing';
    if (entry.video.readyState >= 1) entry.video.currentTime = entry.start;
    // The still only leaves once frames are really arriving, so nothing flashes black.
    entry.video
      .play()
      .then(() => {
        if (entry.playing) gsap.to(entry.still, { autoAlpha: 0, duration: STILL_FADE });
      })
      .catch(() => {});
    gsap.to(entry.card.querySelector('.thumb'), { scale: SCALE, duration: 1, ease: 'power3.out' });
  });

  entry.card.addEventListener('pointerleave', () => {
    entry.playing = false;
    entry.card.classList.remove('is-playing');
    entry.state.textContent = 'Still';
    entry.video.pause();
    gsap.to(entry.still, { autoAlpha: 1, duration: STILL_FADE * 1.4 });
    gsap.to(entry.card.querySelector('.thumb'), { scale: 1, duration: 0.8, ease: 'power3.inOut' });
    gsap.to(entry.progress, { scaleX: 0, duration: 0.4 });
    gsap.delayedCall(STILL_FADE * 1.4, () => {
      entry.video.currentTime = entry.start;
      entry.time.textContent = stamp(entry.start);
    });
  });
});

// While a card plays its loop, the timecode and the progress line follow the playhead.
gsap.ticker.add(() => {
  for (const entry of cards) {
    if (!entry.playing) continue;
    const at = entry.video.currentTime;
    entry.time.textContent = stamp(at);
    entry.progress.style.transform = `scaleX(${entry.video.duration ? at / entry.video.duration : 0})`;
  }
});
