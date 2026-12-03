/**
 * Staggered Char Flip Y.
 *
 * Splits a display headline into individual characters once fonts are ready, then drives a
 * smooth left-to-right cascade spinning every glyph a full 360 degrees around its vertical
 * Y-axis inside a shared 3D perspective stage.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_DURATION = 1.25; // seconds for a single character to spin 360 degrees around Y
const STAGGER = 0.22; // seconds between consecutive characters in the cascade
const PAUSE = 0.6; // resting beat after the last letter finishes before repeating
const EASE = 'power2.inOut';
const SPIN_COLOR = '#67d4ff'; // accent tint at the 180-degree midpoint of each character flip
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const dotsWrap = document.querySelector('[data-dots]');
const angleOut = document.querySelector('[data-angle]');

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'chars',
    charsClass: 'flip-char',
  });

  const chars = split.chars;
  const dots = chars.map(() => {
    const dot = document.createElement('i');
    dotsWrap.appendChild(dot);
    return dot;
  });

  const cascadeEnd = SPIN_DURATION + STAGGER * (chars.length - 1);
  const totalDuration = cascadeEnd + PAUSE;

  gsap.set(chars, { rotationY: 0, color: '#f4f6fa', z: 0 });

  const tl = gsap.timeline({ repeat: -1 });

  chars.forEach((char, i) => {
    const start = i * STAGGER;
    const half = SPIN_DURATION * 0.5;

    tl.fromTo(
      char,
      { rotationY: 0 },
      { rotationY: 360, duration: SPIN_DURATION, ease: EASE, immediateRender: false },
      start
    )
      .to(char, { color: SPIN_COLOR, z: 36, duration: half, ease: 'sine.out' }, start)
      .to(char, { color: '#f4f6fa', z: 0, duration: half, ease: 'sine.in' }, start + half);
  });

  const monitor = { p: 0 };
  tl.fromTo(
    monitor,
    { p: 0 },
    {
      p: 1,
      duration: totalDuration,
      ease: 'none',
      onUpdate() {
        const t = tl.time();
        let activeIdx = -1;
        for (let i = 0; i < chars.length; i++) {
          const s = i * STAGGER;
          const spinning = t >= s && t <= s + SPIN_DURATION;
          dots[i].classList.toggle('active', spinning);
          if (spinning) activeIdx = i;
        }
        const waveDeg = Math.min(360, Math.round((t / cascadeEnd) * 360));
        angleOut.textContent =
          activeIdx >= 0
            ? `CHAR 0${activeIdx + 1} · ${String(waveDeg).padStart(3, '0')}° / 360°`
            : 'ALIGNED · 360° / 360°';
      },
    },
    0
  );

  // Start slightly inside the cascade so characters are already turning when captured.
  tl.time(0.24);
});
