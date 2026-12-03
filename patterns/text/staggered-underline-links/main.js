/**
 * Staggered Underline Links.
 *
 * Four large editorial navigation titles draw crisp animated underlines left-to-right in a
 * rhythmic cascade, brightening each row as its rule arrives before retracting right-to-left
 * on a continuous cycle. Hovering any link highlights its rule directly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 1.05; // seconds for a single underline to draw left-to-right
const RETRACT_DURATION = 0.72; // seconds for a single underline to clear right-to-left
const STAGGER = 0.44; // seconds between successive navigation titles
const HOLD = 0.55; // seconds all four rules rest drawn before retracting
const REST = 0.35; // pause before the next cascade begins
const DRAW_EASE = 'power2.out';
const RETRACT_EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')];
const rules = rows.map((row) => row.querySelector('[data-rule]'));
const titles = rows.map((row) => row.querySelector('[data-title]'));
const indices = rows.map((row) => row.querySelector('[data-index]'));
const arrows = rows.map((row) => row.querySelector('[data-arrow]'));
const status = document.querySelector('[data-status]');

const drawEnd = DRAW_DURATION + STAGGER * (rows.length - 1);
const retractAt = drawEnd + HOLD;
const retractEnd = retractAt + RETRACT_DURATION + STAGGER * (rows.length - 1);
const totalDuration = retractEnd + REST;

// Explicit start times avoid empty-object spacers and keep every repeat cleanly timed.
const timeline = gsap.timeline({ repeat: -1 });

rows.forEach((_, index) => {
  const start = index * STAGGER;
  const clear = retractAt + index * STAGGER;

  timeline
    .set(rules[index], { transformOrigin: '0% 50%' }, start)
    .fromTo(
      rules[index],
      { scaleX: 0 },
      { scaleX: 1, duration: DRAW_DURATION, ease: DRAW_EASE, immediateRender: false },
      start
    )
    .to(
      titles[index],
      { color: '#f3efe6', x: 14, duration: DRAW_DURATION, ease: DRAW_EASE },
      start
    )
    .to(indices[index], { color: '#d9924c', duration: DRAW_DURATION * 0.8 }, start)
    .to(
      arrows[index],
      { opacity: 1, x: 6, duration: DRAW_DURATION * 0.85, ease: DRAW_EASE },
      start
    )
    .set(rules[index], { transformOrigin: '100% 50%' }, clear)
    .to(
      rules[index],
      { scaleX: 0, duration: RETRACT_DURATION, ease: RETRACT_EASE },
      clear
    )
    .to(
      titles[index],
      { color: '#9e988c', x: 0, duration: RETRACT_DURATION, ease: RETRACT_EASE },
      clear
    )
    .to(indices[index], { color: '#777167', duration: RETRACT_DURATION }, clear)
    .to(
      arrows[index],
      { opacity: 0.25, x: 0, duration: RETRACT_DURATION, ease: RETRACT_EASE },
      clear
    );
});

// Pad the end of the repeating timeline using a live status progress tween.
const meter = { t: 0 };
timeline.fromTo(
  meter,
  { t: 0 },
  {
    t: 1,
    duration: totalDuration,
    ease: 'none',
    onUpdate() {
      const time = timeline.time();
      if (time < retractAt) {
        const active = Math.min(rows.length, Math.floor(time / STAGGER) + 1);
        status.textContent = `DRAWING · 0${active} / 0${rows.length}`;
      } else {
        const cleared = Math.min(rows.length, Math.floor((time - retractAt) / STAGGER) + 1);
        status.textContent = `CLEARING · 0${cleared} / 0${rows.length}`;
      }
    },
  },
  0
);

rows.forEach((row, index) => {
  row.addEventListener('pointerenter', () => {
    timeline.pause();
    rows.forEach((_, j) => {
      const active = j === index;
      gsap.to(rules[j], {
        scaleX: active ? 1 : 0,
        transformOrigin: active ? '0% 50%' : '100% 50%',
        duration: 0.45,
        ease: 'power3.out',
        overwrite: true,
      });
      gsap.to(titles[j], {
        color: active ? '#f3efe6' : '#857f74',
        x: active ? 16 : 0,
        duration: 0.45,
        ease: 'power3.out',
        overwrite: true,
      });
      gsap.to(indices[j], { color: active ? '#d9924c' : '#777167', duration: 0.35, overwrite: true });
      gsap.to(arrows[j], { opacity: active ? 1 : 0.2, x: active ? 8 : 0, duration: 0.4, overwrite: true });
    });
    status.textContent = `SELECTED · 0${index + 1} / 0${rows.length}`;
  });
  row.addEventListener('pointerleave', () => {
    timeline.play();
  });
});
