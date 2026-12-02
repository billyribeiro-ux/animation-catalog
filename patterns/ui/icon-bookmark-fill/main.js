/**
 * Bookmark fill icon: clicking compresses the ribbon in anticipation, rises a clipped ink wave
 * up through the bookmark body, bursts radial sparks, and draws a crisp confirmation checkmark.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const FILL_DURATION = 1.25; // seconds for the rising fill wave to saturate the ribbon
const SPARK_DURATION = 0.55; // seconds for radial corner sparks to sweep out
const SQUASH_Y = 0.88; // vertical compression before the ribbon springs upward
const STRETCH_Y = 1.07; // vertical overshoot as the fill peaks
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-bookmark-btn]');
const ribbon = document.querySelector('[data-ribbon]');
const fillWave = document.querySelector('[data-fill-wave]');
const outline = document.querySelector('[data-outline]');
const check = document.querySelector('[data-check]');
const sparks = [...document.querySelectorAll('[data-sparks] line')];
const pill = document.querySelector('[data-pill]');
const label = document.querySelector('[data-label]');
const sub = document.querySelector('[data-sub]');

gsap.set(ribbon, { svgOrigin: '59 99' });
gsap.set(fillWave, { y: 8 });
gsap.set(check, { drawSVG: '0%' });
gsap.set(sparks, { drawSVG: '0% 0%', opacity: 0 });

let saved = false;
let activeTl = null;

function toggleBookmark(toSaved) {
  if (activeTl) activeTl.kill();
  const tl = gsap.timeline();
  activeTl = tl;

  if (toSaved) {
    // Anticipation dip, rising clipped fill wave, elastic stretch, then checkmark + sparks.
    tl.to(ribbon, { scaleY: SQUASH_Y, scaleX: 1.06, duration: 0.22, ease: 'power2.in' }, 0)
      .to(fillWave, { y: -96, duration: FILL_DURATION, ease: 'power1.inOut' }, 0.16)
      .to(outline, { stroke: '#d43f2a', duration: 0.65, ease: 'power2.out' }, 0.35)
      .to(ribbon, { scaleY: STRETCH_Y, scaleX: 0.96, duration: 0.5, ease: 'power2.out' }, 0.3)
      .to(ribbon, { scaleY: 1, scaleX: 1, duration: 0.65, ease: 'elastic.out(1, 0.5)' }, 0.85)
      .fromTo(
        sparks,
        { drawSVG: '0% 0%', opacity: 1 },
        { drawSVG: '25% 100%', duration: SPARK_DURATION * 0.55, ease: 'power2.out', stagger: 0.03 },
        1.05
      )
      .to(
        sparks,
        { drawSVG: '100% 100%', opacity: 0, duration: SPARK_DURATION * 0.55, ease: 'power2.in', stagger: 0.03 },
        1.05 + SPARK_DURATION * 0.55
      )
      .to(check, { drawSVG: '0% 100%', duration: 0.48, ease: 'power2.out' }, 1.15)
      .call(
        () => {
          pill.classList.add('is-saved');
          pill.textContent = '15 saved in archive';
          label.textContent = 'Saved to Reading List';
          sub.textContent = 'Available offline';
        },
        null,
        1.1
      );
  } else {
    tl.to(check, { drawSVG: '0%', duration: 0.25, ease: 'power2.in' }, 0)
      .to(fillWave, { y: 8, duration: 0.9, ease: 'power2.inOut' }, 0.1)
      .to(outline, { stroke: '#1c1917', duration: 0.5 }, 0.3)
      .call(
        () => {
          pill.classList.remove('is-saved');
          pill.textContent = '14 saved in archive';
          label.textContent = 'Save to Reading List';
          sub.textContent = 'Tap bookmark to file';
        },
        null,
        0.5
      );
  }
}

btn.addEventListener('click', () => {
  saved = !saved;
  toggleBookmark(saved);
});
