/**
 * Hover roll letters vertical.
 *
 * Each character of a link is wrapped in a single-line overflow-hidden clip window holding a
 * two-row vertical stack (the resting letter above its bold accent duplicate). Hovering rolls
 * the stacks up by yPercent: -50 in a crisp left-to-right stagger.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_DURATION = 0.62; // seconds for a single letter stack to roll into its duplicate
const CHAR_STAGGER = 0.048; // seconds between consecutive letters across the wave
const ROLL_EASE = 'power3.inOut'; // easing curve for the vertical roll
const RETURN_DURATION = 0.48; // seconds for letters to roll back on pointer leave
// ---------------------------------------------------------------------------------------------

const links = [...document.querySelectorAll('[data-roll]')];

function buildCharStacks(wordEl) {
  const text = wordEl.textContent || '';
  wordEl.setAttribute('aria-label', text);
  wordEl.textContent = '';

  const stacks = [];
  for (const ch of text) {
    if (ch === ' ') {
      const spacer = document.createElement('span');
      spacer.className = 'char-space';
      spacer.setAttribute('aria-hidden', 'true');
      spacer.innerHTML = '&nbsp;';
      wordEl.appendChild(spacer);
      continue;
    }

    const clip = document.createElement('span');
    clip.className = 'char-clip';
    clip.setAttribute('aria-hidden', 'true');

    const stack = document.createElement('span');
    stack.className = 'char-stack';

    const top = document.createElement('span');
    top.className = 'char-face is-top';
    top.textContent = ch;

    const bottom = document.createElement('span');
    bottom.className = 'char-face is-bottom';
    bottom.textContent = ch;

    stack.append(top, bottom);
    clip.appendChild(stack);
    wordEl.appendChild(clip);
    stacks.push(stack);
  }
  return stacks;
}

document.fonts.ready.then(() => {
  links.forEach((link) => {
    const wordEl = link.querySelector('[data-word]');
    const stacks = buildCharStacks(wordEl);
    let activeTween = null;

    gsap.set(stacks, { yPercent: 0 });

    link.addEventListener('click', (event) => event.preventDefault());

    link.addEventListener('pointerenter', () => {
      link.classList.add('is-hovered');
      if (activeTween) activeTween.kill();
      activeTween = gsap.to(stacks, {
        yPercent: -50,
        duration: ROLL_DURATION,
        stagger: CHAR_STAGGER,
        ease: ROLL_EASE,
      });
    });

    link.addEventListener('pointerleave', () => {
      link.classList.remove('is-hovered');
      if (activeTween) activeTween.kill();
      activeTween = gsap.to(stacks, {
        yPercent: 0,
        duration: RETURN_DURATION,
        stagger: CHAR_STAGGER * 0.6,
        ease: 'power2.out',
      });
    });
  });
});
