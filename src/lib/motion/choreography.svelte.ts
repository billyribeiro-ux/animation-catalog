/**
 * Motion Choreography Controller (Svelte 5 + GSAP 3.15 + Lenis 1.3).
 *
 * Lifecycle & Performance Invariants:
 * 1. Exactly ONE Lenis instance per document, driven by `gsap.ticker` (zero duplicate RAF loops).
 * 2. Every GSAP tween runs inside `gsap.matchMedia()` / `gsap.context()` and reverts cleanly
 *    on unmount or route navigation.
 * 3. Only GPU-composited properties (`transform`, `opacity`, `clip-path`) are animated.
 * 4. When `prefers-reduced-motion: reduce` is active, Lenis is skipped and all reveal targets
 *    settle immediately at `opacity: 1` with zero stuck hidden elements.
 */
import gsap from "gsap";
import Lenis from "lenis";

export const EASE_EDITORIAL = "expo.out";
export const EASE_SNAP = "power3.out";

class MotionController {
  #lenis: Lenis | null = null;
  #tickerFn: ((time: number) => void) | null = null;
  #reducedMotion = $state(false);

  get reducedMotion(): boolean {
    return this.#reducedMotion;
  }

  /**
   * Mounts the single shared smooth-scroll loop for fine-pointer, motion-enabled environments.
   * Returns a cleanup function suitable for direct return from Svelte 5 `$effect`.
   */
  mountSmoothScroll(): () => void {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarse = window.matchMedia("(pointer: coarse)");
    this.#reducedMotion = mq.matches;

    const teardownLenis = () => {
      if (this.#tickerFn) {
        gsap.ticker.remove(this.#tickerFn);
        this.#tickerFn = null;
      }
      if (this.#lenis) {
        this.#lenis.destroy();
        this.#lenis = null;
      }
    };

    const startLenis = () => {
      teardownLenis();
      if (mq.matches || coarse.matches) return;

      const lenis = new Lenis({
        duration: 1.05,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      const tick = (time: number) => {
        // GSAP ticker time is in seconds; Lenis expects milliseconds.
        lenis.raf(time * 1000);
      };

      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      this.#lenis = lenis;
      this.#tickerFn = tick;
    };

    const onPreferenceChange = (event: MediaQueryListEvent) => {
      this.#reducedMotion = event.matches;
      startLenis();
    };

    mq.addEventListener("change", onPreferenceChange);
    startLenis();

    return () => {
      mq.removeEventListener("change", onPreferenceChange);
      teardownLenis();
    };
  }

  /**
   * Scrolls smoothly to the top of the document, respecting Lenis and reduced motion.
   */
  scrollToTop(): void {
    if (this.#lenis && !this.#reducedMotion) {
      this.#lenis.scrollTo(0, { duration: 0.75 });
      return;
    }
    window.scrollTo({ top: 0, behavior: this.#reducedMotion ? "auto" : "smooth" });
  }

  /**
   * Pauses or resumes smooth scroll when a native `<dialog>` modal is open so wheel events
   * stay trapped inside the modal surface.
   */
  setModalLock(locked: boolean): void {
    if (!this.#lenis) return;
    if (locked) {
      this.#lenis.stop();
    } else {
      this.#lenis.start();
    }
  }

  /**
   * Runs a scoped GPU-only staggered entrance animation inside `gsap.matchMedia()`.
   * Returns a revert callback for `$effect` cleanup.
   */
  revealStagger(container: HTMLElement, selector: string, stagger = 0.025): () => void {
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const targets = container.querySelectorAll(selector);
      if (targets.length === 0) return;
      gsap.fromTo(
        targets,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.52,
          stagger: { each: stagger, amount: 0.32 },
          ease: EASE_EDITORIAL,
          clearProps: "transform,opacity",
        },
      );
    });

    mm.add("(prefers-reduced-motion: reduce)", () => {
      const targets = container.querySelectorAll(selector);
      if (targets.length === 0) return;
      gsap.set(targets, { opacity: 1, y: 0, clearProps: "transform,opacity" });
    });

    return () => {
      mm.revert();
    };
  }
}

export const motion = new MotionController();
