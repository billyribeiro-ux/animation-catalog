/**
 * Hot air balloon basket rise. The old view is a framed photo card sitting at screen
 * centre; on "cast off" the burner flickers, the card tucks itself behind the basket's
 * front wall, and the whole balloon climbs out of frame while the next scene rises and
 * settles below. The card lives inside the balloon group from the start (positioned at
 * screen centre in group coordinates), so tucking and rising share one coordinate space.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE_VH = 1.2;      // viewports the balloon climbs before it is gone
const SWAY = 26;          // px of lateral drift while climbing
const TUCK_SCALE = 0.21;  // card scale once tucked behind the basket front
// ---------------------------------------------------------------------------------------------

const balloon = document.querySelector('[data-balloon]');
const card = document.querySelector('[data-card]');
const glow = document.querySelector('[data-glow]');
const viewb = document.querySelector('[data-viewb]');
const vbEls = [...document.querySelectorAll('[data-vb]')];
const btn = document.querySelector('[data-castoff]');

const vw = () => window.innerWidth;
const vh = () => window.innerHeight;
const GROUP_Y = vh() * 0.34 - 150; // balloon group's top edge (CSS: top: calc(34% - 150px))

// Card parked at screen centre, expressed in the balloon group's coordinate space.
const CARD_W = Math.min(430, vw() * 0.42);
const CARD_H = Math.round(CARD_W * 1.16);
const cardTop = vh() * 0.52 - GROUP_Y - CARD_H / 2;
gsap.set(card, { width: CARD_W, left: 130 - CARD_W / 2, top: cardTop, rotation: -1 });

// Tuck target: card centre lands just inside the basket mouth (group x 130, y 376).
const TUCK_Y = 376 - (cardTop + CARD_H / 2);
gsap.set(viewb, { yPercent: 105 });

let playing = false;
const tl = gsap.timeline({
  paused: true,
  onComplete: () => {
    playing = false;
    btn.textContent = 'Cast off again';
  },
});
tl
  .to(glow, { opacity: 0.85, duration: 0.14, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0)
  .to(card, { y: '-=14', rotation: -4, duration: 0.28, ease: 'power1.out' }, 0)
  .to(card, { x: 0, y: TUCK_Y, scale: TUCK_SCALE, rotation: -9, duration: 0.8, ease: 'power2.in' }, 0.32)
  .to(balloon, { y: -vh() * RISE_VH, duration: 2.05, ease: 'power1.in' }, 0.55)
  .to(balloon, { x: SWAY, duration: 0.75, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.55)
  .to(card, { rotation: 5, duration: 0.55, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.95)
  .to(viewb, { yPercent: 0, duration: 1.75, ease: 'power3.out' }, 0.8)
  .from(vbEls, { y: 46, autoAlpha: 0, duration: 0.65, stagger: 0.08, ease: 'power3.out' }, 1.25);

btn.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  tl.play(0);
});
