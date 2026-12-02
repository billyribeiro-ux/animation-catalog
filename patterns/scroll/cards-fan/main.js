/**
 * Cards fan. Every card shares one pivot far below the stage: its angle is its rank times the
 * current spread, and its position is that angle walked along the pivot's arc, so the deck opens
 * exactly like a hand of cards. Scroll scrubs a single value, `open`, from 0 to 1.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the cards lag behind the scroll
const SPREAD = 84; // degrees the open fan covers, edge to edge
const CLOSED = 3; // degrees the closed deck covers, edge to edge
const RADIUS = 0.5; // arc radius as a share of the viewport width
const LIFT = 0.03; // share of the viewport height the fan rises as it opens
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const cards = gsap.utils.toArray('.card', deck);
const half = (cards.length - 1) / 2; // rank of the outermost cards
const fan = { open: 0 };
let radius = 1;
let lift = 1;

function layout() {
  const reach = (CLOSED + (SPREAD - CLOSED) * fan.open) / 2;
  cards.forEach((card, index) => {
    const angle = ((index - half) / half) * reach * (Math.PI / 180);
    gsap.set(card, {
      x: Math.sin(angle) * radius,
      y: (1 - Math.cos(angle)) * radius - fan.open * lift,
      rotation: (angle * 180) / Math.PI,
    });
  });
}

function measure() {
  radius = RADIUS * window.innerWidth;
  lift = LIFT * window.innerHeight;
  layout();
}

// One timeline drives the whole fan, so scroll progress maps straight onto how far it is open.
gsap
  .timeline({ scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB } })
  .to(fan, { open: 1, ease: 'none', duration: 1, onUpdate: layout });

window.addEventListener('resize', measure);
measure();
