/**
 * Scrolling ticker contrast. Three stacked horizontal ticker bands loop seamlessly at
 * alternating directions and speeds, pairing filled solid type, hollow outlined type, and
 * alternating solid/outline rhythm across dark and inverted light strips.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED_SCALE = 1.0; // global multiplier for all three ticker band speeds
const INITIAL_OFFSET_SEC = 1.4; // warm-start offset so bands begin mid-phrase
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tracks = [...document.querySelectorAll('[data-ticker]')].map((track) => {
  const source = track.firstElementChild;
  // Clone twice so even wide viewports stay seamlessly filled at every wrap point.
  const cloneA = source.cloneNode(true);
  const cloneB = source.cloneNode(true);
  cloneA.setAttribute('aria-hidden', 'true');
  cloneB.setAttribute('aria-hidden', 'true');
  track.append(cloneA, cloneB);
  return {
    track,
    source,
    speed: Number(track.dataset.speed) || -120,
    width: 1,
  };
});

function measure() {
  for (const item of tracks) {
    item.width = Math.max(1, item.source.getBoundingClientRect().width);
  }
}

function render(elapsed) {
  const t = reduced ? 0 : elapsed + INITIAL_OFFSET_SEC;
  for (const item of tracks) {
    const raw = (t * item.speed * SPEED_SCALE) % item.width;
    // Keep offset in [-width, 0) so the first two copies always cover the viewport.
    const x = raw > 0 ? raw - item.width : raw;
    item.track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
  }
}

document.fonts.ready.then(() => {
  measure();
  window.addEventListener('resize', measure);

  const t0 = performance.now();
  render(0);

  function frame(now) {
    render((now - t0) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
