/**
 * Strict domain types for the Motion Catalog SvelteKit application.
 */

export type InteractionKind = "scroll" | "time" | "hover" | "click" | "drag" | "type";

export interface PatternKnob {
  readonly name: string;
  readonly description: string;
}

export interface PatternEntry {
  readonly id: string;
  readonly category: string;
  readonly path: string;
  readonly summary: string;
  readonly tags: readonly string[];
  readonly libs: readonly string[];
  readonly knobs: readonly PatternKnob[];
  readonly interaction: InteractionKind | string;
  readonly verified: boolean;
}

export interface FacetCount {
  readonly name: string;
  readonly count: number;
}

export interface CategoryProgress {
  readonly name: string;
  readonly done: number;
  readonly failing: number;
  readonly written: number;
  readonly assigned: number;
  readonly todo: number;
  readonly total: number;
}

export interface CatalogProgressSummary {
  readonly done: number;
  readonly total: number;
  readonly current: string | null;
  readonly categories: readonly CategoryProgress[];
}

export interface CatalogSeed {
  readonly generatedAt: string;
  readonly totalVerified: number;
  readonly totalCatalog: number;
  readonly progress: CatalogProgressSummary;
  readonly libraries: readonly FacetCount[];
  readonly interactions: readonly FacetCount[];
  readonly tags: readonly FacetCount[];
  readonly fullSizeOnly: readonly string[];
  readonly phoneFull: readonly string[];
  readonly initialPatterns: readonly PatternEntry[];
}
