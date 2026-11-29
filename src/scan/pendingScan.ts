/**
 * Hands a scanned recipe from the scan screen to the edit screen without
 * squeezing it into the URL. Lives in memory only: if the app restarts, the
 * person just scans again.
 */
import type { ScannedRecipe } from './parseRecipeText.ts';

export type PendingScan = { recipe: ScannedRecipe; text: string };

let pending: PendingScan | null = null;

export function setPendingScan(scan: PendingScan): void {
  pending = scan;
}

export function peekPendingScan(): PendingScan | null {
  return pending;
}

export function clearPendingScan(): void {
  pending = null;
}
