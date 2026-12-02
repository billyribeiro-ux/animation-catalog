/**
 * Toggle thumb squashing as it moves.
 *
 * A single GSAP timeline sequences volume-preserving squash-and-stretch across the switch
 * travel: pre-launch compression, dramatic mid-flight horizontal elongation, wall impact
 * squash on arrival, and an elastic rebound to a crisp circle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8; // total seconds for anticipation, stretched flight, impact and settle
const STRETCH_X = 1.62; // horizontal stretch factor at peak mid-flight velocity
const SQUASH_Y = 0.64; // vertical compression factor paired with peak stretch
const ACTIVE_COLOR = '#e84a27'; // track color when engaged
const IDLE_COLOR = '#23262b'; // track color when bypassed
// ---------------------------------------------------------------------------------------------

const primary = document.querySelector('[data-toggle]');
const sxEl = document.querySelector('[data-sx]');
const syEl = document.querySelector('[data-sy]');
const stateEl = document.querySelector('[data-state]');
const statusEl = document.querySelector('[data-status]');

document.querySelectorAll('[data-squash-control]').forEach((control) => {
  const thumb = control.querySelector('[data-thumb]');
  const pad = parseFloat(getComputedStyle(control).paddingLeft);
  let on = false;
  let timeline = null;

  function travelDistance() {
    return control.clientWidth - thumb.offsetWidth - pad * 2;
  }

  control.addEventListener('click', () => {
    on = !on;
    control.setAttribute('aria-pressed', String(on));
    if (timeline) timeline.kill();

    const endX = on ? travelDistance() : 0;
    const startX = on ? 0 : travelDistance();
    const midX = travelDistance() * 0.5;
    const isHero = control === primary;

    const tl = gsap.timeline({
      onUpdate() {
        if (!isHero) return;
        sxEl.textContent = Number(gsap.getProperty(thumb, 'scaleX')).toFixed(2);
        syEl.textContent = Number(gsap.getProperty(thumb, 'scaleY')).toFixed(2);
      },
    });
    timeline = tl;

    // 1. Anticipation squash against the starting wall.
    tl.to(
      thumb,
      {
        x: startX + (on ? -3 : 3),
        scaleX: 0.84,
        scaleY: 1.16,
        duration: DURATION * 0.15,
        ease: 'power2.in',
      },
      0,
    )
      // 2. Elongated horizontal squash-and-stretch across mid-track.
      .to(
        thumb,
        {
          x: midX,
          scaleX: STRETCH_X,
          scaleY: SQUASH_Y,
          duration: DURATION * 0.36,
          ease: 'power1.inOut',
        },
        DURATION * 0.15,
      )
      // 3. Impact compression against the opposite wall.
      .to(
        thumb,
        {
          x: endX,
          scaleX: 0.8,
          scaleY: 1.2,
          duration: DURATION * 0.25,
          ease: 'power2.out',
        },
        DURATION * 0.51,
      )
      // 4. Elastic rebound back to a clean sphere.
      .to(
        thumb,
        {
          scaleX: 1,
          scaleY: 1,
          duration: DURATION * 0.24,
          ease: 'elastic.out(1.2, 0.45)',
        },
        DURATION * 0.76,
      )
      .to(
        control,
        {
          backgroundColor: on ? ACTIVE_COLOR : IDLE_COLOR,
          duration: DURATION * 0.58,
          ease: 'power1.inOut',
        },
        DURATION * 0.14,
      );

    if (isHero) {
      stateEl.textContent = on ? 'ENGAGED' : 'OFF';
      statusEl.textContent = on ? 'SATURATION · +4.2 dB' : 'BYPASS · 0.0 dB';
    }
  });
});
