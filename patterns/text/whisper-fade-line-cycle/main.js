/**
 * Whisper fade line cycle: four one-line editorial statements crossfade smoothly on a pure
 * wall-clock cycle with opposing vertical drift and Gaussian optical blur.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_SEC = 0.9; // seconds each statement rests sharply in focus
const CROSSFADE_SEC = 1.0; // seconds of crossfade overlap between adjacent statements
const DRIFT_PX = 36; // vertical opposing travel distance in pixels during enter/exit
const HOLD_FLOAT_PX = 6; // subtle continuous vertical drift while a statement holds focus
const MAX_BLUR_PX = 11; // optical blur radius in pixels at the outer edge of each fade
const WARMUP_SEC = 0.55; // offset so the opening frame sits gracefully in the first passage
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-line]')];
const cues = [...document.querySelectorAll('[data-cue]')];
const fills = [...document.querySelectorAll('[data-fill]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const count = lines.length;
const slotSec = HOLD_SEC + CROSSFADE_SEC;
const totalSec = slotSec * count;

const easeInOut = gsap.parseEase('sine.inOut');
const easeOut = gsap.parseEase('power2.out');
const easeIn = gsap.parseEase('power2.in');

const startAt = performance.now();

function wrapSigned(delta, period) {
  let wrapped = ((delta % period) + period) % period;
  if (wrapped > period * 0.5) wrapped -= period;
  return wrapped;
}

function render(nowSec) {
  const clock = (nowSec + WARMUP_SEC) % totalSec;
  const activeIndex = Math.floor(clock / slotSec) % count;

  for (let index = 0; index < count; index++) {
    const slotStart = index * slotSec;
    const local = wrapSigned(clock - slotStart, totalSec);
    // Alternating vertical polarity ensures adjacent statements drift in opposite directions.
    const polarity = index % 2 === 0 ? 1 : -1;

    let opacity = 0;
    let blur = MAX_BLUR_PX;
    let y = polarity * DRIFT_PX;

    if (local >= -CROSSFADE_SEC && local < 0) {
      const progress = (local + CROSSFADE_SEC) / CROSSFADE_SEC;
      opacity = Math.pow(easeInOut(progress), 1.15);
      blur = MAX_BLUR_PX * Math.pow(1 - progress, 1.5);
      y = polarity * DRIFT_PX * (1 - easeOut(progress));
    } else if (local >= 0 && local <= HOLD_SEC) {
      const holdProgress = local / HOLD_SEC;
      opacity = 1;
      blur = 0;
      y = -polarity * HOLD_FLOAT_PX * holdProgress;
    } else if (local > HOLD_SEC && local <= HOLD_SEC + CROSSFADE_SEC) {
      const progress = (local - HOLD_SEC) / CROSSFADE_SEC;
      opacity = Math.pow(1 - easeInOut(progress), 1.25);
      blur = MAX_BLUR_PX * Math.pow(progress, 1.35);
      y = -polarity * (HOLD_FLOAT_PX + DRIFT_PX * easeIn(progress));
    }

    const element = lines[index];
    element.style.opacity = opacity.toFixed(4);
    element.style.transform = `translate3d(0, calc(-50% + ${y.toFixed(2)}px), 0)`;
    element.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
    element.style.visibility = opacity > 0.005 ? 'visible' : 'hidden';

    const cueProgress = index === activeIndex ? Math.min(1, Math.max(0, (clock - slotStart) / slotSec)) : 0;
    cues[index].classList.toggle('is-active', index === activeIndex);
    fills[index].style.transform = `scaleX(${cueProgress.toFixed(4)})`;
  }
}

if (reduced) {
  render(0);
} else {
  render(0);
  gsap.ticker.add(() => {
    render((performance.now() - startAt) / 1000);
  });
}
