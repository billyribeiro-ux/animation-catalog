/**
 * Toggle switch. The track is a single SVG rect whose size and corner radius morph from a slim
 * lozenge into a full pill while it fills with colour. The thumb accelerates to the far end,
 * squashes against it and springs back to round on an elastic settle. The lamp on the card
 * follows the switch.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH = 0.6; // seconds for the track to morph and recolour
const MORPH_EASE = 'power3.out';
const TRAVEL = 0.34; // seconds for the thumb to reach the far end
const TRAVEL_EASE = 'power2.in'; // it gathers speed, so the impact reads
const SQUASH = 0.16; // seconds the thumb stays squashed against the end of the track
const SQUASH_X = 0.74; // horizontal squash at impact
const SQUASH_Y = 1.22; // vertical stretch at impact
const SETTLE = 1; // seconds the thumb takes to spring back to round
const SETTLE_EASE = 'elastic.out(1, 0.4)';
const TRACK_OFF = { x: 12, y: 6, width: 64, height: 36, rx: 10, ry: 10 }; // the rect's attributes when off
const TRACK_ON = { x: 0, y: 0, width: 88, height: 48, rx: 24, ry: 24 }; // and when on
const KNOB_TRAVEL = 34; // px between the thumb's resting centres
const KNOB_GROWTH = 34 / 24; // the thumb is 34 px wide when on and 24 px when off
const FILL_OFF = '#d8d2c6';
const FILL_ON = '#2f9e6e';
const CARD_OFF = '#fffdf8';
const CARD_ON = '#fff6e3';
const DOME_OFF = '#d6d0c4';
const DOME_ON = '#f3b54a';
const SUB_OFF = '#7a766d';
const SUB_ON = '#1c1b18';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

const sw = document.querySelector('[data-switch]');
const track = sw.querySelector('[data-track]');
const knob = sw.querySelector('[data-knob]');
const ball = sw.querySelector('[data-ball]');
const card = document.querySelector('[data-card]');
const lamp = {
  glow: card.querySelector('[data-glow]'),
  cone: card.querySelector('[data-cone]'),
  dome: card.querySelector('[data-dome]'),
  pool: card.querySelector('[data-pool]'),
  status: card.querySelector('[data-status]'),
  sub: card.querySelector('[data-sub]'),
};

let on = false;
let tl = null;

function setOn(next) {
  on = next;
  sw.setAttribute('aria-checked', String(on));

  // A flip mid-flight starts from wherever everything is now.
  tl?.kill();
  tl = gsap.timeline()
    // Track: geometry as attributes, colour as the CSS fill.
    .to(track, { attr: on ? TRACK_ON : TRACK_OFF, duration: seconds(MORPH), ease: MORPH_EASE }, 0)
    .to(track, { fill: on ? FILL_ON : FILL_OFF, duration: seconds(MORPH * 0.7), ease: 'power2.out' }, 0)
    // Thumb: travel, impact, spring.
    .to(knob, { x: on ? KNOB_TRAVEL : 0, scale: on ? KNOB_GROWTH : 1, duration: seconds(TRAVEL), ease: TRAVEL_EASE }, 0)
    .set(ball, { transformOrigin: on ? '100% 50%' : '0% 50%' }, 0)
    .to(ball, { scaleX: SQUASH_X, scaleY: SQUASH_Y, duration: seconds(SQUASH), ease: 'power2.out' }, TRAVEL)
    .to(ball, { scaleX: 1, scaleY: 1, duration: seconds(SETTLE), ease: SETTLE_EASE }, TRAVEL + SQUASH)
    // The card and the lamp follow the switch.
    .to(card, { backgroundColor: on ? CARD_ON : CARD_OFF, duration: seconds(MORPH) }, 0)
    .to(lamp.dome, { backgroundColor: on ? DOME_ON : DOME_OFF, duration: seconds(0.5) }, 0)
    .to(lamp.sub, { color: on ? SUB_ON : SUB_OFF, duration: seconds(0.4) }, 0)
    .to(lamp.status, { yPercent: on ? -50 : 0, duration: seconds(0.5), ease: 'power3.inOut' }, 0) // two lines: one line is half
    .to(lamp.glow, { opacity: on ? 1 : 0, scale: on ? 1 : 0.6, duration: seconds(on ? 0.9 : 0.4), ease: 'power2.out' }, on ? 0.12 : 0)
    .to(lamp.cone, { opacity: on ? 1 : 0, scaleY: on ? 1 : 0, duration: seconds(on ? 1 : 0.45), ease: 'power2.out' }, on ? 0.16 : 0)
    .to(lamp.pool, { opacity: on ? 1 : 0, duration: seconds(0.7), ease: 'power2.out' }, on ? 0.35 : 0);
  if (reduced) tl.progress(1);
}

sw.addEventListener('click', () => setOn(!on));
