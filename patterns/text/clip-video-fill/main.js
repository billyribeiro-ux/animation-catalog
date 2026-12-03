/**
 * Video inside letterforms. The footage plays behind an SVG plate filled with the page
 * colour; a mask cuts the wordmark out of the plate, so the film is visible only inside the
 * type. A small timecode readout ticks with the footage.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FPS = 30; // frame count of the readout; the plate footage runs at 30 fps
// ---------------------------------------------------------------------------------------------

const video = document.querySelector('.media');
const readout = document.querySelector('[data-tc]');

const play = () => video.play().catch(() => {});
if (video.readyState >= 2) play();
video.addEventListener('loadeddata', play);

const pad = (value) => String(Math.floor(value)).padStart(2, '0');

function frame() {
  const t = video.currentTime;
  readout.textContent = `${pad(t / 60)}:${pad(t % 60)}:${pad((t * FPS) % FPS)}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
