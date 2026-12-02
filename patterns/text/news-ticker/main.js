/**
 * News ticker. The running line holds two identical groups; the flow is translated from 0 to
 * -50% of its own width on an infinite linear loop, which moves exactly one group and then
 * jumps back invisibly — a seamless horizontal ticker.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_SECONDS = 30; // seconds for the line to travel exactly one group width
// ---------------------------------------------------------------------------------------------

const flow = document.querySelector('[data-flow]');
const group = document.querySelector('[data-group]');

// Duplicate the group so the flow is two identical copies; -50% of the flow is one copy.
flow.appendChild(group.cloneNode(true));
flow.lastElementChild.setAttribute('aria-hidden', 'true');

gsap.to(flow, { xPercent: -50, ease: 'none', duration: LOOP_SECONDS, repeat: -1 });
