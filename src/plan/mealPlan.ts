// A week of picked meals. Kept simple: a list of entries, each a recipe on a day.

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealPlanEntry {
  id: string;
  date: string; // ISO date, "2026-11-30"
  slot: MealSlot;
  recipeId: string;
  servings?: number; // scale the recipe; omit to use the recipe as written
}

export interface MealPlan {
  weekStart: string; // ISO date of the first day shown
  entries: MealPlanEntry[];
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * "Next week": the 7 days starting the next Sunday after today.
 * GUESS: week starts Sunday (common US grocery habit). Change weekStartsOn to 1 for Monday.
 */
export function nextWeekDates(today = new Date(), weekStartsOn = 0): string[] {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let delta = (weekStartsOn - d.getDay() + 7) % 7;
  if (delta === 0) delta = 7;
  d.setDate(d.getDate() + delta);
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(d);
    x.setDate(d.getDate() + i);
    return toIso(x);
  });
}

export function emptyPlan(today = new Date(), weekStartsOn = 0): MealPlan {
  return { weekStart: nextWeekDates(today, weekStartsOn)[0], entries: [] };
}

let counter = 0;
const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

export function addMeal(plan: MealPlan, date: string, slot: MealSlot, recipeId: string, servings?: number): MealPlan {
  return { ...plan, entries: [...plan.entries, { id: newId(), date, slot, recipeId, servings }] };
}

export function removeMeal(plan: MealPlan, entryId: string): MealPlan {
  return { ...plan, entries: plan.entries.filter((e) => e.id !== entryId) };
}

export function mealsOn(plan: MealPlan, date: string): MealPlanEntry[] {
  const order: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  return plan.entries.filter((e) => e.date === date).sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
}

export function setServings(plan: MealPlan, entryId: string, servings: number | undefined): MealPlan {
  return { ...plan, entries: plan.entries.map((e) => (e.id === entryId ? { ...e, servings } : e)) };
}

/** True once every day of the plan's week is in the past. */
export function isPastWeek(plan: MealPlan, today = new Date()): boolean {
  const [y, m, d] = plan.weekStart.split('-').map(Number);
  const end = new Date(y, m - 1, d + 7);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return start >= end;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Sunday, Dec 6" */
export function dayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${DAY_NAMES[date.getDay()]}, ${MONTHS[m - 1]} ${d}`;
}

/** The 7 dates of the plan's week. */
export function weekDates(plan: MealPlan): string[] {
  const [y, m, d] = plan.weekStart.split('-').map(Number);
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(y, m - 1, d + i);
    return toIso(x);
  });
}
