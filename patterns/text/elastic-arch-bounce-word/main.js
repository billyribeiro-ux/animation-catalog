/**
 * Elastic arch bounce word: letters in a centered word launch upward sequentially along a
 * parabolic height curve with dynamic lift tint and ground shadows, then land on the baseline
 * with damped elastic squash-and-stretch settling.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'VELOCITY';
const ARCH_HEIGHT = 156; // peak parabolic leap height in px at center of the word
const LEAP_SEC = 0.84; // seconds each glyph spends airborne along the parabola
const LAND_SEC = 0.44; // seconds of damped elastic squash-and-stretch upon landing
const STAGGER_SEC = 0.18; // seconds between successive letter launches
const REST_SEC = 0.35; // brief pause after the final letter lands before looping
const WARMUP_SEC = 0.62; // initial clock offset so the parabolic wave is immediately visible
// ---------------------------------------------------------------------------------------------

const wordEl = document.querySelector('[data-word]');
const activeEl = document.querySelector('[data-active]');

const chars = [...WORD];
const slots = chars.map((ch, index) => {
  const slot = document.createElement('span');
  slot.className = 'slot';

  const letter = document.createElement('span');
  letter.className = 'letter';
  letter.textContent = ch;

  const shadow = document.createElement('span');
  shadow.className = 'shadow';
  shadow.setAttribute('aria-hidden', 'true');

  slot.appendChild(letter);
  slot.appendChild(shadow);
  wordEl.appendChild(slot);

  const envelope = 0.78 + 0.3 * Math.sin((index / Math.max(1, chars.length - 1)) * Math.PI);
  return { ch, index, letter, shadow, apex: ARCH_HEIGHT * envelope };
});

const CYCLE_SEC = (chars.length - 1) * STAGGER_SEC + LEAP_SEC + LAND_SEC + REST_SEC;

function mixColor(t) {
  const r = Math.round(26 + (223 - 26) * t);
  const g = Math.round(22 + (72 - 22) * t);
  const b = Math.round(19 + (32 - 19) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function render(now) {
  const clock = (now / 1000 + WARMUP_SEC) % CYCLE_SEC;
  let highestVal = 0;
  let highestChar = chars[0];

  for (const item of slots) {
    let local = clock - item.index * STAGGER_SEC;
    if (local < 0) local += CYCLE_SEC;

    if (local < LEAP_SEC) {
      const u = local / LEAP_SEC;
      const h = 4 * u * (1 - u);
      const y = -h * item.apex;
      const rot = (0.5 - u) * 15;
      const stretch = 1 + (1 - h) * 0.14 - h * 0.04;
      const sx = 1 / stretch;

      item.letter.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${stretch.toFixed(3)})`;
      item.letter.style.color = mixColor(Math.min(1, h * 1.15));

      const shadowScale = 1 - h * 0.65;
      item.shadow.style.transform = `scaleX(${shadowScale.toFixed(3)})`;
      item.shadow.style.opacity = String((1 - h * 0.72).toFixed(3));

      if (h > highestVal) {
        highestVal = h;
        highestChar = item.ch;
      }
    } else if (local < LEAP_SEC + LAND_SEC) {
      const v = (local - LEAP_SEC) / LAND_SEC;
      const damp = Math.exp(-v * 6.2) * Math.sin(v * Math.PI * 3.5);
      const sy = 1 - damp * 0.24;
      const sx = 1 + damp * 0.19;

      item.letter.style.transform = `translate3d(0, 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      item.letter.style.color = mixColor(0);
      item.shadow.style.transform = `scaleX(${(1 + damp * 0.16).toFixed(3)})`;
      item.shadow.style.opacity = '1';
    } else {
      item.letter.style.transform = 'translate3d(0, 0, 0) scale(1, 1)';
      item.letter.style.color = mixColor(0);
      item.shadow.style.transform = 'scaleX(1)';
      item.shadow.style.opacity = '1';
    }
  }

  activeEl.textContent = highestVal > 0.08 ? `APEX · ${highestChar}` : 'BASELINE · LOCKED';
  requestAnimationFrame(render);
}

requestAnimationFrame(render);
