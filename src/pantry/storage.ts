import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PantryItem } from './types.ts';

const KEY = 'pantry:v1';

export async function loadPantry(): Promise<PantryItem[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function savePantry(items: PantryItem[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
}
