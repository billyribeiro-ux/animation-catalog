/**
 * Like button with a burst. Clicking squashes the button and springs it back while the heart
 * fills, a ring expands off the button, sparks and small hearts fly outward and the count
 * rolls up. Double-tapping the artwork likes too. Clicking again unlikes quietly: the heart
 * shrinks away and the count rolls back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPARKS = 16; // particles thrown by one like; every fourth is a small heart
const FLIGHT = 0.8; // seconds a spark travels before it is gone
const REACH = [56, 96]; // px a spark travels, nearest to farthest
const SPREAD = [-130, 130]; // degrees either side of straight up that sparks are thrown into
const SPRING = 0.6; // seconds the button takes to spring back
const RING = 0.6; // seconds the ring takes to expand and fade
// ---------------------------------------------------------------------------------------------

const like = document.querySelector('[data-like]');
const art = document.querySelector('[data-art]');
const fill = like.querySelector('.like__fill');
const ring = like.querySelector('.ring');
const roll = document.querySelector('[data-roll]');
const count = document.querySelector('[data-count]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);
const COLORS = ['#ff3b5c', '#ff8aa0', '#ffd1d9', '#ffffff'];
const HEART = 'M12 20.5C7 16.6 2.5 12.9 2.5 8.6 2.5 5.6 4.8 3.5 7.5 3.5c1.8 0 3.4.9 4.5 2.4 1.1-1.5 2.7-2.4 4.5-2.4 2.7 0 5 2.1 5 5.1 0 4.3-4.5 8-9.5 11.9z';
let liked = false;

gsap.set(fill, { scale: 0, transformOrigin: '50% 55%' });

function burst() {
  for (let i = 0; i < SPARKS; i++) {
    const heart = i % 4 === 0;
    const spark = document.createElement(heart ? 'svg' : 'i');
    spark.setAttribute('class', heart ? 'spark spark--heart' : 'spark');
    spark.setAttribute('aria-hidden', 'true');
    if (heart) {
      spark.setAttribute('viewBox', '0 0 24 24');
      spark.innerHTML = `<path d="${HEART}" />`;
      spark.setAttribute('fill', COLORS[i % COLORS.length]);
    } else {
      spark.style.background = COLORS[i % COLORS.length];
    }
    // Angle is measured from straight up, so the burst opens mostly upward and sideways.
    const angle = gsap.utils.random(SPREAD[0], SPREAD[1]) * (Math.PI / 180);
    const reach = gsap.utils.random(REACH[0], REACH[1]);
    like.appendChild(spark);
    gsap
      .timeline({ onComplete: () => spark.remove() })
      .fromTo(spark, { x: 0, y: 0, scale: 0 }, { scale: gsap.utils.random(0.7, 1.1), duration: seconds(0.2), ease: 'power2.out' })
      .to(spark, { x: Math.sin(angle) * reach, y: -Math.cos(angle) * reach, duration: seconds(FLIGHT), ease: 'power2.out' }, 0)
      .to(spark, { scale: 0, opacity: 0, duration: seconds(0.35), ease: 'power1.in' }, seconds(FLIGHT * 0.45));
  }
  gsap.fromTo(ring, { scale: 0.7, opacity: 0.8 }, { scale: 2.4, opacity: 0, duration: seconds(RING), ease: 'power2.out' });
}

function setLiked(next) {
  liked = next;
  like.classList.toggle('is-liked', liked);
  count.classList.toggle('is-liked', liked);
  like.setAttribute('aria-pressed', String(liked));
  gsap
    .timeline()
    .to(like, { scale: 0.78, duration: seconds(0.14), ease: 'power2.in' })
    .to(like, { scale: 1, duration: seconds(SPRING), ease: 'elastic.out(1, 0.45)' });
  gsap.to(fill, { scale: liked ? 1 : 0, duration: seconds(liked ? SPRING : 0.25), ease: liked ? 'elastic.out(1, 0.5)' : 'power2.in' });
  gsap.to(roll, { yPercent: liked ? -50 : 0, duration: seconds(0.4), ease: 'power3.out' });
  if (liked) burst();
}

like.addEventListener('click', () => setLiked(!liked));
art.addEventListener('dblclick', () => !liked && setLiked(true));
