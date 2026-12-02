/**
 * Hover image tilt-shift: a razor-sharp image layer sits over a strongly blurred twin and
 * is masked by a soft linear-gradient focal band whose vertical position and tilt angle
 * track the pointer, paired with optical viewfinder guides.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REST_FOCUS_Y = 18; // resting focal plane position as % of frame height
const BAND_HALF = 9.5; // half-width of the fully sharp core band (% of height)
const FEATHER = 12; // soft blur falloff distance on each side of the sharp band (%)
const MAX_TILT_DEG = 18; // maximum focal plane tilt angle at left/right edges
const FOLLOW_DURATION = 0.42; // seconds the focal plane lags behind pointer motion
const RESET_DURATION = 0.7; // seconds to glide back to resting horizon on leave
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-tilt-stage]');
const sharp = stage.querySelector('[data-sharp]');
const guide = stage.querySelector('[data-guide]');
const pip = stage.querySelector('[data-pip]');
const telemetry = document.querySelector('[data-telemetry]');

const plane = { y: REST_FOCUS_Y, tilt: 0 };

function render() {
  const angle = 180 + plane.tilt;
  const s0 = (plane.y - BAND_HALF - FEATHER).toFixed(2);
  const s1 = (plane.y - BAND_HALF).toFixed(2);
  const s2 = (plane.y + BAND_HALF).toFixed(2);
  const s3 = (plane.y + BAND_HALF + FEATHER).toFixed(2);
  const mask = `linear-gradient(${angle.toFixed(2)}deg, transparent ${s0}%, #000 ${s1}%, #000 ${s2}%, transparent ${s3}%)`;

  sharp.style.maskImage = mask;
  sharp.style.webkitMaskImage = mask;

  const bandHeight = stage.clientHeight * ((BAND_HALF * 2) / 100);
  guide.style.height = `${Math.max(40, bandHeight).toFixed(1)}px`;
  guide.style.top = `${plane.y.toFixed(2)}%`;
  guide.style.transform = `translateY(-50%) rotate(${plane.tilt.toFixed(2)}deg)`;
  pip.style.top = `${plane.y.toFixed(2)}%`;

  const sign = plane.tilt >= 0 ? '+' : '';
  telemetry.textContent = `FOCUS ${String(Math.round(plane.y)).padStart(2, '0')}% · TILT ${sign}${plane.tilt.toFixed(1)}°`;
}

const yTo = gsap.quickTo(plane, 'y', { duration: FOLLOW_DURATION, ease: 'power3.out', onUpdate: render });
const tiltTo = gsap.quickTo(plane, 'tilt', { duration: FOLLOW_DURATION, ease: 'power3.out', onUpdate: render });

function update(event) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  yTo(ny * 100);
  tiltTo((nx - 0.5) * 2 * MAX_TILT_DEG);
}

stage.addEventListener('pointerenter', update);
stage.addEventListener('pointermove', update);

stage.addEventListener('pointerleave', () => {
  gsap.to(plane, { y: REST_FOCUS_Y, tilt: 0, duration: RESET_DURATION, ease: 'power2.out', overwrite: 'auto', onUpdate: render });
});

window.addEventListener('resize', render);
render();
