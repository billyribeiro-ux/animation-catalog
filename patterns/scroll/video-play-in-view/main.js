/**
 * Reels that play only while they are on screen.
 *
 * One IntersectionObserver watches every reel. While at least THRESHOLD of a reel is inside the
 * viewport it plays; the moment it drops below that share it pauses and holds its frame. A state
 * pill and a dimmed veil make the hand-off visible.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 0.4; // share of a reel that must be visible before it plays
const ROOT_MARGIN = '0px'; // positive values start reels just before they enter, e.g. '100px'
const PAUSE_ON_HIDE = true; // pause every reel while the tab is hidden
// ---------------------------------------------------------------------------------------------

const films = [...document.querySelectorAll('[data-film]')].map((element) => ({
  element,
  video: element.querySelector('video'),
  label: element.querySelector('[data-label]'),
  ratio: 0,
}));

for (const film of films) {
  // Loading a source resets playbackRate to its default, so set both.
  film.video.defaultPlaybackRate = film.video.playbackRate = Number(film.element.dataset.rate) || 1;
}

const setPlaying = (film, on) => {
  film.element.classList.toggle('is-playing', on);
  film.element.classList.toggle('is-paused', !on);
  film.label.textContent = on ? 'Playing' : 'Paused';
  if (on) {
    // Autoplay can still be refused: keep the state honest instead of surfacing a rejection.
    film.video.play().catch(() => setPlaying(film, false));
  } else {
    film.video.pause();
  }
};

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const film = films.find((item) => item.element === entry.target);
      film.ratio = entry.intersectionRatio;
      if (document.hidden && PAUSE_ON_HIDE) continue;
      setPlaying(film, film.ratio >= THRESHOLD);
    }
  },
  { threshold: [0, THRESHOLD, 1], rootMargin: ROOT_MARGIN }
);
films.forEach((film) => observer.observe(film.element));

// A hidden tab should not keep decoding video; resume whatever is still in view on return.
document.addEventListener('visibilitychange', () => {
  films.forEach((film) => {
    if (film.ratio < THRESHOLD) return;
    if (document.hidden && PAUSE_ON_HIDE) setPlaying(film, false);
    else if (!document.hidden) setPlaying(film, true);
  });
});
