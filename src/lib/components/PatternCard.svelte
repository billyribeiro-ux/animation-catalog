<!--
  PatternCard — Editorial catalog card for a single verified motion pattern.
  Hover storyboard cycling is strictly gated behind `@media (hover: hover) and (pointer: fine)`
  and `@media (prefers-reduced-motion: no-preference)` so touch and reduced-motion devices
  never flicker or get stuck in hover states.
-->
<script lang="ts">
  import { catalogStore } from "#lib/state/catalog.svelte";
  import type { PatternEntry } from "#lib/types/catalog";

  interface Props {
    pattern: PatternEntry;
  }

  let { pattern }: Props = $props();

  let stripEl = $state<HTMLDivElement | null>(null);

  const isPlaying = $derived(catalogStore.isPlayingInline(pattern.id));
  const isFullSizeOnly = $derived(catalogStore.fullSizeOnly.has(pattern.id));
  const isPhoneFull = $derived(catalogStore.phoneFull.has(pattern.id));

  function handlePlay(): void {
    const stripWidth = stripEl?.getBoundingClientRect().width ?? 400;
    if (isFullSizeOnly || (isPhoneFull && stripWidth < 380)) {
      catalogStore.openViewer(pattern);
      return;
    }
    catalogStore.toggleInline(pattern.id);
  }
</script>

