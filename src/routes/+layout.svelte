<!--
  Root Layout — Mounts the single shared Lenis + GSAP ticker lifecycle, hydrates the full
  4,880-pattern index on the client, and provides semantic HTML5 landmarks across all routes.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { afterNavigate } from "$app/navigation";
  import "#lib/styles/tokens.css";
  import CatalogHeader from "#lib/components/CatalogHeader.svelte";
  import StageViewerDialog from "#lib/components/StageViewerDialog.svelte";
  import { motion } from "#lib/motion/choreography.svelte";
  import { catalogStore } from "#lib/state/catalog.svelte";

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();

  $effect(() => {
    const cleanupScroll = motion.mountSmoothScroll();
    void catalogStore.hydrate();
    return cleanupScroll;
  });

  afterNavigate(() => {
    catalogStore.stopAllInline();
    catalogStore.closeViewer();
  });
</script>

<a href="#main-content" class="skip-link">Skip to main content</a>

<div class="app-shell">
  <CatalogHeader />

  <main id="main-content" class="app-main" tabindex="-1">
    {@render children()}
  </main>

  <footer class="site-footer">
    <p>
      Motion Catalog · {catalogStore.seed.totalVerified.toLocaleString("en-US")} Chromium-verified
      patterns across {catalogStore.seed.progress.categories.length} disciplines
    </p>
    <p class="footer-meta">Svelte 5 · SvelteKit · TypeScript · Vite+ · GPU-composited motion</p>
  </footer>
</div>

<StageViewerDialog />

<style>
  .app-shell {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
  }

  .app-main {
    flex: 1 1 auto;
    outline: none;
  }

  .site-footer {
    margin-top: 3rem;
    padding: 1.5rem var(--gutter) 2.25rem;
    border-top: 1px solid var(--line-hairline);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1.5rem;
    font-size: var(--text-xs);
    color: var(--ink-muted);
  }

  .site-footer p {
    margin: 0;
  }

  .footer-meta {
    font-family: var(--font-mono);
  }
</style>
