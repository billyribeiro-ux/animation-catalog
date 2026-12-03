/**
 * Grid-to-list FLIP. Flip.getState snapshots every card (and its thumb and caption) in the
 * grid layout, a class swap re-flows the same DOM into list rows, and Flip.from animates the
 * difference with a stagger. One ScrollTrigger plays the collapse once, when the section is
 * scrolled deep into the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(ScrollTrigger, Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.05;     // seconds for the layout change
const STAGGER = 0.04;      // seconds between successive cards
const EASE = 'power3.inOut';
const ENTER_AT = 'top 20%'; // when the grid collapses to a list
const ONCE = true;          // play only on the first entry
// ---------------------------------------------------------------------------------------------

const works = document.querySelector('[data-works]');
const targets = gsap.utils.toArray('.item, .item .thumb, .item .meta');
let isList = false;

const setLayout = (toList) => {
  if (toList === isList) return;
  const state = Flip.getState(targets);
  works.classList.toggle('is-list', toList);
  isList = toList;
  // No `absolute: true` here: both layouts total the same height, so reflowing to the final
  // layout at once keeps the document height steady; absolute positioning would collapse the
  // section mid-flip and let the browser clamp the scroll position.
  Flip.from(state, { duration: DURATION, ease: EASE, stagger: STAGGER });
};

ScrollTrigger.create({
  trigger: works,
  start: ENTER_AT,
  once: ONCE,
  onEnter: () => setLayout(true),
});
