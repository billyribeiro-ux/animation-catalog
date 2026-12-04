/**
 * The glide itself is pure CSS (a keyframe loop translating the strip to -50%).
 * Script only duplicates the frame run, so the loop can wrap seamlessly when the
 * strip has travelled exactly one copy of its own width.
 */
const strip = document.querySelector('.strip');
const clone = strip.firstElementChild.cloneNode(true);
clone.setAttribute('aria-hidden', 'true');
strip.appendChild(clone);
