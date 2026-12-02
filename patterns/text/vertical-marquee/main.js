/**
 * Vertical marquee. The column holds two identical groups stacked; the stack is translated
 * from 0 to -50% of its own height on an infinite linear loop, which moves exactly one group
 * and then jumps back invisibly — the seamless vertical marquee.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_SECONDS = 20; // seconds for the column to travel exactly one group height
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const group = document.querySelector('[data-group]');

// Duplicate the group so the stack is two identical copies; -50% of the stack is one copy.
stack.appendChild(group.cloneNode(true));
// Only the first copy is read by assistive tech; mark the clone decorative.
stack.lastElementChild.setAttribute('aria-hidden', 'true');

gsap.to(stack, { yPercent: -50, ease: 'none', duration: LOOP_SECONDS, repeat: -1 });
