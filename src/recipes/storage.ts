/**
 * Recipes are saved on the phone itself (no account or server yet).
 * Everything goes through these functions so the storage can be swapped
 * for a cloud database later without touching the screens.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Recipe } from './types';

const KEY = 'recipes:v1';

async function readAll(): Promise<Recipe[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeAll(recipes: Recipe[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(recipes));
}

/** All recipes, A to Z by title. */
export async function listRecipes(): Promise<Recipe[]> {
  const all = await readAll();
  return all.sort((a, b) => a.title.localeCompare(b.title));
}

export async function getRecipe(id: string): Promise<Recipe | undefined> {
  const all = await readAll();
  return all.find((r) => r.id === id);
}

/** Adds the recipe, or replaces the one with the same id. */
export async function saveRecipe(recipe: Recipe): Promise<Recipe> {
  const all = await readAll();
  const saved = { ...recipe, updatedAt: new Date().toISOString() };
  const index = all.findIndex((r) => r.id === recipe.id);
  if (index === -1) all.push(saved);
  else all[index] = saved;
  await writeAll(all);
  return saved;
}

export async function deleteRecipe(id: string): Promise<void> {
  const all = await readAll();
  await writeAll(all.filter((r) => r.id !== id));
}
