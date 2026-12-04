/**
 * The drift is pure CSS: two keyframe loops, the upper row running 0 to -50%,
 * the lower row -50% to 0, so the rows travel in opposite directions. Script
 * only duplicates each row's sequence so both loops wrap seamlessly.
 */
document.querySelectorAll('.row').forEach((row) => {
  const clone = row.firstElementChild.cloneNode(true);
  clone.setAttribute('aria-hidden', 'true');
  row.appendChild(clone);
});
