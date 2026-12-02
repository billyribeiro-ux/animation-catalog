/**
 * Marquee velocity. A band of type drifts sideways forever, and its speed follows the
 * page: scrolling adds momentum in the direction of travel, so the band surges and leans
 * when the reader flicks, then glides back to its resting drift. Scrolling up runs it the
 * other way.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 80; // pixels per second while the page is at rest
const BOOST = 0.35; // band pixels per second added for every pixel per second of scroll
const MAX_BOOST = 1600; // cap on that extra speed
const DECAY = 3; // seconds for a surge to fade to about a third of its peak
const SKEW = 10; // degrees the band leans at full surge
const SKEW_AT = 400; // boost in pixels per second at which it leans that far
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const readout = document.querySelector('[data-speed]');
const heading = document.querySelector('[data-direction]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Without motion the band stays still.
if (!reduced) {
  document.fonts.ready.then(() => {
    const setX = gsap.quickSetter(track, 'x', 'px');
    const setSkew = gsap.quickSetter(track, 'skewX', 'deg');
    const wrap = gsap.utils.wrap(-track.children[0].offsetWidth, 0);

    let x = 0;
    let boost = 0;
    let skew = 0;
    let direction = 1; // 1 while scrolling down, which runs the band to the left
    let last = window.scrollY;

    gsap.ticker.add((time, deltaMS) => {
      const dt = Math.min(deltaMS, 100) / 1000;
      const y = window.scrollY;
      if (y !== last) {
        direction = y > last ? 1 : -1;
        boost = Math.max(boost, Math.min((Math.abs(y - last) / dt) * BOOST, MAX_BOOST));
        last = y;
      }

      boost *= Math.exp(-dt / DECAY);
      x = wrap(x - direction * (BASE_SPEED + boost) * dt);
      setX(x);

      const lean = gsap.utils.clamp(-SKEW, SKEW, (direction * boost * SKEW) / SKEW_AT);
      skew += (lean - skew) * Math.min(1, dt * 10);
      setSkew(-skew);

      readout.textContent = `${String(Math.round(BASE_SPEED + boost)).padStart(4, '0')} px/s`;
      heading.textContent = direction > 0 ? '←' : '→';
    });
  });
}
