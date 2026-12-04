/**
 * Tactile pill switch. Each click stretches the thumb along its travel (squash and stretch),
 * squashes it on impact and settles it on an elastic spring, while the track colour follows.
 * Travel distance is measured from the layout, so one code path drives every switch size.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRETCH = 1.45; // thumb scaleX while mid-flight
const FLIGHT_COMPRESS = 0.72; // thumb scaleY while stretched
const IMPACT_SQUASH = 0.8; // thumb scaleX at the moment it lands
const IMPACT_TALL = 1.18; // thumb scaleY at the moment it lands
const PREP = 0.16; // seconds of stretch before the travel starts
const FLIGHT = 0.72; // seconds of travel
const IMPACT = 0.1; // seconds of landing squash
const SETTLE = 0.85; // seconds of elastic settle after landing
const SETTLE_EASE = 'elastic.out(1, 0.42)';
const MOVE_EASE = 'power2.inOut';
const TRACK_ON = '#1e8a5b';
const TRACK_OFF = '#dcd6c4';
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.switch').forEach((el) => {
  const thumb = el.querySelector('.thumb');
  const isOn = () => el.getAttribute('aria-pressed') === 'true';
  const pad = thumb.offsetLeft;
  const travel = el.clientWidth - thumb.offsetWidth - pad * 2;

  gsap.set(el, { backgroundColor: isOn() ? TRACK_ON : TRACK_OFF });
  gsap.set(thumb, { x: isOn() ? travel : 0 });

  el.addEventListener('click', () => {
    const on = !isOn();
    el.setAttribute('aria-pressed', String(on));
    gsap.to(el, {
      backgroundColor: on ? TRACK_ON : TRACK_OFF,
      duration: 0.55,
      ease: 'power1.inOut',
      overwrite: 'auto',
    });
    if (el._spring) el._spring.kill();
    el._spring = gsap
      .timeline()
      .to(thumb, { scaleX: STRETCH, scaleY: FLIGHT_COMPRESS, duration: PREP, ease: 'power2.out', overwrite: 'auto' })
      .to(thumb, { x: on ? travel : 0, duration: FLIGHT, ease: MOVE_EASE }, PREP * 0.35)
      .to(thumb, { scaleX: IMPACT_SQUASH, scaleY: IMPACT_TALL, duration: IMPACT, ease: 'power1.out' }, PREP * 0.35 + FLIGHT)
      .to(thumb, { scaleX: 1, scaleY: 1, duration: SETTLE, ease: SETTLE_EASE });
  });
});
