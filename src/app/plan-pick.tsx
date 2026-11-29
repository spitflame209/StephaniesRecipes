import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { listRecipes } from '../recipes/storage';
import type { Recipe } from '../recipes/types';
import { addMeal, dayLabel, type MealSlot } from '../plan/mealPlan';
import { loadPlan, savePlan } from '../plan/storage';
import { colors, shared } from '../components/theme';

const SLOTS: Array<[MealSlot, string]> = [
  ['breakfast', 'Breakfast'],
  ['lunch', 'Lunch'],
  ['dinner', 'Dinner'],
  ['snack', 'Snack'],
];

export default function PickMealScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [slot, setSlot] = useState<MealSlot>('dinner');
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      listRecipes().then(setRecipes);
    }, []),
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? recipes.filter((r) => r.title.toLowerCase().includes(q)) : recipes;
  }, [recipes, query]);

  const pick = async (recipe: Recipe) => {
    const plan = await loadPlan();
    await savePlan(addMeal(plan, date, slot, recipe.id));
    router.back();
  };

  return (
    <View style={shared.screen}>
      <Stack.Screen options={{ title: date ? dayLabel(date) : 'Add a meal' }} />
      <View style={styles.top}>
        <View style={styles.slots}>
          {SLOTS.map(([value, label]) => (
            <Pressable key={value} onPress={() => setSlot(value)} style={[styles.chip, slot === value && styles.chipOn]}>
              <Text style={[styles.chipText, slot === value && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          style={shared.input}
          placeholder="Search recipes"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <FlatList
        data={visible}
        keyExtractor={(r) => r.id}
        contentContainerStyle={shared.content}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {recipes.length === 0 ? 'Add a recipe first, then you can plan it.' : 'No recipes match your search.'}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]} onPress={() => pick(item)}>
            <Text style={styles.title}>{item.title || 'Untitled recipe'}</Text>
            {item.servings ? <Text style={styles.meta}>Serves {item.servings}</Text> : null}
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 15 },
  chipTextOn: { color: colors.accentText, fontWeight: '600' },
  card: { backgroundColor: colors.card, borderRadius: 10, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 10 },
  title: { fontSize: 17, fontWeight: '600', color: colors.text },
  meta: { fontSize: 14, color: colors.muted, marginTop: 4 },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 16, marginTop: 40 },
});