<article class={["card", { playing: isPlaying }]} data-pattern-id={pattern.id}>
  <div class="strip" bind:this={stripEl}>
    {#if isPlaying}
      <iframe src={pattern.path} title={`Live preview of ${pattern.id}`} loading="eager"></iframe>
    {:else}
      <img
        src={`${pattern.path}preview-0.jpg`}
        alt={`${pattern.id} opening frame`}
        loading="lazy"
        decoding="async"
        class="frame frame-0"
      />
      <img
        src={`${pattern.path}preview-1.jpg`}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        class="frame frame-1"
      />
      <img
        src={`${pattern.path}preview-2.jpg`}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        class="frame frame-2"
      />
    {/if}

    <span class="driver-badge">{pattern.interaction}</span>
  </div>

  <div class="body">
    <div class="title-row">
      <h2>
        <a href={`/pattern/${encodeURIComponent(pattern.id)}`} class="pattern-link">
          {pattern.id}
        </a>
      </h2>
      <span class="status-badge">verified</span>
    </div>

    <p class="summary">{pattern.summary}</p>

    <div class="libs-row">
      <span>{pattern.libs.join(" · ")}</span>
    </div>

    <div class="tags">
      {#each pattern.tags as tag (tag)}
        <button
          type="button"
          class={["tag", { active: catalogStore.tag === tag }]}
          onclick={() => catalogStore.toggleTag(tag)}
        >
          {tag}
        </button>
      {/each}
    </div>

    {#if pattern.knobs.length > 0}
      <details class="knobs">
        <summary>Tune ({pattern.knobs.length})</summary>
        <ul>
          {#each pattern.knobs as knob (knob.name)}
            <li>
              <code>{knob.name}</code>
              <span>{knob.description}</span>
            </li>
          {/each}
        </ul>
      </details>
    {/if}

    <div class="actions">
      <button type="button" class="action-primary" onclick={handlePlay}>
        {#if isPlaying}
          Stop live
        {:else if isFullSizeOnly}
          Play full stage
        {:else}
          Play live
        {/if}
      </button>

      <button
        type="button"
        class="action-secondary"
        onclick={() => catalogStore.openViewer(pattern)}
      >
        Stage 1280×720
      </button>

      <a href={`/pattern/${encodeURIComponent(pattern.id)}`} class="action-link">Inspect</a>

      <a href={pattern.path} target="_blank" rel="noopener noreferrer" class="action-link">Raw ↗</a>
    </div>
  </div>
</article>

<style>
  .card {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--line-hairline);
    border-radius: var(--radius-lg);
    overflow: hidden;
    background: var(--surface-card);
    transition:
      border-color var(--dur-med) var(--ease-editorial),
      transform var(--dur-med) var(--ease-editorial);
  }

  @media (hover: hover) and (pointer: fine) {
    .card:hover {
      border-color: var(--line-strong);
      transform: translateY(-2px);
    }
  }

  .strip {
    position: relative;
    aspect-ratio: 16 / 9;
    background: oklch(0.08 0.005 265);
    overflow: hidden;
  }

  .strip img,
  .strip iframe {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    object-fit: cover;
  }

  .frame {
    opacity: 0;
  }

  .frame-0 {
    opacity: 1;
  }

  @media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
    .card:hover .frame,
    .card:focus-within .frame {
      animation: storyboard-cycle 2.7s infinite;
    }

    .card:hover .frame-0,
    .card:focus-within .frame-0 {
      animation-delay: 0s;
    }

    .card:hover .frame-1,
    .card:focus-within .frame-1 {
      animation-delay: 0.9s;
    }

    .card:hover .frame-2,
    .card:focus-within .frame-2 {
      animation-delay: 1.8s;
    }
  }

  @keyframes storyboard-cycle {
    0%,
    30% {
      opacity: 1;
    }
    38%,
    92% {
      opacity: 0;
    }
    100% {
      opacity: 1;
    }
  }

  .driver-badge {
    position: absolute;
    right: 0.65rem;
    top: 0.65rem;
    z-index: 2;
    padding: 0.18rem 0.55rem;
    border-radius: var(--radius-pill);
    background: oklch(0.11 0.008 265 / 0.82);
    border: 1px solid oklch(0.95 0.01 85 / 0.14);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    color: var(--ink-secondary);
    pointer-events: none;
  }

  .body {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    padding: 0.95rem 1.05rem 1.05rem;
  }

  .title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.65rem;
  }

  h2 {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.875rem;
    font-weight: 500;
    line-height: 1.35;
    color: var(--ink-primary);
    word-break: break-word;
  }

  .pattern-link {
    transition: color var(--dur-fast) var(--ease-editorial);
  }

  @media (hover: hover) and (pointer: fine) {
    .pattern-link:hover {
      color: var(--accent-signal);
    }
  }

  .status-badge {
    flex: none;
    padding: 0.14rem 0.55rem;
    border-radius: var(--radius-pill);
    background: var(--status-verified-bg);
    color: var(--status-verified);
    font-size: 0.6875rem;
    font-weight: 500;
  }

  .summary {
    margin: 0;
    font-size: var(--text-sm);
    line-height: 1.5;
    color: var(--ink-secondary);
  }

  .libs-row {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--ink-muted);
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .tag {
    padding: 0.18rem 0.55rem;
    border-radius: var(--radius-pill);
    border: 1px solid var(--line-hairline);
    background: var(--surface-elevated);
    color: var(--ink-muted);
    font-size: 0.72rem;
    transition:
      color var(--dur-fast) var(--ease-editorial),
      border-color var(--dur-fast) var(--ease-editorial);
  }

  .tag.active {
    background: var(--accent-signal);
    border-color: var(--accent-signal);
    color: var(--accent-signal-ink);
    font-weight: 600;
  }

  @media (hover: hover) and (pointer: fine) {
    .tag:not(.active):hover {
      color: var(--ink-primary);
      border-color: var(--line-strong);
    }
  }

  .knobs {
    font-size: var(--text-xs);
    color: var(--ink-muted);
  }

  .knobs summary {
    cursor: pointer;
    color: var(--ink-secondary);
  }

  .knobs ul {
    margin: 0.45rem 0 0;
    padding-left: 1.1rem;
    display: grid;
    gap: 0.25rem;
  }

  .knobs code {
    font-family: var(--font-mono);
    color: var(--ink-primary);
    margin-right: 0.35rem;
  }

  .actions {
    margin-top: auto;
    padding-top: 0.45rem;
    border-top: 1px solid var(--line-hairline);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem 0.9rem;
    font-size: var(--text-xs);
  }

  .action-primary {
    padding: 0.34rem 0.72rem;
    border-radius: var(--radius-sm);
    background: var(--accent-signal-soft);
    border: 1px solid oklch(0.74 0.165 44 / 0.4);
    color: var(--accent-signal);
    font-weight: 600;
  }

  .action-secondary,
  .action-link {
    color: var(--ink-muted);
    font-weight: 500;
    transition: color var(--dur-fast) var(--ease-editorial);
  }

  @media (hover: hover) and (pointer: fine) {
    .action-secondary:hover,
    .action-link:hover {
      color: var(--ink-primary);
    }
  }
</style>
