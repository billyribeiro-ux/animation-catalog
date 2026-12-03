/**
 * Hover line-draw cards: each dark card carries an SVG rounded-rectangle perimeter
 * sized in exact pixels via ResizeObserver. Entering a card animates DrawSVG along
 * the continuous 1px stroke while a soft internal glow tracks the pointer position.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 1.65; // seconds to trace the full perimeter on hover
const UNDRAW_DURATION = 0.65; // seconds to retract the stroke on leave
const DRAW_EASE = 'power1.inOut'; // smooth continuous perimeter trace
const CORNER_RADIUS = 10; // matches the card border-radius in px
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];

cards.forEach((card) => {
  const svg = card.querySelector('.border-svg');
  const strokes = [...card.querySelectorAll('[data-stroke]')];
  const status = card.querySelector('[data-status]');
  let hovered = false;
  let tween = null;

  function syncGeometry() {
    const w = Math.max(2, Math.round(card.clientWidth));
    const h = Math.max(2, Math.round(card.clientHeight));
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    strokes.forEach((rect) => {
      rect.setAttribute('x', '0.5');
      rect.setAttribute('y', '0.5');
      rect.setAttribute('width', String(w - 1));
      rect.setAttribute('height', String(h - 1));
      rect.setAttribute('rx', String(CORNER_RADIUS));
      rect.setAttribute('ry', String(CORNER_RADIUS));
    });
    if (!hovered) {
      gsap.set(strokes, { drawSVG: '0% 0%', opacity: 0 });
    }
  }

  new ResizeObserver(syncGeometry).observe(card);
  syncGeometry();

  card.addEventListener('pointerenter', () => {
    hovered = true;
    card.classList.add('is-active');
    card.style.setProperty('--glow', '1');
    status.textContent = 'TRACING';
    if (tween) tween.kill();
    gsap.set(strokes, { opacity: 1 });
    tween = gsap.fromTo(
      strokes,
      { drawSVG: '0% 0%' },
      {
        drawSVG: '0% 100%',
        duration: DRAW_DURATION,
        ease: DRAW_EASE,
        onComplete() {
          if (hovered) status.textContent = 'LOCKED';
        },
      }
    );
  });

  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const mx = ((event.clientX - rect.left) / rect.width) * 100;
    const my = ((event.clientY - rect.top) / rect.height) * 100;
    card.style.setProperty('--mx', `${mx.toFixed(1)}%`);
    card.style.setProperty('--my', `${my.toFixed(1)}%`);
  });

  card.addEventListener('pointerleave', () => {
    hovered = false;
    card.classList.remove('is-active');
    card.style.setProperty('--glow', '0');
    status.textContent = 'IDLE';
    if (tween) tween.kill();
    tween = gsap.to(strokes, {
      drawSVG: '100% 100%',
      duration: UNDRAW_DURATION,
      ease: 'power2.in',
      onComplete() {
        if (!hovered) gsap.set(strokes, { drawSVG: '0% 0%', opacity: 0 });
      },
    });
  });
});
