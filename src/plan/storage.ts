/**
 * The current week's meal plan and its grocery list, saved on the phone.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GroceryItem } from '../grocery/types';
import { emptyPlan, isPastWeek, type MealPlan } from './mealPlan';

const PLAN_KEY = 'mealplan:v1';
const GROCERY_KEY = 'grocery:v1';

async function readJson<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * The saved plan, or a fresh one for next week if there is none or the saved
 * week is over. GUESS: an old week is simply replaced; history comes later.
 */
export async function loadPlan(): Promise<MealPlan> {
  const saved = await readJson<MealPlan>(PLAN_KEY);
  if (saved && Array.isArray(saved.entries) && !isPastWeek(saved)) return saved;
  return emptyPlan();
}

export async function savePlan(plan: MealPlan): Promise<void> {
  await AsyncStorage.setItem(PLAN_KEY, JSON.stringify(plan));
}

export async function loadGroceryList(): Promise<GroceryItem[]> {
  const saved = await readJson<GroceryItem[]>(GROCERY_KEY);
  return Array.isArray(saved) ? saved : [];
}

export async function saveGroceryList(items: GroceryItem[]): Promise<void> {
  await AsyncStorage.setItem(GROCERY_KEY, JSON.stringify(items));
}
