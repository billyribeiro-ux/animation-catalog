/**
 * Ribbon twist headline. Splits a centered uppercase wordmark into characters and drives each
 * glyph along a traveling 3D perspective wave (rotateX, rotateY, translateY, translateZ) with
 * subtle ink shading as each letter turns toward and away from the viewer.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_SPEED = 2.4; // radians per second of wave travel left-to-right
const CHAR_STEP = 0.62; // phase offset in radians between adjacent characters
const TWIST_X = 42; // max pitch tilt in degrees
const TWIST_Y = 26; // max yaw tilt in degrees
const WAVE_Y = 20; // vertical wave amplitude in px
const DEPTH_Z = 56; // 3D depth travel in px
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-ribbon]');
const phaseEl = document.querySelector('[data-phase]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const shadeColor = gsap.utils.interpolate('#161412', '#c2411b');

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'chars',
    charsClass: 'char',
  });
  const chars = split.chars;

  if (reduced) return;

  const t0 = performance.now();

  function update(now) {
    const t = (now - t0) / 1000;
    const basePhase = t * WAVE_SPEED;

    for (let i = 0; i < chars.length; i++) {
      const angle = basePhase - i * CHAR_STEP;
      const s = Math.sin(angle);
      const c = Math.cos(angle);
      const rx = s * TWIST_X;
      const ry = c * TWIST_Y;
      const ty = s * WAVE_Y;
      const tz = c * DEPTH_Z;
      const scale = 1 + c * 0.045;
      const accentMix = Math.max(0, c) * 0.42;

      chars[i].style.transform =
        `translate3d(0px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) ` +
        `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      chars[i].style.color = shadeColor(accentMix);
    }

    const deg = Math.round(((basePhase * 180) / Math.PI) % 360);
    phaseEl.textContent = `${String(deg).padStart(3, '0')}°`;
    requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
});
