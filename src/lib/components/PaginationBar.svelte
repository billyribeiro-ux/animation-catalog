<!--
  PaginationBar — Accessible top/bottom pagination with tabular-nums range readouts.
-->
<script lang="ts">
  import { motion } from "#lib/motion/choreography.svelte";
  import { catalogStore } from "#lib/state/catalog.svelte";

  interface Props {
    label: string;
  }

  let { label }: Props = $props();

  function goToPage(next: number): void {
    catalogStore.setPage(next);
    motion.scrollToTop();
  }
</script>

<nav class="pager" aria-label={label}>
  <p class="pager-info">
    {#if catalogStore.filtered.length > 0}
      Page <strong>{catalogStore.currentPage}</strong> of
      <strong>{catalogStore.totalPages}</strong>
      · showing
      <strong>{catalogStore.pageRangeStart.toLocaleString("en-US")}</strong>–<strong>
        {catalogStore.pageRangeEnd.toLocaleString("en-US")}
      </strong>
      of {catalogStore.filtered.length.toLocaleString("en-US")}
      {#if !catalogStore.isHydrated && catalogStore.isLoading}
        <span class="hydrating-note">(loading full 4,880 index…)</span>
      {/if}
    {:else}
      No matching patterns
    {/if}
  </p>

  <div class="pager-btns">
    <button type="button" disabled={catalogStore.currentPage <= 1} onclick={() => goToPage(1)}>
      First
    </button>
    <button
      type="button"
      disabled={catalogStore.currentPage <= 1}
      onclick={() => goToPage(catalogStore.currentPage - 1)}
    >
      ← Prev
    </button>
    <button
      type="button"
      disabled={catalogStore.currentPage >= catalogStore.totalPages}
      onclick={() => goToPage(catalogStore.currentPage + 1)}
    >
      Next →
    </button>
    <button
      type="button"
      disabled={catalogStore.currentPage >= catalogStore.totalPages}
      onclick={() => goToPage(catalogStore.totalPages)}
    >
      Last
    </button>
  </div>
</nav>

<style>
  .pager {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem 1rem;
    padding: 0.85rem var(--gutter);
    font-size: var(--text-sm);
    color: var(--ink-muted);
  }

  .pager-info {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }

  .pager-info strong {
    color: var(--ink-primary);
    font-weight: 600;
  }

  .hydrating-note {
    margin-left: 0.5rem;
    color: var(--accent-signal);
    font-size: var(--text-xs);
  }

  .pager-btns {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .pager-btns button {
    padding: 0.45rem 0.8rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--line-hairline);
    background: var(--surface-control);
    color: var(--ink-primary);
    font-size: var(--text-xs);
    font-weight: 500;
    transition:
      border-color var(--dur-fast) var(--ease-editorial),
      background-color var(--dur-fast) var(--ease-editorial);
  }

  @media (hover: hover) and (pointer: fine) {
    .pager-btns button:not(:disabled):hover {
      border-color: var(--line-strong);
      background: var(--surface-elevated);
    }
  }

  .pager-btns button:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
</style>
